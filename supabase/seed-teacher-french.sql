-- «المنصة» — معلم اللغة الفرنسية: Sayed Messalm (سيد مسلم)
-- يُشغَّل مرة واحدة في Supabase SQL Editor (آمن للتكرار تقريبًا:
-- لا يُدرج إذا وُجد معلم بنفس الاسم والمادة).
insert into public.teachers (full_name, phone, subject_id)
select 'Sayed Messalm', '+201288887524', s.id
from public.subjects s
where s.name_ar = 'اللغة الفرنسية'
  and not exists (
    select 1 from public.teachers t
    where t.full_name = 'Sayed Messalm' and t.subject_id = s.id);
