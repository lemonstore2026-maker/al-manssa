-- ============================================================================
-- «المنصة» — ترقية حساب مدير المنصة إلى أدمن رئيسي (bootstrap-admin.sql)
-- ============================================================================
-- يُشغَّل مرة واحدة في Supabase Dashboard ← SQL Editor ← New query
-- ← الصق هذا الملف كاملًا ← Run.
--
-- ماذا يفعل؟
--   * يبحث عن الحساب المسجّل بالإيميل starsign101@gmail.com في auth.users.
--   * لو الحساب موجود: يرقّي دوره في public.profiles إلى 'admin'
--     (ولو لم يكن له صف profiles بعد — سجّل قبل تشغيل الـ migration —
--     ينشئ الصف بدور admin مباشرة).
--   * لو الحساب غير موجود بعد: لا يغيّر أي شيء، وتظهر النتيجة ذلك بوضوح
--     — سجّل حسابًا بهذا الإيميل من المنصة أولًا ثم شغّل الملف مرة أخرى.
--
-- آمن وقابل للتكرار (idempotent): تشغيله مرة ثانية لا يغيّر شيئًا إضافيًا.
-- لا يلمس كلمة المرور ولا أي بيانات أخرى؛ التحديث على عمود role فقط.
-- بعد التشغيل: سجّل خروجًا ودخولًا في المنصة لتظهر صلاحيات الإدارة.
-- ============================================================================

with target as (
  select id, raw_user_meta_data
  from auth.users
  where lower(email) = lower('starsign101@gmail.com')
),
promoted as (
  insert into public.profiles (id, full_name, role)
  select
    id,
    nullif(trim(coalesce(
      raw_user_meta_data ->> 'full_name',
      raw_user_meta_data ->> 'name',
      ''
    )), ''),
    'admin'
  from target
  on conflict (id) do update
    set role = 'admin'
  returning id, role
)
select
  case
    when not exists (select 1 from target)
      then 'الحساب غير موجود بعد — لم يتغيّر شيء. سجّل حسابًا بهذا الإيميل من المنصة أولًا ثم شغّل هذا الملف مرة أخرى.'
    else 'تم — الحساب أصبح أدمن رئيسي للمنصة. سجّل خروجًا ودخولًا في المنصة لتظهر لوحة الإدارة.'
  end as "النتيجة",
  'starsign101@gmail.com' as "الإيميل",
  (select role from promoted) as "الدور";
