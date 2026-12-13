// スタンプ帳・コンプリート賞の純粋ロジック（DOM・IndexedDB に依存しない。tests/ から直接テストする）
// スタンプ＝保管中でない「思い出（kind: done）」の項目。保存データの形は変えず、項目から毎回計算する。
import { CATEGORIES, DEFAULT_EMOJI, sortMemories } from './logic.js';

/** カテゴリごとの賞の段階 */
export const CATEGORY_TIERS = [
  { tier: 'bronze', goal: 3, name: 'ブロンズ', medal: '🥉' },
  { tier: 'silver', goal: 10, name: 'シルバー', medal: '🥈' },
  { tier: 'gold', goal: 25, name: 'ゴールド', medal: '🥇' },
];

/** スタンプの合計数の賞 */
export const TOTAL_GOALS = [
  { goal: 1, title: 'はじめてのスタンプ', medal: '🔰' },
  { goal: 10, title: 'スタンプ10個', medal: '🎖️' },
  { goal: 30, title: 'スタンプ30個', medal: '🏅' },
  { goal: 50, title: 'スタンプ50個', medal: '🏆' },
  { goal: 100, title: '人生スタンプ100個', medal: '👑' },
  { goal: 200, title: 'スタンプ200個', medal: '🌟' },
];

export function stampItems(items) {
  return items.filter((it) => !it.archived && it.kind === 'done');
}

/** カテゴリごとのスタンプ数（カテゴリなしは ''） */
export function countByCategory(items) {
  const counts = {};
  for (const it of stampItems(items)) counts[it.category] = (counts[it.category] || 0) + 1;
  return counts;
}

/**
 * すべての賞と達成状況。並び：合計 → 全カテゴリ制覇 → カテゴリ別（カテゴリ順・段階順）
 * { id, title, desc, medal, goal, count, earned }
 */
export function computeAwards(items) {
  const counts = countByCategory(items);
  const total = stampItems(items).length;
  const awards = [];
  for (const t of TOTAL_GOALS) {
    awards.push({
      id: `total-${t.goal}`, title: t.title, desc: `スタンプを合計${t.goal}個集めた`,
      medal: t.medal, goal: t.goal, count: Math.min(total, t.goal), earned: total >= t.goal,
    });
  }
  const filled = CATEGORIES.filter((c) => counts[c.id] > 0).length;
  awards.push({
    id: 'all-categories', title: '全カテゴリ制覇', desc: `${CATEGORIES.length}のカテゴリすべてにスタンプを押した`,
    medal: '🗾', goal: CATEGORIES.length, count: filled, earned: filled === CATEGORIES.length,
  });
  for (const c of CATEGORIES) {
    const n = counts[c.id] || 0;
    for (const t of CATEGORY_TIERS) {
      awards.push({
        id: `cat-${c.id}-${t.tier}`, title: `${c.label} ${t.name}`, desc: `${c.emoji} ${c.label}のスタンプを${t.goal}個集めた`,
        medal: t.medal, emoji: c.emoji, category: c.id, goal: t.goal, count: Math.min(n, t.goal), earned: n >= t.goal,
      });
    }
  }
  return awards;
}

/** 前回までに見せた賞の id 一覧と比べて、新しく取った賞を返す */
export function newAwards(awards, seenIds) {
  const seen = new Set(seenIds);
  return awards.filter((a) => a.earned && !seen.has(a.id));
}

/** 見せた賞の id 一覧（保存用）。不正な保存値は null 扱い */
export function parseSeen(text) {
  try {
    const v = JSON.parse(text);
    return Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null;
  } catch {
    return null;
  }
}

/** 台紙の空きマスの数：次の段階（3・10・25、その先は10個ごと）までの残り */
export function nextGoal(count) {
  for (const t of CATEGORY_TIERS) if (count < t.goal) return t.goal;
  return Math.ceil((count + 1) / 10) * 10;
}

/**
 * スタンプ帳のページ。スタンプのあるカテゴリだけ、カテゴリ順（カテゴリなしは最後）。
 * 各ページのスタンプは日付の古い順（押した順に並ぶ台紙）
 */
export function stampPages(items) {
  const list = stampItems(items);
  const pages = [];
  const defs = [...CATEGORIES, { id: '', label: 'カテゴリなし', emoji: DEFAULT_EMOJI }];
  for (const c of defs) {
    const stamps = sortMemories(list.filter((it) => it.category === c.id)).reverse();
    if (!stamps.length) continue;
    const medals = CATEGORY_TIERS.filter((t) => c.id && stamps.length >= t.goal).map((t) => t.medal);
    pages.push({ category: c.id, label: c.label, emoji: c.emoji, stamps, goal: nextGoal(stamps.length), medals });
  }
  return pages;
}

/** 項目ごとにスタンプの傾き（-8〜8度）を決める。同じ項目はいつも同じ傾き */
export function stampTilt(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return (Math.abs(h) % 17) - 8;
}

/** 保存の前後で、項目が新しくスタンプになったか（新規の思い出、またはやりたいこと→達成） */
export function becameStamp(before, after) {
  if (!after || after.archived || after.kind !== 'done') return false;
  return !before || before.kind !== 'done' || before.archived;
}
