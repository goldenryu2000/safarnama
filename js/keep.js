// Small things kept beside the journal (localStorage). The journal itself is in store.js.
import { APP } from './config.js';

const key = (name) => `${APP.file}.${name}`;
/** Words: names in use are copied, later (days) and homely. */
export const readText = (name) => { try { return localStorage.getItem(key(name)) ?? ''; } catch { return ''; } };
export const writeText = (name, value) => { try { localStorage.setItem(key(name), value); } catch { /* storage full or blocked */ } };
/** Anything else: look, wishes, draft and heights. */
export const read = (name, fallback) => { try { return JSON.parse(localStorage.getItem(key(name))) ?? fallback; } catch { return fallback; } };
export const write = (name, value) => writeText(name, JSON.stringify(value));
export const drop = (name) => { try { localStorage.removeItem(key(name)); } catch { /* blocked */ } };
