/* جلسة مَدار المشتركة بين المنصة وصفحة الدخول ومَدار إدارة.
   «تذكرني» = localStorage (تبقى بعد إغلاق المتصفح)،
   بدونها = sessionStorage (تنتهي بإغلاق التبويب).
   الحماية الفعلية Supabase Auth + RLS على الخادم. */
(function () {
  var FLAG = 'madar-remember-me';
  function remember() {
    try { return localStorage.getItem(FLAG) !== '0'; } catch (e) { return true; }
  }
  window.MadarAuth = {
    remember: remember,
    setRemember: function (on) {
      try { localStorage.setItem(FLAG, on ? '1' : '0'); } catch (e) {}
    },
    storage: {
      getItem: function (key) {
        try {
          var v = sessionStorage.getItem(key);
          if (v !== null) return v;
          return localStorage.getItem(key);
        } catch (e) { return null; }
      },
      setItem: function (key, value) {
        try {
          if (remember()) { localStorage.setItem(key, value); sessionStorage.removeItem(key); }
          else { sessionStorage.setItem(key, value); localStorage.removeItem(key); }
        } catch (e) {}
      },
      removeItem: function (key) {
        try { localStorage.removeItem(key); sessionStorage.removeItem(key); } catch (e) {}
      },
    },
    createClient: function () {
      var cfg = window.AL_MANSSA_CONFIG || {};
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) return null;
      return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: {
          storage: window.MadarAuth.storage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    },
    /* وجهة آمنة بعد الدخول: مسار داخلي فقط */
    safeNext: function (raw) {
      if (!raw || typeof raw !== 'string') return '';
      if (!raw.startsWith('/') || raw.startsWith('//')) return '';
      if (/^\/login|^\/signup/.test(raw)) return '';
      return raw;
    },
    loginUrl: function (next, reason) {
      var q = [];
      var n = window.MadarAuth.safeNext(next || (location.pathname + location.search));
      if (n && n !== '/') q.push('next=' + encodeURIComponent(n));
      if (reason) q.push('reason=' + encodeURIComponent(reason));
      return '/login' + (q.length ? '?' + q.join('&') : '');
    },
    errorMessage: function (err) {
      var m = String((err && err.message) || err || '').toLowerCase();
      if (/invalid login credentials|invalid credentials/.test(m))
        return 'البريد الإلكتروني أو كلمة المرور غير صحيحة — تحقق وحاول مرة أخرى.';
      if (/email not confirmed|not confirmed/.test(m))
        return 'حسابك غير مفعَّل بعد — أكّد بريدك الإلكتروني من رسالة التأكيد ثم سجّل الدخول.';
      if (/user not found|no user/.test(m))
        return 'لا يوجد حساب بهذا البريد — أنشئ حسابًا جديدًا أو تحقق من البريد.';
      if (/already registered|already exists|user already/.test(m))
        return 'هذا البريد مسجل أصلًا في مَدار — سجّل الدخول أو استخدم «نسيت كلمة المرور».';
      if (/password.*(short|weak|least)|weak password/.test(m))
        return 'كلمة المرور ضعيفة — استخدم 6 أحرف على الأقل ويفضل مزج حروف وأرقام.';
      if (/rate limit|too many/.test(m))
        return 'محاولات كثيرة في وقت قصير — انتظر قليلًا ثم حاول مرة أخرى.';
      if (/expired|invalid.*token|otp/.test(m))
        return 'انتهت صلاحية الرابط أو الجلسة — اطلب رابطًا جديدًا وسجّل الدخول.';
      if (/network|fetch|failed to fetch/.test(m))
        return 'تعذّر الاتصال — تحقق من الإنترنت وحاول مرة أخرى.';
      return 'تعذّر إتمام العملية — تحقق من البيانات وحاول مرة أخرى.';
    },
  };
})();
