// The card for a place tapped on the map.
import { html } from '../vendor/preact-htm.mjs';
import { Credit, Learn, Picture } from './discover.js';
import { PICTURES } from './pictures.js';
import { Icon, Round } from './ui.js';

/** `wished`: it is on the person's list. `card` gives the map the element, so that it can keep the place in sight. */
export const Spot = ({ spot, card, wished, onWish, onBegin, onState, onClose }) => html`<aside class="spot" ref=${card}><${Round} icon="close" label="Close" onClick=${onClose} />
  <div class="about" key=${`${spot.lat} ${spot.lng}`}>
    ${PICTURES[spot.name] && html`<div class="spotpic"><${Picture} name=${spot.name} state=${spot.state} /></div>`}
    <h2>${spot.name}</h2>${spot.state !== spot.name && html`<p>${spot.state}</p>`}
    <button class="main wide" onClick=${onBegin}><${Icon} n="plus" />Begin a safarnama here</button>
    <button class="soft wide wishbtn" aria-pressed=${wished} onClick=${onWish}><${Icon} n="heart" />${wished ? 'On your list' : 'Want to go'}</button>
    <${Learn} name=${spot.name} state=${spot.state} lat=${spot.lat} lng=${spot.lng} onState=${onState} /><${Credit} name=${spot.name} /></div></aside>`;
