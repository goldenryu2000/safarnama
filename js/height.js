// Height above the sea, read from the same free relief tiles the map uses.
const Z = 12, SIZE = 512;
const KEY = 'safarnama.heights', seen = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
export async function heightAt(lat, lng) {
  const spot = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  if (Number.isFinite(seen[spot])) return seen[spot]; // looked up once, then it works offline
  const h = seen[spot] = await lookUp(lat, lng);
  try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* storage full */ }
  return h;
}

async function lookUp(lat, lng) {
  const n = 2 ** Z, x = ((lng + 180) / 360) * n, r = (lat * Math.PI) / 180, y = ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n;
  const res = await fetch(`https://tiles.mapterhorn.com/${Z}/${Math.floor(x)}/${Math.floor(y)}.webp`, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(res.status);
  const img = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(1, 1).getContext('2d'), at = (v) => Math.min(SIZE - 1, Math.floor((v % 1) * SIZE));
  c.drawImage(img, -at(x), -at(y));
  const [R, G, B] = c.getImageData(0, 0, 1, 1).data;
  return Math.max(0, Math.round(R * 256 + G + B / 256 - 32768));
}
