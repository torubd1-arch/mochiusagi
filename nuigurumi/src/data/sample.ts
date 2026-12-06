// 動作確認用のサンプルデータ（架空のぬいぐるみ 10 体）。isSample: true で本番データと区別し、まとめて消せる
import { blankPlush, emptyCharacter, type Character, type MediaRecord, type Plush, type Relation, type RelationType } from './types';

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
}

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
  return { plushies, relations, media };
}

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
  return { plushies, relations, media };
}
