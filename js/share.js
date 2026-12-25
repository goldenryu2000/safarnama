import { FACTS } from './facts.js';
import { allMemories, loadPhotos, saveMany } from './store.js';
import { download, escapeHtml as e, localDay, niceDate, uid, weave } from './util.js';
import { addWishes, loadWishes } from './wishes.js';
import { makeZip, readZip } from './zip.js';

const dataUrl = (blob) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result); r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});
const paragraphs = (t) => t.split(/\n{2,}/).map((p) => `<p>${e(p).replace(/\n/g, '<br>')}</p>`).join('');

/** One self-contained web page: opens on any phone or computer without Safarnama. */
export async function memoryPage(m) {
  const pics = await Promise.all((await loadPhotos(m)).map((p) => dataUrl(p.blob)));
  const f = FACTS[m.state];
  return new Blob([`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${e(m.title)}</title>
<style>body{margin:0;background:#fff;color:#0b2b33;font:18px/1.6 Mukta,system-ui,sans-serif}main{max-width:720px;margin:auto;padding:32px 20px 64px}h1{font-size:38px;line-height:1.1;margin:0}h2{font-size:22px;margin:0 0 4px}.w{color:#3d5e66;margin:8px 0 24px}img{width:100%;border-radius:14px;margin:0 0 14px;display:block}.o{height:68vh;object-fit:cover;border-radius:0;margin:0}.t{background:#ffb92e;border-radius:14px;padding:18px 20px;margin:28px 0}.f{background:#d9eff0;border-radius:14px;padding:18px 20px}p{margin:0 0 14px;overflow-wrap:anywhere}.t p:last-child,.f p:last-child{margin:0}</style>
${pics[0] ? `<img class="o" src="${pics[0]}" alt="">` : ''}<main><h1>${e(m.title)}</h1><p class="w">${e([m.place, m.state !== m.place && m.state, niceDate(m.date)].filter(Boolean).join(', '))}</p>
${weave(m.story, pics.length - 1).map((b) => (b.text !== undefined ? paragraphs(b.text) : b.photos.map((i) => `<img src="${pics[i + 1]}" alt="">`).join(''))).join('\n')}
${m.tips ? `<div class="t"><h2>Good to know</h2>${paragraphs(m.tips)}</div>` : ''}
${f ? `<div class="f"><h2>About ${e(m.state)}</h2><p>${e(f[2])}</p><p>Capital: ${e(f[0])}<br>Languages: ${e(f[1])}<br>Try: ${e(f[3])}</p></div>` : ''}
</main></html>`], { type: 'text/html' });
}

export async function shareMemory(m) {
  const name = `${m.title.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60) || 'memory'}.html`;
  const file = new File([await memoryPage(m)], name, { type: 'text/html' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: m.title }); return 'shared'; }
    catch (err) { if (err.name === 'AbortError') return 'cancelled'; }
  }
  download(file, name);
  return 'saved';
}

export async function saveCopy() {
  const memories = await allMemories();
  const files = [{ name: 'journal.json', blob: new Blob([JSON.stringify({ app: 'safarnama', version: 1, memories, wishes: loadWishes() }, null, 1)]) }];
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
    created: Number(m.created) || Date.now(),
    photos: (Array.isArray(m.photos) ? m.photos : []).filter((id) => {
      const blob = zip.get(`photos/${id}.jpg`), thumb = zip.get(`small/${id}.jpg`);
      if (blob && thumb) photos.push({ id, blob, thumb });
      return blob && thumb;
    }),
  }));
  for (const p of photos) { p.blob = jpeg(await p.blob.arrayBuffer()); p.thumb = jpeg(await p.thumb.arrayBuffer()); }
  await saveMany(memories, photos);
  addWishes(data.wishes);
  return memories.length;
}
