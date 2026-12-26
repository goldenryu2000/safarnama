// What is fixed about the app, in one place. Colours are in themes.js, screens in screens.js.
export const APP = { name: 'Safarnama', hindi: 'सफ़रनामा', file: 'safarnama' }; // file: used in saved files and storage, never change it
export const LOCALE = 'en-IN';

/** The country the journal is about. Its states come from data/india.topo.json, facts about them from facts.js. */
export const COUNTRY = {
  name: 'India', shapes: 'data/india.topo.json',
  bounds: [[67.6, 6.4], [97.6, 37.3]], // west, south, east, north
  around: [[20, -50], [140, 62]], // how far the map can be moved
};

/** Other people's servers. README.md says what each of them gets to see. */
export const SERVICES = {
  relief: 'https://tiles.mapterhorn.com', detail: 'https://tiles.openfreemap.org/planet',
  wikipedia: 'https://en.wikipedia.org', patience: 12000, // ms to wait for an answer
};

export const PHOTO = { large: 2048, small: 360, quality: 0.86 }; // longest side, square side, JPEG
export const BOARD = { paper: '#ffd51e', ink: '#111' }; // station boards; the same as --board in app.css
export const TIMES = { message: 5000, undo: 9000 }; // ms a message stays
export const COPY_DAYS = 7; // days before offering to save a copy again
