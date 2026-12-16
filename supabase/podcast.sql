-- ============================================================================
-- مَدار بودكاست — مخطط موسّع وآمن للتكرار
-- ----------------------------------------------------------------------------
-- يُشغَّل في Supabase SQL Editor بعد موافقة محمود، وبعد migration.sql
-- (يعتمد على public.profiles وpublic.is_admin()).
--
-- ضمانات هذا الملف:
--   * لا يحذف جداول أو بيانات، ولا يزرع برامج/حلقات/مقدمين وهميين.
--   * البذرة الوحيدة هي التصنيفات السبعة المطلوبة، بـ ON CONFLICT DO NOTHING.
--   * متوافق مع الجداول الحالية podcast_categories/programs/episodes:
--     ينشئها إن غابت، ويضيف الأعمدة الجديدة فقط إن وُجدت من قبل.
--   * الجدولة: status='scheduled' + published_at في المستقبل = مخفي،
--     ويصبح مقروءًا تلقائيًا عند وصول published_at (بلا مهمة مجدولة).
--   * الحلقات exclusive: لا يقرأها الزائر إطلاقًا (لا الصف ولا audio_path)،
--     بل المسجّلون فقط. تنبيه: حاوية podcast-media عامة القراءة بطلب
--     التصميم الحالي، فمن يعرف رابط ملف حصري مباشرة يستطيع فتحه؛
--     الحماية الحقيقية للملفات الحصرية تحتاج حاوية خاصة وروابط موقّعة.
--   * المحرر (podcast_editor) يدير المسودات، ولا ينشر/يجدول/يعدّل
--     المنشور إلا إذا كان podcast_can_publish = true. المدير كل شيء.
-- ============================================================================

begin;

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ============================================================================
-- 1) صلاحيات المحرر على profiles + دوال الصلاحية
-- ============================================================================

alter table public.profiles
  add column if not exists podcast_editor boolean not null default false;
alter table public.profiles
  add column if not exists podcast_can_publish boolean not null default false;

comment on column public.profiles.podcast_editor is
  'محرر بودكاست مَدار: يدير المسودات والمحتوى غير المنشور.';
comment on column public.profiles.podcast_can_publish is
  'يسمح لمحرر البودكاست بالنشر والجدولة وتعديل المنشور. بلا أثر دون podcast_editor.';

create or replace function public.is_podcast_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and podcast_editor = true
  )
$$;

-- «مدير البودكاست» = مدير المنصة أو محرر بودكاست.
create or replace function public.is_podcast_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_podcast_editor()
$$;

create or replace function public.can_publish_podcast()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and podcast_editor = true
      and podcast_can_publish = true
  )
$$;

revoke execute on function public.is_podcast_editor() from public, anon;
revoke execute on function public.is_podcast_manager() from public, anon;
revoke execute on function public.can_publish_podcast() from public, anon;
grant execute on function public.is_podcast_editor() to authenticated;
grant execute on function public.is_podcast_manager() to authenticated;
grant execute on function public.can_publish_podcast() to authenticated;

-- حارس: لا أحد يمنح نفسه صلاحية المحرر/النشر؛ المدير أو النظام فقط.
create or replace function public.podcast_guard_profile_flags()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_old_editor boolean := false;
  v_old_can_publish boolean := false;
begin
  if tg_op = 'UPDATE' then
    v_old_editor := coalesce(old.podcast_editor, false);
    v_old_can_publish := coalesce(old.podcast_can_publish, false);
  end if;

  if coalesce(new.podcast_editor, false) is not distinct from v_old_editor
     and coalesce(new.podcast_can_publish, false) is not distinct from v_old_can_publish then
    return new;
  end if;

  -- SQL Editor / service role: auth.uid() فارغ.
  if v_actor is null or public.is_admin() then
    return new;
  end if;

  raise exception 'podcast_flags_change_forbidden';
end;
$$;

revoke execute on function public.podcast_guard_profile_flags()
  from public, anon, authenticated;
drop trigger if exists podcast_guard_profile_flags_trg on public.profiles;
create trigger podcast_guard_profile_flags_trg
  before insert or update of podcast_editor, podcast_can_publish
  on public.profiles
  for each row execute function public.podcast_guard_profile_flags();

-- ============================================================================
-- 2) الجداول الأساسية (إنشاء إن غابت + أعمدة موسّعة إن وُجدت)
-- ============================================================================

create table if not exists public.podcast_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  icon text,
  accent_color text,
  sort_order int not null default 0,
  status text not null default 'active'
    check (status in ('active', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.podcast_presenters (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  display_name text not null,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  headline text,
  bio text,
  photo_url text,
  website_url text,
  social_links jsonb not null default '{}'::jsonb
    check (jsonb_typeof(social_links) = 'object'),
  is_visible boolean not null default true,
  featured boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.podcast_presenters is
  'مقدمو بودكاست مَدار. الزائر يقرأ الظاهرين فقط (is_visible).';

create table if not exists public.podcast_programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  short_description text,
  description text,
  cover_image text,
  category_id uuid references public.podcast_categories(id) on delete set null,
  presenter_id uuid references public.podcast_presenters(id) on delete set null,
  host_name text,
  keywords text[] not null default '{}',
  seo_title text,
  seo_description text,
  -- status = حالة النشر/الجدولة (متوافقة مع الواجهة الحالية).
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  -- program_status = دورة حياة البرنامج نفسه.
  program_status text not null default 'draft'
    constraint podcast_programs_program_status_check
    check (program_status in ('draft', 'published', 'paused', 'completed', 'archived')),
  featured boolean not null default false,
  sort_order int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.podcast_seasons (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null
    references public.podcast_programs(id) on delete cascade,
  title text not null,
  slug text check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  season_number int check (season_number is null or season_number > 0),
  description text,
  cover_image text,
  starts_on date,
  ends_on date,
  status text not null default 'draft'
    constraint podcast_seasons_status_check
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  sort_order int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.podcast_seasons is
  'مواسم برامج البودكاست. حذف موسم لا يحذف حلقاته (season_id يصبح null).';

create table if not exists public.podcast_episodes (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references public.podcast_programs(id) on delete cascade,
  season_id uuid references public.podcast_seasons(id) on delete set null,
  presenter_id uuid references public.podcast_presenters(id) on delete set null,
  title text not null,
  slug text not null unique,
  short_description text,
  description text,
  -- audio_source: رابط خارجي قديم/بديل. audio_path: مسار داخل podcast-media.
  audio_source text,
  audio_path text,
  audio_file_name text,
  audio_mime text check (audio_mime is null or audio_mime like 'audio/%'),
  audio_size_bytes bigint
    check (audio_size_bytes is null or audio_size_bytes >= 0),
  cover_image text,
  duration_seconds int
    check (duration_seconds is null or duration_seconds >= 0),
  season_number int,
  episode_number int,
  host_name text,
  guest_names text,
  tags text[] not null default '{}',
  transcript text,
  references_text text,
  access_type text not null default 'free'
    constraint podcast_episodes_access_type_check
    check (access_type in ('free', 'exclusive')),
  picks boolean not null default false,
  seo_title text,
  seo_description text,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.podcast_episodes.picks is
  'اختيارات مَدار (picks): حلقة مختارة للعرض المميز.';
comment on column public.podcast_episodes.access_type is
  'free للجميع، exclusive للمسجلين فقط في قراءة الصف (انظر تنبيه الحاوية العامة).';

-- توسعة الجداول القائمة من النسخة الأساسية دون المساس ببياناتها.
alter table public.podcast_categories
  add column if not exists description text,
  add column if not exists icon text,
  add column if not exists accent_color text,
  add column if not exists sort_order int not null default 0,
  add column if not exists status text not null default 'active',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.podcast_programs
  add column if not exists presenter_id uuid
    references public.podcast_presenters(id) on delete set null,
  add column if not exists keywords text[] not null default '{}',
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists program_status text not null default 'draft',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.podcast_episodes
  add column if not exists season_id uuid
    references public.podcast_seasons(id) on delete set null,
  add column if not exists presenter_id uuid
    references public.podcast_presenters(id) on delete set null,
  add column if not exists audio_path text,
  add column if not exists audio_file_name text,
  add column if not exists audio_mime text,
  add column if not exists audio_size_bytes bigint,
  add column if not exists transcript text,
  add column if not exists references_text text,
  add column if not exists access_type text not null default 'free',
  add column if not exists picks boolean not null default false,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- توافق دورة الحياة مع حالة النشر القائمة (مرة واحدة فعليًا؛
-- التكرار لا يغيّر صفوفًا مضبوطة يدويًا على paused/completed).
update public.podcast_programs
set program_status = 'published'
where program_status = 'draft'
  and status in ('published', 'scheduled');

update public.podcast_programs
set program_status = 'archived'
where program_status = 'draft'
  and status = 'archived';

-- قيود مسماة للأعمدة المضافة لجداول قائمة (لا تُكرَّر عند إعادة التشغيل).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'podcast_programs_program_status_check'
      and conrelid = 'public.podcast_programs'::regclass
  ) then
    alter table public.podcast_programs
      add constraint podcast_programs_program_status_check
      check (program_status in ('draft', 'published', 'paused', 'completed', 'archived'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'podcast_episodes_access_type_check'
      and conrelid = 'public.podcast_episodes'::regclass
  ) then
    alter table public.podcast_episodes
      add constraint podcast_episodes_access_type_check
      check (access_type in ('free', 'exclusive'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'podcast_episodes_audio_size_check'
      and conrelid = 'public.podcast_episodes'::regclass
  ) then
    alter table public.podcast_episodes
      add constraint podcast_episodes_audio_size_check
      check (audio_size_bytes is null or audio_size_bytes >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'podcast_episodes_audio_mime_check'
      and conrelid = 'public.podcast_episodes'::regclass
  ) then
    alter table public.podcast_episodes
      add constraint podcast_episodes_audio_mime_check
      check (audio_mime is null or audio_mime like 'audio/%');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'podcast_seasons_status_check'
      and conrelid = 'public.podcast_seasons'::regclass
  ) then
    alter table public.podcast_seasons
      add constraint podcast_seasons_status_check
      check (status in ('draft', 'scheduled', 'published', 'archived'));
  end if;
end;
$$;

-- ============================================================================
-- 3) جداول الربط والمستخدم والإحصائيات والإعدادات
-- ============================================================================

-- تصنيفات الحلقة (متعددة). حذف تصنيف يحذف رابط الربط فقط، لا الحلقة.
create table if not exists public.podcast_episode_categories (
  episode_id uuid not null
    references public.podcast_episodes(id) on delete cascade,
  category_id uuid not null
    references public.podcast_categories(id) on delete cascade,
  is_primary boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  primary key (episode_id, category_id)
);

create table if not exists public.podcast_favorites (
  user_id uuid not null
    references public.profiles(id) on delete cascade,
  episode_id uuid not null
    references public.podcast_episodes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);

create table if not exists public.podcast_listening_history (
  user_id uuid not null
    references public.profiles(id) on delete cascade,
  episode_id uuid not null
    references public.podcast_episodes(id) on delete cascade,
  position_seconds numeric not null default 0
    check (position_seconds >= 0),
  duration_seconds numeric
    check (duration_seconds is null or duration_seconds >= 0),
  progress_percent numeric
    generated always as (
      case
        when duration_seconds is null or duration_seconds <= 0 then null
        else least(100, greatest(0, (position_seconds / duration_seconds) * 100))
      end
    ) stored,
  completed boolean not null default false,
  play_count int not null default 0 check (play_count >= 0),
  last_played_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);

-- أحداث تشغيل خام للإحصائيات. إدخال فقط للعامة؛ القراءة للمدير/المحرر.
-- listened_seconds: ثوانٍ إضافية منذ الحدث السابق (أو إجمالي الجلسة في
-- حدث أخير واحد)، حتى لا يتضاعف المجموع بإرسال قيم تراكمية متكررة.
create table if not exists public.podcast_play_events (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null
    references public.podcast_episodes(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  anonymous_id text,
  session_id uuid,
  event_type text not null
    constraint podcast_play_events_event_type_check
    check (event_type in ('play', 'pause', 'resume', 'progress', 'seek', 'complete')),
  position_seconds numeric check (position_seconds is null or position_seconds >= 0),
  duration_seconds numeric check (duration_seconds is null or duration_seconds >= 0),
  listened_seconds numeric check (listened_seconds is null or listened_seconds >= 0),
  progress_percent numeric
    check (progress_percent is null or (progress_percent >= 0 and progress_percent <= 100)),
  playback_rate numeric check (playback_rate is null or playback_rate > 0),
  source text,
  created_at timestamptz not null default now()
);

comment on table public.podcast_play_events is
  'أحداث تشغيل البودكاست. لا قراءة عامة؛ الإحصائيات عبر podcast_episode_stats للمدير/المحرر فقط.';

-- إعدادات اختيارية بمفتاح/قيمة. لا بذرة افتراضية: الواجهة تملك قيمها
-- الاحتياطية، ومحمود يضيف ما يحتاجه فقط. is_public يتحكم بقراءة الزائر.
create table if not exists public.podcast_settings (
  key text primary key
    check (key ~ '^[a-z0-9]+([._-][a-z0-9]+)*$'),
  value jsonb not null default '{}'::jsonb,
  description text,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 4) فهارس
-- ============================================================================

create index if not exists idx_podcast_categories_status_sort
  on public.podcast_categories (status, sort_order, name);
create index if not exists idx_podcast_presenters_visible_sort
  on public.podcast_presenters (is_visible, sort_order, display_name);
create unique index if not exists idx_podcast_presenters_profile_unique
  on public.podcast_presenters (profile_id) where profile_id is not null;

create index if not exists idx_podcast_programs_category
  on public.podcast_programs (category_id, sort_order);
create index if not exists idx_podcast_programs_presenter
  on public.podcast_programs (presenter_id);
create index if not exists idx_podcast_programs_public
  on public.podcast_programs (status, program_status, published_at desc);
create index if not exists idx_podcast_programs_featured
  on public.podcast_programs (sort_order, published_at desc)
  where featured = true;
create index if not exists idx_podcast_programs_keywords
  on public.podcast_programs using gin (keywords);
create index if not exists idx_podcast_programs_title_trgm
  on public.podcast_programs using gin (title gin_trgm_ops);

create index if not exists idx_podcast_seasons_program
  on public.podcast_seasons (program_id, sort_order, season_number);
create index if not exists idx_podcast_seasons_public
  on public.podcast_seasons (status, published_at desc);
create unique index if not exists idx_podcast_seasons_program_number_unique
  on public.podcast_seasons (program_id, season_number)
  where season_number is not null;
create unique index if not exists idx_podcast_seasons_program_slug_unique
  on public.podcast_seasons (program_id, slug)
  where slug is not null;

create index if not exists idx_podcast_episodes_published
  on public.podcast_episodes (published_at desc)
  where status = 'published';
create index if not exists idx_podcast_episodes_public
  on public.podcast_episodes (status, access_type, published_at desc);
create index if not exists idx_podcast_episodes_program
  on public.podcast_episodes (program_id, published_at desc);
create index if not exists idx_podcast_episodes_season
  on public.podcast_episodes (season_id, episode_number, published_at desc);
create index if not exists idx_podcast_episodes_presenter
  on public.podcast_episodes (presenter_id, published_at desc);
create index if not exists idx_podcast_episodes_featured
  on public.podcast_episodes (published_at desc) where featured = true;
create index if not exists idx_podcast_episodes_picks
  on public.podcast_episodes (published_at desc) where picks = true;
create index if not exists idx_podcast_episodes_tags
  on public.podcast_episodes using gin (tags);
create index if not exists idx_podcast_episodes_title_trgm
  on public.podcast_episodes using gin (title gin_trgm_ops);

create index if not exists idx_podcast_episode_categories_category
  on public.podcast_episode_categories (category_id, sort_order, episode_id);
create unique index if not exists idx_podcast_episode_categories_one_primary
  on public.podcast_episode_categories (episode_id) where is_primary = true;

create index if not exists idx_podcast_favorites_episode
  on public.podcast_favorites (episode_id, created_at desc);
create index if not exists idx_podcast_favorites_user_created
  on public.podcast_favorites (user_id, created_at desc);
create index if not exists idx_podcast_history_episode
  on public.podcast_listening_history (episode_id, last_played_at desc);
create index if not exists idx_podcast_history_user_recent
  on public.podcast_listening_history (user_id, last_played_at desc);

create index if not exists idx_podcast_play_events_episode_created
  on public.podcast_play_events (episode_id, created_at desc);
create index if not exists idx_podcast_play_events_episode_type
  on public.podcast_play_events (episode_id, event_type, created_at desc);
create index if not exists idx_podcast_play_events_session
  on public.podcast_play_events (session_id, created_at)
  where session_id is not null;
create index if not exists idx_podcast_play_events_user_created
  on public.podcast_play_events (user_id, created_at desc)
  where user_id is not null;

create index if not exists idx_podcast_settings_public
  on public.podcast_settings (key) where is_public = true;

-- ============================================================================
-- 5) مشغّلات updated_at + تجهيز النشر/الجدولة وحراسة المحرر
-- ============================================================================

create or replace function public.podcast_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.podcast_set_updated_at()
  from public, anon, authenticated;

drop trigger if exists podcast_categories_set_updated_at on public.podcast_categories;
create trigger podcast_categories_set_updated_at
  before update on public.podcast_categories
  for each row execute function public.podcast_set_updated_at();

drop trigger if exists podcast_presenters_set_updated_at on public.podcast_presenters;
create trigger podcast_presenters_set_updated_at
  before update on public.podcast_presenters
  for each row execute function public.podcast_set_updated_at();

drop trigger if exists podcast_programs_set_updated_at on public.podcast_programs;
create trigger podcast_programs_set_updated_at
  before update on public.podcast_programs
  for each row execute function public.podcast_set_updated_at();

drop trigger if exists podcast_seasons_set_updated_at on public.podcast_seasons;
create trigger podcast_seasons_set_updated_at
  before update on public.podcast_seasons
  for each row execute function public.podcast_set_updated_at();

drop trigger if exists podcast_episodes_set_updated_at on public.podcast_episodes;
create trigger podcast_episodes_set_updated_at
  before update on public.podcast_episodes
  for each row execute function public.podcast_set_updated_at();

drop trigger if exists podcast_history_set_updated_at on public.podcast_listening_history;
create trigger podcast_history_set_updated_at
  before update on public.podcast_listening_history
  for each row execute function public.podcast_set_updated_at();

drop trigger if exists podcast_settings_set_updated_at on public.podcast_settings;
create trigger podcast_settings_set_updated_at
  before update on public.podcast_settings
  for each row execute function public.podcast_set_updated_at();

-- حراسة نشر مشتركة: من لا يملك can_publish لا ينشئ/يعدّل محتوى منشورًا
-- أو مجدولًا. المدير وSQL Editor/service role مستثنون عبر can_publish/uid.
create or replace function public.podcast_prepare_program()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.can_publish_podcast() then
    if new.status in ('published', 'scheduled')
       or (tg_op = 'UPDATE' and old.status <> 'draft') then
      raise exception 'podcast_publish_forbidden';
    end if;
  end if;

  if new.status = 'scheduled' and new.published_at is null then
    raise exception 'podcast_scheduled_requires_published_at';
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  -- مزامنة دورة الحياة مع النشر دون كسر paused/completed المضبوطة يدويًا.
  if new.status in ('published', 'scheduled') and new.program_status = 'draft' then
    new.program_status := 'published';
  elsif new.status = 'draft' and new.program_status = 'published' then
    new.program_status := 'draft';
  elsif new.status = 'archived' and new.program_status = 'published' then
    new.program_status := 'archived';
  end if;

  return new;
end;
$$;

create or replace function public.podcast_prepare_season()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.can_publish_podcast() then
    if new.status in ('published', 'scheduled')
       or (tg_op = 'UPDATE' and old.status <> 'draft') then
      raise exception 'podcast_publish_forbidden';
    end if;
  end if;

  if new.status = 'scheduled' and new.published_at is null then
    raise exception 'podcast_scheduled_requires_published_at';
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  return new;
end;
$$;

create or replace function public.podcast_prepare_episode()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_season_program_id uuid;
  v_season_number int;
begin
  if auth.uid() is not null and not public.can_publish_podcast() then
    if new.status in ('published', 'scheduled')
       or (tg_op = 'UPDATE' and old.status <> 'draft') then
      raise exception 'podcast_publish_forbidden';
    end if;
  end if;

  if new.status = 'scheduled' and new.published_at is null then
    raise exception 'podcast_scheduled_requires_published_at';
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  -- الموسم يجب أن يتبع برنامج الحلقة نفسه؛ ويملأ program/season_number.
  if new.season_id is not null then
    select program_id, season_number
      into v_season_program_id, v_season_number
    from public.podcast_seasons
    where id = new.season_id;

    if not found then
      raise exception 'podcast_season_not_found';
    end if;
    if new.program_id is null then
      new.program_id := v_season_program_id;
    elsif new.program_id <> v_season_program_id then
      raise exception 'podcast_season_program_mismatch';
    end if;
    if v_season_number is not null then
      new.season_number := v_season_number;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.podcast_prepare_settings()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

revoke execute on function public.podcast_prepare_program()
  from public, anon, authenticated;
revoke execute on function public.podcast_prepare_season()
  from public, anon, authenticated;
revoke execute on function public.podcast_prepare_episode()
  from public, anon, authenticated;
revoke execute on function public.podcast_prepare_settings()
  from public, anon, authenticated;

drop trigger if exists podcast_programs_prepare on public.podcast_programs;
create trigger podcast_programs_prepare
  before insert or update on public.podcast_programs
  for each row execute function public.podcast_prepare_program();

drop trigger if exists podcast_seasons_prepare on public.podcast_seasons;
create trigger podcast_seasons_prepare
  before insert or update on public.podcast_seasons
  for each row execute function public.podcast_prepare_season();

drop trigger if exists podcast_episodes_prepare on public.podcast_episodes;
create trigger podcast_episodes_prepare
  before insert or update on public.podcast_episodes
  for each row execute function public.podcast_prepare_episode();

drop trigger if exists podcast_settings_prepare on public.podcast_settings;
create trigger podcast_settings_prepare
  before insert or update on public.podcast_settings
  for each row execute function public.podcast_prepare_settings();

-- ============================================================================
-- 6) إحصائيات الحلقات — للمدير/المحرر فقط
-- security_invoker: تُطبَّق RLS بصلاحية المستدعي، وشرط is_podcast_manager
-- يمنع غير المدير من رؤية أي صف (والزائر بلا grant أصلًا).
-- ============================================================================

create or replace view public.podcast_episode_stats
with (security_invoker = true) as
select
  e.id as episode_id,
  e.program_id,
  e.title,
  e.slug,
  e.status,
  e.access_type,
  count(pe.id) filter (where pe.event_type = 'play')::bigint as plays,
  count(pe.id) filter (where pe.event_type = 'complete')::bigint as completes,
  case
    when count(pe.id) filter (where pe.event_type = 'play') = 0 then null
    else round(
      (count(pe.id) filter (where pe.event_type = 'complete'))::numeric
      / (count(pe.id) filter (where pe.event_type = 'play'))::numeric,
      4
    )
  end as completion_rate,
  count(distinct pe.session_id) filter (where pe.session_id is not null)::bigint
    as unique_sessions,
  count(distinct pe.user_id) filter (where pe.user_id is not null)::bigint
    as unique_users,
  coalesce(sum(pe.listened_seconds), 0)::numeric as total_listened_seconds,
  case
    when count(pe.id) filter (where pe.event_type = 'play') = 0 then null
    else round(
      coalesce(sum(pe.listened_seconds), 0)::numeric
      / (count(pe.id) filter (where pe.event_type = 'play'))::numeric,
      2
    )
  end as avg_listened_seconds,
  round(
    avg(pe.progress_percent) filter (where pe.progress_percent is not null),
    2
  ) as avg_progress_percent,
  max(pe.created_at) as last_event_at
from public.podcast_episodes e
left join public.podcast_play_events pe on pe.episode_id = e.id
where public.is_podcast_manager()
group by e.id, e.program_id, e.title, e.slug, e.status, e.access_type;

comment on view public.podcast_episode_stats is
  'إحصائيات حلقات البودكاست (تشغيل/إكمال/متوسط استماع) للمدير أو المحرر فقط.';

-- ============================================================================
-- 7) RLS والمنح
-- شرط «منشور أو مجدول وصل وقته» يتكرر صراحة في السياسات حتى لا تعتمد
-- القراءة العامة على دوال مخفية. البرنامج paused/completed يبقى مقروءًا
-- ما دام منشورًا؛ draft/archived في دورة الحياة يخفيه وحلقاته.
-- ============================================================================

alter table public.podcast_categories enable row level security;
alter table public.podcast_presenters enable row level security;
alter table public.podcast_programs enable row level security;
alter table public.podcast_seasons enable row level security;
alter table public.podcast_episodes enable row level security;
alter table public.podcast_episode_categories enable row level security;
alter table public.podcast_favorites enable row level security;
alter table public.podcast_listening_history enable row level security;
alter table public.podcast_play_events enable row level security;
alter table public.podcast_settings enable row level security;

revoke all privileges on table
  public.podcast_categories,
  public.podcast_presenters,
  public.podcast_programs,
  public.podcast_seasons,
  public.podcast_episodes,
  public.podcast_episode_categories,
  public.podcast_favorites,
  public.podcast_listening_history,
  public.podcast_play_events,
  public.podcast_settings,
  public.podcast_episode_stats
from public, anon, authenticated;

grant select on
  public.podcast_categories,
  public.podcast_presenters,
  public.podcast_programs,
  public.podcast_seasons,
  public.podcast_episodes,
  public.podcast_episode_categories,
  public.podcast_settings
to anon, authenticated;

grant insert, update, delete on
  public.podcast_categories,
  public.podcast_presenters,
  public.podcast_programs,
  public.podcast_seasons,
  public.podcast_episodes,
  public.podcast_episode_categories,
  public.podcast_settings
to authenticated;

grant select, insert, delete on public.podcast_favorites to authenticated;
grant select, insert, update, delete
  on public.podcast_listening_history to authenticated;
grant insert on public.podcast_play_events to anon, authenticated;
grant select, delete on public.podcast_play_events to authenticated;
grant select on public.podcast_episode_stats to authenticated;

-- ---- التصنيفات: نشطة للزائر، إدارة للمدير/المحرر ---------------------------
drop policy if exists podcast_categories_public_read on public.podcast_categories;
create policy podcast_categories_public_read on public.podcast_categories
  for select to anon, authenticated
  using (status = 'active');

drop policy if exists podcast_categories_manager_read on public.podcast_categories;
create policy podcast_categories_manager_read on public.podcast_categories
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_categories_editor_write on public.podcast_categories;
create policy podcast_categories_editor_write on public.podcast_categories
  for all to authenticated
  using (public.is_podcast_editor())
  with check (public.is_podcast_editor());

drop policy if exists podcast_categories_admin_all on public.podcast_categories;
create policy podcast_categories_admin_all on public.podcast_categories
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- المقدمون: ظاهرون للزائر، إدارة للمدير/المحرر --------------------------
drop policy if exists podcast_presenters_public_read on public.podcast_presenters;
create policy podcast_presenters_public_read on public.podcast_presenters
  for select to anon, authenticated
  using (is_visible = true);

drop policy if exists podcast_presenters_manager_read on public.podcast_presenters;
create policy podcast_presenters_manager_read on public.podcast_presenters
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_presenters_editor_write on public.podcast_presenters;
create policy podcast_presenters_editor_write on public.podcast_presenters
  for all to authenticated
  using (public.is_podcast_editor())
  with check (public.is_podcast_editor());

drop policy if exists podcast_presenters_admin_all on public.podcast_presenters;
create policy podcast_presenters_admin_all on public.podcast_presenters
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- البرامج: منشورة/مجدولة وصل وقتها للزائر -------------------------------
drop policy if exists podcast_programs_public_read on public.podcast_programs;
create policy podcast_programs_public_read on public.podcast_programs
  for select to anon, authenticated
  using (
    program_status in ('published', 'paused', 'completed')
    and (
      (status = 'published' and (published_at is null or published_at <= now()))
      or (status = 'scheduled' and published_at is not null and published_at <= now())
    )
  );

drop policy if exists podcast_programs_manager_read on public.podcast_programs;
create policy podcast_programs_manager_read on public.podcast_programs
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_programs_editor_insert on public.podcast_programs;
create policy podcast_programs_editor_insert on public.podcast_programs
  for insert to authenticated
  with check (
    public.is_podcast_editor()
    and (
      public.can_publish_podcast()
      or (status = 'draft' and program_status <> 'published')
    )
  );

drop policy if exists podcast_programs_editor_update on public.podcast_programs;
create policy podcast_programs_editor_update on public.podcast_programs
  for update to authenticated
  using (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  )
  with check (
    public.is_podcast_editor()
    and (
      public.can_publish_podcast()
      or (status = 'draft' and program_status <> 'published')
    )
  );

drop policy if exists podcast_programs_editor_delete on public.podcast_programs;
create policy podcast_programs_editor_delete on public.podcast_programs
  for delete to authenticated
  using (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_programs_admin_all on public.podcast_programs;
create policy podcast_programs_admin_all on public.podcast_programs
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- المواسم: منشورة داخل برنامج منشور للزائر ------------------------------
drop policy if exists podcast_seasons_public_read on public.podcast_seasons;
create policy podcast_seasons_public_read on public.podcast_seasons
  for select to anon, authenticated
  using (
    (
      (status = 'published' and (published_at is null or published_at <= now()))
      or (status = 'scheduled' and published_at is not null and published_at <= now())
    )
    and exists (
      select 1 from public.podcast_programs p
      where p.id = podcast_seasons.program_id
        and p.program_status in ('published', 'paused', 'completed')
        and (
          (p.status = 'published' and (p.published_at is null or p.published_at <= now()))
          or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
        )
    )
  );

drop policy if exists podcast_seasons_manager_read on public.podcast_seasons;
create policy podcast_seasons_manager_read on public.podcast_seasons
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_seasons_editor_insert on public.podcast_seasons;
create policy podcast_seasons_editor_insert on public.podcast_seasons
  for insert to authenticated
  with check (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_seasons_editor_update on public.podcast_seasons;
create policy podcast_seasons_editor_update on public.podcast_seasons
  for update to authenticated
  using (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  )
  with check (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_seasons_editor_delete on public.podcast_seasons;
create policy podcast_seasons_editor_delete on public.podcast_seasons
  for delete to authenticated
  using (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_seasons_admin_all on public.podcast_seasons;
create policy podcast_seasons_admin_all on public.podcast_seasons
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- الحلقات: free للزائر، exclusive للمسجلين، والبرنامج يجب أن يكون ظاهرًا
drop policy if exists podcast_episodes_public_read on public.podcast_episodes;
create policy podcast_episodes_public_read on public.podcast_episodes
  for select to anon, authenticated
  using (
    access_type = 'free'
    and (
      (status = 'published' and (published_at is null or published_at <= now()))
      or (status = 'scheduled' and published_at is not null and published_at <= now())
    )
    and (
      program_id is null
      or exists (
        select 1 from public.podcast_programs p
        where p.id = podcast_episodes.program_id
          and p.program_status in ('published', 'paused', 'completed')
          and (
            (p.status = 'published' and (p.published_at is null or p.published_at <= now()))
            or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
          )
      )
    )
  );

drop policy if exists podcast_episodes_exclusive_read on public.podcast_episodes;
create policy podcast_episodes_exclusive_read on public.podcast_episodes
  for select to authenticated
  using (
    access_type = 'exclusive'
    and (
      (status = 'published' and (published_at is null or published_at <= now()))
      or (status = 'scheduled' and published_at is not null and published_at <= now())
    )
    and (
      program_id is null
      or exists (
        select 1 from public.podcast_programs p
        where p.id = podcast_episodes.program_id
          and p.program_status in ('published', 'paused', 'completed')
          and (
            (p.status = 'published' and (p.published_at is null or p.published_at <= now()))
            or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
          )
      )
    )
  );

drop policy if exists podcast_episodes_manager_read on public.podcast_episodes;
create policy podcast_episodes_manager_read on public.podcast_episodes
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_episodes_editor_insert on public.podcast_episodes;
create policy podcast_episodes_editor_insert on public.podcast_episodes
  for insert to authenticated
  with check (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_episodes_editor_update on public.podcast_episodes;
create policy podcast_episodes_editor_update on public.podcast_episodes
  for update to authenticated
  using (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  )
  with check (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_episodes_editor_delete on public.podcast_episodes;
create policy podcast_episodes_editor_delete on public.podcast_episodes
  for delete to authenticated
  using (
    public.is_podcast_editor()
    and (public.can_publish_podcast() or status = 'draft')
  );

drop policy if exists podcast_episodes_admin_all on public.podcast_episodes;
create policy podcast_episodes_admin_all on public.podcast_episodes
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- تصنيفات الحلقة: تظهر فقط مع حلقة مقروءة وتصنيف نشط --------------------
-- فحص وجود الحلقة/التصنيف يمر عبر RLS الخاصة بهما، فيرث الزائر قاعدة
-- free، والمسجّل قاعدة exclusive، والمدير يرى الكل بسياسته الخاصة.
drop policy if exists podcast_episode_categories_public_read
  on public.podcast_episode_categories;
create policy podcast_episode_categories_public_read
  on public.podcast_episode_categories
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.podcast_categories c
      where c.id = podcast_episode_categories.category_id
        and c.status = 'active'
    )
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_episode_categories.episode_id
    )
  );

drop policy if exists podcast_episode_categories_manager_read
  on public.podcast_episode_categories;
create policy podcast_episode_categories_manager_read
  on public.podcast_episode_categories
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_episode_categories_editor_insert
  on public.podcast_episode_categories;
create policy podcast_episode_categories_editor_insert
  on public.podcast_episode_categories
  for insert to authenticated
  with check (
    public.is_podcast_editor()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_episode_categories.episode_id
        and (public.can_publish_podcast() or e.status = 'draft')
    )
  );

drop policy if exists podcast_episode_categories_editor_update
  on public.podcast_episode_categories;
create policy podcast_episode_categories_editor_update
  on public.podcast_episode_categories
  for update to authenticated
  using (
    public.is_podcast_editor()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_episode_categories.episode_id
        and (public.can_publish_podcast() or e.status = 'draft')
    )
  )
  with check (
    public.is_podcast_editor()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_episode_categories.episode_id
        and (public.can_publish_podcast() or e.status = 'draft')
    )
  );

drop policy if exists podcast_episode_categories_editor_delete
  on public.podcast_episode_categories;
create policy podcast_episode_categories_editor_delete
  on public.podcast_episode_categories
  for delete to authenticated
  using (
    public.is_podcast_editor()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_episode_categories.episode_id
        and (public.can_publish_podcast() or e.status = 'draft')
    )
  );

drop policy if exists podcast_episode_categories_admin_all
  on public.podcast_episode_categories;
create policy podcast_episode_categories_admin_all
  on public.podcast_episode_categories
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- المفضلة: لصاحبها فقط --------------------------------------------------
drop policy if exists podcast_favorites_owner_read on public.podcast_favorites;
create policy podcast_favorites_owner_read on public.podcast_favorites
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists podcast_favorites_owner_insert on public.podcast_favorites;
create policy podcast_favorites_owner_insert on public.podcast_favorites
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_favorites.episode_id
    )
  );

drop policy if exists podcast_favorites_owner_delete on public.podcast_favorites;
create policy podcast_favorites_owner_delete on public.podcast_favorites
  for delete to authenticated
  using (user_id = auth.uid());

-- ---- سجل الاستماع: لصاحبه فقط ---------------------------------------------
drop policy if exists podcast_history_owner_read on public.podcast_listening_history;
create policy podcast_history_owner_read on public.podcast_listening_history
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists podcast_history_owner_insert on public.podcast_listening_history;
create policy podcast_history_owner_insert on public.podcast_listening_history
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_listening_history.episode_id
    )
  );

drop policy if exists podcast_history_owner_update on public.podcast_listening_history;
create policy podcast_history_owner_update on public.podcast_listening_history
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.podcast_episodes e
      where e.id = podcast_listening_history.episode_id
    )
  );

drop policy if exists podcast_history_owner_delete on public.podcast_listening_history;
create policy podcast_history_owner_delete on public.podcast_listening_history
  for delete to authenticated
  using (user_id = auth.uid());

-- ---- أحداث التشغيل: إدخال عام لحلقة ظاهرة فقط، قراءة للمدير/المحرر --------
drop policy if exists podcast_play_events_public_insert on public.podcast_play_events;
create policy podcast_play_events_public_insert on public.podcast_play_events
  for insert to anon, authenticated
  with check (
    (user_id is null or user_id = auth.uid())
    and exists (
      select 1
      from public.podcast_episodes e
      left join public.podcast_programs p on p.id = e.program_id
      where e.id = podcast_play_events.episode_id
        and (e.access_type = 'free' or auth.uid() is not null)
        and (
          (e.status = 'published' and (e.published_at is null or e.published_at <= now()))
          or (e.status = 'scheduled' and e.published_at is not null and e.published_at <= now())
        )
        and (
          e.program_id is null
          or (
            p.program_status in ('published', 'paused', 'completed')
            and (
              (p.status = 'published' and (p.published_at is null or p.published_at <= now()))
              or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
            )
          )
        )
    )
  );

drop policy if exists podcast_play_events_manager_read on public.podcast_play_events;
create policy podcast_play_events_manager_read on public.podcast_play_events
  for select to authenticated
  using (public.is_podcast_manager());

-- حذف الأحداث الخام للمدير فقط (تنظيف/خصوصية)، لا للمحرر.
drop policy if exists podcast_play_events_admin_delete on public.podcast_play_events;
create policy podcast_play_events_admin_delete on public.podcast_play_events
  for delete to authenticated
  using (public.is_admin());

-- ---- الإعدادات: العامة للزائر، والكتابة للمدير فقط -------------------------
drop policy if exists podcast_settings_public_read on public.podcast_settings;
create policy podcast_settings_public_read on public.podcast_settings
  for select to anon, authenticated
  using (is_public = true);

drop policy if exists podcast_settings_manager_read on public.podcast_settings;
create policy podcast_settings_manager_read on public.podcast_settings
  for select to authenticated
  using (public.is_podcast_manager());

drop policy if exists podcast_settings_admin_all on public.podcast_settings;
create policy podcast_settings_admin_all on public.podcast_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- 8) بذرة التصنيفات السبعة الأولية فقط (بلا أي محتوى آخر)
-- إن وُجد slug من قبل لا يُلمس الصف القائم (حتى لو كان مخفيًا؛
-- تفعيله عندها قرار محمود من لوحة التحكم).
-- ============================================================================

insert into public.podcast_categories (name, slug, sort_order, status)
values
  ('السيرة النبوية', 'seerah', 10, 'active'),
  ('سير الصحابة', 'companions', 20, 'active'),
  ('التاريخ الإسلامي', 'islamic-history', 30, 'active'),
  ('شخصيات صنعت التاريخ', 'history-makers', 40, 'active'),
  ('المعرفة والثقافة', 'knowledge-culture', 50, 'active'),
  ('التربية والتعليم', 'education', 60, 'active'),
  ('خواطر وتأملات', 'reflections', 70, 'active')
on conflict (slug) do nothing;

-- ============================================================================
-- 9) حاوية التخزين podcast-media
-- قراءة عامة، كتابة/تعديل/حذف للمدير أو المحرر فقط.
-- حد 100MB للملف وأنواع صوت/صور محددة. إعادة التشغيل تعيد ضبط
-- هذه الحدود على القيم هنا، فعدّلها هنا إن قرر محمود غيرها.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'podcast-media',
  'podcast-media',
  true,
  104857600,
  array[
    'audio/mpeg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/ogg',
    'audio/wav',
    'audio/x-wav',
    'audio/webm',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists podcast_media_storage_read on storage.objects;
create policy podcast_media_storage_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'podcast-media');

drop policy if exists podcast_media_storage_insert on storage.objects;
create policy podcast_media_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'podcast-media'
    and public.is_podcast_manager()
  );

drop policy if exists podcast_media_storage_update on storage.objects;
create policy podcast_media_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'podcast-media'
    and public.is_podcast_manager()
  )
  with check (
    bucket_id = 'podcast-media'
    and public.is_podcast_manager()
  );

drop policy if exists podcast_media_storage_delete on storage.objects;
create policy podcast_media_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'podcast-media'
    and public.is_podcast_manager()
  );

-- تعيين محرر لاحقًا بيد محمود (مثال معلّق، لا يُنفَّذ هنا):
-- update public.profiles
-- set podcast_editor = true, podcast_can_publish = false
-- where email = 'editor@example.com';

select
  'تم تجهيز مخطط مَدار بودكاست الموسّع.' as "النتيجة",
  (
    select count(*) from public.podcast_categories
    where slug in (
      'seerah', 'companions', 'islamic-history', 'history-makers',
      'knowledge-culture', 'education', 'reflections'
    )
  ) as "التصنيفات الأولية الموجودة",
  (
    select public from storage.buckets where id = 'podcast-media'
  ) as "حاوية podcast-media عامة";

commit;

-- تواريخ المواسم (توافق مع نموذج الإدارة)
alter table public.podcast_seasons add column if not exists starts_on date;
alter table public.podcast_seasons add column if not exists ends_on date;
