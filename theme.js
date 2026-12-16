/* مَدار | MADAR — وضع العرض الفاتح/الداكن (2026-12-16)
   يُحمَّل مبكرًا في <head> حتى يُطبَّق الثيم قبل أول رسم (بلا وميض):
   اختيار المستخدم المحفوظ أولًا، وإلا تفضيل نظام الجهاز. */
(function () {
  'use strict';
  var KEY = 'madar-theme';
  var root = document.documentElement;

  function saved() {
    try {
      var v = window.localStorage.getItem(KEY);
      return (v === 'dark' || v === 'light') ? v : null;
    } catch (e) { return null; }
  }
  function systemTheme() {
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
      ? 'dark' : 'light';
  }
  function apply(theme) {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E1E28' : '#087F83');
    document.querySelectorAll('.theme-toggle').forEach(function (btn) {
      var dark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(dark));
      btn.setAttribute('aria-label', dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن');
      btn.setAttribute('title', dark ? 'الوضع الفاتح' : 'الوضع الداكن');
      var sun = btn.querySelector('.theme-ico-sun');
      var moon = btn.querySelector('.theme-ico-moon');
      if (sun) sun.style.display = dark ? '' : 'none';
      if (moon) moon.style.display = dark ? 'none' : '';
    });
  }

  apply(saved() || systemTheme());

  /* متابعة تغيير نظام الجهاز ما دام المستخدم لم يختر بنفسه */
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onSys = function () { if (!saved()) apply(systemTheme()); };
    if (mq.addEventListener) mq.addEventListener('change', onSys);
    else if (mq.addListener) mq.addListener(onSys);
  }

  var SUN = '<svg class="theme-ico-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON = '<svg class="theme-ico-moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

  function makeButton(floating) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle' + (floating ? ' theme-toggle-float' : '');
    btn.innerHTML = SUN + MOON;
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { window.localStorage.setItem(KEY, next); } catch (e) {}
      apply(next);
    });
    return btn;
  }

  /* مواضع الزر في الهيدر حسب الصفحة؛ وزر عائم أنيق حيث لا هيدر (دخول/روابط) */
  var HOSTS = [
    '.home-header .head-actions',
    '.app-header',
    '.adm-topbar',
    '.topbar',
    '.ps-topbar .ps-actions',
    '.pc-header-in',
    '.podcast-header'
  ];

  function ensureToggle() {
    if (!document.body) return;
    var host = null;
    for (var i = 0; i < HOSTS.length; i++) {
      host = document.querySelector(HOSTS[i]);
      if (host) break;
    }
    var existing = document.querySelector('.theme-toggle');
    if (host) {
      if (existing && host.contains(existing)) { apply(root.getAttribute('data-theme')); return; }
      if (existing) existing.remove();
      host.appendChild(makeButton(false));
    } else if (!existing) {
      document.body.appendChild(makeButton(true));
    }
    apply(root.getAttribute('data-theme'));
  }

  function init() {
    ensureToggle();
    /* الصفحات تُرسم بـ JS وتُعاد كتابة الهيدر عند التنقل: راقب وأعد الزر */
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; ensureToggle(); });
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
