-- ============================================================================
-- «المنصة» — تعيين مدير المنصة مباشرة من المنصة (first-admin.sql)
-- ============================================================================
-- يُشغَّل مرة واحدة أخيرة في Supabase SQL Editor لتركيب القاعدة،
-- وبعدها تعيين المدير يتم من المنصة نفسها (إنشاء حساب ← مدير المنصة،
-- أو زر «تعيين مدير المنصة» في نموذج دخول المدير) — بلا SQL ترقية.
--
-- القاعدة الأمنية (في قاعدة البيانات، لا في الواجهة فقط):
--   * التعيين المباشر يعمل فقط إذا لم يوجد أي حساب admin في المنصة بعد،
--     ولحساب مدير المنصة المقصود starsign101@gmail.com فقط.
--   * لو يوجد مدير أصلًا، أو الإيميل غير إيميل المدير المقصود، فالطلب
--     يُحفظ requested_role='admin' بانتظار اعتماد المدير الحالي من
--     قسم «الحسابات»، ولا تُمنح أي صلاحيات.
--   * قفل استشاري يمنع سباق تعيين مديرين في نفس اللحظة.
-- آمن وقابل للتكرار، ولا يحذف أي بيانات ولا يلمس كلمات المرور.
-- ============================================================================

alter table public.profiles add column if not exists requested_role text;
alter table public.profiles add column if not exists requested_subject text;
alter table public.profiles add column if not exists requested_stage text;
alter table public.profiles add column if not exists requested_grade text;
alter table public.profiles add column if not exists email text;

-- 1) trigger إنشاء الحساب: يقبل نوع «مدير المنصة» ويعيّن أول مدير مباشرة ---
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'account_type', '')), '');
  v_role text := 'student';
begin
  if v_type not in ('admin', 'student', 'teacher', 'parent') then
    v_type := null;
  end if;

  if v_type = 'admin' then
    perform pg_advisory_xact_lock(hashtext('al-manssa-first-admin'));
    if lower(coalesce(new.email, '')) = 'starsign101@gmail.com'
       and not exists (select 1 from public.profiles where role = 'admin') then
      v_role := 'admin';
    end if;
  end if;

  insert into public.profiles (
    id, full_name, phone, email, role,
    requested_role, requested_subject, requested_stage, requested_grade
  )
  values (
    new.id,
    nullif(trim(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    nullif(trim(coalesce(new.email, '')), ''),
    v_role,
    v_type,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'requested_subject', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'requested_stage', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'requested_grade', '')), '')
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        phone = coalesce(public.profiles.phone, excluded.phone),
        requested_role = coalesce(public.profiles.requested_role, excluded.requested_role),
        requested_subject = coalesce(public.profiles.requested_subject, excluded.requested_subject),
        requested_stage = coalesce(public.profiles.requested_stage, excluded.requested_stage),
        requested_grade = coalesce(public.profiles.requested_grade, excluded.requested_grade);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) مطالبة أول مدير لحساب موجود أصلًا (من زر «تعيين مدير المنصة») ---------
-- ترجع: appointed | already_admin | pending
create or replace function public.claim_first_admin()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_role text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select lower(coalesce(email, '')) into v_email
  from auth.users where id = v_uid;

  perform pg_advisory_xact_lock(hashtext('al-manssa-first-admin'));

  insert into public.profiles (id, email, role, requested_role)
  values (v_uid, nullif(v_email, ''), 'student', 'admin')
  on conflict (id) do nothing;

  select role into v_role from public.profiles where id = v_uid;
  if v_role = 'admin' then
    return 'already_admin';
  end if;

  if v_email = 'starsign101@gmail.com'
     and not exists (select 1 from public.profiles where role = 'admin') then
    update public.profiles
    set role = 'admin', requested_role = 'admin'
    where id = v_uid;
    return 'appointed';
  end if;

  update public.profiles
  set requested_role = 'admin'
  where id = v_uid;
  return 'pending';
end;
$$;

revoke execute on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

select 'تم تركيب قاعدة تعيين مدير المنصة — عيّن المدير الآن من المنصة نفسها.' as "النتيجة";
