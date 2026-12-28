/* «مَدار» — زر القرآن الكريم (قرّاء متعددون) + التقويم
   مصادر الصوت: cdn.mp3quran.net (تم التحقق بـcurl: 200 audio/mpeg
   Accept-Ranges لعينات 001/018/114 لكل قارئ، 2026-12-14).
   مواعيد الدراسة: الخريطة الزمنية الرسمية 2025/2026 لوزارة التربية
   والتعليم (بداية 20 سبتمبر 2025، نقل ترم أول 10 يناير 2026،
   شهادة إعدادية 17 يناير، إجازة نصف العام 24 يناير–5 فبراير،
   ترم ثانٍ 7 فبراير، نقل ترم ثانٍ 16 مايو، شهادة إعدادية 4 يونيو،
   ثانوية عامة 20 يونيو 2026).
   المناسبات الإسلامية 2026 حسابية تقريبية (رمضان مصر 19 فبراير،
   عيد الفطر 20 مارس، وقفة عرفات 26 مايو، عيد الأضحى 27 مايو،
   رأس السنة الهجرية 16 يونيو، عاشوراء 25 يونيو، المولد النبوي
   25 أغسطس، الإسراء والمعراج 16 يناير) — التأكيد النهائي لدار
   الإفتاء المصرية وقرارات مجلس الوزراء بترحيل الإجازات. */
(function () {
  'use strict';
  var RECITERS = [
    { id: 'minshawi', name: 'محمد صديق المنشاوي', base: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/' },
    { id: 'banna', name: 'محمود علي البنا', base: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r1/' },
    { id: 'husary', name: 'محمود خليل الحصري', base: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/' },
    { id: 'basit', name: 'عبد الباسط عبد الصمد', base: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/' },
    { id: 'ayyub', name: 'محمد أيوب', base: 'https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/' },
    { id: 'jaber', name: 'علي جابر', base: 'https://cdn.mp3quran.net/audio/ali-jaber/r1/' }
  ];
  var SURAHS = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
  var FEATURED = [1, 18, 36, 55, 56, 67, 112];
  /* cat: study | islamic | national ; approx: تاريخ قمري تقريبي */
  var EVENTS = [
    ['2025-09-20','بداية العام الدراسي 2025/2026','study'],
    ['2026-01-01','رأس السنة الميلادية','national'],
    ['2026-01-07','عيد الميلاد المجيد','national'],
    ['2026-01-10','امتحانات الفصل الأول — صفوف النقل','study'],
    ['2026-01-16','الإسراء والمعراج','islamic',1],
    ['2026-01-17','امتحانات الشهادة الإعدادية — الفصل الأول','study'],
    ['2026-01-22','نهاية الفصل الدراسي الأول','study'],
    ['2026-01-24','إجازة نصف العام (حتى 5 فبراير)','study'],
    ['2026-01-25','عيد الشرطة وثورة 25 يناير','national'],
    ['2026-02-07','بداية الفصل الدراسي الثاني','study'],
    ['2026-02-19','أول أيام شهر رمضان المبارك','islamic',1],
    ['2026-03-20','عيد الفطر المبارك','islamic',1],
    ['2026-04-13','شم النسيم','national'],
    ['2026-04-25','عيد تحرير سيناء','national'],
    ['2026-05-01','عيد العمال','national'],
    ['2026-05-16','امتحانات الفصل الثاني — صفوف النقل','study'],
    ['2026-05-26','وقفة عرفات','islamic',1],
    ['2026-05-27','عيد الأضحى المبارك','islamic',1],
    ['2026-05-31','امتحانات الدبلومات الفنية','study'],
    ['2026-06-04','امتحانات الشهادة الإعدادية — الفصل الثاني','study'],
    ['2026-06-11','نهاية العام الدراسي','study'],
    ['2026-06-16','رأس السنة الهجرية 1448هـ','islamic',1],
    ['2026-06-20','امتحانات الثانوية العامة','study'],
    ['2026-06-25','يوم عاشوراء','islamic',1],
    ['2026-06-30','ثورة 30 يونيو','national'],
    ['2026-07-23','ثورة 23 يوليو','national'],
    ['2026-08-25','المولد النبوي الشريف','islamic',1],
    ['2026-10-06','عيد القوات المسلحة — نصر أكتوبر','national'],
    ['2027-01-01','رأس السنة الميلادية','national'],
    ['2027-01-05','الإسراء والمعراج','islamic',1],
    ['2027-01-07','عيد الميلاد المجيد','national'],
    ['2027-01-25','عيد الشرطة وثورة 25 يناير','national'],
    ['2027-02-08','أول أيام شهر رمضان المبارك','islamic',1]
  ].map(function (e) { return { date: e[0], title: e[1], cat: e[2], approx: !!e[3] }; });
  var CAT = { study: 'دراسة', islamic: 'مناسبة إسلامية', national: 'مناسبة قومية' };
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

  var q = { reciter: 0, surah: 1, playing: false };
  var QKEY = 'madar-quran-state-v1';
  var qRestoring = false;
  function qSave() {
    try {
      var a = audio();
      localStorage.setItem(QKEY, JSON.stringify({
        reciter: q.reciter, surah: q.surah,
        time: a && a.currentTime ? a.currentTime : 0,
        playing: !!q.playing, volume: a ? a.volume : 1, muted: a ? !!a.muted : false,
        savedAt: Date.now()
      }));
    } catch (e) {}
  }
  function qLoad() {
    try { return JSON.parse(localStorage.getItem(QKEY) || 'null'); } catch (e) { return null; }
  }
  var calCursor = new Date(); calCursor.setDate(1);

  function pad(n) { return String(n).padStart(3, '0'); }
  function fmt(s) { if (!isFinite(s)) return '0:00'; s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dstr(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* ---------- المساعد الآلي: إجابات محلية من محتوى مَدار، بلا مفاتيح ولا تكلفة ---------- */
  function normAr(t) {
    return String(t || '').toLowerCase()
      .replace(/[ً-ٰٟ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^a-z0-9\u0600-\u06FF ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function subjectsAnswer() {
    var names = [];
    try {
      if (typeof state !== 'undefined' && state.subjects && state.subjects.length) {
        state.subjects.forEach(function (s) { if (names.indexOf(s.name_ar) < 0) names.push(s.name_ar); });
      }
    } catch (e) {}
    if (!names.length) names = ['اللغة العربية','اللغة الإنجليزية','اللغة الفرنسية (الجنرال)','اللغة الألمانية','اللغة الإيطالية','اللغة الإسبانية','الرياضيات','العلوم','الفيزياء','الكيمياء','الأحياء','التاريخ','الجغرافيا'];
    return 'مواد مَدار للمراحل الابتدائية والإعدادية والثانوية: ' + names.join('، ') +
      '. اضغط أي مادة في قسم «مواد مَدار» لفتح صفحتها والتسجيل فيها مباشرة.';
  }
  var ASSISTANT_INTENTS = [
    { k: ['سجل', 'تسجيل', 'التحاق', 'اشترك', 'ابني', 'طالب جديد'],
      a: 'للتسجيل: من «مواد مَدار» اضغط المادة، أو املأ «طلب تسجيل جديد» (اسم الطالب وولي الأمر ورقم واتساب، ثم المرحلة والصف والمادة) واضغط «إرسال طلب التسجيل». يصل الطلب لإدارة مَدار ولمعلم المادة، وسيتواصل معك فريق مَدار لتأكيد التسجيل والمجموعة.',
      links: [['طلب تسجيل', 'register'], ['مواد مَدار', 'branches'], ['طريقة الاستخدام', 'howto']] },
    { k: ['مواد', 'ماده', 'مواد المنصه', 'فرنسي', 'الجنرال', 'مراحل', 'اعدادي', 'ثانوي'],
      a: subjectsAnswer, links: [['مواد مَدار', 'branches'], ['طلب تسجيل', 'register']] },
    { k: ['دخول', 'تسجيل الدخول', 'حساب', 'انشاء حساب', 'باسورد', 'كلمه المرور', 'نسيت'],
      a: 'إنشاء الحساب من «إنشاء حساب جديد» واختر نوعك: طالب أو معلم جديد أو ولي أمر. بعد اعتماد مدير مَدار وربط حسابك ببياناتك تفتح لوحتك عند تسجيل الدخول. مدير مَدار يدخل من رابط «دخول مدير مَدار» في تذييل الصفحة أو أسفل نافذة تسجيل الدخول بالميل وكلمة المرور والرمز السري. لو نسيت كلمة المرور تواصل مع إدارة مَدار، ولا تشاركها مع أحد.',
      links: [['تسجيل الدخول / إنشاء حساب', 'auth'], ['الأسئلة الشائعة', 'faq']] },
    { k: ['مجموعه', 'مجموعات', 'مواعيد', 'ميعاد', 'حصه', 'حصص'],
      a: 'مواعيد كل مجموعة مكتوبة على بطاقتها في صفحة المادة، وللطالب وولي الأمر داخل اللوحة بعد الدخول وربط الحساب. المعلم يدير مجموعات مادته ومواعيدها وطلابها من «لوحة تحكم المعلم»، ومدير مَدار يدير كل المواد والمجموعات من «إدارة المواد والمجموعات».',
      links: [['مواد مَدار', 'branches'], ['طريقة الاستخدام', 'howto']] },
    { k: ['شرح', 'شروحات', 'ملف', 'ملفات', 'تنزيل', 'تحميل', 'مذكره'],
      a: 'الشروحات والتنزيلات في صفحة كل مادة من زر «الشروحات والتنزيلات» — عرض وتنزيل مباشر. المعلم يرفع ملفات مادته من «رفع مواد / شروحات» أو لوحة تحكمه.',
      links: [['مواد مَدار', 'branches'], ['الأسئلة الشائعة', 'faq']] },
    { k: ['معلم', 'مدرس', 'تدريس', 'لوحه تحكم المعلم'],
      a: 'المعلم الجديد ينشئ حسابًا ويختار «معلم جديد» ويحدد مادته. بعد اعتماد مدير مَدار وربط حسابه بمادته، يفتح صفحة مادته ويضغط «لوحة تحكم المعلم» ويدخل الرمز السري لإدارة طلبات مادته ومجموعاته وطلابه وملفاته — صلاحيته لقسمه فقط.',
      links: [['إنشاء حساب', 'auth'], ['طريقة الاستخدام', 'howto']] },
    { k: ['ولي امر', 'ابني', 'حضور', 'غياب', 'اشتراك', 'متابعه', 'تقرير'],
      a: 'ولي الأمر ينشئ حسابًا ويختار «ولي أمر» ويكتب اسم ابنه. بعد ربط الإدارة لحسابه بابنه يتابع من لوحته مجموعاته ومواعيدها وحضوره وغيابه واشتراكاته وإشعارات مَدار. عند الغياب يصل إشعار داخل مَدار، ورسالة الواتساب يرسلها المعلم أو الإدارة بأنفسهم.',
      links: [['إنشاء حساب', 'auth'], ['طريقة الاستخدام', 'howto'], ['الأسئلة الشائعة', 'faq']] },
    { k: ['مدير', 'اداره', 'الرمز', 'رمز سري', 'لوحه الاداره', 'اعتماد'],
      a: 'مدير مَدار يدخل من رابط «دخول مدير مَدار» في تذييل الصفحة أو أسفل نافذة تسجيل الدخول بالميل وكلمة المرور والرمز السري. من لوحته: طلبات التسجيل، الحسابات والاعتماد والربط، و«إدارة المواد والمجموعات» بزر إدارة على بطاقة كل مادة وكل مدرس. وزر «العودة إلى مَدار» يرجعه للصفحة العامة مع بقاء دخوله، و«لوحة الإدارة» يعيده للوحة دون رمز جديد في نفس الجلسة.',
      links: [['طريقة الاستخدام', 'howto'], ['الأسئلة الشائعة', 'faq']] },
    { k: ['قران', 'مشغل', 'قارئ', 'سوره', 'منشاوي'],
      a: 'اضغط زر «القرآن» العائم المنفصل في جانب الشاشة لفتح مشغل القرآن الكريم: اختر القارئ من ستة قراء (المنشاوي، محمود علي البنا، الحصري، عبد الباسط، محمد أيوب، علي جابر) واختر السورة واستمع.',
      links: [] },
    { k: ['تقويم', 'مناسبات', 'اجازه', 'امتحان', 'رمضان'],
      a: 'اضغط زر «أدوات» العائم ثم «التقويم» لعرض مواعيد الدراسة والامتحانات والمناسبات الإسلامية والقومية في مصر، مع المناسبات القادمة.',
      links: [] },
    { k: ['سعر', 'اسعار', 'فلوس', 'دفع', 'اشتراكات', 'كام'],
      a: 'لكل مجموعة سعر اشتراك شهري يحدده مدير مَدار أو معلم المادة، ويظهر على بطاقة المجموعة في لوحات الإدارة والمعلم. بعد ربط الحساب يرى الطالب وولي أمره اشتراكه فقط: المستحق والمدفوع والمتبقي وتاريخ الاستحقاق وحالته (مدفوع/جزئي/متأخر)، وتسجَّل الدفعات بإيصالات مرقمة. املأ طلب التسجيل وسيتواصل معك فريق مَدار بسعر مجموعة ابنك وتفاصيل السداد.',
      links: [['طلب تسجيل', 'register'], ['الأسئلة الشائعة', 'faq']] },
    { k: ['استخدام', 'طريقه', 'ازاي', 'كيف', 'شرح المنصه', 'اسئله', 'شائعه'],
      a: 'قسم «طريقة استخدام مَدار والتسجيل» فيه خطوات الطالب وولي الأمر والمعلم والمدير، وقسم «الأسئلة الشائعة» فيه إجابات التسجيل والدخول والمواد والمجموعات والملفات والمتابعة.',
      links: [['طريقة الاستخدام', 'howto'], ['الأسئلة الشائعة', 'faq']] },
    { k: ['سلام', 'اهلا', 'مرحبا', 'هاي'],
      a: 'أهلًا بك في «مَدار» اسألني عن التسجيل أو المواد أو الدخول أو المجموعات والمواعيد أو الشروحات، أو اضغط سؤالًا مقترحًا بالأسفل.',
      links: [['طريقة الاستخدام', 'howto'], ['الأسئلة الشائعة', 'faq']] }
  ];
  var ASSISTANT_SUGGESTIONS = ['كيف أسجّل ابني؟', 'ما المواد المتاحة؟', 'كيف أنشئ حسابًا؟',
    'أين الشروحات والتنزيلات؟', 'مواعيد المجموعات؟', 'أنا معلم جديد، كيف أبدأ؟', 'طريقة استخدام مَدار'];
  function assistantAnswer(text) {
    var t = normAr(text), best = null, bestScore = 0;
    ASSISTANT_INTENTS.forEach(function (it) {
      var score = 0;
      it.k.forEach(function (k) { if (t.indexOf(normAr(k)) > -1) score += normAr(k).length; });
      if (score > bestScore) { bestScore = score; best = it; }
    });
    if (!best) return {
      a: 'لم أفهم سؤالك تمامًا. جرّب كلمات مثل: التسجيل، المواد، إنشاء حساب، المجموعات والمواعيد، الشروحات، ولي الأمر، المعلم. أو افتح «طريقة الاستخدام» و«الأسئلة الشائعة».',
      links: [['طريقة الاستخدام', 'howto'], ['الأسئلة الشائعة', 'faq'], ['طلب تسجيل', 'register']]
    };
    return { a: typeof best.a === 'function' ? best.a() : best.a, links: best.links || [] };
  }
  function assistantSay(who, text, links) {
    var log = document.getElementById('assistant-log');
    if (!log) return;
    var div = document.createElement('div');
    div.className = 'assistant-msg ' + who;
    div.innerHTML = '<p>' + esc(text) + '</p>' + (links && links.length
      ? '<div class="assistant-links">' + links.map(function (l) {
          return '<button type="button" data-assistant-go="' + l[1] + '">' + esc(l[0]) + ' ←</button>';
        }).join('') + '</div>' : '');
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    div.querySelectorAll('[data-assistant-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.getElementById('assistant-panel').hidden = true;
        var el = document.getElementById(b.dataset.assistantGo);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }
  var assistantHoverOpenedAt = 0;
  function wireAssistant() {
    var fab = document.getElementById('assistant-fab');
    var assistantHoverTimer = null;
    fab.addEventListener('pointerenter', function (e) {
      /* على أجهزة التأشير الدقيق: التأشير على الأيقونة يخرج المحادثة،
         بمهلة قصيرة حتى لا تفتح عند المرور العابر أو بدء السحب */
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      clearTimeout(assistantHoverTimer);
      assistantHoverTimer = setTimeout(function () {
        if (fab.classList.contains('float-dragging')) return;
        var panel = document.getElementById('assistant-panel');
        if (panel.hidden) {
          assistantHoverOpenedAt = Date.now();
          togglePanel('assistant-panel');
        }
      }, 220);
    });
    ['pointerleave', 'pointerdown'].forEach(function (ev) {
      fab.addEventListener(ev, function () { clearTimeout(assistantHoverTimer); });
    });
    fab.addEventListener('click', function () {
      /* الضغطة التي تلي الفتح بالتأشير مباشرة لا تغلق المحادثة */
      if (Date.now() - assistantHoverOpenedAt < 700 &&
          !document.getElementById('assistant-panel').hidden) return;
      togglePanel('assistant-panel');
    });
    document.querySelectorAll('[data-assistant-q]').forEach(function (b) {
      b.addEventListener('click', function () {
        assistantSay('user', b.dataset.assistantQ);
        var r = assistantAnswer(b.dataset.assistantQ);
        assistantSay('bot', r.a, r.links);
      });
    });
    document.getElementById('assistant-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = document.getElementById('assistant-input');
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      assistantSay('user', text);
      var r = assistantAnswer(text);
      assistantSay('bot', r.a, r.links);
    });
    assistantSay('bot', 'أهلًا بك في «مَدار | MADAR» تعليم يصنع مستقبلك. أنا المساعد الآلي. اسألني عن التسجيل والمواد والدخول والمجموعات والشروحات، أو اضغط سؤالًا مقترحًا.',
      [['طريقة الاستخدام', 'howto'], ['الأسئلة الشائعة', 'faq']]);
  }
  window.AlManssaAssistant = {
    open: function () { togglePanel('assistant-panel'); },
    answer: assistantAnswer
  };


  /* ---------- أزرار عائمة منفصلة قابلة للسحب وحفظ مكان كل زر ----------
     مَدار إدارة وحده، والقرآن وحده، والمساعد أيقونة منبثقة،
     والتقويم داخل زر الأدوات حتى لا تزدحم الشاشة. */
  var FLOAT_POS_KEY = 'al-manssa-floating-buttons-pos-v4';
  var floatSuppressClick = {};
  var FLOAT_ITEMS = [
    { key: 'admin', elId: 'control-fab', handleId: 'control-fab' },
    { key: 'quran', elId: 'quran-fab', handleId: 'quran-fab' },
    { key: 'tools', elId: 'dock-tools-wrap', handleId: 'dock-fab' },
    { key: 'assistant', elId: 'assistant-fab', handleId: 'assistant-fab' }
  ];
  function clampNum(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function dockEl() { return document.getElementById('feat-dock'); }
  function floatItem(key) {
    return FLOAT_ITEMS.filter(function (i) { return i.key === key; })[0];
  }
  function loadFloatPositions() {
    try { return JSON.parse(localStorage.getItem(FLOAT_POS_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function applyFloatPos(item, left, top, save) {
    var el = document.getElementById(item.elId); if (!el) return;
    var r = el.getBoundingClientRect();
    var maxL = Math.max(8, window.innerWidth - r.width - 8);
    var maxT = Math.max(8, window.innerHeight - r.height - 8);
    left = clampNum(left, 8, maxL); top = clampNum(top, 8, maxT);
    el.classList.add('float-custom-pos');
    el.style.left = left + 'px'; el.style.top = top + 'px';
    el.style.right = 'auto'; el.style.bottom = 'auto';
    if (item.key === 'tools') {
      el.classList.toggle('menu-below', top < 190);
    }
    if (save) {
      try {
        var all = loadFloatPositions();
        all[item.key] = {
          xr: maxL > 8 ? (left - 8) / (maxL - 8) : 0,
          yr: maxT > 8 ? (top - 8) / (maxT - 8) : 0
        };
        localStorage.setItem(FLOAT_POS_KEY, JSON.stringify(all));
      } catch (e) {}
    }
    positionOpenPanels();
  }
  function restoreFloatPositions() {
    var all = loadFloatPositions();
    FLOAT_ITEMS.forEach(function (item) {
      var el = document.getElementById(item.elId), pos = all[item.key];
      if (!el || !pos) return;
      var r = el.getBoundingClientRect();
      var maxL = Math.max(8, window.innerWidth - r.width - 8);
      var maxT = Math.max(8, window.innerHeight - r.height - 8);
      applyFloatPos(item,
        8 + clampNum(Number(pos.xr) || 0, 0, 1) * (maxL - 8),
        8 + clampNum(Number(pos.yr) || 0, 0, 1) * (maxT - 8), false);
    });
  }
  function resetFloatPositions() {
    try { localStorage.removeItem(FLOAT_POS_KEY); } catch (e) {}
    FLOAT_ITEMS.forEach(function (item) {
      var el = document.getElementById(item.elId); if (!el) return;
      el.classList.remove('float-custom-pos', 'menu-below');
      el.style.left = el.style.top = el.style.right = el.style.bottom = '';
    });
    ['quran-panel','cal-panel','assistant-panel'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.width = el.style.maxHeight = '';
    });
    positionOpenPanels();
  }
  function setToolsOpen(open) {
    var wrap = document.getElementById('dock-tools-wrap');
    var fab = document.getElementById('dock-fab');
    var menu = document.getElementById('dock-tools');
    if (!wrap || !fab || !menu) return;
    wrap.classList.toggle('tools-open', open);
    menu.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.setAttribute('aria-label', open ? 'إغلاق الأدوات' : 'فتح الأدوات: التقويم');
    if (wrap.classList.contains('float-custom-pos')) {
      var r = wrap.getBoundingClientRect();
      wrap.classList.toggle('menu-below', r.top < 190);
    }
  }
  function panelAnchor(el) {
    if (el.id === 'quran-panel') return document.getElementById('quran-fab');
    if (el.id === 'assistant-panel') return document.getElementById('assistant-fab');
    return document.getElementById('dock-fab');
  }
  function positionPanel(el) {
    if (!el || el.hidden) return;
    /* على الجوال اللوحة Bottom Sheet نظيفة لا تلاحق مكان الزر */
    if (window.innerWidth <= 640) {
      el.style.left = el.style.top = el.style.right = el.style.bottom = '';
      el.style.width = el.style.maxHeight = '';
      el.classList.remove('panel-pop-left', 'panel-pop-right');
      return;
    }
    var anchor = panelAnchor(el); if (!anchor) return;
    var dr = anchor.getBoundingClientRect();
    var margin = 8, gap = 12;
    var width = Math.min(el.id === 'cal-panel' ? 560 : 400, window.innerWidth - margin * 2);
    el.style.width = width + 'px';
    el.style.right = 'auto'; el.style.bottom = 'auto';
    el.style.maxHeight = Math.min(window.innerHeight - margin * 2, 720) + 'px';
    var pr = el.getBoundingClientRect();
    /* اللوحة تنبثق بجوار زرها: يساره إن كان في النصف الأيمن، والعكس */
    var left, popLeft = dr.left + dr.width / 2 > window.innerWidth / 2;
    if (popLeft && dr.left - gap - width >= margin) left = dr.left - gap - width;
    else if (!popLeft && dr.right + gap + width <= window.innerWidth - margin) left = dr.right + gap;
    else left = clampNum(dr.left, margin, Math.max(margin, window.innerWidth - width - margin));
    el.classList.toggle('panel-pop-left', popLeft);
    el.classList.toggle('panel-pop-right', !popLeft);
    var top = clampNum(dr.bottom - pr.height, margin,
      Math.max(margin, window.innerHeight - pr.height - margin));
    el.style.left = left + 'px'; el.style.top = top + 'px';
  }
  function positionOpenPanels() {
    ['quran-panel','cal-panel','assistant-panel'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.hidden) positionPanel(el);
    });
  }
  function wireDraggableFloats() {
    restoreFloatPositions();
    FLOAT_ITEMS.forEach(function (item) {
      var el = document.getElementById(item.elId);
      var handle = document.getElementById(item.handleId);
      if (!el || !handle) return;
      var drag = null;
      handle.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        var r = el.getBoundingClientRect();
        drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY,
                 left: r.left, top: r.top, moved: false };
      });
      handle.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
        if (!drag.moved && Math.hypot(dx, dy) < 7) return;
        if (!drag.moved) {
          drag.moved = true;
          el.classList.add('float-dragging');
          try { handle.setPointerCapture(e.pointerId); } catch (err) {}
        }
        e.preventDefault();
        applyFloatPos(item, drag.left + dx, drag.top + dy, false);
      });
      function endDrag(e) {
        if (!drag || e.pointerId !== drag.id) return;
        if (drag.moved) {
          floatSuppressClick[item.key] = Date.now() + 350;
          var r = el.getBoundingClientRect();
          applyFloatPos(item, r.left, r.top, true);
        }
        el.classList.remove('float-dragging');
        drag = null;
      }
      handle.addEventListener('pointerup', endDrag);
      handle.addEventListener('pointercancel', endDrag);
      /* بعد السحب لا تُفتح الوجهة/اللوحة بالضغطة نفسها */
      handle.addEventListener('click', function (e) {
        if (Date.now() < (floatSuppressClick[item.key] || 0)) {
          e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        }
      }, true);
      handle.addEventListener('keydown', function (e) {
        var step = e.shiftKey ? 40 : 12, r = el.getBoundingClientRect(), handled = true;
        if (e.key === 'ArrowLeft') applyFloatPos(item, r.left - step, r.top, true);
        else if (e.key === 'ArrowRight') applyFloatPos(item, r.left + step, r.top, true);
        else if (e.key === 'ArrowUp') applyFloatPos(item, r.left, r.top - step, true);
        else if (e.key === 'ArrowDown') applyFloatPos(item, r.left, r.top + step, true);
        else if (e.key === 'Home') resetFloatPositions();
        else handled = false;
        if (handled) e.preventDefault();
      });
    });
    document.getElementById('dock-fab').addEventListener('click', function () {
      var wrap = document.getElementById('dock-tools-wrap');
      setToolsOpen(!wrap.classList.contains('tools-open'));
    });
    document.getElementById('dock-reset').addEventListener('click', function (e) {
      e.stopPropagation(); resetFloatPositions(); setToolsOpen(false);
    });
    document.getElementById('dock-tools').addEventListener('click', function (e) {
      if (e.target.closest('#cal-fab')) setToolsOpen(false);
    });
    document.addEventListener('click', function (e) {
      if (e.target.closest('#feat-dock,#quran-panel,#cal-panel,#assistant-panel')) return;
      setToolsOpen(false);
      ['quran-panel','cal-panel','assistant-panel'].forEach(function (id) {
        document.getElementById(id).hidden = true;
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      setToolsOpen(false);
      ['quran-panel','cal-panel','assistant-panel'].forEach(function (id) {
        document.getElementById(id).hidden = true;
      });
    });
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        restoreFloatPositions();
        positionOpenPanels();
      }, 120);
    });
  }
  function svgIcon(name) {
    var paths = {
      admin: '<path d="M4 14a8 8 0 1 1 16 0"/><path d="M12 14l4.2-4.2"/><circle cx="12" cy="14" r="1.6"/><path d="M4 18h16M6.5 10.5l-1.4-1.4M17.5 10.5l1.4-1.4M12 6V4"/>',
      quran: '<path d="M12 6c-1.8-1.5-4-2.2-7-2.2v14c3 0 5.2.7 7 2.2 1.8-1.5 4-2.2 7-2.2v-14c-3 0-5.2.7-7 2.2Z"/><path d="M12 6v14"/>',
      assistant: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
      calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3M7.5 17.5h3"/>',
      tools: '<path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>',
      reset: '<path d="M4 5v5h5"/><path d="M4.6 10a8 8 0 1 1-.6 5"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      play: '<path d="M8 5.5v13l11-6.5Z" fill="currentColor" stroke="none"/>',
      pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
      prev: '<path d="M6 5v14"/><path d="M19 6l-9 6 9 6Z" fill="currentColor" stroke="none"/>',
      next: '<path d="M18 5v14"/><path d="M5 6l9 6-9 6Z" fill="currentColor" stroke="none"/>',
      volume: '<path d="M4 10v4h3.5L12 18V6l-4.5 4Z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>',
      mute: '<path d="M4 10v4h3.5L12 18V6l-4.5 4Z"/><path d="M16 10l5 5M21 10l-5 5"/>'
    };
    return '<svg class="float-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (paths[name] || '') + '</svg>';
  }

  function mount() {
    if (document.getElementById('feat-dock')) return;
    var dock = document.createElement('div');
    dock.id = 'feat-dock';
    dock.setAttribute('aria-label', 'أزرار مَدار العائمة');
    dock.innerHTML =
      '<a id="control-fab" class="float-btn float-admin" href="/control" draggable="false" ' +
      'aria-label="فتح مَدار إدارة — MADAR ADMIN للمدير والمعلم" title="مَدار إدارة — اضغط للفتح، واسحب لتحريك الزر">' +
      '<span class="fab-ico" aria-hidden="true">' + svgIcon('admin') + '</span>' +
      '<span class="fab-txt">مَدار إدارة<small>MADAR ADMIN</small></span></a>' +
      '<button type="button" id="quran-fab" class="float-btn float-quran" aria-haspopup="dialog" ' +
      'aria-label="فتح مشغل القرآن الكريم" title="القرآن — اضغط للفتح، واسحب لتحريك الزر">' +
      '<span class="fab-ico" aria-hidden="true">' + svgIcon('quran') + '</span>' +
      '<span class="fab-txt">القرآن<small id="quran-fab-sub">الفاتحة — المنشاوي</small></span>' +
      '<span class="fab-play" id="quran-fab-play" aria-hidden="true">' + svgIcon('play') + '</span></button>' +
      '<div id="dock-tools-wrap" class="float-tools-wrap">' +
      '<div id="dock-tools" role="group" aria-label="أدوات مَدار" hidden>' +
      '<button type="button" id="cal-fab" aria-haspopup="dialog" aria-label="فتح التقويم">' +
      '<span class="fab-ico" aria-hidden="true">' + svgIcon('calendar') + '</span>' +
      '<span class="fab-txt">التقويم<small>دراسة ومناسبات</small></span></button>' +
      '<button type="button" id="dock-reset" aria-label="إرجاع كل الأزرار العائمة لأماكنها الافتراضية" ' +
      'title="إرجاع كل الأزرار العائمة لأماكنها الافتراضية">' + svgIcon('reset') +
      '<span>المكان الافتراضي</span></button></div>' +
      '<button type="button" id="dock-fab" class="float-btn float-tools" aria-haspopup="true" aria-expanded="false" ' +
      'aria-controls="dock-tools" aria-label="فتح الأدوات: التقويم" title="أدوات مَدار — اضغط للفتح، واسحب لتحريك الزر">' +
      '<span class="fab-ico" aria-hidden="true">' + svgIcon('tools') + '</span>' +
      '<span class="float-mini-label">أدوات</span></button></div>' +
      '<button type="button" id="assistant-fab" class="float-btn float-assistant" aria-haspopup="dialog" ' +
      'aria-label="فتح المساعد الآلي لمَدار" title="المساعد الآلي — أشّر أو اضغط لفتح المحادثة، واسحب لتحريك الأيقونة">' +
      '<span class="fab-ico" aria-hidden="true">' + svgIcon('assistant') + '</span>' +
      '<span class="float-mini-label">المساعد</span></button>';
    document.body.appendChild(dock);

    var qp = document.createElement('div');
    qp.id = 'quran-panel'; qp.hidden = true; qp.setAttribute('role', 'dialog'); qp.setAttribute('aria-label', 'مشغل القرآن الكريم');
    qp.innerHTML =
      '<div class="feat-head"><div><strong>القرآن الكريم</strong><small>اختر القارئ والسورة واستمع</small></div>' +
      '<button type="button" class="feat-close" data-close="quran-panel" aria-label="إغلاق">' + svgIcon('close') + '</button></div>' +
      '<label class="feat-lbl">القارئ<select id="q-reciter">' +
      RECITERS.map(function (r, i) { return '<option value="' + i + '">' + esc(r.name) + '</option>'; }).join('') + '</select></label>' +
      '<div class="q-featured" aria-label="سور مختارة">' +
      FEATURED.map(function (n) { return '<button type="button" class="q-chip" data-surah="' + n + '">' + esc(SURAHS[n - 1]) + '</button>'; }).join('') + '</div>' +
      '<label class="feat-lbl">السورة<select id="q-surah">' +
      SURAHS.map(function (n, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + '. سورة ' + esc(n) + '</option>'; }).join('') + '</select></label>' +
      '<div class="q-now"><span id="q-now-title">سورة الفاتحة</span><small id="q-now-reciter">محمد صديق المنشاوي</small></div>' +
      '<input type="range" id="q-progress" min="0" max="100" value="0" step="0.1" aria-label="تقدم التشغيل">' +
      '<div class="q-times"><span id="q-cur">0:00</span><span id="q-dur">0:00</span></div>' +
      '<div class="q-controls">' +
      '<button type="button" id="q-prev" aria-label="السورة السابقة">' + svgIcon('prev') + '</button>' +
      '<button type="button" id="q-play" aria-label="تشغيل أو إيقاف">' + svgIcon('play') + '</button>' +
      '<button type="button" id="q-next" aria-label="السورة التالية">' + svgIcon('next') + '</button>' +
      '<button type="button" id="q-mute" aria-label="كتم الصوت">' + svgIcon('volume') + '</button>' +
      '<input type="range" id="q-volume" min="0" max="1" step="0.05" value="1" aria-label="مستوى الصوت"></div>' +
      '<button type="button" id="q-resume" hidden></button>' +
      '<audio id="q-audio" preload="none"></audio>';
    document.body.appendChild(qp);

    var cp = document.createElement('div');
    cp.id = 'cal-panel'; cp.hidden = true; cp.setAttribute('role', 'dialog'); cp.setAttribute('aria-label', 'التقويم');
    cp.innerHTML =
      '<div class="feat-head"><div><strong>التقويم</strong><small>مواعيد الدراسة والمناسبات الإسلامية والقومية في مصر</small></div>' +
      '<button type="button" class="feat-close" data-close="cal-panel" aria-label="إغلاق">' + svgIcon('close') + '</button></div>' +
      '<div class="cal-legend"><span class="cat-study">دراسة</span><span class="cat-islamic">إسلامية</span><span class="cat-national">قومية</span></div>' +
      '<div class="cal-nav"><button type="button" id="cal-prev" aria-label="الشهر السابق">›</button>' +
      '<strong id="cal-title"></strong><button type="button" id="cal-next" aria-label="الشهر التالي">‹</button>' +
      '<button type="button" id="cal-today">اليوم</button></div>' +
      '<div class="cal-grid" id="cal-grid"></div>' +
      '<h3 class="cal-h">المناسبات القادمة</h3><ul class="cal-up" id="cal-up"></ul>' +
      '<div class="imsakia"><strong>إمساكية رمضان</strong><span>قريبًا — تُنشر قبل رمضان بمواقيت الإمساك والإفطار.</span></div>' +
      '<p class="cal-note">المناسبات الإسلامية بعلامة * تواريخ حسابية تقريبية، والتأكيد النهائي لدار الإفتاء المصرية. إجازات رسمية قد تُرحَّل بقرار مجلس الوزراء.</p>';
    document.body.appendChild(cp);

    var ap = document.createElement('div');
    ap.id = 'assistant-panel'; ap.hidden = true; ap.setAttribute('role', 'dialog'); ap.setAttribute('aria-label', 'المساعد الآلي لمَدار');
    ap.innerHTML =
      '<div class="feat-head"><div><strong>المساعد الآلي</strong><small>إجابات فورية عن التسجيل والمواد والدخول والمجموعات والشروحات</small></div>' +
      '<button type="button" class="feat-close" data-close="assistant-panel" aria-label="إغلاق">' + svgIcon('close') + '</button></div>' +
      '<div id="assistant-log" aria-live="polite"></div>' +
      '<div class="assistant-suggestions">' +
      ASSISTANT_SUGGESTIONS.map(function (q) {
        return '<button type="button" data-assistant-q="' + esc(q) + '">' + esc(q) + '</button>';
      }).join('') + '</div>' +
      '<form id="assistant-form"><input id="assistant-input" autocomplete="off" ' +
      'placeholder="اكتب سؤالك… مثال: كيف أسجّل ابني؟" aria-label="سؤالك للمساعد الآلي">' +
      '<button type="submit">اسأل</button></form>';
    document.body.appendChild(ap);

    wireQuran(); wireCalendar(); wireAssistant(); wireDraggableFloats();
  }

  function audio() { return document.getElementById('q-audio'); }
  function setSource(autoplay) {
    var a = audio();
    a.src = RECITERS[q.reciter].base + pad(q.surah) + '.mp3';
    document.getElementById('q-surah').value = String(q.surah);
    document.getElementById('q-now-title').textContent = 'سورة ' + SURAHS[q.surah - 1];
    document.getElementById('q-now-reciter').textContent = RECITERS[q.reciter].name;
    document.getElementById('quran-fab-sub').textContent =
      SURAHS[q.surah - 1] + ' — ' + RECITERS[q.reciter].name.split(' ').slice(-1)[0];
    document.querySelectorAll('.q-chip').forEach(function (c) {
      c.classList.toggle('active', Number(c.dataset.surah) === q.surah);
    });
    if (!qRestoring) qSave();
    if (autoplay) a.play().catch(function () { showResume(); });
  }
  function syncPlay() {
    var icon = svgIcon(q.playing ? 'pause' : 'play');
    document.getElementById('q-play').innerHTML = icon;
    document.getElementById('quran-fab-play').innerHTML = icon;
    document.getElementById('quran-fab').classList.toggle('playing', q.playing);
  }
  function showResume() {
    var saved = qLoad(), btn = document.getElementById('q-resume');
    if (!btn || !saved || !saved.playing) return;
    btn.hidden = false;
    btn.textContent = 'استئناف سورة ' + SURAHS[q.surah - 1] + ' — ' + RECITERS[q.reciter].name +
      ' من حيث توقفت قبل التحديث';
  }
  function hideResume() {
    var btn = document.getElementById('q-resume');
    if (btn) btn.hidden = true;
  }
  function wireQuran() {
    var a = audio();
    document.getElementById('quran-fab').addEventListener('click', function () { togglePanel('quran-panel'); });
    document.getElementById('q-play').addEventListener('click', function () {
      if (!a.src) setSource(false);
      if (a.paused) a.play().catch(function () { showResume(); }); else a.pause();
    });
    document.getElementById('q-resume').addEventListener('click', function () {
      hideResume();
      if (!a.src) setSource(false);
      a.play().catch(function () { showResume(); });
    });
    document.getElementById('q-prev').addEventListener('click', function () {
      q.surah = q.surah > 1 ? q.surah - 1 : 114; setSource(q.playing);
    });
    document.getElementById('q-next').addEventListener('click', function () {
      q.surah = q.surah < 114 ? q.surah + 1 : 1; setSource(q.playing);
    });
    document.getElementById('q-reciter').addEventListener('change', function (e) {
      q.reciter = Number(e.target.value); setSource(q.playing);
    });
    document.getElementById('q-surah').addEventListener('change', function (e) {
      q.surah = Number(e.target.value); setSource(true);
    });
    document.querySelectorAll('.q-chip').forEach(function (c) {
      c.addEventListener('click', function () { q.surah = Number(c.dataset.surah); setSource(true); });
    });
    var prog = document.getElementById('q-progress');
    prog.addEventListener('input', function () {
      if (a.duration) a.currentTime = (Number(prog.value) / 100) * a.duration;
    });
    document.getElementById('q-volume').addEventListener('input', function (e) {
      a.volume = Number(e.target.value); a.muted = a.volume === 0; syncMute();
    });
    document.getElementById('q-mute').addEventListener('click', function () { a.muted = !a.muted; syncMute(); });
    function syncMute() { document.getElementById('q-mute').innerHTML = svgIcon(a.muted ? 'mute' : 'volume'); }
    a.addEventListener('play', function () { q.playing = true; hideResume(); syncPlay(); qSave(); });
    a.addEventListener('pause', function () {
      /* أثناء إغلاق/تحديث الصفحة لا نمسح نية التشغيل المحفوظة */
      if (!window.__madarQuranUnloading) { q.playing = false; qSave(); }
      syncPlay();
    });
    window.addEventListener('beforeunload', function () {
      window.__madarQuranUnloading = true; qSave();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') qSave();
    });
    a.addEventListener('ended', function () {
      q.surah = q.surah < 114 ? q.surah + 1 : 1; setSource(true);
    });
    var lastSave = 0;
    a.addEventListener('timeupdate', function () {
      document.getElementById('q-cur').textContent = fmt(a.currentTime);
      if (a.duration) prog.value = String((a.currentTime / a.duration) * 100);
      var now = Date.now();
      if (now - lastSave > 3000) { lastSave = now; qSave(); }
    });
    a.addEventListener('seeked', qSave);
    a.addEventListener('loadedmetadata', function () {
      document.getElementById('q-dur').textContent = fmt(a.duration);
    });
    /* استعادة ما قبل الريفريش: القارئ والسورة والموضع وحالة التشغيل */
    var saved = qLoad();
    if (saved && RECITERS[saved.reciter] && saved.surah >= 1 && saved.surah <= 114) {
      q.reciter = saved.reciter; q.surah = saved.surah;
      document.getElementById('q-reciter').value = String(q.reciter);
      if (typeof saved.volume === 'number') {
        a.volume = Math.min(1, Math.max(0, saved.volume));
        document.getElementById('q-volume').value = String(a.volume);
      }
      a.muted = !!saved.muted; syncMute();
      qRestoring = true; setSource(false); qRestoring = false;
      var restoreTime = function () {
        if (saved.time > 1 && (!a.duration || saved.time < a.duration - 2)) {
          try { a.currentTime = saved.time; } catch (e) {}
        }
        document.getElementById('q-cur').textContent = fmt(a.currentTime || saved.time || 0);
      };
      a.addEventListener('loadedmetadata', restoreTime, { once: true });
      if (saved.playing) {
        q.playing = true; syncPlay();
        /* المتصفح قد يمنع التشغيل التلقائي بعد الريفريش؛ عندها يظهر زر الاستئناف */
        var tryPlay = function () {
          restoreTime();
          var p = a.play();
          if (p && p.catch) p.catch(function () { q.playing = false; syncPlay(); showResume(); });
        };
        if (a.readyState >= 1) tryPlay();
        else a.addEventListener('loadedmetadata', tryPlay, { once: true });
        /* لو لم يبدأ فعليًا خلال ثوانٍ، اعرض زر الاستئناف بدل الصمت */
        setTimeout(function () { if (a.paused) { q.playing = false; syncPlay(); showResume(); } }, 4000);
      }
    } else {
      setSource(false);
    }
  }

  function togglePanel(id) {
    setToolsOpen(false);
    ['quran-panel', 'cal-panel', 'assistant-panel'].forEach(function (p) {
      var el = document.getElementById(p);
      el.hidden = p === id ? !el.hidden : true;
    });
    if (id === 'cal-panel' && !document.getElementById(id).hidden) renderCalendar();
    positionOpenPanels();
  }
  function wireCalendar() {
    document.getElementById('cal-fab').addEventListener('click', function () { togglePanel('cal-panel'); });
    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { document.getElementById(b.dataset.close).hidden = true; });
    });
    document.getElementById('cal-prev').addEventListener('click', function () {
      calCursor.setMonth(calCursor.getMonth() - 1); renderCalendar();
    });
    document.getElementById('cal-next').addEventListener('click', function () {
      calCursor.setMonth(calCursor.getMonth() + 1); renderCalendar();
    });
    document.getElementById('cal-today').addEventListener('click', function () {
      calCursor = new Date(); calCursor.setDate(1); renderCalendar();
    });
  }
  function eventsOn(ds) { return EVENTS.filter(function (e) { return e.date === ds; }); }
  function renderCalendar() {
    var y = calCursor.getFullYear(), m = calCursor.getMonth();
    document.getElementById('cal-title').textContent = MONTHS[m] + ' ' + y;
    var first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
    var today = dstr(new Date());
    var html = DAYS.map(function (d) { return '<div class="cal-dow">' + d.slice(0, 4) + '</div>'; }).join('');
    for (var i = 0; i < first.getDay(); i++) html += '<div class="cal-day empty"></div>';
    for (var d = 1; d <= days; d++) {
      var ds = dstr(new Date(y, m, d)), evs = eventsOn(ds);
      html += '<div class="cal-day' + (ds === today ? ' today' : '') + (evs.length ? ' has' : '') + '"' +
        (evs.length ? ' title="' + esc(evs.map(function (e) { return e.title; }).join('، ')) + '"' : '') + '>' +
        '<span class="cal-num">' + d + '</span>' +
        evs.map(function (e) { return '<span class="cal-ev cat-' + e.cat + '">' + esc(e.title) + (e.approx ? ' *' : '') + '</span>'; }).join('') +
        '</div>';
    }
    document.getElementById('cal-grid').innerHTML = html;
    var up = EVENTS.filter(function (e) { return e.date >= today; }).slice(0, 8);
    document.getElementById('cal-up').innerHTML = up.length ? up.map(function (e) {
      var dt = new Date(e.date + 'T12:00:00');
      return '<li><span class="cal-dot cat-' + e.cat + '"></span><div><strong>' + esc(e.title) + (e.approx ? ' *' : '') +
        '</strong><small>' + DAYS[dt.getDay()] + ' ' + dt.getDate() + ' ' + MONTHS[dt.getMonth()] + ' ' + dt.getFullYear() +
        ' — ' + CAT[e.cat] + '</small></div></li>';
    }).join('') : '<li>لا مناسبات قادمة مسجلة.</li>';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

/* ===== دخول الإدارة برقم سري + صفحات المواد =====
   الأمان الحقيقي: Supabase Auth + RLS ودور admin. الرقم السري بوابة
   واجهة إضافية فقط: يُضبط أول مرة من محمود ويُحفظ مجزّأً (SHA-256
   بملح) محليًا، وجدول admin_settings (supabase/admin-pin.sql) يتيح
   حفظه في قاعدة البيانات بصلاحية الأدمن فقط بعد تشغيل الملف. */
(function () {
  'use strict';
  var SUBJECT_PAGES = {
    'اللغة الفرنسية': { slug: 'french', title: 'الجنرال في اللغة الفرنسية', desc: 'فرع اللغة الفرنسية في مَدار: قواعد ومفردات ومحادثة وتدريب على الامتحان بأسلوب منظم أولًا بأول.' },
    'اللغة الألمانية': { slug: 'german', title: 'اللغة الألمانية', desc: 'اللغة الألمانية كلغة أجنبية ثانية: أساسيات وقواعد ومفردات وتدريب مستمر.' },
    'اللغة العربية': { slug: 'arabic', title: 'اللغة العربية', desc: 'نحو وبلاغة وأدب ونصوص وقراءة متحررة وتعبير، بمتابعة دقيقة لكل طالب.' },
    'اللغة الإنجليزية': { slug: 'english', title: 'اللغة الإنجليزية', desc: 'قواعد ومفردات ومهارات قراءة وكتابة ومحادثة للمرحلتين الإعدادية والثانوية.' },
    'الرياضيات': { slug: 'math', title: 'الرياضيات', desc: 'شرح مبسط وتدريب مكثف على كل فروع الرياضيات وحل امتحانات.' },
    'العلوم': { slug: 'science', title: 'العلوم', desc: 'علوم المرحلة الإعدادية بأسلوب تفاعلي يربط الدرس بالتطبيق.' },
    'الفيزياء': { slug: 'physics', title: 'الفيزياء', desc: 'فهم عميق للقوانين وتدريب على المسائل بنظام الامتحان الحديث.' },
    'الكيمياء': { slug: 'chemistry', title: 'الكيمياء', desc: 'كيمياء عضوية وغير عضوية بشرح منظم وخرائط ذهنية وتدريبات.' },
    'الأحياء': { slug: 'biology', title: 'الأحياء', desc: 'أحياء برسومات توضيحية ومراجعات دورية وتدريب على أسئلة الامتحان.' },
    'التاريخ': { slug: 'history', title: 'التاريخ', desc: 'تاريخ مصر والعالم بأسلوب قصصي وربط بالأحداث والخرائط.' },
    'الجغرافيا': { slug: 'geography', title: 'الجغرافيا', desc: 'جغرافيا طبيعية وبشرية وخرائط وتدريب على أسئلة الامتحان.' },
    'الدراسات الاجتماعية': { slug: 'social', title: 'الدراسات الاجتماعية', desc: 'تاريخ وجغرافيا المرحلة الإعدادية بشرح مبسط ومراجعات.' },
    'الفلسفة والمنطق': { slug: 'philosophy', title: 'الفلسفة والمنطق', desc: 'فلسفة ومنطق بأسلوب يبني التفكير ويجهز للامتحان.' },
    'التربية الدينية': { slug: 'religion', title: 'التربية الدينية', desc: 'تربية دينية بقيم وأخلاق وشرح مبسط للمنهج.' },
    'الحاسب الآلي': { slug: 'computer', title: 'الحاسب الآلي', desc: 'حاسب آلي وتكنولوجيا معلومات بمهارات عملية وتطبيق.' },
    'اللغة الإيطالية': { slug: 'italian', title: 'اللغة الإيطالية', desc: 'اللغة الإيطالية كلغة أجنبية ثانية للمرحلتين الإعدادية والثانوية: أساسيات وقواعد ومحادثة.' },
    'اللغة الإسبانية': { slug: 'spanish', title: 'اللغة الإسبانية', desc: 'اللغة الإسبانية كلغة أجنبية ثانية للمرحلتين الإعدادية والثانوية: أساسيات وقواعد ومحادثة.' },
    'العلوم المتكاملة': { slug: 'integrated-science', title: 'العلوم المتكاملة', desc: 'علوم متكاملة للصف الأول الثانوي بأسلوب يربط الفيزياء والكيمياء والأحياء بالتطبيق.' },
    'الجيولوجيا وعلوم البيئة': { slug: 'geology', title: 'الجيولوجيا وعلوم البيئة', desc: 'جيولوجيا وعلوم بيئة برسومات وخرائط وتدريب على أسئلة الامتحان.' },
    'علم النفس والاجتماع': { slug: 'psychology', title: 'علم النفس والاجتماع', desc: 'علم نفس واجتماع بأسلوب مبسط يربط النظرية بالحياة اليومية.' },
    'التربية الوطنية': { slug: 'national-education', title: 'التربية الوطنية', desc: 'تربية وطنية وقيم مواطنة بشرح مبسط ومراجعات.' },
    'الإحصاء': { slug: 'statistics', title: 'الإحصاء', desc: 'إحصاء واحتمالات بتدريب مكثف على مسائل الامتحان.' },
    'البرمجة والذكاء الاصطناعي': { slug: 'programming-ai', title: 'البرمجة والذكاء الاصطناعي', desc: 'أساسيات البرمجة والذكاء الاصطناعي بتطبيق عملي خطوة بخطوة.' },
    'التربية الفنية': { slug: 'art', title: 'التربية الفنية', desc: 'تربية فنية للمرحلتين الابتدائية والإعدادية: رسم وتلوين وأشغال فنية بمتابعة عملية.' },
    'تكنولوجيا المعلومات والاتصالات': { slug: 'ict', title: 'تكنولوجيا المعلومات والاتصالات', desc: 'مهارات رقمية للصفوف من الرابع إلى السادس الابتدائي: حاسب وإنترنت وتطبيق عملي آمن.' },
    'المهارات المهنية': { slug: 'professional-skills', title: 'المهارات المهنية', desc: 'مهارات عملية وحياتية للمرحلة الابتدائية بأنشطة تطبيقية ممتعة.' },
    'القيم واحترام الآخر': { slug: 'values', title: 'القيم واحترام الآخر', desc: 'قيم وأخلاق واحترام وتعاون للمرحلة الابتدائية بأسلوب قصصي مبسط.' },
    'التربية البدنية والصحية': { slug: 'physical-health', title: 'التربية البدنية والصحية', desc: 'نشاط بدني وعادات صحية سليمة لطلاب المرحلة الابتدائية.' },
    'التربية الموسيقية': { slug: 'music', title: 'التربية الموسيقية', desc: 'إيقاع ولحن وتذوق موسيقي للمرحلة الابتدائية.' },
    'أنشطة التوكاتسو': { slug: 'tokkatsu', title: 'أنشطة التوكاتسو', desc: 'أنشطة جماعية يابانية الأصل لبناء شخصية الطالب والتعاون والانضباط في المرحلة الابتدائية.' }
  };
  var bySlug = {};
  Object.keys(SUBJECT_PAGES).forEach(function (k) { bySlug[SUBJECT_PAGES[k].slug] = k; });
  var bypass = false;

  function esc2(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* مكتبة مَدار: اختيار صريح لكل ملف عند الرفع (opt-in المعلم أو اعتماد
     الإدارة) + صف وترم. قبل تشغيل platform-subscriptions.sql لا تُرسل
     الحقول الجديدة حتى لا ينكسر الرفع القائم. */
  function libraryFieldsHTML() {
    var grades = ['الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'].concat(['الصف الأول الإعدادي','الصف الثاني الإعدادي','الصف الثالث الإعدادي',
      'الصف الأول الثانوي','الصف الثاني الثانوي','الصف الثالث الثانوي']);
    return '<label>الصف الدراسي للملف (للمكتبة)<select name="grade_label">' +
      '<option value="">كل الصفوف / غير محدد</option>' +
      grades.map(function (g) { return '<option value="' + g + '">' + g + '</option>'; }).join('') +
      '</select></label>' +
      '<label>الترم<select name="term_label"><option value="">الترمان</option>' +
      '<option value="الترم الأول">الترم الأول</option><option value="الترم الثاني">الترم الثاني</option></select></label>' +
      '<label style="display:flex;gap:.6rem;align-items:flex-start;font-weight:700;line-height:1.8">' +
      '<input type="checkbox" name="library_opt_in" style="width:20px;height:20px;margin-top:.25rem">' +
      '<span>نشر هذا الشرح في مكتبة مَدار لمشتركي المكتبة (باختياري) — عندها لا يفتحه إلا مشترك مكتبة يغطي اشتراكه مادته وصفه، ويُسجَّل استحقاقي بنسبة التقاسم المضبوطة من الإدارة.</span></label>';
  }
  function libraryExtra(fd, userId, role) {
    if (!window.MadarPlatformSubs) return Promise.resolve(null);
    return window.MadarPlatformSubs.ready().then(function (ok) {
      if (!ok) return null;
      var extra = { grade_label: fd.get('grade_label') || null,
        term_label: fd.get('term_label') || null };
      if (!fd.get('library_opt_in')) return extra;
      if (role === 'admin') { extra.library_approved = true; return extra; }
      return sb.from('teachers').select('id').eq('profile_id', userId).maybeSingle()
        .then(function (r) {
          extra.library_opt_in = true;
          if (r.data) extra.owner_teacher_id = r.data.id;
          return extra;
        }).catch(function () { extra.library_opt_in = true; return extra; });
    }).catch(function () { return null; });
  }

  /* ---------- صفحات المواد ---------- */
  function openSubject(name) {
    var page = SUBJECT_PAGES[name] || { slug: 'subject', title: name, desc: 'مادة ' + name + ' في مَدار، بمتابعة أولًا بأول.' };
    var el = document.getElementById('subject-page');
    if (!el) {
      el = document.createElement('div'); el.id = 'subject-page';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'صفحة المادة');
      document.body.appendChild(el);
    }
    el.dataset.subjectName = name;
    el.innerHTML =
      '<div class="sp-hero"><button type="button" class="sp-back" id="sp-back">→ عودة للمواد</button>' +
      '<h2>' + esc2(page.title) + '</h2><p>' + esc2(page.desc) + '</p>' +
      '<div class="sp-actions">' +
      '<button type="button" class="btn btn-gold btn-lg" id="sp-register">سجّل في ' + esc2(name) + ' الآن</button>' +
      '<button type="button" class="btn btn-outline btn-lg" id="sp-downloads-btn">الشروحات والتنزيلات</button>' +
      '<button type="button" class="btn btn-outline btn-lg" id="sp-upload-btn">رفع مواد / شروحات</button>' +
      '<button type="button" class="btn btn-outline btn-lg" id="sp-teacher-btn">لوحة تحكم المعلم</button>' +
      '<a class="btn btn-outline btn-lg" href="/#library">مكتبة المادة العلمية</a>' +
      '<a class="btn btn-outline btn-lg" href="/pricing">اشتراكات مَدار</a>' +
      '</div><p class="sp-hero-note" id="sp-hero-note" role="status"></p></div>' +
      '<div class="sp-body">' + (name === 'اللغة الفرنسية' ?
      '<div class="teacher-card"><img id="sp-french-photo" data-teacher-photo-name="Sayed Messalm" src="assets/teachers/sayed-messalm.png" alt="Sayed Messalm — معلم اللغة الفرنسية">' +
      '<div><h3>Sayed Messalm</h3><p class="muted">سيد مسلم — معلم اللغة الفرنسية في «الجنرال في اللغة الفرنسية»</p>' +
      '<a class="btn btn-gold" href="https://wa.me/201288887524" target="_blank" rel="noopener">تواصل واتساب</a></div></div>' : '') +
      '<h3>المعلمون والمجموعات</h3><div id="sp-data"><p class="muted">جارٍ التحميل…</p></div>' +
      '<h3 id="sp-downloads">الشروحات والتنزيلات — ملفات المادة</h3><div id="sp-files"><p class="muted">جارٍ تحميل الملفات…</p></div></div>';
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    history.replaceState(null, '', '#subject/' + page.slug);
    document.getElementById('sp-back').addEventListener('click', closeSubject);
    document.getElementById('sp-downloads-btn').addEventListener('click', function () {
      var d = document.getElementById('sp-downloads');
      if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('sp-upload-btn').addEventListener('click', function () {
      var d = document.getElementById('sp-downloads');
      if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(function () {
        var f = document.querySelector('#sp-upload-form input[name="title"]') ||
          document.getElementById('sp-upload-login');
        if (f) f.focus();
      }, 450);
    });
    document.getElementById('sp-teacher-btn').addEventListener('click', function () {
      if (window.AlManssaTeacherPanel) window.AlManssaTeacherPanel.open(name);
      else goTeacherLogin('لوحة تحكم المعلم تفتح بعد تسجيل دخول معلم المادة أو الإدارة.');
    });
    document.getElementById('sp-register').addEventListener('click', function () {
      closeSubject();
      var btn = document.querySelector('[data-register-subject="' + name + '"]');
      if (btn) { bypass = true; btn.click(); bypass = false; }
      else { var r = document.getElementById('register'); if (r) r.scrollIntoView({ behavior: 'smooth' }); }
      /* تثبيت المادة بصريًا في الاستمارة (شارة مقفولة + مرحلة المادة) */
      if (window.lockRegistrationSubject) window.lockRegistrationSubject(name, page.title);
      history.replaceState(null, '', '#register');
    });
    loadSubjectData(name); loadSubjectFiles(name);
  }
  function closeSubject() {
    var el = document.getElementById('subject-page');
    if (el) el.hidden = true;
    document.body.style.overflow = '';
    if (location.hash.indexOf('#subject/') === 0) history.replaceState(null, '', '#branches');
    var b = document.getElementById('branches');
    if (b) b.scrollIntoView({ behavior: 'smooth' });
  }
  function heroNote(msg) {
    var n = document.getElementById('sp-hero-note');
    if (n) n.textContent = msg || '';
  }
  function goTeacherLogin(msg) {
    heroNote(msg || '');
    closeSubject();
    var auth = document.getElementById('auth');
    if (auth) auth.scrollIntoView({ behavior: 'smooth' });
  }
  window.AlManssaSubjectUI = { heroNote: heroNote, goTeacherLogin: goTeacherLogin, open: openSubject, close: closeSubject };
  function loadSubjectData(name) {
    var box = document.getElementById('sp-data');
    var fallback = '<p class="muted">تُعلن أسماء المعلمين ومواعيد المجموعات عند تأكيد التسجيل — سجّل طلبك وسيتواصل معك فريق مَدار.</p>';
    try {
      if (typeof sb === 'undefined' || !sb) { box.innerHTML = fallback; return; }
      sb.from('subjects').select('id,branch_id,name_ar,stage_label').eq('name_ar', name).then(function (res) {
        if (res.error || !res.data || !res.data.length) { box.innerHTML = fallback; return; }
        var branchIds = res.data.map(function (s) { return s.branch_id; }).filter(Boolean);
        var subjectIds = res.data.map(function (x) { return x.id; });
        /* بطاقة المعلم بصورته: View عام محدود الأعمدة (teacher-photos.sql)،
           وبدونه نرجع لجدول teachers بلا صورة ونبقي الصورة الثابتة بديلًا. */
        function fetchTeachers() {
          return sb.from('public_teachers').select('id,full_name,subject_id,photo_url')
            .in('subject_id', subjectIds)
            .then(function (r) {
              if (!r.error) return r.data || [];
              return sb.from('teachers').select('id,full_name,subject_id')
                .in('subject_id', subjectIds)
                .then(function (r2) { return r2.error ? [] : (r2.data || []); });
            })
            .catch(function () { return []; });
        }
        Promise.all([
          fetchTeachers(),
          sb.from('groups').select('name,branch_id,subject_id,stage_label,grade_label,schedule_text,is_active').in('subject_id', subjectIds)
        ]).then(function (r) {
          var teachers = (r[0] || []), groups = ((r[1] && r[1].data) || []);
          /* صورة مرفوعة للأستاذ سيد تحل محل الثابتة في بطاقته */
          var sayed = teachers.filter(function (t) { return t.full_name === 'Sayed Messalm'; })[0];
          var frenchImg = document.getElementById('sp-french-photo');
          if (frenchImg && sayed && sayed.photo_url) frenchImg.src = sayed.photo_url;
          var others = teachers.filter(function (t) {
            return !(name === 'اللغة الفرنسية' && t.full_name === 'Sayed Messalm');
          });
          if (!others.length && !groups.length) { box.innerHTML = fallback; return; }
          box.innerHTML =
            (others.length ? '<h4>المعلمون</h4><div class="sp-teacher-cards">' + others.map(function (t) {
              var photo = t.photo_url ||
                (t.full_name === 'Sayed Messalm' ? 'assets/teachers/sayed-messalm.png' : '');
              var initials = (t.full_name || 'م').trim().charAt(0);
              return '<div class="teacher-card teacher-card-sm">' +
                (photo
                  ? '<img data-teacher-photo="' + esc2(t.id || '') + '" src="' + esc2(photo) + '" alt="' + esc2(t.full_name || 'معلم المادة') + '">'
                  : '<span class="teacher-initials" aria-hidden="true">' + esc2(initials) + '</span>') +
                '<div><h3>' + esc2(t.full_name || 'معلم المادة') + '</h3>' +
                '<p class="muted">معلم ' + esc2(name) + ' في مَدار</p></div></div>';
            }).join('') + '</div>' : '') +
            (groups.filter(function(g){return g.is_active!==false;}).length ? '<h4>المجموعات والمواعيد</h4><ul class="sp-list">' + groups.filter(function(g){return g.is_active!==false;}).map(function (g) {
              return '<li><strong>' + esc2(g.name || 'مجموعة') + '</strong>' + (g.grade_label ? ' — ' + esc2(g.grade_label) : '') + (g.schedule_text ? '<br><span>' + esc2(g.schedule_text) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '');
        }).catch(function () { box.innerHTML = fallback; });
      }).catch(function () { box.innerHTML = fallback; });
    } catch (e) { box.innerHTML = fallback; }
  }

  /* ---------- ملفات المادة (Supabase Storage) ---------- */
  function loadSubjectFiles(name) {
    var box = document.getElementById('sp-files');
    if (!box) return;
    var empty = '<p class="muted">لا شروحات أو ملفات مرفوعة لهذه المادة بعد — ستظهر هنا للعرض والتنزيل فور رفعها.</p>';
    var uploadUI = '<div id="sp-upload"></div>';
    function render(list) {
      box.innerHTML = uploadUI + (list && list.length ?
        '<ul class="sp-files">' + list.map(function (f) {
          return '<li><div><strong>' + esc2(f.title || f.file_name) + '</strong>' +
            '<small>' + esc2(f.file_name || '') + (f.file_size ? ' — ' + Math.round(f.file_size / 1024) + ' KB' : '') +
            ((f.library_opt_in || f.library_approved) ? ' — في مكتبة مَدار' : '') + '</small></div>' +
            '<span class="sp-file-actions"><a class="btn btn-gold btn-sm" href="#" data-signed-path="' + esc2(f.file_path) + '">عرض / تنزيل</a>' +
            (window.MadarPlatformSubs ? window.MadarPlatformSubs.libraryToggleHTML(f) : '') + '</span></li>';
        }).join('') + '</ul><p class="muted">شروحات مكتبة مَدار المقفلة تظهر بمعاينتها في <a href="/#library">المكتبة</a> ولا تُفتح إلا باشتراك يغطيها.</p>' : empty);
      maybeUploadUI(name);
    }
    try {
      if (typeof sb === 'undefined' || !sb) { render([]); return; }
      sb.from('subject_files').select('*').eq('subject_name', name).order('created_at', { ascending: false })
        .then(function (res) { render(res.error ? [] : (res.data || [])); })
        .catch(function () { render([]); });
    } catch (e) { render([]); }
  }
  function uploadGate(host, msg, showLogin) {
    host.innerHTML = '<div class="sp-upload sp-upload-gate"><strong>رفع مواد / شروحات</strong>' +
      '<p class="muted">' + esc2(msg) + '</p>' +
      (showLogin ? '<button type="button" class="btn btn-gold" id="sp-upload-login">تسجيل دخول المعلم</button>' : '') +
      '</div>';
    var b = document.getElementById('sp-upload-login');
    if (b) b.addEventListener('click', function () {
      goTeacherLogin('سجّل دخولك بحساب معلم المادة، ثم ارجع لصفحة المادة لرفع الشروحات.');
    });
  }
  function maybeUploadUI(name) {
    var host = document.getElementById('sp-upload');
    if (!host) return;
    if (typeof sb === 'undefined' || !sb) {
      uploadGate(host, 'رفع المواد للمعلم بعد تسجيل الدخول.', true); return;
    }
    uploadGate(host, 'جارٍ التحقق من صلاحية الرفع…', false);
    sb.auth.getUser().then(function (r) {
      var user = r.data && r.data.user;
      if (!user) {
        uploadGate(host, 'رفع المواد والشروحات متاح لمعلم هذه المادة والإدارة فقط — سجّل دخولك أولًا ثم ارجع هنا للرفع.', true);
        return;
      }
      sb.from('profiles').select('role').eq('id', user.id).single().then(function (pr) {
        var role = pr.data && pr.data.role;
        if (role !== 'admin' && role !== 'teacher') {
          uploadGate(host, 'أنت مسجل كطالب/ولي أمر — رفع المواد والشروحات لمعلم المادة والإدارة فقط، والملفات المرفوعة متاحة لك للعرض والتنزيل بالأسفل.', false);
          return;
        }
        function showForm() {
        host.innerHTML = '<form id="sp-upload-form" class="sp-upload">' +
          '<strong>رفع مواد / شروحات للطلاب</strong>' +
          '<input name="title" placeholder="عنوان الملف" aria-label="عنوان الملف">' +
          '<input name="file" type="file" accept="' + window.MadarUpload.ACCEPT.subject + '" required aria-label="اختر ملفًا">' +
          '<small class="muted">PDF أو Word أو PowerPoint أو Excel أو صورة — حتى 25 ميجابايت. اسم الملف بالعربي عادي، سيظهر كما هو للطلاب.</small>' +
          libraryFieldsHTML() +
          '<button type="submit" class="btn btn-gold">رفع الملف</button>' +
          '<p class="muted" id="sp-upload-note" role="status"></p></form>';
        document.getElementById('sp-upload-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target), file = fd.get('file');
          var note = document.getElementById('sp-upload-note');
          var btn = e.target.querySelector('button[type="submit"]');
          /* مفتاح التخزين ASCII آمن (upload.js) والاسم والعنوان الأصليان
             يبقيان في قاعدة البيانات والواجهة كما كتبهما المعلم. */
          var problem = window.MadarUpload.validateFile(file, 'subject');
          if (problem) { note.textContent = problem; return; }
          if (btn) btn.disabled = true;
          note.textContent = 'جارٍ الرفع…';
          libraryExtra(fd, user.id, role).then(function (extra) {
            return window.MadarUpload.uploadSubjectFile(sb, {
              subjectName: name, title: String(fd.get('title') || '').trim(),
              file: file, userId: user.id, extra: extra
            });
          }).then(function () {
            note.textContent = 'تم رفع الملف ';
            loadSubjectFiles(name);
          }).catch(function (err) {
            if (btn) btn.disabled = false;
            note.textContent = err && err.message ? err.message : 'تعذّر رفع الملف — حاول مجددًا.';
          });
        });
        }
        if (role === 'admin') { showForm(); return; }
        /* المعلم يرفع لمادته فقط — نفس قاعدة RLS في subject-files.sql */
        Promise.all([
          sb.from('subjects').select('id').eq('name_ar', name),
          sb.from('teachers').select('id,subject_id').eq('profile_id', user.id)
        ]).then(function (rr) {
          var ids = ((rr[0] && rr[0].data) || []).map(function (s) { return s.id; });
          var mine = ((rr[1] && rr[1].data) || []).some(function (t) { return ids.indexOf(t.subject_id) > -1; });
          if (mine) showForm();
          else uploadGate(host, 'أنت معلم مادة أخرى — الرفع هنا لمعلم مادة ' + name + ' فقط. افتح صفحة مادتك لرفع شروحاتها.', false);
        }).catch(function () {
          uploadGate(host, 'تعذّر التحقق من صلاحية الرفع الآن — حدّث الصفحة وحاول مجددًا.', false);
        });
      });
    }).catch(function () {
      uploadGate(host, 'رفع المواد والشروحات متاح لمعلم هذه المادة والإدارة فقط — سجّل دخولك أولًا ثم ارجع هنا للرفع.', true);
    });
  }
  document.addEventListener('click', function (e) {
    if (bypass) return;
    var btn = e.target.closest && e.target.closest('[data-register-subject]');
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    openSubject(btn.dataset.registerSubject);
  }, true);
  function checkHash() {
    var m = location.hash.match(/^#subject\/([\w-]+)/);
    if (m && bySlug[m[1]]) openSubject(bySlug[m[1]]);
  }
  window.addEventListener('hashchange', checkHash);

  /* ---------- بوابة الرمز السري: للإدارة والمعلمين فقط، الصفحات العامة مفتوحة ---------- */
  var PIN_KEY = 'al-manssa-admin-pin-hash';
  var afterUnlock = null;
  function hashPin(pin) {
    var data = new TextEncoder().encode('al-manssa::' + pin);
    return crypto.subtle.digest('SHA-256', data).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function isUnlocked() { return sessionStorage.getItem('al-manssa-admin-unlocked') === '1'; }
  function hasPin() { return !!localStorage.getItem(PIN_KEY); }
  function markUnlocked() {
    sessionStorage.setItem('al-manssa-admin-unlocked', '1');
    document.body.classList.remove('pin-locked'); document.documentElement.classList.remove('pin-locked');
    document.body.classList.add('pin-unlocked');
  }
  function lockPin() {
    sessionStorage.removeItem('al-manssa-admin-unlocked');
    document.body.classList.remove('pin-unlocked');
  }
  /* تحقق الرمز السري (أو تعيينه أول مرة) من غير فتح بوابة:
     يُستخدم في نموذج دخول مدير مَدار المخصص داخل app.js.
     يرجع Promise<{ok:true}> أو Promise<{ok:false,error:'…'}>. */
  function verifyPin(pin, confirmPin) {
    pin = String(pin || '').trim();
    if (!/^\d{4,8}$/.test(pin)) return Promise.resolve({ ok: false, error: 'الرمز السري من 4 إلى 8 أرقام.' });
    return hashPin(pin).then(function (h) {
      if (!hasPin()) {
        if (pin !== String(confirmPin || '').trim()) return { ok: false, error: 'الرمزان غير متطابقين.' };
        localStorage.setItem(PIN_KEY, h);
        markUnlocked();
        return { ok: true };
      }
      if (h === localStorage.getItem(PIN_KEY)) { markUnlocked(); return { ok: true }; }
      return { ok: false, error: 'رمز سري غير صحيح.' };
    });
  }
  function openPinGate(after) {
    afterUnlock = after || null;
    var el = document.getElementById('pin-gate');
    if (!el) {
      el = document.createElement('div'); el.id = 'pin-gate';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'أدخل الرمز السري لدخول الإدارة والمعلمين');
      document.body.appendChild(el);
    }
    var hasPin = !!localStorage.getItem(PIN_KEY);
    el.innerHTML =
      '<div class="pin-card">' +
      '<img class="pin-logo" src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="مَدار" />' +
      '<div class="pin-lock" aria-hidden="true"></div><h2>دخول الإدارة والمعلمين</h2>' +
      '<p class="muted">' + (hasPin ? 'هذه المنطقة للإدارة والمعلمين فقط. أدخل الرمز السري للمتابعة.'
        : 'أول مرة: عيّن الرمز السري للإدارة والمعلمين (4–8 أرقام) وسيُطلب عند دخول مناطق الإدارة.') + '</p>' +
      '<form id="pin-form"><input id="pin-input" type="password" inputmode="numeric" autocomplete="off" ' +
      'placeholder="الرمز السري" aria-label="الرمز السري" maxlength="8">' +
      (hasPin ? '' : '<input id="pin-confirm" type="password" inputmode="numeric" autocomplete="off" placeholder="تأكيد الرمز السري" aria-label="تأكيد الرمز السري" maxlength="8">') +
      '<p class="pin-err" id="pin-err" role="alert"></p>' +
      '<button type="submit" class="btn btn-gold btn-block btn-lg">' + (hasPin ? 'دخول الإدارة' : 'تعيين الرمز والدخول') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-block" id="pin-cancel">إلغاء — العودة لمَدار</button></form></div>';
    el.hidden = false;
    document.getElementById('pin-cancel').addEventListener('click', function () {
      el.hidden = true; afterUnlock = null;
    });
    document.getElementById('pin-input').focus();
    document.getElementById('pin-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = document.getElementById('pin-input').value.trim();
      var err = document.getElementById('pin-err');
      var confirmEl = document.getElementById('pin-confirm');
      verifyPin(pin, confirmEl ? confirmEl.value : '').then(function (r) {
        if (r.ok) unlock(el);
        else err.textContent = r.error;
      });
    });
  }
  function unlock(el) {
    markUnlocked();
    el.hidden = true;
    var cb = afterUnlock; afterUnlock = null;
    if (typeof cb === 'function') cb();
    else if (cb === 'auth') {
      var auth = document.getElementById('auth');
      if (auth) auth.scrollIntoView({ behavior: 'smooth' });
    }
  }
  /* واجهة لبقية مَدار: طلب الرمز قبل مناطق الإدارة والمعلمين فقط */
  window.AlManssaPin = {
    isUnlocked: isUnlocked,
    hasPin: hasPin,
    verify: verifyPin,
    lock: lockPin,
    require: function (cb) { if (isUnlocked()) { if (cb) cb(); } else openPinGate(cb); }
  };
  function injectAdminEntry() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      var footer = document.querySelector('.footer');
      if (footer && !document.getElementById('admin-entry')) {
        var b = document.createElement('button');
        b.type = 'button'; b.id = 'admin-entry'; b.className = 'admin-entry';
        b.textContent = 'دخول مدير مَدار'; b.classList.add('manager-link');
        b.addEventListener('click', function () {
          /* نموذج دخول المدير المخصص في app.js (إيميل + كلمة مرور + رمز سري) */
          if (typeof window.AlManssaManagerLogin === 'function') { window.AlManssaManagerLogin(); return; }
          if (isUnlocked()) {
            var auth = document.getElementById('auth');
            if (auth) auth.scrollIntoView({ behavior: 'smooth' });
          } else openPinGate('auth');
        });
        footer.appendChild(b);
        clearInterval(iv);
      }
      if (tries > 40) clearInterval(iv);
    }, 300);
  }
  injectAdminEntry();
  /* الصفحات العامة مفتوحة للجميع بلا بوابة رمز */
  if (isUnlocked()) document.body.classList.add('pin-unlocked');
  checkHash();
})();

/* ===== إدارة القسم: الأدمن الرئيسي كل شيء، والمعلم قسمه فقط ===== */
(function () {
  'use strict';
  function esc3(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  var ctx={name:'',role:null,teacher:null,subjectIds:[],branchIds:[]};
  function checkPermission(name,cb){
    ctx={name:name,role:null,teacher:null,subjectIds:[],branchIds:[]};
    function done(ok,reason){ if(ok)showButton(); if(cb)cb(ok,reason); }
    try{
      if(typeof sb==='undefined'||!sb){done(false,'guest');return;}
      sb.auth.getUser().then(function(r){
        var user=r.data&&r.data.user; if(!user){done(false,'guest');return;}
        sb.from('profiles').select('role').eq('id',user.id).single().then(function(pr){
          ctx.role=pr.data&&pr.data.role;
          sb.from('subjects').select('id,branch_id').eq('name_ar',name).then(function(sr){
            var subs=sr.data||[];
            ctx.subjectIds=subs.map(function(s){return s.id;});
            ctx.branchIds=subs.map(function(s){return s.branch_id;}).filter(Boolean);
            if(ctx.role==='admin'){done(true);return;}
            if(ctx.role!=='teacher'){done(false,'role');return;}
            sb.from('teachers').select('*').eq('profile_id',user.id).then(function(tr){
              var t=(tr.data||[]).find(function(x){return ctx.subjectIds.indexOf(x.subject_id)>-1;});
              if(t){ctx.teacher=t;done(true);}
              else done(false,'other-teacher');
            }).catch(function(){done(false,'error');});
          }).catch(function(){done(false,'error');});
        }).catch(function(){done(false,'error');});
      }).catch(function(){done(false,'guest');});
    }catch(e){done(false,'error');}
  }
  function showButton(){
    /* المدخل الرئيسي زر «لوحة تحكم المعلم» الظاهر دائمًا في صفحة المادة؛
       هنا نضيف عدّاد الطلبات عليه فقط، مع زر احتياطي لو غاب الزر. */
    if(!document.getElementById('sp-teacher-btn')){
      var hero=document.querySelector('.sp-hero'); if(!hero)return;
      var b=document.createElement('button');b.type='button';b.id='sp-teacher-btn';
      b.className='btn btn-outline btn-lg';b.textContent='لوحة تحكم المعلم';
      b.addEventListener('click',function(){openTeacherPanel(ctx.name);});
      hero.appendChild(b);
    }
    refreshRequestBadge();
  }
  function openTeacherPanel(name){
    checkPermission(name,function(ok,reason){
      if(ok){
        if(window.AlManssaPin) window.AlManssaPin.require(openPanel); else openPanel();
        return;
      }
      var ui=window.AlManssaSubjectUI;
      if(reason==='other-teacher'){
        if(ui)ui.heroNote('أنت معلم مادة أخرى — لوحة تحكم المعلم هنا لمعلم مادة '+name+' فقط. افتح صفحة مادتك للوصول للوحتك.');
      }else if(reason==='role'){
        if(ui)ui.heroNote('لوحة تحكم المعلم لمعلم المادة والإدارة فقط.');
      }else if(ui){
        ui.goTeacherLogin('لوحة تحكم المعلم تفتح بعد تسجيل دخول معلم مادة '+name+' أو الإدارة، ثم إدخال الرمز السري.');
      }
    });
  }
  window.AlManssaTeacherPanel={open:openTeacherPanel};
  function requestBelongs(r){
    return r.subject_name===ctx.name ||
      (r.subject_id&&ctx.subjectIds.indexOf(r.subject_id)>-1) ||
      (r.branch_id&&ctx.branchIds.indexOf(r.branch_id)>-1);
  }
  function refreshRequestBadge(){
    var b=document.getElementById('sp-teacher-btn');
    if(!b||typeof sb==='undefined'||!sb)return;
    sb.from('registration_requests').select('id,subject_name,subject_id,branch_id,status')
      .then(function(r){
        if(r.error)return;
        var n=(r.data||[]).filter(function(x){
          return requestBelongs(x)&&x.status!=='accepted'&&x.status!=='rejected';}).length;
        b.textContent='لوحة تحكم المعلم'+(n?' ('+n+' طلب تسجيل جديد)':'');
      }).catch(function(){});
  }
  function openPanel(){
    var el=document.getElementById('section-admin');
    if(!el){el=document.createElement('div');el.id='section-admin';el.setAttribute('role','dialog');document.body.appendChild(el);}
    el.innerHTML='<div class="sa-card"><button type="button" class="feat-close" id="sa-close"></button>'+
      '<button type="button" class="btn btn-gold btn-sm" id="sa-back-platform">العودة إلى مَدار</button>'+
      '<h2>لوحة تحكم المعلم — '+esc3(ctx.name)+'</h2><p class="muted">إدارة قسم المادة: '+(ctx.role==='admin'?'صلاحية الأدمن الرئيسي — تحكم كامل.':'صلاحية معلم المادة — هذا القسم فقط.')+'</p>'+
      '<nav class="sa-nav" aria-label="أقسام لوحة تحكم المعلم">'+
      '<button type="button" data-sa-go="sa-sec-requests">طلبات المادة</button>'+
      '<button type="button" data-sa-go="sa-sec-upload">رفع مواد / شروحات</button>'+
      '<button type="button" data-sa-go="sa-sec-files">ملفاتي</button>'+
      '<button type="button" data-sa-go="sa-sec-groups">المجموعات والمواعيد</button></nav>'+
      '<h3 id="sa-sec-requests">طلبات تسجيل المادة</h3><p class="muted">طلبات التسجيل الواردة لهذه المادة — القبول يسجّل الطالب ويربطه بولي أمره فورًا، وتظهر أيضًا في لوحة الإدارة الرئيسية.</p>'+
      '<div id="sa-requests">جارٍ تحميل طلبات التسجيل…</div><p class="muted" id="sa-requests-note"></p>'+
      '<h3 id="sa-sec-upload">رفع مواد / شروحات للطلاب</h3><form id="sa-upload" class="sp-upload"><input name="title" placeholder="عنوان الملف">'+
      '<input name="file" type="file" required accept="'+window.MadarUpload.ACCEPT.subject+'" aria-label="اختر ملفًا">'+
      '<small class="muted">PDF أو Word أو PowerPoint أو Excel أو صورة — حتى 25 ميجابايت. اسم الملف بالعربي عادي، سيظهر كما هو للطلاب.</small>'+
      libraryFieldsHTML() +
      '<button class="btn btn-gold" type="submit">رفع الملف</button><p class="muted" id="sa-note" role="status"></p></form>'+
      '<h3 id="sa-sec-files">الشروحات والتنزيلات — ملفات القسم</h3><div id="sa-files">جارٍ التحميل…</div>'+
      '<h3>صورة المعلم</h3><form id="sa-photo" class="sp-upload sa-photo-form">'+
      '<label>المعلم<select name="teacher" id="sa-photo-teacher" required><option value="">جارٍ التحميل…</option></select></label>'+
      '<div class="sa-photo-preview" id="sa-photo-preview">'+
      '<span class="teacher-initials" id="sa-photo-initials" aria-hidden="true">م</span></div>'+
      '<input name="photo" id="sa-photo-file" type="file" accept="'+window.MadarUpload.ACCEPT.photo+'" aria-label="اختر صورة المعلم">'+
      '<small class="muted">صورة PNG أو JPG أو WebP — حتى 5 ميجابايت.</small>'+
      '<div class="sa-photo-actions"><button class="btn btn-gold" type="submit">حفظ الصورة</button>'+
      '<button class="btn btn-outline" type="button" id="sa-photo-remove">إزالة الصورة</button></div>'+
      '<p class="muted" id="sa-photo-note"></p></form>'+
      '<h3 id="sa-sec-groups">مجموعات القسم ومواعيدها</h3><div id="sa-groups-list">جارٍ تحميل المجموعات…</div>'+
      '<h4 id="sa-group-form-title">إضافة مجموعة جديدة</h4><form id="sa-group" class="sp-upload"><input type="hidden" name="gid">'+
      '<input name="name" required placeholder="اسم المجموعة">'+
      '<input name="grade" placeholder="الصف الدراسي">'+
      '<div class="sa-days" role="group" aria-label="أيام الحصص">'+
      ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'].map(function(d){
        return '<label><input type="checkbox" data-sa-day="'+d+'"> '+d+'</label>';}).join('')+'</div>'+
      '<label>وقت الحصة <input name="time" type="time"></label>'+
      '<input name="schedule" placeholder="مواعيد نصًا / ملاحظة (مثال: السبت والثلاثاء 6 مساءً)">'+
      '<button class="btn btn-gold" type="submit" id="sa-group-submit">إضافة مجموعة</button>'+
      '<button class="btn btn-ghost" type="button" id="sa-group-cancel" hidden>إلغاء التعديل</button>'+
      '<p class="muted" id="sa-group-note"></p></form>'+
      '<h3>إضافة درس</h3><form id="sa-lesson" class="sp-upload"><select name="group" id="sa-lesson-group" required></select>'+
      '<input name="title" required placeholder="عنوان الدرس"><textarea name="body" placeholder="محتوى/رابط الدرس"></textarea>'+
      '<button class="btn btn-gold" type="submit">إضافة درس</button></form>'+
      '<h3>إعلان لطلاب القسم</h3><form id="sa-ann" class="sp-upload"><input name="title" required placeholder="عنوان الإعلان">'+
      '<textarea name="body" placeholder="نص الإعلان"></textarea><button class="btn btn-gold" type="submit">نشر الإعلان</button></form></div>';
    el.hidden=false;
    document.getElementById('sa-close').addEventListener('click',function(){el.hidden=true;});
    document.getElementById('sa-back-platform').addEventListener('click',function(){
      el.hidden=true;
      if(typeof window.AlManssaBackToPlatform==='function')window.AlManssaBackToPlatform();
      else window.scrollTo({top:0,behavior:'smooth'});
    });
    el.querySelectorAll('[data-sa-go]').forEach(function(b){
      b.addEventListener('click',function(){
        var t=document.getElementById(b.dataset.saGo);
        if(t)t.scrollIntoView({behavior:'smooth',block:'start'});
      });
    });
    loadRequests();loadFiles();loadGroups();loadSectionTeachers();wireForms();
  }
  function note(m){var n=document.getElementById('sa-note');if(n)n.textContent=m;}

  /* ===== طلبات تسجيل المادة داخل إدارة القسم ===== */
  var REQ_STATUS={new:'جديد',contacted:'تم التواصل',pending:'قيد المراجعة',accepted:'تم القبول',rejected:'مرفوض'};
  function requestsNote(m){var n=document.getElementById('sa-requests-note');if(n)n.textContent=m||'';}
  function waHref(phone,student,parent){
    var d=String(phone||'').replace(/\D/g,'');
    if(d.indexOf('00')===0)d=d.slice(2);
    if(d.charAt(0)==='0')d='20'+d.slice(1);
    var msg='السلام عليكم أستاذ/ة '+(parent||'')+'، معكم إدارة «مَدار» بخصوص طلب تسجيل الطالب '+student+' في مادة '+ctx.name+'.';
    return 'https://wa.me/'+d+'?text='+encodeURIComponent(msg);
  }
  function choiceOf(x){
    var teacher=x.preferred_teacher_name||'',group=x.preferred_group_name||'',schedule=x.preferred_schedule_text||'';
    if(!teacher&&!group){
      var m=/\[المعلم المطلوب: ([^\]|]*)(?:\| المجموعة المطلوبة: ([^\]|]*))?(?:\| المواعيد: ([^\]]*))?\]/.exec(x.note||'');
      if(m){teacher=(m[1]||'').trim();group=(m[2]||'').trim();schedule=(m[3]||'').trim();}
    }
    if(teacher==='لسه مش عارف')teacher='';
    if(group==='لسه مش عارف')group='';
    return {teacher:teacher,group:group,schedule:schedule};
  }
  function choiceChip(x){
    var c=choiceOf(x);
    if(!c.teacher&&!c.group)return '<small><span class="chip">المعلم/المجموعة: حددولي الأنسب</span></small>';
    return '<small><span class="chip gold">المعلم المطلوب: '+esc3(c.teacher||'—')+
      (c.group?' · المجموعة: '+esc3(c.group):'')+(c.schedule?' · '+esc3(c.schedule):'')+'</span></small>';
  }
  function loadRequests(){
    var box=document.getElementById('sa-requests');if(!box)return;
    sb.from('registration_requests').select('*').order('created_at',{ascending:false})
      .then(function(r){
        if(r.error){
          box.innerHTML='<p class="muted">طلبات تسجيل المادة غير متاحة بعد لهذا الحساب — شغّل supabase/registration-requests-teacher.sql في Supabase SQL Editor أولًا. الطلبات ما تزال ظاهرة في لوحة الإدارة الرئيسية.</p>';
          return;
        }
        var list=(r.data||[]).filter(requestBelongs);
        if(!list.length){
          box.innerHTML='<p class="muted">لا توجد طلبات تسجيل لهذه المادة بعد — ستظهر هنا فور وصولها، وفي لوحة الإدارة الرئيسية أيضًا.</p>';
          refreshRequestBadge();return;
        }
        box.innerHTML='<ul class="sa-requests">'+list.map(function(x){
          var st=x.status||'new',done=st==='accepted'||st==='rejected';
          var when=x.created_at?new Date(x.created_at).toLocaleDateString('ar-EG-u-nu-latn'):'';
          return '<li class="sa-request"><div class="sa-request-main">'+
            '<strong>'+esc3(x.student_name)+'</strong> '+
            '<span class="chip '+(st==='accepted'?'green':st==='rejected'?'danger':'gold')+'">'+esc3(REQ_STATUS[st]||st)+'</span>'+
            '<small>ولي الأمر: '+esc3(x.parent_name||'—')+
            (x.phone?' · <span dir="ltr">'+esc3(x.phone)+'</span>':'')+'</small>'+
            '<small>'+esc3([x.stage_label,x.grade_label,when].filter(Boolean).join(' · '))+'</small>'+
            choiceChip(x)+
            (x.note?'<small>ملاحظة: '+esc3(x.note)+'</small>':'')+'</div>'+
            (done?'':'<div class="sa-request-actions">'+
              '<button type="button" class="btn btn-gold btn-sm" data-accept-req="'+x.id+'">قبول وتسجيل طالب</button>'+
              (x.phone?'<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="'+esc3(waHref(x.phone,x.student_name,x.parent_name))+'">تواصل واتساب</a>':'')+
              '<button type="button" class="btn btn-ghost btn-sm" data-reject-req="'+x.id+'" style="color:var(--danger,#F05A5A)">رفض</button></div>')+
            '</li>';
        }).join('')+'</ul>';
        box.querySelectorAll('[data-accept-req]').forEach(function(b){
          b.addEventListener('click',function(){
            var req=list.filter(function(x){return String(x.id)===b.dataset.acceptReq;})[0];
            if(req)acceptRequest(req,b);
          });
        });
        box.querySelectorAll('[data-reject-req]').forEach(function(b){
          b.addEventListener('click',function(){
            if(!confirm('رفض طلب التسجيل هذا؟'))return;
            b.disabled=true;
            sb.from('registration_requests').update({status:'rejected'}).eq('id',b.dataset.rejectReq)
              .then(function(r2){
                if(r2.error){b.disabled=false;requestsNote('تعذّر الرفض: '+r2.error.message+' — تأكد من تشغيل supabase/registration-requests-teacher.sql.');return;}
                requestsNote('تم رفض الطلب.');loadRequests();refreshRequestBadge();
              }).catch(function(e){b.disabled=false;requestsNote('تعذّر الرفض: '+(e&&e.message||e));});
          });
        });
        refreshRequestBadge();
      })
      .catch(function(){
        box.innerHTML='<p class="muted">تعذّر تحميل طلبات التسجيل — تأكد من تشغيل supabase/registration-requests-teacher.sql.</p>';
      });
  }
  function acceptDirect(req){
    /* بديل للأدمن الرئيسي قبل تشغيل SQL: نفس تدفق القبول الرئيسي */
    var code='ST-'+new Date().getFullYear()+'-'+Date.now().toString(36).toUpperCase().slice(-6);
    return sb.from('students').insert({
      full_name:req.student_name,code:code,phone:req.phone||null,
      grade_label:req.grade_label||null,stage_label:req.stage_label||null,
      branch_id:req.branch_id||ctx.branchIds[0]||null,is_active:true
    }).select().single().then(function(r){
      if(r.error)throw r.error;
      var student=r.data;
      var assign=req.preferred_group_id
        ? sb.from('group_students').insert({group_id:req.preferred_group_id,student_id:student.id}).then(function(){},function(){})
        : Promise.resolve();
      var link=req.parent_name
        ? sb.from('parents').insert({full_name:req.parent_name,phone:req.phone||null})
            .select().single().then(function(pr){
              if(pr.error)throw pr.error;
              return sb.from('student_parents')
                .insert({student_id:student.id,parent_id:pr.data.id})
                .then(function(lr){if(lr.error)throw lr.error;});
            })
        : Promise.resolve();
      return assign.then(function(){return link;}).then(function(){
        return sb.from('registration_requests').update({status:'accepted'}).eq('id',req.id)
          .then(function(ur){if(ur.error)throw ur.error;});
      });
    });
  }
  function acceptRequest(req,btn){
    if(!confirm('قبول طلب «'+req.student_name+'» وتسجيله طالبًا في '+ctx.name+'؟'))return;
    btn.disabled=true;requestsNote('جارٍ قبول الطلب وتسجيل الطالب…');
    sb.rpc('accept_registration_request',{p_request_id:req.id}).then(function(r){
      if(!r.error){
        requestsNote('تم قبول الطلب وتسجيل الطالب وربطه بولي أمره ');
        loadRequests();refreshRequestBadge();return;
      }
      var missing=/accept_registration_request|function|schema cache|PGRST202|42883/i.test(r.error.message||'');
      if(missing&&ctx.role==='admin'){
        acceptDirect(req).then(function(){
          requestsNote('تم قبول الطلب وتسجيل الطالب وربطه بولي أمره ');
          loadRequests();refreshRequestBadge();
        }).catch(function(e){btn.disabled=false;requestsNote('تعذّر القبول: '+(e&&e.message||e));});
        return;
      }
      btn.disabled=false;
      requestsNote(missing
        ?'قبول المعلم لطلبات قسمه يحتاج تشغيل supabase/registration-requests-teacher.sql في Supabase SQL Editor أولًا.'
        :'تعذّر القبول: '+r.error.message);
    }).catch(function(e){btn.disabled=false;requestsNote('تعذّر القبول: '+(e&&e.message||e));});
  }
  function loadFiles(){
    var box=document.getElementById('sa-files');
    sb.from('subject_files').select('*').eq('subject_name',ctx.name).order('created_at',{ascending:false}).then(function(r){
      if(r.error){box.innerHTML='<p class="muted">الملفات قريبًا — شغّل ملف subject-files.sql أولًا.</p>';return;}
      box.innerHTML=(r.data||[]).length?'<ul class="sp-files">'+r.data.map(function(f){
        return '<li><strong>'+esc3(f.title||f.file_name)+'</strong>'+'<a class="btn btn-outline btn-sm" href="#" data-signed-path="'+esc3(f.file_path)+'">عرض / تنزيل</a>'+(window.MadarPlatformSubs?window.MadarPlatformSubs.libraryToggleHTML(f):'')+'<button type="button" class="btn btn-outline btn-sm" data-del-file="'+f.id+'" data-path="'+esc3(f.file_path)+'">حذف</button></li>';
      }).join('')+'</ul>':'<p class="muted">لا ملفات بعد.</p>';
      box.querySelectorAll('[data-del-file]').forEach(function(b){b.addEventListener('click',function(){
        sb.storage.from('subject-files').remove([b.dataset.path]).then(function(){
          sb.from('subject_files').delete().eq('id',b.dataset.delFile).then(loadFiles);
        });
      });});
    }).catch(function(){box.innerHTML='<p class="muted">الملفات قريبًا.</p>';});
  }
  var sectionGroups=[];
  function groupNote(m){var n=document.getElementById('sa-group-note');if(n)n.textContent=m||'';}
  function loadGroups(){
    var sel=document.getElementById('sa-lesson-group');
    var box=document.getElementById('sa-groups-list');
    sb.from('groups').select('*').in('subject_id',ctx.subjectIds).order('name').then(function(r){
      sectionGroups=(r.data||[]);
      if(sel)sel.innerHTML=sectionGroups.map(function(g){return '<option value="'+g.id+'">'+esc3(g.name)+'</option>';}).join('')||'<option value="">لا مجموعات بعد</option>';
      if(!box)return;
      if(r.error){box.innerHTML='<p class="muted">تعذّر تحميل المجموعات: '+esc3(r.error.message)+'</p>';return;}
      box.innerHTML=sectionGroups.length?'<ul class="sa-groups">'+sectionGroups.map(function(g){
        return '<li class="sa-group"><div class="sa-request-main"><strong>'+esc3(g.name)+'</strong>'+
          (g.is_active===false?' <span class="chip danger">غير مفعّلة</span>':'')+
          '<small>'+esc3([g.grade_label,g.schedule_text?''+g.schedule_text:''].filter(Boolean).join(' · ')||'لا مواعيد بعد')+'</small></div>'+
          '<div class="sa-request-actions">'+
          '<button type="button" class="btn btn-outline btn-sm" data-sa-enroll="'+g.id+'">طلاب المجموعة</button>'+
          '<button type="button" class="btn btn-ghost btn-sm" data-sa-edit-group="'+g.id+'">تعديل المواعيد</button>'+
          '<button type="button" class="btn btn-ghost btn-sm" data-sa-del-group="'+g.id+'" style="color:var(--danger,#F05A5A)">حذف</button></div>'+
          '<div class="sa-enroll" id="sa-enroll-'+g.id+'" hidden></div></li>';
      }).join('')+'</ul>'
      :'<p class="muted">لا مجموعات لهذا القسم بعد — أضف أول مجموعة بمواعيدها من النموذج التالي، وستظهر للطلاب وأولياء الأمور.</p>';
      box.querySelectorAll('[data-sa-edit-group]').forEach(function(b){
        b.addEventListener('click',function(){
          var g=sectionGroups.filter(function(x){return String(x.id)===b.dataset.saEditGroup;})[0];
          if(!g)return;
          var f=document.getElementById('sa-group');
          f.elements.gid.value=g.id;f.elements.name.value=g.name||'';
          f.elements.grade.value=g.grade_label||'';f.elements.schedule.value=g.schedule_text||'';
          f.querySelectorAll('[data-sa-day]').forEach(function(c){c.checked=false;});
          document.getElementById('sa-group-form-title').textContent='تعديل مجموعة: '+g.name;
          document.getElementById('sa-group-submit').textContent='حفظ التعديلات';
          document.getElementById('sa-group-cancel').hidden=false;
          f.scrollIntoView({behavior:'smooth',block:'center'});
        });
      });
      box.querySelectorAll('[data-sa-del-group]').forEach(function(b){
        b.addEventListener('click',function(){
          var g=sectionGroups.filter(function(x){return String(x.id)===b.dataset.saDelGroup;})[0];
          if(!g||!confirm('حذف مجموعة «'+g.name+'» ومواعيدها؟'))return;
          sb.from('groups').delete().eq('id',g.id).then(function(r2){
            groupNote(r2.error?'تعذّر الحذف: '+r2.error.message:'تم حذف المجموعة.');
            loadGroups();
          });
        });
      });
      box.querySelectorAll('[data-sa-enroll]').forEach(function(b){
        b.addEventListener('click',function(){toggleEnroll(b.dataset.saEnroll);});
      });
    }).catch(function(){
      if(sel)sel.innerHTML='<option value="">لا مجموعات بعد</option>';
      if(box)box.innerHTML='<p class="muted">تعذّر تحميل المجموعات.</p>';
    });
  }
  function toggleEnroll(gid){
    var box=document.getElementById('sa-enroll-'+gid);if(!box)return;
    if(!box.hidden){box.hidden=true;return;}
    box.hidden=false;box.innerHTML='<p class="muted">جارٍ تحميل الطلاب…</p>';
    Promise.all([
      sb.from('students').select('id,full_name,grade_label,code').eq('is_active',true).order('full_name'),
      sb.from('group_students').select('student_id').eq('group_id',gid)
    ]).then(function(rs){
      var enrolled={};((rs[1].data)||[]).forEach(function(e){enrolled[e.student_id]=true;});
      var students=(rs[0].data)||[];
      if(rs[0].error||!students.length){
        box.innerHTML='<p class="muted">قائمة الطلاب غير متاحة لهذا الحساب بعد — شغّل supabase/teacher-group-students.sql في Supabase SQL Editor، أو سجّل الطلاب من لوحة الإدارة الرئيسية.</p>';
        return;
      }
      box.innerHTML='<div class="check-list">'+students.map(function(st){
        return '<label><input type="checkbox" data-sa-student="'+st.id+'"'+(enrolled[st.id]?' checked':'')+'> '+
          esc3(st.full_name)+' <span class="muted small">'+esc3(st.grade_label||'')+(st.code?' — '+esc3(st.code):'')+'</span></label>';
      }).join('')+'</div><button type="button" class="btn btn-gold btn-sm" data-sa-save-enroll="'+gid+'">حفظ طلاب المجموعة</button>';
      box.querySelector('[data-sa-save-enroll]').addEventListener('click',function(){
        var chosen={};box.querySelectorAll('[data-sa-student]').forEach(function(c){if(c.checked)chosen[c.dataset.saStudent]=true;});
        var ops=[];
        Object.keys(chosen).forEach(function(sid){
          if(!enrolled[sid])ops.push(sb.from('group_students').insert({group_id:gid,student_id:sid}));
        });
        Object.keys(enrolled).forEach(function(sid){
          if(!chosen[sid])ops.push(sb.from('group_students').delete().eq('group_id',gid).eq('student_id',sid));
        });
        Promise.all(ops).then(function(results){
          var err=results.filter(function(x){return x&&x.error;})[0];
          groupNote(err?'تعذّر الحفظ: '+err.error.message+' — تأكد من تشغيل supabase/teacher-group-students.sql.':'تم حفظ طلاب المجموعة ');
          if(!err)box.hidden=true;
        });
      });
    }).catch(function(){box.innerHTML='<p class="muted">تعذّر تحميل الطلاب.</p>';});
  }
  /* ===== صورة المعلم لكل قسم ===== */
  var sectionTeachers=[],photoReady=false,previewUrl='';
  function photoNote(m){var n=document.getElementById('sa-photo-note');if(n)n.textContent=m;}
  function currentPhotoTeacher(){
    var sel=document.getElementById('sa-photo-teacher');
    return sectionTeachers.filter(function(t){return sel&&t.id===sel.value;})[0]||null;
  }
  function showPhotoPreview(t,url){
    var host=document.getElementById('sa-photo-preview');
    var ini=document.getElementById('sa-photo-initials');
    if(!host||!ini)return;
    var img=document.getElementById('sa-photo-img');
    var src=url||(t&&t.photo_url)||
      (t&&t.full_name==='Sayed Messalm'?'assets/teachers/sayed-messalm.png':'');
    if(src){
      if(!img){
        img=document.createElement('img');
        img.id='sa-photo-img'; img.alt='معاينة صورة المعلم';
        host.insertBefore(img,ini);
      }
      img.src=src; ini.hidden=true;
    }else{
      if(img)img.remove();
      ini.hidden=false; ini.textContent=((t&&t.full_name)||'م').trim().charAt(0);
    }
  }
  function loadSectionTeachers(){
    var sel=document.getElementById('sa-photo-teacher');if(!sel)return;
    photoReady=false;
    sb.from('teachers').select('id,full_name,subject_id,photo_url').in('subject_id',ctx.subjectIds)
      .then(function(r){
        if(r.error){
          /* عمود photo_url غير موجود بعد: لم يُشغَّل teacher-photos.sql */
          sel.innerHTML='<option value="">غير متاح بعد</option>';
          photoNote('رفع صورة المعلم يحتاج تشغيل supabase/teacher-photos.sql في Supabase SQL Editor أولًا.');
          return;
        }
        photoReady=true;
        sectionTeachers=r.data||[];
        if(ctx.role==='teacher'&&ctx.teacher)
          sectionTeachers=sectionTeachers.filter(function(t){return t.id===ctx.teacher.id;});
        sel.innerHTML=sectionTeachers.length?sectionTeachers.map(function(t){
          return '<option value="'+t.id+'">'+esc3(t.full_name)+'</option>';
        }).join(''):'<option value="">لا معلم مسجل لهذا القسم بعد</option>';
        if(ctx.teacher)sel.value=ctx.teacher.id;
        showPhotoPreview(currentPhotoTeacher());
        if(!sectionTeachers.length)
          photoNote('سجّل معلمًا لهذا القسم من لوحة الإدارة الرئيسية أولًا، ثم ارفع صورته من هنا.');
      })
      .catch(function(){photoNote('تعذّر تحميل معلمي القسم.');});
  }
  function refreshSubjectPhoto(t,url){
    document.querySelectorAll('[data-teacher-photo="'+t.id+'"]').forEach(function(img){
      if(url){img.src=url;return;}
      var ini=document.createElement('span');
      ini.className='teacher-initials'; ini.setAttribute('aria-hidden','true');
      ini.textContent=((t&&t.full_name)||'م').trim().charAt(0);
      img.replaceWith(ini);
    });
    if(t.full_name==='Sayed Messalm'){
      var f=document.getElementById('sp-french-photo');
      if(f)f.src=url||'assets/teachers/sayed-messalm.png';
    }
  }
  function wirePhotoForm(){
    var form=document.getElementById('sa-photo');if(!form)return;
    var sel=document.getElementById('sa-photo-teacher'),file=document.getElementById('sa-photo-file');
    sel.addEventListener('change',function(){showPhotoPreview(currentPhotoTeacher());});
    file.addEventListener('change',function(){
      var f=file.files&&file.files[0];if(!f)return;
      var problem=window.MadarUpload.validateFile(f,'photo');
      if(problem){photoNote(problem);file.value='';return;}
      photoNote('');
      if(previewUrl)URL.revokeObjectURL(previewUrl);
      previewUrl=URL.createObjectURL(f);
      showPhotoPreview(currentPhotoTeacher(),previewUrl);
    });
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var t=currentPhotoTeacher(),f=file.files&&file.files[0];
      if(!photoReady){photoNote('شغّل supabase/teacher-photos.sql أولًا لتفعيل رفع الصور.');return;}
      if(!t){photoNote('اختر المعلم أولًا.');return;}
      if(!f){photoNote('اختر صورة أولًا.');return;}
      var problem=window.MadarUpload.validateFile(f,'photo');
      if(problem){photoNote(problem);return;}
      var btn=form.querySelector('button[type="submit"]');
      if(btn)btn.disabled=true;
      photoNote('جارٍ رفع الصورة…');
      /* مجلد UUID المعلم كما تشترط RLS وبقية المفتاح ASCII آمن (upload.js) */
      window.MadarUpload.uploadTeacherPhoto(sb,{teacherId:t.id,file:f})
        .then(function(res){
          sb.from('teachers').update({photo_url:res.url}).eq('id',t.id).then(function(r){
            if(btn)btn.disabled=false;
            if(r.error){
              /* لا نترك صورة يتيمة في التخزين إن فشل حفظ رابطها */
              sb.storage.from('teacher-photos').remove([res.path]).then(function(){},function(){});
              photoNote(window.MadarUpload.errorMessage(r.error,'photo'));return;
            }
            t.photo_url=res.url;showPhotoPreview(t,res.url);refreshSubjectPhoto(t,res.url);
            photoNote('تم حفظ صورة المعلم تظهر الآن في بطاقته بصفحة المادة.');
          });
        })
        .catch(function(err){
          if(btn)btn.disabled=false;
          photoNote(err&&err.message?err.message:'تعذّرت حفظ الصورة — حاول مجددًا.');
        });
    });
    document.getElementById('sa-photo-remove').addEventListener('click',function(){
      var t=currentPhotoTeacher();
      if(!photoReady||!t)return;
      sb.from('teachers').update({photo_url:null}).eq('id',t.id).then(function(r){
        if(r.error){photoNote('تعذّر: '+r.error.message);return;}
        t.photo_url=null;showPhotoPreview(t);refreshSubjectPhoto(t,'');
        photoNote('أُزيلت الصورة المرفوعة.');
      });
    });
  }
  function wireForms(){
    wirePhotoForm();
    document.getElementById('sa-upload').addEventListener('submit',function(e){
      e.preventDefault();var fd=new FormData(e.target),file=fd.get('file');
      var problem=window.MadarUpload.validateFile(file,'subject');
      if(problem){note(problem);return;}
      var btn=e.target.querySelector('button[type="submit"]');
      if(btn)btn.disabled=true;
      note('جارٍ الرفع…');
      sb.auth.getUser().then(function(r){
        var user=r.data&&r.data.user;
        if(!user)throw new Error('انتهت جلسة تسجيل الدخول — سجّل دخولك من جديد ثم أعد الرفع.');
        /* مفتاح ASCII آمن والاسم والعنوان الأصليان في قاعدة البيانات (upload.js) */
        return libraryExtra(fd,user.id,ctx.role).then(function(extra){
          return window.MadarUpload.uploadSubjectFile(sb,{
            subjectName:ctx.name,branchId:ctx.branchIds[0]||null,
            title:String(fd.get('title')||'').trim(),file:file,userId:user.id,extra:extra});
        });
      }).then(function(){
        if(btn)btn.disabled=false;
        e.target.reset();
        note('تم رفع الملف ');loadFiles();
      }).catch(function(err){
        if(btn)btn.disabled=false;
        note(err&&err.message?err.message:'تعذّر رفع الملف — حاول مجددًا.');
      });
    });
    var groupFormEl=document.getElementById('sa-group');
    function resetGroupForm(){
      groupFormEl.reset();groupFormEl.elements.gid.value='';
      document.getElementById('sa-group-form-title').textContent='إضافة مجموعة جديدة';
      document.getElementById('sa-group-submit').textContent='إضافة مجموعة';
      document.getElementById('sa-group-cancel').hidden=true;
    }
    document.getElementById('sa-group-cancel').addEventListener('click',resetGroupForm);
    groupFormEl.addEventListener('submit',function(e){
      e.preventDefault();var fd=new FormData(e.target);
      var days=[];e.target.querySelectorAll('[data-sa-day]').forEach(function(c){if(c.checked)days.push(c.dataset.saDay);});
      var time='';
      if(fd.get('time')){var t=String(fd.get('time')).split(':');var h=Number(t[0]);
        time=((h+11)%12+1)+(Number(t[1])?':'+t[1]:'')+' '+(h>=12?'مساءً':'صباحًا');}
      var schedule=[days.join(' وال'),time,String(fd.get('schedule')||'').trim()].filter(Boolean).join(' — ')||null;
      var payload={name:fd.get('name'),grade_label:fd.get('grade')||null,schedule_text:schedule};
      var gid=fd.get('gid');
      var op=gid
        ? sb.from('groups').update(payload).eq('id',gid)
        : sb.from('groups').insert(Object.assign(payload,{branch_id:ctx.branchIds[0]||null,
            subject_id:ctx.subjectIds[0]||null,teacher_id:ctx.teacher?ctx.teacher.id:null}));
      op.then(function(r){
        groupNote(r.error?'تعذّر: '+r.error.message:(gid?'تم حفظ تعديلات المجموعة ':'تمت إضافة المجموعة تظهر الآن بمواعيدها للطلاب وأولياء الأمور.'));
        if(!r.error)resetGroupForm();
        loadGroups();
      });
    });
    document.getElementById('sa-lesson').addEventListener('submit',function(e){
      e.preventDefault();var fd=new FormData(e.target);
      sb.from('lessons').insert({group_id:fd.get('group'),title:fd.get('title'),body:fd.get('body')||null}).then(function(r){
        note(r.error?'تعذّر: '+r.error.message:'تمت إضافة الدرس ');
      });
    });
    document.getElementById('sa-ann').addEventListener('submit',function(e){
      e.preventDefault();var fd=new FormData(e.target);
      sb.from('announcements').insert({title:fd.get('title'),body:fd.get('body')||null,audience:'student',
        subject_name:ctx.name,branch_id:ctx.branchIds[0]||null}).then(function(r){
        note(r.error?'تعذّر (قد يحتاج تشغيل subject-files.sql): '+r.error.message:'تم نشر الإعلان ');
      });
    });
  }
  var obs=new MutationObserver(function(){
    var page=document.getElementById('subject-page');
    if(page&&!page.hidden){
      var h=page.querySelector('.sp-hero h2');
      var name=page.dataset.subjectName;
      if(name&&ctx.name!==name)checkPermission(name);
    }
  });
  obs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  /* تسجيل اسم المادة على الصفحة عند فتحها */
  document.addEventListener('click',function(e){
    var btn=e.target.closest&&e.target.closest('[data-register-subject]');
    if(btn)setTimeout(function(){
      var page=document.getElementById('subject-page');
      if(page){page.dataset.subjectName=btn.dataset.registerSubject;checkPermission(btn.dataset.registerSubject);}
    },50);
  },true);
  /* رابط مباشر لصفحة مادة (#subject/french أو /french): افتح الصفحة
     نفسها عند التحميل، لا تكتفِ بفحص الصلاحية. ننتظر رسم الصفحة
     العامة أولًا ثم نفتح المادة المطلوبة. */
  function openSubjectFromHash(){
    if(location.hash.indexOf('#subject/')!==0) return;
    var map={french:'اللغة الفرنسية',german:'اللغة الألمانية',arabic:'اللغة العربية',english:'اللغة الإنجليزية',math:'الرياضيات',science:'العلوم',physics:'الفيزياء',chemistry:'الكيمياء',biology:'الأحياء',history:'التاريخ',geography:'الجغرافيا',social:'الدراسات الاجتماعية',philosophy:'الفلسفة والمنطق',religion:'التربية الدينية',computer:'الحاسب الآلي'};
    var slug=location.hash.split('/')[1];
    if(!map[slug]) return;
    var tries=0;
    var timer=setInterval(function(){
      tries++;
      var ready=document.getElementById('branches-box')||document.querySelector('.app-shell');
      if(ready||tries>40){
        clearInterval(timer);
        if(window.AlManssaSubjectUI&&window.AlManssaSubjectUI.open){
          window.AlManssaSubjectUI.open(map[slug]);
          checkPermission(map[slug]);
        }
      }
    },150);
  }
  openSubjectFromHash();
  window.addEventListener('hashchange',openSubjectFromHash);
})();
