export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Today (or any Date) as YYYY-MM-DD in the person's own time zone. */
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function niceDate(day) {
  if (!day) return '';
  const d = new Date(`${day}T12:00`);
  return isNaN(d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function km(aLat, aLng, bLat, bLng) {
  const r = Math.PI / 180;
  const x = Math.sin(((bLat - aLat) * r) / 2) ** 2 +
    Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Dated safarnamas from the first trip to the latest. */
export const inOrder = (memories) => memories.filter((m) => m.date).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);

/** Spreads `count` photos evenly between the paragraphs: [{text} | {photos: [index]}]. */
export function weave(story, count) {
  const paras = story.split(/\n{2,}/).filter((p) => p.trim()), n = Math.max(0, count), out = [];
  let used = 0;
  paras.forEach((text, i) => {
    out.push({ text });
    const due = Math.floor(((i + 1) * n) / paras.length), photos = [];
    while (used < due) photos.push(used++);
    if (photos.length) out.push({ photos });
  });
  if (used < n) out.push({ photos: Array.from({ length: n - used }, (_, i) => used + i) });
  return out;
}
