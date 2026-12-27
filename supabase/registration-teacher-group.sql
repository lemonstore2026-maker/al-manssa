-- «مَدار» — اختيار المعلم والمجموعة عند تسجيل الطالب/ولي الأمر.
-- يُشغَّل مرة واحدة في Supabase SQL Editor بعد migration.sql
-- وregistration-requests-teacher.sql. آمن للتكرار (idempotent).
--
-- لماذا هذا الملف؟
--   جداول teachers/groups ليست مقروءة للزائر (anon) في RLS الحالي،
--   ولا يجب فتحها: فيها هواتف وبيانات داخلية. بدلًا من ذلك ننشئ
--   عرضًا عامًا محدودًا جدًا يعرض فقط ما يحتاجه ولي الأمر للاختيار:
--   اسم المعلم، اسم المجموعة، المادة، الصف، المواعيد — للمجموعات
--   النشطة فقط. لا هواتف، لا أسعار، لا أعداد طلاب، لا بيانات طلاب.
--
--   ويُحفظ الاختيار على الطلب نفسه (preferred_*)، وعند القبول
--   تُسند دالة accept_registration_request الطالب للمجموعة المختارة
--   إن كانت ما تزال نشطة ومطابقة لمادة الطلب.

-- 1) أعمدة الاختيار على طلب التسجيل -------------------------------------
alter table public.registration_requests
  add column if not exists preferred_teacher_id    uuid references public.teachers (id) on delete set null,
  add column if not exists preferred_group_id      uuid references public."groups" (id) on delete set null,
  add column if not exists preferred_teacher_name  text,
  add column if not exists preferred_group_name    text,
  add column if not exists preferred_schedule_text text;

create index if not exists idx_registration_preferred_group
  on public.registration_requests (preferred_group_id);

-- 2) العرض العام المحدود لخيارات التسجيل --------------------------------
-- View يعمل بصلاحيات مالكه (security_invoker = false صراحة) فيتجاوز
-- RLS الجداول الأصلية، لكنه لا يكشف إلا الأعمدة المذكورة هنا.
drop view if exists public.public_registration_group_options;
create view public.public_registration_group_options
with (security_invoker = false) as
select
  g.id            as group_id,
  g.name          as group_name,
  g.grade_label   as grade_label,
  g.schedule_text as schedule_text,
  g.subject_id    as subject_id,
  s.name_ar       as subject_name,
  s.stage_label   as stage_label,
  g.branch_id     as branch_id,
  g.teacher_id    as teacher_id,
  t.full_name     as teacher_name
from public."groups" g
left join public.subjects s on s.id = g.subject_id
left join public.teachers t on t.id = g.teacher_id
where g.is_active;

revoke all on public.public_registration_group_options from public;
grant select on public.public_registration_group_options to anon, authenticated;

-- 3) حارس تحديث المعلم: لا يغيّر من الطلب إلا الحالة (شاملًا الاختيار) --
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
     or new.note         is distinct from old.note
     or new.preferred_teacher_id    is distinct from old.preferred_teacher_id
     or new.preferred_group_id      is distinct from old.preferred_group_id
     or new.preferred_teacher_name  is distinct from old.preferred_teacher_name
     or new.preferred_group_name    is distinct from old.preferred_group_name
     or new.preferred_schedule_text is distinct from old.preferred_schedule_text then
    raise exception 'معلم المادة يستطيع تغيير حالة الطلب فقط';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_registration_request_teacher_update on public.registration_requests;
create trigger guard_registration_request_teacher_update
  before update on public.registration_requests
  for each row execute function public.guard_registration_request_teacher_update();

-- 4) القبول: نفس منطق registration-requests-teacher.sql + إسناد المجموعة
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

  -- إسناد للمجموعة المطلوبة إن كانت نشطة ومطابقة لمادة الطلب
  if r.preferred_group_id is not null then
    insert into public.group_students (group_id, student_id)
    select g.id, v_student_id
      from public."groups" g
     where g.id = r.preferred_group_id
       and g.is_active
       and (r.subject_id is null or g.subject_id is null
            or g.subject_id = r.subject_id)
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

-- 5) تحقق سريع: يجب أن يرجع صفًا واحدًا بقيم true -----------------------
select
  to_regclass('public.public_registration_group_options') is not null
    as public_options_view_ready,
  exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'registration_requests'
       and column_name = 'preferred_group_id'
  ) as preferred_columns_ready;
