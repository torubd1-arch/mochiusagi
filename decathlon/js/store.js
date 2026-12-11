// localStorage の 読み書き（キーは「decathlon.<こうもく>」）
import { emptyRecords, sanitizeRecords, mergeLegacy } from './logic.js';

const KEY_RECORDS = 'decathlon.records';
const KEY_SETTINGS = 'decathlon.settings';
const KEY_NAMES = 'decathlon.names';
const KEY_MATCH = 'decathlon.match';
/** まえの はん（v1）の ランキング。さいしょに 1かいだけ ひきつぐ（けさない） */
const KEY_LEGACY = 'decathlon_ranking_v2';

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

export function loadRecords() {
  const r = read(KEY_RECORDS);
  if (r) return sanitizeRecords(r);
  const legacy = read(KEY_LEGACY);
  const rec = mergeLegacy(emptyRecords(), legacy);
  if (rec.ranking.length) write(KEY_RECORDS, rec);
  return rec;
}
export const saveRecords = (r) => write(KEY_RECORDS, r);

export function loadSettings() {
  const s = read(KEY_SETTINGS) ?? {};
  return {
    muted: !!s.muted,
    robot: s.robot !== false,
    level: ['easy', 'normal', 'hard'].includes(s.level) ? s.level : 'normal',
  };
}
export const saveSettings = (s) => write(KEY_SETTINGS, s);

/** まえに 入れた 名前（つぎも おなじ 名前で あそべるように） */
export function loadNames() {
  const n = read(KEY_NAMES);
  return Array.isArray(n) ? n.filter((x) => typeof x === 'string').slice(0, 4) : [];
}
export const saveNames = (names) => write(KEY_NAMES, names);

/** とちゅうの しあい（アプリを とじても つづきから あそべるように） */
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
