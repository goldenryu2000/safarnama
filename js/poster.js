// A picture of a journey, drawn here on the device, to send to family or keep.
import { THEMES, themeOf } from './themes.js';
import { routeIn, sceneSvg } from './scene.js';
import { getPhoto } from './store.js';
import { dateRange } from './trips.js';
import { download, plural } from './util.js';

const W = 1080, H = 1350, FONT = '"Anek Latin","Safar Hindi",sans-serif';
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function lines(g, text, width) {
  const out = []; let line = '';
  for (const w of text.split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && g.measureText(next).width > width) { out.push(line); line = w; } else line = next; }
  return [...out, line];
}

export async function posterOf(t) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), mid = t.stops[Math.floor(t.stops.length / 2)], T = THEMES[themeOf(mid.state)] ?? THEMES.jodhpur;
  await Promise.all(['700 90px Khand', '700 80px "Anek Latin"', '500 40px "Anek Latin"'].map((f) => document.fonts.load(f, 'Aसफ़र')));
  const blob = t.cover && (await getPhoto(t.cover)), img = blob ? await createImageBitmap(blob) : await picture(`data:image/svg+xml,${encodeURIComponent(sceneSvg({ place: mid.place, state: mid.state, seed: t.id }).replace('width="400" height="240"', 'width="2000" height="1200"'))}`);
  const k = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  let dim = g.createLinearGradient(0, H * 0.42, 0, H); dim.addColorStop(0, '#0000'); dim.addColorStop(0.55, '#000a'); dim.addColorStop(1, '#000d'); g.fillStyle = dim; g.fillRect(0, 0, W, H);
  dim = g.createLinearGradient(0, 0, 0, 520); dim.addColorStop(0, '#0007'); dim.addColorStop(1, '#0000'); g.fillStyle = dim; g.fillRect(0, 0, W, 520);

  const p = t.stops.length > 1 && routeIn(t.stops, 640, 430);
  if (p) {
    g.save(); g.translate(220, 190); g.lineJoin = g.lineCap = 'round'; g.shadowColor = '#0009'; g.shadowBlur = 16;
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    p.forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, i === 0 || i === p.length - 1 ? 17 : 12, 0, 7); g.fillStyle = T.act; g.fill(); g.lineWidth = 6; g.stroke(); });
    g.fillStyle = '#fff'; g.font = `650 34px ${FONT}`; g.textBaseline = 'middle';
    const taken = [];
    p.forEach(([x, y], i) => { // names where there is room for them
      const name = t.stops[i].place, w = g.measureText(name).width, left = x > 420, box = [left ? x - 32 - w : x + 32, y - 22, w, 44];
      if (box[0] < -200 || box[0] + w > 840 || taken.some((b) => box[0] < b[0] + b[2] && b[0] < box[0] + w && box[1] < b[1] + 44 && b[1] < box[1] + 44)) return;
      taken.push(box); g.fillText(name, box[0], y);
    });
    g.restore();
  }
  // the station board
  g.font = '700 58px Khand'; const bw = g.measureText('SAFARNAMA').width + 70;
  g.fillStyle = '#ffd51e'; g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.roundRect(64, 60, bw, 84, 10); g.fill(); g.stroke(); g.fillStyle = '#111'; g.textBaseline = 'middle'; g.fillText('SAFARNAMA', 99, 107);

  g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
  let size = 112, rows; do { size -= 6; g.font = `750 ${size}px ${FONT}`; rows = lines(g, t.name, W - 128); } while ((rows.length > 3 || rows.some((r) => g.measureText(r).width > W - 128)) && size > 40);
  let y = H - 190 - (rows.length - 1) * size * 1.04; rows.slice(0, 4).forEach((r) => { g.fillText(r, 64, y); y += size * 1.04; });
  g.font = `500 42px ${FONT}`; g.fillText(dateRange(t.start, t.end), 64, H - 122);
  g.fillText([plural(t.stops.length, 'stop'), t.states.length > 1 ? plural(t.states.length, 'state') : t.states[0], t.km >= 2 && `${Math.round(t.km).toLocaleString('en-IN')} km`].filter(Boolean).join('  ·  '), 64, H - 64);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.9));
}

export async function sharePoster(t) {
  const name = `${t.name.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60) || 'safarnama'}.jpg`, file = new File([await posterOf(t)], name, { type: 'image/jpeg' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: t.name }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  download(file, name);
  return 'saved';
}
