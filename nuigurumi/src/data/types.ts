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
}

export const DEFAULT_SETTINGS: Settings = {
  villageName: 'ぬいぐるみ村',
  mapPositions: {},
  rejectedPairs: [],
  lastBackupAt: null,
  dirtySinceBackup: false,
  nextResidentNo: 1,
  sampleLoaded: false,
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
