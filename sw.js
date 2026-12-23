// Service Worker: alles vorab cachen, danach aus dem Cache liefern und im Hintergrund aktualisieren.
const VERSION = 'kraftraum-v6';
const FILES = [
  './',
  'css/app.css',
  'fonts/barlow-condensed-latin-600-normal.woff2',
  'fonts/barlow-condensed-latin-700-normal.woff2',
  'fonts/barlow-condensed-latin-800-normal.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'index.html',
  'js/app.js',
  'js/calc.js',
  'js/data/exercises.js',
  'js/data/meta.js',
  'js/data/quotes.js',
  'js/data/templates.js',
  'js/store.js',
  'js/ui.js',
  'js/views/charts.js',
  'js/views/exercises.js',
  'js/views/fields.js',
  'js/views/home.js',
  'js/views/onboarding.js',
  'js/views/picker.js',
  'js/views/planEdit.js',
  'js/views/plans.js',
  'js/views/profile.js',
  'js/views/progress.js',
  'js/views/summary.js',
  'js/views/workout.js',
  'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || cache.match('./index.html');
  }));
});
