-- ============================================================================
-- «المنصة» — الحسابات: أدمن/معلم لكل مادة + حساب لكل طالب وولي أمر
-- يُشغَّل مرة واحدة في Supabase SQL Editor بعد migration.sql
-- (وآمن للتكرار). لا يحذف أي بيانات.
--
-- ماذا يفعل؟
--   1. يضيف عمود email إلى profiles ويمزجه من auth.users، حتى يرى
--      الأدمن إيميل كل حساب مسجل ويربطه بالإيميل من قسم «الحسابات».
--   2. يضيف عمود email إلى teachers/students/parents لحفظ إيميل
--      الدعوة قبل أن ينشئ الشخص حسابه (يظهر زر الربط فور تسجيله).
--   3. يحدّث trigger إنشاء الحساب ليحفظ الإيميل تلقائيًا، ومزامنة
--      عند تغيير الإيميل في auth.users.
--   4. يعيد تأكيد سياسات RLS: الأدمن يدير الحسابات والربط، وكل
--      مستخدم يقرأ ملفه وسجله هو فقط (معلم/طالب/ولي أمر).
--
-- ملحوظة أمان: إنشاء حساب الدخول نفسه (الإيميل + كلمة المرور) يقوم
-- به الشخص من «إنشاء حساب» في الموقع؛ الأدمن لا ينشئ كلمات مرور
-- لغيره. دور الحساب الجديد student افتراضيًا، والأدمن يعيّن الدور
-- الصحيح ويربطه بسجله من قسم «الحسابات».
-- ============================================================================

-- 1) أعمدة الإيميل -----------------------------------------------------------
alter table public.profiles add column if not exists email text;
alter table public.teachers add column if not exists email text;
alter table public.students add column if not exists email text;
alter table public.parents  add column if not exists email text;

-- مزامنة إيميلات الحسابات الموجودة أصلًا
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and (p.email is distinct from u.email);

create unique index if not exists profiles_email_lower_unique
  on public.profiles (lower(email))
  where email is not null;

-- 2) trigger إنشاء الحساب: يحفظ الاسم والهاتف والإيميل -----------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email, role)
  values (
    new.id,
    nullif(trim(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    nullif(trim(coalesce(new.email, '')), ''),
    'student'
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        phone = coalesce(public.profiles.phone, excluded.phone);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) مزامنة تغيير الإيميل -----------------------------------------------------
create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set email = nullif(trim(coalesce(new.email, '')), '')
  where id = new.id;
  return new;
end;
$$;

revoke execute on function public.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- 4) سياسات RLS (إعادة تأكيد آمنة للتكرار) ------------------------------------
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.parents  enable row level security;

grant select, insert, update, delete
  on public.profiles, public.teachers, public.students, public.parents
  to authenticated;

-- الأدمن الرئيسي: إدارة كاملة للحسابات والأدوار والربط
drop policy if exists admin_all on public.profiles;
create policy admin_all on public.profiles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- كل مستخدم يقرأ ملفه هو فقط (لا تعديل ذاتي: يمنع تصعيد الدور)
drop policy if exists select_own on public.profiles;
create policy select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists admin_all on public.teachers;
create policy admin_all on public.teachers
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own on public.teachers;
create policy teacher_select_own on public.teachers
  for select to authenticated
  using (id = public.my_teacher_id());

drop policy if exists admin_all on public.students;
create policy admin_all on public.students
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists student_select_own on public.students;
create policy student_select_own on public.students
  for select to authenticated
  using (id = public.my_student_id());

drop policy if exists admin_all on public.parents;
create policy admin_all on public.parents
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists parent_select_own on public.parents;
create policy parent_select_own on public.parents
  for select to authenticated
  using (id = public.my_parent_id());

-- تحقق سريع بعد التشغيل (اختياري): يجب أن تظهر الإيميلات والأدوار
-- select full_name, email, role from public.profiles order by created_at;
