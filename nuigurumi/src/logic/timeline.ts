// 村の れきし（年表）を作る。日付が はっきりしないものは そのことが 分かるように する
import type { FuzzyDate, Memory, Plush, Relation, VillageEvent } from '../data/types';
import { formatFuzzy, precisionOf, sortKey } from './fuzzyDate';
import { relationInfo, relationLabel } from './relations';
import { hasLocation } from './memories';

export type TimelineKind = 'welcome' | 'birth' | 'memory' | 'outing' | 'relation' | 'event';

export interface TimelineItem {
  id: string;
  kind: TimelineKind;
  date: FuzzyDate;
  /** 日付が 日まで 分からない（「ごろ」「わからない」） */
  approx: boolean;
  title: string;
  detail?: string;
  plushIds: string[];
  photoId?: string | null;
  /** タップしたときに ひらく 画面 */
  route?: string;
}

export const KIND_LABEL: Record<TimelineKind, { icon: string; name: string }> = {
  welcome: { icon: '🏠', name: 'おむかえ' },
  birth: { icon: '🎂', name: 'うまれた' },
  memory: { icon: '📷', name: '思い出' },
  outing: { icon: '📍', name: 'おでかけ' },
  relation: { icon: '🤝', name: 'かんけい' },
  event: { icon: '⭐', name: 'できごと' },
};

function isoToFuzzy(iso: string): FuzzyDate {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return {};
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

export function buildTimeline(input: { plushies: Plush[]; relations: Relation[]; memories: Memory[]; events: VillageEvent[] }): TimelineItem[] {
  const byId = new Map(input.plushies.map((p) => [p.id, p]));
  const name = (id: string) => byId.get(id)?.name ?? '？';
  const items: TimelineItem[] = [];
  for (const p of input.plushies) {
    items.push({
      id: 'w-' + p.id,
      kind: 'welcome',
      date: p.welcomeDate,
      approx: precisionOf(p.welcomeDate) !== 'day',
      title: `${p.name} が おうちに やってきた`,
      detail: p.welcomePlace || undefined,
      plushIds: [p.id],
      photoId: p.mainPhotoId,
      route: `zukan/${p.id}`,
    });
    // たんじょう日は 年まで 分かるときだけ「うまれた日」として のせる
    if (p.birthday.y) {
      items.push({
        id: 'b-' + p.id,
        kind: 'birth',
        date: p.birthday,
        approx: precisionOf(p.birthday) !== 'day',
        title: `${p.name} が うまれた`,
        plushIds: [p.id],
        photoId: p.mainPhotoId,
        route: `zukan/${p.id}`,
      });
    }
  }
  for (const m of input.memories) {
    items.push({
      id: 'm-' + m.id,
      kind: hasLocation(m) ? 'outing' : 'memory',
      date: m.date,
      approx: precisionOf(m.date) !== 'day',
      title: m.title || '思い出',
      detail: [m.place?.name, m.comment].filter(Boolean).join('・') || undefined,
      plushIds: m.plushIds,
      photoId: m.photoIds[0] ?? null,
      route: `album/${m.id}`,
    });
  }
  for (const r of input.relations) {
    if (!byId.has(r.from) || !byId.has(r.to)) continue;
    const lab = relationLabel(r);
    const title = relationInfo(r.type).symmetric ? `${name(r.from)} と ${name(r.to)} が ${lab}に なった` : `${name(r.from)} が ${name(r.to)} の ${lab}に なった`;
    // 関係の日は「アプリに 登録した日」
    items.push({ id: 'r-' + r.id, kind: 'relation', date: isoToFuzzy(r.createdAt), approx: false, title, plushIds: [r.from, r.to], route: `map?focus=${r.from}` });
  }
  for (const e of input.events) {
    items.push({ id: 'e-' + e.id, kind: 'event', date: e.date, approx: precisionOf(e.date) !== 'day', title: e.title, detail: e.comment || undefined, plushIds: e.plushIds });
  }
  // 古い順。日付が 分からないものは さいご
  return items.sort((a, b) => {
    const ka = sortKey(a.date);
    const kb = sortKey(b.date);
    if (ka !== kb) return ka - kb;
    return a.id.localeCompare(b.id);
  });
}

export interface TimelineFilter {
  year?: number;
  month?: number;
  plushId?: string;
  kinds?: TimelineKind[];
}

export function filterTimeline(items: TimelineItem[], f: TimelineFilter): TimelineItem[] {
  return items.filter(
    (it) =>
      (!f.year || it.date.y === f.year) &&
      (!f.month || it.date.m === f.month) &&
      (!f.plushId || it.plushIds.includes(f.plushId)) &&
      (!f.kinds || !f.kinds.length || f.kinds.includes(it.kind)),
  );
}

/** 年ごとに まとめる（年が 分からないものは key: null） */
export function groupByYear(items: TimelineItem[]): { year: number | null; items: TimelineItem[] }[] {
  const out: { year: number | null; items: TimelineItem[] }[] = [];
  for (const it of items) {
    const y = it.date.y ?? null;
    const last = out[out.length - 1];
    if (last && last.year === y) last.items.push(it);
    else out.push({ year: y, items: [it] });
  }
  return out;
}

/** 日付の 見せかた（分からないときは そう書く） */
export function timelineDate(it: TimelineItem): string {
  const p = precisionOf(it.date);
  if (p === 'unknown') return '日にちは わからない';
  return formatFuzzy(it.date);
}

export interface VillageStats {
  /** 村に さいしょに 来た子（村人ばんごうが いちばん 小さい） */
  firstResident: Plush | null;
  /** いちばん 新しい なかま（村人ばんごうが いちばん 大きい） */
  newest: Plush | null;
  /** いちばん 長く おうちに いる子（おむかえの日が いちばん 古い） */
  longest: Plush | null;
  /** longest の おむかえの日が はっきりしないか */
  longestApprox: boolean;
  /** 年ごとの 村人の数（その年の おわりに 何にんいたか） */
  population: { year: number; total: number; added: number }[];
  /** おむかえの年が 分からない子の数 */
  unknownYear: number;
}

export function villageStats(plushies: Plush[], thisYear = new Date().getFullYear()): VillageStats {
  const byNo = [...plushies].sort((a, b) => a.residentNo - b.residentNo);
  const dated = plushies.filter((p) => p.welcomeDate.y).sort((a, b) => sortKey(a.welcomeDate) - sortKey(b.welcomeDate) || a.residentNo - b.residentNo);
  const longest = dated[0] ?? null;
  // 年だけの子と、同じ年の 日まで 分かる子が いると、どちらが先か 分からない
  const longestApprox = !!longest && (precisionOf(longest.welcomeDate) !== 'day' || dated.some((p) => p !== longest && p.welcomeDate.y === longest.welcomeDate.y && precisionOf(p.welcomeDate) !== 'day'));
  const counts = new Map<number, number>();
  for (const p of dated) counts.set(p.welcomeDate.y!, (counts.get(p.welcomeDate.y!) ?? 0) + 1);
  const population: VillageStats['population'] = [];
  if (dated.length) {
    let total = 0;
    const start = dated[0].welcomeDate.y!;
    const end = Math.max(thisYear, ...counts.keys());
    for (let y = start; y <= end; y++) {
      const added = counts.get(y) ?? 0;
      total += added;
      population.push({ year: y, total, added });
    }
  }
  return {
    firstResident: byNo[0] ?? null,
    newest: byNo[byNo.length - 1] ?? null,
    longest,
    longestApprox,
    population,
    unknownYear: plushies.length - dated.length,
  };
}
