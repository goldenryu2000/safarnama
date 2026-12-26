// Drawn landscapes, in the colours of a place: covers for trips and stories that have no photo.
import { html } from '../vendor/preact-htm.mjs';
import { THEMES, themeOf } from './themes.js';

const LAND = {
  snow: ['Himachal Pradesh', 'Uttarakhand', 'Sikkim', 'Ladakh', 'Jammu and Kashmir', 'Arunachal Pradesh'],
  dunes: ['Rajasthan', 'Gujarat'],
  coast: ['Goa', 'Kerala', 'Lakshadweep', 'Puducherry', 'Andaman and Nicobar Islands', 'Dadra and Nagar Haveli and Daman and Diu'],
  river: ['Uttar Pradesh', 'Bihar', 'West Bengal', 'Punjab', 'Haryana', 'Delhi', 'Chandigarh'],
  green: ['Assam', 'Tripura', 'Meghalaya', 'Mizoram', 'Manipur', 'Nagaland'],
  forest: ['Chhattisgarh', 'Jharkhand', 'Madhya Pradesh', 'Odisha'],
  rocks: ['Karnataka', 'Telangana', 'Andhra Pradesh', 'Tamil Nadu', 'Maharashtra'],
};
const BY_STATE = Object.fromEntries(Object.entries(LAND).flatMap(([k, l]) => l.map((s) => [s, k])));
// What a place is called often says what it looks like.
const BY_NAME = [[/beach|island|backwater|kochi|varkala|gokarna|kanyakumari/i, 'coast'], [/munnar|ooty|udhaga|coorg|madikeri|wayanad|kodaikanal|coonoor|valparai|araku|darjeeling|tea/i, 'green'], [/ghat\b|varanasi|kolkata/i, 'river'], [/national park|forest|tiger reserve/i, 'forest'], [/mumbai|pune$/i, 'coast']];
export const landOf = (name = '', state = '') => BY_NAME.find(([r]) => r.test(name))?.[1] ?? BY_STATE[state] ?? 'green';

export const W = 400, H = 240;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
function dice(text) { let s = 7; for (const c of text) s = (s * 31 + c.codePointAt(0)) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A ridge line as an SVG path, filled down to the bottom. `peak` makes it jagged. */
export function ridge(r, y, tall, peak) {
  const pts = [];
  if (peak) {
    let up = r() > 0.5;
    for (let x = -30; x <= W + 40; x += 24 + r() * 26) { pts.push([x, y - (up ? tall * (0.55 + r() * 0.45) : tall * r() * 0.35)]); up = !up; }
    return `M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}V${H}H-30z`;
  }
  const a = r() * 6, b = r() * 6, f = 0.8 + r() * 0.7;
  for (let x = 0; x <= W; x += 10) pts.push([x, y - tall * (0.5 + 0.38 * Math.sin((x / 62) * f + a) + 0.12 * Math.sin((x / 23) * f + b))]);
  return `M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}V${H}H0z`;
}
export const caps = (path, snow) => { // snow on the tips of a jagged ridge
  const p = path.slice(1, path.indexOf('V')).split('L').map((s) => s.split(' ').map(Number)), out = [];
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = p[i], l = p[i - 1], r = p[i + 1];
    if (y >= l[1] || y >= r[1]) continue;
    const at = (q, t) => [x + (q[0] - x) * t, y + (q[1] - y) * t].map((n) => n.toFixed(1)).join(' ');
    const d = Math.min(l[1], r[1]) - y; if (d < 16) continue;
    out.push(`M${x} ${y}L${at(r, 0.42)}L${at([(x + r[0]) / 2, r[1]], 0.3)}L${at([x, Math.min(l[1], r[1])], 0.5)}L${at([(x + l[0]) / 2, l[1]], 0.26)}L${at(l, 0.38)}z`);
  }
  return `<path fill="${snow}" d="${out.join('') || 'M0 0'}"/>`;
};
export const pines = (r, y, fill, n) => Array.from({ length: n }, (_, i) => { const x = ((i + r() * 0.8) / n) * W, h = 20 + r() * 26, b = y + r() * 14; return `<path fill="${fill}" d="M${x.toFixed(0)} ${(b - h).toFixed(0)}l${(h * 0.26).toFixed(1)} ${(h * 0.5).toFixed(1)}h-${(h * 0.12).toFixed(1)}l${(h * 0.2).toFixed(1)} ${(h * 0.5).toFixed(1)}h-${(h * 0.68).toFixed(1)}l${(h * 0.2).toFixed(1)}-${(h * 0.5).toFixed(1)}h-${(h * 0.12).toFixed(1)}z"/>`; }).join('');
export const palm = (x, y, h, fill, lean) => { const tx = x + lean, ty = y - h, leaf = [[-26, 6], [-20, -9], [-4, -15], [14, -12], [25, -1], [20, 12], [-14, 15]]; return `<path fill="none" stroke="${fill}" stroke-width="3.6" stroke-linecap="round" d="M${x} ${y}Q${x + lean * 0.2} ${y - h * 0.6} ${tx} ${ty}"/>${leaf.map(([dx, dy]) => `<path fill="${fill}" d="M${tx} ${ty}Q${tx + dx * 0.5} ${ty + dy - 9} ${tx + dx} ${ty + dy}Q${tx + dx * 0.5} ${ty + dy - 1} ${tx} ${ty}z"/>`).join('')}`; };
export const FORT = 'M0 0v-30h5v-5h4v5h5v-5h4v5h5v-14c0-7 5-10 9-13 4 3 9 6 9 13v14h24v-6h4v6h6v-6h4v6h6v-26c0-9 6-12 11-16 5 4 11 7 11 16v26h20v-5h5v5h5v-5h5v5h5v30z';
const DOMES = 'M0 0v-22h10v-18c0-8 7-12 12-17 5 5 12 9 12 17v18h8v-34l7-24 7 24v34h10v-14c0-13 10-19 19-27 9 8 19 14 19 27v14h8v-30l6-20 6 20v30h12v-12h22v34z';
export const GOPURAM = 'M0 0l5-20h4l4-18h4l3-16h4l3-14h3l3-10h14l3 10h3l3 14h4l3 16h4l4 18h4l5 20z';
export const boat = (x, y, fill) => `<g fill="${fill}"><path d="M${x} ${y}h54c-4 9-9 12-15 12h-26c-6 0-10-4-13-12z"/><path d="M${x + 12} ${y - 3}c2-13 26-13 29 0z"/></g>`;

/** The drawing as SVG text. `seed` keeps one trip's picture the same every time. */
export function sceneSvg({ place = '', state = '', seed = '', theme = themeOf(state), draw }) {
  const T = THEMES[theme] ?? THEMES.jodhpur, kind = landOf(place, state), r = dice(seed || place + state);
  const dark = T.night ? T.page : T.ink, sun = T.lit, high = mix(T.sea, T.page, 0.35), id = `s${(r() * 1e9).toString(36).replace('.', '')}`;
  const shade = (t) => mix(mix(sun, T.strong, 0.25), dark, t), sx = 70 + r() * 230, sy = 62 + r() * 34;
  const water = mix(T.sea, dark, 0.12);
  let land;
  if (draw) land = draw({ T, r, shade, water, sun, dark, glow: mix(sun, '#ffffff', 0.4) });
  else if (kind === 'snow') {
    const far = ridge(r, 150, 86, true);
    land = `<path fill="${shade(0.38)}" d="${far}"/>${caps(far, mix('#ffffff', sun, 0.18))}<path fill="${shade(0.6)}" d="${ridge(r, 178, 54, true)}"/><path fill="${shade(0.8)}" d="${ridge(r, 206, 34)}"/>${pines(r, 214, shade(0.95), 15)}<path fill="${shade(0.95)}" d="${ridge(r, 226, 14)}"/>`;
  } else if (kind === 'dunes') {
    const x = 50 + r() * 150;
    land = `<path fill="${shade(0.22)}" d="${ridge(r, 156, 26)}"/><path fill="${shade(0.42)}" d="${ridge(r, 176, 26)}"/><path transform="translate(${x.toFixed(0)} 172) scale(1.05)" fill="${shade(0.62)}" d="${FORT}"/><path fill="${shade(0.62)}" d="M0 186Q120 142 230 170T400 160V${H}H0z"/><path fill="${shade(0.9)}" d="M0 216Q100 226 210 200T400 190V${H}H0z"/>`;
  } else if (kind === 'coast') {
    const left = r() > 0.5;
    land = `<path fill="${shade(0.3)}" d="${ridge(r, 158, 24)}"/><path fill="${water}" d="M0 152H${W}V${H}H0z"/>${[164, 176, 190].map((y, i) => `<path stroke="${mix(sun, '#ffffff', 0.4)}" stroke-width="2" stroke-linecap="round" opacity=".65" d="M${(sx - 26 + i * 8).toFixed(0)} ${y}h${52 - i * 13}"/>`).join('')}${boat(left ? 226 : 110, 176, shade(0.9))}
      <g ${left ? '' : `transform="translate(${W} 0) scale(-1 1)"`}><path fill="${shade(0.86)}" d="M0 188Q90 186 150 214T260 ${H}H0z"/>${palm(46, 204, 92, shade(0.96), 22)}${palm(88, 210, 66, shade(0.96), 14)}${palm(14, 206, 58, shade(0.96), -6)}</g>`;
  } else if (kind === 'river') {
    const x = 20 + r() * 60;
    land = `<path fill="${shade(0.26)}" d="${ridge(r, 160, 16)}"/><g fill="${shade(0.5)}"><path transform="translate(${x.toFixed(0)} 168) scale(1.12)" d="${DOMES}"/><path transform="translate(${(x + 176).toFixed(0)} 168) scale(.8)" d="${DOMES}"/></g><path fill="${shade(0.66)}" d="M0 164H${W}V176H0z"/><path fill="${water}" d="M0 174H${W}V${H}H0z"/>${[184, 196].map((y, i) => `<path stroke="${mix(sun, '#ffffff', 0.4)}" stroke-width="2" stroke-linecap="round" opacity=".6" d="M${(sx - 22 + i * 6).toFixed(0)} ${y}h${44 - i * 12}"/>`).join('')}${boat(96 + r() * 60, 204, shade(0.94))}${boat(248, 190, shade(0.84))}`;
  } else if (kind === 'rocks') {
    const x = 60 + r() * 60, rock = (cx, cy, w, h, t) => `<rect x="${cx - w / 2}" y="${cy - h}" width="${w}" height="${h}" rx="${h * 0.42}" fill="${shade(t)}"/>`;
    land = `<path fill="${shade(0.3)}" d="${ridge(r, 160, 34)}"/><path fill="${shade(0.5)}" d="${ridge(r, 178, 22)}"/><path transform="translate(${x.toFixed(0)} 184) scale(1.2)" fill="${shade(0.66)}" d="${GOPURAM}"/><path transform="translate(${(x + 92).toFixed(0)} 184) scale(.7)" fill="${shade(0.66)}" d="${GOPURAM}"/><path fill="${shade(0.78)}" d="${ridge(r, 200, 18)}"/>${rock(318, 200, 78, 44, 0.86)}${rock(290, 162, 46, 30, 0.8)}${rock(352, 206, 54, 34, 0.92)}${rock(54, 216, 66, 32, 0.9)}<path fill="${shade(0.95)}" d="${ridge(r, 224, 14)}"/>`;
  } else if (kind === 'forest') {
    const tree = (x, y, s, f) => `<g fill="${f}"><path d="M${x - 2.4 * s} ${y}h${4.8 * s}v-${24 * s}h-${4.8 * s}z"/><ellipse cx="${x}" cy="${y - 32 * s}" rx="${24 * s}" ry="${15 * s}"/><ellipse cx="${x - 11 * s}" cy="${y - 24 * s}" rx="${15 * s}" ry="${9 * s}"/><ellipse cx="${x + 13 * s}" cy="${y - 24 * s}" rx="${14 * s}" ry="${9 * s}"/></g>`;
    land = `<path fill="${shade(0.3)}" d="${ridge(r, 158, 40)}"/><path fill="${shade(0.5)}" d="${ridge(r, 180, 24)}"/>${[30, 96, 178, 252, 330, 390].map((x) => tree(x + r() * 20, 196, 0.8 + r() * 0.3, shade(0.72))).join('')}<path fill="${shade(0.72)}" d="${ridge(r, 204, 14)}"/>${tree(70 + r() * 30, 228, 1.7, shade(0.95))}${tree(334, 230, 1.5, shade(0.95))}<path fill="${shade(0.95)}" d="${ridge(r, 230, 12)}"/>`;
  } else {
    land = `<path fill="${shade(0.28)}" d="${ridge(r, 150, 56)}"/><path fill="${shade(0.46)}" d="${ridge(r, 172, 42)}"/><path fill="${shade(0.66)}" d="${ridge(r, 196, 36)}"/>${[0, 1, 2, 3].map((i) => `<path fill="none" stroke="${shade(0.8)}" stroke-width="2.4" stroke-dasharray="9 5" opacity=".7" d="M0 ${200 + i * 9}Q110 ${178 + i * 10} 220 ${202 + i * 8}T400 ${192 + i * 9}"/>`).join('')}<path fill="${shade(0.93)}" d="${ridge(r, 226, 20)}"/>${pines(r, 222, shade(0.93), 5)}`;
  }
  const birds = T.night ? Array.from({ length: 22 }, () => `<path d="M${(r() * W).toFixed(0)} ${(8 + r() * 92).toFixed(0)}h.1"/>`).join('') : Array.from({ length: 3 }, (_, i) => { const x = 130 + r() * 170, y = 34 + r() * 40; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q5-6 9 0q4-6 9 0"/>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="${id}" x2="0" y2="1"><stop offset="0" stop-color="${high}"/><stop offset=".72" stop-color="${mix(sun, '#ffffff', 0.35)}"/></linearGradient></defs>
    <path fill="url(#${id})" d="M0 0H${W}V${H}H0z"/><circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="44" fill="${mix(sun, '#ffffff', 0.5)}" opacity=".35"/><circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="25" fill="${mix(sun, '#ffffff', 0.72)}"/><g fill="none" stroke="${T.night ? '#ffffffb0' : shade(0.7)}" stroke-width="2" stroke-linecap="round">${birds}</g>${land}</svg>`;
}

export const Scene = ({ place, state, seed, theme, draw, cls = '' }) => html`<span class=${`art ${cls}`} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: sceneSvg({ place, state, seed, theme, draw }) }}></span>`;

/** The shape of a route, fitted into a w by h box: [[x, y]], or null when there is no route to show. */
export function routeIn(stops, w, h) {
  const k = Math.cos((stops[0].lat * Math.PI) / 180), p = stops.map((s) => [s.lng * k, -s.lat]);
  const [x0, x1, y0, y1] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
  if (Math.max(x1 - x0, y1 - y0) < 0.02) return null; // all in one town
  const s = Math.min(w / (x1 - x0 || 1e-9), h / (y1 - y0 || 1e-9));
  return p.map(([x, y]) => [(w - (x1 - x0) * s) / 2 + (x - x0) * s, (h - (y1 - y0) * s) / 2 + (y - y0) * s]);
}
export function RouteMark({ stops }) {
  const p = stops.length > 1 && routeIn(stops, 72, 56);
  return p && html`<svg class="routemark" viewBox="-10 -10 92 76" aria-hidden="true"><polyline points=${p.map((q) => q.map((n) => n.toFixed(1)).join()).join(' ')} />
    ${p.map(([x, y], i) => html`<circle cx=${x.toFixed(1)} cy=${y.toFixed(1)} r=${i === 0 || i === p.length - 1 ? 5 : 3.5} />`)}</svg>`;
}
