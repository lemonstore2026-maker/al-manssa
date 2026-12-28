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
    : d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};
const fmtMoney = (n) => `${Number(n || 0).toLocaleString('ar-EG-u-nu-latn')} ج.م`;
const monthLabelNow = () => new Date().toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });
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
const sb = (cfg.supabaseUrl && cfg.supabaseAnonKey && window.MadarAuth)
  ? window.MadarAuth.createClient() : null;


/* أيقونات MADAR ADMIN — SVG Line موحدة (سماكة 1.8، currentColor) */
const ICON_PATHS = {
  home:'<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9h11v-9"/><path d="M10 19v-5h4v5"/>',
  requests:'<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  students:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5S13.9 16 14.5 19"/><path d="M16 5.4a3.2 3.2 0 0 1 0 5.9M17.8 14.7c1.6.7 2.5 2 2.8 4.3"/>',
  attendance:'<rect x="4" y="5" width="16" height="15.5" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/><path d="m9 15.2 2.2 2.2L15.5 13"/>',
  reports:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9A1.5 1.5 0 0 1 18.5 16H9l-5 4.5z"/><path d="M8 9h8M8 12.5h5"/>',
  finance:'<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5v4h-4"/>',
  logout:'<path d="M14 4h-7a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 7 20h7"/><path d="m11 8.5 3.5 3.5L11 15.5M14.5 12H5"/>',
  collapse:'<path d="m14.5 6-6 6 6 6"/>',
  maz:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
  platform:'<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="8.5" ry="3.6" transform="rotate(-24 12 12)"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  teacher:'<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c.8-3.8 3.6-5.7 7-5.7s6.2 1.9 7 5.7"/>',
  book:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z"/><path d="M5 18.5A1.5 1.5 0 0 1 6.5 17H19v4H6.5A1.5 1.5 0 0 1 5 19.5z"/>',
  groups:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  activity:'<path d="M3.5 12h4l2.5-6 4 12 2.5-6h4"/>',
  dashboard:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><path d="M3.5 15.5h7v5h-7zM13.5 15.5h7v5h-7z"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  alert:'<path d="M12 4 21 20H3z"/><path d="M12 10v4.5M12 17.3v.2"/>',
  wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v3"/><path d="M4 7.5V18a2 2 0 0 0 2 2h14a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 20 9H6.5A2.5 2.5 0 0 1 4 6.5z"/><circle cx="16.8" cy="14.5" r="1.1" fill="currentColor" stroke="none"/>',
  shield:'<path d="M12 3.5 5 6v5c0 4.6 2.9 7.8 7 9.5 4.1-1.7 7-4.9 7-9.5V6z"/><path d="m9 11.8 2.2 2.2L15.5 9.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  userPlus:'<circle cx="10" cy="8" r="3.4"/><path d="M4 20c.7-3.6 3-5.4 6-5.4 1.7 0 3.2.6 4.3 1.8M18 14v6M15 17h6"/>',
  check:'<path d="m4.5 12.5 5 5L19.5 7"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  chevron:'<path d="m9 6 6 6-6 6"/>',
  chart:'<path d="M4 4v16h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
  empty:'<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="8.5" ry="3.6" transform="rotate(-24 12 12)"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
};
const icon = (name, size) => `<svg class="ic" width="${size||22}" height="${size||22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]||''}</svg>`;

const ROLE_LABEL = { admin: 'مدير مَدار', teacher: 'معلم' };
const ATT_LABEL = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر', left_early: 'انصرف مبكرًا' };
const REQUEST_STATUS = { new: 'جديد', pending: 'قيد المراجعة', contacted: 'تم التواصل', accepted: 'تم القبول', rejected: 'مرفوض' };
const GRADES = ['الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'].concat(['الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي',
  'الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي']);
const GRADE_SHORT = ['أولى ابتدائي','ثانية ابتدائي','ثالثة ابتدائي','رابعة ابتدائي','خامسة ابتدائي','سادسة ابتدائي',
  'أولى إعدادي','ثانية إعدادي','ثالثة إعدادي','أولى ثانوي','ثانية ثانوي','ثالثة ثانوي'];
const WEEK_DAYS = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
const PAY_METHOD = { cash: 'نقدًا', vodafone_cash: 'فودافون كاش', instapay: 'إنستاباي', bank: 'تحويل بنكي', other: 'أخرى' };

const state = {
  user: null, profile: null, teacher: null, view: 'home',
  subjects: [], branches: [], teachers: [], groups: [], students: [],
  parents: [], enrollments: [], requests: [], subscriptions: [],
  todaySessions: [], todayAttendance: [],
  attGroupId: '', attSessionId: '', attDraft: {},
  financeTab: 'overdue', search: '', reportStudentId: '', reportMonthOffset: 0,
  navKey: 'home', studentSection: 'follow', attFocus: '',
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
const emptyHTML = (title, sub) => `<div class="empty"><span class="empty-ico">${icon('empty',44)}</span><b>${esc(title)}</b><span>${esc(sub || '')}</span></div>`;
const loadingHTML = (t) => `<div class="skeleton-wrap" role="status" aria-label="${esc(t || 'جارٍ التحميل')}">
  <div class="skeleton sk-title"></div><div class="skeleton-grid">
  ${'<div class="skeleton sk-card"></div>'.repeat(4)}</div>
  <div class="skeleton sk-panel"></div><span class="sr-only">${esc(t || 'جارٍ التحميل…')}</span></div>`;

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
  /* مَدار إدارة محمية فعليًا: غير المسجل (أو غير المخول) يُحوَّل
     لصفحة الدخول المستقلة، والصلاحيات على الخادم بـ RLS. */
  const q = new URLSearchParams({ next: '/control' });
  if (errMsg) q.set('error', errMsg);
  location.replace('/login?' + q.toString());
}

async function enterControl(user) {
  state.user = user;
  $('#control-app').innerHTML = `<div class="boot">
    <img class="boot-logo" src="assets/logo/madar101-v2-stacked-reversed.svg?v=madar101-v2-20261228" alt="مَدار إدارة | MADAR ADMIN" />
    <div class="spinner"></div><p>جارٍ تجهيز مَدار إدارة…</p></div>`;
  try {
    const { data: profile, error } = await sb.from('profiles')
      .select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (!profile || !['admin', 'teacher'].includes(profile.role)) {
      await sb.auth.signOut().catch(() => {});
      state.user = null; state.profile = null;
      renderLogin('هذا الحساب ليس حساب مدير أو معلم مفعَّل في مَدار — مَدار إدارة للإدارة والمعلمين فقط، أو حسابك بانتظار الاعتماد والربط.');
      return;
    }
    state.profile = profile;
    if (profile.role === 'teacher') {
      const rows = await q('teachers', (x) => x.eq('profile_id', profile.id)).catch(() => []);
      state.teacher = rows[0] || null;
      if (!state.teacher) {
        renderShell();
        $('#view-root').innerHTML = emptyHTML('حسابك غير مرتبط بسجل معلم بعد',
          'تواصل مع مدير مَدار ليربط حسابك بسجل المعلم ومادتك ومجموعاتك، ثم ادخل مَدار إدارة.');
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
  if (window.__madarControlLogout) window.__madarControlLogout();
  try { await sb.auth.signOut(); } catch (e) { /* نكمل */ }
  state.user = null; state.profile = null; state.teacher = null;
  renderLogin('');
  toastOk('تم تسجيل الخروج من مَدار إدارة');
}

/* ---------- هيكل وتنقل ---------- */
const NAV_GROUPS = [
  ['', [
    ['home', 'dashboard', 'لوحة المعلومات', 'home'],
  ]],
  ['إدارة الطلاب', [
    ['requests', 'requests', 'طلبات التسجيل', 'requests'],
    ['students-all', 'students', 'الطلاب', 'students', { studentSection: 'students' }],
    ['groups', 'groups', 'المجموعات والفصول', 'students', { studentSection: 'groups' }],
    ['follow', 'activity', 'متابعة الطلاب', 'students', { studentSection: 'follow' }],
  ]],
  ['الإدارة الأكاديمية', [
    ['subjects', 'book', 'المواد الدراسية', 'subjects'],
    ['teachers', 'teacher', 'المدرسون', 'teachers'],
  ]],
  ['الحضور', [
    ['attendance', 'attendance', 'الحضور', 'attendance', { attFocus: '' }],
    ['absences', 'clock', 'الغياب والتأخيرات', 'attendance', { attFocus: 'absences' }],
  ]],
  ['الإدارة المالية', [
    ['payments', 'wallet', 'المدفوعات والاشتراكات', 'finance', { financeTab: 'all' }],
    ['overdue', 'alert', 'المتأخرات', 'finance', { financeTab: 'overdue' }],
    ['platform-subs', 'platform', 'اشتراكات المنصة', 'platform-subs'],
    ['library', 'book', 'مكتبة مَدار', 'library'],
  ]],
  ['مكتبة ماز', [
    ['maz-orders', 'maz', 'طلبات مكتبة ماز', 'maz-orders'],
    ['maz-products', 'maz', 'منتجات مكتبة ماز', 'maz-products'],
  ]],
  ['التقارير', [
    ['reports', 'reports', 'تقارير أولياء الأمور', 'reports'],
  ]],
  ['الإعدادات', [
    ['account', 'shield', 'الحساب والصلاحيات', 'account'],
  ]],
];
const NAV_FLAT = NAV_GROUPS.flatMap(([group, items]) =>
  items.map(([key, ico, label, view, opts]) => ({ key, ico, label, view, opts: opts || {}, group })));
const MOBILE_NAV = ['home', 'requests', 'students-all', 'attendance', 'reports', 'payments']
  .map((k) => NAV_FLAT.find((n) => n.key === k));
const VIEW_TITLE = {
  home: 'لوحة المعلومات', requests: 'طلبات التسجيل', students: 'الطلاب والمجموعات',
  subjects: 'المواد الدراسية', teachers: 'المدرسون', attendance: 'الحضور والغياب',
  reports: 'تقارير أولياء الأمور', finance: 'الإدارة المالية', account: 'الحساب والصلاحيات',
  'platform-subs': 'اشتراكات المنصة', library: 'مكتبة مَدار للمادة العلمية', 'maz-orders': 'طلبات مكتبة ماز', 'maz-products': 'منتجات مكتبة ماز',
};
const activeNav = () => NAV_FLAT.find((n) => n.key === state.navKey) || NAV_FLAT[0];

function renderShell() {
  const p = state.profile;
  const name = p.full_name || state.user.email || '';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('') || 'م';
  const notifCount = newRequests().length + overdueSubs().length;
  const collapsed = localStorage.getItem('madar-admin-collapsed') === '1';
  const current = activeNav();
  const badge = (key) => key === 'requests' && newRequests().length
    ? `<span class="count" aria-label="${newRequests().length} طلب جديد">${newRequests().length}</span>`
    : key === 'overdue' && overdueSubs().length
      ? `<span class="count" aria-label="${overdueSubs().length} اشتراك متأخر">${overdueSubs().length}</span>`
      : key === 'platform-subs'
        ? '<span class="count" data-ps-pending-badge style="display:none"></span>' : '';
  $('#control-app').innerHTML = `
  <div class="shell${collapsed ? ' collapsed' : ''}" id="shell">
  <div class="drawer-backdrop" id="drawer-backdrop" hidden></div>
  <aside class="sidebar" id="sidebar" aria-label="أقسام مَدار إدارة">
    <div class="side-top">
      <a class="side-brand" href="#" id="brand-home" aria-label="مَدار إدارة — الرئيسية">
        <img class="brand-full" src="assets/logo/madar101-v2-lockup-reversed.svg?v=madar101-v2-20261228" alt="مَدار إدارة | MADAR ADMIN" />
        <img class="brand-symbol" src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="" />
      </a>
      <button type="button" class="side-close" id="side-close" aria-label="إغلاق القائمة">${icon('x', 20)}</button>
    </div>
    <nav class="side-nav" aria-label="التنقل الرئيسي">
    ${NAV_GROUPS.map(([group, items]) => `
      <div class="nav-group">${group ? `<button type="button" class="nav-group-toggle" aria-expanded="true"><span>${esc(group)}</span><svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>` : ''}
      <div class="nav-group-items"><div>
      ${items.map(([key, ico, label]) => `
        <button type="button" class="snav${state.navKey === key ? ' active' : ''}" data-navkey="${key}" title="${esc(label)}"
          ${state.navKey === key ? 'aria-current="page"' : ''}>
          <span class="ico">${icon(ico, 20)}</span><span class="snav-label">${esc(label)}</span>${badge(key)}
        </button>`).join('')}
      </div></div>
      </div>`).join('')}
    </nav>
    <div class="side-foot">
      <div class="side-system" aria-label="منظومة مَدار">
        <span class="sys on">MADAR ADMIN</span><span class="sys">MADAR</span>
        <span class="sys">STUDENT</span><span class="sys">TEACHER</span>
      </div>
      <a class="snav" href="/podcast#/admin" title="MADAR PODCAST MANAGEMENT — إدارة مَدار بودكاست"><span class="ico">${icon('platform', 20)}</span><span class="snav-label">إدارة مَدار بودكاست</span></a>
      <a class="snav" href="/" title="مَدار الرئيسية"><span class="ico">${icon('platform', 20)}</span><span class="snav-label">مَدار الرئيسية</span></a>
      <button type="button" class="snav" id="collapse-btn" title="تصغير القائمة" aria-label="تصغير أو توسيع القائمة الجانبية">
        <span class="ico collapse-ico">${icon('collapse', 20)}</span><span class="snav-label">تصغير القائمة</span></button>
    </div>
  </aside>
  <div class="content">
  <header class="topbar"><div class="topbar-in">
    <button type="button" class="icon-btn menu-btn" id="menu-btn" aria-label="فتح القائمة" aria-expanded="false">${icon('menu', 21)}</button>
    <div class="top-title">
      <b>${esc(current.label)}</b>
      <nav class="breadcrumbs" aria-label="مسار التنقل">
        <span>مَدار إدارة</span><span class="sep" aria-hidden="true">‹</span>
        ${current.group ? `<span>${esc(current.group)}</span><span class="sep" aria-hidden="true">‹</span>` : ''}
        <span aria-current="page">${esc(current.label)}</span>
      </nav>
    </div>
    <div class="global-search">
      <span class="gs-ico">${icon('search', 18)}</span>
      <input id="global-search" type="search" placeholder="بحث سريع: طالب، معلم، مجموعة، مادة…  (Ctrl+K)"
        aria-label="بحث سريع" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="gs-results">
      <div class="gs-results" id="gs-results" role="listbox" hidden></div>
    </div>
    <div class="top-actions">
      <a class="abx-head" href="/ai-box" aria-label="AI BOX مصر — قسم الذكاء الاصطناعي داخل مَدار" title="AI BOX مصر"><svg viewBox="0 0 56 56" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M0 0H56V56H0Z M4 4H16V16H4Z M22 4H34V16H22Z M40 4H52V16H40Z M4 22H16V34H4Z M22 22H34V34H22Z M40 22H52V34H40Z M4 40H16V52H4Z M22 40H34V52H22Z M40 40H52V52H40Z"/><rect x="4" y="4" width="12" height="12"/><rect x="22" y="22" width="12" height="12"/><rect x="40" y="40" width="12" height="12"/></svg><span class="abx-head-label" dir="ltr">AI BOX</span></a>
      <a class="btn btn-outline btn-sm" href="/" title="العودة إلى منصة مَدار دون تسجيل خروج">${icon('platform', 17)} العودة إلى المنصة</a>
      <button type="button" class="icon-btn" id="refresh-btn" aria-label="تحديث البيانات" title="تحديث البيانات">${icon('refresh', 20)}</button>
      <button type="button" class="icon-btn" id="notif-btn" aria-label="الإشعارات${notifCount ? `، ${notifCount} جديد` : ''}" title="الإشعارات">${icon('bell', 20)}
        ${notifCount ? `<span class="count">${notifCount}</span>` : ''}</button>
      <div class="profile-wrap">
        <button type="button" class="profile-btn" id="profile-btn" aria-haspopup="menu" aria-expanded="false">
          <span class="avatar">${esc(initials)}</span>
          <span class="who"><b>${esc(name)}</b>
          <span>${esc(ROLE_LABEL[p.role] || p.role)}${state.teacher ? ' — ' + esc(subjectName(state.teacher.subject_id)) : ''}</span></span>
        </button>
        <div class="profile-menu" id="profile-menu" role="menu" hidden>
          <div class="pm-head"><b>${esc(name)}</b><span dir="ltr">${esc(state.user.email || '')}</span>
            <span class="chip green">${esc(ROLE_LABEL[p.role] || p.role)}</span></div>
          <button type="button" role="menuitem" id="pm-account">${icon('shield', 18)} الحساب والصلاحيات</button>
          <a role="menuitem" href="/">${icon('platform', 18)} مَدار الرئيسية</a>
          <a role="menuitem" href="/links">${icon('groups', 18)} كل روابط مَدار</a>
          <button type="button" role="menuitem" id="pm-refresh">${icon('refresh', 18)} تحديث البيانات</button>
          <button type="button" role="menuitem" class="danger" id="logout-btn">${icon('logout', 18)} تسجيل الخروج</button>
        </div>
      </div>
    </div>
  </div></header>
  <main class="main" id="view-root" tabindex="-1">${loadingHTML()}</main>
  </div></div>
  <nav class="bottomnav" aria-label="أقسام مَدار إدارة السريعة"><div class="bottomnav-in">
    ${MOBILE_NAV.map((n) => `
      <button type="button" class="bnav${state.view === n.view && (n.view !== 'students' || state.navKey === n.key) ? ' active' : ''}"
        data-navkey="${n.key}" ${state.navKey === n.key ? 'aria-current="page"' : ''}>
        <span class="ico">${icon(n.ico, 21)}</span>${esc(n.key === 'students-all' ? 'الطلاب' : n.key === 'payments' ? 'الماليات' : n.label)}
        ${badge(n.key)}
      </button>`).join('')}
  </div></nav>`;
  const doRefresh = async () => {
    toast('جارٍ تحديث البيانات…');
    await loadAll(); renderShell(); await renderView();
    toastOk('تم التحديث');
  };
  $('#logout-btn').addEventListener('click', logout);
  $('#brand-home').addEventListener('click', (e) => { e.preventDefault(); goNav('home'); });
  $('#refresh-btn').addEventListener('click', doRefresh);
  $('#pm-refresh').addEventListener('click', doRefresh);
  $('#pm-account').addEventListener('click', () => goNav('account'));
  const shell = $('#shell'), backdrop = $('#drawer-backdrop'), menuBtn = $('#menu-btn');
  const setDrawer = (open) => {
    shell.classList.toggle('drawer-open', open);
    backdrop.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    if (open) $('#side-close').focus();
  };
  menuBtn.addEventListener('click', () => setDrawer(!shell.classList.contains('drawer-open')));
  $('#side-close').addEventListener('click', () => { setDrawer(false); menuBtn.focus(); });
  backdrop.addEventListener('click', () => setDrawer(false));
  $('#collapse-btn').addEventListener('click', () => {
    shell.classList.toggle('collapsed');
    localStorage.setItem('madar-admin-collapsed', shell.classList.contains('collapsed') ? '1' : '0');
  });
  const pm = $('#profile-menu'), pb = $('#profile-btn');
  pb.addEventListener('click', (e) => { e.stopPropagation();
    pm.hidden = !pm.hidden; pb.setAttribute('aria-expanded', String(!pm.hidden)); });
  document.addEventListener('click', (e) => {
    if (!pm.hidden && !pm.contains(e.target) && e.target !== pb) {
      pm.hidden = true; pb.setAttribute('aria-expanded', 'false');
    }
  });
  $('#notif-btn').addEventListener('click', () => {
    const items = [
      ...newRequests().slice(0, 5).map((r) => `<button type="button" class="notif-item" data-go="requests">${icon('requests', 18)}<span><b>طلب تسجيل جديد</b><small>${esc(r.student_name || '')} — ${esc(r.grade_label || r.grade || '')}</small></span></button>`),
      ...overdueSubs().slice(0, 5).map((x) => `<button type="button" class="notif-item" data-go="finance">${icon('finance', 18)}<span><b>اشتراك متأخر</b><small>${esc(studentName(x.student_id))} — متبقي ${fmtMoney(subRest(x))}</small></span></button>`),
    ];
    openModal('الإشعارات', items.length ? `<div class="list">${items.join('')}</div>`
      : emptyHTML('لا إشعارات جديدة', 'طلبات التسجيل والاشتراكات المتأخرة ستظهر هنا.'));
    $$('#modal-root [data-go]').forEach((b) => b.addEventListener('click', () => { closeModal(); go(b.dataset.go); }));
  });
  const gs = $('#global-search'), gr = $('#gs-results');
  const closeSearch = () => { gr.hidden = true; gs.setAttribute('aria-expanded', 'false'); };
  gs.addEventListener('input', () => {
    const t = gs.value.trim();
    if (t.length < 2) { closeSearch(); gr.innerHTML = ''; return; }
    const hit = (v) => String(v || '').includes(t);
    const rows = [
      ...state.students.filter((x) => hit(x.full_name)).slice(0, 4).map((x) =>
        `<button type="button" role="option" data-go="students" data-q="${esc(x.full_name)}">${icon('students', 17)} طالب: ${esc(x.full_name)}</button>`),
      ...state.teachers.filter((x) => hit(x.full_name)).slice(0, 3).map((x) =>
        `<button type="button" role="option" data-gonav="teachers" data-q="${esc(x.full_name)}">${icon('teacher', 17)} معلم: ${esc(x.full_name)}</button>`),
      ...state.groups.filter((x) => hit(x.name)).slice(0, 3).map((x) =>
        `<button type="button" role="option" data-gonav="groups" data-q="${esc(x.name)}">${icon('groups', 17)} مجموعة: ${esc(x.name)}</button>`),
      ...state.subjects.filter((x) => hit(x.name_ar)).slice(0, 3).map((x) =>
        `<button type="button" role="option" data-gonav="subjects" data-q="${esc(x.name_ar)}">${icon('book', 17)} مادة: ${esc(x.name_ar)}</button>`),
    ];
    gr.innerHTML = rows.length ? rows.join('') : '<div class="gs-none">لا نتائج مطابقة</div>';
    gr.hidden = false; gs.setAttribute('aria-expanded', 'true');
    $$('button', gr).forEach((b) => b.addEventListener('click', () => {
      state.search = b.dataset.q || ''; closeSearch();
      if (b.dataset.gonav) goNav(b.dataset.gonav); else go(b.dataset.go);
    }));
  });
  gs.addEventListener('keydown', (e) => {
    const btns = $$('button', gr);
    if (e.key === 'Escape') { closeSearch(); gs.blur(); }
    if (e.key === 'ArrowDown' && btns.length) { e.preventDefault(); btns[0].focus(); }
    if (e.key === 'Enter' && btns.length) { e.preventDefault(); btns[0].click(); }
  });
  gr.addEventListener('keydown', (e) => {
    const btns = $$('button', gr); const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i < btns.length - 1) { e.preventDefault(); btns[i + 1].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? btns[i - 1] : gs).focus(); }
    if (e.key === 'Escape') { closeSearch(); gs.focus(); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault(); const el = $('#global-search'); if (el) { el.focus(); el.select(); }
    }
    if (e.key === 'Escape') {
      if ($('#modal-root').innerHTML) closeModal();
      else if (shell.classList.contains('drawer-open')) setDrawer(false);
    }
  });
  $$('[data-navkey]').forEach((b) => b.addEventListener('click', () => goNav(b.dataset.navkey)));
}
async function goNav(key) {
  const item = NAV_FLAT.find((n) => n.key === key) || NAV_FLAT[0];
  state.navKey = item.key;
  Object.assign(state, item.opts);
  state.view = item.view;
  renderShell();
  await renderView();
  window.scrollTo({ top: 0 });
}
async function go(view) {
  const item = NAV_FLAT.find((n) => n.view === view);
  if (item) state.navKey = item.key;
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
    if (state.view === 'subjects') return viewSubjects(root);
    if (state.view === 'teachers') return viewTeachers(root);
    if (state.view === 'account') return viewAccount(root);
    if (state.view === 'attendance') return await viewAttendance(root);
    if (state.view === 'reports') return viewReports(root);
    if (state.view === 'finance') return viewFinance(root);
    if (state.view === 'platform-subs') {
      return isAdmin() ? window.MadarPlatformSubs.renderAdmin(root)
        : window.MadarPlatformSubs.renderTeacher(root);
    }
    if (state.view === 'library') return window.MadarPlatformSubs.renderLibrary(root);
    if (state.view === 'maz-orders') return await viewMazOrders(root);
    if (state.view === 'maz-products') return await viewMazProducts(root);
    return viewHome(root);
  } catch (err) {
    root.innerHTML = emptyHTML('تعذّر تحميل هذا القسم', 'تحقق من الاتصال ثم اضغط «تحديث».');
    toastErr('تعذّر تحميل البيانات', err);
  }
}

const viewHead = (title, sub) => `<div class="view-head"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;


/* ---------- مكتبة ماز: طلبات محلية + مهمة توصيل ليمون دليفري (قبل ربط قاعدة البيانات) ---------- */
function mazMethodLabel(o) {
  if (o.deliveryMethod === 'lemon-delivery') return 'توصيل ليمون دليفري لباب البيت';
  if (o.deliveryMethod === 'pickup') return 'استلام من نقطة / محل — يُتفق عليها عند التأكيد';
  return 'طريقة الاستلام غير محددة (طلب قبل ربط ليمون دليفري)';
}
function mazDeliveryTask(o) {
  const lines = ['مهمة توصيل — ليمون دليفري', 'طلب مكتبة ماز: ' + o.id, '',
    'العميل: ' + o.name, 'رقم التواصل: ' + o.phone,
    'المدينة: ' + o.city,
    'العنوان: ' + (o.address || 'يُؤكد مع العميل عند تأكيد الطلب'), '', 'البنود:'];
  (o.items || []).forEach((i, n) => {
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
function viewMazOrdersLocal(root, banner) {
  let orders = [];
  try { orders = JSON.parse(localStorage.getItem('maz-orders')) || []; } catch (e) { orders = []; }
  const typeLabel = { ready: 'جاهز — دفع عند الاستلام', custom: 'مخصص — مقدم يحدد عند تأكيد الطلب', service: 'خدمة بالطلب' };
  const saveOrders = () => { try { localStorage.setItem('maz-orders', JSON.stringify(orders)); } catch (e) {} };
  root.innerHTML = viewHead('طلبات مكتبة ماز',
    (banner || 'طلبات محفوظة محليًا على هذا الجهاز فقط — قاعدة بيانات الطلبات لم تُربط بعد، فطلبات العملاء تصل حاليًا برسالة واتساب يرسلها العميل بنفسه.') + ' التوصيل بواسطة ليمون دليفري: مهمة الكابتن تُولد هنا وتُرسل يدويًا بعد تأكيد الطلب والسعر، وحالة التوصيل محلية على هذا الجهاز حتى ربط قاعدة البيانات. فلوس المكتبة منفصلة عن اشتراكات المنصة ومصاريف المجموعات.') +
    (orders.length
      ? orders.map((o, idx) => ({ o, idx })).reverse().map(({ o, idx }) => {
          const isPickup = o.deliveryMethod === 'pickup';
          const status = o.deliveryStatus || 'بانتظار التأكيد';
          const statusOptions = isPickup
            ? ['بانتظار التأكيد', 'جاهز للاستلام', 'اتسلم']
            : ['بانتظار التأكيد', 'مع الكابتن', 'اتسلم'];
          const task = mazDeliveryTask(o);
          return `
        <article class="card maz-order-admin">
          <div class="maz-order-admin-head"><b>طلب ${esc(o.id)}</b>
            <span class="chip warn">${esc(o.status || 'بانتظار التأكيد')}</span>
            <span class="chip lemon">${esc(mazMethodLabel(o))}</span>
            <span class="muted">${esc(o.name)} · ${esc(o.phone)} · ${esc(o.city)} · ${esc(o.dateLabel || '')}</span></div>
          ${o.address ? `<p class="muted">العنوان التفصيلي: ${esc(o.address)}</p>` : ''}
          <ul>${(o.items || []).map((i) => `<li>${esc(i.name)} × ${esc(i.qty)} — ${esc(i.catName)} (${esc(typeLabel[i.type] || '')})${i.details ? `<br /><small>${esc(i.details)}</small>` : ''}</li>`).join('')}</ul>
          ${o.details ? `<p class="muted">تفاصيل: ${esc(o.details)}</p>` : ''}
          ${o.fileName ? `<p class="muted">ملف مرفق عند العميل: ${esc(o.fileName)}</p>` : ''}
          <div class="maz-lemon-admin">
            <b>${isPickup ? 'الاستلام من نقطة / محل' : 'مهمة توصيل ليمون دليفري'}</b>
            <p>${isPickup
              ? 'هذا الطلب استلام، فلا توجد مهمة كابتن — نقطة الاستلام يُتفق عليها عند تأكيد الطلب.'
              : 'المهمة جاهزة للنسخ أو الإرسال واتساب للكابتن يدويًا بعد تأكيد الطلب والسعر النهائي — لا إرسال تلقائي، والمبلغ المطلوب تحصيله ورسوم التوصيل يُحددان عند تأكيد الطلب.'}
              <a href="https://lemonstore2026-maker.github.io/lemon-delivery/" target="_blank" rel="noopener">تطبيق ليمون دليفري</a></p>
            ${isPickup ? '' : `<div class="maz-lemon-task-text">${esc(task)}</div>`}
            <div class="maz-lemon-actions">
              ${isPickup ? '' : `
              <button type="button" class="btn btn-lemon btn-sm" data-maz-copy-task="${idx}">مهمة توصيل ليمون دليفري — انسخ</button>
              <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(task)}">واتساب للكابتن — اختر جهة الإرسال</a>`}
              <label class="maz-delivery-status">حالة التوصيل (محلية):
                <select data-maz-delivery-status="${idx}" aria-label="حالة توصيل الطلب ${esc(o.id)}">
                  ${statusOptions.map((st) => `<option value="${esc(st)}"${st === status ? ' selected' : ''}>${esc(st)}</option>`).join('')}
                </select>
              </label>
            </div>
          </div>
        </article>`;
        }).join('')
      : emptyHTML('لا طلبات مكتبة ماز على هذا الجهاز بعد',
          'عندما يُجهَّز طلب من صفحة مكتبة ماز على هذا الجهاز سيظهر هنا. طلبات العملاء من أجهزتهم تصل برسالة واتساب حتى تُربط قاعدة البيانات.')) +
    '<p style="margin-top:1rem"><a class="btn btn-outline btn-sm" href="/maz-library">فتح صفحة مكتبة ماز</a></p>';
  root.querySelectorAll('[data-maz-copy-task]').forEach((b) => {
    b.addEventListener('click', () => {
      const o = orders[+b.dataset.mazCopyTask];
      if (!o) return;
      const task = mazDeliveryTask(o);
      const done = () => { b.textContent = 'اتنسخت المهمة — ابعتها للكابتن بعد التأكيد'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(task).then(done, () => { b.textContent = 'انسخ المهمة يدويًا من المربع اللي فوق'; });
      } else b.textContent = 'انسخ المهمة يدويًا من المربع اللي فوق';
    });
  });
  root.querySelectorAll('[data-maz-delivery-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const o = orders[+sel.dataset.mazDeliveryStatus];
      if (!o) return;
      o.deliveryStatus = sel.value;
      saveOrders();
    });
  });
}


/* ---------- مكتبة ماز: إدارة قاعدة البيانات (مدير فقط) ---------- */
const MAZ_STATUS = { new: 'جديد', reviewing: 'قيد المراجعة', awaiting_customer: 'بانتظار تأكيد العميل',
  approved: 'معتمد', in_production: 'قيد التنفيذ', ready: 'جاهز للاستلام', delivered: 'تم التسليم', cancelled: 'ملغي' };
const mazDbMissing = (root, what) => {
  root.innerHTML = viewHead(what, '') + emptyHTML('قاعدة بيانات مكتبة ماز لسه ما اتشغلتش',
    'شغّل ملف supabase/maz-library-install.sql مرة واحدة في محرر SQL بتاع Supabase مَدار، وبعدها حدّث الصفحة دي وهتلاقي الكتالوج والطلبات هنا. لحد وقتها المتجر شغال بالكتالوج المحلي والطلبات بتوصلك واتساب يدوي.') +
    '<p style="margin-top:1rem"><a class="btn btn-outline btn-sm" href="/maz-library">فتح صفحة مكتبة ماز</a></p>';
};
async function viewMazOrders(root) {
  if (!isAdmin()) { root.innerHTML = viewHead('طلبات مكتبة ماز', '') + emptyHTML('للمدير فقط', 'إدارة مكتبة ماز متاحة لحساب مدير مَدار بس.'); return; }
  if (!sb) return viewMazOrdersLocal(root);
  const { data: orders, error } = await sb.from('maz_orders').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return viewMazOrdersLocal(root,
    'جداول مكتبة ماز لسه ما اتشغلتش على Supabase (ملف supabase/maz-library-install.sql جاهز للصق مرة واحدة) — المعروض تحت طلبات هذا الجهاز المحلية، وطلبات العملاء تصل واتساب يدوي لحد التشغيل.');
  const ids = orders.map((o) => o.id);
  let items = [];
  if (ids.length) {
    const r = await sb.from('maz_order_items').select('*').in('order_id', ids);
    if (!r.error) items = r.data || [];
  }
  const byOrder = {};
  items.forEach((i) => { (byOrder[i.order_id] = byOrder[i.order_id] || []).push(i); });
  const count = (s) => orders.filter((o) => o.status === s).length;
  const typeLabel = { ready: 'جاهز — دفع عند الاستلام', custom: 'مخصص — بمقدم', service: 'خدمة بالطلب' };
  root.innerHTML = viewHead('طلبات مكتبة ماز',
    'طلبات واردة من قاعدة البيانات — غيّر الحالة من هنا، والسعر النهائي والمقدم يتأكدان مع العميل واتساب قبل التنفيذ. فلوس المكتبة منفصلة عن اشتراكات المنصة ومصاريف المجموعات.') +
    `<div class="stats">
      <div class="stat"><b>${orders.length}</b><span>إجمالي الطلبات</span></div>
      <div class="stat${count('new') ? ' alert' : ''}"><b>${count('new')}</b><span>جديد</span></div>
      <div class="stat"><b>${count('in_production') + count('approved')}</b><span>معتمد / قيد التنفيذ</span></div>
      <div class="stat"><b>${count('ready')}</b><span>جاهز للاستلام</span></div>
      <div class="stat"><b>${count('delivered')}</b><span>تم التسليم</span></div>
    </div>` +
    (orders.length ? orders.map((o) => {
      const localShape = { id: o.id, name: o.customer_name, phone: o.phone_whatsapp, city: o.city,
        address: o.address_text || '', details: o.notes || '', deliveryMethod: o.delivery_method,
        items: (byOrder[o.id] || []).map((i) => ({ name: i.name_snapshot, qty: i.qty,
          catName: (i.details && i.details.catName) || '', details: (i.details && i.details.text) || '' })) };
      const task = mazDeliveryTask(localShape);
      return `<article class="card maz-order-admin">
        <div class="maz-order-admin-head"><b>طلب ${esc(o.id)}</b>
          <span class="chip ${o.status === 'new' ? 'warn' : o.status === 'delivered' ? 'green' : ''}">${esc(MAZ_STATUS[o.status] || o.status)}</span>
          <span class="chip lemon">${esc(mazMethodLabel(localShape))}</span>
          <span class="muted">${esc(o.customer_name)} · ${esc(o.phone_whatsapp)} · ${esc(o.city)} · ${esc(fmtDate(o.created_at))}</span></div>
        ${o.address_text ? `<p class="muted">العنوان التفصيلي: ${esc(o.address_text)}</p>` : ''}
        <ul>${(byOrder[o.id] || []).map((i) => `<li>${esc(i.name_snapshot)}${i.product_code ? ` <span dir="ltr">[${esc(i.variant_code || i.product_code)}]</span>` : ''} × ${esc(i.qty)} (${esc(typeLabel[i.item_type] || '')})${i.details && i.details.text ? `<br /><small>${esc(i.details.text)}</small>` : ''}</li>`).join('') || '<li>لا بنود مسجلة</li>'}</ul>
        ${o.notes ? `<p class="muted">ملاحظات: ${esc(o.notes)}</p>` : ''}
        <div class="maz-lemon-actions">
          <label>حالة الطلب:
            <select data-maz-status="${esc(o.id)}" aria-label="حالة طلب ${esc(o.id)}">
              ${Object.entries(MAZ_STATUS).map(([v, l]) => `<option value="${v}"${v === o.status ? ' selected' : ''}>${l}</option>`).join('')}
            </select></label>
          <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${waLink(o.phone_whatsapp, 'السلام عليكم، بخصوص طلبك من مكتبة ماز رقم ' + o.id)}">واتساب للعميل</a>
          ${o.delivery_method === 'pickup' ? '' : `<button type="button" class="btn btn-lemon btn-sm" data-maz-db-task="${esc(o.id)}">مهمة توصيل ليمون دليفري — انسخ</button>`}
        </div>
        ${o.delivery_method === 'pickup' ? '' : `<div class="maz-lemon-task-text" hidden id="task-${esc(o.id)}">${esc(task)}</div>`}
      </article>`;
    }).join('')
      : emptyHTML('لا طلبات واردة بعد', 'أول طلب يتعمل من صفحة مكتبة ماز هيظهر هنا بحالة «جديد».')) +
    '<p style="margin-top:1rem"><a class="btn btn-outline btn-sm" href="/maz-library">فتح صفحة مكتبة ماز</a></p>';
  root.querySelectorAll('[data-maz-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const { error: e2 } = await sb.from('maz_orders')
        .update({ status: sel.value, updated_at: new Date().toISOString() }).eq('id', sel.dataset.mazStatus);
      if (e2) { toastErr('تعذّر تغيير الحالة', e2); return; }
      toastOk('اتحدثت حالة الطلب');
      viewMazOrders(root);
    });
  });
  root.querySelectorAll('[data-maz-db-task]').forEach((b) => {
    b.addEventListener('click', () => {
      const el = document.getElementById('task-' + b.dataset.mazDbTask);
      if (el) { el.hidden = false; }
      const done = () => { b.textContent = 'اتنسخت المهمة — ابعتها للكابتن بعد التأكيد'; };
      if (navigator.clipboard && el) navigator.clipboard.writeText(el.textContent).then(done, () => {});
    });
  });
}
async function viewMazProducts(root) {
  if (!isAdmin()) { root.innerHTML = viewHead('منتجات مكتبة ماز', '') + emptyHTML('للمدير فقط', 'إدارة مكتبة ماز متاحة لحساب مدير مَدار بس.'); return; }
  if (!sb) return mazDbMissing(root, 'منتجات مكتبة ماز');
  const [{ data: products, error }, { data: variants }] = await Promise.all([
    sb.from('maz_products').select('*').order('code'),
    sb.from('maz_product_variants').select('*').order('sort_order'),
  ]);
  if (error) return mazDbMissing(root, 'منتجات مكتبة ماز');
  const byProduct = {};
  (variants || []).forEach((v) => { (byProduct[v.product_id] = byProduct[v.product_id] || []).push(v); });
  const priced = products.filter((p) => p.price_egp != null).length;
  const stocked = (variants || []).filter((v) => v.stock_qty != null).length;
  root.innerHTML = viewHead('منتجات مكتبة ماز',
    'السعر والمخزون الفاضيين يفضلوا «يحدد بعد تأكيد تفاصيل الطلب» في المتجر لحد ما تدخلهم هنا. إلغاء «منشور» يخفي المنتج من المتجر.') +
    `<div class="stats">
      <div class="stat"><b>${products.length}</b><span>منتج</span></div>
      <div class="stat"><b>${(variants || []).length}</b><span>بند تفصيلي</span></div>
      <div class="stat"><b>${priced}</b><span>منتج بسعر مدخل</span></div>
      <div class="stat"><b>${stocked}</b><span>بند بمخزون مدخل</span></div>
    </div>
    <div class="field"><label for="maz-prod-search">ابحث بالاسم أو الكود</label>
    <input id="maz-prod-search" type="search" placeholder="مثال: كراسات أو MAZ-PAP" /></div>
    <div id="maz-prod-list"></div>`;
  const list = $('#maz-prod-list', root);
  const renderList = (q) => {
    const needle = String(q || '').trim().toLowerCase();
    const shown = products.filter((p) => !needle ||
      p.name_ar.toLowerCase().includes(needle) || p.code.toLowerCase().includes(needle));
    list.innerHTML = shown.map((p) => `
      <article class="card maz-order-admin" data-prod="${esc(p.id)}">
        <div class="maz-order-admin-head"><b>${esc(p.name_ar)}</b>
          <span class="chip" dir="ltr">${esc(p.code)}</span>
          <span class="muted">${esc(p.subcategory || '')} · ${(byProduct[p.id] || []).length} بند</span></div>
        <div class="maz-lemon-actions">
          <label>سعر المنتج (ج.م) <input type="number" min="0" step="0.01" data-p-price value="${p.price_egp == null ? '' : esc(p.price_egp)}" placeholder="عند التأكيد" /></label>
          <label><input type="checkbox" data-p-published${p.is_published ? ' checked' : ''} /> منشور في المتجر</label>
          <label><input type="checkbox" data-p-featured${p.is_featured ? ' checked' : ''} /> مختارات ماز</label>
          <button type="button" class="btn btn-outline btn-sm" data-p-save>حفظ المنتج</button>
        </div>
        <details><summary>البنود التفصيلية — سعر ومخزون كل بند</summary>
        ${(byProduct[p.id] || []).map((v) => `
          <div class="maz-lemon-actions" data-variant="${esc(v.id)}">
            <span dir="ltr">${esc(v.code)}</span><span>${esc(v.name_ar)}${v.unit_ar ? ' · ' + esc(v.unit_ar) : ''}</span>
            <label>السعر <input type="number" min="0" step="0.01" data-v-price value="${v.price_egp == null ? '' : esc(v.price_egp)}" placeholder="عند التأكيد" /></label>
            <label>المخزون <input type="number" min="0" step="1" data-v-stock value="${v.stock_qty == null ? '' : esc(v.stock_qty)}" placeholder="غير مدخل" /></label>
            <button type="button" class="btn btn-outline btn-sm" data-v-save>حفظ البند</button>
          </div>`).join('')}
        </details>
      </article>`).join('') || emptyHTML('لا منتجات مطابقة', 'جرّب اسم أو كود تاني.');
    list.querySelectorAll('[data-p-save]').forEach((b) => b.addEventListener('click', async () => {
      const card = b.closest('[data-prod]');
      const price = card.querySelector('[data-p-price]').value;
      const { error: e2 } = await sb.from('maz_products').update({
        price_egp: price === '' ? null : Number(price),
        is_published: card.querySelector('[data-p-published]').checked,
        is_featured: card.querySelector('[data-p-featured]').checked,
        updated_at: new Date().toISOString(),
      }).eq('id', card.dataset.prod);
      if (e2) return toastErr('تعذّر حفظ المنتج', e2);
      toastOk('اتحفظ المنتج');
    }));
    list.querySelectorAll('[data-v-save]').forEach((b) => b.addEventListener('click', async () => {
      const row = b.closest('[data-variant]');
      const price = row.querySelector('[data-v-price]').value;
      const stock = row.querySelector('[data-v-stock]').value;
      const { error: e2 } = await sb.from('maz_product_variants').update({
        price_egp: price === '' ? null : Number(price),
        stock_qty: stock === '' ? null : parseInt(stock, 10),
      }).eq('id', row.dataset.variant);
      if (e2) return toastErr('تعذّر حفظ البند', e2);
      toastOk('اتحفظ البند');
    }));
  };
  renderList('');
  $('#maz-prod-search', root).addEventListener('input', (e) => renderList(e.target.value));
}

/* ---------- الرئيسية: اختصارات سريعة ---------- */
function recentStudents(limit) {
  return [...state.students].sort((a, b) =>
    String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, limit || 8);
}
function studentSubState(sid) {
  const subs = state.subscriptions.filter((x) => x.student_id === sid);
  if (!subs.length) return { label: 'لا اشتراك مسجل', cls: '' };
  const rest = subs.reduce((a, x) => a + subRest(x), 0);
  if (subs.some(subOverdue)) return { label: `متأخر — ${fmtMoney(rest)}`, cls: 'danger' };
  if (rest > 0) return { label: `متبقي — ${fmtMoney(rest)}`, cls: 'warn' };
  return { label: 'خالص', cls: 'green' };
}
function viewHome(root) {
  const overdue = overdueSubs();
  const overdueSum = overdue.reduce((a, s) => a + subRest(s), 0);
  const activeStudents = state.students.filter((s) => s.is_active !== false).length;
  const adminName = state.profile.full_name || state.user.email || '';
  const kpis = [
    ['students', activeStudents, 'إجمالي الطلاب', isAdmin() ? 'طالب نشط في المنظومة' : 'طالب نشط في مجموعاتك', 'students-all', ''],
    ['teacher', state.teachers.length, 'عدد المدرسين', 'معلم مسجل في مَدار', 'teachers', ''],
    ['requests', newRequests().length, 'طلبات التسجيل الجديدة', 'بانتظار المراجعة والاعتماد', 'requests', newRequests().length ? ' alert' : ''],
    ['attendance', todayAbsences().length, 'حالات الغياب اليوم', 'من حصص اليوم المسجلة', 'absences', todayAbsences().length ? ' alert' : ''],
  ];
  const actions = [
    ['requests', 'مراجعة طلبات التسجيل', 'قبول وتسجيل طالب أو تواصل واتساب', 'requests'],
    ['attendance', 'تسجيل الحضور', 'حصة اليوم وحالات كل طالب', 'attendance'],
    ['students', 'متابعة الطلاب', 'بحث وربط الطالب بمجموعة', 'follow'],
    ['wallet', 'تسجيل دفعة', 'اشتراكات ومتأخرات وإيصالات', 'payments'],
    ['reports', 'إنشاء تقرير', 'تقرير ولي أمر بالحضور والاشتراك', 'reports'],
    ['plus', 'إنشاء مجموعة', 'مجموعة جديدة بمواعيدها وسعرها', 'create-group'],
  ];
  const activity = [
    ...state.requests.map((r) => ({
      at: r.created_at || '', ico: 'requests', title: `طلب تسجيل: ${r.student_name || 'طالب'}`,
      meta: [r.subject_name || subjectName(r.subject_id), r.grade_label || r.grade || ''].filter(Boolean).join(' · '),
      status: REQUEST_STATUS[r.status || 'new'] || r.status || '', cls: r.status === 'accepted' ? 'green' : r.status === 'rejected' ? 'danger' : 'warn',
    })),
    ...state.subscriptions.map((x) => ({
      at: x.created_at || x.due_date || '', ico: 'wallet',
      title: `اشتراك: ${studentName(x.student_id)}`,
      meta: [groupName(x.group_id), x.month_label || ''].filter(Boolean).join(' · '),
      status: `${subInfo(x).label} — متبقي ${fmtMoney(subRest(x))}`, cls: subInfo(x).cls,
    })),
    ...state.todayAttendance.map((a) => ({
      at: a.created_at || todayISO(), ico: 'attendance',
      title: `${ATT_LABEL[a.status] || a.status}: ${studentName(a.student_id)}`,
      meta: groupName((state.todaySessions.find((x) => x.id === a.session_id) || {}).group_id),
      status: 'اليوم', cls: a.status === 'absent' ? 'danger' : a.status === 'present' ? 'green' : 'warn',
    })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 7);
  const recent = recentStudents(8);
  root.innerHTML = `
    <section class="welcome" aria-labelledby="welcome-title">
      <img class="welcome-photo" src="assets/hero-students.jpg" alt="" aria-hidden="true" loading="lazy">
      <div class="welcome-copy">
        <h2 id="welcome-title">مرحبًا بك في MADAR ADMIN</h2>
        <p>إدارة منظومتك التعليمية أصبحت أكثر تنظيمًا وسهولة.</p>
      </div>
      <div class="welcome-meta">
        <span>${icon('attendance', 18)} ${esc(fmtDate(todayISO()))}</span>
        <span>${icon('shield', 18)} ${esc(adminName)} — ${esc(ROLE_LABEL[state.profile.role] || state.profile.role)}</span>
      </div>
    </section>
    <div id="ps-control-card"></div>
    <section class="kpi-grid" aria-label="مؤشرات الأداء الرئيسية">
      ${kpis.map(([ico, val, label, sub, nav, cls]) => `
        <button type="button" class="kpi${cls}" data-gonav="${nav}">
          <span class="kpi-ico">${icon(ico, 24)}</span>
          <span class="kpi-body"><b>${val}</b><span>${esc(label)}</span><small>${esc(sub)}</small></span>
        </button>`).join('')}
    </section>
    <section class="panel chart-panel" aria-labelledby="chart-title">
      <div class="panel-head"><h3 id="chart-title">${icon('chart', 20)} نظرة عامة على المنظومة</h3></div>
      <div class="flat-chart">
        ${[['الطلاب النشطون', activeStudents, ''], ['المدرسون', state.teachers.length, 'success'],
           ['المجموعات', state.groups.length, 'gold'], ['طلبات جديدة', newRequests().length, 'error']]
          .map(([label, val, cls]) => {
            const max = Math.max(activeStudents, state.teachers.length, state.groups.length, newRequests().length, 1);
            return `<div class="flat-chart-row"><label>${esc(label)}</label>
              <div class="flat-chart-track"><div class="flat-chart-fill ${cls}" data-w="${Math.round((val / max) * 100)}"></div></div>
              <span class="flat-chart-val">${val}</span></div>`;
          }).join('')}
      </div>
    </section>
    <div class="home-grid">
      <section class="panel quick-panel" aria-labelledby="quick-title">
        <div class="panel-head"><h3 id="quick-title">${icon('chart', 20)} إجراءات سريعة</h3></div>
        <div class="quick-grid">
          ${actions.map(([ico, label, sub, nav]) => `
            <button type="button" class="quick-action" data-gonav="${nav}">
              <span class="ico">${icon(ico, 22)}</span><b>${esc(label)}</b><span>${esc(sub)}</span>
            </button>`).join('')}
        </div>
        <div class="summary-strip" aria-label="ملخص المنظومة">
          <span><b>${state.subjects.length}</b> مادة</span>
          <span><b>${state.groups.length}</b> مجموعة</span>
          <span><b>${state.subscriptions.length}</b> اشتراك</span>
          <span class="${overdue.length ? 'danger-text' : ''}"><b>${overdue.length}</b> متأخر (${fmtMoney(overdueSum)})</span>
        </div>
      </section>
      <section class="panel activity-panel" aria-labelledby="activity-title">
        <div class="panel-head"><h3 id="activity-title">${icon('activity', 20)} النشاط الأخير</h3></div>
        ${activity.length ? `<div class="activity-list">${activity.map((a) => `
          <div class="activity-item"><span class="act-ico">${icon(a.ico, 18)}</span>
            <div class="item-main"><div class="item-title">${esc(a.title)}</div>
              <div class="item-meta"><span>${esc(a.meta)}</span>${a.at ? `<span>${esc(fmtDate(a.at))}</span>` : ''}</div></div>
            <span class="chip ${a.cls}">${esc(a.status)}</span>
          </div>`).join('')}</div>`
        : emptyHTML('لا نشاط مسجل بعد', 'أحدث الطلبات والاشتراكات والحضور ستظهر هنا من البيانات الفعلية.')}
      </section>
    </div>
    <section class="panel recent-panel" aria-labelledby="recent-title">
      <div class="panel-head"><h3 id="recent-title">${icon('students', 20)} أحدث الطلاب</h3>
        <button type="button" class="btn btn-outline btn-sm" data-gonav="students-all">عرض كل الطلاب</button></div>
      ${recent.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>اسم الطالب</th><th>المجموعة</th><th>تاريخ التسجيل</th>
          <th>حالة الاشتراك</th><th>حالة الطالب</th><th>إجراءات</th></tr></thead>
        <tbody>${recent.map((s) => {
          const gs = studentGroups(s.id); const sub = studentSubState(s.id);
          return `<tr>
            <td><b>${esc(s.full_name)}</b>${s.code ? `<small class="cell-sub">${esc(s.code)}</small>` : ''}</td>
            <td>${gs.length ? gs.map((g) => esc(g.name)).join('، ') : 'غير مسجل في مجموعة'}</td>
            <td>${s.created_at ? esc(fmtDate(s.created_at)) : '—'}</td>
            <td><span class="chip ${sub.cls}">${esc(sub.label)}</span></td>
            <td><span class="chip ${s.is_active === false ? 'danger' : 'green'}">${s.is_active === false ? 'غير نشط' : 'نشط'}</span></td>
            <td><div class="row-actions">
              <button type="button" class="btn btn-outline btn-sm" data-report="${esc(s.id)}">تقرير</button>
              <button type="button" class="btn btn-ghost btn-sm" data-assign="${esc(s.id)}">مجموعة</button>
            </div></td></tr>`;
        }).join('')}</tbody></table></div>`
      : emptyHTML('لا يوجد طلاب بعد', 'اعتمد أول طلب تسجيل ليظهر الطالب هنا.')}
    </section>
    ${todayAbsences().length ? `<section class="panel"><div class="panel-head">
      <h3>${icon('alert', 20)} غياب اليوم</h3>
      <button type="button" class="btn btn-outline btn-sm" data-gonav="absences">كل الغياب والتأخيرات</button></div>
      <div class="list">${todayAbsences().map((a) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(studentName(a.student_id))}</div>
          <div class="item-meta"><span>${esc(groupName((state.todaySessions.find((s) => s.id === a.session_id) || {}).group_id))}</span></div>
        </div><div class="item-actions">
          <button type="button" class="btn btn-wa btn-sm" data-absent-wa="${esc(a.student_id)}">رسالة غياب واتساب</button>
        </div></div>`).join('')}</div></section>` : ''}`;
  if (window.MadarPlatformSubs) {
    if (isAdmin()) window.MadarPlatformSubs.mountAdminCard($('#ps-control-card'));
    else window.MadarPlatformSubs.mountTeacherCard($('#ps-control-card'));
    window.MadarPlatformSubs.refreshBadge();
  }
  $$('[data-gonav]', root).forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.gonav === 'create-group') createGroupModal();
    else goNav(b.dataset.gonav);
  }));
  $$('[data-report]', root).forEach((b) => b.addEventListener('click', () => {
    state.reportStudentId = b.dataset.report; go('reports');
  }));
  $$('[data-assign]', root).forEach((b) => b.addEventListener('click', () => assignGroupModal(b.dataset.assign)));
  $$('[data-absent-wa]', root).forEach((b) => b.addEventListener('click', () => absenceWhatsApp(b.dataset.absentWa)));
}

/* ---------- أكاديمي: مواد ومدرسون وحساب (بيانات فعلية محملة) ---------- */
function viewSubjects(root) {
  const qText = state.search.trim();
  const list = state.subjects.filter((s) => !qText || (s.name_ar || '').includes(qText));
  root.innerHTML = `
    ${viewHead('المواد الدراسية', `${state.subjects.length} مادة في منظومة مَدار — المجموعات والمدرسون من البيانات الفعلية.`)}
    ${list.length ? `<div class="card-grid">${list.map((s) => {
      const gs = state.groups.filter((g) => g.subject_id === s.id);
      const ts = state.teachers.filter((t) => t.subject_id === s.id);
      const stu = new Set(gs.flatMap((g) => groupStudents(g.id).map((x) => x.id))).size;
      return `<article class="info-card">
        <span class="info-ico">${icon('book', 24)}</span>
        <h3>${esc(s.name_ar || 'مادة')}</h3>
        <div class="info-stats"><span><b>${gs.length}</b> مجموعة</span>
          <span><b>${ts.length}</b> مدرس</span><span><b>${stu}</b> طالب</span></div>
        ${ts.length ? `<p class="muted small">${ts.map((t) => esc(t.full_name)).join('، ')}</p>` : '<p class="muted small">لا مدرس مسجل لهذه المادة بعد.</p>'}
        <button type="button" class="btn btn-outline btn-sm" data-subject-groups="${esc(s.name_ar || '')}">مجموعات المادة</button>
      </article>`;
    }).join('')}</div>`
    : emptyHTML('لا توجد مواد مطابقة', 'جرّب بحثًا آخر من البحث السريع بالأعلى.')}`;
  $$('[data-subject-groups]', root).forEach((b) => b.addEventListener('click', () => {
    state.search = b.dataset.subjectGroups; goNav('groups');
  }));
}
function viewTeachers(root) {
  const qText = state.search.trim();
  const list = state.teachers.filter((t) => !qText || (t.full_name || '').includes(qText));
  root.innerHTML = `
    ${viewHead('المدرسون', `${state.teachers.length} مدرس مسجل — موادهم ومجموعاتهم من البيانات الفعلية.`)}
    ${list.length ? `<div class="table-wrap panel-table"><table class="data-table">
      <thead><tr><th>المدرس</th><th>المادة</th><th>المجموعات</th><th>الطلاب</th><th>إجراءات</th></tr></thead>
      <tbody>${list.map((t) => {
        const gs = state.groups.filter((g) => g.teacher_id === t.id);
        const stu = new Set(gs.flatMap((g) => groupStudents(g.id).map((x) => x.id))).size;
        return `<tr><td><b>${esc(t.full_name)}</b></td><td>${esc(subjectName(t.subject_id))}</td>
          <td>${gs.length ? gs.map((g) => esc(g.name)).join('، ') : 'لا مجموعات بعد'}</td>
          <td>${stu}</td>
          <td><button type="button" class="btn btn-outline btn-sm" data-teacher-groups="${esc(t.full_name)}">متابعة</button></td></tr>`;
      }).join('')}</tbody></table></div>`
    : emptyHTML('لا يوجد مدرسون مطابقون', 'المدرسون المسجلون في مَدار سيظهرون هنا.')}`;
  $$('[data-teacher-groups]', root).forEach((b) => b.addEventListener('click', () => {
    state.search = b.dataset.teacherGroups; goNav('follow');
  }));
}
function viewAccount(root) {
  const p = state.profile;
  const name = p.full_name || state.user.email || '';
  root.innerHTML = `
    ${viewHead('الحساب والصلاحيات', 'بيانات حسابك الحالي وصلاحياته على الخادم — لا تُعدَّل من هنا.')}
    <section class="panel account-panel">
      <div class="account-head"><span class="avatar avatar-lg">${esc(name.trim().charAt(0) || 'م')}</span>
        <div><h3>${esc(name)}</h3><p class="muted" dir="ltr">${esc(state.user.email || '')}</p></div>
        <span class="chip green">${esc(ROLE_LABEL[p.role] || p.role)}</span></div>
      <dl class="account-grid">
        <div><dt>الدور</dt><dd>${esc(ROLE_LABEL[p.role] || p.role)}</dd></div>
        <div><dt>نطاق الوصول</dt><dd>${isAdmin() ? 'كل الطلبات والطلاب والمجموعات والماليات'
          : 'مادة ' + esc(subjectName(state.teacher && state.teacher.subject_id)) + ' ومجموعاتها فقط'}</dd></div>
        <div><dt>المصادقة</dt><dd>Supabase Auth — بريد إلكتروني وكلمة مرور</dd></div>
        <div><dt>حماية البيانات</dt><dd>صلاحيات RLS على الخادم حسب الدور</dd></div>
      </dl>
      <div class="rep-actions">
        <a class="btn btn-outline" href="/">${icon('platform', 18)} مَدار الرئيسية</a>
        <a class="btn btn-outline" href="/links">${icon('groups', 18)} كل روابط مَدار</a>
        <button type="button" class="btn btn-danger" id="account-logout">${icon('logout', 18)} تسجيل الخروج</button>
      </div>
    </section>`;
  $('#account-logout').addEventListener('click', logout);
}


/* نوع طلب التسجيل: عمود request_type إن وُجد، وإلا من أول الملاحظات */
const REG_TYPE_LABEL = { student: 'طالب', teacher: 'معلم', parent: 'ولي أمر' };
function regTypeOf(r) {
  if (r && REG_TYPE_LABEL[r.request_type]) return r.request_type;
  const m = /^\[طلب تسجيل: (طالب|معلم|ولي أمر)\]/.exec((r && r.note) || '');
  if (m) return { 'طالب': 'student', 'معلم': 'teacher', 'ولي أمر': 'parent' }[m[1]];
  return 'student';
}
/* اختيار المعلم/المجموعة المطلوب في الطلب (أعمدة أو ملاحظات) */
function regChoiceOf(r) {
  let teacher = r.preferred_teacher_name || '';
  let group = r.preferred_group_name || '';
  let schedule = r.preferred_schedule_text || '';
  if (!teacher && !group) {
    const m = /\[المعلم المطلوب: ([^\]|]*)(?:\| المجموعة المطلوبة: ([^\]|]*))?(?:\| المواعيد: ([^\]]*))?\]/.exec(r.note || '');
    if (m) { teacher = (m[1] || '').trim(); group = (m[2] || '').trim(); schedule = (m[3] || '').trim(); }
  }
  if (teacher === 'لسه مش عارف') teacher = '';
  if (group === 'لسه مش عارف') group = '';
  return { teacher, group, schedule };
}
function regChoiceChipHTML(r) {
  const c = regChoiceOf(r);
  if (!c.teacher && !c.group)
    return '<span class="chip">المعلم/المجموعة: حددولي الأنسب</span>';
  return '<span class="chip gold">المعلم المطلوب: ' + esc(c.teacher || '—') +
    (c.group ? ' · المجموعة: ' + esc(c.group) : '') +
    (c.schedule ? ' · ' + esc(c.schedule) : '') + '</span>';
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
      const rtype = regTypeOf(r);
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(r.student_name)} <span class="chip">${esc(REG_TYPE_LABEL[rtype])}</span> <span class="chip ${cls}">${esc(REQUEST_STATUS[st] || st)}</span></div>
        <div class="item-meta">
          <span>${esc(r.subject_name || subjectName(r.subject_id))}</span>
          ${r.stage_label ? `<span>${esc(r.stage_label)}</span>` : ''}
          ${r.grade_label ? `<span>${esc(r.grade_label)}</span>` : ''}
          ${r.parent_name ? `<span>ولي الأمر: ${esc(r.parent_name)}</span>` : ''}
          ${rtype !== 'teacher' ? regChoiceChipHTML(r) : ''}
          <span dir="ltr">${esc(r.phone || '')}</span>
          ${r.note ? `<span>${esc(r.note)}</span>` : ''}
        </div></div>
        <div class="item-actions">
          ${open ? `${rtype !== 'teacher' ? `<button type="button" class="btn btn-coral btn-sm" data-accept="${esc(r.id)}">قبول وتسجيل طالب</button>` : ''}
          <button type="button" class="btn btn-outline btn-sm" data-contacted="${esc(r.id)}">تم التواصل</button>
          <button type="button" class="btn btn-ghost btn-sm" data-reject="${esc(r.id)}" style="color:var(--danger)">رفض</button>` : ''}
          <a class="btn btn-wa btn-sm" target="_blank" rel="noopener"
             href="${esc(waLink(r.phone, rtype === 'teacher'
               ? `السلام عليكم، معكم إدارة «مَدار» بخصوص طلب انضمامك كمعلم (${r.subject_name || ''}).`
               : `السلام عليكم، معكم إدارة «مَدار» بخصوص طلب تسجيل الطالب ${r.student_name} في ${r.subject_name || ''}.`))}">تواصل واتساب</a>
        </div></div>`;
    }).join('')}</div>`
    : emptyHTML('لا توجد طلبات تسجيل', 'طلبات التسجيل الجديدة ستظهر هنا فور وصولها.')}`;
  $$('[data-accept]', root).forEach((b) => b.addEventListener('click', () => {
    const r = state.requests.find((x) => String(x.id) === b.dataset.accept);
    const choice = regChoiceOf(r);
    confirmModal('قبول وتسجيل طالب',
      `سيُنشأ سجل للطالب «${r.student_name}» وولي أمره ويُربطان، ويُعلَّم الطلب مقبولًا.` +
      (choice.group ? ` وسيُسند للمجموعة المطلوبة «${choice.group}»${choice.teacher ? ' مع ' + choice.teacher : ''}.` : ''),
      'قبول وتسجيل', async () => {
        const { data: studentId, error } = await sb.rpc('accept_registration_request', { p_request_id: r.id });
        if (error) throw error;
        /* قبل تشغيل registration-teacher-group.sql لا تُسند الدالة
           للمجموعة؛ نحاول هنا إن توفر المعرّف والصلاحية، دون كسر القبول */
        if (studentId && r.preferred_group_id) {
          await sb.from('group_students')
            .insert({ group_id: r.preferred_group_id, student_id: studentId })
            .then(() => {}, () => {});
        }
        toastOk(`تم تسجيل الطالب «${r.student_name}»` +
          (choice.group ? ` وإسناده لمجموعة «${choice.group}»` : ''));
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
    (s.phone || '').includes(qText) ||
    studentGroups(s.id).some((g) => g.name.includes(qText)));
  const groupsList = state.groups.filter((g) => !qText || g.name.includes(qText) ||
    subjectName(g.subject_id).includes(qText) || teacherName(g.teacher_id).includes(qText));
  const section = state.studentSection || 'follow';
  const sectionTitle = { students: 'الطلاب', groups: 'المجموعات والفصول', follow: 'متابعة الطلاب' }[section];
  root.innerHTML = `
    ${viewHead(sectionTitle,
      `${state.groups.length} مجموعة · ${state.students.length} طالب${isAdmin() ? '' : ' في نطاقك'}`)}
    <div class="tabs" role="tablist" aria-label="أقسام إدارة الطلاب">
      ${[['students','الطلاب'],['groups','المجموعات والفصول'],['follow','متابعة الطلاب']].map(([k,l]) =>
        `<button type="button" role="tab" aria-selected="${section===k}" class="tab${section===k?' active':''}" data-student-section="${k}">${l}</button>`).join('')}
    </div>
    <div class="toolbar"><div class="field">
      <input id="stu-search" type="search" placeholder="ابحث باسم الطالب أو الكود أو الهاتف…" value="${esc(state.search)}">
    </div></div>
    ${section !== 'students' ? `<div class="panel"><div class="panel-head"><h3>المجموعات والفصول (${groupsList.length})</h3>${createGroupBtnHTML()}</div>
      ${groupsList.length ? `<div class="list">${groupsList.map((g) => `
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
      : emptyHTML('لا توجد مجموعات مطابقة', 'اضغط «إنشاء مجموعة» بالأعلى لإنشاء مجموعة من مَدار إدارة نفسها.')}
    </div>` : ''}
    ${section !== 'groups' ? `<h3 class="section-title">الطلاب (${students.length})</h3>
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
    : emptyHTML('لا يوجد طلاب مطابقون', 'جرّب بحثًا آخر، أو اعتمد طلب تسجيل من قسم الطلبات.')}` : ''}`;
  const search = $('#stu-search');
  search.addEventListener('input', () => {
    state.search = search.value;
    const pos = search.selectionStart;
    viewStudents(root);
    const again = $('#stu-search');
    again.focus(); again.setSelectionRange(pos, pos);
  });
  $$('[data-student-section]', root).forEach((b) => b.addEventListener('click', () => {
    state.studentSection = b.dataset.studentSection;
    state.navKey = { students: 'students-all', groups: 'groups', follow: 'follow' }[b.dataset.studentSection];
    renderShell(); renderView();
  }));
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
    <div class="field"><label for="cg-fee">سعر الاشتراك الشهري (ج.م) — اختياري</label>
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
      toastOk(`تم إنشاء مجموعة «${created.name}» سجّل طلابها من المتابعة.`);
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
  `<button type="button" class="btn btn-coral" data-create-group>${esc(label||'إنشاء مجموعة')}</button>`;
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
      toastOk(`تم تسجيل ${s.full_name} في المجموعة`);
      closeModal(); await loadAll(); renderShell(); await renderView();
    } catch (err) { toastErr('تعذّر التسجيل في المجموعة', err); ok.disabled = false; }
  });
}

/* ---------- الحضور والغياب ---------- */
async function viewAttendance(root) {
  if (!state.groups.length) {
    root.innerHTML = viewHead('الحضور والغياب') +
      emptyHTML('لا توجد مجموعات بعد', 'أنشئ أول مجموعة من هنا ثم أسند طلابها وسجّل الحضور.') +
      `<div class="center-actions">${createGroupBtnHTML('إنشاء أول مجموعة')}</div>`;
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
    <div class="panel" id="absences-panel"><div class="panel-head"><h3>الغياب والتأخيرات — غياب اليوم (${todayAbsences().length})</h3></div>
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
      toastOk(`تم حفظ الحضور${absent.length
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
  if (state.attFocus === 'absences') {
    const panel = $('#absences-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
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
    monthName: base.toLocaleDateString('ar-EG-u-nu-latn',{month:'long',year:'numeric'}) };
}
function reportText(student, d) {
  const lines = ['★ تقرير متابعة من «مَدار»',
    `الطالب: ${student.full_name}${student.code?` (كود: ${student.code})`:''}`];
  if (student.grade_label) lines.push(`الصف: ${student.grade_label}${student.stage_label?' — '+student.stage_label:''}`);
  if (d.gs.length) lines.push(`المجموعات: ${d.gs.map((g)=>g.name).join('، ')}`);
  lines.push(`حضور ${d.monthName}:`);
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
      <strong>${esc(d.monthName)}</strong>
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
      <img class="rep-logo" src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="شعار مدار 101 | MADAR101">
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
      <button type="button" class="btn btn-outline btn-lg" id="rep-print">طباعة / حفظ PDF بالشعار</button>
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
      <button type="button" class="tab${tab === 'overdue' ? ' active' : ''}" data-tab="overdue">كشف المتأخرات</button>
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
      toastOk(`تم تسجيل الدفعة رقم الإيصال: ${receipt}` +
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
        (skipped ? ` — وتخطي ${skipped} لهم اشتراك لنفس الشهر.` : ''));
      closeModal(); await loadAll(); renderShell(); await renderView();
    } catch (err) { toastErr('تعذّر إنشاء الاشتراكات', err); btn.disabled = false; }
  });
}

/* ---------- إقلاع ---------- */
(async function boot() {
  if (!sb) {
    renderLogin('مَدار إدارة غير مربوطة بقاعدة البيانات بعد — راجع إعدادات مَدار.');
    return;
  }
  let loggingOut = false;
  window.__madarControlLogout = () => { loggingOut = true; };
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' && !session && state.user && !loggingOut) {
      state.user = null; state.profile = null;
      location.replace('/login?next=' + encodeURIComponent('/control') + '&reason=expired');
    }
  });
  const { data } = await sb.auth.getSession();
  if (data && data.session && data.session.user) {
    await enterControl(data.session.user);
  } else {
    renderLogin('');
  }
})();
