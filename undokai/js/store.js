// localStorage の 読み書き（キーは「undokai.<こうもく>」）
import { emptyRecords, sanitizeRecords, sanitizeLegacy } from './logic.js';

const KEY_RECORDS = 'undokai.records';
const KEY_SETTINGS = 'undokai.settings';
const KEY_NAMES = 'undokai.names';
/** まえの はん（v1）の ランキング。よむだけで けさない */
const KEY_LEGACY = 'undokai_ranking_v1';

function read(key) {
  try {
    const t = localStorage.getItem(key);
    return t == null ? null : JSON.parse(t);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadRecords = () => sanitizeRecords(read(KEY_RECORDS) ?? emptyRecords());
export const saveRecords = (r) => write(KEY_RECORDS, r);

export const loadLegacy = () => sanitizeLegacy(read(KEY_LEGACY));
export const saveLegacy = (list) => (list.length ? write(KEY_LEGACY, list) : (localStorage.removeItem(KEY_LEGACY), true));

export function loadSettings() {
  const s = read(KEY_SETTINGS);
  return { muted: !!(s && s.muted) };
}
export const saveSettings = (s) => write(KEY_SETTINGS, s);

/** まえに 入れた 名前（つぎも おなじ 名前で あそべるように） */
export function loadNames() {
  const n = read(KEY_NAMES);
  return Array.isArray(n) ? n.filter((x) => typeof x === 'string').slice(0, 4) : [];
}
export const saveNames = (names) => write(KEY_NAMES, names);

/** とちゅうの しあい（アプリを とじても つづきから あそべるように） */
const KEY_MATCH = 'undokai.match';
export function loadMatch(isValid) {
  const m = read(KEY_MATCH);
  try {
    return m && isValid(m) ? m : null;
  } catch {
    return null;
  }
}
export const saveMatch = (m) => write(KEY_MATCH, m);
export const clearMatch = () => localStorage.removeItem(KEY_MATCH);
