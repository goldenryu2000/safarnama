// A trip holds stops (each one a safarnama). Stops keep their trip's id, and a trip record keeps only what the person chose (its title).
import { km, uid } from './util.js';

const DAY = 864e5, days = (a, b) => Math.abs(new Date(b) - new Date(a)) / DAY;
const NEAR_DAYS = 14;

export const isTrip = (r) => r.kind === 'trip';
export const newTrip = (title = '') => ({ id: `trip-${uid()}`, kind: 'trip', title, created: Date.now() });
const order = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.created - b.created;

/** The trip a new stop on this day belongs to: one with a stop within two weeks. */
export function tripForDay(date, stops) {
  if (!date) return null;
  const near = stops.filter((s) => s.trip && s.date && days(s.date, date) <= NEAR_DAYS).sort((a, b) => days(a.date, date) - days(b.date, date))[0];
  return near?.trip ?? null;
}

/** Gives every stop a trip. Returns only the records that have to be saved. */
export function settle(stops, trips) {
  const known = new Set(trips.map((t) => t.id)), changed = [];
  const placed = stops.filter((s) => known.has(s.trip));
  for (const s of stops.filter((x) => !known.has(x.trip)).sort(order)) {
    let trip = tripForDay(s.date, placed);
    if (!trip) { const t = newTrip(); trips.push(t); changed.push(t); trip = t.id; }
    s.trip = trip; placed.push(s); changed.push(s);
  }
  return changed;
}

export function autoTitle(stops) {
  const states = [...new Set(stops.map((s) => s.state))];
  if (stops.length === 1) return stops[0].title || stops[0].place;
  if (states.length > 1) return `${states[0]} to ${states.at(-1)}`;
  const d = stops.find((s) => s.date)?.date;
  return d ? `${states[0]}, ${new Date(`${d}T12:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}` : states[0];
}

/** Stops by date, or as the person arranged them (`ids`). Stops they haven't arranged go in by date. */
export function arranged(stops, ids) {
  const list = [...stops].sort(order);
  if (!ids?.length) return list;
  const place = new Map(ids.map((id, i) => [id, i])), out = list.filter((s) => place.has(s.id)).sort((a, b) => place.get(a.id) - place.get(b.id));
  for (const s of list.filter((x) => !place.has(x.id))) {
    const next = s.date ? out.findIndex((o) => o.date > s.date) : -1;
    out.splice(next < 0 ? out.length : next, 0, s);
  }
  return out;
}

/** Trips ready to show, newest first. */
export function buildTrips(stops, trips) {
  return trips.map((t) => {
    const mine = arranged(stops.filter((s) => s.trip === t.id), t.order);
    if (!mine.length) return null;
    const dates = mine.map((s) => s.date).filter(Boolean).sort(), middle = mine[Math.floor(mine.length / 2)];
    return {
      ...t, stops: mine, name: t.title || autoTitle(mine), start: dates[0] ?? '', end: dates.at(-1) ?? '',
      // the photo the person chose, or else the first one of the stop in the middle
      cover: mine.some((s) => s.photos.includes(t.cover)) ? t.cover : (middle.photos[0] ? middle : mine.find((s) => s.photos[0]))?.photos[0], states: [...new Set(mine.map((s) => s.state))],
      km: mine.reduce((sum, s, i) => (i ? sum + km(mine[i - 1].lat, mine[i - 1].lng, s.lat, s.lng) : 0), 0),
    };
  }).filter(Boolean).sort((a, b) => b.start.localeCompare(a.start) || b.created - a.created);
}

export function dateRange(start, end) {
  if (!start) return 'No date';
  const f = (d, o) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', o), full = { day: 'numeric', month: 'long', year: 'numeric' };
  if (start === end) return f(start, full);
  if (start.slice(0, 7) === end.slice(0, 7)) return `${f(start, { day: 'numeric' })} to ${f(end, full)}`;
  return `${f(start, start.slice(0, 4) === end.slice(0, 4) ? { day: 'numeric', month: 'long' } : full)} to ${f(end, full)}`;
}

/** Sorts photos into stops by where and when they were taken.
 *  photos: [{id, date?, taken?, lat?, lng?}]  ->  {stops: [{photos, lat, lng, date}], loose: [{photos, date}]} */
export function sortIntoStops(photos) {
  const when = (p) => p.taken ?? p.date ?? '', stops = [], loose = [];
  const placed = photos.filter((p) => p.lat !== undefined).sort((a, b) => when(a).localeCompare(when(b)));
  for (const p of placed) {
    const last = stops.at(-1);
    if (last && km(last.lat, last.lng, p.lat, p.lng) < 3 && (!last.end || !p.date || days(last.end, p.date) <= 1)) { last.photos.push(p); last.end = p.date ?? last.end; }
    else stops.push({ photos: [p], lat: p.lat, lng: p.lng, date: p.date ?? '', end: p.date });
  }
  // One picture from the car window is not a stop: it joins a real stop close by.
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (s.photos.length > 1) continue;
    const to = [stops[i - 1], stops[i + 1]].filter((n) => n && n.photos.length > 2 && km(n.lat, n.lng, s.lat, s.lng) < 12 && (!n.end || !s.date || days(n.end, s.date) <= 1))
      .sort((a, b) => km(a.lat, a.lng, s.lat, s.lng) - km(b.lat, b.lng, s.lat, s.lng))[0];
    if (to) { to.photos.push(...s.photos); stops.splice(i--, 1); }
  }
  for (const p of photos.filter((x) => x.lat === undefined)) {
    // No place in the photo: if another one was taken within six hours, they were together.
    const near = p.taken && placed.filter((x) => x.taken).map((x) => [Math.abs(new Date(x.taken) - new Date(p.taken)), x]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] <= 6 * 36e5) { stops.find((s) => s.photos.includes(near[1])).photos.push(p); continue; }
    const day = p.date ?? '', group = loose.find((g) => g.date === day);
    if (group) group.photos.push(p); else loose.push({ photos: [p], date: day });
  }
  for (const s of stops) s.photos.sort((a, b) => when(a).localeCompare(when(b)));
  return { stops, loose: loose.sort((a, b) => (a.date || '9').localeCompare(b.date || '9')) };
}
