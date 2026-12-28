/* ============================================================
   مَدار | MADAR — اشتراكات المنصة بشقين
   1) اشتراك معلم: يدفع لمَدار مقابل قسمه ومجموعاته وطلابه
      والحضور ومالية طلابه وتقارير ولي الأمر ورفع الشروحات.
   2) اشتراك طالب/ولي أمر: مكتبة المادة العلمية حسب المادة/الصف/الترم
      لطالب غير مشترك مع أي معلم (ولي الأمر يدفع ويدير، الطالب يستخدم).
   منفصل تمامًا عن اشتراكات مجموعات الطلاب المستحقة للمعلم
   (subscriptions/payments) — لا يقرأها ولا يعدّلها.
   قبل تشغيل supabase/platform-subscriptions.sql تظهر رسالة تركيب
   واضحة وأسعار مقترحة للعرض فقط، ولا تنكسر أي صفحة.
   ============================================================ */
(function () {
  'use strict';

  var FALLBACK_PLANS = [
    { code: 'teacher-trial', audience: 'teacher', name_ar: 'التجريبية', description: 'جرّب مَدار كاملة قبل الاشتراك', price_monthly: 0, price_annual: null, duration_days: 14, annual_duration_days: 365, student_limit: 50, scope: 'teacher', is_trial: true, is_active: true, sort_order: 1, features: ['قسمك ومجموعاتك وطلابك', 'الحضور والغياب', 'اشتراكات طلابك ومتأخراتهم', 'تقارير ولي الأمر', 'رفع الشروحات والملفات'] },
    { code: 'teacher-basic', audience: 'teacher', name_ar: 'الأساسية', description: 'للمعلم الذي يبدأ مجموعاته على مَدار', price_monthly: 299, price_annual: 2990, duration_days: 30, annual_duration_days: 365, student_limit: 50, scope: 'teacher', is_trial: false, is_active: true, sort_order: 2, features: ['حتى 50 طالبًا نشطًا', 'قسمك ومجموعاتك وطلابك', 'الحضور والغياب', 'اشتراكات طلابك ومتأخراتهم', 'تقارير ولي الأمر', 'رفع الشروحات والملفات'] },
    { code: 'teacher-pro', audience: 'teacher', name_ar: 'الاحترافية', description: 'للمعلم صاحب المجموعات الكبيرة', price_monthly: 599, price_annual: 5990, duration_days: 30, annual_duration_days: 365, student_limit: 150, scope: 'teacher', is_trial: false, is_active: true, sort_order: 3, features: ['حتى 150 طالبًا نشطًا', 'كل مزايا الأساسية', 'نشر شروحاتك لمشتركي مكتبة مَدار بنسبة تقاسم', 'أولوية الظهور في صفحة مادتك'] },
    { code: 'teacher-academy', audience: 'teacher', name_ar: 'الأكاديمية', description: 'للسناتر والأكاديميات متعددة المجموعات', price_monthly: 999, price_annual: 9990, duration_days: 30, annual_duration_days: 365, student_limit: 400, scope: 'teacher', is_trial: false, is_active: true, sort_order: 4, features: ['حتى 400 طالب نشط', 'كل مزايا الاحترافية', 'مساعدون لمتابعة المجموعات', 'تقارير مالية موسعة'] },
    { code: 'student-subject', audience: 'student', name_ar: 'مادة واحدة', description: 'مكتبة مادة واحدة لصف الطالب', price_monthly: 99, price_annual: 990, duration_days: 30, annual_duration_days: 365, student_limit: null, scope: 'subject', is_trial: false, is_active: true, sort_order: 1, features: ['شروحات وملفات المادة المختارة', 'مراجعات ومذكرات حسب الصف والترم', 'وصول من حساب الطالب مباشرة'] },
    { code: 'student-grade', audience: 'student', name_ar: 'باقة الصف', description: 'مكتبة كل مواد صف الطالب', price_monthly: 249, price_annual: 2490, duration_days: 30, annual_duration_days: 365, student_limit: null, scope: 'grade', is_trial: false, is_active: true, sort_order: 2, features: ['شروحات وملفات كل مواد الصف', 'مراجعات الترم لكل مادة', 'وصول من حساب الطالب مباشرة'] },
    { code: 'student-all', audience: 'student', name_ar: 'الشاملة', description: 'مكتبة مَدار كاملة لكل المواد والصفوف', price_monthly: 399, price_annual: 3990, duration_days: 30, annual_duration_days: 365, student_limit: null, scope: 'all', is_trial: false, is_active: true, sort_order: 3, features: ['كل محتوى مكتبة مَدار', 'كل المواد وكل الصفوف', 'مراجعات شاملة قبل الامتحانات'] }
  ];
  var GRADES = ['الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'].concat(['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي',
    'الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي']);
  var SUBJECTS = ['اللغة العربية', 'اللغة الإنجليزية', 'اللغة الفرنسية', 'اللغة الألمانية',
    'اللغة الإيطالية', 'اللغة الإسبانية', 'الرياضيات', 'العلوم', 'العلوم المتكاملة',
    'الفيزياء', 'الكيمياء', 'الأحياء', 'الجيولوجيا وعلوم البيئة', 'التاريخ', 'الجغرافيا',
    'الدراسات الاجتماعية', 'الفلسفة والمنطق', 'علم النفس والاجتماع', 'التربية الدينية',
    'التربية الوطنية', 'الحاسب الآلي', 'الإحصاء', 'البرمجة والذكاء الاصطناعي', 'التربية الفنية',
    'تكنولوجيا المعلومات والاتصالات', 'المهارات المهنية', 'القيم واحترام الآخر',
    'التربية البدنية والصحية', 'التربية الموسيقية', 'أنشطة التوكاتسو'];
  var TERMS = ['الترم الأول', 'الترم الثاني'];

  var cache = { client: null, ready: null, user: undefined, profile: undefined,
    settings: null, plans: null };

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(n) { return Number(n || 0).toLocaleString('ar-EG-u-nu-latn') + ' ج.م'; }
  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso);
    return isNaN(d) ? String(iso)
      : d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function todayISO() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function addDays(iso, days) {
    var d = new Date((iso || todayISO()) + 'T00:00:00');
    d.setDate(d.getDate() + Number(days || 0));
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function daysLeft(iso) {
    if (!iso) return null;
    return Math.round((new Date(iso + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000);
  }
  function toast(msg) {
    var old = document.querySelector('.ps-toast'); if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'ps-toast'; el.setAttribute('role', 'status'); el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 6000);
  }
  function client() {
    if (!cache.client && window.MadarAuth) cache.client = window.MadarAuth.createClient();
    return cache.client;
  }
  function ready() {
    if (cache.ready !== null) return Promise.resolve(cache.ready);
    var sb = client();
    if (!sb) { cache.ready = false; return Promise.resolve(false); }
    return sb.from('platform_plans').select('id').limit(1).then(function (r) {
      cache.ready = !r.error; return cache.ready;
    }).catch(function () { cache.ready = false; return false; });
  }
  function me(force) {
    if (!force && cache.user !== undefined) {
      return Promise.resolve({ user: cache.user, profile: cache.profile });
    }
    var sb = client();
    if (!sb) return Promise.resolve({ user: null, profile: null });
    return sb.auth.getUser().then(function (r) {
      cache.user = (r.data && r.data.user) || null;
      if (!cache.user) { cache.profile = null; return { user: null, profile: null }; }
      return sb.from('profiles').select('*').eq('id', cache.user.id).maybeSingle()
        .then(function (pr) {
          cache.profile = pr.data || null;
          return { user: cache.user, profile: cache.profile };
        });
    }).catch(function () { return { user: null, profile: null }; });
  }
  function settings() {
    if (cache.settings) return Promise.resolve(cache.settings);
    var fallback = { teacher_share_percent: 70, payment_instructions: '',
      payment_whatsapp: '', enforcement_enabled: false, grace_days: 7,
      prices_are_proposed: true };
    return ready().then(function (ok) {
      if (!ok) { cache.settings = fallback; return fallback; }
      return client().from('platform_settings').select('*').eq('id', 1).maybeSingle()
        .then(function (r) { cache.settings = r.data || fallback; return cache.settings; })
        .catch(function () { cache.settings = fallback; return fallback; });
    });
  }
  function plans(all) {
    return ready().then(function (ok) {
      if (!ok) return FALLBACK_PLANS.slice();
      var q = client().from('platform_plans').select('*')
        .order('audience').order('sort_order');
      if (!all) q = q.eq('is_active', true);
      return q.then(function (r) {
        return (!r.error && r.data && r.data.length) ? r.data : FALLBACK_PLANS.slice();
      }).catch(function () { return FALLBACK_PLANS.slice(); });
    });
  }
  function planFeatures(p) {
    var f = p.features;
    if (Array.isArray(f)) return f;
    try { return JSON.parse(f || '[]'); } catch (e) { return []; }
  }
  function planPrice(p, period) {
    if (p.is_trial || period === 'trial') return 0;
    return period === 'annual'
      ? (p.price_annual != null ? p.price_annual : Number(p.price_monthly || 0) * 10)
      : p.price_monthly;
  }
  function planDays(p, period) {
    return period === 'annual' ? (p.annual_duration_days || 365) : (p.duration_days || 30);
  }
  function subState(s) {
    if (!s) return { key: 'none', label: 'بانتظار تعيين باقة', cls: 'warn' };
    if (s.status === 'cancelled') return { key: 'cancelled', label: 'ملغي', cls: 'danger' };
    var left = daysLeft(s.ends_at);
    if (left >= 0) return { key: 'active', label: 'نشط — باقي ' + left + ' يوم', cls: '' };
    var graceLeft = daysLeft(s.grace_ends_at || s.ends_at);
    if (graceLeft >= 0) return { key: 'grace', label: 'فترة سماح — باقي ' + graceLeft + ' يوم', cls: 'warn' };
    return { key: 'expired', label: 'منتهي', cls: 'danger' };
  }
  function setupHTML() {
    return '<div class="ps-setup" role="status"><b>خطوة تركيب واحدة باقية:</b> ' +
      'شغّل ملف <code>supabase/platform-subscriptions.sql</code> مرة واحدة في ' +
      'Supabase SQL Editor لمشروع مَدار، ثم حدّث الصفحة. حتى ذلك الحين تظهر ' +
      'الباقات المقترحة للعرض فقط ولا تُستقبل طلبات اشتراك، وبقية مَدار تعمل كما هي.</div>';
  }
  function proposedNote(s) {
    return (s && s.prices_are_proposed)
      ? '<div class="ps-note">الأسعار المعروضة مقترحة للإطلاق وقابلة للتعديل من إدارة مَدار قبل الإطلاق الرسمي — اشتراكات مجموعات الطلاب عند معلميهم منفصلة تمامًا عن اشتراكات المنصة هذه.</div>'
      : '';
  }
  function normalizePhone(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.indexOf('0020') === 0) d = d.slice(2);
    if (d.indexOf('20') === 0 && d.length >= 12) return d.slice(0, 12);
    if (d.indexOf('0') === 0) d = d.slice(1);
    if (d.length === 10 && d.charAt(0) === '1') return '20' + d;
    return d;
  }

  /* ---------- مودال خاص بالوحدة (يعمل في المنصة وMADAR ADMIN والأسعار) ---------- */
  function openModal(title, bodyHTML, onSubmit, submitLabel) {
    closeModal();
    var back = document.createElement('div');
    back.className = 'ps-modal-back'; back.id = 'ps-modal-back';
    back.innerHTML = '<div class="ps-modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<h3>' + esc(title) + '</h3><form id="ps-modal-form">' + bodyHTML +
      '<div class="ps-actions"><button type="submit" class="ps-btn">' + esc(submitLabel || 'حفظ') + '</button>' +
      '<button type="button" class="ps-btn ghost" data-ps-close>إلغاء</button></div></form></div>';
    document.body.appendChild(back);
    back.addEventListener('click', function (e) {
      if (e.target === back || e.target.closest('[data-ps-close]')) closeModal();
    });
    var form = back.querySelector('#ps-modal-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      Promise.resolve(onSubmit(new FormData(form), form)).then(function (keep) {
        if (keep !== true) closeModal();
        else if (btn) btn.disabled = false;
      }).catch(function (err) {
        if (btn) btn.disabled = false;
        toast(err && err.message ? err.message : 'تعذّر إتمام العملية — حاول مجددًا.');
      });
    });
    var first = form.querySelector('input,select,textarea');
    if (first) first.focus();
    return form;
  }
  function closeModal() {
    var el = document.getElementById('ps-modal-back');
    if (el) el.remove();
  }
  function field(label, inner, hint) {
    return '<div class="ps-field"><label>' + esc(label) + '</label>' + inner +
      (hint ? '<div class="ps-hint">' + esc(hint) + '</div>' : '') + '</div>';
  }
  function options(list, selected, placeholder) {
    return (placeholder ? '<option value="">' + esc(placeholder) + '</option>' : '') +
      list.map(function (x) {
        var v = typeof x === 'object' ? x.value : x;
        var l = typeof x === 'object' ? x.label : x;
        return '<option value="' + esc(v) + '"' +
          (String(v) === String(selected || '') ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('');
  }

  /* ---------- سجلات المستخدم الحالي ---------- */
  function myRecords() {
    return me().then(function (m) {
      if (!m.user) return { user: null, profile: null };
      var sb = client();
      return Promise.all([
        sb.from('teachers').select('*').eq('profile_id', m.user.id).maybeSingle(),
        sb.from('students').select('*').eq('profile_id', m.user.id).maybeSingle(),
        sb.from('parents').select('*').eq('profile_id', m.user.id).maybeSingle()
      ]).then(function (r) {
        var out = { user: m.user, profile: m.profile,
          teacher: r[0].data || null, student: r[1].data || null,
          parent: r[2].data || null, children: [] };
        if (!out.parent) return out;
        return sb.from('student_parents').select('student_id')
          .eq('parent_id', out.parent.id).then(function (links) {
            var ids = (links.data || []).map(function (x) { return x.student_id; });
            if (!ids.length) return out;
            return sb.from('students').select('*').in('id', ids).then(function (st) {
              out.children = st.data || []; return out;
            });
          });
      });
    });
  }
  function mySubscriptions() {
    return ready().then(function (ok) {
      if (!ok) return [];
      return me().then(function (m) {
        if (!m.user) return [];
        return client().from('platform_subscriptions')
          .select('*, platform_plans(name_ar,code,scope,student_limit)')
          .order('ends_at', { ascending: false })
          .then(function (r) { return r.error ? [] : (r.data || []); });
      });
    });
  }
  function myRequests() {
    return ready().then(function (ok) {
      if (!ok) return [];
      return me().then(function (m) {
        if (!m.user) return [];
        return client().from('platform_subscription_requests')
          .select('*, platform_plans(name_ar,code)')
          .eq('profile_id', m.user.id).order('created_at', { ascending: false })
          .then(function (r) { return r.error ? [] : (r.data || []); });
      });
    });
  }

  /* ---------- طلب اشتراك ---------- */
  function openRequest(plan) {
    return Promise.all([ready(), me(), settings()]).then(function (r) {
      var ok = r[0], m = r[1], s = r[2];
      if (!ok) { toast('اشتراكات المنصة تحتاج خطوة تركيب واحدة أولًا: تشغيل supabase/platform-subscriptions.sql في Supabase SQL Editor.'); return; }
      if (!m.user) {
        var type = plan.audience === 'teacher' ? 'teacher' : 'parent';
        location.href = '/signup?type=' + type + '&next=' + encodeURIComponent('/pricing');
        return;
      }
      return myRecords().then(function (rec) {
        var role = m.profile && m.profile.role;
        if (plan.audience === 'teacher' && role !== 'teacher' && role !== 'admin') {
          toast('باقات المعلمين لحساب معلم — سجّل دخولك بحساب المعلم أو أنشئ حساب «معلم جديد» أولًا.');
          return;
        }
        if (plan.audience === 'student' && role === 'teacher') {
          toast('باقات المكتبة للطالب وولي الأمر — سجّل دخولك بحساب ولي الأمر أو الطالب.');
          return;
        }
        var periodField = plan.is_trial
          ? '<input type="hidden" name="billing_period" value="trial">' +
            field('المدة', '<input value="تجريبي — ' + plan.duration_days + ' يومًا مجانًا" disabled>')
          : field('فترة الاشتراك',
              '<select name="billing_period">' +
              '<option value="monthly">شهري — ' + money(plan.price_monthly) + '</option>' +
              '<option value="annual">سنوي — ' + money(planPrice(plan, 'annual')) + ' (بسعر 10 شهور)</option>' +
              '</select>');
        var scopeFields = '';
        if (plan.audience === 'student') {
          if (rec.children.length) {
            scopeFields += field('الطالب المستفيد',
              '<select name="student_id" required>' +
              options(rec.children.map(function (c) {
                return { value: c.id, label: c.full_name + (c.grade_label ? ' — ' + c.grade_label : '') };
              })) + '</select>');
          } else if (rec.student) {
            scopeFields += '<input type="hidden" name="student_id" value="' + esc(rec.student.id) + '">' +
              field('الطالب المستفيد', '<input value="' + esc(rec.student.full_name) + '" disabled>');
          } else {
            scopeFields += field('اسم الطالب المستفيد',
              '<input name="student_name" required placeholder="الاسم بالكامل">',
              'حسابك غير مرتبط بسجل طالب بعد — ستكمل إدارة مَدار الربط عند اعتماد الطلب.');
          }
          if (plan.scope === 'subject') {
            scopeFields += field('المادة', '<select name="subject_name" required>' +
              options(SUBJECTS, '', '— اختر المادة —') + '</select>');
          }
          if (plan.scope === 'subject' || plan.scope === 'grade') {
            scopeFields += field('الصف الدراسي', '<select name="grade_label" required>' +
              options(GRADES, (rec.student && rec.student.grade_label) || '', '— اختر الصف —') + '</select>');
          }
          scopeFields += field('الترم (اختياري)', '<select name="term_label">' +
            options(TERMS, '', 'كل الترمين') + '</select>');
        }
        var payHTML = plan.is_trial
          ? '<div class="ps-note">الباقة التجريبية مجانية — أرسل الطلب وستفعّله إدارة مَدار بعد مراجعته.</div>'
          : '<div class="ps-note"><b>الدفع يدوي حاليًا:</b> ' +
            esc(s.payment_instructions || 'تواصل مع إدارة المنصة لإتمام الدفع، ثم أرسل الطلب هنا وسيُفعَّل اشتراكك بعد تأكيد الدفع.') +
            '</div>';
        openModal('طلب اشتراك — ' + plan.name_ar,
          periodField + scopeFields +
          field('اسم الدافع', '<input name="payer_name" value="' + esc((m.profile && m.profile.full_name) || '') + '">') +
          field('رقم واتساب للتواصل', '<input name="payer_phone" type="tel" placeholder="01xxxxxxxxx" value="' + esc((m.profile && m.profile.phone) || '') + '">') +
          field('ملاحظة الدفع (اختياري)', '<textarea name="payment_note" placeholder="مثال: حوّلت اليوم من محفظة… / آخر 4 أرقام…"></textarea>') +
          payHTML,
          function (fd) {
            var period = fd.get('billing_period') || 'monthly';
            var studentId = fd.get('student_id') || (rec.student && rec.student.id) || null;
            var child = rec.children.filter(function (c) { return String(c.id) === String(studentId); })[0];
            var note = String(fd.get('payment_note') || '').trim();
            if (fd.get('student_name')) {
              note = ('الطالب: ' + fd.get('student_name') + (note ? ' — ' + note : '')).trim();
            }
            var payload = {
              plan_id: plan.id, audience: plan.audience, profile_id: m.user.id,
              teacher_id: rec.teacher ? rec.teacher.id : null,
              student_id: studentId,
              parent_id: rec.parent ? rec.parent.id : null,
              subject_name: fd.get('subject_name') || null,
              grade_label: fd.get('grade_label') || (child && child.grade_label) ||
                (rec.student && rec.student.grade_label) || null,
              stage_label: (child && child.stage_label) || (rec.student && rec.student.stage_label) || null,
              term_label: fd.get('term_label') || null,
              billing_period: period,
              amount: planPrice(plan, period),
              payer_name: String(fd.get('payer_name') || '').trim() || null,
              payer_phone: String(fd.get('payer_phone') || '').trim() || null,
              payment_note: note || null
            };
            return client().from('platform_subscription_requests')
              .insert(payload).select().single().then(function (ins) {
                if (ins.error) throw ins.error;
                closeModal();
                showRequestSent(plan, payload, s);
                return true;
              });
          }, 'إرسال طلب الاشتراك');
      });
    });
  }
  function showRequestSent(plan, payload, s) {
    var wa = normalizePhone(s && s.payment_whatsapp);
    var text = 'السلام عليكم، أنا ' + (payload.payer_name || '') +
      ' — أرسلت طلب اشتراك في مَدار: باقة «' + plan.name_ar + '» (' +
      (payload.billing_period === 'annual' ? 'سنوي' : payload.billing_period === 'trial' ? 'تجريبي' : 'شهري') +
      ') بمبلغ ' + money(payload.amount) +
      (payload.subject_name ? ' — مادة ' + payload.subject_name : '') +
      (payload.grade_label ? ' — ' + payload.grade_label : '') +
      '. برجاء تأكيد الدفع وتفعيل الاشتراك.';
    openModal('وصل طلبك إلى إدارة مَدار',
      '<p style="line-height:1.9">طلب اشتراكك في باقة <b>' + esc(plan.name_ar) + '</b> (' +
      money(payload.amount) + ') أصبح <b>قيد المراجعة</b>، وسيظهر عدّاده عند إدارة مَدار. ' +
      'يُفعَّل الاشتراك بعد تأكيد الدفع اليدوي — لن يُخصم أي مبلغ تلقائيًا.</p>' +
      (wa
        ? '<div class="ps-actions"><a class="ps-btn wa" target="_blank" rel="noopener" href="https://wa.me/' +
          wa + '?text=' + encodeURIComponent(text) + '">إرسال تأكيد واتساب لإدارة مَدار</a></div>' +
          '<p class="ps-hint" style="color:#5a7478;line-height:1.8">الرسالة مُعدّة جاهزة، والإرسال بضغطة منك — لا يُرسل شيء تلقائيًا.</p>'
        : '<div class="ps-note">تواصل مع إدارة المنصة لإتمام الدفع وتأكيد التفعيل.</div>'),
      function () { return Promise.resolve(); }, 'تمام');
  }

  /* ---------- صفحة الأسعار العامة (تصميم v2 — نفس منطق الاشتراك) ---------- */
  var PSX_ICONS = {
    teacher: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8.5 21l3.5-2 3.5 2M7.5 12.5l3-3 2.5 2.5 3.5-4"/></svg>',
    student: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    crown: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6z"/></svg>'
  };
  var PSX_HERO_ART = '<svg viewBox="0 0 320 240" fill="none" aria-hidden="true" class="psx-art">' +
    '<ellipse cx="160" cy="122" rx="138" ry="46" stroke="#12afa5" stroke-width="2" stroke-dasharray="5 7" opacity=".75" transform="rotate(-14 160 122)"/>' +
    '<ellipse cx="160" cy="122" rx="104" ry="34" stroke="#e9b85b" stroke-width="1.6" opacity=".55" transform="rotate(-14 160 122)"/>' +
    '<circle cx="160" cy="122" r="58" fill="#0e3a42" stroke="#12afa5" stroke-width="2"/>' +
    '<path d="M160 92c-10-8-24-10-36-6v48c12-4 26-2 36 6 10-8 24-10 36-6V86c-12-4-26-2-36 6z" fill="#f4ead5"/>' +
    '<path d="M160 92v48" stroke="#087f83" stroke-width="3"/>' +
    '<path d="M134 100c6-2 12-1 18 2M134 112c6-2 12-1 18 2M168 102c6-3 12-4 18-2M168 114c6-3 12-4 18-2" stroke="#087f83" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M214 52l3.2 8.4L226 64l-8.8 3.6L214 76l-3.2-8.4L202 64l8.8-3.6z" fill="#e9b85b"/>' +
    '<circle cx="52" cy="150" r="17" fill="#123f47" stroke="#e9b85b" stroke-width="2"/>' +
    '<rect x="43" y="140" width="18" height="17" rx="3" stroke="#f4ead5" stroke-width="2.2"/><path d="M43 146h18M48 137v5M56 137v5" stroke="#f4ead5" stroke-width="2.2" stroke-linecap="round"/>' +
    '<circle cx="272" cy="158" r="17" fill="#123f47" stroke="#12afa5" stroke-width="2"/>' +
    '<path d="M264 150h13l-2 16h-13z" fill="#f4ead5"/><path d="M267 155h7M266.5 160h7" stroke="#087f83" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="84" cy="58" r="4" fill="#e9b85b"/><circle cx="252" cy="96" r="3" fill="#12afa5"/><circle cx="104" cy="196" r="3" fill="#12afa5"/></svg>';
  function planCardHTML(p, period) {
    var price = planPrice(p, period);
    var per = p.is_trial ? ' / ' + p.duration_days + ' يومًا'
      : period === 'annual' ? ' / سنة' : ' / شهريًا';
    var featured = p.code === 'teacher-pro' || p.code === 'student-grade';
    var cta = p.audience === 'teacher'
      ? (p.is_trial ? 'ابدأ التجربة المجانية' : 'اختر الباقة')
      : 'اختر الباقة';
    var limit = p.student_limit
      ? 'حتى ' + p.student_limit + ' طالبًا نشطًا'
      : (p.scope === 'subject' ? 'مادة دراسية واحدة'
        : p.scope === 'grade' ? 'كل مواد الصف' : 'كل المواد والصفوف');
    return '<article class="ps-plan psx-plan' + (featured ? ' featured psx-featured' : '') + '" data-plan-code="' + esc(p.code) + '">' +
      (featured ? '<span class="psx-badge">' + PSX_ICONS.crown + 'الخيار المقترح</span>' : '') +
      '<span class="psx-plan-ico">' + (p.audience === 'teacher' ? PSX_ICONS.teacher : PSX_ICONS.student) + '</span>' +
      '<h3>' + esc(p.name_ar) + '</h3>' +
      '<p class="ps-desc">' + esc(p.description || '') + '</p>' +
      '<div class="ps-price psx-price">' + (price ? money(price) : 'مجاني') + '<small>' + esc(per) + '</small></div>' +
      '<span class="ps-chip gold psx-limit">' + esc(limit) + '</span>' +
      '<ul class="psx-feats">' + planFeatures(p).map(function (f) {
        return '<li><span class="psx-check">' + PSX_ICONS.check + '</span>' + esc(f) + '</li>';
      }).join('') + '</ul>' +
      '<button type="button" class="ps-btn psx-cta' + (featured ? ' psx-cta-main' : ' outline') + '" data-ps-request="' + esc(p.code) + '">' + esc(cta) + '</button>' +
      '</article>';
  }
  function psxHas(p, words) {
    var feats = planFeatures(p).join(' ');
    return words.some(function (w) { return feats.indexOf(w) !== -1; });
  }
  function psxCompareHTML(list, audience) {
    var rows = audience === 'teacher' ? [
      ['حد الطلاب النشطين', function (p) { return p.student_limit ? 'حتى ' + p.student_limit : '—'; }],
      ['إدارة القسم والمجموعات والطلاب', function (p) { return psxHas(p, ['مجموعاتك', 'كل مزايا']); }],
      ['متابعة الحضور والغياب', function (p) { return psxHas(p, ['الحضور', 'كل مزايا']); }],
      ['اشتراكات الطلاب ومتأخراتهم', function (p) { return psxHas(p, ['متأخراتهم', 'كل مزايا']); }],
      ['تقارير ولي الأمر', function (p) { return psxHas(p, ['تقارير ولي الأمر', 'كل مزايا']); }],
      ['رفع الشروحات والملفات', function (p) { return psxHas(p, ['رفع الشروحات', 'كل مزايا']); }],
      ['نشر الشروحات لمشتركي المكتبة بنسبة تقاسم', function (p) { return psxHas(p, ['نشر شروحاتك', 'كل مزايا الاحترافية']); }],
      ['أولوية الظهور في صفحة المادة', function (p) { return psxHas(p, ['أولوية الظهور', 'كل مزايا الاحترافية']); }],
      ['مساعدون لمتابعة المجموعات', function (p) { return psxHas(p, ['مساعدون']); }],
      ['تقارير مالية موسعة', function (p) { return psxHas(p, ['تقارير مالية موسعة']); }]
    ] : [
      ['نطاق المحتوى', function (p) { return p.scope === 'subject' ? 'مادة واحدة' : p.scope === 'grade' ? 'كل مواد الصف' : 'كل المواد والصفوف'; }],
      ['الشروحات والملفات', function (p) { return psxHas(p, ['شروحات', 'محتوى مكتبة']); }],
      ['المراجعات والمذكرات', function (p) { return psxHas(p, ['مراجعات']); }],
      ['الوصول من حساب الطالب مباشرة', function (p) { return psxHas(p, ['حساب الطالب', 'كل محتوى']); }]
    ];
    function cell(v) {
      if (v === true) return '<span class="psx-yes" aria-label="متاح">' + PSX_ICONS.check + '</span>';
      if (v === false) return '<span class="psx-no" aria-label="غير متاح">✕</span>';
      return '<span class="psx-val">' + esc(v) + '</span>';
    }
    return '<div class="ps-scroll psx-compare"><table class="ps-table psx-table"><thead><tr><th>' +
      (audience === 'teacher' ? 'مزايا باقات المعلمين' : 'مزايا باقات الطلاب وأولياء الأمور') + '</th>' +
      list.map(function (p) { return '<th>' + esc(p.name_ar) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + esc(r[0]) + '</td>' +
          list.map(function (p) { return '<td>' + cell(r[1](p)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  var PSX_FAQ = [
    ['ما الفرق بين باقات المعلمين؟', 'الفرق الأساسي حد الطلاب النشطين: الأساسية حتى 50 طالبًا، والاحترافية حتى 150 مع نشر شروحاتك لمشتركي المكتبة بنسبة تقاسم وأولوية ظهور في صفحة مادتك، والأكاديمية حتى 400 مع مساعدين لمتابعة المجموعات وتقارير مالية موسعة.'],
    ['كيف أختار الباقة المناسبة؟', 'للمعلم: اختر حسب عدد طلابك النشطين الحالي والمتوقع. للطالب وولي الأمر: مادة واحدة إن كانت الحاجة لمادة بعينها، وباقة الصف لمحتوى صف الطالب كله، والشاملة لكل المواد والصفوف.'],
    ['هل يمكن تغيير الباقة بعد الاشتراك؟', 'نعم، بالتواصل مع إدارة مَدار لترتيب التغيير وتسوية الفرق حسب المدة المتبقية — لا توجد ترقية تلقائية داخل الصفحة حاليًا.'],
    ['كيف يتم تجديد الاشتراك؟', 'حالة اشتراكك وتاريخ انتهائه وزر التجديد ظاهرة دائمًا في لوحتك، والتجديد بطلب جديد ودفع يدوي تؤكده الإدارة. لا خصم تلقائي أبدًا.'],
    ['هل يمكن إلغاء الاشتراك؟', 'يمكنك طلب الإلغاء بالتواصل مع إدارة مَدار، ويُرتَّب أثره حسب المدة المتبقية وسياسة الإدارة المعلنة عند الطلب.'],
    ['ماذا يحدث عند انتهاء الاشتراك؟', 'بياناتك لا تُحذف عند الانتهاء؛ يتوقف الوصول المدفوع حتى التجديد، وتبقى مجموعاتك وطلابك وملفاتك محفوظة لحسابك.'],
    ['كيف يتم تفعيل الاشتراك؟', 'تختار الباقة وترسل طلب الاشتراك من حسابك، ثم تدفع يدويًا حسب تعليمات الإدارة، ويُفعَّل اشتراكك بعد تأكيد الدفع — لن يُخصم أي مبلغ تلقائيًا.'],
    ['هل يمكن تجربة المنصة قبل الاشتراك؟', 'نعم للمعلمين: تجربة مجانية 14 يومًا بحد 50 طالبًا نشطًا لتجربة القسم والمجموعات والحضور والتقارير ورفع الشروحات قبل أي اشتراك مدفوع.']
  ];
  function renderPricing(root, initialTab, highlightPlan) {
    if (!root) return Promise.resolve();
    var tab = initialTab === 'student' ? 'student' : 'teacher';
    var period = 'monthly';
    root.innerHTML = '<div class="ps-wrap"><div class="ps-empty">جارٍ تحميل باقات مَدار…</div></div>';
    return Promise.all([ready(), plans(false), settings(), me()]).then(function (r) {
      var ok = r[0], all = r[1], s = r[2], m = r[3];
      function sorted(audience, trial) {
        return all.filter(function (p) {
          return p.audience === audience && !!p.is_trial === !!trial;
        }).sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
      }
      function sectionHTML(audience) {
        var list = sorted(audience, false);
        var trial = sorted(audience, true)[0];
        var isTeacher = audience === 'teacher';
        return '<section class="psx-section" id="psx-' + audience + '" aria-labelledby="psx-' + audience + '-title">' +
          '<div class="psx-section-head"><h2 id="psx-' + audience + '-title">' +
          (isTeacher ? 'باقات المعلمين' : 'باقات الطلاب وأولياء الأمور') + '</h2><p>' +
          (isTeacher
            ? 'اختر الباقة التي تناسب حجم مجموعاتك واحتياجاتك التعليمية. فلوس اشتراكات طلابك في مجموعاتك لك أنت، منفصلة تمامًا.'
            : 'اختر مستوى الوصول إلى المحتوى التعليمي الذي يناسب احتياجاتك. ولي الأمر يدفع ويدير الاشتراك، والطالب يستخدم المكتبة من حسابه.') +
          '</p></div>' +
          (trial
            ? '<div class="psx-trial"><div><b>جرّب قبل ما تشترك</b><span>تجربة مجانية ' +
              trial.duration_days + ' يومًا بحد ' + trial.student_limit + ' طالبًا نشطًا — ' +
              esc(trial.description || '') + '</span></div>' +
              '<button type="button" class="ps-btn gold" data-ps-request="' + esc(trial.code) + '">ابدأ التجربة المجانية</button></div>'
            : '') +
          (audience === 'teacher'
            ? '<div class="ps-note" style="text-align:center;font-size:1.08rem"><b>فلوس اشتراكات طلابك لك أنت</b> — اشتراك المنصة مقابل أدوات الإدارة فقط، واشتراكات مجموعاتك عندك منفصلة تمامًا.</div>'
            : '<div class="ps-note" style="text-align:center">المحتوى يُنشر تدريجيًا — <a href="/#library">تصفح المكتبة</a> لترى المتاح فعليًا قبل الاشتراك.</div>') +
          '<div class="ps-grid psx-grid">' +
          list.map(function (p) { return planCardHTML(p, period); }).join('') + '</div>' +
          (audience === 'teacher'
            ? '<p class="psx-pick">الفرق بين الباقات ليس عدد الطلاب فقط: الأساسية لإدارة قسمك ومجموعاتك، والاحترافية تضيف نشر شروحاتك لمشتركي المكتبة وأولوية الظهور، والأكاديمية تضيف مساعدين وتقارير مالية موسعة.</p>'
            : '<p class="psx-pick">الفرق بين باقات الطلاب في نطاق المحتوى: مادة واحدة، أو كل مواد الصف، أو المكتبة الشاملة لكل المواد والصفوف.</p>') +
          '<p class="psx-pick">اختر باقتك، وابدأ رحلتك مع مَدار اليوم.</p>' +
          psxCompareHTML(list, audience) + '</section>';
      }
      function draw() {
        root.innerHTML =
          '<div class="psx-page">' +
          '<section class="psx-hero"><div class="psx-hero-text">' +
          '<span class="ps-kicker psx-kicker" dir="ltr">MADAR SUBSCRIPTIONS</span>' +
          '<h1>اشتراكك المناسب...<br><span>يبدأ من هنا</span></h1>' +
          '<p>سواء كنت معلمًا تبحث عن أدوات متكاملة لإدارة مجموعاتك وطلابك، أو طالبًا وولي أمر يريد الوصول إلى المحتوى التعليمي، توفر لك مدار باقات متنوعة تناسب احتياجاتك.</p>' +
          '<p class="psx-hero-msg">اختر اشتراكك، وابدأ رحلتك مع مدار.</p></div>' +
          '<div class="psx-hero-art">' + PSX_HERO_ART + '</div></section>' +
          '<div class="ps-wrap psx-wrap">' + (ok ? '' : setupHTML()) + proposedNote(s) +
          '<section class="psx-audience" aria-labelledby="psx-audience-title">' +
          '<h2 id="psx-audience-title">أنت تستخدم مدار بصفتك...</h2>' +
          '<div class="ps-tabs psx-audience-grid" role="tablist">' +
          '<button type="button" role="tab" aria-selected="' + (tab === 'teacher') + '" class="ps-tab psx-audience-card' + (tab === 'teacher' ? ' active' : '') + '" data-ps-tab="teacher">' +
          '<span class="psx-audience-ico">' + PSX_ICONS.teacher + '</span><b>المعلمون</b>' +
          '<small>أدواتك التعليمية وإدارة مجموعاتك وطلابك في مكان واحد.</small></button>' +
          '<button type="button" role="tab" aria-selected="' + (tab === 'student') + '" class="ps-tab psx-audience-card' + (tab === 'student' ? ' active' : '') + '" data-ps-tab="student">' +
          '<span class="psx-audience-ico">' + PSX_ICONS.student + '</span><b>الطلاب وأولياء الأمور</b>' +
          '<small>الوصول إلى المادة والمحتوى التعليمي وفق باقتك.</small></button></div>' +
          '<div class="ps-period psx-period" role="group" aria-label="فترة الاشتراك">' +
          '<button type="button" class="' + (period === 'monthly' ? 'active' : '') + '" data-ps-period="monthly">شهري</button>' +
          '<button type="button" class="' + (period === 'annual' ? 'active' : '') + '" data-ps-period="annual">سنوي — بسعر 10 شهور</button></div>' +
          '</section>' +
          sectionHTML('teacher') + sectionHTML('student') +
          '<section class="psx-section psx-compare-head"><h2>قارن بين الباقات واختر الأنسب لك</h2>' +
          '<p>جدولا المقارنة أعلى كل قسم مأخوذان من مزايا الباقات الفعلية في النظام.</p></section>' +
          '<div class="ps-card psx-how"><h3>كيف يتم الاشتراك؟</h3>' +
          '<ol><li><b>اختر الباقة</b> واضغط زر الاشتراك.</li>' +
          '<li><b>سجّل</b> حسابك (معلم جديد / ولي أمر) وأرسل طلب الاشتراك من حسابك.</li>' +
          '<li><b>الدفع يدوي</b> بتعليمات الإدارة — لا دفع إلكتروني ولا تجديد تلقائي.</li>' + '<li><b>التفعيل بعد التأكيد</b> من الإدارة، وحالة اشتراكك وتاريخ انتهائه ظاهران في لوحتك.</li>' +
          '</ol>' +
          '<div class="ps-actions">' +
          (m.user
            ? '<a class="ps-btn outline" href="/#library">تصفح مكتبة المادة العلمية</a>'
            : '<a class="ps-btn outline" href="/login?next=' + encodeURIComponent('/pricing') + '">لدي حساب — تسجيل الدخول</a>' +
              '<a class="ps-btn ghost" href="/#library">معاينة المكتبة</a>') +
          '</div></div>' +
          '<section class="psx-section psx-faq" aria-labelledby="psx-faq-title">' +
          '<h2 id="psx-faq-title">هل لديك استفسار عن الاشتراكات؟</h2>' +
          PSX_FAQ.map(function (q) {
            return '<details class="psx-faq-item"><summary>' + esc(q[0]) + '</summary><p>' + esc(q[1]) + '</p></details>';
          }).join('') + '</section>' +
          '<section class="psx-cta"><h2>ابدأ تجربتك مع مدار اليوم</h2>' +
          '<p>اختر الباقة المناسبة لك، واستفد من الأدوات والمحتوى التعليمي المتاح داخل منظومة مدار.</p>' +
          '<div class="ps-actions"><button type="button" class="ps-btn gold" data-ps-goto="teacher">استكشف باقات المعلمين</button>' +
          '<button type="button" class="ps-btn outline" data-ps-goto="student">استكشف باقات الطلاب</button></div></section>' +
          '</div></div>';
        function gotoSection(audience) {
          tab = audience;
          root.querySelectorAll('[data-ps-tab]').forEach(function (b) {
            var on = b.dataset.psTab === audience;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on);
          });
          var target = root.querySelector('#psx-' + audience);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        root.querySelectorAll('[data-ps-tab]').forEach(function (b) {
          b.addEventListener('click', function () { gotoSection(b.dataset.psTab); });
        });
        root.querySelectorAll('[data-ps-goto]').forEach(function (b) {
          b.addEventListener('click', function () { gotoSection(b.dataset.psGoto); });
        });
        root.querySelectorAll('[data-ps-period]').forEach(function (b) {
          b.addEventListener('click', function () { period = b.dataset.psPeriod; draw(); });
        });
        root.querySelectorAll('[data-ps-request]').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = all.filter(function (x) { return x.code === b.dataset.psRequest; })[0];
            if (p) openRequest(p);
          });
        });
      }
      draw();
      if (highlightPlan) {
        var card = root.querySelector('[data-plan-code="' + highlightPlan + '"]');
        if (card) {
          card.classList.add('ps-plan-highlight');
          setTimeout(function () { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
        }
      }
    });
  }

  /* ---------- قسم الاشتراكات البارز في الصفحة الرئيسية ---------- */
  var HOME_ICON_TEACHER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8.5 21l3.5-2 3.5 2M7.5 12.5l3-3 2.5 2.5 3.5-4"/></svg>';
  var HOME_ICON_BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>';
  function homePriceRows(list, audience) {
    return list.filter(function (p) { return p.audience === audience && !p.is_trial; })
      .sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); })
      .map(function (p) {
        return '<li><span class="ps-home-plan-name">' + esc(p.name_ar) +
          (p.student_limit ? '<small>حتى ' + p.student_limit + ' طالبًا نشطًا</small>' : '') +
          '</span><span class="ps-home-plan-price">' + money(planPrice(p, 'monthly')) +
          '<small> / شهر</small></span></li>';
      }).join('');
  }
  function homeSubsHTML(all, s) {
    var trial = all.filter(function (p) { return p.audience === 'teacher' && p.is_trial; })[0];
    return '<div class="ps-home-inner">' +
      '<div class="ps-home-head">' +
      '<span class="ps-home-kicker" dir="ltr">MADAR SUBSCRIPTIONS</span>' +
      '<h2 id="subscriptions-title">اشتراكات مَدار</h2>' +
      '<p>المنصة بشقين: <b>اشتراك للمعلم</b> يدير به قسمه ومجموعاته وطلابه، ' +
      'و<b>اشتراك للطالب وولي الأمر</b> يفتح مكتبة المادة العلمية حتى دون الاشتراك مع معلم بعينه.</p></div>' +
      '<div class="ps-home-grid">' +
      '<article class="ps-home-card ps-home-teacher">' +
      '<div class="ps-home-card-head"><span class="ps-home-ico">' + HOME_ICON_TEACHER + '</span>' +
      '<div><h3>للمعلمين</h3><p>قسمك ومجموعاتك وطلابك ومتابعتك في مكان واحد</p></div>' +
      (trial ? '<span class="ps-chip gold">تجريبي ' + trial.duration_days + ' يومًا مجانًا</span>' : '') +
      '</div>' +
      '<ul class="ps-home-prices">' + homePriceRows(all, 'teacher') + '</ul>' +
      '<ul class="ps-home-feats">' +
      '<li>الحضور والغياب وتقارير ولي الأمر</li>' +
      '<li><b>فلوس اشتراكات طلابك لك أنت</b> — تتابع المستحق والمتأخرات بنفسك</li>' +
      '<li>رفع الشروحات والملفات لقسمك</li>' +
      '<li>نشر شروحاتك لمشتركي المكتبة بنسبة تقاسم</li></ul>' +
      '<div class="ps-actions">' +
      '<a class="ps-btn gold" href="/pricing?tab=teacher' + (trial ? '&plan=' + esc(trial.code) : '') + '">ابدأ التجربة المجانية</a>' +
      '<a class="ps-btn outline" href="/pricing?tab=teacher">كل باقات المعلمين</a></div>' +
      '</article>' +
      '<article class="ps-home-card ps-home-student">' +
      '<div class="ps-home-card-head"><span class="ps-home-ico">' + HOME_ICON_BOOK + '</span>' +
      '<div><h3>للطلاب وأولياء الأمور</h3><p>مكتبة المادة العلمية — ولي الأمر يدفع، والطالب يستخدم</p></div></div>' +
      '<ul class="ps-home-prices">' + homePriceRows(all, 'student') + '</ul>' +
      '<ul class="ps-home-feats">' +
      '<li>محتوى يُنشر تدريجيًا حسب المادة والصف والترم — تصفح المكتبة أولًا لترى المتاح فعليًا قبل الاشتراك</li>' +
      '<li>حتى لو الطالب غير مشترك مع أي معلم</li>' +
      '<li>وصول من حساب الطالب مباشرة</li>' +
      '<li>محتوى معتمد من مَدار ومن معلمين اختاروا النشر — لا وعود بملفات غير موجودة</li></ul>' +
      '<div class="ps-actions">' +
      '<a class="ps-btn" href="/pricing?tab=student">اشترك في المكتبة</a>' +
      '<a class="ps-btn outline" href="#library">تصفح المكتبة</a></div>' +
      '</article></div>' +
      proposedNote(s) +
      '</div>';
  }
  function mountHomeSubs(root) {
    if (!root) return Promise.resolve();
    /* عرض فوري من نفس مصدر الباقات الاحتياطي، ثم تحديث ببيانات
       قاعدة البيانات بعد تشغيل SQL حتى لا تتضارب الأسعار مع /pricing. */
    root.innerHTML = homeSubsHTML(FALLBACK_PLANS.slice(),
      { prices_are_proposed: true });
    return Promise.all([plans(false), settings()]).then(function (r) {
      if (document.contains(root)) root.innerHTML = homeSubsHTML(r[0], r[1]);
    }).catch(function () { /* تبقى النسخة الاحتياطية ظاهرة */ });
  }

  /* ---------- بطاقة حالة اشتراك المعلم ---------- */
  function teacherStudentCount(teacherId) {
    var sb = client();
    return sb.from('groups').select('id').eq('teacher_id', teacherId).then(function (g) {
      var ids = (g.data || []).map(function (x) { return x.id; });
      if (!ids.length) return 0;
      return sb.from('group_students').select('student_id').in('group_id', ids)
        .then(function (r) {
          var set = {};
          (r.data || []).forEach(function (x) { set[x.student_id] = 1; });
          return Object.keys(set).length;
        });
    }).catch(function () { return 0; });
  }
  function teacherCardHTML(sub, count, enforced) {
    var st = subState(sub);
    var plan = sub && sub.platform_plans;
    var limit = plan && plan.student_limit;
    var pct = limit ? Math.min(100, Math.round(count / limit * 100)) : 0;
    return '<div class="ps-card" aria-label="حالة اشتراكي في مَدار">' +
      '<h3>اشتراكي في مَدار <span class="ps-chip ' + st.cls + '">' + esc(st.label) + '</span></h3>' +
      '<div class="ps-meta">' +
      '<span>الباقة: <b>' + esc(plan ? plan.name_ar : 'لا باقة معيّنة بعد') + '</b></span>' +
      (sub ? '<span>ينتهي: <b>' + esc(fmtDate(sub.ends_at)) + '</b></span>' : '') +
      (sub && sub.grace_ends_at && st.key !== 'active'
        ? '<span>نهاية فترة السماح: <b>' + esc(fmtDate(sub.grace_ends_at)) + '</b></span>' : '') +
      '<span>طلابك النشطون: <b>' + count + (limit ? ' / ' + limit : '') + '</b></span>' +
      '</div>' +
      (limit ? '<div class="ps-progress" style="margin-top:.6rem"><i style="width:' + pct + '%"></i></div>' : '') +
      (!sub
        ? '<p style="line-height:1.9;color:#33565a">أنت من معلمي مَدار القائمين — لن يُقفل حسابك فجأة وبياناتك محفوظة. اختر باقة أو ابدأ بالتجريبية المجانية لتثبيت اشتراكك.' +
          (enforced ? '' : ' إلزام الاشتراك غير مفعّل حاليًا من الإدارة.') + '</p>'
        : st.key === 'grace' || st.key === 'expired'
          ? '<p style="line-height:1.9;color:#33565a">بياناتك ومجموعاتك محفوظة كما هي ولا تُحذف أبدًا — جدّد اشتراكك لتستمر في إضافة الطلاب والمجموعات.</p>'
          : '') +
      '<div class="ps-actions">' +
      '<a class="ps-btn gold" href="/pricing">' + (sub ? 'تجديد / ترقية الباقة' : 'اختر باقتك — ابدأ مجانًا') + '</a>' +
      '<a class="ps-btn outline" href="/#library">مكتبة المادة العلمية</a></div></div>';
  }
  function mountTeacherCard(el) {
    if (!el) return Promise.resolve();
    return Promise.all([ready(), myRecords(), settings()]).then(function (r) {
      if (!r[0]) { el.innerHTML = setupHTML(); return; }
      var rec = r[1];
      if (!rec.teacher) { el.innerHTML = ''; return; }
      return Promise.all([mySubscriptions(), teacherStudentCount(rec.teacher.id)])
        .then(function (x) {
          var sub = x[0].filter(function (s) { return s.audience === 'teacher'; })[0] || null;
          el.innerHTML = teacherCardHTML(sub, x[1], r[2].enforcement_enabled);
        });
    }).catch(function () { el.innerHTML = ''; });
  }
  function mountAdminCard(el) {
    if (!el) return Promise.resolve();
    return ready().then(function (ok) {
      if (!ok) { el.innerHTML = setupHTML(); return; }
      return client().from('platform_subscription_requests')
        .select('id', { count: 'exact', head: true }).eq('status', 'pending')
        .then(function (r) {
          var n = r.count || 0;
          el.innerHTML = '<div class="ps-card"><h3>اشتراكات المنصة ' +
            (n ? '<span class="ps-chip danger">' + n + ' طلب معلق</span>' : '<span class="ps-chip">لا طلبات معلقة</span>') +
            '</h3><p style="line-height:1.9;color:#33565a;margin:.3rem 0">اشتراكات المعلمين ومكتبة الطلاب — منفصلة عن مالية المجموعات المستحقة للمعلمين.</p>' +
            '<div class="ps-actions"><button type="button" class="ps-btn" data-ps-admin-go>فتح إدارة اشتراكات المنصة</button>' +
            '<a class="ps-btn outline" href="/pricing">صفحة الأسعار</a></div></div>';
          var b = el.querySelector('[data-ps-admin-go]');
          if (b) b.addEventListener('click', function () {
            if (typeof go === 'function') go('platform-subs');
            else location.href = '/#platform-subs';
          });
          updateBadges(n);
        });
    }).catch(function () { el.innerHTML = ''; });
  }
  function updateBadges(n) {
    document.querySelectorAll('[data-ps-pending-badge]').forEach(function (b) {
      b.textContent = n || '';
      b.style.display = n ? '' : 'none';
    });
  }
  function refreshBadge() {
    return ready().then(function (ok) {
      if (!ok) return 0;
      return me().then(function (m) {
        if (!m.profile || m.profile.role !== 'admin') return 0;
        return client().from('platform_subscription_requests')
          .select('id', { count: 'exact', head: true }).eq('status', 'pending')
          .then(function (r) { updateBadges(r.count || 0); return r.count || 0; });
      });
    }).catch(function () { return 0; });
  }

  /* فحص قبل إضافة مجموعة/طالب من الواجهة (والحارس الحقيقي trigger في القاعدة) */
  function checkTeacherCanAdd() {
    return Promise.all([ready(), settings(), myRecords()]).then(function (r) {
      if (!r[0] || !r[1].enforcement_enabled || !r[2].teacher) return { ok: true };
      return Promise.all([mySubscriptions(), teacherStudentCount(r[2].teacher.id)])
        .then(function (x) {
          var sub = x[0].filter(function (s) { return s.audience === 'teacher'; })[0] || null;
          var st = subState(sub);
          if (!sub) return { ok: false, message: 'اشتراكك في مَدار بانتظار تعيين باقة — اختر باقة من «اشتراكي في مَدار» ثم حاول مجددًا. بياناتك محفوظة كما هي.' };
          if (st.key === 'expired' || st.key === 'cancelled') {
            return { ok: false, message: 'انتهى اشتراكك في مَدار وانتهت فترة السماح — جدّد اشتراكك من «اشتراكي في مَدار» لتتمكن من إضافة طلاب أو مجموعات. بياناتك محفوظة كما هي.' };
          }
          var limit = sub.platform_plans && sub.platform_plans.student_limit;
          if (limit && x[1] >= limit) {
            return { ok: false, message: 'وصلت لحد طلاب باقتك في مَدار (' + limit + ' طالب) — رقِّ باقتك من «اشتراكي في مَدار» لإضافة طلاب جدد.' };
          }
          return { ok: true };
        });
    }).catch(function () { return { ok: true }; });
  }

  /* ---------- لوحة المعلم: اشتراكه واستحقاق محتواه ---------- */
  function renderTeacher(root) {
    root.innerHTML = '<div class="ps-empty">جارٍ تحميل اشتراكك في مَدار…</div>';
    return Promise.all([ready(), myRecords(), settings()]).then(function (r) {
      if (!r[0]) { root.innerHTML = '<h2>اشتراكي في مَدار</h2>' + setupHTML(); return; }
      var rec = r[1], s = r[2];
      if (!rec.teacher) {
        root.innerHTML = '<h2>اشتراكي في مَدار</h2><div class="ps-empty">حسابك غير مرتبط بسجل معلم بعد — تواصل مع إدارة مَدار لربطه بمادتك، ثم اختر باقتك من <a href="/pricing">صفحة الأسعار</a>.</div>';
        return;
      }
      return Promise.all([
        mySubscriptions(), myRequests(), teacherStudentCount(rec.teacher.id),
        client().from('platform_content_earnings').select('*')
          .eq('teacher_id', rec.teacher.id).order('created_at', { ascending: false }),
        plans(false)
      ]).then(function (x) {
        var sub = x[0].filter(function (y) { return y.audience === 'teacher'; })[0] || null;
        var earnings = x[3].data || [];
        var accrued = earnings.filter(function (e) { return e.status === 'accrued'; })
          .reduce(function (a, e) { return a + Number(e.teacher_amount || 0); }, 0);
        var paid = earnings.filter(function (e) { return e.status === 'paid'; })
          .reduce(function (a, e) { return a + Number(e.teacher_amount || 0); }, 0);
        var reqLabel = { pending: 'قيد المراجعة', approved: 'معتمد', rejected: 'مرفوض', cancelled: 'ملغي' };
        root.innerHTML = '<h2>اشتراكي في مَدار</h2>' +
          teacherCardHTML(sub, x[2], s.enforcement_enabled) +
          '<div class="ps-card"><h3>استحقاق محتواي في مكتبة مَدار</h3>' +
          '<p style="line-height:1.9;color:#33565a">عند نشر شرح من ملفاتك لمشتركي المكتبة (زر «نشر في المكتبة» على الملف نفسه، باختيارك الصريح لكل ملف) ' +
          'يُسجَّل استحقاقك بنسبة <b>' + esc(s.teacher_share_percent) + '%</b> من اشتراكات المكتبة ذات الصلة. ' +
          '«مستحق» يعني مسجلًا لصالحك ولم يُدفع بعد، ولا يتحول إلى «مدفوع» إلا عند الدفع فعلًا.</p>' +
          '<div class="ps-stats">' +
          '<div class="ps-stat"><b>' + money(accrued) + '</b><span>مستحق لم يُدفع بعد</span></div>' +
          '<div class="ps-stat"><b>' + money(paid) + '</b><span>مدفوع لك فعلًا</span></div></div>' +
          (earnings.length
            ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>الفترة</th><th>إجمالي الاشتراك</th><th>نسبتك</th><th>استحقاقك</th><th>الحالة</th></tr></thead><tbody>' +
              earnings.map(function (e) {
                return '<tr><td>' + esc(e.period_label || fmtDate(e.created_at)) + '</td><td>' + money(e.gross_amount) +
                  '</td><td>' + esc(e.teacher_share_percent) + '%</td><td>' + money(e.teacher_amount) +
                  '</td><td><span class="ps-chip ' + (e.status === 'paid' ? '' : 'warn') + '">' +
                  (e.status === 'paid' ? 'مدفوع' : e.status === 'cancelled' ? 'ملغي' : 'مستحق') + '</span></td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="ps-empty">لا استحقاقات مسجلة بعد — انشر شرحًا في المكتبة من ملفات مادتك، وستظهر استحقاقاتك هنا عند اشتراك طلاب في المكتبة.</div>') +
          '</div>' +
          '<div class="ps-card"><h3>طلبات اشتراكي</h3>' +
          (x[1].length
            ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>الباقة</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
              x[1].map(function (q) {
                return '<tr><td>' + esc(q.platform_plans ? q.platform_plans.name_ar : '') + '</td><td>' + money(q.amount) +
                  '</td><td>' + esc(reqLabel[q.status] || q.status) + '</td><td>' + esc(fmtDate(q.created_at)) + '</td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="ps-empty">لا طلبات بعد. <a href="/pricing">اختر باقتك من صفحة الأسعار</a> — والتجريبية مجانية 14 يومًا.</div>') +
          '</div>' +
          '<h3 style="color:#0b3b3e">باقات المعلمين</h3><div class="ps-grid">' +
          x[4].filter(function (p) { return p.audience === 'teacher'; })
            .map(function (p) { return planCardHTML(p, 'monthly'); }).join('') + '</div>';
        root.querySelectorAll('[data-ps-request]').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = x[4].filter(function (y) { return y.code === b.dataset.psRequest; })[0];
            if (p) openRequest(p);
          });
        });
      });
    });
  }

  /* ---------- مكتبة المادة العلمية ---------- */
  function renderLibrary(root) {
    root.innerHTML = '<div class="ps-wrap"><div class="ps-empty">جارٍ تحميل مكتبة مَدار…</div></div>';
    return Promise.all([ready(), me(), settings()]).then(function (r) {
      var ok = r[0], m = r[1];
      if (!ok) {
        root.innerHTML = '<div class="ps-wrap"><div class="ps-head"><h2>مكتبة مَدار للمادة العلمية</h2>' +
          '<p>شروحات وملفات ومراجعات حسب المادة والصف والترم، باشتراك طالب/ولي أمر مستقل عن أي معلم.</p></div>' +
          setupHTML() +
          '<div class="ps-empty">لا يوجد محتوى مكتبة منشور بعد — قريبًا. عند اعتماد مَدار أول محتوى أو نشر معلم لشرحه باختياره سيظهر هنا. الأسعار المعروضة مقترحة للإطلاق.<div class="ps-actions" style="justify-content:center"><a class="ps-btn outline" href="/#branches">تصفح المواد الدراسية</a><a class="ps-btn gold" href="/pricing">باقات المكتبة</a></div></div></div>';
        return;
      }
      var sb = client();
      return Promise.all([
        sb.from('library_catalog').select('*').order('created_at', { ascending: false }),
        sb.from('subject_files').select('id,file_path')
          .or('library_opt_in.eq.true,library_approved.eq.true'),
        mySubscriptions()
      ]).then(function (x) {
        var catalog = x[0].data || [];
        var entitled = {};
        (x[1].data || []).forEach(function (f) { entitled[f.id] = f.file_path; });
        var mySub = x[2].filter(function (s) { return s.audience === 'student'; })[0] || null;
        var st = subState(mySub);
        var subjects = [];
        catalog.forEach(function (f) { if (subjects.indexOf(f.subject_name) < 0) subjects.push(f.subject_name); });
        function draw(filterSubject, filterGrade, q) {
          var list = catalog.filter(function (f) {
            return (!filterSubject || f.subject_name === filterSubject) &&
              (!filterGrade || f.grade_label === filterGrade) &&
              (!q || String(f.title || f.file_name || '').indexOf(q) >= 0);
          });
          root.innerHTML = '<div class="ps-wrap">' +
            '<div class="ps-head"><span class="ps-kicker">MADAR LIBRARY</span>' +
            '<h2>مكتبة مَدار للمادة العلمية</h2>' +
            '<p>محتوى تعتمده مَدار وشروحات ينشرها معلموها باختيارهم لمشتركي المكتبة — حسب المادة والصف والترم.</p></div>' +
            (mySub
              ? '<div class="ps-card"><h3>اشتراك مكتبتك <span class="ps-chip ' + st.cls + '">' + esc(st.label) + '</span></h3>' +
                '<div class="ps-meta"><span>الباقة: <b>' + esc(mySub.platform_plans ? mySub.platform_plans.name_ar : '') + '</b></span>' +
                (mySub.subject_name ? '<span>المادة: <b>' + esc(mySub.subject_name) + '</b></span>' : '') +
                (mySub.grade_label ? '<span>الصف: <b>' + esc(mySub.grade_label) + '</b></span>' : '') +
                '<span>ينتهي: <b>' + esc(fmtDate(mySub.ends_at)) + '</b></span></div>' +
                '<div class="ps-actions"><a class="ps-btn gold" href="/pricing">تجديد / ترقية</a></div></div>'
              : '<div class="ps-card"><h3>لست مشتركًا في المكتبة بعد</h3>' +
                '<p style="line-height:1.9;color:#33565a">المعاينة بالأسفل صادقة: العناوين ظاهرة، والملفات نفسها لا تُفتح إلا باشتراك مكتبة نشط يغطي المادة والصف — الحماية على الخادم لا بإخفاء الزر.</p>' +
                '<div class="ps-actions"><a class="ps-btn gold" href="/pricing">اشترك في المكتبة</a>' +
                (m.user ? '' : '<a class="ps-btn outline" href="/signup?type=parent">إنشاء حساب ولي أمر</a>') + '</div></div>') +
            '<div class="ps-card"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:.8rem">' +
            field('المادة', '<select id="ps-lib-subject">' + options(subjects, filterSubject, 'كل المواد') + '</select>') +
            field('الصف', '<select id="ps-lib-grade">' + options(GRADES, filterGrade, 'كل الصفوف') + '</select>') +
            field('بحث', '<input id="ps-lib-q" type="search" placeholder="عنوان الشرح…" value="' + esc(q || '') + '">') +
            '</div></div>' +
            (list.length
              ? '<div class="ps-lib-grid">' + list.map(function (f) {
                  var open = entitled[f.id];
                  return '<article class="ps-lib-item' + (open ? '' : ' ps-locked') + '">' +
                    '<span class="ps-chip gold">' + esc(f.subject_name || '') + '</span>' +
                    '<h4>' + esc(f.title || f.file_name || 'شرح') + '</h4>' +
                    '<div class="ps-meta">' +
                    (f.grade_label ? '<span>' + esc(f.grade_label) + '</span>' : '') +
                    (f.term_label ? '<span>' + esc(f.term_label) + '</span>' : '') +
                    '<span>' + (f.library_approved ? 'محتوى معتمد من مَدار' : 'شرح معلم منشور للمكتبة') + '</span>' +
                    (f.file_size ? '<span>' + Math.round(f.file_size / 1024) + ' KB</span>' : '') + '</div>' +
                    (open
                      ? '<div class="ps-actions"><a class="ps-btn" href="#" data-signed-path="' + esc(open) + '">فتح / تنزيل الشرح</a></div>'
                      : '<div class="ps-actions"><span class="ps-chip warn">مقفل — يحتاج اشتراك مكتبة</span>' +
                        '<a class="ps-btn gold sm" href="/pricing">اشترك لفتحه</a></div>') +
                    '</article>';
                }).join('') + '</div>'
              : '<div class="ps-empty">لا يوجد محتوى مكتبة منشور بعد لهذا الاختيار — قريبًا. عند اعتماد مَدار محتوى جديد أو نشر معلم لشرحه باختياره سيظهر هنا فورًا.<br><a class="ps-btn outline sm" href="/#branches">تصفح المواد الدراسية</a> <a class="ps-btn sm" href="/signup">سجّل اهتمامك</a></div>') +
            '</div>';
          var fs = root.querySelector('#ps-lib-subject');
          var fg = root.querySelector('#ps-lib-grade');
          var fq = root.querySelector('#ps-lib-q');
          if (fs) fs.addEventListener('change', function () { draw(fs.value, fg.value, fq.value.trim()); });
          if (fg) fg.addEventListener('change', function () { draw(fs.value, fg.value, fq.value.trim()); });
          if (fq) fq.addEventListener('input', function () {
            var v = fq.value; draw(fs.value, fg.value, v.trim());
            var nq = root.querySelector('#ps-lib-q');
            if (nq) { nq.focus(); nq.setSelectionRange(v.length, v.length); }
          });
        }
        draw('', '', '');
      });
    });
  }
  function openLibraryOverlay() {
    var el = document.getElementById('ps-library-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ps-library-overlay';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'مكتبة مَدار للمادة العلمية');
      el.style.cssText = 'position:fixed;inset:0;z-index:1100;background:#f7f5e9;overflow:auto';
      document.body.appendChild(el);
    }
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    el.innerHTML = '<div class="ps-topbar"><a href="/" aria-label="مَدار — الرئيسية">' +
      '<img class="m101-pricing-logo" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101"></a>' +
      '<div class="ps-actions" style="margin:0"><a class="ps-btn gold sm" href="/pricing">باقات الاشتراك</a>' +
      '<button type="button" class="ps-btn outline sm" id="ps-lib-close">عودة لمَدار</button></div></div>' +
      '<div id="ps-library-root"></div>';
    el.querySelector('#ps-lib-close').addEventListener('click', function () {
      el.hidden = true;
      document.body.style.overflow = '';
      history.replaceState(null, '', location.pathname);
    });
    renderLibrary(el.querySelector('#ps-library-root'));
  }

  /* ---------- اشتراكات الطالب/ولي الأمر ---------- */
  function renderMySubs(root) {
    root.innerHTML = '<div class="ps-empty">جارٍ تحميل اشتراكاتك…</div>';
    return Promise.all([ready(), mySubscriptions(), myRequests()]).then(function (r) {
      if (!r[0]) { root.innerHTML = '<h2>اشتراك مكتبة مَدار</h2>' + setupHTML(); return; }
      var reqLabel = { pending: 'قيد المراجعة', approved: 'معتمد', rejected: 'مرفوض', cancelled: 'ملغي' };
      root.innerHTML = '<h2>اشتراك مكتبة مَدار</h2>' +
        '<p style="line-height:1.9;color:#33565a">اشتراك المكتبة مستقل عن اشتراكات مجموعات الطالب عند معلميه — ولي الأمر يدفع ويدير، والطالب يستخدم المحتوى.</p>' +
        (r[1].length
          ? r[1].map(function (s) {
              var st = subState(s);
              return '<div class="ps-card"><h3>' + esc(s.platform_plans ? s.platform_plans.name_ar : 'اشتراك مكتبة') +
                ' <span class="ps-chip ' + st.cls + '">' + esc(st.label) + '</span></h3>' +
                '<div class="ps-meta">' +
                (s.subject_name ? '<span>المادة: <b>' + esc(s.subject_name) + '</b></span>' : '') +
                (s.grade_label ? '<span>الصف: <b>' + esc(s.grade_label) + '</b></span>' : '') +
                (s.term_label ? '<span>' + esc(s.term_label) + '</span>' : '') +
                '<span>من ' + esc(fmtDate(s.starts_at)) + ' إلى <b>' + esc(fmtDate(s.ends_at)) + '</b></span></div>' +
                '<div class="ps-actions"><a class="ps-btn" href="/#library">فتح المكتبة</a>' +
                '<a class="ps-btn gold" href="/pricing">تجديد / ترقية</a></div></div>';
            }).join('')
          : '<div class="ps-empty">لا اشتراك مكتبة نشط بعد.<div class="ps-actions" style="justify-content:center">' +
            '<a class="ps-btn gold" href="/pricing">اختر باقة المكتبة</a>' +
            '<a class="ps-btn outline" href="/#library">معاينة المكتبة</a></div></div>') +
        '<div class="ps-card"><h3>طلباتي</h3>' +
        (r[2].length
          ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>الباقة</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
            r[2].map(function (q) {
              return '<tr><td>' + esc(q.platform_plans ? q.platform_plans.name_ar : '') + '</td><td>' + money(q.amount) +
                '</td><td>' + esc(reqLabel[q.status] || q.status) + '</td><td>' + esc(fmtDate(q.created_at)) + '</td></tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="ps-empty">لا طلبات اشتراك بعد.</div>') + '</div>';
    });
  }

  /* ---------- إدارة المدير ---------- */
  function accrueEarnings(sub, payment) {
    /* تقاسم صادق: عند تسجيل دفعة اشتراك مكتبة، يُقسَّم نصيب المعلمين
       بالتساوي بين المعلمين الذين نشروا محتوى (opt-in) داخل نطاق
       الاشتراك وقت الدفع. بلا محتوى معلم داخل النطاق = دخل منصة كامل
       ولا تُخترع استحقاقات. */
    if (!sub || sub.audience !== 'student' || !payment) return Promise.resolve();
    return settings().then(function (s) {
      var sb = client();
      return sb.from('subject_files')
        .select('id,subject_name,grade_label,term_label,owner_teacher_id')
        .eq('library_opt_in', true).not('owner_teacher_id', 'is', null)
        .then(function (r) {
          var files = (r.data || []).filter(function (f) {
            var plan = sub.platform_plans || {};
            if (sub.term_label && f.term_label && sub.term_label !== f.term_label) return false;
            if (plan.scope === 'all') return true;
            if (plan.scope === 'subject') return f.subject_name === sub.subject_name;
            if (plan.scope === 'grade') return f.grade_label && f.grade_label === sub.grade_label;
            return false;
          });
          var teachers = {};
          files.forEach(function (f) { teachers[f.owner_teacher_id] = f; });
          var ids = Object.keys(teachers);
          if (!ids.length) return;
          var gross = Number(payment.amount || 0);
          var share = Number(s.teacher_share_percent || 70);
          var teacherPool = Math.round(gross * share) / 100;
          var each = Math.round((teacherPool / ids.length) * 100) / 100;
          var rows = ids.map(function (tid) {
            return {
              teacher_id: tid,
              subject_file_id: teachers[tid].id,
              subscription_id: sub.id,
              payment_id: payment.id,
              gross_amount: gross,
              teacher_share_percent: share,
              teacher_amount: each,
              platform_amount: Math.round((gross - teacherPool) * 100) / 100,
              status: 'accrued',
              period_label: new Date().toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }),
              note: 'استحقاق مسجل من اشتراك مكتبة — لم يُدفع بعد'
            };
          });
          return sb.from('platform_content_earnings').insert(rows).then(function (ins) {
            if (ins.error) toast('سُجلت الدفعة، وتعذّر تسجيل استحقاقات المحتوى: ' + ins.error.message);
          });
        });
    }).catch(function () {});
  }
  function recordPayment(sub, amount, method, receipt, requestId) {
    return me().then(function (m) {
      return client().from('platform_payments').insert({
        subscription_id: sub ? sub.id : null,
        request_id: requestId || null,
        profile_id: sub ? sub.profile_id : null,
        amount: amount, method: method || 'manual',
        receipt_no: receipt || null,
        recorded_by: m.user ? m.user.id : null
      }).select().single().then(function (r) {
        if (r.error) throw r.error;
        return accrueEarnings(sub, r.data).then(function () { return r.data; });
      });
    });
  }

  function renderAdmin(root) {
    root.innerHTML = '<div class="ps-empty">جارٍ تحميل اشتراكات المنصة…</div>';
    var tab = 'requests';
    return ready().then(function (ok) {
      if (!ok) {
        root.innerHTML = '<h2>اشتراكات المنصة</h2>' + setupHTML() +
          '<div class="ps-empty">بعد تشغيل ملف SQL ستظهر هنا: الطلبات المعلقة بعدّادها، اشتراكات المعلمين والطلاب، الباقات والأسعار، مدفوعات المنصة، واستحقاقات محتوى المعلمين — كلها منفصلة عن مالية المجموعات.</div>';
        return;
      }
      return load();
      function load() {
        var sb = client();
        return Promise.all([
          sb.from('platform_subscription_requests')
            .select('*, platform_plans(name_ar,code,scope,duration_days,annual_duration_days)')
            .order('created_at', { ascending: false }),
          sb.from('platform_subscriptions')
            .select('*, platform_plans(name_ar,code,scope,student_limit)')
            .order('ends_at', { ascending: true }),
          sb.from('platform_payments').select('*').order('paid_at', { ascending: false }).limit(100),
          sb.from('platform_content_earnings').select('*').order('created_at', { ascending: false }).limit(100),
          plans(true), settings(),
          sb.from('teachers').select('id,full_name'),
          sb.from('students').select('id,full_name,grade_label'),
          sb.from('profiles').select('id,full_name,role')
        ]).then(function (x) {
          var reqs = x[0].data || [], subs = x[1].data || [], pays = x[2].data || [],
            earns = x[3].data || [], allPlans = x[4], s = x[5];
          var teacherName = {}, studentName = {}, profileName = {};
          (x[6].data || []).forEach(function (t) { teacherName[t.id] = t.full_name; });
          (x[7].data || []).forEach(function (t) { studentName[t.id] = t.full_name; });
          (x[8].data || []).forEach(function (t) { profileName[t.id] = t.full_name; });
          var pending = reqs.filter(function (q) { return q.status === 'pending'; });
          updateBadges(pending.length);
          var now = new Date();
          var monthIncome = pays.filter(function (p) {
            var d = new Date(p.paid_at);
            return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
          }).reduce(function (a, p) { return a + Number(p.amount || 0); }, 0);
          var activeT = subs.filter(function (y) { return y.audience === 'teacher' && subState(y).key === 'active'; }).length;
          var activeS = subs.filter(function (y) { return y.audience === 'student' && subState(y).key === 'active'; }).length;
          var expiring = subs.filter(function (y) {
            var l = daysLeft(y.ends_at); return y.status === 'active' && l >= 0 && l <= 7;
          });
          var who = function (y) {
            return (y.teacher_id && teacherName[y.teacher_id]) ||
              (y.student_id && studentName[y.student_id]) ||
              profileName[y.profile_id] || '—';
          };
          var tabs = [['requests', 'الطلبات' + (pending.length ? ' (' + pending.length + ')' : '')],
            ['subs', 'الاشتراكات'], ['plans', 'الباقات والأسعار'],
            ['payments', 'مدفوعات المنصة'], ['earnings', 'استحقاقات المحتوى'],
            ['settings', 'الإعدادات']];
          var head = '<h2>اشتراكات المنصة ' +
            (pending.length ? '<span class="ps-chip danger">' + pending.length + ' طلب معلق</span>' : '') + '</h2>' +
            '<p style="line-height:1.9;color:#33565a">دخل مَدار نفسه من المعلمين ومكتبة الطلاب — منفصل تمامًا عن اشتراكات مجموعات الطلاب المستحقة لمعلميهم.</p>' +
            '<div class="ps-stats">' +
            '<div class="ps-stat"><b>' + money(monthIncome) + '</b><span>دخل المنصة هذا الشهر</span></div>' +
            '<div class="ps-stat"><b>' + activeT + '</b><span>اشتراك معلم نشط</span></div>' +
            '<div class="ps-stat"><b>' + activeS + '</b><span>اشتراك مكتبة طالب نشط</span></div>' +
            '<div class="ps-stat"><b>' + pending.length + '</b><span>طلب معلق</span></div>' +
            '<div class="ps-stat"><b>' + expiring.length + '</b><span>ينتهي خلال 7 أيام</span></div></div>' +
            '<div class="ps-tabs" style="justify-content:flex-start">' +
            tabs.map(function (t) {
              return '<button type="button" class="ps-tab' + (tab === t[0] ? ' active' : '') +
                '" data-ps-admintab="' + t[0] + '">' + esc(t[1]) + '</button>';
            }).join('') + '</div>';
          var body = '';
          if (tab === 'requests') {
            body = reqs.length
              ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>الطالب/المعلم</th><th>الباقة</th><th>النطاق</th><th>المبلغ</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>' +
                reqs.map(function (q) {
                  return '<tr><td><b>' + esc(who(q)) + '</b><br><small>' +
                    esc(q.audience === 'teacher' ? 'معلم' : 'طالب/ولي أمر') +
                    (q.payer_phone ? ' — <span dir="ltr">' + esc(q.payer_phone) + '</span>' : '') +
                    (q.payment_note ? '<br>' + esc(q.payment_note) : '') + '</small></td>' +
                    '<td>' + esc(q.platform_plans ? q.platform_plans.name_ar : '') + '<br><small>' +
                    esc(q.billing_period === 'annual' ? 'سنوي' : q.billing_period === 'trial' ? 'تجريبي' : 'شهري') + '</small></td>' +
                    '<td>' + esc([q.subject_name, q.grade_label, q.term_label].filter(Boolean).join(' — ') || '—') + '</td>' +
                    '<td>' + money(q.amount) + '</td>' +
                    '<td><span class="ps-chip ' + (q.status === 'pending' ? 'warn' : q.status === 'approved' ? '' : 'danger') + '">' +
                    esc({ pending: 'معلق', approved: 'معتمد', rejected: 'مرفوض', cancelled: 'ملغي' }[q.status] || q.status) + '</span></td>' +
                    '<td>' + (q.status === 'pending'
                      ? '<div class="ps-actions" style="margin:0"><button type="button" class="ps-btn sm" data-ps-approve="' + q.id + '">قبول وتفعيل</button>' +
                        '<button type="button" class="ps-btn danger sm" data-ps-reject="' + q.id + '">رفض</button></div>'
                      : esc(fmtDate(q.created_at))) + '</td></tr>';
                }).join('') + '</tbody></table></div>'
              : '<div class="ps-empty">لا طلبات اشتراك منصة بعد — طلبات المعلمين وأولياء الأمور من <a href="/pricing">صفحة الأسعار</a> ستظهر هنا بعدّادها.</div>';
          } else if (tab === 'subs') {
            body = subs.length
              ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>المشترك</th><th>الباقة</th><th>النطاق</th><th>الانتهاء</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>' +
                subs.map(function (y) {
                  var st = subState(y);
                  return '<tr><td><b>' + esc(who(y)) + '</b><br><small>' + esc(y.audience === 'teacher' ? 'معلم' : 'طالب/ولي أمر') + '</small></td>' +
                    '<td>' + esc(y.platform_plans ? y.platform_plans.name_ar : '') + '</td>' +
                    '<td>' + esc([y.subject_name, y.grade_label, y.term_label].filter(Boolean).join(' — ') || '—') + '</td>' +
                    '<td>' + esc(fmtDate(y.ends_at)) + '</td>' +
                    '<td><span class="ps-chip ' + st.cls + '">' + esc(st.label) + '</span></td>' +
                    '<td><div class="ps-actions" style="margin:0">' +
                    '<button type="button" class="ps-btn sm" data-ps-extend="' + y.id + '">تجديد/تمديد</button>' +
                    '<button type="button" class="ps-btn outline sm" data-ps-pay="' + y.id + '">تسجيل دفعة</button>' +
                    (y.status === 'active' ? '<button type="button" class="ps-btn danger sm" data-ps-cancel="' + y.id + '">إلغاء</button>' : '') +
                    '</div></td></tr>';
                }).join('') + '</tbody></table></div>'
              : '<div class="ps-empty">لا اشتراكات منصة مفعّلة بعد — اقبل أول طلب من تبويب «الطلبات».</div>';
          } else if (tab === 'plans') {
            body = (s.prices_are_proposed
              ? '<div class="ps-note">هذه الأسعار <b>مقترحة قابلة للتعديل قبل الإطلاق</b> — عدّل أي باقة من زرها، وأوقف علامة «أسعار مقترحة» من الإعدادات عندما تعتمد الأسعار النهائية.</div>' : '') +
              '<div class="ps-actions"><button type="button" class="ps-btn gold" data-ps-plan-new>+ باقة جديدة</button></div>' +
              '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>الباقة</th><th>الشق</th><th>شهري</th><th>سنوي</th><th>الحد/النطاق</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>' +
              allPlans.map(function (p) {
                return '<tr><td><b>' + esc(p.name_ar) + '</b><br><small>' + esc(p.description || '') + '</small></td>' +
                  '<td>' + esc(p.audience === 'teacher' ? 'معلم' : 'طالب/ولي أمر') + '</td>' +
                  '<td>' + money(p.price_monthly) + '</td><td>' + money(planPrice(p, 'annual')) + '</td>' +
                  '<td>' + esc(p.student_limit ? 'حتى ' + p.student_limit + ' طالب' : { subject: 'مادة', grade: 'صف', all: 'شاملة' }[p.scope] || p.scope) + '</td>' +
                  '<td><span class="ps-chip ' + (p.is_active ? '' : 'danger') + '">' + (p.is_active ? 'مفعّلة' : 'موقوفة') + '</span></td>' +
                  '<td><div class="ps-actions" style="margin:0"><button type="button" class="ps-btn outline sm" data-ps-plan-edit="' + p.id + '">تعديل</button>' +
                  '<button type="button" class="ps-btn ghost sm" data-ps-plan-toggle="' + p.id + '">' + (p.is_active ? 'إيقاف' : 'تفعيل') + '</button></div></td></tr>';
              }).join('') + '</tbody></table></div>';
          } else if (tab === 'payments') {
            body = pays.length
              ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>التاريخ</th><th>الدافع</th><th>المبلغ</th><th>الطريقة</th><th>الإيصال</th></tr></thead><tbody>' +
                pays.map(function (p) {
                  return '<tr><td>' + esc(fmtDate(p.paid_at)) + '</td><td>' + esc(profileName[p.profile_id] || '—') +
                    '</td><td>' + money(p.amount) + '</td><td>' + esc(p.method || '') +
                    '</td><td>' + esc(p.receipt_no || '—') + '</td></tr>';
                }).join('') + '</tbody></table></div>'
              : '<div class="ps-empty">لا مدفوعات منصة مسجلة بعد — تُسجل هنا عند قبول طلب أو من زر «تسجيل دفعة» على أي اشتراك.</div>';
          } else if (tab === 'earnings') {
            var accruedSum = earns.filter(function (e) { return e.status === 'accrued'; })
              .reduce(function (a, e) { return a + Number(e.teacher_amount || 0); }, 0);
            body = '<div class="ps-note">نسبة تقاسم محتوى المكتبة الحالية: <b>' + esc(s.teacher_share_percent) +
              '% للمعلم</b> والباقي للمنصة (تُضبط من الإعدادات). «مستحق» مسجل ولم يُدفع بعد — علّمه «مدفوع» فقط عند الدفع فعلًا. إجمالي المستحق غير المدفوع: <b>' + money(accruedSum) + '</b></div>' +
              (earns.length
                ? '<div class="ps-scroll"><table class="ps-table"><thead><tr><th>المعلم</th><th>الفترة</th><th>إجمالي الاشتراك</th><th>استحقاق المعلم</th><th>نصيب المنصة</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>' +
                  earns.map(function (e) {
                    return '<tr><td>' + esc(teacherName[e.teacher_id] || '—') + '</td><td>' + esc(e.period_label || fmtDate(e.created_at)) +
                      '</td><td>' + money(e.gross_amount) + '</td><td>' + money(e.teacher_amount) +
                      '</td><td>' + money(e.platform_amount) + '</td>' +
                      '<td><span class="ps-chip ' + (e.status === 'paid' ? '' : 'warn') + '">' +
                      esc(e.status === 'paid' ? 'مدفوع' : e.status === 'cancelled' ? 'ملغي' : 'مستحق') + '</span></td>' +
                      '<td>' + (e.status === 'accrued'
                        ? '<button type="button" class="ps-btn sm" data-ps-earn-paid="' + e.id + '">تعليم كمدفوع</button>' : '—') + '</td></tr>';
                  }).join('') + '</tbody></table></div>'
                : '<div class="ps-empty">لا استحقاقات محتوى بعد — تظهر هنا عند دفع اشتراك مكتبة يغطي محتوى نشره معلم باختياره.</div>');
          } else {
            body = '<form id="ps-settings-form" class="ps-card"><h3>إعدادات اشتراكات المنصة</h3>' +
              field('نسبة تقاسم محتوى المكتبة للمعلم (%)',
                '<input name="teacher_share_percent" type="number" min="0" max="100" step="1" value="' + esc(s.teacher_share_percent) + '">',
                'الباقي نصيب المنصة. الافتراضي المقترح 70% معلم / 30% منصة.') +
              field('تعليمات الدفع اليدوي (تظهر لطالب الاشتراك)',
                '<textarea name="payment_instructions" placeholder="مثال: حوّل على إنستاباي/محفظة رقم… ثم أرسل صورة الإيصال واتساب">' + esc(s.payment_instructions || '') + '</textarea>',
                'اتركها فارغة إن لم تحدد وسيلة دفع بعد — سيظهر نص «تواصل مع إدارة المنصة» دون أي رقم مخترع.') +
              field('واتساب إدارة المنصة لتأكيد الدفع (اختياري)',
                '<input name="payment_whatsapp" type="tel" placeholder="01xxxxxxxxx" value="' + esc(s.payment_whatsapp || '') + '">',
                'إن وُجد، يظهر لطالب الاشتراك زر رسالة واتساب مُعدّة يرسلها بنفسه. لا يُرسل شيء تلقائيًا.') +
              field('فترة السماح بعد الانتهاء (أيام)',
                '<input name="grace_days" type="number" min="0" max="60" step="1" value="' + esc(s.grace_days) + '">') +
              '<label class="ps-check"><input type="checkbox" name="enforcement_enabled" ' + (s.enforcement_enabled ? 'checked' : '') + '>' +
              '<span>تفعيل إلزام اشتراك المعلمين: بعد فترة السماح يُمنع تجاوز حد طلاب الباقة وإضافة طلاب/مجموعات، برسالة عربية وزر تجديد. البيانات لا تُحذف أبدًا، والمعلمون القائمون بلا باقة يظهرون «بانتظار تعيين باقة» دون حظر حتى تفعّل هذا بنفسك.</span></label>' +
              '<label class="ps-check" style="margin-top:.7rem"><input type="checkbox" name="prices_are_proposed" ' + (s.prices_are_proposed ? 'checked' : '') + '>' +
              '<span>الأسعار ما تزال مقترحة قابلة للتعديل قبل الإطلاق (تظهر ملحوظة بذلك في صفحة الأسعار والإدارة).</span></label>' +
              '<div class="ps-actions"><button type="submit" class="ps-btn">حفظ الإعدادات</button></div></form>';
          }
          root.innerHTML = head + body;
          bindAdmin(root, { reqs: reqs, subs: subs, allPlans: allPlans, settings: s,
            students: x[7].data || [] }, function (t) { tab = t; load(); }, load);
        });
      }
    });
  }

  function bindAdmin(root, data, setTab, reload) {
    var sb = client();
    root.querySelectorAll('[data-ps-admintab]').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.psAdmintab); });
    });
    root.querySelectorAll('[data-ps-approve]').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = data.reqs.filter(function (y) { return y.id === b.dataset.psApprove; })[0];
        if (!q) return;
        var days = q.billing_period === 'annual'
          ? (q.platform_plans.annual_duration_days || 365)
          : (q.platform_plans.duration_days || 30);
        var studentField = (q.audience === 'student' && !q.student_id)
          ? field('ربط الطالب المستفيد (اختياري الآن)',
              '<select name="student_id">' + options(data.students.map(function (st) {
                return { value: st.id, label: st.full_name + (st.grade_label ? ' — ' + st.grade_label : '') };
              }), '', '— اختر الطالب —') + '</select>',
              'إن لم يكن الطالب مسجلًا بعد، فعّل الاشتراك الآن واربطه لاحقًا من «الحسابات».')
          : '';
        openModal('قبول وتفعيل اشتراك — ' + (q.platform_plans ? q.platform_plans.name_ar : ''),
          field('بداية الاشتراك', '<input name="starts_at" type="date" value="' + todayISO() + '" required>') +
          field('المدة (أيام)', '<input name="days" type="number" min="1" step="1" value="' + days + '" required>') +
          studentField +
          (Number(q.amount) > 0
            ? '<label class="ps-check"><input type="checkbox" name="record_payment" checked><span>تسجيل دفعة بمبلغ الطلب (' + money(q.amount) + ') الآن</span></label>' +
              field('طريقة الدفع', '<select name="method">' +
                options(['تحويل يدوي', 'إنستاباي', 'محفظة إلكترونية', 'نقدي', 'أخرى']) + '</select>') +
              field('رقم الإيصال (اختياري)', '<input name="receipt_no">')
            : '<div class="ps-note">باقة مجانية/تجريبية — تفعيل بلا دفعة.</div>'),
          function (fd) {
            var starts = fd.get('starts_at') || todayISO();
            var ends = addDays(starts, Number(fd.get('days') || days));
            return me().then(function (m) {
              return sb.from('platform_subscriptions').insert({
                plan_id: q.plan_id, audience: q.audience, profile_id: q.profile_id,
                teacher_id: q.teacher_id,
                student_id: fd.get('student_id') || q.student_id,
                parent_id: q.parent_id,
                subject_name: q.subject_name, grade_label: q.grade_label,
                stage_label: q.stage_label, term_label: q.term_label,
                billing_period: q.billing_period, amount: q.amount,
                status: 'active', starts_at: starts, ends_at: ends,
                grace_ends_at: addDays(ends, data.settings.grace_days || 7),
                created_by: m.user ? m.user.id : null
              }).select('*, platform_plans(name_ar,code,scope,student_limit)').single()
                .then(function (ins) {
                  if (ins.error) throw ins.error;
                  return sb.from('platform_subscription_requests').update({
                    status: 'approved', subscription_id: ins.data.id,
                    reviewed_by: m.user ? m.user.id : null,
                    reviewed_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                  }).eq('id', q.id).then(function (up) {
                    if (up.error) throw up.error;
                    var pay = fd.get('record_payment')
                      ? recordPayment(ins.data, q.amount, fd.get('method'), fd.get('receipt_no'), q.id)
                      : Promise.resolve();
                    return pay.then(function () {
                      toast('تم قبول الطلب وتفعيل الاشتراك حتى ' + fmtDate(ends) + '.');
                      reload();
                    });
                  });
                });
            });
          }, 'قبول وتفعيل');
      });
    });
    root.querySelectorAll('[data-ps-reject]').forEach(function (b) {
      b.addEventListener('click', function () {
        openModal('رفض طلب الاشتراك',
          field('سبب الرفض (يظهر في سجل الطلب)', '<textarea name="admin_note" placeholder="اختياري"></textarea>'),
          function (fd) {
            return me().then(function (m) {
              return sb.from('platform_subscription_requests').update({
                status: 'rejected', admin_note: String(fd.get('admin_note') || '').trim() || null,
                reviewed_by: m.user ? m.user.id : null,
                reviewed_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              }).eq('id', b.dataset.psReject).then(function (r) {
                if (r.error) throw r.error;
                toast('تم رفض الطلب.'); reload();
              });
            });
          }, 'رفض الطلب');
      });
    });
    root.querySelectorAll('[data-ps-extend]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sub = data.subs.filter(function (y) { return y.id === b.dataset.psExtend; })[0];
        if (!sub) return;
        openModal('تجديد / تمديد الاشتراك',
          field('أيام التمديد', '<input name="days" type="number" min="1" step="1" value="30" required>',
            'يُضاف من تاريخ الانتهاء الحالي إن كان مستقبليًا، وإلا من اليوم.') +
          field('مبلغ دفعة التجديد (اتركه 0 بلا دفعة)', '<input name="amount" type="number" min="0" step="0.01" value="' + esc(sub.amount || 0) + '">') +
          field('طريقة الدفع', '<select name="method">' +
            options(['تحويل يدوي', 'إنستاباي', 'محفظة إلكترونية', 'نقدي', 'أخرى']) + '</select>') +
          field('رقم الإيصال (اختياري)', '<input name="receipt_no">'),
          function (fd) {
            var base = daysLeft(sub.ends_at) >= 0 ? sub.ends_at : todayISO();
            var ends = addDays(base, Number(fd.get('days') || 30));
            return sb.from('platform_subscriptions').update({
              ends_at: ends,
              grace_ends_at: addDays(ends, data.settings.grace_days || 7),
              status: 'active', updated_at: new Date().toISOString()
            }).eq('id', sub.id).then(function (r) {
              if (r.error) throw r.error;
              var amount = Number(fd.get('amount') || 0);
              var pay = amount > 0
                ? recordPayment(sub, amount, fd.get('method'), fd.get('receipt_no'), null)
                : Promise.resolve();
              return pay.then(function () {
                toast('تم التمديد حتى ' + fmtDate(ends) + '.'); reload();
              });
            });
          }, 'تجديد الاشتراك');
      });
    });
    root.querySelectorAll('[data-ps-pay]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sub = data.subs.filter(function (y) { return y.id === b.dataset.psPay; })[0];
        if (!sub) return;
        openModal('تسجيل دفعة منصة',
          field('المبلغ (ج.م)', '<input name="amount" type="number" min="0.01" step="0.01" required value="' + esc(sub.amount || '') + '">') +
          field('طريقة الدفع', '<select name="method">' +
            options(['تحويل يدوي', 'إنستاباي', 'محفظة إلكترونية', 'نقدي', 'أخرى']) + '</select>') +
          field('رقم الإيصال (اختياري)', '<input name="receipt_no">'),
          function (fd) {
            return recordPayment(sub, Number(fd.get('amount')), fd.get('method'),
              fd.get('receipt_no'), null).then(function () {
              toast('تم تسجيل الدفعة في مدفوعات المنصة.'); reload();
            });
          }, 'تسجيل الدفعة');
      });
    });
    root.querySelectorAll('[data-ps-cancel]').forEach(function (b) {
      b.addEventListener('click', function () {
        openModal('إلغاء الاشتراك',
          '<p style="line-height:1.9">سيُلغى هذا الاشتراك فورًا وينقطع وصوله، وتبقى بيانات المشترك وسجل مدفوعاته محفوظة.</p>',
          function () {
            return sb.from('platform_subscriptions').update({
              status: 'cancelled', updated_at: new Date().toISOString()
            }).eq('id', b.dataset.psCancel).then(function (r) {
              if (r.error) throw r.error;
              toast('تم إلغاء الاشتراك.'); reload();
            });
          }, 'إلغاء الاشتراك');
      });
    });
    var planForm = function (p) {
      openModal(p ? 'تعديل باقة: ' + p.name_ar : 'باقة جديدة',
        field('اسم الباقة', '<input name="name_ar" required value="' + esc(p ? p.name_ar : '') + '">') +
        field('الشق', '<select name="audience">' + options([
          { value: 'teacher', label: 'معلم' }, { value: 'student', label: 'طالب/ولي أمر' }
        ], p ? p.audience : 'teacher') + '</select>') +
        field('الوصف', '<input name="description" value="' + esc(p ? p.description || '' : '') + '">') +
        field('السعر الشهري (ج.م)', '<input name="price_monthly" type="number" min="0" step="0.01" required value="' + esc(p ? p.price_monthly : '') + '">') +
        field('السعر السنوي (ج.م)', '<input name="price_annual" type="number" min="0" step="0.01" value="' + esc(p && p.price_annual != null ? p.price_annual : '') + '">',
          'اتركه فارغًا ليُحسب بسعر 10 شهور.') +
        field('مدة الاشتراك الشهري (أيام)', '<input name="duration_days" type="number" min="1" step="1" value="' + esc(p ? p.duration_days : 30) + '">') +
        field('حد الطلاب النشطين (للمعلم)', '<input name="student_limit" type="number" min="1" step="1" value="' + esc(p && p.student_limit ? p.student_limit : '') + '">',
          'اتركه فارغًا لبلا حد.') +
        field('النطاق', '<select name="scope">' + options([
          { value: 'teacher', label: 'اشتراك معلم' }, { value: 'subject', label: 'مكتبة مادة' },
          { value: 'grade', label: 'مكتبة صف' }, { value: 'all', label: 'مكتبة شاملة' }
        ], p ? p.scope : 'teacher') + '</select>') +
        field('المزايا (سطر لكل ميزة)', '<textarea name="features" style="min-height:110px">' +
          esc(p ? planFeatures(p).join('\n') : '') + '</textarea>') +
        '<label class="ps-check"><input type="checkbox" name="is_trial" ' + (p && p.is_trial ? 'checked' : '') + '><span>باقة تجريبية مجانية</span></label>' +
        '<label class="ps-check" style="margin-top:.6rem"><input type="checkbox" name="is_active" ' + (!p || p.is_active ? 'checked' : '') + '><span>مفعّلة وتظهر في صفحة الأسعار</span></label>',
        function (fd) {
          var payload = {
            name_ar: String(fd.get('name_ar') || '').trim(),
            audience: fd.get('audience'),
            description: String(fd.get('description') || '').trim() || null,
            price_monthly: Number(fd.get('price_monthly') || 0),
            price_annual: fd.get('price_annual') === '' ? null : Number(fd.get('price_annual')),
            duration_days: Number(fd.get('duration_days') || 30),
            student_limit: fd.get('student_limit') === '' ? null : Number(fd.get('student_limit')),
            scope: fd.get('scope'),
            features: String(fd.get('features') || '').split('\n')
              .map(function (x) { return x.trim(); }).filter(Boolean),
            is_trial: !!fd.get('is_trial'),
            is_active: !!fd.get('is_active'),
            updated_at: new Date().toISOString()
          };
          var op = p
            ? sb.from('platform_plans').update(payload).eq('id', p.id)
            : sb.from('platform_plans').insert(Object.assign({
                code: 'plan-' + Date.now().toString(36), sort_order: 99
              }, payload));
          return op.then(function (r) {
            if (r.error) throw r.error;
            toast('تم حفظ الباقة.'); reload();
          });
        }, 'حفظ الباقة');
    };
    root.querySelectorAll('[data-ps-plan-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        planForm(data.allPlans.filter(function (p) { return p.id === b.dataset.psPlanEdit; })[0]);
      });
    });
    var newBtn = root.querySelector('[data-ps-plan-new]');
    if (newBtn) newBtn.addEventListener('click', function () { planForm(null); });
    root.querySelectorAll('[data-ps-plan-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = data.allPlans.filter(function (y) { return y.id === b.dataset.psPlanToggle; })[0];
        if (!p) return;
        sb.from('platform_plans').update({
          is_active: !p.is_active, updated_at: new Date().toISOString()
        }).eq('id', p.id).then(function (r) {
          if (r.error) { toast('تعذّر تغيير حالة الباقة: ' + r.error.message); return; }
          toast(p.is_active ? 'أُوقفت الباقة ولن تظهر في الأسعار.' : 'فُعّلت الباقة وظهرت في الأسعار.');
          reload();
        });
      });
    });
    root.querySelectorAll('[data-ps-earn-paid]').forEach(function (b) {
      b.addEventListener('click', function () {
        openModal('تعليم الاستحقاق كمدفوع',
          '<p style="line-height:1.9">استخدم هذا فقط بعد دفع المبلغ للمعلم فعلًا — سيُسجل تاريخ الدفع اليوم.</p>',
          function () {
            return sb.from('platform_content_earnings').update({
              status: 'paid', paid_at: new Date().toISOString()
            }).eq('id', b.dataset.psEarnPaid).then(function (r) {
              if (r.error) throw r.error;
              toast('تم تعليم الاستحقاق كمدفوع.'); reload();
            });
          }, 'دُفع فعلًا — تعليم كمدفوع');
      });
    });
    var sf = root.querySelector('#ps-settings-form');
    if (sf) sf.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(sf);
      sb.from('platform_settings').update({
        teacher_share_percent: Number(fd.get('teacher_share_percent') || 70),
        payment_instructions: String(fd.get('payment_instructions') || '').trim() || null,
        payment_whatsapp: String(fd.get('payment_whatsapp') || '').trim() || null,
        grace_days: Number(fd.get('grace_days') || 7),
        enforcement_enabled: !!fd.get('enforcement_enabled'),
        prices_are_proposed: !!fd.get('prices_are_proposed'),
        updated_at: new Date().toISOString()
      }).eq('id', 1).then(function (r) {
        if (r.error) { toast('تعذّر حفظ الإعدادات: ' + r.error.message); return; }
        cache.settings = null;
        toast('تم حفظ إعدادات اشتراكات المنصة.');
        reload();
      });
    });
  }

  /* ---------- روابط موقعة + زر نشر في المكتبة (تفويض عام) ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-signed-path]');
    if (a) {
      e.preventDefault();
      var sb = client();
      if (!sb) { toast('تعذّر فتح الملف الآن — حدّث الصفحة وحاول مجددًا.'); return; }
      var win = window.open('', '_blank');
      sb.storage.from('subject-files').createSignedUrl(a.dataset.signedPath, 3600)
        .then(function (r) {
          if (r.error || !r.data) throw (r.error || new Error('no url'));
          if (win) win.location.href = r.data.signedUrl;
          else location.href = r.data.signedUrl;
        }).catch(function () {
          if (win) win.close();
          toast('هذا الملف يحتاج اشتراك مكتبة نشطًا يغطيه، أو تسجيل دخول صاحب الصلاحية.');
        });
      return;
    }
    var t = e.target.closest && e.target.closest('[data-ps-lib-toggle]');
    if (t) {
      e.preventDefault();
      toggleLibrary(t);
    }
  });
  function toggleLibrary(btn) {
    return Promise.all([ready(), myRecords()]).then(function (r) {
      if (!r[0]) {
        toast('نشر المحتوى في المكتبة يحتاج خطوة تركيب واحدة: تشغيل supabase/platform-subscriptions.sql أولًا.');
        return;
      }
      var rec = r[1];
      var role = rec.profile && rec.profile.role;
      var current = btn.dataset.psLibToggle === '1';
      var payload;
      if (role === 'admin') {
        payload = { library_approved: !current };
      } else if (rec.teacher) {
        payload = { library_opt_in: !current, owner_teacher_id: rec.teacher.id };
      } else {
        toast('نشر المحتوى في المكتبة لمعلم المادة أو إدارة مَدار فقط.');
        return;
      }
      btn.disabled = true;
      return client().from('subject_files').update(payload)
        .eq('id', btn.dataset.fileId).then(function (up) {
          btn.disabled = false;
          if (up.error) { toast('تعذّر تحديث حالة المكتبة: ' + up.error.message); return; }
          btn.dataset.psLibToggle = current ? '0' : '1';
          btn.textContent = current
            ? (role === 'admin' ? 'اعتماد في مكتبة مَدار' : 'نشر في مكتبة مَدار')
            : (role === 'admin' ? 'إلغاء اعتماد المكتبة' : 'إلغاء النشر في المكتبة');
          toast(current
            ? 'أُزيل الملف من مكتبة المشتركين وبقي ملف مادة عاديًا.'
            : 'نُشر الملف في مكتبة مَدار للمشتركين الذين يغطي اشتراكهم مادته وصفه.');
        });
    });
  }
  function libraryToggleHTML(file) {
    if (!file || !('library_opt_in' in file)) return '';
    var on = !!(file.library_opt_in || file.library_approved);
    var isAdmin = false;
    try { isAdmin = typeof state !== 'undefined' && state.profile && state.profile.role === 'admin'; } catch (e) {}
    return '<button type="button" class="btn btn-outline btn-sm" data-ps-lib-toggle="' +
      (on ? '1' : '0') + '" data-file-id="' + esc(file.id) + '">' +
      (on ? (isAdmin ? 'إلغاء اعتماد المكتبة' : 'إلغاء النشر في المكتبة')
          : (isAdmin ? 'اعتماد في مكتبة مَدار' : 'نشر في مكتبة مَدار')) + '</button>';
  }

  /* ---------- إقلاع ---------- */
  function init() {
    var pricingRoot = document.getElementById('pricing-root');
    if (pricingRoot) {
      var q = new URLSearchParams(location.search);
      renderPricing(pricingRoot, q.get('tab'), q.get('plan'));
    }
    /* app.js قد يرسم الهوم بيج قبل تحميل هذه الوحدة، فنركّب قسم
       الاشتراكات هنا أيضًا إن كان موجودًا ولم يُركَّب بعد. */
    var homeSubs = document.getElementById('home-subs');
    if (homeSubs && !homeSubs.innerHTML) mountHomeSubs(homeSubs);
    if (location.hash === '#library') openLibraryOverlay();
    window.addEventListener('hashchange', function () {
      if (location.hash === '#library') openLibraryOverlay();
    });
    refreshBadge();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else init();

  window.MadarPlatformSubs = {
    ready: ready, settings: settings, plans: plans,
    renderPricing: renderPricing, renderAdmin: renderAdmin, mountHomeSubs: mountHomeSubs,
    renderTeacher: renderTeacher, renderLibrary: renderLibrary,
    renderMySubs: renderMySubs, mountTeacherCard: mountTeacherCard,
    mountAdminCard: mountAdminCard, openRequest: openRequest,
    openLibrary: openLibraryOverlay, checkTeacherCanAdd: checkTeacherCanAdd,
    libraryToggleHTML: libraryToggleHTML, refreshBadge: refreshBadge,
    _test: { subState: subState, planPrice: planPrice, planDays: planDays,
      addDays: addDays, daysLeft: daysLeft, FALLBACK_PLANS: FALLBACK_PLANS }
  };
})();
