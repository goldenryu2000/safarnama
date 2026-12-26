// Small things kept beside the journal: places to visit one day, and unfinished writing.
import { drop, read, write } from './keep.js';

const isPlace = (w) => w && typeof w.name === 'string' && typeof w.state === 'string' && Number.isFinite(w.lat) && Number.isFinite(w.lng);
const tidy = (list) => (Array.isArray(list) ? list : []).filter(isPlace)
  .map((w) => ({ name: w.name.slice(0, 200), state: w.state.slice(0, 100), lat: w.lat, lng: w.lng }));

export const same = (a, b) => a.name === b.name && a.state === b.state;
export const loadWishes = () => tidy(read('wishes', []));
export const saveWishes = (list) => write('wishes', tidy(list));
export function addWishes(list) {
  const now = loadWishes();
  saveWishes([...now, ...tidy(list).filter((w) => !now.some((n) => same(n, w)))]);
}

export const loadDraft = () => { const d = read('draft', null); return d?.f ? d : null; };
export const clearDraft = () => drop('draft');
