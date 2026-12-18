// Cache isolé pour chaque point d'entrée de l'application.
const PREFIX = 'tp4-imsp544-';
const VERSION = '2.0.4-001e0653';
const CACHE = PREFIX + VERSION;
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
const scope = self.registration.scope;
const here = url => url.startsWith(scope) && !url.startsWith(scope + 'tp4/');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(file => new Request(new URL(file, scope), {cache:'reload'})));
    // La prochaine navigation utilisera le nouveau cache, même avec plusieurs onglets.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    for (const client of await self.clients.matchAll({type:'window'})) {
      if (here(client.url)) client.postMessage({type:'VERSION', version:VERSION});
    }
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE).map(n => caches.delete(n)));
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'VERSION' && event.source && here(event.source.url)) {
    event.source.postMessage({type:'VERSION', version:VERSION});
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !here(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request,{ignoreSearch:true});
    if (hit) return hit;
    // Netlify peut enlever l'extension .html de l'URL.
    const path = new URL(request.url).pathname;
    if (request.mode === 'navigate' && /\/(enseignant|index)$/.test(path)) {
      const page = await cache.match(path+'.html');
      if (page) return page;
    }
    try { return await fetch(request); }
    catch {
      if (request.mode === 'navigate') return await cache.match('./index.html') || Response.error();
      return Response.error();
    }
  })());
});
