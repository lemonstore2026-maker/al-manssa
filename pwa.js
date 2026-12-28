/* مَدار — تثبيت التطبيق (PWA): تسجيل Service Worker وزر التثبيت وشرح الخطوات */
(function () {
  'use strict';
  var deferredPrompt = null;
  var installed = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', function () {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage('SKIP_WAITING');
            }
          });
        });
      }).catch(function () { /* التثبيت ميزة إضافية، مَدار تعمل بدونها */ });
    });
  }

  function buttons() { return Array.prototype.slice.call(document.querySelectorAll('[data-pwa-install]')); }
  /* تحديث الأزرار يجب أن يكون بلا أثر عند تكراره: كتابة textContent
     بنفس النص تُنشئ عقدة جديدة وتُطلق MutationObserver من جديد،
     فتتولد حلقة لا نهائية تجمّد الصفحة كلها (حدث فعلًا 2026-12-15:
     الصفحة الرئيسية تفتح ولا يستجيب أي زر). لذا لا نكتب إلا عند
     اختلاف القيمة فعلًا. */
  function refreshButtons() {
    buttons().forEach(function (b) {
      if (b.hidden !== installed) b.hidden = installed;
      if (!b.querySelector('.t') && b.textContent.trim() !== '📲 ثبّت تطبيق مَدار') {
        b.textContent = '📲 ثبّت تطبيق مَدار';
      }
      if (b.getAttribute('aria-label') !== 'تثبيت تطبيق مَدار على الجوال') {
        b.setAttribute('aria-label', 'تثبيت تطبيق مَدار على الجوال');
      }
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    refreshButtons();
  });
  window.addEventListener('appinstalled', function () {
    installed = true;
    deferredPrompt = null;
    refreshButtons();
    closeGuide();
  });

  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function closeGuide() {
    var el = document.getElementById('pwa-guide');
    if (el) el.remove();
  }

  function openGuide() {
    closeGuide();
    var ios = isIOS();
    var steps = ios
      ? '<li>افتح مَدار في متصفح <b>Safari</b>.</li>' +
        '<li>اضغط زر <b>المشاركة</b> ⬆️ أسفل الشاشة.</li>' +
        '<li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b> ثم <b>«إضافة»</b>.</li>' +
        '<li>هتلاقي أيقونة «مَدار» على شاشتك، افتحها كأي تطبيق.</li>'
      : '<li>افتح قائمة المتصفح <b>⋮</b> أعلى الشاشة.</li>' +
        '<li>اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>' +
        '<li>أكّد التثبيت، وهتلاقي أيقونة «مَدار» على شاشتك.</li>' +
        '<li>افتحها كأي تطبيق، بملء الشاشة ومن غير شريط متصفح.</li>';
    var wrap = document.createElement('div');
    wrap.id = 'pwa-guide';
    wrap.className = 'pwa-guide-backdrop';
    wrap.innerHTML =
      '<div class="pwa-guide" role="dialog" aria-modal="true" aria-label="تثبيت تطبيق مَدار">' +
      '<button type="button" class="pwa-guide-x" aria-label="إغلاق">✕</button>' +
      '<img src="assets/icons/icon-101-192.png?v=madar101-20261228" alt="" width="72" height="72" />' +
      '<h2>📲 ثبّت تطبيق مَدار</h2>' +
      '<p>ثبّت مَدار على جوالك ' + (ios ? '(آيفون)' : '(أندرويد)') + ' في خطوات بسيطة:</p>' +
      '<ol>' + steps + '</ol>' +
      '<button type="button" class="pwa-guide-ok">تمام، فهمت</button>' +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.closest('.pwa-guide-x,.pwa-guide-ok')) closeGuide();
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-pwa-install]');
    if (!btn) return;
    e.preventDefault();
    if (installed) return;
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function (choice) {
        if (choice.outcome !== 'accepted') openGuide();
        deferredPrompt = null;
      }).catch(openGuide);
    } else {
      openGuide();
    }
  });

  /* أزرار الهيدر تُرسم ديناميكيًا في app.js، فبنراقب ظهورها فقط:
     لا نستجيب لأي تغيير آخر في الصفحة، حتى لا تتحول المراقبة
     نفسها إلى حلقة تجمّد الواجهة. */
  function nodeHasInstallButton(node) {
    return node.nodeType === 1 &&
      (node.matches('[data-pwa-install]') || !!node.querySelector('[data-pwa-install]'));
  }
  new MutationObserver(function (mutations) {
    var found = mutations.some(function (m) {
      return Array.prototype.some.call(m.addedNodes, nodeHasInstallButton);
    });
    if (found) refreshButtons();
  }).observe(document.documentElement, { childList: true, subtree: true });
  refreshButtons();
})();
