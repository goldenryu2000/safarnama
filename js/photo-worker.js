// Shrinks photos away from the screen's own thread, so that the app never freezes meanwhile.
import { shrink } from './photos.js';
onmessage = async ({ data: { n, file } }) => {
  try { postMessage({ n, photo: await shrink(file) }); } catch (e) { postMessage({ n, error: String(e) }); }
};
