/* خريطة مدار وطريقة الاستخدام — تظهر أول زيارة للرئيسية فقط، وزر «خريطة مدار» يعيد فتحها.
   الروابط والمجموعات مطابقة للانشر الحالي في app.js (تعليم / خدمات المنظومة / حسابي). */
(function () {
  'use strict';
  var KEY = 'madar101-map-seen-v1';
  var path = location.pathname;
  var isHome = path === '/' || path === '/index.html';
  if (!isHome) return;

  var GROUPS = [
    { title: 'تعليم', color: '#116E6E', tiles: [
      { label: 'مدار التعليم', sub: 'مراحل · مواد · مجموعات', href: '#branches', color: '#116E6E' },
      { label: 'المكتبة العامة', sub: 'علوم وكتب وكل أقسام الحياة', href: '#knowledge', color: '#9A7414' },
      { label: '🔵⭐ التاريخ كما يجب أن يكون', sub: 'المكتبة العامة ← التاريخ', href: '/history', color: '#17456B' }
    ]},
    { title: 'خدمات المنظومة', color: '#C2185B', tiles: [
      { label: 'مكتبة ماز', sub: 'أدوات وطباعة لباب البيت', href: '/maz-library', color: '#2D7FF9' },
      { label: 'MAZ PRINT', sub: 'طباعة وتنفيذ', href: '/maz-print', color: '#2D7FF9' },
      { label: 'عالم ليمون — منصة ليمون', sub: 'للعملاء والتجّار — اطلب أو انضم كمحل', href: 'https://lemonstore2026-maker.github.io/lemon-platform/', color: '#65A30D', ext: true },
      { label: 'ليمون دليفري', sub: 'توصيل طلباتك', href: 'https://lemonstore2026-maker.github.io/lemon-delivery/', color: '#4D7C0F', ext: true },
      { label: 'سِراج', sub: 'السيرة والسنة بمصادر معتمدة', href: 'https://lemonstore2026-maker.github.io/siraj', color: '#124C3D', ext: true },
      { label: 'سِراج لمواقيت الصلاة', sub: 'مواقيت الصلاة والأذكار', href: 'https://lemonstore2026-maker.github.io/siraj-prayer', color: '#A63A50', ext: true },
      { label: 'AI BOX', sub: '500 أداة مجانية', href: '/ai-box', color: '#B8860B' },
      { label: 'البودكاست', sub: 'الحلقات قريبًا', href: '/podcast', color: '#7C3AED' },
      { label: 'MAZ studio', sub: 'خدمات إبداعية وسوق رقمي', href: 'https://maz-studio-nine.vercel.app', color: '#111111', ext: true }
    ]},
    { title: 'حسابي', color: '#9A7414', tiles: [
      { label: 'الاشتراكات', sub: 'باقات المعلم والطالب', href: '/pricing', color: '#116E6E' },
      { label: 'التسجيل', sub: 'حساب جديد', href: '/signup', color: '#9A7414' },
      { label: 'دخول المشتركين', sub: 'حسابك في مدار', href: '/login', color: '#102F3A' },
      { label: 'كل الروابط', sub: 'روابط المنظومة', href: '/links', color: '#475E64' },
      { label: 'الإدارة', sub: 'للمدير والمعلم', href: '/control', color: '#102F3A' }
    ]}
  ];

  var STEPS = [
    { t: 'اختر وجهتك', p: 'من الخريطة دي أو من «اختر وجهتك في مدار 101» في الرئيسية، دوس على العالم اللي تحتاجه.' },
    { t: 'كل عالم له صفحته', p: 'التعليم والمكتبة والمتجر والأدوات — كل قسم مستقل بذاته وبيوصلك لباقي المنظومة.' },
    { t: 'ارجع في أي وقت', p: 'زر «خريطة مدار» ثابت تحت الشاشة، يفتح الخريطة دي تاني متى احتجتها.' },
    { t: 'سجّل عند الحاجة', p: 'التصفح مفتوح للكل. الحساب والاشتراك بس لما تحتاج لوحتك أو مادتك في مدار التعليم.' }
  ];

  function seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } }
  function markSeen() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }

  var backdrop = null, lastFocus = null;

  function build() {
    backdrop = document.createElement('div');
    backdrop.className = 'mmap-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'خريطة مدار وطريقة الاستخدام');

    var steps = STEPS.map(function (s, i) {
      return '<li class="mmap-step"><span class="mmap-step-num">' + (i + 1) + '</span>' +
        '<div><h3>' + s.t + '</h3><p>' + s.p + '</p></div></li>';
    }).join('');

    var groups = GROUPS.map(function (g) {
      var tiles = g.tiles.map(function (t) {
        return '<a class="mmap-tile" href="' + t.href + '" style="--mt:' + t.color + '"' +
          (t.ext ? ' target="_blank" rel="noopener"' : '') + '>' +
          '<span class="mmap-tile-dot" aria-hidden="true"></span><b>' + t.label + '</b><span>' + t.sub + '</span></a>';
      }).join('');
      return '<section class="mmap-group" style="--mg:' + g.color + '">' +
        '<h3 class="mmap-group-title"><i aria-hidden="true"></i>' + g.title + '</h3>' +
        '<div class="mmap-grid">' + tiles + '</div></section>';
    }).join('');

    backdrop.innerHTML =
      '<div class="mmap-sheet">' +
        '<div class="mmap-orbit" aria-hidden="true"></div>' +
        '<button type="button" class="mmap-close" aria-label="إغلاق خريطة مدار">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        '</button>' +
        '<div class="mmap-head">' +
          '<img src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="" />' +
          '<div><div class="mmap-kicker" dir="ltr">MADAR101 MAP</div>' +
          '<h2>أهلًا بك في مدار 101</h2></div>' +
        '</div>' +
        '<p class="mmap-lead"><b>كل عالمك... في مدار واحد.</b> دي خريطة المنظومة وطريقة استخدامها — اختر وجهتك وابدأ من حيث تحتاج.</p>' +
        '<ol class="mmap-steps">' + steps + '</ol>' +
        groups +
        '<div class="mmap-foot">' +
          '<button type="button" class="mmap-start">ابدأ الاستكشاف</button>' +
          '<span class="mmap-foot-note">الخريطة دي بتظهر أول مرة بس، وتقدر تفتحها تاني من زر «خريطة مدار».</span>' +
        '</div>' +
      '</div>';

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) close();
    });
    backdrop.querySelector('.mmap-close').addEventListener('click', close);
    backdrop.querySelector('.mmap-start').addEventListener('click', close);
    backdrop.querySelectorAll('.mmap-tile').forEach(function (a) {
      a.addEventListener('click', function () { markSeen(); close(true); });
    });
    document.addEventListener('keydown', onKey);
    return backdrop;
  }

  function onKey(e) { if (e.key === 'Escape' && backdrop) close(); }

  function open() {
    if (backdrop) return;
    lastFocus = document.activeElement;
    document.body.appendChild(build());
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (!backdrop) return;
        backdrop.classList.add('mmap-open');
        var start = backdrop.querySelector('.mmap-start');
        if (start) start.focus({ preventScroll: true });
      });
    });
  }

  function close(instant) {
    if (!backdrop) return;
    markSeen();
    document.removeEventListener('keydown', onKey);
    document.documentElement.style.overflow = '';
    var el = backdrop; backdrop = null;
    if (instant) { el.remove(); return; }
    el.classList.remove('mmap-open');
    setTimeout(function () { el.remove(); }, 320);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* زر دائم يعيد فتح الخريطة */
  var fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'mmap-fab';
  fab.setAttribute('aria-label', 'فتح خريطة مدار وطريقة الاستخدام');
  fab.innerHTML =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>خريطة مدار';
  fab.addEventListener('click', open);
  document.body.appendChild(fab);

  /* أول زيارة: تظهر بعد انتهاء شاشة الإقلاع، ولا تحجب روابط عميقة */
  var deepHash = location.hash && location.hash !== '#' && location.hash !== '#top';
  if (!seen() && !deepHash) {
    var tries = 0;
    (function waitBoot() {
      var boot = document.getElementById('boot-reveal');
      if (boot && tries < 40) { tries++; setTimeout(waitBoot, 250); return; }
      setTimeout(open, 500);
    })();
  }
})();
