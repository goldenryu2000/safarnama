import { html, render, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { FACTS } from './facts.js';
import { FAMOUS } from './famous.js';
import { Arrival, Journey } from './journey.js';
import { nearby } from './learn.js';
import { createMap } from './map.js';
import { describe, famousPlaces, loadPlaces } from './places.js';
import { restoreCopy, saveCopy, shareMemory } from './share.js';
import * as store from './store.js';
import { PlaceSearch } from './finder.js';
import { Replay } from './replay.js';
import { Story } from './story.js';
import { Dialog, forget, Icon, Photo, shownPhotos } from './ui.js';
import { fold, inOrder, km, niceDate, plural } from './util.js';
import { clearDraft, loadDraft, loadWishes, same, saveWishes } from './wishes.js';

// --- small pieces -----------------------------------------------------------
function Learn({ name, state, lat, lng }) {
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

// --- list of memories -------------------------------------------------------
function PlaceRow({ p, mark, onLook }) {
  return html`<li><button class="card" onClick=${() => onLook(p)}><span class=${`sign ${mark}`}><${Icon} n=${mark === 'wish' ? 'heart' : 'pin'} /></span>
    <span><b>${p.name}</b><span>${p.state}</span>${FAMOUS[p.name] && html`<span>${FAMOUS[p.name]}</span>`}</span></button></li>`;
}

/** Places to go: the person's own list, then ideas from states they haven't been to. */
function Discover({ memories, wishes, onLook, ask }) {
  const [turn, setTurn] = useState(0);
  const been = new Set(memories.map((m) => m.state));
  const open = famousPlaces().filter((p) => !wishes.some((w) => same(w, p)) && !memories.some((m) => m.place === p.name));
  const fresh = open.filter((p) => !been.has(p.state)), pool = fresh.length >= 5 ? fresh : open;
  // Step through the list with a stride so each set mixes different parts of India.
  const day = Math.floor(Date.now() / 864e5), ideas = [];
  for (let i = 0; i < pool.length && ideas.length < 5; i++) {
    const p = pool[((day + turn) * 5 + i * 19) % pool.length];
    if (!ideas.includes(p) && !ideas.some((x) => x.state === p.state && pool.length > 20)) ideas.push(p);
  }
  return html`<h2>Find any place in India</h2><div class="finder"><${PlaceSearch} id="explore" start=${ask} onChoose=${onLook} /></div>
    <h2>Want to go</h2>
    ${wishes.length ? html`<ul class="cards">${wishes.map((w) => html`<${PlaceRow} key=${w.name + w.state} p=${w} mark="wish" onLook=${onLook} />`)}</ul>`
      : html`<p>Nothing here yet. Tap a place on the map, then “Want to go”.</p>`}
    ${ideas.length > 0 && html`<h2>Ideas for you</h2><ul class="cards">${ideas.map((p) => html`<${PlaceRow} key=${p.name} p=${p} mark="idea" onLook=${onLook} />`)}</ul>
      <button class="soft wide" onClick=${() => setTurn(turn + 1)}>Show other ideas</button>`}`;
}

function List({ memories, wishes, tab, setTab, draft, onResume, onDiscard, onLook, group, onOpen, onAdd, onClearGroup, onReplay, onCopy, onRestore, busy }) {
  const [q, setQ] = useState(''), [ask, setAsk] = useState('');
  const visited = new Set(memories.map((m) => m.state)).size;
  const words = fold(q).split(/\s+/).filter(Boolean);
  const shown = memories.filter((m) => (!group || group.includes(m.id)) &&
    words.every((w) => fold(`${m.title} ${m.place} ${m.state} ${m.story} ${m.tips} ${niceDate(m.date)}`).includes(w)));
  let year;
  return html`<div class="view list">
    <header class="brand"><h1>Safarnama</h1><p>Your travels, on the map</p></header>
    ${draft && html`<div class="tips"><h2>You were writing something</h2><p>${draft.f.title || draft.place?.name || draft.f.story.slice(0, 60) || 'An unfinished safarnama'}${draft.photos ? '. Photos you had just added need adding again.' : ''}</p>
      <div class="row"><button class="main" onClick=${onResume}>Continue</button><button class="soft" onClick=${onDiscard}>Discard</button></div></div>`}
    <div class="switch"><button aria-pressed=${tab === 'mine'} onClick=${() => setTab('mine')}>My safarnamas</button><button aria-pressed=${tab === 'go'} onClick=${() => setTab('go')}>Discover</button></div>
    ${tab === 'go' ? html`<${Discover} memories=${memories} wishes=${wishes} onLook=${onLook} ask=${ask} />` : memories.length === 0 ? html`<div class="empty">
        <h2>Where have you been?</h2>
        <p>Every trip has a story. Tell yours with photos and words, and watch its state light up on the map.</p>
        <button class="main" onClick=${onAdd}><${Icon} n="plus" />Begin your first safarnama</button>
        <p>Or tap anywhere on the map to start there and learn about it.</p>
      </div>` : html`
      <div class="progress"><p><b>${visited}</b> of 36 states and territories visited</p>
        <div class="bar"><i style=${`width:${(visited / 36) * 100}%`}></i></div></div>
      <button class="main wide desk" onClick=${onAdd}><${Icon} n="plus" />Begin a safarnama</button>
      ${!group && inOrder(memories).length > 1 && html`<button class="soft wide" onClick=${onReplay}><${Icon} n="play" />Replay my travels</button>`}
      ${group ? html`<div class="row"><h2>${plural(group.length, 'safarnama')} at this spot</h2><button class="soft" onClick=${onClearGroup}>Show all</button></div>`
        : memories.length > 3 && html`<label class="search"><${Icon} n="search" /><input id="find" type="search" placeholder="Search your safarnamas" aria-label="Search your safarnamas" value=${q} onInput=${(e) => setQ(e.target.value)} /></label>`}
      ${!shown.length && html`<p>None of your safarnamas mention “${q}”.</p><button class="soft wide" onClick=${() => { setAsk(q); setTab('go'); }}><${Icon} n="search" />Find “${q}” on the map</button>`}
      <ul class="cards">${shown.map((m) => {
        const y = m.date.slice(0, 4), head = y !== year && html`<li class="year" key=${`y${y}`}><h2>${(year = y) || 'No date'}</h2></li>`;
        return [head, html`<li key=${m.id}><button class="card" onClick=${() => onOpen(m.id)}>
          ${m.photos[0] ? html`<${Photo} id=${m.photos[0]} />` : html`<span class="letter">${[...m.title][0]}</span>`}
          <span><b>${m.title}</b><span>${m.place === m.title ? m.state : m.place}</span><span>${niceDate(m.date)}</span></span></button></li>`];
      })}</ul>`}
    <footer>
      <p>Your journal is kept only on this device. Save a copy now and then so you never lose it.</p>
      <div class="row">${memories.length > 0 && html`<button class="soft" disabled=${busy} onClick=${onCopy}>Save a copy</button>`}
        <label class="soft button">Open a saved copy<input id="restore" type="file" accept=".zip,application/zip" disabled=${busy} onChange=${(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onRestore(f); }} /></label></div>
    </footer>
  </div>`;
}

// --- the app ----------------------------------------------------------------
const route = () => { const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/'); return { name, id }; };
const byDate = (a, b) => b.date.localeCompare(a.date) || b.created - a.created;

function App() {
  const [memories, setMemories] = useState(null), [at, setAt] = useState(route()), [ready, setReady] = useState(false);
  const [spot, setSpot] = useState(null), [seed, setSeed] = useState(null), [group, setGroup] = useState(null);
  const [picking, setPicking] = useState(null), [ask, setAsk] = useState(null), [toast, setToast] = useState(null);
  const [wishes, setWishesState] = useState(loadWishes), [tab, setTab] = useState('mine');
  // A draft left behind by a closed browser: reopen it at once if the form was open, otherwise offer it.
  const [draft, setDraft] = useState(loadDraft), [resume, setResume] = useState(() => ['new', 'edit'].includes(route().name));
  const [busy, setBusy] = useState(false), [broken, setBroken] = useState(false), [arrival, setArrival] = useState(null);
  const mapEl = useRef(), map = useRef(), dirty = useRef(false), mapTap = useRef(null), panel = useRef(), card = useRef(), live = useRef({}), timer = useRef(), here = useRef(at);

  const say = (text, undo) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = setTimeout(() => setToast(null), undo ? 9000 : 6000); };
  const go = (to) => { location.hash = `#/${to}`; };
  const reload = async () => setMemories((await store.allMemories()).sort(byDate));
  const setWishes = (list) => { saveWishes(list); setWishesState(list); };
  const look = (p) => { if (at.name) go(''); setSpot({ name: p.name, state: p.state, lat: p.lat, lng: p.lng }); };
  const dropDraft = () => { clearDraft(); setDraft(null); setResume(false); };
  const confirm = (q) => new Promise((ok) => setAsk({ ...q, done: (v) => { setAsk(null); ok(v); } }));
  const endPick = (v) => { live.current.picking?.(v); setPicking(null); };

  live.current = {
    picking,
    pin: (id) => go(`m/${id}`),
    group: (ids) => { setGroup(ids); go('list'); },
    place: (p) => {
      if (at.name === 'replay') return;
      if (picking) return endPick(p);
      if (!['new', 'edit'].includes(at.name)) return look(p);
      mapTap.current?.(p);
    },
    tap: (lat, lng, slack, name) => {
      if (at.name === 'replay') return;
      const d = describe(lat, lng, slack);
      if (d && name) d.name = name;
      if (!d) return say(picking ? 'That’s outside India. Tap somewhere inside it.' : 'Safarnama covers India for now. The rest of the world comes later.');
      if (picking) return endPick(d);
      if (['new', 'edit'].includes(at.name)) return mapTap.current?.(d);
      setSpot(d);
      if (at.name) go('');
    },
  };

  useEffect(() => {
    reload().catch(() => setBroken(true));
    createMap(mapEl.current, { onPin: (id) => live.current.pin(id), onGroup: (ids) => live.current.group(ids), onPlace: (p) => live.current.place(p), onTap: (...a) => live.current.tap(...a) })
      .then(async (m) => { map.current = m; window.safarnamaMap = m.map; await loadPlaces(m.states); m.showFamous(famousPlaces()); setReady(true); })
      .catch((e) => { console.error(e); setBroken(true); });
    const moved = async () => {
      const next = route(), from = here.current;
      if (dirty.current && (next.name !== from.name || next.id !== from.id)) {
        const url = location.hash;
        history.replaceState(null, '', `#/${from.name}${from.id ? `/${from.id}` : ''}`);
        if (!(await confirm({ title: 'Leave without saving?', text: 'What you wrote here will be lost.', yes: 'Leave', no: 'Keep writing' }))) return;
        dirty.current = false; dropDraft(); history.replaceState(null, '', url);
      }
      live.current.picking?.(null); setPicking(null);
      here.current = next; setAt(next);
    };
    const leaving = (e) => { if (dirty.current) e.preventDefault(); };
    addEventListener('hashchange', moved); addEventListener('beforeunload', leaving);
    return () => { removeEventListener('hashchange', moved); removeEventListener('beforeunload', leaving); };
  }, []);

  const open = memories?.find((m) => m.id === at.id);
  const replaying = at.name === 'replay' && ready && memories && inOrder(memories).length > 1;
  useEffect(() => { if (ready && memories && !replaying) { map.current.show(memories); map.current.showTrips(memories); } }, [ready, memories, replaying]);
  useEffect(() => { if (ready) map.current.showWishes(wishes); }, [ready, wishes]);
  useEffect(() => { if (ready) map.current.setPicking(!!picking); }, [ready, picking]);
  useEffect(() => { if (!ready) return; if (['new', 'edit'].includes(at.name)) return; const on = !at.name && spot; map.current.mark(on || null); if (on) map.current.uncover(on, card.current); }, [ready, spot, at]);
  useLayoutEffect(() => { panel.current?.scrollTo(0, 0); }, [at]); // before it is drawn, so nothing jumps under a finger
  useEffect(() => { if (at.name) setSpot(null); if (at.name !== 'list' && at.name !== 'm') setGroup(null); }, [at]);
  useEffect(() => { if (ready && open && at.name === 'm') map.current.goTo(open.lat, open.lng); }, [ready, at, !!open]);

  const add = (place) => { setResume(false); setSeed(place?.state ? place : null); if (!place?.state) map.current?.mark(null); go('new'); };
  const save = async (m, photos, dropped) => {
    try { await store.saveMemory(m, photos, dropped); }
    catch (e) {
      console.error(e);
      say(e?.name === 'QuotaExceededError' ? 'This device is out of space. Remove some photos and try again.' : 'That didn’t save. Please try again.');
      return false;
    }
    const isEdit = memories.some((x) => x.id === m.id), isNew = !memories.some((x) => x.state === m.state && x.id !== m.id);
    const before = memories.find((x) => m.date && x.date && x.date <= m.date); // newest first
    dirty.current = false; store.keepSafe(); forget(dropped); dropDraft();
    setWishes(wishes.filter((w) => w.name !== m.place && km(w.lat, w.lng, m.lat, m.lng) > 2)); // been there now
    await reload(); go(`m/${m.id}`);
    if (isEdit) say('Changes saved.');
    else setArrival({ m, isNew, count: new Set([...memories, m].map((x) => x.state)).size, from: before?.place, distance: before ? km(before.lat, before.lng, m.lat, m.lng) : 0 });
    return true;
  };
  const remove = async (m) => {
    if (!(await confirm({ title: `Delete “${m.title}”?`, text: m.photos.length ? `Its ${plural(m.photos.length, 'photo')} will be deleted too.` : '', yes: 'Delete', no: 'Keep it' }))) return;
    const photos = await store.loadPhotos(m);
    await store.removeMemory(m); go(''); await reload(); forget(m.photos);
    say('Safarnama deleted.', async () => { await store.saveMemory(m, photos); await reload(); setToast(null); });
  };
  const working = async (job, sorry) => { setBusy(true); try { await job(); } catch (e) { console.error(e); say(sorry); } setBusy(false); };

  if (broken) return html`<div class="broken"><h1>Safarnama couldn’t start</h1><p>Close this tab and open it again. If you are in a private window, use a normal one: private windows can’t keep a journal.</p></div>`;
  const view = at.name === 'm' && open ? 'detail' : at.name === 'new' || (at.name === 'edit' && open) ? 'editor' : 'list';
  const mapOnly = !!picking || (view === 'list' && at.name !== 'list');
  return html`<div class=${`app ${mapOnly ? 'show-map' : 'show-panel'} ${picking ? 'picking' : ''} at-${view} ${replaying ? 'replaying' : ''}`}>
    <main class="panel" ref=${panel}>
      ${!memories || !ready ? html`<div class="view"><header class="brand"><h1>Safarnama</h1><p>Opening your map…</p></header></div>`
      : view === 'detail' ? html`<${Story} key=${open.id} m=${open} memories=${memories} onOpen=${(id) => go(`m/${id}`)} onReplay=${() => go('replay')} busy=${busy} onBack=${() => go('list')} onEdit=${() => go(`edit/${open.id}`)} onDelete=${() => remove(open)}
          onShare=${() => working(async () => { if (await shareMemory(open) === 'saved') say('Saved as a page in your Downloads. Send that file to anyone.'); }, 'That couldn’t be shared. Please try again.')}><${Learn} name=${open.place} state=${open.state} lat=${open.lat} lng=${open.lng} /></${Story}>`
      : view === 'editor' ? html`<${Journey} key=${at.id ?? 'new'} old=${at.name === 'edit' ? open : null} seed=${seed} draft=${resume && draft && (draft.id ?? null) === (at.id ?? null) ? draft : null} onSave=${save} onCancel=${() => (at.name === 'edit' ? go(`m/${at.id}`) : go(''))}
          onPick=${() => new Promise((ok) => setPicking(() => ok))} onPlace=${(p) => { map.current.mark(p); map.current.goTo(p.lat, p.lng); }} mapTap=${mapTap} setDirty=${(v) => { dirty.current = v; }} say=${say} />`
      : html`<${List} memories=${memories} wishes=${wishes} tab=${group ? 'mine' : tab} setTab=${(t) => { setGroup(null); setTab(t); }} onLook=${(p) => { look(p); map.current.goTo(p.lat, p.lng); }}
          draft=${draft} onDiscard=${dropDraft} onResume=${() => { setResume(true); go(draft.id && memories.some((m) => m.id === draft.id) ? `edit/${draft.id}` : 'new'); }} group=${group} busy=${busy} onOpen=${(id) => go(`m/${id}`)} onAdd=${() => add()} onClearGroup=${() => setGroup(null)} onReplay=${() => go('replay')}
          onCopy=${() => working(async () => { await saveCopy(); say('Copy saved in your Downloads. Keep it somewhere safe.'); }, 'The copy couldn’t be saved. Please try again.')}
          onRestore=${(file) => working(async () => { const n = await restoreCopy(file); forget(shownPhotos()); await reload(); setWishesState(loadWishes()); say(`${plural(n, 'safarnama')} added from your copy.`); }, 'That file isn’t a Safarnama copy.')} />`}
    </main>
    <div class="stage">
      <div class="map" ref=${mapEl} role="region" aria-label="Map of India"></div>
      <button class="soft home" onClick=${() => map.current?.home()}>See all India</button>
      ${ready && memories && !picking && !replaying && html`<div class="mini"><b>Safarnama</b>${memories.length ? html`<span>${new Set(memories.map((m) => m.state)).size} of 36 visited</span>` : html`<span>Tap a place to begin</span>`}</div>`}
      ${replaying && html`<${Replay} memories=${memories} map=${map.current} onClose=${() => { go(''); map.current.home(); }} onRead=${(id) => go(`m/${id}`)} />`}
      ${picking && html`<div class="banner" role="status"><b>Tap the place on the map</b><button class="soft" onClick=${() => endPick(null)}>Cancel</button></div>`}
      ${spot && !at.name && html`<aside class="spot" ref=${card}><button class="round" aria-label="Close" onClick=${() => setSpot(null)}><${Icon} n="close" /></button>
        <h2>${spot.name}</h2>${spot.state !== spot.name && html`<p>${spot.state}</p>`}
        <button class="main wide" onClick=${() => add(spot)}><${Icon} n="plus" />Begin a safarnama here</button>
        <button class="soft wide wishbtn" aria-pressed=${wishes.some((w) => same(w, spot))} onClick=${() => setWishes(wishes.some((w) => same(w, spot)) ? wishes.filter((w) => !same(w, spot)) : [...wishes, spot])}>
          <${Icon} n="heart" />${wishes.some((w) => same(w, spot)) ? 'On your Want to go list' : 'Want to go'}</button>
        <${Learn} name=${spot.name} state=${spot.state} lat=${spot.lat} lng=${spot.lng} /></aside>`}
    </div>
    ${view === 'list' && !picking && !replaying && html`<nav class="tabs" aria-label="Main">
      <button aria-current=${at.name !== 'list' ? 'page' : undefined} onClick=${() => go('')}><${Icon} n="map" />Map</button>
      <button class="add" onClick=${() => add()}><${Icon} n="plus" />Begin</button>
      <button aria-current=${at.name === 'list' ? 'page' : undefined} onClick=${() => go('list')}><${Icon} n="book" />Safarnamas</button></nav>`}
    <div class="toast-area" role="status">${toast && html`<div class="toast">${toast.text}${toast.undo && html`<button onClick=${toast.undo}>Undo</button>`}</div>`}</div>
    ${arrival && html`<${Dialog} className="arrival" onClose=${() => setArrival(null)}><${Arrival} ...${arrival} onClose=${() => setArrival(null)} /></${Dialog}>`}
    ${ask && html`<${Dialog} className="ask" onClose=${() => ask.done(false)}><h2>${ask.title}</h2>${ask.text && html`<p>${ask.text}</p>`}
      <div class="row"><button class="main" onClick=${() => ask.done(false)}>${ask.no}</button><button class="soft" onClick=${() => ask.done(true)}>${ask.yes}</button></div></${Dialog}>`}
  </div>`;
}

// Canvas and map text only use fonts that are already loaded.
await Promise.race([Promise.all(['700 25px "Baloo 2"', '400 16px Mukta'].map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 3000))]).catch(() => {});
render(html`<${App} />`, document.getElementById('app'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
