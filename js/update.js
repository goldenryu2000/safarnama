// The app opens from the phone's own storage. A newer version is fetched meanwhile, and takes over at the next opening,
// or when the person comes back after a while: an app on the home screen can stay open for days.
import { route } from './screens.js';

const RESTING = ['', 'trips', 'discover']; // screens where nothing is lost by loading again

export function stayFresh() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then((r) => {
    let left = Date.now();
    const look = () => r.update().catch(() => {});
    const renew = () => {
      if (!r.waiting || !navigator.serviceWorker.controller || !RESTING.includes(route().name)) return false;
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      r.waiting.postMessage('take over'); return true;
    };
    if (!renew()) setTimeout(look, 3000); // the map comes first
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) left = Date.now(); else if (Date.now() - left > 5 * 60e3 && !renew()) look();
    });
  }).catch(() => {});
}
