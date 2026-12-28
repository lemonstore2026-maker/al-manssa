/* مَدار بودكاست — منتج صوتي مستقل ضمن منظومة مَدار.
   البيانات من Supabase (RLS على الخادم)، الصوت من Storage،
   لا محتوى وهمي: غياب الجداول/المحتوى يظهر حالة فارغة أمينة. */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const cfg = window.AL_MANSSA_CONFIG || {};
const sb = window.MadarAuth ? window.MadarAuth.createClient() : null;
const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  heart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7.5-4.6-10-9C.4 8.9 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.4h4C15 6.1 16.4 5 18.4 5c3.4 0 5.3 3.9 3.6 7-2.4 4.4-10 9-10 9z" transform="scale(.92) translate(1 0)"/></svg>',
  share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/></svg>',
  next: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6l8 6-8 6zM16 6h2v12h-2z"/></svg>',
  prev: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 6l-8 6 8 6zM6 6h2v12H6z"/></svg>',
  mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
};
const state = {
  user: null, profile: null, ready: false, dbReady: true,
  categories: [], programs: [], seasons: [], episodes: [], presenters: [],
  epCats: [], favorites: new Set(), stats: {}, adminTab: 'overview', adminData: null,
};
const isManager = () => state.profile && (state.profile.role === 'admin' || state.profile.podcast_editor);
const canPublish = () => state.profile && (state.profile.role === 'admin' || state.profile.podcast_can_publish);
const fmtDur = (s) => {
  s = Math.max(0, Math.round(Number(s) || 0));
  if (!s) return '';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const programOf = (ep) => state.programs.find((p) => p.id === ep.program_id);
const presenterOf = (x) => state.presenters.find((p) => p.id === (x && x.presenter_id));
const hostOf = (x) => (presenterOf(x) || {}).display_name || (presenterOf(x) || {}).name || (x && x.host_name) || '';
const catsOf = (ep) => state.epCats.filter((r) => r.episode_id === ep.id)
  .map((r) => state.categories.find((c) => c.id === r.category_id)).filter(Boolean);
const coverOf = (x, fallback) => (x && x.cover_image) || fallback || 'assets/podcast-mic.jpg';
const audioUrl = (ep) => ep.audio_source || (ep.audio_path && sb
  ? sb.storage.from('podcast-media').getPublicUrl(ep.audio_path).data.publicUrl : '');
function toast(msg) {
  const t = $('#pc-toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 4200);
}
function setMeta(title, desc, image) {
  document.title = title;
  const set = (sel, val) => { const el = $(sel); if (el && val) el.setAttribute('content', val); };
  set('meta[name="description"]', desc);
  set('meta[property="og:title"]', title);
  set('meta[property="og:description"]', desc);
  if (image) set('meta[property="og:image"]', new URL(image, location.href).href);
}
async function loadAll() {
  if (!sb) { state.dbReady = false; return; }
  const tables = [
    ['categories', 'podcast_categories'], ['programs', 'podcast_programs'],
    ['seasons', 'podcast_seasons'], ['episodes', 'podcast_episodes'],
    ['presenters', 'podcast_presenters'], ['epCats', 'podcast_episode_categories'],
  ];
  const results = await Promise.all(tables.map(([, t]) => sb.from(t).select('*')));
  results.forEach((r, i) => {
    if (r.error) { if (i < 2) state.dbReady = false; state[tables[i][0]] = []; }
    else state[tables[i][0]] = r.data || [];
  });
  state.categories.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  state.programs.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  state.episodes.sort((a, b) => String(b.published_at || b.created_at).localeCompare(String(a.published_at || a.created_at)));
  /* إحصائيات الاستماع الفعلية إن وجدت */
  try {
    const { data } = await sb.from('podcast_episode_stats').select('*');
    (data || []).forEach((r) => { state.stats[r.episode_id] = r; });
  } catch (e) { /* لا إحصائيات بعد */ }
  /* المفضلة: قاعدة البيانات للمسجل، والجهاز للزائر */
  try { state.favorites = new Set(JSON.parse(localStorage.getItem('madar-podcast-favorites') || '[]')); } catch (e) { state.favorites = new Set(); }
  if (state.user) {
    const { data } = await sb.from('podcast_favorites').select('episode_id').eq('user_id', state.user.id);
    (data || []).forEach((r) => state.favorites.add(r.episode_id));
  }
}
async function loadSession() {
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  state.user = data && data.session ? data.session.user : null;
  if (state.user) {
    const { data: p } = await sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle();
    state.profile = p || null;
  }
}
/* ---------------- المشغل الثابت ---------------- */
const player = { audio: null, ep: null, queue: [], started: false, startPos: 0 };
function ensurePlayer() {
  if (player.audio) return;
  const box = $('#pc-player');
  box.innerHTML = `<div class="pc-player-in">
    <img class="pc-player-cover" id="pc-p-cover" alt="" />
    <div class="pc-player-main">
      <div class="pc-player-title" id="pc-p-title"></div>
      <div class="pc-player-sub" id="pc-p-sub"></div>
      <div class="pc-wave" aria-hidden="true">${'<span></span>'.repeat(24)}</div>
      <input class="pc-seek" id="pc-p-seek" type="range" min="0" max="1000" value="0" aria-label="تقدم الحلقة" />
      <div class="pc-meta" style="color:#D8D0F2"><span id="pc-p-cur">0:00</span><span>/</span><span id="pc-p-dur">0:00</span><span id="pc-p-state" role="status"></span></div>
    </div>
    <div class="pc-player-controls">
      <button class="pc-ctl" id="pc-p-prev" aria-label="الحلقة السابقة">${ICON.prev}</button>
      <button class="pc-ctl main" id="pc-p-toggle" aria-label="تشغيل أو إيقاف">${ICON.play}</button>
      <button class="pc-ctl" id="pc-p-next" aria-label="الحلقة التالية">${ICON.next}</button>
      <label style="font-weight:800">السرعة <select id="pc-p-speed" aria-label="سرعة التشغيل">
        <option>0.75</option><option selected>1</option><option>1.25</option><option>1.5</option><option>2</option></select></label>
      <label style="font-weight:800">الصوت <input class="vol" id="pc-p-vol" type="range" min="0" max="1" step="0.05" value="1" aria-label="مستوى الصوت" /></label>
    </div></div>`;
  const a = new Audio(); a.preload = 'none'; player.audio = a;
  const seek = $('#pc-p-seek');
  a.addEventListener('timeupdate', () => {
    $('#pc-p-cur').textContent = fmtDur(a.currentTime);
    if (a.duration) seek.value = Math.round((a.currentTime / a.duration) * 1000);
    if (player.ep && Math.floor(a.currentTime) % 5 === 0) savePosition();
  });
  a.addEventListener('loadedmetadata', () => { $('#pc-p-dur').textContent = fmtDur(a.duration); });
  a.addEventListener('playing', () => {
    $('#pc-p-toggle').innerHTML = ICON.pause; $('#pc-p-state').textContent = 'يُشغَّل الآن';
    if (!player.started) { player.started = true; logPlay('started'); }
  });
  a.addEventListener('pause', () => { $('#pc-p-toggle').innerHTML = ICON.play; $('#pc-p-state').textContent = 'متوقف مؤقتًا'; savePosition(); });
  a.addEventListener('ended', () => { logPlay('completed'); savePosition(true); playRelative(1); });
  a.addEventListener('error', () => {
    $('#pc-p-state').textContent = 'تعذر تشغيل الصوت — تحقق من الاتصال وحاول مجددًا.';
    toast('تعذر تشغيل هذه الحلقة حاليًا.');
  });
  seek.addEventListener('input', () => { if (a.duration) a.currentTime = (seek.value / 1000) * a.duration; });
  $('#pc-p-toggle').addEventListener('click', () => { a.paused ? a.play().catch(() => toast('تعذر بدء التشغيل.')) : a.pause(); });
  $('#pc-p-speed').addEventListener('change', (e) => { a.playbackRate = Number(e.target.value); });
  $('#pc-p-vol').addEventListener('input', (e) => { a.volume = Number(e.target.value); });
  $('#pc-p-next').addEventListener('click', () => playRelative(1));
  $('#pc-p-prev').addEventListener('click', () => playRelative(-1));
}
function savePosition(done) {
  if (!player.ep || !player.audio) return;
  const pos = done ? 0 : Math.floor(player.audio.currentTime || 0);
  try { localStorage.setItem('madar-podcast-pos-' + player.ep.id, String(pos)); } catch (e) {}
  if (sb && state.user) {
    sb.from('podcast_listening_history').upsert({
      user_id: state.user.id, episode_id: player.ep.id,
      position_seconds: pos, completed: !!done, last_listened_at: new Date().toISOString(),
    }, { onConflict: 'user_id,episode_id' }).then(() => {}, () => {});
  }
}
function logPlay(kind) {
  if (!sb || !player.ep) return;
  const cur = Math.floor(player.audio.currentTime || 0);
  if (kind === 'started') player.startPos = cur;
  const delta = kind === 'completed' ? Math.max(0, cur - player.startPos) : 0;
  sb.from('podcast_play_events').insert({
    episode_id: player.ep.id, user_id: state.user ? state.user.id : null,
    event_type: kind, listened_seconds: delta,
  }).then(() => {}, () => {});
}
function playEpisode(ep, queue) {
  const url = audioUrl(ep);
  if (!url) { toast('ملف هذه الحلقة غير متاح بعد.'); return; }
  ensurePlayer();
  player.ep = ep; player.queue = queue && queue.length ? queue : state.episodes;
  player.started = false; player.startPos = 0;
  const box = $('#pc-player'); box.hidden = false; document.body.classList.add('pc-has-player');
  $('#pc-p-cover').src = coverOf(ep, coverOf(programOf(ep)));
  $('#pc-p-title').textContent = ep.title;
  $('#pc-p-sub').textContent = [programOf(ep) && programOf(ep).title, hostOf(ep)].filter(Boolean).join(' — ');
  $('#pc-p-state').textContent = 'جارٍ تحميل الصوت…';
  const a = player.audio;
  if (a.src !== url) {
    a.src = url;
    let pos = 0;
    try { pos = Number(localStorage.getItem('madar-podcast-pos-' + ep.id) || 0); } catch (e) {}
    if (pos > 5) a.addEventListener('loadedmetadata', function once() {
      a.removeEventListener('loadedmetadata', once);
      if (pos < a.duration - 5) { a.currentTime = pos; toast('استكملنا من آخر موضع استماع.'); }
    });
  }
  a.playbackRate = Number($('#pc-p-speed').value || 1);
  a.play().catch(() => toast('تعذر بدء التشغيل — اضغط زر التشغيل في المشغل.'));
}
function playRelative(step) {
  if (!player.ep) return;
  const i = player.queue.findIndex((e) => e.id === player.ep.id);
  const next = player.queue[i + step];
  if (next) playEpisode(next, player.queue);
  else toast(step > 0 ? 'هذه آخر حلقة في القائمة.' : 'هذه أول حلقة في القائمة.');
}
async function toggleFavorite(ep, btn) {
  const has = state.favorites.has(ep.id);
  if (has) state.favorites.delete(ep.id); else state.favorites.add(ep.id);
  try { localStorage.setItem('madar-podcast-favorites', JSON.stringify(Array.from(state.favorites))); } catch (e) {}
  if (btn) btn.setAttribute('aria-pressed', String(!has));
  toast(has ? 'أُزيلت من المفضلة.' : 'أُضيفت إلى المفضلة.');
  if (sb && state.user) {
    if (has) await sb.from('podcast_favorites').delete().eq('user_id', state.user.id).eq('episode_id', ep.id);
    else await sb.from('podcast_favorites').insert({ user_id: state.user.id, episode_id: ep.id });
  }
}
/* ---------------- العرض العام ---------------- */
function header(active) {
  const links = [['#/', 'الرئيسية', 'home'], ['#/programs', 'البرامج', 'programs'],
    ['#/episodes', 'جميع الحلقات', 'episodes'], ['#/categories', 'التصنيفات', 'categories'],
    ['#/presenters', 'مقدمو البرامج', 'presenters'], ['#/search', 'البحث', 'search'],
    ['#/favorites', 'المفضلة', 'favorites']];
  if (isManager()) links.push(['#/admin', 'إدارة البودكاست', 'admin']);
  return `<header class="pc-header"><div class="pc-header-in">
    <a class="pc-brand" href="#/"><img src="assets/logo/madar-podcast-icon.svg?v=brand-20261217" alt="" />
      <span><b>مَدار بودكاست</b><small>MADAR PODCAST</small></span></a>
    <span class="section-theme-host" aria-label="الوضع الفاتح والداكن"></span>
    <nav class="pc-nav" aria-label="روابط مَدار بودكاست">${links.map(([h, l, k]) =>
      `<a href="${h}" ${active === k ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
    <a class="abx-head" href="/ai-box" aria-label="AI BOX مصر — قسم الذكاء الاصطناعي داخل مَدار" title="AI BOX مصر"><svg viewBox="0 0 56 56" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M0 0H56V56H0Z M4 4H16V16H4Z M22 4H34V16H22Z M40 4H52V16H40Z M4 22H16V34H4Z M22 22H34V34H22Z M40 22H52V34H40Z M4 40H16V52H4Z M22 40H34V52H22Z M40 40H52V52H40Z"/><rect x="4" y="4" width="12" height="12"/><rect x="22" y="22" width="12" height="12"/><rect x="40" y="40" width="12" height="12"/></svg><span class="abx-head-label" dir="ltr">AI BOX</span></a>
    ${state.user
      ? `<button class="pc-btn pc-btn-ghost pc-btn-sm" id="pc-logout">تسجيل الخروج</button>`
      : `<a class="pc-btn pc-btn-ghost pc-btn-sm" href="/login?next=/podcast">تسجيل الدخول</a>`}
    <a class="pc-btn pc-btn-sm" href="/">العودة إلى مَدار التعليمية</a>
  </div></header>`;
}
function footer() {
  return `<footer class="pc-footer"><div class="pc-footer-in">
    <img src="assets/logo/madar-podcast-icon.svg?v=brand-20261217" alt="" />
    <span><b style="color:#fff">مَدار بودكاست | MADAR PODCAST</b><br />جزء من منظومة مَدار — المعرفة في كل شكل.</span><br /><a class="m101-endorse" href="/" aria-label="من منظومة مدار 101 — الرئيسية"><img src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="" /><span>من منظومة مدار 101</span></a>
    <span style="margin-inline-start:auto;display:flex;gap:1.1rem;flex-wrap:wrap">
      <a href="#/programs">البرامج</a><a href="#/episodes">الحلقات</a>
      <a href="/#privacy">سياسة الخصوصية</a><a href="/">مَدار التعليمية</a></span>
    <span style="width:100%">© ${new Date().getFullYear()} مَدار — جميع الحقوق محفوظة.</span>
  </div></footer>`;
}
function empty(title, text, cta) {
  return `<div class="pc-empty" role="status"><img src="assets/logo/madar-podcast-icon.svg?v=brand-20261217" alt="" />
    <h3>${esc(title)}</h3><p>${esc(text)}</p>${cta || ''}</div>`;
}
function epCard(ep, queue) {
  const prog = programOf(ep);
  const plays = state.stats[ep.id] && state.stats[ep.id].plays;
  return `<article class="pc-card">
    <a href="#/episode/${esc(ep.slug)}"><img class="cover" loading="lazy" src="${esc(coverOf(ep, coverOf(prog)))}" alt="غلاف حلقة ${esc(ep.title)}" /></a>
    <div class="pc-card-body">
      <div>${catsOf(ep).map((c) => `<a class="pc-chip" href="#/category/${esc(c.slug)}">${esc(c.name)}</a>`).join(' ')}</div>
      <h3><a href="#/episode/${esc(ep.slug)}">${esc(ep.title)}</a></h3>
      <p>${esc(ep.short_description || '')}</p>
      <div class="pc-meta">${prog ? `<span>${esc(prog.title)}</span>` : ''}
        ${ep.episode_number ? `<span>الحلقة ${esc(ep.episode_number)}</span>` : ''}
        ${ep.duration_seconds ? `<span>${fmtDur(ep.duration_seconds)}</span>` : ''}
        ${hostOf(ep) ? `<span>${esc(hostOf(ep))}</span>` : ''}
        ${plays ? `<span>${Number(plays).toLocaleString('ar-EG-u-nu-latn')} استماع</span>` : ''}
        ${ep.access_type === 'exclusive' ? '<span class="pc-chip">حصرية للمسجلين</span>' : ''}</div>
      <div class="pc-card-foot">
        <button class="pc-play" data-play="${ep.id}" aria-label="تشغيل حلقة ${esc(ep.title)}">${ICON.play}</button>
        <a class="pc-btn pc-btn-light pc-btn-sm" href="#/episode/${esc(ep.slug)}">تفاصيل الحلقة</a>
        <button class="pc-icon-btn" data-fav="${ep.id}" aria-pressed="${state.favorites.has(ep.id)}" aria-label="المفضلة">${ICON.heart}</button>
      </div></div></article>`;
}
function progCard(p) {
  const eps = state.episodes.filter((e) => e.program_id === p.id);
  return `<article class="pc-card">
    <a href="#/program/${esc(p.slug)}"><img class="cover" loading="lazy" src="${esc(coverOf(p))}" alt="غلاف برنامج ${esc(p.title)}" /></a>
    <div class="pc-card-body"><h3><a href="#/program/${esc(p.slug)}">${esc(p.title)}</a></h3>
      <p>${esc(p.short_description || '')}</p>
      <div class="pc-meta">${hostOf(p) ? `<span>تقديم: ${esc(hostOf(p))}</span>` : ''}
      <span>${eps.length.toLocaleString('ar-EG-u-nu-latn')} حلقة منشورة</span></div>
      <div class="pc-card-foot"><a class="pc-btn pc-btn-purple pc-btn-sm" href="#/program/${esc(p.slug)}">استكشف البرنامج</a></div>
    </div></article>`;
}
function section(title, sub, body, more) {
  return `<section class="pc-section"><div class="pc-section-head"><div><h2>${esc(title)}</h2>
    ${sub ? `<p>${esc(sub)}</p>` : ''}</div>${more || ''}</div>${body}</section>`;
}
function epGrid(list, emptyTitle, emptyText) {
  return list.length
    ? `<div class="pc-grid">${list.map((e) => epCard(e, list)).join('')}</div>`
    : empty(emptyTitle, emptyText);
}
function bindCards(root) {
  $$('[data-play]', root).forEach((b) => b.addEventListener('click', () => {
    const ep = state.episodes.find((e) => e.id === b.dataset.play);
    if (ep) playEpisode(ep, state.episodes);
  }));
  $$('[data-fav]', root).forEach((b) => b.addEventListener('click', () => {
    const ep = state.episodes.find((e) => e.id === b.dataset.fav);
    if (ep) toggleFavorite(ep, b);
  }));
  const out = $('#pc-logout');
  if (out) out.addEventListener('click', async () => {
    if (sb) await sb.auth.signOut();
    state.user = null; state.profile = null; toast('تم تسجيل الخروج.'); route();
  });
}
function viewHome() {
  setMeta('مَدار بودكاست | MADAR PODCAST — المعرفة لا تُقرأ فقط... بل تُسمع',
    'منصة صوتية مستقلة ضمن منظومة مَدار: برامج وحلقات في السيرة والتاريخ والمعرفة والتربية.', 'assets/podcast-mic.jpg');
  const latest = state.episodes.slice(0, 6);
  const featured = state.programs.filter((p) => p.featured).slice(0, 6);
  const newPrograms = state.programs.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 6);
  const picks = state.episodes.filter((e) => e.picks || e.featured).slice(0, 6);
  const most = state.episodes.filter((e) => state.stats[e.id] && state.stats[e.id].plays)
    .sort((a, b) => state.stats[b.id].plays - state.stats[a.id].plays).slice(0, 6);
  const presenters = state.presenters.filter((p) => p.is_visible !== false);
  $('#podcast-app').innerHTML = header('home') + `
  <section class="pc-hero"><div class="pc-hero-in">
    <div><span class="pc-kicker">جزء من منظومة مَدار</span>
      <h1>المعرفة لا تُقرأ فقط... بل تُسمع</h1>
      <p class="lead">مَدار بودكاست منصة صوتية تحريرية في السيرة النبوية وسير الصحابة والتاريخ الإسلامي والمعرفة والتربية — برامج ومواسم وحلقات تستمع إليها في أي وقت.</p>
      <div class="pc-actions"><a class="pc-btn" href="#/programs">استكشف البرامج</a>
      <a class="pc-btn pc-btn-ghost" href="#/episodes">أحدث الحلقات</a></div>
      <form class="pc-search" id="pc-home-search" role="search"><label for="pc-home-q">ابحث في البرامج والحلقات</label>
        <div class="pc-search-row"><input id="pc-home-q" type="search" placeholder="عنوان حلقة، برنامج، مقدم، كلمة مفتاحية..." />
        <button class="pc-btn" type="submit">بحث</button></div></form>
    </div>
    <div class="pc-hero-visual"><img src="assets/podcast-mic.jpg" alt="ميكروفون وسماعات في استوديو مَدار بودكاست" />
      <div class="pc-wave" aria-hidden="true">${'<span></span>'.repeat(28)}</div></div>
  </div></section>
  <main class="pc-wrap">
    ${!state.dbReady ? `<div class="pc-error" role="alert" style="margin-bottom:2rem">قاعدة بيانات البودكاست غير مهيأة بعد — المحتوى سيظهر فور تشغيل ملف الإعداد ونشر أول حلقة.</div>` : ''}
    ${section('أحدث الحلقات', 'آخر ما نُشر في مَدار بودكاست',
      epGrid(latest, 'لا حلقات منشورة بعد', 'الحلقات قيد الإعداد. ستظهر هنا فور نشر أول حلقة حقيقية من إدارة مَدار بودكاست.'),
      '<a class="pc-btn pc-btn-light pc-btn-sm" href="#/episodes">جميع الحلقات</a>')}
    ${section('البرامج المميزة', 'سلاسل صوتية من منظومة مَدار',
      (featured.length ? featured : state.programs).length
        ? `<div class="pc-grid">${(featured.length ? featured : state.programs).slice(0, 6).map(progCard).join('')}</div>`
        : empty('لا برامج منشورة بعد', 'البرامج قيد الإعداد وستظهر هنا بعد نشرها من لوحة الإدارة.'),
      '<a class="pc-btn pc-btn-light pc-btn-sm" href="#/programs">جميع البرامج</a>')}
    ${section('التصنيفات', 'تصفح بحسب الموضوع',
      state.categories.length
        ? `<div class="pc-cats">${state.categories.map((c) => `<a href="#/category/${esc(c.slug)}">${esc(c.name)}</a>`).join('')}</div>`
        : empty('لا تصنيفات منشورة بعد', 'ستظهر التصنيفات هنا فور إضافتها من لوحة الإدارة.'))}
    ${most.length ? section('الأكثر استماعًا', 'بناءً على مرات تشغيل فعلية', epGrid(most, '', '')) : ''}
    ${picks.length ? section('مختارات مَدار', 'حلقات اختارتها إدارة مَدار', epGrid(picks, '', '')) : ''}
    ${newPrograms.length > (featured.length ? 0 : 6) ? section('البرامج الجديدة', '', `<div class="pc-grid">${newPrograms.map(progCard).join('')}</div>`) : ''}
    ${presenters.length ? section('مقدمو البرامج', '', `<div class="pc-grid">${presenters.map(presenterCard).join('')}</div>`,
      '<a class="pc-btn pc-btn-light pc-btn-sm" href="#/presenters">جميع المقدمين</a>') : ''}
  </main>` + footer();
  bindCards(document);
  $('#pc-home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = '#/search?q=' + encodeURIComponent($('#pc-home-q').value.trim());
  });
}
function presenterCard(p) {
  return `<article class="pc-card">${p.photo_url ? `<a href="#/presenter/${p.id}"><img class="cover" loading="lazy" src="${esc(p.photo_url)}" alt="صورة ${esc(p.display_name || p.name)}" /></a>` : ''}
    <div class="pc-card-body"><h3><a href="#/presenter/${p.id}">${esc(p.display_name || p.name)}</a></h3>
    <p>${esc(p.headline || p.bio || '')}</p>
    <div class="pc-card-foot"><a class="pc-btn pc-btn-light pc-btn-sm" href="#/presenter/${p.id}">برامجه وحلقاته</a></div></div></article>`;
}
function viewPrograms() {
  setMeta('البرامج — مَدار بودكاست', 'برامج وسلاسل مَدار بودكاست الصوتية.');
  $('#podcast-app').innerHTML = header('programs') + `<main class="pc-wrap">
    ${section('البرامج', 'كل سلاسل مَدار بودكاست المنشورة',
      state.programs.length ? `<div class="pc-grid">${state.programs.map(progCard).join('')}</div>`
        : empty('لا برامج منشورة بعد', 'ستظهر البرامج هنا فور نشرها من لوحة إدارة مَدار بودكاست.'))}
  </main>` + footer();
  bindCards(document);
}
function filterBar(values) {
  const v = values || {};
  return `<form class="pc-filters" id="pc-filters">
    <label>بحث<input name="q" type="search" value="${esc(v.q || '')}" placeholder="عنوان، مقدم، كلمة مفتاحية" /></label>
    <label>التصنيف<select name="category"><option value="">الكل</option>
      ${state.categories.map((c) => `<option value="${esc(c.slug)}" ${v.category === c.slug ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label>البرنامج<select name="program"><option value="">الكل</option>
      ${state.programs.map((p) => `<option value="${esc(p.slug)}" ${v.program === p.slug ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
    <label>المدة<select name="duration"><option value="">الكل</option>
      <option value="short" ${v.duration === 'short' ? 'selected' : ''}>أقل من 15 دقيقة</option>
      <option value="mid" ${v.duration === 'mid' ? 'selected' : ''}>15–45 دقيقة</option>
      <option value="long" ${v.duration === 'long' ? 'selected' : ''}>أكثر من 45 دقيقة</option></select></label>
    <label>الترتيب<select name="sort"><option value="new" ${v.sort !== 'most' ? 'selected' : ''}>الأحدث</option>
      <option value="most" ${v.sort === 'most' ? 'selected' : ''}>الأكثر استماعًا</option></select></label>
    <button class="pc-btn pc-btn-purple pc-btn-sm" type="submit" style="align-self:end">تطبيق</button></form>`;
}
function applyFilters(list, v) {
  let out = list.slice();
  if (v.q) {
    const q = v.q.toLowerCase();
    out = out.filter((e) => [e.title, e.short_description, e.description, hostOf(e),
      (programOf(e) || {}).title, (e.tags || []).join(' '), (e.keywords || '')]
      .join(' ').toLowerCase().includes(q));
  }
  if (v.category) out = out.filter((e) => catsOf(e).some((c) => c.slug === v.category));
  if (v.program) out = out.filter((e) => (programOf(e) || {}).slug === v.program);
  if (v.duration === 'short') out = out.filter((e) => e.duration_seconds && e.duration_seconds < 900);
  if (v.duration === 'mid') out = out.filter((e) => e.duration_seconds >= 900 && e.duration_seconds <= 2700);
  if (v.duration === 'long') out = out.filter((e) => e.duration_seconds > 2700);
  if (v.sort === 'most') out.sort((a, b) => ((state.stats[b.id] || {}).plays || 0) - ((state.stats[a.id] || {}).plays || 0));
  return out;
}
function viewEpisodes(params, title, base) {
  const v = Object.fromEntries(params.entries());
  const list = applyFilters(base || state.episodes, v);
  setMeta(title + ' — مَدار بودكاست', 'حلقات مَدار بودكاست المنشورة.');
  $('#podcast-app').innerHTML = header('episodes') + `<main class="pc-wrap">
    ${section(title, 'ابحث وصفِّ بحسب التصنيف والبرنامج والمدة', filterBar(v) +
      epGrid(list, 'لا نتائج', 'لا توجد حلقات منشورة تطابق بحثك بعد. جرّب كلمة أخرى أو تصفح جميع الحلقات.'))}
  </main>` + footer();
  bindCards(document);
  $('#pc-filters').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const q = new URLSearchParams();
    fd.forEach((val, k) => { if (val) q.set(k, val); });
    location.hash = '#/episodes?' + q.toString();
  });
}
function viewProgram(slug) {
  const p = state.programs.find((x) => x.slug === slug);
  if (!p) return viewNotFound('البرنامج غير متاح', 'ربما لم يُنشر بعد أو تغيّر رابطه.');
  setMeta(p.seo_title || (p.title + ' — مَدار بودكاست'), p.seo_description || p.short_description || '', coverOf(p));
  const eps = state.episodes.filter((e) => e.program_id === p.id);
  const seasons = state.seasons.filter((s) => s.program_id === p.id)
    .sort((a, b) => (a.sort_order || a.season_number || 0) - (b.sort_order || b.season_number || 0));
  $('#podcast-app').innerHTML = header('programs') + `<main class="pc-wrap">
    <div class="pc-detail"><img class="cover" src="${esc(coverOf(p))}" alt="غلاف برنامج ${esc(p.title)}" />
    <div><span class="pc-chip">برنامج صوتي</span><h1>${esc(p.title)}</h1>
      <div class="pc-meta">${hostOf(p) ? `<span>تقديم: ${esc(hostOf(p))}</span>` : ''}
      <span>${eps.length.toLocaleString('ar-EG-u-nu-latn')} حلقة منشورة</span></div>
      <p class="pc-prose">${esc(p.description || p.short_description || '')}</p>
      <div class="pc-actions">${eps.length ? `<button class="pc-btn pc-btn-purple" data-play="${eps[eps.length - 1].id}">${ICON.play} ابدأ من أول حلقة</button>` : ''}
      <button class="pc-btn pc-btn-light" data-share>مشاركة البرنامج</button></div>
    </div></div>
    ${seasons.length ? section('المواسم', '', `<div class="pc-grid">${seasons.map((s) => `
      <article class="pc-card"><img class="cover" loading="lazy" src="${esc(coverOf(s, coverOf(p)))}" alt="" />
      <div class="pc-card-body"><h3><a href="#/season/${s.id}">${esc(s.title || ('الموسم ' + s.season_number))}</a></h3>
      <p>${esc(s.description || '')}</p>
      <div class="pc-meta"><span>${eps.filter((e) => e.season_id === s.id).length.toLocaleString('ar-EG-u-nu-latn')} حلقة</span></div>
      <div class="pc-card-foot"><a class="pc-btn pc-btn-light pc-btn-sm" href="#/season/${s.id}">حلقات الموسم</a></div></div></article>`).join('')}</div>`) : ''}
    ${section('جميع الحلقات', '', epGrid(eps, 'لا حلقات منشورة في هذا البرنامج بعد', 'ستظهر الحلقات هنا فور نشرها.'))}
  </main>` + footer();
  bindCards(document); bindShare(p.title);
}
function viewSeason(id) {
  const s = state.seasons.find((x) => x.id === id);
  if (!s) return viewNotFound('الموسم غير متاح', 'ربما لم يُنشر بعد.');
  const p = state.programs.find((x) => x.id === s.program_id);
  const eps = state.episodes.filter((e) => e.season_id === s.id);
  setMeta((s.title || 'موسم') + ' — مَدار بودكاست', s.description || '');
  $('#podcast-app').innerHTML = header('programs') + `<main class="pc-wrap">
    <div class="pc-detail"><img class="cover" src="${esc(coverOf(s, coverOf(p)))}" alt="" />
    <div><span class="pc-chip">${p ? esc(p.title) : 'مَدار بودكاست'}</span>
    <h1>${esc(s.title || ('الموسم ' + s.season_number))}</h1>
    <p class="pc-prose">${esc(s.description || '')}</p>
    ${p ? `<a class="pc-btn pc-btn-light" href="#/program/${esc(p.slug)}">صفحة البرنامج</a>` : ''}</div></div>
    ${section('حلقات الموسم', '', epGrid(eps, 'لا حلقات منشورة في هذا الموسم بعد', ''))}
  </main>` + footer();
  bindCards(document);
}
function viewEpisode(slug) {
  const ep = state.episodes.find((e) => e.slug === slug);
  if (!ep) return viewNotFound('الحلقة غير متاحة', 'ربما لم تُنشر بعد أو تغيّر رابطها.');
  const p = programOf(ep);
  const season = state.seasons.find((s) => s.id === ep.season_id);
  setMeta(ep.seo_title || (ep.title + ' — مَدار بودكاست'), ep.seo_description || ep.short_description || '', coverOf(ep, coverOf(p)));
  const related = state.episodes.filter((e) => e.id !== ep.id &&
    (e.program_id === ep.program_id || catsOf(e).some((c) => catsOf(ep).includes(c)))).slice(0, 6);
  const ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'pc-jsonld';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'PodcastEpisode',
    name: ep.title, description: ep.short_description || '', datePublished: ep.published_at || ep.created_at,
    partOfSeries: p ? { '@type': 'PodcastSeries', name: p.title } : undefined });
  const old = $('#pc-jsonld'); if (old) old.remove(); document.head.appendChild(ld);
  $('#podcast-app').innerHTML = header('episodes') + `<main class="pc-wrap">
    <div class="pc-detail"><img class="cover" src="${esc(coverOf(ep, coverOf(p)))}" alt="غلاف حلقة ${esc(ep.title)}" />
    <div><div>${catsOf(ep).map((c) => `<a class="pc-chip" href="#/category/${esc(c.slug)}">${esc(c.name)}</a>`).join(' ')}</div>
      <h1>${esc(ep.title)}</h1>
      <div class="pc-meta">${p ? `<span>البرنامج: <a href="#/program/${esc(p.slug)}">${esc(p.title)}</a></span>` : ''}
      ${season ? `<span>${esc(season.title || ('الموسم ' + season.season_number))}</span>` : ''}
      ${ep.episode_number ? `<span>الحلقة ${esc(ep.episode_number)}</span>` : ''}
      ${hostOf(ep) ? `<span>تقديم: ${esc(hostOf(ep))}</span>` : ''}
      ${ep.published_at ? `<span>${fmtDate(ep.published_at)}</span>` : ''}
      ${ep.duration_seconds ? `<span>المدة ${fmtDur(ep.duration_seconds)}</span>` : ''}</div>
      <p class="pc-prose">${esc(ep.description || ep.short_description || '')}</p>
      <div class="pc-actions">
        <button class="pc-btn pc-btn-purple" data-play="${ep.id}">${ICON.play} استمع الآن</button>
        <button class="pc-icon-btn" data-fav="${ep.id}" aria-pressed="${state.favorites.has(ep.id)}" aria-label="المفضلة">${ICON.heart}</button>
        <button class="pc-btn pc-btn-light" data-share>${ICON.share} مشاركة</button>
      </div>
      ${ep.transcript ? `<h2 style="color:var(--deep)">النص المكتوب</h2><div class="pc-prose">${esc(ep.transcript)}</div>` : ''}
      ${ep.references_text ? `<h2 style="color:var(--deep)">المراجع والمصادر</h2><div class="pc-prose">${esc(ep.references_text)}</div>` : ''}
    </div></div>
    ${related.length ? section('حلقات ذات صلة', '', epGrid(related, '', '')) : ''}
  </main>` + footer();
  bindCards(document); bindShare(ep.title);
}
function bindShare(title) {
  const b = $('[data-share]');
  if (!b) return;
  b.addEventListener('click', async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); toast('نُسخ رابط المشاركة.'); }
    } catch (e) { /* ألغى المستخدم */ }
  });
}
function viewCategories() {
  setMeta('التصنيفات — مَدار بودكاست', 'تصنيفات برامج وحلقات مَدار بودكاست.');
  $('#podcast-app').innerHTML = header('categories') + `<main class="pc-wrap">
    ${section('التصنيفات', 'تصفح الحلقات بحسب الموضوع',
      state.categories.length ? `<div class="pc-grid">${state.categories.map((c) => `
        <article class="pc-card"><div class="pc-card-body"><h3><a href="#/category/${esc(c.slug)}">${esc(c.name)}</a></h3>
        <p>${esc(c.description || '')}</p>
        <div class="pc-meta"><span>${state.episodes.filter((e) => catsOf(e).includes(c)).length.toLocaleString('ar-EG-u-nu-latn')} حلقة</span></div>
        <div class="pc-card-foot"><a class="pc-btn pc-btn-light pc-btn-sm" href="#/category/${esc(c.slug)}">تصفح التصنيف</a></div></div></article>`).join('')}</div>`
        : empty('لا تصنيفات منشورة بعد', 'ستظهر التصنيفات هنا فور إضافتها من لوحة الإدارة.'))}
  </main>` + footer();
  bindCards(document);
}
function viewCategory(slug) {
  const c = state.categories.find((x) => x.slug === slug);
  if (!c) return viewNotFound('التصنيف غير متاح', '');
  const eps = state.episodes.filter((e) => catsOf(e).includes(c));
  setMeta(c.name + ' — مَدار بودكاست', c.description || '');
  $('#podcast-app').innerHTML = header('categories') + `<main class="pc-wrap">
    ${section(c.name, c.description || '', epGrid(eps, 'لا حلقات منشورة في هذا التصنيف بعد', 'ستظهر الحلقات هنا فور نشرها وربطها بهذا التصنيف.'))}
  </main>` + footer();
  bindCards(document);
}
function viewPresenters() {
  const list = state.presenters.filter((p) => p.is_visible !== false);
  setMeta('مقدمو البرامج — مَدار بودكاست', 'مقدمو برامج مَدار بودكاست.');
  $('#podcast-app').innerHTML = header('presenters') + `<main class="pc-wrap">
    ${section('مقدمو البرامج', '', list.length ? `<div class="pc-grid">${list.map(presenterCard).join('')}</div>`
      : empty('لا مقدمون منشورون بعد', 'ستظهر صفحات المقدمين هنا فور إضافتها من لوحة الإدارة.'))}
  </main>` + footer();
  bindCards(document);
}
function viewPresenter(id) {
  const p = state.presenters.find((x) => x.id === id);
  if (!p) return viewNotFound('المقدم غير متاح', '');
  const programs = state.programs.filter((x) => x.presenter_id === p.id);
  const eps = state.episodes.filter((e) => e.presenter_id === p.id);
  setMeta((p.display_name || p.name) + ' — مَدار بودكاست', p.bio || p.headline || '', p.photo_url);
  $('#podcast-app').innerHTML = header('presenters') + `<main class="pc-wrap">
    <div class="pc-detail">${p.photo_url ? `<img class="cover" src="${esc(p.photo_url)}" alt="صورة ${esc(p.display_name || p.name)}" />` : '<img class="cover" src="assets/podcast-mic.jpg" alt="" />'}
    <div><span class="pc-chip">مقدم برامج</span><h1>${esc(p.display_name || p.name)}</h1>
    ${p.headline ? `<div class="pc-meta"><span>${esc(p.headline)}</span></div>` : ''}
    <p class="pc-prose">${esc(p.bio || '')}</p></div></div>
    ${programs.length ? section('برامجه', '', `<div class="pc-grid">${programs.map(progCard).join('')}</div>`) : ''}
    ${section('حلقاته', '', epGrid(eps, 'لا حلقات منشورة لهذا المقدم بعد', ''))}
  </main>` + footer();
  bindCards(document);
}
function viewFavorites() {
  const list = state.episodes.filter((e) => state.favorites.has(e.id));
  setMeta('المفضلة — مَدار بودكاست', 'حلقاتك المفضلة في مَدار بودكاست.');
  $('#podcast-app').innerHTML = header('favorites') + `<main class="pc-wrap">
    ${section('المفضلة', state.user ? 'محفوظة في حسابك وعلى هذا الجهاز' : 'محفوظة على هذا الجهاز — سجّل دخولك لحفظها في حسابك',
      epGrid(list, 'لا حلقات في المفضلة بعد', 'اضغط قلب أي حلقة لإضافتها هنا واستكمالها لاحقًا.'))}
  </main>` + footer();
  bindCards(document);
}
function viewNotFound(title, text) {
  setMeta(title + ' — مَدار بودكاست', text);
  $('#podcast-app').innerHTML = header('') + `<main class="pc-wrap">
    ${empty(title, text, '<a class="pc-btn pc-btn-purple" href="#/">عودة لرئيسية البودكاست</a>')}
  </main>` + footer();
  bindCards(document);
}
/* ---------------- إدارة مَدار بودكاست ----------------
   الحماية الفعلية RLS على الخادم؛ إخفاء الواجهة ليس حماية. */
const slugify = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70)
  || ('item-' + Date.now().toString(36));
const STATUS_LABEL = { draft: 'مسودة', scheduled: 'مجدولة', published: 'منشورة', archived: 'مؤرشفة', paused: 'متوقف', completed: 'مكتمل', active: 'نشط', hidden: 'مخفي' };
const ENTITIES = {
  programs: { table: 'podcast_programs', label: 'البرامج', title: 'title', fields: [
    ['title', 'اسم البرنامج', 'text', 1], ['slug', 'الرابط المختصر Slug', 'slug'],
    ['short_description', 'وصف مختصر', 'textarea'], ['description', 'وصف تفصيلي', 'textarea', 0, 'full'],
    ['cover_image', 'صورة الغلاف', 'image'], ['presenter_id', 'مقدم البرنامج', 'presenter'],
    ['host_name', 'اسم المقدم (إن لم يوجد سجل)', 'text'], ['category_id', 'التصنيف الرئيسي', 'category'],
    ['keywords', 'الكلمات المفتاحية (افصل بفاصلة)', 'text'], ['status', 'حالة النشر', 'status'], ['program_status', 'حالة البرنامج', 'status-program'],
    ['featured', 'برنامج مميز', 'check'], ['sort_order', 'ترتيب الظهور', 'number'],
    ['seo_title', 'عنوان SEO', 'text'], ['seo_description', 'وصف SEO', 'textarea'],
  ] },
  seasons: { table: 'podcast_seasons', label: 'المواسم', title: 'title', fields: [
    ['program_id', 'البرنامج', 'program', 1], ['season_number', 'رقم الموسم', 'number', 1],
    ['title', 'اسم الموسم', 'text'], ['slug', 'Slug', 'slug'],
    ['description', 'الوصف', 'textarea', 0, 'full'], ['cover_image', 'صورة الغلاف', 'image'],
    ['starts_on', 'تاريخ البداية', 'date'], ['ends_on', 'تاريخ النهاية', 'date'],
    ['status', 'الحالة', 'status'], ['sort_order', 'ترتيب العرض', 'number'],
  ] },
  episodes: { table: 'podcast_episodes', label: 'الحلقات', title: 'title', fields: [
    ['program_id', 'البرنامج', 'program'], ['season_id', 'الموسم', 'season'],
    ['episode_number', 'رقم الحلقة', 'number'], ['title', 'عنوان الحلقة', 'text', 1],
    ['slug', 'Slug', 'slug'], ['short_description', 'وصف مختصر', 'textarea'],
    ['description', 'وصف تفصيلي', 'textarea', 0, 'full'], ['cover_image', 'غلاف الحلقة', 'image'],
    ['audio', 'الملف الصوتي MP3/M4A/AAC/WAV', 'audio', 0, 'full'],
    ['presenter_id', 'مقدم الحلقة', 'presenter'], ['host_name', 'اسم المقدم (بديل)', 'text'],
    ['guest_names', 'الضيوف', 'text'], ['tags', 'الكلمات المفتاحية (افصل بفاصلة)', 'text'],
    ['category_ids', 'التصنيفات (اختيار متعدد)', 'categories', 0, 'full'],
    ['transcript', 'النص المكتوب Transcript', 'textarea', 0, 'full'],
    ['references_text', 'المراجع والمصادر', 'textarea', 0, 'full'],
    ['access_type', 'الإتاحة', 'access'], ['status', 'حالة النشر', 'status'],
    ['published_at', 'موعد النشر (بتوقيت جهازك)', 'datetime'],
    ['featured', 'حلقة مميزة', 'check'], ['picks', 'من مختارات مَدار', 'check'],
    ['seo_title', 'عنوان SEO', 'text'], ['seo_description', 'وصف SEO', 'textarea'],
  ] },
  categories: { table: 'podcast_categories', label: 'التصنيفات', title: 'name', fields: [
    ['name', 'اسم التصنيف', 'text', 1], ['slug', 'Slug', 'slug'],
    ['description', 'الوصف', 'textarea', 0, 'full'], ['accent_color', 'لون مميز', 'color'],
    ['sort_order', 'ترتيب الظهور', 'number'], ['status', 'الحالة', 'status-cat'],
  ] },
  presenters: { table: 'podcast_presenters', label: 'مقدمو البرامج', title: 'display_name', fields: [
    ['display_name', 'الاسم', 'text', 1], ['slug', 'Slug', 'slug'], ['photo_url', 'الصورة الشخصية', 'image'],
    ['bio', 'نبذة تعريفية', 'textarea', 0, 'full'], ['headline', 'التخصص أو مجال التقديم', 'text'],
    ['is_visible', 'ظاهر للزوار', 'check'],
    ['sort_order', 'ترتيب الظهور', 'number'],
  ] },
};
async function loadAdmin() {
  const out = {};
  for (const [key, cfgE] of Object.entries(ENTITIES)) {
    const { data, error } = await sb.from(cfgE.table).select('*');
    out[key] = error ? [] : (data || []);
    if (error) out.error = error;
  }
  const { data: ec } = await sb.from('podcast_episode_categories').select('*');
  out.epCats = ec || [];
  const { data: stats } = await sb.from('podcast_episode_stats').select('*');
  out.stats = stats || [];
  state.adminData = out;
  return out;
}
function adminShell(body) {
  const tabs = [['overview', 'نظرة عامة والإحصائيات'], ['programs', 'إدارة البرامج'],
    ['seasons', 'إدارة المواسم'], ['episodes', 'إدارة الحلقات'], ['categories', 'إدارة التصنيفات'],
    ['presenters', 'إدارة مقدمي البرامج'], ['library', 'مكتبة الملفات'],
    ['schedule', 'جدولة النشر'], ['settings', 'إعدادات البودكاست']];
  return header('admin') + `<main class="pc-wrap"><div class="pc-admin-grid">
    <aside class="pc-admin-side"><h2>MADAR PODCAST MANAGEMENT<br />إدارة مَدار بودكاست</h2>
    ${tabs.map(([k, l]) => `<button type="button" data-atab="${k}" class="${state.adminTab === k ? 'active' : ''}">${l}</button>`).join('')}
    </aside><div>${body}</div></div></main>` + footer();
}
async function viewAdmin() {
  setMeta('إدارة مَدار بودكاست', 'لوحة إدارة محتوى مَدار بودكاست.');
  if (!state.user) {
    $('#podcast-app').innerHTML = header('admin') + `<main class="pc-wrap">
      ${empty('تسجيل الدخول مطلوب', 'إدارة مَدار بودكاست للمدير ومحرر البودكاست فقط.',
        '<a class="pc-btn pc-btn-purple" href="/login?next=/podcast%23/admin">تسجيل الدخول</a>')}</main>` + footer();
    bindCards(document); return;
  }
  if (!isManager()) {
    $('#podcast-app').innerHTML = header('admin') + `<main class="pc-wrap">
      ${empty('ليست لديك صلاحية إدارة البودكاست', 'اطلب من مدير مَدار منحك صلاحية محرر بودكاست من قسم الحسابات.')}</main>` + footer();
    bindCards(document); return;
  }
  $('#podcast-app').innerHTML = adminShell('<div class="pc-panel"><div class="pc-spinner"></div><p class="pc-note" style="text-align:center">جارٍ تحميل بيانات الإدارة…</p></div>');
  bindAdminTabs();
  const d = await loadAdmin();
  if (d.error) {
    $('#podcast-app').innerHTML = adminShell(`<div class="pc-panel"><div class="pc-error">
      جداول البودكاست غير مهيأة بعد في قاعدة البيانات. شغّل ملف supabase/podcast.sql في Supabase SQL Editor ثم حدّث الصفحة.
      </div></div>`);
    bindAdminTabs(); bindCards(document); return;
  }
  const tab = state.adminTab;
  let body = '';
  if (tab === 'overview') body = adminOverview(d);
  else if (tab === 'library') body = adminLibrary(d);
  else if (tab === 'schedule') body = adminSchedule(d);
  else if (tab === 'settings') body = adminSettings();
  else body = adminList(tab, d);
  $('#podcast-app').innerHTML = adminShell(body);
  bindAdminTabs(); bindCards(document);
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => adminForm(tab, d, b.dataset.edit)));
  const add = $('#pc-admin-add');
  if (add) add.addEventListener('click', () => adminForm(tab, d, ''));
}
function bindAdminTabs() {
  $$('[data-atab]').forEach((b) => b.addEventListener('click', () => { state.adminTab = b.dataset.atab; viewAdmin(); }));
}
function adminOverview(d) {
  const plays = d.stats.reduce((s, r) => s + Number(r.plays || 0), 0);
  const completes = d.stats.reduce((s, r) => s + Number(r.completes || 0), 0);
  const top = d.stats.slice().sort((a, b) => b.plays - a.plays).slice(0, 5);
  const card = (v, l) => `<div class="pc-stat"><b>${Number(v).toLocaleString('ar-EG-u-nu-latn')}</b><span>${l}</span></div>`;
  return `<div class="pc-panel"><h2 style="color:var(--deep)">نظرة عامة</h2>
    <p class="pc-note">الأرقام من أحداث تشغيل فعلية فقط؛ فتح الصفحة لا يُحتسب استماعًا.</p>
    <div class="pc-stats">
      ${card(d.programs.filter((p) => p.status === 'published').length, 'برامج منشورة')}
      ${card(d.seasons.length, 'مواسم')}${card(d.episodes.filter((e) => e.status === 'published').length, 'حلقات منشورة')}
      ${card(d.episodes.filter((e) => e.status === 'draft').length, 'مسودات')}
      ${card(d.episodes.filter((e) => e.status === 'scheduled').length, 'مجدولة')}
      ${card(plays, 'مرات بدء التشغيل')}${card(completes, 'استماع مكتمل')}
    </div>
    <h3 style="color:var(--deep)">أكثر الحلقات تشغيلًا</h3>
    ${top.length ? `<table class="pc-table"><tr><th>الحلقة</th><th>تشغيل</th><th>إكمال</th></tr>
      ${top.map((r) => { const ep = d.episodes.find((e) => e.id === r.episode_id);
        return `<tr><td>${esc(ep ? ep.title : r.episode_id)}</td><td>${Number(r.plays).toLocaleString('ar-EG-u-nu-latn')}</td><td>${Number(r.completes || 0).toLocaleString('ar-EG-u-nu-latn')}</td></tr>`; }).join('')}</table>`
      : '<p class="pc-note">لا أحداث استماع بعد — ستظهر هنا بعد أول تشغيل فعلي.</p>'}
  </div>`;
}
function adminList(key, d) {
  const cfgE = ENTITIES[key];
  const rows = d[key] || [];
  return `<div class="pc-panel"><div class="pc-section-head"><h2>${cfgE.label}</h2>
    <button class="pc-btn pc-btn-purple pc-btn-sm" id="pc-admin-add">إضافة جديد</button></div>
    ${rows.length ? `<div style="overflow-x:auto"><table class="pc-table">
      <tr><th>الاسم</th><th>الحالة</th><th>آخر تعديل</th><th>إجراءات</th></tr>
      ${rows.map((r) => `<tr><td><b>${esc(r[cfgE.title] || '—')}</b>${r.slug ? `<br /><span class="pc-note" dir="ltr">${esc(r.slug)}</span>` : ''}</td>
        <td>${esc(STATUS_LABEL[r.status] || r.status || '—')}</td>
        <td>${fmtDate(r.updated_at || r.created_at)}</td>
        <td><button class="pc-btn pc-btn-light pc-btn-sm" data-edit="${r.id}">تعديل</button></td></tr>`).join('')}
      </table></div>`
      : empty('لا عناصر بعد', `أضف أول عنصر في ${cfgE.label} من زر «إضافة جديد».`)}
  </div>`;
}
function adminLibrary(d) {
  const files = d.episodes.filter((e) => e.audio_path || e.audio_source);
  return `<div class="pc-panel"><h2 style="color:var(--deep)">مكتبة الملفات</h2>
    <p class="pc-note">الملفات الصوتية والأغلفة محفوظة في Supabase Storage (bucket: podcast-media)، لا في مستودع الكود ولا داخل قاعدة البيانات.</p>
    ${files.length ? `<div style="overflow-x:auto"><table class="pc-table">
      <tr><th>الحلقة</th><th>الملف</th><th>النوع</th><th>الحجم</th><th>المدة</th></tr>
      ${files.map((e) => `<tr><td>${esc(e.title)}</td><td dir="ltr">${esc(e.audio_file_name || e.audio_path || e.audio_source)}</td>
      <td>${esc(e.audio_mime || '—')}</td><td>${e.audio_size_bytes ? (e.audio_size_bytes / 1048576).toFixed(1) + ' MB' : '—'}</td>
      <td>${fmtDur(e.duration_seconds)}</td></tr>`).join('')}</table></div>`
      : empty('المكتبة فارغة', 'ارفع أول ملف صوتي من نموذج إضافة حلقة.')}
  </div>`;
}
function adminSchedule(d) {
  const rows = d.episodes.filter((e) => e.status === 'scheduled')
    .sort((a, b) => String(a.published_at).localeCompare(String(b.published_at)));
  return `<div class="pc-panel"><h2 style="color:var(--deep)">جدولة النشر</h2>
    <p class="pc-note">الحلقة المجدولة تظهر للزوار تلقائيًا عند وصول موعدها (حماية RLS على الخادم، بلا مؤقت في المتصفح).
    المنطقة الزمنية المعروضة: ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}.</p>
    ${rows.length ? `<table class="pc-table"><tr><th>الحلقة</th><th>موعد النشر</th></tr>
      ${rows.map((e) => `<tr><td>${esc(e.title)}</td><td>${new Date(e.published_at).toLocaleString('ar-EG-u-nu-latn')}</td></tr>`).join('')}</table>`
      : empty('لا حلقات مجدولة', 'اختر حالة «مجدولة» وموعد نشر في نموذج الحلقة.')}
  </div>`;
}
function adminSettings() {
  return `<div class="pc-panel"><h2 style="color:var(--deep)">إعدادات البودكاست</h2>
    <p class="pc-note">الهوية: بنفسجي عميق #211B3B وملكي #5946A5 ومضيء #8875DB وذهبي #E9B85B، خط Cairo.</p>
    <p class="pc-note">التخزين: Supabase Storage — bucket ‏podcast-media (قراءة عامة للمنشور، كتابة للمدير/المحرر فقط بـRLS).</p>
    <p class="pc-note">الصلاحيات: المدير إدارة كاملة؛ محرر البودكاست يدير المحتوى وينشر فقط إن مُنح صلاحية النشر؛
    منح الصلاحية من قسم «الحسابات» في مَدار إدارة بتفعيل podcast_editor لحساب المستخدم.</p>
    <p class="pc-note">الحلقات الحصرية تظهر للمسجلين فقط. النسخ الاحتياطي لقاعدة البيانات والتخزين من إعدادات Supabase.</p>
  </div>`;
}
function fieldHtml([name, label, type, required, cls], row, d) {
  const v = row ? row[name] : '';
  const req = required ? 'required' : '';
  const wrap = (inner) => `<label class="${cls || ''}">${esc(label)}${inner}</label>`;
  if (type === 'textarea') return wrap(`<textarea name="${name}" ${req}>${esc(v || '')}</textarea>`);
  if (type === 'check') return wrap(`<input type="checkbox" name="${name}" ${v ? 'checked' : ''} style="width:auto" />`);
  if (type === 'image') return wrap(`<input type="file" name="${name}_file" accept="image/png,image/jpeg,image/webp" />
    <input type="hidden" name="${name}" value="${esc(v || '')}" />
    ${v ? `<img src="${esc(v)}" alt="" style="height:90px;border-radius:12px;object-fit:cover" />` : ''}`);
  if (type === 'audio') return wrap(`<input type="file" name="audio_file" accept=".mp3,.m4a,.aac,.wav,audio/*" />
    <span class="pc-note" id="pc-audio-info">${row && row.audio_file_name
      ? esc(row.audio_file_name) + ' — ' + fmtDur(row.duration_seconds) + ' — استبدال الملف اختياري، القديم لا يُحذف قبل نجاح البديل.'
      : 'MP3 أو M4A أو AAC أو WAV. تُقرأ المدة والحجم والنوع من الملف نفسه، ولا نشر بلا ملف صالح.'}</span>
    <span class="pc-progress" hidden id="pc-upload-progress"><i></i></span>`);
  if (type === 'categories') {
    const chosen = new Set(d.epCats.filter((r) => row && r.episode_id === row.id).map((r) => r.category_id));
    return wrap(`<select name="category_ids" multiple size="5">${d.categories.map((c) =>
      `<option value="${c.id}" ${chosen.has(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`);
  }
  const options = {
    presenter: d.presenters.map((p) => [p.id, p.display_name || p.name]),
    category: d.categories.map((c) => [c.id, c.name]),
    program: d.programs.map((p) => [p.id, p.title]),
    season: d.seasons.map((s) => [s.id, (s.title || ('الموسم ' + s.season_number))]),
    'status-program': [['draft', 'مسودة'], ['published', 'منشور'], ['paused', 'متوقف'], ['completed', 'مكتمل'], ['archived', 'مؤرشف']],
    status: [['draft', 'مسودة'], ['scheduled', 'مجدولة'], ['published', 'منشورة'], ['archived', 'مؤرشفة']],
    'status-cat': [['active', 'نشط'], ['hidden', 'مخفي']],
    access: [['free', 'مجانية'], ['exclusive', 'حصرية للمسجلين']],
  }[type];
  if (options) return wrap(`<select name="${name}"><option value="">— اختر —</option>
    ${options.map(([val, lab]) => `<option value="${esc(val)}" ${String(v || '') === String(val) ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`);
  const inputType = { slug: 'text', text: 'text', number: 'number', date: 'date', datetime: 'datetime-local', color: 'color' }[type] || 'text';
  let val = v == null ? '' : (Array.isArray(v) ? v.join('، ') : v);
  if (type === 'datetime' && val) val = new Date(val).toISOString().slice(0, 16);
  if (type === 'date' && val) val = String(val).slice(0, 10);
  return wrap(`<input type="${inputType}" name="${name}" value="${esc(val)}" ${req}
    ${type === 'slug' ? 'dir="ltr" placeholder="يُقترح تلقائيًا من الاسم"' : ''} />`);
}
function adminForm(key, d, id) {
  const cfgE = ENTITIES[key];
  const row = id ? d[key].find((r) => r.id === id) : null;
  $('#podcast-app').innerHTML = adminShell(`<div class="pc-panel">
    <h2 style="color:var(--deep)">${row ? 'تعديل' : 'إضافة'} — ${cfgE.label}</h2>
    <form class="pc-form" id="pc-admin-form">
      ${cfgE.fields.map((f) => fieldHtml(f, row, d)).join('')}
      <div class="full pc-actions">
        <button class="pc-btn pc-btn-purple" type="submit">حفظ</button>
        <button class="pc-btn pc-btn-light" type="button" id="pc-form-cancel">إلغاء</button>
        ${row ? '<button class="pc-btn pc-btn-danger" type="button" id="pc-form-delete">حذف</button>' : ''}
        ${row && key === 'episodes' && row.slug ? `<a class="pc-btn pc-btn-light" href="#/episode/${esc(row.slug)}">معاينة الحلقة</a>` : ''}
        ${row && key === 'programs' && row.slug ? `<a class="pc-btn pc-btn-light" href="#/program/${esc(row.slug)}">معاينة البرنامج</a>` : ''}
      </div>
      <p class="pc-note full" id="pc-form-msg" role="status"></p>
    </form></div>`);
  bindAdminTabs(); bindCards(document);
  $('#pc-form-cancel').addEventListener('click', viewAdmin);
  const titleInput = $(`#pc-admin-form [name="${cfgE.title}"]`);
  const slugInput = $('#pc-admin-form [name="slug"]');
  if (titleInput && slugInput && !row) {
    titleInput.addEventListener('input', () => { if (!slugInput.dataset.touched) slugInput.value = slugify(titleInput.value); });
    slugInput.addEventListener('input', () => { slugInput.dataset.touched = '1'; });
  }
  const audioInput = $('#pc-admin-form [name="audio_file"]');
  if (audioInput) audioInput.addEventListener('change', async () => {
    const f = audioInput.files[0];
    if (!f) return;
    const info = $('#pc-audio-info');
    const problem = validateAudio(f);
    if (problem) { info.textContent = problem; audioInput.value = ''; return; }
    const dur = await audioDuration(f).catch(() => 0);
    info.textContent = `${f.name} — ${(f.size / 1048576).toFixed(1)} MB — المدة ${fmtDur(dur) || 'غير مقروءة'}`;
    audioInput.dataset.duration = dur;
  });
  const del = $('#pc-form-delete');
  if (del) del.addEventListener('click', async () => {
    if (!confirm('حذف هذا العنصر نهائيًا؟ الأرشفة أأمن للمحتوى المنشور.')) return;
    const { error } = await sb.from(cfgE.table).delete().eq('id', row.id);
    if (error) { toast('تعذر الحذف: ' + error.message); return; }
    toast('تم الحذف.'); await refreshPublic(); viewAdmin();
  });
  $('#pc-admin-form').addEventListener('submit', (e) => {
    e.preventDefault();
    saveAdminForm(key, d, row, e.target).catch((err) => {
      $('#pc-form-msg').textContent = err.message || 'تعذر الحفظ.';
    });
  });
}
function validateAudio(f) {
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (!['mp3', 'm4a', 'aac', 'wav'].includes(ext)) return 'نوع الملف غير مدعوم — المسموح MP3 أو M4A أو AAC أو WAV.';
  if (!f.size) return 'الملف فارغ.';
  if (f.size > 100 * 1048576) return 'حجم الملف أكبر من 100 ميجابايت (حد التخزين الحالي).';
  if (f.type && !f.type.startsWith('audio/') && f.type !== 'application/octet-stream')
    return 'محتوى الملف لا يطابق كونه ملفًا صوتيًا.';
  return null;
}
function audioDuration(f) {
  return new Promise((resolve, reject) => {
    const a = new Audio(); const url = URL.createObjectURL(f);
    a.preload = 'metadata';
    a.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(Math.round(a.duration || 0)); };
    a.onerror = () => { URL.revokeObjectURL(url); reject(new Error('duration')); };
    a.src = url;
  });
}
/* رفع بتقدم فعلي عبر Storage REST بجلسة المستخدم؛ لا مفاتيح سرية */
async function uploadWithProgress(file, folder) {
  const { data } = await sb.auth.getSession();
  const token = data && data.session && data.session.access_token;
  if (!token) throw new Error('انتهت الجلسة — سجّل الدخول من جديد.');
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${slugify(file.name.replace(/\.[^.]+$/, ''))}.${ext}`;
  const bar = $('#pc-upload-progress');
  if (bar) bar.hidden = false;
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${cfg.supabaseUrl}/storage/v1/object/podcast-media/${path}`);
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.setRequestHeader('apikey', cfg.supabaseAnonKey);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => {
      if (bar && e.lengthComputable) bar.firstElementChild.style.width = Math.round((e.loaded / e.total) * 100) + '%';
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300)
      ? resolve() : reject(new Error('فشل الرفع (' + xhr.status + ') — تأكد من إنشاء bucket podcast-media وصلاحيتك.'));
    xhr.onerror = () => reject(new Error('تعذر الاتصال أثناء الرفع — لم يُحفظ الملف.'));
    xhr.send(file);
  });
  return { path, url: sb.storage.from('podcast-media').getPublicUrl(path).data.publicUrl };
}
async function saveAdminForm(key, d, row, form) {
  const cfgE = ENTITIES[key];
  const fd = new FormData(form);
  const msg = $('#pc-form-msg');
  msg.textContent = 'جارٍ الحفظ…';
  const payload = {};
  for (const [name, , type] of cfgE.fields) {
    if (type === 'audio' || type === 'categories') continue;
    if (type === 'image') { payload[name] = fd.get(name) || null; continue; }
    if (type === 'check') { payload[name] = fd.get(name) === 'on'; continue; }
    let v = fd.get(name);
    if (v === '' || v == null) v = null;
    if (type === 'number' && v != null) v = Number(v);
    if (type === 'datetime' && v) v = new Date(v).toISOString();
    payload[name] = v;
  }
  if ('slug' in payload && !payload.slug) payload.slug = slugify(payload[cfgE.title]);
  for (const arrField of ['keywords', 'tags']) {
    if (arrField in payload) payload[arrField] = payload[arrField]
      ? String(payload[arrField]).split(/[,،]/).map((x) => x.trim()).filter(Boolean) : [];
  }
  if (key === 'episodes') {
    if ((payload.status === 'published' || payload.status === 'scheduled') && !canPublish())
      throw new Error('ليست لديك صلاحية النشر — احفظ كمسودة واطلب النشر من المدير.');
    if (payload.status === 'published' && !payload.published_at) payload.published_at = new Date().toISOString();
    if (payload.status === 'scheduled' && !payload.published_at)
      throw new Error('حدد موعد النشر للحلقة المجدولة.');
    const audioFile = form.querySelector('[name="audio_file"]').files[0];
    if (audioFile) {
      const problem = validateAudio(audioFile);
      if (problem) throw new Error(problem);
      const dur = Number(form.querySelector('[name="audio_file"]').dataset.duration || 0)
        || await audioDuration(audioFile).catch(() => 0);
      const up = await uploadWithProgress(audioFile, 'episodes/' + (payload.slug || 'episode'));
      payload.audio_path = up.path; payload.audio_source = up.url;
      payload.audio_file_name = audioFile.name;
      payload.audio_mime = audioFile.type || null;
      payload.audio_size_bytes = audioFile.size;
      if (dur) payload.duration_seconds = dur;
    }
    if ((payload.status === 'published' || payload.status === 'scheduled') &&
        !payload.audio_path && !(row && (row.audio_path || row.audio_source)))
      throw new Error('لا نشر أو جدولة بلا ملف صوتي صالح مرفوع.');
  }
  /* أغلفة وصور */
  for (const [name, , type] of cfgE.fields) {
    if (type !== 'image') continue;
    const input = form.querySelector(`[name="${name}_file"]`);
    const f = input && input.files[0];
    if (!f) continue;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) throw new Error('الغلاف يجب أن يكون صورة PNG أو JPG أو WebP.');
    if (f.size > 8 * 1048576) throw new Error('حجم الغلاف أكبر من 8 ميجابايت.');
    const up = await uploadWithProgress(f, 'covers/' + key);
    payload[name] = up.url;
  }
  let saved;
  if (row) {
    const { data, error } = await sb.from(cfgE.table).update(payload).eq('id', row.id).select().single();
    if (error) throw new Error('تعذر الحفظ: ' + error.message);
    saved = data;
  } else {
    const { data, error } = await sb.from(cfgE.table).insert(payload).select().single();
    if (error) throw new Error('تعذر الحفظ: ' + error.message);
    saved = data;
  }
  if (key === 'episodes') {
    const chosen = fd.getAll('category_ids').filter(Boolean);
    await sb.from('podcast_episode_categories').delete().eq('episode_id', saved.id);
    if (chosen.length) {
      const { error } = await sb.from('podcast_episode_categories')
        .insert(chosen.map((cid) => ({ episode_id: saved.id, category_id: cid })));
      if (error) throw new Error('حُفظت الحلقة وتعذر ربط التصنيفات: ' + error.message);
    }
  }
  toast(payload.status === 'published' ? 'تم النشر بنجاح.'
    : payload.status === 'scheduled' ? 'تمت جدولة النشر.' : 'تم حفظ المسودة.');
  await refreshPublic();
  viewAdmin();
}
async function refreshPublic() {
  const keepUser = state.user, keepProfile = state.profile;
  await loadAll();
  state.user = keepUser; state.profile = keepProfile;
}
/* ---------------- التوجيه ---------------- */
function route() {
  const raw = (location.hash || '#/').replace(/^#/, '');
  const [path, qs] = raw.split('?');
  const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  window.scrollTo(0, 0);
  if (!parts.length) return viewHome();
  if (parts[0] === 'programs') return viewPrograms();
  if (parts[0] === 'episodes') return viewEpisodes(params, 'جميع الحلقات');
  if (parts[0] === 'latest') return viewEpisodes(params, 'أحدث الحلقات');
  if (parts[0] === 'most-listened') return viewEpisodes(new URLSearchParams('sort=most'), 'الأكثر استماعًا');
  if (parts[0] === 'picks') return viewEpisodes(params, 'مختارات مَدار', state.episodes.filter((e) => e.picks || e.featured));
  if (parts[0] === 'search') return viewEpisodes(params, 'البحث');
  if (parts[0] === 'program') return viewProgram(decodeURIComponent(parts[1] || ''));
  if (parts[0] === 'season') return viewSeason(parts[1]);
  if (parts[0] === 'episode') return viewEpisode(decodeURIComponent(parts[1] || ''));
  if (parts[0] === 'categories') return viewCategories();
  if (parts[0] === 'category') return viewCategory(decodeURIComponent(parts[1] || ''));
  if (parts[0] === 'presenters') return viewPresenters();
  if (parts[0] === 'presenter') return viewPresenter(parts[1]);
  if (parts[0] === 'favorites') return viewFavorites();
  if (parts[0] === 'admin') return viewAdmin();
  return viewNotFound('الصفحة غير موجودة', 'تحقق من الرابط أو عد لرئيسية مَدار بودكاست.');
}
(async function init() {
  await loadSession();
  await loadAll();
  state.ready = true;
  window.addEventListener('hashchange', route);
  route();
})();
