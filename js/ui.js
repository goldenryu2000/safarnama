// The pieces every screen is made of. Use these before making new ones.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { APP } from './config.js';
import { heightAt } from './height.js';
import { ICONS } from './icons.js';
import { keepTurning, logo, word } from './mark.js';
import { inHindi, stateInHindi } from './places.js';
import * as store from './store.js';
import { number } from './util.js';

const NAMES = { back: 'arrow-left', close: 'x', search: 'magnifying-glass', pin: 'map-pin', photo: 'camera', map: 'map-trifold', trips: 'suitcase-rolling', edit: 'pencil-simple', bin: 'trash', share: 'share-network', next: 'caret-right', copy: 'floppy-disk', open: 'folder-open', gps: 'gps-fix', calendar: 'calendar-blank', save: 'download-simple' };
export const Icon = ({ n }) => html`<svg class="icon" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[NAMES[n] ?? n] }} />`;

/** A round button with only an icon; `label` says what it does. */
export const Round = ({ icon, label, cls = '', ...rest }) => html`<button type="button" class=${`round ${cls}`} aria-label=${label} ...${rest}><${Icon} n=${icon} /></button>`;
/** The top of a page: its title, and the way back if it isn't in the dock. Anything inside goes under the title. */
export const Head = ({ title, onBack, back = 'Back', children }) => html`<header class="head">${onBack && html`<${Round} icon="back" label=${back} onClick=${onBack} />`}${children ? html`<div><h1>${title}</h1>${children}</div>` : html`<h1>${title}</h1>`}</header>`;
/** A page in the panel. `name` is its class. */
export const Page = ({ name, children }) => html`<div class=${`sheet view ${name}`}>${children}</div>`;
/** The bar that stays at the top while reading. */
export const TopBar = ({ onBack, children }) => html`<div class="topbar"><button class="soft" onClick=${onBack}><${Icon} n="back" />Back</button>${children}</div>`;
/** A search box. Takes everything an input takes. */
export const SearchBox = ({ label, inputRef, ...rest }) => html`<label class="search"><${Icon} n="search" /><input type="search" ref=${inputRef} autocomplete="off" autocorrect="off" spellcheck=${false} enterkeyhint="search" aria-label=${label} placeholder=${label} ...${rest} /></label>`;
/** How far along something is, from 0 to 1. */
export const Bar = ({ part }) => html`<div class="bar" aria-hidden="true"><i style=${`width:${part * 100}%`}></i></div>`;

/** A place name written like an Indian railway station board. */
export function Board({ name, state, lat, lng, height, as = 'b' }) {
  const [m, setM] = useState(null);
  useEffect(() => { let on = true; setM(null); if (height) heightAt(lat, lng).then((h) => on && setM(h)).catch(() => {}); return () => { on = false; }; }, [lat, lng, height]);
  const hindi = inHindi(name, state, lat, lng), long = name.split(/\s/).some((w) => w.length > 12);
  return html`<div class=${`board ${long ? 'long' : ''}`}>${hindi && html`<span lang="hi">${hindi}</span>`}<${as}>${name}</${as}>
    ${(height || !hindi) && html`<small>${!hindi && html`<span lang="hi">${stateInHindi(state)}</span>${height ? ' · ' : ''}`}${!height ? '' : m === null ? state : `About ${number(Math.round(m / 10) * 10)} m above sea level`}</small>`}</div>`;
}

// --- photos on screen -------------------------------------------------------
const urls = new Map();
function photoUrl(id, size) {
  const key = size + id;
  if (!urls.has(key)) urls.set(key, (size === 'full' ? store.getPhoto(id) : store.getThumb(id)).then((b) => { if (b) return URL.createObjectURL(b); urls.delete(key); }));
  return urls.get(key);
}
/** Gets a photo ready before it is needed. */
export const warm = (id) => { photoUrl(id, 'full'); };
export function forget(ids) {
  for (const id of ids) for (const k of ['full' + id, 'thumb' + id]) {
    urls.get(k)?.then((u) => u && URL.revokeObjectURL(u)); urls.delete(k);
  }
}
export function Photo({ id, size = 'thumb', alt = '' }) {
  const [src, set] = useState(null), [gone, setGone] = useState(false);
  useEffect(() => { let on = true; if (size === 'full') photoUrl(id, 'thumb').then((u) => on && set((now) => now ?? u)); // something to see at once
    photoUrl(id, size).then((u) => on && (u ? set(u) : setGone(true))); return () => { on = false; }; }, [id, size]);
  return html`<img src=${src ?? undefined} alt=${alt} class=${src || gone ? '' : 'waiting'} />`;
}

/** Every photo currently shown, for use after a copy replaces them. */
export const shownPhotos = () => [...urls.keys()].map((k) => k.replace(/^(full|thumb)/, ''));

/** The bus, as markup, because the map needs it outside the interface too. */
export const BUS = `<g class="busbody"><path class="b-roof" d="M14 5h38v-3h-38z" /><path class="b-side" d="M4 10a5 5 0 0 1 5-5h52c5 0 7 3 8 7l4 14v12H4z" /><path class="b-band" d="M4 26h69v4H4z" />
      <path class="b-glass" d="M9 10h11v12H9zM23 10h11v12H23zM37 10h11v12H37zM51 10h11l4 12H51z" /><path fill="#fff" d="M69 31h4v4h-4z" />
      <g class="b-roof"><circle cx="18" cy="38" r="7.5" /><circle cx="58" cy="38" r="7.5" /></g><g fill="#fff"><circle cx="18" cy="38" r="3" /><circle cx="58" cy="38" r="3" /></g></g>`;
export const Bus = ({ style }) => html`<svg class="bus" viewBox="0 0 76 46" style=${style} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: BUS }} />`;

export function Dialog({ children, onClose, className }) {
  const ref = useRef();
  useLayoutEffect(() => { ref.current.showModal(); }, []); // before it is drawn, so it can be typed in at once
  return html`<dialog ref=${ref} class=${className} onCancel=${(e) => { e.preventDefault(); onClose(); }}
    onClick=${(e) => e.target === ref.current && onClose()}>${children}</dialog>`;
}

/** The logo, a departure board that shows its Hindi side for a moment each time `turn` changes, then rests. Without `turn` it keeps turning, for while something loads. */
export function Name({ turn }) {
  const ref = useRef(), play = useRef(), was = useRef(turn);
  useLayoutEffect(() => { if (turn === undefined) keepTurning(ref.current); else play.current = logo(ref.current); }, []);
  useEffect(() => { if (was.current !== turn) play.current(); was.current = turn; }, [turn]);
  return html`<span ref=${ref} class=${`departures ${turn === undefined ? '' : 'logo'}`} role="img" aria-label=${APP.name}></span>`;
}
/** The name as a plain word that changes script by `how`, 'glitch' or 'melt', each time `turn` changes. Without `turn` it changes once, soon after it appears. */
export function Word({ turn, how }) {
  const ref = useRef(), mark = useRef(), was = useRef(turn);
  useLayoutEffect(() => {
    mark.current = word(); ref.current.append(mark.current.el);
    if (turn === undefined) { const t = setTimeout(() => mark.current.play(how), 900); return () => clearTimeout(t); }
  }, []);
  useEffect(() => { if (was.current !== turn) mark.current.play(how); was.current = turn; }, [turn]);
  return html`<span ref=${ref} class="name" role="img" aria-label=${APP.name}></span>`;
}
