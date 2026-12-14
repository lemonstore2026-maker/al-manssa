-- «المنصة» — تسجيل طلاب المجموعة من إدارة القسم (معلم المادة/مدير المجموعة).
-- يُشغَّل مرة واحدة في Supabase SQL Editor. آمن للتكرار، لا يحذف بيانات.
-- القاعدة: الإدارة الرئيسية كل شيء؛ المعلم يرى طلاب فرع مادته ويسجّلهم
-- في مجموعات مادته فقط، ولا يلمس أقسام غيره.
-- (إضافة/تعديل/حذف المجموعات نفسها مفعّلة أصلًا بسياسة
--  groups_teacher_own_subject في subject-files.sql.)

-- المعلم يرى الطلاب النشطين في فرع مادته لاختيار طلاب مجموعته
drop policy if exists teacher_select_branch_students on public.students;
create policy teacher_select_branch_students on public.students
  for select to authenticated
  using (exists (
    select 1 from public.teachers t
    join public.subjects s on s.id = t.subject_id
    where t.profile_id = auth.uid()
      and s.branch_id = students.branch_id));

-- المعلم يسجّل/يلغي طلاب مجموعات مادته فقط
drop policy if exists group_students_teacher_own_subject on public.group_students;
create policy group_students_teacher_own_subject on public.group_students
  for all to authenticated
  using (exists (
    select 1 from public."groups" g
    join public.teachers t on t.profile_id = auth.uid()
    join public.subjects s on s.id = t.subject_id
    where g.id = group_students.group_id
      and (s.id = g.subject_id or s.branch_id = g.branch_id)))
  with check (exists (
    select 1 from public."groups" g
    join public.teachers t on t.profile_id = auth.uid()
    join public.subjects s on s.id = t.subject_id
    where g.id = group_students.group_id
      and (s.id = g.subject_id or s.branch_id = g.branch_id)));
