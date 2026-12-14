-- «المنصة» — ملفات المواد: جدول + حاوية تخزين + صلاحيات.
-- يُشغَّل مرة واحدة في Supabase SQL Editor.
-- القراءة/التنزيل للجميع (طلاب ومستفيدون)، الرفع والحذف للأدمن والمعلم.
create table if not exists public.subject_files (
  id uuid primary key default gen_random_uuid(),
  subject_name text not null,
  branch_id uuid references public.branches (id) on delete set null,
  title text,
  file_path text not null,
  file_name text,
  file_type text,
  file_size bigint,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.subject_files enable row level security;
drop policy if exists subject_files_read on public.subject_files;
create policy subject_files_read on public.subject_files
  for select to anon, authenticated using (true);
drop policy if exists subject_files_write on public.subject_files;
create policy subject_files_write on public.subject_files
  for all to authenticated
  using (public.is_admin() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher'))
  with check (public.is_admin() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher'));

insert into storage.buckets (id, name, public)
values ('subject-files', 'subject-files', true)
on conflict (id) do nothing;

drop policy if exists subject_files_storage_read on storage.objects;
create policy subject_files_storage_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'subject-files');
drop policy if exists subject_files_storage_write on storage.objects;
create policy subject_files_storage_write on storage.objects
  for all to authenticated
  using (bucket_id = 'subject-files' and (public.is_admin() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher')))
  with check (bucket_id = 'subject-files' and (public.is_admin() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher')));

-- ===== صلاحيات إدارة القسم: الأدمن الرئيسي كل شيء، والمعلم قسمه فقط =====
-- دالة: هل المستخدم الحالي معلم هذه المادة بالاسم؟
create or replace function public.is_subject_teacher(p_subject_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teachers t
    join public.subjects s on s.id = t.subject_id
    where t.profile_id = auth.uid() and s.name_ar = p_subject_name);
$$;
revoke execute on function public.is_subject_teacher(text) from public, anon;
grant execute on function public.is_subject_teacher(text) to authenticated;

-- تضييق كتابة ملفات المواد: أدمن أو معلم نفس المادة فقط
drop policy if exists subject_files_write on public.subject_files;
create policy subject_files_write on public.subject_files
  for all to authenticated
  using (public.is_admin() or public.is_subject_teacher(subject_name))
  with check (public.is_admin() or public.is_subject_teacher(subject_name));

-- إعلانات القسم: أعمدة ربط بالمادة + كتابة مقيدة بنفس القاعدة
alter table public.announcements add column if not exists subject_name text;
alter table public.announcements add column if not exists branch_id uuid references public.branches (id) on delete set null;
drop policy if exists announcements_section_write on public.announcements;
create policy announcements_section_write on public.announcements
  for all to authenticated
  using (public.is_admin() or (subject_name is not null and public.is_subject_teacher(subject_name)))
  with check (public.is_admin() or (subject_name is not null and public.is_subject_teacher(subject_name)));

-- المجموعات والدروس: كتابة المعلم مقيدة بمجموعات مادته/فرعه
-- (تُضاف سياسات permissive بجانب سياسات الأدمن الحالية؛ RLS يجمعها بـOR،
--  فلا تتسع صلاحية أي دور آخر، والمعلم لا يصل إلا لقسمه.)
drop policy if exists groups_teacher_own_subject on public."groups";
create policy groups_teacher_own_subject on public."groups"
  for all to authenticated
  using (exists (select 1 from public.teachers t
                 join public.subjects s on s.id = t.subject_id
                 where t.profile_id = auth.uid()
                   and (s.id = "groups".subject_id or s.branch_id = "groups".branch_id)))
  with check (exists (select 1 from public.teachers t
                 join public.subjects s on s.id = t.subject_id
                 where t.profile_id = auth.uid()
                   and (s.id = "groups".subject_id or s.branch_id = "groups".branch_id)));
drop policy if exists lessons_teacher_own_subject on public.lessons;
create policy lessons_teacher_own_subject on public.lessons
  for all to authenticated
  using (exists (select 1 from public."groups" g
                 join public.teachers t on t.profile_id = auth.uid()
                 join public.subjects s on s.id = t.subject_id
                 where g.id = lessons.group_id
                   and (s.id = g.subject_id or s.branch_id = g.branch_id)))
  with check (exists (select 1 from public."groups" g
                 join public.teachers t on t.profile_id = auth.uid()
                 join public.subjects s on s.id = t.subject_id
                 where g.id = lessons.group_id
                   and (s.id = g.subject_id or s.branch_id = g.branch_id)));
