import * as gl from '../vendor/maplibre-gl.mjs';
import { getThumb } from './store.js';
import { BUS } from './ui.js';
import { THEMES } from './themes.js';
import { km } from './util.js';

gl.setWorkerUrl(new URL('../vendor/maplibre-gl-worker.mjs', import.meta.url).href);

const INDIA = [[67.6, 6.4], [97.6, 37.3]];

// City names shown on the map: [name, lng, lat, importance (1 shows first)].
const CITIES = [
  ['New Delhi', 77.209, 28.614, 1], ['Mumbai', 72.878, 19.076, 1], ['Kolkata', 88.364, 22.573, 1], ['Chennai', 80.27, 13.083, 1],
  ['Bengaluru', 77.594, 12.972, 1], ['Hyderabad', 78.487, 17.385, 1], ['Ahmedabad', 72.571, 23.023, 2], ['Jaipur', 75.787, 26.912, 2],
  ['Lucknow', 80.946, 26.847, 2], ['Bhopal', 77.413, 23.26, 2], ['Patna', 85.138, 25.594, 2], ['Guwahati', 91.736, 26.145, 2],
  ['Srinagar', 74.797, 34.084, 2], ['Leh', 77.577, 34.153, 2], ['Kochi', 76.267, 9.931, 2], ['Nagpur', 79.088, 21.146, 2],
  ['Bhubaneswar', 85.825, 20.296, 2], ['Visakhapatnam', 83.218, 17.687, 2], ['Panaji', 73.828, 15.491, 2], ['Pune', 73.857, 18.52, 3],
  ['Varanasi', 82.974, 25.318, 3], ['Amritsar', 74.872, 31.634, 3], ['Udaipur', 73.713, 24.585, 3], ['Jodhpur', 73.024, 26.239, 3],
  ['Jaisalmer', 70.908, 26.916, 3], ['Agra', 78.008, 27.177, 3], ['Shimla', 77.173, 31.105, 3], ['Manali', 77.189, 32.24, 3],
  ['Dehradun', 78.032, 30.317, 3], ['Chandigarh', 76.779, 30.733, 3], ['Raipur', 81.63, 21.251, 3], ['Ranchi', 85.31, 23.344, 3],
  ['Gangtok', 88.614, 27.331, 3], ['Darjeeling', 88.263, 27.041, 4], ['Shillong', 91.893, 25.579, 3], ['Imphal', 93.937, 24.817, 3],
  ['Kohima', 94.108, 25.675, 3], ['Aizawl', 92.717, 23.727, 3], ['Agartala', 91.287, 23.831, 3], ['Itanagar', 93.605, 27.084, 3],
  ['Port Blair', 92.727, 11.623, 2], ['Kavaratti', 72.642, 10.567, 3], ['Madurai', 78.12, 9.925, 3], ['Puducherry', 79.808, 11.942, 3],
  ['Thiruvananthapuram', 76.937, 8.524, 3], ['Mysuru', 76.639, 12.296, 3], ['Mangaluru', 74.856, 12.914, 4], ['Coimbatore', 76.956, 11.017, 3],
  ['Tirupati', 79.42, 13.629, 4], ['Vijayawada', 80.648, 16.506, 3], ['Indore', 75.858, 22.72, 3], ['Surat', 72.831, 21.17, 3],
  ['Rajkot', 70.802, 22.304, 4], ['Bhuj', 69.67, 23.242, 3], ['Gwalior', 78.183, 26.218, 4], ['Jabalpur', 79.986, 23.182, 4],
  ['Prayagraj', 81.846, 25.436, 4], ['Kanpur', 80.332, 26.45, 4], ['Gaya', 85.0, 24.796, 4], ['Siliguri', 88.395, 26.727, 4],
  ['Puri', 85.831, 19.814, 4], ['Hampi', 76.46, 15.335, 4], ['Aurangabad', 75.343, 19.876, 4], ['Nashik', 73.79, 19.998, 4],
  ['Kozhikode', 75.78, 11.259, 4], ['Rishikesh', 78.268, 30.087, 4], ['Dharamshala', 76.323, 32.219, 4], ['Jammu', 74.857, 32.726, 4],
  ['Kargil', 76.126, 34.557, 4], ['Tawang', 91.866, 27.586, 4], ['Dibrugarh', 94.912, 27.473, 4], ['Jamshedpur', 86.203, 22.805, 4],
];

const fc = (features) => ({ type: 'FeatureCollection', features });
const city = () => ['step', ['zoom'], ['==', ['get', 'n'], 1], 4.6, ['<=', ['get', 'n'], 2], 5.4, ['<=', ['get', 'n'], 3], 6.4, true];

const TEXT = ['Anek Latin'];
/** Every layer, in the colours of theme `key`. */
function layersIn(key) {
  const C = THEMES[key], online = { source: 'detail', minzoom: 6 }, halo = { 'text-halo-color': C.india, 'text-halo-width': 1.6 };
  return [
    { id: 'sea', type: 'background', paint: { 'background-color': C.sea } },
    { id: 'world', type: 'fill', source: 'world', paint: { 'fill-color': C.world } },
    { id: 'states', type: 'fill', source: 'states', paint: {
      'fill-antialias': false,
      // Close up, the colour steps back so that the land and roads can be read.
      'fill-color': ['interpolate', ['linear'], ['zoom'], 5.5, ['case', ['boolean', ['feature-state', 'visited'], false], C.lit, C.india], 8, C.india] } },
    { id: 'woods', type: 'fill', ...online, 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'wood'],
      paint: { 'fill-color': '#4d9a5d', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0, 8, C.night ? 0.12 : 0.2] } },
    // The real shape of the land, when online.
    { id: 'relief', type: 'hillshade', source: 'relief', paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 4, 0.4, 10, 0.5],
      'hillshade-shadow-color': C.shade, 'hillshade-accent-color': C.shade, 'hillshade-highlight-color': C.night ? C.line : '#ffffff' } },
    { id: 'hover', type: 'fill', source: 'states', paint: { 'fill-color': C.ink,
      'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.08, 0] } },
    { id: 'rivers', type: 'line', ...online, minzoom: 5, 'source-layer': 'waterway', filter: ['in', ['get', 'class'], ['literal', ['river', 'canal']]],
      paint: { 'line-color': C.sea, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 12, 3] } },
    { id: 'water', type: 'fill', ...online, minzoom: 5, 'source-layer': 'water', paint: { 'fill-color': C.sea } },
    { id: 'roads', type: 'line', ...online, minzoom: 7, 'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': C.night ? C.quiet : '#ffffff', 'line-opacity': C.night ? 0.45 : 0.9,
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 7, ['match', ['get', 'class'], ['motorway', 'trunk'], 1.2, 'primary', 0.7, 0.2],
          16, ['match', ['get', 'class'], ['motorway', 'trunk'], 14, ['primary', 'secondary'], 11, 6]] } },
    { id: 'state-lines', type: 'line', source: 'states', paint: { 'line-color': C.line, 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 8, 1.8] } },
    { id: 'border', type: 'line', source: 'border', layout: { 'line-join': 'round' }, paint: { 'line-color': C.line, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.9, 5, 1.5, 8, 2.6] } },
    { id: 'villages', type: 'symbol', ...online, minzoom: 8.5, 'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb']]],
      layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': TEXT, 'text-size': 14, 'text-padding': 8,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] },
      paint: { 'text-color': C.ink, ...halo } },
    { id: 'trips', type: 'line', source: 'trips', layout: { 'line-cap': 'round' }, paint: { 'line-color': C.strong, 'line-width': 2.5, 'line-dasharray': [0.1, 2.2] } },
    ...['driven', 'leg'].map((id) => ({ id: `${id}-edge`, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.surf, 'line-width': 8, 'line-opacity': 0.85 } })),
    ...['driven', 'leg'].map((id) => ({ id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.strong, 'line-width': 4 } })),
    { id: 'famous', type: 'symbol', source: 'famous', minzoom: 5,
      layout: { 'icon-image': `mark:star:${key}`, 'icon-padding': 5, 'text-field': ['step', ['zoom'], '', 6, ['get', 'name']], 'text-font': TEXT, 'text-size': 14,
        'text-anchor': 'top', 'text-offset': [0, 0.9], 'text-optional': true, 'text-max-width': 8 },
      paint: { 'text-color': C.ink, ...halo } },
    { id: 'city-dots', type: 'circle', source: 'cities', maxzoom: 8.5, filter: city(), paint: { 'circle-radius': 3, 'circle-color': C.ink, 'circle-stroke-color': C.india, 'circle-stroke-width': 1.2 } },
    { id: 'cities', type: 'symbol', source: 'cities', maxzoom: 8.5, filter: city(),
      layout: { 'text-field': ['get', 'name'], 'text-font': TEXT, 'text-size': ['interpolate', ['linear'], ['zoom'], 3.5, 13, 7, 16],
        'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.5, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'n'] },
      paint: { 'text-color': C.ink, ...halo } },
    { id: 'wishes', type: 'symbol', source: 'wishes', layout: { 'icon-image': `mark:heart:${key}`, 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    { id: 'pins', type: 'symbol', source: 'pins',
      layout: { 'icon-image': ['get', 'cover'], 'icon-size': small ? 0.8 : 1, 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    { id: 'badge', type: 'circle', source: 'pins', filter: ['has', 'point_count'],
      paint: { 'circle-radius': small ? 10 : 12, 'circle-color': C.act, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2, 'circle-translate': small ? [15, -45] : [19, -56] } },
    { id: 'count', type: 'symbol', source: 'pins', filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': TEXT, 'text-size': 14, 'text-allow-overlap': true, 'text-ignore-placement': true },
      paint: { 'text-color': C.actInk, 'text-translate': small ? [15, -45] : [19, -56] } },
  ];
}

const small = matchMedia('(max-width:760px)').matches; // a phone, when the app was opened
function style(world, states, border, key) {
  return {
    version: 8,
    sources: {
      world: { type: 'geojson', data: world },
      states: { type: 'geojson', data: states, promoteId: 'name', tolerance: 0.2,
        attribution: 'Boundaries: <a href="https://github.com/datameet/maps">DataMeet</a> (CC BY 4.0), places: <a href="https://www.geonames.org">GeoNames</a> (CC BY 4.0), <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>' },
      border: { type: 'geojson', data: border, tolerance: 0.2 },
      cities: { type: 'geojson', data: fc(CITIES.map(([name, x, y, n]) => ({ type: 'Feature', properties: { name, n }, geometry: { type: 'Point', coordinates: [x, y] } }))) },
      relief: { type: 'raster-dem', url: 'https://tiles.mapterhorn.com/tilejson.json' },
      ground: { type: 'raster-dem', url: 'https://tiles.mapterhorn.com/tilejson.json' }, // the same tiles, raised into hills during a replay
      // Rivers, roads and village names, when online. Its country borders are left
      // out on purpose: they don't match the Survey of India boundary.
      detail: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      trips: { type: 'geojson', data: fc([]) },
      driven: { type: 'geojson', data: fc([]) },
      leg: { type: 'geojson', data: fc([]) },
      famous: { type: 'geojson', data: fc([]) },
      wishes: { type: 'geojson', data: fc([]) },
      pins: { type: 'geojson', data: fc([]), cluster: true, clusterRadius: 44, clusterMaxZoom: 15,
        clusterProperties: { cover: [['coalesce', ['accumulated'], ['get', 'cover']], ['get', 'cover']] } },
    },
    layers: layersIn(key),
  };
}

const R = 2, W = 60, H = 70; // pin size in CSS pixels, drawn at 2x

function pinImage(photo, letter, C) {
  const c = document.createElement('canvas');
  c.width = W * R; c.height = H * R;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(R, R);
  g.shadowColor = 'rgba(4,40,48,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(30, 30, 25, Math.PI * 0.68, Math.PI * 0.32); g.lineTo(30, 65); g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.beginPath(); g.arc(30, 30, 21.5, 0, 7); g.clip();
  if (photo) g.drawImage(photo, 8, 8, 44, 44);
  else {
    g.fillStyle = C.act; g.fillRect(0, 0, W, W);
    g.fillStyle = C.actInk; g.font = '700 26px Khand, "Anek Devanagari", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(letter, 30, 32);
  }
  return g.getImageData(0, 0, W * R, H * R);
}

const MARKS = {
  star: ['strong', 'surf', 11, 'M12 5.500l2 4.300 4.700.6-3.400 3.200.9 4.700-4.200-2.300-4.200 2.300.9-4.700-3.400-3.200 4.700-.6z'],
  heart: ['act', 'actInk', 14, 'M12 18.500C4 13 5.500 7 9 7c1.500 0 2.500 1 3 2 .5-1 1.500-2 3-2 3.500 0 5 6-3 11.500z'],
};
function markImage([back, front, r, path], C) {
  const size = (r + 3) * 2, c = document.createElement('canvas');
  c.width = c.height = size * R;
  const g = c.getContext('2d');
  g.scale(R, R); g.translate(size / 2, size / 2);
  g.fillStyle = C[back]; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
  g.scale(r / 11, r / 11); g.translate(-12, -12); g.fillStyle = C[front]; g.fill(new Path2D(path));
  return g.getImageData(0, 0, size * R, size * R);
}

const pointsOf = (list) => fc(list.map(({ name, state, lat, lng }) => ({ type: 'Feature', properties: { name, state, lat, lng }, geometry: { type: 'Point', coordinates: [lng, lat] } })));
/** A gently bowed line between two stops, as [lng, lat] points. */
function bow(a, b, n = 48) {
  const dx = b.lng - a.lng, dy = b.lat - a.lat; // always to the left of travel, so going and coming back are two lines
  const cx = (a.lng + b.lng) / 2 - dy * 0.16, cy = (a.lat + b.lat) / 2 + dx * 0.16;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * a.lng + 2 * u * t * cx + t * t * b.lng, u * u * a.lat + 2 * u * t * cy + t * t * b.lat];
  });
}
const linesOf = (list) => fc(list.map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const letterOf = (title) => [...title.trim()][0]?.toUpperCase() ?? '';

export async function createMap(el, theme, { onPin, onGroup, onTap, onPlace, onAway }) {
  const [t, w] = await Promise.all(['data/india.topo.json', 'data/world.topo.json'].map(async (u) => (await fetch(u)).json()));
  const states = topojson.feature(t, t.objects.states);
  const border = topojson.mesh(t, t.objects.states, (a, b) => a === b);
  const world = topojson.feature(w, w.objects.countries);
  world.features = world.features.filter((f) => f.properties.name !== 'India' && f.properties.name !== 'Antarctica');
  // Islands on both sides of the date line (Fiji) would be drawn as a line across the whole map.
  const wide = (ring) => { let a = 180, b = -180; for (const [x] of ring) { a = Math.min(a, x); b = Math.max(b, x); } return b - a > 300 && ring.length < 60; };
  for (const { geometry: g } of world.features) if (g?.type === 'MultiPolygon') g.coordinates = g.coordinates.filter((p) => !wide(p[0]));

  const map = new gl.Map({
    pixelRatio: Math.min(devicePixelRatio, small ? 2 : 3), // sharper than this only costs battery
    container: el, style: style(world, states, border, theme), bounds: INDIA, fitBoundsOptions: { padding: 24 },
    minZoom: 2.2, maxZoom: 17, maxBounds: [[20, -50], [140, 62]],
    dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 65, attributionControl: false, fadeDuration: 150,
    locale: { 'NavigationControl.ZoomIn': 'Zoom in', 'NavigationControl.ZoomOut': 'Zoom out' },
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new gl.AttributionControl({ compact: true }), 'bottom-left');
  const fold = () => el.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'); // the credits start closed
  map.on('sourcedata', fold); map.once('load', () => { map.off('sourcedata', fold); fold(); });
  map.addControl(new gl.NavigationControl({ showCompass: false }), 'top-right');
  // Losing the internet only loses the extra detail; the map itself is local.
  map.on('error', (e) => { if (!['detail', 'relief', 'ground'].includes(e.sourceId)) console.warn(e.error); });

  // Pin pictures are drawn the first time the map needs them.
  const drawing = new Map();
  const drawPin = async (id) => {
    // mark:star:THEME, title:THEME:LETTER or photo:ID
    const [kind, a, b] = id.split(':');
    if (kind === 'mark') return map.addImage(id, markImage(MARKS[a], THEMES[b]), { pixelRatio: R });
    const blob = kind === 'photo' && (await getThumb(a));
    const image = pinImage(blob ? await createImageBitmap(blob) : null, kind === 'title' ? b : '', THEMES[kind === 'title' ? a : theme]);
    if (!map.hasImage(id)) map.addImage(id, image, { pixelRatio: R });
  };
  map.setMissingStyleImageResolver((id) => {
    if (!drawing.has(id)) drawing.set(id, drawPin(id).finally(() => drawing.delete(id)));
    return drawing.get(id);
  });
  await new Promise((ok) => (map.isStyleLoaded() ? ok() : map.once('style.load', ok)));
  fold();

  let hovered, dropped, picking = false;
  const hover = (id) => {
    if (id === hovered) return;
    if (hovered) map.setFeatureState({ source: 'states', id: hovered }, { hover: false });
    if ((hovered = id)) map.setFeatureState({ source: 'states', id }, { hover: true });
  };
  const pinAt = (p) => map.queryRenderedFeatures([[p.x - 4, p.y - 4], [p.x + 4, p.y + 4]], { layers: ['pins', 'badge'] })[0];
  if (matchMedia('(hover: hover)').matches) {
    map.on('mousemove', (e) => {
      const pin = !picking && pinAt(e.point);
      hover(pin ? null : map.queryRenderedFeatures(e.point, { layers: ['states'] })[0]?.id);
      map.getCanvas().style.cursor = picking ? 'crosshair' : 'pointer';
    });
    map.on('mouseout', () => hover(null));
  }
  map.on('click', async (e) => {
    const pin = !picking && pinAt(e.point);
    if (!pin) {
      const place = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['wishes', 'famous'] })[0];
      if (place) return onPlace({ ...place.properties });
      const edge = map.unproject([e.point.x + 14, e.point.y]);
      // Tapping a village's name means that village, not whichever town is nearest.
      const label = map.queryRenderedFeatures(e.point, { layers: ['villages', 'cities'] })[0];
      if (label) {
        const [lng, lat] = label.geometry.coordinates, p = label.properties;
        return onTap(lat, lng, 0, p['name:en'] ?? p['name:latin'] ?? p.name);
      }
      return onTap(e.lngLat.lat, e.lngLat.lng, e.lngLat.distanceTo(edge) / 1000);
    }
    if (!pin.properties.cluster) return onPin(pin.properties.id);
    const src = map.getSource('pins');
    const leaves = await src.getClusterLeaves(pin.properties.cluster_id, 1000, 0);
    const b = new gl.LngLatBounds();
    leaves.forEach((l) => b.extend(l.geometry.coordinates));
    // Same spot: zooming in would never separate them, so list them instead.
    if (b.getEast() - b.getWest() < 0.002 && b.getNorth() - b.getSouth() < 0.002) onGroup(leaves.map((l) => l.properties.id));
    else map.fitBounds(b, { padding: 90, maxZoom: 14 });
  });

  let visited = new Set(), bus, shown = [], layers = layersIn(theme);
  // On a phone a sheet lies over the bottom of the map: how much it covers before it is pulled up.
  const under = () => {
    const sheet = matchMedia('(max-width:760px)').matches && document.querySelector('.panel>.sheet');
    return sheet?.offsetTop ? Math.max(0, el.clientHeight - sheet.offsetTop) : 0; // a full page hides the map: nothing to make room for
  };
  const pins = () => map.getSource('pins').setData(fc(shown.map((m) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [m.lng, m.lat] },
    properties: { id: m.id, cover: m.photos[0] ? `photo:${m.photos[0]}` : `title:${theme}:${letterOf(m.title)}` },
  }))));
  const sleep = (ms, signal) => new Promise((ok) => { const t = setTimeout(ok, ms); signal.addEventListener('abort', () => { clearTimeout(t); ok(); }); });
  // Leave room for the replay card, which covers the bottom of the map.
  const room = () => {
    const card = el.parentElement.querySelector('.player')?.offsetHeight ?? 0, h = el.clientHeight;
    return { top: Math.min(90, h * 0.15), bottom: Math.min(card + 50, h * 0.6), left: 50, right: 50 };
  };
  // --- the replay's camera: low, tilted, following the bus through real hills ---
  let raised = false, ground = 0, slow = false, homeAt = null, wasAway = false;
  const raise = () => {
    if (raised) return;
    raised = true; ground = 0; map.setCenterClampedToGround(false);
    map.setTerrain(slow ? null : { source: 'ground', exaggeration: 1.5 });
    const C = THEMES[theme]; map.setSky({ 'sky-color': C.sea, 'horizon-color': C.india, 'fog-color': C.india, 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 });
  };
  const lighten = () => { slow = true; map.setTerrain(null); };
  const flatten = () => { if (!raised) return; raised = false; map.setTerrain(null); map.setCenterClampedToGround(true); map.jumpTo({ elevation: 0 }); map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); };
  const closeness = (far, lat) => { // a zoom at which a leg of `far` km fills most of the screen
    const px = Math.min(el.clientWidth, el.clientHeight * 0.75) * 0.72;
    return Math.max(5.2, Math.min(11.8, Math.log2((40075 * Math.cos((lat * Math.PI) / 180) * px) / (512 * Math.max(far, 1)))));
  };
  const heading = (a, b) => (Math.atan2((b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI;
  const lean = (h) => Math.sin((h * Math.PI) / 180) * 28; // turn a little towards where we are going, and keep north roughly up
  map.on('moveend', () => {
    if (!homeAt) return;
    const c = map.project(homeAt.center), away = map.getPitch() > 1 || Math.abs(map.getZoom() - homeAt.zoom) > 0.3 || Math.hypot(c.x - homeAt.x, c.y - homeAt.y) > 90;
    if (away !== wasAway) onAway((wasAway = away));
  });
  let nudged = null;
  const around = (stops) => stops.reduce((b, m) => b.extend([m.lng, m.lat]), new gl.LngLatBounds());
  return {
    map, states: states.features,
    /** Pins for `list`; the states of `been` are lit. */
    show(list, been = list) {
      shown = list; pins();
      const now = new Set(been.map((m) => m.state));
      for (const id of new Set([...now, ...visited])) map.setFeatureState({ source: 'states', id }, { visited: now.has(id) });
      visited = now;
    },
    recolour(key) {
      if (key === theme) return;
      theme = key;
      const next = layersIn(key), differ = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
      next.forEach((l, i) => {
        for (const [k, v] of Object.entries(l.paint ?? {})) if (differ(v, layers[i].paint[k])) map.setPaintProperty(l.id, k, v);
        if (differ(l.layout?.['icon-image'], layers[i].layout?.['icon-image'])) map.setLayoutProperty(l.id, 'icon-image', l.layout['icon-image']);
      });
      layers = next;
      if (shown.some((m) => !m.photos[0])) pins();
    },
    showFamous(list) { map.getSource('famous').setData(pointsOf(list)); },
    showWishes(list) { map.getSource('wishes').setData(pointsOf(list)); },
    /** Dotted lines join the stops of each trip. */
    showTrips(trips) {
      map.getSource('trips').setData(linesOf(trips.flatMap((t) => t.stops.slice(1).map((m, i) => [t.stops[i], m]))
        .filter(([a, b]) => km(a.lat, a.lng, b.lat, b.lng) > 1).map(([a, b]) => bow(a, b))));
    },
    /** One trip's route, drawn solid and brought into view. */
    openTrip(stops) {
      map.resize();
      map.getSource('trips').setData(fc([]));
      map.getSource('driven').setData(linesOf(stops.slice(1).map((m, i) => bow(stops[i], m))));
      map.fitBounds(around(stops), { padding: { top: under() ? 104 : 90, bottom: under() + 20, left: small ? 40 : 60, right: small ? 40 : 70 }, maxZoom: stops.length > 1 ? 11 : 8, duration: calm.matches ? 0 : 1200 });
    },
    closeTrip() { map.getSource('driven').setData(fc([])); },
    /** Drives the bus from the second-last stop to the last. Resolves true on arrival, false if interrupted. */
    async drive(stops, signal) {
      const to = stops[stops.length - 1], from = stops[stops.length - 2];
      map.getSource('trips').setData(fc([]));
      map.getSource('driven').setData(linesOf(stops.slice(1, -1).map((m, i) => bow(stops[i], m))));
      map.getSource('leg').setData(fc([]));
      if (!bus) {
        const box = document.createElement('div');
        box.className = 'mapbus'; box.innerHTML = `<svg viewBox="0 0 76 46" aria-hidden="true">${BUS}</svg>`;
        bus = new gl.Marker({ element: box, anchor: 'bottom', opacityWhenCovered: '1' }).setLngLat([(from ?? to).lng, (from ?? to).lat]).addTo(map);
      }
      bus.getElement().classList.remove('parked');
      raise();
      const start = from ?? to, far = from ? km(from.lat, from.lng, to.lat, to.lng) : 0, look = calm.matches ? 0 : 1100;
      const put = (p) => bus.setLngLat(p), zoom = from ? closeness(far, (from.lat + to.lat) / 2) : 8.5, bearing = from ? lean(heading(from, to)) : 0;
      put([start.lng, start.lat]);
      const pad = { top: 40, bottom: Math.min((el.parentElement.querySelector('.player')?.offsetHeight ?? 0) + 40, el.clientHeight * 0.45), left: 0, right: 0 };
      map.easeTo({ center: [start.lng, start.lat], zoom, bearing, pitch: calm.matches ? 0 : 56, padding: pad, duration: look });
      let frames = 0; const count = () => frames++; map.on('render', count);
      await sleep(look, signal);
      map.off('render', count);
      if (from && look && !slow && !signal.aborted && frames < 12) lighten(); // a slower device gets flat land and a smooth ride
      if (signal.aborted) return false;
      if (far > 1 && !calm.matches) {
        const path = bow(from, to); map.getSource('leg').setData(linesOf([path])); // drawn once: changing it would repaint the hills on every frame
        const time = Math.min(5200, 2600 + far * 2), began = performance.now(), gaps = []; let was = began;
        bus.getElement().firstChild.style.transform = Math.sin(((heading(from, to) - bearing) * Math.PI) / 180) < 0 ? 'scaleX(-1)' : '';
        await new Promise((ok) => {
          const frame = (now) => {
            if (signal.aborted) return ok();
            const t = Math.min(1, Math.max(0, (now - began) / time)), k = (t * t * (3 - 2 * t)) * (path.length - 1), i = Math.min(Math.floor(k), path.length - 2), r = k - i;
            const p = [path[i][0] + (path[i + 1][0] - path[i][0]) * r, path[i][1] + (path[i + 1][1] - path[i][1]) * r];
            put(p);
            gaps.push(now - was);
            const high = (map.getTerrain() && map.queryTerrainElevation(p)) || 0; ground += (high - ground) * (1 - Math.exp((was - now) / 260)); // the camera climbs with the road, smoothly
            map.jumpTo({ center: p, elevation: ground, zoom: zoom + 0.5 * Math.max(0, t - 0.7) }); // closing in as we arrive
            was = now;
            if (gaps.length === 12 && !slow && gaps.sort((a, b) => a - b)[6] > 60) lighten();
            if (t < 1) requestAnimationFrame(frame); else ok();
          };
          requestAnimationFrame(frame);
        });
        if (signal.aborted) return false;
      } else if (far > 1) map.getSource('leg').setData(linesOf([bow(from, to)]));
      put([to.lng, to.lat]);
      bus.getElement().classList.add('parked'); // let the photo pin be seen
      return true;
    },
    /** The whole route at once, for the end of a replay. */
    overview(stops) {
      map.getSource('leg').setData(fc([]));
      map.getSource('driven').setData(linesOf(stops.slice(1).map((m, i) => bow(stops[i], m))));
      flatten();
      map.fitBounds(around(stops), { padding: room(), maxZoom: 11, pitch: 0, bearing: 0, duration: calm.matches ? 0 : 1600 });
      bus?.remove(); bus = null;
    },
    endDrive() {
      bus?.remove(); bus = null;
      map.stop(); flatten(); map.jumpTo({ pitch: 0, bearing: 0 });
      for (const id of ['leg', 'driven']) map.getSource(id).setData(fc([]));
    },
    goTo(lat, lng) {
      map.resize(); // the reading view changes the map's width
      map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 7), duration: 1200 }); },
    home(quick) {
      map.resize();
      const padding = { top: under() ? 78 : 24, left: small ? 14 : 24, right: small ? 14 : 24, bottom: under() + 14 }, at = map.cameraForBounds(INDIA, { padding });
      if (!at) return; // no room at all
      map.fitBounds(INDIA, { padding, ...(quick && { duration: 0 }) });
      homeAt = { center: at.center, zoom: at.zoom, x: el.clientWidth / 2, y: el.clientHeight / 2 };
      if (wasAway) onAway((wasAway = false));
    },
    setPicking(on) { picking = on; },
    mark(at) {
      dropped?.remove(); dropped = null;
      if (at) dropped = new gl.Marker({ color: THEMES[theme].act }).setLngLat([at.lng, at.lat]).addTo(map);
    },
    /** Slides the map only if `card` would hide the marked spot. */
    /** Undoes `uncover`, unless the map has been moved since. */
    settle() {
      const still = nudged && (!nudged.to || (!map.isMoving() && map.getCenter().distanceTo(nudged.to) < 1)); // no `to`: it is still sliding aside
      if (still && map.getZoom() === nudged.zoom) map.easeTo({ center: nudged.from, duration: 500 });
      nudged = null;
    },
    uncover(at, card) {
      const a = el.getBoundingClientRect(), b = card.getBoundingClientRect(), p = map.project([at.lng, at.lat]);
      const x = p.x + a.x, y = p.y + a.y;
      if (x < b.left - 20 || x > b.right + 20 || y < b.top - 20) return;
      const low = b.width > a.width * 0.8; // phone: the card fills the bottom
      const mine = nudged = { from: nudged?.from ?? map.getCenter(), zoom: map.getZoom() };
      map.once('moveend', () => { mine.to = map.getCenter(); });
      map.panBy(low ? [0, y - (a.top + b.top) / 2 - 20] : [x - (b.right + a.right) / 2, 0], { duration: 500 });
    },
  };
}
