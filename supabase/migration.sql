-- ============================================================================
-- «المنصة» (al-manssa) — Supabase migration v1
-- Mother platform: subjects are BRANCHES. First branch:
--   «الجنرال في اللغة الفرنسية» (French).
--
-- Adapted from the earlier GENERAL FRANÇAIS draft
-- (your_files/general-francais-tech-pack/001_schema.sql + 002_rls.sql),
-- which predates the branch model. Main changes vs that draft:
--   * branches table added; subjects belong to a branch (subjects.branch_id).
--   * profiles.role is a single text column (admin/teacher/student/parent);
--     no profile_roles table, no accountant/super_admin roles in v1.
--   * Academic structure is LABELS in v1: students.grade_label /
--     students.stage_label / groups.grade_label are plain text
--     (e.g. 'الصف الأول الثانوي', 'المرحلة الثانوية'). No stages/grades/
--     academic_years/terms tables yet — normalise later if reporting needs it.
--   * No invoices table: subscriptions carry month_label + amount +
--     paid_amount + status; payments point straight at a subscription.
--   * notifications go to a parent (notifications.parent_id), not a profile.
--   * registration_requests accepts public (anon) INSERTs from the landing
--     page; everything else is locked down by RLS.
--
-- Idempotent as far as practical: CREATE TABLE/INDEX IF NOT EXISTS,
-- CREATE OR REPLACE FUNCTION, DROP POLICY/TRIGGER IF EXISTS before CREATE,
-- seed INSERTs use ON CONFLICT DO NOTHING. Safe to re-run in the SQL editor.
-- NOTE: re-running does NOT alter columns of tables that already exist;
-- future column changes need their own ALTER TABLE migration.
--
-- Run order: paste this whole file into Supabase Dashboard → SQL Editor → Run.
-- Then follow BOOTSTRAP-ADMIN.md (first admin is promoted manually, once).
-- NEVER put the service_role key in the frontend/app code. The app uses the
-- anon (publishable) key only; RLS below is what protects the data.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- One row per auth user. Created by the on_auth_user_created trigger (§5)
-- with role 'student'; an admin promotes/reassigns roles afterwards.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text,
  phone      text,
  role       text not null default 'student'
             check (role in ('admin', 'teacher', 'student', 'parent')),
  created_at timestamptz not null default now()
);

-- A branch = one subject offering under the mother platform,
-- e.g. name_ar 'فرع اللغة الفرنسية', branch_title 'الجنرال في اللغة الفرنسية'.
create table if not exists public.branches (
  id           uuid primary key default gen_random_uuid(),
  name_ar      text not null,
  branch_title text unique,
  subject_name text,
  color        text,  -- primary brand hex, e.g. '#087F83' (Deep Turquoise)
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

-- One row per subject per stage (المرحلة الإعدادية / المرحلة الثانوية);
-- stage_label drives the registration form's stage -> grade -> subject filter.
create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references public.branches (id) on delete cascade,
  name_ar     text not null,
  stage_label text check (stage_label in ('المرحلة الإعدادية', 'المرحلة الثانوية')),
  created_at  timestamptz not null default now(),
  unique (branch_id, name_ar, stage_label)
);

-- profile_id is nullable: the academy can register a teacher/student/parent
-- before that person ever signs up. Link it later (see BOOTSTRAP-ADMIN.md).
create table if not exists public.teachers (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name  text not null,
  phone      text,
  subject_id uuid not null references public.subjects (id),
  created_at timestamptz not null default now()
);

create table if not exists public.parents (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name  text not null,
  phone      text,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid unique references public.profiles (id) on delete set null,
  code        text unique,
  full_name   text not null,
  phone       text,
  grade_label text,  -- v1 label, e.g. 'الصف الأول الثانوي'
  stage_label text,  -- v1 label, e.g. 'المرحلة الثانوية'
  branch_id   uuid references public.branches (id) on delete set null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.student_parents (
  student_id uuid not null references public.students (id) on delete cascade,
  parent_id  uuid not null references public.parents (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, parent_id)
);

create table if not exists public."groups" (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  branch_id     uuid references public.branches (id) on delete set null,
  subject_id    uuid references public.subjects (id) on delete set null,
  teacher_id    uuid references public.teachers (id) on delete set null,
  grade_label   text,
  schedule_text text,  -- human text in v1, e.g. 'السبت والثلاثاء ٦ مساءً'
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.group_students (
  group_id   uuid not null references public."groups" (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, student_id)
);

create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public."groups" (id) on delete cascade,
  session_date date not null default current_date,
  title        text,
  created_at   timestamptz not null default now()
);

create table if not exists public.attendance (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  status     text not null
             check (status in ('present', 'absent', 'late', 'excused', 'left_early')),
  note       text,
  created_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create table if not exists public.subscriptions (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  month_label text not null,  -- v1 label, e.g. 'يناير ٢٠٢٧' or '2027-01'
  amount      numeric(12, 2) not null default 0 check (amount >= 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  status      text not null default 'unpaid'
              check (status in ('unpaid', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  created_at  timestamptz not null default now()
);

create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  amount          numeric(12, 2) not null check (amount > 0),
  method          text not null default 'cash',
  receipt_no      text unique,
  paid_at         timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  category     text not null,
  amount       numeric(12, 2) not null check (amount > 0),
  note         text,
  expense_date date not null default current_date,
  created_at   timestamptz not null default now()
);

create table if not exists public.lessons (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public."groups" (id) on delete cascade,
  title       text not null,
  body        text,
  lesson_date date,
  created_at  timestamptz not null default now()
);

create table if not exists public.assignments (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public."groups" (id) on delete cascade,
  title      text not null,
  body       text,
  due_date   date,
  created_at timestamptz not null default now()
);

create table if not exists public.exams (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public."groups" (id) on delete cascade,
  title      text not null,
  exam_date  date,
  max_score  numeric(8, 2) check (max_score is null or max_score > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text,
  audience   text not null default 'all'
             check (audience in ('all', 'admin', 'teacher', 'student', 'parent')),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid not null references public.parents (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  title      text not null,
  body       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

-- Public sign-up requests from the landing page (anon INSERT only, §4).
create table if not exists public.registration_requests (
  id           uuid primary key default gen_random_uuid(),
  student_name text not null,
  parent_name  text,
  phone        text not null,
  stage_label  text,
  grade_label  text,
  subject_id   uuid references public.subjects (id) on delete set null,
  subject_name text,
  branch_id    uuid references public.branches (id) on delete set null,
  note         text,
  status       text not null default 'new'
               check (status in ('new', 'contacted', 'accepted', 'rejected')),
  created_at   timestamptz not null default now()
);

-- Idempotent column upgrades (safe if an earlier version already ran).
alter table public.subjects
  add column if not exists stage_label text
  check (stage_label in ('المرحلة الإعدادية', 'المرحلة الثانوية'));
alter table public.subjects drop constraint if exists subjects_branch_id_name_ar_key;
create unique index if not exists subjects_branch_name_stage_uidx
  on public.subjects (branch_id, name_ar, stage_label);
alter table public.registration_requests add column if not exists stage_label  text;
alter table public.registration_requests add column if not exists subject_id   uuid references public.subjects (id) on delete set null;
alter table public.registration_requests add column if not exists subject_name text;

-- Indexes for the foreign keys / lookups the app and policies use most.
create index if not exists idx_subjects_branch        on public.subjects (branch_id);
create index if not exists idx_teachers_subject       on public.teachers (subject_id);
create index if not exists idx_students_branch        on public.students (branch_id);
create index if not exists idx_student_parents_parent on public.student_parents (parent_id);
create index if not exists idx_groups_branch          on public."groups" (branch_id);
create index if not exists idx_groups_subject         on public."groups" (subject_id);
create index if not exists idx_groups_teacher         on public."groups" (teacher_id);
create index if not exists idx_group_students_student on public.group_students (student_id);
create index if not exists idx_sessions_group_date    on public.sessions (group_id, session_date);
create index if not exists idx_attendance_student     on public.attendance (student_id);
create index if not exists idx_subscriptions_student  on public.subscriptions (student_id);
create index if not exists idx_payments_subscription  on public.payments (subscription_id);
create index if not exists idx_expenses_date          on public.expenses (expense_date);
create index if not exists idx_lessons_group          on public.lessons (group_id);
create index if not exists idx_assignments_group      on public.assignments (group_id);
create index if not exists idx_exams_group            on public.exams (group_id);
create index if not exists idx_notifications_parent   on public.notifications (parent_id, is_read);
create index if not exists idx_registration_status    on public.registration_requests (status, created_at);

-- ============================================================================
-- 2. HELPER FUNCTIONS
-- All SECURITY DEFINER + STABLE with a fixed search_path. Because they run
-- as the function owner, the lookups inside bypass RLS — that is what keeps
-- policies from recursing (e.g. a policy on profiles calling is_admin(),
-- which itself reads profiles; or groups <-> group_students cross-checks).
-- They only ever answer questions about the CURRENT user (auth.uid()).
-- ============================================================================

create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
$$;

create or replace function public.my_teacher_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.teachers where profile_id = auth.uid()
$$;

create or replace function public.my_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.students where profile_id = auth.uid()
$$;

create or replace function public.my_parent_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.parents where profile_id = auth.uid()
$$;

-- Cross-table checks used by policies (also security definer, same reason:
-- they read groups/group_students/student_parents without re-entering RLS).

create or replace function public.is_teacher_of_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public."groups" g
    where g.id = p_group_id and g.teacher_id = public.my_teacher_id()
  )
$$;

create or replace function public.is_student_in_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_students gs
    where gs.group_id = p_group_id and gs.student_id = public.my_student_id()
  )
$$;

create or replace function public.is_parent_of_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.student_parents sp
    where sp.student_id = p_student_id and sp.parent_id = public.my_parent_id()
  )
$$;

create or replace function public.is_teacher_of_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_students gs
    join public."groups" g on g.id = gs.group_id
    where gs.student_id = p_student_id
      and g.teacher_id = public.my_teacher_id()
  )
$$;

create or replace function public.is_teacher_of_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.sessions s
    join public."groups" g on g.id = s.group_id
    where s.id = p_session_id
      and g.teacher_id = public.my_teacher_id()
  )
$$;

-- A teacher may record attendance only for a session of their own group
-- AND only for a student who belongs to that group.
create or replace function public.teacher_can_record_attendance(
  p_session_id uuid,
  p_student_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.sessions s
    join public."groups" g on g.id = s.group_id
    join public.group_students gs
      on gs.group_id = g.id and gs.student_id = p_student_id
    where s.id = p_session_id
      and g.teacher_id = public.my_teacher_id()
  )
$$;

-- Session belongs to a group the current student is in, or to a group
-- containing one of the current parent's children (so attendance rows can
-- be shown with their session date/title).
create or replace function public.can_read_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.sessions s
    join public.group_students gs on gs.group_id = s.group_id
    where s.id = p_session_id
      and (
        gs.student_id = public.my_student_id()
        or public.is_parent_of_student(gs.student_id)
      )
  )
$$;

-- Subscription belongs to the current student or to one of the current
-- parent's children (used for payments, which hang off a subscription).
create or replace function public.can_read_subscription(p_subscription_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions sub
    where sub.id = p_subscription_id
      and (
        sub.student_id = public.my_student_id()
        or public.is_parent_of_student(sub.student_id)
      )
  )
$$;

-- Helpers are for signed-in users (policies run as the caller).
-- Anon policies below deliberately call no helper functions.
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.my_teacher_id() from public, anon;
revoke execute on function public.my_student_id() from public, anon;
revoke execute on function public.my_parent_id() from public, anon;
revoke execute on function public.is_teacher_of_group(uuid) from public, anon;
revoke execute on function public.is_student_in_group(uuid) from public, anon;
revoke execute on function public.is_parent_of_student(uuid) from public, anon;
revoke execute on function public.is_teacher_of_student(uuid) from public, anon;
revoke execute on function public.is_teacher_of_session(uuid) from public, anon;
revoke execute on function public.teacher_can_record_attendance(uuid, uuid) from public, anon;
revoke execute on function public.can_read_session(uuid) from public, anon;
revoke execute on function public.can_read_subscription(uuid) from public, anon;

grant execute on function public.my_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_teacher_id() to authenticated;
grant execute on function public.my_student_id() to authenticated;
grant execute on function public.my_parent_id() to authenticated;
grant execute on function public.is_teacher_of_group(uuid) to authenticated;
grant execute on function public.is_student_in_group(uuid) to authenticated;
grant execute on function public.is_parent_of_student(uuid) to authenticated;
grant execute on function public.is_teacher_of_student(uuid) to authenticated;
grant execute on function public.is_teacher_of_session(uuid) to authenticated;
grant execute on function public.teacher_can_record_attendance(uuid, uuid) to authenticated;
grant execute on function public.can_read_session(uuid) to authenticated;
grant execute on function public.can_read_subscription(uuid) to authenticated;

-- ============================================================================
-- 3. ENABLE RLS + TABLE GRANTS
-- Grants open the door; RLS policies (§4) decide which rows. This mirrors
-- Supabase defaults and makes the file work even if defaults were changed.
-- ============================================================================

alter table public.profiles              enable row level security;
alter table public.branches              enable row level security;
alter table public.subjects              enable row level security;
alter table public.teachers              enable row level security;
alter table public.parents               enable row level security;
alter table public.students              enable row level security;
alter table public.student_parents       enable row level security;
alter table public."groups"              enable row level security;
alter table public.group_students        enable row level security;
alter table public.sessions              enable row level security;
alter table public.attendance            enable row level security;
alter table public.subscriptions         enable row level security;
alter table public.payments              enable row level security;
alter table public.expenses              enable row level security;
alter table public.lessons               enable row level security;
alter table public.assignments           enable row level security;
alter table public.exams                 enable row level security;
alter table public.announcements         enable row level security;
alter table public.notifications         enable row level security;
alter table public.registration_requests enable row level security;

grant usage on schema public to anon, authenticated;

-- Public landing page: read active branches/subjects, submit a request.
grant select on public.branches, public.subjects to anon;
grant insert on public.registration_requests to anon;

-- Signed-in users: RLS below restricts every row/action per role.
grant select, insert, update, delete on
  public.profiles, public.branches, public.subjects, public.teachers,
  public.parents, public.students, public.student_parents, public."groups",
  public.group_students, public.sessions, public.attendance,
  public.subscriptions, public.payments, public.expenses, public.lessons,
  public.assignments, public.exams, public.announcements,
  public.notifications, public.registration_requests
to authenticated;

-- ============================================================================
-- 4. RLS POLICIES
-- Shape: one FOR ALL admin policy per table, then narrow per-role policies.
-- Policies are permissive and OR together, so admin access is never reduced
-- by the narrower ones. DROP IF EXISTS first keeps the file re-runnable.
--
--   admin   : full access everywhere.
--   anon    : SELECT active branches + their subjects;
--             INSERT registration_requests (status forced to 'new').
--             No SELECT on registration_requests — the client must insert
--             WITHOUT requesting the row back (no .select() after insert).
--   teacher : own teacher row/profile, own groups and everything in them
--             (roster, sessions, attendance, lessons, assignments, exams),
--             students of own groups. Writes: sessions, attendance,
--             lessons, assignments, exams for own groups only.
--   student : own row/profile, own groups, own attendance, own
--             subscriptions/payments, lessons/assignments/exams of own
--             groups, announcements for 'all'/'student'.
--   parent  : own row/profile, own children, their attendance,
--             subscriptions/payments, own notifications (may mark read),
--             announcements for 'all'/'parent'.
-- Students/parents may also SELECT sessions of their (children's) groups
-- so attendance can be displayed with its date/title.
-- ============================================================================

-- ---- profiles --------------------------------------------------------------
-- No self-INSERT (the auth trigger creates the row) and no self-UPDATE
-- (prevents role self-escalation); admins manage profiles.
drop policy if exists admin_all on public.profiles;
create policy admin_all on public.profiles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists select_own on public.profiles;
create policy select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

-- ---- branches --------------------------------------------------------------
drop policy if exists admin_all on public.branches;
create policy admin_all on public.branches
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists public_select_active on public.branches;
create policy public_select_active on public.branches
  for select to anon, authenticated
  using (is_active);

-- ---- subjects --------------------------------------------------------------
drop policy if exists admin_all on public.subjects;
create policy admin_all on public.subjects
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists public_select_active_branch on public.subjects;
create policy public_select_active_branch on public.subjects
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.branches b
      where b.id = subjects.branch_id and b.is_active
    )
  );

-- ---- teachers --------------------------------------------------------------
drop policy if exists admin_all on public.teachers;
create policy admin_all on public.teachers
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own on public.teachers;
create policy teacher_select_own on public.teachers
  for select to authenticated
  using (id = public.my_teacher_id());

-- ---- parents ---------------------------------------------------------------
drop policy if exists admin_all on public.parents;
create policy admin_all on public.parents
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists parent_select_own on public.parents;
create policy parent_select_own on public.parents
  for select to authenticated
  using (id = public.my_parent_id());

-- ---- students --------------------------------------------------------------
drop policy if exists admin_all on public.students;
create policy admin_all on public.students
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_students on public.students;
create policy teacher_select_own_students on public.students
  for select to authenticated
  using (public.is_teacher_of_student(id));

drop policy if exists student_select_own on public.students;
create policy student_select_own on public.students
  for select to authenticated
  using (id = public.my_student_id());

drop policy if exists parent_select_children on public.students;
create policy parent_select_children on public.students
  for select to authenticated
  using (public.is_parent_of_student(id));

-- ---- student_parents -------------------------------------------------------
drop policy if exists admin_all on public.student_parents;
create policy admin_all on public.student_parents
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists parent_select_own_links on public.student_parents;
create policy parent_select_own_links on public.student_parents
  for select to authenticated
  using (parent_id = public.my_parent_id());

drop policy if exists student_select_own_links on public.student_parents;
create policy student_select_own_links on public.student_parents
  for select to authenticated
  using (student_id = public.my_student_id());

-- ---- groups ----------------------------------------------------------------
drop policy if exists admin_all on public."groups";
create policy admin_all on public."groups"
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own on public."groups";
create policy teacher_select_own on public."groups"
  for select to authenticated
  using (teacher_id = public.my_teacher_id());

drop policy if exists student_select_own on public."groups";
create policy student_select_own on public."groups"
  for select to authenticated
  using (public.is_student_in_group(id));

-- ---- group_students --------------------------------------------------------
drop policy if exists admin_all on public.group_students;
create policy admin_all on public.group_students
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_groups on public.group_students;
create policy teacher_select_own_groups on public.group_students
  for select to authenticated
  using (public.is_teacher_of_group(group_id));

drop policy if exists student_select_own on public.group_students;
create policy student_select_own on public.group_students
  for select to authenticated
  using (student_id = public.my_student_id());

-- ---- sessions --------------------------------------------------------------
drop policy if exists admin_all on public.sessions;
create policy admin_all on public.sessions
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_groups on public.sessions;
create policy teacher_select_own_groups on public.sessions
  for select to authenticated
  using (public.is_teacher_of_group(group_id));

drop policy if exists teacher_insert_own_groups on public.sessions;
create policy teacher_insert_own_groups on public.sessions
  for insert to authenticated
  with check (public.is_teacher_of_group(group_id));

drop policy if exists teacher_update_own_groups on public.sessions;
create policy teacher_update_own_groups on public.sessions
  for update to authenticated
  using (public.is_teacher_of_group(group_id))
  with check (public.is_teacher_of_group(group_id));

drop policy if exists student_parent_select on public.sessions;
create policy student_parent_select on public.sessions
  for select to authenticated
  using (public.can_read_session(id));

-- ---- attendance ------------------------------------------------------------
drop policy if exists admin_all on public.attendance;
create policy admin_all on public.attendance
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_groups on public.attendance;
create policy teacher_select_own_groups on public.attendance
  for select to authenticated
  using (public.is_teacher_of_session(session_id));

drop policy if exists teacher_insert_own_groups on public.attendance;
create policy teacher_insert_own_groups on public.attendance
  for insert to authenticated
  with check (public.teacher_can_record_attendance(session_id, student_id));

drop policy if exists teacher_update_own_groups on public.attendance;
create policy teacher_update_own_groups on public.attendance
  for update to authenticated
  using (public.is_teacher_of_session(session_id))
  with check (public.teacher_can_record_attendance(session_id, student_id));

drop policy if exists student_select_own on public.attendance;
create policy student_select_own on public.attendance
  for select to authenticated
  using (student_id = public.my_student_id());

drop policy if exists parent_select_children on public.attendance;
create policy parent_select_children on public.attendance
  for select to authenticated
  using (public.is_parent_of_student(student_id));

-- ---- subscriptions ---------------------------------------------------------
drop policy if exists admin_all on public.subscriptions;
create policy admin_all on public.subscriptions
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists student_select_own on public.subscriptions;
create policy student_select_own on public.subscriptions
  for select to authenticated
  using (student_id = public.my_student_id());

drop policy if exists parent_select_children on public.subscriptions;
create policy parent_select_children on public.subscriptions
  for select to authenticated
  using (public.is_parent_of_student(student_id));

-- ---- payments --------------------------------------------------------------
drop policy if exists admin_all on public.payments;
create policy admin_all on public.payments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists student_parent_select on public.payments;
create policy student_parent_select on public.payments
  for select to authenticated
  using (public.can_read_subscription(subscription_id));

-- ---- expenses (admin only) -------------------------------------------------
drop policy if exists admin_all on public.expenses;
create policy admin_all on public.expenses
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- lessons ---------------------------------------------------------------
drop policy if exists admin_all on public.lessons;
create policy admin_all on public.lessons
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_groups on public.lessons;
create policy teacher_select_own_groups on public.lessons
  for select to authenticated
  using (public.is_teacher_of_group(group_id));

drop policy if exists teacher_insert_own_groups on public.lessons;
create policy teacher_insert_own_groups on public.lessons
  for insert to authenticated
  with check (public.is_teacher_of_group(group_id));

drop policy if exists teacher_update_own_groups on public.lessons;
create policy teacher_update_own_groups on public.lessons
  for update to authenticated
  using (public.is_teacher_of_group(group_id))
  with check (public.is_teacher_of_group(group_id));

drop policy if exists student_select_own_groups on public.lessons;
create policy student_select_own_groups on public.lessons
  for select to authenticated
  using (public.is_student_in_group(group_id));

-- ---- assignments -----------------------------------------------------------
drop policy if exists admin_all on public.assignments;
create policy admin_all on public.assignments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_groups on public.assignments;
create policy teacher_select_own_groups on public.assignments
  for select to authenticated
  using (public.is_teacher_of_group(group_id));

drop policy if exists teacher_insert_own_groups on public.assignments;
create policy teacher_insert_own_groups on public.assignments
  for insert to authenticated
  with check (public.is_teacher_of_group(group_id));

drop policy if exists teacher_update_own_groups on public.assignments;
create policy teacher_update_own_groups on public.assignments
  for update to authenticated
  using (public.is_teacher_of_group(group_id))
  with check (public.is_teacher_of_group(group_id));

drop policy if exists student_select_own_groups on public.assignments;
create policy student_select_own_groups on public.assignments
  for select to authenticated
  using (public.is_student_in_group(group_id));

-- ---- exams -----------------------------------------------------------------
drop policy if exists admin_all on public.exams;
create policy admin_all on public.exams
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists teacher_select_own_groups on public.exams;
create policy teacher_select_own_groups on public.exams
  for select to authenticated
  using (public.is_teacher_of_group(group_id));

drop policy if exists teacher_insert_own_groups on public.exams;
create policy teacher_insert_own_groups on public.exams
  for insert to authenticated
  with check (public.is_teacher_of_group(group_id));

drop policy if exists teacher_update_own_groups on public.exams;
create policy teacher_update_own_groups on public.exams
  for update to authenticated
  using (public.is_teacher_of_group(group_id))
  with check (public.is_teacher_of_group(group_id));

drop policy if exists student_select_own_groups on public.exams;
create policy student_select_own_groups on public.exams
  for select to authenticated
  using (public.is_student_in_group(group_id));

-- ---- announcements ---------------------------------------------------------
drop policy if exists admin_all on public.announcements;
create policy admin_all on public.announcements
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists select_for_audience on public.announcements;
create policy select_for_audience on public.announcements
  for select to authenticated
  using (audience = 'all' or audience = public.my_role());

-- ---- notifications ---------------------------------------------------------
drop policy if exists admin_all on public.notifications;
create policy admin_all on public.notifications
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists parent_select_own on public.notifications;
create policy parent_select_own on public.notifications
  for select to authenticated
  using (parent_id = public.my_parent_id());

-- Parent may update own notifications; the guard trigger in §5 restricts
-- non-admin updates to the is_read flag only.
drop policy if exists parent_update_own on public.notifications;
create policy parent_update_own on public.notifications
  for update to authenticated
  using (parent_id = public.my_parent_id())
  with check (parent_id = public.my_parent_id());

-- ---- registration_requests -------------------------------------------------
drop policy if exists admin_all on public.registration_requests;
create policy admin_all on public.registration_requests
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists public_insert on public.registration_requests;
create policy public_insert on public.registration_requests
  for insert to anon, authenticated
  with check (status = 'new');

-- ============================================================================
-- 5. TRIGGERS
-- ============================================================================

-- Every new auth user gets a profile with role 'student' (least privilege).
-- full_name/phone come from sign-up metadata when the app provides them:
--   supabase.auth.signUp({ email, password,
--     options: { data: { full_name: '...', phone: '...' } } })
-- The FIRST admin is promoted manually once — see BOOTSTRAP-ADMIN.md.
-- There is deliberately no way to self-register as admin/teacher/parent.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    nullif(trim(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Notifications: a parent may only flip is_read on their own rows.
-- RLS alone cannot restrict which columns change, so this guard does it.
-- Admins (and the SQL editor / service role, where auth.uid() is null)
-- are unrestricted.
create or replace function public.guard_notification_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.parent_id  is distinct from old.parent_id
       or new.student_id is distinct from old.student_id
       or new.title      is distinct from old.title
       or new.body       is distinct from old.body
       or new.created_at is distinct from old.created_at then
      raise exception 'parents may only update is_read on notifications';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_notification_update() from public, anon, authenticated;

drop trigger if exists guard_notification_update on public.notifications;
create trigger guard_notification_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

-- ============================================================================
-- 6. SEED — academic structure: branches per subject (French = «الجنرال في اللغة الفرنسية»)
--    + subjects for المرحلة الإعدادية and المرحلة الثانوية (Egyptian curriculum).
-- Identity: Turquoise & Coral – Modern Elegance; Deep Turquoise #087F83 (stored in branches.color), Soft Turquoise #A8DCD7, Coral Red #F05A5A, Warm Cream #FFF8EF, Charcoal #263238, Muted Gold #C6A15B.
-- Idempotent via the unique constraints on branches(branch_title) and
-- subjects(branch_id, name_ar, stage_label). Re-running never duplicates.
-- ============================================================================

insert into public.branches (name_ar, branch_title, subject_name, color, is_active) values
  ('فرع اللغة الفرنسية', 'الجنرال في اللغة الفرنسية', 'اللغة الفرنسية', '#087F83', true),
  ('فرع اللغة العربية', 'اللغة العربية', 'اللغة العربية', '#087F83', true),
  ('فرع اللغة الإنجليزية', 'اللغة الإنجليزية', 'اللغة الإنجليزية', '#087F83', true),
  ('فرع الرياضيات', 'الرياضيات', 'الرياضيات', '#087F83', true),
  ('فرع العلوم', 'العلوم', 'العلوم', '#087F83', true),
  ('فرع الدراسات الاجتماعية', 'الدراسات الاجتماعية', 'الدراسات الاجتماعية', '#087F83', true),
  ('فرع التربية الدينية', 'التربية الدينية', 'التربية الدينية', '#087F83', true),
  ('فرع الحاسب الآلي', 'الحاسب الآلي', 'الحاسب الآلي', '#087F83', true),
  ('فرع الفيزياء', 'الفيزياء', 'الفيزياء', '#087F83', true),
  ('فرع الكيمياء', 'الكيمياء', 'الكيمياء', '#087F83', true),
  ('فرع الأحياء', 'الأحياء', 'الأحياء', '#087F83', true),
  ('فرع التاريخ', 'التاريخ', 'التاريخ', '#087F83', true),
  ('فرع الجغرافيا', 'الجغرافيا', 'الجغرافيا', '#087F83', true),
  ('فرع الفلسفة والمنطق', 'الفلسفة والمنطق', 'الفلسفة والمنطق', '#087F83', true),
  ('فرع اللغة الألمانية', 'اللغة الألمانية', 'اللغة الألمانية', '#087F83', true)
on conflict (branch_title) do nothing;

-- Subjects per stage — Egyptian preparatory (إعدادي) and secondary (ثانوي).
insert into public.subjects (branch_id, name_ar, stage_label)
select b.id, v.subject_name, v.stage_label
from (values
  ('اللغة العربية', 'اللغة العربية', 'المرحلة الإعدادية'),
  ('اللغة الإنجليزية', 'اللغة الإنجليزية', 'المرحلة الإعدادية'),
  ('الرياضيات', 'الرياضيات', 'المرحلة الإعدادية'),
  ('العلوم', 'العلوم', 'المرحلة الإعدادية'),
  ('الدراسات الاجتماعية', 'الدراسات الاجتماعية', 'المرحلة الإعدادية'),
  ('التربية الدينية', 'التربية الدينية', 'المرحلة الإعدادية'),
  ('الحاسب الآلي', 'الحاسب الآلي وتكنولوجيا المعلومات', 'المرحلة الإعدادية'),
  ('اللغة العربية', 'اللغة العربية', 'المرحلة الثانوية'),
  ('اللغة الإنجليزية', 'اللغة الإنجليزية', 'المرحلة الثانوية'),
  ('الجنرال في اللغة الفرنسية', 'اللغة الفرنسية', 'المرحلة الثانوية'),
  ('اللغة الألمانية', 'اللغة الألمانية', 'المرحلة الثانوية'),
  ('الرياضيات', 'الرياضيات', 'المرحلة الثانوية'),
  ('الفيزياء', 'الفيزياء', 'المرحلة الثانوية'),
  ('الكيمياء', 'الكيمياء', 'المرحلة الثانوية'),
  ('الأحياء', 'الأحياء', 'المرحلة الثانوية'),
  ('التاريخ', 'التاريخ', 'المرحلة الثانوية'),
  ('الجغرافيا', 'الجغرافيا', 'المرحلة الثانوية'),
  ('الفلسفة والمنطق', 'الفلسفة والمنطق', 'المرحلة الثانوية'),
  ('التربية الدينية', 'التربية الدينية', 'المرحلة الثانوية'),
  ('الحاسب الآلي', 'الحاسب الآلي', 'المرحلة الثانوية')
) as v(branch_title, subject_name, stage_label)
join public.branches b on b.branch_title = v.branch_title
on conflict (branch_id, name_ar, stage_label) do nothing;

-- ============================================================================
-- Done. Next: BOOTSTRAP-ADMIN.md — sign up in the app, then promote the
-- first admin with one UPDATE in the SQL editor.
-- ============================================================================
