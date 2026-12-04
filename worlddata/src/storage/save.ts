// 端末内へのプレイデータ保存（LocalStorage）。バージョン番号付きで、エクスポート・インポートに対応。
import type { BattleKind, BattleState, CpuLevel, ModeId, PlayerIndex } from '../game/battle/types';
import type { QuizDifficulty, QuizState } from '../game/quiz/quiz';
import { getLang, t, type Lang } from '../i18n/lang';

export const SAVE_VERSION = 1;
const KEY = 'world-data-battle:save';

export type AnimationSetting = 'full' | 'standard' | 'fast' | 'off';

export interface CollectionEntry {
  first: string;
  seen: number;
  used: number;
  wins: number;
}

export interface BattleRecord {
  at: string;
  kind: BattleKind;
  cpuLevel?: CpuLevel;
  mode: ModeId;
  players: [string, string];
  wins: [number, number];
  winner: PlayerIndex | null;
  /** オンライン対戦での自分の席 */
  me?: PlayerIndex;
  /** オンライン対戦の終わり方（complete: 勝敗確定まで対戦／resign: 降参／disconnect: 通信切断による中断） */
  end?: 'complete' | 'resign' | 'disconnect';
}

export interface WLD { w: number; l: number; d: number }

export interface SaveData {
  version: number;
  settings: {
    sound: boolean;
    volume: number;
    animation: AnimationSetting;
    playerNames: [string, string];
  };
  quiz: { best: Record<QuizDifficulty, number>; plays: number; correct: number };
  battle: {
    played: number;
    pvp: number;
    cpu: Record<CpuLevel, WLD>;
    /** オンライン対戦の自分の成績 */
    online: WLD;
    history: BattleRecord[];
  };
  /** 記録済みのオンライン対戦（ルームID:対戦番号）。同じ対戦を二重に記録しないため */
  onlineRecorded: string[];
  collection: Record<string, CollectionEntry>;
  inProgress: { battle: BattleState | null; quiz: QuizState | null };
}

/** プレイヤー名の既定値（表示言語に合わせる） */
export function defaultPlayerNames(lang: Lang = getLang()): [string, string] {
  return lang === 'en' ? ['Player 1', 'Player 2'] : ['プレイヤー1', 'プレイヤー2'];
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: { sound: true, volume: 0.6, animation: 'full', playerNames: defaultPlayerNames() },
    quiz: { best: { intro: 0, standard: 0, master: 0 }, plays: 0, correct: 0 },
    battle: { played: 0, pvp: 0, cpu: { easy: { w: 0, l: 0, d: 0 }, normal: { w: 0, l: 0, d: 0 }, hard: { w: 0, l: 0, d: 0 } }, online: { w: 0, l: 0, d: 0 }, history: [] },
    onlineRecorded: [],
    collection: {},
    inProgress: { battle: null, quiz: null },
  };
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** 古い／不完全な保存データを現在の形式に合わせる（足りない項目は既定値で補う） */
export function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!isObj(raw)) return base;
  const v = typeof raw.version === 'number' ? raw.version : 0;
  if (v > SAVE_VERSION) throw new Error(t('新しいバージョンの保存データです。アプリを更新してください。', 'This save data is from a newer version. Please update the app.'));
  const merge = <T,>(def: T, val: unknown): T => {
    if (isObj(def) && isObj(val)) {
      const out: Record<string, unknown> = { ...(def as Record<string, unknown>) };
      for (const k of Object.keys(val)) {
        out[k] = k in out ? merge((def as Record<string, unknown>)[k], val[k]) : val[k];
      }
      return out as T;
    }
    if (val === undefined || (def !== null && val !== null && typeof def !== typeof val)) return def;
    return val as T;
  };
  const m = merge(base, raw);
  m.version = SAVE_VERSION;
  if (!Array.isArray(m.battle.history)) m.battle.history = [];
  if (!Array.isArray(m.onlineRecorded)) m.onlineRecorded = [];
  return m;
}

export function loadSave(storage: Storage | undefined = globalThis.localStorage): SaveData {
  try {
    const s = storage?.getItem(KEY);
    return s ? migrate(JSON.parse(s)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

export function writeSave(d: SaveData, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, JSON.stringify(d));
  } catch {
    /* 容量超過などは無視（ゲームは続行できる） */
  }
}

export function exportSave(d: SaveData): string {
  return JSON.stringify({ app: 'world-data-battle', exportedAt: new Date().toISOString(), ...d }, null, 2);
}

export function importSave(text: string): SaveData {
  const raw = JSON.parse(text);
  if (!isObj(raw) || (raw.app !== undefined && raw.app !== 'world-data-battle')) throw new Error(t('地球データバトルの保存データではありません', 'This is not World Data Battle save data'));
  const { app: _a, exportedAt: _e, ...rest } = raw;
  void _a; void _e;
  return migrate(rest);
}

// ---- 記録の更新（純粋関数）

const today = () => new Date().toISOString().slice(0, 10);

export function registerSeen(d: SaveData, isos: string[]): SaveData {
  const collection = { ...d.collection };
  for (const iso of isos) {
    const e = collection[iso] ?? { first: today(), seen: 0, used: 0, wins: 0 };
    collection[iso] = { ...e, seen: e.seen + 1 };
  }
  return { ...d, collection };
}

export function recordQuiz(d: SaveData, difficulty: QuizDifficulty, streak: number, answered: number): SaveData {
  const best = { ...d.quiz.best, [difficulty]: Math.max(d.quiz.best[difficulty] ?? 0, streak) };
  return { ...d, quiz: { best, plays: d.quiz.plays + 1, correct: d.quiz.correct + answered } };
}

export interface OnlineRecordOptions {
  /** 自分の席 */
  me: PlayerIndex;
  /** 二重記録防止のキー（ルームID:対戦番号） */
  key: string;
  end: 'complete' | 'resign' | 'disconnect';
}

export function recordBattle(d: SaveData, s: BattleState, wins: [number, number], winner: PlayerIndex | null, online?: OnlineRecordOptions): SaveData {
  if (online && d.onlineRecorded.includes(online.key)) return d;
  const rec: BattleRecord = {
    at: new Date().toISOString(), kind: s.kind, cpuLevel: s.cpuLevel, mode: s.mode,
    players: [s.players[0].name, s.players[1].name], wins, winner,
  };
  if (online) {
    rec.me = online.me;
    rec.end = online.end;
  }
  const cpu = { ...d.battle.cpu };
  if (s.kind === 'cpu' && s.cpuLevel) {
    const c = { ...cpu[s.cpuLevel] };
    if (winner === null) c.d++;
    else if (winner === 0) c.w++;
    else c.l++;
    cpu[s.cpuLevel] = c;
  }
  const collection = { ...d.collection };
  for (const r of s.results) {
    r.cards.forEach((iso, p) => {
      if (s.players[p].isCpu) return; // コレクションは人間のプレイヤーが使ったカードで集計
      if (online && p !== online.me) return; // オンライン対戦は自分のカードだけ
      const e = collection[iso] ?? { first: today(), seen: 0, used: 0, wins: 0 };
      collection[iso] = { ...e, used: e.used + 1, wins: e.wins + (r.winner === p ? 1 : 0) };
    });
    // 対戦した相手のカードも「出会った国」として登録
    r.cards.forEach((iso) => {
      if (!collection[iso]) collection[iso] = { first: today(), seen: 1, used: 0, wins: 0 };
    });
  }
  const onlineWld = { ...d.battle.online };
  if (online) {
    if (winner === null) onlineWld.d++;
    else if (winner === online.me) onlineWld.w++;
    else onlineWld.l++;
  }
  return {
    ...d,
    collection,
    onlineRecorded: online ? [online.key, ...d.onlineRecorded].slice(0, 100) : d.onlineRecorded,
    battle: {
      played: d.battle.played + 1,
      pvp: d.battle.pvp + (s.kind === 'pvp' ? 1 : 0),
      cpu,
      online: onlineWld,
      history: [rec, ...d.battle.history].slice(0, 50),
    },
  };
}
