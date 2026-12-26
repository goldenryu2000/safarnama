// What kind of screen this is. Ask `.matches` when it is needed: windows get resized.
const is = (query) => (typeof matchMedia === 'undefined' ? { matches: false } : matchMedia(query)); // helpers have no screen
export const phone = is('(max-width:760px)'); // the same width as in index.html and app.css
export const touch = is('(pointer: coarse)');
export const mouse = is('(hover: hover)');
export const calm = is('(prefers-reduced-motion: reduce)');
