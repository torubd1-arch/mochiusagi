// 思い出アルバム・おでかけマップ・声のための計算（画面に依存しない）
import type { FuzzyDate, Memory } from '../data/types';
import { sortKey } from './fuzzyDate';

/** 思い出の しゅるい（えらぶ＋自由入力） */
export const EVENT_TYPES = ['りょこう', 'おでかけ', 'おたんじょう日', 'ピクニック', 'おとまり', 'おうちあそび', 'そのほか'];

export const EVENT_ICONS: Record<string, string> = {
  りょこう: '🧳',
  おでかけ: '👟',
  おたんじょう日: '🎂',
  ピクニック: '🧺',
  おとまり: '🌙',
  おうちあそび: '🧸',
};

export function eventIcon(type: string): string {
  return EVENT_ICONS[type] ?? '📷';
}

/** 声の しゅるい */
export const VOICE_LABELS = ['じこしょうかい', 'おはよう', 'おやすみ', '口ぐせ', 'じゆうメッセージ'];

/** 新しい順（日付が分からないものは さいご、同じ日なら 登録が新しい順） */
export function sortMemories(list: Memory[]): Memory[] {
  return [...list].sort((a, b) => {
    const ka = sortKey(a.date);
    const kb = sortKey(b.date);
    if (ka !== kb) {
      if (ka === Infinity) return 1;
      if (kb === Infinity) return -1;
      return kb - ka;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export interface MemoryFilter {
  plushId?: string;
  eventType?: string;
  year?: number;
}

export function filterMemories(list: Memory[], f: MemoryFilter): Memory[] {
  return list.filter((m) => (!f.plushId || m.plushIds.includes(f.plushId)) && (!f.eventType || m.eventType === f.eventType) && (!f.year || m.date.y === f.year));
}

/** 地図に出せる（場所の 緯度・経度がある）思い出 */
export function hasLocation(m: Memory): m is Memory & { place: { name: string; lat: number; lng: number } } {
  return !!m.place && typeof m.place.lat === 'number' && typeof m.place.lng === 'number' && Number.isFinite(m.place.lat) && Number.isFinite(m.place.lng);
}

/** 同じ場所（近く）の思い出を まとめる。地図のピン 1 つに なる */
export function groupByPlace(list: Memory[]): { key: string; lat: number; lng: number; name: string; items: Memory[] }[] {
  const groups = new Map<string, { key: string; lat: number; lng: number; name: string; items: Memory[] }>();
  for (const m of list) {
    if (!hasLocation(m)) continue;
    // 小数 3 けた（約 100m）で まとめる
    const key = `${m.place.lat.toFixed(3)},${m.place.lng.toFixed(3)}`;
    const g = groups.get(key);
    if (g) g.items.push(m);
    else groups.set(key, { key, lat: m.place.lat, lng: m.place.lng, name: m.place.name, items: [m] });
  }
  return [...groups.values()].map((g) => ({ ...g, items: sortMemories(g.items) }));
}

/** その子が いっしょにいた 思い出（新しい順） */
export function memoriesOf(list: Memory[], plushId: string): Memory[] {
  return sortMemories(list.filter((m) => m.plushIds.includes(plushId)));
}

/** 思い出が ある 年（新しい順） */
export function memoryYears(list: Memory[]): number[] {
  return [...new Set(list.map((m) => m.date.y).filter((y): y is number => !!y))].sort((a, b) => b - a);
}

/** 最近の思い出（登録が新しい順） */
export function recentMemories(list: Memory[], n = 3): Memory[] {
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, n);
}

/** 今日の日付（あいまいな日付の形） */
export function todayFuzzy(d = new Date()): FuzzyDate {
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

/** 緯度・経度が 正しいか */
export function validLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** 声の長さ（1:05 のように） */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
