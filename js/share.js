import { FACTS } from './facts.js';
import { inHindi } from './places.js';
import { loadAll, loadPhotos, saveMany } from './store.js';
import { THEMES, themeOf } from './themes.js';
import { dateRange } from './trips.js';
import { download, escapeHtml as e, flow, localDay, niceDate, uid } from './util.js';
import { addWishes, loadWishes } from './wishes.js';
import { makeZip, readZip } from './zip.js';

const dataUrl = (blob) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result); r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});
const paragraphs = (t) => t.split(/\n{2,}/).map((p) => `<p>${e(p).replace(/\n/g, '<br>')}</p>`).join('');

const colours = (state) => THEMES[themeOf(state)] ?? THEMES.jodhpur;
function shell(title, T, body) {
  return new Blob([`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${e(title)}</title>
<style>body{margin:0;background:${T.surf};color:${T.ink};font:18px/1.6 Mukta,system-ui,sans-serif}main{max-width:720px;margin:auto;padding:32px 20px 64px}h1,h2,h3{line-height:1.1;margin:0;overflow-wrap:anywhere}h1{font-size:40px}h2{font-size:30px;margin-top:22px}h3{font-size:21px;margin-bottom:4px}.c{background:${T.page};color:${T.pageInk};padding:36px 20px}.c div{max-width:720px;margin:auto}.b{display:table;background:#ffd51e;color:#111;border:4px solid #111;border-radius:5px;padding:8px 18px 5px;text-align:center;font-weight:700;font-size:24px;line-height:1.2;text-transform:uppercase}.b span{display:block;font-size:18px}.s{border-top:3px solid ${T.soft2};padding-top:36px;margin-top:44px}.w{color:${T.quiet};margin:8px 0 24px}img{width:100%;border-radius:14px;margin:0 0 14px;display:block}.o{height:68vh;object-fit:cover;border-radius:0;margin:0}.t{background:${T.soft};border-radius:14px;padding:18px 20px;margin:28px 0}p{margin:0 0 14px;overflow-wrap:anywhere}.t p:last-child{margin:0}</style>
${body}</html>`], { type: 'text/html' });
}
const board = (m) => { const hi = inHindi(m.place, m.state, m.lat, m.lng); return `<div class="b">${hi && `<span lang="hi">${e(hi)}</span>`}${e(m.place)}</div>`; };
const when = (m) => `<p class="w">${e([m.state !== m.place && m.state, niceDate(m.date)].filter(Boolean).join(', '))}</p>`;
const tale = (m, pics) => `${flow(m).map((b) => (b.text !== undefined ? paragraphs(b.text) : b.photos.filter((id) => pics[id]).map((id) => `<img src="${pics[id]}" alt="" loading="lazy">`).join(''))).join('\n')}
${m.tips ? `<div class="t"><h3>Good to know</h3>${paragraphs(m.tips)}</div>` : ''}`;
const about = (state) => { const f = FACTS[state]; return f ? `<div class="t"><h3>About ${e(state)}</h3><p>${e(f[2])}</p><p>Capital: ${e(f[0])}<br>Languages: ${e(f[1])}<br>Try: ${e(f[3])}</p></div>` : ''; };
/** {photo id: data address} */
const picsOf = async (m) => Object.fromEntries(await Promise.all((await loadPhotos(m)).map(async (p) => [p.id, await dataUrl(p.blob)])));

/** One self-contained web page: opens on any phone or computer without Safarnama. */
export async function memoryPage(m) {
  const pics = await picsOf(m), first = pics[m.photos[0]];
  return shell(m.title, colours(m.state), `${first ? `<img class="o" src="${first}" alt="">` : ''}<main>${board(m)}${m.title !== m.place ? `<h2>${e(m.title)}</h2>` : ''}${when(m)}${tale(m, pics)}${about(m.state)}</main>`);
}

export async function tripPage(t) {
  const parts = [];
  for (const m of t.stops) { const pics = await picsOf(m), first = pics[m.photos[0]]; parts.push(`<section class="s">${board(m)}${m.title !== m.place ? `<h2>${e(m.title)}</h2>` : ''}${when(m)}${first ? `<img src="${first}" alt="">` : ''}${tale(m, pics)}</section>`); }
  return shell(t.name, colours(t.states[0]), `<header class="c"><div><h1>${e(t.name)}</h1><p>${e(dateRange(t.start, t.end))}</p><p>${t.stops.map((m) => e(m.place)).join(' → ')}</p></div></header><main>${parts.join('\n')}${t.states.map(about).join('')}</main>`);
}

async function send(page, title) {
  const name = `${title.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60) || 'safarnama'}.html`;
  const file = new File([page], name, { type: 'text/html' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; }
    catch (err) { if (err.name === 'AbortError') return 'cancelled'; }
  }
  download(file, name);
  return 'saved';
}
export const shareMemory = async (m) => send(await memoryPage(m), m.title);
export const shareTrip = async (t) => send(await tripPage(t), t.name);

export async function saveCopy() {
  const { stops: memories, trips } = await loadAll();
  const files = [{ name: 'journal.json', blob: new Blob([JSON.stringify({ app: 'safarnama', version: 1, memories, trips, wishes: loadWishes() }, null, 1)]) }];
  for (const m of memories)
    for (const p of await loadPhotos(m)) files.push({ name: `photos/${p.id}.jpg`, blob: p.blob }, { name: `small/${p.id}.jpg`, blob: p.thumb });
  download(await makeZip(files), `Safarnama ${localDay()}.zip`);
}

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Adds everything from a saved copy. A memory that is already here is replaced, never doubled. */
export async function restoreCopy(file) {
  const zip = await readZip(file);
  const data = JSON.parse(await zip.get('journal.json').text());
  if (data.app !== 'safarnama' || !Array.isArray(data.memories)) throw new Error('not a journal');
  const photos = [], jpeg = (b) => new Blob([b], { type: 'image/jpeg' });
  const memories = data.memories.filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng)).map((m) => ({
    id: text(m.id, 64) || uid(), title: text(m.title, 500), story: text(m.story, 1e6), tips: text(m.tips, 1e5),
    date: text(m.date, 10), place: text(m.place, 200), state: text(m.state, 100), lat: m.lat, lng: m.lng,
    created: Number(m.created) || Date.now(), ...(typeof m.trip === 'string' && { trip: m.trip.slice(0, 64) }),
    ...(Array.isArray(m.parts) && { parts: m.parts.map((p) => (Array.isArray(p?.photos) ? { photos: p.photos.filter((x) => typeof x === 'string') } : { text: text(p?.text, 1e6) })) }),
    photos: (Array.isArray(m.photos) ? m.photos : []).filter((id) => {
      const blob = zip.get(`photos/${id}.jpg`), thumb = zip.get(`small/${id}.jpg`);
      if (blob && thumb) photos.push({ id, blob, thumb });
      return blob && thumb;
    }),
  }));
  for (const p of photos) { p.blob = jpeg(await p.blob.arrayBuffer()); p.thumb = jpeg(await p.thumb.arrayBuffer()); }
  const used = new Set(memories.map((m) => m.trip));
  const trips = (Array.isArray(data.trips) ? data.trips : []).filter((t) => used.has(t?.id)).map((t) => ({ id: t.id, kind: 'trip', title: text(t.title, 200), created: Number(t.created) || Date.now(), ...(typeof t.cover === 'string' && { cover: t.cover }), ...(Array.isArray(t.order) && { order: t.order.filter((x) => typeof x === 'string') }) }));
  await saveMany([...memories, ...trips], photos);
  addWishes(data.wishes);
  return memories.length;
}
