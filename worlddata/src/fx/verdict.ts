import { t } from '../i18n/lang';
// 演出用の判定（純粋関数）。勝敗そのものは game/battle が決め、ここでは見せ方の種類だけを決める。
// 演出の有無や判定結果によって勝敗が変わることはない。

/** 演出の閾値。調整はここだけで行う */
export const FX_THRESHOLDS = {
  /** 圧勝：正の値同士で、大きい方が小さい方の何倍以上か */
  overwhelmRatio: 5,
  /** 僅差：相対差（大きい方に対する割合）がこれ以下 */
  closeRelDiff: 0.05,
  /** 大金星：敗者の人口が勝者の何倍以上か */
  giantPopRatio: 10,
  /** 連勝の演出段階（連勝数の下限） */
  streakTiers: [3, 5, 7] as const,
  /** MATCH POINT：先行者の勝利数の下限と、リード数の下限 */
  matchPointWins: 3,
  matchPointLead: 2,
};

/** 規模そのものを表す統計（大きい国が有利になりやすいので大金星の対象外） */
export const SIZE_STATS = new Set([
  'population', 'area', 'gdp', 'exports', 'imports', 'manufacturing', 'agri_value',
  'tourist_arrivals', 'tourism_receipts', 'air_passengers', 'forest_area', 'arable_land', 'freshwater',
  'cereal_prod', 'oil_prod', 'elec_gen', 'elec_cons', 'cattle', 'chickens',
]);

export type RoundTag = 'draw' | 'worldNo1' | 'giant' | 'overwhelm' | 'close';

export interface RoundFacts {
  statId: string;
  reverse: boolean;
  cards: [string, string];
  values: [number, number];
  /** null は引き分け */
  winner: 0 | 1 | null;
}

export interface Lookup {
  value(statId: string, iso: string): number | undefined;
  /** 収録国すべて（世界1位の判定用） */
  allIsos: string[];
}

/** 勝者の値が「収録国中の1位」か（逆転ルールは最小値が1位） */
export function isWorldNo1(f: RoundFacts, look: Lookup): boolean {
  if (f.winner === null) return false;
  const iso = f.cards[f.winner];
  const mine = f.values[f.winner];
  for (const other of look.allIsos) {
    if (other === iso) continue;
    const v = look.value(f.statId, other);
    if (v === undefined) continue;
    if (f.reverse ? v < mine : v > mine) return false;
  }
  return true;
}

/** 勝者の値が敗者の何倍か（比率比較に適さない場合は null） */
function ratio(f: RoundFacts): number | null {
  if (f.winner === null) return null;
  const win = f.values[f.winner];
  const lose = f.values[1 - f.winner];
  if (win <= 0 || lose <= 0) return null; // 負数・ゼロは比率で判定しない
  return f.reverse ? lose / win : win / lose;
}

export function isOverwhelm(f: RoundFacts): boolean {
  const r = ratio(f);
  return r !== null && r >= FX_THRESHOLDS.overwhelmRatio;
}

export function isClose(f: RoundFacts): boolean {
  if (f.winner === null) return false;
  const [a, b] = f.values;
  if (a <= 0 || b <= 0) return false;
  return Math.abs(a - b) / Math.max(a, b) <= FX_THRESHOLDS.closeRelDiff;
}

/** 大金星：通常のお題（多い方が勝ち）で、規模の大きい国（人口10倍以上）に小さい国が勝った場合 */
export function isGiantKilling(f: RoundFacts, look: Lookup): boolean {
  if (f.winner === null || f.reverse || SIZE_STATS.has(f.statId)) return false;
  const winIso = f.cards[f.winner];
  const loseIso = f.cards[1 - f.winner];
  const pw = look.value('population', winIso);
  const pl = look.value('population', loseIso);
  if (pw === undefined || pl === undefined || pw <= 0) return false;
  return pl >= pw * FX_THRESHOLDS.giantPopRatio;
}

/** ラウンドの演出タグ（優先順位つき：先頭が最も重要） */
export function roundTags(f: RoundFacts, look: Lookup): RoundTag[] {
  if (f.winner === null) return ['draw'];
  const tags: RoundTag[] = [];
  if (isGiantKilling(f, look)) tags.push('giant');
  if (isWorldNo1(f, look)) tags.push('worldNo1');
  if (isOverwhelm(f)) tags.push('overwhelm');
  if (isClose(f)) tags.push('close');
  return tags;
}

export interface Outcome {
  winner: 0 | 1 | null;
  wins: [number, number];
}

/** 直近の連勝数（最後のラウンドを含む、同じ勝者が続いた回数） */
export function currentStreak(results: { winner: 0 | 1 | null }[]): { player: 0 | 1 | null; count: number } {
  const last = results[results.length - 1];
  if (!last || last.winner === null) return { player: null, count: 0 };
  let count = 0;
  for (let i = results.length - 1; i >= 0 && results[i].winner === last.winner; i--) count++;
  return { player: last.winner, count };
}

/** 連勝の段階（3・5・7）。該当しなければ 0 */
export function streakTier(count: number): number {
  let tier = 0;
  for (const t of FX_THRESHOLDS.streakTiers) if (count >= t) tier = t;
  return tier;
}

/** 逆転：このラウンドの後で勝ち越しの側が、直前まで勝ち越していた側と入れ替わった（同点は挟んでもよい） */
export function isOverturnAt(results: { winner: 0 | 1 | null }[], index: number): boolean {
  if (index < 0 || index >= results.length) return false;
  let w = 0;
  let l = 0;
  let lastLeader: 0 | 1 | null = null; // 直前までで最後に勝ち越していた側
  for (let i = 0; i <= index; i++) {
    if (i === index) {
      // このラウンドを含めた後の勝ち越し側と比べる
      const after = results[i].winner === 0 ? w + 1 : w;
      const afterL = results[i].winner === 1 ? l + 1 : l;
      const leader = after === afterL ? null : after > afterL ? 0 : 1;
      return lastLeader !== null && leader !== null && leader !== lastLeader;
    }
    if (results[i].winner === 0) w++;
    else if (results[i].winner === 1) l++;
    if (w !== l) lastLeader = w > l ? 0 : 1;
  }
  return false;
}

/** 対戦全体の逆転勝ち：途中で勝者が負けていて、最終的に勝者が勝ち越した */
export function isComebackVictory(results: { winner: 0 | 1 | null }[], winner: 0 | 1 | null): boolean {
  if (winner === null) return false;
  let w = 0;
  let l = 0;
  let trailed = false;
  for (let i = 0; i < results.length; i++) {
    const r = results[i].winner;
    if (r === 0) w++;
    else if (r === 1) l++;
    const leaderIsOther = winner === 0 ? l > w : w > l;
    if (i < results.length - 1 && leaderIsOther) trailed = true;
  }
  return trailed;
}

/** MATCH POINT：先行者が勝利数の下限に達し、リードも十分な場合（勝敗が決まりつつある局面） */
export function isMatchPoint(wins: [number, number]): boolean {
  const lead = Math.abs(wins[0] - wins[1]);
  return Math.max(wins[0], wins[1]) >= FX_THRESHOLDS.matchPointWins && lead >= FX_THRESHOLDS.matchPointLead;
}

export type FinalKind = 'draw' | 'perfect' | 'comeback' | 'victory';

/** 最終勝利の種類：全勝（PERFECT WIN）＞逆転勝ち＞通常勝利 */
export function finalKind(results: { winner: 0 | 1 | null }[], winner: 0 | 1 | null, wins: [number, number], total: number): FinalKind {
  if (winner === null) return 'draw';
  if (wins[winner] === total && wins[1 - winner] === 0) return 'perfect';
  if (isComebackVictory(results, winner)) return 'comeback';
  return 'victory';
}

/** 1ラウンドでメインに見せる演出（優先順位順。残りの条件はタグとして小さく補足する） */
export type MainFx = 'draw' | 'giant' | 'worldNo1' | 'comeback' | 'overwhelm' | 'close' | 'win';

export function mainFx(tags: RoundTag[], comeback: boolean): MainFx {
  if (tags.includes('draw')) return 'draw';
  if (tags.includes('giant')) return 'giant';
  if (tags.includes('worldNo1')) return 'worldNo1';
  if (comeback) return 'comeback';
  if (tags.includes('overwhelm')) return 'overwhelm';
  if (tags.includes('close')) return 'close';
  return 'win';
}

/** 勝者の値の比率（圧勝の説明文用）。比率が使えない場合は null */
export function overwhelmRatioText(f: RoundFacts): string | null {
  const r = ratio(f);
  return r === null ? null : r >= 10 ? t(`約${Math.round(r)}倍`, `${Math.round(r)}×`) : t(`約${r.toFixed(1)}倍`, `${r.toFixed(1)}×`);
}
