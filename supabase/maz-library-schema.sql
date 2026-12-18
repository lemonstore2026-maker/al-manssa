-- مكتبة ماز | MAZ LIBRARY — مخطط قاعدة البيانات المقترح (بلوبرنت 2026-12-18)
-- ⚠️ لا يُشغَّل إلا بعد عرض محمود وموافقته. مرحلة قاعدة البيانات والإدارة والحسابات.
-- المبادئ: لا أسعار/مخزون وهمية (NULL = يحدد بعد تأكيد تفاصيل الطلب)،
-- أكواد فريدة للمنتج والمتغير، RLS: قراءة عامة للكتالوج المنشور،
-- كتابة للإدارة فقط، العميل يرى طلباته فقط، الملفات المرفوعة خاصة.

create extension if not exists pgcrypto;

-- ============ الكتالوج ============
create table if not exists public.maz_categories (
  id text primary key,               -- school, electronics, ...
  code text not null unique,         -- SCH, ELC, ...
  name_ar text not null,
  description_ar text,
  storefront text not null check (storefront in ('store','print','gifts','education')),
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table if not exists public.maz_subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references public.maz_categories(id),
  name_ar text not null,
  sort_order int not null default 0,
  unique (category_id, name_ar)
);

create table if not exists public.maz_products (
  id text primary key,               -- p-notebooks ...
  code text not null unique,         -- MAZ-PAP-001
  category_id text not null references public.maz_categories(id),
  subcategory text,
  name_ar text not null,
  description_ar text,
  product_type text not null check (product_type in ('ready','custom','service')),
  price_egp numeric(12,2),           -- NULL = يحدد بعد تأكيد تفاصيل الطلب
  cost_egp numeric(12,2),
  compare_at_egp numeric(12,2),      -- سعر قبل خصم حقيقي فقط
  is_published boolean not null default true,
  is_featured boolean not null default false,  -- مختارات ماز
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.maz_product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.maz_products(id) on delete cascade,
  code text not null unique,         -- MAZ-PAP-001-V01
  name_ar text not null,             -- البند التفصيلي: خامة/مقاس/لون
  unit_ar text,                      -- وحدة البيع
  note_ar text,
  price_egp numeric(12,2),
  stock_qty int,                     -- NULL = غير مُدخل بعد (لا ادعاء توفر)
  sort_order int not null default 0
);

create table if not exists public.maz_product_images (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.maz_products(id) on delete cascade,
  storage_path text not null,
  alt_ar text,
  sort_order int not null default 0
);

-- ============ المخزون والموردون ============
create table if not exists public.maz_suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text, notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.maz_inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.maz_product_variants(id),
  movement_type text not null check (movement_type in ('in','out','return','adjust','count')),
  qty int not null,
  supplier_id uuid references public.maz_suppliers(id),
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);

-- ============ العملاء والطلبات ============
create table if not exists public.maz_customers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,          -- ربط اختياري بحساب Supabase Auth
  name text not null,
  phone_whatsapp text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.maz_customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.maz_customers(id) on delete cascade,
  city text not null check (city in ('ههيا','أبو كبير','الزقازيق')),
  address_text text not null,
  is_default boolean not null default false
);

create table if not exists public.maz_orders (
  id text primary key,               -- MZ-YYYYMMDD-xxxxx
  customer_id uuid references public.maz_customers(id),
  customer_name text not null,
  phone_whatsapp text not null,
  city text not null,
  delivery_method text not null check (delivery_method in ('lemon-delivery','pickup')),
  address_text text,
  status text not null default 'new' check (status in
    ('new','reviewing','awaiting_customer','approved','in_production','ready','delivered','cancelled')),
  delivery_status text not null default 'awaiting_confirmation',
  subtotal_egp numeric(12,2),        -- يُملأ عند تأكيد الإدارة فقط
  delivery_fee_egp numeric(12,2),
  deposit_egp numeric(12,2),
  payment_method text check (payment_method in ('cod','deposit','online','quote')),
  payment_confirmed boolean not null default false,  -- لا مدفوع إلا بتأكيد بوابة/إدارة
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.maz_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.maz_orders(id) on delete cascade,
  product_id text references public.maz_products(id),
  variant_id uuid references public.maz_product_variants(id),
  product_code text, variant_code text,
  name_snapshot text not null,
  item_type text not null check (item_type in ('ready','custom','service')),
  qty int not null check (qty > 0),
  unit_price_egp numeric(12,2),      -- عند التأكيد فقط
  details jsonb not null default '{}'::jsonb  -- تخصيص/مواصفات طباعة/قائمة مدرسة
);

-- طلبات متخصصة (طباعة / تخصيص / تجهيز قائمة)
create table if not exists public.maz_print_requests (
  id uuid primary key default gen_random_uuid(),
  order_id text references public.maz_orders(id),
  specs jsonb not null,              -- نوع/مقاس/لون/وجه/ورق/تجليد/تغليف/صفحات/نسخ
  status text not null default 'new',
  due_at timestamptz,
  staff_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.maz_custom_requests (
  id uuid primary key default gen_random_uuid(),
  order_id text references public.maz_orders(id),
  product_id text references public.maz_products(id),
  customization jsonb not null,      -- اسم/عبارة/لون/مقاس/كمية/ملاحظات
  preview_path text,                 -- صورة معاينة قبل التنفيذ
  approved_by_customer boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.maz_uploaded_files (
  id uuid primary key default gen_random_uuid(),
  order_id text references public.maz_orders(id),
  storage_path text not null,        -- bucket خاص، لا روابط عامة
  original_name text,
  created_at timestamptz not null default now()
);

-- ============ تسويق وتقارير وإدارة ============
create table if not exists public.maz_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(12,2) not null,
  is_active boolean not null default false,
  starts_at timestamptz, ends_at timestamptz
);

create table if not exists public.maz_promotions (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null, description_ar text,
  is_active boolean not null default false,
  starts_at timestamptz, ends_at timestamptz
);

create table if not exists public.maz_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.maz_products(id) on delete cascade,
  customer_id uuid references public.maz_customers(id),
  rating int check (rating between 1 and 5),
  body text,
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.maz_settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.maz_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid, action text not null, entity text, entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============ RLS مقترح ============
-- الإدارة = مستخدم مسجل بدور manager/teacher في نظام مَدار الحالي (يُربط عند التنفيذ).
alter table public.maz_categories enable row level security;
alter table public.maz_subcategories enable row level security;
alter table public.maz_products enable row level security;
alter table public.maz_product_variants enable row level security;
alter table public.maz_product_images enable row level security;
alter table public.maz_orders enable row level security;
alter table public.maz_order_items enable row level security;
alter table public.maz_customers enable row level security;
alter table public.maz_uploaded_files enable row level security;

-- قراءة عامة للكتالوج المنشور فقط
create policy maz_public_read_categories on public.maz_categories
  for select using (is_active);
create policy maz_public_read_subcategories on public.maz_subcategories
  for select using (true);
create policy maz_public_read_products on public.maz_products
  for select using (is_published);
create policy maz_public_read_variants on public.maz_product_variants
  for select using (exists (select 1 from public.maz_products p
    where p.id = product_id and p.is_published));
create policy maz_public_read_images on public.maz_product_images
  for select using (exists (select 1 from public.maz_products p
    where p.id = product_id and p.is_published));

-- إنشاء طلب كزائر/عميل مسجل، والقراءة لصاحب الطلب أو الإدارة فقط
-- (سياسات الإدارة تُستكمل عند ربط أدوار مَدار: manager-all)
create policy maz_insert_orders on public.maz_orders
  for insert with check (true);
create policy maz_insert_order_items on public.maz_order_items
  for insert with check (true);
create policy maz_own_orders on public.maz_orders
  for select using (
    customer_id in (select id from public.maz_customers where auth_user_id = auth.uid())
  );
create policy maz_own_customer on public.maz_customers
  for select using (auth_user_id = auth.uid());
-- الملفات المرفوعة: لا قراءة عامة أبدًا (bucket خاص + روابط موقعة للإدارة/المالك)

-- فهارس بحث
create index if not exists maz_products_code_idx on public.maz_products(code);
create index if not exists maz_variants_code_idx on public.maz_product_variants(code);
create index if not exists maz_orders_status_idx on public.maz_orders(status, created_at desc);
