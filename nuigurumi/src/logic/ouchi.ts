// みんなのおうち：へやと かぐ
import type { Room, RoomItem } from '../data/types';
import { newId } from '../data/types';

export interface RoomTheme {
  key: string;
  name: string;
  wall: string;
  floor: string;
  /** かべの もよう（CSS） */
  pattern: string;
}

export const ROOM_THEMES: RoomTheme[] = [
  { key: 'living', name: 'リビング', wall: '#fdeccf', floor: '#d9a878', pattern: 'radial-gradient(circle at 10px 10px, rgba(255,255,255,.55) 3px, transparent 4px) 0 0 / 28px 28px' },
  { key: 'bedroom', name: 'よるの へや', wall: '#c9d4f0', floor: '#a99ccf', pattern: 'radial-gradient(circle at 6px 6px, rgba(255,255,240,.9) 1.6px, transparent 2.4px) 0 0 / 34px 30px' },
  { key: 'kitchen', name: 'キッチン', wall: '#e3f3ea', floor: '#efe4d0', pattern: 'linear-gradient(90deg, rgba(255,255,255,.6) 2px, transparent 2px) 0 0 / 26px 26px, linear-gradient(rgba(255,255,255,.6) 2px, transparent 2px) 0 0 / 26px 26px' },
  { key: 'play', name: 'あそびべや', wall: '#fde2ea', floor: '#b8dcef', pattern: 'repeating-linear-gradient(45deg, rgba(255,255,255,.5) 0 10px, transparent 10px 22px)' },
  { key: 'school', name: '学校', wall: '#f6efdc', floor: '#c7a37a', pattern: 'linear-gradient(rgba(150,120,90,.12) 1px, transparent 1px) 0 0 / 100% 22px' },
  { key: 'park', name: '公園', wall: '#d4ecfa', floor: '#a8d89a', pattern: 'radial-gradient(ellipse 40px 16px at 30% 30%, rgba(255,255,255,.9) 60%, transparent 62%), radial-gradient(ellipse 50px 18px at 75% 18%, rgba(255,255,255,.85) 60%, transparent 62%)' },
  { key: 'sea', name: 'うみべ', wall: '#cfeaf7', floor: '#f2deb0', pattern: 'radial-gradient(circle at 85% 20%, #fff3b0 0 24px, transparent 25px)' },
  { key: 'star', name: '星空', wall: '#3d4a7a', floor: '#59507f', pattern: 'radial-gradient(circle at 8px 8px, #fff8cf 1.4px, transparent 2px) 0 0 / 40px 36px, radial-gradient(circle at 22px 26px, #fff 1px, transparent 1.6px) 0 0 / 52px 44px' },
];

export function themeOf(key: string): RoomTheme {
  return ROOM_THEMES.find((t) => t.key === key) ?? ROOM_THEMES[0];
}

/** かぐ・こもの（えもじの シール） */
export const THINGS: { key: string; icon: string; name: string }[] = [
  { key: 'sofa', icon: '🛋️', name: 'ソファ' },
  { key: 'bed', icon: '🛏️', name: 'ベッド' },
  { key: 'chair', icon: '🪑', name: 'いす' },
  { key: 'table', icon: '🍽️', name: 'しょくたく' },
  { key: 'tv', icon: '📺', name: 'テレビ' },
  { key: 'books', icon: '📚', name: '本' },
  { key: 'lamp', icon: '💡', name: 'ランプ' },
  { key: 'plant', icon: '🪴', name: 'うえき' },
  { key: 'flower', icon: '🌷', name: 'お花' },
  { key: 'picture', icon: '🖼️', name: 'え' },
  { key: 'clock', icon: '🕰️', name: 'とけい' },
  { key: 'window', icon: '🪟', name: 'まど' },
  { key: 'pot', icon: '🍳', name: 'フライパン' },
  { key: 'cake', icon: '🎂', name: 'ケーキ' },
  { key: 'tea', icon: '🫖', name: 'ティーポット' },
  { key: 'blocks', icon: '🧱', name: 'つみき' },
  { key: 'ball', icon: '⚽', name: 'ボール' },
  { key: 'kite', icon: '🪁', name: 'たこ' },
  { key: 'piano', icon: '🎹', name: 'ピアノ' },
  { key: 'pencil', icon: '✏️', name: 'えんぴつ' },
  { key: 'board', icon: '🧮', name: 'そろばん' },
  { key: 'tree', icon: '🌳', name: '木' },
  { key: 'slide', icon: '🛝', name: 'すべりだい' },
  { key: 'bench', icon: '🪵', name: 'まるた' },
  { key: 'tent', icon: '⛺', name: 'テント' },
  { key: 'moon', icon: '🌙', name: 'おつきさま' },
  { key: 'star', icon: '⭐', name: 'ほし' },
  { key: 'gift', icon: '🎁', name: 'プレゼント' },
  { key: 'balloon', icon: '🎈', name: 'ふうせん' },
  { key: 'heart', icon: '💗', name: 'ハート' },
];

export function thingOf(key: string) {
  return THINGS.find((t) => t.key === key);
}

/** はじめに 用意する へや（指示書の 6 つ） */
export const DEFAULT_ROOMS: { name: string; theme: string; things: [string, number, number][] }[] = [
  { name: 'リビング', theme: 'living', things: [['sofa', 0.3, 0.72], ['tv', 0.78, 0.6], ['plant', 0.92, 0.75], ['picture', 0.5, 0.2]] },
  { name: 'ねるへや', theme: 'bedroom', things: [['bed', 0.35, 0.72], ['moon', 0.82, 0.18], ['lamp', 0.75, 0.7]] },
  { name: 'キッチン', theme: 'kitchen', things: [['table', 0.5, 0.75], ['pot', 0.18, 0.5], ['tea', 0.82, 0.55]] },
  { name: 'あそびべや', theme: 'play', things: [['blocks', 0.25, 0.8], ['ball', 0.75, 0.82], ['balloon', 0.85, 0.2]] },
  { name: '学校', theme: 'school', things: [['pencil', 0.2, 0.25], ['books', 0.85, 0.75], ['chair', 0.5, 0.78]] },
  { name: '公園', theme: 'park', things: [['tree', 0.15, 0.6], ['slide', 0.78, 0.7], ['bench', 0.45, 0.85]] },
];

export function defaultRooms(now = new Date()): Room[] {
  const at = now.toISOString();
  return DEFAULT_ROOMS.map((r, i) => ({
    id: newId(),
    name: r.name,
    theme: r.theme,
    order: i,
    items: r.things.map(([key, x, y]) => ({ id: newId(), kind: 'thing' as const, ref: key, x, y, scale: 1 })),
    createdAt: at,
    updatedAt: at,
  }));
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** ものを うごかす（へやの 外へ はみ出さない） */
export function moveItem(room: Room, itemId: string, x: number, y: number): Room {
  return { ...room, items: room.items.map((it) => (it.id === itemId ? { ...it, x: clamp01(x), y: clamp01(y) } : it)) };
}

/** その子が いる へや */
export function roomsOf(rooms: Room[], plushId: string): Room[] {
  return rooms.filter((r) => r.items.some((it) => it.kind === 'plush' && it.ref === plushId));
}

export function placeItem(kind: RoomItem['kind'], ref: string, x = 0.5, y = 0.6): RoomItem {
  return { id: newId(), kind, ref, x, y, scale: 1 };
}

/** へやの ならび */
export function sortRooms(rooms: Room[]): Room[] {
  return [...rooms].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}
