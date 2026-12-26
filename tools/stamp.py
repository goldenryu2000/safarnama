#!/usr/bin/env python3
"""Writes into sw.js which files the app needs offline, and a name for this version of them. Run before publishing:
phones keep the old app until the name changes."""
import hashlib, json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
NEEDED = ['manifest.webmanifest', 'icons/icon.svg', 'css/*.css', 'js/*.js', 'vendor/*js', 'vendor/*.css', 'fonts/*.woff2', 'data/*.json', 'data/sample/*-small.jpg']
COUNTED = ['index.html', 'manifest.webmanifest', *(f'{d}/**/*' for d in ('css', 'js', 'vendor', 'data', 'fonts', 'icons'))]

def find(patterns):
    return sorted({str(f.relative_to(ROOT)) for p in patterns for f in ROOT.glob(p) if f.is_file() and not f.name.startswith('.')})

def stamped():
    """sw.js as it should be."""
    h = hashlib.sha256()
    for f in find(COUNTED): h.update(f.encode() + b'\0' + (ROOT / f).read_bytes())
    s = re.sub(r"const CACHE = '[^']*'", f"const CACHE = 'safarnama-{h.hexdigest()[:10]}'", (ROOT / 'sw.js').read_text(), count=1)
    return re.sub(r'const FILES = \[.*?\];', lambda _: 'const FILES = ' + json.dumps(['./', *find(NEEDED)]).replace('"', "'") + ';', s, count=1, flags=re.S)

if __name__ == '__main__':
    (ROOT / 'sw.js').write_text(stamped()); print(re.search(r'safarnama-\w+', stamped())[0])
