// The place search box, used when writing and when exploring.
import { touch } from './media.js';
import { html, useEffect, useState } from '../vendor/preact-htm.mjs';
import { searchPlaces } from './places.js';
import { SearchBox } from './ui.js';

/** On a phone the keyboard covers half the screen: the box goes to the top, so that what it finds can be seen. */
const toTop = (e) => { const box = e.currentTarget.closest('.search'); if (touch.matches) setTimeout(() => box.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250); };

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
  return html`<${SearchBox} id=${id} inputRef=${inputRef} label="Town, village or famous place" autocapitalize="words" value=${q} aria-invalid=${!!invalid} onFocus=${toTop}
      onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0]) pick(found[0]); } }} />
    ${found.length > 0 && html`<ul class="found">${found.map((p) => html`<li key=${`${p.name}${p.lat}${p.lng}`}><button type="button" onClick=${() => pick(p)}><b>${p.name}</b><span>${p.near && `near ${p.near}, `}${p.state}</span></button></li>`)}</ul>`}
    ${typed && !done && html`<p role="status">Looking in every village…</p>`}
    ${typed && done && (found.length ? found.length > 6 && html`<p>Not the right one? Add the state, like “${q.trim()} ${found[0].state}”.</p>`
      : html`<p role="status">We couldn’t find “${q.trim()}”. Try another spelling, or point to it on the map.</p>`)}`;
}
