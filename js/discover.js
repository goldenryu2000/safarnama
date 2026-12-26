// Finding places to go, and learning about them.
import { html, useEffect, useState } from '../vendor/preact-htm.mjs';
import { FACTS } from './facts.js';
import { FAMOUS } from './famous.js';
import { PlaceSearch } from './finder.js';
import { nearby } from './learn.js';
import { MOODS } from './moods.js';
import { PICTURES } from './pictures.js';
import { famousPlaces } from './places.js';
import { Scene } from './scene.js';
import { StopCard } from './home.js';
import { Board, Icon } from './ui.js';
import { plural } from './util.js';
import { same } from './wishes.js';

/** A famous place's photo, or a drawing of its landscape. */
export const Picture = ({ name, state }) => (PICTURES[name] ? html`<img src=${`data/famous/${PICTURES[name][0]}.jpg`} alt="" loading="lazy" />` : html`<${Scene} place=${name} state=${state} seed=${name} />`);
export const Credit = ({ name }) => PICTURES[name] && html`<small class="credit">Photo: <a href=${PICTURES[name][3]} target="_blank" rel="noopener noreferrer">${PICTURES[name][1]}</a>, ${PICTURES[name][2]}</small>`;

export function Learn({ name, state, lat, lng, onState }) {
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
    ${f && onState && html`<button class="soft" onClick=${() => onState(state)}><${Icon} n="compass" />More about ${state}</button>`}
    ${!list && html`<button class=${`soft ${busy ? 'looking' : ''}`} disabled=${busy} onClick=${look}>${busy ? 'Looking around…' : 'Show famous places near here'}</button>`}
    ${failed && html`<p role="alert">Couldn’t reach Wikipedia. Check your internet and try again.</p>`}
    ${list && (list.length ? html`<h3>Near here</h3><ul class="nearby">${list.map((p) => html`<li key=${p.id}>
        <a href=${p.url} target="_blank" rel="noopener noreferrer">${p.image && html`<img src=${p.image} alt="" loading="lazy" />`}
        <span><b>${p.title}</b>${p.text}</span></a></li>`)}</ul><small>From Wikipedia (CC BY-SA). Tap one to read more.</small>`
      : html`<p>Wikipedia has nothing listed within 10 km. You may be the first to write about it.</p>`)}
  </section>`;
}

const PlaceCard = ({ p, wished, been, onLook }) => html`<li><button class="placecard" onClick=${() => onLook(p)}><${Picture} name=${p.name} state=${p.state} />
  ${(wished || been) && html`<em><${Icon} n=${been ? 'check' : 'heart'} />${been ? 'Been there' : 'Want to go'}</em>`}<span><b>${p.name}</b><span>${p.state}</span></span></button></li>`;

/** Places to go by mood, the person's own list, and all 36 states like pages of a passport. */
export function Discover({ stops, wishes, onLook, onState, ask }) {
  const been = new Set(stops.map((m) => m.state)), places = Object.fromEntries(famousPlaces().map((p) => [p.name, p]));
  const seen = (p) => stops.some((m) => m.place === p.name), wished = (p) => wishes.some((w) => same(w, p));
  const day = Math.floor(Date.now() / 864e5), fresh = Object.values(places).filter((p) => PICTURES[p.name] && !been.has(p.state) && !seen(p)), pool = fresh.length ? fresh : Object.values(places), today = pool[(day * 37) % pool.length];
  return html`<div class="sheet view discover"><header class="head"><h1>Discover</h1></header>
    <div class="finder"><${PlaceSearch} id="explore" start=${ask} onChoose=${onLook} /></div>
    ${today && html`<button class="today" onClick=${() => onLook(today)}><${Picture} name=${today.name} state=${today.state} /><span><small>Today’s idea</small><b>${today.name}</b><span>${FAMOUS[today.name]}</span></span></button>`}
    ${wishes.length > 0 && html`<section class="mood"><h2><${Icon} n="heart" />Want to go</h2><ul class="shelf">${wishes.map((w) => html`<${PlaceCard} key=${w.name + w.state} p=${w} been=${seen(w)} onLook=${onLook} />`)}</ul></section>`}
    ${MOODS.map(([title, icon, names]) => html`<section class="mood" key=${title}><h2><${Icon} n=${icon} />${title}</h2>
      <ul class="shelf" tabindex="0" aria-label=${title}>${names.filter((n) => places[n]).map((n) => html`<${PlaceCard} key=${n} p=${places[n]} wished=${wished(places[n])} been=${seen(places[n])} onLook=${onLook} />`)}</ul></section>`)}
    <section class="mood"><h2><${Icon} n="fork-knife" />Something to eat</h2><ul class="shelf">${Object.entries(FACTS).sort((a, b) => ((a[0].length * 7 + day) % 11) - ((b[0].length * 7 + day) % 11)).slice(0, 12).map(([s, f]) => html`<li key=${s}><button class="dish" onClick=${() => onState(s)}><b>${f[3]}</b><span>${s}</span></button></li>`)}</ul></section>
    <section class="mood"><h2><${Icon} n="map" />All 36 states</h2><p>${been.size ? `You have been to ${been.size}. Tap any of them to learn about it.` : 'Tap one to learn about it. The ones you visit are stamped.'}</p>
      <ul class="passport">${Object.keys(FACTS).map((s) => html`<li key=${s}><button class=${been.has(s) ? 'stamped' : ''} onClick=${() => onState(s)}><${Scene} place="" state=${s} seed=${s} /><span>${s}</span>${been.has(s) && html`<em>Visited</em>`}</button></li>`)}</ul></section>
    <details class="credits"><summary>Photo credits</summary><p>Photos from Wikimedia Commons, made smaller.</p><ul>${Object.entries(PICTURES).map(([n, [, by, lic, url]]) => html`<li key=${n}>${n}: <a href=${url} target="_blank" rel="noopener noreferrer">${by}</a>, ${lic}</li>`)}</ul></details></div>`;
}

/** One state: what it is known for, what to eat, where to go, and where you have been in it. */
export function StatePage({ name, stops, wishes, onBack, onLook, onOpen }) {
  const f = FACTS[name], places = famousPlaces().filter((p) => p.state === name), mine = stops.filter((m) => m.state === name), lead = places.find((p) => PICTURES[p.name]);
  return html`<article class="sheet detail state"><div class="topbar"><button class="soft" onClick=${onBack}><${Icon} n="back" />Back</button></div>
    <header class="opening"><div class="plate hero">${lead ? html`<${Picture} name=${lead.name} state=${name} />` : html`<${Scene} place="" state=${name} seed=${name} />`}</div>
      <${Board} name=${name} state=${name} as="h1" />
      <p class="when">${mine.length ? `You have ${plural(mine.length, 'stop')} here` : 'You haven’t been here yet'}</p></header>
    <div class="tale"><p class="para">${f[2]}</p>
      <dl class="tips"><dt>Capital</dt><dd>${f[0]}</dd><dt>Languages</dt><dd>${f[1]}</dd><dt>Try eating</dt><dd>${f[3]}</dd></dl>
      ${places.length > 0 && html`<h2>Places to see</h2><ul class="wall">${places.map((p) => html`<${PlaceCard} key=${p.name} p=${p} wished=${wishes.some((w) => same(w, p))} been=${stops.some((m) => m.place === p.name)} onLook=${onLook} />`)}</ul>`}
      ${mine.length > 0 && html`<h2>Your stops here</h2><div class="stops">${mine.map((m) => html`<${StopCard} key=${m.id} m=${m} onOpen=${onOpen} />`)}</div>`}
      ${lead && html`<${Credit} name=${lead.name} />`}</div></article>`;
}
