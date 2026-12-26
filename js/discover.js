// Finding places to go, and learning about them.
import { html, useEffect, useState } from '../vendor/preact-htm.mjs';
import { FACTS } from './facts.js';
import { FAMOUS } from './famous.js';
import { PlaceSearch } from './finder.js';
import { nearby } from './learn.js';
import { famousPlaces } from './places.js';
import { Icon } from './ui.js';
import { same } from './wishes.js';

export function Learn({ name, state, lat, lng }) {
  const [list, setList] = useState(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => { setList(null); setFailed(false); setBusy(false); }, [lat, lng]);
  const f = FACTS[state];
  const look = async () => {
    setBusy(true); setFailed(false);
    try { setList(await nearby(lat, lng)); } catch { setFailed(true); }
    setBusy(false);
  };
  return html`<section class="learn">
    ${FAMOUS[name] && html`<h3>About ${name}</h3><p>${FAMOUS[name]}</p>`}
    ${f && html`<h3>About ${state}</h3><p>${f[2]}</p>
      <dl><dt>Capital</dt><dd>${f[0]}</dd><dt>Languages</dt><dd>${f[1]}</dd><dt>Try eating</dt><dd>${f[3]}</dd></dl>`}
    ${!list && html`<button class="soft" disabled=${busy} onClick=${look}>${busy ? 'Looking around…' : 'Show famous places near here'}</button>`}
    ${failed && html`<p role="alert">Couldn’t reach Wikipedia. Check your internet and try again.</p>`}
    ${list && (list.length ? html`<h3>Near here</h3><ul class="nearby">${list.map((p) => html`<li key=${p.id}>
        <a href=${p.url} target="_blank" rel="noopener noreferrer">${p.image && html`<img src=${p.image} alt="" loading="lazy" />`}
        <span><b>${p.title}</b>${p.text}</span></a></li>`)}</ul><small>From Wikipedia (CC BY-SA). Tap one to read more.</small>`
      : html`<p>Wikipedia has nothing listed within 10 km. You may be the first to write about it.</p>`)}
  </section>`;
}

function PlaceRow({ p, mark, onLook }) {
  return html`<li><button class="card" onClick=${() => onLook(p)}><span class=${`sign ${mark}`}><${Icon} n=${mark === 'wish' ? 'heart' : 'pin'} /></span>
    <span><b>${p.name}</b><span>${p.state}</span>${FAMOUS[p.name] && html`<span>${FAMOUS[p.name]}</span>`}</span></button></li>`;
}

/** Places to go: the person's own list, then ideas from states they haven't been to. */
export function Discover({ stops, wishes, onLook, ask }) {
  const [turn, setTurn] = useState(0);
  const been = new Set(stops.map((m) => m.state));
  const open = famousPlaces().filter((p) => !wishes.some((w) => same(w, p)) && !stops.some((m) => m.place === p.name));
  const fresh = open.filter((p) => !been.has(p.state)), pool = fresh.length >= 5 ? fresh : open;
  // Step through the list with a stride so each set mixes different parts of India.
  const day = Math.floor(Date.now() / 864e5), ideas = [];
  for (let i = 0; i < pool.length && ideas.length < 5; i++) {
    const p = pool[((day + turn) * 5 + i * 19) % pool.length];
    if (!ideas.includes(p) && !ideas.some((x) => x.state === p.state && pool.length > 20)) ideas.push(p);
  }
  return html`<div class="sheet view discover"><header class="head"><h1>Discover</h1></header>
    <div class="finder"><h2>Find any place in India</h2><${PlaceSearch} id="explore" start=${ask} onChoose=${onLook} /></div>
    <h2>Want to go</h2>
    ${wishes.length ? html`<ul class="cards">${wishes.map((w) => html`<${PlaceRow} key=${w.name + w.state} p=${w} mark="wish" onLook=${onLook} />`)}</ul>`
      : html`<p>Nothing here yet. Tap a place on the map, then “Want to go”.</p>`}
    ${ideas.length > 0 && html`<h2>Ideas for you</h2><ul class="cards">${ideas.map((p) => html`<${PlaceRow} key=${p.name} p=${p} mark="idea" onLook=${onLook} />`)}</ul>
      <button class="soft wide" onClick=${() => setTurn(turn + 1)}>Show other ideas</button>`}</div>`;
}
