#!/usr/bin/env python3
"""Gets one freely licensed photo for each famous place from Wikimedia Commons, with its credit.

Writes data/famous/NAME.jpg (500 px wide) and js/pictures.js. Pictures already there are kept.
PICK chooses a particular Commons file where the article's own picture isn't a good photo.
"""
import html, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/famous'
UA = {'User-Agent': 'travel-journal-photo-builder/1.0 (python-urllib)'}
FREE = re.compile(r'^(CC0|CC BY(-SA)? \d|Public domain|PDM|No restrictions|GODL)', re.I)
# Article to use when the name alone would lead elsewhere.
ARTICLE = {'Coorg': 'Kodagu district', 'Spiti Valley': 'Spiti Valley', 'Hampi': 'Hampi', 'Jagannath Temple, Puri': 'Jagannath Temple, Puri', 'Somnath Temple': 'Somnath temple',
           'Alleppey Backwaters': 'Kerala backwaters', 'Double Decker Living Root Bridge': 'Living root bridge', 'Shore Temple, Mahabalipuram': 'Shore Temple',
           'Valley of Flowers': 'Valley of Flowers National Park', 'Kedarnath': 'Kedarnath Temple', 'Badrinath': 'Badrinath Temple', 'Nalanda': 'Nalanda mahavihara',
           'Ziro Valley': 'Ziro', 'Triund': 'Triund', 'Agatti Island': 'Agatti Island', 'Baga Beach': 'Baga, Goa', 'Ayodhya': 'Ayodhya', 'Sanchi Stupa': 'Sanchi',
           'Tiger Hill, Darjeeling': 'Tiger Hill, Darjeeling', 'Meenakshi Temple': 'Meenakshi Temple', 'Vaishno Devi': 'Vaishno Devi Temple', 'Hundru Falls': 'Hundru Falls',
           'Rann of Kutch': 'Great Rann of Kutch', 'Radhanagar Beach': 'Radhanagar Beach', 'Mount Abu': 'Mount Abu'}
PICK = json.loads((ROOT / 'tools/pictures.json').read_text()) if (ROOT / 'tools/pictures.json').exists() else {}

def get(url, raw=False):
    for turn in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r: return r.read() if raw else json.load(r)
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500: raise
            time.sleep(int(e.headers.get('Retry-After') or 5 * (turn + 1)))
    raise RuntimeError('too busy: ' + url)

def api(site, **q):
    return get(f'https://{site}/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'formatversion': 2, 'redirects': 1, 'maxlag': 5, **q}))['query']

def chunks(l, n): return [l[i:i + n] for i in range(0, len(l), n)]
def slug(n): return re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
def plain(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

names = [l.split('|')[0] for l in (ROOT / 'tools/famous.txt').read_text().splitlines() if l.strip() and l[0] != '#']
files = dict(PICK)
for part in chunks([n for n in names if n not in files], 50):
    q = api('en.wikipedia.org', prop='pageimages', piprop='name', pilimit=50, titles='|'.join(ARTICLE.get(n, n) for n in part))
    to = {x['from']: x['to'] for x in q.get('normalized', []) + q.get('redirects', [])}
    image = {p['title']: p.get('pageimage') for p in q['pages']}
    for n in part:
        t = ARTICLE.get(n, n)
        while t in to: t = to[t]
        if image.get(t): files[n] = image[t].replace('_', ' ')
    time.sleep(1)
OUT.mkdir(parents=True, exist_ok=True)
known, missing = {}, [n for n in names if n not in files]
for part in chunks(sorted(set(files.values())), 50):
    q = api('commons.wikimedia.org', prop='imageinfo', iiprop='url|extmetadata|mime|size', iiurlwidth=500, iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl', titles='|'.join('File:' + f for f in part))
    back = {x['to']: x['from'] for x in q.get('normalized', []) + q.get('redirects', [])}
    for p in q['pages']:
        if p.get('imageinfo'): known[back.get(p['title'], p['title'])[5:].replace('_', ' ')] = (p['title'], p['imageinfo'][0])
    time.sleep(1)
rows = {}
for n in names:
    if n not in files: continue
    title, i = known.get(files[n], (None, None))
    lic = plain(i['extmetadata'].get('LicenseShortName', {}).get('value')) if i else ''
    if not i or not FREE.match(lic) or i['mime'] not in ('image/jpeg', 'image/png'): missing.append(f'{n} ({files[n]}: {lic or "not on Commons"})'); continue
    f = OUT / f'{slug(n)}.jpg'
    note = OUT / f'{slug(n)}.src'
    if not f.exists() or not note.exists() or note.read_text() != title:
        f.write_bytes(get(i['thumburl'], raw=True)); note.write_text(title); time.sleep(.4)
    by = plain(i['extmetadata'].get('Artist', {}).get('value'))[:70] or 'Unknown'
    rows[n] = [slug(n), by, lic, i['descriptionurl']]
(ROOT / 'js/pictures.js').write_text('// Written by tools/build-photos.py. Photos of famous places from Wikimedia Commons (resized): [file, photographer, licence, page].\nexport const PICTURES = {\n'
    + ''.join(f'  {json.dumps(n, ensure_ascii=False)}: {json.dumps(r, ensure_ascii=False)},\n' for n, r in rows.items()) + '};\n')
print(len(rows), 'photos,', sum(f.stat().st_size for f in OUT.glob('*.jpg')) // 1024, 'KB'); print('without:', missing)
