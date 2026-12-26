// The name, Safarnama, and the three ways it turns into Hindi and back. Plain DOM, so the opening screen can use it before the rest has loaded.
//   board: a station's departure board. The logo: in the corner, and while the app opens
//   glitch: the word tears and lands, when picking colours
//   melt: the letters flow into each other, when a replay reaches its end
import { APP } from './config.js';
import { calm } from './media.js';

const EN = APP.name, HI = APP.hindi;
const SOUNDS = [['Sa', 'स'], ['fa', 'फ़'], ['r', 'र'], ['na', 'ना'], ['ma', 'मा']], PASSING = ['क', 'ज', 'प', 'ल', 'त', 'ह', 'द', 'ग'];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const half = (part, text) => `<span class="half ${part}">${text}</span>`;

/** The name as one word. `play('melt' | 'glitch')` changes it to the other script; a call while it is still moving is ignored. */
export function word() {
  const el = document.createElement('span');
  el.className = 'wm';
  el.innerHTML = `<span class="en">${EN}</span><span class="dv" lang="hi">${HI}</span><i></i><i></i>`;
  let hindi = false, moving = false;
  const play = async (how) => {
    if (moving || calm.matches) return;
    moving = true; hindi = !hindi;
    el.querySelectorAll('i').forEach((x, i) => { x.textContent = (i === 0) === hindi ? HI : EN; });
    el.classList.add(how);
    if (how === 'glitch') await wait(300); else el.offsetWidth; // the glitch swaps the word in the middle of the jolt
    el.classList.toggle('hi', hindi);
    await wait(how === 'glitch' ? 320 : 950);
    el.classList.remove(how); moving = false;
  };
  return { el, play };
}

async function flap(cell, to) {
  const old = cell.querySelector('.half.b').textContent;
  cell.innerHTML = half('t', to) + half('b', old) + half('t fold1', old) + half('b fold2', to);
  await wait(155);
  cell.innerHTML = half('t', to) + half('b', to);
}
/** Makes `el` a departure board. `turn()` turns it to the other script. */
function board(el) {
  el.innerHTML = SOUNDS.map(([en]) => `<span class="cell">${half('t', en)}${half('b', en)}</span>`).join('');
  let hindi = false;
  return () => {
    hindi = !hindi;
    return Promise.all([...el.children].map(async (cell, i) => {
      await wait(i * 80);
      for (let k = 0; k < 2 + i; k++) await flap(cell, PASSING[(i * 3 + k + (hindi ? 0 : 4)) % PASSING.length]);
      await flap(cell, SOUNDS[i][+hindi]);
    }));
  };
}
/** The logo. It rests in English; the returned function shows the Hindi for a moment and comes back to rest. Calls while it is busy are ignored. */
export function logo(el) {
  const turn = board(el);
  let busy = false;
  return async () => {
    if (busy || calm.matches) return;
    busy = true; await turn(); await wait(1800); await turn(); busy = false;
  };
}
/** Keeps a board turning while something loads, until it leaves the page. */
export async function keepTurning(el) {
  const turn = board(el);
  await wait(250);
  while (el.isConnected && !el.closest('.gone') && !calm.matches) { await turn(); await wait(1500); }
}

const opening = document.querySelector('#splash .departures');
if (opening) keepTurning(opening);
