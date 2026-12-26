// Everything lives in this browser (IndexedDB). Text, small pictures and large
// pictures sit in separate stores so opening the map never loads the big ones.
const STORES = ['memories', 'thumbs', 'photos'];
let opening;

function open() {
  return (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('safarnama', 1);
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

const records = () => tx('readonly', (s) => s.memories.getAll());
/** Stops only. Trips are kept in the same place, marked kind: 'trip'. */
export const allMemories = async () => (await records()).filter((r) => r.kind !== 'trip');
export async function loadAll() {
  const all = await records();
  return { stops: all.filter((r) => r.kind !== 'trip'), trips: all.filter((r) => r.kind === 'trip') };
}
// The example trip's photos come with the app.
const sample = (id, end) => fetch(`data/sample/${id.slice(7)}${end}.jpg`).then((r) => (r.ok ? r.blob() : undefined)).catch(() => undefined); // offline
export const getThumb = (id) => (id.startsWith('sample-') ? sample(id, '-small') : tx('readonly', (s) => s.thumbs.get(id)).then((r) => r?.blob));
export const getPhoto = (id) => (id.startsWith('sample-') ? sample(id, '') : tx('readonly', (s) => s.photos.get(id)).then((r) => r?.blob));

/** photos: [{id, blob, thumb}] to add; dropped: photo ids to delete. */
export const saveMemory = (memory, photos = [], dropped = []) => saveMany([memory], photos, dropped);

export const saveMany = (memories, photos = [], dropped = []) =>
  tx('readwrite', (s) => {
    for (const p of photos) {
      s.photos.put({ id: p.id, blob: p.blob });
      s.thumbs.put({ id: p.id, blob: p.thumb });
    }
    for (const id of dropped) { s.photos.delete(id); s.thumbs.delete(id); }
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
