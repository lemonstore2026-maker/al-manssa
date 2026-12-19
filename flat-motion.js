/* مَدار — Motion هادئ خفيف بلا مكتبات.
   قواعد أمان: أي observer يكتب فقط عند تغيّر فعلي، وكل شيء
   يفشل مفتوحًا (المحتوى يظهر) إن غاب IntersectionObserver. */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- Reveal + stagger --- */
  function tagReveals(root) {
    var groups = root.querySelectorAll(
      '.ecosystem-grid,.features-grid,.howto-grid,.stages-grid,.kpi-grid,.quick-grid,.faq-list,' +
      '.subject-row,.home-benefits ul,.ps-home-grid,.ecosystem-grid,' +
      '.knowledge-fields-grid,.knowledge-articles');
    groups.forEach(function (g) {
      Array.prototype.forEach.call(g.children, function (child, i) {
        if (!child.hasAttribute('data-reveal')) {
          child.setAttribute('data-reveal', '');
          child.style.setProperty('--reveal-i', Math.min(i, 7));
        }
      });
    });
    root.querySelectorAll(
      '.section-head,.ps-home .ps-card,.stage-card,.knowledge-copy,.knowledge-visual,' +
      '.knowledge-subhead,.knowledge-empty-v2,.podcast-copy,.podcast-stage,.panel,.welcome,' +
      '#register,#auth,.home-cta-inner'
    ).forEach(function (el) {
      if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '');
    });
  }

  var revealIO = null;
  function observeReveals(root) {
    var els = root.querySelectorAll('[data-reveal]:not(.revealed)');
    if (reduced || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('revealed'); });
      return;
    }
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && !en.target.classList.contains('revealed')) {
            en.target.classList.add('revealed');
            revealIO.unobserve(en.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    }
    els.forEach(function (el) { revealIO.observe(el); });
  }

  /* --- Count-up لأرقام لوحات الإدارة --- */
  function countUp(el) {
    if (el.dataset.counted === '1') return;
    var raw = (el.textContent || '').replace(/[^\d.]/g, '');
    var target = parseFloat(raw);
    if (!isFinite(target) || target <= 0 || target > 1000000) { el.dataset.counted = '1'; return; }
    el.dataset.counted = '1';
    if (reduced) return;
    var start = null, dur = 650;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = Math.round(target * eased);
      var text = String(val);
      if (el.textContent !== text) el.textContent = text;
      if (p < 1) requestAnimationFrame(step);
      else if (el.textContent !== String(Math.round(target))) el.textContent = String(Math.round(target));
    }
    requestAnimationFrame(step);
  }
  function observeCounts(root) {
    var els = root.querySelectorAll('.kpi-body > b, .stat > b, .summary-strip b');
    if (!els.length) return;
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(countUp); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { countUp(en.target); io.unobserve(en.target); }
      });
    }, { threshold: 0.4 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* --- رسوم مسطحة: عرض الأعمدة عند الظهور --- */
  function observeCharts(root) {
    var fills = root.querySelectorAll('.flat-chart-fill[data-w]:not(.filled)');
    if (!fills.length) return;
    function fill(el) {
      if (el.classList.contains('filled')) return;
      el.classList.add('filled');
      el.style.width = el.getAttribute('data-w') + '%';
    }
    if (reduced || !('IntersectionObserver' in window)) { fills.forEach(fill); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { fill(en.target); io.unobserve(en.target); }
      });
    }, { threshold: 0.3 });
    fills.forEach(function (el) { io.observe(el); });
  }

  /* --- Loading state لأزرار إرسال النماذج --- */
  document.addEventListener('submit', function (e) {
    var btn = e.target.querySelector('button[type="submit"],input[type="submit"]');
    if (!btn || btn.disabled || btn.classList.contains('is-loading')) return;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    setTimeout(function () {
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
    }, 6000);
  }, true);

  /* --- مجموعات Sidebar قابلة للطي (لوحة الإدارة) --- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.nav-group-toggle');
    if (!t) return;
    var group = t.closest('.nav-group');
    if (!group) return;
    var closed = group.classList.toggle('closed');
    t.setAttribute('aria-expanded', String(!closed));
  });

  /* --- حالة تشغيل البودكاست للموجة المتحركة --- */
  document.addEventListener('play', function (e) {
    if (e.target && e.target.tagName === 'AUDIO') document.body.classList.add('pc-playing');
  }, true);
  ['pause', 'ended'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (e.target && e.target.tagName === 'AUDIO') document.body.classList.remove('pc-playing');
    }, true);
  });

  /* --- لفّ سهم «←» في الأزرار ليتحرك عند المرور --- */
  function wrapArrows(root) {
    root.querySelectorAll('a.btn,button.btn,.eco-btn').forEach(function (btn) {
      if (btn.dataset.arrowWrapped === '1' || btn.querySelector('.btn-arrow')) return;
      for (var i = btn.childNodes.length - 1; i >= 0; i--) {
        var node = btn.childNodes[i];
        if (node.nodeType !== 3 || node.nodeValue.indexOf('←') === -1) continue;
        var parts = node.nodeValue.split('←');
        var frag = document.createDocumentFragment();
        frag.appendChild(document.createTextNode(parts[0]));
        var span = document.createElement('span');
        span.className = 'btn-arrow';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = '←';
        frag.appendChild(span);
        frag.appendChild(document.createTextNode(parts.slice(1).join('←')));
        btn.replaceChild(frag, node);
        btn.dataset.arrowWrapped = '1';
        break;
      }
    });
  }


  /* --- سهم خفيف لأزرار CTA الأساسية (هيرو/ختامي/اشتراكات) --- */
  function addCtaArrows(root) {
    root.querySelectorAll('.hero-primary,.cta-btn,.ps-home .ps-btn.gold,.ps-home .ps-btn:not(.outline)').forEach(function (btn) {
      if (btn.dataset.arrowAdded === '1' || btn.querySelector('.btn-arrow')) return;
      var span = document.createElement('span');
      span.className = 'btn-arrow';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = '←';
      btn.appendChild(span);
      btn.dataset.arrowAdded = '1';
    });
  }

  /* --- ظل هيدر خفيف عند التمرير (كتابة عند التغيّر فقط) --- */
  var stuckState = null, stuckTicking = false;
  function updateStuck() {
    stuckTicking = false;
    var header = document.querySelector('.home-header');
    if (!header) return;
    var stuck = window.scrollY > 8;
    if (stuck === stuckState) return;
    stuckState = stuck;
    header.classList.toggle('is-stuck', stuck);
  }
  window.addEventListener('scroll', function () {
    if (stuckTicking) return;
    stuckTicking = true;
    requestAnimationFrame(updateStuck);
  }, { passive: true });

  /* --- Parallax خفيف جدًا لصورة Hero (متغير CSS فقط، بلا إعادة رسم) --- */
  var parallaxTicking = false, lastParallax = null;
  function updateParallax() {
    parallaxTicking = false;
    var photo = document.querySelector('.hero-photo');
    if (!photo) return;
    var rect = photo.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    var progress = Math.min(1, Math.max(0, window.scrollY / Math.max(1, rect.height)));
    var value = Math.round(progress * 14 * 2) / 2;
    if (value === lastParallax) return;
    lastParallax = value;
    photo.style.setProperty('--hero-parallax', value + 'px');
  }
  if (!reduced) {
    window.addEventListener('scroll', function () {
      if (parallaxTicking) return;
      parallaxTicking = true;
      requestAnimationFrame(updateParallax);
    }, { passive: true });
  }


  /* --- Sticky storytelling: مايلستونز مربوطة بخط تقدم يملى مع الاسكرول --- */
  var storyBound = false;
  function setupStory() {
    var section = document.querySelector('.story');
    var stepsWrap = document.querySelector('.story-steps');
    var steps = Array.prototype.slice.call(document.querySelectorAll('.story-step'));
    if (!section || !stepsWrap || !steps.length) return;
    var arNums = ['1','2','3','4','5'];
    function activate(i) {
      steps.forEach(function (el, j) {
        el.classList.toggle('is-active', j === i);
        el.classList.toggle('is-done', j < i);
      });
      document.querySelectorAll('.story-scene').forEach(function (el) { el.classList.toggle('is-active', Number(el.dataset.scene) === i); });
      document.querySelectorAll('.story-dots i').forEach(function (d, j) { d.classList.toggle('on', j === i); });
      var counter = section.querySelector('.story-counter');
      if (counter) counter.textContent = arNums[i] || String(i + 1);
    }
    if (reduced) { steps.forEach(function (el) { el.classList.add('is-active'); }); section.style.setProperty('--story-progress', '1'); return; }
    if (storyBound) return;
    storyBound = true;
    var ticking = false, lastActive = -1;
    function update() {
      ticking = false;
      var wrap = document.querySelector('.story-steps');
      var sec = document.querySelector('.story');
      var list = Array.prototype.slice.call(document.querySelectorAll('.story-step'));
      if (!wrap || !sec || !list.length) return;
      var vh = window.innerHeight;
      var point = vh * (window.innerWidth <= 900 ? 0.78 : 0.52);
      var rect = wrap.getBoundingClientRect();
      /* التقدم على امتداد الخط بين أول نقطة وآخر نقطة */
      var first = list[0].getBoundingClientRect();
      var last = list[list.length - 1].getBoundingClientRect();
      var startY = first.top + first.height / 2;
      var endY = last.top + last.height / 2;
      var progress = Math.min(1, Math.max(0, (point - startY) / Math.max(1, endY - startY)));
      sec.style.setProperty('--story-progress', progress.toFixed(4));
      var active = Math.round(progress * (list.length - 1));
      if (rect.top > point) active = 0;
      if (active !== lastActive) { lastActive = active; activate(active); }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  /* --- مسح DOM عند التغيّر فقط، بلا حلقات كتابة --- */
  var scheduled = false;
  function scan() {
    scheduled = false;
    try {
      tagReveals(document);
      wrapArrows(document);
      addCtaArrows(document);
      updateStuck();
      observeReveals(document);
      observeCounts(document);
      observeCharts(document);
      setupStory();
    } catch (err) {
      document.querySelectorAll('[data-reveal]').forEach(function (el) { el.classList.add('revealed'); });
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(scan);
  }
  if ('MutationObserver' in window) {
    var mo = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].addedNodes && mutations[i].addedNodes.length) { schedule(); return; }
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();

