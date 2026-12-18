-- مكتبة ماز | MAZ LIBRARY — مخطط قاعدة البيانات المقترح (بلوبرنت 2026-12-18)
-- اعتمده محمود 2026-12-18. هذا الملف = المخطط + زرع الكتالوج، يُلصق مرة واحدة في محرر SQL.
-- إعادة التشغيل آمنة: الجداول if not exists والزرع on conflict من غير مسح أسعار/مخزون مدخلة.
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

-- ============ RLS (مراجعة أمان 2026-12-18) ============
-- الإدارة = public.is_admin() من نظام مَدار الحالي (profiles.role='admin').
-- كل الجداول الـ19 عليها RLS؛ ما لا سياسة له = مغلق تمامًا لغير الإدارة.
alter table public.maz_categories enable row level security;
alter table public.maz_subcategories enable row level security;
alter table public.maz_products enable row level security;
alter table public.maz_product_variants enable row level security;
alter table public.maz_product_images enable row level security;
alter table public.maz_suppliers enable row level security;
alter table public.maz_inventory_movements enable row level security;
alter table public.maz_customers enable row level security;
alter table public.maz_customer_addresses enable row level security;
alter table public.maz_orders enable row level security;
alter table public.maz_order_items enable row level security;
alter table public.maz_print_requests enable row level security;
alter table public.maz_custom_requests enable row level security;
alter table public.maz_uploaded_files enable row level security;
alter table public.maz_coupons enable row level security;
alter table public.maz_promotions enable row level security;
alter table public.maz_reviews enable row level security;
alter table public.maz_settings enable row level security;
alter table public.maz_activity_logs enable row level security;

-- إدارة كاملة للإدمن فقط على كل الجداول
do $$
declare t text;
begin
  foreach t in array array[
    'maz_categories','maz_subcategories','maz_products','maz_product_variants',
    'maz_product_images','maz_suppliers','maz_inventory_movements','maz_customers',
    'maz_customer_addresses','maz_orders','maz_order_items','maz_print_requests',
    'maz_custom_requests','maz_uploaded_files','maz_coupons','maz_promotions',
    'maz_reviews','maz_settings','maz_activity_logs']
  loop
    execute format('drop policy if exists maz_admin_all on public.%I', t);
    execute format(
      'create policy maz_admin_all on public.%I for all to authenticated '
      'using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- قراءة عامة للكتالوج المنشور فقط (لا تكلفة ولا مخزون خام في الواجهة)
drop policy if exists maz_public_read_categories on public.maz_categories;
create policy maz_public_read_categories on public.maz_categories
  for select using (is_active);
drop policy if exists maz_public_read_subcategories on public.maz_subcategories;
create policy maz_public_read_subcategories on public.maz_subcategories
  for select using (true);
drop policy if exists maz_public_read_products on public.maz_products;
create policy maz_public_read_products on public.maz_products
  for select using (is_published);
drop policy if exists maz_public_read_variants on public.maz_product_variants;
create policy maz_public_read_variants on public.maz_product_variants
  for select using (exists (select 1 from public.maz_products p
    where p.id = product_id and p.is_published));
drop policy if exists maz_public_read_images on public.maz_product_images;
create policy maz_public_read_images on public.maz_product_images
  for select using (exists (select 1 from public.maz_products p
    where p.id = product_id and p.is_published));
drop policy if exists maz_public_read_promotions on public.maz_promotions;
create policy maz_public_read_promotions on public.maz_promotions
  for select using (is_active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now()));
drop policy if exists maz_public_read_reviews on public.maz_reviews;
create policy maz_public_read_reviews on public.maz_reviews
  for select using (is_approved);
-- الكوبونات والإعدادات والموردون والمخزون والسجلات: إدارة فقط، لا قراءة عامة.

-- إنشاء طلب كزائر/عميل: جديد فقط، بلا إجمالي ولا دفع مؤكد من العميل
drop policy if exists maz_insert_orders on public.maz_orders;
create policy maz_insert_orders on public.maz_orders
  for insert with check (
    status = 'new' and payment_confirmed = false
    and subtotal_egp is null and delivery_fee_egp is null and deposit_egp is null);
drop policy if exists maz_insert_order_items on public.maz_order_items;
create policy maz_insert_order_items on public.maz_order_items
  for insert with check (
    unit_price_egp is null
    and exists (select 1 from public.maz_orders o
      where o.id = order_id and o.status = 'new'));
drop policy if exists maz_insert_print_requests on public.maz_print_requests;
create policy maz_insert_print_requests on public.maz_print_requests
  for insert with check (
    status = 'new'
    and exists (select 1 from public.maz_orders o
      where o.id = order_id and o.status = 'new'));
drop policy if exists maz_insert_custom_requests on public.maz_custom_requests;
create policy maz_insert_custom_requests on public.maz_custom_requests
  for insert with check (
    approved_by_customer = false
    and exists (select 1 from public.maz_orders o
      where o.id = order_id and o.status = 'new'));
-- الملفات المرفوعة: إدخال مرتبط بطلب جديد فقط، ولا قراءة عامة أبدًا
-- (bucket خاص + روابط موقعة للإدارة/المالك عند التنفيذ)
drop policy if exists maz_insert_uploaded_files on public.maz_uploaded_files;
create policy maz_insert_uploaded_files on public.maz_uploaded_files
  for insert with check (
    exists (select 1 from public.maz_orders o
      where o.id = order_id and o.status = 'new'));

-- العميل المسجل يرى بياناته وطلباته فقط
drop policy if exists maz_own_orders on public.maz_orders;
create policy maz_own_orders on public.maz_orders
  for select to authenticated using (
    customer_id in (select id from public.maz_customers where auth_user_id = auth.uid()));
drop policy if exists maz_own_order_items on public.maz_order_items;
create policy maz_own_order_items on public.maz_order_items
  for select to authenticated using (
    order_id in (select o.id from public.maz_orders o
      join public.maz_customers c on c.id = o.customer_id
      where c.auth_user_id = auth.uid()));
drop policy if exists maz_own_customer on public.maz_customers;
create policy maz_own_customer on public.maz_customers
  for select to authenticated using (auth_user_id = auth.uid());
drop policy if exists maz_own_addresses on public.maz_customer_addresses;
create policy maz_own_addresses on public.maz_customer_addresses
  for all to authenticated using (
    customer_id in (select id from public.maz_customers where auth_user_id = auth.uid()))
  with check (
    customer_id in (select id from public.maz_customers where auth_user_id = auth.uid()));

-- فهارس بحث
create index if not exists maz_products_code_idx on public.maz_products(code);
create index if not exists maz_variants_code_idx on public.maz_product_variants(code);
create index if not exists maz_orders_status_idx on public.maz_orders(status, created_at desc);


-- ============ زرع الكتالوج (14 قسم / 89 منتج / 479 بند — بلا أسعار ولا مخزون) ============
begin;

-- الأقسام
insert into public.maz_categories (id, code, name_ar, description_ar, storefront, sort_order) values
  ('school', 'SCH', 'المستلزمات المدرسية والتعليمية', 'مستلزمات دراسية وأقلام وكتابة وفنية وتعليمية ولوازم عرض للطالب والمعلم.', 'store', 1),
  ('electronics', 'ELC', 'إلكترونيات وألعاب', 'ألعاب إلكترونية وبلايستيشن ولابتوب وإكسسوارات موبايل — التوفر والموديل والسعر يتأكدوا قبل التنفيذ.', 'store', 2),
  ('crafts', 'CRF', 'الحرف والهوايات', 'خيوط وخرز وصلصال وبازل وأدوات أشغال يدوية للهوايات والأنشطة.', 'store', 3),
  ('office', 'OFF', 'لوازم المكتب الأساسية', 'أدوات مكتبية وتنظيم ودباسات وأختام للمعلم والمكتب والنشاط.', 'store', 4),
  ('officeelec', 'OFE', 'إلكترونيات المكتب', 'طابعات وآلات حاسبة وإكسسوارات كمبيوتر مكتبي للدراسة والشغل.', 'store', 5),
  ('engineering', 'ENG', 'أدوات هندسية', 'علب هندسة ومساطر وبراجل ولوحات رسم هندسي للطالب والمهندس.', 'store', 6),
  ('arts', 'ART', 'مستلزمات الفنون', 'ألوان ودهانات وفرش وكانفس وأقلام خط عربي للفنانين والهواة.', 'store', 7),
  ('gifts', 'GFT', 'هدايا', 'هدايا مخصصة بالاسم والصورة، وهدايا دعائية بالكميات، ودروع وأوشحة وشهادات تكريم.', 'gifts', 8),
  ('kids', 'KID', 'مستلزمات الأطفال', 'ألعاب تعليمية وتلوين وقصص وأدوات آمنة للأطفال الصغار.', 'store', 9),
  ('paper', 'PAP', 'منتجات ورقية وكشاكيل', 'كشاكيل وكراسات ونوتات وأجندات وورق طباعة وأظرف وبطاقات.', 'store', 10),
  ('boards', 'BRD', 'سبورات ولوازم عرض', 'سبورات بيضاء ومغناطيسية وحوامل عرض وأقلام وممحاة سبورة.', 'store', 11),
  ('uniform', 'UNI', 'زي مدرسي وشنط', 'يونيفورم وشنط وزمزميات ومستلزمات مدرسية للطالب من أول يوم دراسة.', 'store', 12),
  ('printing', 'PRN', 'طباعة وتجليد', 'مذكرات وملازم وأبحاث ومشاريع ومطبوعات — ابعت ملفك واستلم شغلك جاهز.', 'print', 13),
  ('selfprint', 'SLF', 'الطباعة الذاتية', 'حدد طباعتك بنفسك: النوع والمقاس والألوان والنسخ والتجليد، وتوصلك لمدينتك.', 'print', 14)
on conflict (id) do update set code = excluded.code, name_ar = excluded.name_ar,
  description_ar = excluded.description_ar, storefront = excluded.storefront, sort_order = excluded.sort_order;

-- الفروع
insert into public.maz_subcategories (category_id, name_ar, sort_order) values
  ('school', 'مستلزمات دراسية', 1),
  ('school', 'أقلام ولوازم كتابة', 2),
  ('school', 'مستلزمات فنية', 3),
  ('school', 'مستلزمات تعليمية', 4),
  ('school', 'لوازم العرض', 5),
  ('school', 'مقالم وتنظيم', 6),
  ('school', 'ملفات وحافظات', 7),
  ('electronics', 'ألعاب إلكترونية', 1),
  ('electronics', 'بلايستيشن', 2),
  ('electronics', 'لابتوب وإكسسواراته', 3),
  ('electronics', 'إكسسوارات موبايل', 4),
  ('crafts', 'خيوط وأشغال يدوية', 1),
  ('crafts', 'خرز وإكسسوارات', 2),
  ('crafts', 'صلصال وعجائن', 3),
  ('crafts', 'ألعاب ذكاء وبازل', 4),
  ('crafts', 'نماذج ومجسمات', 5),
  ('office', 'أدوات مكتبية', 1),
  ('office', 'تنظيم وملفات مكتب', 2),
  ('office', 'دباسات وخرامات', 3),
  ('office', 'أختام ولوازم إدارية', 4),
  ('officeelec', 'طابعات', 1),
  ('officeelec', 'آلات حاسبة', 2),
  ('officeelec', 'إكسسوارات كمبيوتر مكتبي', 3),
  ('officeelec', 'تخزين وفلاشات', 4),
  ('engineering', 'أدوات رسم هندسي', 1),
  ('engineering', 'مساطر وقياس', 2),
  ('engineering', 'براجل ومثلثات', 3),
  ('engineering', 'لوحات رسم هندسي', 4),
  ('arts', 'ألوان ودهانات', 1),
  ('arts', 'فرش وأدوات رسم', 2),
  ('arts', 'كانفس وورق فني', 3),
  ('arts', 'خط عربي وزخرفة', 4),
  ('gifts', 'هدايا مخصصة', 1),
  ('gifts', 'هدايا دعائية بالكميات', 2),
  ('gifts', 'دروع وكؤوس', 3),
  ('gifts', 'أوشحة وشهادات', 4),
  ('gifts', 'تغليف هدايا', 5),
  ('kids', 'ألعاب تعليمية', 1),
  ('kids', 'تلوين وأنشطة أطفال', 2),
  ('kids', 'قصص وكتب أطفال', 3),
  ('kids', 'أدوات أطفال آمنة', 4),
  ('paper', 'كشاكيل وكراسات', 1),
  ('paper', 'نوتات وأجندات', 2),
  ('paper', 'ورق طباعة وتصوير', 3),
  ('paper', 'أظرف وبطاقات', 4),
  ('boards', 'سبورات بيضاء', 1),
  ('boards', 'سبورات مغناطيسية', 2),
  ('boards', 'حوامل عرض', 3),
  ('boards', 'أقلام وممحاة سبورة', 4),
  ('uniform', 'زي مدرسي', 1),
  ('uniform', 'شنط مدرسية', 2),
  ('uniform', 'زمزميات ولانش بوكس', 3),
  ('uniform', 'إكسسوارات مدرسية', 4),
  ('printing', 'طباعة مذكرات وملازم', 1),
  ('printing', 'تصوير أوراق', 2),
  ('printing', 'تجليد وتغليف', 3),
  ('printing', 'أبحاث ومشاريع', 4),
  ('printing', 'مطبوعات دعائية', 5),
  ('selfprint', 'مستندات ومذكرات', 1),
  ('selfprint', 'صور', 2),
  ('selfprint', 'ملصقات', 3),
  ('selfprint', 'كتب وملازم', 4)
on conflict (category_id, name_ar) do nothing;

-- المنتجات (price_egp/cost فاضية = يحدد بعد تأكيد تفاصيل الطلب)
insert into public.maz_products (id, code, category_id, subcategory, name_ar, description_ar, product_type, is_featured) values
  ('p-notebooks', 'MAZ-PAP-001', 'paper', 'كشاكيل وكراسات', 'كراسات مسطرة ومربعات', 'كراسات عربي وإنجليزي ومربعات بمقاسات وأعداد حسب المرحلة.', 'ready', true),
  ('p-pens', 'MAZ-SCH-001', 'school', 'أقلام ولوازم كتابة', 'طقم أقلام كتابة', 'أقلام رصاص وجاف وحبر بألوان أساسية للطالب والمعلم.', 'ready', true),
  ('p-colors', 'MAZ-SCH-002', 'school', 'مستلزمات فنية', 'علبة ألوان خشبية وفلوماستر', 'ألوان خشب وفلوماستر وشمع للرسم والأنشطة الفنية.', 'ready', true),
  ('p-geometry', 'MAZ-ENG-001', 'engineering', 'أدوات رسم هندسي', 'علبة هندسة كاملة', 'مسطرة ومثلثات ومنقلة وبرجل في علبة واحدة مرتبة.', 'ready', false),
  ('p-pencilcase', 'MAZ-SCH-003', 'school', 'مقالم وتنظيم', 'مقلمة مدرسية', 'مقلمة بسحاب وجيوب داخلية تنظم أقلام الطالب وأدواته.', 'ready', false),
  ('p-files', 'MAZ-SCH-004', 'school', 'ملفات وحافظات', 'ملفات وحافظات أوراق', 'ملفات وحافظات شفافة ومنظمات مذكرات للطالب والمعلم.', 'ready', false),
  ('p-desk', 'MAZ-OFF-001', 'office', 'أدوات مكتبية', 'أدوات مكتبية للمعلم', 'أقلام سبورة وممحاة ودباسة وأدوات مكتب للمدرسين.', 'ready', false),
  ('p-paper', 'MAZ-SCH-005', 'school', 'مستلزمات فنية', 'لوحات وورق رسم', 'لوحات رسم وورق مقوى وكرتون ملون للأنشطة والمشاريع.', 'ready', false),
  ('p-notes-print', 'MAZ-PRN-001', 'printing', 'طباعة مذكرات وملازم', 'طباعة مذكرات وملازم', 'طباعة أبيض وأسود أو ملون من ملفك، بعدد النسخ اللي تحتاجه.', 'service', true),
  ('p-copy', 'MAZ-PRN-002', 'printing', 'تصوير أوراق', 'تصوير أوراق ومستندات', 'تصوير مستندات وأوراق بكميات صغيرة وكبيرة بجودة واضحة.', 'service', false),
  ('p-binding', 'MAZ-PRN-003', 'printing', 'تجليد وتغليف', 'تجليد سلك وحراري', 'تجليد سلك وحراري وكعب للمذكرات والأبحاث والملازم.', 'service', false),
  ('p-laminate', 'MAZ-PRN-004', 'printing', 'تجليد وتغليف', 'تغليف وحماية أوراق', 'تغليف حراري يحمي الشهادات واللوحات والأوراق المهمة.', 'service', false),
  ('p-research', 'MAZ-PRN-005', 'printing', 'أبحاث ومشاريع', 'أبحاث ومشاريع طالب', 'طباعة وتنسيق أبحاث ومشاريع وأغلفة بتصميم مرتب.', 'service', false),
  ('p-board', 'MAZ-SCH-006', 'school', 'لوازم العرض', 'لوحات ووسائل تعليمية', 'لوحات تعليمية ووسائل ومجسمات مدرسية حسب المواصفات.', 'service', false),
  ('p-mug', 'MAZ-GFT-001', 'gifts', 'هدايا مخصصة', 'مج مطبوع بصورتك', 'صورة أو اسم أو تصميم على مج سيراميك أو حراري.', 'custom', true),
  ('p-tshirt', 'MAZ-GFT-002', 'gifts', 'هدايا مخصصة', 'تيشيرت مطبوع', 'طباعة حرارية على تيشيرت بمقاس ولون من اختيارك.', 'custom', false),
  ('p-cap', 'MAZ-GFT-003', 'gifts', 'هدايا مخصصة', 'كاب مطبوع بالاسم', 'كاب مطبوع بالاسم أو الشعار للرحلات والفرق والمناسبات.', 'custom', false),
  ('p-keychain', 'MAZ-GFT-004', 'gifts', 'هدايا مخصصة', 'ميدالية مخصصة بصورة', 'ميدالية بصورة أو اسم، هدية صغيرة بمعنى كبير.', 'custom', false),
  ('p-photo', 'MAZ-GFT-005', 'gifts', 'هدايا مخصصة', 'صورة على خشب أو زجاج', 'طباعة صورتك على خشب أو زجاج أو حجر للذكرى.', 'custom', false),
  ('p-namenote', 'MAZ-GFT-006', 'gifts', 'هدايا مخصصة', 'نوت بوك باسم الطالب', 'غلاف نوت بوك مطبوع بالاسم والتصميم اللي يعجبك.', 'custom', true),
  ('p-giftbox', 'MAZ-GFT-007', 'gifts', 'هدايا دعائية بالكميات', 'هدايا بشعار مدرستك أو نشاطك', 'منتجات دعائية تحمل شعار مدرسة أو أكاديمية أو نشاط تجاري.', 'custom', true),
  ('p-promopens', 'MAZ-GFT-008', 'gifts', 'هدايا دعائية بالكميات', 'أقلام دعائية مطبوعة', 'أقلام مطبوعة بالشعار وبيانات التواصل بكميات.', 'custom', false),
  ('p-promonote', 'MAZ-GFT-009', 'gifts', 'هدايا دعائية بالكميات', 'نوتات دعائية بالشعار', 'نوتات وأجندات بغلاف مطبوع بهوية جهتك.', 'custom', false),
  ('p-tote', 'MAZ-GFT-010', 'gifts', 'هدايا دعائية بالكميات', 'شنط قماش مطبوعة', 'شنط قماش عملية مطبوعة بشعارك للمناسبات والتوزيع.', 'custom', false),
  ('p-event', 'MAZ-GFT-011', 'gifts', 'هدايا دعائية بالكميات', 'هدايا مناسبات بالكميات', 'كميات للمناسبات والتكريمات والفعاليات بمواصفات موحدة.', 'custom', false),
  ('p-shield', 'MAZ-GFT-012', 'gifts', 'دروع وكؤوس', 'درع تكريم خشب وكريستال', 'دروع محفورة أو مطبوعة بالاسم والمناسبة وشعار الجهة.', 'custom', true),
  ('p-acrylic', 'MAZ-GFT-013', 'gifts', 'دروع وكؤوس', 'درع أكريليك', 'درع أكريليك شفاف بطباعة ملونة وتصميم حسب المناسبة.', 'custom', false),
  ('p-trophy', 'MAZ-GFT-014', 'gifts', 'دروع وكؤوس', 'كأس بطولة', 'كؤوس للمسابقات والأنشطة الرياضية والعلمية بأحجام مختلفة.', 'custom', false),
  ('p-medal', 'MAZ-GFT-015', 'gifts', 'دروع وكؤوس', 'ميداليات تفوق', 'ميداليات ذهبية وفضية وبرونزية بشريط وطباعة بالمناسبة.', 'custom', false),
  ('p-sash', 'MAZ-GFT-016', 'gifts', 'أوشحة وشهادات', 'وشاح تخرج أو تفوق', 'أوشحة مطبوعة أو مطرزة بالاسم والدفعة وشعار الجهة.', 'custom', true),
  ('p-cert', 'MAZ-GFT-017', 'gifts', 'أوشحة وشهادات', 'شهادات تقدير', 'تصميم وطباعة شهادات تقدير بأسماء الطلاب وشعار الجهة.', 'custom', false),
  ('p-uniform', 'MAZ-UNI-001', 'uniform', 'زي مدرسي', 'زي مدرسي (يونيفورم)', 'زي بمقاسات حسب المرحلة، وطلبات كميات للمدارس والمجموعات.', 'ready', true),
  ('p-backpack', 'MAZ-UNI-002', 'uniform', 'شنط مدرسية', 'شنطة ظهر مدرسية', 'شنط ظهر بجيوب متعددة ومقاسات للابتدائي والإعدادي والثانوي.', 'ready', true),
  ('p-trolley', 'MAZ-UNI-003', 'uniform', 'شنط مدرسية', 'شنطة عجل مدرسية', 'شنطة بعجل ويد سحب تخفف الحمل عن ظهر الطالب.', 'ready', false),
  ('p-bottle', 'MAZ-UNI-004', 'uniform', 'زمزميات ولانش بوكس', 'زمزمية ولانش بوكس', 'زمزميات ولانش بوكس عملية وآمنة للاستخدام اليومي.', 'ready', false),
  ('p-accessories', 'MAZ-UNI-005', 'uniform', 'إكسسوارات مدرسية', 'إكسسوارات زي مدرسي', 'كاب وشرابات وربطة وإكسسوارات تكمل الزي المدرسي.', 'ready', false),
  ('p-gamepad', 'MAZ-ELC-001', 'electronics', 'ألعاب إلكترونية', 'يد تحكم لاسلكية للألعاب', 'يد تحكم للألعاب على الموبايل والكمبيوتر وأجهزة اللعب، حسب التوافق المتاح.', 'ready', true),
  ('p-headset', 'MAZ-ELC-002', 'electronics', 'ألعاب إلكترونية', 'سماعة ألعاب بمايك', 'سماعة محيطية بمايك للعب والمذاكرة أونلاين والمكالمات.', 'ready', false),
  ('p-console', 'MAZ-ELC-003', 'electronics', 'بلايستيشن', 'جهاز بلايستيشن منزلي', 'جهاز ألعاب منزلي بالطلب — الموديل والتوفر والسعر يتأكدوا معاك قبل التنفيذ.', 'custom', true),
  ('p-psgames', 'MAZ-ELC-004', 'electronics', 'بلايستيشن', 'ألعاب بلايستيشن', 'ألعاب بلايستيشن على أقراص أو بطاقات شحن، حسب العناوين المتاحة وقت الطلب.', 'ready', false),
  ('p-pscontroller', 'MAZ-ELC-005', 'electronics', 'بلايستيشن', 'يد تحكم بلايستيشن', 'يد تحكم إضافية أو بديلة لجهاز البلايستيشن، وشواحن وقواعد شحن لها.', 'ready', false),
  ('p-laptop', 'MAZ-ELC-006', 'electronics', 'لابتوب وإكسسواراته', 'لابتوب للدراسة والشغل', 'لابتوب بالطلب حسب استخدامك وميزانيتك — المواصفات والموديل والسعر يتأكدوا قبل التنفيذ.', 'custom', true),
  ('p-laptopbag', 'MAZ-ELC-007', 'electronics', 'لابتوب وإكسسواراته', 'شنطة وحامل لابتوب', 'شنطة مبطنة وحامل وماوس وكيبورد وإكسسوارات تكمل شغل اللابتوب.', 'ready', false),
  ('p-earbuds', 'MAZ-ELC-008', 'electronics', 'إكسسوارات موبايل', 'سماعات موبايل لاسلكية', 'سماعات بلوتوث بعلبة شحن للمكالمات والموسيقى والمحاضرات.', 'ready', true),
  ('p-charger', 'MAZ-ELC-009', 'electronics', 'إكسسوارات موبايل', 'شاحن وكابل موبايل', 'شواحن وكابلات وباور بانك بأنواع منافذ مختلفة حسب جهازك.', 'ready', false),
  ('p-phonecase', 'MAZ-ELC-010', 'electronics', 'إكسسوارات موبايل', 'جراب وحماية شاشة موبايل', 'جرابات وحماية شاشة وحوامل موبايل — اكتب موديل جهازك في تفاصيل الطلب.', 'ready', false),
  ('p-sp-docs', 'MAZ-SLF-001', 'selfprint', 'مستندات ومذكرات', 'طباعة ذاتية — مستندات ومذكرات', 'حدد المقاس والألوان وعدد الصفحات والنسخ والتجليد بنفسك، وتوصلك لمدينتك.', 'service', true),
  ('p-sp-photos', 'MAZ-SLF-002', 'selfprint', 'صور', 'طباعة ذاتية — صور', 'اطبع صورك بالمقاس والورق اللي تختاره، وحدد عدد النسخ بنفسك.', 'service', false),
  ('p-sp-stickers', 'MAZ-SLF-003', 'selfprint', 'ملصقات', 'طباعة ذاتية — ملصقات', 'ملصقات باسمك أو تصميمك بالمقاس والكمية اللي تحددها.', 'service', false),
  ('p-sp-books', 'MAZ-SLF-004', 'selfprint', 'كتب وملازم', 'طباعة ذاتية — كتب وملازم', 'ملازم وكتب بوجهين وتجليد من اختيارك، بعدد نسخ تحدده بنفسك.', 'service', false),
  ('p-schoolkit', 'MAZ-SCH-007', 'school', 'مستلزمات دراسية', 'طقم تجهيزات مدرسية متكامل', 'كراسات وأقلام ومسطرة وممحاة وبراية في طقم واحد حسب المرحلة.', 'ready', true),
  ('p-labels', 'MAZ-SCH-008', 'school', 'مستلزمات تعليمية', 'ملصقات أسماء وجدول حصص', 'ملصقات أسماء للكتب والكراسات وجدول حصص ملون للطالب.', 'ready', false),
  ('p-eduflash', 'MAZ-SCH-009', 'school', 'مستلزمات تعليمية', 'بطاقات تعليمية مصورة', 'بطاقات حروف وأرقام وكلمات مصورة للتعلم باللعب في البيت والمدرسة.', 'ready', false),
  ('p-mousekb', 'MAZ-ELC-011', 'electronics', 'لابتوب وإكسسواراته', 'ماوس وكيبورد لاسلكي', 'ماوس وكيبورد لاسلكي للدراسة والشغل والألعاب الخفيفة.', 'ready', false),
  ('p-tablet', 'MAZ-ELC-012', 'electronics', 'إكسسوارات موبايل', 'تابلت للدراسة بالطلب', 'تابلت للدراسة والمحاضرات بالطلب — المقاس والمواصفات والسعر يتأكدوا قبل التنفيذ.', 'custom', false),
  ('p-yarn', 'MAZ-CRF-001', 'crafts', 'خيوط وأشغال يدوية', 'طقم خيوط وكروشيه', 'خيوط ملونة وإبر كروشيه وإكسسوارات أشغال يدوية للمبتدئين.', 'ready', true),
  ('p-beads', 'MAZ-CRF-002', 'crafts', 'خرز وإكسسوارات', 'علبة خرز ملون لصنع الإكسسوارات', 'خرز بألوان ومقاسات مختلفة مع خيوط وأقفال لصنع الأساور والعقود.', 'ready', false),
  ('p-clay', 'MAZ-CRF-003', 'crafts', 'صلصال وعجائن', 'صلصال ملون للتشكيل', 'صلصال وعجائن تشكيل بألوان متعددة للأنشطة الفنية والمدرسية.', 'ready', false),
  ('p-puzzle', 'MAZ-CRF-004', 'crafts', 'ألعاب ذكاء وبازل', 'بازل تركيب بعدد قطع مختلف', 'بازل صور طبيعة ومدن وشخصيات عامة بمستويات صعوبة مختلفة.', 'ready', false),
  ('p-cube', 'MAZ-CRF-005', 'crafts', 'ألعاب ذكاء وبازل', 'مكعب ذكاء ملون', 'مكعب ألغاز دوّار لتنمية التركيز والتفكير، بمقاسات ومستويات مختلفة.', 'ready', false),
  ('p-model', 'MAZ-CRF-006', 'crafts', 'نماذج ومجسمات', 'مجسمات تعليمية ومدرسية', 'مجسمات ونماذج للمشاريع المدرسية حسب الموضوع والمواصفات.', 'custom', false),
  ('p-stapler', 'MAZ-OFF-002', 'office', 'دباسات وخرامات', 'دباسة وخرامة مكتب', 'دباسة وخرامة ومشابك ورق لتنظيم الأوراق والمذكرات.', 'ready', false),
  ('p-organizer', 'MAZ-OFF-003', 'office', 'تنظيم وملفات مكتب', 'منظم مكتب وأدراج ورق', 'منظم أقلام وأدراج وحوامل ملفات ترتب مكتب المعلم والطالب.', 'ready', false),
  ('p-stamp', 'MAZ-OFF-004', 'office', 'أختام ولوازم إدارية', 'ختم مخصص بالاسم أو الشعار', 'ختم أوتوماتيك بالاسم أو شعار الجهة بمعاينة قبل التنفيذ.', 'custom', false),
  ('p-printerhome', 'MAZ-OFE-001', 'officeelec', 'طابعات', 'طابعة منزلية ومكتبية بالطلب', 'طابعة حبر أو ليزر للبيت والمكتب بالطلب — النوع والسعر يتأكدوا قبل التنفيذ.', 'custom', true),
  ('p-calc', 'MAZ-OFE-002', 'officeelec', 'آلات حاسبة', 'آلة حاسبة علمية', 'آلة حاسبة علمية للطالب في الرياضيات والفيزياء والهندسة.', 'ready', true),
  ('p-flash', 'MAZ-OFE-003', 'officeelec', 'تخزين وفلاشات', 'فلاشة وكارت ذاكرة', 'فلاشات وكروت ذاكرة بسعات مختلفة لنقل الملفات والمذكرات.', 'ready', false),
  ('p-deskmouse', 'MAZ-OFE-004', 'officeelec', 'إكسسوارات كمبيوتر مكتبي', 'إكسسوارات كمبيوتر مكتبي', 'ماوس وكيبورد وسماعات وكابلات للكمبيوتر المكتبي واللابتوب.', 'ready', false),
  ('p-rulers', 'MAZ-ENG-002', 'engineering', 'مساطر وقياس', 'طقم مساطر ومثلثات قياس', 'مساطر ومثلثات ومنقلة بمقاسات للرسم الهندسي والمدرسي.', 'ready', false),
  ('p-compass', 'MAZ-ENG-003', 'engineering', 'براجل ومثلثات', 'برجل هندسي احترافي', 'برجل معدني دقيق للرسم الهندسي في المدرسة والجامعة.', 'ready', false),
  ('p-drawboard', 'MAZ-ENG-004', 'engineering', 'لوحات رسم هندسي', 'لوحة رسم هندسي بمسطرة منزلقة', 'لوحة رسم هندسي بمقاسات مختلفة لطلاب الهندسة والفنون التطبيقية.', 'ready', false),
  ('p-acrylicpaint', 'MAZ-ART-001', 'arts', 'ألوان ودهانات', 'ألوان أكريليك وجواش', 'ألوان أكريليك وجواش ومائية بأنابيب وعلب للرسم والتلوين.', 'ready', true),
  ('p-brushes', 'MAZ-ART-002', 'arts', 'فرش وأدوات رسم', 'طقم فرش رسم', 'فرش رسم بمقاسات وخامات مختلفة للألوان المائية والأكريليك.', 'ready', false),
  ('p-canvas', 'MAZ-ART-003', 'arts', 'كانفس وورق فني', 'كانفس ولوحات قماش للرسم', 'كانفس مشدود على إطار خشبي وورق فني بمقاسات مختلفة.', 'ready', false),
  ('p-calligraphy', 'MAZ-ART-004', 'arts', 'خط عربي وزخرفة', 'أقلام خط عربي وحبر', 'أقلام خط عربي بمقاسات وحبر ملون لتعلم الخط والزخرفة.', 'ready', false),
  ('p-giftwrap', 'MAZ-GFT-018', 'gifts', 'تغليف هدايا', 'تغليف هدايا وبوكسات', 'تغليف هدايا بورق وشرائط وبوكسات بألوان ومقاسات حسب المناسبة.', 'service', false),
  ('p-blocks', 'MAZ-KID-001', 'kids', 'ألعاب تعليمية', 'مكعبات تركيب تعليمية للأطفال', 'مكعبات تركيب ملونة آمنة تنمي مهارات الطفل الحركية والذهنية.', 'ready', true),
  ('p-coloringbook', 'MAZ-KID-002', 'kids', 'تلوين وأنشطة أطفال', 'كتاب تلوين وأنشطة أطفال', 'كتب تلوين وأنشطة ومتاهات وتوصيل نقاط للأطفال بأعمار مختلفة.', 'ready', false),
  ('p-storybook', 'MAZ-KID-003', 'kids', 'قصص وكتب أطفال', 'قصص أطفال مصورة', 'قصص مصورة قصيرة قبل النوم وقصص تعليمية بأسلوب بسيط ومحبب.', 'ready', false),
  ('p-safecolors', 'MAZ-KID-004', 'kids', 'أدوات أطفال آمنة', 'ألوان شمع وصلصال آمن للأطفال', 'ألوان شمع وصلصال غير سام بمقاسات مناسبة لأيدي الأطفال الصغار.', 'ready', false),
  ('p-spiralnote', 'MAZ-PAP-002', 'paper', 'كشاكيل وكراسات', 'كشكول سلك بمقاسات وأعداد ورق', 'كشاكيل سلك مسطرة ومربعات وبيضاء للطالب والجامعة.', 'ready', true),
  ('p-agenda', 'MAZ-PAP-003', 'paper', 'نوتات وأجندات', 'نوتة وأجندة تنظيم', 'نوتات وأجندات يومية وأسبوعية لتنظيم المذاكرة والشغل.', 'ready', false),
  ('p-paperream', 'MAZ-PAP-004', 'paper', 'ورق طباعة وتصوير', 'رزمة ورق طباعة A4', 'ورق طباعة وتصوير أبيض بمقاسات وأوزان مختلفة بالرزمة والكرتونة.', 'ready', false),
  ('p-envelopes', 'MAZ-PAP-005', 'paper', 'أظرف وبطاقات', 'أظرف وبطاقات ملونة', 'أظرف وبطاقات دعوة وتهنئة بألوان ومقاسات للمناسبات والمدارس.', 'ready', false),
  ('p-whiteboard', 'MAZ-BRD-001', 'boards', 'سبورات بيضاء', 'سبورة بيضاء للكتابة', 'سبورة بيضاء بمقاسات للبيت والمدرسة والمجموعات، بإطار وحوامل.', 'ready', true),
  ('p-magnetboard', 'MAZ-BRD-002', 'boards', 'سبورات مغناطيسية', 'سبورة مغناطيسية صغيرة', 'سبورة مغناطيسية للمكتب والبيت لتعليق الملاحظات والجداول.', 'ready', false),
  ('p-easel', 'MAZ-BRD-003', 'boards', 'حوامل عرض', 'حامل لوحات وعرض', 'حوامل لوحات وسبورات خشبية ومعدنية للعرض والرسم والشرح.', 'ready', false),
  ('p-boardmarkers', 'MAZ-BRD-004', 'boards', 'أقلام وممحاة سبورة', 'أقلام سبورة وممحاة ومغناطيس', 'أقلام سبورة بألوان أساسية وممحاة ومغناطيس تثبيت للمعلم.', 'ready', false),
  ('p-flyer', 'MAZ-PRN-006', 'printing', 'مطبوعات دعائية', 'فلاير وبروشور دعائي', 'طباعة فلاير وبروشور وكروت شخصية لنشاطك أو مدرستك بكميات.', 'service', false)
on conflict (id) do update set code = excluded.code, category_id = excluded.category_id,
  subcategory = excluded.subcategory, name_ar = excluded.name_ar, description_ar = excluded.description_ar,
  product_type = excluded.product_type, is_featured = excluded.is_featured, updated_at = now();

-- البنود التفصيلية (price_egp/stock_qty فاضية لحد ما تدخلها الإدارة)
insert into public.maz_product_variants (product_id, code, name_ar, unit_ar, note_ar, sort_order) values
  ('p-notebooks', 'MAZ-PAP-001-V01', 'كراسة مسطرة عربي 28 ورقة — غلاف ورقي', 'دستة (12)', 'للمرحلة الابتدائية', 1),
  ('p-notebooks', 'MAZ-PAP-001-V02', 'كراسة مسطرة عربي 40 ورقة — غلاف ورقي', 'دستة (12)', null, 2),
  ('p-notebooks', 'MAZ-PAP-001-V03', 'كراسة مسطرة عربي 60 ورقة — غلاف مقوى', 'دستة (12)', null, 3),
  ('p-notebooks', 'MAZ-PAP-001-V04', 'كراسة مسطرة عربي 80 ورقة — غلاف مقوى', 'دستة (12)', null, 4),
  ('p-notebooks', 'MAZ-PAP-001-V05', 'كراسة مسطرة عربي 100 ورقة — غلاف مقوى', 'دستة (12)', null, 5),
  ('p-notebooks', 'MAZ-PAP-001-V06', 'كراسة مربعات رياضيات 40 ورقة — مربعات صغيرة', 'دستة (12)', null, 6),
  ('p-notebooks', 'MAZ-PAP-001-V07', 'كراسة مربعات رياضيات 60 ورقة — مربعات صغيرة', 'دستة (12)', null, 7),
  ('p-notebooks', 'MAZ-PAP-001-V08', 'كراسة مربعات كبيرة 40 ورقة — للصفوف الأولى', 'دستة (12)', null, 8),
  ('p-notebooks', 'MAZ-PAP-001-V09', 'كراسة إنجليزي مسطرة 40 ورقة — سطرين', 'دستة (12)', null, 9),
  ('p-notebooks', 'MAZ-PAP-001-V10', 'كراسة إنجليزي مسطرة 60 ورقة — سطرين', 'دستة (12)', null, 10),
  ('p-notebooks', 'MAZ-PAP-001-V11', 'كراسة رسم بيضاء 20 ورقة — ورق سميك', 'دستة (12)', null, 11),
  ('p-notebooks', 'MAZ-PAP-001-V12', 'كراسة رسم بيضاء 40 ورقة — ورق سميك', 'دستة (12)', null, 12),
  ('p-notebooks', 'MAZ-PAP-001-V13', 'كراسة موسيقى (نوتة) 20 ورقة', 'دستة (12)', null, 13),
  ('p-notebooks', 'MAZ-PAP-001-V14', 'كراسة دبل (عربي/إنجليزي) 60 ورقة', 'دستة (12)', null, 14),
  ('p-pens', 'MAZ-SCH-001-V01', 'قلم جاف أزرق سن 0.7 مم', 'علبة 50', 'الأكثر طلبًا', 1),
  ('p-pens', 'MAZ-SCH-001-V02', 'قلم جاف أسود سن 0.7 مم', 'علبة 50', null, 2),
  ('p-pens', 'MAZ-SCH-001-V03', 'قلم جاف أحمر سن 0.7 مم', 'علبة 50', 'للتصحيح', 3),
  ('p-pens', 'MAZ-SCH-001-V04', 'قلم جاف أخضر سن 0.7 مم', 'علبة 50', null, 4),
  ('p-pens', 'MAZ-SCH-001-V05', 'قلم جاف كبس (ضغطة) أزرق', 'علبة 12', null, 5),
  ('p-pens', 'MAZ-SCH-001-V06', 'قلم جاف جل أزرق 0.5 مم', 'علبة 12', null, 6),
  ('p-pens', 'MAZ-SCH-001-V07', 'قلم جاف جل أسود 0.5 مم', 'علبة 12', null, 7),
  ('p-pens', 'MAZ-SCH-001-V08', 'قلم رصاص HB خشب', 'علبة 12', null, 8),
  ('p-pens', 'MAZ-SCH-001-V09', 'قلم رصاص 2B خشب للرسم', 'علبة 12', null, 9),
  ('p-pens', 'MAZ-SCH-001-V10', 'قلم رصاص سنون 0.5 مم + علبة سنون', 'قطعة', null, 10),
  ('p-pens', 'MAZ-SCH-001-V11', 'قلم رصاص سنون 0.7 مم + علبة سنون', 'قطعة', null, 11),
  ('p-pens', 'MAZ-SCH-001-V12', 'قلم حبر سائل (ريشة) + خراطيش حبر', 'قطعة', null, 12),
  ('p-pens', 'MAZ-SCH-001-V13', 'قلم تحديد (هايلايتر) أصفر', 'علبة 12', null, 13),
  ('p-pens', 'MAZ-SCH-001-V14', 'قلم تحديد ألوان مشكلة (4 ألوان)', 'طقم', null, 14),
  ('p-pens', 'MAZ-SCH-001-V15', 'قلم سبورة أبيض أزرق/أسود/أحمر', 'علبة 12', 'قابل للمسح', 15),
  ('p-pens', 'MAZ-SCH-001-V16', 'ممحاة بيضاء صغيرة', 'علبة 30', null, 16),
  ('p-pens', 'MAZ-SCH-001-V17', 'براية معدنية بفتحة واحدة', 'علبة 24', null, 17),
  ('p-pens', 'MAZ-SCH-001-V18', 'براية بلاستيك بعلبة تجميع', 'علبة 12', null, 18),
  ('p-colors', 'MAZ-SCH-002-V01', 'ألوان خشبية 12 لون — علبة كرتون', 'علبة', null, 1),
  ('p-colors', 'MAZ-SCH-002-V02', 'ألوان خشبية 24 لون — علبة كرتون', 'علبة', null, 2),
  ('p-colors', 'MAZ-SCH-002-V03', 'ألوان خشبية 36 لون — علبة معدنية', 'علبة', null, 3),
  ('p-colors', 'MAZ-SCH-002-V04', 'ألوان خشبية 48 لون — علبة معدنية', 'علبة', null, 4),
  ('p-colors', 'MAZ-SCH-002-V05', 'ألوان فلوماستر 12 لون — سن رفيع', 'علبة', null, 5),
  ('p-colors', 'MAZ-SCH-002-V06', 'ألوان فلوماستر 24 لون — سن رفيع', 'علبة', null, 6),
  ('p-colors', 'MAZ-SCH-002-V07', 'ألوان فلوماستر 12 لون — سن عريض قابل للغسل', 'علبة', null, 7),
  ('p-colors', 'MAZ-SCH-002-V08', 'ألوان شمع 12 لون', 'علبة', 'للأطفال', 8),
  ('p-colors', 'MAZ-SCH-002-V09', 'ألوان شمع 24 لون', 'علبة', null, 9),
  ('p-colors', 'MAZ-SCH-002-V10', 'ألوان مائية أقراص 12 لون + فرشة', 'علبة', null, 10),
  ('p-colors', 'MAZ-SCH-002-V11', 'ألوان مائية أنابيب 12 لون', 'علبة', null, 11),
  ('p-colors', 'MAZ-SCH-002-V12', 'ألوان جواش 6 ألوان × 25 مل', 'طقم', null, 12),
  ('p-colors', 'MAZ-SCH-002-V13', 'ألوان أكريليك مدرسية 6 ألوان', 'طقم', null, 13),
  ('p-geometry', 'MAZ-ENG-001-V01', 'علبة هندسة معدنية كاملة (مسطرة 15 سم + مثلثان + منقلة + برجل + قلم رصاص)', 'علبة', null, 1),
  ('p-geometry', 'MAZ-ENG-001-V02', 'علبة هندسة بلاستيك كاملة', 'علبة', null, 2),
  ('p-geometry', 'MAZ-ENG-001-V03', 'علبة هندسة كبيرة للثانوي (مسطرة 20 سم)', 'علبة', null, 3),
  ('p-geometry', 'MAZ-ENG-001-V04', 'طقم هندسة مرن غير قابل للكسر', 'طقم', 'للأطفال', 4),
  ('p-pencilcase', 'MAZ-SCH-003-V01', 'مقلمة قماش بسحاب واحد — ألوان مشكلة', 'قطعة', null, 1),
  ('p-pencilcase', 'MAZ-SCH-003-V02', 'مقلمة قماش بسحابين وجيوب داخلية', 'قطعة', null, 2),
  ('p-pencilcase', 'MAZ-SCH-003-V03', 'مقلمة سيليكون مرنة', 'قطعة', null, 3),
  ('p-pencilcase', 'MAZ-SCH-003-V04', 'مقلمة معدنية برسومات أطفال', 'قطعة', null, 4),
  ('p-pencilcase', 'MAZ-SCH-003-V05', 'مقلمة جلد صناعي للثانوي', 'قطعة', null, 5),
  ('p-pencilcase', 'MAZ-SCH-003-V06', 'مقلمة شفافة للامتحانات', 'قطعة', 'مطلوبة في لجان الامتحان', 6),
  ('p-pencilcase', 'MAZ-SCH-003-V07', 'مقلمة رول (قابلة للطي) بأقسام', 'قطعة', null, 7),
  ('p-files', 'MAZ-SCH-004-V01', 'ملف بلاستيك شفاف A4 بكبسولة', 'دستة (12)', null, 1),
  ('p-files', 'MAZ-SCH-004-V02', 'ملف بلاستيك ملون A4 بكبسولة', 'دستة (12)', null, 2),
  ('p-files', 'MAZ-SCH-004-V03', 'حافظة أوراق شفافة A4 (جيب) — 100 جيب', 'علبة 100', null, 3),
  ('p-files', 'MAZ-SCH-004-V04', 'ملف بأستك (فولدر) A4 — ألوان مشكلة', 'دستة (12)', null, 4),
  ('p-files', 'MAZ-SCH-004-V05', 'ملف حلقات (بايندر) A4 — حلقتان', 'قطعة', null, 5),
  ('p-files', 'MAZ-SCH-004-V06', 'ملف حلقات (بايندر) A4 — 4 حلقات عريض', 'قطعة', null, 6),
  ('p-files', 'MAZ-SCH-004-V07', 'منظم ملفات أكورديون 12 قسم', 'قطعة', null, 7),
  ('p-files', 'MAZ-SCH-004-V08', 'حافظة شهادات ومستندات مقوى A4', 'قطعة', null, 8),
  ('p-files', 'MAZ-SCH-004-V09', 'ظرف بلاستيك بسحاب A4', 'دستة (12)', null, 9),
  ('p-files', 'MAZ-SCH-004-V10', 'ظرف بلاستيك بسحاب A5', 'دستة (12)', null, 10),
  ('p-desk', 'MAZ-OFF-001-V01', 'دباسة مكتب صغيرة (دبابيس 10)', 'قطعة', null, 1),
  ('p-desk', 'MAZ-OFF-001-V02', 'دباسة مكتب كبيرة (دبابيس 24/6)', 'قطعة', null, 2),
  ('p-desk', 'MAZ-OFF-001-V03', 'خرامة ورق فتحتين — معدنية', 'قطعة', null, 3),
  ('p-desk', 'MAZ-OFF-001-V04', 'مقص مكتب 21 سم — يد بلاستيك', 'قطعة', null, 4),
  ('p-desk', 'MAZ-OFF-001-V05', 'قاطع ورق (كتر) صغير + نصال بديلة', 'قطعة', null, 5),
  ('p-desk', 'MAZ-OFF-001-V06', 'صمغ سائل 50 مل', 'علبة 12', null, 6),
  ('p-desk', 'MAZ-OFF-001-V07', 'صمغ ستيك 21 جم', 'علبة 24', null, 7),
  ('p-desk', 'MAZ-OFF-001-V08', 'شريط لاصق شفاف 2.5 سم', 'رول', null, 8),
  ('p-desk', 'MAZ-OFF-001-V09', 'مشابك ورق معدنية 33 مم', 'علبة 100', null, 9),
  ('p-desk', 'MAZ-OFF-001-V10', 'دبابيس ضغط ملونة للوحات', 'علبة 50', null, 10),
  ('p-desk', 'MAZ-OFF-001-V11', 'مسطرة بلاستيك 30 سم', 'دستة (12)', null, 11),
  ('p-desk', 'MAZ-OFF-001-V12', 'آلة حاسبة مكتبية 12 رقم', 'قطعة', null, 12),
  ('p-paper', 'MAZ-SCH-005-V01', 'لوحة رسم بيضاء 35×50 سم — ورق مقوى', 'دستة (12)', null, 1),
  ('p-paper', 'MAZ-SCH-005-V02', 'لوحة رسم بيضاء 50×70 سم', 'دستة (12)', null, 2),
  ('p-paper', 'MAZ-SCH-005-V03', 'كرتون ملون A4 — ألوان مشكلة', 'رزمة 100 ورقة', null, 3),
  ('p-paper', 'MAZ-SCH-005-V04', 'كرتون ملون 50×70 سم', 'دستة (12)', null, 4),
  ('p-paper', 'MAZ-SCH-005-V05', 'ورق فوم ملون A4', 'رزمة 50 ورقة', 'للأشغال', 5),
  ('p-paper', 'MAZ-SCH-005-V06', 'ورق فوم جليتر A4', 'رزمة 20 ورقة', null, 6),
  ('p-paper', 'MAZ-SCH-005-V07', 'ورق كريب ملون', 'رول', null, 7),
  ('p-paper', 'MAZ-SCH-005-V08', 'ورق شفاف (كلك) A4', 'رزمة 50 ورقة', null, 8),
  ('p-paper', 'MAZ-SCH-005-V09', 'ورق رسم بياني A4', 'رزمة 50 ورقة', null, 9),
  ('p-paper', 'MAZ-SCH-005-V10', 'لوحة كانسون ملونة 50×70 سم', 'دستة (12)', null, 10),
  ('p-notes-print', 'MAZ-PRN-001-V01', 'طباعة مذكرة أبيض وأسود A4 — وجه واحد، ورق 70 جم', 'صفحة', 'السعر حسب عدد الصفحات والنسخ', 1),
  ('p-notes-print', 'MAZ-PRN-001-V02', 'طباعة مذكرة أبيض وأسود A4 — وجهين، ورق 70 جم', 'صفحة', null, 2),
  ('p-notes-print', 'MAZ-PRN-001-V03', 'طباعة مذكرة أبيض وأسود A4 — ورق 80 جم', 'صفحة', null, 3),
  ('p-notes-print', 'MAZ-PRN-001-V04', 'طباعة مذكرة ملون A4 — ورق 80 جم', 'صفحة', null, 4),
  ('p-notes-print', 'MAZ-PRN-001-V05', 'طباعة ملزمة A5 أبيض وأسود — وجهين', 'صفحة', null, 5),
  ('p-notes-print', 'MAZ-PRN-001-V06', 'طباعة مذكرة بغلاف ملون مقوى 250 جم', 'نسخة', null, 6),
  ('p-notes-print', 'MAZ-PRN-001-V07', 'طباعة مذكرة بغلاف شفاف + ظهر مقوى', 'نسخة', null, 7),
  ('p-notes-print', 'MAZ-PRN-001-V08', 'كميات كبيرة (50+ نسخة) — سعر خاص', 'نسخة', 'يُتفق عند الطلب', 8),
  ('p-copy', 'MAZ-PRN-002-V01', 'تصوير مستند A4 أبيض وأسود — وجه واحد', 'صفحة', null, 1),
  ('p-copy', 'MAZ-PRN-002-V02', 'تصوير مستند A4 أبيض وأسود — وجهين', 'صفحة', null, 2),
  ('p-copy', 'MAZ-PRN-002-V03', 'تصوير مستند A4 ملون', 'صفحة', null, 3),
  ('p-copy', 'MAZ-PRN-002-V04', 'تصوير A3 أبيض وأسود', 'صفحة', null, 4),
  ('p-copy', 'MAZ-PRN-002-V05', 'تصوير A3 ملون', 'صفحة', null, 5),
  ('p-copy', 'MAZ-PRN-002-V06', 'تصوير بطاقة/مستند رسمي (وجهين على ورقة)', 'ورقة', null, 6),
  ('p-copy', 'MAZ-PRN-002-V07', 'تصوير كميات (500+ ورقة)', 'صفحة', 'سعر كمية', 7),
  ('p-binding', 'MAZ-PRN-003-V01', 'تجليد سلك بلاستيك A4 — حتى 100 ورقة', 'نسخة', null, 1),
  ('p-binding', 'MAZ-PRN-003-V02', 'تجليد سلك بلاستيك A4 — 100 إلى 250 ورقة', 'نسخة', null, 2),
  ('p-binding', 'MAZ-PRN-003-V03', 'تجليد سلك معدني A4', 'نسخة', null, 3),
  ('p-binding', 'MAZ-PRN-003-V04', 'تجليد حراري (كعب) A4 — حتى 200 ورقة', 'نسخة', null, 4),
  ('p-binding', 'MAZ-PRN-003-V05', 'تجليد حراري A4 — أكثر من 200 ورقة', 'نسخة', null, 5),
  ('p-binding', 'MAZ-PRN-003-V06', 'تجليد كعب قماش/جلد صناعي للأبحاث', 'نسخة', null, 6),
  ('p-binding', 'MAZ-PRN-003-V07', 'تجليد A5 سلك أو حراري', 'نسخة', null, 7),
  ('p-laminate', 'MAZ-PRN-004-V01', 'تغليف حراري A4 — فيلم 80 ميكرون', 'ورقة', null, 1),
  ('p-laminate', 'MAZ-PRN-004-V02', 'تغليف حراري A4 — فيلم 125 ميكرون', 'ورقة', null, 2),
  ('p-laminate', 'MAZ-PRN-004-V03', 'تغليف حراري A3', 'ورقة', null, 3),
  ('p-laminate', 'MAZ-PRN-004-V04', 'تغليف بطاقة شخصية/كارنيه', 'قطعة', null, 4),
  ('p-laminate', 'MAZ-PRN-004-V05', 'تغليف شهادة تقدير A4', 'ورقة', null, 5),
  ('p-laminate', 'MAZ-PRN-004-V06', 'تغليف لوحة تعليمية 50×70 سم', 'لوحة', null, 6),
  ('p-research', 'MAZ-PRN-005-V01', 'طباعة بحث مدرسي A4 أبيض وأسود + غلاف', 'بحث', null, 1),
  ('p-research', 'MAZ-PRN-005-V02', 'طباعة بحث ملون + غلاف مصمم', 'بحث', null, 2),
  ('p-research', 'MAZ-PRN-005-V03', 'تنسيق بحث (عناوين وفهرس وترقيم صفحات)', 'بحث', null, 3),
  ('p-research', 'MAZ-PRN-005-V04', 'طباعة مشروع تخرج + تجليد كعب', 'نسخة', null, 4),
  ('p-research', 'MAZ-PRN-005-V05', 'غلاف بحث مقوى مطبوع بالاسم والعنوان', 'غلاف', null, 5),
  ('p-research', 'MAZ-PRN-005-V06', 'طباعة لوحة مشروع 50×70 سم ملون', 'لوحة', null, 6),
  ('p-board', 'MAZ-SCH-006-V01', 'لوحة تعليمية مطبوعة 50×70 سم — مادة حسب الطلب', 'لوحة', null, 1),
  ('p-board', 'MAZ-SCH-006-V02', 'لوحة تعليمية 35×50 سم', 'لوحة', null, 2),
  ('p-board', 'MAZ-SCH-006-V03', 'لوحة مغناطيسية تعليمية بحروف وأرقام', 'طقم', null, 3),
  ('p-board', 'MAZ-SCH-006-V04', 'مجسم تعليمي (جسم إنسان/خريطة/دورة حياة)', 'قطعة', 'حسب الموضوع', 4),
  ('p-board', 'MAZ-SCH-006-V05', 'خريطة تعليمية ملونة 70×100 سم', 'قطعة', null, 5),
  ('p-board', 'MAZ-SCH-006-V06', 'لوحة جدول حصص/قواعد فصل قابلة للكتابة', 'لوحة', null, 6),
  ('p-mug', 'MAZ-GFT-001-V01', 'مج سيراميك أبيض 330 مل — طباعة صورة/اسم', 'قطعة', null, 1),
  ('p-mug', 'MAZ-GFT-001-V02', 'مج سيراميك ملون من الداخل 330 مل', 'قطعة', null, 2),
  ('p-mug', 'MAZ-GFT-001-V03', 'مج حراري (ترمس) 450 مل — طباعة اسم/شعار', 'قطعة', null, 3),
  ('p-mug', 'MAZ-GFT-001-V04', 'مج سحري (يتغير بالحرارة) 330 مل', 'قطعة', null, 4),
  ('p-mug', 'MAZ-GFT-001-V05', 'طقم مجين (كابلز) بتصميم واحد', 'طقم', null, 5),
  ('p-mug', 'MAZ-GFT-001-V06', 'مج + علبة هدية وتغليف', 'قطعة', null, 6),
  ('p-tshirt', 'MAZ-GFT-002-V01', 'تيشيرت قطن أبيض — طباعة حرارية، مقاسات S إلى XXL', 'قطعة', null, 1),
  ('p-tshirt', 'MAZ-GFT-002-V02', 'تيشيرت قطن ملون — طباعة حرارية، مقاسات S إلى XXL', 'قطعة', null, 2),
  ('p-tshirt', 'MAZ-GFT-002-V03', 'تيشيرت أطفال قطن — مقاسات 4 إلى 14 سنة', 'قطعة', null, 3),
  ('p-tshirt', 'MAZ-GFT-002-V04', 'هودي شتوي — طباعة صدر/ظهر', 'قطعة', null, 4),
  ('p-tshirt', 'MAZ-GFT-002-V05', 'تيشيرتات فرق/رحلات بالكميات — شعار واحد', 'قطعة', 'سعر كمية', 5),
  ('p-cap', 'MAZ-GFT-003-V01', 'كاب قطن مطبوع بالاسم — ألوان مشكلة', 'قطعة', null, 1),
  ('p-cap', 'MAZ-GFT-003-V02', 'كاب مطبوع بشعار مدرسة/فريق — كميات', 'قطعة', null, 2),
  ('p-cap', 'MAZ-GFT-003-V03', 'كاب أطفال مطبوع بالاسم', 'قطعة', null, 3),
  ('p-keychain', 'MAZ-GFT-004-V01', 'ميدالية أكريليك بصورة — وجه واحد', 'قطعة', null, 1),
  ('p-keychain', 'MAZ-GFT-004-V02', 'ميدالية أكريليك بصورة — وجهين', 'قطعة', null, 2),
  ('p-keychain', 'MAZ-GFT-004-V03', 'ميدالية خشب محفورة بالاسم', 'قطعة', null, 3),
  ('p-keychain', 'MAZ-GFT-004-V04', 'ميدالية معدنية محفورة', 'قطعة', null, 4),
  ('p-keychain', 'MAZ-GFT-004-V05', 'ميدالية جلد بالاسم', 'قطعة', null, 5),
  ('p-photo', 'MAZ-GFT-005-V01', 'طباعة صورة على خشب 20×30 سم', 'قطعة', null, 1),
  ('p-photo', 'MAZ-GFT-005-V02', 'طباعة صورة على خشب 30×40 سم', 'قطعة', null, 2),
  ('p-photo', 'MAZ-GFT-005-V03', 'طباعة صورة على زجاج 20×30 سم بقاعدة', 'قطعة', null, 3),
  ('p-photo', 'MAZ-GFT-005-V04', 'طباعة صورة على حجر (سليت) 15×20 سم', 'قطعة', null, 4),
  ('p-photo', 'MAZ-GFT-005-V05', 'طباعة صورة على أكريليك شفاف 20×30 سم', 'قطعة', null, 5),
  ('p-photo', 'MAZ-GFT-005-V06', 'بازل صورة شخصية 120 قطعة', 'قطعة', null, 6),
  ('p-namenote', 'MAZ-GFT-006-V01', 'نوت بوك A5 غلاف مطبوع بالاسم — 100 ورقة مسطرة', 'قطعة', null, 1),
  ('p-namenote', 'MAZ-GFT-006-V02', 'نوت بوك A5 غلاف مطبوع بصورة الطالب', 'قطعة', null, 2),
  ('p-namenote', 'MAZ-GFT-006-V03', 'كشكول سلك بغلاف مخصص بالاسم — 100 ورقة', 'قطعة', null, 3),
  ('p-namenote', 'MAZ-GFT-006-V04', 'أجندة بغلاف مطبوع بالاسم', 'قطعة', null, 4),
  ('p-giftbox', 'MAZ-GFT-007-V01', 'بوكس هدايا دعائي (مج + نوتة + قلم) بشعار الجهة', 'بوكس', 'كميات', 1),
  ('p-giftbox', 'MAZ-GFT-007-V02', 'بوكس ترحيبي للطلاب الجدد بشعار المدرسة', 'بوكس', null, 2),
  ('p-giftbox', 'MAZ-GFT-007-V03', 'طقم مكتب دعائي (نوتة + قلم + ميدالية)', 'طقم', null, 3),
  ('p-giftbox', 'MAZ-GFT-007-V04', 'هدايا مؤتمرات وفعاليات بالشعار', 'قطعة', 'حسب المكونات', 4),
  ('p-promopens', 'MAZ-GFT-008-V01', 'قلم جاف بلاستيك مطبوع بالشعار — حد أدنى 100', 'قطعة', null, 1),
  ('p-promopens', 'MAZ-GFT-008-V02', 'قلم جاف معدني محفور بالشعار — حد أدنى 50', 'قطعة', null, 2),
  ('p-promopens', 'MAZ-GFT-008-V03', 'قلم لمس (تاتش) مطبوع بالشعار', 'قطعة', null, 3),
  ('p-promonote', 'MAZ-GFT-009-V01', 'نوتة A5 غلاف مطبوع بالشعار — 80 ورقة', 'قطعة', 'كميات', 1),
  ('p-promonote', 'MAZ-GFT-009-V02', 'أجندة سنوية بغلاف هوية الجهة', 'قطعة', null, 2),
  ('p-promonote', 'MAZ-GFT-009-V03', 'نوتة جيب صغيرة بالشعار', 'قطعة', null, 3),
  ('p-tote', 'MAZ-GFT-010-V01', 'شنطة قماش (كانفس) مطبوعة وجه واحد — 35×40 سم', 'قطعة', 'كميات', 1),
  ('p-tote', 'MAZ-GFT-010-V02', 'شنطة قماش مطبوعة وجهين', 'قطعة', null, 2),
  ('p-tote', 'MAZ-GFT-010-V03', 'شنطة قماش بسحاب داخلي مطبوعة', 'قطعة', null, 3),
  ('p-event', 'MAZ-GFT-011-V01', 'هدايا مناسبات بالكميات (مج/ميدالية/نوتة) بتصميم موحد', 'قطعة', null, 1),
  ('p-event', 'MAZ-GFT-011-V02', 'توزيعات تخرج/تفوق بأسماء الطلاب', 'قطعة', null, 2),
  ('p-event', 'MAZ-GFT-011-V03', 'هدايا يوم المعلم بالكميات', 'قطعة', null, 3),
  ('p-shield', 'MAZ-GFT-012-V01', 'درع خشب محفور/مطبوع — مقاس صغير 15×20 سم', 'قطعة', null, 1),
  ('p-shield', 'MAZ-GFT-012-V02', 'درع خشب — مقاس وسط 20×25 سم', 'قطعة', null, 2),
  ('p-shield', 'MAZ-GFT-012-V03', 'درع خشب — مقاس كبير 25×30 سم', 'قطعة', null, 3),
  ('p-shield', 'MAZ-GFT-012-V04', 'درع كريستال بقاعدة — مقاسات متعددة', 'قطعة', null, 4),
  ('p-shield', 'MAZ-GFT-012-V05', 'درع خشب وكريستال مدمج', 'قطعة', null, 5),
  ('p-shield', 'MAZ-GFT-012-V06', 'درع على شكل كتاب/نجمة بتصميم خاص', 'قطعة', null, 6),
  ('p-acrylic', 'MAZ-GFT-013-V01', 'درع أكريليك شفاف 5 مم — طباعة ملونة، مقاس صغير', 'قطعة', null, 1),
  ('p-acrylic', 'MAZ-GFT-013-V02', 'درع أكريليك 8 مم — مقاس وسط بقاعدة', 'قطعة', null, 2),
  ('p-acrylic', 'MAZ-GFT-013-V03', 'درع أكريليك بإضاءة قاعدة (LED)', 'قطعة', null, 3),
  ('p-acrylic', 'MAZ-GFT-013-V04', 'لوحة أكريليك مكتب بالاسم والمسمى', 'قطعة', null, 4),
  ('p-trophy', 'MAZ-GFT-014-V01', 'كأس بطولة بلاستيك مطلي ذهبي — صغير', 'قطعة', null, 1),
  ('p-trophy', 'MAZ-GFT-014-V02', 'كأس بطولة — وسط بقاعدة خشب وحفر اسم', 'قطعة', null, 2),
  ('p-trophy', 'MAZ-GFT-014-V03', 'كأس بطولة — كبير', 'قطعة', null, 3),
  ('p-trophy', 'MAZ-GFT-014-V04', 'كأس كريستال رياضي', 'قطعة', null, 4),
  ('p-medal', 'MAZ-GFT-015-V01', 'ميدالية معدنية ذهبية بشريط ملون', 'قطعة', 'كميات للمسابقات', 1),
  ('p-medal', 'MAZ-GFT-015-V02', 'ميدالية فضية بشريط', 'قطعة', null, 2),
  ('p-medal', 'MAZ-GFT-015-V03', 'ميدالية برونزية بشريط', 'قطعة', null, 3),
  ('p-medal', 'MAZ-GFT-015-V04', 'ميدالية مطبوعة بصورة/شعار المناسبة', 'قطعة', null, 4),
  ('p-medal', 'MAZ-GFT-015-V05', 'طقم ميداليات (ذهبي/فضي/برونزي) للمراكز الثلاثة', 'طقم', null, 5),
  ('p-sash', 'MAZ-GFT-016-V01', 'وشاح تخرج ساتان مطبوع بالاسم والدفعة', 'قطعة', null, 1),
  ('p-sash', 'MAZ-GFT-016-V02', 'وشاح تفوق مطرز بالاسم', 'قطعة', null, 2),
  ('p-sash', 'MAZ-GFT-016-V03', 'وشاح أطفال حفلات/تخرج حضانة', 'قطعة', null, 3),
  ('p-sash', 'MAZ-GFT-016-V04', 'طاقية تخرج (كاب) سوداء بشراشيب', 'قطعة', null, 4),
  ('p-cert', 'MAZ-GFT-017-V01', 'شهادة تقدير A4 — ورق مقوى 250 جم، تصميم وطباعة', 'شهادة', null, 1),
  ('p-cert', 'MAZ-GFT-017-V02', 'شهادة تقدير A4 بإطار/حامل', 'شهادة', null, 2),
  ('p-cert', 'MAZ-GFT-017-V03', 'شهادات بالكميات بأسماء متغيرة (دمج أسماء)', 'شهادة', null, 3),
  ('p-cert', 'MAZ-GFT-017-V04', 'شهادة شكر للمعلمين/أولياء الأمور', 'شهادة', null, 4),
  ('p-uniform', 'MAZ-UNI-001-V01', 'قميص مدرسي أبيض — مقاسات 6 إلى 16 سنة', 'قطعة', null, 1),
  ('p-uniform', 'MAZ-UNI-001-V02', 'قميص مدرسي ملون حسب المدرسة', 'قطعة', null, 2),
  ('p-uniform', 'MAZ-UNI-001-V03', 'بنطلون مدرسي قماش — مقاسات متعددة', 'قطعة', null, 3),
  ('p-uniform', 'MAZ-UNI-001-V04', 'جيبة/فستان مدرسي — مقاسات متعددة', 'قطعة', null, 4),
  ('p-uniform', 'MAZ-UNI-001-V05', 'تيشيرت بولو مدرسي بشعار المدرسة', 'قطعة', 'كميات للمدارس', 5),
  ('p-uniform', 'MAZ-UNI-001-V06', 'سويت شيرت/جاكيت شتوي مدرسي', 'قطعة', null, 6),
  ('p-uniform', 'MAZ-UNI-001-V07', 'طقم زي رياضي مدرسي (تيشيرت + شورت/بنطلون)', 'طقم', null, 7),
  ('p-uniform', 'MAZ-UNI-001-V08', 'مريلة حضانة/ابتدائي', 'قطعة', null, 8),
  ('p-backpack', 'MAZ-UNI-002-V01', 'شنطة ظهر أطفال 12 بوصة — رسومات مشكلة', 'قطعة', 'حضانة/أولى ابتدائي', 1),
  ('p-backpack', 'MAZ-UNI-002-V02', 'شنطة ظهر 14 بوصة — جيوب متعددة', 'قطعة', 'ابتدائي', 2),
  ('p-backpack', 'MAZ-UNI-002-V03', 'شنطة ظهر 16 بوصة — ظهر مبطن', 'قطعة', 'إعدادي', 3),
  ('p-backpack', 'MAZ-UNI-002-V04', 'شنطة ظهر 18 بوصة — جيب لابتوب', 'قطعة', 'ثانوي', 4),
  ('p-backpack', 'MAZ-UNI-002-V05', 'شنطة ظهر قماش سادة ألوان أساسية', 'قطعة', null, 5),
  ('p-backpack', 'MAZ-UNI-002-V06', 'شنطة ظهر ضد الماء (خامة مقاومة للمطر)', 'قطعة', null, 6),
  ('p-trolley', 'MAZ-UNI-003-V01', 'شنطة عجل 16 بوصة — عجلتان ويد سحب', 'قطعة', null, 1),
  ('p-trolley', 'MAZ-UNI-003-V02', 'شنطة عجل 18 بوصة — عجلتان ويد سحب', 'قطعة', null, 2),
  ('p-trolley', 'MAZ-UNI-003-V03', 'شنطة عجل 3 عجلات لصعود السلم', 'قطعة', null, 3),
  ('p-trolley', 'MAZ-UNI-003-V04', 'شنطة عجل + مقلمة ولانش بوكس طقم', 'طقم', null, 4),
  ('p-bottle', 'MAZ-UNI-004-V01', 'زمزمية بلاستيك صحية 600 مل — ألوان مشكلة', 'قطعة', null, 1),
  ('p-bottle', 'MAZ-UNI-004-V02', 'زمزمية ستانلس حرارية 500 مل', 'قطعة', 'تحفظ البرودة/الحرارة', 2),
  ('p-bottle', 'MAZ-UNI-004-V03', 'زمزمية بشفاطة للأطفال 450 مل', 'قطعة', null, 3),
  ('p-bottle', 'MAZ-UNI-004-V04', 'لانش بوكس بلاستيك مقسم + ملعقة وشوكة', 'قطعة', null, 4),
  ('p-bottle', 'MAZ-UNI-004-V05', 'لانش بوكس ستانلس مقسم', 'قطعة', null, 5),
  ('p-bottle', 'MAZ-UNI-004-V06', 'طقم زمزمية + لانش بوكس متناسق', 'طقم', null, 6),
  ('p-accessories', 'MAZ-UNI-005-V01', 'كاب مدرسي سادة', 'قطعة', null, 1),
  ('p-accessories', 'MAZ-UNI-005-V02', 'شرابات مدرسية بيضاء/ملونة', 'زوج', null, 2),
  ('p-accessories', 'MAZ-UNI-005-V03', 'ربطة عنق/فيونكة زي مدرسي', 'قطعة', null, 3),
  ('p-accessories', 'MAZ-UNI-005-V04', 'حزام مدرسي جلد صناعي', 'قطعة', null, 4),
  ('p-accessories', 'MAZ-UNI-005-V05', 'شارة/بادج اسم طالب مطبوع', 'قطعة', null, 5),
  ('p-accessories', 'MAZ-UNI-005-V06', 'غطاء كراسات وكتب بلاستيك شفاف', 'رزمة 10', null, 6),
  ('p-accessories', 'MAZ-UNI-005-V07', 'تيكت أسماء لاصق للكراسات والكتب', 'ورقة ملصقات', null, 7),
  ('p-gamepad', 'MAZ-ELC-001-V01', 'يد تحكم لاسلكية للموبايل والكمبيوتر — بلوتوث', 'قطعة', null, 1),
  ('p-gamepad', 'MAZ-ELC-001-V02', 'يد تحكم سلكية USB للكمبيوتر', 'قطعة', null, 2),
  ('p-gamepad', 'MAZ-ELC-001-V03', 'حامل موبايل على يد التحكم', 'قطعة', null, 3),
  ('p-headset', 'MAZ-ELC-002-V01', 'سماعة ألعاب سلكية بمايك — إضاءة جانبية', 'قطعة', null, 1),
  ('p-headset', 'MAZ-ELC-002-V02', 'سماعة ألعاب لاسلكية بمايك', 'قطعة', null, 2),
  ('p-headset', 'MAZ-ELC-002-V03', 'سماعة رأس للمذاكرة والمكالمات بمايك', 'قطعة', null, 3),
  ('p-console', 'MAZ-ELC-003-V01', 'جهاز بلايستيشن منزلي — الموديل والسعة عند التأكيد', 'جهاز', 'بمقدم، التوفر يتأكد قبل التنفيذ', 1),
  ('p-console', 'MAZ-ELC-003-V02', 'جهاز بلايستيشن + يد تحكم إضافية', 'جهاز', null, 2),
  ('p-console', 'MAZ-ELC-003-V03', 'جهاز ألعاب محمول بالطلب', 'جهاز', null, 3),
  ('p-psgames', 'MAZ-ELC-004-V01', 'لعبة بلايستيشن على قرص — العنوان عند التأكيد', 'قرص', 'حسب التوفر', 1),
  ('p-psgames', 'MAZ-ELC-004-V02', 'بطاقة شحن متجر ألعاب — فئات مختلفة', 'بطاقة', null, 2),
  ('p-psgames', 'MAZ-ELC-004-V03', 'اشتراك ألعاب أونلاين — مدد مختلفة', 'اشتراك', null, 3),
  ('p-pscontroller', 'MAZ-ELC-005-V01', 'يد تحكم بلايستيشن أصلية/متوافقة — ألوان متعددة', 'قطعة', null, 1),
  ('p-pscontroller', 'MAZ-ELC-005-V02', 'قاعدة شحن يدتي تحكم', 'قطعة', null, 2),
  ('p-pscontroller', 'MAZ-ELC-005-V03', 'كابل شحن يد تحكم سريع', 'قطعة', null, 3),
  ('p-pscontroller', 'MAZ-ELC-005-V04', 'جراب سيليكون ليد التحكم', 'قطعة', null, 4),
  ('p-laptop', 'MAZ-ELC-006-V01', 'لابتوب دراسة 14 بوصة — مواصفات حسب الميزانية', 'جهاز', 'بمقدم', 1),
  ('p-laptop', 'MAZ-ELC-006-V02', 'لابتوب 15.6 بوصة للشغل والمذاكرة', 'جهاز', null, 2),
  ('p-laptop', 'MAZ-ELC-006-V03', 'لابتوب ألعاب/تصميم بالطلب', 'جهاز', null, 3),
  ('p-laptop', 'MAZ-ELC-006-V04', 'لابتوب مستعمل بحالة ممتازة — حسب المتاح', 'جهاز', null, 4),
  ('p-laptopbag', 'MAZ-ELC-007-V01', 'شنطة لابتوب مبطنة 15.6 بوصة', 'قطعة', null, 1),
  ('p-laptopbag', 'MAZ-ELC-007-V02', 'شنطة ظهر لابتوب بجيب مبطن', 'قطعة', null, 2),
  ('p-laptopbag', 'MAZ-ELC-007-V03', 'حامل لابتوب ألومنيوم قابل للطي', 'قطعة', null, 3),
  ('p-laptopbag', 'MAZ-ELC-007-V04', 'ماوس لاسلكي صامت', 'قطعة', null, 4),
  ('p-laptopbag', 'MAZ-ELC-007-V05', 'لوحة مفاتيح لاسلكية عربي/إنجليزي', 'قطعة', null, 5),
  ('p-laptopbag', 'MAZ-ELC-007-V06', 'قاعدة تبريد لابتوب بمراوح', 'قطعة', null, 6),
  ('p-earbuds', 'MAZ-ELC-008-V01', 'سماعات بلوتوث بعلبة شحن — مكالمات وموسيقى', 'قطعة', null, 1),
  ('p-earbuds', 'MAZ-ELC-008-V02', 'سماعات بلوتوث رياضية بخطاف أذن', 'قطعة', null, 2),
  ('p-earbuds', 'MAZ-ELC-008-V03', 'سماعة سلكية بمنفذ Type-C', 'قطعة', null, 3),
  ('p-earbuds', 'MAZ-ELC-008-V04', 'سماعة سلكية بمنفذ 3.5 مم', 'قطعة', null, 4),
  ('p-charger', 'MAZ-ELC-009-V01', 'شاحن سريع Type-C — رأس + كابل', 'طقم', null, 1),
  ('p-charger', 'MAZ-ELC-009-V02', 'شاحن عادي Micro-USB — رأس + كابل', 'طقم', null, 2),
  ('p-charger', 'MAZ-ELC-009-V03', 'كابل شحن Type-C مضفر 1 متر', 'قطعة', null, 3),
  ('p-charger', 'MAZ-ELC-009-V04', 'كابل شحن سريع 2 متر', 'قطعة', null, 4),
  ('p-charger', 'MAZ-ELC-009-V05', 'باور بانك 10000 مللي أمبير', 'قطعة', null, 5),
  ('p-charger', 'MAZ-ELC-009-V06', 'باور بانك 20000 مللي أمبير', 'قطعة', null, 6),
  ('p-charger', 'MAZ-ELC-009-V07', 'شاحن سيارة منفذين', 'قطعة', null, 7),
  ('p-phonecase', 'MAZ-ELC-010-V01', 'جراب موبايل سيليكون شفاف — الموديل عند الطلب', 'قطعة', null, 1),
  ('p-phonecase', 'MAZ-ELC-010-V02', 'جراب موبايل ملون/رسومات', 'قطعة', null, 2),
  ('p-phonecase', 'MAZ-ELC-010-V03', 'حماية شاشة زجاجية (سكرينة)', 'قطعة', null, 3),
  ('p-phonecase', 'MAZ-ELC-010-V04', 'حامل موبايل مكتبي قابل للتعديل', 'قطعة', null, 4),
  ('p-phonecase', 'MAZ-ELC-010-V05', 'حامل موبايل سيارة', 'قطعة', null, 5),
  ('p-sp-docs', 'MAZ-SLF-001-V01', 'طباعة ذاتية مستندات A4 أبيض وأسود — وجه/وجهين', 'صفحة', 'يحددها المستخدم في المهيئ', 1),
  ('p-sp-docs', 'MAZ-SLF-001-V02', 'طباعة ذاتية مستندات A4 ملون', 'صفحة', null, 2),
  ('p-sp-docs', 'MAZ-SLF-001-V03', 'طباعة ذاتية A5 أبيض وأسود/ملون', 'صفحة', null, 3),
  ('p-sp-docs', 'MAZ-SLF-001-V04', 'طباعة ذاتية A3 أبيض وأسود/ملون', 'صفحة', null, 4),
  ('p-sp-docs', 'MAZ-SLF-001-V05', 'ورق 70/80/100 جم حسب الاختيار', 'صفحة', null, 5),
  ('p-sp-docs', 'MAZ-SLF-001-V06', 'تجليد سلك/حراري/دبوس حسب الاختيار', 'نسخة', null, 6),
  ('p-sp-photos', 'MAZ-SLF-002-V01', 'طباعة صورة 10×15 سم — ورق فوتو لامع', 'صورة', null, 1),
  ('p-sp-photos', 'MAZ-SLF-002-V02', 'طباعة صورة 13×18 سم', 'صورة', null, 2),
  ('p-sp-photos', 'MAZ-SLF-002-V03', 'طباعة صورة A4 ورق فوتو', 'صورة', null, 3),
  ('p-sp-photos', 'MAZ-SLF-002-V04', 'طباعة صور ببرواز/حامل', 'قطعة', null, 4),
  ('p-sp-stickers', 'MAZ-SLF-003-V01', 'ملصقات دائرية بالاسم/التصميم — مقاسات متعددة', 'ورقة ملصقات', null, 1),
  ('p-sp-stickers', 'MAZ-SLF-003-V02', 'ملصقات مستطيلة للكراسات والكتب', 'ورقة ملصقات', null, 2),
  ('p-sp-stickers', 'MAZ-SLF-003-V03', 'ملصقات شفافة', 'ورقة ملصقات', null, 3),
  ('p-sp-stickers', 'MAZ-SLF-003-V04', 'ملصقات ضد الماء للزمزميات واللانش بوكس', 'ورقة ملصقات', null, 4),
  ('p-sp-books', 'MAZ-SLF-004-V01', 'طباعة كتاب/ملزمة A4 وجهين + تجليد', 'نسخة', null, 1),
  ('p-sp-books', 'MAZ-SLF-004-V02', 'طباعة كتاب A5 وجهين + تجليد سلك', 'نسخة', null, 2),
  ('p-sp-books', 'MAZ-SLF-004-V03', 'طباعة ملزمة بغلاف ملون مقوى', 'نسخة', null, 3),
  ('p-schoolkit', 'MAZ-SCH-007-V01', 'طقم تجهيزات ابتدائي (كراسات + أقلام + مسطرة + ممحاة + براية + مقلمة)', 'طقم', null, 1),
  ('p-schoolkit', 'MAZ-SCH-007-V02', 'طقم تجهيزات إعدادي/ثانوي', 'طقم', null, 2),
  ('p-schoolkit', 'MAZ-SCH-007-V03', 'طقم تجهيزات حسب قائمة المدرسة', 'طقم', 'العميل يبعت القائمة', 3),
  ('p-labels', 'MAZ-SCH-008-V01', 'ملصقات أسماء للكتب والكراسات — ورقة 24 ملصق', 'ورقة', null, 1),
  ('p-labels', 'MAZ-SCH-008-V02', 'ملصقات أسماء بصورة الطالب', 'ورقة', null, 2),
  ('p-labels', 'MAZ-SCH-008-V03', 'جدول حصص ملون A4 قابل للكتابة', 'قطعة', null, 3),
  ('p-labels', 'MAZ-SCH-008-V04', 'ملصقات تحفيزية للمعلم (نجوم/أحسنت)', 'رزمة', null, 4),
  ('p-eduflash', 'MAZ-SCH-009-V01', 'بطاقات حروف عربية مصورة — طقم كامل', 'طقم', null, 1),
  ('p-eduflash', 'MAZ-SCH-009-V02', 'بطاقات أرقام وحساب مصورة', 'طقم', null, 2),
  ('p-eduflash', 'MAZ-SCH-009-V03', 'بطاقات كلمات إنجليزية مصورة', 'طقم', null, 3),
  ('p-eduflash', 'MAZ-SCH-009-V04', 'بطاقات حيوانات/فواكه/ألوان للأطفال', 'طقم', null, 4),
  ('p-mousekb', 'MAZ-ELC-011-V01', 'ماوس لاسلكي + كيبورد لاسلكي طقم واحد', 'طقم', null, 1),
  ('p-mousekb', 'MAZ-ELC-011-V02', 'ماوس سلكي USB', 'قطعة', null, 2),
  ('p-mousekb', 'MAZ-ELC-011-V03', 'كيبورد سلكي عربي/إنجليزي', 'قطعة', null, 3),
  ('p-mousekb', 'MAZ-ELC-011-V04', 'ماوس ألعاب بإضاءة وأزرار إضافية', 'قطعة', null, 4),
  ('p-tablet', 'MAZ-ELC-012-V01', 'تابلت دراسة 10 بوصة — مواصفات عند التأكيد', 'جهاز', 'بمقدم', 1),
  ('p-tablet', 'MAZ-ELC-012-V02', 'تابلت بقلم للكتابة والمحاضرات', 'جهاز', null, 2),
  ('p-tablet', 'MAZ-ELC-012-V03', 'جراب تابلت + حماية شاشة', 'طقم', null, 3),
  ('p-yarn', 'MAZ-CRF-001-V01', 'خيط كروشيه قطن — بكرة 50 جم، ألوان مشكلة', 'بكرة', null, 1),
  ('p-yarn', 'MAZ-CRF-001-V02', 'خيط صوف أكريليك — بكرة 100 جم', 'بكرة', null, 2),
  ('p-yarn', 'MAZ-CRF-001-V03', 'طقم إبر كروشيه مقاسات متعددة', 'طقم', null, 3),
  ('p-yarn', 'MAZ-CRF-001-V04', 'إبر تريكو زوج — مقاسات متعددة', 'زوج', null, 4),
  ('p-yarn', 'MAZ-CRF-001-V05', 'طقم خيوط + إبر للمبتدئين', 'طقم', null, 5),
  ('p-beads', 'MAZ-CRF-002-V01', 'علبة خرز ملون مشكل + خيط وأقفال', 'علبة', null, 1),
  ('p-beads', 'MAZ-CRF-002-V02', 'خرز حروف لصنع الأساور بالأسماء', 'كيس', null, 2),
  ('p-beads', 'MAZ-CRF-002-V03', 'خرز خشبي طبيعي', 'كيس', null, 3),
  ('p-beads', 'MAZ-CRF-002-V04', 'طقم صنع إكسسوارات كامل للأطفال', 'طقم', null, 4),
  ('p-clay', 'MAZ-CRF-003-V01', 'صلصال ملون 12 لون — علبة', 'علبة', null, 1),
  ('p-clay', 'MAZ-CRF-003-V02', 'صلصال حراري (يتصلب بالفرن) ألوان مشكلة', 'قطعة 50 جم', null, 2),
  ('p-clay', 'MAZ-CRF-003-V03', 'عجينة سيراميك بارد للتشكيل', 'عبوة', null, 3),
  ('p-clay', 'MAZ-CRF-003-V04', 'أدوات تشكيل صلصال بلاستيك', 'طقم', null, 4),
  ('p-puzzle', 'MAZ-CRF-004-V01', 'بازل 100 قطعة — صور طبيعة/مدن', 'علبة', null, 1),
  ('p-puzzle', 'MAZ-CRF-004-V02', 'بازل 500 قطعة', 'علبة', null, 2),
  ('p-puzzle', 'MAZ-CRF-004-V03', 'بازل 1000 قطعة', 'علبة', null, 3),
  ('p-puzzle', 'MAZ-CRF-004-V04', 'بازل أطفال 24/48 قطعة كبيرة', 'علبة', null, 4),
  ('p-puzzle', 'MAZ-CRF-004-V05', 'بازل ثلاثي الأبعاد مجسم', 'علبة', null, 5),
  ('p-cube', 'MAZ-CRF-005-V01', 'مكعب ذكاء 3×3 كلاسيكي', 'قطعة', null, 1),
  ('p-cube', 'MAZ-CRF-005-V02', 'مكعب ذكاء 2×2 للمبتدئين', 'قطعة', null, 2),
  ('p-cube', 'MAZ-CRF-005-V03', 'مكعب ذكاء 4×4', 'قطعة', null, 3),
  ('p-cube', 'MAZ-CRF-005-V04', 'مكعب مرآة/هرمي للمحترفين', 'قطعة', null, 4),
  ('p-model', 'MAZ-CRF-006-V01', 'مجسم تعليمي حسب الموضوع (علوم/جغرافيا/تاريخ)', 'قطعة', 'بمقدم حسب الحجم', 1),
  ('p-model', 'MAZ-CRF-006-V02', 'نموذج مشروع مدرسي جاهز للعرض', 'قطعة', null, 2),
  ('p-model', 'MAZ-CRF-006-V03', 'خامات مجسمات (فوم/كرتون/أعواد خشب)', 'طقم خامات', null, 3),
  ('p-stapler', 'MAZ-OFF-002-V01', 'دباسة مكتب + علبة دبابيس 24/6', 'طقم', null, 1),
  ('p-stapler', 'MAZ-OFF-002-V02', 'دباسة صغيرة محمولة', 'قطعة', null, 2),
  ('p-stapler', 'MAZ-OFF-002-V03', 'خرامة ورق معدنية فتحتين', 'قطعة', null, 3),
  ('p-stapler', 'MAZ-OFF-002-V04', 'مزيل دبابيس', 'قطعة', null, 4),
  ('p-stapler', 'MAZ-OFF-002-V05', 'دبابيس دباسة 24/6', 'علبة 1000', null, 5),
  ('p-stapler', 'MAZ-OFF-002-V06', 'دبابيس دباسة 10', 'علبة 1000', null, 6),
  ('p-organizer', 'MAZ-OFF-003-V01', 'منظم مكتب بلاستيك بأقسام للأقلام والأوراق', 'قطعة', null, 1),
  ('p-organizer', 'MAZ-OFF-003-V02', 'درج أوراق مكتبي (تراي) طبقة واحدة', 'قطعة', null, 2),
  ('p-organizer', 'MAZ-OFF-003-V03', 'درج أوراق 3 طبقات', 'قطعة', null, 3),
  ('p-organizer', 'MAZ-OFF-003-V04', 'حامل أقلام مكتبي شبكي معدني', 'قطعة', null, 4),
  ('p-organizer', 'MAZ-OFF-003-V05', 'منظم أدراج بلاستيك صغير 3 أدراج', 'قطعة', null, 5),
  ('p-stamp', 'MAZ-OFF-004-V01', 'ختم ذاتي التحبير بالاسم/التوقيع — مقاس صغير', 'قطعة', null, 1),
  ('p-stamp', 'MAZ-OFF-004-V02', 'ختم ذاتي التحبير بشعار وبيانات جهة — مقاس كبير', 'قطعة', null, 2),
  ('p-stamp', 'MAZ-OFF-004-V03', 'ختم تاريخ/أرقام قابل للتعديل', 'قطعة', null, 3),
  ('p-stamp', 'MAZ-OFF-004-V04', 'حبر ختم أزرق/أسود/أحمر — عبوة إعادة ملء', 'عبوة', null, 4),
  ('p-stamp', 'MAZ-OFF-004-V05', 'وسادة حبر ختم منفصلة', 'قطعة', null, 5),
  ('p-printerhome', 'MAZ-OFE-001-V01', 'طابعة حبر ملونة منزلية (تانك حبر) بالطلب', 'جهاز', 'بمقدم، الموديل عند التأكيد', 1),
  ('p-printerhome', 'MAZ-OFE-001-V02', 'طابعة ليزر أبيض وأسود مكتبية', 'جهاز', null, 2),
  ('p-printerhome', 'MAZ-OFE-001-V03', 'طابعة متعددة الوظائف (طباعة/تصوير/سكانر)', 'جهاز', null, 3),
  ('p-printerhome', 'MAZ-OFE-001-V04', 'حبر طابعة إعادة ملء — ألوان أساسية', 'عبوة', 'حسب نوع الطابعة', 4),
  ('p-printerhome', 'MAZ-OFE-001-V05', 'خرطوشة حبر/تونر بالطلب', 'قطعة', 'حسب الموديل', 5),
  ('p-calc', 'MAZ-OFE-002-V01', 'آلة حاسبة علمية للثانوي — دوال مثلثية ولوغاريتمات', 'قطعة', null, 1),
  ('p-calc', 'MAZ-OFE-002-V02', 'آلة حاسبة علمية بشاشة سطرين', 'قطعة', null, 2),
  ('p-calc', 'MAZ-OFE-002-V03', 'آلة حاسبة مكتبية كبيرة 12 رقم', 'قطعة', null, 3),
  ('p-calc', 'MAZ-OFE-002-V04', 'آلة حاسبة جيب صغيرة', 'قطعة', null, 4),
  ('p-flash', 'MAZ-OFE-003-V01', 'فلاشة USB سعة 32 جيجا', 'قطعة', null, 1),
  ('p-flash', 'MAZ-OFE-003-V02', 'فلاشة USB سعة 64 جيجا', 'قطعة', null, 2),
  ('p-flash', 'MAZ-OFE-003-V03', 'فلاشة USB سعة 128 جيجا', 'قطعة', null, 3),
  ('p-flash', 'MAZ-OFE-003-V04', 'فلاشة Type-C للموبايل والكمبيوتر 64 جيجا', 'قطعة', null, 4),
  ('p-flash', 'MAZ-OFE-003-V05', 'كارت ذاكرة microSD سعة 64 جيجا', 'قطعة', null, 5),
  ('p-flash', 'MAZ-OFE-003-V06', 'قارئ كروت ذاكرة USB', 'قطعة', null, 6),
  ('p-flash', 'MAZ-OFE-003-V07', 'هارد خارجي محمول بالطلب — سعات متعددة', 'قطعة', null, 7),
  ('p-deskmouse', 'MAZ-OFE-004-V01', 'ماوس مكتبي سلكي', 'قطعة', null, 1),
  ('p-deskmouse', 'MAZ-OFE-004-V02', 'كيبورد مكتبي سلكي عربي/إنجليزي', 'قطعة', null, 2),
  ('p-deskmouse', 'MAZ-OFE-004-V03', 'سماعة رأس مكتبية بمايك', 'قطعة', null, 3),
  ('p-deskmouse', 'MAZ-OFE-004-V04', 'كاميرا ويب للمحاضرات أونلاين', 'قطعة', null, 4),
  ('p-deskmouse', 'MAZ-OFE-004-V05', 'موزع USB (هب) 4 منافذ', 'قطعة', null, 5),
  ('p-deskmouse', 'MAZ-OFE-004-V06', 'قاعدة ماوس (ماوس باد) قماش', 'قطعة', null, 6),
  ('p-rulers', 'MAZ-ENG-002-V01', 'مسطرة بلاستيك شفافة 20 سم', 'قطعة', null, 1),
  ('p-rulers', 'MAZ-ENG-002-V02', 'مسطرة 30 سم', 'قطعة', null, 2),
  ('p-rulers', 'MAZ-ENG-002-V03', 'مسطرة 50 سم للسبورة/الرسم', 'قطعة', null, 3),
  ('p-rulers', 'MAZ-ENG-002-V04', 'طقم مثلثات 45 و60 درجة', 'طقم', null, 4),
  ('p-rulers', 'MAZ-ENG-002-V05', 'منقلة بلاستيك 180 درجة', 'قطعة', null, 5),
  ('p-rulers', 'MAZ-ENG-002-V06', 'طقم قياس كامل (مسطرة + مثلثان + منقلة)', 'طقم', null, 6),
  ('p-compass', 'MAZ-ENG-003-V01', 'برجل معدني احترافي بعلبة', 'قطعة', null, 1),
  ('p-compass', 'MAZ-ENG-003-V02', 'برجل بلاستيك مدرسي', 'قطعة', null, 2),
  ('p-compass', 'MAZ-ENG-003-V03', 'طقم برجل + أقلام رصاص وسنون بديلة', 'طقم', null, 3),
  ('p-compass', 'MAZ-ENG-003-V04', 'فرجار قياس (ديڤايدر)', 'قطعة', null, 4),
  ('p-drawboard', 'MAZ-ENG-004-V01', 'لوحة رسم هندسي A3 بمسطرة منزلقة وحامل', 'قطعة', null, 1),
  ('p-drawboard', 'MAZ-ENG-004-V02', 'لوحة رسم هندسي A4', 'قطعة', null, 2),
  ('p-drawboard', 'MAZ-ENG-004-V03', 'مسطرة حرف T للرسم الهندسي 60 سم', 'قطعة', null, 3),
  ('p-drawboard', 'MAZ-ENG-004-V04', 'ورق رسم هندسي A3 — رزمة', 'رزمة 20 ورقة', null, 4),
  ('p-acrylicpaint', 'MAZ-ART-001-V01', 'ألوان أكريليك 12 لون × 12 مل — أنابيب', 'طقم', null, 1),
  ('p-acrylicpaint', 'MAZ-ART-001-V02', 'ألوان أكريليك 24 لون × 12 مل', 'طقم', null, 2),
  ('p-acrylicpaint', 'MAZ-ART-001-V03', 'ألوان أكريليك عبوة 100 مل — لون واحد (أبيض/أسود/ألوان أساسية)', 'عبوة', null, 3),
  ('p-acrylicpaint', 'MAZ-ART-001-V04', 'ألوان جواش 12 لون × 25 مل', 'طقم', null, 4),
  ('p-acrylicpaint', 'MAZ-ART-001-V05', 'ألوان زيتية 12 لون × 12 مل', 'طقم', null, 5),
  ('p-acrylicpaint', 'MAZ-ART-001-V06', 'وسيط/مثبت ألوان أكريليك', 'عبوة', null, 6),
  ('p-brushes', 'MAZ-ART-002-V01', 'طقم فرش رسم شعر صناعي — 6 مقاسات', 'طقم', null, 1),
  ('p-brushes', 'MAZ-ART-002-V02', 'طقم فرش أكريليك/جواش — 12 مقاس', 'طقم', null, 2),
  ('p-brushes', 'MAZ-ART-002-V03', 'فرشة مروحة/فرشة مسطحة كبيرة', 'قطعة', null, 3),
  ('p-brushes', 'MAZ-ART-002-V04', 'باليتة خلط ألوان بلاستيك', 'قطعة', null, 4),
  ('p-brushes', 'MAZ-ART-002-V05', 'كوب غسيل فرش مقسم', 'قطعة', null, 5),
  ('p-canvas', 'MAZ-ART-003-V01', 'كانفس مشدود على إطار خشب 20×30 سم', 'قطعة', null, 1),
  ('p-canvas', 'MAZ-ART-003-V02', 'كانفس 30×40 سم', 'قطعة', null, 2),
  ('p-canvas', 'MAZ-ART-003-V03', 'كانفس 40×50 سم', 'قطعة', null, 3),
  ('p-canvas', 'MAZ-ART-003-V04', 'كانفس 50×70 سم', 'قطعة', null, 4),
  ('p-canvas', 'MAZ-ART-003-V05', 'لوح كانفس (بانل) بدون إطار — مقاسات متعددة', 'قطعة', null, 5),
  ('p-canvas', 'MAZ-ART-003-V06', 'دفتر ورق أكريليك/مائي A4 — 20 ورقة سميكة', 'دفتر', null, 6),
  ('p-calligraphy', 'MAZ-ART-004-V01', 'قلم خط عربي (قصبة/بوص) مقاسات متعددة', 'قطعة', null, 1),
  ('p-calligraphy', 'MAZ-ART-004-V02', 'قلم خط عربي معدني بسنون قابلة للتبديل', 'طقم', null, 2),
  ('p-calligraphy', 'MAZ-ART-004-V03', 'حبر خط عربي أسود — عبوة 50 مل', 'عبوة', null, 3),
  ('p-calligraphy', 'MAZ-ART-004-V04', 'حبر خط ملون (أزرق/بني/ذهبي)', 'عبوة', null, 4),
  ('p-calligraphy', 'MAZ-ART-004-V05', 'ورق خط عربي مسطر/مقهر A4', 'رزمة 50 ورقة', null, 5),
  ('p-giftwrap', 'MAZ-GFT-018-V01', 'تغليف هدية بورق ملون + شريط', 'هدية', null, 1),
  ('p-giftwrap', 'MAZ-GFT-018-V02', 'بوكس هدية مقوى بأحجام متعددة', 'بوكس', null, 2),
  ('p-giftwrap', 'MAZ-GFT-018-V03', 'كيس هدية ورقي بمقاسات متعددة', 'كيس', null, 3),
  ('p-giftwrap', 'MAZ-GFT-018-V04', 'شريط ساتان للهدايا — ألوان مشكلة', 'رول', null, 4),
  ('p-giftwrap', 'MAZ-GFT-018-V05', 'بطاقة إهداء صغيرة بتصميمات جاهزة', 'بطاقة', null, 5),
  ('p-blocks', 'MAZ-KID-001-V01', 'مكعبات تركيب كبيرة للأطفال — 50 قطعة', 'علبة', 'آمنة للصغار', 1),
  ('p-blocks', 'MAZ-KID-001-V02', 'مكعبات تركيب 100 قطعة', 'علبة', null, 2),
  ('p-blocks', 'MAZ-KID-001-V03', 'مكعبات خشبية تعليمية حروف وأرقام', 'علبة', null, 3),
  ('p-blocks', 'MAZ-KID-001-V04', 'طقم تركيب مغناطيسي أشكال هندسية', 'علبة', null, 4),
  ('p-coloringbook', 'MAZ-KID-002-V01', 'كتاب تلوين حيوانات للأطفال — 32 صفحة', 'كتاب', null, 1),
  ('p-coloringbook', 'MAZ-KID-002-V02', 'كتاب تلوين أشكال وحروف وأرقام', 'كتاب', null, 2),
  ('p-coloringbook', 'MAZ-KID-002-V03', 'كتاب أنشطة (تلوين + توصيل + متاهات)', 'كتاب', null, 3),
  ('p-coloringbook', 'MAZ-KID-002-V04', 'كتاب تلوين للكبار (ماندالا/زخارف)', 'كتاب', null, 4),
  ('p-storybook', 'MAZ-KID-003-V01', 'قصة أطفال مصورة — سن 3 إلى 6 سنوات', 'كتاب', 'عناوين حسب المتاح', 1),
  ('p-storybook', 'MAZ-KID-003-V02', 'قصة أطفال مصورة — سن 6 إلى 9 سنوات', 'كتاب', null, 2),
  ('p-storybook', 'MAZ-KID-003-V03', 'سلسلة قصص تعليمية (حروف/أرقام/قيم)', 'مجموعة', null, 3),
  ('p-storybook', 'MAZ-KID-003-V04', 'كتاب قماش/حمام للرضع', 'كتاب', null, 4),
  ('p-safecolors', 'MAZ-KID-004-V01', 'ألوان شمع عريضة آمنة 12 لون — للأطفال', 'علبة', 'غير سامة', 1),
  ('p-safecolors', 'MAZ-KID-004-V02', 'صلصال آمن 8 ألوان — لا يجف بسرعة', 'علبة', null, 2),
  ('p-safecolors', 'MAZ-KID-004-V03', 'ألوان أصابع قابلة للغسل 6 ألوان', 'طقم', null, 3),
  ('p-safecolors', 'MAZ-KID-004-V04', 'مقص أطفال آمن بطرف دائري', 'قطعة', null, 4),
  ('p-safecolors', 'MAZ-KID-004-V05', 'صمغ آمن للأطفال ستيك', 'قطعة', null, 5),
  ('p-spiralnote', 'MAZ-PAP-002-V01', 'كشكول سلك A4 مسطر 100 ورقة — غلاف مقوى', 'قطعة', null, 1),
  ('p-spiralnote', 'MAZ-PAP-002-V02', 'كشكول سلك A4 مسطر 200 ورقة مقسم مواد', 'قطعة', null, 2),
  ('p-spiralnote', 'MAZ-PAP-002-V03', 'كشكول سلك A4 مربعات 100 ورقة', 'قطعة', null, 3),
  ('p-spiralnote', 'MAZ-PAP-002-V04', 'كشكول سلك A5 مسطر 80 ورقة', 'قطعة', null, 4),
  ('p-spiralnote', 'MAZ-PAP-002-V05', 'كشكول سلك A5 مسطر 120 ورقة', 'قطعة', null, 5),
  ('p-spiralnote', 'MAZ-PAP-002-V06', 'نوتة سلك جيب صغيرة 60 ورقة', 'قطعة', null, 6),
  ('p-agenda', 'MAZ-PAP-003-V01', 'أجندة سنوية جلد صناعي — مقاس وسط', 'قطعة', null, 1),
  ('p-agenda', 'MAZ-PAP-003-V02', 'أجندة سنوية بغلاف قماش/كرتون مصمم', 'قطعة', null, 2),
  ('p-agenda', 'MAZ-PAP-003-V03', 'نوتة تنظيم مهام يومية (بلانر)', 'قطعة', null, 3),
  ('p-agenda', 'MAZ-PAP-003-V04', 'نوتة A5 غلاف صلب — 160 ورقة مسطرة', 'قطعة', null, 4),
  ('p-agenda', 'MAZ-PAP-003-V05', 'نوتة A6 جيب — 96 ورقة', 'قطعة', null, 5),
  ('p-paperream', 'MAZ-PAP-004-V01', 'رزمة ورق طباعة A4 — 500 ورقة، 70 جم', 'رزمة', null, 1),
  ('p-paperream', 'MAZ-PAP-004-V02', 'رزمة ورق طباعة A4 — 500 ورقة، 80 جم', 'رزمة', null, 2),
  ('p-paperream', 'MAZ-PAP-004-V03', 'رزمة ورق A3 — 500 ورقة، 80 جم', 'رزمة', null, 3),
  ('p-paperream', 'MAZ-PAP-004-V04', 'رزمة ورق A5 — 500 ورقة', 'رزمة', null, 4),
  ('p-paperream', 'MAZ-PAP-004-V05', 'ورق ملون A4 للطباعة — رزمة 100 ورقة', 'رزمة', null, 5),
  ('p-paperream', 'MAZ-PAP-004-V06', 'ورق كوشيه لامع A4 — 150 جم، رزمة 100', 'رزمة', 'للمطبوعات الملونة', 6),
  ('p-paperream', 'MAZ-PAP-004-V07', 'ورق كوشيه A4 — 250 جم، رزمة 50', 'رزمة', 'للأغلفة والبطاقات', 7),
  ('p-envelopes', 'MAZ-PAP-005-V01', 'أظرف بيضاء مقاس خطاب (DL)', 'رزمة 50', null, 1),
  ('p-envelopes', 'MAZ-PAP-005-V02', 'أظرف A5 بيضاء/بنية', 'رزمة 50', null, 2),
  ('p-envelopes', 'MAZ-PAP-005-V03', 'أظرف A4 بيضاء/بنية', 'رزمة 50', null, 3),
  ('p-envelopes', 'MAZ-PAP-005-V04', 'أظرف ملونة للمناسبات — مقاسات متعددة', 'رزمة 20', null, 4),
  ('p-envelopes', 'MAZ-PAP-005-V05', 'بطاقات بيضاء فارغة A6 للرسم/الإهداء', 'رزمة 50', null, 5),
  ('p-envelopes', 'MAZ-PAP-005-V06', 'بطاقات ملونة مقوى A4', 'رزمة 50', null, 6),
  ('p-whiteboard', 'MAZ-BRD-001-V01', 'سبورة بيضاء 60×90 سم بإطار ألومنيوم', 'قطعة', null, 1),
  ('p-whiteboard', 'MAZ-BRD-001-V02', 'سبورة بيضاء 90×120 سم', 'قطعة', null, 2),
  ('p-whiteboard', 'MAZ-BRD-001-V03', 'سبورة بيضاء 120×180 سم للفصول', 'قطعة', null, 3),
  ('p-whiteboard', 'MAZ-BRD-001-V04', 'سبورة بيضاء صغيرة 30×45 سم للمكتب/المنزل', 'قطعة', null, 4),
  ('p-whiteboard', 'MAZ-BRD-001-V05', 'سبورة وجهين (أبيض/طباشير) بحامل', 'قطعة', null, 5),
  ('p-magnetboard', 'MAZ-BRD-002-V01', 'سبورة مغناطيسية صغيرة 30×45 سم + مغناطيسات', 'قطعة', null, 1),
  ('p-magnetboard', 'MAZ-BRD-002-V02', 'سبورة مغناطيسية 45×60 سم', 'قطعة', null, 2),
  ('p-magnetboard', 'MAZ-BRD-002-V03', 'لوح مغناطيسي للثلاجة/المكتب + أقلام', 'قطعة', null, 3),
  ('p-easel', 'MAZ-BRD-003-V01', 'حامل لوحات خشبي ثلاثي — قابل للتعديل', 'قطعة', null, 1),
  ('p-easel', 'MAZ-BRD-003-V02', 'حامل عرض معدني قابل للطي', 'قطعة', null, 2),
  ('p-easel', 'MAZ-BRD-003-V03', 'حامل سبورة/فليب شارت بورق قلاب', 'قطعة', null, 3),
  ('p-easel', 'MAZ-BRD-003-V04', 'ورق فليب شارت 60×90 سم', 'رزمة 20 ورقة', null, 4),
  ('p-boardmarkers', 'MAZ-BRD-004-V01', 'أقلام سبورة بيضاء — أزرق/أسود/أحمر/أخضر', 'علبة 12', null, 1),
  ('p-boardmarkers', 'MAZ-BRD-004-V02', 'طقم أقلام سبورة 4 ألوان + ممحاة', 'طقم', null, 2),
  ('p-boardmarkers', 'MAZ-BRD-004-V03', 'ممحاة سبورة مغناطيسية', 'قطعة', null, 3),
  ('p-boardmarkers', 'MAZ-BRD-004-V04', 'بخاخ منظف سبورة بيضاء', 'عبوة', null, 4),
  ('p-boardmarkers', 'MAZ-BRD-004-V05', 'مغناطيسات سبورة ملونة', 'علبة 20', null, 5),
  ('p-boardmarkers', 'MAZ-BRD-004-V06', 'طباشير أبيض/ملون للسبورة السوداء', 'علبة 50', null, 6),
  ('p-flyer', 'MAZ-PRN-006-V01', 'فلاير A5 ملون وجه واحد — ورق كوشيه 150 جم', 'نسخة', 'كميات', 1),
  ('p-flyer', 'MAZ-PRN-006-V02', 'فلاير A5 ملون وجهين', 'نسخة', null, 2),
  ('p-flyer', 'MAZ-PRN-006-V03', 'فلاير A4 ملون وجهين', 'نسخة', null, 3),
  ('p-flyer', 'MAZ-PRN-006-V04', 'بروشور مطوي ثلاثي A4 ملون', 'نسخة', null, 4),
  ('p-flyer', 'MAZ-PRN-006-V05', 'منيو/قائمة أسعار مغلفة حراريًا', 'نسخة', null, 5),
  ('p-flyer', 'MAZ-PRN-006-V06', 'كارت شخصي 9×5 سم — وجهين، كوشيه 300 جم', '100 كارت', null, 6),
  ('p-flyer', 'MAZ-PRN-006-V07', 'بوستر إعلاني A3 ملون', 'نسخة', null, 7),
  ('p-flyer', 'MAZ-PRN-006-V08', 'بانر/رول أب دعائي بالطلب', 'قطعة', 'حسب المقاس', 8)
on conflict (code) do update set name_ar = excluded.name_ar, unit_ar = excluded.unit_ar,
  note_ar = excluded.note_ar, sort_order = excluded.sort_order;

-- صور المنتجات الحقيقية (مسارات ملفات الموقع)
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-notebooks', 'assets/products/notebooks.webp', 'كراسات مسطرة ومربعات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-notebooks' and storage_path = 'assets/products/notebooks.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-pens', 'assets/products/pens.webp', 'طقم أقلام كتابة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-pens' and storage_path = 'assets/products/pens.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-colors', 'assets/products/colored-pencils.webp', 'علبة ألوان خشبية وفلوماستر', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-colors' and storage_path = 'assets/products/colored-pencils.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-geometry', 'assets/products/geometry-set.webp', 'علبة هندسة كاملة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-geometry' and storage_path = 'assets/products/geometry-set.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-pencilcase', 'assets/products/pencil-case.webp', 'مقلمة مدرسية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-pencilcase' and storage_path = 'assets/products/pencil-case.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-files', 'assets/products/document-folders.webp', 'ملفات وحافظات أوراق', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-files' and storage_path = 'assets/products/document-folders.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-desk', 'assets/products/desk-supplies.webp', 'أدوات مكتبية للمعلم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-desk' and storage_path = 'assets/products/desk-supplies.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-paper', 'assets/products/drawing-paper.webp', 'لوحات وورق رسم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-paper' and storage_path = 'assets/products/drawing-paper.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-notes-print', 'assets/products/printed-notes.webp', 'طباعة مذكرات وملازم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-notes-print' and storage_path = 'assets/products/printed-notes.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-copy', 'assets/products/photocopier.webp', 'تصوير أوراق ومستندات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-copy' and storage_path = 'assets/products/photocopier.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-binding', 'assets/products/spiral-binding.webp', 'تجليد سلك وحراري', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-binding' and storage_path = 'assets/products/spiral-binding.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-laminate', 'assets/products/laminating.webp', 'تغليف وحماية أوراق', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-laminate' and storage_path = 'assets/products/laminating.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-research', 'assets/products/student-research.webp', 'أبحاث ومشاريع طالب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-research' and storage_path = 'assets/products/student-research.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-board', 'assets/products/teaching-aids.webp', 'لوحات ووسائل تعليمية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-board' and storage_path = 'assets/products/teaching-aids.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-mug', 'assets/products/printed-mug.webp', 'مج مطبوع بصورتك', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-mug' and storage_path = 'assets/products/printed-mug.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-tshirt', 'assets/products/printed-tshirt.webp', 'تيشيرت مطبوع', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-tshirt' and storage_path = 'assets/products/printed-tshirt.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-cap', 'assets/products/printed-cap.webp', 'كاب مطبوع بالاسم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-cap' and storage_path = 'assets/products/printed-cap.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-keychain', 'assets/products/photo-keychain.webp', 'ميدالية مخصصة بصورة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-keychain' and storage_path = 'assets/products/photo-keychain.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-photo', 'assets/products/photo-frame-wood.webp', 'صورة على خشب أو زجاج', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-photo' and storage_path = 'assets/products/photo-frame-wood.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-namenote', 'assets/products/personalized-notebook.webp', 'نوت بوك باسم الطالب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-namenote' and storage_path = 'assets/products/personalized-notebook.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-giftbox', 'assets/products/branded-gift-box.webp', 'هدايا بشعار مدرستك أو نشاطك', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-giftbox' and storage_path = 'assets/products/branded-gift-box.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-promopens', 'assets/products/promotional-pens.webp', 'أقلام دعائية مطبوعة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-promopens' and storage_path = 'assets/products/promotional-pens.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-promonote', 'assets/products/branded-notebooks.webp', 'نوتات دعائية بالشعار', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-promonote' and storage_path = 'assets/products/branded-notebooks.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-tote', 'assets/products/printed-tote.webp', 'شنط قماش مطبوعة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-tote' and storage_path = 'assets/products/printed-tote.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-event', 'assets/products/gift-boxes-bulk.webp', 'هدايا مناسبات بالكميات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-event' and storage_path = 'assets/products/gift-boxes-bulk.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-shield', 'assets/products/award-shield.webp', 'درع تكريم خشب وكريستال', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-shield' and storage_path = 'assets/products/award-shield.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-acrylic', 'assets/products/acrylic-award.webp', 'درع أكريليك', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-acrylic' and storage_path = 'assets/products/acrylic-award.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-trophy', 'assets/products/trophy-cup.webp', 'كأس بطولة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-trophy' and storage_path = 'assets/products/trophy-cup.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-medal', 'assets/products/medals.webp', 'ميداليات تفوق', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-medal' and storage_path = 'assets/products/medals.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-sash', 'assets/products/graduation-sash.webp', 'وشاح تخرج أو تفوق', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-sash' and storage_path = 'assets/products/graduation-sash.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-cert', 'assets/products/certificate.webp', 'شهادات تقدير', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-cert' and storage_path = 'assets/products/certificate.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-uniform', 'assets/products/school-uniform.webp', 'زي مدرسي (يونيفورم)', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-uniform' and storage_path = 'assets/products/school-uniform.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-backpack', 'assets/products/school-backpack.webp', 'شنطة ظهر مدرسية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-backpack' and storage_path = 'assets/products/school-backpack.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-trolley', 'assets/products/trolley-school-bag.webp', 'شنطة عجل مدرسية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-trolley' and storage_path = 'assets/products/trolley-school-bag.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-bottle', 'assets/products/lunch-box-bottle.webp', 'زمزمية ولانش بوكس', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-bottle' and storage_path = 'assets/products/lunch-box-bottle.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-accessories', 'assets/products/school-accessories.webp', 'إكسسوارات زي مدرسي', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-accessories' and storage_path = 'assets/products/school-accessories.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-gamepad', 'assets/products/game-controller.webp', 'يد تحكم لاسلكية للألعاب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-gamepad' and storage_path = 'assets/products/game-controller.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-headset', 'assets/products/gaming-headset.webp', 'سماعة ألعاب بمايك', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-headset' and storage_path = 'assets/products/gaming-headset.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-console', 'assets/products/game-console.webp', 'جهاز بلايستيشن منزلي', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-console' and storage_path = 'assets/products/game-console.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-psgames', 'assets/products/game-discs.webp', 'ألعاب بلايستيشن', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-psgames' and storage_path = 'assets/products/game-discs.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-pscontroller', 'assets/products/console-controller.webp', 'يد تحكم بلايستيشن', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-pscontroller' and storage_path = 'assets/products/console-controller.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-laptop', 'assets/products/laptop.webp', 'لابتوب للدراسة والشغل', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-laptop' and storage_path = 'assets/products/laptop.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-laptopbag', 'assets/products/laptop-bag.webp', 'شنطة وحامل لابتوب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-laptopbag' and storage_path = 'assets/products/laptop-bag.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-earbuds', 'assets/products/wireless-earbuds.webp', 'سماعات موبايل لاسلكية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-earbuds' and storage_path = 'assets/products/wireless-earbuds.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-charger', 'assets/products/phone-charger.webp', 'شاحن وكابل موبايل', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-charger' and storage_path = 'assets/products/phone-charger.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-phonecase', 'assets/products/phone-case.webp', 'جراب وحماية شاشة موبايل', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-phonecase' and storage_path = 'assets/products/phone-case.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-sp-docs', 'assets/products/printer-documents.webp', 'طباعة ذاتية — مستندات ومذكرات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-sp-docs' and storage_path = 'assets/products/printer-documents.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-sp-photos', 'assets/products/photo-printing.webp', 'طباعة ذاتية — صور', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-sp-photos' and storage_path = 'assets/products/photo-printing.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-sp-stickers', 'assets/products/stickers-print.webp', 'طباعة ذاتية — ملصقات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-sp-stickers' and storage_path = 'assets/products/stickers-print.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-sp-books', 'assets/products/printed-books.webp', 'طباعة ذاتية — كتب وملازم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-sp-books' and storage_path = 'assets/products/printed-books.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-schoolkit', 'assets/products/school-supplies-kit.webp', 'طقم تجهيزات مدرسية متكامل', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-schoolkit' and storage_path = 'assets/products/school-supplies-kit.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-labels', 'assets/products/name-labels.webp', 'ملصقات أسماء وجدول حصص', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-labels' and storage_path = 'assets/products/name-labels.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-eduflash', 'assets/products/flashcards.webp', 'بطاقات تعليمية مصورة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-eduflash' and storage_path = 'assets/products/flashcards.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-mousekb', 'assets/products/mouse-keyboard.webp', 'ماوس وكيبورد لاسلكي', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-mousekb' and storage_path = 'assets/products/mouse-keyboard.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-tablet', 'assets/products/tablet-study.webp', 'تابلت للدراسة بالطلب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-tablet' and storage_path = 'assets/products/tablet-study.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-yarn', 'assets/products/crochet-yarn.webp', 'طقم خيوط وكروشيه', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-yarn' and storage_path = 'assets/products/crochet-yarn.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-beads', 'assets/products/beads-box.webp', 'علبة خرز ملون لصنع الإكسسوارات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-beads' and storage_path = 'assets/products/beads-box.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-clay', 'assets/products/modeling-clay.webp', 'صلصال ملون للتشكيل', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-clay' and storage_path = 'assets/products/modeling-clay.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-puzzle', 'assets/products/jigsaw-puzzle.webp', 'بازل تركيب بعدد قطع مختلف', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-puzzle' and storage_path = 'assets/products/jigsaw-puzzle.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-cube', 'assets/products/puzzle-cube.webp', 'مكعب ذكاء ملون', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-cube' and storage_path = 'assets/products/puzzle-cube.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-model', 'assets/products/school-model.webp', 'مجسمات تعليمية ومدرسية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-model' and storage_path = 'assets/products/school-model.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-stapler', 'assets/products/stapler.webp', 'دباسة وخرامة مكتب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-stapler' and storage_path = 'assets/products/stapler.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-organizer', 'assets/products/desk-organizer.webp', 'منظم مكتب وأدراج ورق', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-organizer' and storage_path = 'assets/products/desk-organizer.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-stamp', 'assets/products/custom-stamp.webp', 'ختم مخصص بالاسم أو الشعار', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-stamp' and storage_path = 'assets/products/custom-stamp.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-printerhome', 'assets/products/home-printer.webp', 'طابعة منزلية ومكتبية بالطلب', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-printerhome' and storage_path = 'assets/products/home-printer.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-calc', 'assets/products/scientific-calculator.webp', 'آلة حاسبة علمية', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-calc' and storage_path = 'assets/products/scientific-calculator.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-flash', 'assets/products/usb-flash.webp', 'فلاشة وكارت ذاكرة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-flash' and storage_path = 'assets/products/usb-flash.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-deskmouse', 'assets/products/desktop-accessories.webp', 'إكسسوارات كمبيوتر مكتبي', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-deskmouse' and storage_path = 'assets/products/desktop-accessories.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-rulers', 'assets/products/rulers.webp', 'طقم مساطر ومثلثات قياس', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-rulers' and storage_path = 'assets/products/rulers.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-compass', 'assets/products/compass.webp', 'برجل هندسي احترافي', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-compass' and storage_path = 'assets/products/compass.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-drawboard', 'assets/products/drawing-board.webp', 'لوحة رسم هندسي بمسطرة منزلقة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-drawboard' and storage_path = 'assets/products/drawing-board.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-acrylicpaint', 'assets/products/acrylic-paints.webp', 'ألوان أكريليك وجواش', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-acrylicpaint' and storage_path = 'assets/products/acrylic-paints.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-brushes', 'assets/products/paint-brushes.webp', 'طقم فرش رسم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-brushes' and storage_path = 'assets/products/paint-brushes.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-canvas', 'assets/products/canvas-board.webp', 'كانفس ولوحات قماش للرسم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-canvas' and storage_path = 'assets/products/canvas-board.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-calligraphy', 'assets/products/calligraphy-pens.webp', 'أقلام خط عربي وحبر', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-calligraphy' and storage_path = 'assets/products/calligraphy-pens.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-giftwrap', 'assets/products/gift-wrapping.webp', 'تغليف هدايا وبوكسات', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-giftwrap' and storage_path = 'assets/products/gift-wrapping.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-blocks', 'assets/products/building-blocks.webp', 'مكعبات تركيب تعليمية للأطفال', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-blocks' and storage_path = 'assets/products/building-blocks.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-coloringbook', 'assets/products/coloring-book.webp', 'كتاب تلوين وأنشطة أطفال', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-coloringbook' and storage_path = 'assets/products/coloring-book.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-storybook', 'assets/products/children-storybooks.webp', 'قصص أطفال مصورة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-storybook' and storage_path = 'assets/products/children-storybooks.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-safecolors', 'assets/products/crayons-kids.webp', 'ألوان شمع وصلصال آمن للأطفال', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-safecolors' and storage_path = 'assets/products/crayons-kids.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-spiralnote', 'assets/products/spiral-notebook.webp', 'كشكول سلك بمقاسات وأعداد ورق', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-spiralnote' and storage_path = 'assets/products/spiral-notebook.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-agenda', 'assets/products/agenda.webp', 'نوتة وأجندة تنظيم', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-agenda' and storage_path = 'assets/products/agenda.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-paperream', 'assets/products/paper-ream.webp', 'رزمة ورق طباعة A4', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-paperream' and storage_path = 'assets/products/paper-ream.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-envelopes', 'assets/products/envelopes.webp', 'أظرف وبطاقات ملونة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-envelopes' and storage_path = 'assets/products/envelopes.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-whiteboard', 'assets/products/whiteboard.webp', 'سبورة بيضاء للكتابة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-whiteboard' and storage_path = 'assets/products/whiteboard.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-magnetboard', 'assets/products/magnetic-board.webp', 'سبورة مغناطيسية صغيرة', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-magnetboard' and storage_path = 'assets/products/magnetic-board.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-easel', 'assets/products/easel.webp', 'حامل لوحات وعرض', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-easel' and storage_path = 'assets/products/easel.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-boardmarkers', 'assets/products/whiteboard-markers.webp', 'أقلام سبورة وممحاة ومغناطيس', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-boardmarkers' and storage_path = 'assets/products/whiteboard-markers.webp');
insert into public.maz_product_images (product_id, storage_path, alt_ar, sort_order)
  select 'p-flyer', 'assets/products/flyers.webp', 'فلاير وبروشور دعائي', 1
  where not exists (select 1 from public.maz_product_images where product_id = 'p-flyer' and storage_path = 'assets/products/flyers.webp');

commit;

-- تحقق سريع بعد التشغيل (الأرقام المتوقعة: 14 / 89 / 479)
select (select count(*) from public.maz_categories) as categories,
       (select count(*) from public.maz_products) as products,
       (select count(*) from public.maz_product_variants) as variants,
       (select count(*) from public.maz_orders) as orders;
