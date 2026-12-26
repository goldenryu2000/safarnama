// The app opens from its saved files at once, online or not; a new version is fetched meanwhile and used at the next opening.
// The name of the cache comes from the files themselves: run tools/stamp.py before publishing. The journal itself is in IndexedDB.
const CACHE = 'safarnama-eb1aa7137b';
const FILES = ['./', 'css/app.css', 'css/phone.css', 'manifest.webmanifest', 'icons/icon.svg',
  ...['app', 'arrange', 'bring', 'device', 'discover', 'facts', 'famous', 'finder', 'height', 'hindi', 'home', 'icons', 'learn', 'looks', 'map', 'mark', 'moods', 'photo-worker', 'photos', 'pictures', 'places', 'postcards', 'poster', 'replay', 'sample', 'scene', 'settings', 'share', 'store', 'story', 'themes', 'trips', 'ui', 'util', 'wishes', 'write', 'zip'].map((f) => `js/${f}.js`),
  ...['maplibre-gl.css', 'maplibre-gl.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl-worker.mjs', 'preact-htm.mjs', 'topojson-client.min.js'].map((f) => `vendor/${f}`),
  ...['bridge', 'houses', 'kathkuni', 'khanag', 'mountains', 'raghupur', 'range', 'snow', 'waterfall'].map((f) => `data/sample/${f}-small.jpg`),
  'data/india.topo.json', 'data/world.topo.json', 'data/places.json',
  ...['khand-latin', 'khand-deva', 'anek-latin', 'anek-ext', 'mukta-deva', 'mukta600-deva'].map((f) => `fonts/${f}.woff2`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('safarnama-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'take over') self.skipWaiting(); });
const WORKSHOP = location.hostname === 'localhost'; // while building the app, changed files show at once

/** Photos sent from the phone's gallery: kept for a moment, until the page asks for them (js/device.js). */
async function receive(request) {
  const files = (await request.formData()).getAll('photos').filter((f) => f.size);
  await caches.delete('shared'); const box = await caches.open('shared');
  for (const [i, f] of files.entries()) await box.put(`shared/${String(i).padStart(5, '0')}`, new Response(f, { headers: { 'content-type': f.type, 'x-name': encodeURIComponent(f.name) } }));
  return Response.redirect('./#/bring', 303);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/shared')) return e.respondWith(receive(e.request));
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = () => cache.match(e.request, { ignoreSearch: true });
    if (!WORKSHOP) { const r = await saved(); if (r) return r; }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' }); // never mix old and new files
      if (r.ok) e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    } catch { return (await saved()) ?? Response.error(); }
  })());
});
