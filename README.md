# Safarnama

A travel journal on the map of India. Pin photos and stories to the places you have been, watch each state light up, and learn about every place along the way.

## Run it

    ./start.sh

It opens http://localhost:4750 in your browser. It needs Python 3 and nothing to install.
To put it online, upload the folder to any static web host (HTTPS is needed for offline use and for installing it on a phone).

## Where things are kept

Memories and photos stay in the browser on that device (IndexedDB). Nothing is uploaded. "Save a copy" makes a ZIP with the journal and ordinary JPG photos, and "Open a saved copy" brings it back on any device.

Two things use the internet:
- Zoomed-in map detail (rivers, roads, villages) comes from OpenFreeMap, which therefore sees which area is viewed.
- "Show famous places near here" asks Wikipedia about a rounded position, only when tapped.

## Code

Plain ES modules with no build step. MapLibre GL draws the map on the graphics card; Preact draws the interface.

| File | What it does |
| --- | --- |
| `js/app.js` | Screens and flow |
| `js/journey.js` | Writing a safarnama, stop by stop, and the arrival card |
| `js/ui.js` | Icons and photos shared by the screens |
| `js/story.js` | Reading a safarnama |
| `js/replay.js` | Replaying travels on the map |
| `js/map.js` | Map style, pins, groups, taps |
| `js/store.js` | Saving to the browser |
| `js/photos.js` | Reads a photo's date and place, makes smaller sizes |
| `js/finder.js` | The place search box |
| `js/places.js` | Place search, and "what is here?" |
| `js/facts.js` | Notes about each state |
| `js/famous.js` | One fact about each famous place |
| `js/wishes.js` | "Want to go" list and unfinished writing |
| `js/learn.js` | Nearby places from Wikipedia |
| `js/share.js`, `js/zip.js` | Sharing one memory, saving and opening copies |

Tests: `tests/run.py` (needs Google Chrome). Map data: `tools/fetch-osm.py`, then `tools/build-data.py`.
After adding or renaming a file, update the list in `sw.js`.

## Going worldwide

Memories store plain latitude and longitude, and the world outline is already drawn. What is left: remove `maxBounds` in `js/map.js`, add places for other countries, let `describe()` in `js/places.js` accept them, and optionally switch the map projection to `globe`.

## Credits

State boundaries: DataMeet (CC BY 4.0), simplified. Places: GeoNames (CC BY 4.0) and OpenStreetMap contributors; `data/villages/` and `tools/travel.txt` are therefore under the ODbL. World outline: Natural Earth. Map detail: OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Fonts: Baloo 2 and Mukta by Ek Type (OFL).
