// 村の画面に出す情報（今日のしゅやく・近いたんじょう日・ニュース）
import type { Memory, Plush, Relation } from '../data/types';
import { daysUntilNext, daysSince } from './fuzzyDate';
import { dayString, hashString } from './random';
import { relationLabel } from './relations';

/** 今日のしゅやく：日付で決まる（同じ日は何回ひらいても同じ子） */
export function todaysStar(plushies: Plush[], today: Date, override?: { day: string; id: string } | null): Plush | null {
  if (!plushies.length) return null;
  // ルーレットで 今日の しゅやくを きめたら、その日は その子
  if (override && override.day === dayString(today)) {
    const hit = plushies.find((p) => p.id === override.id);
    if (hit) return hit;
  }
  // たんじょう日・おむかえきねん日の子がいれば、その子がしゅやく
  const special = plushies.filter((p) => daysUntilNext(p.birthday, today) === 0 || isWelcomeAnniversary(p, today));
  const pool = special.length ? special : plushies;
  const sorted = [...pool].sort((a, b) => a.residentNo - b.residentNo);
  return sorted[hashString('star:' + dayString(today)) % sorted.length];
}

export function isWelcomeAnniversary(p: Plush, today: Date): boolean {
  const since = daysSince(p.welcomeDate, today);
  return since !== null && since > 0 && daysUntilNext(p.welcomeDate, today) === 0;
}

export interface UpcomingDay {
  plush: Plush;
  kind: 'birthday' | 'welcome';
  days: number;
  /** 何回目のきねん日か（おむかえの年が分かるとき） */
  years?: number;
}

/** within 日以内のたんじょう日・おむかえきねん日（近い順） */
export function upcomingDays(plushies: Plush[], today: Date, within = 30): UpcomingDay[] {
  const out: UpcomingDay[] = [];
  for (const p of plushies) {
    const b = daysUntilNext(p.birthday, today);
    if (b !== null && b <= within) out.push({ plush: p, kind: 'birthday', days: b });
    if (p.welcomeDate.y && p.welcomeDate.m && p.welcomeDate.d) {
      const w = daysUntilNext(p.welcomeDate, today);
      if (w !== null && w <= within) {
        const target = new Date(today.getFullYear(), today.getMonth(), today.getDate() + w);
        const years = target.getFullYear() - p.welcomeDate.y;
        if (years > 0) out.push({ plush: p, kind: 'welcome', days: w, years });
      }
    }
  }
  return out.sort((a, b) => a.days - b.days || a.plush.residentNo - b.plush.residentNo);
}

/** 最近やってきたなかま（登録が新しい順） */
export function recentArrivals(plushies: Plush[], n = 3): Plush[] {
  return [...plushies].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.residentNo - a.residentNo).slice(0, n);
}

export interface NewsItem {
  id: string;
  text: string;
  plushIds: string[];
  /** real: 登録情報にもとづく（架空のニュースはフェーズ3の新聞で区別して出す） */
  kind: 'real';
  icon: string;
}

/** 今日のぬいぐるみニュース（登録情報だけから作る。架空の話は入れない） */
export function todaysNews(plushies: Plush[], relations: Relation[], today: Date, max = 3, memories: Memory[] = []): NewsItem[] {
  const byId = new Map(plushies.map((p) => [p.id, p]));
  const name = (id: string) => byId.get(id)?.name ?? '？';
  const items: NewsItem[] = [];
  for (const u of upcomingDays(plushies, today, 7)) {
    if (u.kind === 'birthday') {
      items.push({
        id: 'b-' + u.plush.id,
        icon: '🎂',
        plushIds: [u.plush.id],
        kind: 'real',
        text: u.days === 0 ? `今日は ${u.plush.name} の おたんじょう日！` : `${u.plush.name} の おたんじょう日まで あと${u.days}日`,
      });
    } else {
      items.push({
        id: 'w-' + u.plush.id,
        icon: '🏠',
        plushIds: [u.plush.id],
        kind: 'real',
        text: u.days === 0 ? `今日は ${u.plush.name} が おうちに来て ${u.years}年の きねん日！` : `${u.plush.name} の おむかえ${u.years}年 きねん日まで あと${u.days}日`,
      });
    }
  }
  const weekAgo = new Date(today.getTime() - 7 * 86400000).toISOString();
  // 1 週間いないに来た子は 1 つのニュースにまとめる
  const arrivals = recentArrivals(plushies, plushies.length).filter((p) => p.createdAt >= weekAgo);
  if (arrivals.length) {
    const names = arrivals.slice(0, 3).map((p) => p.name).join('・') + (arrivals.length > 3 ? ` など ${arrivals.length}にん` : '');
    items.push({ id: 'n-' + arrivals[0].id, icon: '🎉', plushIds: arrivals.map((p) => p.id), kind: 'real', text: `新しいなかま ${names} が 村に やってきました！` });
  }
  const recentRels = relations.filter((r) => r.createdAt >= weekAgo).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const r of recentRels.slice(0, 3)) {
    const lab = relationLabel(r);
    const text = r.type === 'bestFriend' || r.type === 'friend' || r.type === 'nakayoshi' || r.type === 'twin' || r.type === 'rival' || r.type === 'sibling' || r.type === 'sameTeam'
      ? `${name(r.from)} と ${name(r.to)} が ${lab} に なりました！`
      : `${name(r.from)} は ${name(r.to)} の ${lab} だと わかりました！`;
    items.push({ id: 'r-' + r.id, icon: r.type === 'bestFriend' ? '💖' : '🤝', plushIds: [r.from, r.to], kind: 'real', text });
  }
  // 1 週間いないに 書いた 思い出
  for (const m of [...memories].filter((x) => x.createdAt >= weekAgo).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 2)) {
    const who = m.plushIds.filter((id) => byId.has(id)).map(name);
    const names = who.length > 3 ? `${who.slice(0, 3).join('・')} たち` : who.join('・');
    items.push({
      id: 'm-' + m.id,
      icon: m.place?.lat !== undefined ? '📍' : '📷',
      plushIds: m.plushIds,
      kind: 'real',
      text: names ? `${names} の 思い出「${m.title}」が アルバムに ふえました` : `思い出「${m.title}」が アルバムに ふえました`,
    });
  }
  if (!items.length && plushies.length) {
    const star = todaysStar(plushies, today)!;
    items.push({ id: 's-' + star.id, icon: '⭐', plushIds: [star.id], kind: 'real', text: `今日のしゅやくは ${star.name}！ たくさん あそんであげてね` });
  }
  return items.slice(0, max);
}
