// Everything lives in this browser (IndexedDB). Text, small pictures and large
// pictures sit in separate stores so opening the map never loads the big ones.
import { APP } from './config.js';

const STORES = ['memories', 'thumbs', 'photos'];
let opening;

function open() {
  return (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open(APP.file, 1);
    r.onupgradeneeded = () => STORES.forEach((s) => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { opening = null; no(r.error); };
  }));
}

/** Runs `work` in one transaction: either all of it is saved or none of it. */
async function tx(mode, work) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(STORES, mode);
    const out = work(Object.fromEntries(STORES.map((s) => [s, t.objectStore(s)])));
    t.oncomplete = () => ok(out && 'result' in out ? out.result : out);
    t.onabort = t.onerror = () => no(t.error);
  });
}

/** Stops and trips are kept in the same place; trips are marked kind: 'trip'. */
export async function loadAll() {
  const all = await tx('readonly', (s) => s.memories.getAll());
  return { stops: all.filter((r) => r.kind !== 'trip'), trips: all.filter((r) => r.kind === 'trip') };
}
// The example trip's photos come with the app.
const sample = (id, end) => fetch(`data/sample/${id.slice(7)}${end}.jpg`).then((r) => (r.ok ? r.blob() : undefined)).catch(() => undefined); // offline
export const getThumb = (id) => (id.startsWith('sample-') ? sample(id, '-small') : tx('readonly', (s) => s.thumbs.get(id)).then((r) => r?.blob));
export const getPhoto = (id) => (id.startsWith('sample-') ? sample(id, '') : tx('readonly', (s) => s.photos.get(id)).then((r) => r?.blob));

/** Saves records, stops or trips. photos: [{id, blob, thumb}] to add. */
export const saveMany = (memories, photos = []) =>
  tx('readwrite', (s) => {
    for (const p of photos) {
      s.photos.put({ id: p.id, blob: p.blob });
      s.thumbs.put({ id: p.id, blob: p.thumb });
    }
    for (const m of memories) s.memories.put(m);
  });

export const dropPhotos = (ids) => tx('readwrite', (s) => { for (const id of ids) { s.photos.delete(id); s.thumbs.delete(id); } });

/** Deletes records (stops or trips) and the photos of the stops among them. */
export const removeMany = (list) =>
  tx('readwrite', (s) => {
    for (const m of list) {
      s.memories.delete(m.id);
      for (const id of m.photos ?? []) { s.photos.delete(id); s.thumbs.delete(id); }
    }
  });

/** Photos of a memory with their data, for undo, sharing and backup. */
export const loadPhotos = (m) =>
  Promise.all(m.photos.map(async (id) => ({ id, blob: await getPhoto(id), thumb: await getThumb(id) })))
    .then((list) => list.filter((p) => p.blob));

/** Ask the browser not to clear the journal when the disk runs low. */
export const keepSafe = () => navigator.storage?.persist?.().catch(() => false);
