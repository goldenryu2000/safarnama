// Plays the person's travels: the bus drives through the hills from stop to stop, and their photos open at each one.
import { html, useEffect, useMemo, useState } from '../vendor/preact-htm.mjs';
import { Scene } from './scene.js';
import { Icon, Photo, warm, Word } from './ui.js';
import { buzz, useAwake } from './device.js';
import { km, niceDate, plural } from './util.js';

const HOLD = 3600, EACH = 2800; // how long a stop stays, and each of its photos, in ms
const shots = (m) => m.photos.slice(0, 4), first = (t) => { const s = t.split(/\n/)[0]; return s.length > 170 ? `${s.slice(0, s.lastIndexOf(' ', 160))}…` : s; };

/** A stop's photos, one after another, each moving slowly. */
function Slides({ m, paused }) {
  const [n, setN] = useState(0), list = shots(m);
  useEffect(() => { if (paused || list.length < 2) return; const t = setInterval(() => setN((x) => (x + 1) % list.length), EACH); return () => clearInterval(t); }, [paused, m.id]);
  return html`<span class="slides">${list.length ? list.map((id, i) => html`<span key=${id} class=${i === n ? 'on' : ''}><${Photo} id=${id} size="full" /></span>`) : html`<${Scene} place=${m.place} state=${m.state} seed=${m.id} />`}</span>`;
}

export function Replay({ memories, name, map, busy, onClose, onRead, onPoster }) {
  const years = useMemo(() => [...new Set(memories.filter((m) => m.date).map((m) => m.date.slice(0, 4)))].sort(), [memories]);
  const [year, setYear] = useState(''), [i, setI] = useState(0), [arrived, setArrived] = useState(-1), [paused, setPaused] = useState(false), [round, setRound] = useState(0);
  const stops = useMemo(() => memories.filter((m) => m.date.startsWith(year)), [memories, year]); // already in order
  const end = i >= stops.length, stop = stops[Math.min(i, stops.length - 1)];
  const travelled = (n) => stops.slice(0, n + 1).reduce((s, m, j) => (j ? s + km(stops[j - 1].lat, stops[j - 1].lng, m.lat, m.lng) : 0), 0);

  useEffect(() => { // drive to stop i
    if (end) { map.overview(stops); return; }
    const trip = new AbortController(); shots(stop).forEach(warm);
    map.show(stops.slice(0, i));
    map.drive(stops.slice(0, i + 1), trip.signal).then((there) => {
      if (!there) return;
      map.show(stops.slice(0, i + 1));
      setArrived(i); buzz('arrive');
    });
    return () => trip.abort();
  }, [i, year, round]);
  useEffect(() => { // rest there, then carry on
    if (arrived !== i || paused || end) return;
    const t = setTimeout(() => setI(i + 1), Math.max(HOLD, shots(stop).length * EACH));
    return () => clearTimeout(t);
  }, [arrived, i, paused, end, year, round]);
  useEffect(() => () => map.endDrive(), []);
  useEffect(() => { // wait for whoever looks away
    const away = () => { if (document.hidden) setPaused(true); };
    document.addEventListener('visibilitychange', away); return () => document.removeEventListener('visibilitychange', away);
  }, []);

  useAwake(!paused && !end);
  const again = (y = year) => { setYear(y); setArrived(-1); setI(0); setPaused(false); setRound((r) => r + 1); };
  const jump = (n) => { setArrived(-1); setI(n); };
  const far = Math.round(travelled(Math.min(arrived < i ? i - 1 : i, stops.length - 1)));
  const title = name ?? (year ? `My travels in ${year}` : 'All my travels');
  const poster = () => onPoster({ id: `replay${year}`, name: title, stops, start: stops[0].date, end: stops.at(-1).date, cover: stops.findLast((m) => m.photos[0])?.photos[0], states: [...new Set(stops.map((m) => m.state))], km: travelled(stops.length) });
  return html`<section class="replay" aria-label="Replay of your travels">
    ${arrived === i && !end && html`<button class="halt" key=${stop.id} onClick=${() => onRead(stop.id)}><${Slides} m=${stop} paused=${paused} />
        <span class="say"><b class="board mini">${stop.place}</b><strong>${stop.title === stop.place ? stop.state : stop.title}</strong><span>${niceDate(stop.date)}</span>${stop.story && html`<span class="first">${first(stop.story)}</span>`}</span></button>`}
    <div class="player">
      ${end ? html`<div class="finale" key="finale"><header><h2>${title}</h2><${Word} how="melt" /></header>
          <dl><div><dd>${stops.length}</dd><dt>${stops.length === 1 ? 'stop' : 'stops'}</dt></div><div><dd>${new Set(stops.map((m) => m.state)).size}</dd><dt>of 36 states</dt></div><div><dd>${far.toLocaleString('en-IN')}</dd><dt>km, stop to stop</dt></div></dl></div>`
      : arrived !== i && html`<p class="onway" key="onway">${i ? html`On the way to <b>${stop.place}</b>` : html`Starting from <b>${stop.place}</b>`}</p>`}
      ${!end && html`<div class="sofar" key="sofar"><div class="bar" aria-hidden="true"><i style=${`width:${((arrived === i ? i + 1 : i) / stops.length) * 100}%`}></i></div>
        <p class="tally"><span>Stop ${i + 1} of ${stops.length}</span><span>${far.toLocaleString('en-IN')} km so far</span></p></div>`}
      <div class="row" key=${end ? 'after' : 'during'}>
        ${end ? html`<button class="main" disabled=${busy} onClick=${poster}><${Icon} n="share" />${busy ? 'Drawing it…' : 'Share picture'}</button><button class="soft" onClick=${() => again()}><${Icon} n="play" />Play again</button>` : html`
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
