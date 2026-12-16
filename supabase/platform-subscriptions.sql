-- ============================================================================
-- مَدار | MADAR — اشتراكات المنصة بشقين (معلمون + طلاب/أولياء أمور)
-- يُشغَّل مرة واحدة في Supabase SQL Editor لمشروع مَدار (al-manssa).
-- آمن للتكرار، لا يحذف أي بيانات، ولا يمس اشتراكات مجموعات الطلاب
-- المستحقة للمعلم (public.subscriptions / public.payments تبقى كما هي).
--
-- الشق الأول: المعلم يدفع لمَدار مقابل قسمه ومجموعاته وطلابه والحضور
--             ومالية طلابه وتقارير ولي الأمر ورفع الشروحات.
-- الشق الثاني: طالب غير مشترك مع أي معلم يشترك (ولي الأمر يدفع ويدير،
--              الطالب يستخدم) للوصول لمكتبة المادة العلمية حسب
--              المادة/الصف/الترم.
-- المحتوى هجين: محتوى تعتمده مَدار (library_approved) + محتوى معلم
-- يختار بنفسه نشره لمشتركي المكتبة (library_opt_in) مع نسبة تقاسم
-- قابلة للضبط من الإدارة (افتراضي مقترح 70% معلم / 30% منصة).
--
-- الأسعار المزروعة مقترحة قابلة للتعديل من لوحة الإدارة قبل الإطلاق،
-- وإعادة تشغيل الملف لا تعيدها فوق تعديلات المدير (on conflict do nothing).
-- الإلزام على المعلمين مقفل افتراضيًا (enforcement_enabled=false):
-- لا يُقفل معلم قائم فجأة؛ المدير يفعّله من الإعدادات متى شاء.
-- لا يعتمد هذا الملف على auth-hardening.sql ولا podcast.sql.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1) إعدادات المنصة (صف واحد)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id                    int primary key check (id = 1),
  teacher_share_percent numeric(5,2) not null default 70
                        check (teacher_share_percent between 0 and 100),
  payment_instructions  text,
  payment_whatsapp      text,
  enforcement_enabled   boolean not null default false,
  grace_days            int not null default 7 check (grace_days between 0 and 60),
  prices_are_proposed   boolean not null default true,
  updated_at            timestamptz not null default now()
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2) باقات المنصة (معلم / طالب)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_plans (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique,
  audience             text not null check (audience in ('teacher','student')),
  name_ar              text not null,
  description          text,
  price_monthly        numeric(12,2) not null default 0 check (price_monthly >= 0),
  price_annual         numeric(12,2) check (price_annual is null or price_annual >= 0),
  duration_days        int not null default 30 check (duration_days > 0),
  annual_duration_days int not null default 365 check (annual_duration_days > 0),
  student_limit        int check (student_limit is null or student_limit > 0),
  scope                text not null default 'teacher'
                       check (scope in ('teacher','subject','grade','all')),
  features             jsonb not null default '[]'::jsonb,
  is_trial             boolean not null default false,
  is_active            boolean not null default true,
  sort_order           int not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- باقات المعلمين المقترحة (السنوي بسعر 10 شهور)
insert into public.platform_plans
  (code, audience, name_ar, description, price_monthly, price_annual,
   duration_days, student_limit, scope, features, is_trial, sort_order)
values
  ('teacher-trial','teacher','التجريبية','جرّب مَدار كاملة قبل الاشتراك',
   0, null, 14, 50, 'teacher',
   '["قسمك ومجموعاتك وطلابك","الحضور والغياب","اشتراكات طلابك ومتأخراتهم","تقارير ولي الأمر","رفع الشروحات والملفات"]'::jsonb,
   true, 1),
  ('teacher-basic','teacher','الأساسية','للمعلم الذي يبدأ مجموعاته على مَدار',
   299, 2990, 30, 50, 'teacher',
   '["حتى 50 طالبًا نشطًا","قسمك ومجموعاتك وطلابك","الحضور والغياب","اشتراكات طلابك ومتأخراتهم","تقارير ولي الأمر","رفع الشروحات والملفات"]'::jsonb,
   false, 2),
  ('teacher-pro','teacher','الاحترافية','للمعلم صاحب المجموعات الكبيرة',
   599, 5990, 30, 150, 'teacher',
   '["حتى 150 طالبًا نشطًا","كل مزايا الأساسية","نشر شروحاتك لمشتركي مكتبة مَدار بنسبة تقاسم","أولوية الظهور في صفحة مادتك"]'::jsonb,
   false, 3),
  ('teacher-academy','teacher','الأكاديمية','للسناتر والأكاديميات متعددة المجموعات',
   999, 9990, 30, 400, 'teacher',
   '["حتى 400 طالب نشط","كل مزايا الاحترافية","مساعدون لمتابعة المجموعات","تقارير مالية موسعة"]'::jsonb,
   false, 4)
on conflict (code) do nothing;

-- باقات الطلاب/أولياء الأمور المقترحة (مكتبة المادة العلمية)
insert into public.platform_plans
  (code, audience, name_ar, description, price_monthly, price_annual,
   duration_days, student_limit, scope, features, is_trial, sort_order)
values
  ('student-subject','student','مادة واحدة','مكتبة مادة واحدة لصف الطالب',
   99, 990, 30, null, 'subject',
   '["شروحات وملفات المادة المختارة","مراجعات ومذكرات حسب الصف والترم","وصول من حساب الطالب مباشرة"]'::jsonb,
   false, 1),
  ('student-grade','student','باقة الصف','مكتبة كل مواد صف الطالب',
   249, 2490, 30, null, 'grade',
   '["شروحات وملفات كل مواد الصف","مراجعات الترم لكل مادة","وصول من حساب الطالب مباشرة"]'::jsonb,
   false, 2),
  ('student-all','student','الشاملة','مكتبة مَدار كاملة لكل المواد والصفوف',
   399, 3990, 30, null, 'all',
   '["كل محتوى مكتبة مَدار","كل المواد وكل الصفوف","مراجعات شاملة قبل الامتحانات"]'::jsonb,
   false, 3)
on conflict (code) do nothing;

-- ----------------------------------------------------------------------------
-- 3) اشتراكات المنصة الفعلية (منفصلة تمامًا عن اشتراكات المجموعات)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_subscriptions (
  id             uuid primary key default gen_random_uuid(),
  plan_id        uuid not null references public.platform_plans (id),
  audience       text not null check (audience in ('teacher','student')),
  profile_id     uuid references public.profiles (id) on delete set null,
  teacher_id     uuid references public.teachers (id) on delete set null,
  student_id     uuid references public.students (id) on delete set null,
  parent_id      uuid references public.parents (id) on delete set null,
  subject_name   text,
  grade_label    text,
  stage_label    text,
  term_label     text,
  billing_period text not null default 'monthly'
                 check (billing_period in ('trial','monthly','annual')),
  amount         numeric(12,2) not null default 0 check (amount >= 0),
  status         text not null default 'active'
                 check (status in ('active','cancelled','expired')),
  starts_at      date not null default current_date,
  ends_at        date not null,
  grace_ends_at  date,
  notes          text,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (ends_at >= starts_at)
);
create index if not exists idx_platform_subs_profile
  on public.platform_subscriptions (profile_id);
create index if not exists idx_platform_subs_teacher
  on public.platform_subscriptions (teacher_id);
create index if not exists idx_platform_subs_student
  on public.platform_subscriptions (student_id);
create index if not exists idx_platform_subs_ends
  on public.platform_subscriptions (ends_at);

-- ----------------------------------------------------------------------------
-- 4) طلبات الاشتراك (معلقة حتى يعتمدها المدير بعد الدفع اليدوي)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_subscription_requests (
  id              uuid primary key default gen_random_uuid(),
  plan_id         uuid not null references public.platform_plans (id),
  audience        text not null check (audience in ('teacher','student')),
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  teacher_id      uuid references public.teachers (id) on delete set null,
  student_id      uuid references public.students (id) on delete set null,
  parent_id       uuid references public.parents (id) on delete set null,
  subject_name    text,
  grade_label     text,
  stage_label     text,
  term_label      text,
  billing_period  text not null default 'monthly'
                  check (billing_period in ('trial','monthly','annual')),
  amount          numeric(12,2) not null default 0 check (amount >= 0),
  status          text not null default 'pending'
                  check (status in ('pending','approved','rejected','cancelled')),
  payer_name      text,
  payer_phone     text,
  payment_note    text,
  admin_note      text,
  subscription_id uuid references public.platform_subscriptions (id) on delete set null,
  reviewed_by     uuid references public.profiles (id) on delete set null,
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_platform_reqs_status
  on public.platform_subscription_requests (status, created_at desc);
create index if not exists idx_platform_reqs_profile
  on public.platform_subscription_requests (profile_id);

-- ----------------------------------------------------------------------------
-- 5) مدفوعات المنصة (دخل مَدار نفسه، منفصل عن مدفوعات المجموعات)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_payments (
  id              uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.platform_subscriptions (id) on delete set null,
  request_id      uuid references public.platform_subscription_requests (id) on delete set null,
  profile_id      uuid references public.profiles (id) on delete set null,
  amount          numeric(12,2) not null check (amount > 0),
  method          text not null default 'manual',
  receipt_no      text,
  paid_at         timestamptz not null default now(),
  note            text,
  recorded_by     uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists idx_platform_payments_paid
  on public.platform_payments (paid_at desc);

-- ----------------------------------------------------------------------------
-- 6) سجل استحقاق المعلمين من محتوى المكتبة (تقاسم صادق: استحقاق مسجل
--    لا يعني أنه دُفع؛ الحالة accrued حتى يعلّم المدير paid عند الدفع فعلًا)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_content_earnings (
  id                    uuid primary key default gen_random_uuid(),
  teacher_id            uuid not null references public.teachers (id) on delete cascade,
  subject_file_id       uuid references public.subject_files (id) on delete set null,
  subscription_id       uuid references public.platform_subscriptions (id) on delete set null,
  payment_id            uuid references public.platform_payments (id) on delete set null,
  gross_amount          numeric(12,2) not null default 0 check (gross_amount >= 0),
  teacher_share_percent numeric(5,2) not null default 70
                        check (teacher_share_percent between 0 and 100),
  teacher_amount        numeric(12,2) not null default 0 check (teacher_amount >= 0),
  platform_amount       numeric(12,2) not null default 0 check (platform_amount >= 0),
  status                text not null default 'accrued'
                        check (status in ('accrued','paid','cancelled')),
  period_label          text,
  note                  text,
  paid_at               timestamptz,
  created_at            timestamptz not null default now()
);
create index if not exists idx_platform_earnings_teacher
  on public.platform_content_earnings (teacher_id, status);

-- ----------------------------------------------------------------------------
-- 7) مكتبة المادة العلمية على ملفات المواد القائمة (أعمدة متوافقة،
--    القيم الافتراضية لا تغيّر سلوك أي ملف قائم)
-- ----------------------------------------------------------------------------
alter table public.subject_files
  add column if not exists grade_label text;
alter table public.subject_files
  add column if not exists stage_label text;
alter table public.subject_files
  add column if not exists term_label text;
alter table public.subject_files
  add column if not exists library_opt_in boolean not null default false;
alter table public.subject_files
  add column if not exists library_approved boolean not null default false;
alter table public.subject_files
  add column if not exists owner_teacher_id uuid
    references public.teachers (id) on delete set null;

-- ----------------------------------------------------------------------------
-- 8) دوال مساعدة (security definer حتى لا تتكرر سياسات RLS على نفسها)
-- ----------------------------------------------------------------------------
create or replace function public.current_teacher_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.teachers where profile_id = auth.uid() limit 1
$$;
create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.students where profile_id = auth.uid() limit 1
$$;
create or replace function public.current_parent_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.parents where profile_id = auth.uid() limit 1
$$;

-- هل للمستخدم الحالي اشتراك مكتبة نشط يغطي هذه المادة/الصف/الترم؟
-- يشمل: الطالب نفسه، أو ولي أمره المرتبط به. فترة السماح تُحسب وصولًا.
create or replace function public.has_library_access(
  p_subject_name text, p_grade_label text, p_term_label text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1
    from public.platform_subscriptions ps
    join public.platform_plans pl on pl.id = ps.plan_id
    where ps.audience = 'student'
      and ps.status = 'active'
      and current_date <= coalesce(ps.grace_ends_at, ps.ends_at)
      and (
        ps.profile_id = auth.uid()
        or (ps.student_id is not null and ps.student_id = public.current_student_id())
        or (ps.parent_id is not null and ps.parent_id = public.current_parent_id())
        or (ps.student_id is not null and exists (
              select 1 from public.student_parents sp
              join public.parents pa on pa.id = sp.parent_id
              where sp.student_id = ps.student_id and pa.profile_id = auth.uid()))
      )
      and (ps.term_label is null or p_term_label is null or ps.term_label = p_term_label)
      and (
        pl.scope = 'all'
        or (pl.scope = 'subject' and ps.subject_name is not null
            and ps.subject_name = p_subject_name)
        or (pl.scope = 'grade' and ps.grade_label is not null
            and p_grade_label is not null and ps.grade_label = p_grade_label)
      )
  )
$$;

-- حالة اشتراك معلم: active | grace | expired | none + حد الطلاب
create or replace function public.teacher_platform_state(p_teacher_id uuid)
returns table (state text, student_limit int, ends_at date, grace_ends_at date)
language sql stable security definer set search_path = public as $$
  select
    case
      when ps.id is null then 'none'
      when current_date <= ps.ends_at then 'active'
      when current_date <= coalesce(ps.grace_ends_at, ps.ends_at) then 'grace'
      else 'expired'
    end,
    pl.student_limit, ps.ends_at, ps.grace_ends_at
  from (select 1) one
  left join lateral (
    select * from public.platform_subscriptions
    where teacher_id = p_teacher_id and audience = 'teacher' and status = 'active'
    order by ends_at desc limit 1
  ) ps on true
  left join public.platform_plans pl on pl.id = ps.plan_id
$$;

revoke execute on function public.current_teacher_id() from public, anon;
revoke execute on function public.current_student_id() from public, anon;
revoke execute on function public.current_parent_id() from public, anon;
grant execute on function public.current_teacher_id() to authenticated;
grant execute on function public.current_student_id() to authenticated;
grant execute on function public.current_parent_id() to authenticated;
grant execute on function public.has_library_access(text, text, text)
  to anon, authenticated;
grant execute on function public.teacher_platform_state(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 9) إلزام رحيم على المعلمين (يعمل فقط عند تفعيله من الإعدادات):
--    لا حذف بيانات أبدًا، وفترة سماح، ومنع إضافة طلاب/مجموعات
--    بعد انتهاء السماح أو عند تجاوز حد طلاب الباقة.
-- ----------------------------------------------------------------------------
create or replace function public.enforce_teacher_platform_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_enforced boolean;
  v_teacher uuid;
  v_state text;
  v_limit int;
  v_count int;
begin
  select enforcement_enabled into v_enforced from public.platform_settings where id = 1;
  if not coalesce(v_enforced, false) then return new; end if;

  if tg_table_name = 'groups' then
    v_teacher := new.teacher_id;
  else -- group_students
    select teacher_id into v_teacher from public."groups" where id = new.group_id;
  end if;
  if v_teacher is null then return new; end if;

  select state, student_limit into v_state, v_limit
    from public.teacher_platform_state(v_teacher);

  if v_state = 'none' then
    raise exception 'اشتراك المعلم في مَدار بانتظار تعيين باقة — جدّد أو رقِّ باقتك من «اشتراكي في مَدار» ثم حاول مجددًا. بياناتك محفوظة كما هي.';
  end if;
  if v_state = 'expired' then
    raise exception 'انتهى اشتراك المعلم في مَدار وانتهت فترة السماح — جدّد اشتراكك من «اشتراكي في مَدار» لتتمكن من إضافة طلاب أو مجموعات. بياناتك محفوظة كما هي.';
  end if;

  if tg_table_name = 'group_students' and v_limit is not null then
    select count(distinct gs.student_id) into v_count
    from public.group_students gs
    join public."groups" g on g.id = gs.group_id
    where g.teacher_id = v_teacher;
    if v_count >= v_limit
       and not exists (
         select 1 from public.group_students gs
         join public."groups" g on g.id = gs.group_id
         where g.teacher_id = v_teacher and gs.student_id = new.student_id) then
      raise exception 'وصلت لحد طلاب باقتك في مَدار (% طالب) — رقِّ باقتك من «اشتراكي في مَدار» لإضافة طلاب جدد.', v_limit;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_enforce_platform_groups on public."groups";
create trigger trg_enforce_platform_groups
  before insert on public."groups"
  for each row execute function public.enforce_teacher_platform_limit();

drop trigger if exists trg_enforce_platform_group_students on public.group_students;
create trigger trg_enforce_platform_group_students
  before insert on public.group_students
  for each row execute function public.enforce_teacher_platform_limit();

-- ----------------------------------------------------------------------------
-- 10) RLS كاملة
-- ----------------------------------------------------------------------------
alter table public.platform_settings enable row level security;
alter table public.platform_plans enable row level security;
alter table public.platform_subscriptions enable row level security;
alter table public.platform_subscription_requests enable row level security;
alter table public.platform_payments enable row level security;
alter table public.platform_content_earnings enable row level security;

-- الإعدادات: قراءة عامة (تعليمات الدفع)، كتابة للمدير فقط
drop policy if exists platform_settings_read on public.platform_settings;
create policy platform_settings_read on public.platform_settings
  for select to anon, authenticated using (true);
drop policy if exists platform_settings_admin on public.platform_settings;
create policy platform_settings_admin on public.platform_settings
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- الباقات: الزائر يرى النشطة فقط، المدير كل شيء
drop policy if exists platform_plans_read on public.platform_plans;
create policy platform_plans_read on public.platform_plans
  for select to anon, authenticated
  using (is_active or public.is_admin());
drop policy if exists platform_plans_admin on public.platform_plans;
create policy platform_plans_admin on public.platform_plans
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- الاشتراكات: المدير كل شيء؛ المعلم/الطالب/ولي الأمر اشتراكه فقط
drop policy if exists platform_subs_admin on public.platform_subscriptions;
create policy platform_subs_admin on public.platform_subscriptions
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists platform_subs_own_read on public.platform_subscriptions;
create policy platform_subs_own_read on public.platform_subscriptions
  for select to authenticated
  using (
    profile_id = auth.uid()
    or (teacher_id is not null and teacher_id = public.current_teacher_id())
    or (student_id is not null and student_id = public.current_student_id())
    or (parent_id is not null and parent_id = public.current_parent_id())
    or (student_id is not null and exists (
          select 1 from public.student_parents sp
          join public.parents pa on pa.id = sp.parent_id
          where sp.student_id = platform_subscriptions.student_id
            and pa.profile_id = auth.uid()))
  );

-- الطلبات: إنشاء وقراءة لصاحبها، إلغاء ذاتي للمعلق، والمدير كل شيء
drop policy if exists platform_reqs_admin on public.platform_subscription_requests;
create policy platform_reqs_admin on public.platform_subscription_requests
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists platform_reqs_own_insert on public.platform_subscription_requests;
create policy platform_reqs_own_insert on public.platform_subscription_requests
  for insert to authenticated
  with check (profile_id = auth.uid() and status = 'pending');
drop policy if exists platform_reqs_own_read on public.platform_subscription_requests;
create policy platform_reqs_own_read on public.platform_subscription_requests
  for select to authenticated using (profile_id = auth.uid());
drop policy if exists platform_reqs_own_cancel on public.platform_subscription_requests;
create policy platform_reqs_own_cancel on public.platform_subscription_requests
  for update to authenticated
  using (profile_id = auth.uid() and status = 'pending')
  with check (profile_id = auth.uid() and status = 'cancelled');

-- المدفوعات: المدير كل شيء، صاحبها يقرأ مدفوعاته
drop policy if exists platform_payments_admin on public.platform_payments;
create policy platform_payments_admin on public.platform_payments
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists platform_payments_own_read on public.platform_payments;
create policy platform_payments_own_read on public.platform_payments
  for select to authenticated using (profile_id = auth.uid());

-- الاستحقاقات: المدير كل شيء، المعلم يرى استحقاقه فقط
drop policy if exists platform_earnings_admin on public.platform_content_earnings;
create policy platform_earnings_admin on public.platform_content_earnings
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists platform_earnings_teacher_read on public.platform_content_earnings;
create policy platform_earnings_teacher_read on public.platform_content_earnings
  for select to authenticated
  using (teacher_id = public.current_teacher_id());

-- ----------------------------------------------------------------------------
-- 11) حماية ملفات المكتبة بـRLS لا بإخفاء الواجهة:
--     الملفات العادية تبقى كما كانت (قراءة عامة لشروحات المادة)،
--     وملفات المكتبة (opt-in معلم أو اعتماد مَدار) لا تُقرأ صفوفها
--     ولا ملفاتها إلا باشتراك مكتبة نشط يغطيها أو للمدير/المالك.
--     المعاينة الصادقة للمقفل تأتي من view بلا file_path.
-- ----------------------------------------------------------------------------
drop policy if exists subject_files_read on public.subject_files;
create policy subject_files_read on public.subject_files
  for select to anon, authenticated
  using (
    (not library_opt_in and not library_approved)
    or public.is_admin()
    or uploaded_by = auth.uid()
    or (owner_teacher_id is not null
        and owner_teacher_id = public.current_teacher_id())
    or public.has_library_access(subject_name, grade_label, term_label)
  );

create or replace view public.library_catalog as
  select id, subject_name, title, file_name, file_size,
         grade_label, stage_label, term_label,
         library_opt_in, library_approved, owner_teacher_id, created_at
  from public.subject_files
  where library_opt_in or library_approved;
grant select on public.library_catalog to anon, authenticated;

-- التخزين: حاوية خاصة + روابط موقعة؛ الملف العادي يبقى قابلًا للعرض
-- العام برابط موقع، وملف المكتبة لا يوقَّع إلا لمن له حق الوصول.
update storage.buckets set public = false where id = 'subject-files';

drop policy if exists subject_files_storage_read on storage.objects;
create policy subject_files_storage_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'subject-files' and exists (
      select 1 from public.subject_files f
      where f.file_path = storage.objects.name
        and (
          (not f.library_opt_in and not f.library_approved)
          or public.is_admin()
          or f.uploaded_by = auth.uid()
          or (f.owner_teacher_id is not null
              and f.owner_teacher_id = public.current_teacher_id())
          or public.has_library_access(f.subject_name, f.grade_label, f.term_label)
        )
    )
  );
-- سياسة الكتابة القائمة (subject_files_storage_write: أدمن/معلم) تبقى كما هي.

-- إصلاح صلاحيات الزائر (2026-12-16): سياسات القراءة العامة تستدعي هذه
-- الدوال، وبدون منح التنفيذ للزائر يفشل قراءة الباقات وملفات الشروحات.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.current_teacher_id() to anon, authenticated;
grant execute on function public.current_student_id() to anon, authenticated;
grant execute on function public.current_parent_id() to anon, authenticated;
grant execute on function public.has_library_access(text, text, text) to anon, authenticated;
