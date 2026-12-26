// Handing a file to the person: the phone's share menu where there is one, otherwise Downloads.
import { APP } from './config.js';
import { touch } from './media.js';
import { download } from './util.js';

/** A title as a file name that every computer accepts. */
export const fileName = (title, end) => `${title.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 60) || APP.file}.${end}`;
export const canSend = (file = new File(['x'], 'x.jpg', { type: 'image/jpeg' })) => touch.matches && !!navigator.canShare?.({ files: [file] });

/** 'shared', 'cancelled' or 'saved'. */
export async function send(file, title) {
  if (canSend(file)) {
    try { await navigator.share({ files: [file], title }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  download(file, file.name);
  return 'saved';
}
