#!/usr/bin/env python3
"""Names the offline cache in sw.js after the app's files. Run before publishing: phones keep the old app until the name changes."""
import hashlib, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent

def stamp():
    h = hashlib.sha256()
    for f in sorted([ROOT / 'index.html', ROOT / 'manifest.webmanifest', *(f for d in ('css', 'js', 'vendor', 'data', 'fonts', 'icons') for f in (ROOT / d).rglob('*') if f.is_file())]):
        h.update(str(f.relative_to(ROOT)).encode() + b'\0' + f.read_bytes())
    return h.hexdigest()[:10]

if __name__ == '__main__':
    sw = ROOT / 'sw.js'; sw.write_text(re.sub(r"'safarnama-\w+'", f"'safarnama-{stamp()}'", sw.read_text(), count=1)); print(stamp())
