#!/bin/sh
# Starts Safarnama on this computer and opens it in the browser. Ctrl+C stops it.
# The address must stay the same: a browser keeps a separate journal per address.
cd "$(dirname "$0")" || exit 1
(sleep 1; xdg-open http://localhost:4750 >/dev/null 2>&1) &
exec python3 -m http.server 4750 --bind 127.0.0.1
