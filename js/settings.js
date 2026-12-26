// The look of the app, and keeping the journal safe.
import { html } from '../vendor/preact-htm.mjs';
import { THEMES } from './themes.js';
import { Icon } from './ui.js';
import { niceDate } from './util.js';

const GROUPS = [['Bold', (t) => !t.night && t.pageInk === '#ffffff'], ['Light', (t) => !t.night && t.pageInk !== '#ffffff'], ['Night', (t) => t.night]];
export const lastCopy = () => { try { return localStorage.getItem('safarnama.copied') ?? ''; } catch { return ''; } };

export function Settings({ look, setLook, busy, some, onExample, onBack, onCopy, onRestore }) {
  return html`<div class="sheet view settings"><header class="head"><button class="round" aria-label="Back" onClick=${onBack}><${Icon} n="back" /></button><h1>Settings</h1></header>
    <h2>Colours</h2>
    <label class="tick"><input id="places" type="checkbox" checked=${look.places} onChange=${(e) => setLook({ ...look, places: e.target.checked })} /><span><b>Use each place’s own colours</b>Stories and trips take on the colours of where they happened.</span></label>
    ${GROUPS.map(([name, test]) => html`<h3>${name}</h3><div class="themes">${Object.entries(THEMES).filter(([, t]) => test(t)).map(([k, t]) => html`<button key=${k} aria-pressed=${look.theme === k} title=${t.src.join(', ')} onClick=${() => setLook({ ...look, theme: k })}>
      <span>${['page', 'sea', 'lit', 'act', 'ink'].map((c) => html`<i style=${`background:${t[c]}`}></i>`)}</span>${t.name}</button>`)}</div>`)}
    <h2>Keep your journal safe</h2>
    <p>Your journal is kept only on this device. ${lastCopy() ? `You last saved a copy on ${niceDate(lastCopy())}.` : 'You haven’t saved a copy yet.'}</p>
    <div class="row">${some && html`<button class="main" disabled=${busy} onClick=${onCopy}><${Icon} n="copy" />Save a copy</button>`}
      <label class="soft button"><${Icon} n="open" />Open a saved copy<input id="restore" type="file" accept=".zip,application/zip" disabled=${busy} onChange=${(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onRestore(f); }} /></label></div>
    <h2>New here?</h2><button class="soft wide" onClick=${onExample}><${Icon} n="trips" />Open the example trip</button>
  </div>`;
}
