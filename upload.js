/* مَدار — رفع الملفات: مفاتيح تخزين ASCII آمنة + تحقق + رسائل عربية.
   السبب: Supabase Storage يرفض مفاتيح فيها عربي/مسافات (Invalid key)،
   فالمسار الداخلي دائمًا: <subject-slug>/<timestamp>-<random>-<safe-name>.<ext>
   بينما الاسم الأصلي والعنوان كما كتبهما المستخدم يبقيان في قاعدة
   البيانات والواجهة (file_name / title) ولا يدخلان مسار التخزين. */
(function (root) {
  'use strict';

  var SUBJECT_SLUGS = {
    'اللغة الفرنسية': 'french',
    'اللغة الألمانية': 'german',
    'اللغة العربية': 'arabic',
    'اللغة الإنجليزية': 'english',
    'الرياضيات': 'math',
    'العلوم': 'science',
    'الفيزياء': 'physics',
    'الكيمياء': 'chemistry',
    'الأحياء': 'biology',
    'التاريخ': 'history',
    'الجغرافيا': 'geography',
    'الدراسات الاجتماعية': 'social',
    'الفلسفة والمنطق': 'philosophy',
    'التربية الدينية': 'religion',
    'الحاسب الآلي': 'computer',
    'الحاسب الآلي وتكنولوجيا المعلومات': 'computer',
    'اللغة الإيطالية': 'italian',
    'اللغة الإسبانية': 'spanish',
    'العلوم المتكاملة': 'integrated-science',
    'الجيولوجيا وعلوم البيئة': 'geology',
    'علم النفس والاجتماع': 'psychology',
    'التربية الوطنية': 'national-education',
    'الإحصاء': 'statistics',
    'البرمجة والذكاء الاصطناعي': 'programming-ai',
    'التربية الفنية': 'art'
  };

  var MB = 1024 * 1024;
  var LIMITS = {
    subject: {
      maxBytes: 25 * MB,
      maxLabel: '25 ميجابايت',
      exts: ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx',
        'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'heic', 'heif'],
      typesLabel: 'PDF أو Word أو PowerPoint أو Excel أو صورة'
    },
    photo: {
      maxBytes: 5 * MB,
      maxLabel: '5 ميجابايت',
      exts: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'heic', 'heif'],
      typesLabel: 'صورة (PNG أو JPG أو WebP)'
    }
  };
  var ACCEPT = {
    subject: '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp,.avif,.bmp,.heic,.heif',
    photo: '.png,.jpg,.jpeg,.gif,.webp,.avif,.heic,.heif,image/*'
  };
  var MIME_BY_EXT = {
    pdf: 'application/pdf', doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
    webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp',
    heic: 'image/heic', heif: 'image/heif'
  };

  /* جزء مسار آمن: ASCII فقط، بلا مسافات أو رموز أو نقاط متتالية */
  function safeSegment(value, fallback) {
    var s = String(value == null ? '' : value);
    if (s.normalize) s = s.normalize('NFKD');
    s = s.replace(/[̀-ͯ]/g, '')           /* علامات التشكيل اللاتينية */
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-')
      .slice(0, 60)
      .replace(/-+$/g, '');
    return s || fallback || 'file';
  }

  function fileExtension(fileName) {
    var name = String(fileName == null ? '' : fileName).split(/[\\/]/).pop();
    var dot = name.lastIndexOf('.');
    if (dot <= 0 || dot === name.length - 1) return '';
    return name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
  }

  /* اسم ملف منظف ASCII مع الامتداد؛ الاسم العربي الخالص يصبح file.<ext> */
  function safeFileName(fileName) {
    var name = String(fileName == null ? '' : fileName).split(/[\\/]/).pop();
    var ext = fileExtension(name);
    var base = ext ? name.slice(0, name.length - ext.length - 1) : name;
    return safeSegment(base, 'file') + (ext ? '.' + ext : '');
  }

  /* معرف المادة الإنجليزي؛ مادة غير معروفة تأخذ بصمة رقمية ثابتة حتى
     لا تتصادم المجلدات ولا يدخل أي حرف عربي المسار. */
  function subjectSlug(subjectName) {
    var name = String(subjectName == null ? '' : subjectName).trim();
    if (SUBJECT_SLUGS[name]) return SUBJECT_SLUGS[name];
    var hash = 0;
    for (var i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
    }
    return 'subject-' + (hash >>> 0).toString(36);
  }

  function randomSuffix() {
    try {
      var buf = new Uint32Array(1);
      (root.crypto || {}).getRandomValues(buf);
      return buf[0].toString(36);
    } catch (e) {
      return Math.random().toString(36).slice(2, 8);
    }
  }

  /* مفتاح التخزين النهائي — ASCII آمن بالكامل:
     <prefix>/<timestamp>-<random>-<safe-name>.<ext> */
  function storageKey(prefix, file, now) {
    var folder = safeSegment(prefix, 'uploads');
    /* معرفات UUID تبقى كما هي (مجلد صورة المعلم تشترطه سياسة RLS) */
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(prefix || ''))) {
      folder = String(prefix).toLowerCase();
    }
    var stamp = typeof now === 'number' ? now : Date.now();
    return folder + '/' + stamp + '-' + randomSuffix() + '-' +
      safeFileName(file && file.name);
  }

  function subjectFileKey(subjectName, file, now) {
    return storageKey(subjectSlug(subjectName), file, now);
  }

  function formatSize(bytes) {
    if (!bytes) return '0';
    if (bytes < 1024) return bytes + ' بايت';
    if (bytes < MB) return Math.round(bytes / 1024) + ' كيلوبايت';
    return (bytes / MB).toFixed(1).replace(/\.0$/, '') + ' ميجابايت';
  }

  /* تحقق قبل الرفع: وجود الملف وامتداده وحجمه. يرجع نص الخطأ العربي
     أو null عند السلامة. نوع MIME يُفحص فقط إن أبلغه المتصفح بوضوح،
     لأن بعض المتصفحات تتركه فارغًا لملفات Office. */
  function validateFile(file, kind) {
    var limit = LIMITS[kind] || LIMITS.subject;
    if (!file || !file.name) return 'اختر ملفًا أولًا ثم اضغط «رفع الملف».';
    if (!file.size) return 'الملف المختار فارغ (حجمه صفر) — اختر ملفًا آخر.';
    var ext = fileExtension(file.name);
    if (!ext || limit.exts.indexOf(ext) === -1) {
      return 'نوع الملف غير مدعوم — المسموح: ' + limit.typesLabel + '.';
    }
    var type = String(file.type || '').toLowerCase();
    if (type && type !== 'application/octet-stream' &&
        MIME_BY_EXT[ext] && type !== MIME_BY_EXT[ext] &&
        !(ext === 'jpg' && type === 'image/jpg')) {
      return 'يبدو أن محتوى الملف لا يطابق امتداده (.' + ext + ') — تأكد من الملف وحاول مجددًا.';
    }
    if (file.size > limit.maxBytes) {
      return 'حجم الملف ' + formatSize(file.size) + ' أكبر من الحد المسموح ' +
        limit.maxLabel + ' — صغّر الملف أو قسّمه وحاول مجددًا.';
    }
    return null;
  }

  /* ترجمة أخطاء Supabase/الشبكة لرسائل عربية مفهومة، بلا نص خام */
  function errorMessage(err, context) {
    var raw = String((err && (err.message || err.error || err.statusText)) || err || '');
    var status = Number(err && (err.statusCode || err.status)) || 0;
    var m = raw.toLowerCase();
    if (/invalid key|invalid.*path|key.*invalid/.test(m)) {
      return 'تعذّر الرفع بسبب اسم الملف أو مساره — جرّب إعادة الرفع، وإن تكرر أعد تسمية الملف بحروف إنجليزية.';
    }
    if (/bucket.*not found|not found.*bucket|no such bucket/.test(m)) {
      return 'مكان تخزين الملفات غير مهيأ بعد في قاعدة البيانات — أبلغ إدارة مَدار لتشغيل ملف الإعداد الخاص بالملفات.';
    }
    if (status === 413 || /payload too large|file too large|exceeded.*size|maximum allowed size/.test(m)) {
      return 'الملف أكبر من الحجم المسموح به في التخزين — صغّره وحاول مجددًا.';
    }
    if (/mime type|invalid_mime|not supported.*type|type.*not allowed/.test(m)) {
      return 'نوع هذا الملف غير مسموح به — ارفع PDF أو ملف Office أو صورة.';
    }
    if (/already exists|duplicate|resource already/.test(m)) {
      return 'يوجد ملف بنفس الاسم مسبقًا — أعد المحاولة وسيُحفظ الملف باسم جديد.';
    }
    if (status === 401 || /jwt|token.*expired|invalid.*token|not authenticated|session.*expired/.test(m)) {
      return 'انتهت جلسة تسجيل الدخول — سجّل دخولك من جديد ثم أعد الرفع.';
    }
    if (status === 403 || /row-level security|row level security|permission denied|unauthorized|not authorized|violates.*policy/.test(m)) {
      return context === 'photo'
        ? 'ليس لديك صلاحية تغيير صورة هذا المعلم — الصورة لمعلم المادة نفسه أو إدارة مَدار فقط.'
        : 'ليس لديك صلاحية رفع ملفات لهذه المادة — الرفع لمعلم المادة وإدارة مَدار فقط.';
    }
    if (/relation .* does not exist|table .* not found|schema cache|pgrst|column .* does not exist/.test(m)) {
      return 'جدول الملفات غير مهيأ بعد في قاعدة البيانات — أبلغ إدارة مَدار لتشغيل ملف إعداد الملفات، ثم أعد الرفع.';
    }
    if (/failed to fetch|network|load failed|timeout|timed out|connection/.test(m)) {
      return 'تعذّر الاتصال أثناء الرفع — تحقق من الإنترنت وحاول مجددًا، ولم يُحفظ الملف بعد.';
    }
    if (status === 429 || /rate limit|too many requests/.test(m)) {
      return 'محاولات كثيرة في وقت قصير — انتظر دقيقة ثم أعد الرفع.';
    }
    if (/quota|storage.*full|insufficient/.test(m)) {
      return 'مساحة تخزين الملفات ممتلئة حاليًا — أبلغ إدارة مَدار.';
    }
    return context === 'photo'
      ? 'تعذّرت حفظ الصورة — حاول مجددًا، وإن تكرر الأمر أبلغ إدارة مَدار.'
      : 'تعذّر رفع الملف — حاول مجددًا، وإن تكرر الأمر أبلغ إدارة مَدار.';
  }

  function contentTypeFor(file) {
    var type = String((file && file.type) || '').toLowerCase();
    if (type && type !== 'application/octet-stream') return type;
    return MIME_BY_EXT[fileExtension(file && file.name)] || 'application/octet-stream';
  }

  /* رفع ملف مادة كاملًا: تحقق، مفتاح آمن، رفع، تسجيل في subject_files
     بالاسم والعنوان الأصليين. إن فشل التسجيل يُحذف الملف المرفوع حتى
     لا يبقى يتيمًا في التخزين. يرجع Promise<{path}> أو يرفض برسالة عربية. */
  function uploadSubjectFile(sb, opts) {
    var problem = validateFile(opts.file, 'subject');
    if (problem) return Promise.reject(new Error(problem));
    var path = subjectFileKey(opts.subjectName, opts.file);
    return sb.storage.from('subject-files').upload(path, opts.file, {
      contentType: contentTypeFor(opts.file), upsert: false, cacheControl: '3600'
    }).then(function (up) {
      if (up.error) throw new Error(errorMessage(up.error, 'subject'));
      var row = {
        subject_name: opts.subjectName,
        title: opts.title || opts.file.name,
        file_path: path,
        file_name: opts.file.name,
        file_type: contentTypeFor(opts.file),
        file_size: opts.file.size,
        uploaded_by: opts.userId || null
      };
      if (opts.branchId) row.branch_id = opts.branchId;
      if (opts.extra) Object.assign(row, opts.extra);
      return sb.from('subject_files').insert(row).then(function (ins) {
        if (ins.error) {
          return sb.storage.from('subject-files').remove([path])
            .then(function () { throw new Error(errorMessage(ins.error, 'subject')); },
                  function () { throw new Error(errorMessage(ins.error, 'subject')); });
        }
        return { path: path };
      });
    }, function (err) {
      throw new Error(errorMessage(err, 'subject'));
    });
  }

  /* رفع صورة معلم: المجلد الأول هو UUID المعلم كما تشترط سياسة RLS،
     وبقية المفتاح ASCII آمن. يرجع Promise<{path,url}>. */
  function uploadTeacherPhoto(sb, opts) {
    var problem = validateFile(opts.file, 'photo');
    if (problem) return Promise.reject(new Error(problem));
    var path = storageKey(opts.teacherId, opts.file);
    return sb.storage.from('teacher-photos').upload(path, opts.file, {
      contentType: contentTypeFor(opts.file), upsert: false, cacheControl: '3600'
    }).then(function (up) {
      if (up.error) throw new Error(errorMessage(up.error, 'photo'));
      var url = sb.storage.from('teacher-photos').getPublicUrl(path).data.publicUrl;
      return { path: path, url: url };
    }, function (err) {
      throw new Error(errorMessage(err, 'photo'));
    });
  }

  var api = {
    SUBJECT_SLUGS: SUBJECT_SLUGS, LIMITS: LIMITS, ACCEPT: ACCEPT,
    safeSegment: safeSegment, safeFileName: safeFileName,
    fileExtension: fileExtension, subjectSlug: subjectSlug,
    storageKey: storageKey, subjectFileKey: subjectFileKey,
    formatSize: formatSize, validateFile: validateFile,
    errorMessage: errorMessage, contentTypeFor: contentTypeFor,
    uploadSubjectFile: uploadSubjectFile, uploadTeacherPhoto: uploadTeacherPhoto
  };
  root.MadarUpload = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
