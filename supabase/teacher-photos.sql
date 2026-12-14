-- «المنصة» — صورة المعلم لكل قسم/مادة.
-- يُشغَّل مرة واحدة في Supabase SQL Editor، بعد subject-files.sql
-- (لأنه يستخدم دالة public.is_subject_teacher(text) المعرّفة هناك،
--  ودالة public.is_admin() من migration.sql).
-- آمن للتكرار: كل الخطوات idempotent.
--
-- نموذج الصلاحيات:
--   * القراءة: للجميع (زوار وطلاب) — الصورة تظهر في بطاقة المعلم بصفحة المادة.
--     القراءة العامة من جدول teachers مقيدة بالأعمدة (id, full_name,
--     subject_id, photo_url) فقط، فلا ينكشف رقم هاتف المعلم للزوار.
--   * الرفع/التغيير/الحذف: الأدمن الرئيسي لأي معلم، أو معلم المادة نفسه
--     لصورته فقط. مسار الملف داخل الحاوية: <teacher_id>/<timestamp>.<ext>
--     والسياسة تتحقق أن المجلد الأول هو معلم المادة صاحب الحساب.

-- 1) عمود الصورة في جدول المعلمين
alter table public.teachers add column if not exists photo_url text;

-- 2) قراءة عامة لبطاقة المعلم عبر View محدود الأعمدة (بدون الهاتف)،
--    حتى لا تنكشف بيانات جدول teachers كاملة للزوار أو الطلاب.
create or replace view public.public_teachers as
  select id, full_name, subject_id, photo_url
  from public.teachers;
grant select on public.public_teachers to anon, authenticated;

-- 3) المعلم يحدّث صفه هو فقط (لتعيين photo_url)؛ الأدمن له سياسته الكاملة أصلًا.
--    حارس إضافي: غير الأدمن لا يغيّر الاسم/المادة/ربط الحساب، الصورة فقط.
drop policy if exists teacher_update_own on public.teachers;
create policy teacher_update_own on public.teachers
  for update to authenticated
  using (id = public.my_teacher_id())
  with check (id = public.my_teacher_id());

create or replace function public.guard_teacher_self_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if new.full_name  is distinct from old.full_name
       or new.subject_id is distinct from old.subject_id
       or new.profile_id is distinct from old.profile_id then
      raise exception 'المعلم يستطيع تغيير صورته فقط';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists teachers_guard_self_update on public.teachers;
create trigger teachers_guard_self_update
  before update on public.teachers
  for each row execute function public.guard_teacher_self_update();

-- 4) حاوية تخزين الصور: قراءة عامة، كتابة للأدمن أو معلم المادة صاحب المجلد
insert into storage.buckets (id, name, public)
values ('teacher-photos', 'teacher-photos', true)
on conflict (id) do nothing;

drop policy if exists teacher_photos_storage_read on storage.objects;
create policy teacher_photos_storage_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'teacher-photos');

drop policy if exists teacher_photos_storage_write on storage.objects;
create policy teacher_photos_storage_write on storage.objects
  for all to authenticated
  using (
    bucket_id = 'teacher-photos'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.teachers t
        join public.subjects s on s.id = t.subject_id
        where t.id::text = (storage.foldername(name))[1]
          and t.profile_id = auth.uid()
          and public.is_subject_teacher(s.name_ar)
      )
    )
  )
  with check (
    bucket_id = 'teacher-photos'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.teachers t
        join public.subjects s on s.id = t.subject_id
        where t.id::text = (storage.foldername(name))[1]
          and t.profile_id = auth.uid()
          and public.is_subject_teacher(s.name_ar)
      )
    )
  );
