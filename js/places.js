import { PLACES_HI, STATES_HI } from './hindi.js';
import { fold, km } from './util.js';

let states = [], places = [], shapes = [];

export async function loadPlaces(stateFeatures) {
  const d = await (await fetch('data/places.json')).json();
  states = d.states;
  places = d.places.map(([name, s, lat, lng, kind, pop, alias, hi], i) => ({
    name, state: states[s], lat, lng, kind, pop, key: fold(name), alias: fold(alias), rank: i, hi,
  }));
  shapes = stateFeatures;
}

/** How well `name` answers `q`: 100 for the same, less for beginnings and inner words, 0 for no match. */
const closeness = (name, q) => (name === q ? 100 : name.startsWith(q) ? 70 : ` ${name}`.includes(` ${q}`) ? 50 : 0);

/** Number of letters to change, add or drop to turn one word into the other. Gives up past `max`. */
function misspelt(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  return row[b.length];
}

/** Famous places and towns, instantly: [[score, place]]. */
function known(q) {
  const out = [];
  for (const p of places) {
    let s = closeness(p.key, q);
    if (!s && ` ${p.alias}`.includes(` ${q}`)) s = 60;
    if (!s && q.includes(' ') && q.split(/[\s,]+/).every((w) => `${p.key} ${p.alias} ${fold(p.state)}`.includes(w))) s = 65;
    if (s) out.push([s + (p.kind >= 2 ? 22 : Math.log10(p.pop + 1) * 5 + (PLACES_HI[p.name] && !(p.name === 'Manali' && p.state === 'Tamil Nadu') ? 12 : 0)), p]);
  }
  if (!out.length && q.length > 4) {
    const max = q.length > 6 ? 2 : 1;
    for (const p of places) if (p.kind >= 2 || p.pop > 5000) {
      const d = misspelt(p.key, q, max);
      if (d <= max) out.push([45 - d * 10 + Math.log10(p.pop + 1) - (p.key[0] === q[0] ? 0 : 12), p]);
    }
  }
  return out;
}

// Every village, kept in one small file per first two letters: "Name<tab>lat,lng;lat,lng".
const shelves = new Map();
function shelf(q) {
  const id = q.slice(0, 2);
  if (!/^[a-z]{2}$/.test(id)) return [];
  if (!shelves.has(id)) shelves.set(id, fetch(`data/villages/${id}.txt`).then((r) => (r.ok ? r.text() : '')).then((t) => t.split('\n').filter(Boolean).map((l) => {
    const [name, at] = l.split('\t');
    return { name, key: fold(name), at };
  })).catch(() => { shelves.delete(id); return []; }));
  return shelves.get(id);
}

async function villages(q) {
  const list = await shelf(q), words = q.split(/[\s,]+/), out = [];
  // "sainj himachal" means Sainj, in Himachal: try the words as a name, then as name + region.
  for (let n = words.length; n > 0 && !out.length; n--) {
    const name = words.slice(0, n).join(' '), region = words.slice(n);
    for (const v of list) {
      const s = closeness(v.key, name);
      if (s < 70) continue;
      for (const at of v.at.split(';')) {
        const [lat, lng] = at.split(',').map(Number);
        if (region.length) { const p = locate(v.name, lat, lng); if (p && region.every((w) => fold(`${p.state} ${p.near}`).includes(w))) out.push([s - 8, p]); }
        else out.push([s - 8 - Math.min(20, v.key.length - name.length), { name: v.name, lat, lng }]);
        if (out.length > 400) return out;
      }
    }
  }
  if (!out.some(([s]) => s > 60) && q.length > 4) { // perhaps a misspelling
    const max = q.length > 6 ? 2 : 1;
    for (const v of list) {
      const d = misspelt(v.key, q, max);
      if (d <= max) for (const at of v.at.split(';').slice(0, 5)) { const [lat, lng] = at.split(',').map(Number); out.push([44 - d * 10, { name: v.name, lat, lng }]); }
    }
  }
  return out;
}

/** Adds the state and a nearby town, so places with the same name can be told apart. */
function locate(name, lat, lng) {
  const state = stateAt(lat, lng);
  if (!state) return null;
  let near = '', best = 60;
  for (const p of places) {
    if (p.pop < 3000 || Math.abs(p.lat - lat) > 0.6 || Math.abs(p.lng - lng) > 0.7) continue;
    const d = km(lat, lng, p.lat, p.lng);
    if (d < best && p.name !== name) { best = d; near = p.name; }
  }
  return { name, state, near, lat, lng };
}

function rank(scored, limit) {
  const out = [];
  for (const [, p] of scored.sort((a, b) => b[0] - a[0])) {
    const key = fold(p.name);
    if (out.some((o) => fold(o.name) === key && km(o.lat, o.lng, p.lat, p.lng) < 25)) continue;
    const big = p.kind === 2 || p.pop > 100000;
    const full = big ? { ...p, near: '' } : locate(p.name, p.lat, p.lng) ?? (p.state && { ...p, near: '' });
    if (full) out.push(full);
    if (out.length === limit) break;
  }
  return out;
}

/** Calls `show(places, finished)` at once with the known places, then again with every village. */
export async function searchPlaces(query, show, signal, limit = 8) {
  const q = fold(query);
  if (q.length < 2) return show([], true);
  const all = known(q);
  show(rank([...all], limit), q.length < 3);
  if (q.length < 3) return;
  await new Promise((ok) => setTimeout(ok, 150)); // wait for a pause in the typing
  if (signal.aborted) return;
  const more = await villages(q);
  if (!signal.aborted) show(rank([...all, ...more], limit), true);
}

/** The upper line of a station board: the name in Hindi, if we know it. */
export function inHindi(name, state, lat, lng) {
  return PLACES_HI[name] ?? places.find((p) => p.hi && p.name === name && km(p.lat, p.lng, lat, lng) < 15)?.hi ?? (name === state ? STATES_HI[state] : '') ?? '';
}
export const stateInHindi = (state) => STATES_HI[state] ?? '';

// Villages again, by position: one file per degree, "Name<tab>lat<tab>lng".
const squares = new Map();
function square(a, b) {
  const id = `${a}_${b}`;
  if (!squares.has(id)) squares.set(id, fetch(`data/near/${id}.txt`).then((r) => (r.ok ? r.text() : '')).then((t) => t.split('\n').filter(Boolean).map((l) => {
    const [name, lat, lng] = l.split('\t');
    return { name, lat: +lat, lng: +lng };
  })).catch(() => { squares.delete(id); return []; }));
  return squares.get(id);
}

/** The place a photo was taken: a sight, a village or a town. Null outside India. */
export async function nameAt(lat, lng) {
  const d = describe(lat, lng);
  if (!d) return null;
  const sight = places.filter((p) => p.kind === 2).map((p) => [km(lat, lng, p.lat, p.lng), p.name]).sort((a, b) => a[0] - b[0])[0];
  if (sight?.[0] < 1.5) return { ...d, name: sight[1] };
  // In a town, the town's name says more than the ward's.
  const town = places.filter((p) => p.pop > 20000 && Math.abs(p.lat - lat) < 0.2 && Math.abs(p.lng - lng) < 0.2)
    .map((p) => [km(lat, lng, p.lat, p.lng) / (p.pop > 1e6 ? 12 : p.pop > 1e5 ? 5 : 2), p.name]).sort((a, b) => a[0] - b[0])[0];
  if (town?.[0] < 1) return { ...d, name: town[1] };
  const ids = new Set([-0.03, 0.03].flatMap((a) => [-0.03, 0.03].map((b) => `${Math.floor(lat + a)},${Math.floor(lng + b)}`)));
  const list = (await Promise.all([...ids].map((s) => square(...s.split(','))))).flat();
  let name, best = 3;
  for (const v of list) if (Math.abs(v.lat - lat) < 0.03 && Math.abs(v.lng - lng) < 0.035) { const far = km(lat, lng, v.lat, v.lng); if (far < best) { best = far; name = v.name; } }
  return name ? { ...d, name } : d;
}

export const famousPlaces = () => places.filter((p) => p.kind === 2);

function inRing(x, y, ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[j];
    if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit;
  }
  return hit;
}

function stateAt(lat, lng) {
  for (const f of shapes) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of polys) if (inRing(lng, lat, p[0]) && !p.slice(1).some((r) => inRing(lng, lat, r))) return f.properties.name;
  }
}

/** Describes a point on the map, or returns null when it is outside India. */
/** `slack` is how many km a fingertip covers: zoomed out, a tap means the big town nearby. */
export function describe(lat, lng, slack = 0) {
  if (slack > 4) {
    const known = places.filter((p) => (p.kind === 2 || p.pop > 50000) && km(lat, lng, p.lat, p.lng) < slack)
      .sort((a, b) => b.pop - a.pop)[0];
    if (known) return { lat: known.lat, lng: known.lng, state: known.state, name: known.name };
  }
  let near, best = Infinity;
  for (const p of places) {
    if (Math.abs(p.lat - lat) > 0.6 || Math.abs(p.lng - lng) > 0.7) continue;
    // Prefer a well-known town over a hamlet that happens to be slightly closer.
    const d = km(lat, lng, p.lat, p.lng), score = d + (p.kind === 2 ? 1 : p.pop > 100000 ? 0 : p.pop ? 3 : 5);
    if (score < best && d < 40) { best = score; near = { ...p, d }; }
  }
  // A beach photo can fall just outside the simplified coastline.
  const state = stateAt(lat, lng) ?? (near && near.d < 15 ? near.state : null);
  if (!state) return null;
  return { lat, lng, state, name: near ? (near.d < 6 ? near.name : `Near ${near.name}`) : state };
}
