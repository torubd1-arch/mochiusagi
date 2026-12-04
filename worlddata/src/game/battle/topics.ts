// お題（7ラウンド分）の生成と成立性チェック
import type { DataSet } from '../../data/dataset';
import type { StatDef } from '../../data/types';
import { Rng } from '../rng';
import { MIN_POOL, ROUNDS, type ModeId, type Topic } from './types';
import { t } from '../../i18n/lang';

type Group = 'A' | 'B' | 'C' | 'D';

export interface ModeDef {
  id: ModeId;
  ja: string;
  desc: string;
  /** 各ラウンドの分野（null はどの分野でもよい） */
  slots: (Group | null)[];
  filter: (s: StatDef, data: DataSet) => boolean;
  weight: (s: StatDef) => number;
  reverseCount: number;
}

const ANY7: null[] = Array(ROUNDS).fill(null);

export const MODES: ModeDef[] = [
  {
    id: 'standard', get ja() { return t('スタンダード', 'Standard'); }, get desc() { return t('全分野からバランスよく出題', 'A balanced mix from every field'); },
    slots: ['A', 'A', 'B', 'B', 'C', 'D', 'D'], filter: () => true,
    weight: (s) => ({ 1: 3, 2: 3, 3: 1 })[s.d], reverseCount: 2,
  },
  {
    id: 'intro', get ja() { return t('入門', 'Beginner'); }, get desc() { return t('人口・面積・経済など基本中心', 'Mostly basics like population, area and economy'); },
    slots: ['A', 'A', 'A', 'B', 'C', 'D', 'D'], filter: (s) => s.d <= 2,
    weight: (s) => (s.d === 1 ? 6 : 1), reverseCount: 2,
  },
  {
    id: 'maniac', get ja() { return t('マニアック', 'Geeky'); }, get desc() { return t('知名度の低い統計中心', 'Mostly lesser-known statistics'); },
    slots: ANY7, filter: (s) => s.d >= 2,
    weight: (s) => (s.d === 3 ? 4 : 1), reverseCount: 2,
  },
  {
    id: 'agri', get ja() { return t('農業王決定戦', 'Farming Kings'); }, get desc() { return t('農業・畜産・水産限定', 'Agriculture, livestock & fishery only'); },
    slots: ANY7, filter: (s, d) => d.groupOf(s.id) === 'B', weight: () => 1, reverseCount: 2,
  },
  {
    id: 'resource', get ja() { return t('資源王決定戦', 'Resource Kings'); }, get desc() { return t('鉱物・エネルギー限定', 'Minerals & energy only'); },
    slots: ANY7, filter: (s, d) => d.groupOf(s.id) === 'C', weight: () => 1, reverseCount: 2,
  },
  {
    id: 'economy', get ja() { return t('経済王決定戦', 'Economy Kings'); }, get desc() { return t('経済・産業・成長性限定', 'Economy, industry & growth only'); },
    slots: ANY7, filter: (s) => s.cat === 'economy' || s.cat === 'growth', weight: () => 1, reverseCount: 2,
  },
  {
    id: 'random', get ja() { return t('完全ランダム', 'Totally Random'); }, get desc() { return t('対戦に使える全統計からランダム', 'Random from every battle statistic'); },
    slots: ANY7, filter: () => true, weight: () => 1, reverseCount: 2,
  },
];

export function modeDef(id: ModeId): ModeDef {
  const m = MODES.find((x) => x.id === id);
  if (!m) throw new Error(`unknown mode ${id}`);
  return m;
}

/** 似すぎたお題を同じ対戦に入れないためのグループ */
const SIMILAR: string[][] = [
  ['exports', 'imports', 'trade_pct'],
  ['elec_gen', 'elec_cons'],
  ['birth_rate', 'fertility', 'age014_pct', 'pop_growth'],
  ['death_rate', 'age65_pct'],
  ['cattle', 'beef', 'milk'],
  ['pigs', 'pork'],
  ['chickens', 'chicken_meat', 'eggs'],
  ['sheep', 'mutton'],
  ['gdp', 'manufacturing'],
  ['gdp_growth', 'gdp_pc_growth'],
  ['tourist_arrivals', 'tourism_receipts'],
  ['departures', 'tourism_expend'],
  ['forest_area', 'forest_pct'],
  ['cereal_prod', 'maize'],
  ['oil_cons', 'co2'],
];
const SIM_INDEX = new Map<string, number>();
SIMILAR.forEach((g, i) => g.forEach((id) => SIM_INDEX.set(id, i)));

export function battleStats(data: DataSet, mode: ModeId): StatDef[] {
  const m = modeDef(mode);
  return data.stats.filter((s) => s.battle && m.filter(s, data));
}

/** 全お題でデータがある国（同値でも比較は可能。欠損国は除外） */
export function viablePool(data: DataSet, statIds: string[]): string[] {
  return data.countries
    .map((c) => c.iso3)
    .filter((iso) => statIds.every((id) => data.value(id, iso) !== undefined));
}

export interface TopicResult {
  topics: Topic[];
  pool: string[];
  attempts: number;
  fallback: boolean;
}

function tryGenerate(data: DataSet, m: ModeDef, cands: StatDef[], rng: Rng): Topic[] | null {
  const chosen: StatDef[] = [];
  const usedSim = new Set<number>();
  const catCount = new Map<string, number>();
  for (const slot of m.slots) {
    const options = cands.filter((s) => {
      if (chosen.includes(s)) return false;
      if (slot && data.groupOf(s.id) !== slot) return false;
      const sim = SIM_INDEX.get(s.id);
      if (sim !== undefined && usedSim.has(sim)) return false;
      if ((catCount.get(s.cat) ?? 0) >= 2) return false;
      return true;
    });
    if (options.length === 0) return null;
    const s = rng.weighted(options, m.weight);
    chosen.push(s);
    const sim = SIM_INDEX.get(s.id);
    if (sim !== undefined) usedSim.add(sim);
    catCount.set(s.cat, (catCount.get(s.cat) ?? 0) + 1);
  }
  const order = rng.shuffle(chosen);
  const revIdx = rng.shuffle(order.map((s, i) => (s.rev ? i : -1)).filter((i) => i >= 0)).slice(0, m.reverseCount);
  return order.map((s, i) => ({ statId: s.id, reverse: revIdx.includes(i) }));
}

/** 対戦モードが成立するか（お題候補が7種類以上あるか） */
export function isModeAvailable(data: DataSet, mode: ModeId): { ok: boolean; reason?: string } {
  const c = battleStats(data, mode);
  if (c.length < ROUNDS) return { ok: false, reason: t(`対戦に使える統計が不足（${c.length}種類）`, `Not enough battle statistics (${c.length})`) };
  return { ok: true };
}

const MAX_ATTEMPTS = 60;

/**
 * お題を生成する。全お題でデータのある国が20か国以上あることを確認し、
 * 満たさなければ再選出する。上限回数を超えたら安定したお題の組み合わせに切り替える（無限ループしない）。
 */
export function generateTopics(data: DataSet, mode: ModeId, rng: Rng, needPool = MIN_POOL * 1.5): TopicResult {
  const m = modeDef(mode);
  const cands = battleStats(data, mode);
  let best: { topics: Topic[]; pool: string[] } | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const topics = tryGenerate(data, m, cands, rng);
    if (!topics) continue;
    const pool = viablePool(data, topics.map((t) => t.statId));
    if (pool.length >= needPool) return { topics, pool, attempts: attempt, fallback: false };
    if (pool.length >= MIN_POOL && (!best || pool.length > best.pool.length)) best = { topics, pool };
  }
  if (best) return { ...best, attempts: MAX_ATTEMPTS, fallback: false };
  // フォールバック：データの網羅性が高い順に7つ（別のお題へ切り替え）
  const sorted = data.stats.filter((s) => s.battle).sort((a, b) => b.n - a.n);
  const picked: StatDef[] = [];
  const usedSim = new Set<number>();
  for (const s of sorted) {
    const sim = SIM_INDEX.get(s.id);
    if (sim !== undefined && usedSim.has(sim)) continue;
    picked.push(s);
    if (sim !== undefined) usedSim.add(sim);
    if (picked.length === ROUNDS) break;
  }
  if (picked.length < ROUNDS) throw new Error('お題を成立させられるデータがありません');
  const topics = rng.shuffle(picked).map((s) => ({ statId: s.id, reverse: false }));
  const pool = viablePool(data, topics.map((t) => t.statId));
  if (pool.length < MIN_POOL) throw new Error('お題を成立させられるデータがありません');
  return { topics, pool, attempts: MAX_ATTEMPTS, fallback: true };
}
