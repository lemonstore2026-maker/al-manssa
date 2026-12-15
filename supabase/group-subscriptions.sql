-- «المنصة» — الاشتراكات المالية للمجموعات.
-- يُشغَّل مرة واحدة في Supabase SQL Editor. آمن للتكرار، لا يحذف بيانات،
-- ولا يضع أي سعر افتراضي: سعر كل مجموعة يحدده مدير المنصة أو معلم المادة.
--
-- ما يضيفه:
--   1) groups.monthly_fee      : سعر الاشتراك الشهري للمجموعة (فارغ = غير محدد بعد)
--      groups.fee_due_day      : يوم الاستحقاق الشهري المعتاد (1–28، اختياري)
--   2) subscriptions.group_id  : ربط اشتراك الطالب بمجموعته
--      subscriptions.due_date  : تاريخ استحقاق الاشتراك (به تُحسب المتأخرات)
--   3) منع تكرار اشتراك نفس الطالب في نفس المجموعة لنفس الشهر.
--   4) صلاحيات: المدير كل شيء؛ معلم المادة يدير اشتراكات ومدفوعات
--      مجموعات مادته/فرعه فقط؛ الطالب وولي الأمر يريان اشتراكهما فقط
--      (سياسات القراءة الحالية كما هي).

-- ===== 1) سعر المجموعة ويوم الاستحقاق =====
alter table public."groups"
  add column if not exists monthly_fee numeric(12, 2)
  check (monthly_fee is null or monthly_fee >= 0);
alter table public."groups"
  add column if not exists fee_due_day smallint
  check (fee_due_day is null or (fee_due_day between 1 and 28));

-- ===== 2) ربط الاشتراك بالمجموعة وتاريخ الاستحقاق =====
alter table public.subscriptions
  add column if not exists group_id uuid
  references public."groups" (id) on delete set null;
alter table public.subscriptions
  add column if not exists due_date date;

create index if not exists idx_subscriptions_group
  on public.subscriptions (group_id);
create index if not exists idx_subscriptions_due
  on public.subscriptions (due_date)
  where due_date is not null;

-- اشتراك واحد للطالب في المجموعة في الشهر الواحد (الاشتراكات القديمة
-- غير المرتبطة بمجموعة لا تتأثر).
create unique index if not exists subscriptions_student_group_month_uidx
  on public.subscriptions (student_id, group_id, month_label)
  where group_id is not null;

-- ===== 3) دالة: هل المستخدم الحالي يدير مالية هذه المجموعة؟ =====
-- المدير الرئيسي، أو معلم المجموعة نفسه، أو معلم مادة/فرع المجموعة
-- (نفس قاعدة إدارة القسم في subject-files.sql).
create or replace function public.can_manage_group_finance(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1
    from public."groups" g
    join public.teachers t on t.profile_id = auth.uid()
    left join public.subjects s on s.id = t.subject_id
    where g.id = p_group_id
      and (g.teacher_id = t.id
           or s.id = g.subject_id
           or (s.branch_id is not null and s.branch_id = g.branch_id))
  )
$$;
revoke execute on function public.can_manage_group_finance(uuid) from public, anon;
grant execute on function public.can_manage_group_finance(uuid) to authenticated;

-- ===== 4) صلاحيات المعلم على اشتراكات ومدفوعات مجموعاته =====
-- (تُضاف بجانب سياسات الأدمن والطالب وولي الأمر الحالية؛ RLS يجمعها بـOR،
--  فلا تتسع صلاحية أي دور آخر، والمعلم لا يصل إلا لمجموعات مادته.)
drop policy if exists subscriptions_teacher_own_groups on public.subscriptions;
create policy subscriptions_teacher_own_groups on public.subscriptions
  for all to authenticated
  using (group_id is not null and public.can_manage_group_finance(group_id))
  with check (group_id is not null and public.can_manage_group_finance(group_id));

drop policy if exists payments_teacher_own_groups on public.payments;
create policy payments_teacher_own_groups on public.payments
  for all to authenticated
  using (exists (
    select 1 from public.subscriptions sub
    where sub.id = payments.subscription_id
      and sub.group_id is not null
      and public.can_manage_group_finance(sub.group_id)))
  with check (exists (
    select 1 from public.subscriptions sub
    where sub.id = payments.subscription_id
      and sub.group_id is not null
      and public.can_manage_group_finance(sub.group_id)));

-- ملحوظة: تعديل سعر المجموعة نفسه يمر بسياسات كتابة المجموعات الحالية
-- (المدير، ومعلم المادة لمجموعات قسمه) فلا سياسة إضافية لازمة هنا.
