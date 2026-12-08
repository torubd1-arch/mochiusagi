// おしゃれやさん：ようふく・こもの
import type { Clothing, Plush } from '../data/types';

export const CLOTH_TYPES = ['ふく', 'ぼうし', 'リボン', 'マフラー', 'くつ', 'かばん', 'めがね', 'アクセサリー', 'パジャマ', 'そのほか'];

export const CLOTH_ICONS: Record<string, string> = {
  ふく: '👕', ぼうし: '👒', リボン: '🎀', マフラー: '🧣', くつ: '👟', かばん: '👜', めがね: '👓', アクセサリー: '💍', パジャマ: '🌙', そのほか: '✨',
};

export function clothIcon(type: string): string {
  return CLOTH_ICONS[type] ?? '✨';
}

/** みんなで つかえるか（もちぬしが いない・だれでも きられる） */
export function isShared(c: Clothing): boolean {
  return !c.ownerId || c.wearableIds.length === 0 || c.wearableIds.some((id) => id !== c.ownerId);
}

/** その子が きられるか（えらんで いなければ だれでも） */
export function canWear(c: Clothing, plushId: string): boolean {
  return c.wearableIds.length === 0 || c.wearableIds.includes(plushId) || c.ownerId === plushId;
}

/** その子の もの・きられる もの */
export function clothesOf(list: Clothing[], plushId: string): { own: Clothing[]; wearable: Clothing[] } {
  const own = list.filter((c) => c.ownerId === plushId);
  const wearable = list.filter((c) => c.ownerId !== plushId && canWear(c, plushId));
  return { own, wearable };
}

export interface ClosetFilter {
  type?: string;
  plushId?: string;
}

export function filterClothes(list: Clothing[], f: ClosetFilter, byId: Map<string, Plush>): Clothing[] {
  return list
    .filter((c) => (!f.type || c.type === f.type) && (!f.plushId || c.ownerId === f.plushId || canWear(c, f.plushId)))
    .sort((a, b) => (byId.get(a.ownerId ?? '')?.residentNo ?? 1e9) - (byId.get(b.ownerId ?? '')?.residentNo ?? 1e9) || b.createdAt.localeCompare(a.createdAt));
}
