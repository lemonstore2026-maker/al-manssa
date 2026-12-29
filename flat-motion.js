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
      '.knowledge-fields-grid,.knowledge-articles,.ln-grid');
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
  function revealNearViewport() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    document.querySelectorAll('[data-reveal]:not(.revealed)').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < vh * 1.15 && r.bottom > -vh * 0.15) el.classList.add('revealed');
    });
  }
  window.addEventListener('hashchange', function () {
    requestAnimationFrame(revealNearViewport);
    setTimeout(revealNearViewport, 350);
  });
  window.addEventListener('load', revealNearViewport);
  function observeReveals(root) {
    revealNearViewport();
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

  /* --- هيرو مَدار: Parallax 3D + Zoom + إضاءة تتبع المؤشر ---
     ماوس دقيق فقط (لا لمس/تابلت)، reduced-motion محترم،
     transform/opacity عبر متغيرات CSS وrAF مع تنعيم (lerp). */
  var heroBound = false;
  function setupHeroParallax() {
    if (heroBound || reduced) return;
    var fine = window.matchMedia &&
      window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 861px)').matches;
    if (!fine) return;
    var visual = document.querySelector('.hv3-hero-visual');
    if (!visual) return;
    heroBound = true;
    var target = { x: 0, y: 0, zoom: 1, light: 0 };
    var cur = { x: 0, y: 0, zoom: 1, light: 0 };
    var raf = null;
    function render() {
      raf = null;
      var k = 0.085; /* تنعيم طبيعي بلا قفزات */
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      cur.zoom += (target.zoom - cur.zoom) * k;
      cur.light += (target.light - cur.light) * 0.12;
      visual.style.setProperty('--px', cur.x.toFixed(3));
      visual.style.setProperty('--py', cur.y.toFixed(3));
      visual.style.setProperty('--hv3-ry', (cur.x * 5).toFixed(3) + 'deg');
      visual.style.setProperty('--hv3-rx', (-cur.y * 4).toFixed(3) + 'deg');
      visual.style.setProperty('--hv3-tx', (cur.x * 7).toFixed(2) + 'px');
      visual.style.setProperty('--hv3-ty', (cur.y * 6).toFixed(2) + 'px');
      /* الصورة أبطأ، والبطاقات الزجاجية أسرع = عمق */
      visual.style.setProperty('--hv3-img-x', (cur.x * -5).toFixed(2) + 'px');
      visual.style.setProperty('--hv3-img-y', (cur.y * -4).toFixed(2) + 'px');
      visual.style.setProperty('--hv3-chip-x', (cur.x * 13).toFixed(2) + 'px');
      visual.style.setProperty('--hv3-chip-y', (cur.y * 10).toFixed(2) + 'px');
      visual.style.setProperty('--hv3-zoom', cur.zoom.toFixed(4));
      visual.style.setProperty('--hv3-light-o', cur.light.toFixed(3));
      var moving = Math.abs(target.x - cur.x) > 0.001 ||
        Math.abs(target.y - cur.y) > 0.001 ||
        Math.abs(target.zoom - cur.zoom) > 0.0004 ||
        Math.abs(target.light - cur.light) > 0.004;
      if (moving) raf = requestAnimationFrame(render);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(render); }
    (visual.closest('.hv3-hero') || visual).addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      var r = visual.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      target.x = Math.max(-1, Math.min(1, px * 2 - 1));
      target.y = Math.max(-1, Math.min(1, py * 2 - 1));
      target.zoom = 1.04; /* Zoom 4% */
      target.light = 1;
      visual.style.setProperty('--hv3-light-x', (px * 100).toFixed(2) + '%');
      visual.style.setProperty('--hv3-light-y', (py * 100).toFixed(2) + '%');
      visual.classList.add('is-hovering');
      kick();
    }, { passive: true });
    (visual.closest('.hv3-hero') || visual).addEventListener('pointerleave', function () {
      target.x = 0; target.y = 0; target.zoom = 1; target.light = 0;
      visual.classList.remove('is-hovering');
      kick();
    }, { passive: true });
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
      setupHeroParallax();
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

  /* --- ترقية الحركة 2026-12-29: تقدّم مداري + مغناطيسية + بارالاكس خفيف --- */
  if (!reduced) {
    var bar = document.createElement('div');
    bar.className = 'orbit-progress';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    document.body.appendChild(bar);
    var ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        var max = document.documentElement.scrollHeight - innerHeight;
        var p = max > 0 ? Math.min(1, scrollY / max) : 0;
        bar.style.setProperty('--p', p);
        bar.classList.toggle('on', scrollY > 240);
        ticking = false;
      });
    }
    addEventListener('scroll', onScroll, { passive: true }); onScroll();

    if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
      document.addEventListener('pointermove', function (e) {
        var btn = e.target.closest && e.target.closest('.hv3-actions .btn,.ln-tile');
        document.querySelectorAll('.magnet').forEach(function (el) {
          if (el !== btn) { el.classList.remove('magnet'); el.style.transform = ''; }
        });
        if (!btn) return;
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.classList.add('magnet');
        btn.style.transform = 'translate(' + (dx * 6) + 'px,' + (dy * 5 - 3) + 'px)';
      }, { passive: true });
    }
  }

  /* سحب أفقي لاكتشاف المواد + توهج مؤشر خفيف */
  document.addEventListener('pointerdown', function (e) {
    var row = e.target.closest && e.target.closest('.subject-row');
    if (!row || e.pointerType !== 'mouse') return;
    var sx = e.clientX, sl = row.scrollLeft, moved = false;
    row.classList.add('dragging');
    function mv(ev) { var dx = ev.clientX - sx; if (Math.abs(dx) > 4) moved = true; row.scrollLeft = sl - dx; }
    function up() {
      row.classList.remove('dragging');
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (moved) row.addEventListener('click', function (c) { c.preventDefault(); c.stopPropagation(); }, { once: true, capture: true });
    }
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  if (!reduced && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    var glow = document.createElement('div'); glow.className = 'cursor-glow'; glow.setAttribute('aria-hidden','true');
    document.body.appendChild(glow);
    addEventListener('pointermove', function (e) {
      glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; glow.style.opacity = '1';
    }, { passive: true });
  }
})();
