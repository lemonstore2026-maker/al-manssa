-- مَدار بودكاست — جداول البرامج والحلقات والتصنيفات.
-- يُشغَّل مرة واحدة في Supabase SQL Editor بعد موافقة محمود. آمن للتكرار،
-- لا يحذف بيانات ولا يزرع أي محتوى تجريبي: الحلقات تظهر للزائر فقط
-- عندما تكون منشورة (status='published') وبتاريخ نشر وصل.
-- الصلاحيات على الخادم: الزائر يقرأ المنشور فقط؛ المدير يدير كل شيء.
-- لا محرر/مساهم حتى تُعرَّف أدوارهما في profiles.

create table if not exists public.podcast_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  icon text,
  accent_color text,
  sort_order int not null default 0,
  status text not null default 'active' check (status in ('active','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.podcast_programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  short_description text,
  description text,
  cover_image text,
  category_id uuid references public.podcast_categories(id) on delete set null,
  host_name text,
  status text not null default 'draft'
    check (status in ('draft','scheduled','published','archived')),
  featured boolean not null default false,
  sort_order int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.podcast_episodes (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references public.podcast_programs(id) on delete cascade,
  title text not null,
  slug text not null unique,
  short_description text,
  description text,
  audio_source text,
  cover_image text,
  duration_seconds int check (duration_seconds is null or duration_seconds >= 0),
  season_number int,
  episode_number int,
  host_name text,
  guest_names text,
  tags text[] not null default '{}',
  status text not null default 'draft'
    check (status in ('draft','scheduled','published','archived')),
  featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_podcast_episodes_published
  on public.podcast_episodes (published_at desc)
  where status = 'published';
create index if not exists idx_podcast_episodes_program
  on public.podcast_episodes (program_id, published_at desc);

alter table public.podcast_categories enable row level security;
alter table public.podcast_programs enable row level security;
alter table public.podcast_episodes enable row level security;

drop policy if exists podcast_categories_public_read on public.podcast_categories;
create policy podcast_categories_public_read on public.podcast_categories
  for select to anon, authenticated using (status = 'active');
drop policy if exists podcast_categories_admin_all on public.podcast_categories;
create policy podcast_categories_admin_all on public.podcast_categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists podcast_programs_public_read on public.podcast_programs;
create policy podcast_programs_public_read on public.podcast_programs
  for select to anon, authenticated
  using (status = 'published' and (published_at is null or published_at <= now()));
drop policy if exists podcast_programs_admin_all on public.podcast_programs;
create policy podcast_programs_admin_all on public.podcast_programs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists podcast_episodes_public_read on public.podcast_episodes;
create policy podcast_episodes_public_read on public.podcast_episodes
  for select to anon, authenticated
  using (status = 'published' and (published_at is null or published_at <= now()));
drop policy if exists podcast_episodes_admin_all on public.podcast_episodes;
create policy podcast_episodes_admin_all on public.podcast_episodes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.podcast_categories, public.podcast_programs,
  public.podcast_episodes to anon, authenticated;
grant insert, update, delete on public.podcast_categories,
  public.podcast_programs, public.podcast_episodes to authenticated;
