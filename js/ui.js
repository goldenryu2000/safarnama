// Icons and photos, shared by every screen.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import * as store from './store.js';

const ICON = {
  plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 7.200a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  photo: 'M4 7h3.500l1.500-2.500h6L16.500 7H20v12H4zM12 9.500a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400z',
  map: 'M9 4L3.500 6.500V20L9 17.500l6 2.500 5.500-2.500V4L15 6.500zM9 4v13.500M15 6.500V20',
  book: 'M12 6.500C10 5 7 4.500 4 5v13.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20',
  edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500', bin: 'M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13',
  play: 'M7 4.500v15l12-7.500z', pause: 'M8 5v14M16 5v14',
  heart: 'M12 19.500C2.500 13 4.500 5.500 8.500 5.500c1.800 0 3 1.200 3.500 2.500.5-1.300 1.700-2.500 3.500-2.500 4 0 6 7.500-3.500 14z',
  share: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8',
};
export const Icon = ({ n }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICON[n]} /></svg>`;

// --- photos on screen -------------------------------------------------------
const urls = new Map();
function photoUrl(id, size) {
  const key = size + id;
  if (!urls.has(key)) urls.set(key, (size === 'full' ? store.getPhoto(id) : store.getThumb(id)).then((b) => { if (b) return URL.createObjectURL(b); urls.delete(key); }));
  return urls.get(key);
}
export function forget(ids) {
  for (const id of ids) for (const k of ['full' + id, 'thumb' + id]) {
    urls.get(k)?.then((u) => u && URL.revokeObjectURL(u)); urls.delete(k);
  }
}
export function Photo({ id, size = 'thumb', alt = '' }) {
  const [src, set] = useState(null);
  useEffect(() => { let on = true; photoUrl(id, size).then((u) => on && set(u)); return () => { on = false; }; }, [id, size]);
  return html`<img src=${src ?? undefined} alt=${alt} class=${src ? '' : 'waiting'} />`;
}


/** Every photo currently shown, for use after a copy replaces them. */
export const shownPhotos = () => [...urls.keys()].map((k) => k.replace(/^(full|thumb)/, ''));

/** The bus, as markup, because the map needs it outside the interface too. */
export const BUS = `<path fill="#0b2b33" d="M14 5h38v-3h-38z" /><path fill="#d81b60" d="M4 10a5 5 0 0 1 5-5h52c5 0 7 3 8 7l4 14v12H4z" /><path fill="#ffb92e" d="M4 26h69v4H4z" />
      <path fill="#d9f3f7" d="M9 10h11v12H9zM23 10h11v12H23zM37 10h11v12H37zM51 10h11l4 12H51z" /><path fill="#fff" d="M69 31h4v4h-4z" />
      <g fill="#0b2b33"><circle cx="18" cy="38" r="7.500" /><circle cx="58" cy="38" r="7.500" /></g><g fill="#fff"><circle cx="18" cy="38" r="3" /><circle cx="58" cy="38" r="3" /></g>`;
export const Bus = ({ style }) => html`<svg class="bus" viewBox="0 0 76 46" style=${style} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: BUS }} />`;

export function Dialog({ children, onClose, className }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} class=${className} onCancel=${(e) => { e.preventDefault(); onClose(); }}
    onClick=${(e) => e.target === ref.current && onClose()}>${children}</dialog>`;
}
