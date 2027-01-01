/* «التاريخ كما يجب أن يكون» داخل المكتبة العامة ← التاريخ — عرض وتفاعل محلي */
(function () {
  var D = window.HISTORY_DATA;
  if (!D) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var store = {
    get: function (k, fb) { try { var v = localStorage.getItem('madar-history-' + k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem('madar-history-' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var read = store.get('read', []);
  var bookmarks = store.get('bookmarks', []);
  var quiz = store.get('quiz', {});

  function updateProgress() {
    var n = D.stories.filter(function (s) { return read.indexOf(s.slug) > -1; }).length;
    $('#hist-progress-label').textContent = 'تقدمك: ' + n + ' من ' + D.stories.length + ' محطة';
    $('#hist-progress-fill').style.width = (n / D.stories.length * 100) + '%';
  }

  /* ===== المحطات ===== */
  var storiesEl = $('#hist-stories');
  function renderStories() {
    storiesEl.innerHTML = D.stories.map(function (s, i) {
      var ph = D.photos[s.slug] || {};
      var isRead = read.indexOf(s.slug) > -1;
      return '<button type="button" class="hist-story" data-story="' + esc(s.slug) + '" aria-label="اقرأ محطة: ' + esc(s.title) + '">' +
        '<img src="assets/history/' + esc(ph.file || 'giza.jpg') + '" alt="' + esc(ph.caption || s.title) + '" loading="lazy" />' +
        '<span class="hist-story-body">' +
        '<span class="hist-story-meta"><span class="hist-chip">محطة ' + (i + 1) + '</span><span class="hist-chip">' + esc(s.eraLabel) + '</span><span class="hist-chip">' + esc(s.yearLabel) + '</span>' +
        (isRead ? '<span class="hist-chip is-read">✓ اتقرت</span>' : '') + '</span>' +
        '<h3>' + esc(s.title) + '</h3><p>' + esc(s.subtitle) + '</p>' +
        '<span class="hist-story-go">اقرأ الحكاية ←</span></span></button>';
    }).join('');
    storiesEl.querySelectorAll('[data-story]').forEach(function (b) {
      b.addEventListener('click', function () { openStory(b.dataset.story, true); });
    });
  }

  function ytId(url) {
    var m = String(url).match(/(?:v=|youtu\.be\/)([\w-]{6,})/);
    return m ? m[1] : '';
  }

  function openStory(slug, scroll) {
    var s = D.stories.filter(function (x) { return x.slug === slug; })[0];
    if (!s) return;
    var ph = D.photos[slug] || {}, vd = D.videos[slug] || {};
    var idx = D.stories.indexOf(s);
    var next = D.stories[idx + 1];
    var reader = $('#hist-reader');
    reader.hidden = false;
    reader.innerHTML =
      '<figure><img src="assets/history/' + esc(ph.file || 'giza.jpg') + '" alt="' + esc(ph.caption || s.title) + '" />' +
      '<figcaption>' + esc(ph.caption || '') + (ph.sourceUrl ? ' — <a href="' + esc(ph.sourceUrl) + '" target="_blank" rel="noopener">مصدر الصورة</a>' : '') + '</figcaption></figure>' +
      '<div class="hist-reader-in">' +
      '<div class="hist-story-meta"><span class="hist-chip">محطة ' + (idx + 1) + ' من ' + D.stories.length + '</span><span class="hist-chip">' + esc(s.eraLabel) + '</span><span class="hist-chip">' + esc(s.yearLabel) + '</span><span class="hist-chip">' + esc(s.place) + '</span><span class="hist-tag tag-verified">موثق</span></div>' +
      '<h3>' + esc(s.title) + '</h3><p class="hist-reader-sub">' + esc(s.subtitle) + '</p>' +
      '<div class="hist-reader-body">' + s.body.split(/\n\n+/).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      (s.note ? '<p class="hist-note"><b>ملحوظة توثيق:</b> ' + esc(s.note) + '</p>' : '') +
      '<p class="hist-source-line">المصدر: <a href="' + esc(s.sourceUrl) + '" target="_blank" rel="noopener">' + esc(s.sourceLabel) + '</a></p>' +
      (vd.url ? '<div class="hist-video"><h4>شوفها بعينك — فيديو ' + esc(vd.lang || '') + '</h4><p>' + esc(vd.title) + '</p>' +
        '<button type="button" class="hist-btn hist-btn-main" data-load-video="' + esc(ytId(vd.url)) + '">▶ شغّل الفيديو هنا</button> ' +
        '<a class="hist-btn hist-btn-ghost" href="' + esc(vd.url) + '" target="_blank" rel="noopener">فتح على يوتيوب</a><div data-video-slot></div></div>' : '') +
      '<div class="hist-reader-actions">' +
      '<button type="button" class="hist-btn hist-btn-main" data-mark-read="' + esc(s.slug) + '">' + (read.indexOf(s.slug) > -1 ? '✓ اتقرت — أحسنت' : 'علّمها كمقروءة') + '</button>' +
      '<button type="button" class="hist-btn hist-btn-ghost" data-bookmark="' + esc(s.slug) + '">' + (bookmarks.indexOf(s.slug) > -1 ? '★ محفوظة' : '☆ احفظ المحطة') + '</button>' +
      (next ? '<button type="button" class="hist-btn hist-btn-ghost" data-next-story="' + esc(next.slug) + '">المحطة الجاية: ' + esc(next.title) + ' ←</button>' : '<a class="hist-btn hist-btn-ghost" href="#magra">كمّل في خط الزمن ←</a>') +
      '</div></div>';
    var vb = reader.querySelector('[data-load-video]');
    if (vb) vb.addEventListener('click', function () {
      reader.querySelector('[data-video-slot]').innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(vb.dataset.loadVideo) + '?autoplay=1&rel=0" title="فيديو المحطة" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
      vb.remove();
    });
    reader.querySelector('[data-mark-read]').addEventListener('click', function () {
      if (read.indexOf(slug) < 0) { read.push(slug); store.set('read', read); }
      updateProgress(); renderStories(); openStory(slug, false);
    });
    reader.querySelector('[data-bookmark]').addEventListener('click', function () {
      var i = bookmarks.indexOf(slug);
      if (i > -1) bookmarks.splice(i, 1); else bookmarks.push(slug);
      store.set('bookmarks', bookmarks); openStory(slug, false);
    });
    var nb = reader.querySelector('[data-next-story]');
    if (nb) nb.addEventListener('click', function () { openStory(nb.dataset.nextStory, true); });
    if (scroll) reader.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ===== خط الزمن ===== */
  function yearLabel(y, circa) {
    var a = Math.abs(y);
    var txt = a >= 10000 ? (a / 1000) + ' ألف سنة' : a;
    return (circa ? 'حوالي ' : '') + txt + (y < 0 ? (a >= 10000 ? ' فاتت' : ' ق.م') : ' م');
  }
  var eraSel = $('#hist-era-filter'), regionSel = $('#hist-region-filter'), searchInp = $('#hist-timeline-search');
  function fillSelect(sel, values) {
    values.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); });
  }
  fillSelect(eraSel, D.events.map(function (e) { return e.era; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
  fillSelect(regionSel, D.events.map(function (e) { return e.region; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
  function renderTimeline() {
    var era = eraSel.value, region = regionSel.value, q = (searchInp.value || '').trim();
    var list = D.events.filter(function (e) {
      return (!era || e.era === era) && (!region || e.region === region) &&
        (!q || (e.title + ' ' + e.body + ' ' + e.place).indexOf(q) > -1);
    });
    $('#hist-timeline-count').textContent = 'ظاهر ' + list.length + ' من ' + D.events.length + ' طبقة';
    $('#hist-timeline').innerHTML = list.length ? list.map(function (e) {
      return '<li class="hist-event"><span class="hist-event-year">' + esc(yearLabel(e.year, e.circa)) + '</span><span class="hist-event-dot" aria-hidden="true"></span>' +
        '<article class="hist-event-card"><div class="hist-story-meta"><span class="hist-chip">' + esc(e.era) + '</span><span class="hist-chip">' + esc(e.place) + '</span>' +
        (e.sourceUrl ? '<span class="hist-tag tag-verified">موثق</span>' : '<span class="hist-tag tag-research">قيد البحث</span>') + '</div>' +
        '<h3>' + esc(e.title) + '</h3><p>' + esc(e.body) + '</p>' +
        (e.sourceUrl ? '<a href="' + esc(e.sourceUrl) + '" target="_blank" rel="noopener">مصدر الطبقة ←</a>' : '<small>لسه من غير رابط مصدر مباشر — موسومة قيد البحث.</small>') +
        '</article></li>';
    }).join('') : '<li class="hist-event"><span></span><span class="hist-event-dot"></span><article class="hist-event-card"><h3>مفيش طبقات مطابقة</h3><p>جرّب عصر أو منطقة تانية، أو امسح البحث.</p></article></li>';
  }
  [eraSel, regionSel].forEach(function (el) { el.addEventListener('change', renderTimeline); });
  searchInp.addEventListener('input', renderTimeline);

  /* ===== المصادر: اشتقاق بإزالة التكرار حسب الرابط (نفس منطق المساحة) ===== */
  function buildSources() {
    var seen = {}, out = [];
    function add(label, url, kind) {
      if (!url || seen[url]) return;
      seen[url] = 1; out.push({ label: label, url: url, kind: kind });
    }
    D.stories.forEach(function (s) { add(s.sourceLabel, s.sourceUrl, 'حكاية: ' + s.title); });
    D.myths.forEach(function (m) { add(m.sourceLabel, m.sourceUrl, 'المواجهة'); });
    D.events.forEach(function (e) { add(e.title, e.sourceUrl, 'خط الزمن'); });
    return out;
  }
  var sources = buildSources();
  var unsourced = D.events.filter(function (e) { return !e.sourceUrl; }).length;
  $('#hist-sources-note').textContent = sources.length + ' مصدرًا مربوطًا بالمحتوى الحالي' + (unsourced ? '، و' + unsourced + ' طبقة في خط الزمن لسه من غير رابط مصدر مباشر، موسومة «قيد البحث».' : '، وكل طبقات خط الزمن الـ34 ليها رابط مصدر مباشر.');
  $('#hist-sources').innerHTML = sources.map(function (s) {
    return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a><small>' + esc(s.kind) + '</small></li>';
  }).join('');

  /* ===== الخريطة ===== */
  var mapEl = $('#hist-map');
  /* إسقاط تقريبي لحدود مصر: خط طول 24.5–36.5، عرض 21.5–32 */
  function proj(lat, lng) {
    return { x: (lng - 24.5) / 12 * 100, y: (32 - lat) / 10.5 * 100 };
  }
  mapEl.innerHTML =
    '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="M18,4 L78,4 L84,16 L88,30 L82,52 L76,86 L70,97 L34,97 L24,70 L17,38 Z" fill="rgba(255,255,255,.55)" stroke="#C9B37E" stroke-width=".7"/>' +
    '<path d="M62,97 C60,80 63,66 60,52 C57,40 62,28 66,16 C68,10 72,6 76,4" fill="none" stroke="#0E7C86" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M66,16 C62,10 56,6 48,5 M66,16 C72,11 78,8 84,7" fill="none" stroke="#0E7C86" stroke-width="1.1" stroke-linecap="round"/>' +
    '<text x="50" y="52" font-size="4.2" fill="#8A7A4E" font-weight="700" text-anchor="middle">مصر</text>' +
    '<text x="70" y="42" font-size="3" fill="#0E7C86" font-weight="700">النيل</text></svg>' +
    D.sites.filter(function (s) { return s.lat != null; }).map(function (s) {
      var p = proj(s.lat, s.lng);
      return '<button type="button" class="hist-pin" data-site="' + esc(s.n) + '" style="left:' + p.x.toFixed(1) + '%;top:' + p.y.toFixed(1) + '%" aria-label="موقع ' + esc(s.n) + ': ' + esc(s.name) + '">' + esc(s.n) + '</button>';
    }).join('') +
    '<span class="hist-map-credit">خريطة توضيحية لمواقع الحكاية — الإحداثيات في الفهرس تحت</span>';

  function showSite(n) {
    var s = D.sites.filter(function (x) { return x.n === n; })[0];
    if (!s) return;
    document.querySelectorAll('.hist-pin,.hist-sites li').forEach(function (el) {
      el.classList.toggle('is-active', el.dataset.site === n);
    });
    $('#hist-site-detail').innerHTML =
      '<div class="hist-story-meta"><span class="hist-chip">موقع ' + esc(s.n) + '</span><span class="hist-chip">' + esc(s.era) + '</span></div>' +
      '<h3>' + esc(s.name) + '</h3><p><b>' + esc(s.place) + '</b></p><p>' + esc(s.note) + '</p>' +
      (s.lat != null
        ? '<p dir="ltr" style="text-align:end;font-weight:800">' + s.lat.toFixed(2) + ', ' + s.lng.toFixed(2) + '</p>' +
          '<a class="hist-btn hist-btn-main" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + s.lat + ',' + s.lng + '">افتح في الخرائط ←</a>'
        : '<p class="hist-note">الموقع ده لسه بلا إحداثيات موثقة في فهرسنا، فمش مثبّت على الخريطة.</p>' +
          '<a class="hist-btn hist-btn-main" target="_blank" rel="noopener" href="' + esc(s.mapsUrl) + '">افتح في الخرائط ←</a>');
  }
  $('#hist-sites').innerHTML = D.sites.map(function (s) {
    return '<li data-site="' + esc(s.n) + '" tabindex="0" role="button" aria-label="موقع ' + esc(s.n) + ': ' + esc(s.name) + '"><b>' + esc(s.n) + ' — ' + esc(s.name) + '</b><small>' + esc(s.place) + ' · ' + esc(s.era) + (s.lat != null ? ' · <span dir="ltr">' + s.lat.toFixed(2) + ', ' + s.lng.toFixed(2) + '</span>' : ' · بلا إحداثيات') + '</small><small>' + esc(s.note) + '</small></li>';
  }).join('');
  document.querySelectorAll('[data-site]').forEach(function (el) {
    el.addEventListener('click', function () { showSite(el.dataset.site); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showSite(el.dataset.site); } });
  });
  showSite('07');

  /* ===== المواجهة ===== */
  function renderScore() {
    var answered = Object.keys(quiz).length;
    var correct = D.myths.filter(function (m) { return quiz[m.slug] === m.isTrue; }).length;
    $('#hist-score').textContent = answered
      ? 'نتيجتك: ' + correct + ' صح من ' + answered + ' ادعاء جاوبته — فاضل ' + (D.myths.length - answered)
      : 'لسه ما جاوبتش — ابدأ بأي ادعاء تحت.';
  }
  function renderMyths() {
    $('#hist-myths').innerHTML = D.myths.map(function (m, i) {
      var answered = Object.prototype.hasOwnProperty.call(quiz, m.slug);
      var correct = answered && quiz[m.slug] === m.isTrue;
      return '<article class="hist-myth"><div class="hist-story-meta"><span class="hist-chip">ادعاء ' + (i + 1) + ' من ' + D.myths.length + '</span></div>' +
        '<p class="hist-myth-claim">«' + esc(m.claim) + '»</p>' +
        '<div class="hist-myth-actions" role="group" aria-label="خمّن: خرافة ولا حقيقة">' +
        '<button type="button" class="hist-guess' + (answered && quiz[m.slug] === false ? ' is-picked' : '') + '" data-guess="' + esc(m.slug) + ':false">خرافة</button>' +
        '<button type="button" class="hist-guess' + (answered && quiz[m.slug] === true ? ' is-picked' : '') + '" data-guess="' + esc(m.slug) + ':true">حقيقة</button></div>' +
        (answered
          ? '<div class="hist-myth-result"><p class="hist-verdict ' + (correct ? 'ok' : 'no') + '">' + (correct ? '✓ إجابة صح — ' : '✗ مش دي — ') + esc(m.verdictTitle) + '</p><p>' + esc(m.explanation) + '</p>' +
            '<p class="hist-source-line">المصدر: <a href="' + esc(m.sourceUrl) + '" target="_blank" rel="noopener">' + esc(m.sourceLabel) + '</a></p></div>'
          : '') +
        '</article>';
    }).join('');
    document.querySelectorAll('[data-guess]').forEach(function (b) {
      b.addEventListener('click', function () {
        var parts = b.dataset.guess.split(':');
        quiz[parts[0]] = parts[1] === 'true';
        store.set('quiz', quiz);
        renderMyths(); renderScore();
      });
    });
  }
  $('#hist-quiz-reset').addEventListener('click', function () {
    quiz = {}; store.set('quiz', quiz); renderMyths(); renderScore();
  });

  renderStories();
  renderTimeline();
  renderMyths();
  renderScore();
  updateProgress();
})();
