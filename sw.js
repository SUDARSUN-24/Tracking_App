// Offline support: the app shell is cached on install. Pages and files come from the network first (so an update shows
// straight away) and from the cache when offline. Fonts come from the cache first.
const CACHE = 'levelup-daily-v4.4.0';
const SHELL = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/logic.js',
  'js/avatar.js',
  'js/fx.js',
  'js/scan.js',
  'js/photo.js',
  'js/glow-worker.js',
  'js/games.js',
  'js/glow.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  // fetch past the browser's HTTP cache, so a new version never installs old files
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('levelup-daily') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.includes(url.hostname)) return;

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: sameOrigin });
      if (!sameOrigin && cached) return cached;
      try {
        const res = await fetch(sameOrigin ? req.url : req, sameOrigin ? { cache: 'no-cache', credentials: 'same-origin' } : undefined);
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      } catch {
        return cached || (req.mode === 'navigate' ? (await cache.match('index.html')) || Response.error() : Response.error());
      }
    }),
  );
});
