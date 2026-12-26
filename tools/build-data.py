#!/usr/bin/env python3
"""Builds data/india.topo.json and data/places.json. Only needed when the map data changes.

usage: tools/build-data.py RAW_DIR [places]     ("places" skips the slower map shapes step)
RAW_DIR must hold:
  Admin2.shp, Admin2.dbf   github.com/datameet/maps  States/        (CC BY 4.0)
  IN.zip                   download.geonames.org/export/dump/IN.zip (CC BY 4.0)
  osm/*.tsv                made by tools/fetch-osm.py               (ODbL)
  topojson-server.min.js, topojson-simplify.min.js, topojson-client.min.js (npm)
Google Chrome is used to run the topojson libraries.
"""
import html, json, re, struct, subprocess, sys, unicodedata, zipfile
from bisect import bisect
from multiprocessing import get_context
from pathlib import Path

raw, root = Path(sys.argv[1]).resolve(), Path(__file__).resolve().parent.parent
FIX = {'Andaman & Nicobar': 'Andaman and Nicobar Islands', 'Jammu & Kashmir': 'Jammu and Kashmir'}

# --- state shapes -----------------------------------------------------------
b = (raw / 'Admin2.dbf').read_bytes()
n, h, r = struct.unpack('<IHH', b[4:12])
names = [b[h + i*r:h + i*r + r].decode('latin1').strip() for i in range(n)]
names = [FIX.get(x, x) for x in names]

b = (raw / 'Admin2.shp').read_bytes()
pos, shapes = 100, []
while pos < len(b):
    size = struct.unpack('>i', b[pos+4:pos+8])[0] * 2
    rec = b[pos+8:pos+8+size]; pos += 8 + size
    nparts, npts = struct.unpack('<ii', rec[36:44])
    parts = list(struct.unpack(f'<{nparts}i', rec[44:44+4*nparts])) + [npts]
    off = 44 + 4*nparts
    c = struct.unpack(f'<{npts*2}d', rec[off:off+16*npts])
    pts = list(zip(c[::2], c[1::2]))
    shapes.append([pts[parts[i]:parts[i+1]] for i in range(nparts)])
assert len(shapes) == len(names) == 36

def area(ring):
    return sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(ring, ring[1:])) / 2

def inside(x, y, ring):
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1) + x1: hit = not hit
    return hit

def build_shapes():
    features = []
    for name, rings in zip(names, shapes):
        # Shapefile outer rings run clockwise (negative area); holes run the other way.
        outer = [[q] for q in rings if area(q) < 0]
        for hole in (q for q in rings if area(q) > 0):
            for poly in outer:
                if inside(*hole[0], poly[0]): poly.append(hole); break
        features.append({'type': 'Feature', 'properties': {'name': name},
                         'geometry': {'type': 'MultiPolygon', 'coordinates': outer}})

    libs = ''.join(f'<script>{(raw/f).read_text()}</script>' for f in
                   ('topojson-server.min.js', 'topojson-simplify.min.js', 'topojson-client.min.js'))
    page = raw / 'topo.html'
    page.write_text(f'''<!doctype html><meta charset=utf-8>{libs}<pre id=o></pre><script>
    const g={json.dumps({'type': 'FeatureCollection', 'features': features})};
    let t=topojson.presimplify(topojson.topology({{states:g}},1e6));
    t=topojson.simplify(t,4e-5);
    t=topojson.quantize(t,2e5);
    o.textContent=JSON.stringify(t)</script>''')
    out = subprocess.run(['google-chrome-stable', '--headless=new', '--disable-gpu', f'--user-data-dir={raw}/chrome',
                          '--virtual-time-budget=60000', '--dump-dom', page.as_uri()],
                         capture_output=True, text=True, timeout=240).stdout
    topo = html.unescape(re.search(r'<pre id="o">(.*?)</pre>', out, re.S).group(1))
    json.loads(topo)
    (root / 'data/india.topo.json').write_text(topo)
    print('india.topo.json', len(topo)//1024, 'KB')

# --- places -----------------------------------------------------------------
boxes = [[(min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q), q)
          for q in s] for s in shapes]
def state(lng, lat):
    for i, s in enumerate(boxes):
        if sum(inside(lng, lat, q) for x0, y0, x1, y1, q in s if x0 <= lng <= x1 and y0 <= lat <= y1) % 2:
            return i
    # just off the coast: nearest boundary point within about 5 km
    near = [((p[0]-lng)**2 + (p[1]-lat)**2, i) for i, s in enumerate(boxes) for x0, y0, x1, y1, q in s
            if x0-.05 <= lng <= x1+.05 and y0-.05 <= lat <= y1+.05 for p in q]
    best = min(near, default=(9, None))
    return best[1] if best[0] < .05**2 else None

plain = lambda s: unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
OLD = {'Bengaluru': 'Bangalore', 'Mumbai': 'Bombay', 'Chennai': 'Madras', 'Kolkata': 'Calcutta',
       'Varanasi': 'Banaras Kashi Benares', 'Prayagraj': 'Allahabad', 'Mysuru': 'Mysore', 'Pune': 'Poona',
       'Puducherry': 'Pondicherry', 'Thiruvananthapuram': 'Trivandrum', 'Kochi': 'Cochin', 'Gurugram': 'Gurgaon',
       'Vadodara': 'Baroda', 'Shimla': 'Simla', 'Udhagamandalam': 'Ooty', 'Kozhikode': 'Calicut',
       'Guwahati': 'Gauhati', 'Mangaluru': 'Mangalore', 'Panaji': 'Panjim', 'Visakhapatnam': 'Vizag'}
RENAME = {'Allahabad': 'Prayagraj', 'Pondicherry': 'Puducherry', 'Mysore': 'Mysuru', 'Mangalore': 'Mangaluru',
          'Gurgaon': 'Gurugram', 'Ooty': 'Udhagamandalam', 'Trivandrum': 'Thiruvananthapuram', 'Cochin': 'Kochi',
          'Calicut': 'Kozhikode', 'Bangalore': 'Bengaluru', 'Panjim': 'Panaji', 'Tawang Town': 'Tawang'}
SIGHT = {'TMPL', 'FT', 'LK', 'FLLS', 'PASS', 'BCH', 'PK', 'ISL', 'SHRN', 'RUIN', 'CAVE', 'PAL', 'MNMT', 'MUS',
         'ANS', 'HSTS', 'PRK', 'RESW', 'GDN', 'CH', 'MSQE', 'TMB', 'ZOO'}
# Populations that are plainly wrong in GeoNames.
BADPOP = {'Rasapudipalem', 'Kallakurichi', 'Hanjishart', 'Bunagam Pohru Pet', 'Nowrangapur'}
rows, seen = [], set()
# Hindi names for station boards. OpenStreetMap first: it often has the local name next to the English one.
board = {}
for f in sorted((raw / 'osm').glob('*.tsv')):
    for line in f.read_text().splitlines():
        c = line.split('\t')
        if len(c) == 8 and c[1] and re.fullmatch(r'[\u0900-\u097f ]+', c[0]): board.setdefault(plain(c[1]), []).append((float(c[6]), float(c[7]), c[0]))
def add(name, lat, lng, kind, pop, alias):
    key = (plain(name).lower(), round(lat, 1), round(lng, 1))
    if key in seen: return
    seen.add(key)
    rows.append([name, None, round(lat, 4), round(lng, 4), kind, 0 if name in BADPOP else pop, alias])

for line in (root / 'tools/famous.txt').read_text().splitlines():
    name, lat, lng, alias = line.split('|')
    add(name, float(lat), float(lng), 2, 0, alias)
# Small places travellers go to (positions from OpenStreetMap). Kind 3: ranked high in search, no star on the map.
for line in (root / 'tools/travel.txt').read_text().splitlines():
    name, lat, lng, _ = line.split('|')
    add(name, float(lat), float(lng), 3, 0, '')
for line in zipfile.ZipFile(raw / 'IN.zip').read('IN.txt').decode().splitlines():
    c = line.split('\t'); pop = int(c[14])
    town = c[6] == 'P' and c[7] not in ('PPLH', 'PPLQ', 'PPLX') and (pop >= 1000 or c[7].startswith('PPLA'))
    if not town and not (c[7] in SIGHT and c[6] in 'STLHV'): continue
    name = plain(c[1]) if plain(c[1]) else c[1]
    name = RENAME.get(name, name)
    # People spell the same city differently (मुंबई, मुम्बई), so keep a few.
    hindi_names = [a for a in c[3].split(',') if re.fullmatch(r'[\u0900-\u097f ]+', a)][:4]
    hindi = ' '.join(hindi_names)
    if len(hindi_names) == 1: board.setdefault(name, []).append((float(c[4]), float(c[5]), hindi))
    add(name, float(c[4]), float(c[5]), 0 if town else 1, pop, f"{OLD.get(name, '')} {hindi}".strip())
def with_state(p):
    p[1] = state(p[3], p[2]); return p
with get_context('fork').Pool(6) as pool:
    if 'places' not in sys.argv[2:]: shapes_job = pool.apply_async(build_shapes)
    places = [p for p in pool.map(with_state, rows, 200) if p[1] is not None]
    if 'places' not in sys.argv[2:]: shapes_job.get()
for p in places:
    hi = next((h for a, b, h in board.get(p[0], []) if abs(a - p[2]) < .06 and abs(b - p[3]) < .06), None)
    if hi: p.append(hi)
print(sum(len(p) == 8 for p in places), 'with a Hindi name')
places.sort(key=lambda p: (-(p[4] == 2), -p[5]))
(root / 'data/places.json').write_text(json.dumps({'states': names, 'places': places}, ensure_ascii=False, separators=(',', ':')))
print(len(places), 'places', (root / 'data/places.json').stat().st_size//1024, 'KB')

wanted = {l.split('|')[0]: l.split('|')[3] for l in (root / 'tools/travel.txt').read_text().splitlines()}
print('in the wrong state:', [(p[0], names[p[1]]) for p in places if p[4] == 3 and wanted[p[0]] != names[p[1]]])

# --- every village, for search ----------------------------------------------
# GeoNames and OpenStreetMap together, one file per first two letters. Same-named places share a line.
STEP = .02
rows_at = {}   # latitude row -> longitudes where a state boundary crosses it
for s in shapes:
    for ring in s:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
            lo, hi = sorted((y1, y2))
            for k in range(int(lo / STEP) + 1, int(hi / STEP) + 1):
                y = k * STEP
                if lo < y <= hi: rows_at.setdefault(k, []).append(x1 + (x2 - x1) * (y - y1) / (y2 - y1))
for v in rows_at.values(): v.sort()
def in_india(lat, lng):
    """Good to about a kilometre; the app checks the exact state when it shows a place."""
    return any(bisect(rows_at.get(round((lat + d) / STEP), []), lng + e) % 2 for d in (0, .03, -.03) for e in (0, .03, -.03))

shelves = {}
def shelve(name, lat, lng):
    name = re.sub(r'\s+', ' ', plain(name)).strip()
    key = name[:2].lower()
    if not re.fullmatch('[a-z]{2}', key) or len(name) > 60 or not in_india(lat, lng): return
    spots = shelves.setdefault(key, {}).setdefault(name, [])
    if not any(abs(a - lat) < .03 and abs(b - lng) < .03 for a, b in spots): spots.append((lat, lng))
for f in sorted((raw / 'osm').glob('*.tsv')):       # first, because these are the names the map shows
    for line in f.read_text().splitlines():
        c = line.split('\t')
        if len(c) == 8: shelve(c[1] or c[0], float(c[6]), float(c[7]))
print(sum(len(s) for d in shelves.values() for s in d.values()), 'places from OpenStreetMap')
for line in zipfile.ZipFile(raw / 'IN.zip').read('IN.txt').decode().splitlines():
    c = line.split('\t')
    if c[6] == 'P' and c[7] != 'PPLH' or c[7] in SIGHT | {'VAL', 'LCTY', 'MT', 'MTS', 'AREA', 'PKS', 'STM'}:
        shelve(c[1], float(c[4]), float(c[5]))
out = root / 'data/villages'; out.mkdir(exist_ok=True)
for key, found in shelves.items():
    (out / f'{key}.txt').write_text('\n'.join(f"{n}\t{';'.join(f'{a:.3f},{b:.3f}' for a, b in at)}" for n, at in sorted(found.items())))
sizes = sorted(f.stat().st_size for f in out.iterdir())
print(sum(len(s) for d in shelves.values() for s in d.values()), 'in all,', len(sizes), 'files,', sum(sizes)//1024, 'KB, largest', sizes[-1]//1024, 'KB')
