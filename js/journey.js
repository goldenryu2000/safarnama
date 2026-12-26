// Writing a safarnama: a short road trip with one question at each milestone.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { FACTS } from './facts.js';
import { FAMOUS } from './famous.js';
import { preparePhoto } from './photos.js';
import { PlaceSearch } from './finder.js';
import { describe } from './places.js';
import { Bus, Icon, Photo } from './ui.js';
import { localDay, niceDate, plural, uid } from './util.js';
import { saveDraft } from './wishes.js';

const STOPS = ['Where', 'When', 'Photos', 'Story', 'Tips'];
const STARTERS = ['The first thing I noticed was ', 'The best thing I ate was ', 'I met someone who ', 'It smelled and sounded like ', 'I will never forget '];

function Road({ step, reach, go }) {
  return html`<div class=${`road s${step}`}>
    <svg class="scene" viewBox="0 0 400 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect class="sky" width="400" height="150" />
      <g class="stars">${[[30, 24], [74, 52], [118, 18], [160, 44], [214, 22], [252, 60], [372, 26], [346, 84], [20, 78]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="1.6" />`)}</g>
      <circle class="sun" r="19" />
      <path class="far" d="M0 104C40 60 66 58 98 92 132 38 164 40 204 90 246 54 276 56 306 88 340 62 372 66 400 90V150H0z" />
      <path class="mid" d="M0 122C50 92 92 98 140 116V108h6v-9c0-9 9-15 16-19 7 4 16 10 16 19v9h6v10C240 104 300 98 400 116V150H0z" />
      <path class="near" d="M0 132C80 118 150 134 230 128 300 122 350 130 400 126V150H0z" />
    </svg>
    <${Bus} style=${`left:${(step + 0.5) * 20}%`} />
    <ol class="stones">${STOPS.map((s, i) => html`<li key=${s}><button type="button" disabled=${i > reach} class=${i < step ? 'past' : ''} aria-current=${i === step ? 'step' : undefined} onClick=${() => go(i)}>${s}</button></li>`)}</ol>
  </div>`;
}

export function Journey({ old, seed, day, draft, onSave, onCancel, onPick, onPlace, mapTap, setDirty, say }) {
  const [step, setStep] = useState(draft?.step ?? 0);
  const [place, setPlace] = useState(draft ? draft.place : old ? { name: old.place, state: old.state, lat: old.lat, lng: old.lng } : seed);
  const [photos, setPhotos] = useState(() => (old?.photos ?? []).map((id) => ({ id })));
  const [f, setF] = useState(draft?.f ?? { title: old?.title ?? '', date: old ? old.date : day || localDay(), story: old?.story ?? '', tips: old?.tips ?? '' });
  const [adding, setAdding] = useState(0), [saving, setSaving] = useState(false), [missing, setMissing] = useState(false);
  const dateTouched = useRef(!!old || !!draft), placeNow = useRef(place), search = useRef(), alive = useRef(true), edited = useRef(false), heading = useRef(), story = useRef(), moved = useRef(false);
  placeNow.current = place;

  const touch = () => { edited.current = true; setDirty(true); };
  useEffect(() => { if (draft) touch(); return () => { alive.current = false; mapTap.current = null; }; }, []);
  useEffect(() => { if (edited.current) saveDraft({ id: old?.id, step, f, place, photos: photos.filter((p) => p.blob).length }); }, [f, place, photos, step]);
  useEffect(() => { if (place) onPlace(place); }, [place]);
  useLayoutEffect(() => { // each stop starts at the top, and screen readers hear the new question
    if (moved.current) { heading.current.focus({ preventScroll: true }); heading.current.closest('.panel').scrollTo(0, 0); }
  }, [step]);

  const field = (k) => (e) => { const v = e.target.value; setF((p) => ({ ...p, [k]: v })); if (k === 'date') dateTouched.current = true; touch(); };
  const setDate = (date) => { setF((p) => ({ ...p, date })); dateTouched.current = true; touch(); };
  const choose = (p) => { setPlace({ name: p.name, state: p.state, lat: p.lat, lng: p.lng }); setMissing(false); touch(); };
  const go = (i) => { if (i > 0 && !place) { setMissing(true); search.current?.focus(); return; } moved.current = true; setStep(i); };
  mapTap.current = step === 0 ? choose : null; // beside the map, simply tapping it answers "where"

  const addFiles = async (files) => {
    files = [...files]; if (!files.length) return;
    touch(); setAdding((n) => n + files.length);
    let bad = 0; const filled = [];
    for (const file of files) { // one at a time: phone photos are big
      try {
        const p = await preparePhoto(file);
        if (!alive.current) return;
        p.url = URL.createObjectURL(p.thumb);
        setPhotos((list) => [...list, p]);
        if (!placeNow.current && p.lat !== undefined) {
          const at = describe(p.lat, p.lng);
          if (at) { placeNow.current = at; choose(at); filled.push('place'); }
        }
        if (!dateTouched.current && p.date && p.date <= localDay()) { setDate(p.date); filled.push('day'); }
      } catch (e) { console.warn(e); bad++; }
      setAdding((n) => n - 1);
    }
    if (!alive.current) return;
    if (bad) say(`${plural(bad, 'photo')} couldn’t be opened. Try saving ${bad === 1 ? 'it' : 'them'} as JPG first.`);
    else if (filled.length) say(`Your photo told us the ${filled.join(' and the ')}.`);
    else if (step === 0 && !placeNow.current) say('Photo added, but it doesn’t say where it was taken. Search for the place instead.');
  };
  const save = async () => {
    if (!place) { setStep(0); setMissing(true); return; }
    setSaving(true);
    const keep = new Set(photos.map((p) => p.id));
    const ok = await onSave({
      id: old?.id ?? uid(), created: old?.created ?? Date.now(), place: place.name, state: place.state, lat: place.lat, lng: place.lng,
      title: f.title.trim() || place.name, date: f.date, story: f.story.trim(), tips: f.tips.trim(), photos: photos.map((p) => p.id),
    }, photos.filter((p) => p.blob), (old?.photos ?? []).filter((id) => !keep.has(id)));
    if (!ok && alive.current) setSaving(false);
  };
  const remove = (id) => { setPhotos((l) => l.filter((p) => p.id !== id)); touch(); };
  const cover = (id) => { setPhotos((l) => [l.find((p) => p.id === id), ...l.filter((p) => p.id !== id)]); touch(); };
  const starter = (s) => {
    setF((p) => ({ ...p, story: p.story.trim() ? `${p.story.trimEnd()}\n\n${s}` : s })); touch();
    setTimeout(() => { const t = story.current; t.focus(); t.setSelectionRange(t.value.length, t.value.length); t.scrollTop = t.scrollHeight; });
  };
  const picker = (label) => html`<label class="drop"><${Icon} n="photo" />${label}
    <input id="photos" type="file" accept="image/*" multiple onChange=${(e) => { addFiles(e.target.files); e.target.value = ''; }} /></label>`;

  const yesterday = localDay(new Date(Date.now() - 864e5));
  const weekday = f.date && new Date(`${f.date}T12:00`).toLocaleDateString('en-IN', { weekday: 'long' });
  const fact = place && (FAMOUS[place.name] ?? FACTS[place.state]?.[2]);
  const last = step === STOPS.length - 1, wait = saving || adding > 0;
  const ask = [
    place ? 'So this is where you went' : 'Where did the road take you?', 'When were you there?', 'What did you see?',
    `Tell the story${place ? ` of ${place.name}` : ''}`, 'What should the next traveller know?'][step];

  return html`<form class="sheet editor" onSubmit=${(e) => { e.preventDefault(); if (wait) return; last ? save() : go(step + 1); }}
    onDragOver=${(e) => e.preventDefault()} onDrop=${(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files].filter((x) => x.type.startsWith('image/'))); }}>
    <${Road} step=${step} reach=${place ? 4 : 0} go=${go} />
    <button type="button" class="round leave" aria-label="Leave" onClick=${onCancel}><${Icon} n="close" /></button>
    <div class="stop" key=${step}>
      <h1 ref=${heading} tabindex="-1">${ask}</h1>
      ${step === 0 && (place ? html`
          <div class="chosen"><${Icon} n="pin" /><span><b>${place.name}</b>${place.state !== place.name && html`<span>${place.state}</span>`}</span>
            <button type="button" class="soft" onClick=${() => { setPlace(null); touch(); setTimeout(() => search.current?.focus()); }}>Change</button></div>
          ${fact && html`<div class="tips"><h3>Did you know?</h3><p>${fact}</p></div>`}` : html`
          <${PlaceSearch} id="place" inputRef=${search} invalid=${missing} onChoose=${choose} />
          ${missing && html`<p class="wrong" role="alert">Every journey needs a place. Choose one to go on.</p>`}
          <button type="button" class="soft wide" onClick=${async () => { const p = await onPick(); if (p) choose(p); }}><${Icon} n="map" />Point to it on the map</button>
          ${picker(adding ? 'Looking at your photo…' : 'Start from a photo')}`)}
      ${step === 1 && html`
          <div class="days">${[['Today', localDay()], ['Yesterday', yesterday]].map(([l, d]) => html`<button type="button" class="soft" aria-pressed=${f.date === d} onClick=${() => setDate(d)}>${l}</button>`)}</div>
          <label class="field" for="date">Or choose the day<input id="date" type="date" max=${localDay()} value=${f.date} onInput=${field('date')} /></label>
          <p class="bigdate">${f.date ? html`<b>${weekday}</b>${niceDate(f.date)}` : 'No date is fine too. Some journeys are timeless.'}</p>`}
      ${step === 2 && html`
          ${photos.length + adding > 0 && html`<ul class="shots">${photos.map((p, i) => html`<li key=${p.id}>
            ${p.url ? html`<img src=${p.url} alt=${`Photo ${i + 1}`} />` : html`<${Photo} id=${p.id} alt=${`Photo ${i + 1}`} />`}
            <button type="button" class="round" aria-label=${`Remove photo ${i + 1}`} onClick=${() => remove(p.id)}><${Icon} n="close" /></button>
            ${i === 0 ? html`<em>On the map</em>` : html`<button type="button" class="cover" onClick=${() => cover(p.id)}>Use on map</button>`}</li>`)}
            ${Array.from({ length: adding }, (_, i) => html`<li key=${`w${i}`} class="waiting"></li>`)}</ul>`}
          ${picker(photos.length ? 'Add more photos' : 'Choose your photos')}
          ${!photos.length && html`<p>No photos? Keep going. Your words are enough.</p>`}`}
      ${step === 3 && html`
          <input id="title" class="title" maxlength="120" aria-label="Title" placeholder=${place ? `A title, like “A day in ${place.name}”` : 'A title'} value=${f.title} onInput=${field('title')} />
          <textarea id="story" class="paper" ref=${story} rows="8" aria-label="Your story" placeholder="It began when…" value=${f.story} onInput=${field('story')}></textarea>
          <p>Stuck? Tap one to get going:</p>
          <div class="row starters">${STARTERS.map((s) => html`<button type="button" class="soft" onClick=${() => starter(s)}>${s.trim()}…</button>`)}</div>`}
      ${step === 4 && html`
          <p>How to reach, the best time to go, what the place means to the people who live there.</p>
          <textarea id="tips" class="paper" rows="6" aria-label="Tips for others" placeholder="Go early, and carry water…" value=${f.tips} onInput=${field('tips')}></textarea>`}
    </div>
    <div class="save">
      ${step > 0 && html`<button type="button" class="soft" aria-label="Back one stop" onClick=${() => go(step - 1)}><${Icon} n="back" /></button>`}
      ${place && !last && (old || step > 0) && html`<button type="button" class="soft" disabled=${wait} onClick=${save}>${old ? 'Save changes' : 'Finish here'}</button>`}
      <button class="main" disabled=${wait}>${adding ? 'Adding photos…' : saving ? 'Saving…' : last ? (old ? 'Save changes' : 'Finish my safarnama') : 'Next stop'}</button>
    </div>
  </form>`;
}

/** The end of the journey: a postcard with a fresh stamp. */
export function Arrival({ m, count, isNew, from, distance, onClose }) {
  return html`<div class="postcard">
    ${m.photos[0] ? html`<${Photo} id=${m.photos[0]} size="full" />` : html`<svg class="scene" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path style="fill:var(--lit)" d="M0 0h400v220H0z" /><circle cx="290" cy="110" r="38" fill="#ffe9a8" /><path style="fill:var(--strong)" d="M0 150C60 90 100 90 150 140 210 60 260 70 320 130 350 110 380 112 400 126V220H0z" /><path style="fill:var(--sea)" d="M0 184C90 150 170 190 250 176 320 164 360 176 400 170V220H0z" /></svg>`}
    <div class="stamp" aria-hidden="true"><b>${m.state}</b><span>${m.place !== m.state ? m.place : 'India'}</span><span>${niceDate(m.date)}</span></div>
    <div class="note"><h2>${isNew ? `${m.state} is now on your map` : 'Another safarnama written'}</h2>
      <p>${isNew ? (count === 1 ? 'Your first of 36 states and territories.' : `That makes ${count} of 36 states and territories.`) : `You keep going back to ${m.state}.`}
        ${from && distance >= 1 && ` You were ${Math.round(distance).toLocaleString('en-IN')} km from your last stop, ${from}.`}</p>
      <button class="main wide" onClick=${onClose}>Read my safarnama</button></div></div>`;
}
