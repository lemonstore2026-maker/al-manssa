-- ============================================================================
-- «المنصة» — نوع الحساب عند إنشاء حساب جديد: طالب / معلم جديد / ولي أمر
-- يُشغَّل مرة واحدة في Supabase SQL Editor بعد accounts.sql
-- (وآمن للتكرار). لا يحذف أي بيانات.
--
-- ماذا يفعل؟
--   1. يضيف إلى profiles أعمدة طلب الحساب: requested_role
--      (student/teacher/parent) وrequested_subject وrequested_stage
--      وrequested_grade — ليرى مدير المنصة في قسم «الحسابات» نوع كل
--      حساب جديد ومادته/مرحلته وصفّه قبل الاعتماد والربط.
--   2. يحدّث trigger إنشاء الحساب ليحفظ هذه البيانات من نموذج
--      «إنشاء حساب» تلقائيًا.
--   3. يملأ الطلبات للحسابات الموجودة أصلًا من بيانات التسجيل.
--
-- ملحوظة أمان مهمة: اختيار «معلم جديد» طلبٌ فقط — الدور الفعلي
-- (profiles.role) يبقى student افتراضيًا، ولا تُمنح أي صلاحيات
-- معلم/إدارة تلقائيًا. مدير المنصة يعتمد ويربط من «الحسابات».
-- ============================================================================

-- 1) أعمدة طلب الحساب ---------------------------------------------------------
alter table public.profiles add column if not exists requested_role text;
alter table public.profiles add column if not exists requested_subject text;
alter table public.profiles add column if not exists requested_stage text;
alter table public.profiles add column if not exists requested_grade text;

-- 2) trigger إنشاء الحساب: يحفظ الاسم والهاتف والإيميل + نوع الحساب المطلوب --
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'account_type', '')), '');
begin
  if v_type not in ('student', 'teacher', 'parent') then
    v_type := null;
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
    'student',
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

-- 3) ملء طلبات الحسابات الموجودة أصلًا من بيانات تسجيلها ----------------------
update public.profiles p
set requested_role = case
      when u.raw_user_meta_data ->> 'account_type' in ('student', 'teacher', 'parent')
        then u.raw_user_meta_data ->> 'account_type'
      else p.requested_role end,
    requested_subject = coalesce(p.requested_subject,
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'requested_subject', '')), '')),
    requested_stage = coalesce(p.requested_stage,
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'requested_stage', '')), '')),
    requested_grade = coalesce(p.requested_grade,
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'requested_grade', '')), ''))
from auth.users u
where u.id = p.id;

-- تحقق سريع بعد التشغيل (اختياري): طلبات الحسابات الجديدة
-- select full_name, email, role, requested_role, requested_subject,
--        requested_stage, requested_grade
-- from public.profiles order by created_at desc;
