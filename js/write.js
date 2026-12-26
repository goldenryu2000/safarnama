// Writing a safarnama: one page that already looks like the finished story, saved as you type.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { COUNTRY } from './config.js';
import { factsOf, STATES } from './facts.js';
import { mouse } from './media.js';
import { FAMOUS } from './famous.js';
import { preparePhoto } from './photos.js';
import { PlaceSearch } from './finder.js';
import { describe } from './places.js';
import { Scene } from './scene.js';
import { Board, Bus, Dialog, Icon, Photo, Round } from './ui.js';
import { distance as far, flow, localDay, niceDate, plural, uid } from './util.js';

const STARTERS = ['The first thing I noticed was ', 'The best thing I ate was ', 'I met someone who ', 'It smelled and sounded like ', 'I will never forget '];
const ASKS = ['What was happening here?', 'Who were you with?', 'What did you hear, smell or eat?', 'What surprised you?'];

/** Keeps the page in the shape words, photos, words, photos, words, so there is always somewhere to write. */
export function tidy(list) {
  const out = [], empty = () => out.push({ k: uid(), text: '' });
  for (const b of list) {
    const last = out.at(-1);
    if (b.photos) { if (!b.photos.length) continue; if (!last || last.photos) empty(); out.push(b); }
    else if (last && !last.photos) out[out.length - 1] = { ...last, text: [last.text, b.text].filter((t) => t.trim()).join('\n\n') };
    else out.push(b);
  }
  if (!out.length || out.at(-1).photos) empty();
  return out;
}

/** A writing area as tall as its words. */
function Grow({ value, onInput, areaRef, ...rest }) {
  const el = useRef();
  useLayoutEffect(() => {
    const t = el.current, fit = () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };
    fit(); const seen = new ResizeObserver(() => fit()); seen.observe(t.parentElement); return () => seen.disconnect();
  }, [value]);
  return html`<textarea rows="1" ref=${(e) => { el.current = e; areaRef?.(e); }} value=${value} onInput=${onInput} ...${rest}></textarea>`;
}

/** A photo just added, or one already in the journal. */
const Shot = ({ p, x, big }) => (p ? html`<img src=${big ? p.full : p.url} alt="" />` : html`<${Photo} id=${x} size=${big ? 'full' : 'thumb'} />`);

function Where({ place, onChoose, onPick, onBack, onLeave, onFiles, adding, say }) {
  const [looking, setLooking] = useState(false), search = useRef();
  useEffect(() => { if (mouse.matches) search.current?.focus(); }, []);
  const here = () => {
    setLooking(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLooking(false); const at = describe(coords.latitude, coords.longitude);
      at ? onChoose(at) : say(`You seem to be outside ${COUNTRY.name}. Search for the place instead.`);
    }, () => { setLooking(false); say('Your device didn’t share where you are. Search for the place instead.'); }, { timeout: 15000, maximumAge: 60000 });
  };
  return html`<div class="where"><div class="wherehead"><${Scene} place="Shangarh" state="Himachal Pradesh" seed=${localDay()} /><${Bus} />
      <${Round} icon="close" cls="leave" label=${place ? 'Keep this place' : 'Leave'} onClick=${place ? onBack : onLeave} /></div>
    <div class="stop"><h1>${place ? 'Where was it, then?' : 'Where did the road take you?'}</h1>
      <${PlaceSearch} id="place" inputRef=${search} onChoose=${onChoose} />
      ${isSecureContext && 'geolocation' in navigator && html`<button type="button" class="soft wide" disabled=${looking} onClick=${here}><${Icon} n="gps" />${looking ? 'Finding you…' : 'I’m here now'}</button>`}
      <button type="button" class="soft wide" onClick=${async () => { const p = await onPick(); if (p) onChoose(p); }}><${Icon} n="map" />Point to it on the map</button>
      ${!place && html`<label class="drop"><${Icon} n="photo" />${adding ? 'Looking at your photo…' : 'Start from a photo'}<input id="photos" type="file" accept="image/*" multiple onChange=${onFiles} /></label>`}
    </div></div>`;
}

export function Write({ old, seed, day, draft, onKeep, onDone, onThrow, onClosed, onLeave, onPick, onPlace, mapTap, say }) {
  const [place, setPlace] = useState(draft?.place ?? (old ? { name: old.place, state: old.state, lat: old.lat, lng: old.lng } : seed)), [choosing, setChoosing] = useState(false);
  const [f, setF] = useState(() => { const t = draft?.f ?? old, name = draft?.place?.name ?? old?.place; return { title: t?.title && t.title !== name ? t.title : '', date: draft?.f.date ?? (old ? old.date : day || localDay()), tips: t?.tips ?? '' }; });
  const [blocks, setBlocks] = useState(() => tidy((draft ? [{ text: draft.f.story ?? '' }] : old ? flow(old) : []).map((b) => ({ ...b, k: uid() }))));
  const [cover, setCover] = useState(old?.photos[0] ?? null);
  const [adding, setAdding] = useState(0), [status, setStatus] = useState(old ? 'saved' : ''), [menu, setMenu] = useState(null), [dating, setDating] = useState(false), [writing, setWriting] = useState(null);
  const id = useRef(old?.id ?? uid()), created = useRef(old?.created ?? Date.now()), fresh = useRef(new Map()), unsaved = useRef(new Set()), known = useRef(new Set(old?.photos ?? []));
  const alive = useRef(true), edited = useRef(false), begun = useRef(!!old), dated = useRef(!!old || !!draft), chain = useRef(Promise.resolve(true)), timer = useRef(), now = useRef({}), areas = useRef(new Map()), discard = useRef([]);
  now.current = { place, f, blocks, cover };

  const record = () => {
    const { place: p, f: t, blocks: b, cover: c } = now.current, parts = b.filter((x) => (x.photos ? x.photos.length : x.text.trim())).map((x) => (x.photos ? { photos: x.photos } : { text: x.text.trim() }));
    return { id: id.current, created: created.current, place: p.name, state: p.state, lat: p.lat, lng: p.lng, title: t.title.trim() || p.name, date: t.date, tips: t.tips.trim(),
      story: parts.filter((x) => x.text).map((x) => x.text).join('\n\n'), parts, photos: [...(c ? [c] : []), ...parts.flatMap((x) => x.photos ?? [])] };
  };
  /** Saves the page as it is now. Saves run one after another, so the last words always win. */
  const keep = () => {
    clearTimeout(timer.current); timer.current = null;
    if (!now.current.place) return chain.current;
    edited.current = false; begun.current = true;
    chain.current = chain.current.then(async () => {
      const m = record(), photos = m.photos.filter((x) => unsaved.current.has(x)).map((x) => fresh.current.get(x)).map(({ id: x, blob, thumb }) => ({ id: x, blob, thumb }));
      const ok = await onKeep(m, photos);
      if (ok) photos.forEach((p) => { unsaved.current.delete(p.id); known.current.add(p.id); fresh.current.set(p.id, { ...fresh.current.get(p.id), blob: null }); });
      else edited.current = true;
      if (alive.current && !timer.current) setStatus(ok ? 'saved' : 'failed');
      return ok;
    });
    return chain.current;
  };
  const touch = () => { edited.current = true; clearTimeout(timer.current); timer.current = setTimeout(keep, 250); if (now.current.place) setStatus('saving'); };
  useEffect(() => {
    if (draft) touch();
    const hide = () => { if (document.visibilityState === 'hidden' && edited.current) keep(); };
    document.addEventListener('visibilitychange', hide); addEventListener('pagehide', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', hide);
      alive.current = false; mapTap.current = null; if (edited.current) keep(); clearTimeout(timer.current);
      const m = now.current.place && begun.current ? record() : null;
      chain.current.then(() => { for (const p of fresh.current.values()) URL.revokeObjectURL(p.url); onClosed(m ? [...known.current].filter((x) => !m.photos.includes(x)) : discard.current); });
    };
  }, []);
  useEffect(() => { if (place) onPlace(place); }, [place]);
  const asking = !place || choosing;
  useLayoutEffect(() => { document.querySelector('.panel')?.scrollTo(0, 0); }, [asking]);

  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); if (k === 'date') dated.current = true; touch(); };
  const change = (make) => { setBlocks((b) => tidy(make(b))); touch(); };
  const words = (k, text) => { setBlocks((b) => b.map((x) => (x.k === k ? { ...x, text } : x))); touch(); };
  const choose = (p) => { const first = !now.current.place; setPlace({ name: p.name, state: p.state, lat: p.lat, lng: p.lng }); setChoosing(false); if (!first || edited.current) touch(); };
  mapTap.current = asking ? choose : null; // beside the map, simply tapping it answers "where"

  const addFiles = async (files) => {
    files = [...files]; if (!files.length) return;
    setAdding((n) => n + files.length);
    let bad = 0; const filled = [];
    for (const file of files) { // one at a time: phone photos are big
      try {
        const p = await preparePhoto(file);
        if (!alive.current) return;
        p.url = URL.createObjectURL(p.thumb); p.full = URL.createObjectURL(p.blob);
        fresh.current.set(p.id, p); unsaved.current.add(p.id);
        if (!now.current.cover) { now.current.cover = p.id; setCover(p.id); touch(); }
        else change((b) => { const l = [...b], at = l.findLastIndex((x) => x.photos || x.text.trim()); if (l[at]?.photos) l[at] = { ...l[at], photos: [...l[at].photos, p.id] }; else l.push({ k: uid(), photos: [p.id] }); return l; });
        if (!now.current.place && p.lat !== undefined) { const at = describe(p.lat, p.lng); if (at) { now.current.place = at; choose(at); filled.push('place'); } }
        if (!dated.current && p.date && p.date <= localDay()) { set('date', p.date); filled.push('day'); }
      } catch (e) { console.warn(e); bad++; }
      setAdding((n) => n - 1);
    }
    if (!alive.current) return;
    if (bad) say(`${plural(bad, 'photo')} couldn’t be opened. Try saving ${bad === 1 ? 'it' : 'them'} as JPG first.`);
    else if (filled.length) say(`Your photo told us the ${filled.join(' and the ')}.`);
    else if (!now.current.place) say('Photo added, but it doesn’t say where it was taken. Search for the place instead.');
  };
  const onFiles = (e) => { addFiles(e.target.files); e.target.value = ''; };

  // --- what you can do with one photo ---
  const all = blocks.flatMap((b) => b.photos ?? []);
  const drop = (l, x) => l.map((b) => (b.photos ? { ...b, photos: b.photos.filter((y) => y !== x) } : b));
  const act = (what) => (x) => { setMenu(null); what(x); };
  const asCover = act((x) => { const was = cover; setCover(x); change((l) => l.map((b) => (b.photos ? { ...b, photos: b.photos.flatMap((y) => (y === x ? (was ? [was] : []) : [y])) } : b))); });
  const remove = act((x) => { if (x === cover) { const next = all[0] ?? null; setCover(next); change((l) => drop(l, next)); } else change((l) => drop(l, x)); });
  const shift = (d) => act((x) => change((l) => { const to = all[all.indexOf(x) + d]; return l.map((b) => (b.photos ? { ...b, photos: b.photos.map((y) => (y === x ? to : y === to ? x : y)) } : b)); }));
  const writeUnder = act((x) => {
    if (x === cover) { focus(blocks[0].k); return; }
    const k = uid(), at = blocks.findIndex((b) => b.photos?.includes(x)), b = blocks[at], cut = b.photos.indexOf(x) + 1;
    if (cut === b.photos.length) { focus(blocks[at + 1].k); return; }
    change((l) => l.flatMap((y) => (y.k === b.k ? [{ ...b, photos: b.photos.slice(0, cut) }, { k, text: '' }, { k: uid(), photos: b.photos.slice(cut) }] : [y])));
    focus(k);
  });
  const focus = (k) => { setWriting(k); setTimeout(() => { const t = areas.current.get(k); t?.scrollIntoView({ block: 'center' }); t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); }, 60); };
  const starter = (s) => { const b = blocks.find((x) => x.k === writing && !x.photos) ?? blocks.findLast((x) => x.text?.trim()) ?? blocks[0]; words(b.k, b.text.trim() ? `${b.text.trimEnd()}\n\n${s}` : s); focus(b.k); };

  const done = async () => { const m = (edited.current || !begun.current) ? (await keep()) && record() : (await chain.current) && record(); if (m) onDone(m, !old); };
  const undo = async () => { edited.current = false; clearTimeout(timer.current); await chain.current; const was = new Set(old.photos), gone = [...known.current].filter((x) => !was.has(x));
    if (await onKeep(old, [])) { now.current = { place: { name: old.place, state: old.state, lat: old.lat, lng: old.lng }, f: { title: old.title, date: old.date, tips: old.tips }, blocks: [], cover: null }; begun.current = false; discard.current = gone; onDone(old, false); } };

  if (asking) return html`<form class="sheet editor" onSubmit=${(e) => e.preventDefault()}><${Where} place=${place} onChoose=${choose} onPick=${onPick} onBack=${() => setChoosing(false)} onLeave=${onLeave} onFiles=${onFiles} adding=${adding} say=${say} /></form>`;

  const wrote = blocks.some((b) => b.text?.trim()), filled = [true, !!f.date, !!cover, !!f.title.trim(), wrote, !!f.tips.trim()].filter(Boolean).length;
  const fact = FAMOUS[place.name] ?? factsOf(place.state)?.about;
  const days = [['Today', localDay()], ['Yesterday', localDay(new Date(Date.now() - 864e5))], ['No date', '']];
  let ask = 0;
  return html`<form class="sheet editor write" onSubmit=${(e) => { e.preventDefault(); if (!adding) done(); }}
    onDragOver=${(e) => e.preventDefault()} onDrop=${(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files].filter((x) => x.type.startsWith('image/'))); }}>
    <div class="topbar"><button class="main" disabled=${adding > 0}>Done</button>
      <div class="way" aria-hidden="true"><${Bus} style=${`left:${(filled / 6) * 100}%`} /></div>
      <span class=${`kept ${status}`}>${{ saved: 'Saved', saving: 'Saving…', failed: 'Not saved' }[status] ?? ''}</span></div>
    <header class="opening">
      <div class="plate hero">${cover ? html`<button type="button" class="tapphoto" aria-label="Main photo" onClick=${() => setMenu(cover)}><${Shot} key=${cover} x=${cover} p=${fresh.current.get(cover)} big /></button>` : html`<${Scene} place=${place.name} state=${place.state} seed=${id.current} />`}
        ${!cover && html`<label class="soft button onhero"><${Icon} n="photo" />${adding ? 'Adding…' : 'Add photos'}<input type="file" id="photos" accept="image/*" multiple onChange=${onFiles} /></label>`}</div>
      <button type="button" class="boardbtn" aria-label=${`Change place, now ${place.name}`} onClick=${() => setChoosing(true)}><${Board} name=${place.name} state=${place.state} lat=${place.lat} lng=${place.lng} /><span class="pen"><${Icon} n="edit" /></span></button>
      <button type="button" class="soft datebtn" aria-expanded=${dating} onClick=${() => setDating(!dating)}><${Icon} n="calendar" />${f.date ? niceDate(f.date) : 'Add a date'}</button>
      ${dating && html`<div class="dating"><div class="days">${days.map(([l, d]) => html`<button type="button" class="soft" aria-pressed=${f.date === d} onClick=${() => { set('date', d); setDating(false); }}>${l}</button>`)}</div>
        <label class="field" for="date">Or choose the day<input id="date" type="date" max=${localDay()} value=${f.date} onInput=${(e) => set('date', e.target.value)} /></label></div>`}
      <${Grow} id="title" class="bigtitle" maxlength="120" aria-label="Title" placeholder="Give it a title" value=${f.title} onInput=${(e) => set('title', e.target.value.replace(/\n/g, ' '))} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); focus(blocks[0].k); } }} />
    </header>
    <div class="tale">
      ${blocks.map((b, i) => (b.photos ? html`<div key=${b.k} class=${`plates n${b.photos.length}`}>${b.photos.map((x, n) => html`<button type="button" key=${x} class="plate" aria-label=${`Photo ${all.indexOf(x) + (cover ? 2 : 1)}`} onClick=${() => setMenu(x)}><${Shot} x=${x} p=${fresh.current.get(x)} big=${n === 0} /></button>`)}</div>`
        : html`<div key=${b.k} class="wordbox"><${Grow} id=${i === 0 ? 'story' : undefined} class=${`words para ${b.text.trim() || i === 0 ? '' : 'slim'}`} aria-label=${i === 0 ? 'Your story' : 'Words under the photo'} placeholder=${i === 0 ? 'It began when…' : ASKS[ask++ % ASKS.length]} value=${b.text}
            areaRef=${(e) => (e ? areas.current.set(b.k, e) : areas.current.delete(b.k))} onFocus=${() => setWriting(b.k)} onInput=${(e) => words(b.k, e.target.value)} />
          ${(writing === b.k || (i === 0 && !wrote && !writing)) && html`<div class="starters" role="group" aria-label="Ways to begin">${STARTERS.map((s) => html`<button type="button" class="soft" onClick=${() => starter(s)}>${s.trim()}…</button>`)}</div>`}</div>`))}
      ${adding > 0 && html`<p role="status">Adding ${plural(adding, 'photo')}…</p>`}
      ${cover && html`<label class="drop"><${Icon} n="photo" />Add more photos<input id="photos" type="file" accept="image/*" multiple onChange=${onFiles} /></label>`}
      <section class="tips"><h3>Good to know</h3><${Grow} id="tips" class="words" aria-label="Tips for others" placeholder="How to get there, when to go, what to carry…" value=${f.tips} onInput=${(e) => set('tips', e.target.value)} /></section>
      ${fact && html`<section class="tips"><h3>Did you know?</h3><p>${fact}</p></section>`}
      <button class="main wide" disabled=${adding > 0}>${old ? 'Done' : 'Finish my safarnama'}</button>
      ${old ? html`<button type="button" class="soft wide" onClick=${undo}><${Icon} n="back" />Put it back as it was</button>` : html`<button type="button" class="soft wide" onClick=${async () => { clearTimeout(timer.current); edited.current = false; await chain.current; onThrow(begun.current ? record() : null); }}><${Icon} n="bin" />Throw this away</button>`}
    </div>
    ${menu && html`<${Dialog} className="ask photomenu" onClose=${() => setMenu(null)}><div class="bigshot"><${Shot} x=${menu} p=${fresh.current.get(menu)} big /></div><div class="choices">
      <button type="button" class="main wide" onClick=${() => writeUnder(menu)}><${Icon} n="pen-nib" />Write under this photo</button>
      ${menu !== cover && html`<button type="button" class="soft wide" onClick=${() => asCover(menu)}><${Icon} n="star" />Make it the main photo</button>`}
      ${menu !== cover && all.length > 1 && html`<div class="days"><button type="button" class="soft" disabled=${all[0] === menu} onClick=${() => shift(-1)(menu)}>Move earlier</button><button type="button" class="soft" disabled=${all.at(-1) === menu} onClick=${() => shift(1)(menu)}>Move later</button></div>`}
      <button type="button" class="soft wide" onClick=${() => remove(menu)}><${Icon} n="bin" />Remove photo</button>
      <button type="button" class="soft wide" onClick=${() => setMenu(null)}>Close</button></div></${Dialog}>`}
  </form>`;
}

/** The end of the journey: a postcard with a fresh stamp. */
export function Arrival({ m, count, isNew, from, distance, onClose, onArrange }) {
  return html`<div class="postcard">
    ${m.photos[0] ? html`<${Photo} id=${m.photos[0]} size="full" />` : html`<${Scene} place=${m.place} state=${m.state} seed=${m.id} />`}
    <div class="stamp" aria-hidden="true"><b>${m.state}</b><span>${m.place !== m.state ? m.place : 'India'}</span><span>${niceDate(m.date)}</span></div>
    <div class="note"><h2>${isNew ? `${m.state} is now on your map` : 'Another safarnama written'}</h2>
      <p>${isNew ? (count === 1 ? `Your first of ${STATES.length} states and territories.` : `That makes ${count} of ${STATES.length} states and territories.`) : `You keep going back to ${m.state}.`}
        ${from && distance >= 1 && ` You were ${far(distance)} from your last stop, ${from}.`}</p>
      <button class="main wide" onClick=${onClose}>Read my safarnama</button>${onArrange && html`<button class="soft wide" onClick=${onArrange}><${Icon} n="path" />Arrange the stops of this trip</button>`}</div></div>`;
}
