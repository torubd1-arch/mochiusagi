// ロボットの きせかえ。もらった クリスタルの合計で ひらく（へらない・ガチャなし）。
// 5つの ばしょ（いろ・あたま・せなか・かお・きらきら）を じゆうに くみあわせる。

export type Slot = 'color' | 'head' | 'back' | 'face' | 'fx';

export interface Look {
  color: string;
  head: string;
  back: string;
  face: string;
  fx: string;
}

export const DEFAULT_LOOK: Look = { color: 'blue', head: 'none', back: 'none', face: 'none', fx: 'none' };

export interface ColorDef {
  id: string;
  name: string;
  need: number;
  /** からだの いろ（グラデーションは stops） */
  body: string;
  dark: string;
  stops?: string[];
  /** とくべつな もよう */
  pattern?: 'stars' | 'shine';
}

export const COLORS: ColorDef[] = [
  { id: 'blue', name: 'あお', need: 0, body: '#3b82f6', dark: '#1d4ed8' },
  { id: 'red', name: 'あか', need: 2, body: '#ef4444', dark: '#b91c1c' },
  { id: 'green', name: 'みどり', need: 4, body: '#22c55e', dark: '#15803d' },
  { id: 'pink', name: 'ピンク', need: 6, body: '#f472b6', dark: '#be185d' },
  { id: 'yellow', name: 'きいろ', need: 9, body: '#facc15', dark: '#a16207' },
  { id: 'purple', name: 'むらさき', need: 12, body: '#a855f7', dark: '#7e22ce' },
  { id: 'mint', name: 'ミント', need: 15, body: '#2dd4bf', dark: '#0f766e' },
  { id: 'silver', name: 'ぎんいろ', need: 20, body: '#cbd5e1', dark: '#475569', stops: ['#f8fafc', '#cbd5e1', '#94a3b8'], pattern: 'shine' },
  { id: 'fire', name: 'ほのお', need: 26, body: '#f97316', dark: '#9a3412', stops: ['#fde047', '#f97316', '#dc2626'] },
  { id: 'ice', name: 'こおり', need: 32, body: '#7dd3fc', dark: '#0369a1', stops: ['#f0f9ff', '#bae6fd', '#38bdf8'], pattern: 'shine' },
  { id: 'gold', name: 'きんぴか', need: 40, body: '#fbbf24', dark: '#92400e', stops: ['#fef9c3', '#fcd34d', '#f59e0b'], pattern: 'shine' },
  { id: 'star', name: 'ほしぞら', need: 55, body: '#312e81', dark: '#1e1b4b', stops: ['#4338ca', '#312e81', '#1e1b4b'], pattern: 'stars' },
  { id: 'rainbow', name: 'にじいろ', need: 75, body: '#a855f7', dark: '#6d28d9', stops: ['#f87171', '#fbbf24', '#4ade80', '#60a5fa', '#c084fc'], pattern: 'shine' },
];

export interface ItemDef {
  id: string;
  name: string;
  need: number;
}

export const ITEMS: Record<Exclude<Slot, 'color'>, ItemDef[]> = {
  head: [
    { id: 'none', name: 'アンテナ', need: 0 },
    { id: 'antenna', name: 'ほしの アンテナ', need: 1 },
    { id: 'cat', name: 'ねこみみ', need: 5 },
    { id: 'bunny', name: 'うさみみ', need: 8 },
    { id: 'cap', name: 'ぼうし', need: 11 },
    { id: 'ribbon', name: 'リボン', need: 14 },
    { id: 'dino', name: 'きょうりゅうの トゲ', need: 17 },
    { id: 'witch', name: 'まほうの ぼうし', need: 24 },
    { id: 'helmet', name: 'うちゅう ヘルメット', need: 30 },
    { id: 'halo', name: 'てんしの わ', need: 38 },
    { id: 'crown', name: 'おうかん', need: 50 },
  ],
  back: [
    { id: 'none', name: 'なし', need: 0 },
    { id: 'jet', name: 'ジェット', need: 3 },
    { id: 'cape', name: 'マント', need: 7 },
    { id: 'butterfly', name: 'ちょうちょの はね', need: 13 },
    { id: 'angel', name: 'てんしの はね', need: 22 },
    { id: 'tail', name: 'きょうりゅうの しっぽ', need: 28 },
    { id: 'dragon', name: 'ドラゴンの はね', need: 45 },
  ],
  face: [
    { id: 'none', name: 'ふつう', need: 0 },
    { id: 'heart', name: 'ハートの め', need: 10 },
    { id: 'mustache', name: 'おひげ', need: 16 },
    { id: 'shades', name: 'サングラス', need: 18 },
    { id: 'scarf', name: 'マフラー', need: 19 },
    { id: 'mask', name: 'ヒーロー マスク', need: 35 },
    { id: 'stars', name: 'ほしの め', need: 60 },
  ],
  fx: [
    { id: 'none', name: 'なし', need: 0 },
    { id: 'sparkle', name: 'きらきら', need: 21 },
    { id: 'hearts', name: 'ハート', need: 27 },
    { id: 'notes', name: 'おんぷ', need: 42 },
    { id: 'flame', name: 'ほのお オーラ', need: 65 },
    { id: 'rainbow', name: 'にじの わ', need: 100 },
  ],
};

export const SLOT_NAME: Record<Slot, string> = { color: 'いろ', head: 'あたま', back: 'せなか', face: 'かお', fx: 'きらきら' };
export const SLOTS: Slot[] = ['color', 'head', 'back', 'face', 'fx'];

export function slotItems(slot: Slot): ItemDef[] {
  return slot === 'color' ? COLORS : ITEMS[slot];
}

export interface Cosmetic extends ItemDef {
  slot: Slot;
}

export const ALL_COSMETICS: Cosmetic[] = SLOTS.flatMap((slot) => slotItems(slot).map((it) => ({ slot, id: it.id, name: it.name, need: it.need })));

export const colorOf = (id: string): ColorDef => COLORS.find((c) => c.id === id) ?? COLORS[0];

/** もっている きせかえ（"slot:id"） */
export function cosmeticsOwned(crystals: number): string[] {
  return ALL_COSMETICS.filter((c) => crystals >= c.need).map((c) => `${c.slot}:${c.id}`);
}

export function cosmeticByKey(key: string): Cosmetic | undefined {
  const [slot, id] = key.split(':');
  return ALL_COSMETICS.find((c) => c.slot === slot && c.id === id);
}

/** つぎに ひらく きせかえ（なければ null） */
export function nextCosmetic(crystals: number): Cosmetic | null {
  const rest = ALL_COSMETICS.filter((c) => c.need > crystals).sort((a, b) => a.need - b.need);
  return rest[0] ?? null;
}

/** 1つの ばしょだけ かえた みため */
export const withItem = (look: Look, slot: Slot, id: string): Look => ({ ...look, [slot]: id });

/** 古い データ（{ color, acc }）を よみかえる。知らない id は ふつうに もどす */
export function toLook(raw: unknown): Look {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const look: Look = { ...DEFAULT_LOOK };
  const pick = (slot: Slot, v: unknown) => {
    if (typeof v === 'string' && slotItems(slot).some((it) => it.id === v)) look[slot] = v;
  };
  pick('color', o.color);
  const legacy: Record<string, [Slot, string]> = {
    antenna: ['head', 'antenna'], cap: ['head', 'cap'], crown: ['head', 'crown'],
    jet: ['back', 'jet'], cape: ['back', 'cape'], scarf: ['face', 'scarf'],
  };
  if (typeof o.acc === 'string' && legacy[o.acc]) pick(legacy[o.acc][0], legacy[o.acc][1]);
  for (const s of ['head', 'back', 'face', 'fx'] as const) pick(s, o[s]);
  return look;
}
