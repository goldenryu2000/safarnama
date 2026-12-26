// Every screen: its address (#/name/id), title and place in the dock. A new screen starts with a line here, then goes in app.js.
//   title: in the browser's tab; a function gets {open, trip, id}
//   tab: the dock item that is lit
//   needs: what its address must point to: a trip, a stop or a state
export const SCREENS = {
  home: { tab: 'home' },
  trips: { tab: 'trips', title: 'Trips' },
  trip: { tab: 'trips', title: ({ trip }) => trip?.name, needs: 'trip' },
  story: { tab: 'trips', title: ({ open }) => open?.title, needs: 'stop' },
  discover: { tab: 'discover', title: 'Discover' },
  state: { tab: 'discover', title: ({ id }) => id, needs: 'state' },
  settings: { tab: 'settings', title: 'Settings' },
  bring: { title: 'Add a trip' },
  editor: { title: 'Writing' },
};

/** The dock, in order. `add` is the button in the middle. */
export const DOCK = [
  { view: 'home', path: '', icon: 'map', label: 'Map' },
  { view: 'trips', path: 'trips', icon: 'trips', label: 'Trips' },
  { add: true, icon: 'plus', label: 'Add' },
  { view: 'discover', path: 'discover', icon: 'compass', label: 'Discover' },
  { view: 'settings', path: 'settings', icon: 'gear', label: 'Settings', last: true }, // last: at the foot of the bar on a computer
];

export const WRITING = ['new', 'edit'], BUSY = [...WRITING, 'bring']; // addresses where a tap on the map answers the page, not the person's curiosity
export const BROWSING = ['trips', 'discover', 'settings']; // coming here from a trip, the map shows the whole country again

const ADDRESS = { '': 'home', m: 'story', new: 'editor', edit: 'editor' }, OLD = { list: 'trips' };
export const route = () => { const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/'); return { name: OLD[name] ?? name, id: id && decodeURIComponent(id) }; };
/** The screen for an address; `has` says which of trip, stop and state exist. Home when it leads nowhere. */
export function screenAt(at, has) {
  const view = ADDRESS[at.name] ?? at.name, needs = SCREENS[view]?.needs;
  if (!SCREENS[view] || (needs && !has[needs]) || (at.name === 'edit' && !has.stop)) return 'home';
  return view;
}
export const titleOf = (view, about) => { const t = SCREENS[view].title; return typeof t === 'function' ? t(about) : t; };
