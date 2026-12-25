// The place search box, used when writing and when exploring.
import { html, useEffect, useState } from '../vendor/preact-htm.mjs';
import { searchPlaces } from './places.js';
import { Icon } from './ui.js';

export function PlaceSearch({ id, start = '', inputRef, invalid, onChoose }) {
  const [q, setQ] = useState(start), [found, setFound] = useState([]), [done, setDone] = useState(true);
  useEffect(() => {
    const stop = new AbortController();
    setDone(false);
    searchPlaces(q, (list, finished) => { setFound(list); setDone(finished); }, stop.signal);
    return () => stop.abort();
  }, [q]);
  const typed = q.trim().length > 1;
  const pick = (p) => { setQ(''); onChoose({ name: p.name, state: p.state, lat: p.lat, lng: p.lng }); };
  return html`<div class="search"><${Icon} n="search" /><input id=${id} ref=${inputRef} type="search" autocomplete="off" aria-label="Place" placeholder="Town, village or famous place" value=${q}
      aria-invalid=${!!invalid} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0]) pick(found[0]); } }} /></div>
    ${found.length > 0 && html`<ul class="found">${found.map((p) => html`<li key=${`${p.name}${p.lat}${p.lng}`}><button type="button" onClick=${() => pick(p)}><b>${p.name}</b><span>${p.near && `near ${p.near}, `}${p.state}</span></button></li>`)}</ul>`}
    ${typed && !done && html`<p role="status">Looking in every village…</p>`}
    ${typed && done && (found.length ? found.length > 6 && html`<p>Not the right one? Add the state, like “${q.trim()} ${found[0].state}”.</p>`
      : html`<p role="status">We couldn’t find “${q.trim()}”. Try another spelling, or tap the spot on the map.</p>`)}`;
}
