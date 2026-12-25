// Reading a safarnama: a travel story with its photos set between the paragraphs.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { Bus, Dialog, Icon, Photo } from './ui.js';
import { inOrder, km, niceDate, weave } from './util.js';

function Viewer({ m, first, onClose }) {
  const strip = useRef();
  useEffect(() => { strip.current.children[first]?.scrollIntoView({ behavior: 'instant', inline: 'center' }); }, []);
  const slide = (d) => strip.current.scrollBy({ left: d * strip.current.clientWidth, behavior: 'smooth' });
  return html`<${Dialog} className="viewer" onClose=${onClose}>
    <div class="strip" ref=${strip}>${m.photos.map((id, i) => html`<div key=${id}><${Photo} id=${id} size="full" alt=${`Photo ${i + 1} of ${m.photos.length}`} /></div>`)}</div>
    ${m.photos.length > 1 && html`<button class="round prev" aria-label="Previous photo" onClick=${() => slide(-1)}><${Icon} n="back" /></button>
      <button class="round next" aria-label="Next photo" onClick=${() => slide(1)}><${Icon} n="back" /></button>`}
    <button class="round shut" aria-label="Close photo" onClick=${onClose}><${Icon} n="close" /></button></${Dialog}>`;
}

function Neighbour({ m, from, label, onOpen }) {
  const far = Math.round(km(from.lat, from.lng, m.lat, m.lng));
  return html`<button class=${`card ${label === 'Next stop' ? 'onward' : ''}`} onClick=${() => onOpen(m.id)}>
    ${m.photos[0] ? html`<${Photo} id=${m.photos[0]} />` : html`<span class="letter">${[...m.title][0]}</span>`}
    <span><span>${label}${far > 0 && `, ${far.toLocaleString('en-IN')} km away`}</span><b>${m.title}</b><span>${niceDate(m.date)}</span></span></button>`;
}

export function Story({ m, memories, onBack, onOpen, onEdit, onDelete, onShare, onReplay, busy, children }) {
  const [zoomed, setZoomed] = useState(null);
  const order = inOrder(memories), at = order.findIndex((x) => x.id === m.id);
  const plate = (i, cls = '') => html`<button class=${`plate ${cls}`} key=${m.photos[i]} aria-label=${`Open photo ${i + 1} of ${m.photos.length}`} onClick=${() => setZoomed(i)}><${Photo} id=${m.photos[i]} size="full" /></button>`;
  return html`<article class="detail">
    <div class="topbar"><button class="soft" onClick=${onBack}><${Icon} n="back" />Back</button><div class="ride" aria-hidden="true"><${Bus} /></div></div>
    <header class=${m.photos.length ? 'opening' : 'opening plain'}>
      ${m.photos.length > 0 && plate(0, 'hero')}
      <div class="titles"><h1>${m.title}</h1>
        <p class="where"><${Icon} n="pin" />${m.place}${m.state !== m.place && `, ${m.state}`}</p>
        ${m.date && html`<p class="when">${niceDate(m.date)}${at >= 0 && order.length > 1 && html`<span>Stop ${at + 1} of ${order.length}</span>`}</p>`}</div>
    </header>
    <div class="tale">
      ${weave(m.story, m.photos.length - 1).map((b, i) => (b.text !== undefined
        ? html`<p class="para" key=${`p${i}`}>${b.text}</p>`
        : html`<div key=${`f${i}`} class=${`plates n${b.photos.length}`}>${b.photos.map((n) => plate(n + 1))}</div>`))}
      ${m.tips && html`<section class="tips"><h3>Good to know</h3><div class="story">${m.tips}</div></section>`}
      <div class="row actions">
        <button class="main" disabled=${busy} onClick=${onShare}><${Icon} n="share" />Share</button>
        <button class="soft" onClick=${onEdit}><${Icon} n="edit" />Edit</button>
        <button class="soft" onClick=${onDelete}><${Icon} n="bin" />Delete</button>
      </div>
      ${children}
      ${at >= 0 && order.length > 1 && html`<nav class="stops" aria-label="Your other stops">
        ${order[at + 1] && html`<${Neighbour} m=${order[at + 1]} from=${m} label="Next stop" onOpen=${onOpen} />`}
        ${order[at - 1] && html`<${Neighbour} m=${order[at - 1]} from=${m} label="The stop before" onOpen=${onOpen} />`}
        <button class="soft wide" onClick=${onReplay}><${Icon} n="play" />Replay my travels</button></nav>`}
    </div>
    ${zoomed !== null && html`<${Viewer} m=${m} first=${zoomed} onClose=${() => setZoomed(null)} />`}
  </article>`;
}
