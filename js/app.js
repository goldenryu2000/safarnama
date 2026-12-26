import { html, render, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../vendor/preact-htm.mjs';
import { Bring } from './bring.js';
import { Credit, Discover, Learn, Picture, StatePage } from './discover.js';
import { FACTS } from './facts.js';
import { Draft, Home, StopCard, Trip, Trips } from './home.js';
import { createMap } from './map.js';
import { describe, famousPlaces, loadPlaces } from './places.js';
import { Replay } from './replay.js';
import { SAMPLE_ID, SAMPLE_STOPS, SAMPLE_TRIP } from './sample.js';
import { PICTURES } from './pictures.js';
import { Poster } from './poster.js';
import { Install, lastCopy, Settings } from './settings.js';
import { buzz, useBack } from './device.js';
import { restoreCopy, saveCopy, shareMemory, shareTrip } from './share.js';
import * as store from './store.js';
import { Story } from './story.js';
import { loadLook, paint, saveLook, themeOf } from './themes.js';
import { buildTrips, newTrip, settle, arranged } from './trips.js';
import { Looks, LooksButton } from './looks.js';
import { Dialog, forget, Icon, Name, shownPhotos } from './ui.js';
import { km, localDay, plural } from './util.js';
import { clearDraft, loadDraft, loadWishes, same, saveWishes } from './wishes.js';
import { Arrival, Write } from './write.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const route = () => { const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/'); return { name: name === 'list' ? 'trips' : name, id: id && decodeURIComponent(id) }; };
const byDate = (a, b) => b.date.localeCompare(a.date) || b.created - a.created;
const WRITING = ['new', 'edit'], BUSY = [...WRITING, 'bring'];

/** Follows a link; the photo that was tapped grows into the story's first photo. */
function go(to, e) {
  const img = e?.currentTarget?.querySelector('img'), here = `#/${to}`;
  if (!img || !document.startViewTransition || calm.matches) { location.hash = here; return; }
  img.style.viewTransitionName = 'grow';
  const t = document.startViewTransition(async () => {
    img.style.viewTransitionName = '';
    location.hash = here;
    for (let i = 0; i < 20 && !document.querySelector('.hero img[src]'); i++) await new Promise((ok) => setTimeout(ok, 15));
  });
  for (const p of [t.ready, t.finished]) p.catch(() => {}); // turning the phone mid-way only skips the animation
}

const touch = matchMedia('(pointer: coarse)');
function App() {
  const [memories, setMemories] = useState(null), [records, setRecords] = useState([]), [look, setLookState] = useState(loadLook), [into, setInto] = useState(null), [ask0, setAsk0] = useState('');
  const queue = useRef(Promise.resolve());
  const [at, setAt] = useState(route()), [ready, setReady] = useState(false);
  const [spot, setSpot] = useState(null), [seed, setSeed] = useState(null), [group, setGroup] = useState(null);
  const [picking, setPicking] = useState(null), [ask, setAsk] = useState(null), [toast, setToast] = useState(null);
  const [wishes, setWishesState] = useState(loadWishes);
  // A draft left behind by a closed browser: reopen it at once if the form was open, otherwise offer it.
  const [draft, setDraft] = useState(loadDraft), [resume, setResume] = useState(() => WRITING.includes(route().name));
  const [away, setAway] = useState(false), [turn, setTurn] = useState(0), [dressing, setDressing] = useState(false), [homely, setHomely] = useState(() => !!localStorage.getItem('safarnama.homely')), [later, setLater] = useState(() => localStorage.getItem('safarnama.later') ?? '');
  const [busy, setBusy] = useState(false), [broken, setBroken] = useState(false), [arrival, setArrival] = useState(null), [poster, setPoster] = useState(null);
  const mapEl = useRef(), map = useRef(), dirty = useRef(false), mapTap = useRef(null), panel = useRef(), card = useRef(), live = useRef({}), timer = useRef(), here = useRef(at), themeRef = useRef(look.theme);

  const say = (text, undo) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = setTimeout(() => setToast(null), undo ? 9000 : 6000); };
  // One at a time, so that two readings never both make a trip for the same stop.
  const reload = () => (queue.current = queue.current.catch(() => {}).then(async () => {
    const { stops, trips } = await store.loadAll(), changed = settle(stops, trips);
    if (changed.length) await store.saveMany(changed);
    setRecords(trips); setMemories(stops.sort(byDate));
  }));
  const setLook = (l) => { saveLook(l); setLookState(l); };
  const setWishes = (list) => { saveWishes(list); setWishesState(list); };
  const lookHere = (p) => { if (at.name) go(''); setSpot({ name: p.name, state: p.state, lat: p.lat, lng: p.lng }); };
  const dropDraft = () => { clearDraft(); setDraft(null); setResume(false); };
  const confirm = (q) => new Promise((ok) => setAsk({ ...q, done: (v) => { setAsk(null); ok(v); } }));
  const endPick = (v) => { live.current.picking?.(v); setPicking(null); };

  live.current = {
    picking,
    pin: (id) => go(`m/${id}`),
    group: (ids) => setGroup(ids),
    place: (p) => {
      if (at.name === 'replay') return;
      if (picking) return endPick(p);
      if (at.name === 'bring') return;
      if (!BUSY.includes(at.name)) return lookHere(p);
      mapTap.current?.(p);
    },
    tap: (lat, lng, slack, name) => {
      if (at.name === 'replay' || at.name === 'bring') return;
      const d = describe(lat, lng, slack);
      if (d && name) d.name = name;
      if (!d) return say(picking ? 'That’s outside India. Tap somewhere inside it.' : 'Safarnama covers India for now. The rest of the world comes later.');
      if (picking) return endPick(d);
      if (BUSY.includes(at.name)) return mapTap.current?.(d);
      setSpot(d);
      if (at.name) go('');
    },
  };

  useEffect(() => {
    reload().catch(() => setBroken(true));
    createMap(mapEl.current, themeRef.current, { onPin: (id) => live.current.pin(id), onGroup: (ids) => live.current.group(ids), onPlace: (p) => live.current.place(p), onTap: (...a) => live.current.tap(...a), onAway: setAway })
      .then(async (m) => { map.current = m; window.safarnamaMap = m.map; await loadPlaces(m.states); m.showFamous(famousPlaces()); setReady(true); const s = document.getElementById('splash'); s?.classList.add('gone'); setTimeout(() => s?.remove(), 1200); })
      .catch((e) => { console.error(e); document.getElementById('splash')?.remove(); setBroken(true); });
    const moved = async () => {
      const next = route(), from = here.current;
      if (dirty.current && (next.name !== from.name || next.id !== from.id)) {
        const url = location.hash;
        history.replaceState(null, '', `#/${from.name}${from.id ? `/${from.id}` : ''}`);
        if (!(await confirm({ title: 'Leave without saving?', text: from.name === 'bring' ? 'The photos you chose won’t be added.' : 'Your last changes couldn’t be saved, and will be lost.', yes: 'Leave', no: 'Keep going' }))) return;
        dirty.current = false; history.replaceState(null, '', url);
      }
      live.current.picking?.(null); setPicking(null);
      here.current = next; setAt(next);
    };
    const leaving = (e) => { if (dirty.current) e.preventDefault(); };
    addEventListener('hashchange', moved); addEventListener('beforeunload', leaving);
    return () => { removeEventListener('hashchange', moved); removeEventListener('beforeunload', leaving); };
  }, []);

  const trips = useMemo(() => buildTrips(memories ?? [], records), [memories, records]);
  const open = memories?.find((m) => m.id === at.id) ?? (at.name === 'm' ? SAMPLE_STOPS.find((m) => m.id === at.id) : undefined);
  const wanted = at.name === 'm' ? open?.trip : at.id, sample = wanted === SAMPLE_ID, trip = sample ? SAMPLE_TRIP : trips.find((t) => t.id === wanted);
  const replayStops = at.name === 'replay' && memories ? (at.id ? trip?.stops ?? [] : [...trips].reverse().flatMap((t) => t.stops).filter((m) => m.date)) : [];
  const replaying = ready && replayStops.length > 1;
  const onTrip = ready && trip && ['trip', 'm'].includes(at.name) ? trip : null;
  // Stories and trips wear the colours of their place; everything else wears the person's own.
  const local = look.places && at.name === 'state' ? themeOf(at.id) : !onTrip || !look.places ? null : at.name === 'm' ? themeOf(open.state) : new Set(onTrip.states.map(themeOf)).size === 1 ? themeOf(onTrip.states[0]) : null;
  const theme = local ?? look.theme;
  useEffect(() => { setDressing(false); setPoster(null); }, [at]);
  useBack(!!spot && !at.name, () => setSpot(null)); useBack(dressing, () => setDressing(false)); useBack(!!picking, () => endPick(null));
  useEffect(() => {
    if (!spot) return;
    setDressing(false);
    const key = (e) => { if (e.key === 'Escape') setSpot(null); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [spot]);
  themeRef.current = theme;
  useLayoutEffect(() => { paint(theme); if (ready) map.current.recolour(theme); }, [theme, ready]);
  useEffect(() => { if (!ready || !memories || replaying) return; map.current.show(onTrip ? onTrip.stops : memories, onTrip === SAMPLE_TRIP ? SAMPLE_STOPS : memories); if (!onTrip) { map.current.closeTrip(); map.current.showTrips(trips); } }, [ready, memories, trips, onTrip, replaying]);
  useEffect(() => { if (onTrip && at.name === 'trip') map.current.openTrip(onTrip.stops); }, [onTrip, at.name]);
  useEffect(() => { if (ready && open && at.name === 'm') map.current.goTo(open.lat, open.lng); }, [ready, at, !!open]);
  const wasOnTrip = useRef(null); // leaving a trip, the map shows all of India again
  useEffect(() => { if (wasOnTrip.current && !onTrip && ['trips', 'discover', 'settings'].includes(at.name)) map.current.home(); wasOnTrip.current = onTrip; }, [onTrip, at.name]);
  useEffect(() => { // a link to something that isn't in this journal
    if (!ready || !memories || !(at.name === 'trip' || at.name === 'm' || at.name === 'state' || at.name === 'replay') || (at.name === 'state' ? FACTS[at.id] : at.name === 'replay' ? replaying || !at.id : at.name === 'm' ? open : trip)) return;
    const t = setTimeout(() => { go(''); say('That isn’t in this journal.'); }, 600);
    return () => clearTimeout(t);
  }, [ready, memories, trips, at]);
  const homed = useRef(false), arranging = useRef(null); // the trip to open ready for arranging
  useEffect(() => { if (at.name !== 'trip') arranging.current = null; }, [at]);
  useEffect(() => { if (ready && memories && !at.name && !spot) { map.current.home(!homed.current); homed.current = true; } }, [ready, !!memories, at.name]);
  useEffect(() => { if (ready) map.current.showWishes(wishes); }, [ready, wishes]);
  useEffect(() => { if (ready) map.current.setPicking(!!picking); }, [ready, picking]);
  useEffect(() => { if (!ready) return; if (BUSY.includes(at.name)) return; const on = !at.name && spot; map.current.mark(on || null); if (on) map.current.uncover(on, card.current); else map.current.settle(); }, [ready, spot, at]);
  useLayoutEffect(() => { panel.current?.scrollTo(0, 0); }, [at]); // before it is drawn, so nothing jumps under a finger
  useEffect(() => { if (at.name) setSpot(null); setGroup(null); if (at.name !== 'discover') setAsk0(''); }, [at]);

  const bring = (t = null) => { setInto(t); go('bring'); };
  const add = (place, t = null) => { setInto(t); setResume(false); setSeed(place?.state ? place : null); if (!place?.state) map.current?.mark(null); go('new'); };
  const unsaved = (e) => {
    console.error(e);
    say(e?.name === 'QuotaExceededError' ? 'This device is out of space. Remove some photos and try again.' : 'That didn’t save. Please try again.');
    return false;
  };
  const visited = (list) => setWishes(wishes.filter((w) => !list.some((m) => w.name === m.place || km(w.lat, w.lng, m.lat, m.lng) <= 2))); // been there now
  const saveTrip = async (t, isNew, stops, photos, order) => {
    const kept = isNew ? { id: t.id, kind: 'trip', title: t.title, created: t.created } : records.find((r) => r.id === t.id);
    try { await store.saveMany(isNew || order ? [{ ...kept, ...(order && { order }) }, ...stops] : stops, photos); }
    catch (e) { return unsaved(e); }
    dirty.current = false; store.keepSafe(); visited(stops);
    await reload(); go(`trip/${t.id}`); say(`${plural(photos.length, 'photo')} added at ${plural(stops.length, 'stop')}.`);
    return true;
  };
  const rename = async (t, title) => { await store.saveMany([{ ...records.find((r) => r.id === t.id), title }]); await reload(); };
  /** Keeps the order the person gave the stops. In date order there is nothing to keep. */
  const arrange = async (t, ids) => {
    const { order: _, ...rest } = records.find((r) => r.id === t.id), byDate_ = arranged(t.stops).map((m) => m.id).join();
    await store.saveMany([ids && ids.join() !== byDate_ ? { ...rest, order: ids } : rest]); await reload();
  };
  /** Moves a stop to the trip `to`, or to a new one. A trip left empty is removed. */
  const move = async (m, to) => {
    const fresh = to ? null : newTrip(), from = trips.find((t) => t.id === m.trip);
    await store.saveMany([...(fresh ? [fresh] : []), { ...m, trip: to ?? fresh.id }]);
    if (from.stops.length === 1) await store.removeMany([{ id: from.id }]);
    await reload(); go(`trip/${from.stops.length === 1 ? to : from.id}`);
    say(`${m.place} moved.`);
  };
  /** Saves what is being written, as it is written. The screen stays as it is until the person is done. */
  const keep = async (m, photos) => {
    const trip = m.trip ?? memories.find((x) => x.id === m.id)?.trip ?? (into && trips.some((t) => t.id === into.id) ? into.id : undefined);
    try { await store.saveMemory({ ...m, ...(trip && { trip }) }, photos); }
    catch (e) { if (!dirty.current) unsaved(e); dirty.current = true; return false; }
    dirty.current = false; store.keepSafe(); dropDraft();
    if (here.current.name === 'new' && route().name === 'new') { history.replaceState(null, '', `#/edit/${m.id}`); here.current = { name: 'edit', id: m.id }; } // reopening the app comes back here
    return true;
  };
  const closed = async (gone) => { if (gone.length) await store.dropPhotos(gone); forget(gone); await reload(); };
  const finish = async (m, first) => {
    const isNew = !memories.some((x) => x.state === m.state && x.id !== m.id);
    const before = memories.find((x) => m.date && x.date && x.date <= m.date); // newest first
    visited([m]);
    await reload(); go(`m/${m.id}`);
    if (first) buzz('done');
    if (first) setArrival({ m, isNew, count: new Set([...memories, m].map((x) => x.state)).size, from: before?.place, distance: before ? km(before.lat, before.lng, m.lat, m.lng) : 0 });
  };
  const throwAway = async (m) => {
    if (!m) return go(into ? `trip/${into.id}` : '');
    if (!(await confirm({ title: 'Throw this away?', text: `${m.title}${m.photos.length ? ` and its ${plural(m.photos.length, 'photo')}` : ''} will be deleted.`, yes: 'Throw away', no: 'Keep writing' }))) return;
    await store.removeMany([m]); go(into ? `trip/${into.id}` : ''); await reload();
  };
  /** The photo the person chose for a trip: its cover, and the background of its picture. */
  const setCover = async (t, id) => { try { await store.saveMany([{ ...records.find((r) => r.id === t.id), cover: id }]); await reload(); } catch (e) { console.error(e); say('The cover couldn’t be changed. Please try again.'); } };
  /** Deletes stops of one trip, and the trip itself when none are left. */
  const remove = async (list, title, done) => {
    const t = trips.find((x) => x.id === list[0].trip), all = list.length === t.stops.length, n = list.reduce((s, m) => s + m.photos.length, 0);
    if (!(await confirm({ title: `Delete “${title}”?`, text: all && list.length > 1 ? `Its ${plural(list.length, 'stop')}${n ? ` and ${plural(n, 'photo')}` : ''} will be deleted.` : n ? `Its ${plural(n, 'photo')} will be deleted too.` : '', yes: 'Delete', no: 'Keep it' }))) return;
    const photos = (await Promise.all(list.map(store.loadPhotos))).flat(), gone = all ? [...list, records.find((r) => r.id === t.id)] : list;
    await store.removeMany(gone); go(all ? 'trips' : `trip/${t.id}`); await reload(); forget(list.flatMap((m) => m.photos));
    say(done, async () => { await store.saveMany(gone, photos); await reload(); setToast(null); });
  };
  const working = async (job, sorry) => { setBusy(true); try { await job(); } catch (e) { console.error(e); say(sorry); } setBusy(false); };

  if (broken) return html`<div class="broken"><h1>Safarnama couldn’t start</h1><p>Close this tab and open it again. If you are in a private window, use a normal one: private windows can’t keep a journal.</p></div>`;
  const view = at.name === 'm' && open && trip ? 'story' : at.name === 'trip' && trip ? 'trip' : at.name === 'new' || (at.name === 'edit' && open) ? 'editor' : at.name === 'state' && FACTS[at.id] ? 'state' : ['trips', 'discover', 'settings', 'bring'].includes(at.name) ? at.name : 'home';
  const heading = replaying ? 'Replay' : { story: open?.title, trip: trip?.name, trips: 'Trips', discover: 'Discover', state: at.id, settings: 'Settings', bring: 'Add a trip', editor: 'Writing' }[view];
  document.title = heading ? `${heading} · Safarnama` : 'Safarnama';
  const tab = { story: 'trips', trip: 'trips', state: 'discover', settings: '' }[view] ?? view;
  const toState = (s) => go(`state/${encodeURIComponent(s)}`);
  const copy = () => working(async () => { await saveCopy(); localStorage.setItem('safarnama.copied', localDay()); say('Copy saved in your Downloads. Keep it somewhere safe.'); }, 'The copy couldn’t be saved. Please try again.');
  // Once there is something to lose, offer a copy: a week after the last one if anything is newer, and never within a week of "Later".
  const weekAgo = localDay(new Date(Date.now() - 7 * 864e5)), unsafe = memories?.length > 2 && later <= weekAgo && lastCopy() <= weekAgo && memories.some((m) => localDay(new Date(m.created)) >= lastCopy());
  const lookAt = (p) => { lookHere(p); map.current.goTo(p.lat, p.lng); };
  const nav = html`<nav class="tabs" aria-label="Main"><button class="brand" aria-label="Safarnama, go to the map" onMouseEnter=${() => setTurn((n) => n + 1)} onClick=${() => { setSpot(null); go(''); }}><${Name} turn=${`${turn} ${look.theme}`} /></button>
    ${[['home', '', 'map', 'Map'], ['trips', 'trips', 'trips', 'Trips']].map(([k, to, icon, label]) => html`<button aria-current=${tab === k ? 'page' : undefined} onClick=${() => { setSpot(null); if (tab === k) panel.current.scrollTo({ top: 0, behavior: 'smooth' }); go(to); }}><${Icon} n=${icon} />${label}</button>`)}
    <button class="main add" onClick=${() => bring()}><${Icon} n="plus" />Add</button>
    <button aria-current=${tab === 'discover' ? 'page' : undefined} onClick=${() => go('discover')}><${Icon} n="compass" />Discover</button>
    <button class="desk" aria-current=${view === 'settings' ? 'page' : undefined} onClick=${() => go('settings')}><${Icon} n="gear" />Settings</button></nav>`;
  return html`<div class=${`app at-${view} ${picking ? 'picking' : ''} ${replaying ? 'replaying' : ''} ${spot && !at.name ? 'spotted' : ''} ${dressing ? 'dressing' : ''}`}>
    ${nav}
    <div class="stage">
      <div class="map" ref=${mapEl} role="region" aria-label="Map of India"></div>
      ${!picking && !replaying && html`<div class="corner">${ready && !local && !BUSY.includes(at.name) && html`<${LooksButton} theme=${look.theme} open=${dressing} onClick=${() => { setSpot(null); setDressing(!dressing); }} />`}${away && html`<button class="soft" onClick=${() => map.current?.home()}>See all India</button>`}</div>`}
      ${dressing && html`<${Looks} theme=${look.theme} onPick=${(k) => setLook({ ...look, theme: k })} onClose=${() => setDressing(false)} />`}
      ${replaying && html`<${Replay} key=${at.id ?? 'all'} name=${at.id ? trip.name : undefined} memories=${replayStops} map=${map.current} onPoster=${(t) => setPoster(at.id ? trip : t)} onClose=${() => go(at.id ? `trip/${at.id}` : '')} onRead=${(id) => go(`m/${id}`)} />`}
      ${picking && html`<div class="banner" role="status"><b>Tap the place on the map</b><button class="soft" onClick=${() => endPick(null)}>Cancel</button></div>`}
    </div>
    <main class="panel" ref=${panel}>
      ${!memories || !ready ? html`<div class="sheet view opening-map"><${Name} /><p>Opening your map…</p></div>`
      : view === 'story' ? html`<${Story} key=${open.id} m=${open} trip=${trip} sample=${sample} onOpen=${(id, e) => go(`m/${id}`, e)} onReplay=${() => go(`replay/${trip.id}`)} busy=${busy} onBack=${() => go(`trip/${trip.id}`)} onEdit=${() => go(`edit/${open.id}`)} onDelete=${() => remove([open], open.title, 'Stop deleted.')}
          onShare=${() => working(async () => { if (await shareMemory(open) === 'saved') say('Saved as a page in your Downloads. Send that file to anyone.'); }, 'That couldn’t be shared. Please try again.')}><${Learn} name=${open.place} state=${open.state} lat=${open.lat} lng=${open.lng} onState=${toState} /></${Story}>`
      : view === 'trip' ? html`<${Trip} key=${trip.id} t=${trip} trips=${trips} sample=${sample} onPoster=${setPoster} busy=${busy} onBack=${() => go(sample ? '' : 'trips')} onOpen=${(id, e) => go(`m/${id}`, e)} onReplay=${(id) => go(`replay/${id}`)} onRename=${(v) => rename(trip, v)} onAdd=${() => bring(sample ? null : trip)} onMove=${move} onArrange=${(ids) => arrange(trip, ids)} arranging=${arranging.current === trip.id} onDelete=${() => remove(trip.stops, trip.name, 'Trip deleted.')}
          onShare=${() => working(async () => { if (await shareTrip(trip) === 'saved') say('Saved as a page in your Downloads. Send that file to anyone.'); }, 'That couldn’t be shared. Please try again.')} />`
      : view === 'trips' ? html`<${Trips} trips=${trips} stops=${memories} onTrip=${(id) => go(`trip/${id}`)} onOpen=${(id, e) => go(`m/${id}`, e)} onBring=${() => bring()} onFind=${(q) => { setAsk0(q); go('discover'); }} />`
      : view === 'discover' ? html`<${Discover} key=${ask0} stops=${memories} wishes=${wishes} ask=${ask0} onLook=${lookAt} onState=${toState} />`
      : view === 'state' ? html`<${StatePage} key=${at.id} name=${at.id} stops=${memories} wishes=${wishes} onBack=${() => go('discover')} onLook=${lookAt} onOpen=${(id, e) => go(`m/${id}`, e)} />`
      : view === 'settings' ? html`<${Settings} onColours=${() => setDressing(true)} look=${look} setLook=${setLook} busy=${busy} some=${memories.length > 0} onExample=${() => go(`trip/${SAMPLE_ID}`)} onBack=${() => history.back()}
          onCopy=${copy}
          onRestore=${(file) => working(async () => { const n = await restoreCopy(file); forget(shownPhotos()); await reload(); setWishesState(loadWishes()); say(`${plural(n, 'stop')} added from your copy.`); }, 'That file isn’t a Safarnama copy.')} />`
      : view === 'bring' ? html`<${Bring} key=${into?.id ?? 'new'} into=${into} trips=${trips} onSave=${saveTrip} onOne=${() => add(null, into)} onCancel=${() => go(into ? `trip/${into.id}` : '')} setDirty=${(v) => { dirty.current = v; }} say=${say} />`
      : view === 'editor' ? html`<${Write} key=${at.id ?? 'new'} old=${at.name === 'edit' ? open : null} seed=${seed} day=${into?.end} draft=${resume && draft && (draft.id ?? null) === (at.id ?? null) ? draft : null} onKeep=${keep} onDone=${finish} onClosed=${closed} onThrow=${throwAway} onLeave=${() => go(into ? `trip/${into.id}` : '')}
          onPick=${() => new Promise((ok) => setPicking(() => ok))} onPlace=${(p) => { map.current.mark(p); map.current.goTo(p.lat, p.lng); }} mapTap=${mapTap} say=${say} />`
      : html`<${Home} trips=${trips} stops=${memories} sample=${SAMPLE_TRIP} foot=${!unsafe ? !homely && touch.matches && html`<${Install} some=${memories.length > 0} onLater=${() => { localStorage.setItem('safarnama.homely', '1'); setHomely(true); }} />` : html`<div class="tips keep"><h3>Keep your journal safe</h3><p>It lives only on this device. ${lastCopy() ? 'You have added to it since your last copy.' : 'Save a copy, in case the device is lost.'}</p><div class="row"><button class="main" disabled=${busy} onClick=${copy}><${Icon} n="copy" />Save a copy</button><button class="soft" onClick=${() => { localStorage.setItem('safarnama.later', localDay()); setLater(localDay()); }}>Later</button></div></div>`} onTrip=${(id) => go(`trip/${id}`)} onTrips=${() => go('trips')} onReplay=${(id) => go(id ? `replay/${id}` : 'replay')} onBring=${() => bring()}>
          ${draft && html`<${Draft} draft=${draft} onDiscard=${dropDraft} onResume=${() => { setResume(true); go(draft.id && memories.some((m) => m.id === draft.id) ? `edit/${draft.id}` : 'new'); }} />`}</${Home}>`}
    </main>
    ${spot && !at.name && html`<aside class="spot" ref=${card}><button class="round" aria-label="Close" onClick=${() => setSpot(null)}><${Icon} n="close" /></button>
      ${PICTURES[spot.name] && html`<div class="spotpic"><${Picture} name=${spot.name} state=${spot.state} /></div>`}
      <h2>${spot.name}</h2>${spot.state !== spot.name && html`<p>${spot.state}</p>`}
      <button class="main wide" onClick=${() => add(spot)}><${Icon} n="plus" />Begin a safarnama here</button>
      <button class="soft wide wishbtn" aria-pressed=${wishes.some((w) => same(w, spot))} onClick=${() => setWishes(wishes.some((w) => same(w, spot)) ? wishes.filter((w) => !same(w, spot)) : [...wishes, spot])}>
        <${Icon} n="heart" />${wishes.some((w) => same(w, spot)) ? 'On your Want to go list' : 'Want to go'}</button>
      <${Learn} name=${spot.name} state=${spot.state} lat=${spot.lat} lng=${spot.lng} onState=${toState} /><${Credit} name=${spot.name} /></aside>`}
    <div class="toast-area" role="status">${toast && html`<div class="toast">${toast.text}${toast.undo && html`<button onClick=${toast.undo}>Undo</button>`}</div>`}</div>
    ${group && html`<${Dialog} className="ask" onClose=${() => setGroup(null)}><h2>${plural(group.length, 'stop')} at this spot</h2><div class="choices">${memories.filter((m) => group.includes(m.id)).map((m) => html`<${StopCard} key=${m.id} m=${m} onOpen=${(id) => { setGroup(null); go(`m/${id}`); }} />`)}
      <button class="soft wide" onClick=${() => setGroup(null)}>Close</button></div></${Dialog}>`}
    ${poster && html`<${Poster} key=${poster.id} t=${poster} onPick=${records.some((r) => r.id === poster.id) ? (id) => setCover(poster, id) : undefined} onClose=${() => setPoster(null)} onSaved=${() => { setPoster(null); say('Picture saved in your Downloads.'); }} />`}
    ${arrival && html`<${Dialog} className="arrival" onClose=${() => setArrival(null)}><${Arrival} ...${arrival} onClose=${() => setArrival(null)} onArrange=${trip?.stops.length > 1 && (() => { setArrival(null); arranging.current = trip.id; go(`trip/${trip.id}`); })} /></${Dialog}>`}
    ${ask && html`<${Dialog} className="ask" onClose=${() => ask.done(false)}><h2>${ask.title}</h2>${ask.text && html`<p>${ask.text}</p>`}
      <div class="row"><button class="main" onClick=${() => ask.done(false)}>${ask.no}</button><button class="soft" onClick=${() => ask.done(true)}>${ask.yes}</button></div></${Dialog}>`}
  </div>`;
}

paint(loadLook().theme);
// Canvas and map text only use fonts that are already loaded.
await Promise.race([Promise.all(['700 26px Khand', '400 16px "Anek Latin"'].map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 3000))]).catch(() => {});
render(html`<${App} />`, document.getElementById('app'));
// The app opens from the phone's own storage. A newer version is fetched meanwhile, and takes over at the next opening,
// or when the person comes back after a while: an app on the home screen can stay open for days.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => {
  let left = Date.now();
  const look = () => r.update().catch(() => {});
  const renew = () => {
    if (!r.waiting || !navigator.serviceWorker.controller || !['', 'trips', 'discover'].includes(route().name)) return false;
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    r.waiting.postMessage('take over'); return true;
  };
  if (!renew()) setTimeout(look, 3000); // the map comes first
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) left = Date.now(); else if (Date.now() - left > 5 * 60e3 && !renew()) look();
  });
}).catch(() => {});
