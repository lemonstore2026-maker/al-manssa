/* ============================================================
   «مَدار» — منصة إدارة الأكاديمية التعليمية الشاملة
   تطبيق ثابت بلا خطوة بناء، متصل بـ Supabase (Auth + Postgres + RLS).
   كل البيانات حقيقية من قاعدة البيانات — لا توجد أي بيانات تجريبية.
   ============================================================ */
'use strict';

/* عدد أدوات AI BOX المجانية — حدّثه هنا فقط عند تغيّره */
const AIBOX_TOOLS_COUNT = 500;

/* مسارات مباشرة نظيفة (/register /french /privacy...) تُحوَّل
   لقسمها داخل التطبيق بدل 404 أو الرجوع للرئيسية. */
(function mapCleanPath() {
  const routes = {
    '/register': '#register', '/branches': '#branches',
    '/howto': '#howto', '/faq': '#faq', '/privacy': '#privacy',
    '/french': '#subject/french', '/library': '#library',
  };
  const path = location.pathname.replace(/\/+$/, '') || '/';
  let target = routes[path];
  if (!target && path.startsWith('/subject/')) {
    target = '#subject/' + path.split('/')[2];
  }
  if (target && !location.hash) {
    history.replaceState(null, '', '/' + target);
  }
})();

/* ---------------- أدوات عامة ---------------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const todayISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(d)) return String(iso);
  return d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};
const fmtMoney = (n) => `${Number(n || 0).toLocaleString('ar-EG-u-nu-latn')} ج.م`;
const monthLabelNow = () => new Date().toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });

/* تطبيع رقم هاتف مصري إلى صيغة واتساب الدولية 20xxxxxxxxxx */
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

/* ---------------- الحالة ---------------- */
const cfg = window.AL_MANSSA_CONFIG || {};
const CONFIGURED = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey &&
  cfg.supabaseAnonKey !== 'REPLACE_WITH_PUBLISHABLE_KEY');
const sb = (CONFIGURED && window.MadarAuth)
  ? window.MadarAuth.createClient()
  : null;

const state = {
  user: null,
  profile: null,          // { id, full_name, phone, role }
  view: 'dashboard',
  publicTab: 'login',     // login | signup
  publicBrowse: false,    // تصفح الصفحة العامة مع بقاء الجلسة مسجلة (بلا خروج)
  manageSubjectId: '',    // المادة المفتوحة في «إدارة المواد والمجموعات»
  manageTeacherId: '',    // المدرس المفتوح في «إدارة المواد والمجموعات»
  manageSearch: '',
  managerLoginEmail: '',  // دخول مدير جارٍ: enterApp يتحقق أن الدور admin
  appointManager: false,  // تعيين أول مدير جارٍ: enterApp يطالب بالدور من قاعدة البيانات
  branches: [],
  subjects: [],
  teachers: [],
  students: [],
  parents: [],
  groups: [],
  requests: [],
  profiles: [],
  accountsEmailReady: false,
  accountSearch: '',
  filters: { students: '', groups: '', teachers: '' },
  attendanceGroupId: '',
  attendanceSessionId: '',
  financeTab: 'groups',     // groups | all | overdue | expenses
  financeGroupId: '',       // المجموعة المفتوحة في اشتراكات المجموعات
  financeMonth: '',         // شهر اشتراكات المجموعة المعروض
  financeReady: null,       // هل شُغّل supabase/group-subscriptions.sql؟
  contentTab: 'lessons',
  busy: false,
};

const ROLE_LABEL = { admin: 'مدير مَدار', teacher: 'معلم', student: 'طالب', parent: 'ولي أمر' };
const ATT_LABEL = {
  present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر', left_early: 'انصرف مبكرًا',
};
const SUB_STATUS = { paid: 'مدفوع', partially_paid: 'مدفوع جزئيًا', unpaid: 'غير مدفوع', overdue: 'متأخر', pending: 'قيد الانتظار' };
const AUDIENCE_LABEL = { all: 'الجميع', parent: 'أولياء الأمور', student: 'الطلاب', teacher: 'المعلمون' };
const REQUEST_STATUS = { new: 'جديد', pending: 'قيد المراجعة', contacted: 'تم التواصل', accepted: 'تم القبول', rejected: 'مرفوض' };

/* الهيكل الأكاديمي المصري: مرحلة ← صفوف ← مواد.
   يُستخدم في استمارة التسجيل، وهو أيضًا البديل المحلي إذا لم تُحمَّل
   الفروع/المواد من قاعدة البيانات بعد (قبل تشغيل migration.sql). */
const ACADEMIC_STAGES = [
  {
    label: 'المرحلة الابتدائية',
    grades: ['الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي'],
    /* مواد المنهج المصري 2026/2027: الصفوف 1-3 بلا «اكتشف» (أُلغي)،
       ومن الرابع تنفصل العلوم والدراسات وتدخل ICT والمهارات المهنية. */
    gradeSubjects: {
      'الصف الأول الابتدائي': ['اللغة العربية', 'الرياضيات', 'اللغة الإنجليزية', 'التربية الدينية', 'التربية البدنية والصحية', 'أنشطة التوكاتسو'],
      'الصف الثاني الابتدائي': ['اللغة العربية', 'الرياضيات', 'اللغة الإنجليزية', 'التربية الدينية', 'التربية البدنية والصحية', 'أنشطة التوكاتسو'],
      'الصف الثالث الابتدائي': ['اللغة العربية', 'الرياضيات', 'اللغة الإنجليزية', 'التربية الدينية', 'التربية البدنية والصحية', 'أنشطة التوكاتسو'],
      'الصف الرابع الابتدائي': ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'الدراسات الاجتماعية', 'التربية الدينية', 'تكنولوجيا المعلومات والاتصالات', 'المهارات المهنية', 'القيم واحترام الآخر', 'التربية الفنية', 'التربية البدنية والصحية', 'التربية الموسيقية', 'أنشطة التوكاتسو'],
      'الصف الخامس الابتدائي': ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'الدراسات الاجتماعية', 'التربية الدينية', 'تكنولوجيا المعلومات والاتصالات', 'المهارات المهنية', 'القيم واحترام الآخر', 'التربية الفنية', 'التربية البدنية والصحية', 'التربية الموسيقية', 'أنشطة التوكاتسو'],
      'الصف السادس الابتدائي': ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'الدراسات الاجتماعية', 'التربية الدينية', 'تكنولوجيا المعلومات والاتصالات', 'المهارات المهنية', 'القيم واحترام الآخر', 'التربية الفنية', 'التربية البدنية والصحية', 'التربية الموسيقية', 'أنشطة التوكاتسو'],
    },
    subjects: ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'الدراسات الاجتماعية', 'التربية الدينية', 'تكنولوجيا المعلومات والاتصالات', 'المهارات المهنية', 'القيم واحترام الآخر', 'التربية الفنية', 'التربية البدنية والصحية', 'التربية الموسيقية', 'أنشطة التوكاتسو'],
  },
  {
    label: 'المرحلة الإعدادية',
    grades: ['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'],
    subjects: ['اللغة العربية', 'اللغة الإنجليزية', 'اللغة الفرنسية', 'اللغة الألمانية',
      'اللغة الإيطالية', 'اللغة الإسبانية', 'الرياضيات', 'العلوم',
      'الدراسات الاجتماعية', 'التربية الدينية', 'الحاسب الآلي وتكنولوجيا المعلومات',
      'التربية الفنية'],
  },
  {
    label: 'المرحلة الثانوية',
    grades: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'],
    subjects: ['اللغة العربية', 'اللغة الإنجليزية', 'اللغة الفرنسية', 'اللغة الألمانية',
      'اللغة الإيطالية', 'اللغة الإسبانية', 'الرياضيات', 'العلوم المتكاملة',
      'الفيزياء', 'الكيمياء', 'الأحياء', 'الجيولوجيا وعلوم البيئة', 'التاريخ', 'الجغرافيا',
      'الفلسفة والمنطق', 'علم النفس والاجتماع', 'التربية الدينية', 'التربية الوطنية',
      'الحاسب الآلي', 'الإحصاء', 'البرمجة والذكاء الاصطناعي'],
  },
];
const stageByLabel = (label) => ACADEMIC_STAGES.find((x) => x.label === label) || null;
/* مواد مرحلة لصف بعينه (الابتدائية تختلف 1-3 عن 4-6) */
const subjectsForGrade = (stage, grade) =>
  (stage && stage.gradeSubjects && grade && stage.gradeSubjects[grade]) ||
  (stage ? stage.subjects : []);

/* أيقونات الهوية — مكتبة SVG الخاصة بمَدار (خطوط currentColor) */
const ICON_PATHS = {
  "arabic": "<path d=\"M3 5.5c2.5-1 5.5-1 9 1 3.5-2 6.5-2 9-1v13c-2.5-1-5.5-1-9 1-3.5-2-6.5-2-9-1z\"/><path d=\"M12 6.5v13\"/><path d=\"M19 2.5l2.5 2.5-6 6-3 .5.5-3z\"/>",
  "english": "<path d=\"M4 20L12 4l8 16\"/><path d=\"M7.2 14h9.6\"/>",
  "french": "<path d=\"M4 21V3\"/><path d=\"M6 4.5c4-1.5 8 1.5 12 0v11c-4 1.5-8-1.5-12 0z\"/>",
  "math": "<path d=\"M4 20h16L4 4z\"/><path d=\"M4 16h4v4\"/>",
  "science": "<path d=\"M9.5 3h5\"/><path d=\"M10.5 3v6L5.2 18.2A2 2 0 0 0 6.9 21h10.2a2 2 0 0 0 1.7-2.8L13.5 9V3\"/><path d=\"M7.5 15.5h9\"/>",
  "physics": "<circle cx=\"12\" cy=\"12\" r=\"1.8\"/><ellipse cx=\"12\" cy=\"12\" rx=\"9\" ry=\"3.5\"/><ellipse cx=\"12\" cy=\"12\" rx=\"9\" ry=\"3.5\" transform=\"rotate(60 12 12)\"/><ellipse cx=\"12\" cy=\"12\" rx=\"9\" ry=\"3.5\" transform=\"rotate(-60 12 12)\"/>",
  "chemistry": "<path d=\"M9 3h6\"/><path d=\"M10 3v12a2 2 0 0 0 4 0V3\"/><path d=\"M10 11h4\"/><circle cx=\"18.5\" cy=\"7\" r=\"1.5\"/><circle cx=\"19.5\" cy=\"14\" r=\"1\"/>",
  "biology": "<path d=\"M5 19C5 10 10 5 20 4c0 10-5 15-15 15z\"/><path d=\"M5 19l9-9\"/>",
  "geography": "<path d=\"M9 4L3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5z\"/><path d=\"M9 4v13.5M15 6.5V20\"/>",
  "history": "<path d=\"M2.5 9h19L12 3z\"/><path d=\"M3 21h18M5.5 9v12M10 9v12M14 9v12M18.5 9v12\"/>",
  "religion": "<path d=\"M13.5 4a8 8 0 1 0 6.5 12.5A7 7 0 0 1 13.5 4z\"/><polygon points=\"19.5,2.9 20.15,4.61 21.97,4.7 20.55,5.84 21.03,7.6 19.5,6.6 17.97,7.6 18.45,5.84 17.03,4.7 18.85,4.61\"/>",
  "social": "<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3 20a6 6 0 0 1 12 0\"/><circle cx=\"17\" cy=\"9\" r=\"2.5\"/><path d=\"M16 14.2a5 5 0 0 1 5 5\"/>",
  "computer": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M8 20h8M12 16v4\"/><path d=\"M9.5 8l-2 2 2 2M14.5 8l2 2-2 2M13 7.5l-2 5\"/>",
  "philosophy": "<path d=\"M9 18h6M10 21h4\"/><path d=\"M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z\"/>",
  "present": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><path d=\"M8 12.5l2.5 2.5L16 9.5\"/>",
  "absent": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><path d=\"M9 9l6 6M15 9l-6 6\"/>",
  "late": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><path d=\"M12 7v5l2.5 1.5\"/>",
  "excused": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><path d=\"M8 9h8M8 12h8M8 15h5\"/>",
  "pending": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>",
  "home": "<path d=\"M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>",
  "groups": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20a6.5 6.5 0 0 1 13 0\"/><path d=\"M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20\"/>",
  "attendance": "<rect x=\"3\" y=\"4.5\" width=\"18\" height=\"16.5\" rx=\"2\"/><path d=\"M3 9.5h18M8 3v3M16 3v3M9 15l2 2 4-4\"/>",
  "payments": "<rect x=\"2.5\" y=\"5\" width=\"19\" height=\"14\" rx=\"2\"/><path d=\"M2.5 10h19M6 15h4\"/>",
  "schedule": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"17\" rx=\"2\"/><path d=\"M3 9h18M8 2v4M16 2v4M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01\"/>",
  "settings": "<path d=\"M4 6h8M16 6h4M4 12h2M10 12h10M4 18h10M18 18h2\"/><circle cx=\"14\" cy=\"6\" r=\"2\"/><circle cx=\"8\" cy=\"12\" r=\"2\"/><circle cx=\"16\" cy=\"18\" r=\"2\"/>",
  "logout": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><path d=\"M16 17l5-5-5-5M21 12H9\"/>",
  "bell": "<path d=\"M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9\"/><path d=\"M13.7 21a2 2 0 0 1-3.4 0\"/>",
  "search": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M20 20l-4-4\"/>",
  "chat": "<path d=\"M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z\"/>",
  "book": "<path d=\"M2 4.5h6a4 4 0 0 1 4 4V20a3 3 0 0 0-3-3H2zM22 4.5h-6a4 4 0 0 0-4 4V20a3 3 0 0 1 3-3h7z\"/>",
  "exams": "<rect x=\"8\" y=\"3\" width=\"8\" height=\"4\" rx=\"1\"/><path d=\"M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2\"/><path d=\"M9 13h6M9 17h4\"/>",
  "homework": "<path d=\"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z\"/><path d=\"M14 3v5h5M9 13l2 2 4-4\"/>",
  "profile": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0 1 16 0\"/>",
  "reports": "<path d=\"M3 3v18h18\"/><path d=\"M7 15v-4M12 15V8M17 15v-6\"/>",
  "italian": "<path d=\"M4 21V3\"/><path d=\"M6 4.5h12v11H6z\"/><path d=\"M10 4.5v11M14 4.5v11\"/>",
  "spanish": "<path d=\"M4 21V3\"/><path d=\"M6 4.5c4-1.5 8 1.5 12 0v4c-4 1.5-8-1.5-12 0z\"/><path d=\"M6 12c4-1.5 8 1.5 12 0v3.5c-4 1.5-8-1.5-12 0z\"/>",
  "geology": "<path d=\"M3 20L9 8l4 6 3-4 5 10z\"/><circle cx=\"17.5\" cy=\"5.5\" r=\"2\"/>",
  "psychology": "<path d=\"M12 3a7 7 0 0 1 7 7c0 3-2 4.5-2 7H9c0-2.5-2-4-2-7a7 7 0 0 1 5-7z\"/><path d=\"M9 21h6\"/>",
  "national": "<path d=\"M5 21V4\"/><path d=\"M5 4h13l-2.5 4L18 12H5\"/>",
  "statistics": "<path d=\"M4 20V10M10 20V4M16 20v-8M22 20H2\"/>",
  "programming": "<path d=\"m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14\"/>",
  "art": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"8.5\" cy=\"10\" r=\"1.3\"/><circle cx=\"15.5\" cy=\"9\" r=\"1.3\"/><circle cx=\"10\" cy=\"16\" r=\"1.3\"/>",
  "cart": "<path d=\"M3 4h2l2.4 12.2a1.6 1.6 0 0 0 1.6 1.3h8.9a1.6 1.6 0 0 0 1.6-1.3L21 8H6\"/><circle cx=\"10\" cy=\"21\" r=\"1.2\"/><circle cx=\"18\" cy=\"21\" r=\"1.2\"/>",
  "mic": "<rect x=\"9\" y=\"2.5\" width=\"6\" height=\"11\" rx=\"3\"/><path d=\"M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7\"/>",
  "lantern": "<path d=\"M12 3v2M9 5h6l-1 3h-4zM9 8h6l1.5 4v6L15 21H9l-1.5-3v-6z\"/><path d=\"M12 11c1.2 1.6 1.8 2.7 1.8 4a1.8 1.8 0 1 1-3.6 0c0-1.3.6-2.4 1.8-4z\"/>",
  "help": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9.5A2.5 2.5 0 1 1 12 12v1.5M12 17h.01\"/>",
  "install": "<path d=\"M12 3v12M7 10l5 5 5-5M4 21h16\"/>",
  "login": "<path d=\"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4\"/><path d=\"M10 17l5-5-5-5M15 12H3\"/>",
  "pencil": "<path d=\"M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z\"/><path d=\"m13.5 7.5 3 3\"/>",
  "printer": "<path d=\"M7 8V3h10v5\"/><rect x=\"3\" y=\"8\" width=\"18\" height=\"8\" rx=\"2\"/><path d=\"M7 13h10v8H7z\"/>",
  "gift": "<rect x=\"3\" y=\"8\" width=\"18\" height=\"4\"/><path d=\"M5 12v9h14v-9M12 8v13M12 8a3 3 0 1 1 3-3c0 2-3 3-3 3zM12 8a3 3 0 1 0-3-3c0 2 3 3 3 3z\"/>",
  "megaphone": "<path d=\"m3 11 14-5v12L3 13z\"/><path d=\"M7 13v5a2 2 0 0 0 4 0v-3.5M20 9a4 4 0 0 1 0 6\"/>",
  "shield": "<path d=\"M12 3l7 2.5V11c0 5-3 8-7 10-4-2-7-5-7-10V5.5z\"/><path d=\"m12 8 1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 14l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z\"/>",
  "shirt": "<path d=\"M8 4 3 8l3 3 2-1.5V20h8V9.5L18 11l3-3-5-4a4 4 0 0 1-8 0z\"/>",
  "gamepad": "<path d=\"M7 8h10a5 5 0 0 1 5 5c0 2.2-1.8 4-4 4-1.2 0-2.2-.5-3-1.4H9C8.2 16.5 7.2 17 6 17a4 4 0 0 1-4-4 5 5 0 0 1 5-5z\"/><path d=\"M7 11v4M5 13h4\"/><circle cx=\"16\" cy=\"11.5\" r=\".8\"/><circle cx=\"18.5\" cy=\"14\" r=\".8\"/>",
  "selfprint": "<path d=\"M7 8V3h10v5\"/><rect x=\"3\" y=\"8\" width=\"18\" height=\"8\" rx=\"2\"/><path d=\"M7 13h10v8H7zM9.5 17l2 2 3.5-3.5\"/>",
  "aibox": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M9 3v18M15 3v18M3 9h18M3 15h18\"/><path d=\"M6 6h.01M12 12h.01M18 18h.01\" stroke-width=\"2.6\"/>",
  "german": "<path d=\"M4 21V3\"/><path d=\"M6 4.5c4-1.5 8 1.5 12 0v3.5c-4 1.5-8-1.5-12 0z\"/><path d=\"M6 8c4-1.5 8 1.5 12 0v3.5c-4 1.5-8-1.5-12 0z\"/><path d=\"M6 11.5c4-1.5 8 1.5 12 0V15c-4 1.5-8-1.5-12 0z\"/>"
};
const icon = (name, cls) => !name ? ''
  : ICON_PATHS[name]
  ? `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`
  : `<img class="ico ${cls || ''}" src="assets/${name}.svg" alt="" aria-hidden="true" loading="lazy">`;
/* أيقونة AI BOX في الشريط العلوي لكل أقسام مَدار — علامة المشربية 3×3 */
const ABX_MARK = `<svg viewBox="0 0 56 56" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M0 0H56V56H0Z M4 4H16V16H4Z M22 4H34V16H22Z M40 4H52V16H40Z M4 22H16V34H4Z M22 22H34V34H22Z M40 22H52V34H40Z M4 40H16V52H4Z M22 40H34V52H22Z M40 40H52V52H40Z"/><rect x="4" y="4" width="12" height="12"/><rect x="22" y="22" width="12" height="12"/><rect x="40" y="40" width="12" height="12"/></svg>`;
const ABX_HEAD = `<a class="abx-head" href="/ai-box" aria-label="AI BOX مصر — قسم الذكاء الاصطناعي داخل مَدار" title="AI BOX مصر">${ABX_MARK}<span class="abx-head-label" dir="ltr">AI BOX</span></a>`;
const SUBJECT_ICON = {
  'اللغة العربية': 'arabic', 'اللغة الإنجليزية': 'english',
  'اللغة الفرنسية': 'french', 'اللغة الألمانية': 'german',
  'الرياضيات': 'math', 'العلوم': 'science',
  'الدراسات الاجتماعية': 'social', 'التربية الدينية': 'religion',
  'الحاسب الآلي': 'computer', 'الفيزياء': 'physics',
  'الكيمياء': 'chemistry', 'الأحياء': 'biology',
  'التاريخ': 'history', 'الجغرافيا': 'geography',
  'الفلسفة والمنطق': 'philosophy', 'اللغة الإيطالية': 'italian',
  'اللغة الإسبانية': 'spanish', 'العلوم المتكاملة': 'science',
  'الجيولوجيا وعلوم البيئة': 'geology', 'علم النفس والاجتماع': 'psychology',
  'التربية الوطنية': 'national', 'الإحصاء': 'statistics',
  'البرمجة والذكاء الاصطناعي': 'programming', 'التربية الفنية': 'art',
  'الحاسب الآلي وتكنولوجيا المعلومات': 'computer',
};
/* أيقونات المواد المصوّرة — ملف SVG مستقل لكل مادة في assets/subjects/
   مربوط بمعرّف ثابت، ومكوّنا SubjectIcon وSubjectCard قابلان لإعادة الاستخدام. */
const SUBJECT_ICON_ID = {
  'اللغة العربية': 'arabic', 'اللغة الإنجليزية': 'english',
  'اللغة الفرنسية': 'french', 'اللغة الألمانية': 'german',
  'اللغة الإيطالية': 'italian', 'اللغة الإسبانية': 'spanish',
  'الرياضيات': 'math', 'العلوم': 'science', 'الفيزياء': 'physics',
  'الكيمياء': 'chemistry', 'الأحياء': 'biology', 'التاريخ': 'history',
  'الجغرافيا': 'geography', 'الفلسفة والمنطق': 'philosophy',
  'علم النفس والاجتماع': 'psychology', 'التربية الدينية': 'religion',
  'التربية الفنية': 'art', 'الحاسب الآلي': 'computer',
  'الحاسب الآلي وتكنولوجيا المعلومات': 'computer',
  'البرمجة والذكاء الاصطناعي': 'programming', 'الإحصاء': 'statistics',
  'الدراسات الاجتماعية': 'social', 'التربية الوطنية': 'national',
  'العلوم المتكاملة': 'integrated-science',
  'الجيولوجيا وعلوم البيئة': 'geology',
  'تكنولوجيا المعلومات والاتصالات': 'ict', 'المهارات المهنية': 'professional-skills',
  'القيم واحترام الآخر': 'values', 'التربية البدنية والصحية': 'physical-health',
  'التربية الموسيقية': 'music', 'أنشطة التوكاتسو': 'tokkatsu',
};
const SUBJECT_DESC = {
  'اللغة العربية': 'نحو وأدب وتعبير', 'اللغة الإنجليزية': 'لغة ومحادثة وقواعد',
  'اللغة الفرنسية': 'الجنرال في اللغة الفرنسية', 'اللغة الألمانية': 'لغة وقواعد ومحادثة',
  'اللغة الإيطالية': 'لغة وقواعد ومحادثة', 'اللغة الإسبانية': 'لغة وقواعد ومحادثة',
  'الرياضيات': 'جبر وهندسة وتفكير', 'العلوم': 'اكتشاف وتجارب',
  'الفيزياء': 'قوانين وحركة وطاقة', 'الكيمياء': 'عناصر وتفاعلات',
  'الأحياء': 'حياة وخلايا وكائنات', 'التاريخ': 'حضارات وأحداث',
  'الجغرافيا': 'خرائط وأماكن وبيئة', 'الفلسفة والمنطق': 'تفكير وحجج ومنطق',
  'علم النفس والاجتماع': 'سلوك ومجتمع', 'التربية الدينية': 'قيم وسيرة وعبادة',
  'التربية الفنية': 'رسم ولون وإبداع', 'الحاسب الآلي': 'تقنية ومهارات رقمية',
  'البرمجة والذكاء الاصطناعي': 'كود وخوارزميات وذكاء',
  'الإحصاء': 'بيانات واحتمالات', 'الدراسات الاجتماعية': 'مجتمع وتاريخ وجغرافيا',
  'التربية الوطنية': 'مواطنة وانتماء', 'العلوم المتكاملة': 'علوم مترابطة وتطبيق',
  'الجيولوجيا وعلوم البيئة': 'أرض وصخور وبيئة',
  'تكنولوجيا المعلومات والاتصالات': 'مهارات رقمية وتطبيق',
  'المهارات المهنية': 'مهارات عملية وحياتية',
  'القيم واحترام الآخر': 'قيم وأخلاق وتعاون',
  'التربية البدنية والصحية': 'نشاط وصحة ولياقة',
  'التربية الموسيقية': 'إيقاع ولحن وتذوق',
  'أنشطة التوكاتسو': 'أنشطة جماعية وبناء شخصية',
};
const SubjectIcon = (name) => {
  const id = SUBJECT_ICON_ID[name];
  return id
    ? `<img class="subject-icon-img" src="assets/subjects/${id}.svg" width="64" height="64" alt="" aria-hidden="true" loading="lazy" decoding="async">`
    : icon(SUBJECT_ICON[name] || 'book', 'ico-subject');
};
/* تصنيفات «اكتشف عالمك الدراسي» — كل مادة في تصنيف واحد، والعدّادات
   تُحسب من المواد المعروضة فعليًا لا أرقام ثابتة. */
const SUBJECT_CATEGORIES = [
  { id: 'languages', label: 'اللغات', tint: '#E2F5F2', accent: '#008B8B',
    subjects: ['اللغة العربية', 'اللغة الإنجليزية', 'اللغة الفرنسية', 'اللغة الألمانية', 'اللغة الإيطالية', 'اللغة الإسبانية'] },
  { id: 'science', label: 'العلوم', tint: '#E6F4EA', accent: '#1E7D4F',
    subjects: ['العلوم', 'العلوم المتكاملة', 'الفيزياء', 'الكيمياء', 'الأحياء', 'الجيولوجيا وعلوم البيئة'] },
  { id: 'math-tech', label: 'الرياضيات والتكنولوجيا', tint: '#E8EEFB', accent: '#2F5FB3',
    subjects: ['الرياضيات', 'الإحصاء', 'الحاسب الآلي', 'تكنولوجيا المعلومات والاتصالات', 'البرمجة والذكاء الاصطناعي'] },
  { id: 'humanities', label: 'العلوم الإنسانية', tint: '#FBF0DC', accent: '#9A6B14',
    subjects: ['الدراسات الاجتماعية', 'التاريخ', 'الجغرافيا', 'الفلسفة والمنطق', 'علم النفس والاجتماع'] },
  { id: 'values-skills', label: 'التربية والمهارات', tint: '#FCE8F1', accent: '#B03A6B',
    subjects: ['التربية الدينية', 'التربية الوطنية', 'التربية الفنية', 'التربية البدنية والصحية', 'التربية الموسيقية', 'المهارات المهنية', 'القيم واحترام الآخر'] },
  { id: 'extra', label: 'المواد الإضافية', tint: '#EEF1F4', accent: '#4A6076',
    subjects: ['أنشطة التوكاتسو'] },
];
const subjectCategoryOf = (name) =>
  SUBJECT_CATEGORIES.find((c) => c.subjects.includes(name)) ||
  { id: 'extra', label: 'المواد الإضافية', tint: '#EEF1F4', accent: '#4A6076' };
const heartSVG = (filled) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5S3.5 15.6 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 6-8.5 10.9-8.5 10.9z"/></svg>`;
const SubjectCard = (x, opts) => {
  const cat = subjectCategoryOf(x.name);
  const fav = subjectFavs().includes(x.name);
  return `
    <div class="subject-card-wrap${opts && opts.compact ? ' is-compact' : ''}" role="listitem"
      style="--subj-tint:${cat.tint};--subj-accent:${cat.accent}">
      <button type="button" class="subject-btn subject-card" data-register-subject="${esc(x.name)}"
        title="افتح مادة: ${esc(x.name)}" aria-label="افتح مادة ${esc(x.name)} — ${esc(cat.label)}">
        <span class="subject-icon-wrap">${SubjectIcon(x.name)}</span>
        <span class="subject-card-name">${esc(x.name)}</span>
        ${SUBJECT_DESC[x.name] ? `<span class="subject-card-desc">${esc(SUBJECT_DESC[x.name])}</span>` : ''}
        ${opts && opts.badge ? `<span class="subject-card-badge">${esc(opts.badge)}</span>` : ''}
        <span class="subject-card-arrow" aria-hidden="true">←</span>
      </button>
      <button type="button" class="subject-fav${fav ? ' is-fav' : ''}" data-subject-fav="${esc(x.name)}"
        aria-pressed="${fav}" aria-label="${fav ? 'إزالة' : 'إضافة'} ${esc(x.name)} ${fav ? 'من' : 'إلى'} المفضلة"
        title="${fav ? 'إزالة من المفضلة' : 'أضف إلى المفضلة'}">${heartSVG(fav)}</button>
    </div>`;
};
/* مفضلة/أخيرة/أكثر استخدامًا: بيانات محلية حقيقية من جهاز المستخدم فقط،
   ولا تظهر أقسامها إلا عند وجود بيانات فعلية. */
const lsJSON = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; }
  catch (e) { return fallback; }
};
const lsSave = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} };
const subjectFavs = () => { const v = lsJSON('madar-subject-favs', []); return Array.isArray(v) ? v : []; };
const subjectRecent = () => { const v = lsJSON('madar-subject-recent', []); return Array.isArray(v) ? v : []; };
const subjectVisits = () => { const v = lsJSON('madar-subject-visits', {}); return v && typeof v === 'object' ? v : {}; };
function recordSubjectVisit(name) {
  if (!name) return;
  const recent = subjectRecent().filter((r) => r && r.name !== name);
  recent.unshift({ name, at: Date.now() });
  lsSave('madar-subject-recent', recent.slice(0, 12));
  const visits = subjectVisits();
  visits[name] = (visits[name] || 0) + 1;
  lsSave('madar-subject-visits', visits);
}
/* تسجيل الزيارة عند فتح أي مادة — على window في مرحلة الالتقاط حتى
   يسبق معالج صفحة المادة الذي يوقف انتشار الحدث. */
if (!window.__madarSubjectVisitBound) {
  window.__madarSubjectVisitBound = true;
  window.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('[data-register-subject]');
    if (btn) {
      recordSubjectVisit(btn.dataset.registerSubject);
      setTimeout(() => { if (typeof renderSubjectShelves === 'function') renderSubjectShelves(); }, 60);
    }
  }, true);
}
const NAV_ICON = {
  dashboard: 'home', requests: 'pending', branches: 'book',
  teachers: 'roles/teacher', students: 'roles/student', parents: 'roles/parent',
  groups: 'groups', 'my-groups': 'groups', manage: 'groups',
  attendance: 'attendance', 'my-attendance': 'attendance',
  finance: 'payments', 'my-subscriptions': 'payments',
  content: 'exams', 'my-content': 'book',
  'platform-subs': 'payments', library: 'book', 'my-platform': 'payments',
  notifications: 'bell', announcements: 'reports', children: 'roles/student', accounts: 'profile', files: 'book',
};
const attIconPath = (status) => ({ present: 'present', absent: 'absent', late: 'late', excused: 'excused' }[status] || 'pending');

/* ---------------- تنبيهات (توست) ---------------- */
function toast(message, type) {
  const root = $('#toast-root');
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  const msg = document.createElement('span');
  msg.textContent = message;
  const close = document.createElement('button');
  close.type = 'button'; close.className = 'toast-close';
  close.setAttribute('aria-label', 'إغلاق التنبيه'); close.textContent = '×';
  close.addEventListener('click', () => el.remove());
  el.append(msg, close);
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 250); }, 4600);
}
const toastOk = (m) => toast(m, 'success');
const toastErr = (m, err) => toast(m + (err && err.message ? ` (${err.message})` : ''), 'error');

/* ---------------- مودال عام ---------------- */
function closeModal() { $('#modal-root').innerHTML = ''; }
function openModal(title, bodyHTML, footHTML) {
  $('#modal-root').innerHTML = `
    <div class="modal-backdrop" data-close-backdrop>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head"><h3>${esc(title)}</h3>
          <button type="button" class="modal-close" data-close aria-label="إغلاق"></button></div>
        <div class="modal-body">${bodyHTML}</div>
        ${footHTML ? `<div class="modal-foot">${footHTML}</div>` : ''}
      </div>
    </div>`;
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));
  const bd = $('#modal-root [data-close-backdrop]');
  bd.addEventListener('mousedown', (e) => { if (e.target === bd) closeModal(); });
  const first = $('#modal-root input, #modal-root select, #modal-root textarea');
  if (first) setTimeout(() => first.focus(), 60);
}

/*
  نموذج مودال عام.
  fields: [{ name, label, type: text|tel|email|number|date|select|textarea|checkbox,
             required, value, placeholder, hint, options: [{value,label}], step }]
  onSubmit(values, formEl) — قد يكون async؛ إرجاع false يُبقي المودال مفتوحًا.
  extraHTML يُحقن بعد الحقول (لأزرار/حقول إضافية مخصصة).
*/
function openFormModal({ title, fields, submitLabel, onSubmit, extraHTML, onOpen }) {
  const fieldHTML = fields.map((f) => {
    const req = f.required ? ' <span class="req">*</span>' : '';
    const hint = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : '';
    let control = '';
    if (f.type === 'select') {
      const opts = (f.options || []).map((o) =>
        `<option value="${esc(o.value)}"${String(o.value) === String(f.value == null ? '' : f.value) ? ' selected' : ''}>${esc(o.label)}</option>`).join('');
      control = `<select name="${esc(f.name)}" ${f.required ? 'required' : ''}>${opts}</select>`;
    } else if (f.type === 'textarea') {
      control = `<textarea name="${esc(f.name)}" placeholder="${esc(f.placeholder || '')}" ${f.required ? 'required' : ''}>${esc(f.value || '')}</textarea>`;
    } else if (f.type === 'checkbox') {
      control = `<label style="display:flex;gap:.55rem;align-items:center;font-weight:600">
        <input type="checkbox" name="${esc(f.name)}" ${f.value ? 'checked' : ''}
          style="width:20px;height:20px;accent-color:var(--green)"> ${esc(f.checkboxLabel || f.label)}</label>`;
      return `<div class="field">${control}${hint}</div>`;
    } else {
      control = `<input type="${esc(f.type || 'text')}" name="${esc(f.name)}" value="${esc(f.value == null ? '' : f.value)}"
        placeholder="${esc(f.placeholder || '')}" ${f.step ? `step="${esc(f.step)}"` : ''}
        ${f.required ? 'required' : ''} autocomplete="off">`;
    }
    return `<div class="field"><label>${esc(f.label)}${req}</label>${control}${hint}</div>`;
  }).join('');

  openModal(title, `<form id="modal-form" novalidate>${fieldHTML}${extraHTML || ''}</form>`,
    `<button type="submit" form="modal-form" class="btn btn-gold" id="modal-submit">${esc(submitLabel || 'حفظ')}</button>
     <button type="button" class="btn btn-ghost" data-close>إلغاء</button>`);
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));

  const form = $('#modal-form');
  if (onOpen) onOpen(form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    fields.forEach((f) => {
      const el = form.elements[f.name];
      if (!el) return;
      if (f.type === 'checkbox') values[f.name] = el.checked;
      else if (f.type === 'number') values[f.name] = el.value === '' ? null : Number(el.value);
      else values[f.name] = el.value.trim ? el.value.trim() : el.value;
    });
    for (const f of fields) {
      if (f.required && f.type !== 'checkbox' && (values[f.name] === '' || values[f.name] == null)) {
        toastErr(`من فضلك املأ حقل: ${f.label}`);
        const el = form.elements[f.name];
        if (el) el.focus();
        return;
      }
    }
    const btn = $('#modal-submit');
    btn.disabled = true;
    btn.textContent = 'جارٍ الحفظ…';
    try {
      const keep = await onSubmit(values, form);
      if (keep !== false) closeModal();
    } catch (err) {
      toastErr('حدث خطأ أثناء الحفظ، حاول مرة أخرى', err);
    } finally {
      const b = $('#modal-submit');
      if (b) { b.disabled = false; b.textContent = submitLabel || 'حفظ'; }
    }
  });
}

function confirmModal(title, message, confirmLabel, onConfirm) {
  openModal(title, `<p>${esc(message)}</p>`,
    `<button type="button" class="btn btn-danger" id="confirm-yes">${esc(confirmLabel || 'تأكيد')}</button>
     <button type="button" class="btn btn-ghost" data-close>إلغاء</button>`);
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));
  $('#confirm-yes').addEventListener('click', async () => {
    try { await onConfirm(); closeModal(); }
    catch (err) { toastErr('تعذّر تنفيذ العملية', err); }
  });
}

/* ---------------- طبقة البيانات ---------------- */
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
async function deleteRow(table, id) {
  const { error } = await sb.from(table).delete().eq('id', id);
  if (error) throw error;
}

async function loadCoreData() {
  const [branches, subjects] = await Promise.all([
    q('branches', (x) => x.order('name_ar')),
    q('subjects', (x) => x.order('name_ar')),
  ]);
  state.branches = branches;
  state.subjects = subjects;
}
async function loadProfiles() {
  /* عمود email في profiles يأتي من supabase/accounts.sql؛ قبله نعرض
     الحسابات بالاسم والدور فقط والربط من القائمة يظل يعمل. */
  const probe = await sb.from('profiles').select('id,email').limit(1);
  state.accountsEmailReady = !probe.error;
  state.profiles = await q('profiles', (x) => x.order('created_at', { ascending: false }));
}
async function loadAdminData() {
  const [teachers, students, parents, groups, requests] = await Promise.all([
    q('teachers', (x) => x.order('full_name')),
    q('students', (x) => x.order('full_name')),
    q('parents', (x) => x.order('full_name')),
    q('groups', (x) => x.order('name')),
    q('registration_requests', (x) => x.order('created_at', { ascending: false })),
    loadProfiles(),
  ]);
  Object.assign(state, { teachers, students, parents, groups, requests });
}

/* خرائط مساعدة للعرض */
const branchName = (id) => (state.branches.find((b) => b.id === id) || {}).name_ar || '—';
const subjectName = (id) => (state.subjects.find((s) => s.id === id) || {}).name_ar || '—';
const subjectBranchId = (id) => (state.subjects.find((s) => s.id === id) || {}).branch_id || '';
const teacherName = (id) => (state.teachers.find((t) => t.id === id) || {}).full_name || '—';
const studentName = (id) => (state.students.find((s) => s.id === id) || {}).full_name || '—';
const groupName = (id) => (state.groups.find((g) => g.id === id) || {}).name || '—';

/* ---------- اشتراكات المجموعات المالية ---------- */
/* الأعمدة الجديدة تأتي من supabase/group-subscriptions.sql؛ قبل تشغيله
   تظهر رسالة تركيب واضحة بدل أخطاء، ولا تُرسل الحقول الجديدة للقاعدة. */
const financeSchemaReady = () => state.financeReady === true ||
  state.groups.some((g) => 'monthly_fee' in g);
async function probeFinanceSchema() {
  if (state.financeReady !== null) return state.financeReady;
  if (financeSchemaReady()) { state.financeReady = true; return true; }
  const [g, sub] = await Promise.all([
    sb.from('groups').select('id,monthly_fee,fee_due_day').limit(1),
    sb.from('subscriptions').select('id,group_id,due_date').limit(1),
  ]);
  state.financeReady = !g.error && !sub.error;
  return state.financeReady;
}
const subRest = (s) => Math.max(0, Number(s.amount || 0) - Number(s.paid_amount || 0));
const subIsOverdue = (s) => subRest(s) > 0 && s.due_date &&
  String(s.due_date).slice(0, 10) < todayISO();
function subStatusInfo(s) {
  const rest = subRest(s);
  if (rest <= 0) return { key: 'paid', label: 'مدفوع ', cls: 'green' };
  if (subIsOverdue(s)) return { key: 'overdue', label: 'متأخر', cls: 'danger' };
  if (Number(s.paid_amount || 0) > 0) return { key: 'partially_paid', label: 'مدفوع جزئيًا', cls: 'warn' };
  return { key: 'unpaid', label: 'غير مدفوع', cls: 'danger' };
}
const groupFeeLabel = (g) => (g && g.monthly_fee != null
  ? `الاشتراك الشهري: ${fmtMoney(g.monthly_fee)}`
  : 'سعر الاشتراك الشهري غير محدد بعد');
const financeSummary = (subs) => ({
  due: subs.reduce((a, s) => a + Number(s.amount || 0), 0),
  collected: subs.reduce((a, s) => a + Number(s.paid_amount || 0), 0),
  rest: subs.reduce((a, s) => a + subRest(s), 0),
  overdue: subs.filter(subIsOverdue),
  overdueSum: subs.filter(subIsOverdue).reduce((a, s) => a + subRest(s), 0),
});
function openGroupFinance(groupId) {
  state.financeGroupId = groupId || '';
  state.financeTab = 'groups';
  go('finance');
}
const financeSetupHTML = () => emptyState('اشتراكات المجموعات تحتاج خطوة تركيب واحدة',
  'شغّل ملف supabase/group-subscriptions.sql مرة واحدة في Supabase SQL Editor، ثم حدّث الصفحة — بعدها يظهر سعر كل مجموعة واشتراكات طلابها وكشف المتأخرات هنا. الاشتراكات القديمة غير المرتبطة بمجموعة تظل كما هي في تبويب «كل الاشتراكات».');
const branchOptions = (withAll) => [
  ...(withAll ? [{ value: '', label: 'كل الفروع' }] : [{ value: '', label: '— اختر الفرع —' }]),
  ...state.branches.map((b) => ({ value: b.id, label: b.name_ar })),
];
const subjectOptions = () => [
  { value: '', label: '— اختر المادة —' },
  ...state.subjects.map((s) => ({ value: s.id,
    label: `${s.name_ar}${s.stage_label ? ' — ' + s.stage_label : ''} (${branchName(s.branch_id)})` })),
];

const emptyState = (title, sub, actionHTML) => `
  <div class="empty"><span class="empty-icon"></span><b>${esc(title)}</b>
  <span>${esc(sub || '')}</span>${actionHTML ? `<div class="mt">${actionHTML}</div>` : ''}</div>`;
const loadingHTML = (text) => `
  <div class="loading-box"><div class="spinner dark"></div><span>${esc(text || 'جارٍ التحميل…')}</span></div>`;
/* هيكل مؤقت بنفس أبعاد بطاقات المواد: يمنع وميض نص التحميل
   ويحجز مكان الشبكة حتى تصل المواد الـ24. */
const subjectSkeletonHTML = () => `
  <div class="subject-row subject-skeleton" role="status" aria-label="جارٍ تحميل المواد">
    <span class="sr-only">جارٍ تحميل المواد…</span>
    ${Array.from({ length: 12 }, () => `
      <div class="subject-skeleton-card" aria-hidden="true">
        <span class="skeleton-icon"></span><span class="skeleton-line"></span>
      </div>`).join('')}
  </div>`;

/* ============================================================
   الصفحة العامة: تعريف بمَدار + الفروع + طلب تسجيل + دخول
   ============================================================ */
function setupNoticeHTML() {
  if (CONFIGURED) return '';
  return `
  <div class="setup-notice" role="alert">
    <strong>مَدار قيد الإعداد:</strong>
    لم يتم ربط قاعدة البيانات بعد. افتح ملف <code>config.js</code> واستبدل
    <code>REPLACE_WITH_PUBLISHABLE_KEY</code> بالمفتاح العام (publishable key)
    من لوحة Supabase ← Project Settings ← API Keys، ثم أعد تحميل الصفحة.
    حتى يتم ذلك لن تعمل نماذج التسجيل وتسجيل الدخول.
  </div>`;
}

/* شريط المزايا في الواجهة: كل زر يفتح قسمه الحقيقي.
   «المواد» قسم عام، والباقي أقسام داخل اللوحات حسب الدور —
   الزائر يُوجَّه لتسجيل الدخول/إنشاء حساب وتُحفظ وجهته ليصل
   إليها مباشرة بعد الدخول (لا أزرار ميتة). */
const FEATURE_LABEL = {
  subjects: 'جميع المواد الدراسية', attendance: 'الحضور والغياب',
  groups: 'المواعيد والمجموعات', subscriptions: 'الاشتراكات',
  exams: 'الامتحانات والواجبات', reports: 'تقارير فورية لولي الأمر',
};
/* وجهة كل ميزة لكل دور (أقسام موجودة فعليًا في اللوحات) */
const FEATURE_VIEW = {
  attendance:    { admin: 'attendance', teacher: 'attendance', student: 'my-attendance', parent: 'children' },
  groups:        { admin: 'groups',     teacher: 'groups',     student: 'my-groups',     parent: 'children' },
  subscriptions: { admin: 'finance',    teacher: 'finance',    student: 'my-subscriptions', parent: 'children' },
  exams:         { admin: 'content',    teacher: 'content',    student: 'my-content',    parent: 'children' },
  reports:       { admin: 'parents',    teacher: 'dashboard',  student: 'my-attendance', parent: 'notifications' },
};
const PENDING_FEATURE_KEY = 'al-manssa-pending-feature';
function setPendingFeature(feature) {
  try { sessionStorage.setItem(PENDING_FEATURE_KEY, feature); } catch (err) {}
}
function takePendingFeature() {
  try {
    const f = sessionStorage.getItem(PENDING_FEATURE_KEY);
    sessionStorage.removeItem(PENDING_FEATURE_KEY);
    return f && FEATURE_VIEW[f] ? f : '';
  } catch (err) { return ''; }
}
/* تطبيق وجهة محفوظة بعد دخول ناجح: يضبط القسم والتبويب الفرعي */
function applyPendingFeature(role) {
  const feature = takePendingFeature();
  if (!feature) return false;
  const view = (FEATURE_VIEW[feature] || {})[role] || 'dashboard';
  if (feature === 'subscriptions' && (role === 'admin' || role === 'teacher')) state.financeTab = 'groups';
  if (feature === 'exams' && (role === 'admin' || role === 'teacher')) state.contentTab = 'exams';
  state.view = view;
  return true;
}

/* زر الرجوع للوحة من الصفحة العامة لمن جلساته ما تزال مسجلة */
const panelReturnLabel = () => !state.profile ? ''
  : state.profile.role === 'admin' ? 'لوحة الإدارة'
  : state.profile.role === 'teacher' ? 'لوحتي' : 'لوحتي';
const panelReturnBtn = (cls) => state.profile
  ? `<button type="button" class="btn btn-outline ${cls}" data-return-panel>${panelReturnLabel()}</button>` : '';

/* روابط الأقسام المباشرة (#register/#branches/#howto/#faq/#auth):
   المتصفح يحاول القفز للقسم قبل أن يرسم التطبيق الصفحة أصلًا،
   فيبقى الزائر في الأعلى وكأن الرابط لا يعمل. لذا نمرّر للقسم
   بأنفسنا بعد الرسم، ونعيد التمرير بعد تحميل المواد (يتغير طول
   الصفحة) ما لم يكن الزائر قد بدأ التفاعل بنفسه. */
const HASH_SECTIONS = ['branches', 'register', 'auth', 'howto', 'faq', 'privacy', 'knowledge', 'knowledge-fields', 'knowledge-content', 'podcast', 'features', 'contact', 'ecosystem'];
let userInteracted = false;
['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((ev) =>
  window.addEventListener(ev, () => { userInteracted = true; }, { passive: true, once: true }));
function scrollToHashSection(behavior) {
  const id = location.hash.replace('#', '');
  if (!HASH_SECTIONS.includes(id)) return false;
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: behavior || 'auto', block: 'start' });
  return true;
}

/* ===== المكتبة العامة — مركز المعلومات: مجالات مخططة ومحتوى حقيقي فقط =====
   لا تصنيفات معتمدة ولا مقالات منشورة في النظام بعد، لذا تظهر
   المجالات بوصفها «قريبًا» بلا روابط، وتظهر حالة فارغة أمينة.
   عند اعتماد التصنيفات ونشر المقالات تُملأ KNOWLEDGE_ARTICLES
   من مصدر المحتوى الفعلي؛ البنية أدناه تعرض الأحدث أولًا. */
const KNOWLEDGE_FIELDS = [
  { icon: 'history', title: 'التاريخ', text: '🔵⭐ التاريخ كما يجب أن يكون: 12 محطة حكايات و34 طبقة زمن وخريطة 20 موقعًا ومواجهة 13 خرافة — بالمصادر.', href: '/history', live: true },
  { icon: 'science', title: 'العلوم', text: 'أفكار وتجارب توسّع فهمك للعالم من حولك.' },
  { icon: 'computer', title: 'التقنية والابتكار', text: 'أدوات واتجاهات تصنع مستقبل التعلم والعمل.' },
  { icon: 'book', title: 'الكتب والمطالعة', text: 'كتب وملخصات وترشيحات قراءة لكل الأعمار.' },
  { icon: 'philosophy', title: 'الحياة والمهارات', text: 'عادات ومهارات عملية للتفكير والإبداع والنمو.' },
  { icon: 'groups', title: 'المجتمع والأسرة', text: 'موضوعات حياتية تهم كل بيت وكل شخص.' },
];
const KNOWLEDGE_ARTICLES = [];
const knowledgeFieldCards = () => KNOWLEDGE_FIELDS.map((field) => field.live ? `
        <a class="knowledge-field-card knowledge-field-live" href="${esc(field.href)}" aria-label="${esc(field.title)} — متاح الآن: التاريخ كما يجب أن يكون">
          <span class="knowledge-field-icon">${icon(field.icon, 'ico-md')}</span>
          <span class="knowledge-live">متاح الآن 🔵⭐</span>
          <h4>${esc(field.title)}</h4>
          <p>${esc(field.text)}</p>
          <span class="knowledge-field-state knowledge-field-go">ادخل قسم التاريخ ←</span>
        </a>` : `
        <article class="knowledge-field-card" aria-label="${esc(field.title)} — قريبًا">
          <span class="knowledge-field-icon">${icon(field.icon, 'ico-md')}</span>
          <span class="knowledge-soon">قريبًا</span>
          <h4>${esc(field.title)}</h4>
          <p>${esc(field.text)}</p>
          <span class="knowledge-field-state">المجال قيد الإعداد</span>
        </article>`).join('');
const knowledgeArticleCards = () => {
  const articles = KNOWLEDGE_ARTICLES
    .filter((article) => article && article.title && article.url)
    .slice()
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  if (!articles.length) return `
        <div class="knowledge-empty knowledge-empty-v2" role="status">
          <div class="knowledge-empty-art" aria-hidden="true">
            <span class="knowledge-empty-orbit"></span>
            <span class="knowledge-empty-book">${icon('book', 'ico-md')}</span>
            <i></i><i></i><i></i>
          </div>
          <div class="knowledge-empty-copy">
            <span class="knowledge-empty-status">لا توجد مقالات منشورة بعد</span>
            <h4>نُحضّر لك المكتبة العامة</h4>
            <p>نعمل على إعداد وترتيب محتوى عام مختار بعناية — علوم وكتب وأقسام حياة — ليكون مرجعك في مدار 101.</p>
          </div>
          <a class="btn home-btn-teal knowledge-empty-btn" href="#branches">تصفح المواد الدراسية الآن <span aria-hidden="true">←</span></a>
        </div>`;
  return `<div class="knowledge-articles">${articles.map((article) => {
    const date = article.publishedAt ? new Date(article.publishedAt) : null;
    const dateLabel = date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
      : '';
    return `
        <article class="knowledge-article-card">
          ${article.image ? `<img src="${esc(article.image)}" alt="" loading="lazy" />` : ''}
          <div class="knowledge-article-body">
            <div class="knowledge-article-meta">
              ${article.category ? `<span>${esc(article.category)}</span>` : ''}
              ${dateLabel ? `<time datetime="${esc(article.publishedAt)}">${esc(dateLabel)}</time>` : ''}
            </div>
            <h4>${esc(article.title)}</h4>
            ${article.excerpt ? `<p>${esc(article.excerpt)}</p>` : ''}
            <a href="${esc(article.url)}">قراءة المزيد <span aria-hidden="true">←</span></a>
          </div>
        </article>`;
  }).join('')}</div>`;
};
const KNOWLEDGE_VISUAL = `
        <figure class="knowledge-gateway">
          <img class="knowledge-gateway-img" src="assets/knowledge-gateway.webp" width="1200" height="900"
               alt="بوابة إلى عالم المعرفة — كتاب مفتوح تنبثق منه الكرة الأرضية وعناصر العلوم والتاريخ والتقنية"
               loading="lazy" decoding="async" />
        </figure>`;


/* ===== مَدار بودكاست — منتج صوتي مستقل داخل منظومة مَدار =====
   لا حلقات أو برامج حقيقية منشورة بعد، لذا تظهر حالات فارغة أمينة
   بلا مشغّل وهمي. عند تشغيل supabase/podcast.sql ونشر أول حلقة
   تُربط القوائم بجدولي podcast_programs/podcast_episodes. */
function renderPodcastPage() {
  const app = $('#app');
  document.title = 'مَدار بودكاست | MADAR PODCAST — المعرفة لا تُقرأ فقط... بل تُسمع';
  app.innerHTML = `
  <div class="podcast-page">
    <header class="podcast-header">
      <a class="podcast-brand" href="/podcast" aria-label="مَدار بودكاست — الرئيسية">
        <img src="assets/logo/madar-podcast-icon.svg?v=brand-20261217" alt="" />
        <span><b>مَدار بودكاست</b><small dir="ltr">MADAR PODCAST</small></span>
      </a>
      <nav class="podcast-nav" aria-label="روابط مَدار بودكاست">
        <a href="/podcast" aria-current="page">الرئيسية</a>
        <a href="#podcast-programs">البرامج</a>
        <a href="#podcast-episodes">أحدث الحلقات</a>
        <a href="#podcast-categories">التصنيفات</a>
      </nav>
      ${ABX_HEAD}
      <a class="btn podcast-back" href="#top" data-podcast-back>العودة إلى مَدار</a>
    </header>
    <main>
      <section class="podcast-hero">
        <div class="podcast-hero-copy">
          <span class="podcast-kicker">جزء من منظومة مَدار</span>
          <h1>المعرفة لا تُقرأ فقط... بل تُسمع.</h1>
          <p>اكتشف عوالم من الأفكار والخبرات والحكايات عبر برامج صوتية تثري معرفتك وترافق يومك.</p>
          <div class="podcast-actions">
            <a class="btn podcast-btn" href="#podcast-programs">استكشف البرامج</a>
            <a class="btn podcast-btn-ghost" href="#podcast-episodes">أحدث الحلقات</a>
          </div>
          <form class="podcast-search" id="podcast-search" role="search">
            <label for="podcast-q">ابحث في البرامج والحلقات</label>
            <div><input id="podcast-q" type="search" placeholder="عنوان حلقة، برنامج، مقدم، تصنيف..." autocomplete="off" />
            <button class="btn podcast-btn" type="submit">بحث</button></div>
            <p class="podcast-search-result" id="podcast-search-result" role="status"></p>
          </form>
        </div>
        <div class="podcast-hero-visual">
          <img src="assets/podcast-mic.jpg" alt="ميكروفون وسماعات في استوديو مَدار بودكاست" />
          <div class="podcast-wave" aria-hidden="true">${'<span></span>'.repeat(28)}</div>
        </div>
      </section>
      <section class="podcast-section" id="podcast-episodes">
        <div class="podcast-section-head"><h2>الحلقة المميزة وأحدث الحلقات</h2>
        <p>ستظهر هنا الحلقات المنشورة فعليًا بغلافها ومدتها وتاريخها وزر تشغيلها.</p></div>
        <div class="podcast-empty" role="status">
          <img src="assets/logo/madar-podcast-icon.svg?v=brand-20261217" alt="" />
          <h3>لا توجد حلقات منشورة بعد</h3>
          <p>مكتبة مَدار الصوتية قيد الإعداد. لن نعرض حلقات أو مشغّلًا تجريبيًا؛ عند نشر أول حلقة ستجدها هنا للاستماع مباشرة.</p>
          <a class="btn podcast-btn" href="#branches" data-podcast-back>تصفح مواد مَدار التعليمية</a>
        </div>
      </section>
      <section class="podcast-section podcast-section-light" id="podcast-programs">
        <div class="podcast-section-head"><h2>البرامج والسلاسل</h2>
        <p>برامج مستقلة بحلقات مرتبة ومواسم واضحة عند توفرها.</p></div>
        <div class="podcast-empty podcast-empty-light" role="status">
          <h3>لا توجد برامج منشورة بعد — قريبًا</h3>
          <p>أول برامج مَدار بودكاست ستظهر هنا بأغلفتها ووصفها وعدد حلقاتها الحقيقي.</p>
          <a class="btn podcast-btn" href="/signup">سجّل اهتمامك بإنشاء حساب</a>
        </div>
      </section>
      <section class="podcast-section" id="podcast-categories">
        <div class="podcast-section-head"><h2>التصنيفات</h2>
        <p>تظهر التصنيفات هنا فقط عندما تحتوي برامج أو حلقات منشورة، حتى لا نعرض تصنيفًا فارغًا.</p></div>
        <div class="podcast-empty" role="status"><h3>لا تصنيفات منشورة بعد</h3>
        <p>التعليم، الثقافة، العلوم، اللغة، التاريخ، الأسرة والحوارات — مساحات مخططة للمكتبة الصوتية عند إطلاق أول محتوى.</p></div>
      </section>
      <section class="podcast-cta">
        <h2>امنح أفكارك وقتًا للاستماع.</h2>
        <p>مَدار بودكاست — أفكار تستحق أن تُسمع، ضمن منظومة مَدار: تعليم. معرفة. إلهام.</p>
        <a class="btn podcast-btn" href="#top" data-podcast-back>اكتشف منظومة مَدار</a>
      </section>
    </main>
    <footer class="podcast-footer">
      <img src="assets/logo/madar-podcast-icon.svg?v=brand-20261217" alt="" />
      <span>مَدار بودكاست | MADAR PODCAST — جزء من منظومة مَدار</span>
      <a href="#privacy" data-podcast-back>سياسة الخصوصية</a>
      <a href="#top" data-podcast-back>العودة إلى مَدار</a>
    </footer>
  </div>`;
  window.scrollTo({ top: 0 });
  $$('[data-podcast-back]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const target = a.getAttribute('href') || '#top';
    history.pushState(null, '', target === '#top' ? '/' : '/' + target);
    renderPublic({ keepSession: !!state.profile });
  }));
  const form = $('#podcast-search');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = ($('#podcast-q').value || '').trim();
    $('#podcast-search-result').textContent = q
      ? `لا نتائج عن «${q}» بعد — لم تُنشر برامج أو حلقات في مَدار بودكاست حتى الآن.`
      : 'اكتب كلمة للبحث في البرامج والحلقات.';
  });
  if (!window.__madarPodcastHash) {
    window.__madarPodcastHash = true;
    window.addEventListener('hashchange', () => {
      if (location.hash === '#podcast-home') location.replace('/podcast');
      else if (document.querySelector('.podcast-page') &&
               !/^#podcast-(programs|episodes|categories)$/.test(location.hash)) {
        renderPublic({ keepSession: !!state.profile });
      }
    });
  }
}

async function renderPublic(opts) {
  if (location.hash === '#podcast-home') { location.replace('/podcast'); return; }
  /* العودة لمَدار من اللوحة: نبقي الجلسة والملف كما هما بلا خروج.
     أي عرض عام آخر (خروج/فشل دخول) يمسح الجلسة من الحالة كالمعتاد. */
  if (!opts || !opts.keepSession) {
    state.user = null;
    state.profile = null;
    state.publicBrowse = false;
  }
  const app = $('#app');
  app.innerHTML = `
  <div class="madar-stickybar" id="top">
  <header class="home-header" id="home-header">
    <a class="brand" href="#top" id="brand-home" aria-label="مدار | MADAR101 — الرئيسية"><span class="brand-lockup"><img class="brand-logo-official brand-lockup-v2" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101" /></span></a>
    <div class="head-menu-wrap">
      <button type="button" class="btn btn-outline btn-sm head-menu-toggle" id="head-menu-toggle" aria-label="فتح قائمة مَدار" aria-expanded="false" aria-controls="head-menu">
        <span class="hamburger" aria-hidden="true"><span></span><span></span><span></span></span><span class="head-menu-label">المزيد</span>
      </button>
      <div class="head-menu-backdrop" id="head-menu-backdrop" hidden></div>
      <nav class="head-menu" id="head-menu" aria-label="روابط مَدار">
        <div class="hm-drawer-head"><strong>قائمة مَدار</strong><button type="button" class="hm-close" id="head-menu-close" aria-label="إغلاق القائمة">✕</button></div>
        ${state.profile ? '' : '<a class="hm-login" href="/login">' + icon('login','ico-sm') + '<span>دخول / تسجيل</span></a><p class="hm-login-note">سجّل الدخول أو أنشئ حسابًا للوصول إلى حسابك</p>'}
        <a class="hm-row" href="#top" style="--p:#EAF2F8;--c:#0174E9"><span class="hm-ic">${icon('home','ico-sm')}</span><span class="hm-label">الرئيسية</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <details class="hm-stages">
          <summary class="hm-row hm-stages-sum" style="--p:#E4F2F0;--c:#087F83"><span class="hm-ic">${icon('exams','ico-sm')}</span><span class="hm-label">مدار التعليم</span><span class="hm-arrow hm-stages-chev" aria-hidden="true">‹</span></summary>
          <div class="hm-stages-list">
            ${ACADEMIC_STAGES.map((st) => `<a class="hm-stage-row" href="#stages"><span>${esc(st.label)}</span><small>${st.grades.length} صفوف · ${st.subjects.length} مادة</small></a>`).join('')}
            <a class="hm-stage-row hm-stage-all" href="#branches"><span>المواد والمجموعات</span><small>30 مادة · 3 مراحل</small></a>
            <a class="hm-stage-row" href="#register"><span>اشتراك طالب / ولي أمر / معلم</span><small>طلب تسجيل</small></a>
            <a class="hm-stage-row" href="/login"><span>دخول المشتركين</span><small>حسابك ولوحتك</small></a>
            <a class="hm-stage-row" href="/control"><span>لوحة المعلم والإدارة</span><small>مجموعاتك وطلابك</small></a>
            <a class="hm-stage-row" href="/pricing"><span>الاشتراكات والأسعار</span><small>باقات المعلم والطالب</small></a>
          </div>
        </details>
        <a class="hm-row" href="#knowledge" style="--p:#FBF3DC;--c:#B8860B"><span class="hm-ic">${icon('philosophy','ico-sm')}</span><span class="hm-label">المكتبة العامة</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="/history" style="--p:#E3EEFA;--c:#17456B"><span class="hm-ic">${icon('history','ico-sm')}</span><span class="hm-label">🔵⭐ التاريخ كما يجب أن يكون<small style="display:block;font-weight:600;opacity:.75">المكتبة العامة ← التاريخ</small></span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="/maz-library" style="--p:#FFF3C4;--c:#9A7B00"><span class="hm-ic">${icon('cart','ico-sm')}</span><span class="hm-label">مكتبة ماز</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="/siraj" style="--p:#F9E8EC;--c:#A63A50"><span class="hm-ic">${icon('lantern','ico-sm')}</span><span class="hm-label">سِراج</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="/ai-box" style="--p:#FBF3D9;--c:#5B3B2A"><span class="hm-ic">${icon('aibox','ico-sm')}</span><span class="hm-label">AI BOX مصر</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="/podcast" style="--p:#F0EAF9;--c:#7C4DBE"><span class="hm-ic">${icon('mic','ico-sm')}</span><span class="hm-label">مَدار بودكاست</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="https://lemonstore2026-maker.github.io/lemon-delivery/" style="--p:#EEF7D6;--c:#3F6212"><span class="hm-ic hm-lemon-ic"><svg class="lemon-mark" viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#C8F169"/><circle cx="32" cy="32" r="21" fill="#F7F5E9"/><path d="M32 32 32 13M32 32 48 22M32 32 48 42M32 32 32 51M32 32 16 42M32 32 16 22" stroke="#4D9B69" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#F4C94E"/><path d="M40 6c4-3 9-3 13 0-2 4-6 6-11 5" fill="#4D9B69"/></svg></span><span class="hm-label">ليمون دليفري</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="https://lemonstore2026-maker.github.io/lemon-platform/" style="--p:#EEF7D6;--c:#3F6212"><span class="hm-ic">${icon('cart','ico-sm')}</span><span class="hm-label">منصة ليمون للعملاء</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row hm-row-studio" href="https://maz-studio-nine.vercel.app" style="--p:#111111;--c:#FFFFFF"><span class="hm-ic hm-studio-ic">${icon('art','ico-sm')}</span><span class="hm-label">MAZ studio</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="#register" style="--p:#E6F4EE;--c:#0E7C61"><span class="hm-ic">${icon('profile','ico-sm')}</span><span class="hm-label">طلب تسجيل</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="/pricing" style="--p:#EAF2F8;--c:#0174E9"><span class="hm-ic">${icon('payments','ico-sm')}</span><span class="hm-label">الاشتراكات والأسعار</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="#library" style="--p:#E4F2F0;--c:#087F83"><span class="hm-ic">${icon('arabic','ico-sm')}</span><span class="hm-label">مكتبة المادة العلمية</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="#howto" style="--p:#EEF1F4;--c:#475569"><span class="hm-ic">${icon('help','ico-sm')}</span><span class="hm-label">طريقة الاستخدام</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="#faq" style="--p:#FDECEA;--c:#C2410C"><span class="hm-ic">${icon('chat','ico-sm')}</span><span class="hm-label">الأسئلة الشائعة</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        <a class="hm-row" href="#contact" style="--p:#E6F4EE;--c:#0E7C61"><span class="hm-ic">${icon('chat','ico-sm')}</span><span class="hm-label">تواصل معنا</span><span class="hm-arrow" aria-hidden="true">‹</span></a>
        ${state.profile && ['admin','teacher'].includes(state.profile.role) ? '<a class="hm-row" href="/control" style="--p:#EEF1F4;--c:#142B3A"><span class="hm-ic">' + icon('settings','ico-sm') + '</span><span class="hm-label">مَدار إدارة | MADAR ADMIN</span><span class="hm-arrow" aria-hidden="true">‹</span></a>' : ''}
        <button type="button" class="hm-row head-menu-install" data-pwa-install style="--p:#EAF2F8;--c:#0174E9"><span class="hm-ic">${icon('install','ico-sm')}</span><span class="hm-label">ثبّت تطبيق مَدار</span><span class="hm-arrow" aria-hidden="true">‹</span></button>
        <a class="hm-join" href="#register">طلب الانضمام إلى مَدار</a>
        ${state.profile ? '<button type="button" class="hm-row" data-public-logout style="--p:#FDECEA;--c:#C0392B"><span class="hm-ic">' + icon('logout','ico-sm') + '</span><span class="hm-label">تسجيل الخروج</span><span class="hm-arrow" aria-hidden="true">‹</span></button>' : ''}
      </nav>
    </div>
    <nav class="home-nav hv3-nav" aria-label="روابط مَدار الرئيسية">
      <a class="nav-link is-active" href="#top" aria-current="page">${icon('home','ico-sm')}<span>الرئيسية</span></a>
      <span class="nav-stages">
        <button type="button" class="nav-stages-btn" aria-haspopup="true" aria-expanded="false" aria-controls="stages-mega">${icon('exams','ico-sm')}<span>مدار التعليم</span><svg class="hv3-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <span class="stages-mega" id="stages-mega" role="menu" aria-label="مدار التعليم — المراحل والمواد والمجموعات">
          <span class="stages-mega-head"><b>مدار التعليم</b><small>نظام التعليم كله: دخول واشتراك ومجموعات — للطالب وولي الأمر والمعلم</small></span>
          <span class="stages-mega-grid">
            ${ACADEMIC_STAGES.map((st, i) => `<span class="stage-mega-card" style="--sc:${['#12AFA5','#087F83','#C99A3C'][i]}">
              <span class="stage-mega-ic">${icon(['book','groups','exams'][i],'ico-md')}</span>
              <b>${esc(st.label)}</b>
              <small>${esc(st.grades[0].replace('الصف ',''))} ← ${esc(st.grades[st.grades.length-1].replace('الصف ',''))} · ${st.subjects.length} مادة</small>
              <span class="stage-mega-links"><a role="menuitem" href="#stages">استكشف المرحلة</a><a role="menuitem" href="#register" data-stage-register="${esc(st.label)}">سجّل فيها</a></span>
            </span>`).join('')}
          </span>
          <a class="stages-mega-all" role="menuitem" href="#branches">المواد والمجموعات — 30 مادة لثلاث مراحل <span aria-hidden="true">←</span></a>
          <span class="stages-mega-sys"><a role="menuitem" href="/login">دخول المشتركين</a><a role="menuitem" href="#register">اشتراك جديد</a><a role="menuitem" href="/control">لوحة المعلم</a><a role="menuitem" href="/pricing">الاشتراكات</a></span>
        </span>
      </span>
      <a class="nav-link" href="#knowledge">${icon('philosophy','ico-sm')}<span>المكتبة العامة</span></a>
      <span class="hv3-drop">
        <button type="button" class="hv3-drop-btn" aria-haspopup="true" aria-expanded="false">${icon('groups','ico-sm')}<span>خدمات المنظومة</span> <svg class="hv3-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <span class="hv3-drop-menu" role="menu">
          <a role="menuitem" class="hv3-mi hv3-mi-knowledge" href="#knowledge"><span class="hv3-mi-ic">${icon('philosophy','ico-sm')}</span><span>المكتبة العامة<small>مركز معلوماتك — علوم وكتب وكل أقسام الحياة</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-history" href="/history"><span class="hv3-mi-ic">${icon('history','ico-sm')}</span><span>🔵⭐ التاريخ كما يجب أن يكون<small>المكتبة العامة ← التاريخ — حكايات وخط زمن وخريطة بالمصادر</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-podcast" href="/podcast"><span class="hv3-mi-ic hv3-mi-logo"><img src="assets/logo/madar-podcast-icon.svg" alt="" aria-hidden="true" loading="lazy"></span><span>مَدار بودكاست<small>المعرفة تُسمع أيضًا</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-pricing" href="/pricing"><span class="hv3-mi-ic">${icon('payments','ico-sm')}</span><span>الاشتراكات والأسعار<small>باقات المعلم والطالب</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-aibox" href="/ai-box"><span class="hv3-mi-ic hv3-mi-mark">${ABX_MARK}</span><span>AI BOX مصر<small>AI BOX — ${AIBOX_TOOLS_COUNT} أداة مجانية في المتصفح</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-maz" href="/maz-library"><span class="hv3-mi-ic hv3-mi-logo"><img src="assets/logo/maz-mark-color.svg?v=maz-brand-20261218" alt="" aria-hidden="true" loading="lazy"></span><span>مكتبة ماز<small>قسم منفصل — احتياجات الطالب لباب البيت</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-siraj" href="/siraj"><span class="hv3-mi-ic">${icon('lantern','ico-sm')}</span><span>سِراج<small>السنة والسيرة ومواقيت الصلاة</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-lemon" href="https://lemonstore2026-maker.github.io/lemon-delivery/"><span class="hv3-mi-ic hv3-mi-lemon-ic"><svg class="lemon-mark" viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#C8F169"/><circle cx="32" cy="32" r="21" fill="#F7F5E9"/><path d="M32 32 32 13M32 32 48 22M32 32 48 42M32 32 32 51M32 32 16 42M32 32 16 22" stroke="#4D9B69" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#F4C94E"/><path d="M40 6c4-3 9-3 13 0-2 4-6 6-11 5" fill="#4D9B69"/></svg></span><span>ليمون دليفري<small>طلباتك توصلك لباب البيت</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-lemon" href="https://lemonstore2026-maker.github.io/lemon-platform/"><span class="hv3-mi-ic">${icon('cart','ico-sm')}</span><span>منصة ليمون<small>للعملاء — اطلب احتياجاتك</small></span></a>
          <a role="menuitem" class="hv3-mi hv3-mi-studio" href="https://maz-studio-nine.vercel.app"><span class="hv3-mi-ic hv3-mi-studio-ic">${icon('art','ico-sm')}</span><span>MAZ studio<small>خدمات إبداعية وسوق رقمي</small></span></a>
        </span>
      </span>
      <a class="nav-link" href="#ecosystem">${icon('philosophy','ico-sm')}<span>عن مدار</span></a>
      <a class="nav-link nav-help" href="#faq">${icon('help','ico-sm')}<span>المساعدة والدعم</span></a>
    </nav>
    <span class="nav-sep" aria-hidden="true"></span>
    ${ABX_HEAD}
    ${state.profile && ['admin','teacher'].includes(state.profile.role)
      ? '<a class="btn btn-outline btn-sm home-admin-link" href="/control" aria-label="مَدار إدارة">الإدارة</a>'
      : state.profile ? panelReturnBtn('btn-sm home-panel-btn')
      : '<a class="btn btn-sm head-login" href="/login">' + icon('login','ico-sm') + '<span>دخول / تسجيل</span></a>'}
    <a class="btn btn-sm home-register-btn" href="#register">طلب الانضمام</a>
    <span class="nav-utils" role="group" aria-label="أدوات سريعة">
    <button type="button" class="btn btn-search btn-sm" data-global-search aria-haspopup="dialog" aria-label="بحث في مَدار">${icon('search','ico-sm')}<span class="head-search-label">بحث</span></button>
    <span class="home-theme-host" aria-label="الوضع الفاتح والداكن"></span>
    </span>
  </header>
  <div class="madar-ticker" id="madar-ticker" aria-label="جديد منظومة مدار 101">
    <span class="mt-label">جديد المنظومة</span>
    <div class="mt-viewport"><div class="mt-track"><div class="mt-group"><a class="mt-item" href="#branches"><b>مدار التعليم</b><span>مراحل ومواد ومجموعات — طالب وولي أمر ومعلم</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="#knowledge"><b>المكتبة العامة</b><span>مركز معلوماتك — علوم وكتب وكل أقسام الحياة</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/history"><b>🔵⭐ التاريخ كما يجب أن يكون</b><span>المكتبة العامة ← التاريخ — 12 محطة و34 طبقة زمن</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/maz-library"><b>مكتبة ماز</b><span>كل احتياجات الطالب توصلك لباب البيت</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/maz-print"><b>MAZ PRINT</b><span>اطبع فكرتك وسيب التنفيذ علينا</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/ai-box"><b>AI BOX مصر</b><span>AI BOX — ${AIBOX_TOOLS_COUNT} أداة مجانية في المتصفح</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/podcast"><b>مَدار بودكاست</b><span>الحلقات قريبًا — قيد الإعداد</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/pricing"><b>اشتراكات مَدار</b><span>باقات المعلم والطالب</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="https://lemonstore2026-maker.github.io/siraj-prayer"><b>سِراج لمواقيت الصلاة</b><span>مواقيت الصلاة والأذكار</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="https://lemonstore2026-maker.github.io/lemon-delivery/"><b>ليمون دليفري</b><span>توصيل طلباتك لباب البيت</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item mt-item-lemon" href="https://lemonstore2026-maker.github.io/lemon-platform/"><b>منصة ليمون</b><span>للعملاء — اطلب احتياجاتك</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item mt-item-studio" href="https://maz-studio-nine.vercel.app"><b>MAZ studio</b><span>خدمات إبداعية وسوق رقمي</span></a><i class="mt-dot" aria-hidden="true"></i></div><div class="mt-group" aria-hidden="true"><a class="mt-item" href="#branches" aria-hidden="true" tabindex="-1"><b>مدار التعليم</b><span>مراحل ومواد ومجموعات</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="#knowledge" aria-hidden="true" tabindex="-1"><b>المكتبة العامة</b><span>مركز معلوماتك</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/history" aria-hidden="true" tabindex="-1"><b>🔵⭐ التاريخ كما يجب أن يكون</b><span>المكتبة العامة ← التاريخ</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/maz-library" aria-hidden="true" tabindex="-1"><b>مكتبة ماز</b><span>كل احتياجات الطالب توصلك لباب البيت</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/maz-print" aria-hidden="true" tabindex="-1"><b>MAZ PRINT</b><span>اطبع فكرتك وسيب التنفيذ علينا</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/ai-box" aria-hidden="true" tabindex="-1"><b>AI BOX مصر</b><span>${AIBOX_TOOLS_COUNT} أداة مجانية</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/podcast" aria-hidden="true" tabindex="-1"><b>مَدار بودكاست</b><span>الحلقات قريبًا — قيد الإعداد</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="/pricing" aria-hidden="true" tabindex="-1"><b>اشتراكات مَدار</b><span>باقات المعلم والطالب</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="https://lemonstore2026-maker.github.io/siraj-prayer" aria-hidden="true" tabindex="-1"><b>سِراج لمواقيت الصلاة</b><span>مواقيت الصلاة والأذكار</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item" href="https://lemonstore2026-maker.github.io/lemon-delivery/" aria-hidden="true" tabindex="-1"><b>ليمون دليفري</b><span>توصيل طلباتك لباب البيت</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item mt-item-lemon" href="https://lemonstore2026-maker.github.io/lemon-platform/" aria-hidden="true" tabindex="-1"><b>منصة ليمون</b><span>للعملاء</span></a><i class="mt-dot" aria-hidden="true"></i><a class="mt-item mt-item-studio" href="https://maz-studio-nine.vercel.app" aria-hidden="true" tabindex="-1"><b>MAZ studio</b><span>خدمات إبداعية وسوق رقمي</span></a><i class="mt-dot" aria-hidden="true"></i></div></div></div>
  </div>
  </div>
  <div class="home-top">
  <section class="hv3-hero" id="madar-home" aria-labelledby="home-hero-title">
    <div class="hv3-hero-bg" aria-hidden="true"><span class="hv3-orb hv3-orb-a"></span><span class="hv3-orb hv3-orb-b"></span><span class="hv3-grid"></span><svg class="pat-rings" viewBox="0 0 600 600" fill="none" aria-hidden="true"><circle cx="300" cy="300" r="120" stroke="#12B8AA" stroke-width="2" stroke-dasharray="300 90 160 204"/><circle cx="300" cy="300" r="175" stroke="#E8B94F" stroke-width="2" stroke-dasharray="420 140 240 300"/><circle cx="300" cy="300" r="232" stroke="#12B8AA" stroke-width="1.6" stroke-dasharray="200 120 520 618"/><circle cx="300" cy="300" r="282" stroke="#E8B94F" stroke-width="1.4" stroke-dasharray="640 220 320 592"/></svg></div>
    <div class="hv3-hero-in">
      <div class="hv3-hero-copy hv101-copy">
        <span class="hv3-kicker" dir="ltr">MADAR101 <i>|</i> COMPREHENSIVE ECOSYSTEM</span>
        <figure class="hv101-stage" role="img" aria-label="101 — مدار واحد يجمع ستة عوالم">
          <svg class="hv101-svg" viewBox="0 0 1000 430" fill="none" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id="hv101-one-l" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#102F3A"/><stop offset="1" stop-color="#12B8AA"/>
              </linearGradient>
              <linearGradient id="hv101-one-r" x1="1" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#102F3A"/><stop offset="1" stop-color="#E8B94F"/>
              </linearGradient>
              <linearGradient id="hv101-zero" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#12B8AA"/><stop offset=".55" stop-color="#E8B94F"/><stop offset="1" stop-color="#EF777D"/>
              </linearGradient>
              <radialGradient id="hv101-portal" cx=".5" cy=".45" r=".55">
                <stop offset="0" stop-color="#12B8AA" stop-opacity=".20"/>
                <stop offset=".7" stop-color="#E8B94F" stop-opacity=".10"/>
                <stop offset="1" stop-color="#E8B94F" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <ellipse class="hv101-orbit hv101-orbit-a" cx="500" cy="215" rx="468" ry="178"/>
            <ellipse class="hv101-orbit hv101-orbit-b" cx="500" cy="215" rx="468" ry="178"/>
            <g class="hv101-worlds">
              <circle cx="500" cy="37" r="10" fill="#12B8AA"/>
              <circle cx="905" cy="126" r="9" fill="#E8B94F"/>
              <circle cx="905" cy="304" r="9" fill="#65A30D"/>
              <circle cx="500" cy="393" r="10" fill="#EF777D"/>
              <circle cx="95" cy="304" r="9" fill="#111111"/>
              <circle cx="95" cy="126" r="9" fill="#2D7FF9"/>
            </g>
            <circle class="hv101-portal" cx="500" cy="215" r="132"/>
            <path class="hv101-digit hv101-one hv101-one-left" pathLength="100" d="M238 62 L158 122 L118 132 L122 178 L196 158 L196 368 L268 368 L268 62 Z"/>
            <circle class="hv101-digit hv101-zero-ring" pathLength="100" cx="500" cy="215" r="143"/>
            <circle class="hv101-zero-inner" cx="500" cy="215" r="104"/>
            <path class="hv101-digit hv101-one hv101-one-right" pathLength="100" d="M762 62 L682 122 L642 132 L646 178 L720 158 L720 368 L792 368 L792 62 Z"/>
            <path class="hv101-orbit-front" d="M92 300 C260 408 740 408 908 300"/>
          </svg>
          <figcaption class="hv3-hero-chip hv3-chip-a">${icon('book','ico-sm')}<span>منظومة واحدة<small>عوالم متعددة</small></span></figcaption>
          <figcaption class="hv3-hero-chip hv3-chip-b">${icon('aibox','ico-sm')}<span>AI BOX<small>${AIBOX_TOOLS_COUNT} أداة مجانية</small></span></figcaption>
        </figure>
        <h1 id="home-hero-title">كل عالمك... <span class="hv3-hl">في مدار واحد</span></h1>
        <p class="hv3-tagline" dir="ltr">One Orbit. Your Whole World.</p>
        <p class="hv3-lead">مدار 101 منظومة خدمات متكاملة تجمع التعليم والمعرفة والخدمات والأدوات والإبداع — للطالب وولي الأمر والمعلم، وكل من يبحث عن قيمة حقيقية.</p>
        <p class="hv3-sub">اختر وجهتك من العوالم الستة، وابدأ من حيث تحتاج.</p>
        <div class="hv3-actions">
          <a class="btn btn-lg hv3-btn-gold" href="#branches">ابدأ التعلم</a>
          <a class="btn btn-lg hv3-btn-ghost" href="#launcher">اطلب خدمة</a>
          <a class="btn btn-lg hv3-btn-ghost" href="/login">سجل دخولك</a>
        </div>
        <ul class="hv3-hero-stats" aria-label="منظومة مدار بالأرقام">
          <li><b>6</b><span>عوالم مترابطة</span></li>
          <li><b>30</b><span>مادة دراسية</span></li>
          <li><b>3</b><span>مراحل تعليمية</span></li>
          <li><b>${AIBOX_TOOLS_COUNT}</b><span>أداة مجانية في AI BOX</span></li>
        </ul>
      </div>
    </div>
  </section>
  </div>

  <section class="ln-launcher" id="launcher" aria-labelledby="launcher-title">
    <div class="ln-head"><h2 id="launcher-title">اختر وجهتك في مدار 101</h2><p>مدار هي البوابة لكل حاجة، وكل منصة مختصة بذاتها — تعليم والمكتبة العامة وخدمات وأدوات وإبداع. دوس الأيقونة وادخل على طول.</p></div>
    <div class="ln-group" style="--ln-g:#116E6E"><h3 class="ln-group-title"><i></i>تعليم</h3><div class="ln-grid">
      <a class="ln-tile" href="#branches" style="--ln:#116E6E"><span class="ln-ic">${icon('groups')}</span><span class="ln-label">مدار التعليم</span><span class="ln-sub">مراحل · مواد · مجموعات</span></a>
      <a class="ln-tile" href="#knowledge" style="--ln:#9A7414"><span class="ln-ic">${icon('book')}</span><span class="ln-label">المكتبة العامة</span><span class="ln-sub">علوم وكتب وكل أقسام الحياة</span></a>
      <a class="ln-tile" href="/history" style="--ln:#17456B"><span class="ln-ic">${icon('history')}</span><span class="ln-label">🔵⭐ التاريخ كما يجب أن يكون</span><span class="ln-sub">المكتبة العامة ← التاريخ</span></a>
    </div></div>
    <div class="ln-group" style="--ln-g:#C2185B"><h3 class="ln-group-title"><i></i>خدمات المنظومة</h3><div class="ln-grid">
      <a class="ln-tile" href="/maz-library" style="--ln:#2D7FF9"><span class="ln-ic">${icon('cart')}</span><span class="ln-label">مكتبة ماز</span><span class="ln-sub">أدوات وطباعة لباب البيت</span></a>
      <a class="ln-tile" href="https://lemonstore2026-maker.github.io/siraj" target="_blank" rel="noopener" style="--ln:#124C3D"><span class="ln-ic">${icon('lantern')}</span><span class="ln-label">سِراج</span><span class="ln-sub">السيرة والسنة ومواقيت الصلاة</span></a>
      <a class="ln-tile" href="/maz-print" style="--ln:#2D7FF9"><span class="ln-ic">${icon('book')}</span><span class="ln-label">MAZ PRINT</span><span class="ln-sub">طباعة وتنفيذ</span></a>
      <a class="ln-tile" href="/ai-box" style="--ln:#B8860B"><span class="ln-ic">${icon('aibox')}</span><span class="ln-label">AI BOX</span><span class="ln-sub">500 أداة مجانية</span></a>
      <a class="ln-tile" href="/podcast" style="--ln:#7C3AED"><span class="ln-ic">${icon('mic')}</span><span class="ln-label">البودكاست</span><span class="ln-sub">الحلقات قريبًا</span></a>
      <a class="ln-tile" href="https://lemonstore2026-maker.github.io/lemon-delivery/" target="_blank" rel="noopener" style="--ln:#4D7C0F"><span class="ln-ic"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6h12v11H2zM14 10h4l3 3v4h-7z"/><circle cx="6.5" cy="18.5" r="1.8"/><circle cx="17" cy="18.5" r="1.8"/></svg></span><span class="ln-label">ليمون دليفري</span><span class="ln-sub">توصيل طلباتك</span></a>
      <a class="ln-tile" href="https://lemonstore2026-maker.github.io/lemon-platform/" target="_blank" rel="noopener" style="--ln:#65A30D"><span class="ln-ic">${icon('cart')}</span><span class="ln-label">منصة ليمون</span><span class="ln-sub">للعملاء والتجّار — اطلب أو انضم كمحل</span></a>
      <a class="ln-tile ln-tile-studio" href="https://maz-studio-nine.vercel.app" style="--ln:#111111"><span class="ln-ic ln-ic-studio">${icon('art')}</span><span class="ln-label">MAZ studio</span><span class="ln-sub">خدمات إبداعية وسوق رقمي</span></a>
    </div></div>
    <div class="ln-group" style="--ln-g:#9A7414"><h3 class="ln-group-title"><i></i>حسابي</h3><div class="ln-grid">
      <a class="ln-tile" href="/pricing" style="--ln:#116E6E"><span class="ln-ic">${icon('payments')}</span><span class="ln-label">الاشتراكات</span><span class="ln-sub">باقات المعلم والطالب</span></a>
      <a class="ln-tile" href="/signup" style="--ln:#9A7414"><span class="ln-ic">${icon('profile')}</span><span class="ln-label">التسجيل</span><span class="ln-sub">حساب جديد</span></a>
      <a class="ln-tile" href="/login" style="--ln:#102F3A"><span class="ln-ic">${icon('login')}</span><span class="ln-label">دخول المشتركين</span><span class="ln-sub">حسابك في مدار</span></a>
      <a class="ln-tile" href="/links" style="--ln:#475E64"><span class="ln-ic"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></span><span class="ln-label">كل الروابط</span><span class="ln-sub">روابط المنظومة</span></a>
      <a class="ln-tile" href="/control" style="--ln:#102F3A"><span class="ln-ic">${icon('settings')}</span><span class="ln-label">الإدارة</span><span class="ln-sub">للمدير والمعلم</span></a>
    </div></div>
  </section>
  <section class="section home-ecosystem" id="ecosystem" aria-labelledby="ecosystem-title">
    <div class="eco-orbit-bg" aria-hidden="true">
      <svg viewBox="0 0 1200 760" preserveAspectRatio="xMidYMid slice" focusable="false">
        <ellipse cx="600" cy="250" rx="560" ry="205"/>
        <ellipse cx="600" cy="250" rx="430" ry="150"/>
        <ellipse cx="600" cy="250" rx="300" ry="102"/>
        <circle cx="108" cy="180" r="4"/><circle cx="312" cy="92" r="3"/>
        <circle cx="888" cy="92" r="3"/><circle cx="1092" cy="180" r="4"/>
        <circle cx="600" cy="45" r="3"/>
      </svg>
    </div>
    <div class="section-head eco-head">
      <span class="section-kicker" dir="ltr">ONE ECOSYSTEM, MANY POSSIBILITIES</span>
      <h2 id="ecosystem-title">اكتشف عوالم مدار</h2>
      <p>مدار هي البوابة لكل حاجة، وكل منصة مختصة بذاتها: مدار التعليم، المكتبة العامة، مكتبة ماز والطباعة، عالم ليمون، سِراج، AI BOX، وMAZ studio.</p>
      <div class="gold-rule"></div>
    </div>

    <div class="eco-orbit-rail" aria-hidden="true">
      <svg viewBox="0 0 1200 112" preserveAspectRatio="none" focusable="false">
        <path class="eco-orbit-path" d="M130 78 C330 18 870 18 1070 78"/>
        <path class="eco-orbit-drop" d="M100 82 V112 M300 56 V112 M500 44 V112 M700 44 V112 M900 56 V112 M1100 82 V112"/>
      </svg>
      <span class="eco-core"><img src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="" /><small>مَدار</small></span>
      <span class="eco-rail-dot eco-dot-education"></span>
      <span class="eco-rail-dot eco-dot-knowledge"></span>
      <span class="eco-rail-dot eco-dot-podcast"></span>
      <span class="eco-rail-dot eco-dot-maz"></span>
      <span class="eco-rail-dot eco-dot-siraj"></span>
      <span class="eco-rail-dot eco-dot-aibox"></span>
    </div>

    <div class="ecosystem-grid">
      <article class="eco-card eco-education">
        <div class="eco-visual" aria-hidden="true">
          <img class="eco-visual-photo" src="assets/hero-students.jpg" alt="" loading="lazy" />
          <span class="eco-world-num">01</span>
          <span class="eco-planet"><span class="eco-planet-ring"></span>${icon('book','ico-eco')}</span>
        </div>
        <div class="eco-body">
          <span class="eco-role">تعلّم وتابع</span>
          <h3>مدار التعليم</h3><span class="eco-en" dir="ltr">MADAR EDUCATION</span>
          <p>نظام التعليم كله في مكان واحد: مراحل ومواد ومجموعات ودخول واشتراك ومتابعة، ولوحة خاصة لكل معلم.</p>
          <a class="btn eco-btn" href="#branches">ابدأ التعلم ←</a> <a class="eco-tools-link" href="/login">دخول المشتركين ←</a> <a class="eco-tools-link" href="#register">اشتراك جديد ←</a> <a class="eco-tools-link" href="/control">لوحة المعلم ←</a>
        </div>
      </article>
      <article class="eco-card eco-maz">
        <div class="eco-visual eco-visual-maz" aria-hidden="true">
          <svg class="eco-visual-art" viewBox="0 0 320 190" fill="none"><path d="M70 48c26-13 54-13 78 2v92c-24-15-52-15-78-2z" fill="#0174E9"/><path d="M250 48c-26-13-54-13-78 2v92c24-15 52-15 78-2z" fill="#087F83"/><path d="M172 50v92" stroke="#FFD500" stroke-width="6" stroke-linecap="round"/><path d="M92 74c14-5 28-5 40 1M92 96c14-5 28-5 40 1M228 74c-14-5-28-5-40 1M228 96c-14-5-28-5-40 1" stroke="#EAF4FF" stroke-width="5" stroke-linecap="round"/><path d="M262 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#FFD500"/><circle cx="52" cy="150" r="6" fill="#F16B70"/></svg>
          <span class="eco-world-num">02</span>
          <span class="eco-planet"><span class="eco-planet-ring"></span>${icon('cart','ico-eco')}</span>
        </div>
        <div class="eco-body">
          <span class="eco-role">تسوّق واطلب</span>
          <h3>مكتبة ماز + MAZ PRINT</h3><span class="eco-en" dir="ltr">MAZ LIBRARY &amp; PRINT</span>
          <p>قسم منفصل بذاته بعيد عن منصة ليمون: أدوات وطباعة وهدايا وشنط، توصلك لباب البيت في ههيا وأبو كبير والزقازيق.</p>
          <a class="btn eco-btn" href="/maz-library">تسوق الآن ←</a> <a class="eco-tools-link" href="/maz-print">اطبع مع MAZ PRINT ←</a>
        </div>
      </article>
      <article class="eco-card eco-lemon">
        <div class="eco-visual eco-visual-lemon" aria-hidden="true">
          <span class="eco-lemon-mark"><svg class="lemon-mark" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="27" fill="#C8F169"/><circle cx="32" cy="32" r="21" fill="#F7F5E9"/><path d="M32 32 32 13M32 32 48 22M32 32 48 42M32 32 32 51M32 32 16 42M32 32 16 22" stroke="#4D9B69" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#F4C94E"/><path d="M40 6c4-3 9-3 13 0-2 4-6 6-11 5" fill="#4D9B69"/></svg></span>
          <span class="eco-world-num">03</span>
          <span class="eco-planet"><span class="eco-planet-ring"></span>${icon('cart','ico-eco')}</span>
        </div>
        <div class="eco-body">
          <span class="eco-role">اطلب وتوصلك</span>
          <h3>عالم ليمون</h3><span class="eco-en" dir="ltr">LEMON PLATFORM &amp; DELIVERY</span>
          <p>منصة ليمون للعملاء والتجّار في منظومة واحدة — اطلب احتياجاتك أو انضم كمحل من داخل المنصة، وليمون دليفري لتوصيل طلباتك.</p>
          <a class="btn eco-btn" href="https://lemonstore2026-maker.github.io/lemon-platform/">منصة ليمون للعملاء ←</a> <a class="eco-tools-link" href="https://lemonstore2026-maker.github.io/lemon-delivery/">ليمون دليفري ←</a>
        </div>
      </article>
      <article class="eco-card eco-siraj">
        <div class="eco-visual eco-visual-siraj" aria-hidden="true">
          <svg class="eco-visual-art" viewBox="0 0 320 190" fill="none"><circle cx="160" cy="92" r="72" fill="rgba(233,184,91,.16)"/><path d="M160 18v14" stroke="#E9B85B" stroke-width="6" stroke-linecap="round"/><path d="M138 34h44l-7 13h-30z" fill="#E9B85B"/><path d="M143 47h34l9 22v52l-9 17h-34l-9-17V69z" fill="#A63A50"/><path d="M150 59h20l5 13v42l-5 13h-20l-5-13V72z" fill="#F7F3E9"/><path d="M160 72c5.5 7.2 8.5 12.3 8.5 17.8a8.5 8.5 0 1 1-17 0C151.5 84.3 154.5 79.2 160 72z" fill="#E9B85B"/><path d="M143 138h34l-7 13h-20z" fill="#E9B85B"/><path d="M74 52l3 7.5L84.5 62 77 65l-3 7.5L71 65l-7.5-3L71 59.5zM246 52l3 7.5 7.5 2.5-7.5 3-3 7.5-3-7.5-7.5-3 7.5-2.5z" fill="#E9B85B"/><circle cx="92" cy="132" r="4" fill="#F7F3E9" opacity=".8"/><circle cx="228" cy="132" r="4" fill="#F7F3E9" opacity=".8"/></svg>
          <span class="eco-world-num">04</span>
          <span class="eco-planet"><span class="eco-planet-ring"></span>${icon('lantern','ico-eco')}</span>
        </div>
        <div class="eco-body">
          <span class="eco-role">قصص ومصادر معتمدة</span>
          <h3>سِراج</h3><span class="eco-en" dir="ltr">SIRAJ</span>
          <p>منصة مختصة بذاتها: سنة وسيرة بأسلوب قصصي بمصادر معتمدة، ومواقيت الصلاة والأذكار داخل منصة سِراج.</p>
          <a class="btn eco-btn" href="https://lemonstore2026-maker.github.io/siraj">اكتشف سِراج ←</a> <a class="eco-tools-link" href="https://lemonstore2026-maker.github.io/siraj-prayer">مواقيت الصلاة ←</a>
        </div>
      </article>
      <article class="eco-card eco-aibox">
        <div class="eco-visual eco-visual-aibox" aria-hidden="true">
          <svg class="eco-visual-art" viewBox="0 0 320 190" fill="none"><g stroke="#5B3B2A" stroke-width="7"><path d="M112 27v136M160 27v136M208 27v136M88 51h144M88 95h144M88 139h144"/></g><rect x="88" y="27" width="144" height="136" fill="none" stroke="#F2D98B" stroke-width="7"/><rect x="119" y="58" width="34" height="30" fill="#F2D98B"/><rect x="167" y="102" width="34" height="30" fill="#F2D98B"/><circle cx="64" cy="48" r="4" fill="#F2D98B"/><circle cx="258" cy="140" r="4" fill="#F2D98B"/><path d="M252 34l2.6 6.4L261 43l-6.4 2.6L252 52l-2.6-6.4L243 43l6.4-2.6z" fill="#F2D98B"/></svg>
          <span class="eco-world-num">05</span>
          <span class="eco-planet"><span class="eco-planet-ring"></span>${icon('aibox','ico-eco')}</span>
        </div>
        <div class="eco-body">
          <span class="eco-role">ذكاء عملي لشغلك</span>
          <h3>AI BOX مصر</h3><span class="eco-en" dir="ltr">AI BOX EGYPT</span>
          <p>${AIBOX_TOOLS_COUNT} أداة مجانية في المتصفح، لأي شخص يحتاج ينجز شغله أسرع.</p>
          <a class="btn eco-btn" href="/ai-box">اكتشف AI BOX ←</a>
          <a class="eco-tools-link" href="https://ai-box-egypt.vercel.app/#tools" target="_blank" rel="noopener">جرّب ${AIBOX_TOOLS_COUNT} أداة مجانية مباشرة ←</a>
        </div>
      </article>
      <article class="eco-card eco-studio">
        <div class="eco-visual eco-visual-studio" aria-hidden="true">
          <span class="eco-studio-mark" dir="ltr">MAZ<span>studio</span></span>
          <span class="eco-world-num">06</span>
          <span class="eco-planet"><span class="eco-planet-ring"></span>${icon('art','ico-eco')}</span>
        </div>
        <div class="eco-body">
          <span class="eco-role">صمّم ونفّذ مشروعك</span>
          <h3>MAZ studio</h3><span class="eco-en" dir="ltr">CREATIVE SERVICES &amp; DIGITAL MARKETPLACE</span>
          <p>خدمات إبداعية وسوق رقمي بهوية مستقلة — تصميم ومنصات وفيديو ومنتجات رقمية.</p>
          <a class="btn eco-btn eco-btn-studio" href="https://maz-studio-nine.vercel.app">ادخل MAZ studio ←</a>
        </div>
      </article>
    </div>

    <nav class="eco-links" aria-label="روابط عوالم مَدار — كله يوصل لكله">
      <strong>كله يوصل لكله</strong>
      <span class="eco-links-line" aria-hidden="true"></span>
      <a href="#branches" style="--eco:#12AFA5"><i aria-hidden="true"></i>مدار التعليم</a>
      <a href="#knowledge" style="--eco:#D9A441"><i aria-hidden="true"></i>المكتبة العامة</a>
      <a href="/history" style="--eco:#1D7FE0"><i aria-hidden="true"></i>🔵⭐ المكتبة العامة ← التاريخ</a>
      <a href="/podcast" style="--eco:#7C5CFC"><i aria-hidden="true"></i>بودكاست</a>
      <a href="/maz-library" style="--eco:#E3B505"><i aria-hidden="true"></i>مكتبة ماز</a>
      <a href="/siraj" style="--eco:#A63A50"><i aria-hidden="true"></i>سِراج</a>
      <a href="/ai-box" style="--eco:#B8860B"><i aria-hidden="true"></i>AI BOX مصر</a>
      <a href="https://lemonstore2026-maker.github.io/lemon-platform/" style="--eco:#65A30D"><i aria-hidden="true"></i>منصة ليمون</a>
      <a href="https://lemonstore2026-maker.github.io/lemon-delivery/" style="--eco:#65A30D"><i aria-hidden="true"></i>ليمون دليفري</a>
      <a href="https://maz-studio-nine.vercel.app" style="--eco:#111111"><i aria-hidden="true"></i>MAZ studio</a>
    </nav>
  </section>
  <section class="section hv3-why why-v2" id="why" aria-labelledby="why-title">
    <div class="section-head why-head">
      <span class="section-kicker why-kicker" dir="ltr">MADAR CONNECTED EXPERIENCE</span>
      <h2 id="why-title">رحلتك في مدار... <span class="why-title-hl">تجربة متكاملة</span></h2>
      <p>أربع ركائز تصنع تجربة مدار، وتجمع لك كل ما تحتاجه في مكان واحد.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="why-track">
      <span class="why-line" aria-hidden="true"><i class="why-line-glow"></i></span>
      <span class="why-core" aria-hidden="true"><img src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="" /></span>
      <ol class="why-stops">
        <li class="why-stop" tabindex="0" data-reveal style="--reveal-i:0">
          <span class="why-num" dir="ltr">01</span>
          <span class="why-node">${icon('physics','ico-why')}</span>
          <h3>منظومة متكاملة</h3>
          <p>تعلم ومعرفة وبودكاست ومتجر وذكاء اصطناعي وخدمات متنوعة في مكان واحد.</p>
        </li>
        <li class="why-stop" tabindex="0" data-reveal style="--reveal-i:1">
          <span class="why-num" dir="ltr">02</span>
          <span class="why-node">${icon('present','ico-why')}</span>
          <h3>تجربة سهلة</h3>
          <p>واجهة عربية واضحة على الهاتف والكمبيوتر، تصل من خلالها إلى ما تريد بخطوات قليلة.</p>
        </li>
        <li class="why-stop" tabindex="0" data-reveal style="--reveal-i:2">
          <span class="why-num" dir="ltr">03</span>
          <span class="why-node">${icon('book','ico-why')}</span>
          <h3>محتوى متنوع</h3>
          <p>مواد دراسية ومقالات معرفية ومحتوى صوتي وقصصي بمصادر معتمدة.</p>
        </li>
        <li class="why-stop" tabindex="0" data-reveal style="--reveal-i:3">
          <span class="why-num" dir="ltr">04</span>
          <span class="why-node">${icon('groups','ico-why')}</span>
          <h3>خدمات مترابطة</h3>
          <p>كل عالم يوصلك إلى باقي الخدمات، من المادة إلى المتجر إلى الأدوات، بحسب احتياجك.</p>
        </li>
      </ol>
    </div>
  </section>
  <section class="section hv3-new discover-v2" id="new" aria-labelledby="new-title">
    <div class="section-head discover-head">
      <span class="section-kicker" dir="ltr">MADAR DISCOVER</span>
      <h2 id="new-title">اكتشف الجديد في مدار</h2>
      <p>أحدث ما هو متاح فعليًا داخل المنظومة الآن — محتوى وخدمات لأي شخص يستفيد.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="discover-filters" role="group" aria-label="تصنيفات الجديد في مدار">
      <button type="button" class="discover-filter active" data-discover-filter="all" aria-pressed="true">الكل</button>
      <button type="button" class="discover-filter" data-discover-filter="subjects" aria-pressed="false">المواد</button>
      <button type="button" class="discover-filter" data-discover-filter="tools" aria-pressed="false">الأدوات الذكية</button>
      <button type="button" class="discover-filter" data-discover-filter="knowledge" aria-pressed="false">المكتبة العامة</button>
      <button type="button" class="discover-filter" data-discover-filter="podcast" aria-pressed="false">البودكاست</button>
    </div>
    <div class="discover-grid" id="discover-grid">
      <article class="discover-card discover-main" data-discover-cat="subjects" data-reveal style="--reveal-i:0">
        <div class="discover-card-top">
          <span class="d-status is-live"><i aria-hidden="true"></i>متاح الآن</span>
          <span class="discover-eyebrow" dir="ltr">MADAR LEARNING</span>
        </div>
        <h3>${publicSubjects().length} مادة دراسية لثلاث مراحل</h3>
        <p>من اللغة العربية والرياضيات إلى البرمجة والذكاء الاصطناعي والفيزياء — ابحث عن مادتك، صفِّ حسب التصنيف، وسجّل مباشرة في مجموعتك.</p>
        <div class="discover-tags">
          ${SUBJECT_CATEGORIES.map((c) => `<a class="discover-tag" href="#branches">${c.label} <b>${publicSubjects().filter((x) => subjectCategoryOf(x.name).id === c.id).length}</b></a>`).join('')}
        </div>
        <div class="discover-stages">
          ${ACADEMIC_STAGES.map((st) => `<span class="discover-stage"><b>${st.label}</b><small>${st.subjects.length} مادة</small></span>`).join('')}
        </div>
        <div class="discover-main-foot">
          <a class="btn discover-btn-gold" href="#branches">استكشف كل المواد ←</a>
          <span class="discover-orbit" aria-hidden="true">
            <span class="discover-orbit-ring"></span>
            <span class="discover-orbit-core">${icon('book','ico-discover')}</span>
            <span class="discover-orbit-sat sat-a">${icon('physics','ico-discover-sm')}</span>
            <span class="discover-orbit-sat sat-b">${icon('math','ico-discover-sm')}</span>
            <span class="discover-orbit-sat sat-c">${icon('programming','ico-discover-sm')}</span>
          </span>
        </div>
      </article>
      <article class="discover-card discover-tools" data-discover-cat="tools" data-reveal style="--reveal-i:1">
        <div class="discover-card-top">
          <span class="d-status is-new">جديد</span>
          <span class="discover-aibox-badge" dir="ltr">${ABX_MARK} AI BOX</span>
        </div>
        <h3>${AIBOX_TOOLS_COUNT} أداة مجانية</h3>
        <p>أدوات عملية للنصوص والتصميم والأعمال تشتغل جوه متصفحك بدون تسجيل، وملفاتك لا تغادر جهازك.</p>
        <a class="btn discover-btn-wood" href="https://ai-box-egypt.vercel.app/#tools" target="_blank" rel="noopener">جرّب الأدوات الآن ←</a>
      </article>
      <article class="discover-card discover-knowledge" data-discover-cat="knowledge" data-reveal style="--reveal-i:2">
        <figure class="discover-knowledge-visual">
          <img src="assets/knowledge-gateway.webp" alt="بوابة إلى عالم المعرفة — كتاب مفتوح تنبثق منه الكرة الأرضية" loading="lazy" decoding="async" />
          <span class="d-status is-new">قسم التاريخ متاح</span>
        </figure>
        <div class="discover-knowledge-copy">
          <h3>المكتبة العامة: قسم التاريخ انطلق</h3>
          <p>🔵⭐ «التاريخ كما يجب أن يكون» أول قسم حي في المكتبة العامة: 12 محطة و34 طبقة زمن وخريطة 20 موقعًا بالمصادر. باقي المقالات لسه بتتحضّر.</p>
          <a class="btn discover-btn-outline" href="/history">ادخل قسم التاريخ ←</a>
          <a class="btn btn-outline discover-btn-outline" href="#knowledge">تعرّف على المكتبة العامة ←</a>
        </div>
      </article>
      <article class="discover-card discover-podcast" data-discover-cat="podcast" data-reveal style="--reveal-i:3">
        <span class="discover-podcast-ic" aria-hidden="true">${icon('mic','ico-discover')}</span>
        <div class="discover-podcast-copy">
          <h3>مَدار بودكاست</h3>
          <p>محتوى صوتي معرفي وتعليمي قيد الإعداد — لا حلقات منشورة بعد.</p>
        </div>
        <span class="d-status is-prep">قيد الإعداد</span>
        <a class="btn discover-btn-podcast" href="/podcast">تعرّف على البودكاست ←</a>
      </article>
    </div>
  </section>
  <section class="section hv3-maz" id="maz-home" aria-labelledby="maz-home-title">
    <div class="hv3-maz-in">
      <div class="hv3-maz-copy">
        <span class="hv3-maz-kicker"><img src="assets/logo/maz-horizontal-color.svg?v=maz-brand-20261218" alt="مكتبة ماز | MAZ" /></span>
        <h2 id="maz-home-title">كل احتياجاتك الدراسية توصلك لحد البيت</h2>
        <p>أدوات مدرسية وطباعة وهدايا وشنط وألعاب وإلكترونيات من متجر الطالب داخل منظومة مدار — اطلب من مكانك ويصلك طلبك لباب البيت.</p>
        <p class="hv3-maz-cover">${icon('home','ico-sm')} التغطية الحالية: ههيا – أبو كبير – الزقازيق</p>
        <div class="hv3-actions">
          <a class="btn btn-lg hv3-btn-maz" href="/maz-library">تسوق من مكتبة ماز</a>
        </div>
        <nav class="hv3-maz-cats" aria-label="أقسام مكتبة ماز">
          <a href="/maz-library?cat=school">مدرسية وتعليمية</a>
          <a href="/maz-library?cat=electronics">إلكترونيات وألعاب</a>
          <a href="/maz-library?cat=arts">مستلزمات الفنون</a>
          <a href="/maz-library?cat=gifts">هدايا</a>
          <a href="/maz-library?cat=kids">مستلزمات الأطفال</a>
          <a href="/maz-library?cat=paper">ورقيات وكشاكيل</a>
          <a href="/maz-library?cat=printing">الطباعة</a>
          <a href="/maz-print">MAZ PRINT</a>
          <a href="/maz-library#shop">كل الأقسام</a>
        </nav>
      </div>
      <figure class="hv3-maz-visual">
        <picture><source media="(max-width:640px)" srcset="assets/maz-banner-mobile.webp"><img src="assets/maz-banner.webp" alt="احتياجات الطالب الدراسية — شنطة وأدوات وطباعة وألعاب" loading="lazy" decoding="async" /></picture>
      </figure>
    </div>
  </section>
  <section class="ps-home" id="subscriptions" aria-labelledby="subscriptions-title">
    <div id="home-subs"></div>
  </section>

  <section class="story" id="story" aria-labelledby="story-title">
    <div class="section-head">
      <span class="section-kicker">رحلة التعلم في مَدار</span>
      <h2 id="story-title">من أول مادة… إلى رؤية واضحة للتقدم</h2>
      <p>مرّر لترى كيف تتحرك رحلة الطالب داخل المنصة خطوة بخطوة.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="story-progress" aria-hidden="true"><span class="story-progress-label">الخطوة <b class="story-counter">1</b> من 5</span><span class="story-progress-track"><i class="story-progress-fill"></i></span></div>
    <div class="story-grid">
      <div class="story-steps"><span class="story-rail" aria-hidden="true"><i class="story-rail-fill"></i></span>
        <article class="story-step is-active" data-scene="0"><span class="story-node" aria-hidden="true"><b>1</b><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="story-num">01</span><h3>مكتبة تعليمية في متناولك</h3><p>مواد وملفات وشروحات منظمة لكل مادة وصف، تصل إليها الطالب وولي الأمر من مكان واحد.</p></article>
        <article class="story-step" data-scene="1"><span class="story-node" aria-hidden="true"><b>2</b><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="story-num">02</span><h3>اختر المادة والمرحلة</h3><p>ثلاث مراحل كاملة — ابتدائية وإعدادية وثانوية — و30 مادة دراسية، يختار منها الطالب ما يناسب صفه ويسجّل مباشرة.</p></article>
        <article class="story-step" data-scene="2"><span class="story-node" aria-hidden="true"><b>3</b><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="story-num">03</span><h3>درس واضح ومتابعة أولًا بأول</h3><p>مجموعات ومواعيد منظمة، وحضور وغياب يُسجَّل ويُتابَع، فلا يضيع على الطالب درس دون أن يعرف ولي أمره.</p></article>
        <article class="story-step" data-scene="3"><span class="story-node" aria-hidden="true"><b>4</b><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="story-num">04</span><h3>تقدم تراه بعينك</h3><p>تقارير ولي الأمر داخل مَدار توضح الحضور والاشتراكات ومسار الطالب، بلا انتظار وبلا تخمين.</p></article>
        <article class="story-step" data-scene="4"><span class="story-node" aria-hidden="true"><b>5</b><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="story-num">05</span><h3>إنجاز يبني المستقبل</h3><p>كل خطوة في مدارها الصحيح: تعليم منظم ومتابعة مستمرة تصنع مستقبل الطالب فعلًا.</p><a class="btn btn-lg hero-primary" href="#register">ابدأ رحلة ابنك الآن</a></article>
      </div>
      <div class="story-panel" aria-hidden="true">
        <div class="story-frame">
          <div class="story-bar"><span></span><span></span><span></span><b>مَدار | MADAR</b></div>
          <div class="story-scene is-active" data-scene="0">
            <div class="s-head"><h4>المكتبة التعليمية</h4><span class="s-chip on">كل المواد</span></div>
            <div class="s-terms"><span class="on">الكل</span><span>الترم الأول</span><span>الترم الثاني</span></div>
            <div class="s-files">
              <div class="s-file s-item" style="--d:.05s"><img src="assets/subjects/arabic.svg" alt="" width="46" height="46"><div><b>اللغة العربية</b><small>ملفات وشروحات</small></div><em>عرض</em></div>
              <div class="s-file s-item" style="--d:.12s"><img src="assets/subjects/math.svg" alt="" width="46" height="46"><div><b>الرياضيات</b><small>ملفات وشروحات</small></div><em>عرض</em></div>
              <div class="s-file s-item" style="--d:.19s"><img src="assets/subjects/english.svg" alt="" width="46" height="46"><div><b>اللغة الإنجليزية</b><small>ملفات وشروحات</small></div><em>عرض</em></div>
              <div class="s-file s-item" style="--d:.26s"><img src="assets/subjects/science.svg" alt="" width="46" height="46"><div><b>العلوم</b><small>ملفات وشروحات</small></div><em>عرض</em></div>
            </div>
            <p class="story-tag">30 مادة دراسية — ملفات وشروحات لكل مادة وصف</p>
          </div>
          <div class="story-scene" data-scene="1">
            <div class="s-head"><h4>اختر مرحلتك ومادتك</h4></div>
            <p class="s-label">المرحلة</p>
            <div class="s-pick s-item" style="--d:.05s"><span>ابتدائية</span><span>إعدادية</span><span class="on">ثانوية</span></div>
            <p class="s-label">الصف</p>
            <div class="s-pick s-item" style="--d:.12s"><span class="on">الأول الثانوي</span><span>الثاني الثانوي</span><span>الثالث الثانوي</span></div>
            <p class="s-label">المادة</p>
            <div class="s-branch s-item" style="--d:.19s"><img src="assets/subjects/french.svg" alt="" width="52" height="52"><div><b>الجنرال في اللغة الفرنسية</b><small>فرع اللغة الفرنسية في مَدار</small></div><span class="s-check">✓</span></div>
            <div class="story-stats s-item" style="--d:.26s"><div><b>30</b><small>مادة دراسية</small></div><div><b>3</b><small>مراحل</small></div><div><b>12</b><small>صفًا دراسيًا</small></div></div>
          </div>
          <div class="story-scene" data-scene="2">
            <div class="s-head"><h4>درس اليوم</h4><span class="s-chip">الجنرال في اللغة الفرنسية</span></div>
            <div class="story-lesson s-item" style="--d:.05s"><span class="story-play"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span><div><b>شرح الدرس</b><small>مجموعة منظمة بمواعيد واضحة</small></div><em class="s-open">افتح الدرس</em></div>
            <div class="s-rows">
              <div class="s-row s-item" style="--d:.12s"><span class="s-type">ملف</span><div><b>ملف الدرس</b><small>قابل للعرض والتنزيل</small></div><em>تنزيل</em></div>
              <div class="s-row s-item" style="--d:.19s"><span class="s-type gold">مراجعة</span><div><b>مراجعة الدرس</b><small>تثبيت قبل الدرس التالي</small></div><em>عرض</em></div>
              <div class="s-row s-item" style="--d:.26s"><span class="s-check">✓</span><div><b>الحضور والغياب</b><small>يُسجَّل ويُتابَع أولًا بأول</small></div></div>
            </div>
          </div>
          <div class="story-scene" data-scene="3">
            <div class="s-head"><h4>تقرير ولي الأمر</h4><span class="s-chip on">متابعة مستمرة</span></div>
            <div class="s-rows">
              <div class="s-row s-item" style="--d:.05s"><span class="s-check">✓</span><div><b>الحضور والغياب</b><small>يصل ولي الأمر أولًا بأول</small></div></div>
              <div class="s-row s-item" style="--d:.12s"><span class="s-check">✓</span><div><b>اشتراكات المجموعات</b><small>المستحق والمدفوع والمتبقي بوضوح</small></div></div>
              <div class="s-row s-item" style="--d:.19s"><span class="s-check">✓</span><div><b>مسار الطالب</b><small>المادة والمجموعة والمواعيد في مكان واحد</small></div></div>
            </div>
            <div class="s-wa s-item" style="--d:.26s"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Zm4.4 12.6c-.2.6-1.2 1.1-1.7 1.2-.4 0-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .6-.2 1.1Z" fill="currentColor"/></svg><span>إرسال التقرير لولي الأمر عبر واتساب</span></div>
            <p class="story-tag">تقدم تراه بعينك — بلا انتظار وبلا تخمين</p>
          </div>
          <div class="story-scene" data-scene="4">
            <div class="s-cert s-item" style="--d:.05s">
              <img class="s-cert-logo" src="assets/logo/madar101-v2-symbol.svg?v=madar101-v2-20261228" alt="" width="120" height="72">
              <b class="s-cert-name">مَدار <span dir="ltr">MADAR</span></b>
              <h4>تعليم يصنع مستقبلك</h4>
              <div class="s-path"><span>ابتدائية</span><i>←</i><span>إعدادية</span><i>←</i><span class="on">ثانوية</span></div>
              <p>متابعة مستمرة من أول مادة… حتى الإنجاز</p>
            </div>
          </div>
        </div>
        <div class="story-dots"><i class="on"></i><i></i><i></i><i></i><i></i></div>
      </div>
    </div>
  </section>
  ${setupNoticeHTML()}
  <section class="section" id="branches">
    <div class="section-head">
      <span class="section-kicker" dir="ltr">MADAR EDUCATION</span><h2>اكتشف عالمك الدراسي</h2>
      <p>كل ما تحتاجه للتعلم في مكان واحد — ابحث عن مادتك أو صفِّ حسب التصنيف، وافتحها وسجّل فيها مباشرة.</p>
      <div class="gold-rule"></div>
    </div>
    <div id="branches-box">${subjectSkeletonHTML()}</div>
  </section>
  <section class="section home-stages" id="stages" aria-labelledby="stages-title">
    <div class="section-head">
      <span class="section-kicker">المراحل التعليمية</span>
      <h2 id="stages-title">ثلاث مراحل، منظومة واحدة</h2>
      <p>اختر مرحلة ابنك، وستجد مواده ومجموعاته ومتابعته منظمة في مكان واحد.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="stages-grid">
      ${ACADEMIC_STAGES.map((st, i) => `
      <article class="stage-card">
        <span class="stage-ico">${icon(['book','groups','home'][i] || 'book', 'ico-md')}</span>
        <h3>${esc(st.label)}</h3>
        <div class="stage-grades">${st.grades.map((g) => `<span>${esc(g)}</span>`).join('')}</div>
        <p>${st.subjects.length} مادة متاحة في هذه المرحلة، بمجموعات ومواعيد معلنة ومتابعة حضور وتقارير لولي الأمر.</p>
        <a class="btn" href="#register" data-stage-register="${esc(st.label)}">سجّل في ${esc(st.label.replace('المرحلة ', ''))} ←</a>
      </article>`).join('')}
    </div>
  </section>
  <section class="section" style="padding-top:0">
    <div class="two-col">
      <div class="card" id="register">
        <h2>${icon('roles/student', 'ico-head')}طلب تسجيل جديد</h2>
        <p class="muted">طلب تسجيل عام في مَدار — اختر نوعك أولًا، وسيتواصل معك فريق مَدار لتأكيد التسجيل والخطوة التالية.</p>
        <div class="reg-social">
          <button type="button" class="btn-social btn-google" data-google-login><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg><span>المتابعة بجوجل</span></button>
          <button type="button" class="btn-social btn-facebook" disabled aria-disabled="true" title="الاشتراك بفيسبوك قريبًا"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"/></svg><span>المتابعة بفيسبوك</span><em>قريبًا</em></button>
        </div>
        <div class="reg-divider" aria-hidden="true"><span>أو املأ طلب التسجيل يدويًا</span></div>
        <form id="registration-form" data-reg-type="student">
          <div class="field"><label>أنا: <span class="req">*</span></label>
            <select name="request_type" id="reg-type" required>
              <option value="student" selected>طالب</option>
              <option value="teacher">معلم</option>
              <option value="parent">ولي أمر</option>
            </select></div>
          <div class="field" data-reg-field="student-name"><label>اسم الطالب <span class="req">*</span></label>
            <input name="student_name" required autocomplete="off" placeholder="الاسم بالكامل"></div>
          <div class="field" data-reg-field="parent-name"><label>اسم ولي الأمر <span class="req">*</span></label>
            <input name="parent_name" required autocomplete="off" placeholder="الاسم بالكامل"></div>
          <div class="field" data-reg-field="teacher-name" hidden><label>اسم المعلم <span class="req">*</span></label>
            <input name="teacher_name" autocomplete="off" placeholder="الاسم بالكامل"></div>
          <div class="field"><label>رقم الهاتف (واتساب) <span class="req">*</span></label>
            <input name="phone" type="tel" required autocomplete="off" placeholder="01xxxxxxxxx"></div>
          <div class="form-row" data-reg-field="academic">
            <div class="field"><label>المرحلة <span class="req">*</span></label>
              <select name="stage_label" id="reg-stage" required>
                <option value="">— اختر المرحلة —</option>
                ${ACADEMIC_STAGES.map((x) => `<option value="${esc(x.label)}">${esc(x.label)}</option>`).join('')}
              </select></div>
            <div class="field"><label>الصف الدراسي <span class="req">*</span></label>
              <select name="grade_label" id="reg-grade" required disabled>
                <option value="">— اختر المرحلة أولًا —</option>
              </select></div>
          </div>
          <div class="field" id="reg-subject-field" data-reg-field="academic"><label>المادة المطلوبة <span class="req">*</span></label>
            <select name="subject_choice" id="reg-subject" required disabled>
              <option value="">— اختر المرحلة أولًا —</option>
            </select>
            <div id="reg-subject-locked" class="reg-subject-locked" hidden>
              <span id="reg-subject-locked-text"></span>
              <button type="button" id="reg-subject-change" class="btn btn-ghost btn-sm">تغيير المادة</button>
            </div></div>
          <div class="reg-choice" data-reg-field="academic-choice">
            <div class="reg-choice-head"><b>المعلم والمجموعة</b><span>اختياري — أو سيبها علينا</span></div>
            <div class="form-row">
              <div class="field"><label>المعلم المفضل</label>
                <select name="preferred_teacher" id="reg-teacher" disabled>
                  <option value="">لسه مش عارف — حددولي الأنسب</option>
                </select></div>
              <div class="field"><label>المجموعة المفضلة</label>
                <select name="preferred_group" id="reg-group" disabled>
                  <option value="">لسه مش عارف — حددولي الأنسب</option>
                </select></div>
            </div>
            <p class="reg-choice-note" id="reg-choice-note" role="status">اختر المرحلة والصف والمادة أولًا لعرض المعلمين والمجموعات المتاحة.</p>
          </div>
          <div class="field" data-reg-field="teacher-subjects" hidden><label>المادة / المواد التي تدرّسها <span class="req">*</span></label>
            <input name="teacher_subjects" autocomplete="off" placeholder="مثال: رياضيات، فيزياء"></div>
          <div class="field" data-reg-field="teacher-stages" hidden><label>المراحل التي تعمل معها <span class="req">*</span></label>
            <div class="reg-stage-checks">
              ${ACADEMIC_STAGES.map((x) => `<label class="reg-stage-check"><input type="checkbox" name="teacher_stages" value="${esc(x.label)}"> ${esc(x.label.replace('المرحلة ', ''))}</label>`).join('')}
            </div></div>
          <div class="form-row" data-reg-field="teacher-extra" hidden>
            <div class="field"><label>سنوات الخبرة</label>
              <input name="teacher_experience" type="number" min="0" max="60" inputmode="numeric" placeholder="اختياري"></div>
            <div class="field"><label>رابط أعمال / سيرة ذاتية</label>
              <input name="teacher_portfolio" type="url" dir="ltr" placeholder="اختياري — https://…"></div>
          </div>
          <div class="field"><label>ملاحظات</label>
            <textarea name="note" placeholder="أي معلومة تساعدنا في خدمتك أفضل (اختياري)"></textarea></div>
          <label class="consent-check" style="display:flex;gap:10px;align-items:flex-start;line-height:1.8;font-weight:600">
            <input type="checkbox" name="parent_consent" required style="margin-top:6px;width:20px;height:20px;flex:0 0 auto">
            <span id="reg-consent-text">أنا ولي الأمر، أو أرسل الطلب بموافقته، وأوافق على استخدام بيانات الطالب وولي الأمر ورقم الواتساب للتواصل بشأن التسجيل والمجموعة والمتابعة فقط، كما هو موضح في <a href="#privacy">سياسة الخصوصية</a>.</span>
          </label>
          <button type="submit" class="btn btn-gold btn-block btn-lg" ${CONFIGURED ? '' : 'disabled'}>إرسال طلب التسجيل</button>
        </form>
      </div>
      <div class="card" id="auth">
        <div id="auth-box"></div>
      </div>
    </div>
  </section>
  <section class="section home-knowledge knowledge-v2" id="knowledge" aria-labelledby="knowledge-title">
    <div class="knowledge-shell">
      <div class="knowledge-hero">
        <div class="knowledge-copy">
          <span class="section-kicker knowledge-kicker" dir="ltr">PUBLIC LIBRARY</span>
          <h2 id="knowledge-title">المكتبة العامة — مركز معلوماتك الخاص</h2>
          <p>معلومات عامة للكل، مش للطالب بس: كل أقسام الحياة وكل العلوم وكل الكتب، مترتبة ومتظبطة في قسم خاص بيها. وأول قسم حي فيها دلوقتي هو قسم التاريخ.</p>
          <div class="knowledge-actions">
            <a class="btn home-btn-teal" href="/history">🔵⭐ ادخل قسم التاريخ</a>
            <a class="btn btn-outline home-btn-outline" href="#knowledge-fields">استكشف المكتبة العامة</a>
            <a class="btn btn-outline home-btn-outline" href="#howto">كيف تستخدم مَدار؟</a>
          </div>
          <a class="knowledge-faq-link" href="#faq">الأسئلة الشائعة <span aria-hidden="true">←</span></a>
        </div>
        <div class="knowledge-visual">${KNOWLEDGE_VISUAL}</div>
      </div>

      <div class="knowledge-history" id="knowledge-history">
        <a class="knowledge-history-card" href="/history" aria-label="قسم التاريخ في المكتبة العامة: التاريخ كما يجب أن يكون">
          <img src="assets/history/giza.jpg" alt="أهرامات الجيزة وأبو الهول" loading="lazy" decoding="async" />
          <span class="knowledge-history-body">
            <span class="knowledge-eyebrow">المكتبة العامة ← التاريخ · أول قسم حي</span>
            <strong>🔵⭐ التاريخ كما يجب أن يكون</strong>
            <span>من أول حجر وُضع، إلى آخر حقيقة كُشفت: 12 محطة حكايات، خط زمن 34 طبقة من 700 ألف سنة، خريطة 20 موقعًا، ومواجهة 13 خرافة — وكل معلومة بمصدرها.</span>
            <span class="knowledge-history-stats"><b>12</b> محطة · <b>34</b> طبقة زمن · <b>20</b> موقعًا · <b>13</b> ادعاءً</span>
            <em>ابدأ الرحلة ←</em>
          </span>
        </a>
      </div>

      <div class="knowledge-fields" id="knowledge-fields">
        <div class="knowledge-subhead">
          <div>
            <span class="knowledge-eyebrow">مجالات المكتبة العامة</span>
            <h3>استكشف أقسام المكتبة العامة</h3>
            <p>قسم التاريخ متاح الآن، وباقي الأقسام الحياتية والعلمية نُحضّرها ونرتبها لتكون مرجعك اليومي داخل مدار 101.</p>
          </div>
          <span class="knowledge-preparing">التاريخ متاح · الباقي قيد الإعداد</span>
        </div>
        <div class="knowledge-fields-grid">${knowledgeFieldCards()}</div>
      </div>

      <div class="knowledge-content" id="knowledge-content">
        <div class="knowledge-subhead">
          <div>
            <span class="knowledge-eyebrow">أحدث ما يُنشر</span>
            <h3>من المكتبة العامة</h3>
            <p>تظهر هنا المقالات المنشورة فعليًا فقط، مرتبة من الأحدث إلى الأقدم.</p>
          </div>
        </div>
        ${knowledgeArticleCards()}
      </div>
    </div>
  </section>
  <section class="home-podcast" id="podcast" aria-labelledby="podcast-title">
    <div class="podcast-inner">
      <div class="podcast-copy">
        <span class="podcast-kicker"><svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg><span dir="ltr">MADAR PODCAST</span></span>
        <h2 id="podcast-title">مَدار بودكاست</h2>
        <p class="podcast-tagline">المعرفة لا تُقرأ فقط... بل تُسمع.</p>
        <p class="podcast-lead">منصة صوتية ضمن منظومة مَدار، بهوية بنفسجية مستقلة وتجربة استماع مخصصة.</p>
        <div class="podcast-actions">
          <a class="btn podcast-btn" href="/podcast">اكتشف مَدار بودكاست</a>
          <a class="btn podcast-btn-ghost" href="/podcast">البرامج والحلقات</a>
        </div>
      </div>
      <div class="podcast-stage" role="status">
        <img class="podcast-cover" src="assets/podcast-mic.jpg" alt="ميكروفون مَدار بودكاست" loading="lazy" />
        <div class="podcast-wave" aria-hidden="true">${'<span></span>'.repeat(28)}</div>
        <h3>الحلقات قيد الإعداد</h3>
        <p>لا توجد حلقات منشورة بعد، لذلك لا نعرض مشغّلًا أو حلقات تجريبية. عند نشر أول حلقة ستظهر هنا للاستماع مباشرة.</p>
      </div>
    </div>
  </section>
  <section class="section home-features" id="features">
    <div class="section-head">
      <span class="section-kicker" dir="ltr">MADAR EXPERIENCE</span>
      <h2>تجربة منظمة من أول خطوة</h2>
      <p>منظومة خدمات متكاملة للأسرة والمعلم والإدارة وكل مستفيد، في مدار واحد واضح.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="features-grid">
      <article>${icon('profile','ico-feature')}<h3>طلب التسجيل العام</h3><p>طلب واحد للطالب والمعلم وولي الأمر يصل للإدارة مباشرة.</p><a href="#register">اطلب التسجيل ←</a></article>
      <article>${icon('groups','ico-feature')}<h3>المجموعات والمواعيد</h3><p>مجموعات منظمة بمواعيد معلنة على بطاقة كل مجموعة.</p><a href="#branches">استكشف المواد ←</a></article>
      <article>${icon('attendance','ico-feature')}<h3>الحضور والغياب</h3><p>تسجيل حضور وغياب ومتابعة فورية داخل مَدار.</p><a href="#howto">كيف تعمل المتابعة؟ ←</a></article>
      <article>${icon('payments','ico-feature')}<h3>اشتراكات المنصة</h3><p>باقات للمعلمين وباقات مكتبة للطلاب وأولياء الأمور.</p><a href="/pricing">الأسعار والباقات ←</a></article>
      <article>${icon('reports','ico-feature')}<h3>متابعة تقدم الطلاب</h3><p>لوحات للطالب وولي الأمر والمعلم حسب الصلاحية.</p><a href="/login">تسجيل الدخول ←</a></article>
      <article>${icon('chat','ico-feature')}<h3>تقارير أولياء الأمور</h3><p>تقارير حضور ومتابعة تصل ولي الأمر أولًا بأول.</p><a href="#howto">طريقة الاستخدام ←</a></article>
    </div>
  </section>
  <section class="section" id="howto" style="padding-top:0">
    <div class="section-head">
      <h2>طريقة استخدام مَدار والتسجيل</h2>
      <p>خطوات واضحة لكل دور — اختر دورك وامشِ على الخطوات بالترتيب.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="howto-grid">
      <article class="howto-card">
        <h3>الطالب</h3>
        <ol>
          <li>من «مواد مَدار» اضغط المادة التي تريدها، أو املأ «طلب تسجيل جديد» مباشرة.</li>
          <li>اختر المرحلة (ابتدائية/إعدادية/ثانوية) ثم الصف ثم المادة، واكتب اسمك واسم ولي الأمر ورقم واتساب.</li>
          <li>أرسل الطلب — سيصل لإدارة مَدار ولمعلم المادة، وسيتواصل معك فريق مَدار لتأكيد التسجيل والمجموعة.</li>
          <li>أنشئ حسابًا من «إنشاء حساب جديد» واختر «طالب» بنفس بياناتك، وبعد ربط الإدارة لحسابك ستفتح لوحتك: مجموعاتك ومواعيدها وحضورك واشتراكاتك والدروس والامتحانات.</li>
          <li>الشروحات والتنزيلات تجدها في صفحة كل مادة من زر «الشروحات والتنزيلات».</li>
        </ol>
        <a class="btn btn-gold btn-sm" href="#register">ابدأ طلب التسجيل</a>
      </article>
      <article class="howto-card">
        <h3>ولي الأمر</h3>
        <ol>
          <li>سجّل ابنك من «طلب تسجيل جديد» واكتب رقم واتساب صحيحًا للتواصل.</li>
          <li>أنشئ حسابًا من «إنشاء حساب جديد» واختر «ولي أمر» واكتب اسم ابنك لتسهيل الربط.</li>
          <li>بعد اعتماد الإدارة وربط حسابك بابنك، تابع من لوحتك: مجموعاته ومواعيدها وحضوره وغيابه واشتراكاته.</li>
          <li>تقارير الحضور والغياب تصل داخل مَدار، ورسائل الواتساب يرسلها المعلم أو الإدارة بأنفسهم.</li>
        </ol>
        <a class="btn btn-gold btn-sm" href="/signup?type=parent">إنشاء حساب ولي أمر</a>
      </article>
      <article class="howto-card">
        <h3>المعلم</h3>
        <ol>
          <li>أنشئ حسابًا من «إنشاء حساب جديد» واختر «معلم جديد» وحدد مادتك الأساسية.</li>
          <li>طلبك يصل لمدير مَدار في «الحسابات»؛ بعد اعتماده وربط حسابك بمادتك تفتح لوحة تحكم المعلم.</li>
          <li>من صفحة مادتك اضغط «لوحة تحكم المعلم» وأدخل الرمز السري: طلبات مادتك، مجموعاتك ومواعيدها وطلابها، رفع الشروحات وملفاتك وصورتك.</li>
          <li>سجّل الحضور والغياب من لوحتك، وأرسل تقرير ولي الأمر بالواتساب من الزر الجاهز.</li>
          <li>صلاحيتك لقسم مادتك فقط، وزر «العودة إلى مَدار» يرجعك للصفحة العامة دون تسجيل خروج.</li>
        </ol>
        <a class="btn btn-gold btn-sm" href="/signup?type=teacher">إنشاء حساب معلم</a>
      </article>
      <article class="howto-card">
        <h3>مدير مَدار</h3>
        <ol>
          <li>ادخل من رابط «دخول مدير مَدار» في تذييل الصفحة أو أسفل نافذة تسجيل الدخول، بالميل وكلمة المرور والرمز السري، فتفتح لوحة الإدارة الرئيسية.</li>
          <li>من لوحة التحكم تابع طلبات التسجيل والحسابات الجديدة ومن لم يسجل حسابًا بعد وأحدث النشاطات.</li>
          <li>«إدارة المواد والمجموعات»: زر إدارة على بطاقة كل مادة وكل مدرس يدخلك مجموعاته ومواعيده وطلابه وملفاته وطلباته.</li>
          <li>اعتمد المعلمين واربط الحسابات من «الحسابات»، وراجع الملفات والماليات والحضور من أقسامها.</li>
          <li>«العودة إلى مَدار» يرجعك للصفحة العامة مع بقاء دخولك، و«لوحة الإدارة» يعيدك للوحة دون رمز جديد في نفس الجلسة.</li>
        </ol>
        ${state.profile ? panelReturnBtn('btn-sm') : '<button type="button" class="manager-link" data-admin-entry>دخول مدير مَدار</button>'}
      </article>
    </div>
  </section>
  <section class="section" id="faq" style="padding-top:0">
    <div class="section-head">
      <h2>الأسئلة الشائعة</h2>
      <p>إجابات سريعة عن التسجيل والدخول والمواد والمجموعات والملفات والمتابعة.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="faq-list">
      <details><summary>كيف أسجّل ابني في مادة؟</summary>
        <p>من «مواد مَدار» اضغط المادة، أو املأ «طلب تسجيل جديد» واختر نوعك (طالب/معلم/ولي أمر) ثم بياناتك، واضغط «إرسال طلب التسجيل». يصل الطلب لإدارة مَدار، وسيتواصل معك فريق مَدار لتأكيد التسجيل والخطوة التالية.</p></details>
      <details><summary>ما الفرق بين طلب التسجيل وإنشاء الحساب؟</summary>
        <p>طلب التسجيل هو طلب التحاق الطالب بمادة، وتصل نتيجته بالتواصل معك. إنشاء الحساب هو حساب دخولك لمَدار (طالب/معلم جديد/ولي أمر) لمتابعة اللوحة بعد اعتماد الإدارة وربط حسابك ببياناتك.</p></details>
      <details><summary>أنشأت حسابًا ولم تفتح لوحتي، لماذا؟</summary>
        <p>لأن الحساب يحتاج اعتماد مدير مَدار وربطه ببياناتك من قسم «الحسابات» — خاصة المعلم الجديد وولي الأمر. بعد الربط سجّل دخولك وستفتح لوحتك حسب دورك.</p></details>
      <details><summary>ما المواد والمراحل المتاحة؟</summary>
        <p>مَدار للمراحل الابتدائية والإعدادية والثانوية، وموادها ظاهرة كلها في قسم «مواد مَدار» — منها اللغة العربية والإنجليزية والفرنسية (فرع «الجنرال») والألمانية والإيطالية والإسبانية والرياضيات والعلوم والفيزياء والكيمياء والأحياء والتاريخ والجغرافيا وغيرها. اضغط أي مادة لفتح صفحتها والتسجيل فيها.</p></details>
      <details><summary>كيف أعرف مواعيد مجموعتي؟</summary>
        <p>مواعيد كل مجموعة مكتوبة على بطاقتها في صفحة المادة، وللطالب وولي الأمر داخل اللوحة في «مجموعاتي/أبنائي» بعد تسجيل الدخول وربط الحساب.</p></details>
      <details><summary>أين أجد الشروحات والملفات؟</summary>
        <p>في صفحة كل مادة من زر «الشروحات والتنزيلات» — عرض وتنزيل مباشر. المعلم يرفع ملفات مادته من «رفع مواد / شروحات» أو من لوحة تحكمه، ومدير مَدار يراجع ملفات كل المواد من لوحته.</p></details>
      <details><summary>كيف أتابع حضور ابني وغيابه واشتراكاته؟</summary>
        <p>بحساب ولي الأمر بعد ربطه بابنك: لوحتك تعرض مجموعاته وحضوره وغيابه واشتراكاته وإشعارات مَدار. عند تسجيل غياب يصل إشعار داخل مَدار، ورسالة الواتساب يرسلها المعلم أو الإدارة بأنفسهم.</p></details>
      <details><summary>أنا معلم جديد، كيف أبدأ؟</summary>
        <p>أنشئ حسابًا واختر «معلم جديد» وحدد مادتك. بعد اعتماد مدير مَدار وربط حسابك بمادتك، افتح صفحة مادتك واضغط «لوحة تحكم المعلم» وأدخل الرمز السري لإدارة مجموعاتك وطلابك وملفاتك وطلبات مادتك فقط.</p></details>
      <details><summary>ما الرمز السري؟ ولمن هو؟</summary>
        <p>الرمز السري للإدارة والمعلمين فقط قبل فتح لوحاتهما، ويُحفظ على جهازك. الصفحات العامة والتسجيل مفتوحة للجميع بلا رمز.</p></details>
      <details><summary>كيف يدخل مدير مَدار؟ وكيف يرجع للصفحة العامة؟</summary>
        <p>من رابط «دخول مدير مَدار» في تذييل الصفحة أو أسفل نافذة تسجيل الدخول، بالميل وكلمة المرور والرمز السري. ومن لوحة الإدارة زر «العودة إلى مَدار» يرجعه للصفحة العامة مع بقاء دخوله، وزر «لوحة الإدارة» في الأعلى يعيده للوحة مباشرة دون رمز جديد في نفس الجلسة.</p></details>
      <details><summary>أين أجد القرآن والتقويم والمساعد الآلي؟</summary>
        <p>من الأزرار العائمة المنفصلة في جانب الشاشة: «القرآن» بستة قراء، وأيقونة «المساعد الآلي» تفتح المحادثة بالتأشير أو الضغط، و«أدوات» فيها «التقويم» لمواعيد الدراسة والمناسبات. وكل زر قابل للسحب وحفظ مكانه.</p></details>
      <details><summary>نسيت كلمة المرور، ماذا أفعل؟</summary>
        <p>تواصل مع إدارة مَدار من رقم الواتساب المسجل لديها لإعادة تعيين كلمة مرور حسابك، ولا تشارك كلمة مرورك أو الرمز السري مع أي شخص.</p></details>
    </div>
  </section>
  <section class="section" id="privacy" style="padding-top:0">
    <div class="section-head">
      <h2>سياسة الخصوصية وبيانات الطلاب</h2>
      <p>نجمع أقل قدر لازم لتسجيل الطالب ومتابعته، ولا نبيع البيانات ولا نشاركها لأغراض تسويقية.</p>
      <div class="gold-rule"></div>
    </div>
    <div class="card" style="line-height:2">
      <h3>ما الذي نجمعه؟</h3>
      <p>في طلب التسجيل: اسم الطالب، اسم ولي الأمر، رقم واتساب للتواصل، المرحلة والصف والمادة المطلوبة، وملاحظة اختيارية يكتبها ولي الأمر. لا نطلب في طلب التسجيل رقمًا قوميًا أو عنوانًا أو بيانات دفع.</p>
      <h3>لماذا نستخدمه؟</h3>
      <p>للتواصل بشأن طلب التسجيل وتحديد المجموعة، ثم لمتابعة الحضور والغياب والاشتراكات وإرسال تقارير ولي الأمر داخل مَدار. رسائل الواتساب يرسلها المعلم أو الإدارة بأنفسهم.</p>
      <h3>موافقة ولي الأمر</h3>
      <p>إرسال طلب تسجيل طالب أو ولي أمر يتطلب تأكيد أن المرسل هو ولي الأمر أو يرسل بموافقته، وطلب المعلم يتطلب موافقته على التواصل بشأن انضمامه. إن وصلنا طلب دون موافقة ولي الأمر، يمكنه التواصل مع إدارة مَدار لطلب حذف الطلب وبياناته.</p>
      <h3>من يرى البيانات؟</h3>
      <p>إدارة مَدار ترى طلبات التسجيل كلها، ومعلم المادة يرى طلبات مادته فقط. الطالب وولي الأمر يريان بياناتهما المرتبطة بحسابيهما فقط بعد اعتماد الإدارة وربط الحساب. الحماية على الخادم بصلاحيات حسب الدور، لا بمجرد إخفاء الأزرار في الصفحة.</p>
      <h3>استخدام ميزات الذكاء الاصطناعي</h3>
      <p>إذا استخدمت مَدار ميزة ذكاء اصطناعي لمعالجة بيانات الطلاب، فسنوضح نوع البيانات المستخدمة والغرض منها والجهة المقدّمة للخدمة ومدة الاحتفاظ بها، ونستخدم أقل قدر لازم. سنراجع متطلبات موافقة ولي الأمر والتصاريح أو التراخيص وتقييم الأثر المنطبقة قبل الاستخدام، ونوضح طريقة طلب حذف البيانات.</p>
      <h3>الحذف والتصحيح</h3>
      <p>يمكن لولي الأمر طلب تصحيح بيانات ابنه أو حذف طلب لم يكتمل تسجيله بالتواصل مع إدارة مَدار من رقم الواتساب المسجل لديها.</p>
    </div>
  </section>
  <section class="home-cta" aria-labelledby="cta-title">
    <div class="home-cta-inner">
      <img class="cta-logo" src="assets/logo/madar101-v2-lockup-reversed.svg?v=madar101-v2-20261228" alt="" />
      <div>
        <h2 id="cta-title">ابدأ رحلتك مع مدار</h2>
        <p>منظومة واحدة، عوالم متعددة — تعليم ومعرفة وخدمات وأدوات وإبداع في مدار واحد.</p>
      </div>
      <a class="btn btn-lg cta-btn" href="#register">اطلب الانضمام الآن</a>
    </div>
  </section>
  <footer class="footer home-footer" id="contact">
    <div class="pat-101" aria-hidden="true"><div class="pat-101-track"><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span><span>101</span></div></div>
    <div class="footer-grid">
      <div class="footer-brand">
        <img class="footer-logo" src="assets/logo/madar101-v2-lockup-reversed.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101 — One Orbit. Your Whole World." />
        <p>كل عالمك... في مدار واحد: تعليم ومعرفة وخدمات وأدوات وإبداع في منظومة واحدة.</p>
        <p class="footer-tagline" dir="ltr">One Orbit. Your Whole World.</p>
        <p class="footer-credit"><span>صممت بواسطة</span><img src="assets/logo/maz-studio-credit-v1.svg?v=maz-studio-v1-20261220" alt="MAZ studio" width="84" height="36" loading="lazy" /></p>
      </div>
      <nav aria-label="روابط مدار التعليم"><h3>مدار التعليم</h3>
        <a href="#branches">المراحل والمواد والمجموعات</a><a href="#register">اشتراك طالب / ولي أمر / معلم</a><a href="/login">دخول المشتركين</a><a href="/control">لوحة المعلم والإدارة</a><a href="/pricing">الاشتراكات والأسعار</a><a href="#library">مكتبة المادة العلمية</a>
        <a href="#howto">طريقة الاستخدام</a><a href="#faq">الأسئلة الشائعة</a></nav>
      <nav aria-label="روابط المنظومة"><h3>منظومة مَدار</h3>
        <a href="#knowledge">المكتبة العامة</a><a href="/history">🔵⭐ التاريخ كما يجب أن يكون — المكتبة العامة ← التاريخ</a><a href="/maz-library">مكتبة ماز</a><a href="/maz-print">MAZ PRINT</a><a href="https://lemonstore2026-maker.github.io/lemon-platform/">منصة ليمون للعملاء</a><a href="https://lemonstore2026-maker.github.io/lemon-delivery/">ليمون دليفري</a><a href="https://lemonstore2026-maker.github.io/siraj">سِراج</a><a href="https://lemonstore2026-maker.github.io/siraj-prayer">سِراج — مواقيت الصلاة</a><a href="/ai-box">AI BOX مصر</a><a href="https://maz-studio-nine.vercel.app">MAZ studio</a><a href="/podcast">مَدار بودكاست</a>
        <a href="/links">كل روابط مَدار</a>
        ${state.profile && ['admin','teacher'].includes(state.profile.role) ? '<a href="/control">مَدار إدارة | MADAR ADMIN</a>' : ''}</nav>
      <nav aria-label="روابط قانونية وتواصل"><h3>تواصل وخصوصية</h3>
        <a href="#register">تواصل عبر طلب التسجيل</a><a href="#privacy">سياسة الخصوصية</a>
        <a href="/login">تسجيل الدخول</a><a href="/signup">إنشاء حساب</a></nav>
    </div>
    <div class="footer-bottom">
      ${state.profile
        ? `<button type="button" id="admin-entry" class="admin-entry" data-return-panel>${panelReturnLabel()}</button>`
        : `<button type="button" id="admin-entry" class="admin-entry manager-link" data-admin-entry>دخول مدير مَدار</button>`}
      <span>© مدار 101 | MADAR101 — One Orbit. Your Whole World.</span>
    </div>
  </footer>`;

  renderAuthBox();
  /* فلتر «اكتشف الجديد»: يفلتر البطاقات فعليًا حسب التصنيف */
  $$('[data-discover-filter]').forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.discoverFilter;
    $$('[data-discover-filter]').forEach((x) => {
      const on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
    });
    const grid = $('#discover-grid');
    if (grid) grid.classList.toggle('is-filtered', f !== 'all');
    $$('[data-discover-cat]').forEach((card) => {
      const show = f === 'all' || card.dataset.discoverCat === f;
      card.hidden = !show;
      if (show) { card.classList.remove('discover-pop'); void card.offsetWidth; card.classList.add('discover-pop'); }
    });
  }));
  if (window.MadarPlatformSubs) window.MadarPlatformSubs.mountHomeSubs($('#home-subs'));
  bindGlobalSearchButtons();
  const homeHeader = $('#home-header');
  if (homeHeader) {
    const onScroll = () => { if (document.contains(homeHeader)) homeHeader.classList.toggle('is-stuck', window.scrollY > 24); };
    onScroll();
    if (!window.__madarHomeScroll) { window.__madarHomeScroll = true; window.addEventListener('scroll', () => { const h = $('#home-header'); if (h) h.classList.toggle('is-stuck', window.scrollY > 24); }, { passive: true }); }
  }
  /* شريط العروض المتحرك أسفل الهيدر الثابت: ثابت دائمًا بلا زر إغلاق
     (محمود 2026-12-27: «متخليش ليه ايقونة لقفل خليه ثابت») + ضبط إزاحة الأنكورز */
  const ticker = $('#madar-ticker');
  const stickyBar = $('.madar-stickybar');
  const syncStickyOffset = () => {
    if (stickyBar && document.contains(stickyBar)) {
      document.documentElement.style.setProperty('--madar-sticky-h', (stickyBar.offsetHeight + 12) + 'px');
    }
  };
  if (ticker) {
    ticker.hidden = false;
    try { localStorage.removeItem('madar-ticker-closed'); } catch (e) {}
  }
  syncStickyOffset();
  if (!window.__madarStickyResize) { window.__madarStickyResize = true; window.addEventListener('resize', () => { const b = $('.madar-stickybar'); if (b) document.documentElement.style.setProperty('--madar-sticky-h', (b.offsetHeight + 12) + 'px'); }, { passive: true }); }
  /* قوائم الشريط العلوي البريميوم: مراحل (Mega) + خدمات — ضغط/خارج/Esc */
  const navDrops = $$('#home-header .nav-stages, #home-header .hv3-drop');
  const closeNavDrops = (except) => navDrops.forEach((d) => {
    if (d === except) return;
    d.classList.remove('open');
    const b = d.querySelector('button[aria-expanded]'); if (b) b.setAttribute('aria-expanded', 'false');
  });
  navDrops.forEach((d) => {
    const btn = d.querySelector('button[aria-expanded]');
    if (!btn) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !d.classList.contains('open');
      closeNavDrops(d);
      d.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
    d.addEventListener('click', (e) => { if (e.target.closest('a')) { d.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#home-header .nav-stages, #home-header .hv3-drop')) closeNavDrops(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openDrop = navDrops.find((d) => d.classList.contains('open'));
    if (openDrop) { closeNavDrops(); const b = openDrop.querySelector('button[aria-expanded]'); if (b) b.focus(); }
  });
  /* حالة نشطة واضحة لروابط الشريط حسب القسم الحالي */
  const navLinks = $$('#home-header .home-nav > a.nav-link');
  const setActiveNav = () => {
    const h = location.hash || '#top';
    navLinks.forEach((a) => {
      const on = a.getAttribute('href') === h || (h === '#top' && a.getAttribute('href') === '#top');
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  };
  navLinks.forEach((a) => a.addEventListener('click', () => setTimeout(setActiveNav, 0)));
  setActiveNav();
  /* قائمة الهيدر على الشاشات المتوسطة والضيقة: روابط ثانوية في
     قائمة واحدة حتى يبقى الهيدر صفًا واحدًا بلا التفاف. */
  const headMenuToggle = $('#head-menu-toggle');
  const headMenu = $('#head-menu');
  const headMenuBackdrop = $('#head-menu-backdrop');
  const setHeadMenu = (open) => {
    if (!headMenuToggle || !headMenu) return;
    headMenu.classList.toggle('open', open);
    if (headMenuBackdrop) headMenuBackdrop.hidden = !open;
    document.body.classList.toggle('head-menu-lock', open && window.innerWidth <= 1180);
    headMenuToggle.setAttribute('aria-expanded', String(open));
    headMenuToggle.setAttribute('aria-label', open ? 'إغلاق قائمة مَدار' : 'فتح قائمة مَدار');
  };
  if (headMenuToggle && headMenu) {
    headMenuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      setHeadMenu(!headMenu.classList.contains('open'));
    });
    if (headMenuBackdrop) headMenuBackdrop.addEventListener('click', () => setHeadMenu(false));
    headMenu.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) setHeadMenu(false);
    });
    document.addEventListener('click', (e) => {
      if (document.contains(headMenu) && !e.target.closest('.topbar-public')) setHeadMenu(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.contains(headMenu) && headMenu.classList.contains('open')) {
        setHeadMenu(false);
        headMenuToggle.focus();
      }
    });
  }
  const setAuthTab = (tab) => {
    state.publicTab = tab;
    $$('#auth [data-tab]').forEach((x) => x.classList.toggle('active', x.dataset.tab === tab));
    renderAuthBox();
  };
  $$('#auth [data-tab]').forEach((b) => b.addEventListener('click', () => setAuthTab(b.dataset.tab)));
  $$('[data-auth-tab]').forEach((a) => a.addEventListener('click', () => setAuthTab(a.dataset.authTab)));
  /* روابط مباشرة من صفحة الروابط: #signup لإنشاء حساب و#login لتسجيل الدخول */
  const openAuthFromHash = () => {
    if (state.profile) return;
    if (location.hash === '#login') { location.replace('/login'); return; }
    if (location.hash === '#signup') { location.replace('/signup'); }
  };
  openAuthFromHash();
  scrollToHashSection();
  /* مستمع واحد فقط مهما أُعيد رسم الصفحة العامة */
  if (!window.__alManssaHashListener) {
    window.__alManssaHashListener = true;
    window.addEventListener('hashchange', () => {
      if (location.hash === '#podcast-home') { location.replace('/podcast'); return; }
      if (document.querySelector('.podcast-page')) { renderPublic({ keepSession: !!state.profile }); return; }
      if (!state.profile && location.hash === '#login') { location.replace('/login'); return; }
      if (!state.profile && location.hash === '#signup') { location.replace('/signup'); return; }
      scrollToHashSection('smooth');
    });
  }
  /* زر دخول مدير مَدار الخاص: يفتح مباشرة نموذج دخول المدير
     المخصص (إيميل + كلمة مرور + الرمز السري في تدفق واحد).
     الصفحات العامة نفسها مفتوحة بلا بوابة رمز. */
  $$('[data-admin-entry]').forEach((b) => b.addEventListener('click', () => openManagerLogin()));
  $$('[data-return-panel]').forEach((b) => b.addEventListener('click', () => returnToPanel()));
  $$('[data-public-logout]').forEach((b) => b.addEventListener('click', () => logout()));
  /* أزرار شريط المزايا: المواد قسم عام، والباقي بعد تسجيل الدخول */
  $$('[data-feature]').forEach((b) => b.addEventListener('click', () => {
    const feature = b.dataset.feature;
    if (feature === 'subjects') {
      const el = $('#branches');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (state.profile) { /* مسجل أصلًا: افتح قسمه مباشرة */
      setPendingFeature(feature);
      applyPendingFeature(state.profile.role);
      go(state.view);
      return;
    }
    setPendingFeature(feature);
    setAuthTab('login');
    const auth = $('#auth');
    if (auth) auth.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(`«${FEATURE_LABEL[feature]}» قسم داخل مَدار — سجّل دخولك أو أنشئ حسابًا جديدًا وستصل إليه مباشرة.`);
  }));
  $('#brand-home').addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('#registration-form').addEventListener('submit', submitRegistration);
  $$('[data-google-login]').forEach((b) => b.addEventListener('click', async () => {
    if (!sb) { toastErr('الاشتراك بجوجل غير متاح حاليًا — املأ طلب التسجيل يدويًا.'); return; }
    b.disabled = true;
    const label = b.querySelector('span');
    if (label) label.textContent = 'جارٍ التحويل إلى جوجل…';
    try {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + '/login?oauth=1',
          queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
    } catch (err) {
      toastErr('تعذّر بدء الاشتراك بجوجل — قد لا يكون مفعّلًا بعد من الإدارة، أو املأ طلب التسجيل يدويًا.', err);
      b.disabled = false;
      if (label) label.textContent = 'المتابعة بجوجل';
    }
  }));
  setupRegType();
  setupRegAcademic();

  if (!CONFIGURED) {
    renderSubjectButtons(publicSubjects());
    if (!userInteracted) { openAuthFromHash(); scrollToHashSection(); }
    return;
  }
  try {
    await loadCoreData();
  } catch (err) {
    toastErr('تعذّر تحميل المواد من قاعدة البيانات، وتظهر القائمة الأساسية', err);
  }
  renderSubjectButtons(publicSubjects());
  syncRegAcademic(true);
  /* شبكة المواد غيّرت طول الصفحة: أعد الوصول لقسم الرابط المباشر */
  if (!userInteracted) { openAuthFromHash(); scrollToHashSection(); }
}

/* مواد الصفحة العامة: أسماء المواد مباشرة (بلا كروت فروع).
   تُجمَّع المادة الواحدة عبر المرحلتين في زر واحد، مع الاحتفاظ
   بمعرّف المادة لكل مرحلة لاختيارها في استمارة التسجيل. */
const SUBJECT_ALIAS = { 'الحاسب الآلي وتكنولوجيا المعلومات': 'الحاسب الآلي' };
const subjectDisplayName = (name) => SUBJECT_ALIAS[name] || name;
function publicSubjects() {
  const order = [];
  ACADEMIC_STAGES.forEach((st) => st.subjects.forEach((n) => {
    const d = subjectDisplayName(n);
    if (!order.includes(d)) order.push(d);
  }));
  const byName = new Map();
  const add = (name, stageLabel, subjectId) => {
    const display = subjectDisplayName(name);
    if (!byName.has(display)) byName.set(display, { name: display, byStage: {} });
    if (stageLabel && !(stageLabel in byName.get(display).byStage)) {
      byName.get(display).byStage[stageLabel] = subjectId || '';
    }
  };
  const activeBranchIds = new Set(state.branches.filter((b) => b.is_active !== false).map((b) => String(b.id)));
  const dbSubjects = state.subjects.filter((x) => !x.branch_id || !state.branches.length || activeBranchIds.has(String(x.branch_id)));
  /* المواد المحلية أولًا ثم قاعدة البيانات فوقها: أي مادة دراسية
     تظهر دائمًا حتى لو لم تُبذر بعد في قاعدة البيانات. */
  ACADEMIC_STAGES.forEach((st) => st.subjects.forEach((n) => add(n, st.label, '')));
  dbSubjects.forEach((x) => {
    const stages = x.stage_label ? [x.stage_label]
      : ACADEMIC_STAGES.filter((st) => st.subjects.some(
          (n) => subjectDisplayName(n) === subjectDisplayName(x.name_ar))).map((st) => st.label);
    (stages.length ? stages : [null]).forEach((stage) => {
      const display = subjectDisplayName(x.name_ar);
      if (!byName.has(display)) byName.set(display, { name: display, byStage: {} });
      if (stage) byName.get(display).byStage[stage] = x.id;
    });
  });
  return [...byName.values()].sort((a, b) => {
    const ia = order.indexOf(a.name), ib = order.indexOf(b.name);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.name.localeCompare(b.name, 'ar');
  });
}
const normalizeArabic = (t) => String(t || '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .toLowerCase().trim();
const subjectExplorer = { all: [], q: '', cat: 'all' };
function subjectMatches(x) {
  const { q, cat } = subjectExplorer;
  if (cat !== 'all' && subjectCategoryOf(x.name).id !== cat) return false;
  if (!q) return true;
  const hay = normalizeArabic(x.name + ' ' + (SUBJECT_DESC[x.name] || ''));
  return normalizeArabic(q).split(/\s+/).every((w) => hay.includes(w));
}
function subjectShelfHTML(title, items, badgeOf) {
  if (!items.length) return '';
  return `<div class="subject-shelf">
    <h3 class="subject-shelf-title">${esc(title)}</h3>
    <div class="subject-shelf-row" role="list" aria-label="${esc(title)}">
      ${items.map((x) => SubjectCard(x, { compact: true, badge: badgeOf ? badgeOf(x) : '' })).join('')}
    </div>
  </div>`;
}
function renderSubjectShelves() {
  const host = $('#subject-shelves');
  if (!host) return;
  const byName = new Map(subjectExplorer.all.map((x) => [x.name, x]));
  const pick = (names) => names.map((n) => byName.get(n)).filter(Boolean);
  const visits = subjectVisits();
  const most = Object.entries(visits)
    .filter(([n, c]) => byName.has(n) && c > 0)
    .sort((a, b) => b[1] - a[1]).slice(0, 6);
  const browsing = !subjectExplorer.q && subjectExplorer.cat === 'all';
  host.innerHTML = !browsing ? '' :
    subjectShelfHTML('المفضلة', pick(subjectFavs())) +
    subjectShelfHTML('زرتها مؤخرًا', pick(subjectRecent().map((r) => r && r.name).slice(0, 6))) +
    subjectShelfHTML('الأكثر استخدامًا', pick(most.map(([n]) => n)),
      (x) => 'زُرتها ' + visits[x.name] + (visits[x.name] === 1 ? ' مرة' : ' مرات'));
  bindSubjectCards(host);
}
function bindSubjectCards(scope) {
  $$('[data-register-subject]', scope).forEach((btn) => btn.addEventListener('click', () => {
    const item = subjectExplorer.all.find((x) => x.name === btn.dataset.registerSubject);
    $$('.subject-btn').forEach((b) => b.classList.toggle('selected', b.dataset.registerSubject === btn.dataset.registerSubject));
    if (item) {
      const stages = ACADEMIC_STAGES.map((st) => st.label)
        .filter((label) => label in item.byStage);
      const current = $('#reg-stage') && $('#reg-stage').value;
      /* مادة مشتركة تظهر مرة واحدة: إن كان المستخدم اختار مرحلة
         تُدرَّس فيها نبقي اختياره، وإلا أبكر مرحلة — وقابلة للتغيير
         في الاستمارة قبل الإرسال، فلا مرحلة خاطئة مثبّتة. */
      const stage = stages.includes(current) ? current : stages[0];
      if (stage && $('#reg-stage')) {
        $('#reg-stage').value = stage;
        syncRegAcademic(false);
        const wantedId = item.byStage[stage];
        const sel = $('#reg-subject');
        const match = [...sel.options].find((o) =>
          (wantedId && String(o.value) === String(wantedId)) ||
          subjectDisplayName(o.dataset.subjectName || '') === item.name);
        if (match) sel.value = match.value;
      }
    }
    const reg = document.getElementById('register');
    if (reg) reg.scrollIntoView({ behavior: 'smooth' });
    const form = $('#registration-form');
    if (form) form.elements.student_name.focus({ preventScroll: true });
  }));
  $$('[data-subject-fav]', scope).forEach((btn) => btn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    const name = btn.dataset.subjectFav;
    let favs = subjectFavs();
    favs = favs.includes(name) ? favs.filter((n) => n !== name) : [name, ...favs];
    lsSave('madar-subject-favs', favs);
    $$('[data-subject-fav]').forEach((b) => {
      const on = favs.includes(b.dataset.subjectFav);
      b.classList.toggle('is-fav', on);
      b.setAttribute('aria-pressed', String(on));
      b.innerHTML = heartSVG(on);
    });
    renderSubjectShelves();
  }));
}
function renderSubjectGrid() {
  const grid = $('#subject-grid'), count = $('#subject-count'), clear = $('#subject-clear');
  if (!grid) return;
  const shown = subjectExplorer.all.filter(subjectMatches);
  if (count) count.textContent = shown.length === subjectExplorer.all.length
    ? subjectExplorer.all.length + ' مادة متاحة'
    : 'عرض ' + shown.length + ' من ' + subjectExplorer.all.length + ' مادة';
  if (clear) clear.hidden = !subjectExplorer.q && subjectExplorer.cat === 'all';
  grid.innerHTML = shown.length
    ? `<div class="subject-row" role="list" aria-label="مواد مَدار">${shown.map((x) => SubjectCard(x)).join('')}</div>`
    : `<div class="subject-empty" role="status">
        <b>لا توجد مواد مطابقة</b>
        <span>جرّب كلمة بحث أخرى أو ألغِ التصفية لعرض كل المواد.</span>
        <button type="button" class="btn" id="subject-empty-clear">إلغاء التصفية وعرض الكل</button>
      </div>`;
  bindSubjectCards(grid);
  const emptyClear = $('#subject-empty-clear');
  if (emptyClear) emptyClear.addEventListener('click', clearSubjectFilters);
  renderSubjectShelves();
}
function clearSubjectFilters() {
  subjectExplorer.q = ''; subjectExplorer.cat = 'all';
  const input = $('#subject-search');
  if (input) input.value = '';
  $$('.subject-chip').forEach((c) => {
    const on = c.dataset.subjectCat === 'all';
    c.classList.toggle('is-active', on);
    c.setAttribute('aria-pressed', String(on));
  });
  renderSubjectGrid();
}
function renderSubjectButtons(subjects) {
  const box = $('#branches-box');
  if (!box) return;
  subjectExplorer.all = subjects;
  if (!subjects.length) {
    box.innerHTML = emptyState('لا توجد مواد متاحة بعد', 'ستظهر المواد هنا فور إضافتها من لوحة التحكم.', '<a class="btn" href="#register">سجّل اهتمامك كطالب أو معلم</a>');
    return;
  }
  const catCount = (id) => subjects.filter((x) => subjectCategoryOf(x.name).id === id).length;
  box.innerHTML = `
    <div class="subject-toolbar">
      <label class="subject-search">
        <span class="subject-search-ic" aria-hidden="true">${icon('search', 'ico-sm')}</span>
        <input id="subject-search" type="search" autocomplete="off" enterkeyhint="search"
          placeholder="ابحث عن مادة… مثال: رياضيات، فرنسية، فيزياء"
          aria-label="ابحث عن مادة بالاسم" value="${esc(subjectExplorer.q)}">
      </label>
      <span class="subject-count" id="subject-count" role="status"></span>
      <button type="button" class="subject-clear" id="subject-clear" hidden>إلغاء التصفية ✕</button>
    </div>
    <div class="subject-chips" role="group" aria-label="تصفية المواد حسب التصنيف">
      <button type="button" class="subject-chip${subjectExplorer.cat === 'all' ? ' is-active' : ''}"
        data-subject-cat="all" aria-pressed="${subjectExplorer.cat === 'all'}">كل المواد <b>${subjects.length}</b></button>
      ${SUBJECT_CATEGORIES.map((c) => `
      <button type="button" class="subject-chip${subjectExplorer.cat === c.id ? ' is-active' : ''}"
        data-subject-cat="${c.id}" aria-pressed="${subjectExplorer.cat === c.id}"
        style="--subj-tint:${c.tint};--subj-accent:${c.accent}">${esc(c.label)} <b>${catCount(c.id)}</b></button>`).join('')}
    </div>
    <div id="subject-shelves"></div>
    <div id="subject-grid"></div>`;
  const input = $('#subject-search');
  input.addEventListener('input', () => { subjectExplorer.q = input.value; renderSubjectGrid(); });
  $$('.subject-chip', box).forEach((chip) => chip.addEventListener('click', () => {
    subjectExplorer.cat = chip.dataset.subjectCat;
    $$('.subject-chip', box).forEach((c) => {
      const on = c === chip;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', String(on));
    });
    renderSubjectGrid();
  }));
  $('#subject-clear').addEventListener('click', clearSubjectFilters);
  renderSubjectGrid();
}

/* خيارات المادة لمرحلة: من قاعدة البيانات إن توفرت، وإلا من
   الهيكل الأكاديمي المدمج حتى لا تكون القائمة فارغة أبدًا. */
function regSubjectOptionsHTML(stageLabel, gradeLabel) {
  const stageNames = subjectsForGrade(stageByLabel(stageLabel), gradeLabel)
    .map((n) => subjectDisplayName(n));
  const dbSubjects = state.subjects.filter((x) =>
    stageNames.map(subjectDisplayName).includes(subjectDisplayName(x.name_ar)) &&
    (x.stage_label === stageLabel || !x.stage_label));
  const stage = stageByLabel(stageLabel);
  if (!stage) return '<option value="">— اختر المرحلة أولًا —</option>';
  /* دمج مواد قاعدة البيانات مع مواد المرحلة الأساسية: التسجيل متاح
     لأي مادة حتى لو غابت من البذرة، واسم المادة يصل مع الطلب دائمًا. */
  const seen = new Set(dbSubjects.map((x) => subjectDisplayName(x.name_ar)));
  const localMissing = subjectsForGrade(stage, gradeLabel)
    .filter((n) => !seen.has(subjectDisplayName(n)));
  return '<option value="">— اختر المادة —</option>' +
    dbSubjects.map((x) =>
      `<option value="${esc(x.id)}" data-branch-id="${esc(x.branch_id || '')}" data-subject-name="${esc(x.name_ar)}">${esc(x.name_ar)}</option>`).join('') +
    localMissing.map((name) =>
      `<option value="local|${esc(name)}" data-branch-id="" data-subject-name="${esc(name)}">${esc(name)}</option>`).join('');
}

/* مادة مقفولة عند التسجيل من صفحة المادة: تظهر كشارة ثابتة بدل
   قائمة فارغة، والمرحلة مضبوطة على مرحلة المادة والصف قابل للاختيار. */
let lockedRegSubject = null;
function subjectStages(name) {
  const display = subjectDisplayName(name);
  const fromDb = state.subjects
    .filter((x) => subjectDisplayName(x.name_ar) === display && x.stage_label)
    .map((x) => x.stage_label);
  const fromLocal = ACADEMIC_STAGES
    .filter((st) => st.subjects.some((n) => subjectDisplayName(n) === display))
    .map((st) => st.label);
  const found = new Set([...fromDb, ...fromLocal]);
  return ACADEMIC_STAGES.map((st) => st.label).filter((label) => found.has(label));
}
function selectLockedSubjectOption() {
  const subjectSel = $('#reg-subject');
  if (!subjectSel || !lockedRegSubject) return;
  let match = [...subjectSel.options].find((o) =>
    subjectDisplayName(o.dataset.subjectName || '') === lockedRegSubject.name);
  if (!match) {
    const db = state.subjects.find((x) =>
      subjectDisplayName(x.name_ar) === lockedRegSubject.name);
    const opt = document.createElement('option');
    opt.value = db ? db.id : 'local|' + lockedRegSubject.name;
    opt.dataset.branchId = (db && db.branch_id) || '';
    opt.dataset.subjectName = db ? db.name_ar : lockedRegSubject.name;
    opt.textContent = lockedRegSubject.name;
    subjectSel.appendChild(opt);
    match = opt;
  }
  subjectSel.disabled = false;
  subjectSel.value = match.value;
}
function renderLockedSubject() {
  const badge = $('#reg-subject-locked'), sel = $('#reg-subject'), stageSel = $('#reg-stage');
  if (!badge || !sel) return;
  if (!lockedRegSubject) {
    badge.hidden = true; sel.hidden = false;
    if (stageSel) stageSel.disabled = false;
    return;
  }
  $('#reg-subject-locked-text').textContent =
    'المادة: ' + lockedRegSubject.name +
    (lockedRegSubject.title && lockedRegSubject.title !== lockedRegSubject.name
      ? ' — ' + lockedRegSubject.title.replace(' في ' + lockedRegSubject.name, '') : '');
  badge.hidden = false; sel.hidden = true;
  if (stageSel) stageSel.disabled = lockedRegSubject.stages.length === 1;
  selectLockedSubjectOption();
}
function lockRegistrationSubject(name, title) {
  const stageSel = $('#reg-stage');
  if (!stageSel) return;
  const stages = subjectStages(name);
  /* اختيار المستخدم إن كانت المادة تُدرَّس في مرحلته، وإلا أبكر
     مرحلة — والمرحلة قابلة للتغيير ما دامت المادة مشتركة. */
  const stage = stages.includes(stageSel.value) ? stageSel.value : stages[0];
  lockedRegSubject = { name: subjectDisplayName(name), title: title || name, stages };
  if (stage) stageSel.value = stage;
  syncRegAcademic(false);
  renderLockedSubject();
}
function unlockRegistrationSubject() {
  lockedRegSubject = null;
  renderLockedSubject();
  syncRegAcademic(true);
}
window.lockRegistrationSubject = lockRegistrationSubject;

/* اختيار المعلم والمجموعة عند تسجيل الطالب/ولي الأمر.
   البيانات من عرض عام محدود (supabase/registration-teacher-group.sql):
   اسم المعلم والمجموعة والمادة والصف والمواعيد فقط — لا هواتف ولا
   بيانات حساسة. قبل تشغيل SQL تظهر رسالة صادقة والطلب يكمل عادي. */
let regChoiceOptions = null;      // null=لم تُحمّل، []=لا بيانات/غير متاحة
let regChoiceUnavailable = false;
let regChoiceLoading = null;
function loadRegChoiceOptions() {
  if (regChoiceOptions !== null) return Promise.resolve(regChoiceOptions);
  if (regChoiceLoading) return regChoiceLoading;
  if (!sb) { regChoiceOptions = []; regChoiceUnavailable = true; return Promise.resolve([]); }
  regChoiceLoading = sb.from('public_registration_group_options')
    .select('group_id,group_name,grade_label,schedule_text,subject_id,subject_name,stage_label,teacher_id,teacher_name')
    .order('group_name')
    .then(({ data, error }) => {
      if (error) { regChoiceUnavailable = true; regChoiceOptions = []; }
      else regChoiceOptions = data || [];
      regChoiceLoading = null;
      return regChoiceOptions;
    })
    .catch(() => { regChoiceUnavailable = true; regChoiceOptions = []; regChoiceLoading = null; return []; });
  return regChoiceLoading;
}
function regChoiceMatches() {
  const subjectSel = $('#reg-subject'), gradeSel = $('#reg-grade');
  const opt = subjectSel && subjectSel.selectedOptions[0];
  const subjectId = subjectSel && !String(subjectSel.value).startsWith('local|')
    ? subjectSel.value : '';
  const subjectNameSel = opt ? subjectDisplayName(opt.dataset.subjectName || '') : '';
  const grade = gradeSel ? gradeSel.value : '';
  if (!subjectNameSel || !grade || !Array.isArray(regChoiceOptions)) return [];
  return regChoiceOptions.filter((x) =>
    ((subjectId && String(x.subject_id) === String(subjectId)) ||
     subjectDisplayName(x.subject_name || '') === subjectNameSel) &&
    (!x.grade_label || x.grade_label === grade));
}
function syncRegChoice(keepTeacher) {
  const teacherSel = $('#reg-teacher'), groupSel = $('#reg-group'), note = $('#reg-choice-note');
  if (!teacherSel || !groupSel || !note) return;
  const subjectSel = $('#reg-subject'), gradeSel = $('#reg-grade');
  const prevTeacher = keepTeacher ? teacherSel.value : '';
  const prevGroup = keepTeacher ? groupSel.value : '';
  const unsure = '<option value="">لسه مش عارف — حددولي الأنسب</option>';
  if (!subjectSel || !subjectSel.value || !gradeSel || !gradeSel.value) {
    teacherSel.innerHTML = unsure; groupSel.innerHTML = unsure;
    teacherSel.disabled = true; groupSel.disabled = true;
    note.textContent = 'اختر المرحلة والصف والمادة أولًا لعرض المعلمين والمجموعات المتاحة.';
    return;
  }
  if (regChoiceOptions === null) {
    teacherSel.innerHTML = unsure; groupSel.innerHTML = unsure;
    teacherSel.disabled = true; groupSel.disabled = true;
    note.textContent = 'جارٍ تحميل المعلمين والمجموعات المتاحة…';
    loadRegChoiceOptions().then(() => syncRegChoice(true));
    return;
  }
  const matches = regChoiceMatches();
  if (!matches.length) {
    teacherSel.innerHTML = unsure; groupSel.innerHTML = unsure;
    teacherSel.disabled = true; groupSel.disabled = true;
    note.textContent = regChoiceUnavailable
      ? 'اختيار المعلم والمجموعة غير متاح للعرض الآن — أرسل الطلب عادي وستحدد إدارة مَدار الأنسب معك.'
      : 'لا توجد مجموعات معلنة لهذه المادة والصف بعد — أرسل الطلب عادي وستحدد إدارة مَدار الأنسب معك، والمعلم يقدر يسجّل كمعلم من إنشاء حساب.';
    return;
  }
  const teachers = [];
  matches.forEach((x) => {
    if (x.teacher_id && x.teacher_name &&
        !teachers.some((t) => String(t.id) === String(x.teacher_id)))
      teachers.push({ id: x.teacher_id, name: x.teacher_name });
  });
  teacherSel.innerHTML = unsure + teachers.map((t) =>
    `<option value="${esc(t.id)}" data-teacher-name="${esc(t.name)}">${esc(t.name)}</option>`).join('');
  teacherSel.disabled = !teachers.length;
  if (prevTeacher && teachers.some((t) => String(t.id) === prevTeacher))
    teacherSel.value = prevTeacher;
  const groups = matches.filter((x) =>
    !teacherSel.value || String(x.teacher_id || '') === teacherSel.value);
  groupSel.innerHTML = unsure + groups.map((g) =>
    `<option value="${esc(g.group_id)}" data-group-name="${esc(g.group_name)}" data-teacher-id="${esc(g.teacher_id || '')}" data-teacher-name="${esc(g.teacher_name || '')}" data-schedule="${esc(g.schedule_text || '')}">${esc(g.group_name)}${g.teacher_name ? ' — ' + esc(g.teacher_name) : ''}${g.schedule_text ? ' · ' + esc(g.schedule_text) : ''}</option>`).join('');
  groupSel.disabled = !groups.length;
  if (prevGroup && groups.some((g) => String(g.group_id) === prevGroup))
    groupSel.value = prevGroup;
  note.textContent = (groups.length === 1 ? 'متاحة مجموعة واحدة' : 'متاح ' + groups.length + ' مجموعات') +
    ' لهذه المادة والصف — اختيارك يصل مع الطلب وتؤكده الإدارة معك.';
}
function regChoiceSelection(form) {
  const teacherSel = form.elements.preferred_teacher;
  const groupSel = form.elements.preferred_group;
  const gOpt = groupSel && groupSel.selectedOptions[0];
  const tOpt = teacherSel && teacherSel.selectedOptions[0];
  return {
    teacherId: (gOpt && gOpt.dataset.teacherId) || (teacherSel && teacherSel.value) || null,
    teacherName: (gOpt && gOpt.dataset.teacherName) ||
      (tOpt && tOpt.dataset.teacherName) || null,
    groupId: (groupSel && groupSel.value) || null,
    groupName: (gOpt && gOpt.dataset.groupName) || null,
    schedule: (gOpt && gOpt.dataset.schedule) || null,
  };
}
/* عرض اختيار المعلم/المجموعة في الإدارة (أعمدة جديدة أو من الملاحظات) */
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

function syncRegAcademic(keepSubject) {
  const stageSel = $('#reg-stage'), gradeSel = $('#reg-grade'), subjectSel = $('#reg-subject');
  if (!stageSel || !gradeSel || !subjectSel) return;
  const stage = stageByLabel(stageSel.value);
  const prevGrade = gradeSel.value, prevSubject = subjectSel.value;
  const prevSubjectName = subjectSel.selectedOptions[0]
    ? subjectDisplayName(subjectSel.selectedOptions[0].dataset.subjectName || '') : '';
  gradeSel.disabled = !stage;
  gradeSel.innerHTML = stage
    ? '<option value="">— اختر الصف الدراسي —</option>' +
      stage.grades.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('')
    : '<option value="">— اختر المرحلة أولًا —</option>';
  if (stage && stage.grades.includes(prevGrade)) gradeSel.value = prevGrade;
  subjectSel.disabled = !stage;
  subjectSel.innerHTML = regSubjectOptionsHTML(stageSel.value, gradeSel.value);
  if (prevSubject) subjectSel.value = prevSubject;
  if (!subjectSel.value && prevSubjectName) {
    const match = [...subjectSel.options].find((o) =>
      subjectDisplayName(o.dataset.subjectName || '') === prevSubjectName);
    if (match) subjectSel.value = match.value;
  }
  if (lockedRegSubject) selectLockedSubjectOption();
  syncRegChoice(true);
}

/* طلب التسجيل العام: طالب / معلم / ولي أمر — الحقول تتكيف حسب النوع */
const REG_TYPE_LABEL = { student: 'طالب', teacher: 'معلم', parent: 'ولي أمر' };
function syncRegType() {
  const form = $('#registration-form'), typeSel = $('#reg-type');
  if (!form || !typeSel) return;
  const type = typeSel.value || 'student';
  form.dataset.regType = type;
  const teacher = type === 'teacher';
  const show = (name, on) => $$(`[data-reg-field="${name}"]`, form).forEach((el) => {
    el.hidden = !on;
    $$('input, select, textarea', el).forEach((c) => {
      if (c.name === 'teacher_experience' || c.name === 'teacher_portfolio' || c.name === 'teacher_stages') return;
      c.required = on && c.id !== 'reg-teacher' && c.id !== 'reg-group';
      if (c.id !== 'reg-grade' && c.id !== 'reg-subject') c.disabled = !on;
    });
  });
  show('student-name', !teacher);
  show('parent-name', !teacher);
  show('academic', !teacher);
  show('academic-choice', !teacher);
  show('teacher-name', teacher);
  show('teacher-subjects', teacher);
  show('teacher-stages', teacher);
  show('teacher-extra', teacher);
  /* ولي الأمر يبدأ باسمه ثم اسم الطالب */
  const sn = $('[data-reg-field="student-name"]', form);
  const pn = $('[data-reg-field="parent-name"]', form);
  if (sn && pn) {
    if (type === 'parent') pn.after(sn); else sn.after(pn);
  }
  const consent = $('#reg-consent-text');
  if (consent) consent.innerHTML = teacher
    ? 'أوافق على استخدام بياناتي ورقم الواتساب للتواصل بشأن طلب انضمامي كمعلم في مَدار فقط، كما هو موضح في <a href="#privacy">سياسة الخصوصية</a>.'
    : 'أنا ولي الأمر، أو أرسل الطلب بموافقته، وأوافق على استخدام بيانات الطالب وولي الأمر ورقم الواتساب للتواصل بشأن التسجيل والمجموعة والمتابعة فقط، كما هو موضح في <a href="#privacy">سياسة الخصوصية</a>.';
  if (!teacher) syncRegChoice(true);
}
function setupRegType() {
  const typeSel = $('#reg-type');
  if (!typeSel) return;
  typeSel.addEventListener('change', syncRegType);
  syncRegType();
}
function setupRegAcademic() {
  const stageSel = $('#reg-stage');
  if (!stageSel) return;
  stageSel.addEventListener('change', () => syncRegAcademic(false));
  const gradeSel = $('#reg-grade');
  if (gradeSel) gradeSel.addEventListener('change', () => syncRegAcademic(true));
  $$('[data-stage-register]').forEach((a) => a.addEventListener('click', () => {
    stageSel.value = a.dataset.stageRegister;
    syncRegAcademic(false);
  }));
  const subjectSel = $('#reg-subject');
  if (subjectSel) subjectSel.addEventListener('change', () => syncRegChoice(false));
  const teacherSel = $('#reg-teacher');
  if (teacherSel) teacherSel.addEventListener('change', () => syncRegChoice(true));
  const groupSel = $('#reg-group');
  if (groupSel) groupSel.addEventListener('change', () => {
    const opt = groupSel.selectedOptions[0];
    if (opt && opt.dataset.teacherId && teacherSel) teacherSel.value = opt.dataset.teacherId;
  });
  const changeBtn = $('#reg-subject-change');
  if (changeBtn) changeBtn.addEventListener('click', unlockRegistrationSubject);
  syncRegAcademic(false);
  renderLockedSubject();
}

/* نوع الحساب عند إنشاء حساب جديد: طالب / معلم جديد / ولي أمر.
   الاختيار طلبٌ يراه مدير مَدار في «الحسابات» ليعتمد ويربط —
   لا يمنح أي صلاحيات معلم/إدارة تلقائيًا قبل الاعتماد والربط. */
const SIGNUP_TYPES = {
  admin: { label: 'مدير مَدار', icon: '' },
  student: { label: 'طالب', icon: '' },
  teacher: { label: 'معلم جديد', icon: '' },
  parent: { label: 'ولي أمر', icon: '' },
};
const requestedTypeLabel = (pr) => {
  if (!pr || !SIGNUP_TYPES[pr.requested_role]) return '';
  const parts = [SIGNUP_TYPES[pr.requested_role].label];
  if (pr.requested_subject) parts.push(pr.requested_subject);
  if (pr.requested_stage) parts.push(pr.requested_stage.replace('المرحلة ', ''));
  if (pr.requested_grade) parts.push(pr.requested_grade);
  return parts.join(' — ');
};
/* مواد المعلم: كل مواد مَدار للمراحل الثلاث مع بيان مرحلة كل مادة */
function teacherSubjectOptionsHTML() {
  const short = (label) => label.replace('المرحلة ', '');
  return '<option value="">— اختر المادة التي تدرّسها —</option>' +
    publicSubjects().map((x) => {
      const stages = Object.keys(x.byStage || {});
      const note = stages.length > 1 ? stages.map(short).join(' + ') : stages.length ? short(stages[0]) : '';
      return `<option value="${esc(x.name)}">${esc(x.name)}${note ? ' (' + esc(note) + ')' : ''}</option>`;
    }).join('');
}
function setupSignupType() {
  const form = $('#signup-form');
  if (!form) return;
  const syncStudent = () => {
    const stageSel = form.elements.signup_stage;
    const gradeSel = form.elements.signup_grade;
    const subjectSel = form.elements.signup_subject;
    const stage = stageByLabel(stageSel.value);
    gradeSel.disabled = !stage;
    gradeSel.innerHTML = stage
      ? '<option value="">— اختر الصف الدراسي —</option>' +
        stage.grades.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('')
      : '<option value="">— اختر المرحلة أولًا —</option>';
    subjectSel.disabled = !stage;
    subjectSel.innerHTML = regSubjectOptionsHTML(stageSel.value, gradeSel.value);
  };
  const sync = () => {
    const type = form.elements.account_type.value;
    $$('[data-signup-section]', form).forEach((sec) => {
      const active = sec.dataset.signupSection === type;
      sec.hidden = !active;
      $$('input, select, textarea', sec).forEach((el) => { el.disabled = !active; });
    });
    $$('.signup-type-card', form).forEach((card) =>
      card.classList.toggle('selected', card.dataset.type === type));
    if (type === 'student' && !form.elements.signup_stage.value) {
      form.elements.signup_grade.disabled = true;
      form.elements.signup_subject.disabled = true;
    }
    const note = $('#signup-type-note');
    if (note) note.textContent = type === 'admin'
      ? 'تعيين مدير مَدار مباشرة بالميل والباسورد والرمز السري: يعمل فورًا لو لا يوجد مدير لمَدار بعد. لو يوجد مدير، يبقى طلبك بانتظار اعتماده ولا تُمنح صلاحيات قبل ذلك.'
      : type === 'teacher'
      ? 'حساب المعلم لا يمنح صلاحيات التدريس أو إدارة القسم تلقائيًا: سيراجع مدير مَدار طلبك ويربط حسابك بمادتك من قسم «الحسابات»، وبعدها تفتح لك لوحة تحكم المعلم.'
      : type === 'parent'
        ? 'بعد إنشاء الحساب سيربطه مدير مَدار بسجل ولي الأمر وأبنائك من قسم «الحسابات» لتظهر لك تقاريرهم وإشعاراتهم.'
        : 'بعد إنشاء الحساب سيربطه مدير مَدار بسجل الطالب من قسم «الحسابات» لتظهر لك مجموعاتك وحضورك ودروسك.';
  };
  $$('input[name="account_type"]', form).forEach((r) =>
    r.addEventListener('change', sync));
  form.elements.signup_stage.addEventListener('change', syncStudent);
  syncStudent();
  sync();
}

function renderAuthBox() {
  const box = $('#auth-box');
  if (!box) return;
  if (state.profile) {
    box.innerHTML = `
      <h2>أهلًا، ${esc(state.profile.full_name || '')}</h2>
      <p class="muted">أنت مسجل دخولك كـ<b>${esc(ROLE_LABEL[state.profile.role] || state.profile.role)}</b> وتتصفح مَدار دون تسجيل خروج من لوحتك.</p>
      <button type="button" class="btn btn-outline btn-block btn-lg" data-return-panel>${panelReturnLabel()}</button>
      <button type="button" class="btn btn-outline btn-block" data-public-logout style="margin-top:.6rem">تسجيل الخروج</button>`;
    $$('[data-return-panel]', box).forEach((b) => b.addEventListener('click', () => returnToPanel()));
    $$('[data-public-logout]', box).forEach((b) => b.addEventListener('click', () => logout()));
    return;
  }
  /* الدخول والتسجيل في صفحتين مستقلتين بهوية مَدار (/login و/signup)،
     ومسارات منفصلة لكل نوع حساب — بلا حسابات مدير من التسجيل العام. */
  box.innerHTML = `
    <h2>حسابك في مَدار</h2>
    <p class="muted">سجّل دخولك لتصل إلى لوحتك حسب صلاحياتك، أو أنشئ حسابًا جديدًا كنوع حسابك.</p>
    <a class="btn btn-block btn-lg" href="/login" style="text-decoration:none;text-align:center">تسجيل الدخول</a>
    <div class="signup-type-row" style="grid-template-columns:repeat(3,1fr);margin-top:.8rem">
      <a class="signup-type-card" href="/signup?type=student" style="text-decoration:none"><span>حساب طالب</span></a>
      <a class="signup-type-card" href="/signup?type=teacher" style="text-decoration:none"><span>حساب معلم</span></a>
      <a class="signup-type-card" href="/signup?type=parent" style="text-decoration:none"><span>حساب ولي أمر</span></a>
    </div>
    <p class="manager-login-link">مدير مَدار؟ <button type="button" class="manager-link" data-manager-entry>دخول مدير مَدار</button></p>`;
  const mgr = $('[data-manager-entry]', box);
  if (mgr) mgr.addEventListener('click', () => openManagerLogin());
}

async function submitRegistration(e) {
  e.preventDefault();
  if (!sb) return;
  const f = e.target;
  const type = (f.elements.request_type && f.elements.request_type.value) || 'student';
  const teacher = type === 'teacher';
  const noteText = f.elements.note.value.trim();
  let payload;
  if (teacher) {
    const stages = $$('input[name="teacher_stages"]:checked', f).map((c) => c.value);
    const exp = f.elements.teacher_experience.value.trim();
    const portfolio = f.elements.teacher_portfolio.value.trim();
    const extra = [
      exp ? 'سنوات الخبرة: ' + exp : '',
      portfolio ? 'رابط الأعمال: ' + portfolio : '',
      noteText,
    ].filter(Boolean).join(' — ');
    payload = {
      /* اسم المعلم في student_name (عمود إلزامي) والنوع في أول الملاحظات */
      student_name: f.elements.teacher_name.value.trim(),
      parent_name: null,
      phone: f.elements.phone.value.trim(),
      stage_label: stages.join('، ') || null,
      grade_label: null,
      subject_id: null,
      subject_name: f.elements.teacher_subjects.value.trim() || null,
      branch_id: null,
      note: '[طلب تسجيل: معلم]' + (extra ? ' ' + extra : ''),
      status: 'new',
    };
    if (!payload.student_name || !payload.phone || !payload.subject_name || !stages.length) {
      toastErr('من فضلك أكمل البيانات: اسم المعلم والهاتف والمادة والمراحل التي تعمل معها.');
      return;
    }
  } else {
    const subjectSel = f.elements.subject_choice;
    const subjectOpt = subjectSel.options[subjectSel.selectedIndex];
    const isLocalSubject = String(subjectSel.value).startsWith('local|');
    const choice = regChoiceSelection(f);
    const choiceNote = '[المعلم المطلوب: ' + (choice.teacherName || 'لسه مش عارف') +
      ' | المجموعة المطلوبة: ' + (choice.groupName || 'لسه مش عارف') +
      (choice.schedule ? ' | المواعيد: ' + choice.schedule : '') + ']';
    payload = {
      student_name: f.elements.student_name.value.trim(),
      parent_name: f.elements.parent_name.value.trim(),
      phone: f.elements.phone.value.trim(),
      stage_label: f.elements.stage_label.value || null,
      grade_label: f.elements.grade_label.value || null,
      subject_id: isLocalSubject ? null : (subjectSel.value || null),
      subject_name: (subjectOpt && subjectOpt.dataset.subjectName) || null,
      branch_id: (subjectOpt && subjectOpt.dataset.branchId) || null,
      note: '[طلب تسجيل: ' + REG_TYPE_LABEL[type] + '] ' + choiceNote +
        (noteText ? ' ' + noteText : ''),
      preferred_teacher_id: choice.teacherId,
      preferred_group_id: choice.groupId,
      preferred_teacher_name: choice.teacherName,
      preferred_group_name: choice.groupName,
      preferred_schedule_text: choice.schedule,
      status: 'new',
    };
    if (!payload.student_name || !payload.parent_name || !payload.phone ||
        !payload.stage_label || !payload.grade_label || !payload.subject_name) {
      toastErr('من فضلك أكمل البيانات: الطالب وولي الأمر والهاتف والمرحلة والصف والمادة.');
      return;
    }
  }
  if (!f.elements.parent_consent || !f.elements.parent_consent.checked) {
    toastErr(teacher
      ? 'لإرسال الطلب يلزم تأكيد الموافقة على استخدام البيانات للتواصل بشأن طلب الانضمام.'
      : 'لإرسال الطلب يلزم تأكيد موافقة ولي الأمر على استخدام البيانات للتواصل بشأن التسجيل.');
    return;
  }
  const btn = f.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
  try {
    /* عمود request_type لو أُضيف لاحقًا (supabase/registration-request-type.sql)؛
       بدونه يُحفظ النوع في أول الملاحظات ويُعاد الإرسال من غير العمود */
    /* أعمدة اختيارية (request_type/preferred_*) تأتي من ملفات SQL؛
       قبل تشغيلها يُعاد الإرسال بدون العمود المجهول، والاختيار
       محفوظ أصلًا في الملاحظات فلا يضيع. */
    const attempt = { ...payload, request_type: type };
    let { error } = await sb.from('registration_requests').insert(attempt);
    for (let i = 0; error && i < 8; i++) {
      const m = /(request_type|preferred_teacher_id|preferred_group_id|preferred_teacher_name|preferred_group_name|preferred_schedule_text)/.exec(error.message || '');
      if (!m || !(m[1] in attempt)) break;
      delete attempt[m[1]];
      ({ error } = await sb.from('registration_requests').insert(attempt));
    }
    if (error) throw error;
    f.reset();
    syncRegType();
    lockedRegSubject = null;
    syncRegAcademic(false);
    renderLockedSubject();
    toastOk('تم استلام طلب التسجيل بنجاح سيتواصل معك فريق مَدار قريبًا.');
  } catch (err) {
    toastErr('تعذّر إرسال طلب التسجيل، حاول مرة أخرى', err);
  } finally {
    btn.disabled = false; btn.textContent = 'إرسال طلب التسجيل';
  }
}

async function submitLogin(e) {
  e.preventDefault();
  if (!sb) return;
  const f = e.target;
  const btn = f.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'جارٍ تسجيل الدخول…';
  try {
    const { error } = await sb.auth.signInWithPassword({
      email: f.elements.email.value.trim(),
      password: f.elements.password.value,
    });
    if (error) throw error;
    toastOk('تم تسجيل الدخول، أهلًا بك في مَدار ');
    /* onAuthStateChange سيتولى عرض اللوحة */
  } catch (err) {
    toastErr('تعذّر تسجيل الدخول — تحقق من البريد وكلمة المرور', err);
    btn.disabled = false; btn.textContent = 'تسجيل الدخول';
  }
}

/* ============================================================
   دخول مدير مَدار: زر خاص ونموذج مخصص بعنوانه
   إيميل + كلمة مرور + الرمز السري للإدارة في تدفق واحد،
   وبعد الدخول يتحقق enterApp أن الدور admin قبل فتح اللوحة.
   دخول الطلاب/المعلمين/أولياء الأمور العام كما هو بلا تغيير.
   ============================================================ */
function openManagerLogin(errorMsg, email) {
  const pinReady = Boolean(window.AlManssaPin && window.AlManssaPin.hasPin());
  openModal('دخول مدير مَدار', `
    <div class="manager-login">
      <p class="muted">هذا الدخول خاص بمدير مَدار فقط — سجّل دخولك بحساب المدير
        والرمز السري للإدارة، وستفتح لوحة الإدارة الرئيسية مباشرة.
        الطلاب والمعلمون وأولياء الأمور يدخلون من «تسجيل الدخول» العام.</p>
      <form id="manager-login-form" novalidate>
        <div class="field"><label>البريد الإلكتروني لمدير مَدار <span class="req">*</span></label>
          <input name="email" type="email" required autocomplete="email" dir="ltr"
            style="text-align:left" value="${esc(email || '')}" placeholder="admin@example.com"></div>
        <div class="field"><label>كلمة المرور <span class="req">*</span></label>
          <input name="password" type="password" required autocomplete="current-password"></div>
        <div class="field"><label>${pinReady ? 'الرمز السري للإدارة' : 'عيّن الرمز السري للإدارة (أول مرة)'} <span class="req">*</span></label>
          <input name="pin" type="password" inputmode="numeric" autocomplete="off"
            maxlength="8" placeholder="4–8 أرقام" aria-label="الرمز السري للإدارة">
          ${pinReady ? '' : '<div class="hint">أول مرة على هذا الجهاز: عيّن الرمز السري وسيُطلب في كل دخول للمدير بعد ذلك.</div>'}</div>
        ${pinReady ? '' : `
        <div class="field"><label>تأكيد الرمز السري <span class="req">*</span></label>
          <input name="pin_confirm" type="password" inputmode="numeric" autocomplete="off"
            maxlength="8" placeholder="أعد كتابة الرمز" aria-label="تأكيد الرمز السري"></div>`}
        <p class="manager-login-err" id="manager-login-err" role="alert">${esc(errorMsg || '')}</p>
        <button type="submit" class="btn btn-admin btn-block btn-lg" ${CONFIGURED ? '' : 'disabled'}>دخول مدير مَدار</button>
        <p class="hint">حسابات المديرين لا تُنشأ من التسجيل العام — يعيّنها المدير الرئيسي من قسم «الحسابات» داخل مَدار.</p>
        <button type="button" class="btn btn-ghost btn-block" id="manager-login-general">لست مدير مَدار؟ تسجيل الدخول العام</button>
      </form>
    </div>`);
  $('#manager-login-form').addEventListener('submit', submitManagerLogin);
  $('#manager-login-general').addEventListener('click', () => { location.href = '/login'; });
}
/* زر الفوتر في features.js يفتح نفس النموذج */
window.AlManssaManagerLogin = () => openManagerLogin();

/* تعيين مدير مَدار مباشرة: الاسم + الميل + الباسورد + الرمز السري.
   قاعدة البيانات تقرر: أول مدير يُعيَّن فورًا، وبعد وجود مدير يبقى
   الطلب بانتظار اعتماده (claim_first_admin في supabase/first-admin.sql). */
function openAppointManager(errorMsg) {
  openModal('تعيين مدير مَدار', `
    <div class="manager-login">
      <p class="muted">عيّن مدير مَدار مباشرة بالميل والباسورد والرمز السري —
        بلا أي خطوات إضافية. يعمل فورًا لو لا يوجد مدير لمَدار بعد؛
        لو يوجد مدير، يصل طلبك إليه بانتظار الاعتماد.</p>
      <form id="manager-appoint-form" novalidate>
        <div class="field"><label>اسم مدير مَدار <span class="req">*</span></label>
          <input name="full_name" required autocomplete="name"></div>
        <div class="field"><label>البريد الإلكتروني <span class="req">*</span></label>
          <input name="email" type="email" required autocomplete="email" dir="ltr"
            style="text-align:left" placeholder="admin@example.com"></div>
        <div class="field"><label>كلمة المرور <span class="req">*</span></label>
          <input name="password" type="password" required autocomplete="new-password" minlength="6">
          <div class="hint">6 أحرف على الأقل. لو الحساب موجود أصلًا اكتب كلمة مروره الحالية.</div></div>
        <div class="form-row">
          <div class="field"><label>الرمز السري للإدارة <span class="req">*</span></label>
            <input name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="4–8 أرقام"></div>
          <div class="field"><label>تأكيد الرمز السري <span class="req">*</span></label>
            <input name="pin_confirm" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="أعد كتابة الرمز"></div>
        </div>
        <p class="manager-login-err" id="manager-appoint-err" role="alert">${esc(errorMsg || '')}</p>
        <button type="submit" class="btn btn-admin btn-block btn-lg" ${CONFIGURED ? '' : 'disabled'}>تعيين مدير مَدار</button>
        <button type="button" class="btn btn-ghost btn-block" id="manager-appoint-back">عندي حساب مدير — تسجيل الدخول</button>
      </form>
    </div>`);
  $('#manager-appoint-form').addEventListener('submit', submitAppointManager);
  $('#manager-appoint-back').addEventListener('click', () => openManagerLogin());
}

async function submitAppointManager(e) {
  e.preventDefault();
  if (!sb) return;
  const f = e.target;
  const errEl = $('#manager-appoint-err');
  const btn = f.querySelector('button[type="submit"]');
  const email = f.elements.email.value.trim();
  const fail = (msg) => { if (errEl) errEl.textContent = msg; };
  fail('');
  btn.disabled = true; btn.textContent = 'جارٍ التعيين…';
  try {
    if (window.AlManssaPin && window.AlManssaPin.verify) {
      const pinCheck = await window.AlManssaPin.verify(
        f.elements.pin.value, f.elements.pin_confirm.value);
      if (!pinCheck.ok) { fail(pinCheck.error); return; }
    }
    state.managerLoginEmail = email;
    state.appointManager = true;
    const { data, error } = await sb.auth.signUp({
      email,
      password: f.elements.password.value,
      options: { data: {
        full_name: f.elements.full_name.value.trim(),
        account_type: 'admin',
      } },
    });
    if (error) {
      /* الحساب موجود أصلًا: دخول ثم مطالبة بالتعيين من enterApp */
      const signIn = await sb.auth.signInWithPassword({
        email, password: f.elements.password.value,
      });
      if (signIn.error) {
        state.managerLoginEmail = ''; state.appointManager = false;
        if (window.AlManssaPin && window.AlManssaPin.lock) window.AlManssaPin.lock();
        fail('تعذّر التعيين — تحقق من البريد الإلكتروني وكلمة المرور.');
        return;
      }
      return; /* onAuthStateChange ← enterApp يكمل التعيين */
    }
    if (!data.session) {
      state.managerLoginEmail = ''; state.appointManager = false;
      fail('تم إنشاء الحساب — أكّد بريدك الإلكتروني أولًا، ثم ادخل من «دخول مدير مَدار» وسيكتمل التعيين.');
      return;
    }
    /* onAuthStateChange ← enterApp: يعيّن أول مدير أو يوضح الانتظار */
  } catch (err) {
    state.managerLoginEmail = ''; state.appointManager = false;
    fail('تعذّر تعيين مدير مَدار، حاول مرة أخرى.');
  } finally {
    btn.disabled = false; btn.textContent = 'تعيين مدير مَدار';
  }
}

async function submitManagerLogin(e) {
  e.preventDefault();
  if (!sb) return;
  const f = e.target;
  const errEl = $('#manager-login-err');
  const btn = f.querySelector('button[type="submit"]');
  const email = f.elements.email.value.trim();
  const fail = (msg) => { if (errEl) errEl.textContent = msg; };
  fail('');
  btn.disabled = true; btn.textContent = 'جارٍ التحقق…';
  try {
    /* 1) الرمز السري أولًا، في نفس النموذج */
    if (window.AlManssaPin && window.AlManssaPin.verify) {
      const pinCheck = await window.AlManssaPin.verify(
        f.elements.pin.value,
        f.elements.pin_confirm ? f.elements.pin_confirm.value : '');
      if (!pinCheck.ok) { fail(pinCheck.error); return; }
    }
    /* 2) حساب المدير — enterApp يتحقق أن الدور admin قبل فتح اللوحة */
    state.managerLoginEmail = email;
    const { error } = await sb.auth.signInWithPassword({
      email,
      password: f.elements.password.value,
    });
    if (error) {
      state.managerLoginEmail = '';
      if (window.AlManssaPin && window.AlManssaPin.lock) window.AlManssaPin.lock();
      fail(window.MadarAuth ? window.MadarAuth.errorMessage(error) : 'تعذّر تسجيل دخول مدير مَدار — تحقق من البريد الإلكتروني وكلمة المرور.');
      return;
    }
    toastOk('تم تسجيل دخول مدير مَدار ');
    /* onAuthStateChange ← enterApp: يغلق النموذج ويفتح لوحة الإدارة
       إن كان الدور admin، أو يرفض برسالة واضحة إن لم يكن كذلك. */
  } catch (err) {
    state.managerLoginEmail = '';
    fail('تعذّر تسجيل دخول مدير مَدار، حاول مرة أخرى.');
  } finally {
    btn.disabled = false; btn.textContent = 'دخول مدير مَدار';
  }
}

async function submitSignup(e) {
  e.preventDefault();
  if (!sb) return;
  const f = e.target;
  const type = f.elements.account_type.value;
  const meta = {
    full_name: f.elements.full_name.value.trim(),
    phone: f.elements.phone.value.trim(),
    account_type: type,
  };
  if (type === 'admin') {
    if (window.AlManssaPin && window.AlManssaPin.verify) {
      const pinCheck = await window.AlManssaPin.verify(
        f.elements.admin_pin.value, f.elements.admin_pin_confirm.value);
      if (!pinCheck.ok) { toastErr(pinCheck.error); return; }
    }
  } else if (type === 'teacher') {
    meta.requested_subject = f.elements.teacher_subject.value || '';
    if (!meta.requested_subject) {
      toastErr('من فضلك اختر المادة التي تدرّسها.');
      f.elements.teacher_subject.focus();
      return;
    }
  } else if (type === 'student') {
    const subjectSel = f.elements.signup_subject;
    const subjectOpt = subjectSel.options[subjectSel.selectedIndex];
    meta.requested_stage = f.elements.signup_stage.value || '';
    meta.requested_grade = f.elements.signup_grade.value || '';
    meta.requested_subject = (subjectOpt && subjectOpt.dataset.subjectName) || '';
    if (!meta.requested_stage || !meta.requested_grade || !meta.requested_subject) {
      toastErr('من فضلك أكمل بيانات الطالب: المرحلة والصف والمادة المطلوبة.');
      return;
    }
  } else if (type === 'parent') {
    meta.child_name = f.elements.child_name.value.trim();
  }
  const btn = f.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'جارٍ إنشاء الحساب…';
  try {
    if (type === 'admin') {
      state.managerLoginEmail = f.elements.email.value.trim();
      state.appointManager = true;
    }
    const { data, error } = await sb.auth.signUp({
      email: f.elements.email.value.trim(),
      password: f.elements.password.value,
      options: { data: meta },
    });
    if (error) throw error;
    const pendingMsg = type === 'admin'
      ? 'تم استلام طلب تعيين مدير مَدار لو لا يوجد مدير بعد ستفتح لوحة الإدارة مباشرة، وإلا فطلبك بانتظار اعتماد المدير الحالي.'
      : type === 'teacher'
      ? `تم إنشاء حسابك كمعلم جديد لمادة ${meta.requested_subject} طلبك بانتظار اعتماد مدير مَدار وربط حسابك بمادتك من «الحسابات» — صلاحيات المعلم ولوحة تحكمه تفتح بعد الاعتماد.`
      : type === 'parent'
        ? 'تم إنشاء حسابك كولي أمر سيربطه مدير مَدار بسجلك وأبنائك من «الحسابات» لتظهر لك تقاريرهم.'
        : 'تم إنشاء حسابك كطالب سيربطه مدير مَدار بسجل الطالب من «الحسابات» لتظهر لك مجموعاتك ودروسك.';
    if (data.session) {
      toastOk(pendingMsg);
    } else {
      state.managerLoginEmail = ''; state.appointManager = false;
      toastOk(pendingMsg + ' تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.');
      state.publicTab = 'login';
      renderPublic();
    }
  } catch (err) {
    state.managerLoginEmail = ''; state.appointManager = false;
    toastErr('تعذّر إنشاء الحساب', err);
    btn.disabled = false; btn.textContent = 'إنشاء الحساب';
  }
}

/* العودة لمَدار العامة مع بقاء جلسة المدير/المعلم مسجلة:
   لا signOut ولا قفل للرمز، فيرجع للوحته مباشرة في نفس الجلسة. */
async function backToPlatform() {
  if (!state.user || !state.profile) { renderPublic(); return; }
  state.publicBrowse = true;
  closeModal();
  await renderPublic({ keepSession: true });
  window.scrollTo({ top: 0 });
}
async function returnToPanel() {
  if (!state.user) { renderPublic(); return; }
  state.publicBrowse = false;
  await enterApp(state.user); /* الرمز مفتوح في الجلسة فلا يُطلب من جديد */
}
window.AlManssaBackToPlatform = backToPlatform;
window.AlManssaReturnToPanel = returnToPanel;

async function logout() {
  state.loggingOut = true;
  state.publicBrowse = false;
  stopRequestNotifications();
  try { sessionStorage.removeItem('al-manssa-admin-unlocked'); } catch (err) {}
  try { await sb.auth.signOut(); } catch (err) { /* نتجاهل ونعود للعامة */ }
  state.view = 'dashboard'; state.user = null; state.profile = null;
  renderPublic();
  toast('تم تسجيل الخروج. إلى اللقاء ');
  state.loggingOut = false;
}

/* ============================================================
   هيكل التطبيق بعد الدخول + التوجيه حسب الدور
   ============================================================ */
const NAV_BY_ROLE = {
  admin: [
    ['dashboard', 'الرئيسية'], ['requests', 'طلبات التسجيل'], ['students', 'الطلاب'],
    ['teachers', 'المعلمون'], ['parents', 'أولياء الأمور'],
    ['branches', 'إدارة الأقسام والمواد'], ['manage', 'إدارة المواد والمجموعات'],
    ['groups', 'المجموعات'], ['accounts', 'الحسابات'],
    ['attendance', 'الحضور والغياب'], ['finance', 'اشتراكات المجموعات والمدفوعات'],
    ['platform-subs', 'اشتراكات المنصة'], ['library', 'مكتبة مَدار'],
    ['content', 'المحتوى والامتحانات'], ['files', 'الملفات والشروحات'],
    ['announcements', 'التقارير والإعلانات'],
  ],
  teacher: [
    ['dashboard', 'الرئيسية'], ['groups', 'مجموعاتي'], ['attendance', 'الحضور والغياب'],
    ['finance', 'اشتراكات مجموعاتي'], ['platform-subs', 'اشتراكي في مَدار'],
    ['library', 'مكتبة مَدار'], ['content', 'الدروس والواجبات'],
  ],
  student: [
    ['dashboard', 'لوحتي'], ['my-groups', 'مجموعاتي'], ['my-attendance', 'حضوري'],
    ['my-subscriptions', 'اشتراكات مجموعاتي'], ['library', 'مكتبة مَدار'],
    ['my-platform', 'اشتراك المكتبة'], ['my-content', 'الدروس والامتحانات'], ['announcements', 'الإعلانات'],
  ],
  parent: [
    ['dashboard', 'لوحتي'], ['children', 'أبنائي'], ['library', 'مكتبة مَدار'],
    ['my-platform', 'اشتراك المكتبة'], ['notifications', 'الإشعارات'],
    ['announcements', 'الإعلانات'],
  ],
};


/* ============================================================
   تنبيه طلبات التسجيل الجديدة داخل مَدار (إدارة + معلم المادة)
   فحص عند فتح اللوحة ثم كل دقيقة أثناء الجلسة: عدّاد في
   الشريط + تنبيه فوري عند وصول طلب جديد. لا إرسال خارجي
   تلقائي — واتساب/بريد يحتاج خدمة إرسال منفصلة.
   ============================================================ */
let reqPollTimer = null;
const reqSeenKey = () => 'al-manssa-seen-requests-' + (state.profile ? state.profile.id : 'anon');
function reqSeenIds() {
  try { return new Set(JSON.parse(localStorage.getItem(reqSeenKey()) || '[]').map(String)); }
  catch (e) { return new Set(); }
}
function reqMarkSeen(ids) {
  try { localStorage.setItem(reqSeenKey(), JSON.stringify([...ids].slice(-300))); } catch (e) {}
}
async function fetchPendingRequests() {
  const rows = await q('registration_requests', (x) => x.order('created_at', { ascending: false }).limit(50));
  let pending = rows.filter((r) => !r.status || r.status === 'new' || r.status === 'pending');
  if (state.profile && state.profile.role === 'teacher') {
    const teacher = state.teachers.find((t) => t.profile_id === state.profile.id);
    if (!teacher) return [];
    const mySubject = subjectName(teacher.subject_id);
    const myBranch = subjectBranchId(teacher.subject_id);
    pending = pending.filter((r) => r.subject_name === mySubject ||
      String(r.subject_id) === String(teacher.subject_id) ||
      (myBranch && String(r.branch_id) === String(myBranch)));
  }
  return pending;
}
function updateRequestBadge(count) {
  document.title = (count ? `(${count}) ` : '') + 'مَدار | MADAR — تعليم يصنع مستقبلك';
  $$('.nav-item').forEach((b) => {
    if (b.dataset.view !== 'requests') return;
    let badge = b.querySelector('.count');
    if (count && !badge) {
      badge = document.createElement('span'); badge.className = 'count'; b.appendChild(badge);
    }
    if (badge) { badge.textContent = count; badge.style.display = count ? '' : 'none'; }
  });
}
async function checkNewRequests(firstOpen) {
  if (!state.profile || !['admin', 'teacher'].includes(state.profile.role)) return;
  let pending;
  try { pending = await fetchPendingRequests(); } catch (e) { return; }
  if (state.profile.role === 'admin') state.requests = await q('registration_requests',
    (x) => x.order('created_at', { ascending: false })).catch(() => state.requests);
  updateRequestBadge(pending.length);
  const seen = reqSeenIds();
  const fresh = pending.filter((r) => !seen.has(String(r.id)));
  pending.forEach((r) => seen.add(String(r.id)));
  reqMarkSeen(seen);
  if (firstOpen) {
    if (pending.length) toast(`عندك ${pending.length} طلب تسجيل جديد بانتظار المراجعة — افتح «طلبات التسجيل» لعرضها.`, 'success');
    return;
  }
  fresh.slice(0, 3).forEach((r) => toast(
    `طلب تسجيل جديد: ${r.student_name} — ${r.subject_name || subjectName(r.subject_id)} (${r.grade_label || r.stage_label || ''})`, 'success'));
  if (fresh.length && state.view === 'dashboard') renderView();
}
function startRequestNotifications() {
  stopRequestNotifications();
  checkNewRequests(true);
  reqPollTimer = setInterval(() => checkNewRequests(false), 60000);
}
function stopRequestNotifications() {
  if (reqPollTimer) { clearInterval(reqPollTimer); reqPollTimer = null; }
  document.title = 'مَدار | MADAR — تعليم يصنع مستقبلك';
}

async function enterApp(user, opts) {
  state.user = user;
  $('#app').innerHTML = `<div class="boot"><img class="boot-logo" src="assets/logo/madar101-v2-stacked-reversed.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101" />
    <div class="spinner"></div>
    <p>جارٍ تجهيز لوحتك…</p></div>`;
  try {
    let { data: profile, error } = await sb.from('profiles')
      .select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    /* دخول من زر مدير مَدار: لا تفتح اللوحة إلا لحساب دوره admin */
    if (state.managerLoginEmail) {
      const managerEmail = state.managerLoginEmail;
      const appointing = state.appointManager;
      state.managerLoginEmail = '';
      state.appointManager = false;
      let effectiveProfile = profile;
      if ((!effectiveProfile || effectiveProfile.role !== 'admin') && appointing) {
        /* تعيين أول مدير: قاعدة البيانات تقرر فورًا أو انتظار اعتماد */
        let claim = null;
        try {
          const { data: claimData, error: claimError } =
            await sb.rpc('claim_first_admin');
          if (claimError) throw claimError;
          claim = claimData;
        } catch (claimErr) {
          if (window.AlManssaPin && window.AlManssaPin.lock) window.AlManssaPin.lock();
          state.user = null; state.profile = null;
          try { await sb.auth.signOut(); } catch (err) { /* نكمل للعامة */ }
          await renderPublic();
          openAppointManager('خطوة تركيب واحدة باقية: شغّل ملف supabase/first-admin.sql مرة واحدة في Supabase SQL Editor، ثم عيّن المدير من هنا مباشرة.');
          return;
        }
        if (claim === 'appointed' || claim === 'already_admin') {
          const { data: fresh } = await sb.from('profiles')
            .select('*').eq('id', user.id).maybeSingle();
          effectiveProfile = fresh || effectiveProfile;
        } else {
          if (window.AlManssaPin && window.AlManssaPin.lock) window.AlManssaPin.lock();
          state.user = null; state.profile = null;
          try { await sb.auth.signOut(); } catch (err) { /* نكمل للعامة */ }
          await renderPublic();
          openManagerLogin(
            'وصل طلب تعيينك مديرًا لمَدار وهو بانتظار اعتماد مدير مَدار الحالي من قسم «الحسابات» — لا صلاحيات إدارة قبل الاعتماد.',
            managerEmail);
          return;
        }
      }
      if (!effectiveProfile || effectiveProfile.role !== 'admin') {
        if (window.AlManssaPin && window.AlManssaPin.lock) window.AlManssaPin.lock();
        state.user = null;
        state.profile = null;
        try { await sb.auth.signOut(); } catch (err) { /* نكمل للعامة */ }
        await renderPublic();
        openManagerLogin(
          'هذا الحساب ليس حساب مدير مَدار — دخول المدير للحساب المفعَّل بدور مدير مَدار فقط. ' +
          'إن كنت طالبًا أو معلمًا أو ولي أمر فسجّل دخولك من «تسجيل الدخول» العام.',
          managerEmail);
        return;
      }
      closeModal();
      state.view = 'dashboard';
      try { sessionStorage.removeItem(PENDING_FEATURE_KEY); } catch (err) {}
      profile = effectiveProfile;
    }
    if (!profile) {
      $('#app').innerHTML = `
        <div class="section" style="max-width:640px">
          ${emptyState('حسابك بانتظار التفعيل',
            'تم إنشاء حسابك لكن لم يُربط بملف داخل مَدار بعد. تواصل مع مدير مَدار لتحديد دورك وربط حسابك ببياناتك.',
            '<button class="btn" id="pending-logout">تسجيل الخروج</button>')}
        </div>`;
      $('#pending-logout').addEventListener('click', logout);
      return;
    }
    state.profile = profile;
    /* دخول المنصة من رابطها الرئيسي: الصفحة الرئيسية أولًا دائمًا
       حتى للمدير، ومنها يتنقل لأي صفحة/لوحة بالروابط الظاهرة.
       اللوحة تُفتح فقط بضغطة صريحة (زر اللوحة/تسجيل دخول جديد). */
    if (opts && opts.homeFirst) {
      state.publicBrowse = true;
      await renderPublic({ keepSession: true });
      return;
    }
    /* رابط قسم عام مباشر من صفحة الروابط (#register/#branches/#faq
       #login/#signup/#privacy/#subject/...): افتح القسم المقصود مع
       بقاء الجلسة، لا تسحب الزائر للوحته وكأن الرابط رجع للرئيسية. */
    if (!state.managerLoginEmail && /^#(register|branches|howto|faq|privacy|login|signup|auth|podcast-home|library|subject\/)/.test(location.hash)) {
      await renderPublic({ keepSession: true });
      return;
    }
    /* بوابة الرمز للإدارة والمعلمين فقط — قبل عرض لوحاتهما */
    if ((profile.role === 'admin' || profile.role === 'teacher') &&
        window.AlManssaPin && !window.AlManssaPin.isUnlocked()) {
      $('#app').innerHTML = `<div class="section" style="max-width:640px">
        ${emptyState('منطقة الإدارة والمعلمين',
          'أدخل الرمز السري في النافذة الظاهرة للمتابعة إلى لوحتك.',
          '<button class="btn" id="pin-retry">إدخال الرمز السري</button> ' +
          '<button class="btn btn-outline" id="pin-logout">تسجيل الخروج</button>')}
      </div>`;
      const askPin = () => window.AlManssaPin.require(() => enterApp(user));
      $('#pin-retry').addEventListener('click', askPin);
      $('#pin-logout').addEventListener('click', logout);
      askPin();
      return;
    }
    await loadCoreData();
    if (profile.role === 'admin') await loadAdminData();
    if (profile.role === 'teacher') {
      state.teachers = await q('teachers', (x) => x.order('full_name'));
      state.groups = await q('groups', (x) => x.order('name'));
      state.students = await q('students', (x) => x.order('full_name'));
      state.parents = await q('parents', (x) => x.order('full_name'));
    }
    /* وجهة محفوظة من شريط المزايا: افتح القسم المطلوب مباشرة */
    applyPendingFeature(profile.role);
    renderShell();
    await renderView();
    if (profile.role === 'admin' || profile.role === 'teacher') startRequestNotifications();
  } catch (err) {
    toastErr('تعذّر تحميل بيانات حسابك', err);
    renderPublic();
  }
}

const ADMIN_NAV_GROUPS = [
  ['الرئيسية', ['dashboard']],
  ['إدارة الطلاب', ['requests', 'students', 'parents']],
  ['الإدارة الأكاديمية', ['teachers', 'branches', 'manage', 'groups', 'content', 'files']],
  ['المتابعة والماليات', ['attendance', 'finance', 'platform-subs', 'library']],
  ['الإدارة', ['accounts', 'announcements']],
];
const VIEW_TITLES = {
  dashboard: 'الرئيسية', requests: 'طلبات التسجيل', students: 'الطلاب',
  teachers: 'المعلمون', parents: 'أولياء الأمور', branches: 'إدارة الأقسام والمواد',
  manage: 'إدارة المواد والمجموعات', groups: 'المجموعات', accounts: 'الحسابات',
  attendance: 'الحضور والغياب', finance: 'اشتراكات المجموعات والمدفوعات', 'platform-subs': 'اشتراكات المنصة',
  library: 'مكتبة مَدار للمادة العلمية', 'my-platform': 'اشتراك مكتبة مَدار',
  content: 'المحتوى والامتحانات', files: 'الملفات والشروحات',
  announcements: 'التقارير والإعلانات', 'subject-manage': 'إدارة المادة',
  'teacher-manage': 'إدارة المعلم',
};
function renderStaffShell(p, nav, pendingRequests) {
  const collapsed = (() => { try { return localStorage.getItem('madar-admin-collapsed') === '1'; } catch (e) { return false; } })();
  const byKey = Object.fromEntries(nav);
  const groups = p.role === 'admin' ? ADMIN_NAV_GROUPS : [['لوحة المعلم', nav.map(([k]) => k)]];
  const navHTML = groups.map(([title, keys]) => `
    <div class="adm-nav-group"><div class="adm-nav-group-title">${esc(title)}</div>
    ${keys.filter((k) => byKey[k]).map((key) => `
      <button type="button" class="nav-item adm-nav-item${state.view === key || (key === 'manage' && ['subject-manage', 'teacher-manage'].includes(state.view)) ? ' active' : ''}"
        data-view="${key}" title="${esc(byKey[key])}" aria-label="${esc(byKey[key])}"
        ${state.view === key ? 'aria-current="page"' : ''}>
        <span class="adm-nav-ico">${NAV_ICON[key] ? icon(NAV_ICON[key], 'ico-sm') : icon('home', 'ico-sm')}</span>
        <span class="nav-label">${esc(byKey[key])}</span>
        ${key === 'requests' && pendingRequests ? `<span class="count">${pendingRequests}</span>` : ''}
      </button>`).join('')}</div>`).join('');
  const title = VIEW_TITLES[state.view] || byKey[state.view] || 'الرئيسية';
  const initials = String(p.full_name || state.user.email || 'م').trim().slice(0, 1);
  $('#app').innerHTML = `
  <div class="app-shell app-shell--staff${collapsed ? ' is-collapsed' : ''}">
    <div class="adm-backdrop" data-adm-close hidden></div>
    <aside class="adm-sidebar" aria-label="أقسام إدارة مَدار">
      <a class="adm-brand" href="#" id="shell-home" aria-label="مَدار — الرئيسية">
        <img class="adm-brand-logo" src="assets/logo/madar101-v2-lockup-reversed.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101" />
        <span class="adm-brand-text"><b>MADAR</b><small>نظام إدارة المنظومة التعليمية</small></span>
      </a>
      <nav class="adm-nav">${navHTML}</nav>
      <div class="adm-side-foot">
        <button type="button" class="adm-collapse" id="adm-collapse" aria-expanded="${!collapsed}">
          ${icon('settings', 'ico-sm')}<span class="nav-label">${collapsed ? 'توسيع القائمة' : 'تصغير القائمة'}</span>
        </button>
      </div>
    </aside>
    <div class="adm-workspace">
      <header class="adm-header">
        <button type="button" class="adm-icon-btn adm-menu-btn" id="adm-menu" aria-label="فتح قائمة الأقسام">${icon('groups', 'ico-sm')}</button>
        <div class="adm-head-title">
          <h1>${esc(title)}</h1>
          <nav class="adm-breadcrumb" aria-label="مسار التنقل">
            <button type="button" data-crumb-home>مَدار</button><span aria-hidden="true">‹</span>
            <span>${esc(p.role === 'admin' ? 'لوحة الإدارة' : 'لوحة المعلم')}</span><span aria-hidden="true">‹</span>
            <b aria-current="page">${esc(title)}</b>
          </nav>
        </div>
        ${ABX_HEAD}
        <button type="button" class="adm-search" data-global-search aria-haspopup="dialog" aria-label="بحث شامل في مَدار">
          ${icon('search', 'ico-sm')}<span>ابحث عن طالب أو معلم أو مجموعة…</span><kbd>Ctrl K</kbd>
        </button>
        <button type="button" class="adm-icon-btn adm-bell" id="adm-bell"
          aria-label="الإشعارات${pendingRequests ? ' — ' + pendingRequests + ' طلب تسجيل جديد' : ''}">
          ${icon('bell', 'ico-sm')}${pendingRequests ? `<span class="adm-bell-count">${pendingRequests}</span>` : ''}
        </button>
        <button type="button" class="adm-return" id="back-platform-btn">${icon('home', 'ico-sm')}<span>العودة إلى مَدار</span></button>
        <div class="adm-profile">
          <button type="button" class="adm-profile-btn" id="adm-profile-btn" aria-haspopup="menu" aria-expanded="false">
            <span class="adm-avatar" aria-hidden="true">${esc(initials)}</span>
            <span class="adm-profile-text"><b>${esc(p.full_name || state.user.email || '')}</b>
            <small>${esc(ROLE_LABEL[p.role] || p.role)}</small></span>
          </button>
          <div class="adm-profile-menu" id="adm-profile-menu" role="menu" hidden>
            <div class="adm-menu-head"><b>${esc(p.full_name || '')}</b><small dir="ltr">${esc(state.user.email || '')}</small></div>
            <button type="button" role="menuitem" id="adm-menu-return">${icon('home', 'ico-sm')} العودة إلى منصة مَدار</button>
            <button type="button" role="menuitem" data-pwa-install>${icon('schedule', 'ico-sm')} تثبيت تطبيق مَدار</button>
            <button type="button" role="menuitem" id="logout-btn">${icon('logout', 'ico-sm')} تسجيل الخروج</button>
          </div>
        </div>
      </header>
      <main class="app-main adm-main" id="view-root">${loadingHTML()}</main>
    </div>
  </div>`;
  const shell = $('.app-shell--staff');
  const closeDrawer = () => { shell.classList.remove('drawer-open'); $('.adm-backdrop').hidden = true; };
  $('#adm-menu').addEventListener('click', () => {
    shell.classList.add('drawer-open'); $('.adm-backdrop').hidden = false;
  });
  $('.adm-backdrop').addEventListener('click', closeDrawer);
  $('#adm-collapse').addEventListener('click', () => {
    const now = shell.classList.toggle('is-collapsed');
    try { localStorage.setItem('madar-admin-collapsed', now ? '1' : '0'); } catch (e) {}
    $('#adm-collapse').setAttribute('aria-expanded', String(!now));
    $('#adm-collapse .nav-label').textContent = now ? 'توسيع القائمة' : 'تصغير القائمة';
  });
  const menu = $('#adm-profile-menu');
  const profileBtn = $('#adm-profile-btn');
  profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
    profileBtn.setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !e.target.closest('.adm-profile')) {
      menu.hidden = true; profileBtn.setAttribute('aria-expanded', 'false');
    }
  }, { once: false });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { menu.hidden = true; profileBtn.focus(); } });
  $('#logout-btn').addEventListener('click', logout);
  $('#back-platform-btn').addEventListener('click', () => backToPlatform());
  $('#adm-menu-return').addEventListener('click', () => backToPlatform());
  $('#adm-bell').addEventListener('click', () => go(p.role === 'admin' ? 'requests' : 'dashboard'));
  $('[data-crumb-home]').addEventListener('click', () => go('dashboard'));
  $('#shell-home').addEventListener('click', (e) => { e.preventDefault(); go('dashboard'); });
  $$('.adm-nav-item').forEach((b) => b.addEventListener('click', () => { closeDrawer(); go(b.dataset.view); }));
  bindGlobalSearchButtons();
}

function renderShell() {
  const p = state.profile;
  const nav = NAV_BY_ROLE[p.role] || NAV_BY_ROLE.student;
  const pendingRequests = state.requests.filter((r) => !r.status || r.status === 'new' || r.status === 'pending').length;
  if (p.role === 'admin' || p.role === 'teacher') { renderStaffShell(p, nav, pendingRequests); return; }
  $('#app').innerHTML = `
  <div class="app-shell">
    <header class="app-header">
      <div class="app-header-in">
        <a class="brand" href="#" id="shell-home">
          <span class="brand-lockup"><img class="brand-logo-official brand-lockup-v2" src="assets/logo/madar101-v2-lockup.svg?v=madar101-v2-20261228" alt="مدار 101 | MADAR101" /></span>
        </a>
        <div class="user-chip">
          ${icon('roles/' + (['admin', 'teacher', 'student', 'parent'].includes(p.role) ? p.role : 'student'), 'ico-role')}
          <div class="who"><b>${esc(p.full_name || state.user.email || '')}</b>
            <span>${esc(ROLE_LABEL[p.role] || p.role)}</span></div>
          <span class="role-badge">${esc(ROLE_LABEL[p.role] || p.role)}</span>
          ${ABX_HEAD}
          <button type="button" class="btn btn-search btn-sm" data-global-search aria-haspopup="dialog">بحث</button>
          <button type="button" class="btn btn-sm btn-pwa-install" data-pwa-install>ثبّت تطبيق مَدار</button>
          ${['admin', 'teacher'].includes(p.role)
            ? '<button type="button" class="btn btn-gold btn-sm" id="back-platform-btn">العودة إلى مَدار</button>' : ''}
          <div class="adm-profile">
            <button type="button" class="btn btn-outline btn-sm" id="account-menu-btn" aria-haspopup="menu" aria-expanded="false"
              style="color:var(--cream);border-color:rgba(245,243,237,.55)">حسابي</button>
            <div class="adm-profile-menu" id="account-menu" role="menu" hidden>
              <div class="adm-menu-head"><b>${esc(p.full_name || '')}</b><small dir="ltr">${esc(state.user.email || '')}</small></div>
              <button type="button" role="menuitem" id="logout-btn">${icon('logout', 'ico-sm')} تسجيل الخروج</button>
            </div>
          </div>
        </div>
      </div>
    </header>
    <div class="app-nav-wrap">
      <button type="button" class="app-nav-arrow app-nav-arrow--right" data-nav-scroll="right" aria-label="تمرير أقسام مَدار لليمين" hidden>›</button>
      <nav class="app-nav" aria-label="أقسام مَدار"><div class="app-nav-in">
      ${nav.map(([key, label]) => `
        <button type="button" class="nav-item${state.view === key ? ' active' : ''}" data-view="${key}"${state.view === key ? ' aria-current="page"' : ''}>
          ${NAV_ICON[key] ? icon(NAV_ICON[key], 'ico-sm') : ''}<span class="nav-label">${esc(label)}</span>${key === 'platform-subs' ? '<span class="count" data-ps-pending-badge style="display:none"></span>' : ''}${key === 'requests' && pendingRequests ? `<span class="count">${pendingRequests}</span>` : ''}
        </button>`).join('')}
      </div></nav>
      <button type="button" class="app-nav-arrow app-nav-arrow--left" data-nav-scroll="left" aria-label="تمرير أقسام مَدار لليسار" hidden>‹</button>
    </div>
    <main class="app-main" id="view-root">${loadingHTML()}</main>
  </div>`;
  $('#logout-btn').addEventListener('click', logout);
  const acctBtn = $('#account-menu-btn'), acctMenu = $('#account-menu');
  if (acctBtn && acctMenu) {
    acctBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      acctMenu.hidden = !acctMenu.hidden;
      acctBtn.setAttribute('aria-expanded', String(!acctMenu.hidden));
    });
    document.addEventListener('click', (e) => {
      if (!acctMenu.hidden && !e.target.closest('.adm-profile')) {
        acctMenu.hidden = true; acctBtn.setAttribute('aria-expanded', 'false');
      }
    });
    acctMenu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { acctMenu.hidden = true; acctBtn.focus(); } });
  }
  const backBtn = $('#back-platform-btn');
  if (backBtn) backBtn.addEventListener('click', () => backToPlatform());
  $('#shell-home').addEventListener('click', (e) => { e.preventDefault(); go('dashboard'); });
  $$('.nav-item').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));
  setupAppNavScroll();
  bindGlobalSearchButtons();
}

/* شريط تنقل اللوحات: تمرير أفقي سلس باللمس والسحب وعجلة الماوس،
   مع أسهم وتدرّج عند الحواف يبيّنان أن هناك أزرارًا أخرى،
   والزر النشط يُمرَّر لوسط الشريط حتى لا يختفي خارج الشاشة. */
function setupAppNavScroll() {
  const wrap = $('.app-nav-wrap');
  const nav = $('.app-nav');
  if (!wrap || !nav) return;
  const arrows = { right: $('[data-nav-scroll="right"]'), left: $('[data-nav-scroll="left"]') };
  const update = () => {
    const max = Math.max(0, nav.scrollWidth - nav.clientWidth);
    const pos = Math.abs(nav.scrollLeft); /* RTL: scrollLeft سالب في كروم */
    const canBack = pos > 4;              /* رجوع لليمين نحو أول الأزرار */
    const canForward = pos < max - 4;     /* تقدّم لليسار نحو بقية الأزرار */
    wrap.classList.toggle('has-overflow', max > 4);
    wrap.classList.toggle('can-scroll-right', canBack);
    wrap.classList.toggle('can-scroll-left', canForward);
    if (arrows.right) arrows.right.hidden = !canBack;
    if (arrows.left) arrows.left.hidden = !canForward;
  };
  nav.addEventListener('scroll', update, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(update).observe(nav);
  Object.entries(arrows).forEach(([dir, btn]) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      const step = Math.max(240, Math.round(nav.clientWidth * 0.7));
      nav.scrollBy({ left: dir === 'left' ? -step : step, behavior: 'smooth' });
    });
  });
  /* عجلة الماوس العمودية تمرّر الشريط أفقيًا */
  nav.addEventListener('wheel', (e) => {
    if (nav.scrollWidth <= nav.clientWidth) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    e.preventDefault();
    nav.scrollLeft -= e.deltaY;
  }, { passive: false });
  /* سحب بالماوس، مع تمييز السحب عن النقر حتى لا يُفتح قسم بالغلط */
  let drag = null;
  nav.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: nav.scrollLeft, moved: false };
  });
  nav.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    wrap.classList.add('is-dragging');
    nav.scrollLeft = drag.left - dx;
  });
  const endDrag = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    wrap.classList.remove('is-dragging');
    if (moved) {
      const suppress = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      nav.addEventListener('click', suppress, { capture: true, once: true });
      setTimeout(() => nav.removeEventListener('click', suppress, { capture: true }), 50);
    }
  };
  nav.addEventListener('pointerup', endDrag);
  nav.addEventListener('pointercancel', endDrag);
  nav.addEventListener('focusin', (e) => {
    if (e.target.classList && e.target.classList.contains('nav-item')) {
      e.target.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    }
  });
  requestAnimationFrame(() => {
    const active = $('.nav-item.active');
    if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
    update();
  });
}


/* ============================================================
   البحث الفوري الشامل: مواد ومعلمون ومجموعات وطلاب وأقسام،
   من زر «بحث» في هيدر مَدار ولوحات الإدارة والمعلم،
   أو Ctrl/Cmd+K. النتائج قابلة للضغط وتودي لمكانها مباشرة،
   والتنقل بالأسهم وEnter وEscape. بيانات الطلاب لا تظهر
   للزوار — للمدير والمعلم داخل لوحتيهما فقط.
   ============================================================ */
const normalizeSearch = (v) => String(v || '')
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/[يى]/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .toLowerCase().replace(/\s+/g, ' ').trim();

function highlightSearchCard(type, id) {
  setTimeout(() => {
    const el = document.querySelector(`[data-search-card="${type}:${id}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('search-highlight');
    setTimeout(() => el.classList.remove('search-highlight'), 2600);
  }, 80);
}

function globalSearchItems() {
  const role = state.profile ? state.profile.role : '';
  const inShell = Boolean(state.profile && !state.publicBrowse);
  const staff = role === 'admin' || role === 'teacher';
  const items = [];
  const add = (cat, iconName, title, sub, keywords, action) =>
    items.push({ cat, iconName, title, sub: sub || '', keywords: keywords || '', action });

  /* أقسام مَدار */
  if (inShell) {
    (NAV_BY_ROLE[role] || []).forEach(([key, label]) =>
      add('أقسام مَدار', NAV_ICON[key] || 'home', label, 'قسم في لوحتك', key, () => go(key)));
    if (staff) {
      add('أقسام مَدار', 'payments', 'اشتراكات المجموعات', 'الماليات — سعر كل مجموعة واشتراكات طلابها',
        'اشتراكات مالية دفعات مستحق مدفوع متبقي', () => { state.financeTab = 'groups'; go('finance'); });
      add('أقسام مَدار', 'pending', 'كشف المتأخرات', 'الماليات — اشتراكات تجاوزت تاريخ الاستحقاق',
        'متأخرات متاخرات اشتراكات مالية تذكير', () => { state.financeTab = 'overdue'; go('finance'); });
    }
  } else {
    const scrollTo = (id) => () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    add('أقسام مَدار', 'book', 'مدار التعليم', 'المراحل والمواد والمجموعات — طالب وولي أمر ومعلم', 'تعليم مراحل مواد مجموعات اقسام', scrollTo('branches'));
    add('أقسام مَدار', 'philosophy', 'المكتبة العامة', 'مركز معلوماتك — علوم وكتب وكل أقسام الحياة', 'معلومات معرفة كتب علوم مكتبة عامة', scrollTo('knowledge'));
    add('أقسام مَدار', 'roles/student', 'طلب تسجيل', 'طلب تسجيل عام: طالب أو معلم أو ولي أمر', 'تسجيل طالب معلم ولي أمر التحاق', scrollTo('register'));
    add('أقسام مَدار', 'profile', 'إنشاء حساب جديد', 'طالب أو معلم جديد أو ولي أمر', 'حساب تسجيل دخول', () => {
      state.publicTab = 'signup'; renderPublic();
      setTimeout(scrollTo('auth'), 60);
    });
    add('أقسام مَدار', 'profile', 'تسجيل الدخول', 'لأصحاب الحسابات في مَدار', 'دخول حساب', () => {
      state.publicTab = 'login'; renderPublic();
      setTimeout(scrollTo('auth'), 60);
    });
    add('أقسام مَدار', 'home', 'طريقة استخدام مَدار والتسجيل', 'خطوات الطالب وولي الأمر والمعلم والمدير', 'طريقة استخدام شرح تسجيل', scrollTo('howto'));
    add('أقسام مَدار', 'chat', 'الأسئلة الشائعة', 'إجابات سريعة عن مَدار', 'اسئلة شائعة مساعدة', scrollTo('faq'));
    if (state.profile) add('أقسام مَدار', 'home', panelReturnLabel(), 'العودة إلى لوحتك دون تسجيل خروج', 'لوحة ادارة', () => returnToPanel());
    else add('أقسام مَدار', 'profile', 'دخول مدير مَدار', 'دخول خاص بالمدير بالميل وكلمة المرور والرمز', 'مدير ادارة دخول', () => openManagerLogin());
  }

  /* المواد */
  publicSubjects().forEach((x) => {
    const dbSubject = state.subjects.find((s) => subjectDisplayName(s.name_ar) === x.name);
    add('المواد', SUBJECT_ICON[x.name] || 'book',
      x.name === 'اللغة الفرنسية' ? 'الجنرال في اللغة الفرنسية' : x.name,
      'مادة — ' + Object.keys(x.byStage).join(' و'),
      x.name + (x.name === 'اللغة الفرنسية' ? ' فرنساوي جنرال' : ''),
      async () => {
        if (inShell && role === 'admin' && dbSubject) {
          state.manageSubjectId = dbSubject.id; await go('subject-manage'); return;
        }
        if (inShell && role === 'teacher') { await go('groups'); return; }
        if (window.AlManssaSubjectUI && window.AlManssaSubjectUI.open) {
          window.AlManssaSubjectUI.open(x.name); return;
        }
        const btn = document.querySelector(`[data-register-subject="${x.name}"]`);
        if (btn) btn.click();
      });
  });

  /* المعلمون والمجموعات والطلاب — من البيانات المحملة حسب الدور */
  if (staff && state.teachers.length) {
    state.teachers.forEach((t) => add('المعلمون', 'roles/teacher', t.full_name,
      'معلم ' + subjectName(t.subject_id) + (t.phone ? ' — ' + t.phone : ''),
      subjectName(t.subject_id) + ' ' + (t.phone || ''),
      async () => {
        if (inShell && role === 'admin') {
          state.manageTeacherId = t.id; await go('teacher-manage'); return;
        }
        if (inShell && role === 'teacher') { await go('dashboard'); return; }
        if (window.AlManssaSubjectUI && window.AlManssaSubjectUI.open) {
          window.AlManssaSubjectUI.open(subjectDisplayName(subjectName(t.subject_id)));
        }
      }));
  }
  if ((inShell || staff) && state.groups.length) {
    state.groups.forEach((g) => add('المجموعات', 'groups', g.name,
      subjectName(g.subject_id) + ' — المعلم: ' + teacherName(g.teacher_id) +
        (g.schedule_text ? ' — ' + g.schedule_text : ''),
      subjectName(g.subject_id) + ' ' + teacherName(g.teacher_id) + ' ' + (g.grade_label || ''),
      async () => {
        if (!inShell) { await returnToPanel(); }
        if (role === 'admin') {
          state.manageSubjectId = g.subject_id; await go('subject-manage');
        } else if (role === 'teacher') await go('groups');
        else if (role === 'student') await go('my-groups');
        else await go('children');
        highlightSearchCard('group', g.id);
      }));
  }
  if (inShell && staff && state.students.length) {
    state.students.forEach((st) => add('الطلاب', 'roles/student', st.full_name,
      [st.code ? 'كود: ' + st.code : '', st.grade_label || '', branchName(st.branch_id)]
        .filter(Boolean).join(' — '),
      (st.code || '') + ' ' + (st.grade_label || '') + ' ' + (st.phone || ''),
      async () => {
        if (role === 'admin') {
          state.filters.students = st.branch_id || '';
          await go('students');
          highlightSearchCard('student', st.id);
        } else {
          await go('groups');
          toast(`الطالب «${st.full_name}» — ${st.grade_label || ''} — تجده في مجموعاتك وطلابها.`);
        }
      }));
  }
  if (inShell && role === 'admin' && state.parents.length) {
    state.parents.forEach((pa) => add('أولياء الأمور', 'roles/parent', pa.full_name,
      pa.phone || '', pa.phone || '',
      async () => { await go('parents'); }));
  }
  return items;
}

function searchScore(item, q) {
  if (!q) return 1;
  const title = normalizeSearch(item.title);
  const hay = normalizeSearch(item.title + ' ' + item.sub + ' ' + item.keywords + ' ' + item.cat);
  const words = q.split(' ').filter(Boolean);
  if (!words.every((w) => hay.includes(w))) return 0;
  if (title === q) return 100;
  if (title.startsWith(q)) return 80;
  if (title.includes(q)) return 60;
  if (words.every((w) => title.includes(w))) return 40;
  return 20;
}

let globalSearchReturnFocus = null;
function closeGlobalSearch() {
  const el = document.getElementById('global-search');
  if (el) el.remove();
  document.body.style.overflow = '';
  if (globalSearchReturnFocus && globalSearchReturnFocus.focus) globalSearchReturnFocus.focus();
}
function openGlobalSearch() {
  closeGlobalSearch();
  globalSearchReturnFocus = document.activeElement;
  const items = globalSearchItems();
  const overlay = document.createElement('div');
  overlay.id = 'global-search';
  overlay.className = 'global-search';
  overlay.innerHTML = `
    <div class="global-search-box" role="dialog" aria-modal="true" aria-label="بحث مَدار">
      <div class="global-search-head">
        <span aria-hidden="true"></span>
        <input id="global-search-input" type="search" autocomplete="off"
          placeholder="ابحث عن مادة أو معلم أو مجموعة أو طالب أو قسم…"
          aria-label="ابحث في مَدار" aria-controls="global-search-results">
        <button type="button" class="global-search-close" aria-label="إغلاق البحث"></button>
      </div>
      <div class="global-search-results" id="global-search-results" role="listbox" aria-label="نتائج البحث"></div>
      <div class="global-search-foot">↑↓ للتنقل بين النتائج — Enter للفتح — Esc للإغلاق</div>
    </div>`;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  const input = overlay.querySelector('#global-search-input');
  const box = overlay.querySelector('#global-search-results');
  let current = [];
  let activeIndex = 0;

  const render = () => {
    const q = normalizeSearch(input.value);
    current = items
      .map((item) => ({ item, score: searchScore(item, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, q ? 30 : 14)
      .map((x) => x.item);
    activeIndex = 0;
    if (!current.length) {
      box.innerHTML = `<div class="global-search-empty">لا نتائج عن «${esc(input.value)}» — جرّب كلمة أخرى أو اسم مادة أو معلم.</div>`;
      return;
    }
    let lastCat = '';
    box.innerHTML = current.map((item, i) => {
      const head = item.cat !== lastCat ? `<div class="global-search-cat">${esc(item.cat)}</div>` : '';
      lastCat = item.cat;
      return head + `<button type="button" role="option" aria-selected="${i === activeIndex}"
        class="global-search-item${i === activeIndex ? ' active' : ''}" data-search-index="${i}">
        ${item.iconName ? icon(item.iconName, 'ico-sm') : ''}
        <span class="global-search-text"><b>${esc(item.title)}</b>${item.sub ? `<small>${esc(item.sub)}</small>` : ''}</span>
        <span class="global-search-go" aria-hidden="true">←</span></button>`;
    }).join('');
    box.querySelectorAll('[data-search-index]').forEach((btn) => {
      btn.addEventListener('click', () => activate(Number(btn.dataset.searchIndex)));
      btn.addEventListener('mouseenter', () => setActive(Number(btn.dataset.searchIndex), false));
    });
  };
  const setActive = (i, scroll) => {
    if (!current.length) return;
    activeIndex = (i + current.length) % current.length;
    box.querySelectorAll('[data-search-index]').forEach((btn) => {
      const on = Number(btn.dataset.searchIndex) === activeIndex;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
      if (on && scroll !== false) btn.scrollIntoView({ block: 'nearest' });
    });
  };
  const activate = (i) => {
    const item = current[i];
    if (!item) return;
    closeGlobalSearch();
    Promise.resolve().then(() => item.action()).catch((err) => toastErr('تعذّر فتح نتيجة البحث', err));
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); activate(activeIndex); }
    else if (e.key === 'Escape') { e.preventDefault(); closeGlobalSearch(); }
  });
  overlay.querySelector('.global-search-close').addEventListener('click', closeGlobalSearch);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeGlobalSearch(); });
  render();
  input.focus();
}
function bindGlobalSearchButtons() {
  $$('[data-global-search]').forEach((b) => {
    if (b.dataset.searchBound) return;
    b.dataset.searchBound = '1';
    b.addEventListener('click', openGlobalSearch);
  });
  if (!window.__alManssaSearchShortcut) {
    window.__alManssaSearchShortcut = true;
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openGlobalSearch();
      }
    });
  }
}
window.AlManssaSearch = { open: openGlobalSearch, close: closeGlobalSearch };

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
  const role = state.profile.role;
  try {
    if (role === 'admin') await renderAdminView(root);
    else if (role === 'teacher') await renderTeacherView(root);
    else if (role === 'parent') await renderParentView(root);
    else await renderStudentView(root);
  } catch (err) {
    root.innerHTML = emptyState('تعذّر تحميل هذا القسم',
      'حدث خطأ أثناء جلب البيانات. تحقق من الاتصال ثم حاول مرة أخرى.',
      '<button class="btn" onclick="location.reload()">إعادة تحميل الصفحة</button>');
    toastErr('تعذّر تحميل البيانات', err);
  }
}

const viewHead = (title, sub, actionsHTML) => `
  <div class="view-head"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
  ${actionsHTML ? `<div class="head-actions">${actionsHTML}</div>` : ''}</div>`;

/* ============================================================
   تقرير واتساب لولي الأمر — نص قابل للتحرير، والإرسال بيد المدير
   ============================================================ */
async function studentParentLinks(studentId) {
  const links = await q('student_parents', (x) => x.eq('student_id', studentId));
  if (!links.length) return [];
  const ids = links.map((l) => l.parent_id);
  let parents = state.parents.filter((p) => ids.includes(p.id));
  if (parents.length < ids.length) {
    parents = await q('parents', (x) => x.in('id', ids));
  }
  return parents;
}

async function buildStudentReport(student) {
  const lines = [
    'تقرير متابعة من «مَدار» ',
    `الطالب: ${student.full_name}${student.code ? ` (كود: ${student.code})` : ''}`,
  ];
  if (student.grade_label) lines.push(`الصف: ${student.grade_label}${student.stage_label ? ' — ' + student.stage_label : ''}`);
  if (student.branch_id) lines.push(`الفرع: ${branchName(student.branch_id)}`);
  try {
    const enrollments = await q('group_students', (x) => x.eq('student_id', student.id));
    const groupIds = enrollments.map((e) => e.group_id);
    if (groupIds.length) {
      let groups = state.groups.filter((g) => groupIds.includes(g.id));
      if (groups.length < groupIds.length) groups = await q('groups', (x) => x.in('id', groupIds));
      lines.push(`المجموعات: ${groups.map((g) => g.name).join('، ')}`);
      const sessions = await q('sessions', (x) => x.in('group_id', groupIds)
        .order('session_date', { ascending: false }).limit(30));
      if (sessions.length) {
        const att = await q('attendance', (x) => x.eq('student_id', student.id)
          .in('session_id', sessions.map((s) => s.id)));
        const counts = {};
        att.forEach((a) => { counts[a.status] = (counts[a.status] || 0) + 1; });
        const summary = Object.keys(ATT_LABEL)
          .filter((k) => counts[k]).map((k) => `${ATT_LABEL[k]}: ${counts[k]}`).join(' | ');
        if (summary) lines.push(`الحضور في آخر ${sessions.length} حصة: ${summary}`);
        const lastAbsent = sessions.find((s) =>
          att.some((a) => a.session_id === s.id && a.status === 'absent'));
        if (lastAbsent) lines.push(`آخر غياب: ${fmtDate(lastAbsent.session_date)}`);
      }
    }
    const subs = await q('subscriptions', (x) => x.eq('student_id', student.id)
      .order('id', { ascending: false }).limit(3));
    subs.forEach((s) => {
      const rest = Number(s.amount || 0) - Number(s.paid_amount || 0);
      lines.push(`اشتراك ${s.month_label}${s.group_id ? ' — مجموعة ' + groupName(s.group_id) : ''}: ${fmtMoney(s.amount)} — المدفوع ${fmtMoney(s.paid_amount)}` +
        (rest > 0 ? ` — المتبقي ${fmtMoney(rest)}${s.due_date ? ' (الاستحقاق ' + fmtDate(s.due_date) + ')' : ''}${subIsOverdue(s) ? ' — متأخر' : ''}` : ' — خالص '));
    });
  } catch (err) { /* التقرير الأساسي يكفي عند تعذر التفاصيل */ }
  lines.push('شكرًا لثقتكم في مَدار، ونسعد دائمًا بتواصلكم.');
  return lines.join('\n');
}

/* فتح مودال تقرير واتساب: نص قابل للتحرير + زر يفتح wa.me (الإرسال يدوي دائمًا) */
async function openWhatsAppReport({ title, phone, text }) {
  openModal(title || 'تقرير واتساب لولي الأمر', `
    <div class="field"><label>رقم ولي الأمر (واتساب)</label>
      <input id="wa-phone" type="tel" value="${esc(phone || '')}" placeholder="01xxxxxxxxx">
      <div class="hint">سيتم تحويل الرقم تلقائيًا إلى الصيغة الدولية المصرية (20…).</div></div>
    <div class="field"><label>نص الرسالة (قابل للتحرير قبل الإرسال)</label>
      <textarea id="wa-text" style="min-height:210px">${esc(text || '')}</textarea></div>
    <p class="muted small">لن يُرسل أي شيء تلقائيًا — اضغط الزر لفتح واتساب ثم اضغط «إرسال» بنفسك.</p>`,
    `<a class="btn btn-wa" id="wa-send" target="_blank" rel="noopener" href="#">فتح واتساب وإرسال التقرير</a>
     <button type="button" class="btn btn-ghost" data-close>إغلاق</button>`);
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));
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

async function reportForStudent(student) {
  toast('جارٍ تجهيز تقرير الطالب…');
  const [text, parents] = await Promise.all([
    buildStudentReport(student), studentParentLinks(student.id),
  ]);
  const phone = (parents[0] && parents[0].phone) || student.phone || '';
  openWhatsAppReport({ title: `تقرير واتساب — ${student.full_name}`, phone, text });
}

async function reportForParent(parent, children) {
  toast('جارٍ تجهيز التقرير…');
  let kids = children;
  if (!kids) {
    const links = await q('student_parents', (x) => x.eq('parent_id', parent.id));
    const ids = links.map((l) => l.student_id);
    kids = state.students.filter((s) => ids.includes(s.id));
    if (kids.length < ids.length && ids.length) kids = await q('students', (x) => x.in('id', ids));
  }
  if (!kids.length) {
    openWhatsAppReport({
      title: `رسالة واتساب — ${parent.full_name}`, phone: parent.phone,
      text: `السلام عليكم أستاذ/ة ${parent.full_name}،\nمعكم إدارة «مَدار».\n`,
    });
    return;
  }
  const parts = [];
  for (const kid of kids) parts.push(await buildStudentReport(kid));
  openWhatsAppReport({
    title: `تقرير واتساب — ${parent.full_name}`, phone: parent.phone,
    text: parts.join('\n\n————————\n\n'),
  });
}

/* ============================================================
   لوحة المدير
   ============================================================ */
async function renderAdminView(root) {
  const v = state.view;
  if (v === 'dashboard') return adminDashboard(root);
  if (v === 'manage') return adminManage(root);
  if (v === 'subject-manage') return adminSubjectManage(root);
  if (v === 'teacher-manage') return adminTeacherManage(root);
  if (v === 'branches') return adminBranches(root);
  if (v === 'teachers') return adminTeachers(root);
  if (v === 'students') return adminStudents(root);
  if (v === 'parents') return adminParents(root);
  if (v === 'groups') return adminGroups(root);
  if (v === 'attendance') return attendanceView(root, state.groups);
  if (v === 'finance') return adminFinance(root);
  if (v === 'platform-subs') return window.MadarPlatformSubs.renderAdmin(root);
  if (v === 'library') return window.MadarPlatformSubs.renderLibrary(root);
  if (v === 'content') return contentView(root, state.groups, true);
  if (v === 'files') return adminFiles(root);
  if (v === 'announcements') return announcementsView(root, true);
  if (v === 'requests') return adminRequests(root);
  if (v === 'accounts') return adminAccounts(root);
  return adminDashboard(root);
}

async function refreshAdmin() {
  await loadCoreData();
  await loadAdminData();
  renderShell();
  await renderView();
}

/* لوحة تحكم الإدارة الرئيسية: نظرة شاملة فورية على كافة المجريات —
   طلبات التسجيل، الحسابات الجديدة وبانتظار الاعتماد، مين لسه بلا
   حساب مربوط، أرقام حقيقية من قاعدة البيانات وأحدث النشاطات.
   كل رقم/بطاقة قابلة للضغط وتودي لقسمها. لا أرقام وهمية:
   أي مصدر غير متاح يظهر «غير متاح» بدل رقم مخترع. */
async function adminDashboard(root) {
  const today = todayISO();
  const safeQ = async (table, build) => {
    try { return await q(table, build); } catch (e) { return null; }
  };
  const [todaySessions, subs, files, payments] = await Promise.all([
    q('sessions', (x) => x.eq('session_date', today)),
    q('subscriptions', (x) => x.order('created_at', { ascending: false })),
    safeQ('subject_files', (x) => x.order('created_at', { ascending: false })),
    safeQ('payments', (x) => x.order('paid_at', { ascending: false }).limit(5)),
  ]);
  let todayAttendance = [];
  if (todaySessions.length) {
    todayAttendance = await q('attendance', (x) =>
      x.in('session_id', todaySessions.map((s) => s.id)));
  }
  const attCount = (status) => todayAttendance.filter((a) => a.status === status).length;
  const todayAbsences = todayAttendance.filter((a) => a.status === 'absent');

  const byDateDesc = (rows) => [...rows].sort((a, b) =>
    String(b.created_at || '').localeCompare(String(a.created_at || '')));
  const fmtShort = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('ar-EG-u-nu-latn',
      { day: 'numeric', month: 'short', year: 'numeric' });
  };

  /* طلبات التسجيل بكل حالاتها، الأحدث أولًا */
  const requests = byDateDesc(state.requests);
  const isNewReq = (r) => !r.status || r.status === 'new' || r.status === 'pending';
  const newRequests = requests.filter(isNewReq);
  const acceptedRequests = requests.filter((r) => r.status === 'accepted');
  const rejectedRequests = requests.filter((r) => r.status === 'rejected');
  const otherRequests = requests.length - newRequests.length -
    acceptedRequests.length - rejectedRequests.length;
  const reqStatusChip = (r) => {
    const status = r.status || 'new';
    const cls = status === 'accepted' ? 'green' : status === 'rejected' ? 'danger' : 'gold';
    return `<span class="chip ${cls}">${esc(REQUEST_STATUS[status] || status)}</span>`;
  };
  const requestCard = (r) => `
    <div class="item-card"><div class="item-main">
      <div class="item-title">${esc(r.student_name)} ${reqStatusChip(r)}</div>
      <div class="item-meta">
        <span>${esc(r.subject_name || subjectName(r.subject_id))}</span>
        ${r.stage_label ? `<span>${esc(r.stage_label)}</span>` : ''}
        ${r.grade_label ? `<span>${esc(r.grade_label)}</span>` : ''}
        <span>ولي الأمر: ${esc(r.parent_name || '—')}</span>
        ${r.created_at ? `<span>${esc(fmtShort(r.created_at))}</span>` : ''}
      </div></div>
      ${r.status === 'accepted' || r.status === 'rejected' ? '' :
        `<div class="item-actions"><button class="btn btn-gold btn-sm" data-approve-req="${esc(r.id)}">قبول وتسجيل طالب</button></div>`}
    </div>`;

  /* الحسابات: مين سجّل حسابًا جديدًا ومين بانتظار الاعتماد والربط */
  const profiles = byDateDesc(state.profiles);
  const pendingAccounts = profiles.filter((pr) =>
    pr.role !== 'admin' && !linkedRecordOf(pr.id));
  const pendingByType = (type) =>
    pendingAccounts.filter((pr) => pr.requested_role === type).length;
  const profileCard = (pr) => {
    const linked = linkedRecordOf(pr.id);
    const typeLabel = requestedTypeLabel(pr) || ROLE_LABEL[pr.role] || pr.role;
    return `
    <div class="item-card"><div class="item-main">
      <div class="item-title">${esc(pr.full_name || pr.email || 'حساب بدون اسم')}
        ${pr.role === 'admin' ? '<span class="chip green">مدير مَدار</span>'
          : linked ? `<span class="chip green">مربوط بـ${esc(ACCOUNT_KINDS[linked.kind].label)}: ${esc(linked.record.full_name)}</span>`
          : '<span class="chip warn">بانتظار الاعتماد والربط</span>'}</div>
      <div class="item-meta">
        <span>${esc(typeLabel)}</span>
        ${pr.email ? `<span dir="ltr">${esc(pr.email)}</span>` : ''}
        ${pr.created_at ? `<span>سجّل: ${esc(fmtShort(pr.created_at))}</span>` : ''}
      </div></div>
      ${pr.role !== 'admin' && !linked
        ? '<div class="item-actions"><button class="btn btn-gold btn-sm" data-go="accounts">اعتماد وربط</button></div>' : ''}
    </div>`;
  };

  /* مين مسجلش: سجلات في مَدار بلا حساب دخول مربوط بعد */
  const noAccountStudents = state.students.filter((s) => !s.profile_id && s.is_active !== false);
  const noAccountTeachers = state.teachers.filter((t) => !t.profile_id);
  const noAccountParents = state.parents.filter((p) => !p.profile_id);
  const noAccountList = byDateDesc([
    ...noAccountStudents.map((s) => ({ kind: 'طالب', view: 'students', name: s.full_name,
      meta: s.grade_label || s.stage_label || '', created_at: s.created_at })),
    ...noAccountTeachers.map((t) => ({ kind: 'معلم', view: 'teachers', name: t.full_name,
      meta: subjectName(t.subject_id), created_at: t.created_at })),
    ...noAccountParents.map((p) => ({ kind: 'ولي أمر', view: 'parents', name: p.full_name,
      meta: p.phone || '', created_at: p.created_at })),
  ]);
  const noAccountTotal = noAccountList.length;

  /* أرقام المجريات */
  const activeStudents = state.students.filter((s) => s.is_active !== false).length;
  const activeGroups = state.groups.filter((g) => g.is_active !== false).length;
  const distinctSubjects = new Set(state.subjects.map((s) => s.name_ar)).size;
  const unpaid = subs.filter((s) => Number(s.amount || 0) - Number(s.paid_amount || 0) > 0);
  const unpaidSum = unpaid.reduce((sum, s) =>
    sum + (Number(s.amount || 0) - Number(s.paid_amount || 0)), 0);
  const collectedSum = subs.reduce((sum, s) => sum + Number(s.paid_amount || 0), 0);

  /* أحدث النشاطات الفعلية من كل مصدر متاح */
  const activity = [];
  requests.slice(0, 3).forEach((r) => activity.push({
    date: r.created_at, view: 'requests',
    icon: 'pending', text: `طلب تسجيل: ${r.student_name} — ${r.subject_name || subjectName(r.subject_id)} (${REQUEST_STATUS[r.status || 'new'] || r.status})`,
  }));
  profiles.slice(0, 3).forEach((pr) => activity.push({
    date: pr.created_at, view: 'accounts',
    icon: 'profile', text: `حساب جديد: ${pr.full_name || pr.email || 'بدون اسم'} — ${requestedTypeLabel(pr) || ROLE_LABEL[pr.role] || pr.role}`,
  }));
  if (files) files.slice(0, 2).forEach((f) => activity.push({
    date: f.created_at, view: 'files',
    icon: 'book', text: `ملف شرح: ${f.title || f.file_name || 'ملف'} — ${f.subject_name || ''}`,
  }));
  byDateDesc(state.groups).slice(0, 2).forEach((g) => activity.push({
    date: g.created_at, view: 'groups',
    icon: 'groups', text: `مجموعة: ${g.name}${g.schedule_text ? ' — ' + g.schedule_text : ''}`,
  }));
  if (payments) payments.slice(0, 2).forEach((p) => {
    const sub = subs.find((s) => String(s.id) === String(p.subscription_id));
    activity.push({
      date: p.paid_at || p.created_at, view: 'finance',
      icon: 'payments', text: `دفعة ${fmtMoney(p.amount)}${sub ? ' — ' + studentName(sub.student_id) : ''}`,
    });
  });
  activity.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const statBtn = (num, lbl, view, cls, ico) => `
    <button type="button" class="stat stat-btn kpi-card ${cls || ''}" data-go="${view}"
      title="فتح قسم ${lbl}"><span class="kpi-ico">${icon(ico || 'reports', 'ico-sm')}</span>
      <span class="kpi-body"><span class="num">${num}</span><span class="lbl">${lbl}</span></span></button>`;
  const overdueSubs = subs.filter(subIsOverdue);
  const followUps = [
    ...(newRequests.length ? [{ view: 'requests', ico: 'pending', tone: 'warn',
      text: `${newRequests.length} طلب تسجيل بانتظار المراجعة`, sub: `أحدثها: ${newRequests[0].student_name}` }] : []),
    ...(pendingAccounts.length ? [{ view: 'accounts', ico: 'profile', tone: 'warn',
      text: `${pendingAccounts.length} حساب بانتظار الاعتماد والربط`, sub: 'راجعها من قسم الحسابات' }] : []),
    ...(overdueSubs.length ? [{ view: 'finance', ico: 'payments', tone: 'danger',
      text: `${overdueSubs.length} اشتراك متأخر بمبلغ ${fmtMoney(financeSummary(subs).overdueSum)}`, sub: 'تابع التحصيل من الاشتراكات والمدفوعات' }] : []),
    ...(todayAbsences.length ? [{ view: 'attendance', ico: 'absent', tone: 'danger',
      text: `${todayAbsences.length} حالة غياب اليوم`, sub: 'أرسل رسائل الغياب لأولياء الأمور' }] : []),
    ...(noAccountTotal ? [{ view: 'accounts', ico: 'groups', tone: '',
      text: `${noAccountTotal} مسجل بلا حساب دخول مربوط`, sub: 'طلاب ومعلمون وأولياء أمور' }] : []),
  ];
  const qaCard = (id, ico, title, sub, tone) => `
    <button type="button" class="qa-card ${tone || ''}" id="${id}">
      <span class="qa-ico">${icon(ico, 'ico-sm')}</span>
      <span class="qa-text"><b>${title}</b><small>${sub}</small></span>
    </button>`;
  const panelHead = (title, view, btnLabel) => `
    <div class="panel-head"><h3>${title}</h3>
    <button class="btn btn-ghost btn-sm" data-go="${view}">${btnLabel || 'عرض الكل ←'}</button></div>`;

  const dayName = new Date().toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long' });
  root.innerHTML = `
    <section class="adm-welcome">
      <div class="adm-welcome-text">
        <h2>مرحبًا بك في مدار</h2>
        <p>إدارة ومتابعة جميع العمليات التعليمية من مكان واحد.</p>
        <div class="adm-welcome-meta">
          <span>${icon('schedule', 'ico-sm')} ${esc(dayName)} — ${esc(fmtDate(today))}</span>
          <span>${icon('profile', 'ico-sm')} ${esc(state.profile.full_name || 'مدير مَدار')}</span>
          ${newRequests.length ? `<button type="button" class="adm-welcome-alert" id="req-alert-go">${icon('bell', 'ico-sm')} ${newRequests.length} طلب تسجيل جديد بانتظار المراجعة</button>` : ''}
        </div>
      </div>
      <button type="button" class="adm-welcome-art" data-go="branches" title="فتح إدارة الأقسام والمواد" aria-label="مواد مَدار — فتح إدارة الأقسام والمواد">
<img class="adm-welcome-photo" src="assets/hero-students.jpg" alt="" aria-hidden="true" loading="lazy">
        <span>${distinctSubjects} مادة في ${state.branches.length} قسم</span>
      </button>
    </section>
    <div id="ps-admin-card"></div>
    <section aria-label="المؤشرات الرئيسية"><div class="stats kpi-grid">
      ${statBtn(activeStudents, 'الطلاب النشطون', 'students', 'navy', 'roles/student')}
      ${statBtn(state.teachers.length, 'المعلمون', 'teachers', 'green', 'roles/teacher')}
      ${statBtn(newRequests.length, 'طلبات التسجيل الجديدة', 'requests', newRequests.length ? 'danger' : 'green', 'pending')}
      ${statBtn(activeGroups, 'المجموعات', 'groups', '', 'groups')}
    </div></section>
    <section aria-label="مؤشرات إضافية"><div class="stats kpi-grid kpi-grid--secondary">
      ${statBtn(distinctSubjects, 'المواد الدراسية', 'branches', '', 'book')}
      ${statBtn(pendingAccounts.length, 'الحسابات المنتظرة', 'accounts', pendingAccounts.length ? 'warn' : 'green', 'profile')}
      ${statBtn(files ? files.length : '—', files ? 'ملفات الشرح والتنزيل' : 'ملفات الشرح (غير متاحة بعد)', 'files', '', 'exams')}
      ${statBtn(todayAbsences.length, 'غياب اليوم', 'attendance', 'danger', 'absent')}
    </div></section>
    <section class="adm-section" aria-label="الإجراءات السريعة">
      <div class="panel-head"><h3>الإجراءات السريعة</h3></div>
      <div class="qa-grid">
        ${qaCard('qa-student', 'roles/student', 'إضافة طالب جديد', 'تسجيل طالب في مَدار', 'tone-teal')}
        ${qaCard('qa-teacher', 'roles/teacher', 'إضافة معلم', 'معلم جديد ومادته', 'tone-navy')}
        ${qaCard('qa-requests-top', 'pending', 'مراجعة طلبات التسجيل', newRequests.length ? `${newRequests.length} طلب جديد` : 'لا طلبات جديدة', 'tone-coral')}
        ${qaCard('qa-attendance', 'attendance', 'تسجيل الحضور', 'حضور وغياب حصص اليوم', 'tone-green')}
        ${qaCard('qa-group', 'groups', 'إدارة المجموعات', 'مجموعة جديدة ومواعيدها', 'tone-gold')}
        ${qaCard('qa-finance', 'payments', 'تسجيل دفعة', 'اشتراكات المجموعات والمتأخرات', 'tone-teal')}
      </div>
    </section>
    <div class="grid-2">
      <div class="panel">
        <div class="panel-head"><h3>آخر النشاطات</h3></div>
        ${activity.length
          ? `<div class="list">${activity.slice(0, 7).map((a) => `
            <button type="button" class="activity-row" data-go="${a.view}">
              <span class="activity-ico">${icon(a.icon || 'reports', 'ico-sm')}</span>
              <span class="activity-text">${esc(a.text)}</span>
              <span class="muted small">${esc(fmtShort(a.date))}</span>
            </button>`).join('')}</div>`
          : '<p class="muted">لا نشاط مسجل بعد — أول طلب تسجيل أو حساب أو ملف سيظهر هنا.</p>'}
        ${files === null ? '<p class="muted small mt">ملحوظة: جدول ملفات الشروحات غير متاح بعد، فلا تظهر الملفات في النشاطات.</p>' : ''}
        ${payments === null ? '<p class="muted small mt">ملحوظة: جدول المدفوعات غير متاح، فلا تظهر الدفعات في النشاطات.</p>' : ''}
      </div>
      <div class="panel">
        <div class="panel-head"><h3>تحتاج إلى متابعتك</h3></div>
        ${followUps.length
          ? `<div class="list">${followUps.map((f) => `
            <button type="button" class="activity-row follow-row ${f.tone}" data-go="${f.view}">
              <span class="activity-ico">${icon(f.ico, 'ico-sm')}</span>
              <span class="activity-text"><b>${esc(f.text)}</b><small>${esc(f.sub)}</small></span>
              <span aria-hidden="true">←</span>
            </button>`).join('')}</div>`
          : '<p class="muted">لا شيء يحتاج متابعتك الآن — كل الطلبات والحسابات والاشتراكات محدثة.</p>'}
      </div>
    </div>
    <div class="grid-2">
      <div class="panel">
        ${panelHead('طلبات التسجيل المسجلة', 'requests')}
        <div class="count-chips">
          <span class="chip">الكل: ${requests.length}</span>
          <span class="chip gold">جديدة بانتظار المراجعة: ${newRequests.length}</span>
          <span class="chip green">مقبولة: ${acceptedRequests.length}</span>
          <span class="chip danger">مرفوضة: ${rejectedRequests.length}</span>
          ${otherRequests ? `<span class="chip warn">أخرى (تم التواصل): ${otherRequests}</span>` : ''}
        </div>
        ${requests.length
          ? `<div class="list">${requests.slice(0, 5).map(requestCard).join('')}</div>`
          : '<p class="muted">لا توجد طلبات تسجيل بعد. الطلبات الواردة من الصفحة العامة ستظهر هنا فور وصولها.</p>'}
      </div>
      <div class="panel">
        ${panelHead('الحسابات — مين سجّل ومين بانتظار الاعتماد', 'accounts', 'فتح الحسابات ←')}
        <div class="count-chips">
          <span class="chip">كل الحسابات: ${profiles.length}</span>
          <span class="chip ${pendingAccounts.length ? 'warn' : 'green'}">بانتظار الاعتماد والربط: ${pendingAccounts.length}</span>
          ${pendingByType('teacher') ? `<span class="chip gold">معلم جديد: ${pendingByType('teacher')}</span>` : ''}
          ${pendingByType('student') ? `<span class="chip gold">طالب: ${pendingByType('student')}</span>` : ''}
          ${pendingByType('parent') ? `<span class="chip gold">ولي أمر: ${pendingByType('parent')}</span>` : ''}
        </div>
        ${profiles.length
          ? `<div class="list">${profiles.slice(0, 5).map(profileCard).join('')}</div>`
          : '<p class="muted">لا حسابات مسجلة بعد. من ينشئ حسابًا من «إنشاء حساب» سيظهر هنا فورًا.</p>'}
      </div>
    </div>
    <div class="grid-2">
      <div class="panel">
        ${panelHead('⏳ مين لسه ما سجّلش حساب', 'accounts', 'الحسابات والربط ←')}
        <p class="muted small">مسجلون في مَدار لكن بلا حساب دخول مربوط بعد — إما لم ينشئوا حسابًا، أو أنشأوه ولم يُربط بسجلهم.</p>
        <div class="count-chips">
          <span class="chip ${noAccountStudents.length ? 'warn' : 'green'}">طلاب بلا حساب: ${noAccountStudents.length}</span>
          <span class="chip ${noAccountTeachers.length ? 'warn' : 'green'}">معلمون بلا حساب: ${noAccountTeachers.length}</span>
          <span class="chip ${noAccountParents.length ? 'warn' : 'green'}">أولياء أمور بلا حساب: ${noAccountParents.length}</span>
          ${newRequests.length ? `<span class="chip gold">طلبات لم تُستكمل (بانتظار القبول): ${newRequests.length}</span>` : ''}
        </div>
        ${noAccountTotal
          ? `<div class="list">${noAccountList.slice(0, 6).map((x) => `
            <button type="button" class="activity-row" data-go="${x.view}">
              <span><span class="chip warn">${esc(x.kind)}</span> <b>${esc(x.name)}</b>${x.meta ? ` — ${esc(x.meta)}` : ''}</span>
              <span class="muted small">${esc(fmtShort(x.created_at))}</span>
            </button>`).join('')}</div>
            ${noAccountTotal > 6 ? `<p class="muted small mt">و${noAccountTotal - 6} آخرون — الربط من قسم «الحسابات».</p>` : ''}`
          : '<p class="muted">كل المسجلين في مَدار لديهم حساب دخول مربوط. </p>'}
      </div>
      <div class="panel">
        ${panelHead('الاشتراكات والمدفوعات', 'finance', 'فتح الماليات ←')}
        ${(() => { const total = Math.max(1, collectedSum + unpaidSum);
          const bar = (lbl, val, cls) => `<div class="fin-bar-row"><span>${lbl}</span>
            <div class="fin-bar"><i class="${cls}" style="width:${Math.round(val / total * 100)}%"></i></div>
            <b>${fmtMoney(val)}</b></div>`;
          return `<div class="fin-chart">${bar('المحصّل', collectedSum, 'ok')}${bar('المتبقي', unpaidSum, 'warn')}${bar('المتأخر', financeSummary(subs).overdueSum, 'danger')}</div>
          <p class="muted small mt">${subs.length} اشتراك مسجل — ${unpaid.length} غير خالص، منها ${overdueSubs.length} متأخر.</p>`; })()}
      </div>
    <div class="grid-2">
      <div class="panel">
        ${panelHead('اليوم والماليات', 'finance', 'فتح الماليات ←')}
        <div class="list">
          <button type="button" class="activity-row" data-go="attendance">
            <span>حصص اليوم: <b>${todaySessions.length}</b>${todaySessions.length
              ? ` — حاضر ${attCount('present')}، متأخر ${attCount('late')}، غائب ${attCount('absent')}${attCount('excused') ? `، بعذر ${attCount('excused')}` : ''}`
              : ' (لا حصص مسجلة اليوم بعد)'}</span>
            <span class="muted small">الحضور والغياب ←</span>
          </button>
          <button type="button" class="activity-row" data-go="finance">
            <span>اشتراكات المجموعات: <b>${subs.length}</b> — غير خالصة ${unpaid.length} بمبلغ ${fmtMoney(unpaidSum)}،
              متأخرة ${subs.filter(subIsOverdue).length} بمبلغ ${fmtMoney(financeSummary(subs).overdueSum)}، والمحصّل حتى الآن ${fmtMoney(collectedSum)}</span>
            <span class="muted small">الماليات ←</span>
          </button>
          <button type="button" class="activity-row" data-go="files">
            <span>ملفات الشروحات والتنزيلات: <b>${files ? files.length : 'غير متاحة بعد'}</b>${files && files[0]
              ? ` — أحدثها: ${esc(files[0].title || files[0].file_name || 'ملف')} (${esc(files[0].subject_name || '')})` : ''}</span>
            <span class="muted small">الملفات ←</span>
          </button>
          <button type="button" class="activity-row" data-go="branches">
            <span>الأقسام والمواد: <b>${state.branches.length} قسم</b> و<b>${distinctSubjects} مادة</b> للمراحل الابتدائية والإعدادية والثانوية</span>
            <span class="muted small">الأقسام والمواد ←</span>
          </button>
        </div>
      </div>
      <div class="panel">
        ${panelHead('غياب اليوم', 'attendance', 'الحضور والغياب ←')}
        ${todayAbsences.length ? `<div class="list">${todayAbsences.map((a) => {
          const st = state.students.find((s) => s.id === a.student_id);
          const sess = todaySessions.find((s) => s.id === a.session_id);
          return `<div class="item-card"><div class="item-main">
            <div class="item-title">${esc(st ? st.full_name : 'طالب')}</div>
            <div class="item-meta"><span>${esc(sess ? groupName(sess.group_id) : '')}</span>
            ${a.note ? `<span>${esc(a.note)}</span>` : ''}</div></div>
            ${st ? `<div class="item-actions"><button class="btn btn-wa btn-sm" data-absent-wa="${esc(st.id)}">رسالة غياب واتساب</button></div>` : ''}
          </div>`;
        }).join('')}</div>`
        : '<p class="muted">لا يوجد غياب مسجل اليوم حتى الآن. سجّل حضور حصص اليوم من قسم «الحضور والغياب».</p>'}
      </div>
    </div>`;

  $$('[data-go]', root).forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  if (window.MadarPlatformSubs) window.MadarPlatformSubs.mountAdminCard($('#ps-admin-card'));
  $('#qa-requests-top').addEventListener('click', () => go('requests'));
  const rag = $('#req-alert-go');
  if (rag) rag.addEventListener('click', () => go('requests'));
  $('#qa-teacher').addEventListener('click', () => teacherForm());
  $('#qa-student').addEventListener('click', () => studentForm());
  $('#qa-attendance').addEventListener('click', () => go('attendance'));
  const qaReport = $('#qa-report'); if (qaReport) qaReport.addEventListener('click', pickStudentForReport);
  $('#qa-group').addEventListener('click', () => groupForm());
  $('#qa-finance').addEventListener('click', () => { state.financeTab = 'groups'; go('finance'); });
  $$('[data-absent-wa]', root).forEach((b) => b.addEventListener('click', () => {
    const st = state.students.find((s) => s.id === b.dataset.absentWa);
    if (st) absenceWhatsApp(st, today);
  }));
  $$('[data-approve-req]', root).forEach((b) => b.addEventListener('click', () => {
    const r = state.requests.find((x) => String(x.id) === b.dataset.approveReq);
    if (r) approveRequest(r);
  }));
}

function pickStudentForReport() {
  if (!state.students.length) {
    toastErr('لا يوجد طلاب مسجلون بعد — أضف طالبًا أولًا من قسم «الطلاب».');
    return;
  }
  openFormModal({
    title: 'تقرير واتساب لولي أمر',
    submitLabel: 'تجهيز التقرير',
    fields: [{
      name: 'student_id', label: 'اختر الطالب', type: 'select', required: true,
      options: state.students.map((s) => ({
        value: s.id, label: `${s.full_name}${s.code ? ' (' + s.code + ')' : ''} — ${s.grade_label || ''}`,
      })),
    }],
    onSubmit: async (values) => {
      const st = state.students.find((s) => String(s.id) === String(values.student_id));
      closeModal();
      if (st) await reportForStudent(st);
      return false;
    },
  });
}

async function absenceWhatsApp(student, dateISO) {
  const parents = await studentParentLinks(student.id);
  const parent = parents[0];
  const text = [
    'السلام عليكم' + (parent ? ` أستاذ/ة ${parent.full_name}` : '') + '،',
    `نحيطكم علمًا بأن الطالب ${student.full_name} كان غائبًا اليوم (${fmtDate(dateISO || todayISO())}) عن حصته في «مَدار».`,
    'نرجو إفادتنا بسبب الغياب، ونتمنى له دوام الصحة والتوفيق.',
    'إدارة مَدار ',
  ].join('\n');
  openWhatsAppReport({
    title: `رسالة غياب — ${student.full_name}`,
    phone: (parent && parent.phone) || student.phone || '', text,
  });
}

/* ---------- الفروع والمواد ---------- */
function adminBranches(root) {
  root.innerHTML = `
    ${viewHead('إدارة الأقسام والمواد', 'كل فرع له عنوانه ومادته الأساسية، ويمكن إضافة مواد إضافية لكل فرع.',
      `<button class="btn btn-gold" id="add-branch">+ فرع جديد</button>
       <button class="btn" id="add-subject">+ مادة جديدة</button>`)}
    ${state.branches.length ? `<div class="list">${state.branches.map((b) => {
      const subs = state.subjects.filter((s) => s.branch_id === b.id);
      return `<div class="item-card" style="border-inline-start:5px solid ${esc(b.color || '#087F83')}">
        <div class="item-main">
          <div class="item-title">${esc(b.name_ar)} ${b.is_active === false ? '<span class="chip danger">غير مفعّل</span>' : '<span class="chip green">مفعّل</span>'}</div>
          <div class="item-meta">
            ${b.branch_title ? `<span>${esc(b.branch_title)}</span>` : ''}
            ${b.subject_name ? `<span>المادة الأساسية: ${esc(b.subject_name)}</span>` : ''}
            <span>مواد الفرع: ${subs.length ? subs.map((s) => esc(s.name_ar) + (s.stage_label ? ' (' + esc(s.stage_label) + ')' : '')).join('، ') : 'لا توجد مواد بعد'}</span>
          </div>
        </div>
        <div class="item-actions">
          ${subs.map((s) => `<button class="btn btn-admin btn-sm" data-manage-subject="${esc(s.id)}">إدارة ${esc(s.name_ar)}${s.stage_label ? ' — ' + esc(s.stage_label) : ''}</button>`).join('')}
          <button class="btn btn-outline btn-sm" data-add-subject="${esc(b.id)}">+ مادة لهذا الفرع</button>
          <button class="btn btn-ghost btn-sm" data-edit-branch="${esc(b.id)}">تعديل</button>
          <button class="btn btn-ghost btn-sm" data-del-branch="${esc(b.id)}" style="color:var(--danger)">حذف</button>
        </div></div>`;
    }).join('')}</div>`
    : emptyState('لا توجد فروع بعد', 'ابدأ بإضافة أول فرع — مثال: «الجنرال في اللغة الفرنسية» بمادة اللغة الفرنسية.',
        '<button class="btn btn-gold" id="add-branch-empty">+ إضافة أول فرع</button>')}`;
  const bind = (id) => { const el = $(id); if (el) el.addEventListener('click', () => branchForm()); };
  bind('#add-branch'); bind('#add-branch-empty');
  $('#add-subject').addEventListener('click', () => subjectForm());
  $$('[data-add-subject]').forEach((b) => b.addEventListener('click', () => subjectForm(b.dataset.addSubject)));
  $$('[data-manage-subject]').forEach((b) => b.addEventListener('click', () => {
    state.manageSubjectId = b.dataset.manageSubject; go('subject-manage');
  }));
  $$('[data-edit-branch]').forEach((b) => b.addEventListener('click', () =>
    branchForm(state.branches.find((x) => String(x.id) === b.dataset.editBranch))));
  $$('[data-del-branch]').forEach((b) => b.addEventListener('click', () => {
    const br = state.branches.find((x) => String(x.id) === b.dataset.delBranch);
    confirmModal('حذف الفرع', `سيتم حذف فرع «${br.name_ar}». قد يفشل الحذف إن كانت هناك بيانات مرتبطة به.`,
      'حذف الفرع', async () => { await deleteRow('branches', br.id); toastOk('تم حذف الفرع'); await refreshAdmin(); });
  }));
}

function branchForm(branch) {
  openFormModal({
    title: branch ? `تعديل فرع: ${branch.name_ar}` : 'فرع جديد',
    submitLabel: branch ? 'حفظ التعديلات' : 'إضافة الفرع',
    fields: [
      { name: 'name_ar', label: 'اسم الفرع', required: true, value: branch && branch.name_ar, placeholder: 'مثال: فرع اللغة الفرنسية' },
      { name: 'branch_title', label: 'العنوان التسويقي للفرع', value: branch && branch.branch_title, placeholder: 'مثال: الجنرال في اللغة الفرنسية' },
      { name: 'subject_name', label: 'المادة الأساسية', value: branch && branch.subject_name, placeholder: 'مثال: اللغة الفرنسية',
        hint: branch ? '' : 'سيتم إنشاء هذه المادة تلقائيًا داخل الفرع لتتمكن من تعيين المعلمين عليها.' },
      { name: 'color', label: 'لون الفرع', type: 'text', value: (branch && branch.color) || '#087F83', placeholder: '#087F83' },
      { name: 'is_active', label: 'الفرع مفعّل ويظهر في الصفحة العامة', type: 'checkbox', value: !branch || branch.is_active !== false },
    ],
    onSubmit: async (v) => {
      const payload = {
        name_ar: v.name_ar, branch_title: v.branch_title || null,
        subject_name: v.subject_name || null, color: v.color || null, is_active: v.is_active,
      };
      if (branch) {
        await updateRow('branches', branch.id, payload);
        toastOk('تم حفظ تعديلات الفرع');
      } else {
        const created = await insertRow('branches', payload);
        if (v.subject_name) {
          await insertRow('subjects', { branch_id: created.id, name_ar: v.subject_name });
        }
        toastOk('تمت إضافة الفرع' + (v.subject_name ? ' ومادته الأساسية' : ''));
      }
      await refreshAdmin();
    },
  });
}

function subjectForm(branchId) {
  if (!state.branches.length) { toastErr('أضف فرعًا أولًا قبل إضافة المواد.'); return; }
  openFormModal({
    title: 'مادة جديدة', submitLabel: 'إضافة المادة',
    fields: [
      { name: 'branch_id', label: 'الفرع', type: 'select', required: true, value: branchId || '', options: branchOptions(false) },
      { name: 'name_ar', label: 'اسم المادة', required: true, placeholder: 'مثال: اللغة الفرنسية' },
    ],
    onSubmit: async (v) => {
      await insertRow('subjects', { branch_id: v.branch_id, name_ar: v.name_ar });
      toastOk('تمت إضافة المادة');
      await refreshAdmin();
    },
  });
}

/* ============================================================
   إدارة المواد والمجموعات — المدير الرئيسي يدير كل مادة وكل مدرس
   من بطاقته مباشرة: مجموعات ومواعيد وطلاب وملفات وطلبات.
   صلاحيات المعلم لقسمه فقط كما هي (هذه الشاشات للإدارة فقط).
   ============================================================ */
function manageGroupCardHTML(g, enrollments) {
  const count = enrollments.filter((e) => String(e.group_id) === String(g.id)).length;
  return `<div class="item-card"><div class="item-main">
    <div class="item-title">${esc(g.name)}${g.is_active === false ? ' <span class="chip danger">غير مفعّلة</span>' : ''}</div>
    <div class="item-meta">
      <span class="chip gold">${esc(subjectName(g.subject_id))}</span>
      <span>المعلم: ${esc(teacherName(g.teacher_id))}</span>
      ${g.grade_label ? `<span>${esc(g.grade_label)}</span>` : ''}
      <span>${esc(g.schedule_text || 'المواعيد غير محددة بعد')}</span>
      <span class="chip green">${count} طالب</span>
      <span class="chip ${g.monthly_fee != null ? 'gold' : 'warn'}">${esc(groupFeeLabel(g))}</span>
    </div></div>
    <div class="item-actions">
      <button class="btn btn-green btn-sm" data-mg-att="${esc(g.id)}">تسجيل الحضور</button>
      <button class="btn btn-gold btn-sm" data-mg-finance="${esc(g.id)}">اشتراكات المجموعة</button>
      <button class="btn btn-outline btn-sm" data-mg-enroll="${esc(g.id)}">طلاب المجموعة</button>
      <button class="btn btn-ghost btn-sm" data-mg-edit="${esc(g.id)}">تعديل والمواعيد</button>
      <button class="btn btn-ghost btn-sm" data-mg-del="${esc(g.id)}" style="color:var(--danger)">حذف</button>
    </div></div>`;
}
function bindManageGroupCards(enrollments) {
  $$('[data-mg-finance]').forEach((b) => b.addEventListener('click', () =>
    openGroupFinance(b.dataset.mgFinance)));
  $$('[data-mg-att]').forEach((b) => b.addEventListener('click', () => {
    state.attendanceGroupId = b.dataset.mgAtt; state.attendanceSessionId = ''; go('attendance');
  }));
  $$('[data-mg-enroll]').forEach((b) => b.addEventListener('click', () =>
    enrollForm(state.groups.find((x) => String(x.id) === b.dataset.mgEnroll), enrollments)));
  $$('[data-mg-edit]').forEach((b) => b.addEventListener('click', () =>
    groupForm(state.groups.find((x) => String(x.id) === b.dataset.mgEdit))));
  $$('[data-mg-del]').forEach((b) => b.addEventListener('click', () => {
    const g = state.groups.find((x) => String(x.id) === b.dataset.mgDel);
    confirmModal('حذف المجموعة', `سيتم حذف مجموعة «${g.name}».`, 'حذف المجموعة',
      async () => { await deleteRow('groups', g.id); toastOk('تم حذف المجموعة'); await refreshAdmin(); });
  }));
}
function bindManageNav() {
  $$('[data-manage-subject]').forEach((b) => b.addEventListener('click', () => {
    state.manageSubjectId = b.dataset.manageSubject; go('subject-manage');
  }));
  $$('[data-manage-teacher]').forEach((b) => b.addEventListener('click', () => {
    state.manageTeacherId = b.dataset.manageTeacher; go('teacher-manage');
  }));
  $$('[data-manage-home]').forEach((b) => b.addEventListener('click', () => go('manage')));
}

async function adminManage(root) {
  const [enrollments, allSubs] = await Promise.all([
    q('group_students').catch(() => []),
    q('subscriptions').catch(() => []),
  ]);
  const finOf = (groups) => financeSummary(allSubs.filter((x) =>
    groups.some((g) => String(g.id) === String(x.group_id))));
  const finChip = (groups) => {
    const f = finOf(groups);
    return `<span class="chip ${f.overdue.length ? 'danger' : f.rest > 0 ? 'warn' : 'green'}">متبقي ${fmtMoney(f.rest)}${f.overdue.length ? ` — متأخرات ${f.overdue.length} (${fmtMoney(f.overdueSum)})` : ''}</span>`;
  };
  const term = (state.manageSearch || '').trim();
  const match = (txt) => !term || String(txt || '').includes(term);
  const subjects = state.subjects.filter((s) => match(s.name_ar) || match(s.stage_label));
  const teachers = state.teachers.filter((t) => match(t.full_name) || match(subjectName(t.subject_id)));
  const groupsOfSubject = (sid) => state.groups.filter((g) => String(g.subject_id) === String(sid));
  const groupsOfTeacher = (tid) => state.groups.filter((g) => String(g.teacher_id) === String(tid));
  const studentsIn = (groups) => new Set(enrollments
    .filter((e) => groups.some((g) => String(g.id) === String(e.group_id)))
    .map((e) => String(e.student_id))).size;
  root.innerHTML = `
    ${viewHead('إدارة المواد والمجموعات',
      'كل مادة وكل مدرس في بطاقته: اضغط «إدارة» على البطاقة نفسها لتدخل مجموعاته ومواعيده وطلابه وملفاته وطلباته بصلاحية المدير الرئيسي.',
      `<button class="btn btn-gold" id="mg-add-group">+ مجموعة جديدة</button>
       <button class="btn" id="mg-add-teacher">+ معلم جديد</button>`)}
    <div class="toolbar"><div class="field"><label>بحث عن مادة أو مدرس</label>
      <input id="mg-search" value="${esc(term)}" placeholder="مثال: اللغة الفرنسية أو اسم المدرس"></div></div>
    <h3 class="manage-h">المواد (${subjects.length})</h3>
    ${subjects.length ? `<div class="list">${subjects.map((s) => {
      const gs = groupsOfSubject(s.id);
      const ts = state.teachers.filter((t) => String(t.subject_id) === String(s.id));
      const reqs = state.requests.filter((r) => String(r.subject_id) === String(s.id) &&
        (!r.status || r.status === 'new' || r.status === 'pending'));
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(s.name_ar)}${s.stage_label ? ` <span class="chip">${esc(s.stage_label)}</span>` : ''}</div>
        <div class="item-meta">
          <span>${esc(branchName(s.branch_id))}</span>
          <span>المدرسون: ${ts.length ? ts.map((t) => esc(t.full_name)).join('، ') : 'لا مدرس بعد'}</span>
          <span class="chip green">${gs.length} مجموعة</span>
          <span>${studentsIn(gs)} طالب في المجموعات</span>
          ${finChip(gs)}
          ${reqs.length ? `<span class="chip danger">${reqs.length} طلب تسجيل جديد</span>` : ''}
        </div></div>
        <div class="item-actions">
          <button class="btn btn-admin" data-manage-subject="${esc(s.id)}">إدارة المادة ومجموعاتها</button>
          ${gs.length ? `<button class="btn btn-gold btn-sm" data-mg-finance="${esc(gs[0].id)}">اشتراكات مجموعاتها</button>` : ''}
          <button class="btn btn-outline btn-sm" data-mg-new-group-subject="${esc(s.id)}">+ مجموعة</button>
        </div></div>`;
    }).join('')}</div>`
    : emptyState('لا مواد مطابقة', term ? 'جرّب كلمة بحث أخرى.' : 'أضف المواد من «إدارة الأقسام والمواد» أولًا.')}
    <h3 class="manage-h">المدرسون (${teachers.length})</h3>
    ${teachers.length ? `<div class="list">${teachers.map((t) => {
      const gs = groupsOfTeacher(t.id);
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(t.full_name)}</div>
        <div class="item-meta">
          <span class="chip gold">${esc(subjectName(t.subject_id))}</span>
          <span>${esc(branchName(subjectBranchId(t.subject_id)))}</span>
          <span class="chip green">${gs.length} مجموعة</span>
          <span>${studentsIn(gs)} طالب في مجموعاته</span>
          ${finChip(gs)}
          ${accountChipHTML(t)}
        </div></div>
        <div class="item-actions">
          <button class="btn btn-admin" data-manage-teacher="${esc(t.id)}">إدارة المدرس ومجموعاته</button>
          ${gs.length ? `<button class="btn btn-gold btn-sm" data-mg-finance="${esc(gs[0].id)}">اشتراكات مجموعاته</button>` : ''}
          <button class="btn btn-outline btn-sm" data-mg-new-group-teacher="${esc(t.id)}">+ مجموعة</button>
        </div></div>`;
    }).join('')}</div>`
    : emptyState('لا مدرسون مطابقون', term ? 'جرّب كلمة بحث أخرى.' : 'أضف أول مدرس من زر «+ معلم جديد».')}`;
  $('#mg-add-group').addEventListener('click', () => groupForm());
  $('#mg-add-teacher').addEventListener('click', () => teacherForm());
  const search = $('#mg-search');
  search.addEventListener('input', () => {
    state.manageSearch = search.value;
    clearTimeout(search._t);
    search._t = setTimeout(async () => {
      await renderView();
      const el = $('#mg-search');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    }, 350);
  });
  bindManageNav();
  $$('[data-mg-finance]').forEach((b) => b.addEventListener('click', () =>
    openGroupFinance(b.dataset.mgFinance)));
  $$('[data-mg-new-group-subject]').forEach((b) => b.addEventListener('click', () => {
    const s = state.subjects.find((x) => String(x.id) === b.dataset.mgNewGroupSubject);
    groupForm(null, { subject_id: s.id, branch_id: s.branch_id });
  }));
  $$('[data-mg-new-group-teacher]').forEach((b) => b.addEventListener('click', () => {
    const t = state.teachers.find((x) => String(x.id) === b.dataset.mgNewGroupTeacher);
    groupForm(null, { teacher_id: t.id, subject_id: t.subject_id, branch_id: subjectBranchId(t.subject_id) });
  }));
}

async function adminSubjectManage(root) {
  const subject = state.subjects.find((s) => String(s.id) === String(state.manageSubjectId));
  if (!subject) { go('manage'); return; }
  const [enrollments, files, allSubs] = await Promise.all([
    q('group_students').catch(() => []),
    q('subject_files', (x) => x.eq('subject_name', subject.name_ar)
      .order('created_at', { ascending: false })).catch(() => null),
    q('subscriptions').catch(() => []),
  ]);
  const groups = state.groups.filter((g) => String(g.subject_id) === String(subject.id));
  const fin = financeSummary(allSubs.filter((x) =>
    groups.some((g) => String(g.id) === String(x.group_id))));
  const teachers = state.teachers.filter((t) => String(t.subject_id) === String(subject.id));
  const requests = state.requests.filter((r) => String(r.subject_id) === String(subject.id) ||
    (r.subject_name === subject.name_ar && (!subject.stage_label || !r.stage_label || r.stage_label === subject.stage_label)));
  const openRequests = requests.filter((r) => !r.status || r.status === 'new' || r.status === 'pending');
  root.innerHTML = `
    ${viewHead(`إدارة مادة: ${subject.name_ar}${subject.stage_label ? ' — ' + subject.stage_label : ''}`,
      `${branchName(subject.branch_id)} — مجموعات المادة ومواعيدها وطلابها ومدرسوها وملفاتها وطلبات تسجيلها، بصلاحية المدير الرئيسي.`,
      `<button class="btn btn-outline" data-manage-home>← كل المواد والمدرسين</button>
       <button class="btn btn-gold" id="sm-add-group">+ مجموعة لهذه المادة</button>
       <button class="btn" id="sm-add-teacher">+ معلم لهذه المادة</button>`)}
    <div class="stats">
      <div class="stat"><div class="num">${groups.length}</div><div class="lbl">مجموعة</div></div>
      <div class="stat"><div class="num">${teachers.length}</div><div class="lbl">مدرس</div></div>
      <div class="stat"><div class="num">${openRequests.length}</div><div class="lbl">طلب تسجيل جديد</div></div>
      <div class="stat"><div class="num">${files ? files.length : '—'}</div><div class="lbl">ملف شرح</div></div>
      <div class="stat ${fin.rest > 0 ? 'danger' : 'green'}"><div class="num">${fmtMoney(fin.rest)}</div><div class="lbl">متبقي اشتراكات مجموعات المادة</div></div>
      <div class="stat ${fin.overdue.length ? 'danger' : 'green'}"><div class="num">${fin.overdue.length}</div><div class="lbl">اشتراك متأخر (${fmtMoney(fin.overdueSum)})</div></div>
    </div>
    <div class="quick-actions">
      ${groups.length ? `<button class="btn btn-gold btn-lg" data-mg-finance="${esc(groups[0].id)}">اشتراكات مجموعات المادة</button>
      <button class="btn btn-outline btn-lg" id="sm-overdue">⏰ كشف المتأخرات</button>` : ''}
    </div>
    <h3 class="manage-h">مجموعات المادة ومواعيدها</h3>
    ${groups.length ? `<div class="list">${groups.map((g) => manageGroupCardHTML(g, enrollments)).join('')}</div>`
      : emptyState('لا مجموعات لهذه المادة بعد', 'أنشئ أول مجموعة بمواعيدها واربطها بمدرس وطلابها.',
          '<button class="btn btn-gold" id="sm-add-group-empty">+ مجموعة لهذه المادة</button>')}
    <h3 class="manage-h">مدرسو المادة</h3>
    ${teachers.length ? `<div class="list">${teachers.map((t) => `
      <div class="item-card"><div class="item-main">
        <div class="item-title">${esc(t.full_name)}</div>
        <div class="item-meta"><span class="chip gold">${esc(subject.name_ar)}</span>
        <span>${state.groups.filter((g) => String(g.teacher_id) === String(t.id)).length} مجموعة</span>
        ${accountChipHTML(t)}</div></div>
        <div class="item-actions">
          <button class="btn btn-admin btn-sm" data-manage-teacher="${esc(t.id)}">إدارة المدرس ومجموعاته</button>
        </div></div>`).join('')}</div>`
      : emptyState('لا مدرس لهذه المادة بعد', 'أضف مدرسًا وحدد هذه المادة مادته الأساسية.')}
    <h3 class="manage-h">طلبات تسجيل المادة (${openRequests.length} جديد)</h3>
    ${requests.length ? `<div class="list">${requests.slice(0, 10).map((r) => `
      <div class="item-card"><div class="item-main">
        <div class="item-title">${esc(r.student_name)}</div>
        <div class="item-meta"><span>${esc(r.grade_label || r.stage_label || '')}</span>
        <span class="chip">${esc(REQUEST_STATUS[r.status || 'new'] || r.status)}</span>
        ${r.phone ? `<span dir="ltr">${esc(r.phone)}</span>` : ''}</div></div>
        <div class="item-actions"><button class="btn btn-outline btn-sm" data-sm-requests>فتح طلبات التسجيل</button></div>
      </div>`).join('')}</div>`
      : emptyState('لا طلبات تسجيل لهذه المادة بعد', 'طلبات الطلاب من الصفحة العامة ستظهر هنا وفي «طلبات التسجيل».')}
    <h3 class="manage-h">ملفات وشروحات المادة</h3>
    ${files === null ? emptyState('جدول الملفات غير متاح بعد', 'شغّل supabase/subject-files.sql في Supabase SQL Editor أولًا.')
      : files.length ? `<div class="list">${files.map((f) => {
        const url = '#';
        return `<div class="item-card"><div class="item-main">
          <div class="item-title">${esc(f.title || f.file_name || 'ملف')}</div>
          <div class="item-meta">${f.file_name ? `<span>${esc(f.file_name)}</span>` : ''}
          ${f.created_at ? `<span>${esc(fmtDate(String(f.created_at).slice(0, 10)))}</span>` : ''}</div></div>
          <div class="item-actions">
            <a class="btn btn-outline btn-sm" href="${esc(url)}" data-signed-path="${esc(f.file_path)}">عرض / تنزيل</a>
            ${window.MadarPlatformSubs ? window.MadarPlatformSubs.libraryToggleHTML(f) : ''}
            <button class="btn btn-ghost btn-sm" data-sm-del-file="${esc(f.id)}" data-path="${esc(f.file_path)}" style="color:var(--danger)">حذف</button>
          </div></div>`;
      }).join('')}</div>`
      : emptyState('لا ملفات لهذه المادة بعد', 'الملفات التي يرفعها مدرس المادة من صفحتها ستظهر هنا للعرض والتنزيل والحذف.')}`;
  const addGroup = () => groupForm(null, { subject_id: subject.id, branch_id: subject.branch_id });
  $('#sm-add-group').addEventListener('click', addGroup);
  const age = $('#sm-add-group-empty'); if (age) age.addEventListener('click', addGroup);
  $('#sm-add-teacher').addEventListener('click', () => teacherForm(null, subject.id));
  $$('[data-sm-requests]').forEach((b) => b.addEventListener('click', () => go('requests')));
  $$('[data-sm-del-file]').forEach((b) => b.addEventListener('click', () => {
    confirmModal('حذف الملف', 'سيتم حذف هذا الملف من مَدار نهائيًا.', 'حذف الملف', async () => {
      await sb.storage.from('subject-files').remove([b.dataset.path]);
      await deleteRow('subject_files', b.dataset.smDelFile);
      toastOk('تم حذف الملف'); await refreshAdmin();
    });
  }));
  const smo = $('#sm-overdue');
  if (smo) smo.addEventListener('click', () => { state.financeTab = 'overdue'; go('finance'); });
  bindManageNav();
  bindManageGroupCards(enrollments); // يربط أيضًا أزرار اشتراكات المجموعة
}

async function adminTeacherManage(root) {
  const teacher = state.teachers.find((t) => String(t.id) === String(state.manageTeacherId));
  if (!teacher) { go('manage'); return; }
  const [enrollments, allSubs] = await Promise.all([
    q('group_students').catch(() => []),
    q('subscriptions').catch(() => []),
  ]);
  const groups = state.groups.filter((g) => String(g.teacher_id) === String(teacher.id));
  const fin = financeSummary(allSubs.filter((x) =>
    groups.some((g) => String(g.id) === String(x.group_id))));
  const subjectIds = Array.from(new Set([teacher.subject_id,
    ...groups.map((g) => g.subject_id)].filter(Boolean).map(String)));
  const subjects = state.subjects.filter((s) => subjectIds.includes(String(s.id)));
  const studentCount = new Set(enrollments
    .filter((e) => groups.some((g) => String(g.id) === String(e.group_id)))
    .map((e) => String(e.student_id))).size;
  root.innerHTML = `
    ${viewHead(`إدارة مدرس: ${teacher.full_name}`,
      `مادة ${subjectName(teacher.subject_id)} — ${branchName(subjectBranchId(teacher.subject_id))}. مواده ومجموعاته ومواعيدها وطلابها، بصلاحية المدير الرئيسي.`,
      `<button class="btn btn-outline" data-manage-home>← كل المواد والمدرسين</button>
       <button class="btn btn-gold" id="tm-add-group">+ مجموعة لهذا المدرس</button>
       <button class="btn" id="tm-edit">تعديل بيانات المدرس</button>`)}
    <div class="stats">
      <div class="stat"><div class="num">${subjects.length}</div><div class="lbl">مادة</div></div>
      <div class="stat"><div class="num">${groups.length}</div><div class="lbl">مجموعة</div></div>
      <div class="stat"><div class="num">${studentCount}</div><div class="lbl">طالب في مجموعاته</div></div>
      <div class="stat ${fin.rest > 0 ? 'danger' : 'green'}"><div class="num">${fmtMoney(fin.rest)}</div><div class="lbl">متبقي اشتراكات مجموعاته</div></div>
      <div class="stat ${fin.overdue.length ? 'danger' : 'green'}"><div class="num">${fin.overdue.length}</div><div class="lbl">اشتراك متأخر (${fmtMoney(fin.overdueSum)})</div></div>
    </div>
    <div class="quick-actions">
      ${groups.length ? `<button class="btn btn-gold btn-lg" data-mg-finance="${esc(groups[0].id)}">اشتراكات مجموعات المدرس</button>
      <button class="btn btn-outline btn-lg" id="tm-overdue">⏰ كشف المتأخرات</button>` : ''}
      <button class="btn ${teacher.profile_id ? 'btn-outline' : 'btn-gold'} btn-lg" id="tm-account">حساب المدرس وربطه</button>
      ${teacher.phone ? `<a class="btn btn-green btn-lg" target="_blank" rel="noopener"
        href="${esc(waLink(teacher.phone, 'أهلًا أستاذ ' + teacher.full_name))}">واتساب المدرس</a>` : ''}
    </div>
    <h3 class="manage-h">مواد المدرس</h3>
    ${subjects.length ? `<div class="list">${subjects.map((s) => `
      <div class="item-card"><div class="item-main">
        <div class="item-title">${esc(s.name_ar)}${s.stage_label ? ` <span class="chip">${esc(s.stage_label)}</span>` : ''}</div>
        <div class="item-meta"><span>${esc(branchName(s.branch_id))}</span>
        <span>${groups.filter((g) => String(g.subject_id) === String(s.id)).length} مجموعة لهذا المدرس</span></div></div>
        <div class="item-actions">
          <button class="btn btn-admin btn-sm" data-manage-subject="${esc(s.id)}">إدارة المادة ومجموعاتها</button>
        </div></div>`).join('')}</div>`
      : emptyState('لا مادة مرتبطة بالمدرس بعد', 'عدّل بيانات المدرس واختر مادته الأساسية.')}
    <h3 class="manage-h">مجموعات المدرس ومواعيدها</h3>
    ${groups.length ? `<div class="list">${groups.map((g) => manageGroupCardHTML(g, enrollments)).join('')}</div>`
      : emptyState('لا مجموعات لهذا المدرس بعد', 'أنشئ أول مجموعة له بمواعيدها وسجّل طلابها.',
          '<button class="btn btn-gold" id="tm-add-group-empty">+ مجموعة لهذا المدرس</button>')}`;
  const addGroup = () => groupForm(null, {
    teacher_id: teacher.id, subject_id: teacher.subject_id,
    branch_id: subjectBranchId(teacher.subject_id),
  });
  $('#tm-add-group').addEventListener('click', addGroup);
  const age = $('#tm-add-group-empty'); if (age) age.addEventListener('click', addGroup);
  $('#tm-edit').addEventListener('click', () => teacherForm(teacher));
  $('#tm-account').addEventListener('click', () =>
    openAccountModal('teacher', teacher, { subjectId: teacher.subject_id }));
  const tmo = $('#tm-overdue');
  if (tmo) tmo.addEventListener('click', () => { state.financeTab = 'overdue'; go('finance'); });
  bindManageNav();
  bindManageGroupCards(enrollments); // يربط أيضًا أزرار اشتراكات المجموعة
}

/* ---------- المعلمون ---------- */
function adminTeachers(root) {
  const filter = state.filters.teachers;
  const list = state.teachers.filter((t) => !filter || String(subjectBranchId(t.subject_id)) === String(filter));
  root.innerHTML = `
    ${viewHead('المعلمون', 'لكل معلم مادة أساسية إلزامية ينتمي بها إلى فرعها.',
      '<button class="btn btn-gold" id="add-teacher">+ معلم جديد</button>')}
    <div class="toolbar"><div class="field"><label>تصفية حسب الفرع</label>
      <select id="teachers-filter">${branchOptions(true).map((o) =>
        `<option value="${esc(o.value)}"${String(o.value) === String(filter) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div></div>
    ${list.length ? `<div class="list">${list.map((t) => `
      <div class="item-card" data-search-card="teacher:${esc(t.id)}"><div class="item-main">
        <div class="item-title">${esc(t.full_name)}</div>
        <div class="item-meta">
          <span class="chip gold">${esc(subjectName(t.subject_id))}</span>
          <span>${esc(branchName(subjectBranchId(t.subject_id)))}</span>
          ${t.phone ? `<span dir="ltr">${esc(t.phone)}</span>` : ''}
          ${accountChipHTML(t)}
        </div></div>
        <div class="item-actions">
          <button class="btn btn-admin btn-sm" data-manage-teacher="${esc(t.id)}">إدارة المدرس ومجموعاته</button>
          <button class="btn ${t.profile_id ? 'btn-outline' : 'btn-gold'} btn-sm" data-teacher-account="${esc(t.id)}">حساب المعلم</button>
          <button class="btn btn-ghost btn-sm" data-edit-teacher="${esc(t.id)}">تعديل</button>
          <button class="btn btn-ghost btn-sm" data-del-teacher="${esc(t.id)}" style="color:var(--danger)">حذف</button>
        </div></div>`).join('')}</div>`
    : emptyState('لا يوجد معلمون هنا بعد', filter ? 'جرّب فرعًا آخر أو أضف معلمًا جديدًا لهذا الفرع.' : 'أضف أول معلم وحدد مادته الأساسية.',
        '<button class="btn btn-gold" id="add-teacher-empty">+ معلم جديد</button>')}`;
  $('#add-teacher').addEventListener('click', () => teacherForm());
  const ae = $('#add-teacher-empty'); if (ae) ae.addEventListener('click', () => teacherForm());
  $('#teachers-filter').addEventListener('change', (e) => { state.filters.teachers = e.target.value; renderView(); });
  $$('[data-manage-teacher]').forEach((b) => b.addEventListener('click', () => {
    state.manageTeacherId = b.dataset.manageTeacher; go('teacher-manage');
  }));
  $$('[data-teacher-account]').forEach((b) => b.addEventListener('click', () => {
    const t = state.teachers.find((x) => String(x.id) === b.dataset.teacherAccount);
    if (t) openAccountModal('teacher', t, { subjectId: t.subject_id });
  }));
  $$('[data-edit-teacher]').forEach((b) => b.addEventListener('click', () =>
    teacherForm(state.teachers.find((x) => String(x.id) === b.dataset.editTeacher))));
  $$('[data-del-teacher]').forEach((b) => b.addEventListener('click', () => {
    const t = state.teachers.find((x) => String(x.id) === b.dataset.delTeacher);
    confirmModal('حذف المعلم', `سيتم حذف المعلم «${t.full_name}» من مَدار.`, 'حذف المعلم',
      async () => { await deleteRow('teachers', t.id); toastOk('تم حذف المعلم'); await refreshAdmin(); });
  }));
}

/*
  نموذج المعلم: المادة إلزامية، مع خيار «+ مادة جديدة…» داخل نفس النموذج
  ينشئ المادة أولًا ثم المعلم في عملية حفظ واحدة.
*/
function teacherForm(teacher, presetSubjectId) {
  const NEW_SUBJECT = '__new_subject__';
  openFormModal({
    title: teacher ? `تعديل معلم: ${teacher.full_name}` : 'معلم جديد',
    submitLabel: teacher ? 'حفظ التعديلات' : 'إضافة المعلم',
    fields: [
      { name: 'full_name', label: 'اسم المعلم', required: true, value: teacher && teacher.full_name },
      { name: 'phone', label: 'رقم الهاتف (واتساب)', type: 'tel', value: teacher && teacher.phone, placeholder: '01xxxxxxxxx' },
      { name: 'subject_id', label: 'المادة الأساسية', type: 'select', required: true,
        value: (teacher && teacher.subject_id) || presetSubjectId || '',
        options: [...subjectOptions(), { value: NEW_SUBJECT, label: '+ مادة جديدة…' }],
        hint: 'المادة إلزامية — اختر مادة موجودة أو أنشئ مادة جديدة من هنا مباشرة.' },
    ],
    extraHTML: `
      <div id="new-subject-box" class="hidden" style="border:1.5px dashed var(--gold);border-radius:12px;padding:1rem;margin-bottom:1rem;background:#FFF8EF">
        <b style="color:var(--navy)">مادة جديدة</b>
        <div class="field" style="margin-top:.6rem"><label>الفرع التابعة له المادة <span class="req">*</span></label>
          <select id="new-subject-branch">${branchOptions(false).map((o) =>
            `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select></div>
        <div class="field" style="margin:0"><label>اسم المادة الجديدة <span class="req">*</span></label>
          <input id="new-subject-name" placeholder="مثال: اللغة الفرنسية"></div>
      </div>`,
    onOpen: (form) => {
      const sel = form.elements.subject_id;
      const box = $('#new-subject-box');
      const sync = () => box.classList.toggle('hidden', sel.value !== NEW_SUBJECT);
      sel.addEventListener('change', sync);
      sync();
    },
    onSubmit: async (v) => {
      let subjectId = v.subject_id;
      if (subjectId === NEW_SUBJECT) {
        const branchId = $('#new-subject-branch').value;
        const name = $('#new-subject-name').value.trim();
        if (!branchId || !name) {
          toastErr('لإنشاء مادة جديدة اختر الفرع واكتب اسم المادة.');
          return false;
        }
        const subject = await insertRow('subjects', { branch_id: branchId, name_ar: name });
        subjectId = subject.id;
      }
      const payload = { full_name: v.full_name, phone: v.phone || null, subject_id: subjectId };
      if (teacher) {
        await updateRow('teachers', teacher.id, payload);
        toastOk('تم حفظ تعديلات المعلم');
      } else {
        await insertRow('teachers', payload);
        toastOk(`تمت إضافة المعلم ${v.full_name} بنجاح `);
      }
      await refreshAdmin();
    },
  });
}

/* ---------- الطلاب ---------- */
function suggestStudentCode() {
  const year = new Date().getFullYear();
  const nums = state.students
    .map((s) => { const m = String(s.code || '').match(/(\d+)\s*$/); return m ? Number(m[1]) : 0; });
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `ST-${year}-${String(next).padStart(3, '0')}`;
}

function adminStudents(root) {
  const filter = state.filters.students;
  const list = state.students.filter((s) => !filter || String(s.branch_id) === String(filter));
  root.innerHTML = `
    ${viewHead('الطلاب', 'بيانات الطلاب وفروعهم، مع تقرير واتساب جاهز لولي الأمر من بطاقة كل طالب.',
      '<button class="btn btn-gold" id="add-student">+ طالب جديد</button>')}
    <div class="toolbar"><div class="field"><label>تصفية حسب الفرع</label>
      <select id="students-filter">${branchOptions(true).map((o) =>
        `<option value="${esc(o.value)}"${String(o.value) === String(filter) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div></div>
    ${list.length ? `<div class="list">${list.map((s) => `
      <div class="item-card" data-search-card="student:${esc(s.id)}"><div class="item-main">
        <div class="item-title">${esc(s.full_name)}
          ${s.is_active === false ? '<span class="chip danger">غير نشط</span>' : ''}</div>
        <div class="item-meta">
          ${s.code ? `<span class="chip gold">كود: ${esc(s.code)}</span>` : ''}
          <span>${esc(s.grade_label || '')}${s.stage_label ? ' — ' + esc(s.stage_label) : ''}</span>
          <span>${esc(branchName(s.branch_id))}</span>
          ${s.phone ? `<span dir="ltr">${esc(s.phone)}</span>` : ''}
          ${accountChipHTML(s)}
        </div></div>
        <div class="item-actions">
          <button class="btn ${s.profile_id ? 'btn-outline' : 'btn-gold'} btn-sm" data-student-account="${esc(s.id)}">حساب الطالب</button>
          <button class="btn btn-wa btn-sm" data-report-student="${esc(s.id)}">تقرير واتساب لولي الأمر</button>
          <button class="btn btn-outline btn-sm" data-sub-student="${esc(s.id)}">+ اشتراك</button>
          <button class="btn btn-ghost btn-sm" data-edit-student="${esc(s.id)}">تعديل</button>
          <button class="btn btn-ghost btn-sm" data-del-student="${esc(s.id)}" style="color:var(--danger)">حذف</button>
        </div></div>`).join('')}</div>`
    : emptyState('لا يوجد طلاب هنا بعد', filter ? 'جرّب فرعًا آخر أو أضف طالبًا جديدًا.' : 'أضف أول طالب، أو اقبل طلب تسجيل من قسم «طلبات التسجيل».',
        '<button class="btn btn-gold" id="add-student-empty">+ طالب جديد</button>')}`;
  $('#add-student').addEventListener('click', () => studentForm());
  const ae = $('#add-student-empty'); if (ae) ae.addEventListener('click', () => studentForm());
  $('#students-filter').addEventListener('change', (e) => { state.filters.students = e.target.value; renderView(); });
  $$('[data-student-account]').forEach((b) => b.addEventListener('click', () => {
    const st = state.students.find((x) => String(x.id) === b.dataset.studentAccount);
    if (st) openAccountModal('student', st, {});
  }));
  $$('[data-report-student]').forEach((b) => b.addEventListener('click', () =>
    reportForStudent(state.students.find((x) => String(x.id) === b.dataset.reportStudent))));
  $$('[data-sub-student]').forEach((b) => b.addEventListener('click', () =>
    subscriptionForm(state.students.find((x) => String(x.id) === b.dataset.subStudent))));
  $$('[data-edit-student]').forEach((b) => b.addEventListener('click', () =>
    studentForm(state.students.find((x) => String(x.id) === b.dataset.editStudent))));
  $$('[data-del-student]').forEach((b) => b.addEventListener('click', () => {
    const s = state.students.find((x) => String(x.id) === b.dataset.delStudent);
    confirmModal('حذف الطالب', `سيتم حذف الطالب «${s.full_name}» وبياناته المرتبطة قد تمنع الحذف.`, 'حذف الطالب',
      async () => { await deleteRow('students', s.id); toastOk('تم حذف الطالب'); await refreshAdmin(); });
  }));
}

/* onSaved(student) اختياري — يُستخدم عند قبول طلب تسجيل */
function studentForm(student, prefill, onSaved) {
  const base = student || prefill || {};
  openFormModal({
    title: student ? `تعديل طالب: ${student.full_name}` : 'طالب جديد',
    submitLabel: student ? 'حفظ التعديلات' : 'إضافة الطالب',
    fields: [
      { name: 'full_name', label: 'اسم الطالب', required: true, value: base.full_name },
      { name: 'code', label: 'كود الطالب', value: base.code || suggestStudentCode(),
        hint: 'كود مقترح تلقائيًا — يمكنك تعديله.' },
      { name: 'phone', label: 'رقم الهاتف', type: 'tel', value: base.phone, placeholder: '01xxxxxxxxx' },
      { name: 'branch_id', label: 'الفرع', type: 'select', value: base.branch_id || '', options: branchOptions(false) },
      { name: 'stage_label', label: 'المرحلة', type: 'select', value: base.stage_label || '',
        options: [{ value: '', label: '— اختر المرحلة —' },
          ...ACADEMIC_STAGES.map((x) => ({ value: x.label, label: x.label }))] },
      { name: 'grade_label', label: 'الصف الدراسي', type: 'select', value: base.grade_label || '',
        options: [{ value: '', label: '— اختر الصف الدراسي —' },
          ...ACADEMIC_STAGES.flatMap((x) => x.grades.map((g) => ({ value: g, label: g })))] },
      { name: 'is_active', label: 'الطالب نشط', type: 'checkbox', value: !student || student.is_active !== false },
    ],
    onSubmit: async (v) => {
      const payload = {
        full_name: v.full_name, code: v.code || null, phone: v.phone || null,
        branch_id: v.branch_id || null, grade_label: v.grade_label || null,
        stage_label: v.stage_label || null, is_active: v.is_active,
      };
      let saved;
      if (student) {
        saved = await updateRow('students', student.id, payload);
        toastOk('تم حفظ تعديلات الطالب');
      } else {
        saved = await insertRow('students', payload);
        toastOk(`تمت إضافة الطالب ${v.full_name} بنجاح `);
      }
      if (onSaved) await onSaved(saved);
      await refreshAdmin();
    },
    onOpen: (form) => {
      const stageSel = form.elements.stage_label, gradeSel = form.elements.grade_label;
      const syncGrades = () => {
        const stage = stageByLabel(stageSel.value);
        const prev = gradeSel.value;
        const grades = stage ? stage.grades : ACADEMIC_STAGES.flatMap((x) => x.grades);
        gradeSel.innerHTML = '<option value="">— اختر الصف الدراسي —</option>' +
          grades.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
        if (grades.includes(prev)) gradeSel.value = prev;
      };
      stageSel.addEventListener('change', syncGrades);
      syncGrades();
    },
  });
}

/* ---------- أولياء الأمور ---------- */
async function adminParents(root) {
  const links = await q('student_parents');
  const childrenOf = (pid) => links.filter((l) => l.parent_id === pid)
    .map((l) => state.students.find((s) => s.id === l.student_id)).filter(Boolean);
  root.innerHTML = `
    ${viewHead('أولياء الأمور', 'اربط كل ولي أمر بأبنائه ليصل إليه تقرير الواتساب وإشعارات الغياب.',
      '<button class="btn btn-gold" id="add-parent">+ ولي أمر جديد</button>')}
    ${state.parents.length ? `<div class="list">${state.parents.map((p) => {
      const kids = childrenOf(p.id);
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(p.full_name)}</div>
        <div class="item-meta">
          ${p.phone ? `<span dir="ltr">${esc(p.phone)}</span>` : '<span>بدون رقم هاتف</span>'}
          <span>الأبناء: ${kids.length ? kids.map((k) => esc(k.full_name)).join('، ') : 'غير مرتبط بطلاب بعد'}</span>
          ${accountChipHTML(p)}
        </div></div>
        <div class="item-actions">
          <button class="btn ${p.profile_id ? 'btn-outline' : 'btn-gold'} btn-sm" data-parent-account="${esc(p.id)}">حساب ولي الأمر</button>
          <button class="btn btn-wa btn-sm" data-report-parent="${esc(p.id)}">تقرير واتساب</button>
          <button class="btn btn-outline btn-sm" data-link-parent="${esc(p.id)}">ربط بطلاب</button>
          <button class="btn btn-ghost btn-sm" data-edit-parent="${esc(p.id)}">تعديل</button>
          <button class="btn btn-ghost btn-sm" data-del-parent="${esc(p.id)}" style="color:var(--danger)">حذف</button>
        </div></div>`;
    }).join('')}</div>`
    : emptyState('لا يوجد أولياء أمور بعد', 'أضف ولي أمر ثم اربطه بأبنائه من الطلاب المسجلين.',
        '<button class="btn btn-gold" id="add-parent-empty">+ ولي أمر جديد</button>')}`;
  $('#add-parent').addEventListener('click', () => parentForm());
  const ae = $('#add-parent-empty'); if (ae) ae.addEventListener('click', () => parentForm());
  $$('[data-parent-account]').forEach((b) => b.addEventListener('click', () => {
    const par = state.parents.find((x) => String(x.id) === b.dataset.parentAccount);
    if (par) openAccountModal('parent', par, {});
  }));
  $$('[data-report-parent]').forEach((b) => b.addEventListener('click', () => {
    const p = state.parents.find((x) => String(x.id) === b.dataset.reportParent);
    reportForParent(p, childrenOf(p.id));
  }));
  $$('[data-link-parent]').forEach((b) => b.addEventListener('click', () =>
    linkParentForm(state.parents.find((x) => String(x.id) === b.dataset.linkParent), links)));
  $$('[data-edit-parent]').forEach((b) => b.addEventListener('click', () =>
    parentForm(state.parents.find((x) => String(x.id) === b.dataset.editParent))));
  $$('[data-del-parent]').forEach((b) => b.addEventListener('click', () => {
    const p = state.parents.find((x) => String(x.id) === b.dataset.delParent);
    confirmModal('حذف ولي الأمر', `سيتم حذف «${p.full_name}» وفك ارتباطه بالطلاب.`, 'حذف ولي الأمر',
      async () => { await deleteRow('parents', p.id); toastOk('تم حذف ولي الأمر'); await refreshAdmin(); });
  }));
}

function parentForm(parent, prefill, onSaved) {
  const base = parent || prefill || {};
  openFormModal({
    title: parent ? `تعديل ولي أمر: ${parent.full_name}` : 'ولي أمر جديد',
    submitLabel: parent ? 'حفظ التعديلات' : 'إضافة ولي الأمر',
    fields: [
      { name: 'full_name', label: 'اسم ولي الأمر', required: true, value: base.full_name },
      { name: 'phone', label: 'رقم الهاتف (واتساب)', type: 'tel', value: base.phone, placeholder: '01xxxxxxxxx' },
    ],
    onSubmit: async (v) => {
      const payload = { full_name: v.full_name, phone: v.phone || null };
      let saved;
      if (parent) { saved = await updateRow('parents', parent.id, payload); toastOk('تم حفظ التعديلات'); }
      else { saved = await insertRow('parents', payload); toastOk('تمت إضافة ولي الأمر'); }
      if (onSaved) await onSaved(saved);
      await refreshAdmin();
    },
  });
}

function linkParentForm(parent, allLinks) {
  const linked = new Set(allLinks.filter((l) => l.parent_id === parent.id).map((l) => String(l.student_id)));
  openFormModal({
    title: `ربط «${parent.full_name}» بالطلاب`,
    submitLabel: 'حفظ الربط',
    fields: [],
    extraHTML: state.students.length ? `
      <p class="muted">اختر أبناء ولي الأمر من الطلاب المسجلين:</p>
      <div class="check-list">${state.students.map((s) => `
        <label><input type="checkbox" data-link-student="${esc(s.id)}" ${linked.has(String(s.id)) ? 'checked' : ''}>
        ${esc(s.full_name)} <span class="muted small">${esc(s.grade_label || '')} — ${esc(branchName(s.branch_id))}</span></label>`).join('')}
      </div>`
      : '<p class="muted">لا يوجد طلاب مسجلون بعد. أضف طالبًا أولًا ثم اربطه بولي أمره.</p>',
    onSubmit: async () => {
      const chosen = $$('#modal-root [data-link-student]').filter((c) => c.checked)
        .map((c) => c.dataset.linkStudent);
      const toAdd = chosen.filter((id) => !linked.has(id));
      const toRemove = Array.from(linked).filter((id) => !chosen.includes(id));
      for (const sid of toAdd) {
        await insertRow('student_parents', { student_id: sid, parent_id: parent.id });
      }
      for (const sid of toRemove) {
        const { error } = await sb.from('student_parents').delete()
          .eq('student_id', sid).eq('parent_id', parent.id);
        if (error) throw error;
      }
      toastOk('تم حفظ ربط ولي الأمر بالطلاب');
      await refreshAdmin();
    },
  });
}

/* ---------- المجموعات ---------- */
async function adminGroups(root) {
  const filter = state.filters.groups;
  const enrollments = await q('group_students');
  const countOf = (gid) => enrollments.filter((e) => e.group_id === gid).length;
  const list = state.groups.filter((g) => !filter || String(g.branch_id) === String(filter));
  root.innerHTML = `
    ${viewHead('المجموعات', 'مجموعات الدراسة لكل فرع ومادة ومعلم، مع تسجيل الطلاب داخل كل مجموعة.',
      '<button class="btn btn-gold" id="add-group">+ مجموعة جديدة</button>')}
    <div class="toolbar"><div class="field"><label>تصفية حسب الفرع</label>
      <select id="groups-filter">${branchOptions(true).map((o) =>
        `<option value="${esc(o.value)}"${String(o.value) === String(filter) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div></div>
    ${list.length ? `<div class="list">${list.map((g) => `
      <div class="item-card" data-search-card="group:${esc(g.id)}"><div class="item-main">
        <div class="item-title">${esc(g.name)}
          ${g.is_active === false ? '<span class="chip danger">غير مفعّلة</span>' : ''}</div>
        <div class="item-meta">
          <span class="chip gold">${esc(subjectName(g.subject_id))}</span>
          <span>${esc(branchName(g.branch_id))}</span>
          <span>المعلم: ${esc(teacherName(g.teacher_id))}</span>
          ${g.grade_label ? `<span>${esc(g.grade_label)}</span>` : ''}
          ${g.schedule_text ? `<span>${esc(g.schedule_text)}</span>` : ''}
          <span class="chip green">${countOf(g.id)} طالب</span>
          <span class="chip ${g.monthly_fee != null ? 'gold' : 'warn'}">${esc(groupFeeLabel(g))}</span>
        </div></div>
        <div class="item-actions">
          <button class="btn btn-green btn-sm" data-att-group="${esc(g.id)}">تسجيل الحضور</button>
          <button class="btn btn-gold btn-sm" data-finance-group="${esc(g.id)}">اشتراكات المجموعة</button>
          <button class="btn btn-outline btn-sm" data-enroll-group="${esc(g.id)}">طلاب المجموعة</button>
          <button class="btn btn-ghost btn-sm" data-edit-group="${esc(g.id)}">تعديل</button>
          <button class="btn btn-ghost btn-sm" data-del-group="${esc(g.id)}" style="color:var(--danger)">حذف</button>
        </div></div>`).join('')}</div>`
    : emptyState('لا توجد مجموعات هنا بعد', filter ? 'جرّب فرعًا آخر أو أنشئ مجموعة جديدة.' : 'أنشئ أول مجموعة واربطها بفرع ومادة ومعلم.',
        '<button class="btn btn-gold" id="add-group-empty">+ مجموعة جديدة</button>')}`;
  $('#add-group').addEventListener('click', () => groupForm());
  const ae = $('#add-group-empty'); if (ae) ae.addEventListener('click', () => groupForm());
  $('#groups-filter').addEventListener('change', (e) => { state.filters.groups = e.target.value; renderView(); });
  $$('[data-att-group]').forEach((b) => b.addEventListener('click', () => {
    state.attendanceGroupId = b.dataset.attGroup;
    state.attendanceSessionId = '';
    go('attendance');
  }));
  $$('[data-finance-group]').forEach((b) => b.addEventListener('click', () =>
    openGroupFinance(b.dataset.financeGroup)));
  $$('[data-enroll-group]').forEach((b) => b.addEventListener('click', () =>
    enrollForm(state.groups.find((x) => String(x.id) === b.dataset.enrollGroup), enrollments)));
  $$('[data-edit-group]').forEach((b) => b.addEventListener('click', () =>
    groupForm(state.groups.find((x) => String(x.id) === b.dataset.editGroup))));
  $$('[data-del-group]').forEach((b) => b.addEventListener('click', () => {
    const g = state.groups.find((x) => String(x.id) === b.dataset.delGroup);
    confirmModal('حذف المجموعة', `سيتم حذف مجموعة «${g.name}».`, 'حذف المجموعة',
      async () => { await deleteRow('groups', g.id); toastOk('تم حذف المجموعة'); await refreshAdmin(); });
  }));
}


/* مواعيد المجموعة: أيام + وقت تُركَّب في schedule_text (بلا أعمدة جديدة) */
const WEEK_DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
function scheduleDaysHTML() {
  return `<div class="field"><label>أيام الحصص</label><div class="check-list" style="display:flex;flex-wrap:wrap;gap:.6rem">
    ${WEEK_DAYS.map((d) => `<label><input type="checkbox" data-sched-day="${d}"> ${d}</label>`).join('')}
  </div><div class="hint">اختر الأيام ووقت الحصة، أو اكتب المواعيد نصًا في الحقل التالي.</div></div>`;
}
function composeSchedule(form, freeText) {
  const days = $$('#modal-root [data-sched-day]').filter((c) => c.checked).map((c) => c.dataset.schedDay);
  const timeEl = form && form.elements.schedule_time;
  let time = '';
  if (timeEl && timeEl.value) {
    const [h, m] = timeEl.value.split(':').map(Number);
    const suffix = h >= 12 ? 'مساءً' : 'صباحًا';
    time = `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${suffix}`;
  }
  const parts = [days.join(' وال'), time, (freeText || '').trim()].filter(Boolean);
  return parts.length ? parts.join(' — ') : null;
}

function groupForm(group, preset) {
  openFormModal({
    title: group ? `تعديل مجموعة: ${group.name}` : 'مجموعة جديدة',
    submitLabel: group ? 'حفظ التعديلات' : 'إنشاء المجموعة',
    fields: [
      { name: 'name', label: 'اسم المجموعة', required: true, value: group && group.name, placeholder: 'مثال: فرنسي — أولى ثانوي (أ)' },
      { name: 'branch_id', label: 'الفرع', type: 'select', value: (group && group.branch_id) || (preset && preset.branch_id) || '', options: branchOptions(false) },
      { name: 'subject_id', label: 'المادة', type: 'select', value: (group && group.subject_id) || (preset && preset.subject_id) || '', options: subjectOptions() },
      { name: 'teacher_id', label: 'المعلم', type: 'select', value: (group && group.teacher_id) || (preset && preset.teacher_id) || '',
        options: [{ value: '', label: '— اختر المعلم —' },
          ...state.teachers.map((t) => ({ value: t.id, label: `${t.full_name} (${subjectName(t.subject_id)})` }))] },
      { name: 'grade_label', label: 'الصف الدراسي', value: group && group.grade_label },
      ...(financeSchemaReady() ? [
        { name: 'monthly_fee', label: 'سعر الاشتراك الشهري للمجموعة (ج.م)', type: 'number', step: '0.01',
          value: group && group.monthly_fee != null ? group.monthly_fee : '',
          hint: 'اتركه فارغًا إن لم يُحدد السعر بعد — لا يوجد سعر افتراضي.' },
        { name: 'fee_due_day', label: 'يوم الاستحقاق الشهري (1–28)', type: 'number', step: '1',
          value: group && group.fee_due_day != null ? group.fee_due_day : '',
          hint: 'اختياري: يُستخدم لتجهيز تاريخ استحقاق اشتراكات الشهر.' },
      ] : []),
      { name: 'schedule_time', label: 'وقت الحصة', type: 'time' },
      { name: 'schedule_text', label: 'مواعيد الحصص (نص حر / ملاحظة)', value: group && group.schedule_text, placeholder: 'مثال: السبت والثلاثاء 6 مساءً' },
      { name: 'is_active', label: 'المجموعة مفعّلة', type: 'checkbox', value: !group || group.is_active !== false },
    ],
    extraHTML: scheduleDaysHTML(),
    onSubmit: async (v, form) => {
      const payload = {
        name: v.name, branch_id: v.branch_id || null, subject_id: v.subject_id || null,
        teacher_id: v.teacher_id || null, grade_label: v.grade_label || null,
        schedule_text: composeSchedule(form, v.schedule_text), is_active: v.is_active,
        ...(financeSchemaReady() ? {
          monthly_fee: v.monthly_fee == null ? null : v.monthly_fee,
          fee_due_day: v.fee_due_day == null ? null : Math.min(28, Math.max(1, Math.round(v.fee_due_day))),
        } : {}),
      };
      if (group) { await updateRow('groups', group.id, payload); toastOk('تم حفظ تعديلات المجموعة'); }
      else { await insertRow('groups', payload); toastOk('تم إنشاء المجموعة '); }
      await refreshAdmin();
    },
  });
}


/* مجموعة المعلم: قسمه فقط — المادة والفرع والمعلم ثابتون من سجله */
function teacherGroupForm(teacher, group) {
  openFormModal({
    title: group ? `تعديل مجموعة: ${group.name}` : 'مجموعة جديدة في مادتك',
    submitLabel: group ? 'حفظ التعديلات' : 'إنشاء المجموعة',
    fields: [
      { name: 'name', label: 'اسم المجموعة', required: true, value: group && group.name, placeholder: 'مثال: أولى ثانوي (أ)' },
      { name: 'grade_label', label: 'الصف الدراسي', value: group && group.grade_label },
      ...(financeSchemaReady() ? [
        { name: 'monthly_fee', label: 'سعر الاشتراك الشهري للمجموعة (ج.م)', type: 'number', step: '0.01',
          value: group && group.monthly_fee != null ? group.monthly_fee : '',
          hint: 'اتركه فارغًا إن لم يُحدد السعر بعد — لا يوجد سعر افتراضي.' },
        { name: 'fee_due_day', label: 'يوم الاستحقاق الشهري (1–28)', type: 'number', step: '1',
          value: group && group.fee_due_day != null ? group.fee_due_day : '' },
      ] : []),
      { name: 'schedule_time', label: 'وقت الحصة', type: 'time' },
      { name: 'schedule_text', label: 'مواعيد الحصص (نص حر / ملاحظة)', value: group && group.schedule_text, placeholder: 'مثال: السبت والثلاثاء 6 مساءً' },
      { name: 'is_active', label: 'المجموعة مفعّلة', type: 'checkbox', value: !group || group.is_active !== false },
    ],
    extraHTML: scheduleDaysHTML(),
    onSubmit: async (v, form) => {
      const payload = {
        name: v.name, grade_label: v.grade_label || null,
        schedule_text: composeSchedule(form, v.schedule_text), is_active: v.is_active,
        subject_id: teacher.subject_id, branch_id: subjectBranchId(teacher.subject_id),
        teacher_id: teacher.id,
        ...(financeSchemaReady() ? {
          monthly_fee: v.monthly_fee == null ? null : v.monthly_fee,
          fee_due_day: v.fee_due_day == null ? null : Math.min(28, Math.max(1, Math.round(v.fee_due_day))),
        } : {}),
      };
      if (!group && window.MadarPlatformSubs) {
        const gate = await window.MadarPlatformSubs.checkTeacherCanAdd();
        if (!gate.ok) { toastErr(gate.message); return false; }
      }
      if (group) { await updateRow('groups', group.id, payload); toastOk('تم حفظ تعديلات المجموعة'); }
      else { await insertRow('groups', payload); toastOk('تم إنشاء المجموعة تظهر الآن لطلابك وأولياء أمورهم بمواعيدها'); }
      state.groups = await q('groups', (x) => x.order('name'));
      renderView();
    },
  });
}

/* ملفات كل المواد — الإدارة الرئيسية تتحكم في كل شيء */
async function adminFiles(root) {
  let files = [];
  try {
    files = await q('subject_files', (x) => x.order('created_at', { ascending: false }));
  } catch (e) {
    root.innerHTML = `${viewHead('الملفات والشروحات')}
      ${emptyState('جدول الملفات غير متاح بعد', 'شغّل supabase/subject-files.sql في Supabase SQL Editor أولًا، ثم عد هنا.')}`;
    return;
  }
  const filter = state.filters.files || '';
  const subjects = Array.from(new Set(files.map((f) => f.subject_name).filter(Boolean))).sort();
  const list = files.filter((f) => !filter || f.subject_name === filter);
  root.innerHTML = `
    ${viewHead('الملفات والشروحات', 'كل ملفات الشروحات والتنزيلات في كل المواد — عرض وتنزيل وحذف من الإدارة الرئيسية. الرفع من صفحة المادة أو لوحة تحكم معلمها.')}
    <div class="toolbar"><div class="field"><label>تصفية حسب المادة</label>
      <select id="files-filter"><option value="">كل المواد</option>
      ${subjects.map((n) => `<option value="${esc(n)}"${n === filter ? ' selected' : ''}>${esc(n)}</option>`).join('')}
      </select></div></div>
    ${list.length ? `<div class="list">${list.map((f) => {
      const url = '#';
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(f.title || f.file_name || 'ملف')}</div>
        <div class="item-meta"><span class="chip gold">${esc(f.subject_name || '')}</span>
        ${f.file_name ? `<span>${esc(f.file_name)}</span>` : ''}
        ${f.created_at ? `<span>${esc(fmtDate(String(f.created_at).slice(0, 10)))}</span>` : ''}</div></div>
        <div class="item-actions">
          <a class="btn btn-outline btn-sm" href="${esc(url)}" data-signed-path="${esc(f.file_path)}">عرض / تنزيل</a>
            ${window.MadarPlatformSubs ? window.MadarPlatformSubs.libraryToggleHTML(f) : ''}
          <button class="btn btn-ghost btn-sm" data-del-file="${esc(f.id)}" data-path="${esc(f.file_path)}" style="color:var(--danger)">حذف</button>
        </div></div>`;
    }).join('')}</div>`
    : emptyState('لا ملفات هنا بعد', filter ? 'جرّب مادة أخرى.' : 'الملفات التي يرفعها المعلمون من صفحات موادهم ستظهر هنا.')}`;
  $('#files-filter').addEventListener('change', (e) => { state.filters.files = e.target.value; renderView(); });
  $$('[data-del-file]').forEach((b) => b.addEventListener('click', () => {
    confirmModal('حذف الملف', 'سيتم حذف هذا الملف من مَدار نهائيًا.', 'حذف الملف', async () => {
      await sb.storage.from('subject-files').remove([b.dataset.path]);
      await deleteRow('subject_files', b.dataset.delFile);
      toastOk('تم حذف الملف');
      renderView();
    });
  }));
}

function enrollForm(group, allEnrollments) {
  const enrolled = new Set(allEnrollments.filter((e) => e.group_id === group.id).map((e) => String(e.student_id)));
  const candidates = state.students.filter((s) =>
    !group.branch_id || !s.branch_id || String(s.branch_id) === String(group.branch_id));
  openFormModal({
    title: `طلاب مجموعة: ${group.name}`,
    submitLabel: 'حفظ تسجيل الطلاب',
    fields: [],
    extraHTML: candidates.length ? `
      <p class="muted">اختر الطلاب المسجلين في هذه المجموعة:</p>
      <div class="check-list">${candidates.map((s) => `
        <label><input type="checkbox" data-enroll-student="${esc(s.id)}" ${enrolled.has(String(s.id)) ? 'checked' : ''}>
        ${esc(s.full_name)} <span class="muted small">${esc(s.grade_label || '')}${s.code ? ' — ' + esc(s.code) : ''}</span></label>`).join('')}
      </div>`
      : '<p class="muted">لا يوجد طلاب متاحون لهذا الفرع بعد. أضف طلابًا أولًا من قسم «الطلاب».</p>',
    onSubmit: async () => {
      const chosen = $$('#modal-root [data-enroll-student]').filter((c) => c.checked)
        .map((c) => c.dataset.enrollStudent);
      for (const sid of chosen.filter((id) => !enrolled.has(id))) {
        await insertRow('group_students', { group_id: group.id, student_id: sid });
      }
      for (const sid of Array.from(enrolled).filter((id) => !chosen.includes(id))) {
        const { error } = await sb.from('group_students').delete()
          .eq('group_id', group.id).eq('student_id', sid);
        if (error) throw error;
      }
      toastOk('تم حفظ طلاب المجموعة');
      await refreshAdmin();
    },
  });
}

/* ============================================================
   الحضور والغياب (المدير والمعلم)
   ============================================================ */
async function attendanceView(root, groups) {
  if (!groups.length) {
    root.innerHTML = `${viewHead('الحضور والغياب')}
      ${emptyState('لا توجد مجموعات بعد', 'أنشئ مجموعة وسجّل طلابها أولًا، ثم عد هنا لتسجيل الحضور.')}`;
    return;
  }
  if (!state.attendanceGroupId || !groups.some((g) => String(g.id) === String(state.attendanceGroupId))) {
    state.attendanceGroupId = groups[0].id;
    state.attendanceSessionId = '';
  }
  const group = groups.find((g) => String(g.id) === String(state.attendanceGroupId));
  const sessions = await q('sessions', (x) => x.eq('group_id', group.id)
    .order('session_date', { ascending: false }).limit(30));
  if (!state.attendanceSessionId && sessions.length) {
    const todaySession = sessions.find((s) => String(s.session_date).slice(0, 10) === todayISO());
    state.attendanceSessionId = (todaySession || sessions[0]).id;
  }
  const session = sessions.find((s) => String(s.id) === String(state.attendanceSessionId)) || null;

  const enrollments = await q('group_students', (x) => x.eq('group_id', group.id));
  let members = state.students.filter((s) => enrollments.some((e) => e.student_id === s.id));
  if (members.length < enrollments.length && enrollments.length) {
    members = await q('students', (x) => x.in('id', enrollments.map((e) => e.student_id))
      .order('full_name'));
  }
  const existing = session
    ? await q('attendance', (x) => x.eq('session_id', session.id)) : [];
  const attOf = (sid) => existing.find((a) => a.student_id === sid);

  /* غياب اليوم عبر كل المجموعات المتاحة */
  const todaySessions = await q('sessions', (x) => x.eq('session_date', todayISO())
    .in('group_id', groups.map((g) => g.id)));
  let todayAbsences = [];
  if (todaySessions.length) {
    todayAbsences = await q('attendance', (x) => x.eq('status', 'absent')
      .in('session_id', todaySessions.map((s) => s.id)));
  }
  const absentStudent = (a) => state.students.find((s) => s.id === a.student_id);

  root.innerHTML = `
    ${viewHead('الحضور والغياب', 'اختر المجموعة والحصة، حدّد حالة كل طالب، ثم احفظ — وسيصل إشعار الغياب لأولياء الأمور داخل مَدار.',
      '<button class="btn btn-gold" id="new-session">+ حصة جديدة</button>')}
    <div class="toolbar">
      <div class="field"><label>المجموعة</label>
        <select id="att-group">${groups.map((g) =>
          `<option value="${esc(g.id)}"${String(g.id) === String(group.id) ? ' selected' : ''}>${esc(g.name)} — ${esc(subjectName(g.subject_id))}</option>`).join('')}</select></div>
      <div class="field"><label>الحصة</label>
        <select id="att-session">${sessions.length ? sessions.map((s) =>
          `<option value="${esc(s.id)}"${session && String(s.id) === String(session.id) ? ' selected' : ''}>${esc(fmtDate(s.session_date))}${s.title ? ' — ' + esc(s.title) : ''}</option>`).join('')
          : '<option value="">لا توجد حصص بعد</option>'}</select></div>
    </div>
    ${!session
      ? emptyState('لا توجد حصة لهذه المجموعة بعد', 'أنشئ حصة بتاريخ اليوم لتبدأ تسجيل الحضور.',
          '<button class="btn btn-gold" id="new-session-empty">+ إنشاء حصة اليوم</button>')
      : !members.length
        ? emptyState('لا يوجد طلاب مسجلون في هذه المجموعة', 'سجّل الطلاب في المجموعة من قسم «المجموعات» ثم عد لتسجيل الحضور.')
        : `<div class="panel">
            <h3>حصة ${esc(fmtDate(session.session_date))}${session.title ? ' — ' + esc(session.title) : ''}</h3>
            <p class="muted small">الحالات: حاضر / غائب / متأخر / بعذر / انصرف مبكرًا.
            عند حفظ «غائب» يُنشأ إشعار داخل مَدار لولي الأمر المرتبط، وتظهر لك رسالة واتساب جاهزة للإرسال بنفسك.</p>
            <div class="list" id="att-list">${members.map((s) => {
              const a = attOf(s.id);
              const status = a ? a.status : 'present';
              return `<div class="att-row" data-att-row="${esc(s.id)}">
                <span class="att-name">${esc(s.full_name)}
                  ${s.code ? `<span class="muted small">(${esc(s.code)})</span>` : ''}</span>
                <span class="att-ico" data-att-ico>${icon(attIconPath(status), 'ico-att')}</span>
                <select data-att-status data-status="${esc(status)}" aria-label="حالة حضور ${esc(s.full_name)}">
                  ${Object.keys(ATT_LABEL).map((k) =>
                    `<option value="${k}"${k === status ? ' selected' : ''}>${ATT_LABEL[k]}</option>`).join('')}
                </select>
                <input data-att-note placeholder="ملاحظة (اختياري)" value="${esc(a ? a.note || '' : '')}">
              </div>`;
            }).join('')}</div>
            <button class="btn btn-green btn-lg btn-block mt" id="save-attendance">حفظ الحضور</button>
            <div id="att-result" class="mt"></div>
          </div>`}
    <div class="panel">
      <h3>غياب اليوم (${todayAbsences.length})</h3>
      ${todayAbsences.length ? `<div class="list">${todayAbsences.map((a) => {
        const st = absentStudent(a);
        const sess = todaySessions.find((s) => s.id === a.session_id);
        return `<div class="item-card"><div class="item-main">
          <div class="item-title">${esc(st ? st.full_name : 'طالب')}</div>
          <div class="item-meta"><span>${esc(sess ? groupName(sess.group_id) : '')}</span>
          ${a.note ? `<span>${esc(a.note)}</span>` : ''}</div></div>
          ${st ? `<div class="item-actions">
            <button class="btn btn-wa btn-sm" data-absent-wa="${esc(st.id)}">رسالة غياب واتساب لولي الأمر</button>
          </div>` : ''}</div>`;
      }).join('')}</div>`
      : '<p class="muted">لا يوجد غياب مسجل اليوم حتى الآن.</p>'}
    </div>`;

  $('#att-group').addEventListener('change', (e) => {
    state.attendanceGroupId = e.target.value;
    state.attendanceSessionId = '';
    renderView();
  });
  const sessSel = $('#att-session');
  if (sessSel) sessSel.addEventListener('change', (e) => {
    state.attendanceSessionId = e.target.value;
    renderView();
  });
  const newSession = () => sessionForm(group);
  $('#new-session').addEventListener('click', newSession);
  const nse = $('#new-session-empty'); if (nse) nse.addEventListener('click', newSession);
  $$('[data-att-status]').forEach((sel) => sel.addEventListener('change', () => {
    sel.dataset.status = sel.value;
    const icoBox = sel.closest('.att-row') && sel.closest('.att-row').querySelector('[data-att-ico]');
    if (icoBox) icoBox.innerHTML = icon(attIconPath(sel.value), 'ico-att');
  }));
  $$('[data-absent-wa]').forEach((b) => b.addEventListener('click', () => {
    const st = state.students.find((s) => String(s.id) === b.dataset.absentWa);
    if (st) absenceWhatsApp(st, todayISO());
  }));
  const saveBtn = $('#save-attendance');
  if (saveBtn) saveBtn.addEventListener('click', () =>
    saveAttendance(group, session, members, existing));
}

function sessionForm(group) {
  openFormModal({
    title: `حصة جديدة — ${group.name}`,
    submitLabel: 'إنشاء الحصة',
    fields: [
      { name: 'session_date', label: 'تاريخ الحصة', type: 'date', required: true, value: todayISO() },
      { name: 'title', label: 'عنوان الحصة', placeholder: 'مثال: مراجعة الوحدة الأولى' },
    ],
    onSubmit: async (v) => {
      const created = await insertRow('sessions', {
        group_id: group.id, session_date: v.session_date, title: v.title || null,
      });
      state.attendanceGroupId = group.id;
      state.attendanceSessionId = created.id;
      toastOk('تم إنشاء الحصة — سجّل الحضور الآن');
      renderShell();
      await renderView();
    },
  });
}

async function saveAttendance(group, session, members, existing) {
  const btn = $('#save-attendance');
  btn.disabled = true; btn.textContent = 'جارٍ حفظ الحضور…';
  const absentStudents = [];
  try {
    for (const row of $$('#att-list [data-att-row]')) {
      const studentId = row.dataset.attRow;
      const status = row.querySelector('[data-att-status]').value;
      const note = row.querySelector('[data-att-note]').value.trim() || null;
      const prev = existing.find((a) => String(a.student_id) === String(studentId));
      if (prev) {
        if (prev.status !== status || (prev.note || null) !== note) {
          await updateRow('attendance', prev.id, { status, note });
        }
      } else {
        await insertRow('attendance', {
          session_id: session.id, student_id: studentId, status, note,
        });
      }
      if (status === 'absent') {
        const st = members.find((s) => String(s.id) === String(studentId));
        if (st) absentStudents.push(st);
      }
    }
    /* إشعارات داخل مَدار لأولياء أمور الغائبين */
    let notified = 0;
    for (const st of absentStudents) {
      const parents = await studentParentLinks(st.id);
      for (const parent of parents) {
        await insertRow('notifications', {
          parent_id: parent.id, student_id: st.id,
          title: `غياب ${st.full_name}`,
          body: `كان الطالب ${st.full_name} غائبًا عن حصة ${group.name} بتاريخ ${fmtDate(session.session_date)}. نرجو إفادتنا بسبب الغياب.`,
          is_read: false,
        });
        notified += 1;
      }
    }
    toastOk(`تم حفظ الحضور ${absentStudents.length
      ? ` الغائبون: ${absentStudents.length}، وأُرسل ${notified} إشعار داخل مَدار لأولياء الأمور.` : ''}`);
    const result = $('#att-result');
    if (result && absentStudents.length) {
      result.innerHTML = `
        <div class="panel" style="border-color:var(--gold);background:#FFF8EF;margin:0">
          <h3>رسائل غياب واتساب جاهزة</h3>
          <p class="muted small">افتح كل رسالة وراجعها ثم اضغط «إرسال» بنفسك في واتساب — لا يُرسل شيء تلقائيًا.</p>
          <div class="list">${absentStudents.map((st) => `
            <div class="item-card"><div class="item-main">
              <div class="item-title">${esc(st.full_name)}</div></div>
              <div class="item-actions">
                <button class="btn btn-wa btn-sm" data-absent-wa-now="${esc(st.id)}">رسالة غياب واتساب</button>
              </div></div>`).join('')}
          </div>
        </div>`;
      $$('[data-absent-wa-now]').forEach((b) => b.addEventListener('click', () => {
        const st = absentStudents.find((s) => String(s.id) === b.dataset.absentWaNow);
        if (st) absenceWhatsApp(st, String(session.session_date).slice(0, 10));
      }));
      btn.disabled = false; btn.textContent = 'حفظ الحضور';
    } else {
      renderShell();
      await renderView();
    }
  } catch (err) {
    toastErr('تعذّر حفظ الحضور', err);
    btn.disabled = false; btn.textContent = 'حفظ الحضور';
  }
}

/* ============================================================
   الماليات واشتراكات المجموعات
   سعر شهري لكل مجموعة يحدده المدير/معلم المادة (لا سعر افتراضي)،
   اشتراك كل طالب في مجموعته بمستحق ومدفوع ومتبقٍ وتاريخ استحقاق
   وحالة مدفوع/جزئي/متأخر، تسجيل دفعات بإيصالات، وكشف متأخرات.
   المدير يدير الكل؛ المعلم مجموعات مادته فقط (RLS في
   supabase/group-subscriptions.sql)؛ الطالب/ولي الأمر اشتراكه فقط.
   ============================================================ */
const PAY_METHOD = { cash: 'نقدًا', vodafone_cash: 'فودافون كاش', instapay: 'إنستاباي', bank: 'تحويل بنكي', other: 'أخرى' };

function subCardHTML(s, opts) {
  const o = opts || {};
  const rest = subRest(s);
  const info = subStatusInfo(s);
  return `<div class="item-card"><div class="item-main">
    <div class="item-title">${esc(studentName(s.student_id))} — ${esc(s.month_label)}</div>
    <div class="item-meta">
      <span class="chip ${info.cls}">${esc(info.label)}</span>
      ${s.group_id ? `<span class="chip gold">${esc(groupName(s.group_id))}</span>` : '<span class="chip">اشتراك عام (غير مرتبط بمجموعة)</span>'}
      <span>المستحق: <b class="money">${fmtMoney(s.amount)}</b></span>
      <span>المدفوع: <b class="money">${fmtMoney(s.paid_amount)}</b></span>
      ${rest > 0 ? `<span>المتبقي: <b class="money">${fmtMoney(rest)}</b></span>` : ''}
      ${s.due_date ? `<span>الاستحقاق: ${esc(fmtDate(s.due_date))}</span>` : ''}
    </div></div>
    <div class="item-actions">
      ${rest > 0 ? `<button class="btn btn-green btn-sm" data-pay-sub="${esc(s.id)}">تسجيل دفعة</button>` : ''}
      <button class="btn btn-outline btn-sm" data-payments-sub="${esc(s.id)}">سجل المدفوعات</button>
      ${o.whatsapp && rest > 0 ? `<button class="btn btn-wa btn-sm" data-overdue-wa="${esc(s.id)}">تذكير واتساب</button>` : ''}
      ${o.canDelete ? `<button class="btn btn-ghost btn-sm" data-del-sub="${esc(s.id)}" style="color:var(--danger)">حذف</button>` : ''}
    </div></div>`;
}
function bindSubCards(subs, opts) {
  const find = (id) => subs.find((x) => String(x.id) === String(id));
  $$('[data-pay-sub]').forEach((b) => b.addEventListener('click', () => paymentForm(find(b.dataset.paySub))));
  $$('[data-payments-sub]').forEach((b) => b.addEventListener('click', () => paymentsList(find(b.dataset.paymentsSub))));
  $$('[data-del-sub]').forEach((b) => b.addEventListener('click', () =>
    confirmModal('حذف الاشتراك', 'سيتم حذف الاشتراك، ومدفوعاته المرتبطة قد تمنع الحذف.', 'حذف الاشتراك',
      async () => { await deleteRow('subscriptions', b.dataset.delSub); toastOk('تم حذف الاشتراك'); renderView(); })));
  $$('[data-overdue-wa]').forEach((b) => b.addEventListener('click', () =>
    overdueWhatsApp(find(b.dataset.overdueWa))));
}
async function overdueWhatsApp(sub) {
  if (!sub) return;
  const student = state.students.find((s) => String(s.id) === String(sub.student_id));
  const parents = student ? await studentParentLinks(student.id).catch(() => []) : [];
  const parent = parents[0];
  const text = [
    'السلام عليكم' + (parent ? ` أستاذ/ة ${parent.full_name}` : '') + '،',
    `تذكير من «مَدار»: اشتراك الطالب ${student ? student.full_name : ''}` +
      `${sub.group_id ? ` في مجموعة ${groupName(sub.group_id)}` : ''} عن ${sub.month_label}` +
      ` متبقٍ منه ${fmtMoney(subRest(sub))}` +
      `${sub.due_date ? ` وكان استحقاقه ${fmtDate(sub.due_date)}` : ''}.`,
    'نرجو السداد في أقرب وقت، ونشكركم على ثقتكم.',
    'إدارة مَدار ',
  ].join('\n');
  openWhatsAppReport({
    title: `تذكير اشتراك — ${student ? student.full_name : ''}`,
    phone: (parent && parent.phone) || (student && student.phone) || '', text,
  });
}

const financeStatsHTML = (sum, countLabel) => `
  <div class="stats">
    <div class="stat navy"><div class="num">${fmtMoney(sum.due)}</div><div class="lbl">إجمالي المستحق ${countLabel || ''}</div></div>
    <div class="stat green"><div class="num">${fmtMoney(sum.collected)}</div><div class="lbl">المحصّل</div></div>
    <div class="stat ${sum.rest > 0 ? 'danger' : 'green'}"><div class="num">${fmtMoney(sum.rest)}</div><div class="lbl">المتبقي</div></div>
    <div class="stat ${sum.overdue.length ? 'danger' : 'green'}"><div class="num">${sum.overdue.length}</div>
      <div class="lbl">اشتراك متأخر (${fmtMoney(sum.overdueSum)})</div></div>
  </div>`;

async function adminFinance(root) { return financeView(root, state.groups, true); }

async function financeView(root, groups, isAdmin) {
  const ready = await probeFinanceSchema();
  let tab = state.financeTab;
  if (!['groups', 'all', 'overdue', 'expenses'].includes(tab)) tab = 'groups';
  if (!isAdmin && tab === 'expenses') tab = 'groups';
  state.financeTab = tab;
  const head = `
    ${viewHead(isAdmin ? 'الماليات واشتراكات المجموعات' : 'اشتراكات مجموعاتي',
      'سعر الاشتراك الشهري لكل مجموعة، واشتراك كل طالب فيها: المستحق والمدفوع والمتبقي وتاريخ الاستحقاق، مع كشف المتأخرات وتسجيل الدفعات بإيصالات مرقمة.',
      `${isAdmin ? '<button class="btn" id="add-expense">+ مصروف جديد</button>' : ''}
       <button class="btn btn-gold" id="add-subscription">+ اشتراك طالب</button>`)}
    <div class="tabs" style="max-width:760px">
      <button type="button" data-fin-tab="groups" class="${tab === 'groups' ? 'active' : ''}">اشتراكات المجموعات</button>
      <button type="button" data-fin-tab="all" class="${tab === 'all' ? 'active' : ''}">كل الاشتراكات والمدفوعات</button>
      <button type="button" data-fin-tab="overdue" class="${tab === 'overdue' ? 'active' : ''}">⏰ كشف المتأخرات</button>
      ${isAdmin ? `<button type="button" data-fin-tab="expenses" class="${tab === 'expenses' ? 'active' : ''}">المصروفات</button>` : ''}
    </div>`;
  const bindHead = () => {
    $$('[data-fin-tab]').forEach((b) => b.addEventListener('click', () => {
      state.financeTab = b.dataset.finTab; renderView();
    }));
    $('#add-subscription').addEventListener('click', () =>
      subscriptionForm(null, state.financeGroupId || '', groups));
    const ae = $('#add-expense');
    if (ae) ae.addEventListener('click', () => expenseForm());
  };

  if (tab === 'expenses' && isAdmin) {
    const expenses = await q('expenses', (x) => x.order('expense_date', { ascending: false }).limit(100));
    const total = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    root.innerHTML = head + `
      <div class="stats"><div class="stat danger"><div class="num">${fmtMoney(total)}</div>
        <div class="lbl">إجمالي المصروفات المعروضة (${expenses.length})</div></div></div>
      ${expenses.length ? `<div class="list">${expenses.map((e) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(e.category)} — <span class="money">${fmtMoney(e.amount)}</span></div>
          <div class="item-meta"><span>${esc(fmtDate(e.expense_date))}</span>
          ${e.note ? `<span>${esc(e.note)}</span>` : ''}</div></div>
          <div class="item-actions">
            <button class="btn btn-ghost btn-sm" data-del-expense="${esc(e.id)}" style="color:var(--danger)">حذف</button>
          </div></div>`).join('')}</div>`
      : emptyState('لا توجد مصروفات مسجلة بعد', 'سجّل أول مصروف من زر «+ مصروف جديد» بالأعلى.')}`;
    $$('[data-del-expense]').forEach((b) => b.addEventListener('click', () =>
      confirmModal('حذف المصروف', 'سيتم حذف هذا المصروف نهائيًا.', 'حذف',
        async () => { await deleteRow('expenses', b.dataset.delExpense); toastOk('تم حذف المصروف'); renderView(); })));
    bindHead();
    return;
  }

  if (!ready && tab !== 'all') {
    root.innerHTML = head + financeSetupHTML();
    bindHead();
    return;
  }

  /* نطاق الاشتراكات: المدير الكل، المعلم مجموعاته فقط */
  const groupIds = groups.map((g) => g.id);
  let subs = [];
  if (isAdmin) {
    subs = await q('subscriptions', (x) => x.order('id', { ascending: false }).limit(500));
  } else if (groupIds.length) {
    subs = await q('subscriptions', (x) => x.in('group_id', groupIds)
      .order('id', { ascending: false }).limit(500));
  }

  if (tab === 'all') {
    const sum = financeSummary(subs);
    root.innerHTML = head + financeStatsHTML(sum, `(${subs.length} اشتراك)`) + `
      ${!ready ? '<p class="muted small">ملحوظة: اشتراكات المجموعات لم تُفعَّل بعد — شغّل supabase/group-subscriptions.sql لربط الاشتراكات بالمجموعات وأسعارها.</p>' : ''}
      ${subs.length ? `<div class="list">${subs.map((s) => subCardHTML(s, { canDelete: true })).join('')}</div>`
      : emptyState('لا توجد اشتراكات بعد',
          'حدد سعر مجموعة من تبويب «اشتراكات المجموعات» ثم أنشئ اشتراكات طلابها، أو أضف اشتراك طالب من الزر بالأعلى.')}`;
    bindSubCards(subs, {});
    bindHead();
    return;
  }

  if (tab === 'overdue') {
    const overdue = subs.filter(subIsOverdue)
      .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
    const sum = financeSummary(overdue);
    root.innerHTML = head + `
      <div class="stats">
        <div class="stat danger"><div class="num">${overdue.length}</div><div class="lbl">اشتراك متأخر عن استحقاقه</div></div>
        <div class="stat danger"><div class="num">${fmtMoney(sum.rest)}</div><div class="lbl">إجمالي المتأخرات</div></div>
      </div>
      ${overdue.length ? `<div class="list">${overdue.map((s) =>
        subCardHTML(s, { whatsapp: true })).join('')}</div>`
      : emptyState('لا متأخرات ', 'كل الاشتراكات إما خالصة أو لم يحن استحقاقها بعد. المتأخر هو ما بقي منه مبلغ وتجاوز تاريخ استحقاقه.')}`;
    bindSubCards(overdue, {});
    bindHead();
    return;
  }

  /* تبويب اشتراكات المجموعات */
  if (!groups.length) {
    root.innerHTML = head + emptyState('لا توجد مجموعات بعد',
      isAdmin ? 'أنشئ مجموعة من «إدارة المواد والمجموعات» ثم حدد سعر اشتراكها هنا.'
              : 'ستظهر مجموعاتك هنا فور إسنادها إليك، ولكل مجموعة سعر اشتراكها واشتراكات طلابها.');
    bindHead();
    return;
  }
  if (!state.financeGroupId || !groups.some((g) => String(g.id) === String(state.financeGroupId))) {
    state.financeGroupId = groups[0].id;
    state.financeMonth = '';
  }
  const group = groups.find((g) => String(g.id) === String(state.financeGroupId));
  const enrollments = await q('group_students', (x) => x.eq('group_id', group.id));
  let members = state.students.filter((s) =>
    enrollments.some((e) => String(e.student_id) === String(s.id)));
  if (members.length < enrollments.length && enrollments.length) {
    members = await q('students', (x) => x.in('id', enrollments.map((e) => e.student_id))
      .order('full_name'));
    members.forEach((m) => {
      if (!state.students.some((s) => String(s.id) === String(m.id))) state.students.push(m);
    });
  }
  const groupSubs = subs.filter((s) => String(s.group_id) === String(group.id));
  const months = Array.from(new Set([monthLabelNow(),
    ...groupSubs.map((s) => s.month_label).filter(Boolean)]));
  if (!state.financeMonth || !months.includes(state.financeMonth)) {
    state.financeMonth = months[0];
  }
  const month = state.financeMonth;
  const monthSubs = groupSubs.filter((s) => s.month_label === month);
  const subOf = (sid) => monthSubs.find((s) => String(s.student_id) === String(sid));
  const missing = members.filter((m) => !subOf(m.id));
  const sum = financeSummary(monthSubs);
  const allSum = financeSummary(groupSubs);

  root.innerHTML = head + `
    <div class="toolbar">
      <div class="field"><label>المجموعة</label>
        <select id="fin-group">${groups.map((g) =>
          `<option value="${esc(g.id)}"${String(g.id) === String(group.id) ? ' selected' : ''}>${esc(g.name)} — ${esc(subjectName(g.subject_id))} (${esc(groupFeeLabel(g))})</option>`).join('')}</select></div>
      <div class="field"><label>الشهر / الفترة</label>
        <select id="fin-month">${months.map((m) =>
          `<option value="${esc(m)}"${m === month ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>${esc(group.name)} — ${esc(subjectName(group.subject_id))}</h3>
        <span class="chip ${group.monthly_fee != null ? 'gold' : 'warn'}">${esc(groupFeeLabel(group))}${group.fee_due_day ? ` — الاستحقاق يوم ${group.fee_due_day} شهريًا` : ''}</span></div>
      <p class="muted small">المعلم: ${esc(teacherName(group.teacher_id))}${group.grade_label ? ' — ' + esc(group.grade_label) : ''}
        ${group.schedule_text ? ' — ' + esc(group.schedule_text) : ''} — ${members.length} طالب مسجل في المجموعة.</p>
      <div class="quick-actions">
        <button class="btn btn-gold btn-lg" id="fin-set-fee">${group.monthly_fee != null ? 'تعديل سعر الاشتراك الشهري' : 'تحديد سعر الاشتراك الشهري'}</button>
        <button class="btn btn-green btn-lg" id="fin-bulk">إنشاء اشتراكات ${esc(month)} لكل الطلاب${missing.length ? ` (${missing.length} بلا اشتراك)` : ''}</button>
        <button class="btn btn-lg" id="fin-add-one">+ اشتراك طالب في هذه المجموعة</button>
        <button class="btn btn-outline btn-lg" id="fin-overdue-tab">⏰ كشف المتأخرات</button>
      </div>
      ${group.monthly_fee == null ? '<p class="muted small">سعر هذه المجموعة غير محدد بعد — حدده من الزر الذهبي، أو اكتب مبلغ الاشتراك يدويًا عند إنشاء اشتراكات الشهر. لا يوجد أي سعر افتراضي.</p>' : ''}
    </div>
    <h3 class="manage-h">ملخص ${esc(month)} في هذه المجموعة</h3>
    ${financeStatsHTML(sum, `(${monthSubs.length} اشتراك)`)}
    <p class="muted small">إجمالي المجموعة عبر كل الفترات: مستحق ${fmtMoney(allSum.due)}، محصّل ${fmtMoney(allSum.collected)}،
      متبقٍ ${fmtMoney(allSum.rest)}، متأخرات ${allSum.overdue.length} اشتراك بمبلغ ${fmtMoney(allSum.overdueSum)}.</p>
    <h3 class="manage-h">اشتراكات طلاب المجموعة — ${esc(month)}</h3>
    ${members.length ? `<div class="list">${members.map((m) => {
        const s = subOf(m.id);
        if (s) return subCardHTML(s, { canDelete: true, whatsapp: subIsOverdue(s) });
        return `<div class="item-card"><div class="item-main">
          <div class="item-title">${esc(m.full_name)} — ${esc(month)}</div>
          <div class="item-meta"><span class="chip warn">لا اشتراك لهذا الشهر بعد</span>
          <span class="chip gold">${esc(group.name)}</span>
          ${group.monthly_fee != null ? `<span>سعر المجموعة: <b class="money">${fmtMoney(group.monthly_fee)}</b></span>` : ''}</div></div>
          <div class="item-actions">
            <button class="btn btn-gold btn-sm" data-create-sub="${esc(m.id)}">+ إنشاء اشتراكه</button>
          </div></div>`;
      }).join('')}</div>`
    : emptyState('لا طلاب مسجلين في هذه المجموعة بعد',
        'سجّل طلاب المجموعة من بطاقتها في «المجموعات» أو «إدارة المواد والمجموعات»، ثم أنشئ اشتراكاتهم هنا.')}`;
  $('#fin-group').addEventListener('change', (e) => {
    state.financeGroupId = e.target.value;
    state.financeMonth = '';
    renderView();
  });
  $('#fin-month').addEventListener('change', (e) => {
    state.financeMonth = e.target.value;
    renderView();
  });
  $('#fin-set-fee').addEventListener('click', () => groupFeeForm(group));
  $('#fin-bulk').addEventListener('click', () =>
    bulkSubscriptionsForm(group, members, groupSubs));
  $('#fin-add-one').addEventListener('click', () =>
    subscriptionForm(null, group.id, groups));
  $('#fin-overdue-tab').addEventListener('click', () => {
    state.financeTab = 'overdue'; renderView();
  });
  $$('[data-create-sub]').forEach((b) => b.addEventListener('click', () => {
    const st = members.find((m) => String(m.id) === b.dataset.createSub);
    subscriptionForm(st, group.id, groups);
  }));
  bindSubCards(monthSubs, {});
  bindHead();
}

function groupFeeForm(group) {
  openFormModal({
    title: `سعر اشتراك مجموعة: ${group.name}`,
    submitLabel: 'حفظ سعر الاشتراك',
    fields: [
      { name: 'monthly_fee', label: 'سعر الاشتراك الشهري (ج.م)', type: 'number', step: '0.01',
        value: group.monthly_fee != null ? group.monthly_fee : '',
        hint: 'اتركه فارغًا لإلغاء تحديد السعر. تغيير السعر لا يغيّر الاشتراكات المنشأة قبل ذلك.' },
      { name: 'fee_due_day', label: 'يوم الاستحقاق الشهري (1–28)', type: 'number', step: '1',
        value: group.fee_due_day != null ? group.fee_due_day : '',
        hint: 'اختياري: يُقترح به تاريخ استحقاق اشتراكات كل شهر.' },
    ],
    onSubmit: async (v) => {
      const payload = {
        monthly_fee: v.monthly_fee == null ? null : v.monthly_fee,
        fee_due_day: v.fee_due_day == null ? null
          : Math.min(28, Math.max(1, Math.round(v.fee_due_day))),
      };
      await updateRow('groups', group.id, payload);
      Object.assign(group, payload);
      const inState = state.groups.find((g) => String(g.id) === String(group.id));
      if (inState) Object.assign(inState, payload);
      toastOk(payload.monthly_fee == null
        ? 'تم إلغاء تحديد سعر المجموعة'
        : `تم تحديد اشتراك ${group.name} الشهري: ${fmtMoney(payload.monthly_fee)} `);
      renderView();
    },
  });
}

const defaultDueDate = (group) => {
  const d = new Date();
  const day = group && group.fee_due_day
    ? Math.min(28, Math.max(1, Number(group.fee_due_day))) : d.getDate();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(day)}`;
};

function bulkSubscriptionsForm(group, members, groupSubs) {
  if (!members.length) { toastErr('لا طلاب مسجلين في هذه المجموعة بعد — سجّل طلابها أولًا.'); return; }
  openFormModal({
    title: `إنشاء اشتراكات مجموعة: ${group.name}`,
    submitLabel: 'إنشاء اشتراكات الطلاب',
    fields: [
      { name: 'month_label', label: 'الشهر / الفترة', required: true,
        value: state.financeMonth || monthLabelNow(), placeholder: 'مثال: ديسمبر 2026' },
      { name: 'amount', label: 'قيمة اشتراك كل طالب (ج.م)', type: 'number', required: true, step: '0.01',
        value: group.monthly_fee != null ? group.monthly_fee : '',
        hint: group.monthly_fee != null
          ? `مأخوذ من سعر المجموعة الشهري (${fmtMoney(group.monthly_fee)}) ويمكن تعديله لهذا الشهر فقط.`
          : 'سعر المجموعة غير محدد بعد — اكتب مبلغ هذا الشهر يدويًا، أو حدد سعر المجموعة أولًا.' },
      { name: 'due_date', label: 'تاريخ الاستحقاق', type: 'date', required: true,
        value: defaultDueDate(group),
        hint: 'بعد هذا التاريخ يظهر الاشتراك غير الخالص في كشف المتأخرات.' },
    ],
    extraHTML: `<p class="muted small">سيُنشأ اشتراك لكل طالب مسجل في المجموعة (${members.length} طالب).
      من له اشتراك لنفس الشهر في هذه المجموعة سيُتخطى ولا يتكرر.</p>`,
    onSubmit: async (v) => {
      const existing = new Set(groupSubs
        .filter((s) => s.month_label === v.month_label)
        .map((s) => String(s.student_id)));
      let created = 0;
      let skipped = 0;
      for (const m of members) {
        if (existing.has(String(m.id))) { skipped += 1; continue; }
        await insertRow('subscriptions', {
          student_id: m.id, group_id: group.id, month_label: v.month_label,
          amount: v.amount, paid_amount: 0, status: 'unpaid', due_date: v.due_date,
        });
        created += 1;
      }
      state.financeMonth = v.month_label;
      toastOk(`تم إنشاء ${created} اشتراك في ${group.name} عن ${v.month_label}` +
        (skipped ? ` — وتخطي ${skipped} طالب لهم اشتراك لنفس الشهر.` : ' '));
      renderView();
    },
  });
}

function subscriptionForm(student, presetGroupId, groupsScope) {
  const groups = groupsScope && groupsScope.length ? groupsScope : state.groups;
  const presetGroup = groups.find((g) => String(g.id) === String(presetGroupId || ''));
  if (!state.students.length) { toastErr('أضف طالبًا أولًا قبل إنشاء اشتراك.'); return; }
  const ready = financeSchemaReady();
  openFormModal({
    title: presetGroup ? `اشتراك جديد — مجموعة ${presetGroup.name}` : 'اشتراك جديد',
    submitLabel: 'إنشاء الاشتراك',
    fields: [
      { name: 'student_id', label: 'الطالب', type: 'select', required: true, value: student && student.id,
        options: state.students.map((s) => ({ value: s.id, label: `${s.full_name} — ${s.grade_label || ''}` })) },
      ...(ready ? [{
        name: 'group_id', label: 'المجموعة', type: 'select', value: presetGroupId || '',
        options: [{ value: '', label: '— اشتراك عام (غير مرتبط بمجموعة) —' },
          ...groups.map((g) => ({ value: g.id,
            label: `${g.name} — ${subjectName(g.subject_id)} (${groupFeeLabel(g)})` }))],
        hint: 'اختر مجموعة الطالب ليُحسب اشتراكه ضمن اشتراكاتها ومتأخراتها.',
      }] : []),
      { name: 'month_label', label: 'الشهر / الفترة', required: true,
        value: state.financeMonth || monthLabelNow(), placeholder: 'مثال: ديسمبر 2026' },
      { name: 'amount', label: 'المبلغ المستحق (ج.م)', type: 'number', required: true, step: '0.01',
        value: presetGroup && presetGroup.monthly_fee != null ? presetGroup.monthly_fee : '',
        hint: presetGroup && presetGroup.monthly_fee != null
          ? `مأخوذ من سعر المجموعة الشهري (${fmtMoney(presetGroup.monthly_fee)}) ويمكن تعديله لهذا الطالب.` : '' },
      ...(ready ? [{
        name: 'due_date', label: 'تاريخ الاستحقاق', type: 'date',
        value: defaultDueDate(presetGroup),
        hint: 'بعد هذا التاريخ يظهر الاشتراك غير الخالص في كشف المتأخرات.',
      }] : []),
      { name: 'paid_amount', label: 'المدفوع الآن (ج.م)', type: 'number', step: '0.01', value: 0 },
    ],
    onOpen: (form) => {
      const groupSel = form.elements.group_id;
      if (!groupSel) return;
      groupSel.addEventListener('change', () => {
        const g = groups.find((x) => String(x.id) === String(groupSel.value));
        const amountEl = form.elements.amount;
        if (g && g.monthly_fee != null && amountEl) amountEl.value = g.monthly_fee;
        const dueEl = form.elements.due_date;
        if (g && dueEl) dueEl.value = defaultDueDate(g);
      });
    },
    onSubmit: async (v) => {
      const paid = Number(v.paid_amount || 0);
      const status = paid >= Number(v.amount) ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid';
      await insertRow('subscriptions', {
        student_id: v.student_id, month_label: v.month_label,
        amount: v.amount, paid_amount: paid, status,
        ...(ready ? { group_id: v.group_id || null, due_date: v.due_date || null } : {}),
      });
      toastOk('تم إنشاء الاشتراك ');
      if (v.group_id) { state.financeGroupId = v.group_id; state.financeMonth = v.month_label; }
      renderView();
    },
  });
}

function paymentForm(sub) {
  if (!sub) return;
  const rest = subRest(sub);
  openFormModal({
    title: `تسجيل دفعة — ${studentName(sub.student_id)}`,
    submitLabel: 'تسجيل الدفعة وإصدار الإيصال',
    fields: [
      { name: 'amount', label: 'مبلغ الدفعة (ج.م)', type: 'number', required: true, step: '0.01',
        value: rest > 0 ? rest : '',
        hint: `اشتراك ${sub.month_label}${sub.group_id ? ' — مجموعة ' + groupName(sub.group_id) : ''}، المتبقي: ${fmtMoney(rest)}` },
      { name: 'method', label: 'طريقة الدفع', type: 'select', required: true,
        options: Object.keys(PAY_METHOD).map((k) => ({ value: k, label: PAY_METHOD[k] })) },
      { name: 'receipt_no', label: 'رقم الإيصال', placeholder: 'اتركه فارغًا لتوليده تلقائيًا' },
      { name: 'paid_at', label: 'تاريخ الدفع', type: 'date', required: true, value: todayISO() },
    ],
    onSubmit: async (v) => {
      const receipt = v.receipt_no || `RC-${Date.now().toString().slice(-8)}`;
      await insertRow('payments', {
        subscription_id: sub.id, amount: v.amount, method: v.method,
        receipt_no: receipt, paid_at: v.paid_at,
      });
      const newPaid = Number(sub.paid_amount || 0) + Number(v.amount);
      const status = newPaid >= Number(sub.amount) ? 'paid' : 'partially_paid';
      await updateRow('subscriptions', sub.id, { paid_amount: newPaid, status });
      toastOk(`تم تسجيل الدفعة رقم الإيصال: ${receipt}` +
        (newPaid >= Number(sub.amount) ? ' — الاشتراك خالص بالكامل ' : ''));
      renderView();
    },
  });
}

async function paymentsList(sub) {
  if (!sub) return;
  const payments = await q('payments', (x) => x.eq('subscription_id', sub.id)
    .order('paid_at', { ascending: false }));
  openModal(`مدفوعات ${studentName(sub.student_id)} — ${sub.month_label}`,
    payments.length ? `<div class="list">${payments.map((p) => `
      <div class="item-card"><div class="item-main">
        <div class="item-title"><span class="money">${fmtMoney(p.amount)}</span></div>
        <div class="item-meta"><span>${esc(fmtDate(p.paid_at))}</span>
        <span>${esc(PAY_METHOD[p.method] || p.method || '')}</span>
        ${p.receipt_no ? `<span class="chip gold">إيصال: ${esc(p.receipt_no)}</span>` : ''}</div>
      </div></div>`).join('')}</div>`
    : '<p class="muted">لا توجد مدفوعات مسجلة على هذا الاشتراك بعد.</p>',
    '<button type="button" class="btn btn-ghost" data-close>إغلاق</button>');
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));
}

function expenseForm() {
  openFormModal({
    title: 'مصروف جديد', submitLabel: 'تسجيل المصروف',
    fields: [
      { name: 'category', label: 'بند المصروف', required: true, placeholder: 'مثال: إيجار، مرتبات، مطبوعات، إعلانات' },
      { name: 'amount', label: 'المبلغ (ج.م)', type: 'number', required: true, step: '0.01' },
      { name: 'expense_date', label: 'التاريخ', type: 'date', required: true, value: todayISO() },
      { name: 'note', label: 'ملاحظة', type: 'textarea' },
    ],
    onSubmit: async (v) => {
      await insertRow('expenses', {
        category: v.category, amount: v.amount,
        expense_date: v.expense_date, note: v.note || null,
      });
      toastOk('تم تسجيل المصروف');
      state.financeTab = 'expenses';
      await renderView();
    },
  });
}


/* ============================================================
   المحتوى: دروس / واجبات / امتحانات
   ============================================================ */
const CONTENT_DEFS = {
  lessons: { table: 'lessons', label: 'الدروس', dateField: 'lesson_date', dateLabel: 'تاريخ الدرس', addLabel: '+ درس جديد' },
  assignments: { table: 'assignments', label: 'الواجبات', dateField: 'due_date', dateLabel: 'موعد التسليم', addLabel: '+ واجب جديد' },
  exams: { table: 'exams', label: 'الامتحانات', dateField: 'exam_date', dateLabel: 'تاريخ الامتحان', addLabel: '+ امتحان جديد' },
};

async function contentView(root, groups, canDelete) {
  const tab = state.contentTab;
  const def = CONTENT_DEFS[tab];
  const groupIds = groups.map((g) => g.id);
  const items = groupIds.length
    ? await q(def.table, (x) => x.in('group_id', groupIds)
        .order(def.dateField, { ascending: false }).limit(100))
    : [];
  root.innerHTML = `
    ${viewHead('المحتوى والامتحانات', 'دروس وواجبات وامتحانات كل مجموعة.',
      groups.length ? `<button class="btn btn-gold" id="add-content">${def.addLabel}</button>` : '')}
    <div class="tabs" style="max-width:560px">
      ${Object.keys(CONTENT_DEFS).map((k) =>
        `<button type="button" data-content-tab="${k}" class="${tab === k ? 'active' : ''}">${CONTENT_DEFS[k].label}</button>`).join('')}
    </div>
    ${!groups.length
      ? emptyState('لا توجد مجموعات بعد', 'أنشئ مجموعة أولًا لتضيف لها دروسًا وواجبات وامتحانات.')
      : items.length ? `<div class="list">${items.map((it) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(it.title)}</div>
          <div class="item-meta">
            <span class="chip gold">${esc(groupName(it.group_id))}</span>
            <span>${esc(def.dateLabel)}: ${esc(fmtDate(it[def.dateField]))}</span>
            ${tab === 'exams' && it.max_score != null ? `<span>الدرجة الكلية: ${esc(it.max_score)}</span>` : ''}
          </div>
          ${it.body ? `<p class="small" style="margin:.45rem 0 0">${esc(it.body)}</p>` : ''}
        </div>
        ${canDelete ? `<div class="item-actions">
          <button class="btn btn-ghost btn-sm" data-del-content="${esc(it.id)}" style="color:var(--danger)">حذف</button>
        </div>` : ''}</div>`).join('')}</div>`
      : emptyState(`لا توجد ${def.label} بعد`, `أضف أول عنصر من زر «${def.addLabel}» بالأعلى.`)}`;
  $$('[data-content-tab]').forEach((b) => b.addEventListener('click', () => {
    state.contentTab = b.dataset.contentTab; renderView();
  }));
  const add = $('#add-content');
  if (add) add.addEventListener('click', () => contentForm(tab, groups));
  $$('[data-del-content]').forEach((b) => b.addEventListener('click', () =>
    confirmModal('حذف العنصر', 'سيتم حذف هذا العنصر نهائيًا.', 'حذف',
      async () => { await deleteRow(def.table, b.dataset.delContent); toastOk('تم الحذف'); renderView(); })));
}

function contentForm(kind, groups) {
  const def = CONTENT_DEFS[kind];
  const fields = [
    { name: 'group_id', label: 'المجموعة', type: 'select', required: true,
      options: groups.map((g) => ({ value: g.id, label: `${g.name} — ${subjectName(g.subject_id)}` })) },
    { name: 'title', label: 'العنوان', required: true },
  ];
  if (kind !== 'exams') fields.push({ name: 'body', label: 'التفاصيل', type: 'textarea' });
  fields.push({ name: def.dateField, label: def.dateLabel, type: 'date', required: true, value: todayISO() });
  if (kind === 'exams') fields.push({ name: 'max_score', label: 'الدرجة الكلية', type: 'number', step: '0.5', value: 100 });
  openFormModal({
    title: def.addLabel.replace('+ ', ''), submitLabel: 'حفظ',
    fields,
    onSubmit: async (v) => {
      const payload = { group_id: v.group_id, title: v.title, [def.dateField]: v[def.dateField] };
      if (kind !== 'exams') payload.body = v.body || null;
      if (kind === 'exams') payload.max_score = v.max_score;
      await insertRow(def.table, payload);
      toastOk('تم الحفظ بنجاح ');
      await renderView();
    },
  });
}

/* ============================================================
   الإعلانات
   ============================================================ */
async function announcementsView(root, isAdmin) {
  const items = await q('announcements', (x) => x.order('id', { ascending: false }).limit(50));
  root.innerHTML = `
    ${viewHead('الإعلانات', isAdmin ? 'انشر إعلانًا يصل إلى الفئة التي تختارها داخل مَدار.' : 'آخر إعلانات إدارة مَدار.',
      isAdmin ? '<button class="btn btn-gold" id="add-announcement">+ إعلان جديد</button>' : '')}
    ${items.length ? `<div class="list">${items.map((a) => `
      <div class="item-card"><div class="item-main">
        <div class="item-title">${esc(a.title)}</div>
        <div class="item-meta"><span class="chip gold">${esc(AUDIENCE_LABEL[a.audience] || a.audience || 'الجميع')}</span></div>
        ${a.body ? `<p style="margin:.5rem 0 0">${esc(a.body)}</p>` : ''}
      </div>
      ${isAdmin ? `<div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-del-ann="${esc(a.id)}" style="color:var(--danger)">حذف</button>
      </div>` : ''}</div>`).join('')}</div>`
    : emptyState('لا توجد إعلانات بعد', isAdmin ? 'انشر أول إعلان من زر «+ إعلان جديد».' : 'ستظهر إعلانات الإدارة هنا فور نشرها.')}`;
  const add = $('#add-announcement');
  if (add) add.addEventListener('click', announcementForm);
  $$('[data-del-ann]').forEach((b) => b.addEventListener('click', () =>
    confirmModal('حذف الإعلان', 'سيتم حذف هذا الإعلان نهائيًا.', 'حذف',
      async () => { await deleteRow('announcements', b.dataset.delAnn); toastOk('تم حذف الإعلان'); renderView(); })));
}

function announcementForm() {
  openFormModal({
    title: 'إعلان جديد', submitLabel: 'نشر الإعلان',
    fields: [
      { name: 'title', label: 'عنوان الإعلان', required: true },
      { name: 'audience', label: 'الجمهور المستهدف', type: 'select', required: true, value: 'all',
        options: Object.keys(AUDIENCE_LABEL).map((k) => ({ value: k, label: AUDIENCE_LABEL[k] })) },
      { name: 'body', label: 'نص الإعلان', type: 'textarea', required: true },
    ],
    onSubmit: async (v) => {
      await insertRow('announcements', { title: v.title, body: v.body, audience: v.audience });
      toastOk('تم نشر الإعلان ');
      await renderView();
    },
  });
}

/* ============================================================
   طلبات التسجيل (المدير)
   ============================================================ */
function adminRequests(root) {
  const list = state.requests;
  root.innerHTML = `
    ${viewHead('طلبات التسجيل', 'طلبات واردة من الصفحة العامة — اقبل الطلب ليتحول إلى طالب مسجل فورًا.')}
    ${list.length ? `<div class="list">${list.map((r) => {
      const status = r.status || 'new';
      const done = status === 'accepted' || status === 'rejected';
      return `<div class="item-card"><div class="item-main">
        <div class="item-title">${esc(r.student_name)}
          <span class="chip ${status === 'accepted' ? 'green' : status === 'rejected' ? 'danger' : 'gold'}">${esc(REQUEST_STATUS[status] || status)}</span></div>
        <div class="item-meta">
          <span>ولي الأمر: ${esc(r.parent_name || '—')}</span>
          ${r.phone ? `<span dir="ltr">${esc(r.phone)}</span>` : ''}
          <span>${esc(r.stage_label || '')}</span>
          <span>${esc(r.grade_label || '')}</span>
          <span>${esc(r.subject_name || subjectName(r.subject_id))}</span>
          <span>${esc(branchName(r.branch_id))}</span>
          ${regChoiceChipHTML(r)}
          ${r.note ? `<span>ملاحظة: ${esc(r.note)}</span>` : ''}
        </div></div>
        ${done ? '' : `<div class="item-actions">
          <button class="btn btn-gold btn-sm" data-approve-req="${esc(r.id)}">قبول وتسجيل طالب</button>
          ${r.phone ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener"
            href="${esc(waLink(r.phone, `السلام عليكم أستاذ/ة ${r.parent_name || ''}، معكم إدارة «مَدار» بخصوص طلب تسجيل الطالب ${r.student_name}.`))}">تواصل واتساب</a>` : ''}
          <button class="btn btn-ghost btn-sm" data-reject-req="${esc(r.id)}" style="color:var(--danger)">رفض</button>
        </div>`}</div>`;
    }).join('')}</div>`
    : emptyState('لا توجد طلبات تسجيل بعد', 'طلبات التسجيل من الصفحة العامة ستظهر هنا فور وصولها.')}`;
  $$('[data-approve-req]').forEach((b) => b.addEventListener('click', () => {
    const r = state.requests.find((x) => String(x.id) === b.dataset.approveReq);
    if (r) approveRequest(r);
  }));
  $$('[data-reject-req]').forEach((b) => b.addEventListener('click', () =>
    confirmModal('رفض الطلب', 'سيتم تعليم هذا الطلب كمرفوض.', 'رفض الطلب', async () => {
      await updateRow('registration_requests', b.dataset.rejectReq, { status: 'rejected' });
      toast('تم رفض الطلب');
      await refreshAdmin();
    })));
}

/* قبول طلب: إنشاء طالب ببيانات الطلب ثم ولي أمر مرتبط به (اختياريًا بخطوة تالية) */
function approveRequest(request) {
  studentForm(null, {
    full_name: request.student_name,
    phone: request.phone,
    grade_label: request.grade_label,
    stage_label: request.stage_label,
    branch_id: request.branch_id,
  }, async (student) => {
    /* إسناد للمجموعة المختارة إن وُجدت (بالمعرّف أو بالاسم) */
    const choice = regChoiceOf(request);
    const grp = state.groups.find((g) =>
      (request.preferred_group_id && String(g.id) === String(request.preferred_group_id)) ||
      (choice.group && g.name === choice.group &&
       (!request.subject_id || String(g.subject_id) === String(request.subject_id))));
    if (grp) {
      const { error: gErr } = await sb.from('group_students')
        .insert({ group_id: grp.id, student_id: student.id });
      if (gErr && !/duplicate|unique|already/i.test(gErr.message || ''))
        toastErr('سُجّل الطالب لكن تعذّر إسناده للمجموعة المختارة — أسنده يدويًا من المجموعات', gErr);
      else toastOk('أُسند الطالب للمجموعة المختارة «' + grp.name + '»');
    }
    await updateRow('registration_requests', request.id, { status: 'accepted' });
    if (request.parent_name) {
      const parent = await insertRow('parents', {
        full_name: request.parent_name, phone: request.phone || null,
      });
      await insertRow('student_parents', { student_id: student.id, parent_id: parent.id });
      toastOk(`تم تسجيل الطالب وربطه بولي أمره «${request.parent_name}» `);
    }
    /* حساب الطالب اختياري الآن أو لاحقًا من بطاقته/قسم الحسابات */
    setTimeout(() => openAccountModal('student', student, {}), 350);
  });
}

/* ============================================================
   الحسابات: أدمن/معلم لكل مادة + حساب لكل طالب وولي أمر
   لا يستطيع الأدمن إنشاء حساب دخول بكلمة مرور لشخص آخر من المتصفح
   دون تسجيل خروجه هو (Supabase Auth) — التدفق الصحيح: الشخص ينشئ
   حسابه بنفسه من «إنشاء حساب» بإيميله، ثم يربطه الأدمن هنا بضغطة:
   الدور + profile_id على سجل المعلم/الطالب/ولي الأمر، فتفتح له
   بوابته وإدارة قسم مادته (للمعلم) فورًا.
   ============================================================ */
const ACCOUNT_KINDS = {
  teacher: { table: 'teachers', role: 'teacher', label: 'معلم المادة', list: () => state.teachers },
  student: { table: 'students', role: 'student', label: 'الطالب', list: () => state.students },
  parent: { table: 'parents', role: 'parent', label: 'ولي الأمر', list: () => state.parents },
};
const profileById = (id) => state.profiles.find((x) => String(x.id) === String(id)) || null;
function linkedRecordOf(profileId) {
  for (const kind of Object.keys(ACCOUNT_KINDS)) {
    const rec = ACCOUNT_KINDS[kind].list().find((r) => r.profile_id && String(r.profile_id) === String(profileId));
    if (rec) return { kind, record: rec };
  }
  return null;
}
function accountChipHTML(record) {
  if (record.profile_id) {
    const prof = profileById(record.profile_id);
    return `<span class="chip green">حساب مربوط${prof && prof.email ? ': <span dir="ltr">' + esc(prof.email) + '</span>' : ''}</span>`;
  }
  if (record.email) {
    const pending = state.profiles.find((x) => x.email &&
      x.email.toLowerCase() === String(record.email).toLowerCase());
    return pending
      ? `<span class="chip warn">يوجد حساب بـ <span dir="ltr">${esc(record.email)}</span> — اربطه الآن</span>`
      : `<span class="chip warn">بانتظار إنشاء الحساب: <span dir="ltr">${esc(record.email)}</span></span>`;
  }
  return '<span class="chip danger">بدون حساب دخول</span>';
}
async function findProfileByEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  const local = state.profiles.find((x) => x.email && x.email.toLowerCase() === clean);
  if (local) return local;
  if (!state.accountsEmailReady) return null;
  const { data, error } = await sb.from('profiles').select('*')
    .ilike('email', clean.replace(/[%_\\]/g, '\\$&')).limit(1);
  if (error) throw error;
  return (data && data[0]) || null;
}
/* ربط حساب موجود بسجل + تعيين الدور. يرفض الربط المزدوج بوضوح. */
async function linkAccountToRecord(profile, kind, record, opts) {
  const cfgKind = ACCOUNT_KINDS[kind];
  if (profile.role === 'admin' && cfgKind.role !== 'admin') {
    throw new Error('هذا حساب مدير مَدار — لا يُربط بسجل معلم/طالب/ولي أمر حتى لا يفقد صلاحيات الإدارة.');
  }
  const existing = linkedRecordOf(profile.id);
  if (existing && !(existing.kind === kind && String(existing.record.id) === String(record.id))) {
    throw new Error(`هذا الحساب مربوط أصلًا بـ${ACCOUNT_KINDS[existing.kind].label} «${existing.record.full_name}» — فكّ الربط أولًا من قسم الحسابات.`);
  }
  if (record.profile_id && String(record.profile_id) !== String(profile.id)) {
    const other = profileById(record.profile_id);
    throw new Error(`«${record.full_name}» مربوط أصلًا بحساب آخر${other && other.email ? ' (' + other.email + ')' : ''} — فكّ الربط أولًا.`);
  }
  const profilePatch = { role: cfgKind.role };
  if (!profile.full_name) profilePatch.full_name = record.full_name;
  await updateRow('profiles', profile.id, profilePatch);
  const recordPatch = { profile_id: profile.id };
  if (profile.email) recordPatch.email = profile.email;
  if (kind === 'teacher' && opts && opts.subjectId) recordPatch.subject_id = opts.subjectId;
  try {
    await updateRow(cfgKind.table, record.id, recordPatch);
  } catch (err) {
    /* عمود email على السجل يأتي من accounts.sql؛ الربط نفسه لا يتوقف عليه */
    if (!/email/i.test(err.message || '')) throw err;
    delete recordPatch.email;
    await updateRow(cfgKind.table, record.id, recordPatch);
  }
}
async function savePendingEmail(kind, record, email) {
  try {
    await updateRow(ACCOUNT_KINDS[kind].table, record.id, { email });
    record.email = email;
    return true;
  } catch (err) {
    return false; /* قبل تشغيل accounts.sql: الدعوة تُرسل ولا تُحفظ */
  }
}
function inviteModal(kind, record, email, savedPending) {
  const site = location.origin + location.pathname;
  const roleText = kind === 'teacher' ? 'معلمًا لمادتك ومديرًا لقسمها'
    : kind === 'parent' ? 'ولي أمر' : 'طالبًا';
  const text = [
    `السلام عليكم ${record.full_name}،`,
    `تم تجهيز حسابك في «مَدار» ${roleText}.`,
    `ادخل الرابط: ${site}`,
    `ثم اختر «إنشاء حساب» وسجّل بنفس هذا الإيميل: ${email} وكلمة مرور من اختيارك.`,
    'بعد إنشاء الحساب أخبر إدارة مَدار، وسيتم تفعيل حسابك وربطه ببياناتك فورًا.',
    'إدارة مَدار ',
  ].join('\n');
  openModal(`دعوة إنشاء حساب — ${record.full_name}`, `
    <p>لا يوجد حساب مسجل بهذا الإيميل بعد${savedPending ? '، وتم حفظه على السجل ليظهر لك زر الربط فور إنشاء الحساب' : ''}.
    أرسل هذه الدعوة، وبعد أن ينشئ حسابه بنفس الإيميل اربطه من هنا بضغطة واحدة.</p>
    <div class="field"><label>نص الدعوة الجاهز</label>
      <textarea id="invite-text" rows="7" readonly>${esc(text)}</textarea></div>`,
    `${record.phone ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="${esc(waLink(record.phone, text))}">إرسال واتساب</a>` : ''}
     <button type="button" class="btn btn-gold" id="invite-copy">نسخ الدعوة</button>
     <button type="button" class="btn btn-ghost" data-close>إغلاق</button>`);
  $$('#modal-root [data-close]').forEach((b) => b.addEventListener('click', closeModal));
  $('#invite-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); toastOk('تم نسخ نص الدعوة'); }
    catch (err) { $('#invite-text').select(); toast('حدّد النص وانسخه يدويًا'); }
  });
}
/* نافذة حساب سجل واحد: معلم مادة / طالب / ولي أمر */
function openAccountModal(kind, record, opts) {
  opts = opts || {};
  const cfgKind = ACCOUNT_KINDS[kind];
  const linked = record.profile_id ? profileById(record.profile_id) : null;
  const title = kind === 'teacher'
    ? `حساب معلم المادة — ${record.full_name}`
    : `حساب ${cfgKind.label} — ${record.full_name}`;
  openFormModal({
    title,
    submitLabel: 'ربط الحساب الآن',
    fields: [
      { name: 'email', label: 'البريد الإلكتروني للحساب', type: 'email', required: true,
        value: (linked && linked.email) || record.email || '',
        hint: state.accountsEmailReady
          ? 'إن كان الحساب مسجلًا في مَدار بهذا الإيميل سيُربط فورًا ويُعيَّن دوره. وإن لم يكن، ستظهر دعوة جاهزة للإرسال.'
          : 'شغّل supabase/accounts.sql أولًا لتفعيل البحث بالإيميل، أو اربط الحساب من قائمة «كل الحسابات» بالأسفل.' },
    ],
    extraHTML: record.profile_id ? `
      <div class="panel" style="margin:0 0 1rem">
        <b>الحساب مربوط حاليًا</b>
        <p class="muted" style="margin:.35rem 0 0">${linked
          ? `${esc(linked.full_name || '')}${linked.email ? ' — <span dir="ltr">' + esc(linked.email) + '</span>' : ''} — الدور: ${esc(ROLE_LABEL[linked.role] || linked.role)}`
          : 'مربوط بحساب دخول.'}</p>
        <button type="button" class="btn btn-outline btn-sm mt" id="unlink-account">فك ربط الحساب</button>
      </div>` : '',
    onOpen: () => {
      const un = $('#unlink-account');
      if (un) un.addEventListener('click', () => {
        confirmModal('فك ربط الحساب',
          `سيُفك ربط حساب «${record.full_name}» بسجله ولن يرى بياناته عند الدخول حتى يُربط مجددًا.`,
          'فك الربط', async () => {
            await updateRow(cfgKind.table, record.id, { profile_id: null });
            if (linked && linked.role === cfgKind.role && cfgKind.role !== 'student') {
              await updateRow('profiles', linked.id, { role: 'student' });
            }
            toastOk('تم فك ربط الحساب');
            await refreshAdmin();
          });
      });
    },
    onSubmit: async (v) => {
      const email = v.email.trim().toLowerCase();
      const profile = await findProfileByEmail(email);
      if (!profile) {
        const saved = await savePendingEmail(kind, record, email);
        if (saved) { await refreshAdmin(); }
        inviteModal(kind, record, email, saved);
        return false;
      }
      await linkAccountToRecord(profile, kind, record, opts);
      toastOk(`تم ربط حساب ${record.full_name} وتعيينه ${cfgKind.label} `);
      await refreshAdmin();
    },
  });
}
/* تغيير دور حساب مسجل وربطه بسجل من القائمة */
function openProfileRoleModal(profile) {
  const linked = linkedRecordOf(profile.id);
  /* حساب جديد غير مربوط: نفتح على النوع الذي طلبه عند إنشاء حسابه
     (معلم جديد/طالب/ولي أمر) ليكون الاعتماد والربط بضغطة واحدة. */
  const initialRole = !linked && profile.requested_role === 'admin'
    ? 'admin'
    : !linked && ACCOUNT_KINDS[profile.requested_role]
      ? profile.requested_role : profile.role;
  const recordOptions = (kind) => ACCOUNT_KINDS[kind].list().map((r) => ({
    value: r.id,
    label: `${r.full_name}${kind === 'teacher' ? ' — ' + subjectName(r.subject_id)
      : kind === 'student' ? ' — ' + (r.grade_label || '') : ''}` +
      (r.profile_id && String(r.profile_id) !== String(profile.id) ? ' (مربوط بحساب آخر)' : ''),
  }));
  openFormModal({
    title: `الدور والربط — ${profile.full_name || profile.email || 'حساب'}`,
    submitLabel: 'حفظ الدور والربط',
    fields: [
      { name: 'role', label: 'الدور', type: 'select', required: true, value: initialRole,
        options: Object.keys(ROLE_LABEL).map((k) => ({ value: k, label: ROLE_LABEL[k] })),
        hint: requestedTypeLabel(profile)
          ? `طلب عند إنشاء الحساب: ${requestedTypeLabel(profile)} — الاعتماد والربط بيدك، ولا صلاحيات قبل ذلك.`
          : '' },
      { name: 'record_id', label: 'السجل المرتبط (للمعلم/الطالب/ولي الأمر)', type: 'select',
        value: linked ? linked.record.id : '',
        options: [{ value: '', label: '— بلا ربط —' }],
        hint: 'اختر الدور أولًا ثم السجل. مدير مَدار لا يحتاج ربطًا بسجل.' },
    ],
    onOpen: (form) => {
      const roleSel = form.elements.role, recSel = form.elements.record_id;
      const sync = () => {
        const kind = roleSel.value;
        if (!ACCOUNT_KINDS[kind]) {
          recSel.innerHTML = '<option value="">— بلا ربط —</option>';
          recSel.disabled = true;
          return;
        }
        recSel.disabled = false;
        const prev = recSel.value;
        recSel.innerHTML = '<option value="">— بلا ربط —</option>' + recordOptions(kind)
          .map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
        if (prev) recSel.value = prev;
        else if (linked && linked.kind === kind) recSel.value = linked.record.id;
      };
      roleSel.addEventListener('change', sync);
      sync();
    },
    onSubmit: async (v) => {
      if (String(profile.id) === String(state.profile.id) && v.role !== 'admin') {
        toastErr('لا يمكنك إزالة دور المدير عن حسابك أنت.');
        return false;
      }
      if (ACCOUNT_KINDS[v.role] && v.record_id) {
        const record = ACCOUNT_KINDS[v.role].list()
          .find((r) => String(r.id) === String(v.record_id));
        if (linked && !(linked.kind === v.role && String(linked.record.id) === String(v.record_id))) {
          await updateRow(ACCOUNT_KINDS[linked.kind].table, linked.record.id, { profile_id: null });
        }
        await linkAccountToRecord(profile, v.role, record, {});
      } else {
        if (linked) {
          await updateRow(ACCOUNT_KINDS[linked.kind].table, linked.record.id, { profile_id: null });
        }
        await updateRow('profiles', profile.id, { role: v.role });
      }
      toastOk('تم حفظ الدور والربط ');
      await refreshAdmin();
    },
  });
}

function adminAccounts(root) {
  const search = (state.accountSearch || '').trim().toLowerCase();
  const matchSearch = (parts) => !search ||
    parts.filter(Boolean).join(' ').toLowerCase().includes(search);
  /* مواد مَدار مجمعة بالاسم (المادة الواحدة قد تكون للمرحلتين) */
  const subjectGroups = new Map();
  publicSubjects().forEach((x) => subjectGroups.set(x.name, x));
  state.subjects.forEach((x) => {
    const display = subjectDisplayName(x.name_ar);
    if (!subjectGroups.has(display)) subjectGroups.set(display, { name: display, byStage: {} });
  });
  const teachersOfSubject = (display) => {
    const ids = state.subjects
      .filter((x) => subjectDisplayName(x.name_ar) === display).map((x) => String(x.id));
    return state.teachers.filter((t) => ids.includes(String(t.subject_id)));
  };
  const firstSubjectId = (display) => {
    const row = state.subjects.find((x) => subjectDisplayName(x.name_ar) === display);
    return row ? row.id : '';
  };
  const studentsLinked = state.students.filter((s) => s.profile_id).length;
  const teachersLinked = state.teachers.filter((t) => t.profile_id).length;

  root.innerHTML = `
    ${viewHead('الحسابات', 'حساب أدمن/معلم لكل مادة، وحساب لكل طالب وولي أمر — الربط من هنا بضغطة واحدة.')}
    ${state.accountsEmailReady ? '' : `
    <div class="setup-notice" role="alert">
      <strong>خطوة تفعيل واحدة:</strong> شغّل ملف <code>supabase/accounts.sql</code> في
      Supabase SQL Editor لتظهر إيميلات الحسابات هنا ويعمل الربط بالإيميل.
      حتى ذلك الحين يمكنك الربط من قائمة «كل الحسابات المسجلة» بالاسم والدور.
    </div>`}
    <div class="panel">
      <h3>كيف يعمل إنشاء الحسابات؟</h3>
      <p class="muted" style="margin:0">لأسباب أمنية لا يستطيع الأدمن إنشاء كلمة مرور لشخص آخر من متصفحه.
      التدفق: المعلم أو الطالب ينشئ حسابه بنفسه من «إنشاء حساب» في الصفحة الرئيسية بإيميله
      ويختار نوع حسابه (طالب / معلم جديد ومادته / ولي أمر)، فيظهر طلبه هنا في «كل الحسابات المسجلة»،
      ثم تعتمده أنت وتربطه — فيُعيَّن دوره تلقائيًا وتفتح له بوابته، وللمعلم إدارة قسم مادته فقط.
      اختيار «معلم جديد» وحده لا يمنح أي صلاحيات قبل اعتمادك وربطك.
      زر «حساب…» بجانب كل اسم يربط فورًا إن وُجد الحساب، أو يجهّز دعوة واتساب جاهزة إن لم يوجد.</p>
      <div class="stats" style="margin-top:1rem">
        <div class="stat green"><div class="num">${teachersLinked}/${state.teachers.length}</div><div class="lbl">معلم له حساب مربوط</div></div>
        <div class="stat navy"><div class="num">${studentsLinked}/${state.students.length}</div><div class="lbl">طالب له حساب مربوط</div></div>
        <div class="stat"><div class="num">${state.profiles.length}</div><div class="lbl">حساب مسجل في مَدار</div></div>
      </div>
      <div class="toolbar" style="margin:1rem 0 0"><div class="field">
        <label>بحث بالاسم أو الإيميل</label>
        <input id="account-search" type="search" value="${esc(state.accountSearch)}"
          placeholder="اكتب اسم معلم أو طالب أو إيميل…"></div></div>
    </div>

    <div class="panel">
      <h3>أدمن / معلم كل مادة</h3>
      <p class="muted">معلم المادة هو أدمن قسمها: طلبات تسجيلها وملفاتها ومجموعاتها وإعلاناتها — ولا يرى أقسام غيره.</p>
      <div class="list">${[...subjectGroups.keys()].map((display) => {
        const teachers = teachersOfSubject(display)
          .filter((t) => matchSearch([t.full_name, t.email, display]));
        if (search && !teachers.length && !matchSearch([display])) return '';
        return `<div class="item-card"><div class="item-main">
          <div class="item-title">${SUBJECT_ICON[display] ? icon(SUBJECT_ICON[display], 'ico-sm') : ''}${esc(display)}</div>
          <div class="item-meta">${teachers.length
            ? teachers.map((t) => `<span><b>${esc(t.full_name)}</b></span>${accountChipHTML(t)}`).join('')
            : '<span>لا معلم مسجل لهذه المادة بعد</span>'}</div>
        </div><div class="item-actions">
          ${teachers.map((t) => `<button class="btn ${t.profile_id ? 'btn-outline' : 'btn-gold'} btn-sm"
            data-teacher-account="${esc(t.id)}">حساب ${esc(t.full_name)}</button>`).join('')}
          <button class="btn btn-ghost btn-sm" data-add-subject-teacher="${esc(display)}">+ معلم للمادة</button>
        </div></div>`;
      }).join('')}</div>
    </div>

    <div class="panel">
      <h3>حسابات الطلاب</h3>
      <p class="muted">حساب الطالب يفتح له بوابته: مجموعاته وحضوره واشتراكاته ودروسه هو فقط.</p>
      ${state.students.length ? `<div class="list">${state.students
        .filter((s) => matchSearch([s.full_name, s.email, s.code]))
        .map((s) => `<div class="item-card"><div class="item-main">
          <div class="item-title">${esc(s.full_name)}</div>
          <div class="item-meta">
            ${s.code ? `<span class="chip gold">كود: ${esc(s.code)}</span>` : ''}
            <span>${esc(s.grade_label || '')}</span>${accountChipHTML(s)}
          </div></div>
          <div class="item-actions"><button class="btn ${s.profile_id ? 'btn-outline' : 'btn-gold'} btn-sm"
            data-student-account="${esc(s.id)}">حساب الطالب</button></div>
        </div>`).join('') || '<p class="muted">لا نتائج مطابقة للبحث.</p>'}</div>`
      : '<p class="muted">لا طلاب مسجلون بعد — اقبل طلب تسجيل أو أضف طالبًا، ثم اربط حسابه من هنا.</p>'}
    </div>

    <div class="panel">
      <h3>كل الحسابات المسجلة</h3>
      <p class="muted">كل من أنشأ حسابًا في مَدار. عيّن الدور واربطه بسجله، أو فكّ الربط.</p>
      ${state.profiles.length ? `<div class="list">${state.profiles
        .filter((pr) => matchSearch([pr.full_name, pr.email, pr.phone, requestedTypeLabel(pr)]))
        .map((pr) => {
          const linked = linkedRecordOf(pr.id);
          return `<div class="item-card"><div class="item-main">
            <div class="item-title">${esc(pr.full_name || 'بدون اسم')}
              <span class="chip ${pr.role === 'admin' ? 'green' : 'gold'}">${esc(ROLE_LABEL[pr.role] || pr.role)}</span>
              ${requestedTypeLabel(pr) ? `<span class="chip warn">طلب حساب: ${esc(requestedTypeLabel(pr))}${linked ? '' : ' — بانتظار الاعتماد والربط'}</span>` : ''}
              ${String(pr.id) === String(state.profile.id) ? '<span class="chip warn">حسابك أنت</span>' : ''}</div>
            <div class="item-meta">
              ${pr.email ? `<span dir="ltr">${esc(pr.email)}</span>` : '<span>الإيميل يظهر بعد تشغيل accounts.sql</span>'}
              ${pr.phone ? `<span dir="ltr">${esc(pr.phone)}</span>` : ''}
              <span>${linked
                ? `مربوط بـ${ACCOUNT_KINDS[linked.kind].label}: ${esc(linked.record.full_name)}` +
                  (linked.kind === 'teacher' ? ` (${esc(subjectName(linked.record.subject_id))})` : '')
                : 'غير مربوط بسجل بعد'}</span>
            </div></div>
            <div class="item-actions">
              <button class="btn btn-gold btn-sm" data-profile-role="${esc(pr.id)}">الدور والربط</button>
            </div></div>`;
        }).join('') || '<p class="muted">لا نتائج مطابقة للبحث.</p>'}</div>`
      : '<p class="muted">لا حسابات مسجلة بعد.</p>'}
    </div>`;

  const searchInput = $('#account-search');
  searchInput.addEventListener('input', (e) => {
    state.accountSearch = e.target.value;
    const pos = e.target.selectionStart;
    adminAccounts(root);
    const again = $('#account-search');
    again.focus();
    try { again.setSelectionRange(pos, pos); } catch (err) { /* بحث عربي */ }
  });
  $$('[data-teacher-account]').forEach((b) => b.addEventListener('click', () => {
    const t = state.teachers.find((x) => String(x.id) === b.dataset.teacherAccount);
    if (t) openAccountModal('teacher', t, { subjectId: t.subject_id });
  }));
  $$('[data-add-subject-teacher]').forEach((b) => b.addEventListener('click', () =>
    teacherForm(null, firstSubjectId(b.dataset.addSubjectTeacher))));
  $$('[data-student-account]').forEach((b) => b.addEventListener('click', () => {
    const s = state.students.find((x) => String(x.id) === b.dataset.studentAccount);
    if (s) openAccountModal('student', s, {});
  }));
  $$('[data-profile-role]').forEach((b) => b.addEventListener('click', () => {
    const pr = profileById(b.dataset.profileRole);
    if (pr) openProfileRoleModal(pr);
  }));
}

/* ============================================================
   بوابة المعلم
   ============================================================ */
async function myTeacherRecord() {
  return state.teachers.find((t) => t.profile_id === state.profile.id) || null;
}

async function renderTeacherView(root) {
  const teacher = await myTeacherRecord();
  if (!teacher) {
    root.innerHTML = `${viewHead('بوابة المعلم')}
      ${emptyState('حسابك غير مرتبط بسجل معلم بعد',
        'تواصل مع مدير مَدار ليربط حسابك بسجل المعلم الخاص بك ومادتك ومجموعاتك.')}`;
    return;
  }
  const myGroups = state.groups.filter((g) => g.teacher_id === teacher.id);
  const v = state.view;
  if (v === 'finance') return financeView(root, myGroups, false);
  if (v === 'platform-subs') return window.MadarPlatformSubs.renderTeacher(root);
  if (v === 'library') return window.MadarPlatformSubs.renderLibrary(root);
  if (v === 'attendance') return attendanceView(root, myGroups);
  if (v === 'content') return contentView(root, myGroups, false);
  if (v === 'groups') {
    const enrollments = myGroups.length
      ? await q('group_students', (x) => x.in('group_id', myGroups.map((g) => g.id)))
      : [];
    root.innerHTML = `
      ${viewHead('مجموعاتي والمواعيد', `مادة ${subjectName(teacher.subject_id)} — أضف مجموعاتك بمواعيدها وعدّلها؛ تظهر لطلابك وأولياء أمورهم.`,
        '<button class="btn btn-gold" id="t-add-group">+ مجموعة جديدة</button>')}
      ${myGroups.length ? `<div class="list">${myGroups.map((g) => `
        <div class="item-card" data-search-card="group:${esc(g.id)}"><div class="item-main">
          <div class="item-title">${esc(g.name)}</div>
          <div class="item-meta">
            <span class="chip gold">${esc(subjectName(g.subject_id))}</span>
            ${g.grade_label ? `<span>${esc(g.grade_label)}</span>` : ''}
            ${g.schedule_text ? `<span>${esc(g.schedule_text)}</span>` : ''}
            <span class="chip green">${enrollments.filter((e) => e.group_id === g.id).length} طالب</span>
            <span class="chip ${g.monthly_fee != null ? 'gold' : 'warn'}">${esc(groupFeeLabel(g))}</span>
          </div></div>
          <div class="item-actions">
            <button class="btn btn-green btn-sm" data-att-group="${esc(g.id)}">تسجيل الحضور</button>
            <button class="btn btn-gold btn-sm" data-finance-group="${esc(g.id)}">اشتراكات المجموعة</button>
            <button class="btn btn-outline btn-sm" data-content-group="${esc(g.id)}">+ درس / واجب</button>
            <button class="btn btn-ghost btn-sm" data-edit-my-group="${esc(g.id)}">تعديل المواعيد</button>
            <button class="btn btn-ghost btn-sm" data-del-my-group="${esc(g.id)}" style="color:var(--danger)">حذف</button>
          </div></div>`).join('')}</div>`
      : emptyState('لا توجد مجموعات بعد', 'أنشئ أول مجموعة في مادتك بمواعيدها من الزر التالي، أو ستظهر هنا فور إسنادها إليك من إدارة مَدار.',
          '<button class="btn btn-gold" id="t-add-group-empty">+ مجموعة جديدة</button>')}`;
    const tag = $('#t-add-group'); if (tag) tag.addEventListener('click', () => teacherGroupForm(teacher));
    const tage = $('#t-add-group-empty'); if (tage) tage.addEventListener('click', () => teacherGroupForm(teacher));
    $$('[data-edit-my-group]').forEach((b) => b.addEventListener('click', () =>
      teacherGroupForm(teacher, myGroups.find((x) => String(x.id) === b.dataset.editMyGroup))));
    $$('[data-del-my-group]').forEach((b) => b.addEventListener('click', () => {
      const g = myGroups.find((x) => String(x.id) === b.dataset.delMyGroup);
      confirmModal('حذف المجموعة', `سيتم حذف مجموعة «${g.name}» ومواعيدها.`, 'حذف المجموعة', async () => {
        await deleteRow('groups', g.id);
        toastOk('تم حذف المجموعة');
        state.groups = await q('groups', (x) => x.order('name'));
        renderView();
      });
    }));
    $$('[data-att-group]').forEach((b) => b.addEventListener('click', () => {
      state.attendanceGroupId = b.dataset.attGroup;
      state.attendanceSessionId = '';
      go('attendance');
    }));
    $$('[data-content-group]').forEach((b) => b.addEventListener('click', () => {
      state.contentTab = 'lessons';
      go('content');
    }));
    $$('[data-finance-group]').forEach((b) => b.addEventListener('click', () =>
      openGroupFinance(b.dataset.financeGroup)));
    return;
  }
  /* لوحة المعلم */
  const myPendingRequests = await fetchPendingRequests().catch(() => []);
  const todaySessions = myGroups.length
    ? await q('sessions', (x) => x.eq('session_date', todayISO())
        .in('group_id', myGroups.map((g) => g.id)))
    : [];
  const mySubs = myGroups.length
    ? await q('subscriptions', (x) => x.in('group_id', myGroups.map((g) => g.id))).catch(() => [])
    : [];
  const myFin = financeSummary(mySubs);
  root.innerHTML = `
    ${viewHead(`أهلًا، ${teacher.full_name}`, `معلم ${subjectName(teacher.subject_id)} — ${branchName(subjectBranchId(teacher.subject_id))}`)}
    <div id="ps-teacher-card"></div>
    <div class="stats">
      <div class="stat navy"><div class="num">${myGroups.length}</div><div class="lbl">مجموعاتي</div></div>
      <div class="stat green"><div class="num">${todaySessions.length}</div><div class="lbl">حصص اليوم</div></div>
      <div class="stat danger"><div class="num">${myPendingRequests.length}</div><div class="lbl">طلب تسجيل جديد في مادتك</div></div>
      <div class="stat ${myFin.rest > 0 ? 'danger' : 'green'}"><div class="num">${fmtMoney(myFin.rest)}</div><div class="lbl">متبقي اشتراكات مجموعاتي</div></div>
      <div class="stat ${myFin.overdue.length ? 'danger' : 'green'}"><div class="num">${myFin.overdue.length}</div><div class="lbl">اشتراك متأخر (${fmtMoney(myFin.overdueSum)})</div></div>
    </div>
    ${myPendingRequests.length ? `<div class="req-alert" role="alert">
      <span>عندك <b>${myPendingRequests.length} طلب تسجيل جديد</b> في مادة ${esc(subjectName(teacher.subject_id))} — أحدثها: ${esc(myPendingRequests[0].student_name)}.</span></div>
    <div class="panel"><h3>أحدث طلبات تسجيل مادتك</h3>
      <div class="list">${myPendingRequests.slice(0, 5).map((r) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(r.student_name)}</div>
          <div class="item-meta"><span>ولي الأمر: ${esc(r.parent_name || '—')}</span>
          <span>${esc(r.stage_label || '')}</span><span>${esc(r.grade_label || '')}</span>
          ${r.phone ? `<span dir="ltr">${esc(r.phone)}</span>` : ''}</div></div>
        </div>`).join('')}</div>
      <p class="muted">القبول والرفض من «لوحة تحكم المعلم» في صفحة المادة، وتظهر الطلبات أيضًا في لوحة الإدارة الرئيسية.</p>
    </div>` : ''}
    <div class="quick-actions">
      <button class="btn btn-gold btn-lg" id="t-upload">رفع مواد / شروحات</button>
      <button class="btn btn-outline btn-lg" id="t-panel">لوحة تحكم مادتي</button>
      <button class="btn btn-green btn-lg" id="t-attendance">تسجيل حضور اليوم</button>
      <button class="btn btn-gold btn-lg" id="t-finance">اشتراكات مجموعاتي والمتأخرات</button>
      <button class="btn btn-gold btn-lg" id="t-lesson">+ درس جديد</button>
      <button class="btn btn-lg" id="t-assignment">+ واجب جديد</button>
      <button class="btn btn-wa btn-lg" id="t-report">تقرير واتساب لولي أمر</button>
    </div>
    <div class="panel"><h3>مجموعاتي</h3>
      ${myGroups.length ? `<div class="list">${myGroups.map((g) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(g.name)}</div>
          <div class="item-meta">${g.schedule_text ? `<span>${esc(g.schedule_text)}</span>` : ''}
          ${g.grade_label ? `<span>${esc(g.grade_label)}</span>` : ''}
          <span class="chip ${g.monthly_fee != null ? 'gold' : 'warn'}">${esc(groupFeeLabel(g))}</span></div></div>
          <div class="item-actions">
            <button class="btn btn-green btn-sm" data-att-group="${esc(g.id)}">تسجيل الحضور</button>
            <button class="btn btn-gold btn-sm" data-finance-group="${esc(g.id)}">اشتراكات المجموعة</button>
          </div></div>`).join('')}</div>`
      : '<p class="muted">لا توجد مجموعات مسندة إليك بعد.</p>'}
    </div>`;
  const openMySubject = (btnId) => {
    const name = subjectName(teacher.subject_id);
    const subjectBtn = document.querySelector(`[data-register-subject="${name}"]`);
    if (!subjectBtn) { toastErr('افتح صفحة مادتك من «مواد مَدار» أولًا.'); return; }
    subjectBtn.click();
    setTimeout(() => {
      const b = document.getElementById(btnId);
      if (b) b.click();
    }, 350);
  };
  if (window.MadarPlatformSubs) window.MadarPlatformSubs.mountTeacherCard($('#ps-teacher-card'));
  $('#t-upload').addEventListener('click', () => openMySubject('sp-upload-btn'));
  $('#t-panel').addEventListener('click', () => openMySubject('sp-teacher-btn'));
  $('#t-attendance').addEventListener('click', () => go('attendance'));
  $('#t-finance').addEventListener('click', () => { state.financeTab = 'groups'; go('finance'); });
  $$('[data-finance-group]').forEach((b) => b.addEventListener('click', () =>
    openGroupFinance(b.dataset.financeGroup)));
  $('#t-lesson').addEventListener('click', () => {
    if (!myGroups.length) { toastErr('لا توجد مجموعات مسندة إليك بعد.'); return; }
    contentForm('lessons', myGroups);
  });
  $('#t-assignment').addEventListener('click', () => {
    if (!myGroups.length) { toastErr('لا توجد مجموعات مسندة إليك بعد.'); return; }
    contentForm('assignments', myGroups);
  });
  $('#t-report').addEventListener('click', async () => {
    if (!myGroups.length) { toastErr('لا توجد مجموعات مسندة إليك بعد.'); return; }
    const enrollments = await q('group_students',
      (x) => x.in('group_id', myGroups.map((g) => g.id)));
    const ids = Array.from(new Set(enrollments.map((e) => e.student_id)));
    const myStudents = state.students.filter((s) => ids.includes(s.id));
    if (!myStudents.length) { toastErr('لا يوجد طلاب في مجموعاتك بعد.'); return; }
    openFormModal({
      title: 'تقرير واتساب لولي أمر', submitLabel: 'تجهيز التقرير',
      fields: [{ name: 'student_id', label: 'اختر الطالب', type: 'select', required: true,
        options: myStudents.map((s) => ({ value: s.id, label: `${s.full_name} — ${s.grade_label || ''}` })) }],
      onSubmit: async (values) => {
        const st = myStudents.find((s) => String(s.id) === String(values.student_id));
        closeModal();
        if (st) await reportForStudent(st);
        return false;
      },
    });
  });
  $$('[data-att-group]').forEach((b) => b.addEventListener('click', () => {
    state.attendanceGroupId = b.dataset.attGroup;
    state.attendanceSessionId = '';
    go('attendance');
  }));
}

/* ============================================================
   بوابة الطالب
   ============================================================ */
async function myStudentRecord() {
  const rows = await q('students', (x) => x.eq('profile_id', state.profile.id).limit(1));
  return rows[0] || null;
}

async function studentGroups(studentId) {
  const enrollments = await q('group_students', (x) => x.eq('student_id', studentId));
  if (!enrollments.length) return [];
  const groups = await q('groups', (x) => x.in('id', enrollments.map((e) => e.group_id)));
  groups.forEach((g) => {
    if (!state.groups.some((x) => x.id === g.id)) state.groups.push(g);
  });
  return groups;
}

async function renderStudentView(root) {
  const student = await myStudentRecord();
  if (!student) {
    root.innerHTML = `${viewHead('بوابة الطالب')}
      ${emptyState('حسابك غير مرتبط بسجل طالب بعد',
        'تواصل مع إدارة مَدار لربط حسابك ببياناتك ومجموعاتك.')}`;
    return;
  }
  const groups = await studentGroups(student.id);
  const v = state.view;

  if (v === 'announcements') return announcementsView(root, false);
  if (v === 'library') return window.MadarPlatformSubs.renderLibrary(root);
  if (v === 'my-platform') return window.MadarPlatformSubs.renderMySubs(root);

  if (v === 'my-groups' || v === 'dashboard') {
    let nextNote = '';
    if (v === 'dashboard') {
      const subs = await q('subscriptions', (x) => x.eq('student_id', student.id)
        .order('id', { ascending: false }).limit(1));
      if (subs.length) {
        const rest = Number(subs[0].amount || 0) - Number(subs[0].paid_amount || 0);
        nextNote = `<div class="panel"><h3>آخر اشتراك — ${esc(subs[0].month_label)}${subs[0].group_id ? ' — مجموعة ' + esc(groupName(subs[0].group_id)) : ''}</h3>
          <p>المستحق <b class="money">${fmtMoney(subs[0].amount)}</b>،
          المدفوع <b class="money">${fmtMoney(subs[0].paid_amount)}</b>
          ${rest > 0 ? `، والمتبقي <b class="money">${fmtMoney(rest)}</b>${subs[0].due_date ? ' — الاستحقاق ' + esc(fmtDate(subs[0].due_date)) : ''} (${esc(subStatusInfo(subs[0]).label)}).` : ' — خالص بالكامل '}</p></div>`;
      }
    }
    root.innerHTML = `
      ${viewHead(v === 'dashboard' ? `أهلًا، ${student.full_name}` : 'مجموعاتي',
        `${student.grade_label || ''}${student.stage_label ? ' — ' + student.stage_label : ''}${student.branch_id ? ' | ' + branchName(student.branch_id) : ''}`)}
      ${v === 'dashboard' ? `<div class="quick-actions">
        <button class="btn btn-green btn-lg" data-go="my-attendance">حضوري</button>
        <button class="btn btn-gold btn-lg" data-go="my-content">الدروس والواجبات</button>
        <button class="btn btn-lg" data-go="my-subscriptions">اشتراكات مجموعاتي</button>
        <button class="btn btn-gold btn-lg" data-go="library">مكتبة مَدار</button>
        <button class="btn btn-outline btn-lg" data-go="my-platform">اشتراك المكتبة</button>
        <button class="btn btn-outline btn-lg" data-go="announcements">الإعلانات</button>
      </div>` : ''}
      ${groups.length ? `<div class="list">${groups.map((g) => `
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(g.name)}</div>
          <div class="item-meta">
            <span class="chip gold">${esc(subjectName(g.subject_id))}</span>
            <span>${esc(branchName(g.branch_id))}</span>
            ${g.schedule_text ? `<span>${esc(g.schedule_text)}</span>` : ''}
          </div></div></div>`).join('')}</div>`
      : emptyState('غير مسجل في مجموعات بعد', 'ستظهر مجموعاتك هنا فور تسجيلك فيها من إدارة مَدار.')}
      ${nextNote}`;
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
    return;
  }

  if (v === 'my-attendance') {
    const att = await q('attendance', (x) => x.eq('student_id', student.id));
    const sessions = att.length
      ? await q('sessions', (x) => x.in('id', att.map((a) => a.session_id))
          .order('session_date', { ascending: false }))
      : [];
    const counts = {};
    att.forEach((a) => { counts[a.status] = (counts[a.status] || 0) + 1; });
    root.innerHTML = `
      ${viewHead('حضوري', 'سجل حضورك في حصص مجموعاتك.')}
      <div class="stats">${Object.keys(ATT_LABEL).map((k) =>
        `<div class="stat ${k === 'absent' ? 'danger' : k === 'present' ? 'green' : ''}">
          <div class="num">${counts[k] || 0}</div><div class="lbl">${ATT_LABEL[k]}</div></div>`).join('')}
      </div>
      ${sessions.length ? `<div class="list">${sessions.map((s) => {
        const a = att.find((x) => x.session_id === s.id);
        return `<div class="item-card"><div class="item-main">
          <div class="item-title">${esc(groupName(s.group_id))}${s.title ? ' — ' + esc(s.title) : ''}</div>
          <div class="item-meta"><span>${esc(fmtDate(s.session_date))}</span>
          ${a && a.note ? `<span>${esc(a.note)}</span>` : ''}</div></div>
          <span class="chip ${a && a.status === 'present' ? 'green' : a && a.status === 'absent' ? 'danger' : 'warn'}">
            ${esc(a ? ATT_LABEL[a.status] || a.status : '—')}</span></div>`;
      }).join('')}</div>`
      : emptyState('لا يوجد سجل حضور بعد', 'سيظهر حضورك هنا بعد تسجيله في أول حصة.')}`;
    return;
  }

  if (v === 'my-subscriptions') {
    const subs = await q('subscriptions', (x) => x.eq('student_id', student.id)
      .order('id', { ascending: false }));
    root.innerHTML = `
      ${viewHead('اشتراكاتي', 'حالة اشتراكاتك الشهرية والمدفوع منها.')}
      ${subs.length ? financeStatsHTML(financeSummary(subs), `(${subs.length} اشتراك)`) +
        `<div class="list">${subs.map((s) => {
        const rest = subRest(s);
        const info = subStatusInfo(s);
        return `<div class="item-card"><div class="item-main">
          <div class="item-title">${esc(s.month_label)}${s.group_id ? ' — مجموعة ' + esc(groupName(s.group_id)) : ''}</div>
          <div class="item-meta">
            <span class="chip ${info.cls}">${esc(info.label)}</span>
            <span>المستحق: <b class="money">${fmtMoney(s.amount)}</b></span>
            <span>المدفوع: <b class="money">${fmtMoney(s.paid_amount)}</b></span>
            ${rest > 0 ? `<span>المتبقي: <b class="money">${fmtMoney(rest)}</b></span>` : ''}
            ${s.due_date ? `<span>الاستحقاق: ${esc(fmtDate(s.due_date))}</span>` : ''}
          </div></div></div>`;
      }).join('')}</div>`
      : emptyState('لا توجد اشتراكات مسجلة بعد', 'ستظهر اشتراكاتك هنا فور إنشائها من إدارة مَدار أو معلم مجموعتك.')}`;
    return;
  }

  if (v === 'my-content') {
    return studentContent(root, groups);
  }
  state.view = 'dashboard';
  return renderStudentView(root);
}

async function studentContent(root, groups) {
  const groupIds = groups.map((g) => g.id);
  const [lessons, assignments, exams] = groupIds.length ? await Promise.all([
    q('lessons', (x) => x.in('group_id', groupIds).order('lesson_date', { ascending: false }).limit(30)),
    q('assignments', (x) => x.in('group_id', groupIds).order('due_date', { ascending: false }).limit(30)),
    q('exams', (x) => x.in('group_id', groupIds).order('exam_date', { ascending: false }).limit(30)),
  ]) : [[], [], []];
  const section = (title, items, dateField, dateLabel) => `
    <div class="panel"><h3>${esc(title)}</h3>
    ${items.length ? `<div class="list">${items.map((it) => `
      <div class="item-card"><div class="item-main">
        <div class="item-title">${esc(it.title)}</div>
        <div class="item-meta"><span class="chip gold">${esc(groupName(it.group_id))}</span>
        <span>${esc(dateLabel)}: ${esc(fmtDate(it[dateField]))}</span>
        ${it.max_score != null ? `<span>الدرجة الكلية: ${esc(it.max_score)}</span>` : ''}</div>
        ${it.body ? `<p class="small" style="margin:.45rem 0 0">${esc(it.body)}</p>` : ''}
      </div></div>`).join('')}</div>`
    : '<p class="muted">لا يوجد شيء هنا بعد.</p>'}</div>`;
  root.innerHTML = `
    ${viewHead('الدروس والواجبات والامتحانات', 'كل ما يخص مجموعاتك في مكان واحد.')}
    ${section('الامتحانات القادمة والسابقة', exams, 'exam_date', 'تاريخ الامتحان')}
    ${section('الواجبات', assignments, 'due_date', 'موعد التسليم')}
    ${section('الدروس', lessons, 'lesson_date', 'تاريخ الدرس')}`;
}

/* ============================================================
   بوابة ولي الأمر
   ============================================================ */
async function myParentRecord() {
  const rows = await q('parents', (x) => x.eq('profile_id', state.profile.id).limit(1));
  return rows[0] || null;
}

async function renderParentView(root) {
  const parent = await myParentRecord();
  if (!parent) {
    root.innerHTML = `${viewHead('بوابة ولي الأمر')}
      ${emptyState('حسابك غير مرتبط بسجل ولي أمر بعد',
        'تواصل مع إدارة مَدار لربط حسابك ببيانات أبنائك.')}`;
    return;
  }
  const links = await q('student_parents', (x) => x.eq('parent_id', parent.id));
  const childIds = links.map((l) => l.student_id);
  const children = childIds.length
    ? await q('students', (x) => x.in('id', childIds).order('full_name')) : [];
  children.forEach((c) => {
    if (!state.students.some((s) => s.id === c.id)) state.students.push(c);
  });
  const v = state.view;

  if (v === 'announcements') return announcementsView(root, false);
  if (v === 'library') return window.MadarPlatformSubs.renderLibrary(root);
  if (v === 'my-platform') return window.MadarPlatformSubs.renderMySubs(root);

  if (v === 'notifications') {
    const notifs = await q('notifications', (x) => x.eq('parent_id', parent.id)
      .order('id', { ascending: false }).limit(50));
    root.innerHTML = `
      ${viewHead('الإشعارات', 'إشعارات الغياب والتنبيهات الخاصة بأبنائك.',
        notifs.some((n) => !n.is_read)
          ? '<button class="btn btn-gold" id="read-all">تعليم الكل كمقروء</button>' : '')}
      ${notifs.length ? `<div class="list">${notifs.map((n) => `
        <div class="item-card ${n.is_read ? '' : 'notif-unread'}"><div class="item-main">
          <div class="item-title">${esc(n.title)} ${n.is_read ? '' : '<span class="chip gold">جديد</span>'}</div>
          ${n.body ? `<p class="small" style="margin:.35rem 0 0">${esc(n.body)}</p>` : ''}
        </div>
        ${n.is_read ? '' : `<div class="item-actions">
          <button class="btn btn-outline btn-sm" data-read-notif="${esc(n.id)}">تعليم كمقروء</button></div>`}
        </div>`).join('')}</div>`
      : emptyState('لا توجد إشعارات بعد', 'ستصلك هنا إشعارات غياب أبنائك وتنبيهات مَدار.')}`;
    $$('[data-read-notif]').forEach((b) => b.addEventListener('click', async () => {
      await updateRow('notifications', b.dataset.readNotif, { is_read: true });
      renderView();
    }));
    const readAll = $('#read-all');
    if (readAll) readAll.addEventListener('click', async () => {
      const { error } = await sb.from('notifications').update({ is_read: true })
        .eq('parent_id', parent.id).eq('is_read', false);
      if (error) { toastErr('تعذّر تحديث الإشعارات', error); return; }
      toastOk('تم تعليم كل الإشعارات كمقروءة');
      renderView();
    });
    return;
  }

  /* لوحة ولي الأمر + أبنائي */
  const notifs = await q('notifications', (x) => x.eq('parent_id', parent.id).eq('is_read', false));
  let childrenHTML = '';
  if (children.length) {
    const cards = [];
    for (const child of children) {
      const groups = await studentGroups(child.id);
      const att = await q('attendance', (x) => x.eq('student_id', child.id));
      const counts = {};
      att.forEach((a) => { counts[a.status] = (counts[a.status] || 0) + 1; });
      const subs = await q('subscriptions', (x) => x.eq('student_id', child.id)
        .order('id', { ascending: false }));
      const fin = financeSummary(subs);
      cards.push(`
        <div class="item-card"><div class="item-main">
          <div class="item-title">${esc(child.full_name)}
            ${child.code ? `<span class="chip gold">${esc(child.code)}</span>` : ''}</div>
          <div class="item-meta">
            <span>${esc(child.grade_label || '')}${child.branch_id ? ' — ' + esc(branchName(child.branch_id)) : ''}</span>
            <span>المجموعات والمواعيد: ${groups.length ? groups.map((g) => esc(g.name) + (g.schedule_text ? ' (' + esc(g.schedule_text) + ')' : '')).join('، ') : 'غير مسجل بعد'}</span>
            <span>الحضور: حاضر ${counts.present || 0} | غائب ${counts.absent || 0} | متأخر ${counts.late || 0}</span>
            ${subs.length ? `<span>الاشتراكات: مستحق ${fmtMoney(fin.due)} — مدفوع ${fmtMoney(fin.collected)} — متبقٍ <b class="money">${fmtMoney(fin.rest)}</b>${fin.overdue.length ? ` — <b>متأخرات ${fin.overdue.length} بمبلغ ${fmtMoney(fin.overdueSum)}</b>` : ''}</span>
            ${subs.slice(0, 4).map((s) => `<span>${esc(s.month_label)}${s.group_id ? ' (' + esc(groupName(s.group_id)) + ')' : ''}: ${esc(subStatusInfo(s).label)}${subRest(s) > 0 ? ' — متبقي ' + fmtMoney(subRest(s)) : ''}${s.due_date ? ' — الاستحقاق ' + esc(fmtDate(s.due_date)) : ''}</span>`).join('')}` : '<span>لا اشتراكات مسجلة بعد</span>'}
          </div></div></div>`);
    }
    childrenHTML = `<div class="list">${cards.join('')}</div>`;
  }
  root.innerHTML = `
    ${viewHead(v === 'children' ? 'أبنائي' : `أهلًا، ${parent.full_name}`,
      'متابعة حضور أبنائك واشتراكاتهم وإشعارات مَدار.')}
    ${v === 'dashboard' ? `
    <div class="stats">
      <div class="stat navy"><div class="num">${children.length}</div><div class="lbl">أبنائي المسجلون</div></div>
      <div class="stat ${notifs.length ? 'danger' : 'green'}"><div class="num">${notifs.length}</div><div class="lbl">إشعارات غير مقروءة</div></div>
    </div>
    <div class="quick-actions">
      <button class="btn btn-gold btn-lg" data-go="notifications">الإشعارات${notifs.length ? ` (${notifs.length})` : ''}</button>
      <button class="btn btn-lg" data-go="children">أبنائي</button>
      <button class="btn btn-gold btn-lg" data-go="library">مكتبة مَدار</button>
      <button class="btn btn-outline btn-lg" data-go="my-platform">اشتراك المكتبة</button>
      <button class="btn btn-outline btn-lg" data-go="announcements">الإعلانات</button>
    </div>` : ''}
    ${children.length ? childrenHTML
      : emptyState('لا يوجد أبناء مرتبطون بحسابك بعد',
          'تواصل مع إدارة مَدار لربط حسابك ببيانات أبنائك المسجلين.')}`;
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
}

/* ============================================================
   الإقلاع
   ============================================================ */
async function init() {
  if (!sb) {
    /* المفتاح ما زال placeholder — نعرض الصفحة مع تنبيه إعداد واضح بدل الانهيار */
    renderPublic();
    return;
  }
  let firstEvent = true;
  let booting = true; /* فتح الرابط الرئيسي بجلسة قائمة: هوم بيج أولًا */
  sb.auth.onAuthStateChange(async (event, session) => {
    if (session && session.user) {
      if (!state.user || state.user.id !== session.user.id) {
        await enterApp(session.user, booting ? { homeFirst: true } : undefined);
      }
    } else if (!firstEvent || !state.user) {
      if (state.user) {
        /* انتهت الجلسة أو سُجّل الخروج من مكان آخر أثناء فتح اللوحة */
        const wasInPanel = !state.publicBrowse;
        state.user = null; state.profile = null;
        stopRequestNotifications();
        if (wasInPanel && event === 'SIGNED_OUT' && !state.loggingOut) {
          location.replace(window.MadarAuth.loginUrl('/', 'expired'));
          return;
        }
        renderPublic();
      }
    }
    firstEvent = false;
  });
  const { data } = await sb.auth.getSession();
  if (data.session && data.session.user) {
    if (!state.user || state.user.id !== data.session.user.id) {
      await enterApp(data.session.user, { homeFirst: true });
    }
  } else if (!state.user) {
    renderPublic();
  }
  booting = false;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});
init();
