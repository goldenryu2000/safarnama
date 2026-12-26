// Everything that changes the journal. No screens here: app.js asks, then shows the result.
import * as store from './store.js';
import { arranged, newTrip, settle } from './trips.js';

const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.created - a.created;
let records = [], queue = Promise.resolve();
const record = (id) => records.find((r) => r.id === id);

/** {stops, trips}. One at a time, so that two readings never both make a trip for the same stop. */
export const load = () => (queue = queue.catch(() => {}).then(async () => {
  const { stops, trips } = await store.loadAll(), changed = settle(stops, trips);
  if (changed.length) await store.saveMany(changed);
  records = trips;
  return { stops: stops.sort(newestFirst), trips };
}));

/** Changes what is kept about a trip: title, order or cover. `undefined` takes a thing out. */
export function change(id, what) {
  const next = { ...record(id), ...what };
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  return store.saveMany([next]);
}
/** Keeps the order the person gave the stops. In date order there is nothing to keep. */
export const arrange = (t, ids) => change(t.id, { order: ids && ids.join() !== arranged(t.stops).map((m) => m.id).join() ? ids : undefined });

/** Adds stops to a trip, new or not. */
export function addStops(t, isNew, stops, photos, order) {
  const kept = isNew ? { id: t.id, kind: 'trip', title: t.title, created: t.created } : record(t.id);
  return store.saveMany(isNew || order ? [{ ...kept, ...(order && { order }) }, ...stops] : stops, photos);
}
/** Moves a stop to the trip `to`, or to a new one. A trip left empty is removed. Gives the id of the trip to show. */
export async function move(m, from, to) {
  const fresh = to ? null : newTrip(), last = from.stops.length === 1;
  await store.saveMany([...(fresh ? [fresh] : []), { ...m, trip: to ?? fresh.id }]);
  if (last) await store.removeMany([{ id: from.id }]);
  return last ? to : from.id;
}
/** Deletes stops of a trip, and the trip itself when none are left. Gives a function that brings them back. */
export async function remove(t, stops) {
  const photos = (await Promise.all(stops.map(store.loadPhotos))).flat(), gone = stops.length === t.stops.length ? [...stops, record(t.id)] : stops;
  await store.removeMany(gone);
  return () => store.saveMany(gone, photos);
}
/** A stop being written, saved as it is. */
export const saveStop = (m, photos) => store.saveMany([m], photos);
export const discard = (m) => store.removeMany([m]);
export const dropPhotos = (ids) => (ids.length ? store.dropPhotos(ids) : undefined);
