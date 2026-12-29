/* مكتبة ماز | MAZ LIBRARY — متجر إلكتروني داخل مَدار (نسخة محلية للمراجعة)
   تجربة متجر كاملة: بحث، أقسام رئيسية وفرعية مرتبة بأسلوب المكتبات الكبيرة،
   بطاقات منتجات برسوم أصلية، عرض سريع، سلة منزلقة، وإتمام طلب.
   لا أسعار رقمية معلنة بعد (لم يعتمدها محمود): مكان السعر «السعر عند تأكيد الطلب».
   الدفع: عند الاستلام للجاهز، والمخصص بمقدم يحدد عند تأكيد الطلب.
   الطلبات تتحفظ محليًا على جهاز العميل فقط حتى تُربط قاعدة البيانات،
   ورسالة الواتساب مجهزة يرسلها العميل بنفسه — لا إرسال تلقائي أبدًا، ولا رقم استقبال مخترع. */
(function () {
  'use strict';

  /* ================= التصنيف: أقسام رئيسية وتحتها فرعية =================
     مرتب بأسلوب تصنيف المكتبات الكبيرة (أدوات مدرسية: دفاتر، كتابة، رسم،
     هندسة، مقالم، ملفات...) مع بقاء بنود محمود الستة أقسامًا رئيسية ظاهرة. */
  var CATS = [
    { id: 'school', color: '#0174E9', name: 'المستلزمات المدرسية والتعليمية',
      desc: 'مستلزمات دراسية وأقلام وكتابة وفنية وتعليمية ولوازم عرض للطالب والمعلم.',
      subs: ['مستلزمات دراسية', 'أقلام ولوازم كتابة', 'مستلزمات فنية', 'مستلزمات تعليمية', 'لوازم العرض', 'مقالم وتنظيم', 'ملفات وحافظات'] },
    { id: 'electronics', color: '#5B2EE5', name: 'إلكترونيات وألعاب',
      desc: 'ألعاب إلكترونية وبلايستيشن ولابتوب وإكسسوارات موبايل — التوفر والموديل والسعر يتأكدوا قبل التنفيذ.',
      subs: ['ألعاب إلكترونية', 'بلايستيشن', 'لابتوب وإكسسواراته', 'إكسسوارات موبايل'] },
    { id: 'crafts', color: '#D6336C', name: 'الحرف والهوايات',
      desc: 'خيوط وخرز وصلصال وبازل وأدوات أشغال يدوية للهوايات والأنشطة.',
      subs: ['خيوط وأشغال يدوية', 'خرز وإكسسوارات', 'صلصال وعجائن', 'ألعاب ذكاء وبازل', 'نماذج ومجسمات'] },
    { id: 'office', color: '#475569', name: 'لوازم المكتب الأساسية',
      desc: 'أدوات مكتبية وتنظيم ودباسات وأختام للمعلم والمكتب والنشاط.',
      subs: ['أدوات مكتبية', 'تنظيم وملفات مكتب', 'دباسات وخرامات', 'أختام ولوازم إدارية'] },
    { id: 'officeelec', color: '#0F766E', name: 'إلكترونيات المكتب',
      desc: 'طابعات وآلات حاسبة وإكسسوارات كمبيوتر مكتبي للدراسة والشغل.',
      subs: ['طابعات', 'آلات حاسبة', 'إكسسوارات كمبيوتر مكتبي', 'تخزين وفلاشات'] },
    { id: 'engineering', color: '#7C4DBE', name: 'أدوات هندسية',
      desc: 'علب هندسة ومساطر وبراجل ولوحات رسم هندسي للطالب والمهندس.',
      subs: ['أدوات رسم هندسي', 'مساطر وقياس', 'براجل ومثلثات', 'لوحات رسم هندسي'] },
    { id: 'arts', color: '#E4572E', name: 'مستلزمات الفنون',
      desc: 'ألوان ودهانات وفرش وكانفس وأقلام خط عربي للفنانين والهواة.',
      subs: ['ألوان ودهانات', 'فرش وأدوات رسم', 'كانفس وورق فني', 'خط عربي وزخرفة'] },
    { id: 'gifts', color: '#C2410C', name: 'هدايا',
      desc: 'هدايا مخصصة بالاسم والصورة، وهدايا دعائية بالكميات، ودروع وأوشحة وشهادات تكريم.',
      subs: ['هدايا مخصصة', 'هدايا دعائية بالكميات', 'دروع وكؤوس', 'أوشحة وشهادات', 'تغليف هدايا'] },
    { id: 'kids', color: '#F59E0B', name: 'مستلزمات الأطفال',
      desc: 'ألعاب تعليمية وتلوين وقصص وأدوات آمنة للأطفال الصغار.',
      subs: ['ألعاب تعليمية', 'تلوين وأنشطة أطفال', 'قصص وكتب أطفال', 'أدوات أطفال آمنة'] },
    { id: 'paper', color: '#087F83', name: 'منتجات ورقية وكشاكيل',
      desc: 'كشاكيل وكراسات ونوتات وأجندات وورق طباعة وأظرف وبطاقات.',
      subs: ['كشاكيل وكراسات', 'نوتات وأجندات', 'ورق طباعة وتصوير', 'أظرف وبطاقات'] },
    { id: 'boards', color: '#0E7C61', name: 'سبورات ولوازم عرض',
      desc: 'سبورات بيضاء ومغناطيسية وحوامل عرض وأقلام وممحاة سبورة.',
      subs: ['سبورات بيضاء', 'سبورات مغناطيسية', 'حوامل عرض', 'أقلام وممحاة سبورة'] },
    { id: 'uniform', color: '#0E7C61', name: 'زي مدرسي وشنط',
      desc: 'يونيفورم وشنط وزمزميات ومستلزمات مدرسية للطالب من أول يوم دراسة.',
      subs: ['زي مدرسي', 'شنط مدرسية', 'زمزميات ولانش بوكس', 'إكسسوارات مدرسية'] },
    { id: 'printing', color: '#087F83', name: 'الطباعة',
      desc: 'طباعة وتجليد وتصوير ومطبوعات — ابعت ملفك واستلم شغلك جاهز، أو اطبع بنفسك وحدد النوع والمقاس والألوان والنسخ والتجليد.',
      subs: ['طباعة مذكرات وملازم', 'تصوير أوراق', 'تجليد وتغليف', 'أبحاث ومشاريع', 'مطبوعات دعائية', 'مستندات ومذكرات', 'صور', 'ملصقات', 'كتب وملازم'] }
  ];
  /* روابط الأقسام القديمة تفضل شغالة وتتحول للهيكل الجديد */
  var CAT_ALIASES = {
    supplies: { cat: 'school' },
    games: { cat: 'electronics' },
    custom: { cat: 'gifts', sub: 'هدايا مخصصة' },
    promo: { cat: 'gifts', sub: 'هدايا دعائية بالكميات' },
    shields: { cat: 'gifts', sub: 'دروع وكؤوس' },
    selfprint: { cat: 'printing', selfprint: true }
  };

  /* type: ready جاهز (عند الاستلام) · custom مخصص (بمقدم) · service خدمة بالطلب */
  var PRODUCTS = [
    /* أدوات مدرسية وقرطاسية */
    { id: 'p-notebooks', cat: 'paper', sub: 'كشاكيل وكراسات', name: 'كراسات مسطرة ومربعات', desc: 'كراسات عربي وإنجليزي ومربعات بمقاسات وأعداد حسب المرحلة.', type: 'ready', art: 'notebook', c: ['#0174E9', '#FFD500'], hot: true },
    { id: 'p-pens', cat: 'school', sub: 'أقلام ولوازم كتابة', name: 'طقم أقلام كتابة', desc: 'أقلام رصاص وجاف وحبر بألوان أساسية للطالب والمعلم.', type: 'ready', art: 'pens', c: ['#087F83', '#F16B70'], hot: true },
    { id: 'p-colors', cat: 'school', sub: 'مستلزمات فنية', name: 'علبة ألوان خشبية وفلوماستر', desc: 'ألوان خشب وفلوماستر وشمع للرسم والأنشطة الفنية.', type: 'ready', art: 'colors', c: ['#E4572E', '#12AFA5'], hot: true },
    { id: 'p-geometry', cat: 'engineering', sub: 'أدوات رسم هندسي', name: 'علبة هندسة كاملة', desc: 'مسطرة ومثلثات ومنقلة وبرجل في علبة واحدة مرتبة.', type: 'ready', art: 'geometry', c: ['#7C4DBE', '#FFD500'] },
    { id: 'p-pencilcase', cat: 'school', sub: 'مقالم وتنظيم', name: 'مقلمة مدرسية', desc: 'مقلمة بسحاب وجيوب داخلية تنظم أقلام الطالب وأدواته.', type: 'ready', art: 'pencilcase', c: ['#F16B70', '#0174E9'] },
    { id: 'p-files', cat: 'school', sub: 'ملفات وحافظات', name: 'ملفات وحافظات أوراق', desc: 'ملفات وحافظات شفافة ومنظمات مذكرات للطالب والمعلم.', type: 'ready', art: 'files', c: ['#12AFA5', '#E9B85B'] },
    { id: 'p-desk', cat: 'office', sub: 'أدوات مكتبية', name: 'أدوات مكتبية للمعلم', desc: 'أقلام سبورة وممحاة ودباسة وأدوات مكتب للمدرسين.', type: 'ready', art: 'deskset', c: ['#0F2A44', '#FFD500'] },
    { id: 'p-paper', cat: 'school', sub: 'مستلزمات فنية', name: 'لوحات وورق رسم', desc: 'لوحات رسم وورق مقوى وكرتون ملون للأنشطة والمشاريع.', type: 'ready', art: 'paperstack', c: ['#E9B85B', '#087F83'], isNew: true },
    /* طباعة وتصوير وتجليد */
    { id: 'p-notes-print', cat: 'printing', sub: 'طباعة مذكرات وملازم', name: 'طباعة مذكرات وملازم', desc: 'طباعة أبيض وأسود أو ملون من ملفك، بعدد النسخ اللي تحتاجه.', type: 'service', art: 'docstack', c: ['#087F83', '#FFD500'], hot: true, file: true },
    { id: 'p-copy', cat: 'printing', sub: 'تصوير أوراق', name: 'تصوير أوراق ومستندات', desc: 'تصوير مستندات وأوراق بكميات صغيرة وكبيرة بجودة واضحة.', type: 'service', art: 'copier', c: ['#0174E9', '#12AFA5'], file: true },
    { id: 'p-binding', cat: 'printing', sub: 'تجليد وتغليف', name: 'تجليد سلك وحراري', desc: 'تجليد سلك وحراري وكعب للمذكرات والأبحاث والملازم.', type: 'service', art: 'binding', c: ['#7C4DBE', '#E9B85B'] },
    { id: 'p-laminate', cat: 'printing', sub: 'تجليد وتغليف', name: 'تغليف وحماية أوراق', desc: 'تغليف حراري يحمي الشهادات واللوحات والأوراق المهمة.', type: 'service', art: 'laminate', c: ['#12AFA5', '#0174E9'], isNew: true },
    { id: 'p-research', cat: 'printing', sub: 'أبحاث ومشاريع', name: 'أبحاث ومشاريع طالب', desc: 'طباعة وتنسيق أبحاث ومشاريع وأغلفة بتصميم مرتب.', type: 'service', art: 'research', c: ['#E4572E', '#FFD500'], file: true },
    { id: 'p-board', cat: 'school', sub: 'لوازم العرض', name: 'لوحات ووسائل تعليمية', desc: 'لوحات تعليمية ووسائل ومجسمات مدرسية حسب المواصفات.', type: 'service', art: 'board', c: ['#0E7C61', '#F16B70'] },
    /* طباعة مخصصة وهدايا */
    { id: 'p-mug', cat: 'gifts', sub: 'هدايا مخصصة', name: 'مج مطبوع بصورتك', desc: 'صورة أو اسم أو تصميم على مج سيراميك أو حراري.', type: 'custom', art: 'mug', c: ['#E4572E', '#FFD500'], hot: true, file: true },
    { id: 'p-tshirt', cat: 'gifts', sub: 'هدايا مخصصة', name: 'تيشيرت مطبوع', desc: 'طباعة حرارية على تيشيرت بمقاس ولون من اختيارك.', type: 'custom', art: 'tshirt', c: ['#0174E9', '#F16B70'], file: true },
    { id: 'p-cap', cat: 'gifts', sub: 'هدايا مخصصة', name: 'كاب مطبوع بالاسم', desc: 'كاب مطبوع بالاسم أو الشعار للرحلات والفرق والمناسبات.', type: 'custom', art: 'cap', c: ['#087F83', '#FFD500'], isNew: true },
    { id: 'p-keychain', cat: 'gifts', sub: 'هدايا مخصصة', name: 'ميدالية مخصصة بصورة', desc: 'ميدالية بصورة أو اسم، هدية صغيرة بمعنى كبير.', type: 'custom', art: 'keychain', c: ['#7C4DBE', '#12AFA5'], file: true },
    { id: 'p-photo', cat: 'gifts', sub: 'هدايا مخصصة', name: 'صورة على خشب أو زجاج', desc: 'طباعة صورتك على خشب أو زجاج أو حجر للذكرى.', type: 'custom', art: 'photoframe', c: ['#B8860B', '#E4572E'], file: true },
    { id: 'p-namenote', cat: 'gifts', sub: 'هدايا مخصصة', name: 'نوت بوك باسم الطالب', desc: 'غلاف نوت بوك مطبوع بالاسم والتصميم اللي يعجبك.', type: 'custom', art: 'namenote', c: ['#F16B70', '#FFD500'], hot: true },
    /* هدايا دعائية */
    { id: 'p-giftbox', cat: 'gifts', sub: 'هدايا دعائية بالكميات', name: 'هدايا بشعار مدرستك أو نشاطك', desc: 'منتجات دعائية تحمل شعار مدرسة أو أكاديمية أو نشاط تجاري.', type: 'custom', art: 'giftbox', c: ['#7C4DBE', '#FFD500'], hot: true, file: true },
    { id: 'p-promopens', cat: 'gifts', sub: 'هدايا دعائية بالكميات', name: 'أقلام دعائية مطبوعة', desc: 'أقلام مطبوعة بالشعار وبيانات التواصل بكميات.', type: 'custom', art: 'promopens', c: ['#0174E9', '#E9B85B'], file: true },
    { id: 'p-promonote', cat: 'gifts', sub: 'هدايا دعائية بالكميات', name: 'نوتات دعائية بالشعار', desc: 'نوتات وأجندات بغلاف مطبوع بهوية جهتك.', type: 'custom', art: 'promonote', c: ['#087F83', '#F16B70'], file: true },
    { id: 'p-tote', cat: 'gifts', sub: 'هدايا دعائية بالكميات', name: 'شنط قماش مطبوعة', desc: 'شنط قماش عملية مطبوعة بشعارك للمناسبات والتوزيع.', type: 'custom', art: 'tote', c: ['#0E7C61', '#FFD500'], file: true },
    { id: 'p-event', cat: 'gifts', sub: 'هدايا دعائية بالكميات', name: 'هدايا مناسبات بالكميات', desc: 'كميات للمناسبات والتكريمات والفعاليات بمواصفات موحدة.', type: 'custom', art: 'eventgifts', c: ['#E4572E', '#7C4DBE'] },
    /* دروع وكؤوس وأوشحة وشهادات */
    { id: 'p-shield', cat: 'gifts', sub: 'دروع وكؤوس', name: 'درع تكريم خشب وكريستال', desc: 'دروع محفورة أو مطبوعة بالاسم والمناسبة وشعار الجهة.', type: 'custom', art: 'shield', c: ['#B8860B', '#0F2A44'], hot: true },
    { id: 'p-acrylic', cat: 'gifts', sub: 'دروع وكؤوس', name: 'درع أكريليك', desc: 'درع أكريليك شفاف بطباعة ملونة وتصميم حسب المناسبة.', type: 'custom', art: 'acrylic', c: ['#12AFA5', '#E9B85B'], isNew: true },
    { id: 'p-trophy', cat: 'gifts', sub: 'دروع وكؤوس', name: 'كأس بطولة', desc: 'كؤوس للمسابقات والأنشطة الرياضية والعلمية بأحجام مختلفة.', type: 'custom', art: 'trophy', c: ['#E9B85B', '#B8860B'] },
    { id: 'p-medal', cat: 'gifts', sub: 'دروع وكؤوس', name: 'ميداليات تفوق', desc: 'ميداليات ذهبية وفضية وبرونزية بشريط وطباعة بالمناسبة.', type: 'custom', art: 'medal', c: ['#FFD500', '#E4572E'] },
    { id: 'p-sash', cat: 'gifts', sub: 'أوشحة وشهادات', name: 'وشاح تخرج أو تفوق', desc: 'أوشحة مطبوعة أو مطرزة بالاسم والدفعة وشعار الجهة.', type: 'custom', art: 'sash', c: ['#7C4DBE', '#FFD500'], hot: true },
    { id: 'p-cert', cat: 'gifts', sub: 'أوشحة وشهادات', name: 'شهادات تقدير', desc: 'تصميم وطباعة شهادات تقدير بأسماء الطلاب وشعار الجهة.', type: 'custom', art: 'certificate', c: ['#087F83', '#E9B85B'], file: true },
    /* زي وشنط */
    { id: 'p-uniform', cat: 'uniform', sub: 'زي مدرسي', name: 'زي مدرسي (يونيفورم)', desc: 'زي بمقاسات حسب المرحلة، وطلبات كميات للمدارس والمجموعات.', type: 'ready', art: 'uniform', c: ['#0E7C61', '#FFD500'], hot: true },
    { id: 'p-backpack', cat: 'uniform', sub: 'شنط مدرسية', name: 'شنطة ظهر مدرسية', desc: 'شنط ظهر بجيوب متعددة ومقاسات للابتدائي والإعدادي والثانوي.', type: 'ready', art: 'backpack', c: ['#0174E9', '#F16B70'], hot: true },
    { id: 'p-trolley', cat: 'uniform', sub: 'شنط مدرسية', name: 'شنطة عجل مدرسية', desc: 'شنطة بعجل ويد سحب تخفف الحمل عن ظهر الطالب.', type: 'ready', art: 'trolley', c: ['#7C4DBE', '#12AFA5'] },
    { id: 'p-bottle', cat: 'uniform', sub: 'زمزميات ولانش بوكس', name: 'زمزمية ولانش بوكس', desc: 'زمزميات ولانش بوكس عملية وآمنة للاستخدام اليومي.', type: 'ready', art: 'bottle', c: ['#12AFA5', '#FFD500'] },
    { id: 'p-accessories', cat: 'uniform', sub: 'إكسسوارات مدرسية', name: 'إكسسوارات زي مدرسي', desc: 'كاب وشرابات وربطة وإكسسوارات تكمل الزي المدرسي.', type: 'ready', art: 'accessories', c: ['#E4572E', '#087F83'], isNew: true },
    /* ألعاب وإلكترونيات — أسماء عامة، التوفر والموديل والسعر يتأكدوا قبل التنفيذ */
    { id: 'p-gamepad', cat: 'electronics', sub: 'ألعاب إلكترونية', name: 'يد تحكم لاسلكية للألعاب', desc: 'يد تحكم للألعاب على الموبايل والكمبيوتر وأجهزة اللعب، حسب التوافق المتاح.', type: 'ready', art: 'gamepad', c: ['#5B2EE5', '#FFD500'], hot: true, kw: 'دراع كنترولر جيم باد' },
    { id: 'p-headset', cat: 'electronics', sub: 'ألعاب إلكترونية', name: 'سماعة ألعاب بمايك', desc: 'سماعة محيطية بمايك للعب والمذاكرة أونلاين والمكالمات.', type: 'ready', art: 'headset', c: ['#0F2A44', '#12AFA5'], kw: 'هيدسيت جيمينج' },
    { id: 'p-console', cat: 'electronics', sub: 'بلايستيشن', name: 'جهاز بلايستيشن منزلي', desc: 'جهاز ألعاب منزلي بالطلب — الموديل والتوفر والسعر يتأكدوا معاك قبل التنفيذ.', type: 'custom', art: 'console', c: ['#142B3A', '#5B2EE5'], hot: true, kw: 'بلاي ستيشن ps كونسول' },
    { id: 'p-psgames', cat: 'electronics', sub: 'بلايستيشن', name: 'ألعاب بلايستيشن', desc: 'ألعاب بلايستيشن على أقراص أو بطاقات شحن، حسب العناوين المتاحة وقت الطلب.', type: 'ready', art: 'disc', c: ['#0174E9', '#F16B70'], kw: 'بلاي ستيشن اسطوانات العاب ps' },
    { id: 'p-pscontroller', cat: 'electronics', sub: 'بلايستيشن', name: 'يد تحكم بلايستيشن', desc: 'يد تحكم إضافية أو بديلة لجهاز البلايستيشن، وشواحن وقواعد شحن لها.', type: 'ready', art: 'pscontroller', c: ['#5B2EE5', '#12AFA5'], isNew: true, kw: 'دراع بلاي ستيشن كنترولر' },
    { id: 'p-laptop', cat: 'electronics', sub: 'لابتوب وإكسسواراته', name: 'لابتوب للدراسة والشغل', desc: 'لابتوب بالطلب حسب استخدامك وميزانيتك — المواصفات والموديل والسعر يتأكدوا قبل التنفيذ.', type: 'custom', art: 'laptop', c: ['#087F83', '#FFD500'], hot: true, kw: 'لاب توب كمبيوتر محمول نوت بوك' },
    { id: 'p-laptopbag', cat: 'electronics', sub: 'لابتوب وإكسسواراته', name: 'شنطة وحامل لابتوب', desc: 'شنطة مبطنة وحامل وماوس وكيبورد وإكسسوارات تكمل شغل اللابتوب.', type: 'ready', art: 'laptopbag', c: ['#E4572E', '#0174E9'], kw: 'لاب توب ماوس كيبورد' },
    { id: 'p-earbuds', cat: 'electronics', sub: 'إكسسوارات موبايل', name: 'سماعات موبايل لاسلكية', desc: 'سماعات بلوتوث بعلبة شحن للمكالمات والموسيقى والمحاضرات.', type: 'ready', art: 'earbuds', c: ['#12AFA5', '#FFD500'], hot: true, kw: 'ايربودز بلوتوث' },
    { id: 'p-charger', cat: 'electronics', sub: 'إكسسوارات موبايل', name: 'شاحن وكابل موبايل', desc: 'شواحن وكابلات وباور بانك بأنواع منافذ مختلفة حسب جهازك.', type: 'ready', art: 'charger', c: ['#F16B70', '#087F83'], kw: 'باور بانك كابل شحن' },
    { id: 'p-phonecase', cat: 'electronics', sub: 'إكسسوارات موبايل', name: 'جراب وحماية شاشة موبايل', desc: 'جرابات وحماية شاشة وحوامل موبايل — اكتب موديل جهازك في تفاصيل الطلب.', type: 'ready', art: 'phonecase', c: ['#7C4DBE', '#FFD500'], isNew: true, kw: 'كفر اسكرينة' },
    /* الطباعة الذاتية — بطاقات تفتح المهيئ */
    { id: 'p-sp-docs', cat: 'printing', sub: 'مستندات ومذكرات', name: 'اطبع بنفسك — مستندات ومذكرات', desc: 'حدد المقاس والألوان وعدد الصفحات والنسخ والتجليد بنفسك، وتوصلك لمدينتك.', type: 'service', art: 'printer', c: ['#C2185B', '#FFD500'], hot: true, selfprint: 'مستندات ومذكرات', kw: 'طباعه ذاتيه مذكرات' },
    { id: 'p-sp-photos', cat: 'printing', sub: 'صور', name: 'اطبع بنفسك — صور', desc: 'اطبع صورك بالمقاس والورق اللي تختاره، وحدد عدد النسخ بنفسك.', type: 'service', art: 'photoprint', c: ['#E4572E', '#12AFA5'], selfprint: 'صور', kw: 'طباعه ذاتيه صور فوتو' },
    { id: 'p-sp-stickers', cat: 'printing', sub: 'ملصقات', name: 'اطبع بنفسك — ملصقات', desc: 'ملصقات باسمك أو تصميمك بالمقاس والكمية اللي تحددها.', type: 'service', art: 'stickers', c: ['#5B2EE5', '#FFD500'], isNew: true, selfprint: 'ملصقات', kw: 'طباعه ذاتيه استيكر' },
    { id: 'p-sp-books', cat: 'printing', sub: 'كتب وملازم', name: 'اطبع بنفسك — كتب وملازم', desc: 'ملازم وكتب بوجهين وتجليد من اختيارك، بعدد نسخ تحدده بنفسك.', type: 'service', art: 'bookprint', c: ['#087F83', '#E9B85B'], selfprint: 'كتب وملازم', kw: 'طباعه ذاتيه ملازم كتب' },

    /* منتجات الأقسام الجديدة بهيكل سمير وعلي — أسماء عامة ورسوم أصلية */
    { id: 'p-schoolkit', cat: 'school', sub: 'مستلزمات دراسية', name: 'طقم تجهيزات مدرسية متكامل', desc: 'كراسات وأقلام ومسطرة وممحاة وبراية في طقم واحد حسب المرحلة.', type: 'ready', art: 'notebook', c: ['#0174E9', '#F16B70'], hot: true, kw: 'طقم مدرسي تجهيزات' },
    { id: 'p-labels', cat: 'school', sub: 'مستلزمات تعليمية', name: 'ملصقات أسماء وجدول حصص', desc: 'ملصقات أسماء للكتب والكراسات وجدول حصص ملون للطالب.', type: 'ready', art: 'stickers', c: ['#F59E0B', '#0174E9'], kw: 'استيكر اسماء جدول' },
    { id: 'p-eduflash', cat: 'school', sub: 'مستلزمات تعليمية', name: 'بطاقات تعليمية مصورة', desc: 'بطاقات حروف وأرقام وكلمات مصورة للتعلم باللعب في البيت والمدرسة.', type: 'ready', art: 'photoprint', c: ['#12AFA5', '#FFD500'], isNew: true, kw: 'فلاش كارد بطاقات' },
    { id: 'p-mousekb', cat: 'electronics', sub: 'لابتوب وإكسسواراته', name: 'ماوس وكيبورد لاسلكي', desc: 'ماوس وكيبورد لاسلكي للدراسة والشغل والألعاب الخفيفة.', type: 'ready', art: 'mousekb', c: ['#5B2EE5', '#12AFA5'], kw: 'ماوس كيبورد وايرلس' },
    { id: 'p-tablet', cat: 'electronics', sub: 'إكسسوارات موبايل', name: 'تابلت للدراسة بالطلب', desc: 'تابلت للدراسة والمحاضرات بالطلب — المقاس والمواصفات والسعر يتأكدوا قبل التنفيذ.', type: 'custom', art: 'tablet', c: ['#0174E9', '#5B2EE5'], kw: 'تابلت ايباد دراسة' },
    { id: 'p-yarn', cat: 'crafts', sub: 'خيوط وأشغال يدوية', name: 'طقم خيوط وكروشيه', desc: 'خيوط ملونة وإبر كروشيه وإكسسوارات أشغال يدوية للمبتدئين.', type: 'ready', art: 'yarn', c: ['#D6336C', '#FFD500'], hot: true, kw: 'كروشيه خيوط صوف' },
    { id: 'p-beads', cat: 'crafts', sub: 'خرز وإكسسوارات', name: 'علبة خرز ملون لصنع الإكسسوارات', desc: 'خرز بألوان ومقاسات مختلفة مع خيوط وأقفال لصنع الأساور والعقود.', type: 'ready', art: 'beads', c: ['#7C4DBE', '#F16B70'], kw: 'خرز اساور اكسسوارات' },
    { id: 'p-clay', cat: 'crafts', sub: 'صلصال وعجائن', name: 'صلصال ملون للتشكيل', desc: 'صلصال وعجائن تشكيل بألوان متعددة للأنشطة الفنية والمدرسية.', type: 'ready', art: 'clay', c: ['#E4572E', '#12AFA5'], kw: 'صلصال عجينة تشكيل' },
    { id: 'p-puzzle', cat: 'crafts', sub: 'ألعاب ذكاء وبازل', name: 'بازل تركيب بعدد قطع مختلف', desc: 'بازل صور طبيعة ومدن وشخصيات عامة بمستويات صعوبة مختلفة.', type: 'ready', art: 'puzzle', c: ['#0174E9', '#FFD500'], kw: 'بازل تركيب' },
    { id: 'p-cube', cat: 'crafts', sub: 'ألعاب ذكاء وبازل', name: 'مكعب ذكاء ملون', desc: 'مكعب ألغاز دوّار لتنمية التركيز والتفكير، بمقاسات ومستويات مختلفة.', type: 'ready', art: 'cube', c: ['#F16B70', '#087F83'], isNew: true, kw: 'مكعب روبيك ذكاء' },
    { id: 'p-model', cat: 'crafts', sub: 'نماذج ومجسمات', name: 'مجسمات تعليمية ومدرسية', desc: 'مجسمات ونماذج للمشاريع المدرسية حسب الموضوع والمواصفات.', type: 'custom', art: 'board', c: ['#0E7C61', '#E9B85B'], kw: 'مجسم مشروع مدرسي' },
    { id: 'p-stapler', cat: 'office', sub: 'دباسات وخرامات', name: 'دباسة وخرامة مكتب', desc: 'دباسة وخرامة ومشابك ورق لتنظيم الأوراق والمذكرات.', type: 'ready', art: 'stapler', c: ['#475569', '#FFD500'], kw: 'دباسة خرامة مشابك' },
    { id: 'p-organizer', cat: 'office', sub: 'تنظيم وملفات مكتب', name: 'منظم مكتب وأدراج ورق', desc: 'منظم أقلام وأدراج وحوامل ملفات ترتب مكتب المعلم والطالب.', type: 'ready', art: 'organizer', c: ['#087F83', '#E9B85B'], kw: 'منظم مكتب ادراج' },
    { id: 'p-stamp', cat: 'office', sub: 'أختام ولوازم إدارية', name: 'ختم مخصص بالاسم أو الشعار', desc: 'ختم أوتوماتيك بالاسم أو شعار الجهة بمعاينة قبل التنفيذ.', type: 'custom', art: 'stamp', c: ['#C2410C', '#475569'], kw: 'ختم شعار اسم' },
    { id: 'p-printerhome', cat: 'officeelec', sub: 'طابعات', name: 'طابعة منزلية ومكتبية بالطلب', desc: 'طابعة حبر أو ليزر للبيت والمكتب بالطلب — النوع والسعر يتأكدوا قبل التنفيذ.', type: 'custom', art: 'printer', c: ['#0F766E', '#FFD500'], hot: true, kw: 'طابعة برنتر ليزر حبر' },
    { id: 'p-calc', cat: 'officeelec', sub: 'آلات حاسبة', name: 'آلة حاسبة علمية', desc: 'آلة حاسبة علمية للطالب في الرياضيات والفيزياء والهندسة.', type: 'ready', art: 'calculator', c: ['#142B3A', '#12AFA5'], hot: true, kw: 'اله حاسبه علميه كالكوليتور' },
    { id: 'p-flash', cat: 'officeelec', sub: 'تخزين وفلاشات', name: 'فلاشة وكارت ذاكرة', desc: 'فلاشات وكروت ذاكرة بسعات مختلفة لنقل الملفات والمذكرات.', type: 'ready', art: 'flash', c: ['#0174E9', '#F59E0B'], kw: 'فلاشة ميموري كارت ذاكرة' },
    { id: 'p-deskmouse', cat: 'officeelec', sub: 'إكسسوارات كمبيوتر مكتبي', name: 'إكسسوارات كمبيوتر مكتبي', desc: 'ماوس وكيبورد وسماعات وكابلات للكمبيوتر المكتبي واللابتوب.', type: 'ready', art: 'mousekb', c: ['#0F766E', '#5B2EE5'], kw: 'كمبيوتر ماوس كيبورد كابلات' },
    { id: 'p-rulers', cat: 'engineering', sub: 'مساطر وقياس', name: 'طقم مساطر ومثلثات قياس', desc: 'مساطر ومثلثات ومنقلة بمقاسات للرسم الهندسي والمدرسي.', type: 'ready', art: 'ruler', c: ['#7C4DBE', '#FFD500'], kw: 'مسطرة مثلث منقلة قياس' },
    { id: 'p-compass', cat: 'engineering', sub: 'براجل ومثلثات', name: 'برجل هندسي احترافي', desc: 'برجل معدني دقيق للرسم الهندسي في المدرسة والجامعة.', type: 'ready', art: 'compass', c: ['#475569', '#E9B85B'], kw: 'برجل هندسي' },
    { id: 'p-drawboard', cat: 'engineering', sub: 'لوحات رسم هندسي', name: 'لوحة رسم هندسي بمسطرة منزلقة', desc: 'لوحة رسم هندسي بمقاسات مختلفة لطلاب الهندسة والفنون التطبيقية.', type: 'ready', art: 'drawboard', c: ['#087F83', '#7C4DBE'], isNew: true, kw: 'لوحة رسم هندسي بورده' },
    { id: 'p-acrylicpaint', cat: 'arts', sub: 'ألوان ودهانات', name: 'ألوان أكريليك وجواش', desc: 'ألوان أكريليك وجواش ومائية بأنابيب وعلب للرسم والتلوين.', type: 'ready', art: 'paint', c: ['#E4572E', '#0174E9'], hot: true, kw: 'اكريليك جواش الوان مائية' },
    { id: 'p-brushes', cat: 'arts', sub: 'فرش وأدوات رسم', name: 'طقم فرش رسم', desc: 'فرش رسم بمقاسات وخامات مختلفة للألوان المائية والأكريليك.', type: 'ready', art: 'brush', c: ['#B8860B', '#E4572E'], kw: 'فرش رسم فرشاة' },
    { id: 'p-canvas', cat: 'arts', sub: 'كانفس وورق فني', name: 'كانفس ولوحات قماش للرسم', desc: 'كانفس مشدود على إطار خشبي وورق فني بمقاسات مختلفة.', type: 'ready', art: 'canvas', c: ['#F59E0B', '#087F83'], kw: 'كانفس لوحة قماش' },
    { id: 'p-calligraphy', cat: 'arts', sub: 'خط عربي وزخرفة', name: 'أقلام خط عربي وحبر', desc: 'أقلام خط عربي بمقاسات وحبر ملون لتعلم الخط والزخرفة.', type: 'ready', art: 'calligraphy', c: ['#142B3A', '#E9B85B'], isNew: true, kw: 'خط عربي قلم حبر زخرفة' },
    { id: 'p-giftwrap', cat: 'gifts', sub: 'تغليف هدايا', name: 'تغليف هدايا وبوكسات', desc: 'تغليف هدايا بورق وشرائط وبوكسات بألوان ومقاسات حسب المناسبة.', type: 'service', art: 'giftwrap', c: ['#D6336C', '#FFD500'], kw: 'تغليف هدايا بوكس' },
    { id: 'p-blocks', cat: 'kids', sub: 'ألعاب تعليمية', name: 'مكعبات تركيب تعليمية للأطفال', desc: 'مكعبات تركيب ملونة آمنة تنمي مهارات الطفل الحركية والذهنية.', type: 'ready', art: 'blocks', c: ['#F59E0B', '#0174E9'], hot: true, kw: 'مكعبات تركيب اطفال ليجو' },
    { id: 'p-coloringbook', cat: 'kids', sub: 'تلوين وأنشطة أطفال', name: 'كتاب تلوين وأنشطة أطفال', desc: 'كتب تلوين وأنشطة ومتاهات وتوصيل نقاط للأطفال بأعمار مختلفة.', type: 'ready', art: 'coloringbook', c: ['#F16B70', '#12AFA5'], kw: 'كتاب تلوين انشطة اطفال' },
    { id: 'p-storybook', cat: 'kids', sub: 'قصص وكتب أطفال', name: 'قصص أطفال مصورة', desc: 'قصص مصورة قصيرة قبل النوم وقصص تعليمية بأسلوب بسيط ومحبب.', type: 'ready', art: 'storybook', c: ['#7C4DBE', '#FFD500'], kw: 'قصص اطفال حكايات' },
    { id: 'p-safecolors', cat: 'kids', sub: 'أدوات أطفال آمنة', name: 'ألوان شمع وصلصال آمن للأطفال', desc: 'ألوان شمع وصلصال غير سام بمقاسات مناسبة لأيدي الأطفال الصغار.', type: 'ready', art: 'colors', c: ['#12AFA5', '#F16B70'], isNew: true, kw: 'الوان شمع اطفال امن' },
    { id: 'p-spiralnote', cat: 'paper', sub: 'كشاكيل وكراسات', name: 'كشكول سلك بمقاسات وأعداد ورق', desc: 'كشاكيل سلك مسطرة ومربعات وبيضاء للطالب والجامعة.', type: 'ready', art: 'binding', c: ['#087F83', '#FFD500'], hot: true, kw: 'كشكول سلك' },
    { id: 'p-agenda', cat: 'paper', sub: 'نوتات وأجندات', name: 'نوتة وأجندة تنظيم', desc: 'نوتات وأجندات يومية وأسبوعية لتنظيم المذاكرة والشغل.', type: 'ready', art: 'namenote', c: ['#475569', '#E9B85B'], kw: 'اجندة نوتة تنظيم' },
    { id: 'p-paperream', cat: 'paper', sub: 'ورق طباعة وتصوير', name: 'رزمة ورق طباعة A4', desc: 'ورق طباعة وتصوير أبيض بمقاسات وأوزان مختلفة بالرزمة والكرتونة.', type: 'ready', art: 'paperream', c: ['#0174E9', '#12AFA5'], kw: 'رزمة ورق A4 طباعة' },
    { id: 'p-envelopes', cat: 'paper', sub: 'أظرف وبطاقات', name: 'أظرف وبطاقات ملونة', desc: 'أظرف وبطاقات دعوة وتهنئة بألوان ومقاسات للمناسبات والمدارس.', type: 'ready', art: 'envelopes', c: ['#F59E0B', '#D6336C'], isNew: true, kw: 'اظرف بطاقات دعوة' },
    { id: 'p-whiteboard', cat: 'boards', sub: 'سبورات بيضاء', name: 'سبورة بيضاء للكتابة', desc: 'سبورة بيضاء بمقاسات للبيت والمدرسة والمجموعات، بإطار وحوامل.', type: 'ready', art: 'whiteboard', c: ['#0E7C61', '#0174E9'], hot: true, kw: 'سبورة بيضاء وايت بورد' },
    { id: 'p-magnetboard', cat: 'boards', sub: 'سبورات مغناطيسية', name: 'سبورة مغناطيسية صغيرة', desc: 'سبورة مغناطيسية للمكتب والبيت لتعليق الملاحظات والجداول.', type: 'ready', art: 'magnetboard', c: ['#087F83', '#F16B70'], kw: 'سبورة مغناطيسية' },
    { id: 'p-easel', cat: 'boards', sub: 'حوامل عرض', name: 'حامل لوحات وعرض', desc: 'حوامل لوحات وسبورات خشبية ومعدنية للعرض والرسم والشرح.', type: 'ready', art: 'easel', c: ['#B8860B', '#475569'], kw: 'حامل لوحات عرض استاند' },
    { id: 'p-boardmarkers', cat: 'boards', sub: 'أقلام وممحاة سبورة', name: 'أقلام سبورة وممحاة ومغناطيس', desc: 'أقلام سبورة بألوان أساسية وممحاة ومغناطيس تثبيت للمعلم.', type: 'ready', art: 'boardmarkers', c: ['#0174E9', '#E4572E'], kw: 'اقلام سبورة ممحاة مغناطيس' },
    { id: 'p-flyer', cat: 'printing', sub: 'مطبوعات دعائية', name: 'فلاير وبروشور دعائي', desc: 'طباعة فلاير وبروشور وكروت شخصية لنشاطك أو مدرستك بكميات.', type: 'service', art: 'flyer', c: ['#7C4DBE', '#FFD500'], file: true, kw: 'فلاير بروشور كروت شخصية' }

  ];

  /* بلاطات أقسام باستيل بأيقونات أصلية (أسلوب أزرار طلب محمود 2026-12-18) */
  var CAT_STYLE = {
    school:      { bg: '#D8E9FD', c: '#1B56D6', icon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="m13.5 7.5 3 3"/>' },
    electronics: { bg: '#E6DEFB', c: '#6741D9', icon: '<path d="M7 8h10a5 5 0 0 1 5 5c0 2.2-1.8 4-4 4-1.2 0-2.2-.5-3-1.4H9C8.2 16.5 7.2 17 6 17a4 4 0 0 1-4-4 5 5 0 0 1 5-5z"/><path d="M7 11v4M5 13h4"/><circle cx="16" cy="11.5" r=".8"/><circle cx="18.5" cy="14" r=".8"/>' },
    crafts:      { bg: '#FADCEB', c: '#C2255C', icon: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 8.5 20 20M8.5 15.5 20 4"/>' },
    office:      { bg: '#E4E9F0', c: '#42566E', icon: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2M3 13h18"/>' },
    officeelec:  { bg: '#CFEFF2', c: '#0B7285', icon: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>' },
    engineering: { bg: '#DDE3FA', c: '#3B4CC0', icon: '<path d="M4 20h16L4 4z"/><path d="M4 16h4v4"/>' },
    arts:        { bg: '#FCE0D2', c: '#D9480F', icon: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3"/><circle cx="15.5" cy="9" r="1.3"/><circle cx="10" cy="16" r="1.3"/>' },
    gifts:       { bg: '#FBE7CB', c: '#A85B08', icon: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8a3 3 0 1 1 3-3c0 2-3 3-3 3zM12 8a3 3 0 1 0-3-3c0 2 3 3 3 3z"/>' },
    kids:        { bg: '#FFF0B8', c: '#9A6B00', icon: '<rect x="4" y="12" width="7" height="7" rx="1.5"/><rect x="13" y="12" width="7" height="7" rx="1.5"/><rect x="8.5" y="4" width="7" height="7" rx="1.5"/>' },
    paper:       { bg: '#DDF3E4', c: '#177245', icon: '<path d="M6 3h9l5 5v13H6z"/><path d="M15 3v5h5M9.5 13h6M9.5 17h6"/>' },
    boards:      { bg: '#E7F3D3', c: '#527A18', icon: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8 21h8M7 12l3-3 2.5 2.5L16 8"/>' },
    uniform:     { bg: '#CFF2EA', c: '#067A6B', icon: '<path d="M8 4 3 8l3 3 2-1.5V20h8V9.5L18 11l3-3-5-4a4 4 0 0 1-8 0z"/>' },
    printing:    { bg: '#FBDCDC', c: '#C0392B', icon: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 13h10v8H7z"/>' },
    selfprint:   { bg: '#F6DFF2', c: '#9C1C7A', icon: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 13h10v8H7zM9.5 17l2 2 3.5-3.5"/>' },
    all:         { bg: '#E1EAF7', c: '#142B4A', icon: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>' }
  };
  function catIcon(id) {
    var st = CAT_STYLE[id] || CAT_STYLE.all;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + st.icon + '</svg>';
  }

  var TYPE_LABEL = {
    ready: 'جاهز — دفع عند الاستلام',
    custom: 'مخصص — بمقدم',
    service: 'خدمة بالطلب'
  };
  var TYPE_LONG = {
    ready: 'منتج جاهز — الدفع عند الاستلام في مدينتك',
    custom: 'منتج مخصص — مقدم قبل التنفيذ يحدد عند تأكيد الطلب، ومعاينة واعتماد قبل التنفيذ',
    service: 'خدمة بالطلب — السعر والدفع يؤكدان معاك قبل التنفيذ'
  };

  /* صور فوتوغرافية حقيقية لكل منتج (assets/products) — المصادر في assets/ATTRIBUTION.md */
  var PRODUCT_IMG = {
    'p-notebooks': 'notebooks.webp', 'p-pens': 'pens.webp', 'p-colors': 'colored-pencils.webp', 'p-geometry': 'geometry-set.webp',
    'p-pencilcase': 'pencil-case.webp', 'p-files': 'document-folders.webp', 'p-desk': 'desk-supplies.webp', 'p-paper': 'drawing-paper.webp',
    'p-notes-print': 'printed-notes.webp', 'p-copy': 'photocopier.webp', 'p-binding': 'spiral-binding.webp', 'p-laminate': 'laminating.webp',
    'p-research': 'student-research.webp', 'p-board': 'teaching-aids.webp', 'p-mug': 'printed-mug.webp', 'p-tshirt': 'printed-tshirt.webp',
    'p-cap': 'printed-cap.webp', 'p-keychain': 'photo-keychain.webp', 'p-photo': 'photo-frame-wood.webp', 'p-namenote': 'personalized-notebook.webp',
    'p-giftbox': 'branded-gift-box.webp', 'p-promopens': 'promotional-pens.webp', 'p-promonote': 'branded-notebooks.webp', 'p-tote': 'printed-tote.webp',
    'p-event': 'gift-boxes-bulk.webp', 'p-shield': 'award-shield.webp', 'p-acrylic': 'acrylic-award.webp', 'p-trophy': 'trophy-cup.webp',
    'p-medal': 'medals.webp', 'p-sash': 'graduation-sash.webp', 'p-cert': 'certificate.webp', 'p-uniform': 'school-uniform.webp',
    'p-backpack': 'school-backpack.webp', 'p-trolley': 'trolley-school-bag.webp', 'p-bottle': 'lunch-box-bottle.webp', 'p-accessories': 'school-accessories.webp',
    'p-gamepad': 'game-controller.webp', 'p-headset': 'gaming-headset.webp', 'p-console': 'game-console.webp', 'p-psgames': 'game-discs.webp',
    'p-pscontroller': 'console-controller.webp', 'p-laptop': 'laptop.webp', 'p-laptopbag': 'laptop-bag.webp', 'p-earbuds': 'wireless-earbuds.webp',
    'p-charger': 'phone-charger.webp', 'p-phonecase': 'phone-case.webp', 'p-sp-docs': 'printer-documents.webp', 'p-sp-photos': 'photo-printing.webp',
    'p-sp-stickers': 'stickers-print.webp', 'p-sp-books': 'printed-books.webp', 'p-schoolkit': 'school-supplies-kit.webp', 'p-labels': 'name-labels.webp',
    'p-eduflash': 'flashcards.webp', 'p-mousekb': 'mouse-keyboard.webp', 'p-tablet': 'tablet-study.webp', 'p-yarn': 'crochet-yarn.webp',
    'p-beads': 'beads-box.webp', 'p-clay': 'modeling-clay.webp', 'p-puzzle': 'jigsaw-puzzle.webp', 'p-cube': 'puzzle-cube.webp',
    'p-model': 'school-model.webp', 'p-stapler': 'stapler.webp', 'p-organizer': 'desk-organizer.webp', 'p-stamp': 'custom-stamp.webp',
    'p-printerhome': 'home-printer.webp', 'p-calc': 'scientific-calculator.webp', 'p-flash': 'usb-flash.webp', 'p-deskmouse': 'desktop-accessories.webp',
    'p-rulers': 'rulers.webp', 'p-compass': 'compass.webp', 'p-drawboard': 'drawing-board.webp', 'p-acrylicpaint': 'acrylic-paints.webp',
    'p-brushes': 'paint-brushes.webp', 'p-canvas': 'canvas-board.webp', 'p-calligraphy': 'calligraphy-pens.webp', 'p-giftwrap': 'gift-wrapping.webp',
    'p-blocks': 'building-blocks.webp', 'p-coloringbook': 'coloring-book.webp', 'p-storybook': 'children-storybooks.webp', 'p-safecolors': 'crayons-kids.webp',
    'p-spiralnote': 'spiral-notebook.webp', 'p-agenda': 'agenda.webp', 'p-paperream': 'paper-ream.webp', 'p-envelopes': 'envelopes.webp',
    'p-whiteboard': 'whiteboard.webp', 'p-magnetboard': 'magnetic-board.webp', 'p-easel': 'easel.webp', 'p-boardmarkers': 'whiteboard-markers.webp',
    'p-flyer': 'flyers.webp'
  };

  /* ================= رسوم منتجات أصلية (flat موحد) ================= */
  function art(kind, c1, c2) {
    var P = {
      notebook: '<rect x="62" y="22" width="76" height="106" rx="8" fill="' + c1 + '"/><rect x="62" y="22" width="16" height="106" rx="8" fill="rgba(0,0,0,.18)"/><rect x="88" y="42" width="38" height="26" rx="4" fill="#fff"/><path d="M94 51h26M94 59h18" stroke="' + c1 + '" stroke-width="4" stroke-linecap="round"/><path d="M88 84h38M88 96h38M88 108h24" stroke="rgba(255,255,255,.75)" stroke-width="4" stroke-linecap="round"/><path d="M138 22v106" stroke="' + c2 + '" stroke-width="5"/>',
      pens: '<g transform="rotate(-14 100 80)"><rect x="58" y="26" width="13" height="86" rx="6" fill="' + c1 + '"/><path d="M58 112h13l-6.5 16z" fill="#F3D9B0"/><path d="M62 122h5l-2.5 6z" fill="#333"/></g><g transform="rotate(2 100 80)"><rect x="94" y="20" width="13" height="92" rx="6" fill="' + c2 + '"/><rect x="94" y="20" width="13" height="16" rx="6" fill="rgba(0,0,0,.2)"/><path d="M94 112h13l-6.5 16z" fill="#fff"/><circle cx="100.5" cy="124" r="3" fill="#333"/></g><g transform="rotate(16 100 80)"><rect x="128" y="28" width="13" height="84" rx="6" fill="#FFD500"/><path d="M128 112h13l-6.5 16z" fill="#F3D9B0"/><path d="M132 122h5l-2.5 6z" fill="#333"/></g>',
      colors: '<rect x="52" y="66" width="96" height="62" rx="8" fill="' + c1 + '"/><rect x="52" y="66" width="96" height="18" rx="8" fill="rgba(0,0,0,.18)"/><circle cx="100" cy="106" r="13" fill="#fff"/><path d="M100 97l3 6 6 1-4.5 4 1 6.5L100 111l-5.5 3.5 1-6.5L91 104l6-1z" fill="' + c2 + '"/><g><rect x="60" y="26" width="11" height="46" rx="5" fill="#F16B70"/><rect x="78" y="18" width="11" height="54" rx="5" fill="#FFD500"/><rect x="96" y="24" width="11" height="48" rx="5" fill="#12AFA5"/><rect x="114" y="16" width="11" height="56" rx="5" fill="#0174E9"/><rect x="132" y="28" width="11" height="44" rx="5" fill="#7C4DBE"/></g>',
      geometry: '<rect x="44" y="40" width="112" height="72" rx="10" fill="' + c1 + '"/><rect x="44" y="40" width="112" height="20" rx="10" fill="rgba(0,0,0,.18)"/><path d="M66 96 96 62l30 34z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M82 96l14-17 14 17z" fill="' + c2 + '"/><circle cx="132" cy="92" r="11" fill="none" stroke="#fff" stroke-width="5"/><path d="M58 52h84" stroke="rgba(255,255,255,.6)" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 8"/>',
      pencilcase: '<rect x="40" y="52" width="120" height="62" rx="26" fill="' + c1 + '"/><path d="M48 72h104" stroke="rgba(0,0,0,.25)" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 7"/><rect x="138" y="64" width="18" height="14" rx="5" fill="' + c2 + '"/><circle cx="82" cy="96" r="12" fill="#fff"/><path d="M82 88l2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z" fill="' + c1 + '"/><path d="M108 90h34M108 102h26" stroke="rgba(255,255,255,.8)" stroke-width="5" stroke-linecap="round"/>',
      files: '<rect x="58" y="30" width="72" height="98" rx="7" fill="' + c2 + '" transform="rotate(-7 94 79)"/><rect x="70" y="26" width="72" height="98" rx="7" fill="' + c1 + '" transform="rotate(4 106 75)"/><rect x="84" y="44" width="42" height="20" rx="4" fill="#fff" transform="rotate(4 105 54)"/><path d="M92 54h28" stroke="' + c1 + '" stroke-width="4" stroke-linecap="round"/><path d="M88 84h40M88 97h40M88 110h26" stroke="rgba(255,255,255,.8)" stroke-width="4" stroke-linecap="round"/>',
      deskset: '<rect x="52" y="86" width="96" height="42" rx="9" fill="' + c1 + '"/><rect x="52" y="86" width="96" height="15" rx="7" fill="rgba(255,255,255,.16)"/><circle cx="74" cy="108" r="7" fill="' + c2 + '"/><path d="M96 108h38" stroke="rgba(255,255,255,.75)" stroke-width="5" stroke-linecap="round"/><g transform="rotate(-12 84 60)"><rect x="76" y="24" width="16" height="58" rx="7" fill="#F16B70"/><rect x="76" y="24" width="16" height="14" rx="7" fill="rgba(0,0,0,.2)"/></g><g transform="rotate(10 118 60)"><rect x="110" y="22" width="16" height="60" rx="7" fill="#12AFA5"/><rect x="110" y="22" width="16" height="14" rx="7" fill="rgba(0,0,0,.2)"/></g>',
      paperstack: '<rect x="56" y="44" width="88" height="80" rx="6" fill="#fff" transform="rotate(-6 100 84)"/><rect x="56" y="40" width="88" height="80" rx="6" fill="' + c2 + '" transform="rotate(3 100 80)"/><rect x="56" y="36" width="88" height="80" rx="6" fill="#fff"/><circle cx="84" cy="62" r="11" fill="' + c1 + '"/><path d="M62 104l22-24 16 15 14-12 24 21z" fill="' + c2 + '"/><path d="M66 48h34" stroke="#D7E3E8" stroke-width="5" stroke-linecap="round"/>',
      docstack: '<rect x="60" y="34" width="80" height="96" rx="6" fill="#fff" transform="rotate(-5 100 82)"/><rect x="60" y="30" width="80" height="96" rx="6" fill="#fff"/><rect x="60" y="30" width="80" height="24" rx="6" fill="' + c1 + '"/><path d="M72 42h40" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M72 68h56M72 81h56M72 94h56M72 107h34" stroke="#C9D8DE" stroke-width="5" stroke-linecap="round"/><circle cx="128" cy="112" r="14" fill="' + c2 + '"/><path d="m122 112 4.5 4.5L135 108" stroke="#5A4300" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
      copier: '<rect x="46" y="58" width="108" height="52" rx="10" fill="' + c1 + '"/><rect x="46" y="58" width="108" height="18" rx="9" fill="rgba(0,0,0,.2)"/><rect x="70" y="26" width="60" height="40" rx="4" fill="#fff"/><path d="M80 38h40M80 48h28" stroke="#C9D8DE" stroke-width="4" stroke-linecap="round"/><rect x="66" y="92" width="68" height="34" rx="4" fill="#fff"/><path d="M76 103h48M76 113h34" stroke="' + c2 + '" stroke-width="4" stroke-linecap="round"/><circle cx="140" cy="67" r="5" fill="' + c2 + '"/>',
      binding: '<rect x="66" y="24" width="78" height="104" rx="7" fill="#fff"/><rect x="66" y="24" width="78" height="26" rx="7" fill="' + c1 + '"/><path d="M84 37h42" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M84 66h44M84 79h44M84 92h30" stroke="#C9D8DE" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="' + c2 + '" stroke-width="5"><path d="M56 36h16M56 52h16M56 68h16M56 84h16M56 100h16M56 116h16"/></g>',
      laminate: '<rect x="58" y="26" width="84" height="100" rx="10" fill="' + c1 + '" opacity=".28"/><rect x="66" y="34" width="68" height="84" rx="6" fill="#fff"/><circle cx="100" cy="64" r="15" fill="' + c2 + '"/><path d="M100 55l3 6 6.5 1-4.7 4.5 1.1 6.5L100 70l-5.9 3 1.1-6.5L90.5 62l6.5-1z" fill="#fff"/><path d="M80 94h40M86 105h28" stroke="#C9D8DE" stroke-width="5" stroke-linecap="round"/><path d="M66 44 118 34" stroke="rgba(255,255,255,.85)" stroke-width="7" stroke-linecap="round"/>',
      research: '<rect x="58" y="28" width="84" height="100" rx="7" fill="' + c1 + '"/><rect x="58" y="28" width="84" height="34" rx="7" fill="rgba(0,0,0,.16)"/><circle cx="100" cy="45" r="11" fill="#fff"/><path d="M94 45h12M100 39v12" stroke="' + c1 + '" stroke-width="4" stroke-linecap="round"/><path d="M74 80h52M74 93h52M74 106h34" stroke="rgba(255,255,255,.85)" stroke-width="5" stroke-linecap="round"/><path d="M126 28v30l-8-6-8 6V28z" fill="' + c2 + '"/>',
      board: '<rect x="40" y="30" width="120" height="76" rx="8" fill="' + c1 + '"/><rect x="48" y="38" width="104" height="60" rx="5" fill="#F4FBF8"/><circle cx="76" cy="58" r="10" fill="' + c2 + '"/><path d="M56 90l24-20 15 12 13-10 28 18z" fill="' + c1 + '" opacity=".75"/><path d="M98 52h42M98 64h32" stroke="#B9D2D8" stroke-width="5" stroke-linecap="round"/><path d="M66 106l-8 24M134 106l8 24M100 106v22" stroke="#8A6D3B" stroke-width="6" stroke-linecap="round"/>',
      mug: '<path d="M58 48h72v52a24 24 0 0 1-24 24H82a24 24 0 0 1-24-24z" fill="' + c1 + '"/><path d="M130 60h8a17 17 0 0 1 0 34h-10" fill="none" stroke="' + c1 + '" stroke-width="11"/><circle cx="94" cy="84" r="19" fill="#fff"/><path d="M94 72l3.8 7.6 8.4 1.2-6.1 5.9 1.5 8.3L94 91l-7.6 4 1.5-8.3-6.1-5.9 8.4-1.2z" fill="' + c2 + '"/><path d="M78 34c0-6 6-6 6-12M102 34c0-6 6-6 6-12" stroke="#B9D2D8" stroke-width="5" fill="none" stroke-linecap="round"/>',
      tshirt: '<path d="M76 30 44 48l14 24 14-8v62h56V64l14 8 14-24-32-18a24 24 0 0 1-48 0z" fill="' + c1 + '"/><path d="M76 30a24 24 0 0 0 48 0" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="6"/><circle cx="100" cy="88" r="20" fill="#fff"/><path d="M100 76l3.8 7.6 8.4 1.2-6.1 5.9 1.5 8.3L100 95l-7.6 4 1.5-8.3-6.1-5.9 8.4-1.2z" fill="' + c2 + '"/>',
      cap: '<path d="M48 92a52 40 0 0 1 104 0z" fill="' + c1 + '"/><path d="M100 52v40M72 60c6 10 8 20 8 32M128 60c-6 10-8 20-8 32" stroke="rgba(0,0,0,.16)" stroke-width="5" fill="none"/><ellipse cx="100" cy="98" rx="72" ry="13" fill="' + c2 + '"/><circle cx="100" cy="50" r="7" fill="' + c2 + '"/><rect x="84" y="72" width="32" height="16" rx="4" fill="#fff"/><path d="M90 80h20" stroke="' + c1 + '" stroke-width="4" stroke-linecap="round"/>',
      keychain: '<circle cx="100" cy="38" r="17" fill="none" stroke="#9FB3BC" stroke-width="7"/><rect x="66" y="56" width="68" height="68" rx="16" fill="' + c1 + '"/><circle cx="100" cy="88" r="19" fill="#fff"/><circle cx="93" cy="82" r="4" fill="#333"/><circle cx="107" cy="82" r="4" fill="#333"/><path d="M90 95a12 12 0 0 0 20 0" fill="none" stroke="#333" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="64" r="5" fill="' + c2 + '"/>',
      photoframe: '<rect x="52" y="26" width="96" height="100" rx="8" fill="' + c1 + '"/><rect x="62" y="36" width="76" height="80" rx="5" fill="#EAF6FF"/><circle cx="86" cy="58" r="10" fill="' + c2 + '"/><path d="M62 108l26-28 17 16 13-11 20 23z" fill="#0E7C61"/><path d="M62 116h76" stroke="rgba(0,0,0,.12)" stroke-width="5"/>',
      namenote: '<rect x="62" y="22" width="76" height="106" rx="9" fill="' + c1 + '"/><path d="M62 34h76M62 116h76" stroke="rgba(255,255,255,.5)" stroke-width="4"/><circle cx="100" cy="66" r="20" fill="#fff"/><path d="M100 54l3.8 7.6 8.4 1.2-6.1 5.9 1.5 8.3L100 73l-7.6 4 1.5-8.3-6.1-5.9 8.4-1.2z" fill="' + c2 + '"/><rect x="78" y="94" width="44" height="15" rx="7" fill="#fff"/><path d="M86 101.5h28" stroke="' + c1 + '" stroke-width="4" stroke-linecap="round"/><path d="M138 22v106" stroke="' + c2 + '" stroke-width="5"/>',
      giftbox: '<rect x="50" y="62" width="100" height="66" rx="8" fill="' + c1 + '"/><rect x="42" y="44" width="116" height="24" rx="8" fill="' + c1 + '"/><rect x="42" y="44" width="116" height="24" rx="8" fill="rgba(0,0,0,.14)"/><rect x="92" y="44" width="16" height="84" fill="' + c2 + '"/><path d="M100 44c-18 2-30-6-28-18 2-11 20-9 28 18zm0 0c18 2 30-6 28-18-2-11-20-9-28 18z" fill="' + c2 + '"/>',
      promopens: '<g transform="rotate(-16 84 82)"><rect x="76" y="24" width="15" height="92" rx="7" fill="' + c1 + '"/><rect x="76" y="58" width="15" height="24" fill="#fff"/><path d="M76 116h15l-7.5 15z" fill="#D9E6EC"/></g><g transform="rotate(8 122 82)"><rect x="114" y="20" width="15" height="96" rx="7" fill="' + c2 + '"/><rect x="114" y="56" width="15" height="24" fill="#fff"/><path d="M114 116h15l-7.5 15z" fill="#D9E6EC"/></g>',
      promonote: '<rect x="60" y="24" width="80" height="104" rx="9" fill="' + c1 + '"/><rect x="60" y="24" width="18" height="104" rx="9" fill="rgba(0,0,0,.18)"/><circle cx="108" cy="62" r="17" fill="#fff"/><path d="M108 52l3.2 6.4 7 .9-5.1 4.9 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-4.9 7-.9z" fill="' + c2 + '"/><path d="M90 96h36M96 108h24" stroke="rgba(255,255,255,.85)" stroke-width="5" stroke-linecap="round"/>',
      tote: '<path d="M58 52h84l7 76H51z" fill="' + c1 + '"/><path d="M78 52V42a22 22 0 0 1 44 0v10" fill="none" stroke="' + c1 + '" stroke-width="9"/><circle cx="100" cy="90" r="20" fill="#fff"/><path d="M100 78l3.8 7.6 8.4 1.2-6.1 5.9 1.5 8.3L100 97l-7.6 4 1.5-8.3-6.1-5.9 8.4-1.2z" fill="' + c2 + '"/>',
      eventgifts: '<rect x="36" y="74" width="58" height="50" rx="7" fill="' + c1 + '"/><rect x="30" y="60" width="70" height="18" rx="7" fill="' + c1 + '"/><rect x="59" y="60" width="12" height="64" fill="' + c2 + '"/><rect x="106" y="58" width="58" height="66" rx="7" fill="' + c2 + '"/><rect x="100" y="44" width="70" height="18" rx="7" fill="' + c2 + '"/><rect x="129" y="44" width="12" height="80" fill="' + c1 + '"/><circle cx="65" cy="52" r="8" fill="none" stroke="' + c2 + '" stroke-width="5"/><circle cx="135" cy="36" r="8" fill="none" stroke="' + c1 + '" stroke-width="5"/>',
      shield: '<path d="M100 18l44 13v42c0 30-19 47-44 57-25-10-44-27-44-57V31z" fill="' + c1 + '"/><path d="M100 28l34 10v35c0 24-15 38-34 46-19-8-34-22-34-46V38z" fill="' + c2 + '"/><path d="M100 50l6.5 13 14.5 2-10.5 10 2.5 14.5L100 83l-13 6.5L89.5 75 79 65l14.5-2z" fill="#FFD500"/><rect x="70" y="128" width="60" height="9" rx="4" fill="#8A6D3B"/>',
      acrylic: '<path d="M64 24h72v72l-36 22-36-22z" fill="' + c1 + '" opacity=".35"/><path d="M64 24h72v72l-36 22-36-22z" fill="none" stroke="' + c1 + '" stroke-width="5" stroke-linejoin="round"/><circle cx="100" cy="64" r="19" fill="#fff"/><path d="M100 52l3.8 7.6 8.4 1.2-6.1 5.9 1.5 8.3L100 71l-7.6 4 1.5-8.3-6.1-5.9 8.4-1.2z" fill="' + c2 + '"/><rect x="66" y="122" width="68" height="10" rx="5" fill="#0F2A44"/>',
      trophy: '<path d="M66 26h68v34a34 34 0 0 1-68 0z" fill="' + c1 + '"/><path d="M66 34H48a18 18 0 0 0 20 24M134 34h18a18 18 0 0 1-20 24" fill="none" stroke="' + c1 + '" stroke-width="10"/><path d="M100 52l4.6 9.2 10.2 1.4-7.4 7.1 1.8 10.1L100 75l-9.2 4.8 1.8-10.1-7.4-7.1 10.2-1.4z" fill="#fff"/><rect x="92" y="92" width="16" height="20" fill="' + c2 + '"/><rect x="72" y="112" width="56" height="14" rx="5" fill="#0F2A44"/>',
      medal: '<path d="M78 16h18l8 44H88z" fill="' + c2 + '"/><path d="M122 16h-18l-8 44h16z" fill="' + c1 + '"/><circle cx="100" cy="94" r="34" fill="' + c1 + '"/><circle cx="100" cy="94" r="25" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="4"/><path d="M100 78l5 10 11 1.6-8 7.7 1.9 11L100 103l-9.9 5.3L92 97.3l-8-7.7L95 88z" fill="#fff"/>',
      sash: '<path d="M64 16h34l44 92-30 14z" fill="' + c1 + '"/><path d="M64 16h34l6 13H70zM112 122l30-14 5 10-30 15z" fill="' + c2 + '"/><circle cx="104" cy="76" r="17" fill="#fff"/><path d="M104 65l3.4 6.8 7.6 1.1-5.5 5.3 1.3 7.5-6.8-3.6-6.8 3.6 1.3-7.5-5.5-5.3 7.6-1.1z" fill="' + c1 + '"/><path d="M84 40l34 70" stroke="rgba(255,255,255,.55)" stroke-width="5" stroke-linecap="round"/>',
      certificate: '<rect x="42" y="34" width="116" height="84" rx="8" fill="#fff"/><rect x="42" y="34" width="116" height="84" rx="8" fill="none" stroke="' + c2 + '" stroke-width="5"/><rect x="52" y="44" width="96" height="64" rx="5" fill="none" stroke="' + c1 + '" stroke-width="2.5"/><path d="M72 62h56M82 76h36" stroke="#B9D2D8" stroke-width="5" stroke-linecap="round"/><circle cx="128" cy="94" r="13" fill="' + c2 + '"/><path d="M122 104l-4 18 10-6 10 6-4-18" fill="' + c1 + '"/><path d="M62 96h34" stroke="#8A6D3B" stroke-width="4" stroke-linecap="round"/>',
      uniform: '<path d="M76 28 44 46l14 24 14-8v64h56V62l14 8 14-24-32-18a24 24 0 0 1-48 0z" fill="' + c1 + '"/><path d="M76 28a24 24 0 0 0 48 0l-8 14H84z" fill="#fff"/><path d="M100 42v84" stroke="rgba(0,0,0,.16)" stroke-width="5"/><circle cx="100" cy="60" r="4" fill="' + c2 + '"/><circle cx="100" cy="78" r="4" fill="' + c2 + '"/><circle cx="100" cy="96" r="4" fill="' + c2 + '"/><rect x="80" y="104" width="40" height="9" rx="4" fill="' + c2 + '"/>',
      backpack: '<path d="M76 40a24 18 0 0 1 48 0" fill="none" stroke="' + c1 + '" stroke-width="10"/><rect x="54" y="38" width="92" height="92" rx="26" fill="' + c1 + '"/><rect x="54" y="38" width="92" height="34" rx="17" fill="rgba(0,0,0,.14)"/><rect x="74" y="84" width="52" height="36" rx="13" fill="' + c2 + '"/><path d="M74 96h52" stroke="rgba(0,0,0,.2)" stroke-width="5"/><circle cx="100" cy="58" r="10" fill="#fff"/><path d="M100 51l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="' + c1 + '"/><path d="M54 66H42v44h12M146 66h12v44h-12" fill="' + c2 + '"/>',
      trolley: '<path d="M84 14v30M116 14v30M84 14h32" stroke="#9FB3BC" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="56" y="42" width="88" height="78" rx="22" fill="' + c1 + '"/><rect x="74" y="80" width="52" height="32" rx="12" fill="' + c2 + '"/><circle cx="100" cy="62" r="10" fill="#fff"/><path d="M100 55l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="' + c1 + '"/><circle cx="72" cy="130" r="10" fill="#0F2A44"/><circle cx="128" cy="130" r="10" fill="#0F2A44"/><circle cx="72" cy="130" r="4" fill="#fff"/><circle cx="128" cy="130" r="4" fill="#fff"/>',
      bottle: '<rect x="58" y="42" width="34" height="84" rx="13" fill="' + c1 + '"/><rect x="66" y="28" width="18" height="18" rx="5" fill="' + c2 + '"/><path d="M58 70h34" stroke="rgba(255,255,255,.7)" stroke-width="6"/><circle cx="75" cy="96" r="10" fill="#fff"/><path d="M75 89l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="' + c1 + '"/><rect x="102" y="76" width="56" height="50" rx="12" fill="' + c2 + '"/><path d="M102 92h56" stroke="rgba(0,0,0,.16)" stroke-width="6"/><rect x="122" y="86" width="16" height="12" rx="4" fill="#fff"/>',
      accessories: '<path d="M44 74a44 34 0 0 1 88 0z" fill="' + c1 + '"/><ellipse cx="88" cy="79" rx="62" ry="11" fill="' + c2 + '"/><circle cx="88" cy="42" r="6" fill="' + c2 + '"/><path d="M118 92h20v38a10 10 0 0 1-20 0z" fill="#fff"/><path d="M118 104h20M118 116h20" stroke="' + c1 + '" stroke-width="6"/><path d="M140 92h18v32a9 9 0 0 1-18 0z" fill="#fff"/><path d="M140 103h18" stroke="' + c2 + '" stroke-width="6"/>',
      gamepad: '<path d="M62 52h76a30 30 0 0 1 28 40l-6 22a16 16 0 0 1-27 7l-9-11H76l-9 11a16 16 0 0 1-27-7l-6-22a30 30 0 0 1 28-40z" fill="' + c1 + '"/><path d="M62 74v22M51 85h22" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="132" cy="76" r="7" fill="' + c2 + '"/><circle cx="148" cy="90" r="7" fill="#F16B70"/><circle cx="116" cy="90" r="7" fill="#12AFA5"/><circle cx="132" cy="104" r="7" fill="#0174E9"/><circle cx="88" cy="98" r="9" fill="rgba(0,0,0,.3)"/><circle cx="112" cy="98" r="9" fill="rgba(0,0,0,.3)"/>',
      headset: '<path d="M56 104V82a44 44 0 0 1 88 0v22" fill="none" stroke="' + c1 + '" stroke-width="13"/><rect x="42" y="88" width="30" height="46" rx="14" fill="' + c1 + '"/><rect x="128" y="88" width="30" height="46" rx="14" fill="' + c1 + '"/><rect x="50" y="98" width="14" height="26" rx="7" fill="' + c2 + '"/><rect x="136" y="98" width="14" height="26" rx="7" fill="' + c2 + '"/><path d="M143 134c0 12-14 16-30 16" fill="none" stroke="' + c1 + '" stroke-width="8" stroke-linecap="round"/><circle cx="108" cy="150" r="7" fill="' + c2 + '"/>',
      console: '<path d="M78 18c8 10 8 104 0 114h16c6-8 6-106 0-114z" fill="' + c1 + '"/><path d="M122 18c-8 10-8 104 0 114h-16c-6-8-6-106 0-114z" fill="#fff"/><rect x="94" y="18" width="12" height="114" fill="' + c2 + '"/><circle cx="100" cy="52" r="6" fill="' + c2 + '"/><rect x="64" y="130" width="72" height="9" rx="4" fill="#0F2A44"/><circle cx="150" cy="46" r="4" fill="' + c2 + '"/><circle cx="162" cy="62" r="4" fill="#F16B70"/>',
      disc: '<circle cx="88" cy="76" r="52" fill="' + c1 + '"/><circle cx="88" cy="76" r="34" fill="rgba(255,255,255,.35)"/><circle cx="88" cy="76" r="15" fill="#fff"/><circle cx="88" cy="76" r="6" fill="' + c1 + '"/><path d="M52 44a52 52 0 0 1 30-18" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><rect x="126" y="52" width="42" height="66" rx="8" fill="' + c2 + '"/><circle cx="147" cy="76" r="13" fill="#fff"/><path d="M147 68l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z" fill="' + c2 + '"/><path d="M136 102h22" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
      pscontroller: '<path d="M66 58h68a26 26 0 0 1 24 34l-5 20a14 14 0 0 1-24 6l-8-10H79l-8 10a14 14 0 0 1-24-6l-5-20a26 26 0 0 1 24-34z" fill="#fff"/><path d="M66 58h68a26 26 0 0 1 24 34l-5 20a14 14 0 0 1-24 6l-8-10H79l-8 10a14 14 0 0 1-24-6l-5-20a26 26 0 0 1 24-34z" fill="none" stroke="' + c1 + '" stroke-width="5"/><rect x="86" y="66" width="28" height="18" rx="5" fill="' + c1 + '"/><path d="M62 80v18M53 89h18" stroke="' + c1 + '" stroke-width="7" stroke-linecap="round"/><circle cx="130" cy="82" r="6" fill="' + c2 + '"/><circle cx="144" cy="94" r="6" fill="#F16B70"/><circle cx="116" cy="94" r="6" fill="#12AFA5"/><circle cx="130" cy="106" r="6" fill="#0174E9"/>',
      laptop: '<rect x="52" y="34" width="96" height="68" rx="8" fill="' + c1 + '"/><rect x="60" y="42" width="80" height="52" rx="5" fill="#EAF6FF"/><circle cx="100" cy="62" r="12" fill="' + c2 + '"/><path d="M100 55l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="#fff"/><path d="M76 86h48" stroke="#B9D2D8" stroke-width="5" stroke-linecap="round"/><path d="M42 106h116l8 16H34z" fill="#0F2A44"/><rect x="88" y="109" width="24" height="6" rx="3" fill="rgba(255,255,255,.5)"/>',
      laptopbag: '<rect x="48" y="44" width="104" height="84" rx="16" fill="' + c1 + '"/><path d="M78 44v-8a22 14 0 0 1 44 0v8" fill="none" stroke="' + c1 + '" stroke-width="9"/><rect x="48" y="76" width="104" height="12" fill="rgba(0,0,0,.16)"/><rect x="76" y="94" width="48" height="24" rx="9" fill="' + c2 + '"/><circle cx="100" cy="106" r="7" fill="#fff"/><path d="M62 60h76" stroke="rgba(255,255,255,.65)" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 8"/>',
      earbuds: '<rect x="58" y="66" width="84" height="62" rx="20" fill="' + c1 + '"/><path d="M58 92h84" stroke="rgba(0,0,0,.16)" stroke-width="6"/><circle cx="100" cy="110" r="7" fill="' + c2 + '"/><path d="M76 66V44a13 13 0 1 1 13 13" fill="none" stroke="' + c1 + '" stroke-width="11" stroke-linecap="round"/><circle cx="76" cy="40" r="13" fill="' + c1 + '"/><path d="M124 66V44a13 13 0 1 0-13 13" fill="none" stroke="' + c2 + '" stroke-width="11" stroke-linecap="round"/><circle cx="124" cy="40" r="13" fill="' + c2 + '"/>',
      charger: '<rect x="52" y="52" width="52" height="52" rx="14" fill="' + c1 + '"/><path d="M66 52V34M90 52V34" stroke="#9FB3BC" stroke-width="8" stroke-linecap="round"/><path d="M78 66l-10 18h12l-8 16 22-24H82l8-10z" fill="' + c2 + '"/><path d="M104 92c26 4 34 18 30 34" fill="none" stroke="' + c1 + '" stroke-width="8" stroke-linecap="round"/><rect x="124" y="122" width="24" height="15" rx="6" fill="#0F2A44" transform="rotate(18 136 130)"/>',
      phonecase: '<rect x="70" y="18" width="60" height="114" rx="16" fill="' + c1 + '"/><rect x="78" y="30" width="44" height="90" rx="10" fill="rgba(255,255,255,.22)"/><rect x="80" y="28" width="26" height="26" rx="8" fill="rgba(0,0,0,.25)"/><circle cx="88" cy="36" r="5" fill="#fff"/><circle cx="98" cy="36" r="5" fill="#fff"/><circle cx="88" cy="46" r="5" fill="#fff"/><circle cx="100" cy="92" r="14" fill="#fff"/><path d="M100 83l2.8 5.6 6.2.9-4.5 4.4 1.1 6.1-5.6-2.9-5.6 2.9 1.1-6.1-4.5-4.4 6.2-.9z" fill="' + c2 + '"/>',
      printer: '<rect x="66" y="22" width="68" height="44" rx="5" fill="#fff"/><path d="M78 36h44M78 47h30" stroke="#C9D8DE" stroke-width="5" stroke-linecap="round"/><rect x="42" y="58" width="116" height="48" rx="12" fill="' + c1 + '"/><rect x="42" y="58" width="116" height="17" rx="8" fill="rgba(0,0,0,.18)"/><circle cx="142" cy="66" r="5" fill="' + c2 + '"/><rect x="64" y="92" width="72" height="42" rx="5" fill="#fff"/><path d="M76 105h48M76 116h34" stroke="' + c1 + '" stroke-width="5" stroke-linecap="round"/>',
      photoprint: '<rect x="50" y="30" width="72" height="88" rx="7" fill="#fff" transform="rotate(-6 86 74)"/><rect x="78" y="26" width="72" height="88" rx="7" fill="#fff" transform="rotate(5 114 70)"/><rect x="88" y="36" width="52" height="52" fill="#EAF6FF" transform="rotate(5 114 62)"/><circle cx="104" cy="52" r="8" fill="' + c2 + '"/><path d="M88 84l18-18 12 11 9-8 13 15z" fill="' + c1 + '"/><path d="M96 102h36" stroke="#C9D8DE" stroke-width="5" stroke-linecap="round"/>',
      stickers: '<circle cx="78" cy="66" r="36" fill="' + c1 + '"/><path d="M78 46l6.2 12.4 13.8 2-10 9.7 2.4 13.6L78 77.2l-12.4 6.5L68 70.1l-10-9.7 13.8-2z" fill="#fff"/><rect x="104" y="78" width="58" height="42" rx="12" fill="' + c2 + '" transform="rotate(8 133 99)"/><path d="M118 99h30" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M52 118h44" stroke="' + c1 + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 10"/>',
      bookprint: '<path d="M100 34c-14-9-30-10-44-5v86c14-5 30-4 44 5 14-9 30-10 44-5V29c-14-5-30-4-44 5z" fill="' + c1 + '"/><path d="M100 34v86" stroke="' + c2 + '" stroke-width="5"/><path d="M66 48c8-2 16-1 24 3M66 64c8-2 16-1 24 3M66 80c8-2 16-1 24 3M110 51c8-4 16-5 24-3M110 67c8-4 16-5 24-3M110 83c8-4 16-5 24-3" stroke="rgba(255,255,255,.8)" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 126h88" stroke="#8A6D3B" stroke-width="7" stroke-linecap="round"/>',
      yarn: '<circle cx="86" cy="86" r="42" fill="' + c1 + '"/><path d="M52 66c24 14 46 14 68 0M48 90c26 14 50 14 76 0M60 48c16 26 36 44 60 54M112 48c-14 28-34 46-56 56" stroke="rgba(255,255,255,.65)" stroke-width="5" fill="none"/><path d="M124 52 162 20M134 66l34-30" stroke="' + c2 + '" stroke-width="7" stroke-linecap="round"/><circle cx="164" cy="18" r="6" fill="' + c2 + '"/>',
      beads: '<circle cx="62" cy="52" r="14" fill="' + c1 + '"/><circle cx="92" cy="40" r="12" fill="' + c2 + '"/><circle cx="120" cy="50" r="14" fill="#12AFA5"/><circle cx="140" cy="78" r="12" fill="#FFD500"/><circle cx="126" cy="108" r="14" fill="' + c1 + '"/><circle cx="94" cy="118" r="12" fill="#F16B70"/><circle cx="64" cy="106" r="14" fill="#0174E9"/><circle cx="50" cy="80" r="11" fill="' + c2 + '"/><path d="M62 52c30-16 62-8 78 26 12 28-6 52-46 40C62 108 40 84 50 80" fill="none" stroke="rgba(15,42,68,.35)" stroke-width="3" stroke-dasharray="2 7"/>',
      clay: '<ellipse cx="72" cy="104" rx="36" ry="24" fill="' + c1 + '"/><ellipse cx="126" cy="96" rx="34" ry="28" fill="' + c2 + '"/><circle cx="100" cy="64" r="26" fill="#FFD500"/><circle cx="92" cy="56" r="6" fill="#fff"/><circle cx="108" cy="56" r="6" fill="#fff"/><circle cx="92" cy="57" r="3" fill="#333"/><circle cx="108" cy="57" r="3" fill="#333"/><path d="M90 72a12 12 0 0 0 20 0" stroke="#333" stroke-width="4" fill="none" stroke-linecap="round"/>',
      puzzle: '<path d="M58 44h34v-8a12 12 0 1 1 24 0v8h26v34h-8a12 12 0 1 0 0 24h8v24H58z" fill="' + c1 + '"/><path d="M58 78h34M92 44v82M92 78h50" stroke="rgba(255,255,255,.7)" stroke-width="5"/><circle cx="75" cy="61" r="8" fill="' + c2 + '"/><path d="M108 108l10-14 10 14z" fill="#fff"/>',
      cube: '<rect x="58" y="34" width="84" height="84" rx="14" fill="' + c1 + '"/><path d="M86 34v84M114 34v84M58 62h84M58 90h84" stroke="#fff" stroke-width="6"/><rect x="62" y="38" width="20" height="20" fill="#FFD500"/><rect x="90" y="66" width="20" height="20" fill="#12AFA5"/><rect x="118" y="94" width="20" height="20" fill="' + c2 + '"/><rect x="118" y="38" width="20" height="20" fill="#fff"/>',
      stapler: '<path d="M44 92c30-26 66-34 104-26l-4 20c-34-6-62 0-88 18z" fill="' + c1 + '"/><rect x="42" y="104" width="112" height="16" rx="8" fill="#0F2A44"/><circle cx="58" cy="98" r="8" fill="' + c2 + '"/><path d="M120 62l26-22" stroke="' + c2 + '" stroke-width="9" stroke-linecap="round"/>',
      organizer: '<rect x="52" y="62" width="96" height="66" rx="10" fill="' + c1 + '"/><path d="M52 88h96M100 88v40" stroke="rgba(255,255,255,.7)" stroke-width="5"/><rect x="64" y="98" width="24" height="8" rx="4" fill="' + c2 + '"/><rect x="112" y="98" width="24" height="8" rx="4" fill="' + c2 + '"/><rect x="66" y="26" width="11" height="42" rx="5" fill="#F16B70" transform="rotate(-10 71 47)"/><rect x="92" y="20" width="11" height="48" rx="5" fill="#FFD500"/><rect x="118" y="28" width="11" height="40" rx="5" fill="#12AFA5" transform="rotate(10 123 48)"/>',
      stamp: '<rect x="82" y="22" width="36" height="30" rx="14" fill="' + c1 + '"/><rect x="92" y="50" width="16" height="22" fill="#8A6D3B"/><rect x="56" y="72" width="88" height="26" rx="8" fill="' + c1 + '"/><rect x="48" y="102" width="104" height="24" rx="6" fill="#fff"/><circle cx="100" cy="114" r="8" fill="' + c2 + '"/><path d="M66 114h18M116 114h18" stroke="' + c2 + '" stroke-width="4" stroke-linecap="round"/>',
      calculator: '<rect x="64" y="20" width="72" height="110" rx="12" fill="' + c1 + '"/><rect x="76" y="32" width="48" height="24" rx="5" fill="#DFF5EE"/><path d="M84 48h26" stroke="' + c2 + '" stroke-width="5" stroke-linecap="round"/><g fill="#fff"><circle cx="82" cy="72" r="6"/><circle cx="100" cy="72" r="6"/><circle cx="118" cy="72" r="6"/><circle cx="82" cy="92" r="6"/><circle cx="100" cy="92" r="6"/><circle cx="82" cy="112" r="6"/><circle cx="100" cy="112" r="6"/></g><circle cx="118" cy="92" r="7" fill="' + c2 + '"/><rect x="112" y="106" width="13" height="18" rx="6" fill="#F16B70"/>',
      flash: '<rect x="58" y="58" width="84" height="36" rx="10" fill="' + c1 + '"/><rect x="126" y="66" width="30" height="20" rx="4" fill="#9FB3BC"/><path d="M134 71h14M134 81h14" stroke="#fff" stroke-width="3"/><circle cx="80" cy="76" r="9" fill="#fff"/><path d="M80 70l2 4 4.5.6-3.2 3.1.7 4.5-4-2.1-4 2.1.7-4.5L73.5 74.6 78 74z" fill="' + c2 + '"/><rect x="52" y="102" width="52" height="30" rx="8" fill="' + c2 + '" transform="rotate(-8 78 117)"/><path d="M62 112h30" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
      mousekb: '<rect x="36" y="66" width="104" height="52" rx="12" fill="' + c1 + '"/><g fill="rgba(255,255,255,.85)"><rect x="46" y="76" width="14" height="10" rx="3"/><rect x="66" y="76" width="14" height="10" rx="3"/><rect x="86" y="76" width="14" height="10" rx="3"/><rect x="106" y="76" width="14" height="10" rx="3"/><rect x="56" y="94" width="54" height="10" rx="5"/></g><ellipse cx="160" cy="92" rx="22" ry="30" fill="' + c2 + '"/><path d="M160 66v18" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
      tablet: '<rect x="62" y="16" width="76" height="118" rx="14" fill="' + c1 + '"/><rect x="70" y="28" width="60" height="88" rx="7" fill="#EAF6FF"/><circle cx="100" cy="58" r="14" fill="' + c2 + '"/><path d="M82 92h36M88 104h24" stroke="#B9D2D8" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="125" r="4" fill="#fff"/>',
      ruler: '<g transform="rotate(-18 100 80)"><rect x="34" y="64" width="132" height="30" rx="7" fill="' + c2 + '"/><path d="M48 64v14M66 64v10M84 64v14M102 64v10M120 64v14M138 64v10" stroke="#5A4300" stroke-width="4"/></g><path d="M62 122h76L62 52z" fill="none" stroke="' + c1 + '" stroke-width="7" stroke-linejoin="round"/>',
      compass: '<circle cx="100" cy="34" r="13" fill="' + c2 + '"/><path d="M94 44 66 126M106 44l30 76" stroke="' + c1 + '" stroke-width="9" stroke-linecap="round"/><path d="M66 126l-4 12M136 120l8 10" stroke="#475569" stroke-width="6" stroke-linecap="round"/><path d="M78 92h44" stroke="' + c2 + '" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="34" r="5" fill="#fff"/>',
      drawboard: '<rect x="44" y="30" width="112" height="88" rx="8" fill="#fff"/><rect x="44" y="30" width="112" height="88" rx="8" fill="none" stroke="' + c1 + '" stroke-width="6"/><path d="M44 58h112" stroke="' + c2 + '" stroke-width="9"/><path d="M66 96l24-22 16 14 14-10 22 18z" fill="' + c1 + '" opacity=".7"/><circle cx="128" cy="44" r="6" fill="' + c2 + '"/><path d="M62 128h76" stroke="#8A6D3B" stroke-width="7" stroke-linecap="round"/>',
      paint: '<path d="M74 30h28v18H74z" fill="#9FB3BC"/><path d="M70 48h36l8 66a12 12 0 0 1-12 13H74a12 12 0 0 1-12-13z" fill="' + c1 + '"/><rect x="70" y="74" width="36" height="30" rx="5" fill="#fff"/><circle cx="88" cy="89" r="9" fill="' + c2 + '"/><path d="M126 44c14 4 22 14 22 28 0 18-14 28-30 24 8-16 10-34 8-52z" fill="' + c2 + '"/><circle cx="134" cy="70" r="7" fill="#fff"/>',
      brush: '<g transform="rotate(24 100 80)"><rect x="92" y="16" width="15" height="66" rx="7" fill="#B8860B"/><rect x="90" y="80" width="19" height="16" fill="#9FB3BC"/><path d="M90 96h19l-4 34a6 6 0 0 1-11 0z" fill="' + c1 + '"/></g><g transform="rotate(-18 70 90)"><rect x="63" y="34" width="13" height="54" rx="6" fill="' + c2 + '"/><rect x="61" y="86" width="17" height="14" fill="#9FB3BC"/><path d="M61 100h17l-3.5 28a5 5 0 0 1-10 0z" fill="#0174E9"/></g>',
      canvas: '<rect x="52" y="26" width="96" height="84" rx="6" fill="#fff"/><rect x="52" y="26" width="96" height="84" rx="6" fill="none" stroke="#B8860B" stroke-width="7"/><circle cx="82" cy="52" r="11" fill="' + c1 + '"/><path d="M60 100l26-28 17 16 13-11 24 23z" fill="' + c2 + '"/><path d="M70 110l-8 22M130 110l8 22" stroke="#8A6D3B" stroke-width="7" stroke-linecap="round"/>',
      calligraphy: '<path d="M128 22 74 96l-16 30 30-14 74-58z" fill="' + c1 + '"/><path d="M58 126l14-4-8-10z" fill="' + c2 + '"/><path d="M52 132c22-8 44-8 66 0M118 118c14-6 28-6 40 0" stroke="' + c2 + '" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="138" y="86" width="30" height="38" rx="8" fill="' + c1 + '"/><ellipse cx="153" cy="92" rx="15" ry="6" fill="' + c2 + '"/>',
      giftwrap: '<rect x="50" y="62" width="100" height="66" rx="8" fill="' + c1 + '"/><rect x="42" y="44" width="116" height="24" rx="8" fill="' + c1 + '"/><rect x="92" y="44" width="16" height="84" fill="' + c2 + '"/><path d="M100 44c-18 2-30-6-28-18 2-11 20-9 28 18zm0 0c18 2 30-6 28-18-2-11-20-9-28 18z" fill="' + c2 + '"/><circle cx="70" cy="92" r="5" fill="#fff"/><circle cx="128" cy="104" r="5" fill="#fff"/>',
      blocks: '<rect x="48" y="84" width="46" height="46" rx="8" fill="' + c1 + '"/><rect x="104" y="84" width="46" height="46" rx="8" fill="' + c2 + '"/><rect x="76" y="34" width="46" height="46" rx="8" fill="#F16B70"/><path d="M71 96l8 14 8-14M71 104h16" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="127" cy="107" r="11" fill="#fff"/><path d="M92 66h14M99 50v14" stroke="#fff" stroke-width="6" stroke-linecap="round"/>',
      coloringbook: '<path d="M100 34c-14-9-30-10-44-5v86c14-5 30-4 44 5 14-9 30-10 44-5V29c-14-5-30-4-44 5z" fill="#fff"/><path d="M100 34v86" stroke="' + c1 + '" stroke-width="5"/><circle cx="78" cy="66" r="14" fill="none" stroke="' + c1 + '" stroke-width="5"/><path d="M78 56l3 6 6.5 1-4.7 4.5 1.1 6.5L78 71l-5.9 3 1.1-6.5L68.5 63l6.5-1z" fill="' + c2 + '"/><path d="M114 52c8-3 16-3 22 0M114 68c8-3 16-3 22 0M114 84c8-3 16-3 22 0" stroke="#B9D2D8" stroke-width="4" fill="none" stroke-linecap="round"/>',
      storybook: '<rect x="56" y="24" width="88" height="104" rx="10" fill="' + c1 + '"/><rect x="56" y="24" width="16" height="104" rx="8" fill="rgba(0,0,0,.18)"/><circle cx="106" cy="62" r="20" fill="#fff"/><circle cx="99" cy="58" r="4" fill="#333"/><circle cx="113" cy="58" r="4" fill="#333"/><path d="M97 70a10 10 0 0 0 18 0" stroke="#333" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M88 98h36M96 110h20" stroke="rgba(255,255,255,.85)" stroke-width="5" stroke-linecap="round"/>',
      paperream: '<rect x="54" y="44" width="92" height="76" rx="7" fill="#fff"/><path d="M54 58h92M54 72h92M54 86h92M54 100h92" stroke="#D7E3E8" stroke-width="4"/><rect x="54" y="44" width="92" height="22" rx="7" fill="' + c1 + '"/><path d="M70 55h42" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="128" cy="96" r="13" fill="' + c2 + '"/><path d="m122 96 4.5 4.5L135 92" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
      envelopes: '<rect x="44" y="52" width="88" height="58" rx="8" fill="' + c1 + '" transform="rotate(-6 88 81)"/><rect x="70" y="42" width="88" height="58" rx="8" fill="#fff" transform="rotate(5 114 71)"/><path d="M74 50l40 28 40-28" fill="none" stroke="' + c2 + '" stroke-width="6" stroke-linejoin="round"/><circle cx="114" cy="78" r="10" fill="' + c2 + '"/><path d="M114 71l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="#fff"/>',
      whiteboard: '<rect x="38" y="26" width="124" height="82" rx="9" fill="#fff"/><rect x="38" y="26" width="124" height="82" rx="9" fill="none" stroke="' + c1 + '" stroke-width="7"/><path d="M56 52h52M56 68h38" stroke="#B9D2D8" stroke-width="6" stroke-linecap="round"/><path d="M56 92l20-18 14 12 12-9 24 15" fill="none" stroke="' + c2 + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M64 108l-8 24M136 108l8 24" stroke="#8A6D3B" stroke-width="7" stroke-linecap="round"/><rect x="82" y="112" width="36" height="8" rx="4" fill="' + c1 + '"/>',
      magnetboard: '<rect x="52" y="24" width="96" height="104" rx="10" fill="' + c1 + '"/><rect x="62" y="34" width="76" height="84" rx="7" fill="#F4FBF8"/><rect x="72" y="46" width="34" height="26" rx="4" fill="' + c2 + '" transform="rotate(-5 89 59)"/><rect x="104" y="70" width="30" height="24" rx="4" fill="#FFD500" transform="rotate(6 119 82)"/><circle cx="89" cy="50" r="5" fill="#E4572E"/><circle cx="119" cy="74" r="5" fill="#0174E9"/><path d="M72 100h40" stroke="#B9D2D8" stroke-width="5" stroke-linecap="round"/>',
      easel: '<rect x="58" y="24" width="84" height="66" rx="7" fill="#fff"/><rect x="58" y="24" width="84" height="66" rx="7" fill="none" stroke="' + c1 + '" stroke-width="6"/><circle cx="84" cy="46" r="9" fill="' + c2 + '"/><path d="M66 82l22-22 14 13 11-9 21 18z" fill="' + c1 + '" opacity=".75"/><path d="M100 90v42M72 90l-14 42M128 90l14 42" stroke="#8A6D3B" stroke-width="7" stroke-linecap="round"/>',
      boardmarkers: '<g transform="rotate(-14 76 80)"><rect x="66" y="26" width="20" height="78" rx="9" fill="' + c1 + '"/><rect x="66" y="26" width="20" height="20" rx="9" fill="rgba(0,0,0,.2)"/><path d="M70 104h12l-6 18z" fill="#fff"/></g><g transform="rotate(10 118 80)"><rect x="108" y="24" width="20" height="80" rx="9" fill="' + c2 + '"/><rect x="108" y="24" width="20" height="20" rx="9" fill="rgba(0,0,0,.2)"/><path d="M112 104h12l-6 18z" fill="#fff"/></g><rect x="52" y="118" width="62" height="18" rx="7" fill="#475569"/><circle cx="142" cy="112" r="11" fill="#FFD500"/><circle cx="142" cy="112" r="5" fill="#fff"/>',
      flyer: '<rect x="58" y="24" width="72" height="102" rx="7" fill="' + c1 + '" transform="rotate(-6 94 75)"/><rect x="74" y="20" width="72" height="102" rx="7" fill="#fff" transform="rotate(5 110 71)"/><circle cx="110" cy="52" r="16" fill="' + c2 + '"/><path d="M110 42l3.2 6.4 7 .9-5.1 4.9 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-4.9 7-.9z" fill="#fff"/><path d="M90 84h40M96 97h28" stroke="#B9D2D8" stroke-width="5" stroke-linecap="round"/>'

    };
    return '<svg viewBox="0 0 200 150" role="img" aria-hidden="true">' +
      '<rect width="200" height="150" fill="' + c1 + '" opacity=".1"/>' +
      '<circle cx="172" cy="24" r="26" fill="' + c2 + '" opacity=".22"/>' +
      '<circle cx="24" cy="126" r="20" fill="' + c1 + '" opacity=".16"/>' +
      '<ellipse cx="100" cy="132" rx="52" ry="8" fill="rgba(15,42,68,.14)"/>' +
      (P[kind] || P.notebook) + '</svg>';
  }

  /* صورة حقيقية فوق رسم SVG الاحتياطي — لو فشل تحميل الصورة يظهر الرسم */
  function visual(p, eager) {
    var img = PRODUCT_IMG[p.id];
    return '<span class="mz-visual">' + art(p.art, p.c[0], p.c[1]) +
      (img ? '<img class="mz-photo" src="/assets/products/' + img + '" alt="' + esc(p.name) +
        '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async"' +
        (eager ? ' fetchpriority="high"' : '') + ' onerror="this.remove()" />' : '') + '</span>';
  }

  /* ================= أدوات وحالة ================= */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function load(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[ً-ٟ]/g, '').trim();
  }
  function catById(id) { return CATS.filter(function (c) { return c.id === id; })[0]; }
  function prodById(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }

  var cart = load('maz-cart', []);     /* [{id,cat,catName,sub,name,type,qty}] متوافقة مع الإدارة */
  var orders = load('maz-orders', []);
  var state = { q: '', cat: 'all', sub: 'all', type: 'all', sort: 'featured', store: 'all' };
  /* أكواد فريدة: MAZ-<قسم>-<رقم> ولكل متغير لاحقة V */
  var CAT_CODE = { school:'SCH', electronics:'ELC', crafts:'CRF', office:'OFF', officeelec:'OFE',
    engineering:'ENG', arts:'ART', gifts:'GFT', kids:'KID', paper:'PAP', boards:'BRD',
    uniform:'UNI', printing:'PRN', selfprint:'SLF' };
  var catSeq = {};
  PRODUCTS.forEach(function (p) {
    catSeq[p.cat] = (catSeq[p.cat] || 0) + 1;
    p.code = 'MAZ-' + CAT_CODE[p.cat] + '-' + String(catSeq[p.cat]).padStart(3, '0');
    p.variants = ((window.MAZ_VARIANTS || {})[p.id] || []).map(function (v, i) {
      return { code: p.code + '-V' + String(i + 1).padStart(2, '0'), name: v[0], unit: v[1] || '', note: v[2] || '' };
    });
  });
  /* الواجهات التجارية الأربع — كل منتج في واجهة واحدة أساسية */
  var STOREFRONTS = [
    { id:'store', name:'MAZ STORE', ar:'متجر المنتجات والمستلزمات', color:'#246BFD',
      desc:'مستلزمات مدرسية ومكتبية وإلكترونيات وألعاب وهندسي وفنون وكشاكيل وزي وشنط وأطفال وسبورات.',
      cats:['school','electronics','crafts','office','officeelec','engineering','arts','kids','paper','boards','uniform'] },
    { id:'print', name:'MAZ PRINT', ar:'مركز الطباعة والخدمات', color:'#142B4A',
      desc:'طباعة وتصوير وتجليد وتغليف وبوسترات وبنرات وكروت ومنشورات وتصميم طباعي وطباعة تحدد مواصفاتها بنفسك.',
      cats:['printing'] },
    { id:'gifts', name:'MAZ GIFTS', ar:'الهدايا والتخصيص', color:'#B8860B',
      desc:'مجّات وتيشيرتات وميداليات ودروع وكؤوس وشهادات وهدايا دعائية وتغليف.',
      cats:['gifts'] },
    { id:'education', name:'MAZ EDUCATION', ar:'التجهيزات التعليمية', color:'#0E7C61',
      desc:'تجهيز قوائم مدارس وباقات طلاب ومدرسين ووسائل تعليمية وأدوات هندسية ومستلزمات أنشطة.',
      cats:[], edu:true }
  ];
  function storeOf(p) {
    for (var i = 0; i < STOREFRONTS.length; i++)
      if (STOREFRONTS[i].cats.indexOf(p.cat) !== -1) return STOREFRONTS[i].id;
    return 'store';
  }
  var favorites = load('maz-favorites', []);
  function isFav(id) { return favorites.indexOf(id) !== -1; }
  function toggleFav(id) {
    var i = favorites.indexOf(id);
    if (i === -1) { favorites.push(id); toast('اتضافت للمفضلة'); }
    else { favorites.splice(i, 1); toast('اتشالت من المفضلة'); }
    save('maz-favorites', favorites);
    renderFavorites(); syncFavButtons();
  }
  function syncFavButtons() {
    document.querySelectorAll('[data-fav]').forEach(function (b) {
      var on = isFav(b.dataset.fav);
      b.classList.toggle('is-fav', on);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', (on ? 'إزالة من المفضلة: ' : 'إضافة للمفضلة: ') + (prodById(b.dataset.fav) || {}).name);
    });
    var c = $('#mz-fav-count');
    if (c) { c.hidden = !favorites.length; c.textContent = favorites.length; }
  }
  function favBtn(p) {
    return '<button type="button" class="mz-fav-btn' + (isFav(p.id) ? ' is-fav' : '') + '" data-fav="' + p.id +
      '" aria-pressed="' + isFav(p.id) + '" aria-label="إضافة للمفضلة: ' + esc(p.name) + '">' +
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.7-10-9.3C.4 8.6 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.4h4C15 6.1 16.4 5 18.4 5c3.4 0 5.3 3.6 3.7 6.7C19.5 16.3 12 21 12 21z" transform="scale(.92) translate(1 0)"/></svg></button>';
  }
  var cardQty = {};
  var toastTimer = null;
  function toast(msg) {
    var t = $('#mz-toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ================= بطاقة منتج ================= */
  function priceLabel(p) {
    return (p.price != null && p.price !== '')
      ? Number(p.price).toLocaleString('ar-EG-u-nu-latn') + ' ج.م'
      : 'يحدد بعد تأكيد تفاصيل الطلب';
  }
  function badge(p) {
    var b = '<span class="mz-badge mz-badge-' + p.type + '">' + TYPE_LABEL[p.type] + '</span>';
    if (p.hot) b += '<span class="mz-badge mz-badge-hot">مختارات ماز</span>';
    if (p.isNew) b += '<span class="mz-badge mz-badge-new">وصل حديثًا</span>';
    return b;
  }
  function productCard(p) {
    var qty = cardQty[p.id] || 1;
    return '<article class="mz-card" data-card="' + p.id + '">' +
      '<button type="button" class="mz-card-art" data-quick="' + p.id + '" aria-label="عرض سريع: ' + esc(p.name) + '">' +
      visual(p) + '<span class="mz-card-badges">' + badge(p) + '</span></button>' + favBtn(p) +
      '<div class="mz-card-body">' +
      '<small class="mz-card-cat">' + esc(catById(p.cat).name) + ' · ' + esc(p.sub) + '</small>' +
      '<small class="mz-card-code" dir="ltr">' + p.code + '</small>' +
      '<h3><button type="button" class="mz-card-name" data-quick="' + p.id + '">' + esc(p.name) + '</button></h3>' +
      '<p>' + esc(p.desc) + '</p>' +
      '<div class="mz-price"><span class="mz-price-label">السعر</span><b>' + esc(priceLabel(p)) + '</b></div>' +
      '<div class="mz-card-foot">' +
      (p.selfprint
        ? '<button type="button" class="mz-add-btn" data-configure="' + esc(p.selfprint) + '">هيئ طباعتك بنفسك ←</button>'
        : '<span class="mz-qty" aria-label="الكمية"><button type="button" data-qdec="' + p.id + '" aria-label="تقليل كمية ' + esc(p.name) + '">−</button><b data-qval="' + p.id + '">' + qty + '</b><button type="button" data-qinc="' + p.id + '" aria-label="زيادة كمية ' + esc(p.name) + '">+</button></span>' +
          '<button type="button" class="mz-add-btn" data-add="' + p.id + '">' +
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 12.2a1.6 1.6 0 0 0 1.6 1.3h8.9a1.6 1.6 0 0 0 1.6-1.3L21 8H6"/><circle cx="10" cy="21" r="1.2"/><circle cx="18" cy="21" r="1.2"/></svg>' +
      'أضف للسلة</button>') + '</div></div></article>';
  }
  function bindCards(root) {
    root.querySelectorAll('[data-fav]').forEach(function (b) {
      b.addEventListener('click', function () { toggleFav(b.dataset.fav); });
    });
    root.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        addToCart(b.dataset.add, cardQty[b.dataset.add] || 1);
        var old = b.innerHTML;
        b.innerHTML = 'اتضاف للسلة ✓'; b.classList.add('added');
        setTimeout(function () { b.innerHTML = old; b.classList.remove('added'); }, 1600);
      });
    });
    root.querySelectorAll('[data-configure]').forEach(function (b) {
      b.addEventListener('click', function () { openSelfPrint(b.dataset.configure); });
    });
    root.querySelectorAll('[data-quick]').forEach(function (b) {
      b.addEventListener('click', function () { openQuick(b.dataset.quick); });
    });
    root.querySelectorAll('[data-qinc]').forEach(function (b) {
      b.addEventListener('click', function () { setCardQty(b.dataset.qinc, 1); });
    });
    root.querySelectorAll('[data-qdec]').forEach(function (b) {
      b.addEventListener('click', function () { setCardQty(b.dataset.qdec, -1); });
    });
  }
  function setCardQty(id, delta) {
    cardQty[id] = Math.max(1, Math.min(99, (cardQty[id] || 1) + delta));
    document.querySelectorAll('[data-qval="' + id + '"]').forEach(function (el) { el.textContent = cardQty[id]; });
  }

  /* ================= فلترة وترتيب وعرض الأقسام ================= */
  function filtered() {
    var q = norm(state.q);
    var list = PRODUCTS.filter(function (p) {
      if (p.hidden) return false;
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (state.sub !== 'all' && p.sub !== state.sub) return false;
      if (state.type !== 'all' && p.type !== state.type) return false;
      if (state.store !== 'all' && storeOf(p) !== state.store) return false;
      if (q) {
        var hay = norm(p.name + ' ' + p.desc + ' ' + p.sub + ' ' + catById(p.cat).name + ' ' + (p.kw || '') + ' ' + p.code + ' ' + p.variants.map(function (v) { return v.code + ' ' + v.name; }).join(' '));
        if (!q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; })) return false;
      }
      return true;
    });
    var rank = { ready: 0, service: 1, custom: 2 };
    list.sort(function (a, b) {
      if (state.sort === 'name') return a.name.localeCompare(b.name, 'ar');
      if (state.sort === 'newest') return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || PRODUCTS.indexOf(b) - PRODUCTS.indexOf(a);
      if (state.sort === 'ready') return rank[a.type] - rank[b.type];
      if (state.sort === 'custom') return rank[b.type] - rank[a.type];
      return (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
    });
    return list;
  }
  function isFiltering() {
    return state.q || state.cat !== 'all' || state.sub !== 'all' || state.type !== 'all' || state.store !== 'all';
  }
  function renderShop() {
    var list = filtered();
    var box = $('#mz-sections');
    $('#mz-results-count').textContent = list.length
      ? 'عرض ' + list.length + ' منتج' + (state.q ? ' لبحث «' + state.q + '»' : '')
      : '';
    $('#mz-no-results').hidden = list.length > 0;
    $('#mz-clear').hidden = !isFiltering();
    $('#hot').style.display = isFiltering() ? 'none' : '';

    box.innerHTML = CATS.map(function (c) {
      var items = list.filter(function (p) { return p.cat === c.id; });
      if (!items.length) return '';
      return '<section class="mz-cat-section" id="cat-' + c.id + '" aria-labelledby="cat-title-' + c.id + '">' +
        '<div class="mz-cat-head" style="--cat:' + c.color + '">' +
        '<div><h3 id="cat-title-' + c.id + '">' + esc(c.name) + '</h3><p>' + esc(c.desc) + '</p></div>' +
        '<span class="mz-cat-count">' + items.length + ' منتج</span></div>' +
        (c.id === 'printing'
          ? '<button type="button" class="mz-print-self-cta" data-configure="">' +
            '<span class="mz-print-self-ic">' + catIcon('printing') + '</span>' +
            '<span class="mz-print-self-copy"><b>اطبع بنفسك — حدد مواصفاتك</b>' +
            '<small>النوع والمقاس والألوان والنسخ والتجليد، وتوصلك لمدينتك — السعر عند تأكيد الطلب</small></span>' +
            '<span class="mz-print-self-arrow" aria-hidden="true">←</span></button>'
          : '') +
        '<div class="mz-grid">' + items.map(productCard).join('') + '</div></section>';
    }).join('');
    bindCards(box);
    renderSubChips();
    renderNav();
    renderTree();
  }
  function renderSubChips() {
    var box = $('#mz-subchips');
    if (state.cat === 'all') { box.hidden = true; box.innerHTML = ''; return; }
    var c = catById(state.cat);
    box.hidden = false;
    box.innerHTML = '<button type="button" data-sub="all" class="' + (state.sub === 'all' ? 'is-active' : '') + '">كل ' + esc(c.name) + '</button>' +
      c.subs.map(function (s) {
        var n = PRODUCTS.filter(function (p) { return p.cat === c.id && p.sub === s; }).length;
        return '<button type="button" data-sub="' + esc(s) + '" class="' + (state.sub === s ? 'is-active' : '') + '">' + esc(s) + ' <small>(' + n + ')</small></button>';
      }).join('');
    box.querySelectorAll('[data-sub]').forEach(function (b) {
      b.addEventListener('click', function () { state.sub = b.dataset.sub; renderShop(); });
    });
  }
  var tilesPlayed = false, tilesObserved = false;
  var offersPlayed = false, offersObserved = false;
  function renderNav() {
    var nav = $('#mz-catnav');
    if (tilesPlayed) nav.classList.remove('tiles-in');
    nav.innerHTML =
      '<button type="button" data-navcat="all" style="--i:0;--p:' + CAT_STYLE.all.bg + ';--c:' + CAT_STYLE.all.c + '" class="mz-cat-tile' + (state.cat === 'all' ? ' is-active' : '') + '"><span class="mz-cat-ic">' + catIcon('all') + '</span><span>كل الأقسام</span></button>' +
      CATS.map(function (c, idx) {
        var short = { school: 'مدرسية وتعليمية', electronics: 'إلكترونيات وألعاب', crafts: 'الحرف والهوايات',
          office: 'لوازم المكتب', officeelec: 'إلكترونيات المكتب', engineering: 'أدوات هندسية',
          arts: 'مستلزمات الفنون', gifts: 'هدايا', kids: 'مستلزمات الأطفال',
          paper: 'ورقيات وكشاكيل', boards: 'سبورات وعرض', uniform: 'زي وشنط',
          printing: 'الطباعة' }[c.id] || c.name;
        var st = CAT_STYLE[c.id] || CAT_STYLE.all;
        return '<button type="button" data-navcat="' + c.id + '" style="--i:' + (idx + 1) + ';--cat:' + c.color + ';--p:' + st.bg + ';--c:' + st.c + '" class="mz-cat-tile' + (state.cat === c.id ? ' is-active' : '') + '"><span class="mz-cat-ic">' + catIcon(c.id) + '</span><span>' + esc(short) + '</span></button>';
      }).join('');
    document.querySelectorAll('[data-navcat]').forEach(function (b) {
      b.addEventListener('click', function () { selectCat(b.dataset.navcat, true); });
    });
    /* دخول متدرج مرة واحدة عند أول ظهور للبلاطات */
    if (!tilesPlayed && !tilesObserved) {
      tilesObserved = true;
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) {
          if (en[0].isIntersecting) {
            io.disconnect();
            nav.classList.add('tiles-in');
            setTimeout(function () { tilesPlayed = true; nav.classList.remove('tiles-in'); }, 1600);
          }
        }, { threshold: 0.15 });
        io.observe(nav);
      } else {
        nav.classList.add('tiles-in');
        setTimeout(function () { tilesPlayed = true; nav.classList.remove('tiles-in'); }, 1600);
      }
    }
  }
  function renderTree() {
    $('#mz-cat-tree').innerHTML =
      '<button type="button" class="mz-tree-all mz-row' + (state.cat === 'all' ? ' is-active' : '') + '" data-treecat="all" style="--p:' + CAT_STYLE.all.bg + ';--c:' + CAT_STYLE.all.c + '"><span class="mz-row-ic">' + catIcon('all') + '</span><span class="mz-row-label">كل المنتجات <small>(' + PRODUCTS.length + ')</small></span><span class="mz-row-arrow" aria-hidden="true">‹</span></button>' +
      CATS.map(function (c) {
        var open = state.cat === c.id;
        var n = PRODUCTS.filter(function (p) { return p.cat === c.id; }).length;
        return '<div class="mz-tree-cat' + (open ? ' is-open' : '') + '">' +
          '<button type="button" class="mz-tree-head mz-row" data-treecat="' + c.id + '" style="--cat:' + c.color + ';--p:' + (CAT_STYLE[c.id] || CAT_STYLE.all).bg + ';--c:' + (CAT_STYLE[c.id] || CAT_STYLE.all).c + '" aria-expanded="' + open + '">' +
          '<span class="mz-row-ic">' + catIcon(c.id) + '</span><span class="mz-row-label">' + esc(c.name) + ' <small>(' + n + ')</small></span><span class="mz-row-arrow" aria-hidden="true">' + (open ? '▾' : '‹') + '</span></button>' +
          (open ? '<div class="mz-tree-subs">' + c.subs.map(function (s) {
            var sn = PRODUCTS.filter(function (p) { return p.cat === c.id && p.sub === s; }).length;
            return '<button type="button" data-treesub="' + esc(s) + '" class="' + (state.sub === s ? 'is-active' : '') + '">' + esc(s) + ' <small>(' + sn + ')</small></button>';
          }).join('') + '</div>' : '') + '</div>';
      }).join('');
    document.querySelectorAll('[data-treecat]').forEach(function (b) {
      b.addEventListener('click', function () { selectCat(b.dataset.treecat, false); });
    });
    document.querySelectorAll('[data-treesub]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.sub = state.sub === b.dataset.treesub ? 'all' : b.dataset.treesub;
        renderShop();
      });
    });
  }
  function selectCat(id, scroll) {
    state.cat = id; state.sub = 'all';
    renderShop();
    if (scroll) document.getElementById('shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function selectCatSub(id, sub) {
    state.cat = id; state.sub = sub || 'all'; state.store = 'all'; state.q = '';
    var si = $('#mz-search'); if (si) si.value = '';
    renderStorefronts(); renderShop();
    document.getElementById('shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function clearFilters() {
    state.q = ''; state.cat = 'all'; state.sub = 'all'; state.type = 'all'; state.store = 'all'; renderStorefronts();
    $('#mz-search').value = '';
    document.querySelectorAll('#mz-type-filters button').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.type === 'all');
    });
    renderShop();
  }

  /* ================= بانرات وعروض وأكثر طلبًا ================= */
  function renderPromos() {
    var promos = [
      { cat: 'school', title: 'تجهيزات المدرسة', text: 'مستلزمات دراسية وأقلام وفنية وتعليمية', c: '#0174E9' },
      { cat: 'arts', title: 'مستلزمات الفنون', text: 'ألوان وفرش وكانفس وخط عربي', c: '#E4572E' },
      { cat: 'gifts', title: 'هدايا وتكريم', text: 'هدايا مخصصة ودروع وأوشحة بمعاينة قبل التنفيذ', c: '#C2410C' },
      { cat: 'kids', title: 'مستلزمات الأطفال', text: 'ألعاب تعليمية وتلوين وقصص مصورة', c: '#B45309' },
      { cat: 'electronics', title: 'إلكترونيات وألعاب', text: 'بلايستيشن ولابتوب وإكسسوارات موبايل', c: '#5B2EE5' },
      { cat: 'printing', title: 'الطباعة', text: 'طباعة وتجليد، أو اطبع بنفسك وحدد مواصفاتك', c: '#087F83' }
    ];
    $('#mz-promos').innerHTML = promos.map(function (pr) {
      var p = PRODUCTS.filter(function (x) { return x.cat === pr.cat && x.hot; })[0] ||
              PRODUCTS.filter(function (x) { return x.cat === pr.cat; })[0];
      return '<button type="button" class="mz-promo" data-promo="' + pr.cat + '" style="--cat:' + pr.c + '">' +
        '<span class="mz-promo-art">' + visual(p) + '</span>' +
        '<span class="mz-promo-copy"><b>' + esc(pr.title) + '</b><small>' + esc(pr.text) + '</small><span class="mz-promo-cta">تسوّق القسم ←</span></span></button>';
    }).join('');
    document.querySelectorAll('[data-promo]').forEach(function (b) {
      b.addEventListener('click', function () { selectCat(b.dataset.promo, true); });
    });
    var heroPicks = [
      { id: 'p-backpack', label: 'حقائب مدرسية متنوعة', main: true },
      { id: 'p-notebooks', label: 'كراسات وكشاكيل وأدوات كتابة وألوان' },
      { id: 'p-geometry', label: 'أدوات هندسية وآلات حاسبة ومستلزمات تعليمية' },
      { id: 'p-pencilcase', label: 'مقلمة مدرسية ومستلزمات طالب متكاملة' }
    ];
    $('#mz-hero-art').innerHTML = heroPicks.map(function (h, i) {
      var p = prodById(h.id);
      return '<button type="button" class="mz-hero-card' + (h.main ? ' mz-hero-main' : ' mz-hero-support') +
        '" data-hero-product="' + p.id + '" aria-label="عرض ' + esc(h.label) + '">' +
        visual(p, h.main) + '<small>' + esc(h.label) + '</small></button>';
    }).join('');
    document.querySelectorAll('[data-hero-product]').forEach(function (b) {
      b.addEventListener('click', function () { openQuick(b.dataset.heroProduct); });
    });
    document.querySelectorAll('[data-hero-cat]').forEach(function (b) {
      b.addEventListener('click', function () { selectCatSub(b.dataset.heroCat, 'all'); });
    });
    renderNeeds();
    renderServices();
  }
  function renderNeeds() {
    var box = $('#mz-needs-grid'); if (!box) return;
    var needs = [
      { title: 'الكراسات والكشاكيل', cat: 'paper', sub: 'كشاكيل وكراسات', product: 'p-notebooks' },
      { title: 'أدوات الكتابة والرسم', cat: 'school', sub: 'أقلام ولوازم كتابة', product: 'p-pens' },
      { title: 'الحقائب المدرسية', cat: 'uniform', sub: 'شنط مدرسية', product: 'p-backpack' },
      { title: 'الأدوات الهندسية', cat: 'engineering', sub: 'all', product: 'p-geometry' },
      { title: 'مستلزمات الفنون', cat: 'arts', sub: 'all', product: 'p-acrylicpaint' },
      { title: 'الإلكترونيات التعليمية', cat: 'officeelec', sub: 'آلات حاسبة', product: 'p-calc' }
    ];
    box.innerHTML = needs.map(function (n) {
      var p = prodById(n.product);
      var count = PRODUCTS.filter(function (x) { return x.cat === n.cat && (n.sub === 'all' || x.sub === n.sub); }).length;
      return '<button type="button" class="mz-need-card" data-need-cat="' + n.cat + '" data-need-sub="' + esc(n.sub) + '">' +
        '<span class="mz-need-art">' + visual(p) + '</span>' +
        '<b>' + esc(n.title) + '</b><small>' + count + ' منتج في الكتالوج</small>' +
        '<span class="mz-need-cta">تصفح الآن ←</span></button>';
    }).join('');
    box.querySelectorAll('[data-need-cat]').forEach(function (b) {
      b.addEventListener('click', function () { selectCatSub(b.dataset.needCat, b.dataset.needSub); });
    });
  }
  function renderServices() {
    var box = $('#mz-services-grid'); if (!box) return;
    var services = [
      { title: 'الطباعة والتصوير', product: 'p-copy', action: 'print-copy',
        steps: 'اختر نوع الطباعة والمقاس والنسخ، ثم أضف الطلب للسلة.', price: 'السعر بعد تأكيد الصفحات والمواصفات.' },
      { title: 'الطباعة والتجليد', product: 'p-binding', action: 'binding',
        steps: 'اختر التجليد المناسب لمذكراتك أو بحثك من صفحة الخدمة.', price: 'السعر بعد تأكيد نوع التجليد والكمية.' },
      { title: 'اطبع بنفسك', product: 'p-sp-docs', action: 'self-print',
        steps: 'هيئ طباعتك بنفسك: مقاس وألوان وورق وتجليد ونسخ.', price: 'السعر النهائي عند تأكيد الطلب.' },
      { title: 'طباعة المجات والهدايا', product: 'p-mug', action: 'gifts',
        steps: 'اختر الهدية واكتب الاسم أو العبارة، ومعاينة قبل التنفيذ.', price: 'مقدم يحدد عند تأكيد الطلب.' },
      { title: 'دروع وشهادات التكريم', product: 'p-shield', action: 'shields',
        steps: 'اختر الدرع أو الشهادة وبيانات التكريم، ومعاينة قبل التنفيذ.', price: 'السعر والمقدم عند تأكيد التفاصيل.' },
      { title: 'المنتجات المخصصة حسب الطلب', product: 'p-tshirt', action: 'custom',
        steps: 'حدد اللون والمقاس والتصميم، وملف التصميم يرسل واتساب عند التأكيد.', price: 'لا تنفيذ قبل اعتماد المعاينة والسعر.' }
    ];
    box.innerHTML = services.map(function (sv) {
      var p = prodById(sv.product);
      return '<article class="mz-service-offer">' +
        '<span class="mz-service-offer-art">' + visual(p) + '</span>' +
        '<h3>' + esc(sv.title) + '</h3><p>' + esc(sv.steps) + '</p>' +
        '<small>' + esc(sv.price) + '</small>' +
        '<button type="button" class="mz-btn mz-btn-ghost-dark mz-btn-sm" data-service-action="' + sv.action + '">ابدأ الطلب ←</button></article>';
    }).join('');
    box.querySelectorAll('[data-service-action]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.dataset.serviceAction;
        if (a === 'print-copy') openSelfPrint('تصوير مستندات');
        else if (a === 'self-print') openSelfPrint('مستندات ومذكرات');
        else if (a === 'binding') openQuick('p-binding');
        else if (a === 'shields') selectCatSub('gifts', 'دروع وكؤوس');
        else document.getElementById('gifts-custom').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }
  function renderHot() {
    /* الأكثر طلبًا من طلبات محلية حقيقية فقط؛ بدون بيانات: مختارات ماز بوسم صادق */
    var counts = {};
    orders.forEach(function (o) { o.items.forEach(function (i) { if (i.id) counts[i.id] = (counts[i.id] || 0) + i.qty; }); });
    var ranked = PRODUCTS.filter(function (p) { return counts[p.id]; })
      .sort(function (a, b) { return counts[b.id] - counts[a.id]; }).slice(0, 12);
    var row = $('#mz-hot-row');
    var heroHot = $('#mz-hero-hot');
    if (ranked.length >= 3) {
      $('#mz-hot-title').textContent = 'الأكثر طلبًا في مكتبة ماز';
      $('#mz-hot-kicker').textContent = 'حسب طلباتك على هذا الجهاز';
      if (heroHot) heroHot.textContent = 'الأكثر طلبًا';
      row.innerHTML = ranked.map(productCard).join('');
    } else {
      $('#mz-hot-title').textContent = 'مختارات ماز';
      $('#mz-hot-kicker').textContent = 'مختارات مكتبة ماز للطالب';
      if (heroHot) heroHot.textContent = 'مختارات ماز';
      row.innerHTML = PRODUCTS.filter(function (p) { return p.hot; }).map(productCard).join('');
    }
    bindCards(row);
    var newRow = $('#mz-new-row');
    if (newRow) { newRow.innerHTML = PRODUCTS.filter(function (p) { return p.isNew; }).map(productCard).join(''); bindCards(newRow); }
    var giftsRow = $('#mz-gifts-row');
    if (giftsRow) { giftsRow.innerHTML = PRODUCTS.filter(function (p) { return p.cat === 'gifts' && p.type === 'custom'; }).slice(0, 10).map(productCard).join(''); bindCards(giftsRow); }
  }
  function renderFavorites() {
    var box = $('#mz-favorites'); if (!box) return;
    var favs = favorites.map(prodById).filter(Boolean);
    box.innerHTML = favs.length
      ? '<div class="mz-hot-row">' + favs.map(productCard).join('') + '</div>'
      : '<div class="mz-orders-empty"><p><b>لسه ما ضفتش حاجة للمفضلة.</b></p><p>دوس قلب أي منتج وهيتحفظ هنا على جهازك.</p><a class="mz-btn mz-btn-ghost-dark mz-btn-sm" href="#shop">تسوّق المنتجات</a></div>';
    bindCards(box);
  }
  function renderStorefronts() {
    var box = $('#mz-storefronts'); if (!box) return;
    box.innerHTML = STOREFRONTS.map(function (sf) {
      var items = sf.edu ? [] : PRODUCTS.filter(function (p) { return storeOf(p) === sf.id; });
      var cover = items.filter(function (p) { return p.hot; })[0] || items[0] ||
        PRODUCTS.filter(function (p) { return p.id === 'p-schoolkit'; })[0];
      return '<article class="mz-storefront' + (state.store === sf.id ? ' is-active' : '') + '" style="--sf:' + sf.color + '">' +
        '<span class="mz-sf-art">' + visual(cover) + '</span>' +
        '<h3 dir="ltr">' + sf.name + '</h3><b>' + esc(sf.ar) + '</b><p>' + esc(sf.desc) + '</p>' +
        '<small>' + (sf.edu ? 'قوائم مدارس وباقات بالطلب' : items.length + ' منتجًا في ' + sf.cats.length + ' قسم') + '</small>' +
        '<button type="button" class="mz-btn mz-btn-primary mz-btn-sm" data-storefront="' + sf.id + '">' +
        (sf.edu ? 'جهّز قائمتك ←' : 'ادخل الواجهة ←') + '</button></article>';
    }).join('');
    box.querySelectorAll('[data-storefront]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.storefront === 'print') { window.location.href = '/maz-print'; return; }
        if (b.dataset.storefront === 'education') {
          document.getElementById('education').scrollIntoView({ behavior: 'smooth' }); return;
        }
        state.store = state.store === b.dataset.storefront ? 'all' : b.dataset.storefront;
        state.cat = 'all'; state.sub = 'all';
        renderStorefronts(); renderShop();
        document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
      });
    });
    var cats = $('#mz-cats-grid');
    if (cats) {
      cats.innerHTML = CATS.map(function (c) {
        var items = PRODUCTS.filter(function (p) { return p.cat === c.id; });
        var cover = items.filter(function (p) { return p.hot; })[0] || items[0];
        var st = CAT_STYLE[c.id] || CAT_STYLE.all;
        return '<button type="button" class="mz-cat-card" data-catcard="' + c.id + '" style="--p:' + st.bg + ';--c:' + st.c + '">' +
          '<span class="mz-cat-card-art">' + visual(cover) + '</span>' +
          '<span class="mz-cat-card-ic">' + catIcon(c.id) + '</span>' +
          '<b>' + esc(c.name) + '</b><small>' + esc(c.desc) + '</small>' +
          '<span class="mz-cat-card-n">' + items.length + ' منتج · ' + items.reduce(function (a, p) { return a + p.variants.length; }, 0) + ' بند تفصيلي</span></button>';
      }).join('');
      cats.querySelectorAll('[data-catcard]').forEach(function (b) { b.addEventListener('click', function () { selectCat(b.dataset.catcard, true); }); });
    }
    var offers = $('#mz-offers');
    if (offers) {
      /* عروض ماز v2: بطاقات غنية بصور حقيقية من أصول المنتجات — صدق كامل، لا خصومات ولا أسعار معلنة */
      var OFFER_CARDS = [
        { name: 'باقة العودة إلى المدارس', badge: 'تُجهز بالطلب', img: 'school-supplies-kit.webp',
          alt: 'مستلزمات مدرسية ملونة: كراسات وأقلام وألوان',
          desc: 'كراسات وأقلام وألوان وشنطة حسب المرحلة — تُجهز بالطلب على قد احتياجك.',
          points: ['محتويات حسب المرحلة والصف', 'تقدر تعدّل القائمة قبل التأكيد', 'السعر يُؤكد معاك قبل التنفيذ'],
          c: '#087F83', c2: '#12AFA5', pastel: '#DFF4F1', btnText: '#fff',
          icon: '<path d="M6 21v-9a6 6 0 0 1 12 0v9"/><path d="M6 21h12M9 21v-5a3 3 0 0 1 6 0v5"/><path d="M10 6.5a2 2 0 0 1 4 0"/>' },
        { name: 'باقات كميات للمدارس', badge: 'عرض سعر خاص', img: 'notebooks.webp',
          alt: 'كومة كراسات ملونة بكميات',
          desc: 'طلبات كميات للمدارس والجهات بعرض سعر خاص بعد مراجعة القائمة.',
          points: ['عرض سعر خاص بعد مراجعة القائمة', 'للمدارس والحضانات والجهات', 'الكميات والسعر يُؤكدان قبل التنفيذ'],
          c: '#1B56D6', c2: '#246BFD', pastel: '#E1EBFE', btnText: '#fff',
          icon: '<path d="M3 8l9-4 9 4v8l-9 4-9-4z"/><path d="M3 8l9 4 9-4M12 12v8"/>' },
        { name: 'باقات التكريم', badge: 'معاينة قبل التنفيذ', img: 'award-shield.webp',
          alt: 'دروع تكريم زجاجية على قواعد خشبية',
          desc: 'دروع وشهادات وأوشحة وميداليات لمناسبات التكريم والتخرج.',
          points: ['معاينة واعتماد قبل التنفيذ', 'أسماء وشعارات حسب الطلب', 'السعر يُؤكد معاك قبل التنفيذ'],
          c: '#9A6B00', c2: '#E9B85B', pastel: '#FBF0D3', btnText: '#332A00',
          icon: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a1 1 0 0 0-1 1c0 2.2 1.8 4 4 4M17 6h3a1 1 0 0 1 1 1c0 2.2-1.8 4-4 4"/>' }
      ];
      offers.innerHTML = OFFER_CARDS.map(function (o, idx) {
        return '<article class="mz-offer" style="--i:' + idx + ';--oc:' + o.c + ';--oc2:' + o.c2 +
          ';--op:' + o.pastel + ';--obt:' + o.btnText + '">' +
          '<div class="mz-offer-media"><img src="/assets/products/' + o.img + '" alt="' + esc(o.alt) +
          '" loading="lazy" decoding="async" onerror="this.remove()" />' +
          '<span class="mz-offer-badge">' + esc(o.badge) + '</span>' +
          '<span class="mz-offer-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + o.icon + '</svg></span></div>' +
          '<div class="mz-offer-body"><h3>' + esc(o.name) + '</h3><p>' + esc(o.desc) + '</p>' +
          '<ul class="mz-offer-points">' + o.points.map(function (pt) { return '<li>' + esc(pt) + '</li>'; }).join('') + '</ul>' +
          '<button type="button" class="mz-btn mz-offer-btn" data-offer="' + esc(o.name) + '">اطلب الباقة</button></div></article>';
      }).join('');
      /* دخول متدرج مرة واحدة عند أول ظهور */
      if (!offersPlayed && !offersObserved) {
        offersObserved = true;
        var playOffers = function () {
          offers.classList.add('offers-in');
          setTimeout(function () { offersPlayed = true; offers.classList.remove('offers-in'); }, 1800);
        };
        if ('IntersectionObserver' in window) {
          var oio = new IntersectionObserver(function (en) {
            if (en[0].isIntersecting) { oio.disconnect(); playOffers(); }
          }, { threshold: 0.15 });
          oio.observe(offers);
        } else playOffers();
      }
    }
    if (offers) offers.querySelectorAll('[data-offer]').forEach(function (b) {
      b.addEventListener('click', function () {
        cart.push({ id:'offer-' + Date.now(), cat:'gifts', catName:'عروض ماز', sub:'باقات موسمية بالطلب',
          name:b.dataset.offer, type:'custom', qty:1, art:'giftbox',
          details:'باقة موسمية بالطلب — المحتويات والسعر يُؤكدان قبل التنفيذ، لا خصم معلن حاليًا' });
        save('maz-cart', cart); renderCart(); toast('اتضافت «' + b.dataset.offer + '» لسلتك'); openDrawer();
      });
    });
    var printBox = $('#mz-print-services');
    if (printBox) {
      var svcs = PRODUCTS.filter(function (p) { return p.cat === 'printing'; });
      printBox.innerHTML = svcs.map(function (p) {
        return '<button type="button" class="mz-service-card" data-service="' + p.id + '">' +
          '<span class="mz-service-art">' + visual(p) + '</span><b>' + esc(p.name) + '</b>' +
          '<small dir="ltr">' + p.code + '</small><span>' + esc(p.desc) + '</span></button>';
      }).join('');
      printBox.querySelectorAll('[data-service]').forEach(function (b) {
        b.addEventListener('click', function () { openQuick(b.dataset.service); });
      });
    }
    var bundles = $('#mz-bundles');
    if (bundles) {
      var list = [
        ['باقة المرحلة الابتدائية','كراسات وأقلام وألوان ومقلمة وشنطة حسب الصف'],
        ['باقة المرحلة الإعدادية','كشاكيل وأدوات هندسة وأقلام وملفات حسب الصف'],
        ['باقة المرحلة الثانوية','كشاكيل وآلة حاسبة وملفات وأدوات حسب الشعبة'],
        ['باقة الأدوات الهندسية','علبة هندسة ومساطر وبرجل ولوحة رسم'],
        ['باقة الفنون والأنشطة','ألوان وفرش وكانفس وصلصال وأدوات أشغال'],
        ['باقة تجهيز المدرس','أقلام سبورة ودفاتر تحضير وملفات ووسائل تعليمية']
      ];
      bundles.innerHTML = list.map(function (b) {
        return '<article class="mz-bundle"><h4>' + b[0] + '</h4><p>' + b[1] + '</p>' +
          '<button type="button" class="mz-btn mz-btn-ghost-dark mz-btn-sm" data-bundle="' + esc(b[0]) + '">اطلب الباقة</button></article>';
      }).join('');
      bundles.querySelectorAll('[data-bundle]').forEach(function (b) {
        b.addEventListener('click', function () {
          cart.push({ id:'bundle-' + Date.now(), cat:'school', catName:'MAZ EDUCATION', sub:'باقات تعليمية',
            name:b.dataset.bundle, type:'custom', qty:1, art:'notebook',
            details:'محتويات الباقة قابلة للتعديل وتُؤكد مع السعر قبل التنفيذ' });
          save('maz-cart', cart); renderCart(); toast('اتضافت «' + b.dataset.bundle + '» لسلتك'); openDrawer();
        });
      });
    }
  }

  /* ================= عرض سريع ================= */
  var modalQty = 1, modalId = null;
  function openQuick(id) {
    var p = prodById(id); if (!p) return;
    modalId = id; modalQty = cardQty[id] || 1;
    var related = PRODUCTS.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 4);
    var variantOpts = p.variants.map(function (v) {
      return '<option value="' + v.code + '">' + esc(v.name) + (v.unit ? ' — ' + esc(v.unit) : '') + ' (' + v.code + ')</option>';
    }).join('');
    $('#mz-modal-body').innerHTML =
      '<div class="mz-modal-grid"><div class="mz-modal-art">' + visual(p) +
      '<span class="mz-card-badges">' + badge(p) + '</span>' + favBtn(p) + '</div>' +
      '<div class="mz-modal-copy"><small class="mz-card-cat">' + esc(catById(p.cat).name) + ' · ' + esc(p.sub) + '</small>' +
      '<small class="mz-card-code" dir="ltr">' + p.code + '</small>' +
      '<h2 id="mz-modal-title">' + esc(p.name) + '</h2><p>' + esc(p.desc) + '</p>' +
      '<p class="mz-modal-type">' + TYPE_LONG[p.type] + '.</p>' +
      '<div class="mz-price mz-price-lg"><span class="mz-price-label">السعر</span><b>' + esc(priceLabel(p)) + '</b><small>' + (p.price != null ? 'السعر النهائي والتوصيل يتأكدان معاك قبل أي تنفيذ' : 'يوصلك السعر النهائي للتأكيد قبل أي تنفيذ — لا سعر وهمي') + '</small></div>' +
      (p.variants.length ? '<div class="mz-field"><label for="mz-variant">اختر البند التفصيلي (' + p.variants.length + ' بند)</label>' +
        '<select id="mz-variant"><option value="">— اختر الخامة / المقاس / اللون —</option>' + variantOpts + '</select>' +
        '<small id="mz-variant-note"></small></div>' : '') +
      (p.type === 'custom' ?
        '<fieldset class="mz-customize"><legend>تخصيص المنتج</legend>' +
        '<div class="mz-field"><label for="mz-cust-name">الاسم المكتوب</label><input id="mz-cust-name" type="text" placeholder="مثال: أحمد محمد" /></div>' +
        '<div class="mz-field"><label for="mz-cust-phrase">العبارة</label><input id="mz-cust-phrase" type="text" placeholder="عبارة أو إهداء (اختياري)" /></div>' +
        '<div class="mz-cust-row"><div class="mz-field"><label for="mz-cust-color">اللون</label><input id="mz-cust-color" type="text" placeholder="اللون المطلوب" /></div>' +
        '<div class="mz-field"><label for="mz-cust-size">المقاس</label><input id="mz-cust-size" type="text" placeholder="المقاس إن وجد" /></div></div>' +
        '<div class="mz-field"><label for="mz-cust-file">صورة أو شعار أو ملف تصميم (اختياري)</label><input id="mz-cust-file" type="file" accept="image/*,.pdf" />' +
        '<small>اسم الملف يتسجل في الطلب، والملف نفسه تبعته واتساب عند التأكيد — الرفع للخادم مرحلة قاعدة البيانات. معاينة واعتماد قبل التنفيذ.</small></div>' +
        '<div class="mz-field"><label for="mz-cust-notes">ملاحظات التخصيص</label><textarea id="mz-cust-notes" rows="2"></textarea></div>' +
        '<ol class="mz-flow mz-flow-sm"><li>تحديد التخصيص</li><li>إرسال الطلب</li><li>مراجعة الإدارة وتحديد السعر</li><li>موافقتك والمقدم</li><li>التنفيذ والتسليم</li></ol></fieldset>' : '') +
      (p.file && p.type !== 'custom' ? '<p class="mz-modal-type">هتحتاج تبعت ملف التصميم أو الطباعة واتساب عند تأكيد الطلب.</p>' : '') +
      '<div class="mz-specs"><h3>المواصفات والشحن</h3><ul>' +
      '<li>الكود: <span dir="ltr">' + p.code + '</span> · القسم: ' + esc(catById(p.cat).name) + ' · الفرع: ' + esc(p.sub) + '</li>' +
      '<li>النوع: ' + TYPE_LABEL[p.type] + ' · البنود التفصيلية المتاحة: ' + p.variants.length + '</li>' +
      '<li>التوصيل بواسطة ليمون دليفري في ههيا وأبو كبير والزقازيق، أو استلام يُتفق عليه — الرسوم تُأكد مع الطلب.</li></ul></div>' +
      '<div class="mz-modal-foot"><span class="mz-qty mz-qty-lg"><button type="button" id="mz-modal-dec" aria-label="تقليل الكمية">−</button><b id="mz-modal-qty">' + modalQty + '</b><button type="button" id="mz-modal-inc" aria-label="زيادة الكمية">+</button></span>' +
      (p.selfprint
        ? '<button type="button" class="mz-add-btn mz-add-btn-lg" id="mz-modal-configure">هيئ طباعتك بنفسك ←</button></div>'
        : '<button type="button" class="mz-add-btn mz-add-btn-lg" id="mz-modal-add">أضف للسلة</button>' +
          '<button type="button" class="mz-btn mz-btn-ghost-dark" id="mz-modal-buy">شراء مباشر</button></div>') +
      '<p class="mz-modal-note">التغطية التجريبية: ههيا · أبو كبير · الزقازيق</p></div></div>' +
      (related.length ? '<div class="mz-related"><h3>منتجات مشابهة من نفس القسم</h3><div class="mz-related-row">' +
        related.map(function (r) {
          return '<button type="button" class="mz-related-item" data-related="' + r.id + '">' + visual(r) + '<small>' + esc(r.name) + '</small><small dir="ltr">' + r.code + '</small></button>';
        }).join('') + '</div></div>' : '');
    $('#mz-modal').hidden = false;
    document.body.classList.add('mz-lock');
    bindCards($('#mz-modal-body'));
    var varSel = $('#mz-variant');
    if (varSel) varSel.addEventListener('change', function () {
      var v = p.variants.filter(function (x) { return x.code === varSel.value; })[0];
      $('#mz-variant-note').textContent = v ? ('كود البند: ' + v.code + (v.unit ? ' · الوحدة: ' + v.unit : '') + (v.price != null ? ' · السعر: ' + Number(v.price).toLocaleString('ar-EG-u-nu-latn') + ' ج.م' : '') + (v.stock != null ? (v.stock > 0 ? ' · متاح' : ' · غير متاح حاليًا') : '') + (v.note ? ' · ' + v.note : '')) : '';
    });
    function collectDetails() {
      var parts = [];
      if (varSel && varSel.value) {
        var v = p.variants.filter(function (x) { return x.code === varSel.value; })[0];
        if (v) parts.push('البند: ' + v.name + ' [' + v.code + ']' + (v.unit ? ' · الوحدة: ' + v.unit : ''));
      }
      var g = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
      if (g('#mz-cust-name')) parts.push('الاسم المكتوب: ' + g('#mz-cust-name'));
      if (g('#mz-cust-phrase')) parts.push('العبارة: ' + g('#mz-cust-phrase'));
      if (g('#mz-cust-color')) parts.push('اللون: ' + g('#mz-cust-color'));
      if (g('#mz-cust-size')) parts.push('المقاس: ' + g('#mz-cust-size'));
      var f = $('#mz-cust-file');
      if (f && f.files && f.files[0]) parts.push('ملف التصميم: ' + f.files[0].name + ' (يُرسل واتساب عند التأكيد)');
      if (g('#mz-cust-notes')) parts.push('ملاحظات: ' + g('#mz-cust-notes'));
      return parts.join(' · ');
    }
    $('#mz-modal-inc').addEventListener('click', function () { modalQty = Math.min(99, modalQty + 1); $('#mz-modal-qty').textContent = modalQty; });
    $('#mz-modal-dec').addEventListener('click', function () { modalQty = Math.max(1, modalQty - 1); $('#mz-modal-qty').textContent = modalQty; });
    if (p.selfprint) {
      $('#mz-modal-configure').addEventListener('click', function () { closeQuick(); openSelfPrint(p.selfprint); });
    } else {
      $('#mz-modal-add').addEventListener('click', function () { addToCart(modalId, modalQty, collectDetails()); closeQuick(); openDrawer(); });
      $('#mz-modal-buy').addEventListener('click', function () {
        addToCart(modalId, modalQty, collectDetails()); closeQuick();
        document.getElementById('checkout').scrollIntoView({ behavior: 'smooth' });
      });
    }
    document.querySelectorAll('[data-related]').forEach(function (b) {
      b.addEventListener('click', function () { openQuick(b.dataset.related); });
    });
    $('#mz-modal-close').focus();
  }
  function closeQuick() { $('#mz-modal').hidden = true; document.body.classList.remove('mz-lock'); }

  /* ================= السلة ================= */
  function addToCart(id, qty, details) {
    var p = prodById(id); if (!p) return;
    details = details || '';
    var found = cart.filter(function (i) { return i.id === id && (i.details || '') === details; })[0];
    if (found) { found.qty += qty; }
    else cart.push({ id: id, code: p.code, cat: p.cat, catName: catById(p.cat).name, sub: p.sub, name: p.name, type: p.type, qty: qty, details: details });
    save('maz-cart', cart);
    renderCart();
    toast('اتضاف «' + p.name + '» × ' + qty + ' لسلتك');
    var btn = $('#mz-cart-btn');
    btn.classList.remove('mz-bounce'); void btn.offsetWidth; btn.classList.add('mz-bounce');
  }
  function cartItemHtml(i, idx) {
    var p = i.id ? prodById(i.id) : null;
    var thumb = p ? visual(p) : (i.art ? art(i.art, '#C2185B', '#FFD500') : '');
    return '<div class="mz-cart-item">' +
      (thumb ? '<span class="mz-cart-thumb">' + thumb + '</span>' : '') +
      '<div class="mz-cart-item-main"><b>' + esc(i.name) + '</b>' +
      '<small>' + esc(i.catName) + (i.sub ? ' · ' + esc(i.sub) : '') + '</small>' +
      '<small class="mz-cart-type">' + TYPE_LABEL[i.type] + ' · السعر يحدد بعد تأكيد تفاصيل الطلب' + (i.code ? ' · <span dir="ltr">' + esc(i.code) + '</span>' : '') + '</small>' +
      (i.details ? '<small class="mz-cart-specs">' + esc(i.details) + '</small>' : '') + '</div>' +
      '<div class="mz-qty"><button type="button" data-cdec="' + idx + '" aria-label="تقليل الكمية">−</button><b>' + i.qty + '</b><button type="button" data-cinc="' + idx + '" aria-label="زيادة الكمية">+</button></div>' +
      '<button type="button" class="mz-remove" data-cremove="' + idx + '" aria-label="حذف ' + esc(i.name) + ' من السلة">حذف</button></div>';
  }
  function renderCart() {
    var count = cart.reduce(function (a, i) { return a + i.qty; }, 0);
    var badgeEl = $('#mz-cart-count');
    badgeEl.hidden = count === 0; badgeEl.textContent = count;
    $('#mz-cart-total').textContent = count ? '(' + count + ' قطعة)' : '';
    $('#mz-drawer-count').textContent = count ? '(' + count + ')' : '';
    $('#mz-cart-empty').style.display = cart.length ? 'none' : '';
    var html = cart.length ? cart.map(cartItemHtml).join('')
      : '<div class="mz-drawer-empty"><p><b>سلتك فاضية لسه.</b></p><p>تصفح الأقسام وضيف أول منتج.</p></div>';
    $('#mz-cart-items').innerHTML = cart.length ? html : '';
    $('#mz-drawer-items').innerHTML = html;
    $('#mz-drawer-checkout').disabled = !cart.length;
    var hasCustom = cart.some(function (i) { return i.type === 'custom'; });
    var hasReady = cart.some(function (i) { return i.type === 'ready'; });
    var hasService = cart.some(function (i) { return i.type === 'service'; });
    var note = $('#mz-pay-note');
    if (cart.length) {
      note.hidden = false;
      note.innerHTML = '<b>طريقة الدفع حسب بنودك:</b> ' +
        (hasReady ? 'الجاهز الدفع عند الاستلام. ' : '') +
        (hasCustom ? 'المخصص بمقدم قبل التنفيذ يحدد عند تأكيد الطلب. ' : '') +
        (hasService ? 'خدمات الطباعة سعرها ودفعها يؤكدان قبل التنفيذ. ' : '') +
        'السعر النهائي لكل بند يتأكد معاك قبل أي تنفيذ.';
    } else note.hidden = true;
    document.querySelectorAll('[data-cinc]').forEach(function (b) {
      b.addEventListener('click', function () { cart[+b.dataset.cinc].qty += 1; save('maz-cart', cart); renderCart(); });
    });
    document.querySelectorAll('[data-cdec]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = cart[+b.dataset.cdec]; i.qty -= 1;
        if (i.qty < 1) cart.splice(+b.dataset.cdec, 1);
        save('maz-cart', cart); renderCart();
      });
    });
    document.querySelectorAll('[data-cremove]').forEach(function (b) {
      b.addEventListener('click', function () { cart.splice(+b.dataset.cremove, 1); save('maz-cart', cart); renderCart(); });
    });
  }
  function openDrawer() {
    $('#mz-drawer').classList.add('is-open');
    $('#mz-drawer').setAttribute('aria-hidden', 'false');
    $('#mz-overlay').hidden = false;
    document.body.classList.add('mz-lock');
  }
  function closeDrawer() {
    $('#mz-drawer').classList.remove('is-open');
    $('#mz-drawer').setAttribute('aria-hidden', 'true');
    $('#mz-overlay').hidden = true;
    document.body.classList.remove('mz-lock');
  }

  /* ================= طلباتي ونموذج الطلب ================= */
  function renderOrders() {
    var box = $('#mz-orders-list');
    if (!orders.length) {
      box.innerHTML = '<div class="mz-orders-empty"><p><b>لسه ما عملتش أي طلب.</b></p>' +
        '<p>أول طلب هتجهزه هيظهر هنا بحالة «بانتظار التأكيد».</p>' +
        '<a class="mz-btn mz-btn-ghost-dark mz-btn-sm" href="#shop">تسوّق وابدأ طلبك</a></div>';
      return;
    }
    box.innerHTML = orders.slice().reverse().map(function (o) {
      return '<article class="mz-order-card"><div class="mz-order-card-head"><b>طلب ' + esc(o.id) + '</b>' +
        '<span class="mz-status">' + esc(o.status) + '</span>' +
        '<small>' + esc(o.city) + ' · ' + esc(o.dateLabel) + '</small></div>' +
        '<p class="mz-order-delivery"><b>' + esc(methodLabel(o)) + '</b>' +
        (o.address ? '<br />العنوان: ' + esc(o.address) : '') +
        '<br />حالة التوصيل (محلية على جهازك): ' + esc(deliveryStatusLabel(o)) + '</p>' +
        '<ul>' + o.items.map(function (i) {
          return '<li>' + esc(i.name) + ' × ' + i.qty + ' — ' + esc(i.catName) +
            (i.details ? '<br /><small>' + esc(i.details) + '</small>' : '') + '</li>';
        }).join('') + '</ul>' +
        (o.details ? '<p class="mz-order-details">تفاصيل: ' + esc(o.details) + '</p>' : '') + '</article>';
    }).join('');
  }
  function orderMessage(o) {
    var lines = ['السلام عليكم، أنا ' + o.name + ' — طلب جديد من مكتبة ماز داخل مَدار (' + o.id + ')', ''];
    o.items.forEach(function (i, n) {
      lines.push((n + 1) + ') ' + i.name + (i.code ? ' [' + i.code + ']' : '') + ' × ' + i.qty + ' — ' + i.catName +
        (i.type === 'custom' ? ' (مخصص — مقدم يحدد عند تأكيد الطلب)' : i.type === 'ready' ? ' (جاهز — دفع عند الاستلام)' : ' (خدمة بالطلب)'));
      if (i.details) lines.push('   المواصفات: ' + i.details);
    });
    lines.push('', 'مدينة الاستلام: ' + o.city, 'طريقة الاستلام: ' + methodLabel(o));
    if (o.deliveryMethod === 'lemon-delivery') {
      lines.push('العنوان التفصيلي: ' + (o.address || ''));
      lines.push('التوصيل بواسطة ليمون دليفري — رسوم التوصيل تُأكد مع الطلب');
    }
    lines.push('رقم التواصل: ' + o.phone);
    if (o.details) lines.push('تفاصيل: ' + o.details);
    if (o.fileName) lines.push('ملف للطباعة/التصميم: ' + o.fileName + ' (هبعته مع الرسالة)');
    lines.push('', 'برجاء تأكيد السعر النهائي وموعد الاستلام قبل التنفيذ.');
    return lines.join('\n');
  }
  /* ================= ليمون دليفري: مهمة توصيل للكابتن ================= */
  var LEMON_DELIVERY_URL = 'https://lemonstore2026-maker.github.io/lemon-delivery/';
  function methodLabel(o) {
    if (o.deliveryMethod === 'lemon-delivery') return 'توصيل ليمون دليفري لباب البيت';
    if (o.deliveryMethod === 'pickup') return 'استلام من نقطة / محل — يُتفق عليها عند التأكيد';
    return 'طريقة الاستلام غير محددة (طلب قبل ربط ليمون دليفري)';
  }
  function deliveryStatusLabel(o) {
    return o.deliveryStatus || 'بانتظار التأكيد';
  }
  function deliveryTaskMessage(o) {
    var lines = ['مهمة توصيل — ليمون دليفري', 'طلب مكتبة ماز: ' + o.id, '',
      'العميل: ' + o.name, 'رقم التواصل: ' + o.phone,
      'المدينة: ' + o.city,
      'العنوان: ' + (o.address || 'يُؤكد مع العميل عند تأكيد الطلب'), '', 'البنود:'];
    o.items.forEach(function (i, n) {
      lines.push((n + 1) + ') ' + i.name + ' × ' + i.qty + ' — ' + i.catName);
      if (i.details) lines.push('   المواصفات: ' + i.details);
    });
    lines.push('',
      'المبلغ المطلوب تحصيله عند الاستلام: يُحدد عند تأكيد الطلب',
      'رسوم التوصيل: تُأكد مع الطلب',
      'ملاحظات: ' + (o.details || 'لا يوجد'),
      '',
      'تنبيه: لا تتحرك قبل تأكيد الإدارة للطلب والسعر النهائي.');
    return lines.join('\n');
  }

  /* ================= قاعدة البيانات (Supabase) مع fallback محلي صادق =================
     لو جداول مكتبة ماز لسه ما اتشغلتش، الكتالوج المحلي والطلب المحلي
     والواتساب اليدوي يفضلوا شغالين زي ما هما من غير ما الطلب يضيع. */
  var mazDb = null, mazDbReady = false;
  try {
    var cfg = window.AL_MANSSA_CONFIG || {};
    if (cfg.supabaseUrl && cfg.supabaseAnonKey && window.MadarAuth) mazDb = window.MadarAuth.createClient();
  } catch (e) { mazDb = null; }
  function hydrateCatalog() {
    if (!mazDb) return;
    mazDb.from('maz_products')
      .select('id,code,category_id,subcategory,name_ar,description_ar,product_type,price_egp,is_featured')
      .eq('is_published', true)
      .then(function (res) {
        if (res.error || !res.data || !res.data.length) return; /* fallback: المحلي كما هو */
        var seen = {};
        res.data.forEach(function (row) {
          seen[row.id] = true;
          var p = prodById(row.id);
          if (!p) {
            if (!catById(row.category_id)) return;
            p = { id: row.id, cat: row.category_id, sub: row.subcategory || '', name: row.name_ar,
              desc: row.description_ar || '', type: row.product_type, art: 'notebook',
              c: ['#142B4A', '#F6C945'], variants: [] };
            PRODUCTS.push(p);
          }
          p.code = row.code || p.code;
          p.name = row.name_ar || p.name;
          p.desc = row.description_ar || p.desc;
          p.sub = row.subcategory || p.sub;
          p.type = row.product_type || p.type;
          p.price = row.price_egp;
          p.hot = !!row.is_featured || p.hot;
          p.hidden = false;
        });
        PRODUCTS.forEach(function (p) { if (!seen[p.id]) p.hidden = true; });
        mazDbReady = true;
        return mazDb.from('maz_product_variants')
          .select('product_id,code,name_ar,unit_ar,note_ar,price_egp,stock_qty,sort_order')
          .order('sort_order');
      })
      .then(function (res) {
        if (!res || res.error || !res.data) return;
        var byCode = {};
        PRODUCTS.forEach(function (p) { p.variants.forEach(function (v) { byCode[v.code] = v; }); });
        res.data.forEach(function (row) {
          var v = byCode[row.code];
          if (v) { v.price = row.price_egp; v.stock = row.stock_qty; return; }
          var p = prodById(row.product_id);
          if (p) p.variants.push({ code: row.code, name: row.name_ar, unit: row.unit_ar || '',
            note: row.note_ar || '', price: row.price_egp, stock: row.stock_qty });
        });
      })
      .then(function () { if (mazDbReady) { renderShop(); renderHot(); renderFavorites(); } })
      .catch(function () { /* fallback صامت: الكتالوج المحلي */ });
  }
  function variantCodeOf(item) {
    var m = /\[([A-Z0-9-]+-V\d+)\]/.exec(item.details || '');
    return m ? m[1] : null;
  }
  /* تسجيل الطلب في قاعدة البيانات كـ«جديد» بلا إجمالي/دفع مؤكد.
     يرجع Promise<boolean> — الفشل لا يضيّع الطلب (محلي + واتساب). */
  function submitOrderToDb(order) {
    if (!mazDb) return Promise.resolve(false);
    var row = {
      id: order.id, customer_name: order.name, phone_whatsapp: order.phone,
      city: order.city, delivery_method: order.deliveryMethod,
      address_text: order.address || null, status: 'new',
      payment_method: order.items.some(function (i) { return i.type === 'custom'; }) ? 'deposit' : 'cod',
      payment_confirmed: false,
      notes: [order.details, order.fileName ? 'ملف عند العميل: ' + order.fileName + ' (يُرسل واتساب)' : '']
        .filter(Boolean).join(' · ') || null
    };
    return mazDb.from('maz_orders').insert(row).then(function (res) {
      if (res.error) return false;
      var items = order.items.map(function (i) {
        var p = i.id && prodById(i.id) ? i.id : null;
        return { order_id: order.id, product_id: p, product_code: i.code || null,
          variant_code: variantCodeOf(i), name_snapshot: i.name,
          item_type: i.type, qty: i.qty, unit_price_egp: null,
          details: { cat: i.cat, catName: i.catName, sub: i.sub || '', text: i.details || '' } };
      });
      return mazDb.from('maz_order_items').insert(items).then(function (r2) {
        if (r2.error) return false;
        var extra = [];
        order.items.forEach(function (i) {
          if (i.cat === 'printing' || i.cat === 'selfprint')
            extra.push(mazDb.from('maz_print_requests').insert(
              { order_id: order.id, status: 'new', specs: { name: i.name, code: i.code || null, qty: i.qty, text: i.details || '' } }));
          if (i.type === 'custom')
            extra.push(mazDb.from('maz_custom_requests').insert(
              { order_id: order.id, product_id: (i.id && prodById(i.id)) ? i.id : null,
                approved_by_customer: false,
                customization: { name: i.name, code: i.code || null, qty: i.qty, text: i.details || '' } }));
        });
        return Promise.all(extra).then(function () { return true; }, function () { return true; });
      });
    }).catch(function () { return false; });
  }

  function initForm() {
    var fileInput = $('#mz-file');
    function syncMethod() {
      var m = document.querySelector('input[name="mz-method"]:checked');
      var isDelivery = !m || m.value === 'lemon-delivery';
      var addrField = $('#mz-address-field');
      if (addrField) addrField.hidden = !isDelivery;
      var addrInput = $('#mz-address');
      if (addrInput) addrInput.required = isDelivery;
    }
    document.querySelectorAll('input[name="mz-method"]').forEach(function (r) {
      r.addEventListener('change', syncMethod);
    });
    syncMethod();
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      $('#mz-file-note').textContent = f
        ? 'الملف المختار: ' + f.name + ' — اسمه هيتسجل في الطلب، وهتبعته بنفسك مع رسالة الواتساب.'
        : 'اختيار الملف هنا لتسجيل اسمه في الطلب فقط — هتبعته بنفسك مع رسالة الواتساب.';
    });
    $('#mz-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var err = $('#mz-form-error');
      var name = $('#mz-name').value.trim();
      var phone = $('#mz-phone').value.replace(/[\s-]/g, '');
      var city = $('#mz-city').value;
      var methodEl = document.querySelector('input[name="mz-method"]:checked');
      var deliveryMethod = methodEl ? methodEl.value : 'lemon-delivery';
      var address = ($('#mz-address') || {}).value ? $('#mz-address').value.trim() : '';
      var details = $('#mz-details').value.trim();
      var file = fileInput.files && fileInput.files[0];
      function fail(msg) { err.textContent = msg; err.hidden = false; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      err.hidden = true;
      if (!cart.length) return fail('سلتك فاضية — ضيف منتج واحد على الأقل من المتجر قبل تجهيز الطلب.');
      if (!name) return fail('اكتب الاسم عشان نعرف الطلب باسم مين.');
      if (!/^01[0-9]{9}$/.test(phone)) return fail('رقم التواصل لازم يكون رقم موبايل مصري صحيح من 11 رقم يبدأ بـ 01.');
      if (!city) return fail('اختر مدينة الاستلام: ههيا أو أبو كبير أو الزقازيق.');
      if (deliveryMethod === 'lemon-delivery' && !address) return fail('اكتب العنوان التفصيلي (شارع وعلامة مميزة) عشان كابتن ليمون دليفري يوصلك لباب البيت.');

      var now = new Date();
      var order = {
        id: 'MZ-' + now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') +
          String(now.getDate()).padStart(2, '0') + '-' + String(now.getTime()).slice(-5),
        name: name, phone: phone, city: city, details: details,
        deliveryMethod: deliveryMethod,
        address: deliveryMethod === 'lemon-delivery' ? address : '',
        deliveryStatus: 'بانتظار التأكيد',
        fileName: file ? file.name : '',
        items: cart.map(function (i) { return { id: i.id || '', code: i.code || '', cat: i.cat, catName: i.catName, sub: i.sub || '', name: i.name, type: i.type, qty: i.qty, details: i.details || '', art: i.art || '' }; }),
        status: 'بانتظار التأكيد',
        dateLabel: now.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
        createdAt: now.toISOString()
      };
      orders.push(order); save('maz-orders', orders);
      cart = []; save('maz-cart', cart);
      renderCart(); renderOrders();
      submitOrderToDb(order).then(function (saved) {
        order.dbSaved = saved;
        order.status = saved ? 'جديد — وصل للإدارة' : 'بانتظار التأكيد';
        save('maz-orders', orders); renderOrders();
        var note = document.getElementById('mz-db-note');
        if (note) note.innerHTML = saved
          ? 'طلبك <b>اتسجل في إدارة مكتبة ماز</b> برقمه وحالته «جديد»، ولسه ابعت رسالة الواتساب الجاهزة عشان التأكيد يمشي أسرع.'
          : 'طلبك محفوظ على جهازك بحالة <b>«بانتظار التأكيد»</b>، ولسه ما وصلش للإدارة — ابعت الرسالة الجاهزة دي واتساب بنفسك عشان يبدأ التأكيد.';
      });

      var msg = orderMessage(order);
      var hasCustom = order.items.some(function (i) { return i.type === 'custom'; });
      var box = $('#mz-confirm');
      box.hidden = false;
      box.innerHTML =
        '<h3>طلبك اتجهز يا ' + esc(name.split(' ')[0]) + ' — رقم ' + esc(order.id) + '</h3>' +
        '<p id="mz-db-note">طلبك اتجهز ومحفوظ على جهازك، وبيتسجل في الإدارة دلوقتي… ' +
        'ابعت الرسالة الجاهزة دي واتساب بنفسك عشان يبدأ التأكيد' +
        (hasCustom ? '، والمقدم للبنود المخصصة هيتحدد معاك عند تأكيد الطلب' : '') +
        '. السعر النهائي يتأكد معاك قبل أي تنفيذ، ولا يُرسل أي شيء تلقائيًا.</p>' +
        '<div class="mz-wa-text">' + esc(msg) + '</div>' +
        '<div class="mz-confirm-actions">' +
        '<a class="mz-btn mz-btn-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">افتح واتساب وابعت بنفسك</a>' +
        '<button type="button" class="mz-btn mz-btn-copy" id="mz-copy-btn">انسخ نص الطلب</button>' +
        '<a class="mz-btn mz-btn-ghost-dark" href="#my-orders">شوف طلباتي</a></div>' +
        (order.deliveryMethod === 'lemon-delivery'
          ? '<div class="mz-lemon-task">' +
            '<h4>مهمة توصيل ليمون دليفري</h4>' +
            '<p>دي مهمة الكابتن جاهزة بالعنوان والبنود. <b>تُرسل يدويًا بعد تأكيد الإدارة للطلب والسعر النهائي</b> — لا إرسال تلقائي، والمبلغ المطلوب تحصيله ورسوم التوصيل يُحددان عند تأكيد الطلب. ' +
            '<a href="' + LEMON_DELIVERY_URL + '" target="_blank" rel="noopener">تطبيق ليمون دليفري</a></p>' +
            '<div class="mz-wa-text mz-lemon-text">' + esc(deliveryTaskMessage(order)) + '</div>' +
            '<div class="mz-confirm-actions">' +
            '<button type="button" class="mz-btn mz-btn-lemon" id="mz-copy-task-btn">انسخ مهمة التوصيل</button>' +
            '<a class="mz-btn mz-btn-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(deliveryTaskMessage(order)) + '">واتساب للكابتن — اختر جهة الإرسال</a>' +
            '</div></div>'
          : '<p class="mz-pickup-note">اخترت الاستلام من نقطة / محل — نقطة الاستلام يُتفق عليها عند تأكيد الطلب، فلا توجد مهمة توصيل ليمون دليفري لهذا الطلب.</p>');
      $('#mz-copy-btn').addEventListener('click', function () {
        var done = function () { toast('اتنسخ نص الطلب — الصقه في واتساب وابعه بنفسك'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(msg).then(done, function () { toast('انسخ النص يدويًا من المربع اللي فوق'); });
        } else toast('انسخ النص يدويًا من المربع اللي فوق');
      });
      var taskBtn = $('#mz-copy-task-btn');
      if (taskBtn) taskBtn.addEventListener('click', function () {
        var taskMsg = deliveryTaskMessage(order);
        var doneTask = function () { toast('اتنسخت مهمة توصيل ليمون دليفري — ابعتها للكابتن بعد تأكيد الإدارة'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(taskMsg).then(doneTask, function () { toast('انسخ مهمة التوصيل يدويًا من المربع اللي فوق'); });
        } else toast('انسخ مهمة التوصيل يدويًا من المربع اللي فوق');
      });
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('طلبك اتجهز ومحفوظ على جهازك');
    });
  }


  /* ================= الطباعة الذاتية: مهيئ طلب ================= */
  function spVal(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }
  function spSpecs() {
    var pages = Math.max(0, parseInt(($('#sp-pages') || {}).value, 10) || 0);
    var copies = Math.max(0, parseInt(($('#sp-copies') || {}).value, 10) || 0);
    var fileEl = $('#sp-file');
    var file = fileEl && fileEl.files && fileEl.files[0];
    return {
      type: spVal('sp-type'), size: spVal('sp-size'), color: spVal('sp-color'),
      sides: spVal('sp-sides'), paper: spVal('sp-paper'), binding: spVal('sp-binding'), finish: spVal('sp-finish'),
      pages: pages, copies: copies,
      city: ($('#sp-city') || {}).value || '',
      notes: (($('#sp-notes') || {}).value || '').trim(),
      fileName: file ? file.name : ''
    };
  }
  function spSummaryText(sp) {
    var parts = [
      'النوع: ' + sp.type, 'المقاس: ' + sp.size, sp.color, sp.sides,
      'عدد الصفحات: ' + (sp.pages || '—'), 'عدد النسخ: ' + (sp.copies || '—'),
      'الورق: ' + sp.paper, 'التجليد: ' + sp.binding, 'التغليف: ' + (sp.finish || 'بدون تغليف'),
      'مدينة التوصيل: ' + (sp.city || 'لسه ما اخترتش')
    ];
    if (sp.fileName) parts.push('الملف: ' + sp.fileName + ' (يُرسل واتساب عند التأكيد)');
    if (sp.notes) parts.push('ملاحظات: ' + sp.notes);
    return parts.join(' · ');
  }
  function renderSpSummary() {
    var sp = spSpecs();
    var box = $('#sp-summary');
    if (!box) return;
    box.innerHTML =
      '<div class="mz-sp-sum-row"><span>نوع الطباعة</span><b>' + esc(sp.type) + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>المقاس</span><b>' + esc(sp.size) + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>الألوان</span><b>' + esc(sp.color) + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>الوجوه</span><b>' + esc(sp.sides) + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>الصفحات × النسخ</span><b>' + (sp.pages || '—') + ' صفحة × ' + (sp.copies || '—') + ' نسخة</b></div>' +
      '<div class="mz-sp-sum-row"><span>نوع الورق</span><b>' + esc(sp.paper) + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>التجليد</span><b>' + esc(sp.binding) + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>التغليف والتشطيب</span><b>' + esc(sp.finish || 'بدون تغليف') + '</b></div>' +
      '<div class="mz-sp-sum-row"><span>مدينة التوصيل</span><b>' + esc(sp.city || 'لسه ما اخترتش') + '</b></div>' +
      (sp.fileName ? '<div class="mz-sp-sum-row"><span>الملف</span><b>' + esc(sp.fileName) + '</b></div>' : '') +
      (sp.notes ? '<div class="mz-sp-sum-row"><span>ملاحظاتك</span><b>' + esc(sp.notes) + '</b></div>' : '') +
      '<p class="mz-sp-price">السعر النهائي عند تأكيد الطلب حسب المواصفات — يوصلك للتأكيد قبل أي تنفيذ، والدفع عند الاستلام أو بمقدم حسب ما يتفق عليه عند التأكيد.</p>';
  }
  function openSelfPrint(type) {
    if (type) {
      document.querySelectorAll('input[name="sp-type"]').forEach(function (r) {
        r.checked = r.value === type;
      });
      renderSpSummary();
    }
    var sec = document.getElementById('self-print');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function initSelfPrint() {
    var form = $('#mz-sp-form');
    if (!form) return;
    form.addEventListener('input', renderSpSummary);
    form.addEventListener('change', renderSpSummary);
    renderSpSummary();
    $('#sp-add').addEventListener('click', function () {
      var sp = spSpecs();
      var err = $('#sp-error');
      function fail(msg) { err.textContent = msg; err.hidden = false; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      err.hidden = true;
      if (!sp.pages || sp.pages < 1) return fail('اكتب عدد الصفحات — رقم واحد على الأقل.');
      if (!sp.copies || sp.copies < 1) return fail('اكتب عدد النسخ — نسخة واحدة على الأقل.');
      if (!sp.city) return fail('اختر مدينة التوصيل: ههيا أو أبو كبير أو الزقازيق.');
      cart.push({
        id: 'self-print-' + Date.now(), cat: 'selfprint', catName: 'الطباعة الذاتية',
        sub: sp.type, name: 'MAZ PRINT — ' + sp.type + ' ' + sp.size + ' ' + sp.color,
        type: 'service', qty: 1, art: 'printer', details: spSummaryText(sp)
      });
      save('maz-cart', cart);
      renderCart();
      var citySel = $('#mz-city');
      if (citySel && !citySel.value) citySel.value = sp.city;
      toast('اتضاف طلب الطباعة الذاتية بمواصفاته لسلتك');
      openDrawer();
    });
  }


  /* ================= قائمة «تسوق بالأقسام» ================= */
  function renderMega() {
    var box = $('#mz-mega-list');
    if (!box) return;
    box.innerHTML = CATS.map(function (c) {
      var n = PRODUCTS.filter(function (p) { return p.cat === c.id; }).length;
      var st = CAT_STYLE[c.id] || CAT_STYLE.all;
      return '<div class="mz-mega-cat">' +
        '<button type="button" class="mz-mega-head mz-row" data-megacat="' + c.id + '" style="--p:' + st.bg + ';--c:' + st.c + '" aria-expanded="false">' +
        '<span class="mz-row-ic">' + catIcon(c.id) + '</span>' +
        '<span class="mz-row-label">' + esc(c.name) + ' <small>(' + n + ' منتج)</small></span>' +
        '<span class="mz-row-arrow" aria-hidden="true">‹</span></button>' +
        '<div class="mz-mega-subs" hidden>' +
        '<button type="button" data-megasub-cat="' + c.id + '" data-megasub="all">كل ' + esc(c.name) + '</button>' +
        c.subs.map(function (sub) {
          var sn = PRODUCTS.filter(function (p) { return p.cat === c.id && p.sub === sub; }).length;
          return '<button type="button" data-megasub-cat="' + c.id + '" data-megasub="' + esc(sub) + '">' + esc(sub) + ' <small>(' + sn + ')</small></button>';
        }).join('') + '</div></div>';
    }).join('');
    box.querySelectorAll('[data-megacat]').forEach(function (b) {
      b.addEventListener('click', function () {
        var subs = b.parentElement.querySelector('.mz-mega-subs');
        var open = subs.hidden;
        box.querySelectorAll('.mz-mega-subs').forEach(function (x) { x.hidden = true; });
        box.querySelectorAll('[data-megacat]').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
        subs.hidden = !open;
        b.setAttribute('aria-expanded', String(open));
        if (!open) { closeMega(); selectCat(b.dataset.megacat, true); }
      });
    });
    box.querySelectorAll('[data-megasub]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.cat = b.dataset.megasubCat;
        state.sub = b.dataset.megasub;
        closeMega();
        renderShop();
        document.getElementById('shop')
          .scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }
  function closeMega() {
    var panel = $('#mz-mega');
    if (panel) panel.hidden = true;
    var btn = $('#mz-mega-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function initMega() {
    var btn = $('#mz-mega-btn'), panel = $('#mz-mega');
    if (!btn || !panel) return;
    renderMega();
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
      btn.setAttribute('aria-expanded', String(!panel.hidden));
    });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !panel.contains(e.target)) closeMega();
    });
  }

  /* ================= بدء وروابط عميقة ================= */
  function initEducation() {
    var form = $('#mz-edu-form'); if (!form) return;
    var eduFile = $('#edu-file'), eduPreview = $('#edu-preview'), eduPreviewUrl = '';
    if (eduFile && eduPreview) eduFile.addEventListener('change', function () {
      var f = eduFile.files && eduFile.files[0];
      if (eduPreviewUrl) { URL.revokeObjectURL(eduPreviewUrl); eduPreviewUrl = ''; }
      if (!f) { eduPreview.hidden = true; eduPreview.innerHTML = ''; return; }
      if (/^image\//.test(f.type)) {
        eduPreviewUrl = URL.createObjectURL(f);
        eduPreview.innerHTML = '<img src="' + eduPreviewUrl + '" alt="معاينة صورة قائمة المدرسة" />' +
          '<small>' + esc(f.name) + ' — معاينة محلية، والملف يرسل واتساب عند التأكيد</small>';
      } else {
        eduPreview.innerHTML = '<small>الملف المختار: ' + esc(f.name) + ' — يرسل واتساب عند التأكيد</small>';
      }
      eduPreview.hidden = false;
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var stage = $('#edu-stage').value, grade = $('#edu-grade').value.trim();
      var list = $('#edu-list').value.trim();
      var fileEl = $('#edu-file'), file = fileEl && fileEl.files && fileEl.files[0];
      var err = $('#edu-error');
      function fail(m) { err.textContent = m; err.hidden = false; }
      err.hidden = true;
      if (!stage) return fail('اختر المرحلة الدراسية.');
      if (!grade) return fail('اكتب الصف الدراسي.');
      if (!list && !file) return fail('اكتب بنود القائمة أو اختر صورة/ملف القائمة.');
      var alt = (document.querySelector('input[name="edu-alt"]:checked') || {}).value || '';
      var del = (document.querySelector('input[name="edu-delivery"]:checked') || {}).value || '';
      var details = 'المرحلة: ' + stage + ' · الصف: ' + grade +
        (list ? ' · القائمة: ' + list.replace(/\n+/g, '، ') : '') +
        (file ? ' · ملف القائمة: ' + file.name + ' (يُرسل واتساب عند التأكيد)' : '') +
        ' · البدائل: ' + alt + ' · الاستلام: ' + del;
      cart.push({ id:'edu-list-' + Date.now(), cat:'school', catName:'MAZ EDUCATION', sub:'تجهيز قائمة مدرسة',
        name:'طلب تجهيز قائمة مدرسة — ' + grade, type:'custom', qty:1, art:'notebook', details:details });
      save('maz-cart', cart); renderCart();
      toast('اتضاف طلب تجهيز القائمة لسلتك');
      openDrawer();
    });
  }
  function renderSuggest(q) {
    var box = $('#mz-suggest'); if (!box) return;
    q = norm(q);
    if (!q || q.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = PRODUCTS.filter(function (p) {
      return norm(p.name + ' ' + p.code + ' ' + catById(p.cat).name + ' ' + (p.kw || '')).indexOf(q) !== -1;
    }).slice(0, 6);
    if (!hits.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = hits.map(function (p) {
      return '<button type="button" role="option" data-suggest="' + p.id + '"><b>' + esc(p.name) + '</b>' +
        '<small>' + esc(catById(p.cat).name) + ' · <span dir="ltr">' + p.code + '</span></small></button>';
    }).join('');
    box.querySelectorAll('[data-suggest]').forEach(function (b) {
      b.addEventListener('click', function () { box.hidden = true; openQuick(b.dataset.suggest); });
    });
  }
  function init() {
    renderStorefronts();
    renderFavorites();
    syncFavButtons();
    initEducation();
    renderPromos();
    renderHot();
    renderShop();
    renderCart();
    renderOrders();
    hydrateCatalog();
    initForm();
    initSelfPrint();
    initMega();

    var searchToggle = $('#mz-search-toggle');
    if (searchToggle) searchToggle.addEventListener('click', function () {
      var form = $('#mz-search-form');
      form.hidden = !form.hidden;
      searchToggle.setAttribute('aria-expanded', String(!form.hidden));
      searchToggle.setAttribute('aria-label', form.hidden ? 'فتح البحث' : 'إغلاق البحث');
      if (!form.hidden) $('#mz-search').focus();
      else $('#mz-suggest').hidden = true;
    });
    var searchTimer = null;
    $('#mz-search').addEventListener('input', function (e) {
      clearTimeout(searchTimer);
      renderSuggest(e.target.value);
      searchTimer = setTimeout(function () { state.q = e.target.value.trim(); if (state.q) { state.cat = 'all'; state.sub = 'all'; state.store = 'all'; renderStorefronts(); } renderShop(); }, 160);
    });
    $('#mz-search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.q = $('#mz-search').value.trim();
      $('#mz-suggest').hidden = true;
      if (state.q) { state.cat = 'all'; state.sub = 'all'; state.store = 'all'; renderStorefronts(); }
      renderShop();
      document.getElementById('shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.querySelectorAll('#mz-type-filters button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.type = b.dataset.type;
        document.querySelectorAll('#mz-type-filters button').forEach(function (x) {
          x.classList.toggle('is-active', x === b);
        });
        renderShop();
      });
    });
    $('#mz-sort').addEventListener('change', function (e) { state.sort = e.target.value; renderShop(); });
    $('#mz-clear').addEventListener('click', clearFilters);
    $('#mz-no-results-clear').addEventListener('click', clearFilters);

    $('#mz-cart-btn').addEventListener('click', openDrawer);
    $('#mz-drawer-close').addEventListener('click', closeDrawer);
    $('#mz-overlay').addEventListener('click', closeDrawer);
    $('#mz-drawer-continue').addEventListener('click', closeDrawer);
    $('#mz-drawer-checkout').addEventListener('click', function () {
      closeDrawer();
      document.getElementById('checkout').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#mz-modal-close').addEventListener('click', closeQuick);
    $('#mz-modal').addEventListener('click', function (e) { if (e.target === this) closeQuick(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeQuick(); closeDrawer(); closeMega(); }
    });

    var params = new URLSearchParams(location.search);
    var catParam = params.get('cat');
    var alias = catParam && CAT_ALIASES[catParam];
    if (alias) { state.cat = alias.cat; if (alias.sub) state.sub = alias.sub; }
    else if (catParam && catById(catParam)) { state.cat = catParam; }
    var subParam = params.get('sub');
    if (subParam && state.cat !== 'all' && catById(state.cat).subs.indexOf(subParam) !== -1) state.sub = subParam;
    var qParam = params.get('q');
    if (qParam) { state.q = qParam; $('#mz-search').value = qParam; $('#mz-search-form').hidden = false; }
    if (catParam || qParam) renderShop();
    var storeParam = params.get('store');
    if (storeParam && STOREFRONTS.some(function (x) { return x.id === storeParam && !x.edu; })) { state.store = storeParam; renderStorefronts(); renderShop(); }
    var quickParam = params.get('quick');
    if (quickParam && prodById(quickParam)) openQuick(quickParam);
    if (params.get('cart') === '1') openDrawer();
    if (catParam === 'selfprint') setTimeout(function () { openSelfPrint(subParam || ''); }, 350);
  }
  init();
})();

/* sticky-all-20261227: هيدر ثابت مدمج عند التمرير */
(function(){var h=document.querySelector('.mz-header');if(!h)return;
  var on=function(){h.classList.toggle('is-stuck',window.scrollY>40)};
  window.addEventListener('scroll',on,{passive:true});on();})();

/* ظهور تحريري متتابع + مغناطيسية خفيفة (2026-12-29) */
(function(){
  var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tag(root){
    root.querySelectorAll('.mz-section-head,.mz-card,.mz-need,.mz-cat-card').forEach(function(el,i){
      if(!el.hasAttribute('data-mz-reveal')){el.setAttribute('data-mz-reveal','');el.style.setProperty('--mz-i',i%6);}
    });
  }
  tag(document);
  if(reduced||!('IntersectionObserver' in window)){
    document.querySelectorAll('[data-mz-reveal]').forEach(function(el){el.classList.add('in')});
  }else{
    var io=new IntersectionObserver(function(es){es.forEach(function(en){
      if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}
    })},{threshold:.08,rootMargin:'0px 0px -4% 0px'});
    document.querySelectorAll('[data-mz-reveal]').forEach(function(el){io.observe(el)});
    new MutationObserver(function(){tag(document);
      document.querySelectorAll('[data-mz-reveal]:not(.in)').forEach(function(el){io.observe(el)});
    }).observe(document.body,{childList:true,subtree:true});
  }
  if(!reduced&&matchMedia('(hover:hover) and (pointer:fine)').matches){
    document.addEventListener('pointermove',function(e){
      var b=e.target.closest&&e.target.closest('.mz-hero-actions .mz-btn');
      document.querySelectorAll('.mz-magnet').forEach(function(el){if(el!==b){el.classList.remove('mz-magnet');el.style.transform='';}});
      if(!b)return;
      var r=b.getBoundingClientRect();
      b.classList.add('mz-magnet');
      b.style.transform='translate('+((e.clientX-(r.left+r.width/2))/r.width*6)+'px,'+((e.clientY-(r.top+r.height/2))/r.height*5-2)+'px)';
    },{passive:true});
  }
})();
