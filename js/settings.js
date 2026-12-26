// The look of the app, and keeping the journal safe.
import { install, useInstall } from './device.js';
import { html } from '../vendor/preact-htm.mjs';
import { THEMES } from './themes.js';
import { Icon } from './ui.js';
import { niceDate } from './util.js';

export const lastCopy = () => { try { return localStorage.getItem('safarnama.copied') ?? ''; } catch { return ''; } };

/** How to put Safarnama on the home screen, where that is possible. */
export function Install({ some, onLater }) {
  const way = useInstall(); if (!way) return null;
  return html`<div class="tips install"><h3>Keep Safarnama on your home screen</h3>
    ${way === 'ask' ? html`<p>It opens like any other app, full screen and without internet.</p>`
      : html`<p>Tap Share in your browser, then “Add to Home Screen”. Safari may clear the journals of websites you haven’t opened for a while; apps on the Home Screen are spared.</p>
        ${some && html`<p>The app starts with an empty journal. Save a copy here first, then open it from Settings in the app.</p>`}`}
    ${(way === 'ask' || onLater) && html`<div class="row">${way === 'ask' && html`<button class="main" onClick=${install}><${Icon} n="plus" />Add it</button>`}${onLater && html`<button class="soft" onClick=${onLater}>${way === 'ask' ? 'Not now' : 'Got it'}</button>`}</div>`}</div>`;
}

export function Settings({ look, setLook, onColours, busy, some, onExample, onBack, onCopy, onRestore }) {
  return html`<div class="sheet view settings"><header class="head"><button class="round" aria-label="Back" onClick=${onBack}><${Icon} n="back" /></button><h1>Settings</h1></header>
    <h2>Colours</h2>
    <label class="tick"><input id="places" type="checkbox" switch checked=${look.places} onChange=${(e) => setLook({ ...look, places: e.target.checked })} /><span><b>Use each place’s own colours</b>Stories and trips take on the colours of where they happened.</span></label>
    <button class="soft wide" onClick=${onColours}><i class="dot"></i>${THEMES[look.theme].name}. Change colours</button>
    <h2>Keep your journal safe</h2>
    <p>Your journal is kept only on this device. ${lastCopy() ? `You last saved a copy on ${niceDate(lastCopy())}.` : 'You haven’t saved a copy yet.'}</p>
    <div class="row">${some && html`<button class="main" disabled=${busy} onClick=${onCopy}><${Icon} n="copy" />Save a copy</button>`}
      <label class="soft button"><${Icon} n="open" />Open a saved copy<input id="restore" type="file" accept=".zip,application/zip" disabled=${busy} onChange=${(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onRestore(f); }} /></label></div>
    <${Install} some=${some} />
    <h2>New here?</h2><button class="soft wide" onClick=${onExample}><${Icon} n="trips" />Open the example trip</button>
  </div>`;
}
