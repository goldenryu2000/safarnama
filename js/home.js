// The map's sheet, the list of trips, and one trip.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { Arrange } from './arrange.js';
import { dateRange } from './trips.js';
import { RouteMark, Scene } from './scene.js';
import { Dialog, Icon, Photo } from './ui.js';
import { fold, inOrder, niceDate, plural } from './util.js';

export const Pic = ({ m }) => (m.photos[0] ? html`<${Photo} id=${m.photos[0]} />` : html`<${Scene} cls="thumb" place=${m.place} state=${m.state} seed=${m.id} />`);

/** On a phone: the top edge of the sheet over the map. The sheet scrolls like any page; this and the Map button do the same for people who tap. */
function Pull() {
  const ref = useRef(), [up, setUp] = useState(false), parts = () => [ref.current.closest('.panel'), ref.current.closest('.sheet')];
  useEffect(() => {
    const [panel, sheet] = parts(), moved = () => setUp(panel.scrollTop > Math.min(sheet.offsetTop, panel.scrollHeight - panel.clientHeight) * 0.6);
    panel.addEventListener('scroll', moved, { passive: true }); return () => panel.removeEventListener('scroll', moved);
  }, []);
  const slide = () => { const [panel, sheet] = parts(); panel.scrollTo({ top: up ? 0 : sheet.offsetTop, behavior: 'smooth' }); };
  return html`<button class="pull" ref=${ref} aria-expanded=${up} aria-label=${up ? 'Show the map' : 'Show more'} onClick=${slide}></button>
    ${up && html`<button class="mappill" onClick=${slide}><${Icon} n="map" />Map</button>`}`;
}

export function StopCard({ m, onOpen, note }) {
  return html`<button class="card" onClick=${(e) => onOpen(m.id, e)}><${Pic} m=${m} />
    <span>${note && html`<span>${note}</span>`}<b>${m.title}</b><span>${m.place === m.title ? m.state : m.place}</span><span>${niceDate(m.date)}</span></span></button>`;
}

export function TripCard({ t, onTrip }) {
  const m = t.stops[Math.floor(t.stops.length / 2)];
  return html`<button class="tripcard" onClick=${() => onTrip(t.id)}>
    ${t.cover ? html`<${Photo} id=${t.cover} size="full" />` : html`<${Scene} place=${m.place} state=${m.state} seed=${t.id} />`}<${RouteMark} stops=${t.stops} />
    <span><b>${t.name}</b><span>${dateRange(t.start, t.end)}, ${plural(t.stops.length, 'stop')}</span></span></button>`;
}

export function Draft({ draft, onResume, onDiscard }) {
  return html`<div class="tips"><h2>You were writing something</h2><p>${draft.f.title || draft.place?.name || draft.f.story.slice(0, 60) || 'An unfinished safarnama'}${draft.photos ? '. Photos you had just added need adding again.' : ''}</p>
    <div class="row"><button class="main" onClick=${onResume}>Continue</button><button class="soft" onClick=${onDiscard}>Discard</button></div></div>`;
}

export function Home({ trips, stops, sample, onTrip, onReplay, onBring, onTrips, foot, children }) {
  const states = new Set(stops.map((m) => m.state)).size, [latest, ...rest] = trips;
  if (!latest) return html`<div class="sheet view home"><${Pull} />${children}<div class="empty"><h1>Where have you been?</h1>
    <p>Choose the photos from a trip. Safarnama sorts them into places and puts them on your map.</p>
    <button class="main wide" onClick=${onBring}><${Icon} n="images" />Add your first trip</button>
    <h2>See how it looks</h2><${TripCard} t=${sample} onTrip=${onTrip} /><button class="soft wide" onClick=${() => onReplay(sample.id)}><${Icon} n="play" />Play the example trip</button>
    <p>Or tap anywhere on the map to learn about it and start there.</p></div>${foot}</div>`;
  return html`<div class="sheet view home"><${Pull} />${children}
    <div class="latest"><${TripCard} t=${latest} onTrip=${onTrip} />
      ${latest.stops.length > 1 && html`<button class="soft wide replaybtn" onClick=${() => onReplay(latest.id)}><${Icon} n="play" /><span>Replay this trip</span></button>`}</div>
    <div class="progress"><p><b>${states}</b> of 36 states and territories visited</p><div class="bar"><i style=${`width:${(states / 36) * 100}%`}></i></div></div>${foot}
    ${rest.length > 0 && html`<h2>Earlier trips</h2>${rest.slice(0, 3).map((t) => html`<${TripCard} key=${t.id} t=${t} onTrip=${onTrip} />`)}
      ${rest.length > 3 && html`<button class="soft wide" onClick=${onTrips}>See all ${trips.length} trips</button>`}
      ${inOrder(stops).length > 1 && html`<button class="soft wide" onClick=${() => onReplay()}><${Icon} n="path" />Replay all my travels</button>`}`}
  </div>`;
}

export function Trips({ trips, stops, onTrip, onOpen, onBring, onFind, onSettings }) {
  const [q, setQ] = useState(''), words = fold(q).split(/\s+/).filter(Boolean);
  const nameOf = Object.fromEntries(trips.map((t) => [t.id, t.name]));
  const found = words.length ? stops.filter((m) => words.every((w) => fold(`${m.title} ${m.place} ${m.state} ${m.story} ${m.tips} ${niceDate(m.date)} ${nameOf[m.trip]}`).includes(w))) : [];
  let year;
  return html`<div class="sheet view trips"><header class="head"><h1>Your trips</h1><button class="round" aria-label="Settings" onClick=${onSettings}><${Icon} n="gear" /></button></header>
    ${stops.length > 3 && html`<label class="search"><${Icon} n="search" /><input id="find" type="search" placeholder="Search your trips" aria-label="Search your trips" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>`}
    ${words.length > 0 ? html`${found.length ? html`<ul class="cards">${found.map((m) => html`<li key=${m.id}><${StopCard} m=${m} onOpen=${onOpen} /></li>`)}</ul>`
        : html`<p>Nothing in your trips mentions “${q}”.</p><button class="soft wide" onClick=${() => onFind(q)}><${Icon} n="search" />Find “${q}” on the map</button>`}`
      : trips.length ? html`<ul class="triplist">${trips.map((t) => {
          const y = t.start.slice(0, 4), head = y !== year && html`<li key=${`y${y}`}><h2>${(year = y) || 'No date'}</h2></li>`;
          return [head, html`<li key=${t.id}><${TripCard} t=${t} onTrip=${onTrip} /></li>`];
        })}</ul>`
      : html`<div class="empty"><p>Your trips will be kept here.</p></div>`}
    <button class=${`${trips.length ? 'soft' : 'main'} wide`} onClick=${onBring}><${Icon} n="plus" />Add a trip</button>
  </div>`;
}

function Name({ t, onSave, onClose }) {
  const [v, setV] = useState(t.title);
  return html`<${Dialog} className="ask" onClose=${onClose}><form onSubmit=${(e) => { e.preventDefault(); onSave(e.currentTarget.querySelector('input').value.trim()); }}>
    <h2>Name this trip</h2><div class="field"><input id="tripname" maxlength="120" aria-label="Trip name" placeholder=${t.name} value=${v} onInput=${(e) => setV(e.target.value)} /></div>
    <div class="row"><button class="main">Save name</button><button type="button" class="soft" onClick=${onClose}>Cancel</button></div></form></${Dialog}>`;
}

export function Trip({ t, trips, busy, sample, onPoster, onBack, onOpen, onReplay, onShare, onRename, onAdd, onMove, onDelete, onArrange, arranging }) {
  const [naming, setNaming] = useState(false), [fixing, setFixing] = useState(!!arranging), [moving, setMoving] = useState(null);
  const list = useRef();
  useEffect(() => { if (fixing) list.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [fixing]);
  return html`<div class="sheet view trip">
    <${Pull} />
    ${sample && html`<p class="example">This is an example, to show how a trip looks. It isn’t in your journal.</p>`}
    <header class="head"><button class="round" aria-label="Trips" onClick=${onBack}><${Icon} n="back" /></button><div><h1>${t.name}</h1>
      <p>${dateRange(t.start, t.end)}. ${plural(t.stops.length, 'stop')}${t.km >= 2 && `, ${Math.round(t.km).toLocaleString('en-IN')} km`}</p></div></header>
    <div class="row">${t.stops.length > 1 && html`<button class="main" onClick=${() => onReplay(t.id)}><${Icon} n="play" />Replay</button>`}
      ${!sample && html`<button class=${t.stops.length > 1 ? 'soft' : 'main'} disabled=${busy} onClick=${onShare}><${Icon} n="share" />Share trip</button>`}
      <button class="soft" disabled=${busy} onClick=${() => onPoster(t)}><${Icon} n="images" />Picture</button></div>
    ${fixing ? html`<section class="ordering" ref=${list}><h2>Arrange the stops</h2><p>Drag a stop by its lines to where it belongs. The route on the map follows.</p>
      <${Arrange} items=${t.stops.map((m) => ({ key: m.id, name: m.place, note: niceDate(m.date) || 'No date', pic: html`<${Pic} m=${m} />` }))} onChange=${onArrange}
        more=${(id) => html`<button class="soft" onClick=${() => setMoving(t.stops.find((m) => m.id === id))}>To another trip</button>`} />
      <div class="row"><button class="main" onClick=${() => setFixing(false)}>Done</button>${t.order && html`<button class="soft" onClick=${() => onArrange(null)}>Put back in date order</button>`}</div></section>`
    : html`<ol class="line">${t.stops.map((m) => html`<li key=${m.id}>
      <button class="halte" onClick=${(e) => onOpen(m.id, e)}><span class="sidehead"><b class="board mini">${m.place}</b><span>${niceDate(m.date).replace(/ \d{4}$/, '')}</span></span>
        ${m.title !== m.place && html`<strong>${m.title}</strong>`}
        ${m.photos.length > 0 && html`<span class="grid">${m.photos.slice(0, m.photos.length > 4 ? 3 : 4).map((id) => html`<${Photo} key=${id} id=${id} />`)}${m.photos.length > 4 && html`<span>+${m.photos.length - 3}</span>`}</span>`}
        ${!m.story && !sample && html`<span class="nudge"><${Icon} n="pen-nib" />Add your words</span>`}</button></li>`)}</ol>`}
    ${fixing ? '' : sample ? html`<button class="main wide" onClick=${onAdd}><${Icon} n="images" />Add your own trip</button>` : html`<button class="soft wide" onClick=${onAdd}><${Icon} n="plus" />Add to this trip</button>
    <div class="row"><button class="soft" onClick=${() => setNaming(true)}><${Icon} n="edit" />Rename</button>
      <button class="soft" aria-pressed=${fixing} onClick=${() => setFixing(!fixing)}><${Icon} n="path" />Arrange</button>
      <button class="soft" onClick=${onDelete}><${Icon} n="bin" />Delete trip</button></div>`}
    ${naming && html`<${Name} t=${t} onClose=${() => setNaming(false)} onSave=${(v) => { setNaming(false); onRename(v); }} />`}
    ${moving && html`<${Dialog} className="ask" onClose=${() => setMoving(null)}><h2>Move “${moving.place}” to</h2><div class="choices">
      ${t.stops.length > 1 && html`<button class="soft wide" onClick=${() => { setMoving(null); onMove(moving, null); }}><${Icon} n="plus" />A trip of its own</button>`}
      ${trips.filter((x) => x.id !== t.id).map((x) => html`<button class="soft wide" onClick=${() => { setMoving(null); onMove(moving, x.id); }}>${x.name}</button>`)}
      <button class="soft wide" onClick=${() => setMoving(null)}>Cancel</button></div></${Dialog}>`}
  </div>`;
}
