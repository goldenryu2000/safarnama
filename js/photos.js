import { PHOTO } from './config.js';
import { uid } from './util.js';

/** Reads the date and place a camera wrote into a JPEG. Returns {} when there is none. */
export function readExif(buffer) {
  try {
    const v = new DataView(buffer);
    if (v.getUint16(0) !== 0xffd8) return {};
    let p = 2;
    while (p + 10 < v.byteLength) {
      const marker = v.getUint16(p), size = v.getUint16(p + 2);
      if (marker === 0xffe1 && v.getUint32(p + 4) === 0x45786966) return readTiff(v, p + 10);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      p += 2 + size;
    }
  } catch { /* damaged header: treat as no information */ }
  return {};
}

function readTiff(v, base) {
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(base + o, le), u32 = (o) => v.getUint32(base + o, le);
  const ifd = (o) => {
    const tags = {};
    for (let i = 0, n = u16(o); i < n; i++) { const e = o + 2 + i * 12; tags[u16(e)] = e; }
    return tags;
  };
  const text = (e) => {
    const n = u32(e + 4), at = n > 4 ? u32(e + 8) : e + 8;
    let s = '';
    for (let i = 0; i < n; i++) { const c = v.getUint8(base + at + i); if (!c) break; s += String.fromCharCode(c); }
    return s;
  };
  const degrees = (e) => {
    const at = u32(e + 8), r = (i) => u32(at + i * 8) / (u32(at + i * 8 + 4) || 1);
    return r(0) + r(1) / 60 + r(2) / 3600;
  };
  const out = {}, main = ifd(u32(4));
  const exif = main[0x8769] ? ifd(u32(main[0x8769] + 8)) : {};
  const when = exif[0x9003] || main[0x0132];
  const d = when && /^(\d{4}):(\d\d):(\d\d)(?: (\d\d:\d\d:\d\d))?/.exec(text(when));
  if (d && +d[1] > 1900) { out.date = `${d[1]}-${d[2]}-${d[3]}`; if (d[4]) out.taken = `${out.date}T${d[4]}`; }
  const gps = main[0x8825] ? ifd(u32(main[0x8825] + 8)) : {};
  if (gps[2] && gps[4]) {
    const lat = degrees(gps[2]) * (text(gps[1] ?? 0) === 'S' ? -1 : 1);
    const lng = degrees(gps[4]) * (text(gps[3] ?? 0) === 'W' ? -1 : 1);
    if (isFinite(lat) && isFinite(lng) && (lat || lng)) Object.assign(out, { lat, lng });
  }
  return out;
}

function draw(img, w, h, crop) {
  const away = typeof document === 'undefined', c = away ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  if (crop) {
    const s = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, w, h);
  } else g.drawImage(img, 0, 0, w, h);
  if (away) return c.convertToBlob({ type: 'image/jpeg', quality: PHOTO.quality });
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', PHOTO.quality));
}

/** Turns a picked file into {id, blob, thumb, date?, lat?, lng?}. Throws if the browser can't open it. */
export async function shrink(file) {
  const info = readExif(await file.slice(0, 256 * 1024).arrayBuffer());
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, PHOTO.large / Math.max(img.width, img.height));
  const blob = await draw(img, Math.round(img.width * k), Math.round(img.height * k));
  const thumb = await draw(img, PHOTO.small, PHOTO.small, true);
  img.close();
  return { id: uid(), blob, thumb, ...info };
}

/** How many photos to work on at once: they are big, and phones have little memory. */
export const AT_ONCE = (navigator.deviceMemory ?? 4) <= 2 ? 1 : navigator.maxTouchPoints > 0 ? 2 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency ?? 2) - 1));
let helpers = [], jobs = new Map(), n = 0, rest;
function helper() {
  const free = helpers.find((h) => !h.busy); if (free) return free;
  if (helpers.length >= AT_ONCE) return helpers[n % helpers.length];
  const h = { busy: 0, worker: new Worker(new URL('./photo-worker.js', import.meta.url), { type: 'module' }) };
  h.worker.onmessage = ({ data }) => { const j = jobs.get(data.n); jobs.delete(data.n); if (data.photo) j?.ok(data.photo); else j?.no(new Error(data.error)); };
  h.worker.onerror = () => { helpers = helpers.filter((x) => x !== h); for (const [k, j] of jobs) if (j.h === h) { jobs.delete(k); j.no(new Error('helper')); } };
  helpers.push(h); return h;
}
/** The same as shrink, done by a helper when the browser has them. */
export async function preparePhoto(file) {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return shrink(file);
  clearTimeout(rest);
  const h = helper(), k = ++n; h.busy++;
  try { return await new Promise((ok, no) => { jobs.set(k, { ok, no, h }); h.worker.postMessage({ n: k, file }); }); }
  catch { return shrink(file); } // some browsers open more kinds of photo here than in a helper
  finally { h.busy--; clearTimeout(rest); rest = setTimeout(() => { if (jobs.size) return; helpers.forEach((x) => x.worker.terminate()); helpers = []; }, 15000); }
}
