-- «المنصة» — جدول إعدادات الإدارة (يشمل تجزئة الرقم السري اختياريًا).
-- يُشغَّل مرة واحدة في Supabase SQL Editor. الوصول للأدمن فقط عبر RLS.
-- ملحوظة: الرقم السري بوابة واجهة إضافية؛ الحماية الفعلية هي
-- Supabase Auth + RLS + دور admin في profiles.
create table if not exists public.admin_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);
alter table public.admin_settings enable row level security;
drop policy if exists admin_settings_admin_all on public.admin_settings;
create policy admin_settings_admin_all on public.admin_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
