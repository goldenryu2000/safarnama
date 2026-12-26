// Putting stops in order: drag one by its handle, or tap it for buttons that do the same.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.mjs';
import { buzz } from './device.js';
import { Icon } from './ui.js';

const moved = (list, from, to) => { const l = [...list]; l.splice(to, 0, ...l.splice(from, 1)); return l; };

/** items: [{key, name, note, pic, tag}]. `more(key)` adds buttons to a tapped stop. Calls onChange with every key, in the new order. */
export function Arrange({ items, onChange, more }) {
  const [keys, setKeys] = useState(() => items.map((x) => x.key)), [drag, setDrag] = useState(null), [picked, setPicked] = useState(null);
  const list = useRef(), now = useRef(null), said = useRef('');
  const given = items.map((x) => x.key).join();
  useEffect(() => { setKeys(items.map((x) => x.key)); }, [given]);
  useEffect(() => () => cancelAnimationFrame(now.current?.frame), []);
  const by = new Map(items.map((x) => [x.key, x])), rows = keys.filter((k) => by.has(k));
  const put = (from, to) => {
    if (to < 0 || to >= rows.length || to === from) return;
    const next = moved(rows, from, to);
    said.current = `${by.get(rows[from]).name} is now stop ${to + 1} of ${rows.length}`;
    setKeys(next); onChange(next);
  };
  const follow = () => { // where the finger is, counting what the page has scrolled meanwhile
    const d = now.current, dy = d.y - d.y0 + d.panel.scrollTop - d.scroll0, to = Math.max(0, Math.min(rows.length - 1, d.from + Math.round(dy / d.step)));
    if (to !== d.to) { d.to = to; buzz('tick'); }
    if (Math.abs(dy) > 4) { if (!d.dragged) buzz('lift'); d.dragged = true; }
    if (d.dragged) setDrag({ from: d.from, to, dy, step: d.step });
  };
  const edge = () => { // near the top or bottom, the page scrolls along
    const d = now.current; if (!d) return;
    const r = d.panel.getBoundingClientRect(), up = r.top + 70 - d.y, down = d.y - (r.bottom - 90), by_ = up > 0 ? -up / 7 : down > 0 ? down / 7 : 0;
    if (by_ && d.dragged) { d.panel.scrollTop += by_; follow(); }
    d.frame = requestAnimationFrame(edge);
  };
  const grab = (e, i) => {
    if (e.button) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    const panel = e.currentTarget.closest('.panel'), li = list.current.children, step = li.length > 1 ? li[1].offsetTop - li[0].offsetTop : 60;
    setPicked(null);
    now.current = { from: i, to: i, y: e.clientY, y0: e.clientY, scroll0: panel.scrollTop, panel, step: picked === null ? step : li[0].firstElementChild.offsetHeight + 6 };
    edge();
  };
  const pull = (e) => { if (now.current) { now.current.y = e.clientY; follow(); } };
  const drop = (e) => {
    const d = now.current; if (!d) return;
    cancelAnimationFrame(d.frame); now.current = null; setDrag(null);
    if (e.type === 'pointercancel') return;
    if (d.dragged) put(d.from, d.to); else setPicked(rows[d.from]);
  };
  const shift = (i) => !drag ? '' : i === drag.from ? `transform:translateY(${drag.dy}px)`
    : i > drag.from && i <= drag.to ? `transform:translateY(${-drag.step}px)` : i < drag.from && i >= drag.to ? `transform:translateY(${drag.step}px)` : '';
  return html`<ol class=${`arrange ${drag ? 'dragging' : ''}`} ref=${list}>${rows.map((k, i) => {
    const x = by.get(k), open = picked === k;
    return html`<li key=${k} class=${drag?.from === i ? 'held' : ''} style=${shift(i)}><div>
        <button class="who" aria-expanded=${open} onClick=${() => setPicked(open ? null : k)}><b class="nth">${i + 1}</b>${x.pic}<span><b>${x.name}</b><span>${x.tag && html`<em>${x.tag}</em>`}${x.note}</span></span></button>
        <button class="grip" aria-label=${`Move ${x.name}, stop ${i + 1} of ${rows.length}. Drag, or use the arrow keys`} onPointerDown=${(e) => grab(e, i)} onPointerMove=${pull} onPointerUp=${drop} onPointerCancel=${drop}
          onKeyDown=${(e) => { const by_ = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (by_) { e.preventDefault(); put(i, i + by_); } }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" /></svg></button></div>
      ${open && html`<div class="row"><button class="soft" disabled=${i === 0} onClick=${() => put(i, i - 1)}>Earlier</button><button class="soft" disabled=${i === rows.length - 1} onClick=${() => put(i, i + 1)}>Later</button>${more?.(k)}</div>`}</li>`;
  })}</ol><p class="sr" role="status">${said.current}</p>`;
}
