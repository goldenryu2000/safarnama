# Safarnama

A travel journal on the map of India. Pin photos and stories to the places you have been, watch each state light up, and learn about every place along the way.

**Open it: https://goldenryu2000.github.io/safarnama/**

![An example trip: its stops beside a relief map with the route](docs/trip.jpg)
![Discover: famous places grouped by mood](docs/discover.jpg)

- Choose a trip's photos and they are sorted into stops by where and when they were taken.
- Write on a page that already looks like the finished story. It saves as you type.
- Replay a trip: a bus drives through real hills, and your photos open at each stop.
- Discover 109 famous places by mood, with a page for every state and union territory.
- 23 colour themes. Works offline once opened, and can be installed on a phone.

Your journal stays in your own browser. There are no accounts, and nothing you write or add is uploaded.

## Run it on your own computer

    ./start.sh

It opens http://localhost:4750 in your browser. It needs Python 3 and nothing to install.
It is published with GitHub Pages from the `main` branch. Any other static web host works too (HTTPS is needed for offline use and for installing it on a phone). A browser keeps a separate journal for each address: to move one, use "Save a copy" and "Open a saved copy" in Settings.

## Where things are kept

What you write is saved as you type. Memories and photos stay in the browser on that device (IndexedDB). Nothing is uploaded. "Save a copy" makes a ZIP with the journal and ordinary JPG photos, and "Open a saved copy" brings it back on any device.

A journal holds trips, a trip holds stops. Entries from before trips existed are grouped by date (within two weeks) the first time they are opened.

These use the internet:
- Zoomed-in map detail (rivers, roads, villages) comes from OpenFreeMap, which therefore sees which area is viewed.
- Mountain relief, and the height on a station board, come from Mapterhorn. A height is looked up once per place, by map square, and then remembered.
- "Show famous places near here" asks Wikipedia about a rounded position, only when tapped.

## Code

Plain ES modules with no build step. MapLibre GL draws the map on the graphics card; Preact draws the interface.

| File | What it does |
| --- | --- |
| `js/app.js` | Brings it all together: which screen shows, and what happens next |
| `js/config.js` | Everything fixed about the app: name, country, servers, sizes, times |
| `js/screens.js` | The list of screens, their addresses and titles, and the dock |
| `js/ui.js` | The pieces every screen is made of: `Page`, `Head`, `TopBar`, `SearchBox`, `Round`, `Bar`, `Dialog`, `Board`, `Icon`, `Photo` |
| `js/journal.js` | Everything that changes the journal: adding, moving, arranging, deleting |
| `js/util.js`, `js/media.js`, `js/keep.js`, `js/send.js` | Dates, distances and numbers in words; what kind of screen it is; small settings; the share menu or Downloads |
| `js/spot.js` | The card for a place tapped on the map |
| `js/update.js` | Fetching a new version and switching to it |
| `js/home.js` | The map's sheet, the list of trips, one trip |
| `js/trips.js` | Grouping stops into trips, sorting photos into stops |
| `js/arrange.js` | Putting stops in order by dragging |
| `js/bring.js` | Adding a whole trip from its photos |
| `js/discover.js` | Places to go, and learning about them |
| `js/settings.js` | Settings, saving and opening copies |
| `js/themes.js` | 23 palettes and which state wears which. Written by `tools/build-themes.py`, change them there |
| `js/looks.js`, `js/postcards.js` | Choosing colours on the map, and the drawing for each |
| `js/mark.js` | The name and its three animations |
| `js/hindi.js`, `js/height.js` | What the station boards say |
| `js/icons.js` | The icons |
| `js/write.js` | Writing about one stop on one page, saved as you type, and the arrival card |
| `js/scene.js` | Drawn landscapes for covers without photos, and the little route shapes |
| `js/poster.js` | A picture of a journey to share, and choosing the photo in it |
| `js/sample.js` | The example trip (never saved in anyone's journal) |
| `js/moods.js`, `js/pictures.js` | The shelves in Discover, and the photos with their credits. `pictures.js` is written by `tools/build-photos.py` |
| `js/story.js` | Reading a safarnama |
| `js/replay.js` | Replaying travels: stops, photos, controls. The camera and hills are in `js/map.js`; devices that can't keep up get flat land |
| `css/app.css`, `css/phone.css` | Styles; the second is the phone layout, for screens up to 760 px |
| `js/device.js` | What phones offer: vibration, screen kept on, back gesture, installing, photos sent from the gallery |
| `js/map.js`, `js/cities.js` | Map style, pins, groups, taps; the city names |
| `js/store.js` | Saving to the browser |
| `js/photos.js` | Reads a photo's date and place, makes smaller sizes |
| `js/finder.js` | The place search box |
| `js/places.js` | Place search, and "what is here?" |
| `js/facts.js` | Notes about each state |
| `js/famous.js` | One fact about each famous place |
| `js/wishes.js` | "Want to go" list and unfinished writing |
| `js/learn.js` | Nearby places from Wikipedia |
| `js/share.js`, `js/zip.js` | Sharing one memory, saving and opening copies |

Before publishing, run `tools/stamp.py`: phones open the app from its saved files and only fetch a new version when that name changes.

Tests: `tests/run.py` (needs Google Chrome). Map data: `tools/fetch-osm.py`, then `tools/build-data.py`, then `tools/build-near.py`. Photos of famous places: `tools/build-photos.py`, with chosen files in `tools/pictures.json`.
`tools/stamp.py` also writes the list of files kept for offline use, so new files need nothing else.

### Adding things

- **A screen:** a line in `SCREENS` (`js/screens.js`), one in `DOCK` if it belongs there, the screen itself built from `Page` and `Head`, and a line in `js/app.js`.
- **A colour theme:** in `tools/build-themes.py`, with its drawing in `js/postcards.js`.
- **A famous place:** its fact in `js/famous.js` and its shelf in `js/moods.js`.
- **Something to remember about a trip:** save it with `change` in `js/journal.js`, and let `restoreCopy` in `js/share.js` read it back.
- **A small setting:** `read` and `write` in `js/keep.js`.
- **A fixed value** used in more than one place: `js/config.js`. Colours used in styles are at the top of `css/app.css`.

`tests/run.py code` checks that the files fit together and that fixed values stay in their place.

## Going worldwide

Memories store plain latitude and longitude, and the world outline is already drawn. What is left: widen `COUNTRY` in `js/config.js`, add places for other countries, let `describe()` in `js/places.js` accept them, and optionally switch the map projection to `globe`.

## Licence

The code is under the MIT licence (see `LICENSE`). The map data, photos, fonts, icons and libraries keep their own licences, listed below.

## Credits

Licence texts of the fonts, icons and libraries are in `licenses/`. The screenshots show the example trip and Discover, whose photos are credited in the app and in the files named below.

State boundaries: DataMeet (CC BY 4.0), simplified. Places: GeoNames (CC BY 4.0) and OpenStreetMap contributors; `data/villages/`, `data/near/` and `tools/travel.txt` are therefore under the ODbL. World outline: Natural Earth. Map detail: OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Relief: Mapterhorn. Icons: Phosphor (MIT). Fonts: Anek Latin and Mukta by Ek Type, Khand by Indian Type Foundry (OFL). Sample photos in `design/`: see `design/photos/CREDITS.md`; the ones in `data/sample/` are credited on the example's pages. Photos in `data/famous/`: Wikimedia Commons, credited in `js/pictures.js` and at the end of Discover.
