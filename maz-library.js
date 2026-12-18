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
    { id: 'supplies', color: '#0174E9', name: 'أدوات مدرسية وقرطاسية',
      desc: 'دفاتر وأقلام وألوان وأدوات هندسة ومقالم وملفات — كل قرطاسية الطالب والمعلم.',
      subs: ['دفاتر وكراسات', 'أدوات كتابة', 'رسم وتلوين', 'أدوات هندسية', 'مقالم وتنظيم', 'ملفات وحافظات', 'أدوات مكتبية ومعلم'] },
    { id: 'printing', color: '#087F83', name: 'طباعة وتصوير وتجليد وأعمال طالب',
      desc: 'مذكرات وملازم وأبحاث ومشاريع ولوحات — ابعت ملفك واستلم شغلك جاهز.',
      subs: ['طباعة مذكرات وملازم', 'تصوير أوراق', 'تجليد وتغليف', 'أبحاث ومشاريع', 'لوحات ووسائل تعليمية'] },
    { id: 'custom', color: '#E4572E', name: 'طباعة مخصصة وهدايا',
      desc: 'هدية باسم وصورة من اختيارك، بمعاينة واعتماد قبل التنفيذ.',
      subs: ['أكواب ومجات', 'ملابس مطبوعة', 'إكسسوارات مخصصة', 'صور وذكريات', 'نوتات بالاسم'] },
    { id: 'promo', color: '#7C4DBE', name: 'هدايا دعائية بالكميات',
      desc: 'هدايا بشعار مدرستك أو أكاديميتك أو محلك، بكميات وعرض سعر مكتوب.',
      subs: ['هدايا بشعار الجهة', 'أقلام ونوتات دعائية', 'شنط مطبوعة', 'هدايا مناسبات'] },
    { id: 'shields', color: '#B8860B', name: 'دروع وكؤوس وأوشحة وشهادات',
      desc: 'تكريم يليق بالمتفوقين — أسماء ومعاينة واعتماد قبل التنفيذ.',
      subs: ['دروع تكريم', 'كؤوس وميداليات', 'أوشحة تخرج وتفوق', 'شهادات تقدير'] },
    { id: 'uniform', color: '#0E7C61', name: 'زي وشنط',
      desc: 'يونيفورم وشنط ومستلزمات مدرسية للطالب من أول يوم دراسة.',
      subs: ['زي مدرسي', 'شنط مدرسية', 'زمزميات ولانش بوكس', 'إكسسوارات مدرسية'] },
    { id: 'games', color: '#5B2EE5', name: 'ألعاب وإلكترونيات',
      desc: 'ألعاب إلكترونية وبلايستيشن ولابتوب وإكسسوارات موبايل — التوفر والموديل والسعر يتأكدوا معاك قبل التنفيذ.',
      subs: ['ألعاب إلكترونية', 'بلايستيشن', 'لابتوب وإكسسواراته', 'إكسسوارات موبايل'] },
    { id: 'selfprint', color: '#C2185B', name: 'الطباعة الذاتية',
      desc: 'حدد طباعتك بنفسك: النوع والمقاس والألوان والنسخ والتجليد، وتوصلك لمدينتك.',
      subs: ['مستندات ومذكرات', 'صور', 'ملصقات', 'كتب وملازم'] }
  ];

  /* type: ready جاهز (عند الاستلام) · custom مخصص (بمقدم) · service خدمة بالطلب */
  var PRODUCTS = [
    /* أدوات مدرسية وقرطاسية */
    { id: 'p-notebooks', cat: 'supplies', sub: 'دفاتر وكراسات', name: 'كراسات مسطرة ومربعات', desc: 'كراسات عربي وإنجليزي ومربعات بمقاسات وأعداد حسب المرحلة.', type: 'ready', art: 'notebook', c: ['#0174E9', '#FFD500'], hot: true },
    { id: 'p-pens', cat: 'supplies', sub: 'أدوات كتابة', name: 'طقم أقلام كتابة', desc: 'أقلام رصاص وجاف وحبر بألوان أساسية للطالب والمعلم.', type: 'ready', art: 'pens', c: ['#087F83', '#F16B70'], hot: true },
    { id: 'p-colors', cat: 'supplies', sub: 'رسم وتلوين', name: 'علبة ألوان خشبية وفلوماستر', desc: 'ألوان خشب وفلوماستر وشمع للرسم والأنشطة الفنية.', type: 'ready', art: 'colors', c: ['#E4572E', '#12AFA5'], hot: true },
    { id: 'p-geometry', cat: 'supplies', sub: 'أدوات هندسية', name: 'علبة هندسة كاملة', desc: 'مسطرة ومثلثات ومنقلة وبرجل في علبة واحدة مرتبة.', type: 'ready', art: 'geometry', c: ['#7C4DBE', '#FFD500'] },
    { id: 'p-pencilcase', cat: 'supplies', sub: 'مقالم وتنظيم', name: 'مقلمة مدرسية', desc: 'مقلمة بسحاب وجيوب داخلية تنظم أقلام الطالب وأدواته.', type: 'ready', art: 'pencilcase', c: ['#F16B70', '#0174E9'] },
    { id: 'p-files', cat: 'supplies', sub: 'ملفات وحافظات', name: 'ملفات وحافظات أوراق', desc: 'ملفات وحافظات شفافة ومنظمات مذكرات للطالب والمعلم.', type: 'ready', art: 'files', c: ['#12AFA5', '#E9B85B'] },
    { id: 'p-desk', cat: 'supplies', sub: 'أدوات مكتبية ومعلم', name: 'أدوات مكتبية للمعلم', desc: 'أقلام سبورة وممحاة ودباسة وأدوات مكتب للمدرسين.', type: 'ready', art: 'deskset', c: ['#0F2A44', '#FFD500'] },
    { id: 'p-paper', cat: 'supplies', sub: 'رسم وتلوين', name: 'لوحات وورق رسم', desc: 'لوحات رسم وورق مقوى وكرتون ملون للأنشطة والمشاريع.', type: 'ready', art: 'paperstack', c: ['#E9B85B', '#087F83'], isNew: true },
    /* طباعة وتصوير وتجليد */
    { id: 'p-notes-print', cat: 'printing', sub: 'طباعة مذكرات وملازم', name: 'طباعة مذكرات وملازم', desc: 'طباعة أبيض وأسود أو ملون من ملفك، بعدد النسخ اللي تحتاجه.', type: 'service', art: 'docstack', c: ['#087F83', '#FFD500'], hot: true, file: true },
    { id: 'p-copy', cat: 'printing', sub: 'تصوير أوراق', name: 'تصوير أوراق ومستندات', desc: 'تصوير مستندات وأوراق بكميات صغيرة وكبيرة بجودة واضحة.', type: 'service', art: 'copier', c: ['#0174E9', '#12AFA5'], file: true },
    { id: 'p-binding', cat: 'printing', sub: 'تجليد وتغليف', name: 'تجليد سلك وحراري', desc: 'تجليد سلك وحراري وكعب للمذكرات والأبحاث والملازم.', type: 'service', art: 'binding', c: ['#7C4DBE', '#E9B85B'] },
    { id: 'p-laminate', cat: 'printing', sub: 'تجليد وتغليف', name: 'تغليف وحماية أوراق', desc: 'تغليف حراري يحمي الشهادات واللوحات والأوراق المهمة.', type: 'service', art: 'laminate', c: ['#12AFA5', '#0174E9'], isNew: true },
    { id: 'p-research', cat: 'printing', sub: 'أبحاث ومشاريع', name: 'أبحاث ومشاريع طالب', desc: 'طباعة وتنسيق أبحاث ومشاريع وأغلفة بتصميم مرتب.', type: 'service', art: 'research', c: ['#E4572E', '#FFD500'], file: true },
    { id: 'p-board', cat: 'printing', sub: 'لوحات ووسائل تعليمية', name: 'لوحات ووسائل تعليمية', desc: 'لوحات تعليمية ووسائل ومجسمات مدرسية حسب المواصفات.', type: 'service', art: 'board', c: ['#0E7C61', '#F16B70'] },
    /* طباعة مخصصة وهدايا */
    { id: 'p-mug', cat: 'custom', sub: 'أكواب ومجات', name: 'مج مطبوع بصورتك', desc: 'صورة أو اسم أو تصميم على مج سيراميك أو حراري.', type: 'custom', art: 'mug', c: ['#E4572E', '#FFD500'], hot: true, file: true },
    { id: 'p-tshirt', cat: 'custom', sub: 'ملابس مطبوعة', name: 'تيشيرت مطبوع', desc: 'طباعة حرارية على تيشيرت بمقاس ولون من اختيارك.', type: 'custom', art: 'tshirt', c: ['#0174E9', '#F16B70'], file: true },
    { id: 'p-cap', cat: 'custom', sub: 'ملابس مطبوعة', name: 'كاب مطبوع بالاسم', desc: 'كاب مطبوع بالاسم أو الشعار للرحلات والفرق والمناسبات.', type: 'custom', art: 'cap', c: ['#087F83', '#FFD500'], isNew: true },
    { id: 'p-keychain', cat: 'custom', sub: 'إكسسوارات مخصصة', name: 'ميدالية مخصصة بصورة', desc: 'ميدالية بصورة أو اسم، هدية صغيرة بمعنى كبير.', type: 'custom', art: 'keychain', c: ['#7C4DBE', '#12AFA5'], file: true },
    { id: 'p-photo', cat: 'custom', sub: 'صور وذكريات', name: 'صورة على خشب أو زجاج', desc: 'طباعة صورتك على خشب أو زجاج أو حجر للذكرى.', type: 'custom', art: 'photoframe', c: ['#B8860B', '#E4572E'], file: true },
    { id: 'p-namenote', cat: 'custom', sub: 'نوتات بالاسم', name: 'نوت بوك باسم الطالب', desc: 'غلاف نوت بوك مطبوع بالاسم والتصميم اللي يعجبك.', type: 'custom', art: 'namenote', c: ['#F16B70', '#FFD500'], hot: true },
    /* هدايا دعائية */
    { id: 'p-giftbox', cat: 'promo', sub: 'هدايا بشعار الجهة', name: 'هدايا بشعار مدرستك أو نشاطك', desc: 'منتجات دعائية تحمل شعار مدرسة أو أكاديمية أو نشاط تجاري.', type: 'custom', art: 'giftbox', c: ['#7C4DBE', '#FFD500'], hot: true, file: true },
    { id: 'p-promopens', cat: 'promo', sub: 'أقلام ونوتات دعائية', name: 'أقلام دعائية مطبوعة', desc: 'أقلام مطبوعة بالشعار وبيانات التواصل بكميات.', type: 'custom', art: 'promopens', c: ['#0174E9', '#E9B85B'], file: true },
    { id: 'p-promonote', cat: 'promo', sub: 'أقلام ونوتات دعائية', name: 'نوتات دعائية بالشعار', desc: 'نوتات وأجندات بغلاف مطبوع بهوية جهتك.', type: 'custom', art: 'promonote', c: ['#087F83', '#F16B70'], file: true },
    { id: 'p-tote', cat: 'promo', sub: 'شنط مطبوعة', name: 'شنط قماش مطبوعة', desc: 'شنط قماش عملية مطبوعة بشعارك للمناسبات والتوزيع.', type: 'custom', art: 'tote', c: ['#0E7C61', '#FFD500'], file: true },
    { id: 'p-event', cat: 'promo', sub: 'هدايا مناسبات', name: 'هدايا مناسبات بالكميات', desc: 'كميات للمناسبات والتكريمات والفعاليات بمواصفات موحدة.', type: 'custom', art: 'eventgifts', c: ['#E4572E', '#7C4DBE'] },
    /* دروع وكؤوس وأوشحة وشهادات */
    { id: 'p-shield', cat: 'shields', sub: 'دروع تكريم', name: 'درع تكريم خشب وكريستال', desc: 'دروع محفورة أو مطبوعة بالاسم والمناسبة وشعار الجهة.', type: 'custom', art: 'shield', c: ['#B8860B', '#0F2A44'], hot: true },
    { id: 'p-acrylic', cat: 'shields', sub: 'دروع تكريم', name: 'درع أكريليك', desc: 'درع أكريليك شفاف بطباعة ملونة وتصميم حسب المناسبة.', type: 'custom', art: 'acrylic', c: ['#12AFA5', '#E9B85B'], isNew: true },
    { id: 'p-trophy', cat: 'shields', sub: 'كؤوس وميداليات', name: 'كأس بطولة', desc: 'كؤوس للمسابقات والأنشطة الرياضية والعلمية بأحجام مختلفة.', type: 'custom', art: 'trophy', c: ['#E9B85B', '#B8860B'] },
    { id: 'p-medal', cat: 'shields', sub: 'كؤوس وميداليات', name: 'ميداليات تفوق', desc: 'ميداليات ذهبية وفضية وبرونزية بشريط وطباعة بالمناسبة.', type: 'custom', art: 'medal', c: ['#FFD500', '#E4572E'] },
    { id: 'p-sash', cat: 'shields', sub: 'أوشحة تخرج وتفوق', name: 'وشاح تخرج أو تفوق', desc: 'أوشحة مطبوعة أو مطرزة بالاسم والدفعة وشعار الجهة.', type: 'custom', art: 'sash', c: ['#7C4DBE', '#FFD500'], hot: true },
    { id: 'p-cert', cat: 'shields', sub: 'شهادات تقدير', name: 'شهادات تقدير', desc: 'تصميم وطباعة شهادات تقدير بأسماء الطلاب وشعار الجهة.', type: 'custom', art: 'certificate', c: ['#087F83', '#E9B85B'], file: true },
    /* زي وشنط */
    { id: 'p-uniform', cat: 'uniform', sub: 'زي مدرسي', name: 'زي مدرسي (يونيفورم)', desc: 'زي بمقاسات حسب المرحلة، وطلبات كميات للمدارس والمجموعات.', type: 'ready', art: 'uniform', c: ['#0E7C61', '#FFD500'], hot: true },
    { id: 'p-backpack', cat: 'uniform', sub: 'شنط مدرسية', name: 'شنطة ظهر مدرسية', desc: 'شنط ظهر بجيوب متعددة ومقاسات للابتدائي والإعدادي والثانوي.', type: 'ready', art: 'backpack', c: ['#0174E9', '#F16B70'], hot: true },
    { id: 'p-trolley', cat: 'uniform', sub: 'شنط مدرسية', name: 'شنطة عجل مدرسية', desc: 'شنطة بعجل ويد سحب تخفف الحمل عن ظهر الطالب.', type: 'ready', art: 'trolley', c: ['#7C4DBE', '#12AFA5'] },
    { id: 'p-bottle', cat: 'uniform', sub: 'زمزميات ولانش بوكس', name: 'زمزمية ولانش بوكس', desc: 'زمزميات ولانش بوكس عملية وآمنة للاستخدام اليومي.', type: 'ready', art: 'bottle', c: ['#12AFA5', '#FFD500'] },
    { id: 'p-accessories', cat: 'uniform', sub: 'إكسسوارات مدرسية', name: 'إكسسوارات زي مدرسي', desc: 'كاب وشرابات وربطة وإكسسوارات تكمل الزي المدرسي.', type: 'ready', art: 'accessories', c: ['#E4572E', '#087F83'], isNew: true },
    /* ألعاب وإلكترونيات — أسماء عامة، التوفر والموديل والسعر يتأكدوا قبل التنفيذ */
    { id: 'p-gamepad', cat: 'games', sub: 'ألعاب إلكترونية', name: 'يد تحكم لاسلكية للألعاب', desc: 'يد تحكم للألعاب على الموبايل والكمبيوتر وأجهزة اللعب، حسب التوافق المتاح.', type: 'ready', art: 'gamepad', c: ['#5B2EE5', '#FFD500'], hot: true, kw: 'دراع كنترولر جيم باد' },
    { id: 'p-headset', cat: 'games', sub: 'ألعاب إلكترونية', name: 'سماعة ألعاب بمايك', desc: 'سماعة محيطية بمايك للعب والمذاكرة أونلاين والمكالمات.', type: 'ready', art: 'headset', c: ['#0F2A44', '#12AFA5'], kw: 'هيدسيت جيمينج' },
    { id: 'p-console', cat: 'games', sub: 'بلايستيشن', name: 'جهاز بلايستيشن منزلي', desc: 'جهاز ألعاب منزلي بالطلب — الموديل والتوفر والسعر يتأكدوا معاك قبل التنفيذ.', type: 'custom', art: 'console', c: ['#142B3A', '#5B2EE5'], hot: true, kw: 'بلاي ستيشن ps كونسول' },
    { id: 'p-psgames', cat: 'games', sub: 'بلايستيشن', name: 'ألعاب بلايستيشن', desc: 'ألعاب بلايستيشن على أقراص أو بطاقات شحن، حسب العناوين المتاحة وقت الطلب.', type: 'ready', art: 'disc', c: ['#0174E9', '#F16B70'], kw: 'بلاي ستيشن اسطوانات العاب ps' },
    { id: 'p-pscontroller', cat: 'games', sub: 'بلايستيشن', name: 'يد تحكم بلايستيشن', desc: 'يد تحكم إضافية أو بديلة لجهاز البلايستيشن، وشواحن وقواعد شحن لها.', type: 'ready', art: 'pscontroller', c: ['#5B2EE5', '#12AFA5'], isNew: true, kw: 'دراع بلاي ستيشن كنترولر' },
    { id: 'p-laptop', cat: 'games', sub: 'لابتوب وإكسسواراته', name: 'لابتوب للدراسة والشغل', desc: 'لابتوب بالطلب حسب استخدامك وميزانيتك — المواصفات والموديل والسعر يتأكدوا قبل التنفيذ.', type: 'custom', art: 'laptop', c: ['#087F83', '#FFD500'], hot: true, kw: 'لاب توب كمبيوتر محمول نوت بوك' },
    { id: 'p-laptopbag', cat: 'games', sub: 'لابتوب وإكسسواراته', name: 'شنطة وحامل لابتوب', desc: 'شنطة مبطنة وحامل وماوس وكيبورد وإكسسوارات تكمل شغل اللابتوب.', type: 'ready', art: 'laptopbag', c: ['#E4572E', '#0174E9'], kw: 'لاب توب ماوس كيبورد' },
    { id: 'p-earbuds', cat: 'games', sub: 'إكسسوارات موبايل', name: 'سماعات موبايل لاسلكية', desc: 'سماعات بلوتوث بعلبة شحن للمكالمات والموسيقى والمحاضرات.', type: 'ready', art: 'earbuds', c: ['#12AFA5', '#FFD500'], hot: true, kw: 'ايربودز بلوتوث' },
    { id: 'p-charger', cat: 'games', sub: 'إكسسوارات موبايل', name: 'شاحن وكابل موبايل', desc: 'شواحن وكابلات وباور بانك بأنواع منافذ مختلفة حسب جهازك.', type: 'ready', art: 'charger', c: ['#F16B70', '#087F83'], kw: 'باور بانك كابل شحن' },
    { id: 'p-phonecase', cat: 'games', sub: 'إكسسوارات موبايل', name: 'جراب وحماية شاشة موبايل', desc: 'جرابات وحماية شاشة وحوامل موبايل — اكتب موديل جهازك في تفاصيل الطلب.', type: 'ready', art: 'phonecase', c: ['#7C4DBE', '#FFD500'], isNew: true, kw: 'كفر اسكرينة' },
    /* الطباعة الذاتية — بطاقات تفتح المهيئ */
    { id: 'p-sp-docs', cat: 'selfprint', sub: 'مستندات ومذكرات', name: 'طباعة ذاتية — مستندات ومذكرات', desc: 'حدد المقاس والألوان وعدد الصفحات والنسخ والتجليد بنفسك، وتوصلك لمدينتك.', type: 'service', art: 'printer', c: ['#C2185B', '#FFD500'], hot: true, selfprint: 'مستندات ومذكرات', kw: 'طباعه ذاتيه مذكرات' },
    { id: 'p-sp-photos', cat: 'selfprint', sub: 'صور', name: 'طباعة ذاتية — صور', desc: 'اطبع صورك بالمقاس والورق اللي تختاره، وحدد عدد النسخ بنفسك.', type: 'service', art: 'photoprint', c: ['#E4572E', '#12AFA5'], selfprint: 'صور', kw: 'طباعه ذاتيه صور فوتو' },
    { id: 'p-sp-stickers', cat: 'selfprint', sub: 'ملصقات', name: 'طباعة ذاتية — ملصقات', desc: 'ملصقات باسمك أو تصميمك بالمقاس والكمية اللي تحددها.', type: 'service', art: 'stickers', c: ['#5B2EE5', '#FFD500'], isNew: true, selfprint: 'ملصقات', kw: 'طباعه ذاتيه استيكر' },
    { id: 'p-sp-books', cat: 'selfprint', sub: 'كتب وملازم', name: 'طباعة ذاتية — كتب وملازم', desc: 'ملازم وكتب بوجهين وتجليد من اختيارك، بعدد نسخ تحدده بنفسك.', type: 'service', art: 'bookprint', c: ['#087F83', '#E9B85B'], selfprint: 'كتب وملازم', kw: 'طباعه ذاتيه ملازم كتب' }
  ];

  /* بلاطات أقسام باستيل بأيقونات أصلية (أسلوب أزرار طلب محمود 2026-12-18) */
  var CAT_STYLE = {
    supplies:  { bg: '#EAF2F8', c: '#0174E9', icon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="m13.5 7.5 3 3"/>' },
    printing:  { bg: '#E4F2F0', c: '#087F83', icon: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 13h10v8H7z"/>' },
    custom:    { bg: '#FDECEA', c: '#E4572E', icon: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8a3 3 0 1 1 3-3c0 2-3 3-3 3zM12 8a3 3 0 1 0-3-3c0 2 3 3 3 3z"/>' },
    promo:     { bg: '#F0EAF9', c: '#7C4DBE', icon: '<path d="m3 11 14-5v12L3 13z"/><path d="M7 13v5a2 2 0 0 0 4 0v-3.5M20 9a4 4 0 0 1 0 6"/>' },
    shields:   { bg: '#FBF3DC', c: '#B8860B', icon: '<path d="M12 3l7 2.5V11c0 5-3 8-7 10-4-2-7-5-7-10V5.5z"/><path d="m12 8 1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 14l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z"/>' },
    uniform:   { bg: '#E6F4EE', c: '#0E7C61', icon: '<path d="M8 4 3 8l3 3 2-1.5V20h8V9.5L18 11l3-3-5-4a4 4 0 0 1-8 0z"/>' },
    games:     { bg: '#EDEAFC', c: '#5B2EE5', icon: '<path d="M7 8h10a5 5 0 0 1 5 5c0 2.2-1.8 4-4 4-1.2 0-2.2-.5-3-1.4H9C8.2 16.5 7.2 17 6 17a4 4 0 0 1-4-4 5 5 0 0 1 5-5z"/><path d="M7 11v4M5 13h4"/><circle cx="16" cy="11.5" r=".8"/><circle cx="18.5" cy="14" r=".8"/>' },
    selfprint: { bg: '#FCE8F1', c: '#C2185B', icon: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 13h10v8H7zM9.5 17l2 2 3.5-3.5"/>' },
    all:       { bg: '#EEF1F4', c: '#33475B', icon: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>' }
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
      bookprint: '<path d="M100 34c-14-9-30-10-44-5v86c14-5 30-4 44 5 14-9 30-10 44-5V29c-14-5-30-4-44 5z" fill="' + c1 + '"/><path d="M100 34v86" stroke="' + c2 + '" stroke-width="5"/><path d="M66 48c8-2 16-1 24 3M66 64c8-2 16-1 24 3M66 80c8-2 16-1 24 3M110 51c8-4 16-5 24-3M110 67c8-4 16-5 24-3M110 83c8-4 16-5 24-3" stroke="rgba(255,255,255,.8)" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 126h88" stroke="#8A6D3B" stroke-width="7" stroke-linecap="round"/>'

    };
    return '<svg viewBox="0 0 200 150" role="img" aria-hidden="true">' +
      '<rect width="200" height="150" fill="' + c1 + '" opacity=".1"/>' +
      '<circle cx="172" cy="24" r="26" fill="' + c2 + '" opacity=".22"/>' +
      '<circle cx="24" cy="126" r="20" fill="' + c1 + '" opacity=".16"/>' +
      '<ellipse cx="100" cy="132" rx="52" ry="8" fill="rgba(15,42,68,.14)"/>' +
      (P[kind] || P.notebook) + '</svg>';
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
  var state = { q: '', cat: 'all', sub: 'all', type: 'all', sort: 'featured' };
  var cardQty = {};
  var toastTimer = null;
  function toast(msg) {
    var t = $('#mz-toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ================= بطاقة منتج ================= */
  function badge(p) {
    var b = '<span class="mz-badge mz-badge-' + p.type + '">' + TYPE_LABEL[p.type] + '</span>';
    if (p.hot) b += '<span class="mz-badge mz-badge-hot">الأكثر طلبًا</span>';
    if (p.isNew) b += '<span class="mz-badge mz-badge-new">وصل حديثًا</span>';
    return b;
  }
  function productCard(p) {
    var qty = cardQty[p.id] || 1;
    return '<article class="mz-card" data-card="' + p.id + '">' +
      '<button type="button" class="mz-card-art" data-quick="' + p.id + '" aria-label="عرض سريع: ' + esc(p.name) + '">' +
      art(p.art, p.c[0], p.c[1]) + '<span class="mz-card-badges">' + badge(p) + '</span></button>' +
      '<div class="mz-card-body">' +
      '<small class="mz-card-cat">' + esc(catById(p.cat).name) + ' · ' + esc(p.sub) + '</small>' +
      '<h3><button type="button" class="mz-card-name" data-quick="' + p.id + '">' + esc(p.name) + '</button></h3>' +
      '<p>' + esc(p.desc) + '</p>' +
      '<div class="mz-price"><span class="mz-price-label">السعر</span><b>عند تأكيد الطلب</b></div>' +
      '<div class="mz-card-foot">' +
      (p.selfprint
        ? '<button type="button" class="mz-add-btn" data-configure="' + esc(p.selfprint) + '">هيئ طباعتك بنفسك ←</button>'
        : '<span class="mz-qty" aria-label="الكمية"><button type="button" data-qdec="' + p.id + '" aria-label="تقليل كمية ' + esc(p.name) + '">−</button><b data-qval="' + p.id + '">' + qty + '</b><button type="button" data-qinc="' + p.id + '" aria-label="زيادة كمية ' + esc(p.name) + '">+</button></span>' +
          '<button type="button" class="mz-add-btn" data-add="' + p.id + '">' +
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 12.2a1.6 1.6 0 0 0 1.6 1.3h8.9a1.6 1.6 0 0 0 1.6-1.3L21 8H6"/><circle cx="10" cy="21" r="1.2"/><circle cx="18" cy="21" r="1.2"/></svg>' +
      'أضف للسلة</button>') + '</div></div></article>';
  }
  function bindCards(root) {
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
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (state.sub !== 'all' && p.sub !== state.sub) return false;
      if (state.type !== 'all' && p.type !== state.type) return false;
      if (q) {
        var hay = norm(p.name + ' ' + p.desc + ' ' + p.sub + ' ' + catById(p.cat).name + ' ' + (p.kw || ''));
        if (!q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; })) return false;
      }
      return true;
    });
    var rank = { ready: 0, service: 1, custom: 2 };
    list.sort(function (a, b) {
      if (state.sort === 'name') return a.name.localeCompare(b.name, 'ar');
      if (state.sort === 'ready') return rank[a.type] - rank[b.type];
      if (state.sort === 'custom') return rank[b.type] - rank[a.type];
      return (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
    });
    return list;
  }
  function isFiltering() {
    return state.q || state.cat !== 'all' || state.sub !== 'all' || state.type !== 'all';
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
  function renderNav() {
    $('#mz-catnav').innerHTML =
      '<button type="button" data-navcat="all" style="--p:' + CAT_STYLE.all.bg + ';--c:' + CAT_STYLE.all.c + '" class="mz-cat-tile' + (state.cat === 'all' ? ' is-active' : '') + '"><span class="mz-cat-ic">' + catIcon('all') + '</span><span>كل الأقسام</span></button>' +
      CATS.map(function (c) {
        var short = { supplies: 'أدوات مدرسية', printing: 'طباعة وتجليد', custom: 'هدايا مخصصة',
          promo: 'هدايا دعائية', shields: 'دروع وأوشحة', uniform: 'زي وشنط',
          games: 'ألعاب وإلكترونيات', selfprint: 'الطباعة الذاتية' }[c.id] || c.name;
        var st = CAT_STYLE[c.id] || CAT_STYLE.all;
        return '<button type="button" data-navcat="' + c.id + '" style="--cat:' + c.color + ';--p:' + st.bg + ';--c:' + st.c + '" class="mz-cat-tile' + (state.cat === c.id ? ' is-active' : '') + '"><span class="mz-cat-ic">' + catIcon(c.id) + '</span><span>' + esc(short) + '</span></button>';
      }).join('');
    document.querySelectorAll('[data-navcat]').forEach(function (b) {
      b.addEventListener('click', function () { selectCat(b.dataset.navcat, true); });
    });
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
    if (scroll) document.getElementById(id === 'selfprint' ? 'self-print' : 'shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function clearFilters() {
    state.q = ''; state.cat = 'all'; state.sub = 'all'; state.type = 'all';
    $('#mz-search').value = '';
    document.querySelectorAll('#mz-type-filters button').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.type === 'all');
    });
    renderShop();
  }

  /* ================= بانرات وعروض وأكثر طلبًا ================= */
  function renderPromos() {
    var promos = [
      { cat: 'supplies', title: 'تجهيزات المدرسة', text: 'كراسات وأقلام وألوان وهندسة ومقالم', c: '#0174E9' },
      { cat: 'custom', title: 'هدايا مخصصة بالاسم والصورة', text: 'مجات وتيشيرتات وميداليات بمعاينة قبل التنفيذ', c: '#E4572E' },
      { cat: 'shields', title: 'تكريم المتفوقين', text: 'دروع وكؤوس وأوشحة وشهادات للمدارس والمجموعات', c: '#B8860B' },
      { cat: 'uniform', title: 'زي وشنط من أول يوم', text: 'يونيفورم وشنط ظهر وعجل وزمزميات', c: '#0E7C61' },
      { cat: 'games', title: 'ألعاب وإلكترونيات', text: 'بلايستيشن ولابتوب وإكسسوارات موبايل وألعاب', c: '#5B2EE5' },
      { cat: 'selfprint', title: 'الطباعة الذاتية', text: 'حدد طباعتك بنفسك وتوصلك لمدينتك', c: '#C2185B' }
    ];
    $('#mz-promos').innerHTML = promos.map(function (pr) {
      var p = PRODUCTS.filter(function (x) { return x.cat === pr.cat && x.hot; })[0] ||
              PRODUCTS.filter(function (x) { return x.cat === pr.cat; })[0];
      return '<button type="button" class="mz-promo" data-promo="' + pr.cat + '" style="--cat:' + pr.c + '">' +
        '<span class="mz-promo-art">' + art(p.art, p.c[0], p.c[1]) + '</span>' +
        '<span class="mz-promo-copy"><b>' + esc(pr.title) + '</b><small>' + esc(pr.text) + '</small><span class="mz-promo-cta">تسوّق القسم ←</span></span></button>';
    }).join('');
    document.querySelectorAll('[data-promo]').forEach(function (b) {
      b.addEventListener('click', function () { selectCat(b.dataset.promo, true); });
    });
    var heroPicks = ['p-backpack', 'p-mug', 'p-shield', 'p-notebooks'].map(prodById);
    $('#mz-hero-art').innerHTML = heroPicks.map(function (p, i) {
      return '<span class="mz-hero-card mz-hero-card-' + (i + 1) + '">' + art(p.art, p.c[0], p.c[1]) +
        '<small>' + esc(p.name) + '</small></span>';
    }).join('');
  }
  function renderHot() {
    var hot = PRODUCTS.filter(function (p) { return p.hot; });
    var row = $('#mz-hot-row');
    row.innerHTML = hot.map(productCard).join('');
    bindCards(row);
  }

  /* ================= عرض سريع ================= */
  var modalQty = 1, modalId = null;
  function openQuick(id) {
    var p = prodById(id); if (!p) return;
    modalId = id; modalQty = cardQty[id] || 1;
    var related = PRODUCTS.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 3);
    $('#mz-modal-body').innerHTML =
      '<div class="mz-modal-grid"><div class="mz-modal-art">' + art(p.art, p.c[0], p.c[1]) +
      '<span class="mz-card-badges">' + badge(p) + '</span></div>' +
      '<div class="mz-modal-copy"><small class="mz-card-cat">' + esc(catById(p.cat).name) + ' · ' + esc(p.sub) + '</small>' +
      '<h2 id="mz-modal-title">' + esc(p.name) + '</h2><p>' + esc(p.desc) + '</p>' +
      '<p class="mz-modal-type">' + TYPE_LONG[p.type] + '.</p>' +
      (p.file ? '<p class="mz-modal-type">هتحتاج تبعت ملف التصميم أو الطباعة مع رسالة الواتساب عند تأكيد الطلب.</p>' : '') +
      '<div class="mz-price mz-price-lg"><span class="mz-price-label">السعر</span><b>عند تأكيد الطلب</b><small>يوصلك السعر النهائي للتأكيد قبل أي تنفيذ</small></div>' +
      '<div class="mz-modal-foot"><span class="mz-qty mz-qty-lg"><button type="button" id="mz-modal-dec" aria-label="تقليل الكمية">−</button><b id="mz-modal-qty">' + modalQty + '</b><button type="button" id="mz-modal-inc" aria-label="زيادة الكمية">+</button></span>' +
      (p.selfprint
        ? '<button type="button" class="mz-add-btn mz-add-btn-lg" id="mz-modal-configure">هيئ طباعتك بنفسك ←</button></div>'
        : '<button type="button" class="mz-add-btn mz-add-btn-lg" id="mz-modal-add">أضف للسلة</button></div>') +
      '<p class="mz-modal-note">التغطية التجريبية: ههيا · أبو كبير · الزقازيق</p></div></div>' +
      (related.length ? '<div class="mz-related"><h3>من نفس القسم</h3><div class="mz-related-row">' +
        related.map(function (r) {
          return '<button type="button" class="mz-related-item" data-related="' + r.id + '">' + art(r.art, r.c[0], r.c[1]) + '<small>' + esc(r.name) + '</small></button>';
        }).join('') + '</div></div>' : '');
    $('#mz-modal').hidden = false;
    document.body.classList.add('mz-lock');
    $('#mz-modal-inc').addEventListener('click', function () { modalQty = Math.min(99, modalQty + 1); $('#mz-modal-qty').textContent = modalQty; });
    $('#mz-modal-dec').addEventListener('click', function () { modalQty = Math.max(1, modalQty - 1); $('#mz-modal-qty').textContent = modalQty; });
    if (p.selfprint) {
      $('#mz-modal-configure').addEventListener('click', function () { closeQuick(); openSelfPrint(p.selfprint); });
    } else {
      $('#mz-modal-add').addEventListener('click', function () { addToCart(modalId, modalQty); closeQuick(); openDrawer(); });
    }
    document.querySelectorAll('[data-related]').forEach(function (b) {
      b.addEventListener('click', function () { openQuick(b.dataset.related); });
    });
    $('#mz-modal-close').focus();
  }
  function closeQuick() { $('#mz-modal').hidden = true; document.body.classList.remove('mz-lock'); }

  /* ================= السلة ================= */
  function addToCart(id, qty) {
    var p = prodById(id); if (!p) return;
    var found = cart.filter(function (i) { return i.id === id || (!i.id && i.name === p.name); })[0];
    if (found) { found.id = id; found.qty += qty; }
    else cart.push({ id: id, cat: p.cat, catName: catById(p.cat).name, sub: p.sub, name: p.name, type: p.type, qty: qty });
    save('maz-cart', cart);
    renderCart();
    toast('اتضاف «' + p.name + '» × ' + qty + ' لسلتك');
    var btn = $('#mz-cart-btn');
    btn.classList.remove('mz-bounce'); void btn.offsetWidth; btn.classList.add('mz-bounce');
  }
  function cartItemHtml(i, idx) {
    var p = i.id ? prodById(i.id) : null;
    var thumb = p ? art(p.art, p.c[0], p.c[1]) : (i.art ? art(i.art, '#C2185B', '#FFD500') : '');
    return '<div class="mz-cart-item">' +
      (thumb ? '<span class="mz-cart-thumb">' + thumb + '</span>' : '') +
      '<div class="mz-cart-item-main"><b>' + esc(i.name) + '</b>' +
      '<small>' + esc(i.catName) + (i.sub ? ' · ' + esc(i.sub) : '') + '</small>' +
      '<small class="mz-cart-type">' + TYPE_LABEL[i.type] + ' · السعر عند تأكيد الطلب</small>' +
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
      lines.push((n + 1) + ') ' + i.name + ' × ' + i.qty + ' — ' + i.catName +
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
        items: cart.map(function (i) { return { id: i.id || '', cat: i.cat, catName: i.catName, sub: i.sub || '', name: i.name, type: i.type, qty: i.qty, details: i.details || '', art: i.art || '' }; }),
        status: 'بانتظار التأكيد',
        dateLabel: now.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }),
        createdAt: now.toISOString()
      };
      orders.push(order); save('maz-orders', orders);
      cart = []; save('maz-cart', cart);
      renderCart(); renderOrders();

      var msg = orderMessage(order);
      var hasCustom = order.items.some(function (i) { return i.type === 'custom'; });
      var box = $('#mz-confirm');
      box.hidden = false;
      box.innerHTML =
        '<h3>طلبك اتجهز يا ' + esc(name.split(' ')[0]) + ' — رقم ' + esc(order.id) + '</h3>' +
        '<p>طلبك محفوظ على جهازك بحالة <b>«بانتظار التأكيد»</b>، ولسه ما وصلش للإدارة. ' +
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
      sides: spVal('sp-sides'), paper: spVal('sp-paper'), binding: spVal('sp-binding'),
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
      'الورق: ' + sp.paper, 'التجليد: ' + sp.binding,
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
        sub: sp.type, name: 'طباعة ذاتية — ' + sp.type + ' ' + sp.size + ' ' + sp.color,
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

  /* ================= بدء وروابط عميقة ================= */
  function init() {
    renderPromos();
    renderHot();
    renderShop();
    renderCart();
    renderOrders();
    initForm();
    initSelfPrint();

    var searchTimer = null;
    $('#mz-search').addEventListener('input', function (e) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { state.q = e.target.value.trim(); renderShop(); }, 160);
    });
    $('#mz-search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.q = $('#mz-search').value.trim();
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
      if (e.key === 'Escape') { closeQuick(); closeDrawer(); }
    });

    var params = new URLSearchParams(location.search);
    var catParam = params.get('cat');
    if (catParam && catById(catParam)) { state.cat = catParam; }
    var subParam = params.get('sub');
    if (subParam && state.cat !== 'all' && catById(state.cat).subs.indexOf(subParam) !== -1) state.sub = subParam;
    var qParam = params.get('q');
    if (qParam) { state.q = qParam; $('#mz-search').value = qParam; }
    if (catParam || qParam) renderShop();
    var quickParam = params.get('quick');
    if (quickParam && prodById(quickParam)) openQuick(quickParam);
    if (params.get('cart') === '1') openDrawer();
    if (catParam === 'selfprint') setTimeout(function () { openSelfPrint(subParam || ''); }, 350);
  }
  init();
})();
