-- طلب التسجيل العام في مَدار: طالب / معلم / ولي أمر
-- شغّل الملف ده مرة واحدة في SQL Editor بتاع مشروع al-manssa.
-- لحد ما يشتغل، الموقع بيحفظ النوع في أول الملاحظات وبيبان في الإدارة برضه.
alter table public.registration_requests
  add column if not exists request_type text
  check (request_type in ('student', 'teacher', 'parent'));

-- تعبئة الطلبات اللي اتبعتت قبل العمود من بادئة الملاحظات
update public.registration_requests
set request_type = case
  when note like '[طلب تسجيل: معلم]%' then 'teacher'
  when note like '[طلب تسجيل: ولي أمر]%' then 'parent'
  else 'student'
end
where request_type is null;
