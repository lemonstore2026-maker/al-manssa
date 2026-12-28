/* مَدار — دخول وتسجيل مستقلان على نفس Supabase Auth والصلاحيات.
   لا حسابات مدير من التسجيل العام: المديرون يعيّنهم المدير الرئيسي
   من قسم «الحسابات»، وقاعدة البيانات تمنع أي تصعيد دور. */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const params = new URLSearchParams(location.search);
const pageMode = document.body.dataset.authMode || 'login';
const sb = window.MadarAuth ? window.MadarAuth.createClient() : null;
const NEXT = window.MadarAuth ? window.MadarAuth.safeNext(params.get('next')) : '';
const STAGES = [
  { label:'المرحلة الابتدائية', grades:['الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'],
    subjects:['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'الدراسات الاجتماعية', 'التربية الدينية', 'تكنولوجيا المعلومات والاتصالات', 'المهارات المهنية', 'القيم واحترام الآخر', 'التربية الفنية', 'التربية البدنية والصحية', 'التربية الموسيقية', 'أنشطة التوكاتسو'] },
  { label:'المرحلة الإعدادية', grades:['الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي'],
    subjects:['اللغة العربية','اللغة الإنجليزية','اللغة الفرنسية','اللغة الألمانية','اللغة الإيطالية','اللغة الإسبانية','الرياضيات','العلوم','الدراسات الاجتماعية','التربية الدينية','الحاسب الآلي وتكنولوجيا المعلومات','التربية الفنية'] },
  { label:'المرحلة الثانوية', grades:['الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي'],
    subjects:['اللغة العربية','اللغة الإنجليزية','اللغة الفرنسية','اللغة الألمانية','اللغة الإيطالية','اللغة الإسبانية','الرياضيات','العلوم المتكاملة','الفيزياء','الكيمياء','الأحياء','الجيولوجيا وعلوم البيئة','التاريخ','الجغرافيا','الفلسفة والمنطق','علم النفس والاجتماع','التربية الدينية','التربية الوطنية','الحاسب الآلي','الإحصاء','البرمجة والذكاء الاصطناعي'] },
];
const ALL_SUBJECTS = [...new Set(STAGES.flatMap((s) => s.subjects))];
const ICONS = {
  student:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 4 10 5-10 5L2 9z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v5"/></svg>',
  teacher:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8 21h8M8 9h8M8 12h5"/></svg>',
  parent:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 15.2c2 .3 3.5 1.9 4 4.3"/></svg>',
  shield:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 5.8v5.4c0 4.6 3 7.8 7 9.3 4-1.5 7-4.7 7-9.3V5.8z"/><path d="m9 11.8 2.2 2.2L15.5 9.5"/></svg>',
};
function alertBox(kind, msg) {
  const el = $('#auth-alert');
  if (!el) return;
  el.className = 'auth-alert show ' + kind;
  el.textContent = msg;
}
function clearAlert() { const el = $('#auth-alert'); if (el) { el.className = 'auth-alert'; el.textContent = ''; } }
function passField(name, label, autocomplete, minlength) {
  return `<div class="field"><label for="f-${name}">${label} <span class="req">*</span></label>
    <div class="pass-wrap"><input id="f-${name}" name="${name}" type="password" required autocomplete="${autocomplete}" ${minlength ? `minlength="${minlength}"` : ''}>
    <button type="button" class="pass-toggle" data-pass-toggle="f-${name}" aria-label="إظهار كلمة المرور">إظهار</button></div></div>`;
}
function bindPassToggles(root) {
  (root || document).querySelectorAll('[data-pass-toggle]').forEach((b) => {
    b.addEventListener('click', () => {
      const input = document.getElementById(b.dataset.passToggle);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      b.textContent = show ? 'إخفاء' : 'إظهار';
      b.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
      input.focus();
    });
  });
}
async function destinationFor(user) {
  let role = 'student';
  try {
    const { data } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (data && data.role) role = data.role;
  } catch (e) { /* اللوحة نفسها ستتحقق من الدور على الخادم */ }
  if (NEXT) {
    if (NEXT.startsWith('/control') && !['admin','teacher'].includes(role)) return '/';
    return NEXT;
  }
  return '/';
}
async function goAfterAuth(user) {
  location.replace(await destinationFor(user));
}
async function resolveIdentifier(raw) {
  const v = String(raw || '').trim();
  if (v.includes('@')) return v.toLowerCase();
  /* اسم مستخدم: يُحل من قاعدة البيانات إن فُعّلت supabase/auth-hardening.sql */
  try {
    const { data, error } = await sb.rpc('resolve_login_email', { p_username: v.toLowerCase() });
    if (!error && data) return data;
  } catch (e) { /* نكمل برسالة واضحة */ }
  throw new Error('username_not_found');
}

function renderLogin() {
  const reason = params.get('reason');
  $('#auth-card').innerHTML = `
    <img class="auth-card-logo" src="assets/logo/madar101-horizontal-for-light.svg?v=madar101-20261228" alt="مدار | MADAR101">
    <h1>أهلًا بعودتك إلى مَدار</h1>
    <p class="auth-sub">سجّل دخولك وستنتقل تلقائيًا إلى لوحتك حسب صلاحياتك: مدير، معلم، طالب أو ولي أمر.</p>
    <nav class="auth-tabs" aria-label="الدخول والتسجيل">
      <a class="active" href="/login" aria-current="page">تسجيل الدخول</a>
      <a href="/signup">إنشاء حساب</a>
    </nav>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    <form id="login-form" novalidate>
      <div class="field"><label for="f-identifier">البريد الإلكتروني أو اسم المستخدم <span class="req">*</span></label>
        <input id="f-identifier" name="identifier" required autocomplete="username" dir="ltr" style="text-align:left" placeholder="name@example.com"></div>
      ${passField('password','كلمة المرور','current-password')}
      <div class="auth-row">
        <label class="remember"><input type="checkbox" name="remember" ${window.MadarAuth.remember() ? 'checked' : ''}> تذكرني على هذا الجهاز</label>
        <a class="auth-link" href="/login?mode=forgot">نسيت كلمة المرور؟</a>
      </div>
      <button type="submit" class="btn-auth" id="login-btn">تسجيل الدخول</button>
    </form>
    <p class="auth-foot">جديد في مَدار؟ <a class="auth-link" href="/signup">أنشئ حسابك</a><br>
    <a class="auth-link" href="/">العودة إلى منصة مَدار</a></p>`;
  bindPassToggles();
  if (reason === 'expired') alertBox('info', 'انتهت جلستك لأسباب أمنية — سجّل دخولك مرة أخرى للمتابعة.');
  if (reason === 'unauthorized') alertBox('error', 'هذه المنطقة للمخولين فقط — سجّل دخولك بحساب له الصلاحية المناسبة.');
  if (params.get('error')) alertBox('error', params.get('error'));
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault(); clearAlert();
    const f = e.target, btn = $('#login-btn');
    const identifier = f.elements.identifier.value.trim();
    if (!identifier || !f.elements.password.value) { alertBox('error', 'أدخل البريد الإلكتروني أو اسم المستخدم وكلمة المرور.'); return; }
    window.MadarAuth.setRemember(f.elements.remember.checked);
    btn.disabled = true; btn.textContent = 'جارٍ تسجيل الدخول…';
    try {
      const email = await resolveIdentifier(identifier);
      const { data, error } = await sb.auth.signInWithPassword({ email, password: f.elements.password.value });
      if (error) throw error;
      alertBox('ok', 'تم تسجيل الدخول — جارٍ تحويلك إلى لوحتك…');
      await goAfterAuth(data.user);
    } catch (err) {
      alertBox('error', err && err.message === 'username_not_found'
        ? 'لم نجد اسم المستخدم هذا — جرّب البريد الإلكتروني المسجل في مَدار.'
        : window.MadarAuth.errorMessage(err));
      btn.disabled = false; btn.textContent = 'تسجيل الدخول';
    }
  });
}

function renderForgot() {
  $('#auth-card').innerHTML = `
    <img class="auth-card-logo" src="assets/logo/madar101-horizontal-for-light.svg?v=madar101-20261228" alt="مدار | MADAR101">
    <h1>استعادة كلمة المرور</h1>
    <p class="auth-sub">أدخل بريدك المسجل في مَدار وسنرسل لك رابطًا آمنًا لتعيين كلمة مرور جديدة.</p>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    <form id="forgot-form" novalidate>
      <div class="field"><label for="f-email">البريد الإلكتروني <span class="req">*</span></label>
        <input id="f-email" name="email" type="email" required autocomplete="email" dir="ltr" style="text-align:left"></div>
      <button type="submit" class="btn-auth" id="forgot-btn">إرسال رابط الاستعادة</button>
    </form>
    <p class="auth-foot"><a class="auth-link" href="/login">عودة إلى تسجيل الدخول</a></p>`;
  $('#forgot-form').addEventListener('submit', async (e) => {
    e.preventDefault(); clearAlert();
    const btn = $('#forgot-btn'); btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
    try {
      const { error } = await sb.auth.resetPasswordForEmail(e.target.elements.email.value.trim().toLowerCase(), {
        redirectTo: location.origin + '/login?mode=reset',
      });
      if (error) throw error;
      alertBox('ok', 'إن كان هذا البريد مسجلًا في مَدار فستصلك رسالة فيها رابط تعيين كلمة مرور جديدة. تحقق من البريد الوارد والمزعج.');
    } catch (err) { alertBox('error', window.MadarAuth.errorMessage(err)); }
    btn.disabled = false; btn.textContent = 'إرسال رابط الاستعادة';
  });
}

function renderReset() {
  $('#auth-card').innerHTML = `
    <img class="auth-card-logo" src="assets/logo/madar101-horizontal-for-light.svg?v=madar101-20261228" alt="مدار | MADAR101">
    <h1>تعيين كلمة مرور جديدة</h1>
    <p class="auth-sub">اختر كلمة مرور قوية لحسابك في مَدار.</p>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    <form id="reset-form" novalidate>
      ${passField('password','كلمة المرور الجديدة','new-password',6)}
      ${passField('confirm','تأكيد كلمة المرور','new-password',6)}
      <button type="submit" class="btn-auth" id="reset-btn">حفظ كلمة المرور والدخول</button>
    </form>
    <p class="auth-foot"><a class="auth-link" href="/login">عودة إلى تسجيل الدخول</a></p>`;
  bindPassToggles();
  $('#reset-form').addEventListener('submit', async (e) => {
    e.preventDefault(); clearAlert();
    const f = e.target;
    if (f.elements.password.value !== f.elements.confirm.value) { alertBox('error', 'كلمتا المرور غير متطابقتين.'); return; }
    const btn = $('#reset-btn'); btn.disabled = true; btn.textContent = 'جارٍ الحفظ…';
    try {
      const { data: sess } = await sb.auth.getSession();
      if (!sess.session) throw new Error('expired');
      const { error } = await sb.auth.updateUser({ password: f.elements.password.value });
      if (error) throw error;
      alertBox('ok', 'تم تعيين كلمة المرور — جارٍ تحويلك إلى لوحتك…');
      await goAfterAuth(sess.session.user);
    } catch (err) {
      alertBox('error', window.MadarAuth.errorMessage(err));
      btn.disabled = false; btn.textContent = 'حفظ كلمة المرور والدخول';
    }
  });
}

const SIGNUP_META = {
  student: { label:'طالب', sub:'مجموعاتي ودروسي', title:'إنشاء حساب طالب',
    note:'بعد إنشاء الحساب سيربطه مدير مَدار بسجل الطالب من قسم «الحسابات» لتظهر لك مجموعاتك وحضورك ودروسك.' },
  teacher: { label:'معلم', sub:'مادتي ومجموعاتي', title:'إنشاء حساب معلم',
    note:'حساب المعلم لا يمنح صلاحيات التدريس تلقائيًا: يراجع مدير مَدار طلبك ويربط حسابك بمادتك من «الحسابات»، وبعدها تفتح لوحة المعلم.' },
  parent: { label:'ولي أمر', sub:'متابعة أبنائي', title:'إنشاء حساب ولي أمر',
    note:'بعد إنشاء الحساب سيربطه مدير مَدار بسجل ولي الأمر وأبنائك من «الحسابات» لتظهر لك تقاريرهم وإشعاراتهم.' },
};
function renderSignup() {
  const type = params.get('type') || 'student';
  if (type === 'admin') {
    $('#auth-card').innerHTML = `
      <img class="auth-card-logo" src="assets/logo/madar101-horizontal-for-light.svg?v=madar101-20261228" alt="مدار | MADAR101">
      <div class="admin-closed">${ICONS.shield}
        <h1>حسابات المديرين مغلقة</h1>
        <p class="auth-sub">لا تُنشأ حسابات إدارية من صفحة التسجيل العامة. يعيّن المدير الرئيسي المديرين من داخل مَدار من قسم «الحسابات» فقط.</p>
        <a class="btn-auth" style="display:block;text-decoration:none;text-align:center" href="/login">دخول المدير الحالي</a>
        <p class="auth-foot"><a class="auth-link" href="/signup">إنشاء حساب طالب أو معلم أو ولي أمر</a></p>
      </div>`;
    return;
  }
  const meta = SIGNUP_META[type] || SIGNUP_META.student;
  const active = SIGNUP_META[type] ? type : 'student';
  const typeFields = active === 'teacher' ? `
      <div class="field"><label for="f-subject">المادة التي تدرّسها <span class="req">*</span></label>
        <select id="f-subject" name="teacher_subject" required>
          <option value="">— اختر مادتك الأساسية —</option>
          ${ALL_SUBJECTS.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
        </select></div>`
    : active === 'student' ? `
      <div class="form-row">
        <div class="field"><label for="f-stage">المرحلة <span class="req">*</span></label>
          <select id="f-stage" name="signup_stage" required><option value="">— اختر المرحلة —</option>
          ${STAGES.map((s) => `<option value="${esc(s.label)}">${esc(s.label)}</option>`).join('')}</select></div>
        <div class="field"><label for="f-grade">الصف الدراسي <span class="req">*</span></label>
          <select id="f-grade" name="signup_grade" required disabled><option value="">— اختر المرحلة أولًا —</option></select></div>
      </div>
      <div class="field"><label for="f-subject">المادة المطلوبة <span class="req">*</span></label>
        <select id="f-subject" name="signup_subject" required disabled><option value="">— اختر المرحلة أولًا —</option></select></div>`
    : `
      <div class="field"><label for="f-child">اسم الطالب / الابن</label>
        <input id="f-child" name="child_name" placeholder="اسم ابنك المسجل أو المطلوب تسجيله في مَدار">
        <div class="hint">يساعد الإدارة على ربط حسابك بأبنائك بسرعة.</div></div>`;
  $('#auth-card').innerHTML = `
    <img class="auth-card-logo" src="assets/logo/madar101-horizontal-for-light.svg?v=madar101-20261228" alt="مدار | MADAR101">
    <h1>${meta.title}</h1>
    <p class="auth-sub">${meta.note}</p>
    <nav class="auth-tabs" aria-label="الدخول والتسجيل">
      <a href="/login">تسجيل الدخول</a><a class="active" href="/signup" aria-current="page">إنشاء حساب</a>
    </nav>
    <div class="type-grid" role="navigation" aria-label="نوع الحساب">
      ${Object.keys(SIGNUP_META).map((k) => `<a class="type-card${k === active ? ' active' : ''}" href="/signup?type=${k}">${ICONS[k]}<br>${SIGNUP_META[k].label}<small>${SIGNUP_META[k].sub}</small></a>`).join('')}
    </div>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    <form id="signup-form" novalidate>
      ${typeFields}
      <div class="field"><label for="f-name">الاسم بالكامل <span class="req">*</span></label>
        <input id="f-name" name="full_name" required autocomplete="name"></div>
      <div class="form-row">
        <div class="field"><label for="f-phone">رقم الهاتف</label>
          <input id="f-phone" name="phone" type="tel" autocomplete="tel" placeholder="01xxxxxxxxx"></div>
        <div class="field"><label for="f-username">اسم مستخدم (اختياري)</label>
          <input id="f-username" name="username" autocomplete="username" dir="ltr" style="text-align:left" pattern="[A-Za-z0-9_.-]{3,30}" placeholder="madar.user">
          <div class="hint">لاستخدامه في الدخول بدل البريد.</div></div>
      </div>
      <div class="field"><label for="f-email">البريد الإلكتروني <span class="req">*</span></label>
        <input id="f-email" name="email" type="email" required autocomplete="email" dir="ltr" style="text-align:left"></div>
      ${passField('password','كلمة المرور','new-password',6)}
      <div class="hint" style="margin:-.5rem 0 1rem">6 أحرف على الأقل.</div>
      <button type="submit" class="btn-auth" id="signup-btn">إنشاء حساب ${meta.label}</button>
    </form>
    <p class="auth-foot">لديك حساب؟ <a class="auth-link" href="/login">تسجيل الدخول</a><br>
    <a class="auth-link" href="/">العودة إلى منصة مَدار</a></p>`;
  bindPassToggles();
  if (active === 'student') {
    const stageSel = $('#f-stage'), gradeSel = $('#f-grade'), subjectSel = $('#f-subject');
    stageSel.addEventListener('change', () => {
      const stage = STAGES.find((s) => s.label === stageSel.value);
      gradeSel.disabled = !stage; subjectSel.disabled = !stage;
      gradeSel.innerHTML = stage ? '<option value="">— اختر الصف الدراسي —</option>' + stage.grades.map((g) => `<option>${esc(g)}</option>`).join('') : '<option value="">— اختر المرحلة أولًا —</option>';
      subjectSel.innerHTML = stage ? '<option value="">— اختر المادة —</option>' + stage.subjects.map((s) => `<option>${esc(s)}</option>`).join('') : '<option value="">— اختر المرحلة أولًا —</option>';
    });
  }
  $('#signup-form').addEventListener('submit', async (e) => {
    e.preventDefault(); clearAlert();
    const f = e.target, btn = $('#signup-btn');
    const metaData = {
      full_name: f.elements.full_name.value.trim(),
      phone: f.elements.phone.value.trim(),
      username: f.elements.username.value.trim().toLowerCase(),
      account_type: active,
    };
    if (!metaData.full_name || !f.elements.email.value.trim() || f.elements.password.value.length < 6) {
      alertBox('error', 'أكمل الاسم والبريد الإلكتروني وكلمة مرور من 6 أحرف على الأقل.'); return;
    }
    if (metaData.username && !/^[a-z0-9_.-]{3,30}$/.test(metaData.username)) {
      alertBox('error', 'اسم المستخدم: 3–30 حرفًا إنجليزيًا أو رقمًا أو _ . - فقط.'); return;
    }
    if (active === 'teacher') {
      metaData.requested_subject = f.elements.teacher_subject.value;
      if (!metaData.requested_subject) { alertBox('error', 'اختر المادة التي تدرّسها.'); return; }
    } else if (active === 'student') {
      metaData.requested_stage = f.elements.signup_stage.value;
      metaData.requested_grade = f.elements.signup_grade.value;
      metaData.requested_subject = f.elements.signup_subject.value;
      if (!metaData.requested_stage || !metaData.requested_grade || !metaData.requested_subject) {
        alertBox('error', 'أكمل بيانات الطالب: المرحلة والصف والمادة المطلوبة.'); return;
      }
    } else {
      metaData.child_name = f.elements.child_name.value.trim();
    }
    btn.disabled = true; btn.textContent = 'جارٍ إنشاء الحساب…';
    try {
      const { data, error } = await sb.auth.signUp({
        email: f.elements.email.value.trim().toLowerCase(),
        password: f.elements.password.value,
        options: { data: metaData, emailRedirectTo: location.origin + '/login' },
      });
      if (error) throw error;
      if (data.session && data.user) {
        alertBox('ok', 'تم إنشاء حسابك — جارٍ تحويلك إلى لوحتك…');
        await goAfterAuth(data.user);
      } else {
        alertBox('ok', 'تم إنشاء حسابك — تحقق من بريدك الإلكتروني لتأكيد الحساب وتفعيله، ثم سجّل الدخول. سيعتمد مدير مَدار حسابك ويربطه ببياناتك.');
        btn.disabled = false; btn.textContent = 'إنشاء حساب ' + meta.label;
      }
    } catch (err) {
      alertBox('error', window.MadarAuth.errorMessage(err));
      btn.disabled = false; btn.textContent = 'إنشاء حساب ' + meta.label;
    }
  });
}

(async function boot() {
  if (!sb) {
    $('#auth-card').innerHTML = '<h1>مَدار</h1><p class="auth-sub">صفحة الدخول غير مربوطة بقاعدة البيانات بعد — راجع إعدادات مَدار.</p>';
    return;
  }
  const mode = params.get('mode');
  /* رابط استعادة كلمة المرور يصل بجلسة recovery في الرابط */
  if (pageMode === 'login' && (mode === 'reset' || location.hash.includes('type=recovery'))) { renderReset(); return; }
  if (pageMode === 'login' && mode === 'forgot') { renderForgot(); return; }
  /* مسجل أصلًا؟ حوّله للوحته مباشرة بدل عرض نموذج الدخول */
  try {
    const { data } = await sb.auth.getSession();
    if (data.session && data.session.user && pageMode === 'login') { await goAfterAuth(data.session.user); return; }
  } catch (e) { /* نعرض النموذج */ }
  if (pageMode === 'signup') renderSignup(); else renderLogin();
})();
