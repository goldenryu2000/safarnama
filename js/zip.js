// A tiny ZIP reader/writer (no compression: photos are already compressed), so a
// saved copy is an ordinary folder of pictures anyone can open.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc(bytes) {
  let c = ~0;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** files: [{name, blob}] */
export async function makeZip(files) {
  const body = [], index = [];
  let at = 0;
  for (const { name, blob } of files) {
    const n = new TextEncoder().encode(name), sum = crc(new Uint8Array(await blob.arrayBuffer()));
    const head = (central) => {
      const h = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0;
      h.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
      if (central) h.setUint16(4, 20, true);
      h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x800, true);
      h.setUint16(12 + o, 0x21, true); // 1 Jan 1980
      h.setUint32(14 + o, sum, true); h.setUint32(18 + o, blob.size, true); h.setUint32(22 + o, blob.size, true);
      h.setUint16(26 + o, n.length, true);
      if (central) h.setUint32(42, at, true);
      return h;
    };
    index.push(head(true), n);
    body.push(head(false), n, blob);
    at += 30 + n.length + blob.size;
  }
  const size = index.reduce((s, x) => s + x.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...body, ...index, end], { type: 'application/zip' });
}

/** Returns Map(name -> Blob). Throws when the file is not one of our copies. */
export async function readZip(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 22)).arrayBuffer());
  if (tail.byteLength < 22 || tail.getUint32(0, true) !== 0x06054b50) throw new Error('not a zip');
  const start = tail.getUint32(16, true);
  const dir = await file.slice(start, start + tail.getUint32(12, true)).arrayBuffer(), v = new DataView(dir);
  const out = new Map();
  for (let p = 0; p < v.byteLength;) {
    if (v.getUint32(p, true) !== 0x02014b50 || v.getUint16(p + 10, true) !== 0) throw new Error('unsupported zip');
    const size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const local = new DataView(await file.slice(at, at + 30).arrayBuffer());
    const from = at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    out.set(new TextDecoder().decode(new Uint8Array(dir, p + 46, n)), file.slice(from, from + size));
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
