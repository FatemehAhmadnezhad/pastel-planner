const CACHE_NAME = 'pastel-planner-cache-v3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];
const CDN_ASSETS = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.47.10/dist/umd/supabase.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    // Pre-cache CDN scripts individually so one failure never breaks install
    await Promise.allSettled(
      CDN_ASSETS.map(async (url) => {
        try {
          const res = await fetch(url, { mode: 'cors' });
          if (res && res.ok) await cache.put(url, res);
        } catch (e) {
          try {
            const resNoCors = await fetch(url, { mode: 'no-cors' });
            if (resNoCors) await cache.put(url, resNoCors);
          } catch (e2) {}
        }
      })
    );
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname.includes('supabase.co')) return;

  // For page navigation (opening app offline), always serve cached index.html if offline
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Cache-first for all app & CDN assets so offline is instant
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        // Background refresh when online
        fetch(event.request).then((netRes) => {
          if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
            caches.open(CACHE_NAME).then((c) => c.put(event.request, netRes));
          }
        }).catch(() => {});
        return cached;
      }
      return fetch(event.request).then((netRes) => {
        if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
          const copy = netRes.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return netRes;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
