/* مَدار — Service Worker آمن: شبكة أولًا حتى لا تُحبس نسخة قديمة أبدًا */
const VERSION = 'al-manssa-v119';
const STATIC_CACHE = VERSION + '-static';
const PAGE_CACHE = VERSION + '-pages';
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/assets/icons/icon-v2-192.png?v=madar101-v2-20261228', '/assets/icons/icon-v2-512.png?v=madar101-v2-20261228', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (fallbackUrl) {
      const fb = await caches.match(fallbackUrl);
      if (fb) return fb;
    }
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request).then((fresh) => {
    if (fresh && fresh.status === 200) cache.put(request, fresh.clone());
    return fresh;
  }).catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  /* البيانات الخارجية (Supabase وغيرها): شبكة فقط، لا كاش أبدًا */
  if (url.origin !== self.location.origin) return;
  /* التنقل بين الصفحات: شبكة أولًا، ثم آخر نسخة، ثم صفحة انقطاع النت */
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, PAGE_CACHE, OFFLINE_URL));
    return;
  }
  /* الكود والتنسيقات والبيانات المحلية: شبكة أولًا حتى تصل التحديثات فورًا */
  if (/\.(?:js|css|json|webmanifest)$/.test(url.pathname)) {
    event.respondWith(networkFirst(request, PAGE_CACHE));
    return;
  }
  /* الشعار والأيقونات: شبكة أولًا دائمًا حتى لا يظهر شعار قديم من الكاش أبدًا */
  if (/\/assets\/(?:logo|icons)\//.test(url.pathname)) {
    event.respondWith(networkFirst(request, STATIC_CACHE));
    return;
  }
  /* بقية الصور والخطوط المحلية: كاش سريع مع تحديث في الخلفية */
  if (/\.(?:png|jpe?g|svg|webp|ico|woff2?|mp4)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
