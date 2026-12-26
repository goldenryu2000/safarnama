// Plays the person's travels on the map: the bus drives from stop to stop in date order.
import { html, useEffect, useMemo, useState } from '../vendor/preact-htm.mjs';
import { Icon, Photo } from './ui.js';
import { inOrder, km, niceDate, plural } from './util.js';

const HOLD = 3200; // how long each stop's card stays, in ms

export function Replay({ memories, name, map, onClose, onRead }) {
  const years = useMemo(() => [...new Set(memories.filter((m) => m.date).map((m) => m.date.slice(0, 4)))].sort(), [memories]);
  const [year, setYear] = useState(''), [i, setI] = useState(0), [arrived, setArrived] = useState(-1), [paused, setPaused] = useState(false), [round, setRound] = useState(0);
  const stops = useMemo(() => inOrder(memories).filter((m) => m.date.startsWith(year)), [memories, year]);
  const end = i >= stops.length, stop = stops[Math.min(i, stops.length - 1)];
  const travelled = (n) => stops.slice(0, n + 1).reduce((s, m, j) => (j ? s + km(stops[j - 1].lat, stops[j - 1].lng, m.lat, m.lng) : 0), 0);

  useEffect(() => { // drive to stop i
    if (end) { map.overview(stops); return; }
    const trip = new AbortController();
    map.show(stops.slice(0, i));
    map.drive(stops.slice(0, i + 1), trip.signal).then((there) => {
      if (!there) return;
      map.show(stops.slice(0, i + 1));
      setArrived(i);
    });
    return () => trip.abort();
  }, [i, year, round]);
  useEffect(() => { // rest there, then carry on
    if (arrived !== i || paused || end) return;
    const t = setTimeout(() => setI(i + 1), HOLD);
    return () => clearTimeout(t);
  }, [arrived, i, paused, end, year, round]);
  useEffect(() => () => map.endDrive(), []);

  const again = (y = year) => { setYear(y); setArrived(-1); setI(0); setPaused(false); setRound((r) => r + 1); };
  const jump = (n) => { setArrived(-1); setI(n); };
  const far = Math.round(travelled(Math.min(arrived < i ? i - 1 : i, stops.length - 1))).toLocaleString('en-IN');
  return html`<section class="replay" aria-label="Replay of your travels">
    <div class="player">
      ${end ? html`<div class="finale"><h2>${name ?? 'What a journey'}</h2>
          <dl><div><dd>${stops.length}</dd><dt>${stops.length === 1 ? 'stop' : 'stops'}</dt></div><div><dd>${new Set(stops.map((m) => m.state)).size}</dd><dt>of 36 states</dt></div><div><dd>${far}</dd><dt>km in straight lines</dt></div></dl></div>`
      : arrived === i ? html`<button class="halt" key=${stop.id} onClick=${() => onRead(stop.id)}>
          ${stop.photos[0] ? html`<${Photo} id=${stop.photos[0]} />` : html`<span class="letter">${[...stop.title][0]}</span>`}
          <span><b>${stop.title}</b><span>${stop.place === stop.title ? stop.state : `${stop.place}, ${stop.state}`}</span><span>${niceDate(stop.date)}</span></span></button>`
      : html`<p class="onway">${i ? html`On the way to <b>${stop.place}</b>` : html`Starting from <b>${stop.place}</b>`}</p>`}
      <div class="bar" aria-hidden="true"><i style=${`width:${(Math.min(end ? i : arrived === i ? i + 1 : i, stops.length) / stops.length) * 100}%`}></i></div>
      ${!end && html`<p class="tally"><span>Stop ${i + 1} of ${stops.length}</span><span>${far} km so far</span></p>`}
      <div class="row">
        ${end ? html`<button class="main" onClick=${() => again()}><${Icon} n="play" />Play again</button>` : html`
          <button class="round" aria-label="Previous stop" disabled=${i === 0} onClick=${() => jump(i - 1)}><${Icon} n="back" /></button>
          <button class="main" onClick=${() => setPaused(!paused)}><${Icon} n=${paused ? 'play' : 'pause'} />${paused ? 'Carry on' : 'Pause'}</button>
          <button class="round fwd" aria-label="Next stop" onClick=${() => jump(i + 1)}><${Icon} n="back" /></button>`}
        <button class="soft" onClick=${onClose}>Close</button>
      </div>
      ${!name && years.length > 1 && html`<div class="years" role="group" aria-label="Which travels">${['', ...years].map((y) => html`<button class="soft" aria-pressed=${y === year} onClick=${() => again(y)}>${y || 'All years'}</button>`)}</div>`}
      <p class="sr" role="status">${arrived === i && !end ? `Arrived at ${stop.place}` : end ? `Finished: ${plural(stops.length, 'stop')}` : ''}</p>
    </div>
  </section>`;
}
