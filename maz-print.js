/* MAZ PRINT — منظومة الطباعة والتخصيص داخل مكتبة ماز
   الأسعار كلها فارغة عمدًا: تسعير يدوي حتى تعتمد الإدارة أسعارها.
   هيكل التسعير جاهز لثلاثة أنظمة (ثابت/متغير/يدوي) قابل للإدارة لاحقًا. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var TEST_MODE = /[?&]test=1\b/.test(location.search);

  /* ============ هيكل التسعير (قابل للإدارة لاحقًا — بلا أي رقم الآن) ============ */
  var PRICING = {
    currency: 'EGP',
    // fixed: سعر ثابت يظهر مباشرة | variable: يحسب من المواصفات | manual: تسعير يدوي
    defaultMode: 'manual',
    rules: {
      pagePrice: null, copyPrice: null, paperPrices: {}, colorSurcharge: null,
      duplexSurcharge: null, bindingPrices: {}, laminationPrice: null,
      designPrice: null, prepPrice: null, quantityDiscounts: [], minOrder: null
    }
  };
  function pricingLabel(service) {
    var mode = (service && service.pricingMode) || PRICING.defaultMode;
    if (mode === 'fixed' && service && service.fixedPrice != null)
      return 'السعر: ' + service.fixedPrice + ' ج.م';
    if (mode === 'variable') return 'سعر تقديري حسب المواصفات — والنهائي قبل التنفيذ';
    return 'يُسعّر حسب المواصفات';
  }

  /* ============ أقسام الخدمات الستة (بيانات قابلة للإدارة لاحقًا) ============ */
  var IMG = 'assets/products/';
  var CATEGORIES = [
    { id: 'paper', name: 'الطباعة الورقية والمكتبية', color: '#246BFD', desc: 'ملازم ومذكرات وكتب ومستندات وشهادات', services: [
      ['طباعة الملازم والمذكرات', 'ملازم ومذكرات دراسية بأبيض وأسود أو ألوان وبعدد النسخ اللي تحتاجه.', 'printed-notes.webp', 1],
      ['طباعة الكتب والكتيبات', 'كتب وكتيبات بوجهين وتجليد من اختيارك.', 'printed-books.webp'],
      ['طباعة الأبحاث والمشروعات', 'أبحاث ومشروعات طلابية بتنسيق مرتب وغلاف مناسب.', 'student-research.webp'],
      ['طباعة المستندات والملفات', 'مستندات وملفات يومية بجودة واضحة وسرعة تجهيز.', 'printer-documents.webp', 1],
      ['طباعة الأوراق التعليمية', 'أوراق عمل وبطاقات ووسائل تعليمية للفصل والبيت.', 'teaching-aids.webp'],
      ['طباعة الشهادات', 'شهادات تقدير ونجاح بخامات وأحجام متعددة.', 'certificate.webp'],
      ['طباعة النماذج والاستمارات', 'نماذج واستمارات بكميات صغيرة وكبيرة.', 'document-folders.webp'],
      ['طباعة الأوراق الملونة', 'أوراق ملونة للأنشطة والإعلانات الداخلية.', 'drawing-paper.webp'],
      ['المذكرات والمراجعات الدراسية', 'مراجعات ليلة الامتحان وملخصات مرتبة للطباعة.', 'notebooks.webp']
    ]},
    { id: 'promo', name: 'الطباعة الدعائية والتجارية', color: '#7C4DBE', desc: 'كروت وفلايرات وبروشورات وبنرات واستيكرات', services: [
      ['كروت الأعمال', 'كروت شخصية وتجارية بخامات وتشطيبات متعددة.', 'branded-notebooks.webp', 1],
      ['الفلايرات', 'فلايرات دعائية لنشاطك أو مدرستك بكميات.', 'flyers.webp', 1],
      ['البروشورات', 'بروشورات مطوية تعرّف بخدماتك بشكل احترافي.', 'flyers.webp'],
      ['الكتالوجات', 'كتالوجات منتجات وخدمات بتجليد مناسب.', 'printed-books.webp'],
      ['البوسترات', 'بوسترات بأحجام كبيرة للفصول والمحلات والفعاليات.', 'canvas-board.webp'],
      ['البنرات', 'بنرات إعلانية داخلية وخارجية بمقاسات حسب الطلب.', 'canvas-board.webp'],
      ['الملصقات الإعلانية', 'ملصقات إعلانية بأشكال وأحجام مختلفة.', 'stickers-print.webp'],
      ['الاستيكرات', 'استيكرات باسمك أو تصميمك للمنتجات والتغليف.', 'stickers-print.webp'],
      ['قوائم الأسعار', 'قوائم أسعار وقوائم طعام بتصميم واضح.', 'flyers.webp'],
      ['مطبوعات الشركات والمشروعات', 'هوية مطبوعة متكاملة لمشروعك من الكارت للملف.', 'branded-gift-box.webp']
    ]},
    { id: 'gifts', name: 'الطباعة الشخصية والهدايا', color: '#C2185B', desc: 'مجات وتيشيرتات وصور وهدايا تحمل اسمك', services: [
      ['المجات المطبوعة', 'مج بصورتك أو اسمك أو عبارتك المفضلة.', 'printed-mug.webp', 1],
      ['التيشيرتات المطبوعة', 'تيشيرت بتصميمك بالمقاس واللون اللي تختاره.', 'printed-tshirt.webp', 1],
      ['الوسائد المطبوعة', 'وسادة بصورة أو عبارة هدية مختلفة.', 'gift-boxes-bulk.webp'],
      ['الصور الشخصية', 'طباعة صورك بالمقاس والورق اللي تختاره.', 'photo-printing.webp'],
      ['إطارات الصور', 'صورتك مطبوعة داخل إطار جاهز للإهداء.', 'photo-frame-wood.webp'],
      ['الهدايا المطبوعة', 'هدايا مطبوعة لمناسباتك وأحبابك.', 'branded-gift-box.webp'],
      ['منتجات بالأسماء والصور', 'منتجات تحمل اسمًا أو صورة شخصية حسب طلبك.', 'personalized-notebook.webp'],
      ['الهدايا التذكارية', 'ميداليات ودروع وكؤوس تذكارية مخصصة.', 'medals.webp']
    ]},
    { id: 'finishing', name: 'التجليد والتشطيب', color: '#0E9594', desc: 'تجليد وتغليف وقص وترقيم وطي', services: [
      ['التجليد السلك', 'تجليد سلك للملازم والمذكرات والأبحاث.', 'spiral-binding.webp', 1],
      ['التجليد الحراري', 'تجليد حراري بكعب مرتب للكتب والتقارير.', 'spiral-notebook.webp'],
      ['التجليد الفاخر', 'تجليد فاخر للشهادات والأعمال المهمة.', 'award-shield.webp'],
      ['التغليف الحراري', 'تغليف يحمي الشهادات واللوحات والأوراق المهمة.', 'laminating.webp'],
      ['القص والتخريم', 'قص وتخريم دقيق للمطبوعات والبطاقات.', 'custom-stamp.webp'],
      ['الترقيم', 'ترقيم صفحات ودفاتر وفواتير بالتسلسل.', 'notebooks.webp'],
      ['الطي والتكسير', 'طي وتكسير للبروشورات والعلب والمطبوعات.', 'envelopes.webp']
    ]},
    { id: 'design', name: 'التصميم وتجهيز الملفات', color: '#E4572E', desc: 'تصميم وتعديل وتجهيز احترافي للطباعة', services: [
      ['تصميم الإعلانات', 'تصميم إعلان يليق بنشاطك قبل طباعته.', 'flyers.webp'],
      ['تصميم البروشورات', 'بروشور مصمم من الصفر أو من محتواك.', 'branded-notebooks.webp'],
      ['تصميم الشهادات', 'قوالب شهادات أنيقة بأسماء ومناسبات مختلفة.', 'certificate.webp'],
      ['تصميم الأغلفة', 'أغلفة كتب وملازم ومذكرات بهوية واضحة.', 'printed-books.webp'],
      ['تصميم المذكرات', 'تنسيق وتصميم مذكرات ومراجعات للطباعة.', 'printed-notes.webp'],
      ['تعديل الملفات الجاهزة', 'تعديل ملفك الحالي قبل الطباعة حسب ملاحظاتك.', 'printer-documents.webp'],
      ['تجهيز الملفات للطباعة', 'ضبط الهوامش والمقاسات والألوان لطباعة سليمة.', 'photocopier.webp']
    ]},
    { id: 'custom', name: 'الطباعة حسب الطلب', color: '#B8860B', desc: 'فكرة خاصة؟ صفها واطلب عرض سعر مخصص', services: [
      ['طلب طباعة خاص', 'منتج أو فكرة غير موجودة في القوائم — صفها وارفع صورتها واطلب عرض سعر مخصص.', 'printed-tote.webp', 1],
      ['طلبات كميات للمدارس والمؤسسات', 'كميات كبيرة للمدارس والشركات والمؤسسات بعرض سعر خاص.', 'gift-boxes-bulk.webp']
    ]}
  ];
  var SERVICES = [];
  CATEGORIES.forEach(function (cat) {
    cat.services.forEach(function (s, i) {
      SERVICES.push({ id: cat.id + '-' + (i + 1), cat: cat.id, catName: cat.name, color: cat.color,
        name: s[0], desc: s[1], img: IMG + s[2], popular: !!s[3], pricingMode: 'manual' });
    });
  });
  function serviceById(id) { return SERVICES.filter(function (s) { return s.id === id; })[0] || null; }

  var NEEDS = [
    { title: 'أريد طباعة ملف', sub: 'مستندات وملفات يومية', preset: 'paper-4', c1: '#246BFD', c2: '#0E9594',
      icon: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>' },
    { title: 'أريد طباعة ملزمة', sub: 'ملازم ومذكرات دراسية', preset: 'paper-1', c1: '#087F83', c2: '#12AFA5',
      icon: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>' },
    { title: 'أريد تصميم مطبوعات', sub: 'إعلانات وبروشورات وأغلفة', preset: 'design-1', c1: '#E4572E', c2: '#F6C945',
      icon: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/>' },
    { title: 'أريد طباعة هدية', sub: 'مج أو تيشيرت أو صورة', preset: 'gifts-1', c1: '#C2185B', c2: '#F16B70',
      icon: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8s-4 0-4-2.5S12 3 12 8zm0 0s4 0 4-2.5S12 3 12 8z"/>' },
    { title: 'أريد تجليد كتاب', sub: 'سلك أو حراري أو فاخر', preset: 'finishing-1', c1: '#0E9594', c2: '#246BFD',
      icon: '<path d="M6 3v18M6 7h13M6 12h13M6 17h13"/>' },
    { title: 'أريد تنفيذ فكرة خاصة', sub: 'صف فكرتك واطلب عرض سعر', preset: 'custom-1', c1: '#B8860B', c2: '#F6C945',
      icon: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 1 4 10.5c-.7.6-1 1.5-1 2.5h-6c0-1-.3-1.9-1-2.5A6 6 0 0 1 12 3z"/>' }
  ];

  function toast(msg) {
    var t = $('#mp-toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 3600);
  }

  /* ============ عرض الخدمات والبحث والفلاتر ============ */
  var activeCat = 'all', query = '';
  function normalize(s) {
    return String(s || '').toLowerCase()
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[\u064B-\u0652]/g, '').trim();
  }
  function cardHtml(s) {
    return '<article class="mp-card mp-reveal">' +
      '<div class="mp-card-art"><img loading="lazy" src="' + esc(s.img) + '" alt="' + esc(s.name) + '" /></div>' +
      '<div class="mp-card-body"><h3>' + esc(s.name) + '</h3><p>' + esc(s.desc) + '</p>' +
      '<span class="mp-price-note">' + esc(pricingLabel(s)) + '</span>' +
      '<div class="mp-card-actions">' +
      '<button type="button" class="mp-btn mp-btn-outline" data-details="' + s.id + '">عرض التفاصيل</button>' +
      '<button type="button" class="mp-btn mp-btn-primary" data-order="' + s.id + '">اطلب الآن</button>' +
      '</div></div></article>';
  }
  function bindCardButtons(root) {
    $$('[data-order]', root).forEach(function (b) {
      b.addEventListener('click', function () { startOrder(b.dataset.order); });
    });
    $$('[data-details]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var s = serviceById(b.dataset.details);
        if (s) openLightbox(s.img, s.name + ' — ' + s.desc + ' (' + pricingLabel(s) + ')');
      });
    });
  }
  function renderNeeds() {
    $('#mp-needs-grid').innerHTML = NEEDS.map(function (n) {
      return '<button type="button" class="mp-need" data-need="' + n.preset + '">' +
        '<span class="mp-need-ic" style="--c1:' + n.c1 + ';--c2:' + n.c2 + '">' +
        '<svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + n.icon + '</svg></span>' +
        '<span><b>' + esc(n.title) + '</b><small>' + esc(n.sub) + '</small></span></button>';
    }).join('');
    $$('[data-need]').forEach(function (b) {
      b.addEventListener('click', function () { startOrder(b.dataset.need); });
    });
  }
  function renderPopular() {
    var box = $('#mp-popular-grid');
    box.innerHTML = SERVICES.filter(function (s) { return s.popular; }).slice(0, 8).map(cardHtml).join('');
    bindCardButtons(box);
  }
  function renderFilters() {
    var box = $('#mp-filters');
    var chips = [{ id: 'all', name: 'كل الأقسام' }].concat(CATEGORIES);
    box.innerHTML = chips.map(function (c) {
      return '<button type="button" class="mp-chip' + (activeCat === c.id ? ' is-on' : '') + '" data-filter="' + c.id + '">' + esc(c.name) + '</button>';
    }).join('');
    $$('[data-filter]', box).forEach(function (b) {
      b.addEventListener('click', function () { activeCat = b.dataset.filter; renderFilters(); renderServices(); });
    });
  }
  function renderServices() {
    var q = normalize(query), any = false;
    var html = CATEGORIES.filter(function (c) { return activeCat === 'all' || activeCat === c.id; }).map(function (cat) {
      var items = SERVICES.filter(function (s) {
        return s.cat === cat.id && (!q || normalize(s.name + ' ' + s.desc + ' ' + cat.name).indexOf(q) !== -1);
      });
      if (!items.length) return '';
      any = true;
      return '<div class="mp-cat-block"><div class="mp-cat-head">' +
        '<span class="mp-cat-dot" style="--c:' + cat.color + '"></span>' +
        '<h3>' + esc(cat.name) + '</h3><small>' + esc(cat.desc) + ' · ' + items.length + ' خدمة</small></div>' +
        '<div class="mp-cards">' + items.map(cardHtml).join('') + '</div></div>';
    }).join('');
    $('#mp-services-box').innerHTML = html;
    $('#mp-services-empty').hidden = any;
    bindCardButtons($('#mp-services-box'));
    observeReveals();
  }

  /* ============ معرض الأعمال ============ */
  var GALLERY = [
    ['printed-notes.webp', 'ملازم ومذكرات', 'paper'], ['printed-books.webp', 'كتب وكتيبات', 'paper'],
    ['certificate.webp', 'شهادات', 'paper'], ['flyers.webp', 'فلايرات وبروشورات', 'promo'],
    ['stickers-print.webp', 'استيكرات وملصقات', 'promo'], ['branded-gift-box.webp', 'مطبوعات شركات', 'promo'],
    ['printed-mug.webp', 'مجات مخصصة', 'gifts'], ['printed-tshirt.webp', 'تيشيرتات مطبوعة', 'gifts'],
    ['photo-printing.webp', 'طباعة صور', 'gifts'], ['spiral-binding.webp', 'تجليد سلك', 'finishing'],
    ['laminating.webp', 'تغليف حراري', 'finishing'], ['award-shield.webp', 'دروع وتكريم', 'gifts']
  ];
  var galleryCat = 'all';
  function renderGallery() {
    var cats = [{ id: 'all', name: 'الكل' }].concat(CATEGORIES.filter(function (c) {
      return GALLERY.some(function (g) { return g[2] === c.id; });
    }));
    $('#mp-gallery-filters').innerHTML = cats.map(function (c) {
      return '<button type="button" class="mp-chip' + (galleryCat === c.id ? ' is-on' : '') + '" data-gfilter="' + c.id + '">' + esc(c.name) + '</button>';
    }).join('');
    $$('[data-gfilter]').forEach(function (b) {
      b.addEventListener('click', function () { galleryCat = b.dataset.gfilter; renderGallery(); });
    });
    $('#mp-gallery-grid').innerHTML = GALLERY.filter(function (g) {
      return galleryCat === 'all' || g[2] === galleryCat;
    }).map(function (g) {
      return '<figure data-gallery="' + IMG + g[0] + '" data-cap="' + esc(g[1]) + '" tabindex="0" role="button" aria-label="عرض ' + esc(g[1]) + ' بحجم أكبر">' +
        '<img loading="lazy" src="' + IMG + g[0] + '" alt="' + esc(g[1]) + '" /><figcaption>' + esc(g[1]) + '</figcaption></figure>';
    }).join('');
    $$('[data-gallery]').forEach(function (f) {
      function open() { openLightbox(f.dataset.gallery, f.dataset.cap + ' — نموذج من أنواع المطبوعات'); }
      f.addEventListener('click', open);
      f.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }
  function openLightbox(src, cap) {
    $('#mp-lightbox-img').src = src; $('#mp-lightbox-img').alt = cap;
    $('#mp-lightbox-cap').textContent = cap;
    $('#mp-lightbox').hidden = false;
  }

  /* ============ مُنشئ طلب الطباعة ============ */
  var STEPS = ['اختيار المنتج', 'الملفات', 'المواصفات', 'التشطيب', 'المراجعة', 'الإرسال'];
  var PRODUCTS = [
    ['ملزمة', 'ملزمة دراسية من ملفك'], ['مذكرة', 'مذكرة أو مراجعة'], ['كتاب', 'كتاب أو كتيب'],
    ['ملف / مستندات', 'مستندات وأوراق يومية'], ['مطبوعات دعائية', 'كروت وفلايرات وبروشورات'],
    ['هدية مخصصة', 'مج أو تيشيرت أو منتج باسمك'], ['شهادة / درع', 'شهادات ودروع تكريم'],
    ['تصميم وتجهيز', 'تصميم أو تجهيز ملف للطباعة'], ['فكرة خاصة', 'طلب غير موجود في القوائم']
  ];
  var order = null;
  function freshOrder(presetId) {
    var s = presetId ? serviceById(presetId) : null;
    return { step: s ? 1 : 0, serviceId: s ? s.id : null, serviceName: s ? s.name : '',
      product: s ? s.name : '', files: [], size: 'A4', color: 'أبيض وأسود', sides: 'وجه واحد',
      paper: 'ورق عادي 80 جرام', copies: 1, pages: '', orientation: 'طولي', pageRange: '',
      finishing: 'بدون تجليد', extras: [], notes: '',
      name: '', phone: '', city: 'ههيا', method: 'pickup', address: '', customText: '' };
  }
  function startOrder(presetId, customText) {
    order = freshOrder(presetId);
    if (customText) { order.customText = customText; order.notes = customText; }
    renderConfig();
    document.getElementById('order').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function radioRow(name, options, value) {
    return '<div class="mp-radio-row" role="group" aria-label="' + esc(name) + '">' + options.map(function (o) {
      return '<button type="button" class="mp-radio' + (o === value ? ' is-on' : '') + '" data-radio="' + esc(name) + '" data-value="' + esc(o) + '">' + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  function field(label, inner) { return '<div class="mp-field"><label>' + esc(label) + '</label>' + inner + '</div>'; }
  function fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }
  var ALLOWED_EXT = ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'webp', 'ai', 'psd', 'ppt', 'pptx', 'xls', 'xlsx'];
  var MAX_FILE_MB = 50;

  function renderSteps() {
    $('#mp-steps').innerHTML = STEPS.map(function (s, i) {
      var cls = i === order.step ? 'is-on' : (i < order.step ? 'is-done' : '');
      return '<li class="' + cls + '"><b>' + (i + 1) + '</b>' + esc(s) + '</li>';
    }).join('');
    $('#mp-prev').disabled = order.step === 0;
    $('#mp-next').textContent = order.step === 4 ? 'أرسل الطلب' : (order.step === 5 ? 'طلب جديد' : 'التالي ←');
    $('#mp-config-error').hidden = true;
  }
  function renderConfig() {
    if (!order) order = freshOrder(null);
    renderSteps();
    var body = $('#mp-config-body'), st = order.step;
    if (st === 0) {
      body.innerHTML = '<h3>إيه اللي عايز تطبعه؟</h3><p class="mp-config-hint">اختر نوع المنتج وهنكمل معاك باقي الخطوات حسب اختيارك.</p>' +
        '<div class="mp-opt-grid">' + PRODUCTS.map(function (p) {
          return '<button type="button" class="mp-opt' + (order.product === p[0] ? ' is-on' : '') + '" data-product="' + esc(p[0]) + '"><b>' + esc(p[0]) + '</b><small>' + esc(p[1]) + '</small></button>';
        }).join('') + '</div>';
      $$('[data-product]', body).forEach(function (b) {
        b.addEventListener('click', function () { order.product = b.dataset.product; order.serviceName = ''; renderConfig(); });
      });
    } else if (st === 1) {
      body.innerHTML = '<h3>ملفاتك</h3><p class="mp-config-hint">اختر ملفاتك ليتسجل اسمها وحجمها في الطلب. ' +
        '<b>الملف نفسه هتبعته واتساب عند تأكيد الطلب</b> — الرفع الآمن على الخادم لسه قيد التجهيز، ومش هنوهمك إنه اترفع.</p>' +
        '<div class="mp-drop"><p>اسحب ملفاتك هنا أو اخترها من جهازك</p>' +
        '<small>PDF أو DOCX أو صور أو ملفات تصميم — حتى ' + MAX_FILE_MB + ' MB للملف الواحد</small><br /><br />' +
        '<label class="mp-btn mp-btn-primary mp-btn-sm" for="mp-files">اختيار الملفات</label>' +
        '<input id="mp-files" type="file" multiple hidden accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.ai,.psd,.ppt,.pptx,.xls,.xlsx" /></div>' +
        '<ul class="mp-file-list" id="mp-file-list"></ul>' +
        '<p class="mp-config-hint" style="margin-top:14px">معندكش ملف جاهز؟ كمّل عادي واكتب فكرتك في الملاحظات، وفريق التصميم يجهزها معاك.</p>';
      renderFileList();
      $('#mp-files').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
      var drop = $('.mp-drop', body);
      ['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); addFiles(e.dataTransfer.files); });
    } else if (st === 2) {
      body.innerHTML = '<h3>مواصفات الطباعة</h3><p class="mp-config-hint">حدد مواصفاتك بدقة عشان السعر النهائي يطلع مظبوط من أول مرة.</p>' +
        '<div class="mp-form-grid">' +
        field('مقاس الورق', radioRow('size', ['A5', 'A4', 'A3', 'مقاس خاص'], order.size)) +
        field('الألوان', radioRow('color', ['أبيض وأسود', 'ألوان'], order.color)) +
        field('الأوجه', radioRow('sides', ['وجه واحد', 'وجهان'], order.sides)) +
        field('اتجاه الطباعة', radioRow('orientation', ['طولي', 'عرضي'], order.orientation)) +
        field('نوع الورق', '<select id="mp-paper">' +
          ['ورق عادي 80 جرام', 'ورق 100 جرام', 'كوشيه 150 جرام', 'كوشيه 250 جرام', 'ورق مقوى', 'حسب اقتراح الإدارة']
            .map(function (p) { return '<option' + (p === order.paper ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select>') +
        field('عدد النسخ', '<input id="mp-copies" type="number" min="1" max="100000" value="' + order.copies + '" inputmode="numeric" />') +
        field('عدد الصفحات (إن عرفته)', '<input id="mp-pages" type="number" min="1" placeholder="مثال: 120" value="' + esc(order.pages) + '" inputmode="numeric" />') +
        field('نطاق الصفحات (اختياري)', '<input id="mp-range" type="text" placeholder="مثال: من 1 إلى 50" value="' + esc(order.pageRange) + '" />') +
        '</div>';
      bindRadios(body);
    } else if (st === 3) {
      var extras = ['تغليف حراري', 'قص وتخريم', 'ترقيم الصفحات', 'طي وتكسير', 'تصميم أو تعديل ملف', 'تجهيز الملف للطباعة'];
      body.innerHTML = '<h3>التشطيب</h3><p class="mp-config-hint">اختر التجليد وأي خدمات إضافية تحتاجها.</p>' +
        field('التجليد', radioRow('finishing', ['بدون تجليد', 'تجليد سلك', 'تجليد حراري', 'تجليد فاخر', 'دباسة / تدبيس'], order.finishing)) +
        field('خدمات إضافية (اختياري)', '<div class="mp-radio-row">' + extras.map(function (x) {
          return '<button type="button" class="mp-radio' + (order.extras.indexOf(x) !== -1 ? ' is-on' : '') + '" data-extra="' + esc(x) + '">' + esc(x) + '</button>';
        }).join('') + '</div>') +
        field('ملاحظاتك على الطلب', '<textarea id="mp-notes" rows="3" placeholder="أي تفاصيل إضافية: الفكرة، المناسبة، موعد تحتاجه فيه…">' + esc(order.notes) + '</textarea>');
      bindRadios(body);
      $$('[data-extra]', body).forEach(function (b) {
        b.addEventListener('click', function () {
          var i = order.extras.indexOf(b.dataset.extra);
          if (i === -1) order.extras.push(b.dataset.extra); else order.extras.splice(i, 1);
          b.classList.toggle('is-on');
        });
      });
    } else if (st === 4) {
      body.innerHTML = '<h3>مراجعة الطلب وبياناتك</h3><p class="mp-config-hint">راجع الملخص واكتب بيانات التواصل، وبعد الإرسال هنرجع لك بالسعر النهائي قبل أي تنفيذ.</p>' +
        summaryHtml() +
        '<div class="mp-form-grid" style="margin-top:20px">' +
        field('الاسم بالكامل *', '<input id="mp-name" type="text" placeholder="اسمك" value="' + esc(order.name) + '" autocomplete="name" />') +
        field('رقم واتساب *', '<input id="mp-phone" type="tel" placeholder="01xxxxxxxxx" value="' + esc(order.phone) + '" autocomplete="tel" dir="ltr" style="text-align:left" />') +
        field('المدينة', radioRow('city', ['ههيا', 'أبو كبير', 'الزقازيق'], order.city)) +
        field('طريقة الاستلام', radioRow('method', ['pickup', 'lemon-delivery'], order.method).replace(/>pickup</g, '>استلام<').replace(/>lemon-delivery</g, '>توصيل ليمون دليفري<')) +
        '</div>' +
        '<div id="mp-address-wrap"' + (order.method === 'lemon-delivery' ? '' : ' hidden') + '>' +
        field('العنوان بالتفصيل للتوصيل *', '<input id="mp-address" type="text" placeholder="الشارع والمنطقة وعلامة مميزة" value="' + esc(order.address) + '" />') + '</div>';
      bindRadios(body);
    } else if (st === 5) {
      body.innerHTML = successHtml();
      var wa = $('#mp-wa-send'); if (wa) wa.addEventListener('click', function () { toast('افتح واتساب وابعت الرسالة والملفات بنفسك'); });
      var tr = $('#mp-go-track'); if (tr) tr.addEventListener('click', function () {
        $('#mp-track-input').value = order.id; renderTracking(order.id);
        document.getElementById('track').scrollIntoView({ behavior: 'smooth' });
      });
    }
  }
  function bindRadios(body) {
    $$('[data-radio]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        order[b.dataset.radio] = b.dataset.value;
        $$('[data-radio="' + b.dataset.radio + '"]', body).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        if (b.dataset.radio === 'method') $('#mp-address-wrap').hidden = order.method !== 'lemon-delivery';
      });
    });
  }
  function addFiles(fileList) {
    var rejected = [];
    Array.prototype.forEach.call(fileList, function (f) {
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      if (ALLOWED_EXT.indexOf(ext) === -1) { rejected.push(f.name + ' (امتداد غير مدعوم)'); return; }
      if (f.size > MAX_FILE_MB * 1048576) { rejected.push(f.name + ' (أكبر من ' + MAX_FILE_MB + ' MB)'); return; }
      order.files.push({ name: f.name, size: f.size, ext: ext });
    });
    renderFileList();
    if (rejected.length) showError('ملفات لم تُقبل: ' + rejected.join('، '));
    else if (fileList.length) toast('اتسجلت ملفاتك في الطلب — هتبعتها واتساب عند التأكيد');
  }
  function renderFileList() {
    var box = $('#mp-file-list'); if (!box) return;
    box.innerHTML = order.files.map(function (f, i) {
      return '<li><span class="mp-file-name" dir="ltr">' + esc(f.name) + '</span>' +
        '<span>' + fmtSize(f.size) + '</span>' +
        '<button type="button" data-remove-file="' + i + '">حذف</button></li>';
    }).join('');
    $$('[data-remove-file]', box).forEach(function (b) {
      b.addEventListener('click', function () { order.files.splice(+b.dataset.removeFile, 1); renderFileList(); });
    });
  }
  function specsText() {
    return [order.size, order.color, order.sides, order.paper, order.orientation,
      order.pages ? order.pages + ' صفحة' : '', order.pageRange ? 'نطاق: ' + order.pageRange : '',
      order.copies + ' نسخة', order.finishing].concat(order.extras).filter(Boolean).join(' · ');
  }
  function summaryHtml() {
    var rows = [
      ['المنتج', order.serviceName || order.product],
      ['الملفات', order.files.length ? order.files.map(function (f) { return f.name + ' (' + fmtSize(f.size) + ')'; }).join('، ') + ' — تُرسل واتساب عند التأكيد' : 'لا ملفات — الفكرة في الملاحظات'],
      ['المواصفات', specsText()],
      ['ملاحظات', order.notes || 'لا يوجد']
    ];
    return '<div class="mp-summary"><dl>' + rows.map(function (r) {
      return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>';
    }).join('') + '</dl>' +
      '<div class="mp-pricing-box"><b>التسعير: يدوي حسب المواصفات.</b> ' +
      'لا يوجد سعر تقديري مخترع — السعر <b>النهائي</b> يصلك من الإدارة قبل التنفيذ، ' +
      'ولا يُنفذ الطلب قبل اعتمادك له. المخصص بمقدم يحدد عند التأكيد.</div></div>';
  }
  function showError(msg) {
    var e = $('#mp-config-error'); e.textContent = msg; e.hidden = false;
    e.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function collectStep() {
    if (order.step === 2) {
      order.paper = $('#mp-paper').value;
      order.copies = Math.max(1, parseInt($('#mp-copies').value, 10) || 1);
      order.pages = $('#mp-pages').value.trim();
      order.pageRange = $('#mp-range').value.trim();
    }
    if (order.step === 3) order.notes = $('#mp-notes').value.trim();
    if (order.step === 4) {
      order.name = $('#mp-name').value.trim();
      order.phone = $('#mp-phone').value.replace(/[\s-]/g, '');
      var a = $('#mp-address'); order.address = a ? a.value.trim() : '';
    }
  }
  function validateStep() {
    collectStep();
    if (order.step === 0 && !order.product) return 'اختر نوع المنتج أولًا.';
    if (order.step === 4) {
      if (order.name.length < 3) return 'اكتب اسمك بالكامل.';
      if (!/^01\d{9}$/.test(order.phone)) return 'اكتب رقم واتساب مصري صحيح: 01 وبعده 9 أرقام.';
      if (order.method === 'lemon-delivery' && order.address.length < 8) return 'اكتب عنوان التوصيل بالتفصيل.';
    }
    return '';
  }

  /* ============ إرسال الطلب لقاعدة البيانات مع سقوط محلي صادق ============ */
  function newOrderId() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return 'MZ-PRN-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' +
      String(Math.floor(10000 + Math.random() * 90000));
  }
  var STAGES = ['تم استلام الطلب', 'مراجعة الملفات', 'انتظار اعتماد العميل', 'انتظار الدفع عند الحاجة',
    'قيد التجهيز', 'قيد الطباعة', 'التشطيب والتغليف', 'جاهز للاستلام أو التسليم', 'تم التسليم'];
  function loadOrders() {
    try { return JSON.parse(localStorage.getItem('maz-print-orders') || '[]'); } catch (e) { return []; }
  }
  function saveOrderLocal(rec) {
    var all = loadOrders().filter(function (o) { return o.id !== rec.id; });
    all.unshift(rec);
    try { localStorage.setItem('maz-print-orders', JSON.stringify(all.slice(0, 30))); } catch (e) {}
  }
  function submitToDb(rec) {
    if (TEST_MODE) return Promise.resolve('test');
    var db = null;
    try {
      var cfg = window.AL_MANSSA_CONFIG || {};
      if (cfg.supabaseUrl && cfg.supabaseAnonKey && window.MadarAuth) db = window.MadarAuth.createClient();
    } catch (e) { db = null; }
    if (!db) return Promise.resolve(false);
    return db.from('maz_orders').insert({
      id: rec.id, customer_name: rec.name, phone_whatsapp: rec.phone, city: rec.city,
      delivery_method: rec.method, address_text: rec.address || null, status: 'new',
      payment_method: 'quote', payment_confirmed: false,
      notes: ['MAZ PRINT: ' + rec.product, rec.notes,
        rec.files.length ? 'ملفات عند العميل: ' + rec.files.map(function (f) { return f.name; }).join('، ') + ' (تُرسل واتساب)' : '']
        .filter(Boolean).join(' · ')
    }).then(function (res) {
      if (res.error) return false;
      return db.from('maz_order_items').insert({
        order_id: rec.id, product_id: null, product_code: 'MAZ-PRN',
        name_snapshot: 'MAZ PRINT — ' + rec.product, item_type: 'service',
        qty: rec.copies, unit_price_egp: null,
        details: { source: 'maz-print', service: rec.serviceName || rec.product, specs: rec.specs,
          files: rec.files, notes: rec.notes, pricing: 'manual' }
      }).then(function (r2) {
        if (r2.error) return false;
        return db.from('maz_print_requests').insert({
          order_id: rec.id, status: 'new',
          specs: { product: rec.product, service: rec.serviceName || '', size: rec.size, color: rec.color,
            sides: rec.sides, paper: rec.paper, orientation: rec.orientation, pages: rec.pages,
            pageRange: rec.pageRange, copies: rec.copies, finishing: rec.finishing, extras: rec.extras,
            files: rec.files, pricingMode: 'manual' }
        }).then(function () { return true; }, function () { return true; });
      });
    }).catch(function () { return false; });
  }
  function waLink(rec) {
    var lines = ['طلب طباعة جديد — MAZ PRINT', 'رقم الطلب: ' + rec.id, '',
      'المنتج: ' + rec.product, 'المواصفات: ' + rec.specs,
      'الملفات: ' + (rec.files.length ? rec.files.map(function (f) { return f.name; }).join('، ') + ' (هبعتها هنا)' : 'لا ملفات — الفكرة في الملاحظات'),
      'الاسم: ' + rec.name, 'المدينة: ' + rec.city,
      'الاستلام: ' + (rec.method === 'lemon-delivery' ? 'توصيل — ' + rec.address : 'استلام'),
      'ملاحظات: ' + (rec.notes || 'لا يوجد'), '',
      'منتظر السعر النهائي قبل التنفيذ.'];
    return 'https://wa.me/?text=' + encodeURIComponent(lines.join('\n'));
  }
  function successHtml() {
    var rec = order.record;
    var dbNote = rec.db === 'test'
      ? 'وضع تجريبي: لم يُرسل شيء لقاعدة بيانات الإنتاج.'
      : rec.db
        ? 'طلبك اتسجل فعليًا في قاعدة بيانات مكتبة ماز برقمه، وهيظهر للإدارة للمراجعة والتسعير.'
        : 'تعذر التسجيل في قاعدة البيانات دلوقتي، فطلبك محفوظ على جهازك — ابعته واتساب بالزر اللي تحت عشان يوصل الإدارة ولا يضيع.';
    return '<div class="mp-success">' +
      '<div class="mp-success-ic"><svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>' +
      '<h3>تم استلام طلب الطباعة</h3>' +
      '<div class="mp-order-no" dir="ltr">' + esc(rec.id) + '</div>' +
      '<p class="mp-config-hint">' + esc(dbNote) + '<br />' +
      'الخطوة الجاية: الإدارة تراجع ملفاتك ومواصفاتك وترجع لك بالسعر النهائي قبل التنفيذ. ' +
      (rec.files.length ? 'ابعت ملفاتك واتساب مع رسالة الطلب.' : '') + '</p>' +
      '<div class="mp-success-actions">' +
      '<a class="mp-btn mp-btn-wa" id="mp-wa-send" href="' + waLink(rec) + '" target="_blank" rel="noopener">إرسال الطلب والملفات واتساب</a>' +
      '<button type="button" class="mp-btn mp-btn-ghost-dark" id="mp-go-track">متابعة حالة الطلب</button>' +
      '</div></div>';
  }
  function submitOrder() {
    var btn = $('#mp-next'); btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
    var rec = { id: newOrderId(), product: order.serviceName || order.product,
      serviceName: order.serviceName, specs: specsText(), files: order.files,
      size: order.size, color: order.color, sides: order.sides, paper: order.paper,
      orientation: order.orientation, pages: order.pages, pageRange: order.pageRange,
      copies: order.copies, finishing: order.finishing, extras: order.extras,
      notes: order.notes, name: order.name, phone: order.phone, city: order.city,
      method: order.method, address: order.address,
      stage: 0, statusLabel: STAGES[0], createdAt: new Date().toISOString(), db: false };
    submitToDb(rec).then(function (ok) {
      rec.db = ok; order.record = rec; order.id = rec.id;
      saveOrderLocal(rec);
      order.step = 5; btn.disabled = false;
      renderConfig(); renderMyOrders();
      toast(ok ? 'تم إرسال طلب الطباعة بنجاح' : 'الطلب محفوظ على جهازك — ابعته واتساب');
    });
  }

  /* ============ التخصيص والمعاينة ============ */
  var CUSTOM = {
    mug: { label: 'مج مطبوع', service: 'gifts-1', colors: [['#FFFFFF', 'أبيض'], ['#142B4A', 'كحلي'], ['#C2185B', 'وردي'], ['#0E9594', 'تركوازي']],
      fields: [['text', 'الاسم أو العبارة', 'مثال: أحلى هدية'], ['sub', 'سطر إضافي (اختياري)', 'مثال: عيد ميلاد سعيد']] },
    shirt: { label: 'تيشيرت مطبوع', service: 'gifts-2', colors: [['#246BFD', 'أزرق'], ['#142B4A', 'كحلي'], ['#FFFFFF', 'أبيض'], ['#C2185B', 'وردي']],
      fields: [['text', 'التصميم أو العبارة', 'مثال: MAZ PRINT'], ['size', 'المقاس', '']] },
    card: { label: 'كارت أعمال', service: 'promo-1', colors: [['#142B4A', 'كحلي'], ['#0E9594', 'تركوازي'], ['#7C4DBE', 'بنفسجي'], ['#FFFFFF', 'أبيض']],
      fields: [['text', 'الاسم', 'مثال: محمود زكريا'], ['sub', 'المسمى أو النشاط', 'مثال: مصمم جرافيك'], ['phone', 'رقم التواصل', '01xxxxxxxxx']] },
    cert: { label: 'شهادة / درع', service: 'paper-6', colors: [['#B8860B', 'ذهبي'], ['#142B4A', 'كحلي'], ['#0E9594', 'تركوازي']],
      fields: [['text', 'اسم المكرَّم', 'مثال: أحمد محمد'], ['sub', 'المناسبة', 'مثال: التفوق الدراسي']] }
  };
  var customKind = 'mug';
  var customState = { text: '', sub: '', phone: '', size: 'L', color: '#FFFFFF', pos: 'المنتصف' };
  function darkText(hex) {
    var c = hex.replace('#', '');
    var r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150;
  }
  function renderCustom() {
    $('#mp-custom-tabs').innerHTML = Object.keys(CUSTOM).map(function (k) {
      return '<button type="button" role="tab" aria-selected="' + (k === customKind) + '" class="mp-chip' +
        (k === customKind ? ' is-on' : '') + '" data-custom="' + k + '">' + CUSTOM[k].label + '</button>';
    }).join('');
    $$('[data-custom]').forEach(function (b) {
      b.addEventListener('click', function () {
        customKind = b.dataset.custom;
        customState.color = CUSTOM[customKind].colors[0][0];
        renderCustom();
      });
    });
    var def = CUSTOM[customKind];
    var html = def.fields.map(function (f) {
      if (f[0] === 'size') return field(f[1], '<div class="mp-radio-row">' + ['S', 'M', 'L', 'XL', 'XXL'].map(function (s) {
        return '<button type="button" class="mp-radio' + (customState.size === s ? ' is-on' : '') + '" data-csize="' + s + '">' + s + '</button>';
      }).join('') + '</div>');
      return field(f[1], '<input type="text" data-cfield="' + f[0] + '" placeholder="' + esc(f[2]) + '" value="' + esc(customState[f[0]]) + '" />');
    }).join('');
    html += field('اللون', '<div class="mp-swatches">' + def.colors.map(function (c) {
      return '<button type="button" class="mp-swatch' + (customState.color === c[0] ? ' is-on' : '') +
        '" style="background:' + c[0] + '" data-ccolor="' + c[0] + '" aria-label="لون ' + c[1] + '" title="' + c[1] + '"></button>';
    }).join('') + '</div>');
    html += field('موضع الطباعة', '<div class="mp-radio-row">' + ['المنتصف', 'أعلى', 'أسفل'].map(function (p) {
      return '<button type="button" class="mp-radio' + (customState.pos === p ? ' is-on' : '') + '" data-cpos="' + p + '">' + p + '</button>';
    }).join('') + '</div>');
    $('#mp-custom-form').innerHTML = html;
    $$('[data-cfield]').forEach(function (i) {
      i.addEventListener('input', function () { customState[i.dataset.cfield] = i.value; renderPreview(); });
    });
    $$('[data-csize]').forEach(function (b) { b.addEventListener('click', function () { customState.size = b.dataset.csize; renderCustom(); }); });
    $$('[data-ccolor]').forEach(function (b) { b.addEventListener('click', function () { customState.color = b.dataset.ccolor; renderCustom(); }); });
    $$('[data-cpos]').forEach(function (b) { b.addEventListener('click', function () { customState.pos = b.dataset.cpos; renderCustom(); }); });
    renderPreview();
  }
  function renderPreview() {
    var t = customState.text.trim() || 'اسمك هنا';
    var sub = customState.sub.trim(), fg = darkText(customState.color) ? '#142B4A' : '#FFFFFF';
    var align = customState.pos === 'أعلى' ? 'start' : (customState.pos === 'أسفل' ? 'end' : 'center');
    var inner = '<div><div class="mp-mock-text" style="font-size:24px">' + esc(t) + '</div>' +
      (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
    var html = '';
    if (customKind === 'mug')
      html = '<div class="mp-mock mp-mock-mug" style="--mock:' + customState.color + ';color:' + fg + ';align-items:' + align + '">' + inner + '</div>';
    else if (customKind === 'shirt')
      html = '<div class="mp-mock mp-mock-shirt" style="--mock:' + customState.color + ';color:' + fg + ';align-items:' + align + '">' + inner + '<small>مقاس ' + customState.size + '</small></div>';
    else if (customKind === 'card')
      html = '<div class="mp-mock mp-mock-card" style="--mock:' + customState.color + ';color:' + fg + '">' +
        '<div class="mp-mock-text" style="font-size:24px">' + esc(t) + '</div>' +
        (sub ? '<small>' + esc(sub) + '</small>' : '') +
        (customState.phone.trim() ? '<small dir="ltr" style="text-align:right">' + esc(customState.phone.trim()) + '</small>' : '') + '</div>';
    else
      html = '<div class="mp-mock mp-mock-cert" style="--mock:' + customState.color + '">' +
        '<small>شهادة تقدير</small><div class="mp-mock-text" style="font-size:26px">' + esc(t) + '</div>' +
        (sub ? '<small>تقديرًا لـ' + esc(sub) + '</small>' : '') + '</div>';
    $('#mp-custom-preview').innerHTML = html;
  }

  /* ============ متابعة الطلب ============ */
  function renderTracking(id) {
    var box = $('#mp-track-result');
    id = String(id || '').trim().toUpperCase();
    if (!id) { box.innerHTML = ''; return; }
    var rec = loadOrders().filter(function (o) { return o.id.toUpperCase() === id; })[0];
    if (!rec) {
      box.innerHTML = '<div class="mp-track-card"><b>لا يوجد طلب بهذا الرقم على هذا الجهاز.</b>' +
        '<p class="mp-note">تأكد من رقم الطلب. المتابعة هنا تعرض طلباتك المحفوظة على جهازك، ' +
        'وتحديث الحالة يتم من إدارة مكتبة ماز — لو طلبت من جهاز تاني، تواصل مع الإدارة برقم طلبك.</p></div>';
      return;
    }
    var stage = Math.min(rec.stage || 0, STAGES.length - 1);
    box.innerHTML = '<div class="mp-track-card">' +
      '<b>طلب <span dir="ltr">' + esc(rec.id) + '</span></b> · ' + esc(rec.product) +
      ' <span class="mp-badge">' + esc(STAGES[stage]) + '</span>' +
      '<p class="mp-note">' + esc(rec.specs) + '<br />اتسجل: ' +
      new Date(rec.createdAt).toLocaleString('ar-EG-u-nu-latn') +
      (rec.db === true ? ' · مسجل في قاعدة بيانات مكتبة ماز' : rec.db === 'test' ? ' · طلب تجريبي' : ' · محفوظ على جهازك، أرسله واتساب للإدارة') + '</p>' +
      '<ol class="mp-track-stages">' + STAGES.map(function (s, i) {
        return '<li class="' + (i < stage ? 'is-done' : i === stage ? 'is-now' : '') + '">' + esc(s) + '</li>';
      }).join('') + '</ol></div>';
  }
  function renderMyOrders() {
    var all = loadOrders();
    $('#mp-my-orders').innerHTML = all.length
      ? '<h3 style="margin:26px 0 4px">طلباتي الطباعية على هذا الجهاز</h3>' + all.map(function (o) {
          return '<div class="mp-my-order"><span><b dir="ltr">' + esc(o.id) + '</b> · ' + esc(o.product) + '</span>' +
            '<span class="mp-badge">' + esc(STAGES[Math.min(o.stage || 0, STAGES.length - 1)]) + '</span>' +
            '<button type="button" class="mp-btn mp-btn-outline mp-btn-sm" data-track="' + esc(o.id) + '">عرض الحالة</button></div>';
        }).join('')
      : '';
    $$('[data-track]').forEach(function (b) {
      b.addEventListener('click', function () { $('#mp-track-input').value = b.dataset.track; renderTracking(b.dataset.track); });
    });
  }

  /* ============ أنيميشن ظهور هادئ ============ */
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { threshold: 0.08 }) : null;
  function observeReveals() {
    $$('.mp-reveal:not(.is-in)').forEach(function (el) {
      if (io) io.observe(el); else el.classList.add('is-in');
    });
  }

  /* ============ تهيئة ============ */
  function init() {
    renderNeeds(); renderPopular(); renderFilters(); renderServices();
    renderGallery(); renderCustom(); renderMyOrders();
    order = freshOrder(null); renderConfig();
    observeReveals();
    var searchTimer;
    $('#mp-search').addEventListener('input', function (e) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { query = e.target.value; renderServices(); }, 150);
    });
    $('#mp-prev').addEventListener('click', function () {
      collectStep(); if (order.step > 0) { order.step--; renderConfig(); }
    });
    $('#mp-next').addEventListener('click', function () {
      if (order.step === 5) { order = freshOrder(null); renderConfig(); return; }
      var err = validateStep();
      if (err) { showError(err); return; }
      if (order.step === 4) { submitOrder(); return; }
      order.step++; renderConfig();
      document.getElementById('order').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#mp-custom-order').addEventListener('click', function () {
      var def = CUSTOM[customKind];
      var colorName = (def.colors.filter(function (c) { return c[0] === customState.color; })[0] || [])[1] || customState.color;
      var text = 'تخصيص ' + def.label + ': «' + (customState.text.trim() || 'بدون نص بعد') + '»' +
        (customState.sub.trim() ? ' — ' + customState.sub.trim() : '') +
        ' · اللون: ' + colorName + ' · الموضع: ' + customState.pos +
        (customKind === 'shirt' ? ' · المقاس: ' + customState.size : '') +
        (customState.phone.trim() ? ' · رقم الكارت: ' + customState.phone.trim() : '');
      startOrder(def.service, text);
      toast('مواصفات تخصيصك اتنقلت لطلب الطباعة');
    });
    $('#mp-track-form').addEventListener('submit', function (e) {
      e.preventDefault(); renderTracking($('#mp-track-input').value);
    });
    $('#mp-lightbox-close').addEventListener('click', function () { $('#mp-lightbox').hidden = true; });
    $('#mp-lightbox').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') $('#mp-lightbox').hidden = true;
    });
    var preset = new URLSearchParams(location.search).get('service');
    if (preset && serviceById(preset)) startOrder(preset);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
