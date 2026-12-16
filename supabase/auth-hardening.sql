-- ============================================================================
-- مَدار — تشديد الدخول والتسجيل (auth-hardening.sql)
-- يُشغَّل مرة واحدة في Supabase SQL Editor (آمن وقابل للتكرار، لا يحذف بيانات).
--
-- ماذا يفعل؟
--   1. اسم مستخدم اختياري فريد لكل حساب + دالة حلّه لبريد الدخول.
--   2. التسجيل العام لا ينشئ مديرين أبدًا: نوع «مدير» من النموذج العام
--      يُتجاهل تمامًا (لا دور ولا طلب معلّق)، إلا تعيين أول مدير
--      للحساب المقصود starsign101@gmail.com قبل وجود أي مدير.
--   3. claim_first_admin لا يحوّل أي حساب لطلب مدير معلّق؛ إنشاء
--      المديرين بعد ذلك بيد المدير الرئيسي من قسم «الحسابات» فقط.
--   4. حارس على profiles: تغيير الدور (role) لا يقوم به إلا مدير
--      حالي (أو تعيين أول مدير المقصود)، فلا تصعيد صلاحيات ذاتي
--      حتى لو اخترق أحدهم الواجهة.
-- ============================================================================

-- 1) اسم المستخدم --------------------------------------------------------------
alter table public.profiles add column if not exists username text;
create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username)) where username is not null;

-- حل اسم المستخدم إلى بريد الدخول (لا يكشف إلا بريد اسمٍ يعرفه صاحبه)
create or replace function public.resolve_login_email(p_username text)
returns text
language sql
security definer
set search_path = public
stable
as $$
  select email from public.profiles
  where lower(username) = lower(trim(coalesce(p_username, '')))
    and email is not null
  limit 1;
$$;
revoke execute on function public.resolve_login_email(text) from public;
grant execute on function public.resolve_login_email(text) to anon, authenticated;

-- 2) trigger إنشاء الحساب: لا مدير من التسجيل العام ----------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'account_type', '')), '');
  v_role text := 'student';
  v_username text := nullif(lower(trim(coalesce(new.raw_user_meta_data ->> 'username', ''))), '');
begin
  if v_type not in ('student', 'teacher', 'parent') then
    -- «مدير» أو أي نوع مجهول من التسجيل العام: يُتجاهل كطلب،
    -- ولا يُمنح دور إدارة إلا لأول مدير مقصود قبل وجود أي مدير.
    if v_type = 'admin' then
      perform pg_advisory_xact_lock(hashtext('al-manssa-first-admin'));
      if lower(coalesce(new.email, '')) = 'starsign101@gmail.com'
         and not exists (select 1 from public.profiles where role = 'admin') then
        v_role := 'admin';
        v_type := 'admin';
      else
        v_type := null;
      end if;
    else
      v_type := null;
    end if;
  end if;
  if v_username is not null and v_username !~ '^[a-z0-9_.-]{3,30}$' then
    v_username := null;
  end if;
  if v_username is not null and exists (
    select 1 from public.profiles where lower(username) = v_username and id <> new.id
  ) then
    v_username := null; -- الاسم مأخوذ: الحساب يُنشأ بالبريد فقط
  end if;

  insert into public.profiles (
    id, full_name, phone, email, username, role,
    requested_role, requested_subject, requested_stage, requested_grade
  )
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name',
                          new.raw_user_meta_data ->> 'name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    nullif(trim(coalesce(new.email, '')), ''),
    v_username,
    v_role,
    v_type,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'requested_subject', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'requested_stage', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'requested_grade', '')), '')
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        username = coalesce(public.profiles.username, excluded.username),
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

-- 3) مطالبة أول مدير: تعيين أو رفض، بلا طلبات معلّقة --------------------------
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
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select lower(coalesce(email, '')) into v_email from auth.users where id = v_uid;
  perform pg_advisory_xact_lock(hashtext('al-manssa-first-admin'));
  insert into public.profiles (id, email, role)
  values (v_uid, nullif(v_email, ''), 'student')
  on conflict (id) do nothing;
  select role into v_role from public.profiles where id = v_uid;
  if v_role = 'admin' then return 'already_admin'; end if;
  if v_email = 'starsign101@gmail.com'
     and not exists (select 1 from public.profiles where role = 'admin') then
    update public.profiles set role = 'admin', requested_role = 'admin' where id = v_uid;
    return 'appointed';
  end if;
  -- إنشاء المديرين بعد أول مدير بيد المدير الرئيسي من «الحسابات» فقط
  return 'forbidden';
end;
$$;
revoke execute on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

-- 4) حارس تغيير الدور -----------------------------------------------------------
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if new.role is distinct from old.role then
    -- عمليات النظام (SQL Editor / service role): auth.uid() فارغ
    if v_actor is null then return new; end if;
    -- مدير حالي يعيّن الأدوار من «الحسابات»
    if exists (select 1 from public.profiles where id = v_actor and role = 'admin') then
      return new;
    end if;
    -- تعيين أول مدير مقصود قبل وجود أي مدير (claim_first_admin)
    if new.role = 'admin'
       and lower(coalesce(new.email, '')) = 'starsign101@gmail.com'
       and not exists (select 1 from public.profiles where role = 'admin' and id <> new.id) then
      return new;
    end if;
    raise exception 'role_change_forbidden';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_profile_role() from public, anon, authenticated;
drop trigger if exists guard_profile_role_trg on public.profiles;
create trigger guard_profile_role_trg
  before update of role on public.profiles
  for each row execute function public.guard_profile_role();

select 'تم تشديد دخول وتسجيل مَدار — لا مديرين من التسجيل العام.' as "النتيجة";
