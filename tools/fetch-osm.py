#!/usr/bin/env python3
"""Downloads place names in and around India from OpenStreetMap, one tile at a time.
usage: tools/fetch-osm.py RAW_DIR      Finished tiles are kept, so it can be run again after a failure.
Please run it rarely: the Overpass server is free and shared."""
import sys, time, urllib.parse, urllib.request
from pathlib import Path

out = Path(sys.argv[1], 'osm'); out.mkdir(exist_ok=True)
tiles = [(s, w) for s in (6, 12, 17, 20, 22, 24, 26, 28, 30, 32) for w in range(68, 98, 5)]
top = {6: 12, 12: 17, 17: 20, 20: 22, 22: 24, 24: 26, 26: 28, 28: 30, 30: 32, 32: 37.4}
for s, w in tiles:
    f = out / f'{s}_{w}.tsv'
    if f.exists(): continue
    box = f'({s},{w},{top[s]},{w + 5})'
    q = f'''[out:csv(name,"name:en",place,natural,waterway,tourism,::lat,::lon;false;"\\t")][timeout:90];
(node[place~"^(city|town|village|hamlet|locality|island|suburb)$"][name]{box};node[natural~"^(peak|beach|cave_entrance|hot_spring|valley|glacier)$"][name]{box};
node[waterway=waterfall][name]{box};node[mountain_pass=yes][name]{box};node[tourism~"^(attraction|viewpoint)$"][name]{box};);out;'''
    for wait in (15, 40, 90, 0):
        try:
            r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'place-list-builder'})
            t = urllib.request.urlopen(r, timeout=120).read().decode()
            if t.lstrip().startswith('<'): raise ValueError('server error page')
            f.write_text(t); print(f.name, t.count('\n'), flush=True); break
        except Exception as e:
            print(f.name, 'retry' if wait else 'GAVE UP', e, flush=True); time.sleep(wait)
    time.sleep(1.5)
print('done')
