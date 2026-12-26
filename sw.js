// Fresh files when online, the last seen ones when not. The journal itself is in IndexedDB.
const CACHE = 'safarnama-5';
const FILES = ['./', 'css/app.css', 'css/phone.css', 'manifest.webmanifest', 'icons/icon.svg',
  ...['app', 'arrange', 'bring', 'discover', 'facts', 'famous', 'finder', 'height', 'hindi', 'home', 'icons', 'learn', 'looks', 'map', 'mark', 'moods', 'photos', 'pictures', 'places', 'postcards', 'poster', 'replay', 'sample', 'scene', 'settings', 'share', 'store', 'story', 'themes', 'trips', 'ui', 'util', 'wishes', 'write', 'zip'].map((f) => `js/${f}.js`),
  ...['maplibre-gl.css', 'maplibre-gl.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl-worker.mjs', 'preact-htm.mjs', 'topojson-client.min.js'].map((f) => `vendor/${f}`),
  ...['bridge', 'houses', 'kathkuni', 'khanag', 'mountains', 'raghupur', 'range', 'snow', 'waterfall'].map((f) => `data/sample/${f}-small.jpg`),
  'data/india.topo.json', 'data/world.topo.json', 'data/places.json',
  ...['khand-latin', 'khand-deva', 'anek-latin', 'anek-ext', 'mukta-deva', 'mukta600-deva'].map((f) => `fonts/${f}.woff2`)];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('safarnama-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { cache: 'no-cache' }); // never mix old and new files
      if (r.ok) e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    } catch { return (await cache.match(e.request, { ignoreSearch: true })) ?? Response.error(); }
  })());
});
