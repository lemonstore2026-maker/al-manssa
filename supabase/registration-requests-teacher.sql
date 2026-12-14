-- «المنصة» — طلبات تسجيل المادة داخل «إدارة القسم».
-- يُشغَّل مرة واحدة في Supabase SQL Editor بعد migration.sql
-- وsubject-files.sql. آمن للتكرار (idempotent).
--
-- النموذج:
--   * الأدمن الرئيسي: كل الطلبات (سياسة admin_all الحالية كما هي).
--   * معلم المادة: يرى ويحدّث طلبات مادته فقط (subject_name أو
--     subject_id أو branch_id مطابق لمادته)، وتغييره مقيد بالحالة.
--   * القبول عبر accept_registration_request(): دالة SECURITY DEFINER
--     تتحقق أن المنادي أدمن أو معلم نفس المادة، ثم تنشئ الطالب
--     وولي الأمر والرابط وتعلّم الطلب مقبولًا — ذرّيًا، دون منح
--     المعلم صلاحيات كتابة عامة على students/parents.

-- مساعد: هل المستخدم الحالي معلم هذه المادة بالاسم؟
-- (نفس تعريف subject-files.sql؛ يُعاد إنشاؤه هنا ليكون الملف مكتملًا.)
create or replace function public.is_subject_teacher(p_subject_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teachers t
    join public.subjects s on s.id = t.subject_id
    where t.profile_id = auth.uid() and s.name_ar = p_subject_name);
$$;
revoke execute on function public.is_subject_teacher(text) from public, anon;
grant execute on function public.is_subject_teacher(text) to authenticated;

-- مساعد: هل الطلب يخص مادة المعلم الحالي؟ (بالاسم أو المادة أو الفرع)
create or replace function public.is_teacher_of_request(
  p_subject_name text, p_subject_id uuid, p_branch_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teachers t
    join public.subjects s on s.id = t.subject_id
    where t.profile_id = auth.uid()
      and (s.name_ar = p_subject_name
           or s.id = p_subject_id
           or (p_branch_id is not null and s.branch_id = p_branch_id)));
$$;
revoke execute on function public.is_teacher_of_request(text, uuid, uuid) from public, anon;
grant execute on function public.is_teacher_of_request(text, uuid, uuid) to authenticated;

-- قراءة معلم المادة لطلبات قسمه فقط
drop policy if exists registration_teacher_select_own_subject on public.registration_requests;
create policy registration_teacher_select_own_subject on public.registration_requests
  for select to authenticated
  using (public.is_teacher_of_request(subject_name, subject_id, branch_id));

-- تحديث معلم المادة لطلبات قسمه فقط (الحالة عمليًا؛ الحارس أسفله يمنع غيرها)
drop policy if exists registration_teacher_update_own_subject on public.registration_requests;
create policy registration_teacher_update_own_subject on public.registration_requests
  for update to authenticated
  using (public.is_teacher_of_request(subject_name, subject_id, branch_id))
  with check (public.is_teacher_of_request(subject_name, subject_id, branch_id)
              and status in ('new', 'contacted', 'accepted', 'rejected'));

-- حارس: غير الأدمن لا يغيّر من الطلب إلا الحالة
create or replace function public.guard_registration_request_teacher_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if new.student_name is distinct from old.student_name
     or new.parent_name  is distinct from old.parent_name
     or new.phone        is distinct from old.phone
     or new.stage_label  is distinct from old.stage_label
     or new.grade_label  is distinct from old.grade_label
     or new.subject_id   is distinct from old.subject_id
     or new.subject_name is distinct from old.subject_name
     or new.branch_id    is distinct from old.branch_id
     or new.note         is distinct from old.note then
    raise exception 'معلم المادة يستطيع تغيير حالة الطلب فقط';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_registration_request_teacher_update on public.registration_requests;
create trigger guard_registration_request_teacher_update
  before update on public.registration_requests
  for each row execute function public.guard_registration_request_teacher_update();

-- قبول الطلب: إنشاء طالب + ولي أمر مرتبط + تعليم الطلب مقبولًا
create or replace function public.accept_registration_request(p_request_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r public.registration_requests%rowtype;
  v_student_id uuid;
  v_parent_id uuid;
  v_code text;
  v_try int := 0;
begin
  select * into r from public.registration_requests
   where id = p_request_id for update;
  if not found then
    raise exception 'طلب التسجيل غير موجود';
  end if;
  if not (public.is_admin()
          or public.is_teacher_of_request(r.subject_name, r.subject_id, r.branch_id)) then
    raise exception 'ليس لديك صلاحية قبول طلبات هذه المادة';
  end if;
  if r.status = 'accepted' then
    raise exception 'هذا الطلب مقبول بالفعل';
  end if;
  if r.status = 'rejected' then
    raise exception 'هذا الطلب مرفوض — لا يمكن قبوله';
  end if;

  loop
    v_try := v_try + 1;
    v_code := 'ST-' || extract(year from now())::int || '-'
              || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.students where code = v_code);
    if v_try > 20 then v_code := null; exit; end if;
  end loop;

  insert into public.students
    (full_name, code, phone, grade_label, stage_label, branch_id, is_active)
  values
    (r.student_name, v_code, r.phone, r.grade_label, r.stage_label, r.branch_id, true)
  returning id into v_student_id;

  if r.parent_name is not null and btrim(r.parent_name) <> '' then
    insert into public.parents (full_name, phone)
    values (r.parent_name, r.phone)
    returning id into v_parent_id;
    insert into public.student_parents (student_id, parent_id)
    values (v_student_id, v_parent_id)
    on conflict do nothing;
  end if;

  update public.registration_requests
     set status = 'accepted'
   where id = r.id;

  return v_student_id;
end;
$$;
revoke execute on function public.accept_registration_request(uuid) from public, anon;
grant execute on function public.accept_registration_request(uuid) to authenticated;
