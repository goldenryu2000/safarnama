// What phones offer to web pages. Each part does nothing where the browser doesn't have it.
import { useEffect, useRef, useState } from '../vendor/preact-htm.mjs';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FEEL = { tick: 10, lift: 16, arrive: 22, done: [18, 70, 30] };
/** A small touch of vibration (Android; iPhones don't let web pages do this). Only for things that move or land. */
export function buzz(kind) {
  if (!calm.matches && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(FEEL[kind]);
}

/** Keeps the screen on while `on`: nobody touches the phone while a replay plays. */
export function useAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock, over = false;
    const ask = async () => {
      if (document.hidden || (lock && !lock.released)) return;
      try { const l = await navigator.wakeLock.request('screen'); if (over) l.release(); else lock = l; } catch { /* low battery: the phone decides */ }
    };
    ask(); document.addEventListener('visibilitychange', ask); // the phone lets go whenever the app is left
    return () => { over = true; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); };
  }, [on]);
}

/** Android's back gesture closes what is open instead of leaving the page. */
export function useBack(open, close) {
  const now = useRef(); now.current = close;
  useEffect(() => {
    if (!open || !window.CloseWatcher) return;
    const w = new CloseWatcher(); w.onclose = () => now.current();
    return () => w.destroy();
  }, [open]);
}

// Putting the app on the home screen. Android asks through us; on an iPhone the person does it from the Share menu.
let offer = null; const waiting = new Set();
const tell = () => waiting.forEach((f) => f(how()));
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; tell(); });
addEventListener('appinstalled', () => { offer = null; tell(); });
const how = () => (offer ? 'ask' : navigator.standalone === false && navigator.maxTouchPoints > 0 ? 'iphone' : null);
/** 'ask', 'iphone', or null when it is installed already or can't be. */
export function useInstall() {
  const [way, setWay] = useState(how);
  useEffect(() => { waiting.add(setWay); setWay(how()); return () => waiting.delete(setWay); }, []);
  return way;
}
export async function install() { const o = offer; offer = null; await o?.prompt(); tell(); }

/** Photos sent here from the phone's gallery (sw.js keeps them until now). */
export async function takeShared() {
  if (!window.caches || !(await caches.has('shared'))) return [];
  const box = await caches.open('shared'), files = [];
  for (const k of await box.keys()) { const r = await box.match(k), b = await r.blob(); files.push(new File([b], decodeURIComponent(r.headers.get('x-name') ?? 'photo.jpg'), { type: b.type })); }
  await caches.delete('shared');
  return files;
}
