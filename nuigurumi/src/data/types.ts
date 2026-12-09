// ぬいぐるみ村のデータ型（画面に依存しない）

/** あいまいな日付。{} は「わからない」。年月だけ・年だけも可 */
export interface FuzzyDate {
  y?: number;
  m?: number;
  d?: number;
}

/** 自分で足したプロフィール項目 */
export interface CustomField {
  label: string;
  value: string;
}

/** キャラクター設定（すべて任意） */
export interface Character {
  gender: string; // 男の子・女の子・ひみつ・自由入力
  age: string; // 「5さい」「ひみつ」など自由
  personality: string[];
  likeFoods: string[];
  dislikeFoods: string[];
  likes: string[];
  dislikes: string[];
  skills: string[];
  hobbies: string[];
  catchphrase: string;
  dream: string;
  job: string;
  charmPoint: string;
  secret: string;
  free: string;
}

export interface Plush {
  id: string;
  /** 住人番号（1 から順に。消しても番号はつめない） */
  residentNo: number;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  name: string;
  nickname: string;
  species: string; // クマ・ウサギ…（自由入力も可）
  birthday: FuzzyDate; // キャラクター設定上のたんじょう日
  welcomeDate: FuzzyDate; // じっさいにおうちに来た日
  welcomePlace: string;
  welcomeMethod: string; // 買った・プレゼント・けいひん…
  maker: string;
  size: string;
  memo: string;
  /** メイン写真（media の id） */
  mainPhotoId: string | null;
  /** 追加の写真（media の id） */
  photoIds: string[];
  favorite: boolean;
  groups: string[];
  character: Character;
  customFields: CustomField[];
  /** サンプルデータか（本番データと区別して、まとめて消せるように） */
  isSample?: boolean;
}

export type RelationType =
  | 'father'
  | 'mother'
  | 'olderBrother'
  | 'olderSister'
  | 'youngerBrother'
  | 'youngerSister'
  | 'sibling'
  | 'twin'
  | 'bestFriend'
  | 'friend'
  | 'childhoodFriend'
  | 'nakayoshi'
  | 'rival'
  | 'teacher'
  | 'student'
  | 'sameTeam'
  | 'sameJob'
  | 'admire'
  | 'other';

/** 関係。「from は to の <type>」と読む */
export interface Relation {
  id: string;
  from: string;
  to: string;
  type: RelationType;
  /** type が other のときの名前（他の種類でも書きかえ表示に使える） */
  label?: string;
  /** manual: 自分で作った / suggest: おまかせ提案を承認した。どちらも「確定」 */
  source: 'manual' | 'suggest';
  createdAt: string;
  isSample?: boolean;
}

export interface MediaRecord {
  id: string;
  kind: 'photo' | 'audio';
  mime: string;
  blob: Blob;
  /** 写真の一覧用の小さい画像 */
  thumb?: Blob;
  width?: number;
  height?: number;
  createdAt: string;
  isSample?: boolean;
}

/** 地図の上の場所（緯度・経度は手でえらぶか、ゆるしたときだけ GPS） */
export interface Place {
  name: string;
  lat?: number;
  lng?: number;
}

/** 思い出・おでかけ（場所に lat/lng があれば、おでかけマップに出る） */
export interface Memory {
  id: string;
  date: FuzzyDate;
  title: string;
  photoIds: string[];
  /** いっしょにいた子 */
  plushIds: string[];
  place: Place | null;
  comment: string;
  /** りょこう・おでかけ・おたんじょう日… */
  eventType: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

/** れきしに入れる、とくべつな できごと（利用者が書く） */
export interface VillageEvent {
  id: string;
  date: FuzzyDate;
  title: string;
  comment: string;
  plushIds: string[];
  createdAt: string;
  isSample?: boolean;
}

/** ぬいぐるみの声（音声は media に入る） */
export interface Voice {
  id: string;
  plushId: string;
  /** じこしょうかい・おはよう・おやすみ… */
  label: string;
  mediaId: string;
  durationMs: number;
  createdAt: string;
  isSample?: boolean;
}

/** クイズを 1 回 あそんだ きろく */
export interface QuizPlay {
  id: string;
  at: string;
  mode: string;
  total: number;
  correct: number;
  maxStreak: number;
}

/** ルーレットの きろく */
export interface Draw {
  id: string;
  at: string;
  purpose: string;
  plushIds: string[];
  /** チーム分けのときの組（plushIds のならび） */
  teams?: string[][];
}

// ── フェーズ3 ──

/** おへやに おいた もの（x・y は へやの 大きさに たいする わりあい 0〜1） */
export interface RoomItem {
  id: string;
  kind: 'plush' | 'thing';
  /** plush なら ぬいぐるみの id、thing なら かぐの キー */
  ref: string;
  x: number;
  y: number;
  /** 大きさ（1 が ふつう） */
  scale: number;
  flip?: boolean;
}

/** みんなのおうちの へや */
export interface Room {
  id: string;
  name: string;
  /** かべ・ゆかの きせかえ（ROOM_THEMES の キー） */
  theme: string;
  order: number;
  items: RoomItem[];
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

/** おしゃれやさんの ようふく・こもの */
export interface Clothing {
  id: string;
  name: string;
  /** ぼうし・ふく・リボン… */
  type: string;
  photoIds: string[];
  /** もちぬし（null は みんなの もの） */
  ownerId: string | null;
  /** きられる子（から なら だれでも） */
  wearableIds: string[];
  memo: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

/** びょういん・びよういんの おせわの きろく */
export interface CareLog {
  id: string;
  date: FuzzyDate;
  /** おふろ・ブラッシング・しゅうり… */
  kind: string;
  plushIds: string[];
  photoIds: string[];
  comment: string;
  /** つぎの おせわの よてい日（`YYYY-MM-DD`） */
  nextDate: string | null;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

/** ものがたりの ひとまとまり（だれの 場面かで しゃしんを 出す） */
export interface StoryPart {
  text: string;
  plushIds: string[];
}

/** 作った おはなし（つくりばなし。プロフィールや かんけいは かえない） */
export interface Story {
  id: string;
  title: string;
  genre: string;
  castIds: string[];
  parts: StoryPart[];
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

/** 新聞の きじ。real は 登録じょうほうから、fiction は つくりばなし */
export interface Article {
  id: string;
  kind: 'real' | 'fiction';
  size: 'top' | 'mid' | 'small';
  icon: string;
  headline: string;
  body: string;
  plushIds: string[];
  photoId?: string;
}

/** ぬいぐるみ新聞 1 ごう */
export interface Newspaper {
  id: string;
  /** 発行日（`YYYY-MM-DD`） */
  day: string;
  no: number;
  /** とくべつごう（手で 作った） */
  special: boolean;
  name: string;
  articles: Article[];
  favorite: boolean;
  createdAt: string;
}

/** 相関図で動かした位置（表示モードごと） */
export type MapPositions = Record<string, Record<string, { x: number; y: number }>>;

export interface Settings {
  villageName: string;
  mapPositions: MapPositions;
  /** 却下した提案（`<小さいid>|<大きいid>`） */
  rejectedPairs: string[];
  lastBackupAt: string | null;
  /** 最後のバックアップより後に変更があったか */
  dirtySinceBackup: boolean;
  nextResidentNo: number;
  sampleLoaded: boolean;
  /** ルーレットから一時的に外している子 */
  drawExcluded: string[];
  /** ルーレットで決めた「今日のしゅやく」（その日だけ有効） */
  starOverride: { day: string; id: string } | null;
  /** おいわいの演出を見せた日（`YYYY-MM-DD`） */
  celebratedDay: string;
  /** 効果音 */
  sound: boolean;
  /** 新聞の 名前 */
  paperName: string;
  /** 新聞が とどく 演出を 見た 日 */
  paperSeenDay: string;
  /** はじめの へやを 用意したか（ぜんぶ けしても また 出てこないように） */
  roomsMade: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  villageName: 'ぬいぐるみ村',
  mapPositions: {},
  rejectedPairs: [],
  lastBackupAt: null,
  dirtySinceBackup: false,
  nextResidentNo: 1,
  sampleLoaded: false,
  drawExcluded: [],
  starOverride: null,
  celebratedDay: '',
  sound: true,
  paperName: 'ぬいぐるみ村 しんぶん',
  paperSeenDay: '',
  roomsMade: false,
};

export function emptyCharacter(): Character {
  return {
    gender: '',
    age: '',
    personality: [],
    likeFoods: [],
    dislikeFoods: [],
    likes: [],
    dislikes: [],
    skills: [],
    hobbies: [],
    catchphrase: '',
    dream: '',
    job: '',
    charmPoint: '',
    secret: '',
    free: '',
  };
}

/** 名前だけ入った新しいぬいぐるみ（id・番号はストアでつける） */
export function blankPlush(): Omit<Plush, 'id' | 'residentNo' | 'createdAt' | 'updatedAt'> {
  return {
    name: '',
    nickname: '',
    species: '',
    birthday: {},
    welcomeDate: {},
    welcomePlace: '',
    welcomeMethod: '',
    maker: '',
    size: '',
    memo: '',
    mainPhotoId: null,
    photoIds: [],
    favorite: false,
    groups: [],
    character: emptyCharacter(),
    customFields: [],
  };
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
