// 動作確認用のサンプルデータ（架空のぬいぐるみ 10 体）。isSample: true で本番データと区別し、まとめて消せる
import { blankPlush, emptyCharacter, type CareLog, type Character, type Clothing, type MediaRecord, type Memory, type Plush, type Relation, type RelationType, type VillageEvent } from './types';

type Kind = 'bear' | 'rabbit' | 'cat' | 'panda' | 'penguin' | 'fox' | 'dog' | 'sheep';

interface Face {
  kind: Kind;
  fur: string;
  inner: string;
  bg: string;
  accent?: string; // リボン・ほっぺなど
}

/** かんたんな顔のイラスト（SVG）。写真の代わり */
export function faceSvg(f: Face): string {
  const ear = (() => {
    switch (f.kind) {
      case 'bear':
      case 'panda': {
        const c = f.kind === 'panda' ? '#2f2a2e' : f.fur;
        return `<circle cx="120" cy="120" r="52" fill="${c}"/><circle cx="280" cy="120" r="52" fill="${c}"/>` +
          (f.kind === 'bear' ? `<circle cx="120" cy="122" r="28" fill="${f.inner}"/><circle cx="280" cy="122" r="28" fill="${f.inner}"/>` : '');
      }
      case 'rabbit':
        return `<ellipse cx="150" cy="95" rx="34" ry="95" fill="${f.fur}" transform="rotate(-10 150 95)"/><ellipse cx="150" cy="100" rx="16" ry="70" fill="${f.inner}" transform="rotate(-10 150 100)"/>` +
          `<ellipse cx="250" cy="95" rx="34" ry="95" fill="${f.fur}" transform="rotate(10 250 95)"/><ellipse cx="250" cy="100" rx="16" ry="70" fill="${f.inner}" transform="rotate(10 250 100)"/>`;
      case 'cat':
      case 'fox':
        return `<path d="M95 175 L120 60 L190 130 Z" fill="${f.fur}"/><path d="M305 175 L280 60 L210 130 Z" fill="${f.fur}"/>` +
          `<path d="M115 150 L127 95 L165 135 Z" fill="${f.inner}"/><path d="M285 150 L273 95 L235 135 Z" fill="${f.inner}"/>`;
      case 'dog':
        return `<ellipse cx="105" cy="200" rx="40" ry="80" fill="${f.inner}" transform="rotate(20 105 200)"/><ellipse cx="295" cy="200" rx="40" ry="80" fill="${f.inner}" transform="rotate(-20 295 200)"/>`;
      case 'sheep':
        return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (Math.PI * 2 * i) / 8;
          return `<circle cx="${200 + Math.cos(a) * 105}" cy="${215 + Math.sin(a) * 100}" r="48" fill="#fffaf3"/>`;
        }).join('');
      case 'penguin':
        return '';
    }
  })();
  const face = f.kind === 'penguin'
    ? `<ellipse cx="200" cy="225" rx="125" ry="120" fill="#3c4a63"/><ellipse cx="200" cy="245" rx="92" ry="88" fill="#ffffff"/>`
    : `<ellipse cx="200" cy="225" rx="120" ry="110" fill="${f.fur}"/>`;
  const patches = f.kind === 'panda' ? `<ellipse cx="155" cy="215" rx="30" ry="36" fill="#2f2a2e" transform="rotate(-20 155 215)"/><ellipse cx="245" cy="215" rx="30" ry="36" fill="#2f2a2e" transform="rotate(20 245 215)"/>` : '';
  const eyeColor = f.kind === 'panda' ? '#ffffff' : '#3a2e2a';
  const eyes = `<circle cx="158" cy="218" r="11" fill="${eyeColor}"/><circle cx="242" cy="218" r="11" fill="${eyeColor}"/>` +
    (f.kind === 'panda' ? `<circle cx="158" cy="218" r="6" fill="#2f2a2e"/><circle cx="242" cy="218" r="6" fill="#2f2a2e"/>` : `<circle cx="162" cy="214" r="4" fill="#fff"/><circle cx="246" cy="214" r="4" fill="#fff"/>`);
  const muzzle = f.kind === 'penguin'
    ? `<path d="M182 248 L218 248 L200 272 Z" fill="#f4b23c"/>`
    : `<ellipse cx="200" cy="262" rx="42" ry="32" fill="${f.kind === 'cat' || f.kind === 'sheep' ? 'none' : f.inner}"/><ellipse cx="200" cy="250" rx="13" ry="9" fill="#5a4038"/>` +
      `<path d="M200 258 Q200 276 184 278 M200 258 Q200 276 216 278" stroke="#5a4038" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const whiskers = f.kind === 'cat' || f.kind === 'fox'
    ? `<path d="M120 255 L160 260 M118 275 L160 270 M280 255 L240 260 M282 275 L240 270" stroke="#8a6a5a" stroke-width="3" stroke-linecap="round"/>`
    : '';
  const cheeks = `<ellipse cx="128" cy="262" rx="20" ry="12" fill="#f7a5b0" opacity=".55"/><ellipse cx="272" cy="262" rx="20" ry="12" fill="#f7a5b0" opacity=".55"/>`;
  const ribbon = f.accent
    ? `<path d="M265 135 L300 115 L300 160 Z M265 135 L230 115 L230 160 Z" fill="${f.accent}"/><circle cx="265" cy="137" r="12" fill="${f.accent}"/>`
    : '';
  const stitch = `<circle cx="200" cy="200" r="186" fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="10 9" opacity=".7"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="${f.bg}"/>${stitch}${ear}${face}${patches}${eyes}${muzzle}${whiskers}${cheeks}${ribbon}</svg>`;
}

interface SampleDef {
  key: string;
  name: string;
  nickname?: string;
  species: string;
  face: Face;
  welcome: Plush['welcomeDate'];
  birthday: Plush['birthday'];
  place?: string;
  method?: string;
  groups?: string[];
  favorite?: boolean;
  ch: Partial<Character>;
}

const DEFS: SampleDef[] = [
  {
    key: 'kumakichi', name: 'くまきち', nickname: 'くまっち', species: 'クマ',
    face: { kind: 'bear', fur: '#b98455', inner: '#e9c9a3', bg: '#fde3c8' },
    welcome: { y: 2019, m: 3, d: 12 }, birthday: { m: 3, d: 12 }, place: 'えきまえの おもちゃやさん', method: 'お店で買った', groups: ['ベッドのなかま'], favorite: true,
    ch: { gender: '男の子', age: '6さい', personality: ['げんき', 'くいしんぼう'], likeFoods: ['はちみつ', 'ケーキ'], dislikeFoods: ['ピーマン'], likes: ['おにごっこ'], hobbies: ['サッカー'], skills: ['かけっこ'], catchphrase: 'おなか すいたクマ！', dream: 'せかいいちの パンやさん', job: 'パンやさん', charmPoint: 'まるい しっぽ' },
  },
  {
    key: 'panchan', name: 'ぱんちゃん', species: 'パンダ',
    face: { kind: 'panda', fur: '#ffffff', inner: '#f3eee8', bg: '#e3f1e0' },
    welcome: { y: 2020, m: 7 }, birthday: { m: 7, d: 7 }, method: 'プレゼント', groups: ['ベッドのなかま'],
    ch: { gender: '女の子', personality: ['やさしい', 'のんびり'], likeFoods: ['ケーキ', 'プリン'], likes: ['おひるね', 'お花'], hobbies: ['おかし作り'], catchphrase: 'ゆっくりで いいよ', job: 'ケーキやさん' },
  },
  {
    key: 'momo', name: 'ももちゃん', species: 'ウサギ',
    face: { kind: 'rabbit', fur: '#f8c9d4', inner: '#fff0f3', bg: '#fdf1d6', accent: '#e86a8a' },
    welcome: { y: 2018, m: 12, d: 24 }, birthday: { m: 4, d: 1 }, method: 'プレゼント', favorite: true,
    ch: { gender: '女の子', age: '8さい', personality: ['しっかりもの', 'やさしい'], likeFoods: ['いちご', 'ケーキ'], skills: ['おりょうり'], hobbies: ['おかし作り', '本を読むこと'], catchphrase: 'まかせて！', job: 'ケーキやさん', secret: 'じつは こわがり' },
  },
  {
    key: 'yuki', name: 'ゆきちゃん', species: 'ウサギ',
    face: { kind: 'rabbit', fur: '#ffffff', inner: '#fde0e6', bg: '#dcecf8' },
    welcome: { y: 2021 }, birthday: { m: 1, d: 20 }, method: 'けいひん', groups: ['ベッドのなかま'],
    ch: { gender: '女の子', age: '4さい', personality: ['あまえんぼう', 'げんき'], likeFoods: ['いちご', 'わたあめ'], likes: ['ゆき', 'おにごっこ'], catchphrase: 'まってー！' },
  },
  {
    key: 'mike', name: 'ミケちゃん', species: 'ネコ',
    face: { kind: 'cat', fur: '#fbf3e6', inner: '#f6c3a4', bg: '#f3e6f7', accent: '#9a74c4' },
    welcome: { y: 2022, m: 5, d: 3 }, birthday: { m: 2, d: 22 }, place: 'りょこう先の おみやげやさん', method: 'りょこうのおみやげ', groups: ['りょこうメンバー'],
    ch: { gender: '女の子', personality: ['マイペース', 'おしゃれ'], likeFoods: ['さかな', 'ミルク'], hobbies: ['お花そだて'], job: 'お花やさん', charmPoint: 'みけの もよう' },
  },
  {
    key: 'kumao', name: 'くまお', nickname: 'くまパパ', species: 'クマ',
    face: { kind: 'bear', fur: '#8a5d3b', inner: '#d8b48c', bg: '#efe4d2' },
    welcome: { y: 2015 }, birthday: {}, method: 'わからない',
    ch: { gender: '男の子', age: 'おとな', personality: ['しっかりもの', 'まじめ'], likeFoods: ['はちみつ'], hobbies: ['つり'], job: '村長さん', catchphrase: 'みんな なかよくな' },
  },
  {
    key: 'penta', name: 'ペンタ', species: 'ペンギン',
    face: { kind: 'penguin', fur: '#3c4a63', inner: '#ffffff', bg: '#d9f0f4' },
    welcome: { y: 2023, m: 8, d: 10 }, birthday: { m: 8, d: 10 }, place: 'すいぞくかん', method: 'りょこうのおみやげ', groups: ['りょこうメンバー'],
    ch: { gender: '男の子', personality: ['おっちょこちょい', 'げんき'], likeFoods: ['さかな'], hobbies: ['サッカー'], skills: ['およぎ'], catchphrase: 'まけないペン！' },
  },
  {
    key: 'kon', name: 'コン先生', species: 'キツネ',
    face: { kind: 'fox', fur: '#f0a45d', inner: '#fff4e6', bg: '#f9ecd0' },
    welcome: { y: 2017, m: 10 }, birthday: { m: 10, d: 5 }, method: 'お店で買った',
    ch: { gender: '男の子', personality: ['ものしり', 'まじめ'], likes: ['本を読むこと'], hobbies: ['パズル'], skills: ['けいさん', 'なぞなぞ'], job: '先生', catchphrase: 'よく 考えてごらん' },
  },
  {
    key: 'wanta', name: 'わんた', species: 'イヌ',
    face: { kind: 'dog', fur: '#f3d9b1', inner: '#b58a5e', bg: '#e6efd9' },
    welcome: { y: 2017, m: 11, d: 3 }, birthday: { m: 11, d: 3 }, method: 'ゆずってもらった',
    ch: { gender: '男の子', personality: ['ゆうかん', 'がんばりや'], likeFoods: ['からあげ'], hobbies: ['サッカー'], skills: ['においをかぐこと'], job: 'けいさつかん', dream: '村を まもる ヒーロー' },
  },
  {
    key: 'fuwari', name: 'ふわり', species: 'ヒツジ',
    face: { kind: 'sheep', fur: '#f6e9d8', inner: '#f6e9d8', bg: '#ece3f6' },
    welcome: { y: 2024, m: 2, d: 14 }, birthday: { m: 2, d: 14 }, method: 'プレゼント', groups: ['ベッドのなかま'],
    ch: { gender: '女の子', personality: ['ねぼすけ', 'のんびり'], likeFoods: ['ミルク', 'クッキー'], likes: ['おひるね', 'ほし空'], skills: ['ねること'], job: 'ねむりのばん人', catchphrase: 'ふぁ〜あ' },
  },
];

const RELS: [string, string, RelationType][] = [
  ['kumao', 'kumakichi', 'father'],
  ['momo', 'yuki', 'olderSister'],
  ['kumakichi', 'panchan', 'bestFriend'],
  ['kumakichi', 'penta', 'rival'],
  ['kon', 'yuki', 'teacher'],
  ['mike', 'momo', 'friend'],
  ['wanta', 'penta', 'sameTeam'],
  ['fuwari', 'panchan', 'nakayoshi'],
  ['kon', 'wanta', 'childhoodFriend'],
];

export interface SampleSet {
  plushies: Plush[];
  relations: Relation[];
  media: MediaRecord[];
  memories: Memory[];
  events: VillageEvent[];
  clothes: Clothing[];
  careLogs: CareLog[];
}

/** 思い出の しゃしんの 代わりの 絵（けしき） */
export function sceneSvg(sky: string, ground: string, thing: 'sun' | 'sea' | 'tree' | 'cake'): string {
  const t = {
    sun: '<circle cx="300" cy="80" r="40" fill="#ffd86b"/>',
    sea: '<rect y="150" width="400" height="150" fill="#8cc8ea"/><path d="M0 160 q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#fff" stroke-width="6" fill="none"/>',
    tree: '<rect x="80" y="130" width="22" height="80" fill="#9a6a45"/><circle cx="91" cy="120" r="50" fill="#7cc08a"/><rect x="290" y="150" width="16" height="60" fill="#9a6a45"/><circle cx="298" cy="140" r="36" fill="#93cf9e"/>',
    cake: '<rect x="130" y="150" width="140" height="70" rx="12" fill="#fff3f6" stroke="#e77fa0" stroke-width="6"/><path d="M130 175 q17 14 35 0 q17 14 35 0 q17 14 35 0 q17 14 35 0" stroke="#e77fa0" stroke-width="6" fill="none"/><rect x="195" y="115" width="10" height="35" fill="#a9cdf2"/><path d="M200 95 q9 10 0 20 q-9 -10 0 -20" fill="#ffb04a"/>',
  }[thing];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="${sky}"/><circle cx="300" cy="80" r="40" fill="#fff6c9"/><path d="M0 180 Q100 130 200 170 T400 160 V300 H0 Z" fill="${ground}"/>${t}</svg>`;
}

interface MemoryDef {
  key: string;
  title: string;
  date: Memory['date'];
  who: string[];
  type: string;
  place: Memory['place'];
  comment: string;
  scene: Parameters<typeof sceneSvg>;
}

/** サンプルの 思い出（場所は だれでも 知っている 町の あたり） */
const MEMORIES: MemoryDef[] = [
  {
    key: 'zoo', title: 'どうぶつえんに 行ったよ', date: { y: 2024, m: 5, d: 4 }, who: ['kumakichi', 'panchan', 'penta'], type: 'おでかけ',
    place: { name: 'どうぶつえん', lat: 35.7164, lng: 139.7713 }, comment: 'ぱんちゃんが ほんものの パンダに あいさつ したよ', scene: ['#cfe8fb', '#a9d8a0', 'tree'],
  },
  {
    key: 'sea', title: 'うみで すなあそび', date: { y: 2024, m: 8, d: 12 }, who: ['penta', 'wanta', 'mike'], type: 'りょこう',
    place: { name: 'うみべの 町', lat: 35.3069, lng: 139.5466 }, comment: 'ペンタが いちばん はしゃいで いた', scene: ['#bfe3f7', '#f3dfae', 'sea'],
  },
  {
    key: 'party', title: 'くまきちの おたんじょう日会', date: { y: 2025, m: 3, d: 12 }, who: ['kumakichi', 'kumao', 'momo', 'yuki', 'panchan'], type: 'おたんじょう日',
    place: { name: 'おうち' }, comment: 'ももちゃんが ケーキを 作ってくれた', scene: ['#fde3ea', '#f7d0a8', 'cake'],
  },
  {
    key: 'picnic', title: 'こうえんで ピクニック', date: { y: 2025, m: 10 }, who: ['fuwari', 'yuki', 'kon'], type: 'ピクニック',
    place: { name: 'こうえん', lat: 35.6717, lng: 139.6949 }, comment: 'ふわりは とちゅうで ねちゃった', scene: ['#d6ecfa', '#b8dfa3', 'sun'],
  },
];

/** サンプル一式を作る。startNo から住人番号をつける */
export function buildSample(startNo: number, now = new Date()): SampleSet {
  const idOf = new Map<string, string>();
  const plushies: Plush[] = [];
  const media: MediaRecord[] = [];
  DEFS.forEach((d, i) => {
    const id = `sample-${d.key}`;
    idOf.set(d.key, id);
    const photoId = `sample-photo-${d.key}`;
    const svg = faceSvg(d.face);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    media.push({ id: photoId, kind: 'photo', mime: 'image/svg+xml', blob, thumb: blob, width: 400, height: 400, createdAt: now.toISOString(), isSample: true });
    // 登録日時は少しずつずらす（「最近やってきた」の確認用）
    const created = new Date(now.getTime() - (DEFS.length - i) * 86400000).toISOString();
    plushies.push({
      ...blankPlush(),
      id,
      residentNo: startNo + i,
      createdAt: created,
      updatedAt: created,
      name: d.name,
      nickname: d.nickname ?? '',
      species: d.species,
      birthday: d.birthday,
      welcomeDate: d.welcome,
      welcomePlace: d.place ?? '',
      welcomeMethod: d.method ?? '',
      groups: d.groups ?? [],
      favorite: d.favorite ?? false,
      mainPhotoId: photoId,
      character: { ...emptyCharacter(), ...d.ch },
      memo: 'サンプルの ぬいぐるみです',
      isSample: true,
    });
  });
  const relations: Relation[] = RELS.map(([a, b, type], i) => ({
    id: `sample-rel-${i}`,
    from: idOf.get(a)!,
    to: idOf.get(b)!,
    type,
    source: 'manual',
    createdAt: new Date(now.getTime() - 10 * 86400000).toISOString(),
    isSample: true,
  }));
  const memories: Memory[] = MEMORIES.map((m, i) => {
    const photoId = `sample-mem-photo-${m.key}`;
    const blob = new Blob([sceneSvg(...m.scene)], { type: 'image/svg+xml' });
    media.push({ id: photoId, kind: 'photo', mime: 'image/svg+xml', blob, thumb: blob, width: 400, height: 300, createdAt: now.toISOString(), isSample: true });
    const at = new Date(now.getTime() - (MEMORIES.length - i) * 3600000).toISOString();
    return {
      id: `sample-mem-${m.key}`, date: m.date, title: m.title, photoIds: [photoId], plushIds: m.who.map((k) => idOf.get(k)!),
      place: m.place, comment: m.comment, eventType: m.type, createdAt: at, updatedAt: at, isSample: true,
    };
  });
  const events: VillageEvent[] = [
    { id: 'sample-ev-1', date: { y: 2015 }, title: '村が はじまった', comment: 'くまおが さいしょの 村人に なった', plushIds: [idOf.get('kumao')!], createdAt: now.toISOString(), isSample: true },
  ];
  const clothes: Clothing[] = CLOTHES.map((c) => {
    const photoId = `sample-cloth-photo-${c.key}`;
    const blob = new Blob([clothSvg(c.art, c.color)], { type: 'image/svg+xml' });
    media.push({ id: photoId, kind: 'photo', mime: 'image/svg+xml', blob, thumb: blob, width: 300, height: 300, createdAt: now.toISOString(), isSample: true });
    return {
      id: `sample-cloth-${c.key}`, name: c.name, type: c.type, photoIds: [photoId], ownerId: c.owner ? idOf.get(c.owner)! : null,
      wearableIds: c.wear.map((k) => idOf.get(k)!), memo: c.memo, createdAt: now.toISOString(), updatedAt: now.toISOString(), isSample: true,
    };
  });
  const day = (n: number) => {
    const d = new Date(now.getTime() + n * 86400000);
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  };
  const iso = (n: number) => {
    const d = day(n);
    return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  };
  const careLogs: CareLog[] = [
    { id: 'sample-care-1', date: day(-20), kind: 'おふろ・せんたく', plushIds: [idOf.get('kumakichi')!, idOf.get('panchan')!], photoIds: [], comment: 'ネットに 入れて やさしく あらったよ。ふかふかに なった', nextDate: iso(10), createdAt: now.toISOString(), updatedAt: now.toISOString(), isSample: true },
    { id: 'sample-care-2', date: day(-6), kind: 'しゅうり', plushIds: [idOf.get('penta')!], photoIds: [], comment: 'うでの ほつれを ぬって なおした。ペンタは ちゅうしゃを がまん できたよ', nextDate: null, createdAt: now.toISOString(), updatedAt: now.toISOString(), isSample: true },
    { id: 'sample-care-3', date: day(-2), kind: 'ブラッシング', plushIds: [idOf.get('fuwari')!], photoIds: [], comment: 'ふわふわの 毛を ブラシで ととのえた', nextDate: iso(5), createdAt: now.toISOString(), updatedAt: now.toISOString(), isSample: true },
  ];
  return { plushies, relations, media, memories, events, clothes, careLogs };
}

/** ようふくの 絵（しゃしんの 代わり） */
export function clothSvg(art: 'ribbon' | 'hat' | 'scarf', color: string): string {
  const body = {
    ribbon: `<path d="M150 150 L70 100 L70 200 Z M150 150 L230 100 L230 200 Z" fill="${color}" stroke="#6b4a3c" stroke-width="6" stroke-linejoin="round"/><circle cx="150" cy="150" r="22" fill="${color}" stroke="#6b4a3c" stroke-width="6"/>`,
    hat: `<ellipse cx="150" cy="200" rx="110" ry="26" fill="${color}" stroke="#6b4a3c" stroke-width="6"/><path d="M90 196 Q92 90 150 88 Q208 90 210 196 Z" fill="${color}" stroke="#6b4a3c" stroke-width="6"/><rect x="92" y="165" width="116" height="18" fill="#fff6d8"/>`,
    scarf: `<path d="M60 110 Q150 160 240 110 L240 150 Q150 200 60 150 Z" fill="${color}" stroke="#6b4a3c" stroke-width="6" stroke-linejoin="round"/><path d="M180 150 L200 250 L160 250 L150 160" fill="${color}" stroke="#6b4a3c" stroke-width="6" stroke-linejoin="round"/>`,
  }[art];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300"><rect width="300" height="300" fill="#fff7ef"/><circle cx="150" cy="150" r="130" fill="#fde9ef"/>${body}</svg>`;
}

interface ClothDef {
  key: string;
  name: string;
  type: string;
  art: 'ribbon' | 'hat' | 'scarf';
  color: string;
  owner: string | null;
  wear: string[];
  memo: string;
}

const CLOTHES: ClothDef[] = [
  { key: 'ribbon', name: 'ピンクの リボン', type: 'リボン', art: 'ribbon', color: '#f7a8c0', owner: 'momo', wear: ['momo', 'yuki', 'mike'], memo: 'おでかけの 日に つける' },
  { key: 'hat', name: 'むぎわら ぼうし', type: 'ぼうし', art: 'hat', color: '#f3d28a', owner: null, wear: [], memo: 'みんなで かしっこ する ぼうし' },
  { key: 'scarf', name: 'あおい マフラー', type: 'マフラー', art: 'scarf', color: '#8cbde8', owner: 'penta', wear: ['penta', 'wanta'], memo: 'ふゆの おでかけ用' },
];

/** 大量データの確認用（テスト・性能確認だけで使う） */
export function buildMany(n: number, startNo = 1): SampleSet {
  const kinds: Kind[] = ['bear', 'rabbit', 'cat', 'panda', 'penguin', 'fox', 'dog', 'sheep'];
  const species = ['クマ', 'ウサギ', 'ネコ', 'パンダ', 'ペンギン', 'キツネ', 'イヌ', 'ヒツジ'];
  const bgs = ['#fde3c8', '#e3f1e0', '#fdf1d6', '#dcecf8', '#f3e6f7', '#efe4d2', '#d9f0f4', '#f9ecd0'];
  const furs = ['#b98455', '#ffffff', '#f8c9d4', '#fbf3e6', '#3c4a63', '#f0a45d', '#f3d9b1', '#f6e9d8'];
  const plushies: Plush[] = [];
  const media: MediaRecord[] = [];
  const relations: Relation[] = [];
  const now = Date.now();
  for (let i = 0; i < n; i++) {
    const k = i % kinds.length;
    const id = `many-${i}`;
    const blob = new Blob([faceSvg({ kind: kinds[k], fur: furs[k], inner: '#f3e0cf', bg: bgs[(i * 3) % bgs.length] })], { type: 'image/svg+xml' });
    media.push({ id: `${id}-p`, kind: 'photo', mime: 'image/svg+xml', blob, thumb: blob, createdAt: new Date(now).toISOString(), isSample: true });
    plushies.push({
      ...blankPlush(), id, residentNo: startNo + i, createdAt: new Date(now - i * 60000).toISOString(), updatedAt: new Date(now).toISOString(),
      name: `テスト${i + 1}ごう`, species: species[k], welcomeDate: { y: 2010 + (i % 15), m: (i % 12) + 1, d: (i % 27) + 1 }, birthday: { m: ((i * 5) % 12) + 1, d: ((i * 7) % 28) + 1 },
      mainPhotoId: `${id}-p`, isSample: true,
    });
    if (i > 0) relations.push({ id: `${id}-r`, from: `many-${Math.floor((i - 1) / 3)}`, to: id, type: i % 3 === 0 ? 'friend' : i % 3 === 1 ? 'bestFriend' : 'rival', source: 'manual', createdAt: new Date(now).toISOString(), isSample: true });
  }
  return { plushies, relations, media, memories: [], events: [], clothes: [], careLogs: [] };
}
