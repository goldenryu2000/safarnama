// Bringing a whole trip home: choose all its photos at once, and they are sorted into stops
// by the place and time the camera wrote into them. Nothing leaves the device.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { PlaceSearch } from './finder.js';
import { buzz, takeShared, useAwake } from './device.js';
import { AT_ONCE, preparePhoto } from './photos.js';
import { nameAt } from './places.js';
import { Arrange } from './arrange.js';
import { Pic } from './home.js';
import { arranged, dateRange, newTrip, sortIntoStops } from './trips.js';
import { Bus, Icon } from './ui.js';
import { km, niceDate, plural, uid } from './util.js';

const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const day = (d) => (d ? niceDate(d) : 'No date');

export function Bring({ into, trips, onSave, onOne, onCancel, setDirty, say }) {
  const [total, setTotal] = useState(0), [read, setRead] = useState(0), [groups, setGroups] = useState(null), [name, setName] = useState(''), [saving, setSaving] = useState(false), [changing, setChanging] = useState(null), [order, setOrder] = useState(null);
  const photos = useRef(new Map()), alive = useRef(true);
  useEffect(() => () => { alive.current = false; for (const p of photos.current.values()) URL.revokeObjectURL(p.url); }, []);
  useEffect(() => { document.querySelector('.panel').scrollTo(0, 0); }, [!!groups, total > 0]);

  const choose = async (files) => {
    files = [...files]; if (!files.length) return;
    setDirty(true); setTotal(files.length); setRead(0);
    let next = 0, bad = 0;
    const work = async () => {
      while (next < files.length && alive.current) {
        const file = files[next++];
        try { const p = await preparePhoto(file); p.url = URL.createObjectURL(p.thumb); photos.current.set(p.id, p); } catch (e) { console.warn(e); bad++; }
        if (alive.current) setRead((n) => n + 1);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    if (!alive.current) return;
    const all = [...photos.current.values()];
    for (const p of all) if (p.lat !== undefined && !(await nameAt(p.lat, p.lng))) { delete p.lat; delete p.lng; } // not in India
    const { stops, loose } = sortIntoStops(all), found = [];
    for (const s of stops) {
      const at = s.photos.filter((p) => p.lat !== undefined), place = await nameAt(middle(at.map((p) => p.lat)), middle(at.map((p) => p.lng)));
      const home = into?.stops.find((m) => km(m.lat, m.lng, place.lat, place.lng) < 3 && (!m.date || !s.date || Math.abs(new Date(m.date) - new Date(s.date)) <= 864e5));
      const last = found.at(-1);
      if (last && last.place.name === place.name && last.date === s.date) { last.photos.push(...s.photos.map((p) => p.id)); continue; }
      found.push({ key: uid(), photos: s.photos.map((p) => p.id), place, date: s.date, home: home?.id });
    }
    if (!alive.current) return;
    setGroups([...found, ...loose.map((g) => ({ key: uid(), photos: g.photos.map((p) => p.id), place: null, date: g.date }))]);
    if (all.length) buzz('done');
    if (!all.length) { setTotal(0); setGroups(null); setDirty(false); }
    if (bad) say(`${plural(bad, 'photo')} couldn’t be opened. Try saving ${bad === 1 ? 'it' : 'them'} as JPG first.`);
  };
  useAwake(total > 0 && !groups);
  useEffect(() => { if (!into) takeShared().then((f) => { if (alive.current) choose(f); }).catch(console.warn); }, []); // sent from the phone's gallery
  const change = (key, with_) => setGroups((l) => l.map((g) => (g.key === key ? { ...g, ...with_ } : g)));
  /** Puts the photos of one group into another. */
  const join = (from, to) => setGroups((l) => { const g = l.find((x) => x.key === from); return l.filter((x) => x.key !== from).map((x) => (x.key === to ? { ...x, photos: [...x.photos, ...g.photos], date: x.date || g.date } : x)); });

  if (!total) return html`<div class="sheet view bring"><header class="head"><button class="round" aria-label="Back" onClick=${onCancel}><${Icon} n="back" /></button><h1>${into ? `Add to ${into.name}` : 'Add a trip'}</h1></header>
    <p>Choose all the photos from your trip, even hundreds. Safarnama reads where and when each one was taken and sorts them into stops.</p>
    <label class="drop big"><${Icon} n="images" />Choose your trip photos<input id="many" type="file" accept="image/*" multiple onChange=${(e) => { choose(e.target.files); e.target.value = ''; }} /></label>
    <p>Your photos stay on this device.</p>
    <details><summary>On a phone? Keep the location switched on</summary><p>iPhone: while choosing photos, tap Options and turn on Location. Android: if places are missing, choose the photos from the Files app instead. If your phone still hides the place, we sort by day and you tell us where.</p></details>
    <button class="soft wide" onClick=${onOne}><${Icon} n="pen-nib" />Write about one place instead</button></div>`;

  if (!groups) return html`<div class="sheet view bring"><h1>Looking through your photos</h1><div class="pile" aria-hidden="true">${[...photos.current.values()].slice(-6).map((p, i) => html`<img key=${p.id} src=${p.url} alt="" style=${`--turn:${((parseInt(p.id.slice(0, 2), 16) % 17) - 8)}deg`} />`)}</div>
    <div class="way" aria-hidden="true"><${Bus} style=${`left:${(read / total) * 100}%`} /></div><p role="status">Photo ${Math.min(read + 1, total)} of ${total}</p><button class="soft wide" onClick=${onCancel}>Cancel</button></div>`;

  const kept = groups.filter((g) => !g.out), placed = kept.filter((g) => g.place), lost = kept.filter((g) => !g.place), count = (l) => l.reduce((n, g) => n + g.photos.length, 0);
  const save = async () => {
    setSaving(true);
    const trip = into ?? newTrip(name.trim()), made = [], grown = new Map();
    placed.forEach((g, i) => {
      const old = g.home && into.stops.find((m) => m.id === g.home);
      if (old) { const now = grown.get(old.id) ?? old; grown.set(old.id, { ...now, photos: [...now.photos, ...g.photos] }); }
      else made.push({ id: g.key, created: Date.now() + i, title: g.place.name, story: '', tips: '', date: g.date, place: g.place.name, state: g.place.state, lat: g.place.lat, lng: g.place.lng, photos: g.photos, trip: trip.id });
    });
    const ids = new Set(placed.flatMap((g) => g.photos));
    const ok = await onSave(trip, !into, [...made, ...grown.values()], [...photos.current.values()].filter((p) => ids.has(p.id)).map(({ id, blob, thumb }) => ({ id, blob, thumb })), order && line.map((s) => s.id));
    if (!ok && alive.current) setSaving(false);
  };
  // The whole trip as it will be: the stops it had and the new ones.
  const line = arranged([...(into?.stops ?? []), ...placed.filter((g) => !g.home).map((g, i) => ({ id: g.key, date: g.date, created: Date.now() + i, g }))], order ?? into?.order);
  const strip = (g) => html`<div class="grid">${g.photos.slice(0, g.photos.length > 4 ? 3 : 4).map((id) => html`<img key=${id} src=${photos.current.get(id).url} alt="" />`)}${g.photos.length > 4 && html`<span>+${g.photos.length - 3}</span>`}</div>`;
  const search = (g) => html`<div class="finder"><${PlaceSearch} id=${`where-${g.key}`} onChoose=${(p) => { change(g.key, { place: p, home: undefined }); setChanging(null); }} /></div>`;
  const dates = kept.map((g) => g.date).filter(Boolean).sort();
  return html`<div class="sheet view bring sorting"><header><h1>${placed.length ? `We found ${plural(placed.length, 'stop')} in your ${plural(count(kept), 'photo')}` : `Where were these ${plural(count(kept), 'photo')} taken?`}</h1>
      <p>${placed.length ? 'Sorted by where and when you took them.' : 'Your photos don’t say where they were taken, so we sorted them by day.'} ${dates.length > 0 && `${dateRange(dates[0], dates.at(-1))}.`}</p></header>
    ${lost.map((g) => html`<section class="tips lost" key=${g.key}><h2>${plural(g.photos.length, 'photo')}, ${day(g.date)}</h2>${strip(g)}<p>Where was this?</p>
      ${placed.length > 0 && html`<div class="row">${placed.filter((x, i) => placed.findIndex((y) => y.place.name === x.place.name) === i).slice(0, 6).map((x) => html`<button class="soft" onClick=${() => join(g.key, (placed.find((y) => y.place.name === x.place.name && y.date === g.date) ?? x).key)}>${x.place.name}</button>`)}</div>`}
      ${search(g)}<button class="soft" onClick=${() => change(g.key, { out: true })}>Leave these out</button></section>`)}
    <ol class="line">${placed.map((g, i) => html`<li key=${g.key}><div class="sidehead"><b class="board mini">${g.place.name}</b><span>${day(g.date).replace(/ \d{4}$/, '')}</span></div>
      <p>${g.place.state}${g.home && `. Joins ${into.stops.find((m) => m.id === g.home).title}`}</p>${strip(g)}
      ${changing === g.key ? search(g) : html`<div class="row"><button class="soft" onClick=${() => setChanging(g.key)}>Change place</button>
        ${i > 0 && html`<button class="soft" onClick=${() => join(g.key, placed[i - 1].key)}>Join with ${placed[i - 1].place.name}</button>`}<button class="soft" onClick=${() => change(g.key, { out: true })}>Leave out</button></div>`}</li>`)}</ol>
    ${groups.some((g) => g.out) && html`<button class="soft wide" onClick=${() => setGroups((l) => l.map((g) => ({ ...g, out: false })))}>Bring back what I left out</button>`}
    ${line.length > 1 && html`<section class="ordering"><h2>The order of your trip</h2><p>Not quite how it went? Drag a stop by its lines to where it belongs.</p>
      <${Arrange} items=${line.map((s) => (s.g ? { key: s.id, name: s.g.place.name, note: day(s.g.date), tag: into && 'New', pic: html`<img src=${photos.current.get(s.g.photos[0]).url} alt="" />` } : { key: s.id, name: s.place, note: day(s.date), pic: html`<${Pic} m=${s} />` }))} onChange=${setOrder} /></section>`}
    ${!into && html`<label class="field">Name this trip<input id="tripname" maxlength="120" placeholder="You can do this later" value=${name} onInput=${(e) => setName(e.target.value)} /></label>`}
    <div class="save">${lost.length > 0 && placed.length > 0 && html`<p role="status">${plural(count(lost), 'photo')} without a place won’t be added.</p>`}
      <button class="soft" onClick=${onCancel}>Cancel</button><button class="main" disabled=${!placed.length || saving} onClick=${save}>${saving ? 'Saving…' : into ? 'Add to trip' : 'Looks right'}</button></div>
  </div>`;
}
