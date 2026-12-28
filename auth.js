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

/* ===== الاشتراك بجوجل ووسائل التواصل (2026-12-28) =====
   جوجل عبر Supabase Auth OAuth. فيسبوك معطّل بصدق «قريبًا» حتى
   يُنشأ تطبيق Meta ويمر بالمراجعة. بعد الرجوع من جوجل: الحساب
   المعتمد/المربوط يدخل مباشرة، والجديد/غير المكتمل يكمل بياناته
   ويُحفظ طلب انضمام بانتظار موافقة الإدارة — لا دخول كامل قبلها. */
const GOOGLE_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>';
const FACEBOOK_F = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"/></svg>';
function socialButtonsHTML() {
  return `<div class="social-auth">
    <button type="button" class="btn-social btn-google" data-google-login>${GOOGLE_G}<span>المتابعة بجوجل</span></button>
    <button type="button" class="btn-social btn-facebook" disabled aria-disabled="true" title="الاشتراك بفيسبوك قريبًا">${FACEBOOK_F}<span>المتابعة بفيسبوك</span><em>قريبًا</em></button>
  </div>
  <div class="auth-divider" aria-hidden="true"><span>أو بالبريد الإلكتروني</span></div>`;
}
function bindSocialButtons() {
  document.querySelectorAll('[data-google-login]').forEach((b) => {
    b.addEventListener('click', async () => {
      clearAlert();
      b.disabled = true;
      const label = b.querySelector('span');
      if (label) label.textContent = 'جارٍ التحويل إلى جوجل…';
      try {
        const redirectTo = location.origin + '/login?oauth=1' +
          (NEXT ? '&next=' + encodeURIComponent(NEXT) : '');
        const { error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo, queryParams: { prompt: 'select_account' } },
        });
        if (error) throw error;
      } catch (err) {
        alertBox('error', 'تعذّر بدء الاشتراك بجوجل — قد لا يكون مفعّلًا بعد من الإدارة، أو تحقق من الاتصال وحاول مرة أخرى.');
        b.disabled = false;
        if (label) label.textContent = 'المتابعة بجوجل';
      }
    });
  });
}
function isSocialUser(user) {
  const provider = user && user.app_metadata && user.app_metadata.provider;
  const providers = (user && user.app_metadata && user.app_metadata.providers) || [];
  return ['google', 'facebook'].includes(provider) ||
    providers.some((x) => ['google', 'facebook'].includes(x));
}
async function profileState(user) {
  let profile = null;
  try {
    const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    profile = data || null;
  } catch (e) { /* نكمل بما لدينا */ }
  let linked = false;
  if (profile && ['admin', 'teacher'].includes(profile.role)) linked = true;
  if (!linked) {
    for (const table of ['students', 'teachers', 'parents']) {
      try {
        const { data } = await sb.from(table).select('id').eq('profile_id', user.id).maybeSingle();
        if (data) { linked = true; break; }
      } catch (e) { /* جدول غير متاح: لا نعتبره ربطًا */ }
    }
  }
  const complete = Boolean(profile && profile.requested_role && profile.phone);
  return { profile, linked, complete };
}
function renderPendingApproval(user, profile) {
  const name = (profile && profile.full_name) ||
    (user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) || '';
  $('#auth-card').innerHTML = `
    <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
    <div class="admin-closed">${ICONS.shield}
      <h1>طلبك بانتظار موافقة الإدارة</h1>
      <p class="auth-sub">${name ? 'أهلًا ' + esc(name) + '، ' : ''}وصل طلب انضمامك إلى مدار 101 وهو الآن قيد مراجعة الإدارة. ستتمكن من الدخول الكامل بعد اعتماد حسابك وربطه ببياناتك، وسنتواصل معك على رقم الواتساب الذي سجلته.</p>
      <a class="btn-auth" style="display:block;text-decoration:none;text-align:center" href="/">تصفح مدار 101</a>
      <p class="auth-foot"><button type="button" class="auth-link" id="pending-signout" style="background:none;border:0;font:inherit;cursor:pointer">تسجيل الخروج</button></p>
    </div>`;
  $('#pending-signout').addEventListener('click', async () => {
    try { await sb.auth.signOut(); } catch (e) {}
    location.replace('/login');
  });
}
async function loadGroupOptions() {
  try {
    const { data, error } = await sb.from('public_registration_group_options')
      .select('group_id,group_name,grade_label,schedule_text,subject_name,stage_label,teacher_id,teacher_name')
      .order('group_name');
    if (error) return null;
    return data || [];
  } catch (e) { return null; }
}
function renderCompleteProfile(user, profile) {
  const meta = user.user_metadata || {};
  const fullName = (profile && profile.full_name) || meta.full_name || meta.name || '';
  $('#auth-card').innerHTML = `
    <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
    <h1>أكمل بياناتك</h1>
    <p class="auth-sub">سجلت بجوجل بنجاح${user.email ? ' (' + esc(user.email) + ')' : ''}. أكمل البيانات التالية وسيصل طلبك للإدارة للاعتماد — لا دخول كامل قبل الموافقة.</p>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    <form id="complete-form" novalidate>
      <div class="field"><label>أنا: <span class="req">*</span></label>
        <div class="type-grid" role="radiogroup" aria-label="نوع الحساب">
          ${Object.keys(SIGNUP_META).map((k, i) => `<label class="type-card complete-type${i === 0 ? ' active' : ''}"><input type="radio" name="account_type" value="${k}" ${i === 0 ? 'checked' : ''} style="position:absolute;opacity:0">${ICONS[k]}<br>${SIGNUP_META[k].label}<small>${SIGNUP_META[k].sub}</small></label>`).join('')}
        </div></div>
      <div class="field"><label for="c-name">الاسم بالكامل <span class="req">*</span></label>
        <input id="c-name" name="full_name" required autocomplete="name" value="${esc(fullName)}"></div>
      <div class="field"><label for="c-phone">رقم الواتساب <span class="req">*</span></label>
        <input id="c-phone" name="phone" type="tel" required autocomplete="tel" placeholder="01xxxxxxxxx" value="${esc((profile && profile.phone) || '')}"></div>
      <div data-complete="student">
        <div class="field"><label for="c-parent">اسم ولي الأمر <span class="req">*</span></label>
          <input id="c-parent" name="parent_name" autocomplete="off" placeholder="الاسم بالكامل"></div>
        <div class="form-row">
          <div class="field"><label for="c-stage">المرحلة <span class="req">*</span></label>
            <select id="c-stage" name="stage_label"><option value="">— اختر المرحلة —</option>
            ${STAGES.map((x) => `<option value="${esc(x.label)}">${esc(x.label)}</option>`).join('')}</select></div>
          <div class="field"><label for="c-grade">الصف الدراسي <span class="req">*</span></label>
            <select id="c-grade" name="grade_label" disabled><option value="">— اختر المرحلة أولًا —</option></select></div>
        </div>
        <div class="field"><label for="c-subject">المادة المطلوبة <span class="req">*</span></label>
          <select id="c-subject" name="subject_name" disabled><option value="">— اختر المرحلة أولًا —</option></select></div>
        <div class="form-row">
          <div class="field"><label for="c-teacher">المعلم المفضل</label>
            <select id="c-teacher" name="preferred_teacher" disabled><option value="">لسه مش عارف — حددولي الأنسب</option></select></div>
          <div class="field"><label for="c-group">المجموعة المفضلة</label>
            <select id="c-group" name="preferred_group" disabled><option value="">لسه مش عارف — حددولي الأنسب</option></select></div>
        </div>
        <p class="hint" id="c-choice-note" role="status">اختر المرحلة والصف والمادة أولًا لعرض المعلمين والمجموعات المتاحة.</p>
      </div>
      <div data-complete="teacher" hidden>
        <div class="field"><label for="c-teacher-subject">المادة التي تدرّسها <span class="req">*</span></label>
          <select id="c-teacher-subject" name="teacher_subject"><option value="">— اختر مادتك الأساسية —</option>
          ${ALL_SUBJECTS.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select></div>
      </div>
      <div data-complete="parent" hidden>
        <div class="field"><label for="c-child">اسم الطالب / الابن <span class="req">*</span></label>
          <input id="c-child" name="child_name" placeholder="اسم ابنك المطلوب تسجيله في مدار 101"></div>
        <div class="form-row">
          <div class="field"><label for="c-p-stage">المرحلة <span class="req">*</span></label>
            <select id="c-p-stage" name="parent_stage_label"><option value="">— اختر المرحلة —</option>
            ${STAGES.map((x) => `<option value="${esc(x.label)}">${esc(x.label)}</option>`).join('')}</select></div>
          <div class="field"><label for="c-p-grade">الصف الدراسي <span class="req">*</span></label>
            <select id="c-p-grade" name="parent_grade_label" disabled><option value="">— اختر المرحلة أولًا —</option></select></div>
        </div>
        <div class="field"><label for="c-p-subject">المادة المطلوبة <span class="req">*</span></label>
          <select id="c-p-subject" name="parent_subject_name" disabled><option value="">— اختر المرحلة أولًا —</option></select></div>
      </div>
      <label class="remember" style="align-items:flex-start;line-height:1.8;margin:.4rem 0 1.1rem">
        <input type="checkbox" name="consent" required style="margin-top:.35rem">
        <span>أوافق على استخدام بياناتي ورقم الواتساب للتواصل بشأن التسجيل والمتابعة فقط، كما هو موضح في سياسة الخصوصية.</span></label>
      <button type="submit" class="btn-auth" id="complete-btn">إرسال طلب الانضمام</button>
    </form>
    <p class="auth-foot"><button type="button" class="auth-link" id="complete-signout" style="background:none;border:0;font:inherit;cursor:pointer">تسجيل الخروج</button></p>`;
  $('#complete-signout').addEventListener('click', async () => {
    try { await sb.auth.signOut(); } catch (e) {}
    location.replace('/login');
  });
  const form = $('#complete-form');
  const typeOf = () => form.elements.account_type.value;
  function syncType() {
    const t = typeOf();
    document.querySelectorAll('.complete-type').forEach((c) =>
      c.classList.toggle('active', c.querySelector('input').value === t));
    document.querySelectorAll('[data-complete]').forEach((d) => { d.hidden = d.dataset.complete !== t; });
  }
  form.querySelectorAll('input[name="account_type"]').forEach((r) =>
    r.addEventListener('change', syncType));
  syncType();
  function bindAcademic(stageId, gradeId, subjectId, onChange) {
    const stageSel = $(stageId), gradeSel = $(gradeId), subjectSel = $(subjectId);
    stageSel.addEventListener('change', () => {
      const stage = STAGES.find((x) => x.label === stageSel.value);
      gradeSel.disabled = !stage; subjectSel.disabled = !stage;
      gradeSel.innerHTML = stage ? '<option value="">— اختر الصف الدراسي —</option>' + stage.grades.map((g) => `<option>${esc(g)}</option>`).join('') : '<option value="">— اختر المرحلة أولًا —</option>';
      subjectSel.innerHTML = stage ? '<option value="">— اختر المادة —</option>' + stage.subjects.map((x) => `<option>${esc(x)}</option>`).join('') : '<option value="">— اختر المرحلة أولًا —</option>';
      if (onChange) onChange();
    });
    if (onChange) { gradeSel.addEventListener('change', onChange); subjectSel.addEventListener('change', onChange); }
  }
  let groupOptions = null;
  function syncChoice() {
    const teacherSel = $('#c-teacher'), groupSel = $('#c-group'), note = $('#c-choice-note');
    const unsure = '<option value="">لسه مش عارف — حددولي الأنسب</option>';
    if (!groupOptions) {
      teacherSel.innerHTML = unsure; groupSel.innerHTML = unsure;
      teacherSel.disabled = true; groupSel.disabled = true;
      note.textContent = 'اختيار المعلم والمجموعة غير متاح حاليًا — سيحدد فريق مدار الأنسب لك.';
      return;
    }
    const stage = $('#c-stage').value, grade = $('#c-grade').value, subject = $('#c-subject').value;
    if (!stage || !grade || !subject) {
      teacherSel.innerHTML = unsure; groupSel.innerHTML = unsure;
      teacherSel.disabled = true; groupSel.disabled = true;
      note.textContent = 'اختر المرحلة والصف والمادة أولًا لعرض المعلمين والمجموعات المتاحة.';
      return;
    }
    const matches = groupOptions.filter((x) =>
      x.stage_label === stage && x.grade_label === grade && x.subject_name === subject);
    const teachers = [];
    matches.forEach((x) => {
      if (x.teacher_id && x.teacher_name && !teachers.some((t) => String(t.id) === String(x.teacher_id)))
        teachers.push({ id: x.teacher_id, name: x.teacher_name });
    });
    const prevTeacher = teacherSel.value;
    teacherSel.innerHTML = unsure + teachers.map((t) =>
      `<option value="${esc(t.id)}" data-teacher-name="${esc(t.name)}">${esc(t.name)}</option>`).join('');
    if (teachers.some((t) => String(t.id) === prevTeacher)) teacherSel.value = prevTeacher;
    teacherSel.disabled = !teachers.length;
    const groups = matches.filter((x) => !teacherSel.value || String(x.teacher_id || '') === teacherSel.value);
    groupSel.innerHTML = unsure + groups.map((g) =>
      `<option value="${esc(g.group_id)}" data-group-name="${esc(g.group_name)}" data-teacher-id="${esc(g.teacher_id || '')}" data-teacher-name="${esc(g.teacher_name || '')}" data-schedule="${esc(g.schedule_text || '')}">${esc(g.group_name)}${g.teacher_name ? ' — ' + esc(g.teacher_name) : ''}${g.schedule_text ? ' · ' + esc(g.schedule_text) : ''}</option>`).join('');
    groupSel.disabled = !groups.length;
    note.textContent = matches.length
      ? 'متاح ' + matches.length + ' مجموعة — اختر المعلم أو المجموعة أو سيبها علينا.'
      : 'لا توجد مجموعات متاحة لهذا الاختيار بعد — أرسل الطلب وسيحدد فريق مدار الأنسب.';
  }
  bindAcademic('#c-stage', '#c-grade', '#c-subject', syncChoice);
  bindAcademic('#c-p-stage', '#c-p-grade', '#c-p-subject', null);
  $('#c-teacher').addEventListener('change', syncChoice);
  $('#c-group').addEventListener('change', () => {
    const opt = $('#c-group').selectedOptions[0];
    if (opt && opt.dataset.teacherId) $('#c-teacher').value = opt.dataset.teacherId;
  });
  loadGroupOptions().then((rows) => { groupOptions = rows; syncChoice(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); clearAlert();
    const f = e.target, btn = $('#complete-btn'), type = typeOf();
    const fullName = f.elements.full_name.value.trim();
    const phone = f.elements.phone.value.trim();
    if (!fullName || !phone) { alertBox('error', 'أكمل الاسم بالكامل ورقم الواتساب.'); return; }
    if (!f.elements.consent.checked) { alertBox('error', 'يلزم تأكيد الموافقة على استخدام البيانات للتواصل بشأن التسجيل.'); return; }
    let payload, requested = { requested_role: type };
    if (type === 'teacher') {
      const subject = f.elements.teacher_subject.value;
      if (!subject) { alertBox('error', 'اختر المادة التي تدرّسها.'); return; }
      requested.requested_subject = subject;
      payload = { student_name: fullName, parent_name: null, phone,
        stage_label: null, grade_label: null, subject_id: null, subject_name: subject,
        branch_id: null, status: 'new',
        note: '[طلب تسجيل: معلم] [اشتراك بجوجل: ' + (user.email || '') + ']' };
    } else if (type === 'parent') {
      const child = f.elements.child_name.value.trim();
      const stage = f.elements.parent_stage_label.value;
      const grade = f.elements.parent_grade_label.value;
      const subject = f.elements.parent_subject_name.value;
      if (!child || !stage || !grade || !subject) {
        alertBox('error', 'أكمل اسم الطالب والمرحلة والصف والمادة.'); return;
      }
      Object.assign(requested, { requested_stage: stage, requested_grade: grade, requested_subject: subject });
      payload = { student_name: child, parent_name: fullName, phone,
        stage_label: stage, grade_label: grade, subject_id: null, subject_name: subject,
        branch_id: null, status: 'new',
        note: '[طلب تسجيل: ولي أمر] [اشتراك بجوجل: ' + (user.email || '') + ']' };
    } else {
      const parent = f.elements.parent_name.value.trim();
      const stage = f.elements.stage_label.value;
      const grade = f.elements.grade_label.value;
      const subject = f.elements.subject_name.value;
      if (!parent || !stage || !grade || !subject) {
        alertBox('error', 'أكمل اسم ولي الأمر والمرحلة والصف والمادة.'); return;
      }
      const gOpt = f.elements.preferred_group.selectedOptions[0];
      const tOpt = f.elements.preferred_teacher.selectedOptions[0];
      const teacherId = (gOpt && gOpt.dataset.teacherId) || f.elements.preferred_teacher.value || null;
      const teacherName = (gOpt && gOpt.dataset.teacherName) || (tOpt && tOpt.dataset.teacherName) || null;
      const groupId = f.elements.preferred_group.value || null;
      const groupName = (gOpt && gOpt.dataset.groupName) || null;
      const schedule = (gOpt && gOpt.dataset.schedule) || null;
      Object.assign(requested, { requested_stage: stage, requested_grade: grade, requested_subject: subject });
      payload = { student_name: fullName, parent_name: parent, phone,
        stage_label: stage, grade_label: grade, subject_id: null, subject_name: subject,
        branch_id: null, status: 'new',
        preferred_teacher_id: teacherId, preferred_group_id: groupId,
        preferred_teacher_name: teacherName, preferred_group_name: groupName,
        preferred_schedule_text: schedule,
        note: '[طلب تسجيل: طالب] [المعلم المطلوب: ' + (teacherName || 'لسه مش عارف') +
          ' | المجموعة المطلوبة: ' + (groupName || 'لسه مش عارف') +
          (schedule ? ' | المواعيد: ' + schedule : '') + '] [اشتراك بجوجل: ' + (user.email || '') + ']' };
    }
    btn.disabled = true; btn.textContent = 'جارٍ إرسال الطلب…';
    try {
      const attempt = { ...payload, request_type: type };
      let { error } = await sb.from('registration_requests').insert(attempt);
      for (let i = 0; error && i < 8; i++) {
        const m = /(request_type|preferred_teacher_id|preferred_group_id|preferred_teacher_name|preferred_group_name|preferred_schedule_text)/.exec(error.message || '');
        if (!m || !(m[1] in attempt)) break;
        delete attempt[m[1]];
        ({ error } = await sb.from('registration_requests').insert(attempt));
      }
      if (error) throw error;
      /* حفظ النوع والهاتف على الملف لتراه الإدارة في «الحسابات»
         (يحتاج supabase/google-oauth.sql) — فشله لا يلغي الطلب */
      try {
        await sb.from('profiles').update({ full_name: fullName, phone, ...requested }).eq('id', user.id);
      } catch (e2) { /* الطلب نفسه محفوظ */ }
      try {
        await sb.auth.updateUser({ data: { full_name: fullName, phone, account_type: type,
          requested_subject: requested.requested_subject || null,
          requested_stage: requested.requested_stage || null,
          requested_grade: requested.requested_grade || null } });
      } catch (e3) { /* اختياري */ }
      renderPendingApproval(user, { full_name: fullName });
    } catch (err) {
      alertBox('error', 'تعذّر إرسال طلب الانضمام — تحقق من الاتصال وحاول مرة أخرى.');
      btn.disabled = false; btn.textContent = 'إرسال طلب الانضمام';
    }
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
    <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
    <h1>أهلًا بعودتك إلى مَدار</h1>
    <p class="auth-sub">سجّل دخولك وستنتقل تلقائيًا إلى لوحتك حسب صلاحياتك: مدير، معلم، طالب أو ولي أمر.</p>
    <nav class="auth-tabs" aria-label="الدخول والتسجيل">
      <a class="active" href="/login" aria-current="page">تسجيل الدخول</a>
      <a href="/signup">إنشاء حساب</a>
    </nav>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    ${socialButtonsHTML()}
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
  bindPassToggles(); bindSocialButtons();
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
    <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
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
    <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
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
      <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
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
    <img class="auth-card-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101">
    <h1>${meta.title}</h1>
    <p class="auth-sub">${meta.note}</p>
    <nav class="auth-tabs" aria-label="الدخول والتسجيل">
      <a href="/login">تسجيل الدخول</a><a class="active" href="/signup" aria-current="page">إنشاء حساب</a>
    </nav>
    <div class="type-grid" role="navigation" aria-label="نوع الحساب">
      ${Object.keys(SIGNUP_META).map((k) => `<a class="type-card${k === active ? ' active' : ''}" href="/signup?type=${k}">${ICONS[k]}<br>${SIGNUP_META[k].label}<small>${SIGNUP_META[k].sub}</small></a>`).join('')}
    </div>
    <div class="auth-alert" id="auth-alert" role="alert"></div>
    ${socialButtonsHTML()}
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
  bindPassToggles(); bindSocialButtons();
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
    if (data.session && data.session.user) {
      const user = data.session.user;
      /* رجوع من جوجل/فيسبوك: المعتمد يدخل، والجديد يكمل بياناته
         ويبقى طلبه بانتظار موافقة الإدارة */
      if (params.get('oauth') === '1' || isSocialUser(user)) {
        const st = await profileState(user);
        if (st.linked) { await goAfterAuth(user); return; }
        if (st.complete) { renderPendingApproval(user, st.profile); return; }
        renderCompleteProfile(user, st.profile); return;
      }
      if (pageMode === 'login') { await goAfterAuth(user); return; }
    }
  } catch (e) { /* نعرض النموذج */ }
  if (params.get('error_description')) {
    if (pageMode === 'signup') renderSignup(); else renderLogin();
    alertBox('error', 'تعذّر إتمام الاشتراك بجوجل — حاول مرة أخرى أو سجّل بالبريد الإلكتروني.');
    return;
  }
  if (pageMode === 'signup') renderSignup(); else renderLogin();
})();
