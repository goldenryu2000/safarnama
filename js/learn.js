// Well-known places around a point, from Wikipedia. Only called when the person
// asks, and only with a rounded position (about 1 km), never any journal text.
import { SERVICES } from './config.js';

const API = `${SERVICES.wikipedia}/w/api.php?format=json&formatversion=2&origin=*&action=query`;
const cache = new Map();

async function ask(params) {
  const r = await fetch(`${API}&${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(SERVICES.patience) });
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).query?.pages ?? [];
}

export function nearby(lat, lng) {
  const at = `${lat.toFixed(2)}|${lng.toFixed(2)}`;
  if (!cache.has(at)) cache.set(at, find(at).catch((e) => { cache.delete(at); throw e; }));
  return cache.get(at);
}

async function find(at) {
  const around = await ask({ generator: 'geosearch', ggscoord: at, ggsradius: 10000, ggslimit: 50, prop: 'info' });
  // Article length is a fair stand-in for how notable a place is.
  const top = around.filter((p) => !/^(List of|Geography of|History of)|constituency|railway station|metro station/i.test(p.title))
    .sort((a, b) => b.length - a.length).slice(0, 5);
  if (!top.length) return [];
  const full = await ask({ pageids: top.map((p) => p.pageid).join('|'), prop: 'extracts|pageimages', exintro: 1, explaintext: 1, exsentences: 2, exlimit: 20, pithumbsize: 240 });
  return top.map((t) => full.find((p) => p.pageid === t.pageid)).filter((p) => p?.extract)
    .map((p) => ({ id: p.pageid, title: p.title, text: p.extract.replace(/\s*\((?:[^()]|\([^()]*\))*\)/, '').replace(/\s*\((?:[^()]|\([^()]*\))*\)/, ''), image: p.thumbnail?.source, url: `${SERVICES.wikipedia}/?curid=${p.pageid}` }));
}
