// Choosing the app's colours on the map itself: a strip of postcards, one for each palette.
import { html, useEffect, useRef } from '../vendor/preact-htm.mjs';
import { DRAW } from './postcards.js';
import { Scene } from './scene.js';
import { THEMES } from './themes.js';
import { Word } from './ui.js';

const Postcard = ({ theme }) => html`<${Scene} key=${theme} theme=${theme} draw=${DRAW[theme]} seed=${theme} />`;

/** The button that sits on the map, wearing the current colours. */
export const LooksButton = ({ theme, open, onClick }) => html`<button class="soft looksbtn" aria-expanded=${open} onClick=${onClick}><${Postcard} theme=${theme} />Colours</button>`;

export function Looks({ theme, onPick, onClose }) {
  const strip = useRef();
  const centre = (card, behavior) => strip.current.scrollTo({ left: card.offsetLeft - (strip.current.clientWidth - card.offsetWidth) / 2, behavior });
  useEffect(() => {
    const card = strip.current.querySelector('[aria-pressed=true]');
    centre(card, 'instant'); card.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); document.querySelector('.looksbtn')?.focus({ preventScroll: true }); };
  }, []);
  return html`<section class="looks" aria-label="Pick your colours"><header><h2>Pick your colours</h2><${Word} turn=${theme} how="glitch" /><button class="soft" onClick=${onClose}>Done</button></header>
    <div class="postcards" ref=${strip}>${Object.entries(THEMES).map(([k, t]) => html`<button key=${k} aria-pressed=${theme === k} onClick=${(e) => { onPick(k); centre(e.currentTarget, 'smooth'); }}><${Postcard} theme=${k} /><span>${t.name}</span></button>`)}</div></section>`;
}
