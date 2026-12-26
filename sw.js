// The app opens from its saved files at once, online or not; a new version is fetched meanwhile and used at the next opening.
// The name of the cache comes from the files themselves: run tools/stamp.py before publishing. The journal itself is in IndexedDB.
const CACHE = 'safarnama-63589ce1dc';
const FILES = ['./', 'css/app.css', 'css/phone.css', 'data/india.topo.json', 'data/places.json', 'data/sample/bridge-small.jpg', 'data/sample/houses-small.jpg', 'data/sample/kathkuni-small.jpg', 'data/sample/khanag-small.jpg', 'data/sample/mountains-small.jpg', 'data/sample/raghupur-small.jpg', 'data/sample/range-small.jpg', 'data/sample/snow-small.jpg', 'data/sample/waterfall-small.jpg', 'data/world.topo.json', 'fonts/anek-ext.woff2', 'fonts/anek-latin.woff2', 'fonts/khand-deva.woff2', 'fonts/khand-latin.woff2', 'fonts/mukta-deva.woff2', 'fonts/mukta600-deva.woff2', 'icons/icon.svg', 'js/app.js', 'js/arrange.js', 'js/bring.js', 'js/cities.js', 'js/config.js', 'js/device.js', 'js/discover.js', 'js/facts.js', 'js/famous.js', 'js/finder.js', 'js/height.js', 'js/hindi.js', 'js/home.js', 'js/icons.js', 'js/journal.js', 'js/keep.js', 'js/learn.js', 'js/looks.js', 'js/map.js', 'js/mark.js', 'js/media.js', 'js/moods.js', 'js/photo-worker.js', 'js/photos.js', 'js/pictures.js', 'js/places.js', 'js/postcards.js', 'js/poster.js', 'js/replay.js', 'js/sample.js', 'js/scene.js', 'js/screens.js', 'js/send.js', 'js/settings.js', 'js/share.js', 'js/spot.js', 'js/store.js', 'js/story.js', 'js/themes.js', 'js/trips.js', 'js/ui.js', 'js/update.js', 'js/util.js', 'js/wishes.js', 'js/write.js', 'js/zip.js', 'manifest.webmanifest', 'vendor/maplibre-gl-shared.mjs', 'vendor/maplibre-gl-worker.mjs', 'vendor/maplibre-gl.css', 'vendor/maplibre-gl.mjs', 'vendor/preact-htm.mjs', 'vendor/topojson-client.min.js']; // everything needed offline, written by tools/stamp.py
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
