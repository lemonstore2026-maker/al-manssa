/* ============================================================
   كنترول مَدار — لوحة تحكم سريعة منفصلة للمدير والمعلم
   نفس Supabase Auth + RLS الخاصة بمَدار: الدخول بالإيميل وكلمة
   المرور، والصلاحيات على الخادم حسب الدور (مدير: الكل، معلم:
   مادته ومجموعاته فقط). لا حماية برمز متصفح وحده.
   ============================================================ */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const todayISO = () => {
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso);
  return isNaN(d) ? String(iso)
    : d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};
const fmtMoney = (n) => `${Number(n || 0).toLocaleString('ar-EG')} ج.م`;
const monthLabelNow = () => new Date().toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0020')) d = d.slice(2);
  if (d.startsWith('20') && d.length >= 12) return d.slice(0, 12);
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10 && d.startsWith('1')) return '20' + d;
  return d;
}
const waLink = (phone, text) => {
  const n = normalizePhone(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text || '')}` : '';
};

const cfg = window.AL_MANSSA_CONFIG || {};
const sb = (cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase)
  ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;

const ROLE_LABEL = { admin: 'مدير مَدار', teacher: 'معلم' };
const ATT_LABEL = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر', left_early: 'انصرف مبكرًا' };
const REQUEST_STATUS = { new: 'جديد', pending: 'قيد المراجعة', contacted: 'تم التواصل', accepted: 'تم القبول', rejected: 'مرفوض' };
const GRADES = ['الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي',
  'الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي'];
const GRADE_SHORT = ['أولى إعدادي','ثانية إعدادي','ثالثة إعدادي','أولى ثانوي','ثانية ثانوي','ثالثة ثانوي'];
const WEEK_DAYS = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
const PAY_METHOD = { cash: 'نقدًا', vodafone_cash: 'فودافون كاش', instapay: 'إنستاباي', bank: 'تحويل بنكي', other: 'أخرى' };

const state = {
  user: null, profile: null, teacher: null, view: 'home',
  subjects: [], branches: [], teachers: [], groups: [], students: [],
  parents: [], enrollments: [], requests: [], subscriptions: [],
  todaySessions: [], todayAttendance: [],
  attGroupId: '', attSessionId: '', attDraft: {},
  financeTab: 'overdue', search: '', reportStudentId: '', reportMonthOffset: 0,
};
const isAdmin = () => state.profile && state.profile.role === 'admin';
const subjectName = (id) => (state.subjects.find((s) => s.id === id) || {}).name_ar || '—';
const groupName = (id) => (state.groups.find((g) => g.id === id) || {}).name || '—';
const studentName = (id) => (state.students.find((s) => s.id === id) || {}).full_name || 'طالب';
const teacherName = (id) => (state.teachers.find((t) => t.id === id) || {}).full_name || '—';
const groupStudents = (gid) => state.enrollments
  .filter((e) => e.group_id === gid)
  .map((e) => state.students.find((s) => s.id === e.student_id))
  .filter(Boolean)
  .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'));
const studentGroups = (sid) => state.enrollments
  .filter((e) => e.student_id === sid)
  .map((e) => state.groups.find((g) => g.id === e.group_id)).filter(Boolean);
const subRest = (s) => Math.max(0, Number(s.amount || 0) - Number(s.paid_amount || 0));
const subOverdue = (s) => subRest(s) > 0 && s.due_date && String(s.due_date).slice(0, 10) < todayISO();
function subInfo(s) {
  if (subRest(s) <= 0) return { label: 'مدفوع ✓', cls: 'green' };
  if (subOverdue(s)) return { label: 'متأخر', cls: 'danger' };
  if (Number(s.paid_amount || 0) > 0) return { label: 'مدفوع جزئيًا', cls: 'warn' };
  return { label: 'غير مدفوع', cls: 'danger' };
}
const newRequests = () => state.requests.filter((r) => !r.status || r.status === 'new' || r.status === 'pending');
const todayAbsences = () => state.todayAttendance.filter((a) => a.status === 'absent');
const overdueSubs = () => state.subscriptions.filter(subOverdue)
  .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));

/* ---------- توست ومودال ---------- */
function toast(msg, kind) {
  const t = document.createElement('div');
  t.className = 'toast' + (kind ? ' ' + kind : '');
  t.textContent = msg;
  $('#toast-root').appendChild(t);
  setTimeout(() => t.remove(), 5200);
}
const toastOk = (m) => toast(m, 'ok');
const toastErr = (m, err) => toast(m + (err && err.message ? ' — ' + err.message : ''), 'err');
function openModal(title, bodyHTML, actionsHTML) {
  $('#modal-root').innerHTML = `
    <div class="modal-back" data-back>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <h3>${esc(title)}</h3>${bodyHTML}
        <div class="modal-actions">${actionsHTML || '<button type="button" class="btn btn-ghost" data-close>إغلاق</button>'}</div>
      </div>
    </div>`;
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));
  $('[data-back]').addEventListener('click', (e) => { if (e.target.dataset.back !== undefined) closeModal(); });
}
function closeModal() { $('#modal-root').innerHTML = ''; }
function confirmModal(title, text, okLabel, onOk) {
  openModal(title, `<p>${esc(text)}</p>`,
    `<button type="button" class="btn btn-coral" id="cf-ok">${esc(okLabel)}</button>
     <button type="button" class="btn btn-ghost" data-close>إلغاء</button>`);
  $('#cf-ok').addEventListener('click', async () => {
    const b = $('#cf-ok'); b.disabled = true;
    try { await onOk(); closeModal(); }
    catch (err) { toastErr('تعذّر التنفيذ', err); b.disabled = false; }
  });
}
const emptyHTML = (title, sub) => `<div class="empty"><b>${esc(title)}</b><span>${esc(sub || '')}</span></div>`;
const loadingHTML = (t) => `<div class="loading-box"><div class="spinner"></div><span>${esc(t || 'جارٍ التحميل…')}</span></div>`;

/* ---------- بيانات ---------- */
async function q(table, build) {
  let query = sb.from(table).select('*');
  if (build) query = build(query);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
async function insertRow(table, payload) {
  const { data, error } = await sb.from(table).insert(payload).select().single();
  if (error) throw error;
  return data;
}
async function updateRow(table, id, payload) {
  const { data, error } = await sb.from(table).update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

async function loadAll() {
  const today = todayISO();
  const [subjects, branches, teachers, groups, students, parents,
    enrollments, requests, subscriptions, todaySessions] = await Promise.all([
    q('subjects', (x) => x.order('name_ar')),
    q('branches', (x) => x.order('name_ar')).catch(() => []),
    q('teachers', (x) => x.order('full_name')).catch(() => []),
    q('groups', (x) => x.order('name')),
    q('students', (x) => x.order('full_name')),
    q('parents', (x) => x.order('full_name')).catch(() => []),
    q('group_students').catch(() => []),
    q('registration_requests', (x) => x.order('created_at', { ascending: false })).catch(() => []),
    q('subscriptions', (x) => x.order('created_at', { ascending: false })).catch(() => []),
    q('sessions', (x) => x.eq('session_date', today)).catch(() => []),
  ]);
  Object.assign(state, {
    subjects, branches, teachers, groups, students, parents,
    enrollments, requests, subscriptions, todaySessions,
  });
  /* نطاق المعلم: مجموعاته ومجموعات مادته فقط (وRLS يفرضه على الخادم) */
  if (!isAdmin() && state.teacher) {
    const t = state.teacher;
    state.groups = groups.filter((g) => g.teacher_id === t.id || g.subject_id === t.subject_id);
    const gids = new Set(state.groups.map((g) => g.id));
    state.enrollments = enrollments.filter((e) => gids.has(e.group_id));
    const sids = new Set(state.enrollments.map((e) => e.student_id));
    state.students = students.filter((s) => sids.has(s.id));
    state.subscriptions = subscriptions.filter((s) => s.group_id && gids.has(s.group_id));
    state.todaySessions = todaySessions.filter((s) => gids.has(s.group_id));
  }
  state.todayAttendance = state.todaySessions.length
    ? await q('attendance', (x) => x.in('session_id', state.todaySessions.map((s) => s.id))).catch(() => [])
    : [];
}

/* ---------- دخول وخروج ---------- */
function renderLogin(errMsg) {
  $('#control-app').innerHTML = `
  <div class="login-wrap"><div class="login-card">
    <img class="logo" src="assets/logo/logo-primary-stacked.svg" alt="مَدار | MADAR" />
    <h1>كنترول مَدار</h1>
    <p class="muted">لوحة تحكم سريعة للمدير والمعلم — طلبات وحضور وتقارير وماليات من غير دخول المنصة نفسها.</p>
    <form id="login-form">
      <div class="field"><label for="li-email">البريد الإلكتروني</label>
        <input id="li-email" type="email" required autocomplete="username" dir="ltr" placeholder="name@example.com"></div>
      <div class="field"><label for="li-pass">كلمة المرور</label>
        <input id="li-pass" type="password" required autocomplete="current-password" dir="ltr"></div>
      <p class="err" id="li-err">${esc(errMsg || '')}</p>
      <button class="btn btn-coral btn-block btn-lg" id="li-btn" type="submit">دخول الكنترول</button>
    </form>
    <p class="hint mt">الدخول بحساب مدير مَدار أو معلم مفعَّل فقط، والصلاحيات محمية على الخادم حسب الدور.
    <br><a href="/">العودة إلى مَدار الرئيسية</a> · <a href="/links">كل روابط مَدار</a></p>
  </div></div>`;
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#li-btn'); btn.disabled = true; btn.textContent = 'جارٍ الدخول…';
    const { data, error } = await sb.auth.signInWithPassword({
      email: $('#li-email').value.trim(), password: $('#li-pass').value,
    });
    if (error) {
      $('#li-err').textContent = 'تعذّر تسجيل الدخول — تأكد من البريد وكلمة المرور.';
      btn.disabled = false; btn.textContent = 'دخول الكنترول';
      return;
    }
    await enterControl(data.user);
  });
}

async function enterControl(user) {
  state.user = user;
  $('#control-app').innerHTML = `<div class="boot">
    <img class="boot-logo" src="assets/logo/logo-white.svg" alt="مَدار" />
    <div class="spinner"></div><p>جارٍ تجهيز الكنترول…</p></div>`;
  try {
    const { data: profile, error } = await sb.from('profiles')
      .select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (!profile || !['admin', 'teacher'].includes(profile.role)) {
      await sb.auth.signOut().catch(() => {});
      state.user = null; state.profile = null;
      renderLogin('هذا الحساب ليس حساب مدير أو معلم في مَدار — الكنترول للإدارة والمعلمين فقط.');
      return;
    }
    state.profile = profile;
    if (profile.role === 'teacher') {
      const rows = await q('teachers', (x) => x.eq('profile_id', profile.id)).catch(() => []);
      state.teacher = rows[0] || null;
      if (!state.teacher) {
        renderShell();
        $('#view-root').innerHTML = emptyHTML('حسابك غير مرتبط بسجل معلم بعد',
          'تواصل مع مدير مَدار ليربط حسابك بسجل المعلم ومادتك ومجموعاتك، ثم ادخل الكنترول.');
        return;
      }
    }
    await loadAll();
    renderShell();
    await renderView();
  } catch (err) {
    renderLogin('تعذّر تحميل بيانات حسابك — تحقق من الاتصال وحاول مرة أخرى.');
    toastErr('تعذّر الدخول', err);
  }
}

async function logout() {
  try { await sb.auth.signOut(); } catch (e) { /* نكمل */ }
  state.user = null; state.profile = null; state.teacher = null;
  renderLogin('');
  toastOk('تم تسجيل الخروج من الكنترول');
}

/* ---------- هيكل وتنقل ---------- */
const NAV = [
  ['home', '🏠', 'الرئيسية'],
  ['requests', '📝', 'الطلبات'],
  ['students', '👥', 'المتابعة'],
  ['attendance', '✅', 'الحضور'],
  ['reports', '💬', 'التقارير'],
  ['finance', '💳', 'الماليات'],
];
function renderShell() {
  const p = state.profile;
  $('#control-app').innerHTML = `
  <header class="topbar"><div class="topbar-in">
    <a class="brand" href="#" id="brand-home">
      <img src="assets/logo/logo-horizontal.svg" alt="مَدار | MADAR" />
      <span>كنترول مَدار</span></a>
    <div class="who"><b>${esc(p.full_name || state.user.email || '')}</b>
      <span>${esc(ROLE_LABEL[p.role] || p.role)}${state.teacher ? ' — ' + esc(subjectName(state.teacher.subject_id)) : ''}</span></div>
    <button type="button" class="btn btn-sm" id="refresh-btn" aria-label="تحديث البيانات">↻ تحديث</button>
    <button type="button" class="btn btn-sm btn-coral" id="logout-btn">خروج</button>
  </div></header>
  <main class="main" id="view-root">${loadingHTML()}</main>
  <nav class="bottomnav" aria-label="أقسام كنترول مَدار"><div class="bottomnav-in">
    ${NAV.map(([key, ico, label]) => `
      <button type="button" class="bnav${state.view === key ? ' active' : ''}" data-view="${key}"
        ${state.view === key ? 'aria-current="page"' : ''}>
        <span class="ico">${ico}</span>${label}
        ${key === 'requests' && newRequests().length ? `<span class="count">${newRequests().length}</span>` : ''}
      </button>`).join('')}
  </div></nav>`;
  $('#logout-btn').addEventListener('click', logout);
  $('#brand-home').addEventListener('click', (e) => { e.preventDefault(); go('home'); });
  $('#refresh-btn').addEventListener('click', async () => {
    toast('جارٍ تحديث البيانات…');
    await loadAll(); renderShell(); await renderView();
    toastOk('تم التحديث');
  });
  $$('.bnav').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));
}
async function go(view) {
  state.view = view;
  renderShell();
  await renderView();
  window.scrollTo({ top: 0 });
}
async function renderView() {
  const root = $('#view-root');
  if (!root) return;
  root.innerHTML = loadingHTML();
  try {
    if (state.view === 'requests') return viewRequests(root);
    if (state.view === 'students') return viewStudents(root);
    if (state.view === 'attendance') return await viewAttendance(root);
    if (state.view === 'reports') return viewReports(root);
    if (state.view === 'finance') return viewFinance(root);
    return viewHome(root);
  } catch (err) {
    root.innerHTML = emptyHTML('تعذّر تحميل هذا القسم', 'تحقق من الاتصال ثم اضغط «تحديث».');
    toastErr('تعذّر تحميل البيانات', err);
  }
}
const viewHead = (title, sub) => `<div class="view-head"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;

/* ---------- الرئيسية: اختصارات سريعة ---------- */
function viewHome(root) {
  const overdue = overdueSubs();
  const overdueSum = overdue.reduce((a, s) => a + subRest(s), 0);
  root.innerHTML = `
    ${viewHead('كنترول مَدار — تحكم سريع',
      `${isAdmin() ? 'مدير مَدار: كل الطلبات والمجموعات والماليات.' : 'معلم ' + subjectName(state.teacher.subject_id) + ': طلبات مادتك ومجموعاتك فقط.'} ${fmtDate(todayISO())}`)}
    <div class="stats">
      <button type="button" class="stat${newRequests().length ? ' alert' : ''}" data-go="requests">
        <b>${newRequests().length}</b><span>طلب تسجيل جديد</span></button>
      <button type="button" class="stat" data-go="students">
        <b>${state.students.filter((s) => s.is_active !== false).length}</b><span>طالب${isAdmin() ? '' : ' في مجموعاتك'}</span></button>
      <button type="button" class="stat${todayAbsences().length ? ' alert' : ''}" data-go="attendance">
        <b>${todayAbsences().length}</b><span>غياب اليوم</span></button>
      <button type="button" class="stat${overdue.length ? ' alert' : ''}" data-go="finance">
        <b>${overdue.length}</b><span>اشتراك متأخر (${fmtMoney(overdueSum)})</span></button>
    </div>
    <div class="shortcuts">
      <button type="button" class="shortcut" data-go="requests"><span class="ico">📝</span>
        <b>طلبات التسجيل</b><span>اعتماد أو رفض أو تواصل واتساب</span></button>
      <button type="button" class="shortcut" data-go="attendance"><span class="ico">✅</span>
        <b>حضور وغياب اليوم</b><span>سجّل حصة اليوم ورسائل الغياب</span></button>
      <button type="button" class="shortcut" data-go="students"><span class="ico">👥</span>
        <b>متابعة الطلاب والمجموعات</b><span>بحث سريع وربط الطالب بمجموعة</span></button>
      <button type="button" class="shortcut" data-go="reports"><span class="ico">💬</span>
        <b>تقرير ولي الأمر</b><span>نص جاهز للتحرير والإرسال بيدك</span></button>
      <button type="button" class="shortcut" data-go="finance"><span class="ico">💳</span>
        <b>الماليات والمتأخرات</b><span>تسجيل دفعة وتذكير واتساب</span></button>
      <a class="shortcut" href="/" style="text-decoration:none"><span class="ico">🏠</span>
        <b>فتح مَدار الرئيسية</b><span>المنصة العامة وكل أقسامها</span></a>
    </div>
    ${todayAbsences().length ? `<div class="panel mt"><h3>غياب اليوم</h3>
      <div class="list">${todayAbsences().map((a) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(studentName(a.student_id))}</div>
          <div class="item-meta"><span>${esc(groupName((state.todaySessions.find((s) => s.id === a.session_id) || {}).group_id))}</span></div>
        </div><div class="item-actions">
          <button type="button" class="btn btn-wa btn-sm" data-absent-wa="${esc(a.student_id)}">رسالة غياب واتساب</button>
        </div></div>`).join('')}</div></div>` : ''}`;
  $$('[data-go]', root).forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  $$('[data-absent-wa]', root).forEach((b) => b.addEventListener('click', () => absenceWhatsApp(b.dataset.absentWa)));
}

/* ---------- طلبات التسجيل ---------- */
function viewRequests(root) {
  const list = state.requests;
  root.innerHTML = `
    ${viewHead('طلبات التسجيل', isAdmin() ? 'كل طلبات التسجيل — الاعتماد ينشئ الطالب وولي أمره ويربطهما فورًا.'
      : 'طلبات مادتك فقط — الاعتماد ينشئ الطالب وولي أمره ويربطهما فورًا.')}
    ${list.length ? `<div class="list">${list.map((r) => {
      const st = r.status || 'new';
      const cls = st === 'accepted' ? 'green' : st === 'rejected' ? 'danger' : 'warn';
      const open = st !== 'accepted' && st !== 'rejected';
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(r.student_name)} <span class="chip ${cls}">${esc(REQUEST_STATUS[st] || st)}</span></div>
        <div class="item-meta">
          <span>${esc(r.subject_name || subjectName(r.subject_id))}</span>
          ${r.stage_label ? `<span>${esc(r.stage_label)}</span>` : ''}
          ${r.grade_label ? `<span>${esc(r.grade_label)}</span>` : ''}
          <span>ولي الأمر: ${esc(r.parent_name || '—')}</span>
          <span dir="ltr">${esc(r.phone || '')}</span>
          ${r.note ? `<span>${esc(r.note)}</span>` : ''}
        </div></div>
        <div class="item-actions">
          ${open ? `<button type="button" class="btn btn-coral btn-sm" data-accept="${esc(r.id)}">قبول وتسجيل طالب</button>
          <button type="button" class="btn btn-outline btn-sm" data-contacted="${esc(r.id)}">تم التواصل</button>
          <button type="button" class="btn btn-ghost btn-sm" data-reject="${esc(r.id)}" style="color:var(--danger)">رفض</button>` : ''}
          <a class="btn btn-wa btn-sm" target="_blank" rel="noopener"
             href="${esc(waLink(r.phone, `السلام عليكم، معكم إدارة «مَدار» بخصوص طلب تسجيل الطالب ${r.student_name} في ${r.subject_name || ''}.`))}">واتساب ولي الأمر</a>
        </div></div>`;
    }).join('')}</div>`
    : emptyHTML('لا توجد طلبات تسجيل', 'طلبات التسجيل الجديدة ستظهر هنا فور وصولها.')}`;
  $$('[data-accept]', root).forEach((b) => b.addEventListener('click', () => {
    const r = state.requests.find((x) => String(x.id) === b.dataset.accept);
    confirmModal('قبول وتسجيل طالب',
      `سيُنشأ سجل للطالب «${r.student_name}» وولي أمره ويُربطان، ويُعلَّم الطلب مقبولًا.`,
      'قبول وتسجيل', async () => {
        const { error } = await sb.rpc('accept_registration_request', { p_request_id: r.id });
        if (error) throw error;
        toastOk(`تم تسجيل الطالب «${r.student_name}» ★`);
        await loadAll(); renderShell(); await renderView();
      });
  }));
  const setStatus = (id, status, msg) => async () => {
    await updateRow('registration_requests', id, { status });
    toastOk(msg);
    await loadAll(); renderShell(); await renderView();
  };
  $$('[data-contacted]', root).forEach((b) => b.addEventListener('click',
    () => setStatus(b.dataset.contacted, 'contacted', 'تم تعليم الطلب: تم التواصل')().catch((e) => toastErr('تعذّر التحديث', e))));
  $$('[data-reject]', root).forEach((b) => b.addEventListener('click', () => {
    const r = state.requests.find((x) => String(x.id) === b.dataset.reject);
    confirmModal('رفض الطلب', `رفض طلب تسجيل «${r.student_name}»؟`, 'رفض الطلب',
      setStatus(r.id, 'rejected', 'تم رفض الطلب'));
  }));
}

/* ---------- المتابعة: طلاب ومجموعات ---------- */
function viewStudents(root) {
  const qText = state.search.trim();
  const students = state.students.filter((s) => !qText ||
    s.full_name.includes(qText) || (s.code || '').includes(qText) ||
    (s.phone || '').includes(qText));
  root.innerHTML = `
    ${viewHead('المتابعة — الطلاب والمجموعات',
      `${state.groups.length} مجموعة · ${state.students.length} طالب${isAdmin() ? '' : ' في نطاقك'}`)}
    <div class="toolbar"><div class="field">
      <input id="stu-search" type="search" placeholder="ابحث باسم الطالب أو الكود أو الهاتف…" value="${esc(state.search)}">
    </div></div>
    <div class="panel"><div class="panel-head"><h3>المجموعات (${state.groups.length})</h3>${createGroupBtnHTML()}</div>
      ${state.groups.length ? `<div class="list">${state.groups.map((g) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(g.name)} <span class="chip gold">${esc(subjectName(g.subject_id))}</span></div>
          <div class="item-meta">
            ${g.grade_label ? `<span>${esc(g.grade_label)}</span>` : ''}
            ${g.schedule_text ? `<span>${esc(g.schedule_text)}</span>` : ''}
            ${isAdmin() ? `<span>المعلم: ${esc(teacherName(g.teacher_id))}</span>` : ''}
            <span class="chip green">${groupStudents(g.id).length} طالب</span>
            <span class="chip ${g.monthly_fee != null ? 'gold' : 'warn'}">${g.monthly_fee != null
              ? 'الاشتراك الشهري: ' + fmtMoney(g.monthly_fee) : 'سعر الاشتراك غير محدد'}</span>
          </div></div>
          <div class="item-actions">
            <button type="button" class="btn btn-sm" data-att-group="${esc(g.id)}">حضور اليوم</button>
            <button type="button" class="btn btn-outline btn-sm" data-fin-group="${esc(g.id)}">اشتراكاتها</button>
          </div></div>`).join('')}</div>`
      : emptyHTML('لا توجد مجموعات بعد', 'اضغط «إنشاء مجموعة» بالأعلى لإنشاء أول مجموعة من الكنترول نفسه.')}
    </div>
    <h3 style="margin:.6rem 0">الطلاب (${students.length})</h3>
    ${students.length ? `<div class="list">${students.map((s) => {
      const gs = studentGroups(s.id);
      const subs = state.subscriptions.filter((x) => x.student_id === s.id);
      const rest = subs.reduce((a, x) => a + subRest(x), 0);
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(s.full_name)}${s.code ? ` <span class="muted small">(${esc(s.code)})</span>` : ''}</div>
        <div class="item-meta">
          ${s.grade_label ? `<span>${esc(s.grade_label)}</span>` : ''}
          <span>${gs.length ? gs.map((g) => esc(g.name)).join('، ') : 'غير مسجل في مجموعة'}</span>
          ${rest > 0 ? `<span class="chip danger">متبقي اشتراكات: ${fmtMoney(rest)}</span>` : '<span class="chip green">لا متبقيات</span>'}
        </div></div>
        <div class="item-actions">
          <button type="button" class="btn btn-wa btn-sm" data-report="${esc(s.id)}">تقرير واتساب</button>
          <button type="button" class="btn btn-outline btn-sm" data-assign="${esc(s.id)}">تسجيل في مجموعة</button>
        </div></div>`;
    }).join('')}</div>`
    : emptyHTML('لا يوجد طلاب مطابقون', 'جرّب بحثًا آخر، أو اعتمد طلب تسجيل من قسم الطلبات.')}`;
  const search = $('#stu-search');
  search.addEventListener('input', () => {
    state.search = search.value;
    const pos = search.selectionStart;
    viewStudents(root);
    const again = $('#stu-search');
    again.focus(); again.setSelectionRange(pos, pos);
  });
  wireCreateGroup(root);
  $$('[data-att-group]', root).forEach((b) => b.addEventListener('click', () => {
    state.attGroupId = b.dataset.attGroup; state.attSessionId = ''; state.attDraft = {};
    go('attendance');
  }));
  $$('[data-fin-group]', root).forEach((b) => b.addEventListener('click', () => {
    state.financeTab = 'group:' + b.dataset.finGroup; go('finance');
  }));
  $$('[data-report]', root).forEach((b) => b.addEventListener('click', () => {
    state.reportStudentId = b.dataset.report; go('reports');
  }));
  $$('[data-assign]', root).forEach((b) => b.addEventListener('click', () => assignGroupModal(b.dataset.assign)));
}

/* ---------- إنشاء مجموعة من الكنترول ---------- */
function createGroupModal(prefill) {
  prefill = prefill || {};
  const teacher = !isAdmin() ? state.teacher : null;
  const subjectOpts = state.subjects.map((s) =>
    `<option value="${esc(s.id)}"${String(s.id)===String(prefill.subject_id||(teacher&&teacher.subject_id)||'')?' selected':''}>${esc(s.name_ar)}</option>`).join('');
  const teacherOpts = '<option value="">— اختر المعلم —</option>' + state.teachers.map((t) =>
    `<option value="${esc(t.id)}"${String(t.id)===String(prefill.teacher_id||'')?' selected':''}>${esc(t.full_name)} (${esc(subjectName(t.subject_id))})</option>`).join('');
  openModal('إنشاء مجموعة جديدة', `
    <div class="field"><label for="cg-name">اسم المجموعة *</label>
      <input id="cg-name" value="${esc(prefill.name||'')}" placeholder="مثال: مجموعة 1 — أولى إعدادي"></div>
    <div class="field"><label for="cg-subject">المادة</label>
      <select id="cg-subject" ${teacher?'disabled':''}>${subjectOpts}</select>
      ${teacher?'<div class="hint">مادتك ثابتة من سجل المعلم.</div>':''}</div>
    <div class="field"><label for="cg-grade">الصف الدراسي</label>
      <select id="cg-grade"><option value="">— اختر الصف —</option>
      ${GRADES.map((g)=>`<option value="${esc(g)}"${g===prefill.grade_label?' selected':''}>${esc(g)}</option>`).join('')}</select></div>
    ${isAdmin()?`<div class="field"><label for="cg-teacher">المعلم</label>
      <select id="cg-teacher">${teacherOpts}</select></div>`:''}
    <div class="field"><label>أيام الحصص</label>
      <div class="day-checks">${WEEK_DAYS.map((d)=>
        `<label><input type="checkbox" data-cg-day="${esc(d)}"> ${esc(d)}</label>`).join('')}</div></div>
    <div class="field"><label for="cg-time">وقت الحصة</label>
      <input id="cg-time" type="time"></div>
    <div class="field"><label for="cg-schedule">مواعيد / ملاحظة إضافية (اختياري)</label>
      <input id="cg-schedule" placeholder="مثال: في مقر الأكاديمية"></div>
    <div class="field"><label for="cg-fee">💳 سعر الاشتراك الشهري (ج.م) — اختياري</label>
      <input id="cg-fee" type="number" min="0" step="0.01" placeholder="اتركه فارغًا إن لم يُحدد بعد">
      <div class="hint">لا يوجد سعر افتراضي؛ الفارغ يعني «غير محدد بعد».</div></div>
    <p class="err" id="cg-err"></p>`,
    `<button type="button" class="btn btn-coral btn-lg" id="cg-ok">إنشاء المجموعة</button>
     <button type="button" class="btn btn-ghost" data-close>إلغاء</button>`);
  $('#cg-ok').addEventListener('click', async () => {
    const btn = $('#cg-ok');
    const name = $('#cg-name').value.trim();
    if (!name) { $('#cg-err').textContent = 'اكتب اسم المجموعة أولًا.'; $('#cg-name').focus(); return; }
    const days = $$('#modal-root [data-cg-day]').filter((c)=>c.checked).map((c)=>c.dataset.cgDay);
    let time = '';
    const tv = $('#cg-time').value;
    if (tv) { const [h,m]=tv.split(':').map(Number);
      time = `${((h+11)%12)+1}${m?':'+String(m).padStart(2,'0'):''} ${h>=12?'مساءً':'صباحًا'}`; }
    const schedule = [days.join(' وال'), time, $('#cg-schedule').value.trim()].filter(Boolean).join(' — ') || null;
    const feeRaw = $('#cg-fee').value;
    const payload = {
      name,
      subject_id: teacher ? teacher.subject_id : ($('#cg-subject').value || null),
      grade_label: $('#cg-grade').value || null,
      teacher_id: teacher ? teacher.id : (($('#cg-teacher')||{}).value || null),
      schedule_text: schedule, is_active: true,
    };
    if (feeRaw !== '') payload.monthly_fee = Number(feeRaw);
    btn.disabled = true; btn.textContent = 'جارٍ الإنشاء…';
    try {
      const created = await insertRow('groups', payload);
      toastOk(`تم إنشاء مجموعة «${created.name}» ★ سجّل طلابها من المتابعة.`);
      closeModal(); await loadAll(); renderShell(); await renderView();
    } catch (err) {
      /* لو عمود السعر غير موجود بعد، أعد المحاولة بدونه ووضّح */
      if (payload.monthly_fee != null && /monthly_fee|column|schema/i.test(err.message||'')) {
        try { delete payload.monthly_fee;
          const created = await insertRow('groups', payload);
          toastOk(`تم إنشاء «${created.name}» — ملحوظة: سعر الاشتراك لم يُحفظ لأن عموده غير مفعّل بعد.`);
          closeModal(); await loadAll(); renderShell(); await renderView(); return;
        } catch (e2) { err = e2; }
      }
      $('#cg-err').textContent = 'تعذّر إنشاء المجموعة — ' + (err.message||'تحقق من الصلاحيات والاتصال.');
      btn.disabled = false; btn.textContent = 'إنشاء المجموعة';
    }
  });
}
const createGroupBtnHTML = (label) =>
  `<button type="button" class="btn btn-coral" data-create-group>${esc(label||'➕ إنشاء مجموعة')}</button>`;
function wireCreateGroup(root) {
  $$('[data-create-group]', root).forEach((b)=>b.addEventListener('click', ()=>createGroupModal()));
  $$('[data-create-group-demo]', root).forEach((b)=>b.addEventListener('click', ()=>{
    const i = Number(b.dataset.createGroupDemo);
    createGroupModal({ name: `مجموعة 1 — ${GRADE_SHORT[i]}`, grade_label: GRADES[i] });
  }));
}

function assignGroupModal(studentId) {
  const s = state.students.find((x) => String(x.id) === String(studentId));
  const mine = new Set(studentGroups(studentId).map((g) => g.id));
  const options = state.groups.filter((g) => !mine.has(g.id));
  openModal(`تسجيل ${s.full_name} في مجموعة`, options.length ? `
    <div class="field"><label for="as-group">المجموعة</label>
      <select id="as-group">${options.map((g) =>
        `<option value="${esc(g.id)}">${esc(g.name)} — ${esc(subjectName(g.subject_id))}${g.schedule_text ? ' · ' + esc(g.schedule_text) : ''}</option>`).join('')}
      </select></div>` : '<p class="muted">الطالب مسجل في كل المجموعات المتاحة لك.</p>',
    options.length
      ? '<button type="button" class="btn btn-coral" id="as-ok">تسجيل في المجموعة</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>'
      : '<button type="button" class="btn btn-ghost" data-close>إغلاق</button>');
  const ok = $('#as-ok');
  if (ok) ok.addEventListener('click', async () => {
    ok.disabled = true;
    try {
      await insertRow('group_students', { group_id: $('#as-group').value, student_id: studentId });
      toastOk(`تم تسجيل ${s.full_name} في المجموعة ★`);
      closeModal(); await loadAll(); renderShell(); await renderView();
    } catch (err) { toastErr('تعذّر التسجيل في المجموعة', err); ok.disabled = false; }
  });
}

/* ---------- الحضور والغياب ---------- */
async function viewAttendance(root) {
  if (!state.groups.length) {
    root.innerHTML = viewHead('الحضور والغياب') +
      emptyHTML('لا توجد مجموعات بعد', 'أنشئ أول مجموعة من هنا ثم أسند طلابها وسجّل الحضور.') +
      `<div class="center-actions">${createGroupBtnHTML('➕ إنشاء أول مجموعة')}</div>`;
    wireCreateGroup(root);
    return;
  }
  if (!state.groups.some((g) => String(g.id) === String(state.attGroupId))) {
    state.attGroupId = state.groups[0].id;
  }
  const group = state.groups.find((g) => String(g.id) === String(state.attGroupId));
  const sessions = await q('sessions', (x) => x.eq('group_id', group.id)
    .order('session_date', { ascending: false }).limit(14)).catch(() => []);
  const today = todayISO();
  let session = sessions.find((s) => String(s.id) === String(state.attSessionId))
    || sessions.find((s) => String(s.session_date).slice(0, 10) === today)
    || sessions[0] || null;
  if (session) state.attSessionId = session.id;
  const members = groupStudents(group.id);
  const existing = session
    ? await q('attendance', (x) => x.eq('session_id', session.id)).catch(() => []) : [];
  const statusOf = (sid) => state.attDraft[sid]
    || (existing.find((a) => String(a.student_id) === String(sid)) || {}).status || 'present';
  root.innerHTML = `
    ${viewHead('الحضور والغياب', 'اختر المجموعة والحصة، حدّد حالة كل طالب، ثم احفظ. عند حفظ «غائب» تظهر رسالة واتساب جاهزة لولي الأمر.')}
    <div class="toolbar">
      <div class="field"><label for="att-group">المجموعة</label>
        <select id="att-group">${state.groups.map((g) =>
          `<option value="${esc(g.id)}"${g.id === group.id ? ' selected' : ''}>${esc(g.name)} — ${esc(subjectName(g.subject_id))}</option>`).join('')}
        </select></div>
      <div class="field"><label for="att-session">الحصة</label>
        <select id="att-session">${sessions.length ? sessions.map((s) =>
          `<option value="${esc(s.id)}"${session && s.id === session.id ? ' selected' : ''}>${esc(fmtDate(s.session_date))}${s.title ? ' — ' + esc(s.title) : ''}</option>`).join('')
          : '<option value="">لا توجد حصص بعد</option>'}</select></div>
      <button type="button" class="btn btn-coral" id="new-session">+ حصة اليوم</button>
    </div>
    ${!session
      ? emptyHTML('لا توجد حصة لهذه المجموعة بعد', 'اضغط «+ حصة اليوم» لتبدأ تسجيل الحضور.')
      : !members.length
        ? emptyHTML('لا يوجد طلاب في هذه المجموعة', 'سجّل الطلاب في المجموعة من قسم «المتابعة» ثم عد هنا.')
        : `<div class="panel"><h3>حصة ${esc(fmtDate(session.session_date))}${session.title ? ' — ' + esc(session.title) : ''}</h3>
            <div class="list" id="att-list">${members.map((s) => {
              const st = statusOf(s.id);
              return `<div class="att-row" data-att-row="${esc(s.id)}">
                <span class="att-name">${esc(s.full_name)}</span>
                <span class="seg" role="group" aria-label="حالة حضور ${esc(s.full_name)}">
                  ${Object.keys(ATT_LABEL).map((k) =>
                    `<button type="button" data-att-set="${k}" class="${st === k ? 'on-' + k : ''}"
                      aria-pressed="${st === k}">${ATT_LABEL[k]}</button>`).join('')}
                </span></div>`;
            }).join('')}</div>
            <button type="button" class="btn btn-lg btn-block mt" id="save-att">حفظ الحضور</button>
            <div id="att-result" class="mt"></div>
          </div>`}
    <div class="panel"><h3>غياب اليوم (${todayAbsences().length})</h3>
      ${todayAbsences().length ? `<div class="list">${todayAbsences().map((a) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(studentName(a.student_id))}</div>
          <div class="item-meta"><span>${esc(groupName((state.todaySessions.find((s) => s.id === a.session_id) || {}).group_id))}</span></div>
        </div><div class="item-actions">
          <button type="button" class="btn btn-wa btn-sm" data-absent-wa="${esc(a.student_id)}">رسالة غياب واتساب</button>
        </div></div>`).join('')}</div>`
      : '<p class="muted">لا يوجد غياب مسجل اليوم حتى الآن.</p>'}
    </div>`;
  $('#att-group').addEventListener('change', (e) => {
    state.attGroupId = e.target.value; state.attSessionId = ''; state.attDraft = {};
    renderView();
  });
  const sessSel = $('#att-session');
  if (sessSel) sessSel.addEventListener('change', (e) => {
    state.attSessionId = e.target.value; state.attDraft = {}; renderView();
  });
  $('#new-session').addEventListener('click', async () => {
    try {
      const created = await insertRow('sessions', { group_id: group.id, session_date: today, title: null });
      state.attSessionId = created.id; state.attDraft = {};
      toastOk('تم إنشاء حصة اليوم — سجّل الحضور الآن');
      await loadAll(); renderShell(); await renderView();
    } catch (err) { toastErr('تعذّر إنشاء الحصة', err); }
  });
  $$('#att-list [data-att-row]').forEach((row) => {
    $$('[data-att-set]', row).forEach((b) => b.addEventListener('click', () => {
      state.attDraft[row.dataset.attRow] = b.dataset.attSet;
      $$('[data-att-set]', row).forEach((x) => {
        x.className = x === b ? 'on-' + b.dataset.attSet : '';
        x.setAttribute('aria-pressed', String(x === b));
      });
    }));
  });
  $$('[data-absent-wa]', root).forEach((b) => b.addEventListener('click',
    () => absenceWhatsApp(b.dataset.absentWa)));
  const saveBtn = $('#save-att');
  if (saveBtn) saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true; saveBtn.textContent = 'جارٍ حفظ الحضور…';
    const absent = [];
    try {
      for (const s of members) {
        const status = statusOf(s.id);
        const { error } = await sb.from('attendance').upsert(
          { session_id: session.id, student_id: s.id, status },
          { onConflict: 'session_id,student_id' });
        if (error) throw error;
        if (status === 'absent') absent.push(s);
      }
      let notified = 0;
      for (const s of absent) {
        const parents = await studentParents(s.id);
        for (const parent of parents) {
          try {
            await insertRow('notifications', {
              parent_id: parent.id, student_id: s.id,
              title: `غياب ${s.full_name}`,
              body: `كان الطالب ${s.full_name} غائبًا عن حصة ${group.name} بتاريخ ${fmtDate(session.session_date)}. نرجو إفادتنا بسبب الغياب.`,
              is_read: false,
            });
            notified += 1;
          } catch (e) { /* إشعار المنصة إضافي؛ رسالة الواتساب هي الأساس */ }
        }
      }
      toastOk(`تم حفظ الحضور ★${absent.length
        ? ` الغائبون: ${absent.length}${notified ? `، و${notified} إشعار داخل مَدار` : ''}.` : ''}`);
      state.attDraft = {};
      await loadAll(); renderShell();
      if (absent.length) {
        await renderView();
        const result = $('#att-result');
        if (result) {
          result.innerHTML = `<div class="panel" style="margin:0">
            <h3>رسائل غياب واتساب جاهزة</h3>
            <p class="muted small">افتح كل رسالة وراجعها ثم اضغط «إرسال» بنفسك في واتساب — لا يُرسل شيء تلقائيًا.</p>
            <div class="list">${absent.map((s) => `
              <div class="item-card"><div class="item-main"><div class="item-title">${esc(s.full_name)}</div></div>
              <div class="item-actions"><button type="button" class="btn btn-wa btn-sm"
                data-absent-now="${esc(s.id)}">رسالة غياب واتساب</button></div></div>`).join('')}
            </div></div>`;
          $$('[data-absent-now]', result).forEach((b) => b.addEventListener('click',
            () => absenceWhatsApp(b.dataset.absentNow)));
        }
      } else {
        await renderView();
      }
    } catch (err) {
      toastErr('تعذّر حفظ الحضور', err);
      saveBtn.disabled = false; saveBtn.textContent = 'حفظ الحضور';
    }
  });
}

async function studentParents(studentId) {
  const links = await q('student_parents', (x) => x.eq('student_id', studentId)).catch(() => []);
  if (!links.length) return [];
  const ids = links.map((l) => l.parent_id);
  let parents = state.parents.filter((p) => ids.includes(p.id));
  if (parents.length < ids.length) {
    parents = await q('parents', (x) => x.in('id', ids)).catch(() => parents);
  }
  return parents;
}
async function absenceWhatsApp(studentId) {
  const s = state.students.find((x) => String(x.id) === String(studentId));
  if (!s) return;
  const parents = await studentParents(s.id);
  const phone = (parents[0] && parents[0].phone) || s.phone || '';
  const text = `السلام عليكم، معكم إدارة «مَدار».\n` +
    `نفيدكم بأن الطالب ${s.full_name} كان غائبًا عن حصة اليوم ${fmtDate(todayISO())}.\n` +
    `نرجو إفادتنا بسبب الغياب، وشكرًا لتعاونكم.`;
  openWhatsAppModal(`رسالة غياب — ${s.full_name}`, phone, text);
}
function openWhatsAppModal(title, phone, text) {
  openModal(title, `
    <div class="field"><label for="wa-phone">رقم ولي الأمر (واتساب)</label>
      <input id="wa-phone" type="tel" value="${esc(phone || '')}" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label for="wa-text">نص الرسالة (قابل للتحرير قبل الإرسال)</label>
      <textarea id="wa-text" style="min-height:190px">${esc(text || '')}</textarea></div>
    <p class="muted small">لن يُرسل أي شيء تلقائيًا — اضغط الزر لفتح واتساب ثم اضغط «إرسال» بنفسك.</p>`,
    `<a class="btn btn-wa" id="wa-send" target="_blank" rel="noopener" href="#">فتح واتساب وإرسال</a>
     <button type="button" class="btn btn-ghost" data-close>إغلاق</button>`);
  const sync = () => {
    const link = waLink($('#wa-phone').value, $('#wa-text').value);
    const a = $('#wa-send');
    a.href = link || '#';
    a.style.opacity = link ? '1' : '.5';
    a.style.pointerEvents = link ? 'auto' : 'none';
  };
  $('#wa-phone').addEventListener('input', sync);
  $('#wa-text').addEventListener('input', sync);
  sync();
}

/* ---------- تقرير ولي الأمر ---------- */
async function reportData(student) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth() + state.reportMonthOffset, 1);
  const y = base.getFullYear(), m = base.getMonth();
  const firstISO = `${y}-${String(m+1).padStart(2,'0')}-01`;
  const lastDay = new Date(y, m+1, 0).getDate();
  const lastISO = `${y}-${String(m+1).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`;
  const gs = studentGroups(student.id);
  let sessions = [], att = [];
  if (gs.length) {
    try {
      sessions = await q('sessions', (x) => x.in('group_id', gs.map((g)=>g.id))
        .gte('session_date', firstISO).lte('session_date', lastISO)
        .order('session_date'));
      if (sessions.length) att = await q('attendance', (x) => x.eq('student_id', student.id)
        .in('session_id', sessions.map((x)=>x.id)));
    } catch (e) { sessions = []; att = []; }
  }
  const byDate = {};
  const priority = { absent:5, late:4, excused:3, left_early:2, present:1 };
  sessions.forEach((sess) => {
    const a = att.find((x)=>x.session_id===sess.id);
    if (!a) return;
    const d = String(sess.session_date).slice(0,10);
    const g = gs.find((x)=>x.id===sess.group_id);
    if (!byDate[d] || priority[a.status] > priority[byDate[d].status])
      byDate[d] = { status: a.status, group: g ? g.name : '' };
  });
  const counts = { present:0, absent:0, late:0, excused:0, left_early:0 };
  att.forEach((a)=>{ if (counts[a.status]!=null) counts[a.status]++; });
  const recorded = att.length;
  const attended = counts.present + counts.late + counts.left_early;
  const pct = recorded ? Math.round((attended/recorded)*100) : null;
  const subs = state.subscriptions.filter((x)=>x.student_id===student.id);
  const rest = subs.reduce((a,x)=>a+subRest(x),0);
  return { y, m, lastDay, gs, sessions, att, byDate, counts, recorded, pct, subs, rest,
    monthName: base.toLocaleDateString('ar-EG',{month:'long',year:'numeric'}) };
}
function reportText(student, d) {
  const lines = ['★ تقرير متابعة من «مَدار» ★',
    `الطالب: ${student.full_name}${student.code?` (كود: ${student.code})`:''}`];
  if (student.grade_label) lines.push(`الصف: ${student.grade_label}${student.stage_label?' — '+student.stage_label:''}`);
  if (d.gs.length) lines.push(`المجموعات: ${d.gs.map((g)=>g.name).join('، ')}`);
  lines.push(`📅 حضور ${d.monthName}:`);
  if (d.recorded) {
    lines.push(`نسبة الحضور: ${d.pct}% — حاضر ${d.counts.present} · غائب ${d.counts.absent} · متأخر ${d.counts.late}` +
      (d.counts.excused?` · بعذر ${d.counts.excused}`:'') + ` (من ${d.recorded} حصة مسجلة)`);
    const absentDates = Object.keys(d.byDate).filter((k)=>d.byDate[k].status==='absent').sort();
    if (absentDates.length) lines.push(`أيام الغياب: ${absentDates.map((x)=>fmtDate(x)).join('، ')}`);
  } else lines.push('لا توجد حصص مسجلة لهذا الطالب في هذا الشهر بعد.');
  d.subs.slice(0,3).forEach((s)=>{
    const r = subRest(s);
    lines.push(`اشتراك ${s.month_label}${s.group_id?' — مجموعة '+groupName(s.group_id):''}: ${fmtMoney(s.amount)} — المدفوع ${fmtMoney(s.paid_amount)}` +
      (r>0?` — المتبقي ${fmtMoney(r)}${s.due_date?' (الاستحقاق '+fmtDate(s.due_date)+')':''}${subOverdue(s)?' — متأخر':''}`:' — خالص ✓'));
  });
  lines.push('شكرًا لثقتكم في مَدار، ونسعد دائمًا بتواصلكم.');
  return lines.join('\n');
}
function reportCalendarHTML(d) {
  const firstDow = (new Date(d.y, d.m, 1).getDay() + 1) % 7; /* السبت أول الأسبوع */
  const today = todayISO();
  const icons = { present:'✓', absent:'✕', late:'◐', excused:'ع', left_early:'↩' };
  let cells = WEEK_DAYS.map((w)=>`<div class="rc-dow">${esc(w)}</div>`).join('');
  for (let i=0;i<firstDow;i++) cells += '<div class="rc-day empty"></div>';
  for (let day=1; day<=d.lastDay; day++) {
    const iso = `${d.y}-${String(d.m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const rec = d.byDate[iso];
    const dow = WEEK_DAYS[(new Date(d.y,d.m,day).getDay()+1)%7];
    cells += `<div class="rc-day${rec?' st-'+rec.status:''}${iso===today?' today':''}"
      title="${esc(dow+' '+day+' '+d.monthName+(rec?' — '+ATT_LABEL[rec.status]+(rec.group?' · '+rec.group:''):' — لا حصة مسجلة'))}">
      <span class="rc-num">${day}</span>
      ${rec?`<span class="rc-ico" aria-label="${esc(ATT_LABEL[rec.status])}">${icons[rec.status]}</span>
      <span class="rc-lbl">${esc(ATT_LABEL[rec.status])}</span>`:''}</div>`;
  }
  return `<div class="rc-wrap">
    <div class="rc-head">
      <button type="button" class="btn btn-outline btn-sm" id="rep-prev" aria-label="الشهر السابق">› السابق</button>
      <strong>📅 ${esc(d.monthName)}</strong>
      <button type="button" class="btn btn-outline btn-sm" id="rep-next" aria-label="الشهر التالي"
        ${state.reportMonthOffset>=0?'disabled':''}>التالي ‹</button>
    </div>
    <div class="rc-grid">${cells}</div>
    <div class="rc-legend">
      <span class="st-present">✓ حاضر</span><span class="st-absent">✕ غائب</span>
      <span class="st-late">◐ متأخر</span><span class="st-excused">ع بعذر</span>
      <span class="st-left_early">↩ انصرف مبكرًا</span><span class="rc-none">بدون لون = لا حصة مسجلة</span>
    </div></div>`;
}
function reportVisualHTML(student, d) {
  const pct = d.pct;
  return `<div class="rep-brand">
      <img class="rep-logo" src="assets/logo/logo-horizontal.svg" alt="شعار مَدار | MADAR الرسمي">
      <div><b>مَدار | MADAR</b><span>تعليم يصنع مستقبلك — تقرير ولي أمر رسمي</span></div>
      <span class="rep-date">${esc(fmtDate(todayISO()))}</span>
    </div>
    <div class="rep-hero">
      <div class="rep-avatar" aria-hidden="true">${esc((student.full_name||'ط').trim().charAt(0))}</div>
      <div><h3>تقرير ${esc(student.full_name)}</h3>
      <p>${esc(student.grade_label||'')}${student.stage_label?' — '+esc(student.stage_label):''}
      ${d.gs.length?' · '+esc(d.gs.map((g)=>g.name).join('، ')):''}</p></div>
    </div>
    <div class="rep-cards">
      <div class="rep-card teal"><b>${pct==null?'—':pct+'%'}</b><span>نسبة حضور ${esc(d.monthName)}</span>
        <div class="rep-bar"><i style="width:${pct||0}%"></i></div></div>
      <div class="rep-card green"><b>${d.counts.present}</b><span>✓ حاضر</span></div>
      <div class="rep-card coral"><b>${d.counts.absent}</b><span>✕ غائب</span></div>
      <div class="rep-card gold"><b>${d.counts.late}</b><span>◐ متأخر</span></div>
      <div class="rep-card ${d.rest>0?'coral':'green'}"><b>${fmtMoney(d.rest)}</b>
        <span>${d.rest>0?'متبقي اشتراكات':'الاشتراكات خالصة ✓'}</span></div>
    </div>
    ${d.recorded?'':'<p class="muted">لا توجد حصص مسجلة لهذا الطالب في هذا الشهر بعد — التقويم سيتلوّن آليًا من تسجيل حضور المجموعات.</p>'}
    ${reportCalendarHTML(d)}`;
}
function viewReports(root) {
  root.innerHTML = `
    ${viewHead('تقرير ولي الأمر', 'اختر الطالب فيُجهَّز تقرير حضوره واشتراكاته، راجعه وحرّره ثم أرسله واتساب بنفسك.')}
    <div class="toolbar"><div class="field"><label for="rep-student">الطالب</label>
      <select id="rep-student">
        <option value="">— اختر الطالب —</option>
        ${state.students.map((s) =>
          `<option value="${esc(s.id)}"${String(s.id) === String(state.reportStudentId) ? ' selected' : ''}>${esc(s.full_name)}${s.grade_label ? ' — ' + esc(s.grade_label) : ''}</option>`).join('')}
      </select></div>
      <button type="button" class="btn btn-coral" id="rep-build">تجهيز التقرير</button>
    </div>
    <div id="rep-out"></div>
    <div class="panel"><h3>غياب اليوم — رسائل سريعة</h3>
      ${todayAbsences().length ? `<div class="list">${todayAbsences().map((a) => `
        <div class="item-card"><div class="item-main"><div class="item-title">${esc(studentName(a.student_id))}</div></div>
        <div class="item-actions"><button type="button" class="btn btn-wa btn-sm"
          data-absent-wa="${esc(a.student_id)}">رسالة غياب واتساب</button></div></div>`).join('')}</div>`
      : '<p class="muted">لا يوجد غياب مسجل اليوم.</p>'}
    </div>`;
  $$('[data-absent-wa]', root).forEach((b) => b.addEventListener('click',
    () => absenceWhatsApp(b.dataset.absentWa)));
  const build = async () => {
    const id = $('#rep-student').value;
    state.reportStudentId = id;
    const s = state.students.find((x) => String(x.id) === String(id));
    if (!s) { toastErr('اختر الطالب أولًا'); return; }
    const out = $('#rep-out');
    out.innerHTML = loadingHTML('جارٍ تجهيز التقرير…');
    const [data, parents] = await Promise.all([reportData(s), studentParents(s.id)]);
    const text = reportText(s, data);
    const phone = (parents[0] && parents[0].phone) || s.phone || '';
    out.innerHTML = `<div class="panel rep-panel">${reportVisualHTML(s, data)}
      <div class="field"><label for="rep-phone">رقم ولي الأمر (واتساب)</label>
        <input id="rep-phone" type="tel" value="${esc(phone)}" placeholder="01xxxxxxxxx"></div>
      <div class="field"><label for="rep-text">نص التقرير (قابل للتحرير)</label>
        <textarea id="rep-text" style="min-height:220px">${esc(text)}</textarea></div>
      <div class="rep-actions">
      <a class="btn btn-wa btn-lg" id="rep-send" target="_blank" rel="noopener" href="#">فتح واتساب وإرسال التقرير</a>
      <button type="button" class="btn btn-outline btn-lg" id="rep-print">🖨️ طباعة / حفظ PDF بالشعار</button>
      </div>
      <p class="muted small mt">لن يُرسل أي شيء تلقائيًا — الإرسال بيدك من واتساب.</p></div>`;
    const sync = () => {
      const link = waLink($('#rep-phone').value, $('#rep-text').value);
      const a = $('#rep-send');
      a.href = link || '#';
      a.style.opacity = link ? '1' : '.5';
      a.style.pointerEvents = link ? 'auto' : 'none';
    };
    $('#rep-phone').addEventListener('input', sync);
    $('#rep-text').addEventListener('input', sync);
    sync();
    const printBtn = $('#rep-print');
    if (printBtn) printBtn.addEventListener('click', () => window.print());
    const prev = $('#rep-prev'), next = $('#rep-next');
    if (prev) prev.addEventListener('click', () => { state.reportMonthOffset--; build(); });
    if (next) next.addEventListener('click', () => {
      if (state.reportMonthOffset < 0) { state.reportMonthOffset++; build(); } });
  };
  $('#rep-build').addEventListener('click', build);
  if (state.reportStudentId) build();
}

/* ---------- الماليات ---------- */
function subCard(s, withWa) {
  const info = subInfo(s);
  const rest = subRest(s);
  return `<div class="item-card"><div class="item-main">
    <div class="item-title">${esc(studentName(s.student_id))} — ${esc(s.month_label)}</div>
    <div class="item-meta">
      <span class="chip ${info.cls}">${esc(info.label)}</span>
      ${s.group_id ? `<span class="chip gold">${esc(groupName(s.group_id))}</span>` : '<span class="chip">اشتراك عام</span>'}
      <span>المستحق: <b class="money">${fmtMoney(s.amount)}</b></span>
      <span>المدفوع: <b class="money">${fmtMoney(s.paid_amount)}</b></span>
      ${rest > 0 ? `<span>المتبقي: <b class="money">${fmtMoney(rest)}</b></span>` : ''}
      ${s.due_date ? `<span>الاستحقاق: ${esc(fmtDate(s.due_date))}</span>` : ''}
    </div></div>
    <div class="item-actions">
      ${rest > 0 ? `<button type="button" class="btn btn-sm" data-pay="${esc(s.id)}">تسجيل دفعة</button>` : ''}
      ${withWa && rest > 0 ? `<button type="button" class="btn btn-wa btn-sm" data-remind="${esc(s.id)}">تذكير واتساب</button>` : ''}
    </div></div>`;
}
function viewFinance(root) {
  const subs = state.subscriptions;
  const due = subs.reduce((a, s) => a + Number(s.amount || 0), 0);
  const collected = subs.reduce((a, s) => a + Number(s.paid_amount || 0), 0);
  const overdue = overdueSubs();
  const overdueSum = overdue.reduce((a, s) => a + subRest(s), 0);
  const tab = state.financeTab;
  let body = '';
  if (tab === 'overdue') {
    body = overdue.length
      ? `<div class="list">${overdue.map((s) => subCard(s, true)).join('')}</div>`
      : emptyHTML('لا توجد متأخرات', 'كل الاشتراكات المستحقة خالصة أو لم يحن استحقاقها بعد.');
  } else if (tab === 'all') {
    body = subs.length
      ? `<div class="list">${subs.map((s) => subCard(s, true)).join('')}</div>`
      : emptyHTML('لا توجد اشتراكات بعد', 'أنشئ اشتراكات شهر لمجموعة من تبويب المجموعة.');
  } else if (tab.startsWith('group:')) {
    const g = state.groups.find((x) => String(x.id) === tab.slice(6));
    const gs = subs.filter((s) => g && s.group_id === g.id);
    body = g ? `<div class="panel"><h3>${esc(g.name)} — ${esc(subjectName(g.subject_id))}</h3>
        <p class="muted">${g.monthly_fee != null
          ? 'الاشتراك الشهري للمجموعة: ' + fmtMoney(g.monthly_fee)
          : 'سعر الاشتراك الشهري غير محدد بعد — اكتبه عند إنشاء اشتراكات الشهر.'}
        · ${groupStudents(g.id).length} طالب</p>
        <button type="button" class="btn btn-coral" id="bulk-subs">إنشاء اشتراكات شهر لكل الطلاب</button></div>
      ${gs.length ? `<div class="list">${gs.map((s) => subCard(s, true)).join('')}</div>`
        : emptyHTML('لا اشتراكات لهذه المجموعة بعد', 'أنشئ اشتراكات الشهر من الزر بالأعلى.')}`
      : emptyHTML('المجموعة غير موجودة', '');
  }
  const groupPriceCards = state.groups.length
    ? `<div class="fin-groups">${state.groups.map((g)=>{
        const gs = subs.filter((x)=>x.group_id===g.id);
        const gRest = gs.reduce((a,x)=>a+subRest(x),0);
        return `<div class="fin-group">
          <div class="fin-group-head"><b>${esc(g.name)}</b>
            <span class="chip gold">${esc(subjectName(g.subject_id))}</span></div>
          <div class="item-meta">${g.grade_label?`<span>${esc(g.grade_label)}</span>`:''}
            ${g.schedule_text?`<span>${esc(g.schedule_text)}</span>`:''}
            <span>${groupStudents(g.id).length} طالب</span></div>
          <div class="fin-price ${g.monthly_fee!=null?'set':'unset'}">
            ${g.monthly_fee!=null?`الاشتراك الشهري: <b>${fmtMoney(g.monthly_fee)}</b>`
              :'سعر الاشتراك الشهري: <b>غير محدد بعد</b>'}</div>
          <div class="item-meta"><span>اشتراكات مسجلة: ${gs.length}</span>
            <span class="${gRest>0?'chip danger':'chip green'}">${gRest>0?'متبقي '+fmtMoney(gRest):'لا متبقيات'}</span></div>
          <button type="button" class="btn btn-outline btn-sm" data-tab="group:${esc(g.id)}">اشتراكات المجموعة</button>
        </div>`;}).join('')}</div>`
    : `<div class="panel"><h3>أمثلة توضيحية — تجريبية فقط</h3>
        <p class="muted">لا توجد مجموعات حقيقية بعد. هذه بطاقات مثال لشكل المجموعات لكل الصفوف،
        وليست بيانات حقيقية، وأسعارها <b>غير محددة</b> حتى تضعها بنفسك عند إنشاء المجموعة.</p>
        <div class="fin-groups">${GRADES.map((g,i)=>`
          <div class="fin-group demo">
            <div class="fin-group-head"><b>مجموعة 1 — ${esc(GRADE_SHORT[i])}</b>
              <span class="chip warn">تجريبي — مثال</span></div>
            <div class="item-meta"><span>${esc(g)}</span><span>المادة والمعلم يُختاران عند الإنشاء</span></div>
            <div class="fin-price unset">سعر الاشتراك الشهري: <b>غير محدد</b></div>
            <button type="button" class="btn btn-coral btn-sm" data-create-group-demo="${i}">
              إنشاء مجموعة حقيقية بهذا الصف</button>
          </div>`).join('')}</div></div>`;
  root.innerHTML = `
    ${viewHead('الماليات والاشتراكات', isAdmin() ? 'كل اشتراكات مَدار ومتأخراتها.' : 'اشتراكات مجموعاتك ومتأخراتها فقط.')}
    <div class="panel"><div class="panel-head"><h3>المجموعات وأسعار اشتراكها (${state.groups.length})</h3>
      ${createGroupBtnHTML()}</div>${groupPriceCards}</div>
    <div class="stats">
      <div class="stat"><b>${fmtMoney(due)}</b><span>إجمالي المستحق</span></div>
      <div class="stat"><b>${fmtMoney(collected)}</b><span>المحصَّل</span></div>
      <div class="stat"><b>${fmtMoney(due - collected)}</b><span>المتبقي</span></div>
      <button type="button" class="stat${overdue.length ? ' alert' : ''}" data-tab="overdue">
        <b>${fmtMoney(overdueSum)}</b><span>متأخرات (${overdue.length})</span></button>
    </div>
    <div class="tabs" role="tablist">
      <button type="button" class="tab${tab === 'overdue' ? ' active' : ''}" data-tab="overdue">⏰ كشف المتأخرات</button>
      <button type="button" class="tab${tab === 'all' ? ' active' : ''}" data-tab="all">كل الاشتراكات</button>
      ${state.groups.map((g) =>
        `<button type="button" class="tab${tab === 'group:' + g.id ? ' active' : ''}" data-tab="group:${esc(g.id)}">${esc(g.name)}</button>`).join('')}
    </div>
    ${body}`;
  wireCreateGroup(root);
  $$('[data-tab]', root).forEach((b) => b.addEventListener('click', () => {
    state.financeTab = b.dataset.tab; renderView();
  }));
  $$('[data-pay]', root).forEach((b) => b.addEventListener('click', () =>
    paymentModal(subs.find((s) => String(s.id) === b.dataset.pay))));
  $$('[data-remind]', root).forEach((b) => b.addEventListener('click', async () => {
    const s = subs.find((x) => String(x.id) === b.dataset.remind);
    const student = state.students.find((x) => x.id === s.student_id);
    const parents = student ? await studentParents(student.id) : [];
    const phone = (parents[0] && parents[0].phone) || (student && student.phone) || '';
    openWhatsAppModal(`تذكير اشتراك — ${studentName(s.student_id)}`, phone,
      `السلام عليكم، معكم إدارة «مَدار».\n` +
      `نذكّركم باشتراك الطالب ${studentName(s.student_id)} عن ${s.month_label}` +
      `${s.group_id ? ' — مجموعة ' + groupName(s.group_id) : ''}: المتبقي ${fmtMoney(subRest(s))}` +
      `${s.due_date ? '، وكان الاستحقاق ' + fmtDate(s.due_date) : ''}.\nشكرًا لتعاونكم.`);
  }));
  const bulk = $('#bulk-subs');
  if (bulk) bulk.addEventListener('click', () => bulkSubsModal(
    state.groups.find((x) => String(x.id) === tab.slice(6))));
}
function paymentModal(sub) {
  if (!sub) return;
  const rest = subRest(sub);
  openModal(`تسجيل دفعة — ${studentName(sub.student_id)}`, `
    <p class="muted">اشتراك ${esc(sub.month_label)}${sub.group_id ? ' — مجموعة ' + esc(groupName(sub.group_id)) : ''}، المتبقي: <b>${fmtMoney(rest)}</b></p>
    <div class="field"><label for="pay-amount">مبلغ الدفعة (ج.م)</label>
      <input id="pay-amount" type="number" step="0.01" min="0" value="${rest > 0 ? rest : ''}" required></div>
    <div class="field"><label for="pay-method">طريقة الدفع</label>
      <select id="pay-method">${Object.keys(PAY_METHOD).map((k) =>
        `<option value="${k}">${PAY_METHOD[k]}</option>`).join('')}</select></div>
    <div class="field"><label for="pay-date">تاريخ الدفع</label>
      <input id="pay-date" type="date" value="${todayISO()}" required></div>`,
    `<button type="button" class="btn btn-coral" id="pay-ok">تسجيل الدفعة وإصدار الإيصال</button>
     <button type="button" class="btn btn-ghost" data-close>إلغاء</button>`);
  $('#pay-ok').addEventListener('click', async () => {
    const amount = Number($('#pay-amount').value);
    if (!(amount > 0)) { toastErr('اكتب مبلغ دفعة صحيحًا'); return; }
    const btn = $('#pay-ok'); btn.disabled = true;
    try {
      const receipt = `RC-${Date.now().toString().slice(-8)}`;
      await insertRow('payments', {
        subscription_id: sub.id, amount, method: $('#pay-method').value,
        receipt_no: receipt, paid_at: $('#pay-date').value,
      });
      const newPaid = Number(sub.paid_amount || 0) + amount;
      const status = newPaid >= Number(sub.amount) ? 'paid' : 'partially_paid';
      await updateRow('subscriptions', sub.id, { paid_amount: newPaid, status });
      toastOk(`تم تسجيل الدفعة ★ رقم الإيصال: ${receipt}` +
        (newPaid >= Number(sub.amount) ? ' — الاشتراك خالص بالكامل ✓' : ''));
      closeModal(); await loadAll(); renderShell(); await renderView();
    } catch (err) { toastErr('تعذّر تسجيل الدفعة', err); btn.disabled = false; }
  });
}
function bulkSubsModal(group) {
  if (!group) return;
  const members = groupStudents(group.id);
  const dueDefault = (() => {
    const d = new Date();
    const day = group.fee_due_day || 10;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  })();
  openModal(`اشتراكات شهر — ${group.name}`, `
    <div class="field"><label for="bs-month">الشهر / الفترة</label>
      <input id="bs-month" value="${esc(monthLabelNow())}" required></div>
    <div class="field"><label for="bs-amount">قيمة اشتراك كل طالب (ج.م)</label>
      <input id="bs-amount" type="number" step="0.01" min="0"
        value="${group.monthly_fee != null ? group.monthly_fee : ''}" required>
      <div class="hint">${group.monthly_fee != null
        ? 'مأخوذ من سعر المجموعة الشهري ويمكن تعديله لهذا الشهر فقط.'
        : 'سعر المجموعة غير محدد بعد — اكتب مبلغ هذا الشهر يدويًا.'}</div></div>
    <div class="field"><label for="bs-due">تاريخ الاستحقاق</label>
      <input id="bs-due" type="date" value="${dueDefault}" required></div>
    <p class="muted small">سيُنشأ اشتراك لكل طالب في المجموعة (${members.length} طالب).
    من له اشتراك لنفس الشهر في هذه المجموعة سيُتخطى ولا يتكرر.</p>`,
    `<button type="button" class="btn btn-coral" id="bs-ok">إنشاء اشتراكات الشهر</button>
     <button type="button" class="btn btn-ghost" data-close>إلغاء</button>`);
  $('#bs-ok').addEventListener('click', async () => {
    const month = $('#bs-month').value.trim();
    const amount = Number($('#bs-amount').value);
    const dueDate = $('#bs-due').value;
    if (!month || !(amount >= 0) || !dueDate) { toastErr('أكمل الشهر والمبلغ وتاريخ الاستحقاق'); return; }
    const btn = $('#bs-ok'); btn.disabled = true;
    try {
      const existing = new Set(state.subscriptions
        .filter((s) => s.group_id === group.id && s.month_label === month)
        .map((s) => String(s.student_id)));
      let created = 0; let skipped = 0;
      for (const m of members) {
        if (existing.has(String(m.id))) { skipped += 1; continue; }
        await insertRow('subscriptions', {
          student_id: m.id, group_id: group.id, month_label: month,
          amount, paid_amount: 0, status: 'unpaid', due_date: dueDate,
        });
        created += 1;
      }
      toastOk(`تم إنشاء ${created} اشتراك في ${group.name} عن ${month}` +
        (skipped ? ` — وتخطي ${skipped} لهم اشتراك لنفس الشهر.` : ' ★'));
      closeModal(); await loadAll(); renderShell(); await renderView();
    } catch (err) { toastErr('تعذّر إنشاء الاشتراكات', err); btn.disabled = false; }
  });
}

/* ---------- إقلاع ---------- */
(async function boot() {
  if (!sb) {
    renderLogin('الكنترول غير مربوط بقاعدة البيانات بعد — راجع إعدادات مَدار.');
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data && data.session && data.session.user) {
    await enterControl(data.session.user);
  } else {
    renderLogin('');
  }
})();
