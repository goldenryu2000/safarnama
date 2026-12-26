"""Sorts data/villages by position into data/near, so a photo's position can be given a village's name.
One file per degree square, "Name<tab>lat<tab>lng". Run after build-data.py."""
import collections, math, pathlib, shutil
root = pathlib.Path(__file__).resolve().parent.parent
cells = collections.defaultdict(set)
for f in sorted((root / 'data/villages').glob('*.txt')):
    for line in f.read_text().splitlines():
        name, at = line.split('\t')
        for p in at.split(';'):
            lat, lng = p.split(',')
            cells[math.floor(float(lat)), math.floor(float(lng))].add((name, lat, lng))
out = root / 'data/near'
if out.exists(): shutil.rmtree(out)
out.mkdir()
size = []
for (a, b), rows in cells.items():
    text = '\n'.join('\t'.join(r) for r in sorted(rows)); size.append(len(text.encode()))
    (out / f'{a}_{b}.txt').write_text(text)
print(len(cells), 'squares', sum(size) // 1024, 'KB, largest', max(size) // 1024, 'KB')
