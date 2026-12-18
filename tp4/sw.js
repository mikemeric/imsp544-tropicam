// Service worker : met tout le simulateur en cache pour un usage hors ligne.
const CACHE = 'tp4-imsp544-2.0.3-9b11b350';
const FILES = [
 "./",
 "./css/app.css",
 "./enseignant.html",
 "./fonts/barlow-condensed-latin-600-normal.woff2",
 "./fonts/barlow-condensed-latin-700-normal.woff2",
 "./fonts/barlow-latin-400-normal.woff2",
 "./fonts/barlow-latin-600-normal.woff2",
 "./fonts/jetbrains-mono-latin-500-normal.woff2",
 "./icons/icon-192.png",
 "./icons/icon-512.png",
 "./icons/icon.svg",
 "./index.html",
 "./js/app.js",
 "./js/atelier.js",
 "./js/data.js",
 "./js/items.js",
 "./js/report.js",
 "./js/scene.js",
 "./js/teacher.js",
 "./manifest.webmanifest",
 "./vendor/OrbitControls.js",
 "./vendor/three.module.min.js"
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tp4-imsp544-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request).then((resp) => {
    if (resp.ok && new URL(e.request.url).origin === location.origin) { const cp = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); }
    return resp;
  }).catch(() => e.request.mode === 'navigate' ? caches.match('./index.html', { cacheName: CACHE }) : Response.error())));
});
