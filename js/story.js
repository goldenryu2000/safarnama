// Reading a safarnama: a travel story with its photos set between the paragraphs.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { StopCard } from './home.js';
import { CREDITS } from './sample.js';
import { Scene } from './scene.js';
import { Board, Bus, Dialog, Icon, Photo, Round, TopBar } from './ui.js';
import { distance, flow, km, niceDate } from './util.js';

function Viewer({ m, first, onClose }) {
  const strip = useRef(), [n, setN] = useState(first);
  useLayoutEffect(() => { strip.current.children[first]?.scrollIntoView({ behavior: 'instant', inline: 'center' }); }, []);
  const slide = (d) => strip.current.scrollTo({ left: (n + d) * strip.current.clientWidth, behavior: 'smooth' });
  return html`<${Dialog} className="viewer" onClose=${onClose}>
    <div class="strip" ref=${strip} onScroll=${(e) => setN(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>${m.photos.map((id, i) => html`<div key=${id}><${Photo} id=${id} size="full" alt=${`Photo ${i + 1} of ${m.photos.length}`} /></div>`)}</div>
    ${m.photos.length > 1 && html`<p class="nth" role="status">${n + 1} of ${m.photos.length}</p><${Round} icon="back" cls="prev" label="Previous photo" disabled=${n <= 0} onClick=${() => slide(-1)} />
      <${Round} icon="back" cls="next" label="Next photo" disabled=${n >= m.photos.length - 1} onClick=${() => slide(1)} />`}
    <${Round} icon="close" cls="shut" label="Close photo" onClick=${onClose} /></${Dialog}>`;
}

export function Story({ m, trip, sample, onBack, onOpen, onEdit, onDelete, onShare, onReplay, busy, children }) {
  const [zoomed, setZoomed] = useState(null);
  const at = trip.stops.findIndex((x) => x.id === m.id), next = trip.stops[at + 1], before = trip.stops[at - 1];
  const away = (n) => { const d = km(n.lat, n.lng, m.lat, m.lng); return d >= 0.5 ? `, ${distance(d)} away` : ''; };
  const plate = (i, cls = '') => html`<button class=${`plate ${cls}`} key=${m.photos[i]} aria-label=${`Open photo ${i + 1} of ${m.photos.length}`} onClick=${() => setZoomed(i)}><${Photo} id=${m.photos[i]} size="full" /></button>`;
  return html`<article class="sheet detail">
    <${TopBar} onBack=${onBack}><div class="ride" aria-hidden="true"><${Bus} /></div><//>
    <header class="opening">
      ${m.photos.length ? plate(0, 'hero') : html`<div class="plate hero"><${Scene} place=${m.place} state=${m.state} seed=${m.id} /></div>`}
      <${Board} name=${m.place} state=${m.state} lat=${m.lat} lng=${m.lng} height as=${m.title === m.place ? 'h1' : 'b'} />
      ${m.title !== m.place && html`<h1>${m.title}</h1>`}
      <p class="when">${[niceDate(m.date), m.state !== m.place && m.state].filter(Boolean).join(', ')}${trip.stops.length > 1 && html`<span>Stop ${at + 1} of ${trip.stops.length}</span>`}</p>
    </header>
    <div class="tale">
      ${flow(m).map((b, i) => (b.text !== undefined
        ? html`<p class="para" key=${`p${i}`}>${b.text}</p>`
        : html`<div key=${`f${i}`} class=${`plates n${b.photos.length}`}>${b.photos.map((id) => plate(m.photos.indexOf(id)))}</div>`))}
      ${!m.story && !sample && html`<button class="soft wide" onClick=${onEdit}><${Icon} n="pen-nib" />Add your words</button>`}
      ${m.tips && html`<section class="tips"><h3>Good to know</h3><div class="story">${m.tips}</div></section>`}
      ${(next || before) && html`<nav class="stops" aria-label="Other stops on this trip">
        ${next && html`<div class="onward"><${StopCard} m=${next} note=${`Next stop${away(next)}`} onOpen=${onOpen} /></div>`}
        ${before && html`<${StopCard} m=${before} note=${`The stop before${away(before)}`} onOpen=${onOpen} />`}
        <button class="soft wide" onClick=${onReplay}><${Icon} n="play" />Replay this trip</button></nav>`}
      ${sample ? html`<p class="credit"><small>Photos: ${m.photos.map((id, i) => html`${i > 0 && ', '}<a href=${CREDITS[id][2]} target="_blank" rel="noopener noreferrer">${CREDITS[id][0]}</a> (${CREDITS[id][1]})`)}, Wikimedia Commons, made smaller. The story is an example.</small></p>` : html`<div class="row actions">
        <button class="main" disabled=${busy} onClick=${onShare}><${Icon} n="share" />Share</button>
        <button class="soft" onClick=${onEdit}><${Icon} n="edit" />Edit</button>
        <button class="soft" onClick=${onDelete}><${Icon} n="bin" />Delete</button>
      </div>`}
      ${children}
    </div>
    ${zoomed !== null && html`<${Viewer} m=${m} first=${zoomed} onClose=${() => setZoomed(null)} />`}
  </article>`;
}
