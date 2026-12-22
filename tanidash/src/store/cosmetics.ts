// ロボットの きせかえ。もらった クリスタルの合計で ひらく（へらない・ガチャなし）。
// 6つの ばしょ（いろ・あたま・せなか・かお・きらきら・もちもの）を じゆうに くみあわせる。

export type Slot = 'color' | 'head' | 'back' | 'face' | 'fx' | 'hand';

export interface Look {
  color: string;
  head: string;
  back: string;
  face: string;
  fx: string;
  hand: string;
}

export const DEFAULT_LOOK: Look = { color: 'blue', head: 'none', back: 'none', face: 'none', fx: 'none', hand: 'none' };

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
  { id: 'orange', name: 'みかん', need: 7, body: '#fb923c', dark: '#c2410c' },
  { id: 'sky', name: 'そらいろ', need: 23, body: '#38bdf8', dark: '#0369a1' },
  { id: 'choco', name: 'チョコ', need: 33, body: '#b45309', dark: '#78350f' },
  { id: 'white', name: 'しろ', need: 48, body: '#f8fafc', dark: '#64748b' },
  { id: 'black', name: 'くろ', need: 70, body: '#334155', dark: '#0f172a' },
  { id: 'lime', name: 'きみどり', need: 85, body: '#a3e635', dark: '#4d7c0f' },
  { id: 'sakura', name: 'さくら', need: 110, body: '#f9a8d4', dark: '#be185d', stops: ['#fff1f2', '#fbcfe8', '#f9a8d4'], pattern: 'shine' },
  { id: 'ocean', name: 'うみ', need: 130, body: '#22d3ee', dark: '#0e7490', stops: ['#a5f3fc', '#22d3ee', '#0e7490'] },
  { id: 'forest', name: 'もり', need: 150, body: '#4ade80', dark: '#166534', stops: ['#bbf7d0', '#4ade80', '#166534'] },
  { id: 'sunset', name: 'ゆうやけ', need: 175, body: '#fb923c', dark: '#9d174d', stops: ['#fde68a', '#fb923c', '#db2777'] },
  { id: 'candy', name: 'キャンディ', need: 200, body: '#f9a8d4', dark: '#9d174d', stops: ['#f9a8d4', '#fef08a', '#a5f3fc'], pattern: 'shine' },
  { id: 'galaxy', name: 'ぎんが', need: 240, body: '#4c1d95', dark: '#1e1b4b', stops: ['#7c3aed', '#312e81', '#0f172a'], pattern: 'stars' },
  { id: 'diamond', name: 'ダイヤ', need: 300, body: '#e0f2fe', dark: '#6366f1', stops: ['#ffffff', '#e0f2fe', '#c7d2fe', '#fbcfe8'], pattern: 'shine' },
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
    { id: 'leaf', name: 'はっぱ', need: 6 },
    { id: 'bear', name: 'くまみみ', need: 29 },
    { id: 'chef', name: 'コックぼうし', need: 44 },
    { id: 'flower', name: 'はなかんむり', need: 57 },
    { id: 'propeller', name: 'プロペラ', need: 80 },
    { id: 'ninja', name: 'はちまき', need: 95 },
    { id: 'santa', name: 'サンタぼうし', need: 120 },
    { id: 'pirate', name: 'かいぞくぼうし', need: 145 },
    { id: 'unicorn', name: 'ユニコーンの つの', need: 170 },
    { id: 'tiara', name: 'ティアラ', need: 210 },
    { id: 'hakase', name: 'はかせぼうし', need: 260 },
  ],
  back: [
    { id: 'none', name: 'なし', need: 0 },
    { id: 'jet', name: 'ジェット', need: 3 },
    { id: 'cape', name: 'マント', need: 7 },
    { id: 'butterfly', name: 'ちょうちょの はね', need: 13 },
    { id: 'angel', name: 'てんしの はね', need: 22 },
    { id: 'tail', name: 'きょうりゅうの しっぽ', need: 28 },
    { id: 'dragon', name: 'ドラゴンの はね', need: 45 },
    { id: 'randoseru', name: 'ランドセル', need: 31 },
    { id: 'balloon', name: 'ふうせん', need: 52 },
    { id: 'fairy', name: 'ようせいの はね', need: 90 },
    { id: 'bat', name: 'こうもりの はね', need: 115 },
    { id: 'shell', name: 'かめの こうら', need: 140 },
    { id: 'fox', name: 'きつねの しっぽ', need: 165 },
    { id: 'rocket', name: 'ロケット', need: 220 },
    { id: 'phoenix', name: 'ひの とりの はね', need: 280 },
  ],
  face: [
    { id: 'none', name: 'ふつう', need: 0 },
    { id: 'heart', name: 'ハートの め', need: 10 },
    { id: 'mustache', name: 'おひげ', need: 16 },
    { id: 'shades', name: 'サングラス', need: 18 },
    { id: 'scarf', name: 'マフラー', need: 19 },
    { id: 'mask', name: 'ヒーロー マスク', need: 35 },
    { id: 'stars', name: 'ほしの め', need: 60 },
    { id: 'glasses', name: 'まるめがね', need: 25 },
    { id: 'tie', name: 'ちょうネクタイ', need: 36 },
    { id: 'wink', name: 'ウインク', need: 63 },
    { id: 'whisker', name: 'ねこの ひげ', need: 88 },
    { id: 'smile', name: 'にっこり', need: 100 },
    { id: 'visor', name: 'バイザー', need: 125 },
    { id: 'goggles', name: 'ゴーグル', need: 190 },
    { id: 'diamond', name: 'ダイヤの め', need: 250 },
  ],
  fx: [
    { id: 'none', name: 'なし', need: 0 },
    { id: 'sparkle', name: 'きらきら', need: 21 },
    { id: 'hearts', name: 'ハート', need: 27 },
    { id: 'notes', name: 'おんぷ', need: 42 },
    { id: 'flame', name: 'ほのお オーラ', need: 65 },
    { id: 'rainbow', name: 'にじの わ', need: 100 },
    { id: 'bubbles', name: 'あわ', need: 47 },
    { id: 'leaves', name: 'おちば', need: 78 },
    { id: 'snow', name: 'ゆき', need: 105 },
    { id: 'petals', name: 'さくらふぶき', need: 135 },
    { id: 'thunder', name: 'かみなり', need: 160 },
    { id: 'shooting', name: 'ながれぼし', need: 230 },
    { id: 'aurora', name: 'オーロラ', need: 290 },
  ],
  hand: [
    { id: 'none', name: 'なし', need: 0 },
    { id: 'ruler', name: 'ものさし', need: 2 },
    { id: 'flag', name: 'はた', need: 12 },
    { id: 'masu', name: '1 dL ます', need: 34 },
    { id: 'clock', name: 'とけい', need: 46 },
    { id: 'flower', name: 'はな', need: 58 },
    { id: 'lollipop', name: 'キャンディ', need: 72 },
    { id: 'umbrella', name: 'かさ', need: 98 },
    { id: 'wand', name: 'まほうの つえ', need: 128 },
    { id: 'net', name: 'むしとりあみ', need: 155 },
    { id: 'trophy', name: 'トロフィー', need: 185 },
    { id: 'sword', name: 'ひかりの つるぎ', need: 235 },
  ],
};

export const SLOT_NAME: Record<Slot, string> = { color: 'いろ', head: 'あたま', back: 'せなか', face: 'かお', fx: 'きらきら', hand: 'もちもの' };
export const SLOTS: Slot[] = ['color', 'head', 'back', 'face', 'fx', 'hand'];

export function slotItems(slot: Slot): ItemDef[] {
  return [...(slot === 'color' ? COLORS : ITEMS[slot])].sort((a, b) => a.need - b.need);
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
  for (const s of ['head', 'back', 'face', 'fx', 'hand'] as const) pick(s, o[s]);
  return look;
}
