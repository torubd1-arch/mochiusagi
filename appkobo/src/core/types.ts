// マイアプリ工房：データの型と表示名

export type AppStatus = 'idea' | 'design' | 'dev' | 'done' | 'hold' | 'archived';
export type IdeaCategory = 'feature' | 'ui' | 'effect' | 'bug' | 'tech' | 'money' | 'other';
export type IdeaStatus = 'todo' | 'consider' | 'doing' | 'done' | 'hold';
/** 星1〜3。null は未評価 */
export type Stars = 1 | 2 | 3 | null;

export const APP_STATUS: { id: AppStatus; label: string; emoji: string }[] = [
  { id: 'idea', label: '構想中', emoji: '💭' },
  { id: 'design', label: '設計中', emoji: '📐' },
  { id: 'dev', label: '開発中', emoji: '🔨' },
  { id: 'done', label: '制作済み', emoji: '🎉' },
  { id: 'hold', label: '保留', emoji: '⏸️' },
  { id: 'archived', label: 'アーカイブ', emoji: '📦' },
];
export const IDEA_CATEGORY: { id: IdeaCategory; label: string; emoji: string }[] = [
  { id: 'feature', label: '新機能', emoji: '✨' },
  { id: 'ui', label: 'UI改善', emoji: '🎨' },
  { id: 'effect', label: '演出', emoji: '🎆' },
  { id: 'bug', label: '不具合修正', emoji: '🐛' },
  { id: 'tech', label: '技術改善', emoji: '🔧' },
  { id: 'money', label: '収益化', emoji: '💰' },
  { id: 'other', label: 'その他', emoji: '📝' },
];
export const IDEA_STATUS: { id: IdeaStatus; label: string; emoji: string }[] = [
  { id: 'todo', label: '未着手', emoji: '🌱' },
  { id: 'consider', label: '検討中', emoji: '🤔' },
  { id: 'doing', label: '実装中', emoji: '🔨' },
  { id: 'done', label: '完了', emoji: '✅' },
  { id: 'hold', label: '保留', emoji: '⏸️' },
];
export const RATINGS = [
  { key: 'want', label: 'やりたい度', emoji: '🔥', hint: '自分がどれだけ実装したいか' },
  { key: 'effect', label: '効果', emoji: '🌟', hint: 'アプリの魅力・便利さがどれだけ上がるか' },
  { key: 'easy', label: 'お手軽度', emoji: '⚡', hint: 'どれだけ短時間で作れそうか' },
] as const;
export type RatingKey = (typeof RATINGS)[number]['key'];

export const label = {
  appStatus: (s: AppStatus) => APP_STATUS.find((x) => x.id === s)?.label ?? s,
  ideaStatus: (s: IdeaStatus) => IDEA_STATUS.find((x) => x.id === s)?.label ?? s,
  category: (c: IdeaCategory | null) => (c ? IDEA_CATEGORY.find((x) => x.id === c)?.label ?? c : '未分類'),
};

interface Base {
  id: string;
  /** 登録日時（ISO） */
  createdAt: string;
  /** 最終更新日時（ISO） */
  updatedAt: string;
}

/** アプリ（新規構想も制作済みも同じ形） */
export interface AppRec extends Base {
  name: string;
  status: AppStatus;
  /** アーカイブ前のステータス（復元用） */
  prevStatus: AppStatus | null;
  /** 絵文字アイコン */
  emoji: string | null;
  /** アイコン画像（画像ID） */
  iconImage: string | null;
  /** テーマカラー（#rrggbb） */
  color: string | null;
  screenshots: string[];
  summary: string;
  concept: string;
  /** 機能案（新規構想用） */
  features: string;
  /** 参考情報 */
  references: string;
  category: string;
  tags: string[];
  publicUrl: string;
  repoUrl: string;
  tech: string;
  specUrl: string;
  memo: string;
  /** 完成日（YYYY-MM-DD） */
  completedAt: string | null;
}

/** 改修アイデア（1アプリに1件。共通アイデアの紐づけも、アプリごとに1件持つ） */
export interface Idea extends Base {
  /** 所属アプリ */
  appId: string;
  /** 共通アイデアから作ったもの（タイトル・説明などは共通アイデア側を使う） */
  commonId: string | null;
  title: string;
  detail: string;
  category: IdeaCategory | null;
  want: Stars;
  effect: Stars;
  easy: Stars;
  status: IdeaStatus;
  refUrls: string[];
  images: string[];
  tags: string[];
  /** 完了日（YYYY-MM-DD） */
  doneAt: string | null;
  /** 受信箱から振り分けたとき、そのメモの ID */
  fromInbox: string | null;
}

/** 共通改修アイデア（複数アプリに紐づく。進み具合は各アプリの Idea が持つ） */
export interface CommonIdea extends Base {
  title: string;
  detail: string;
  category: IdeaCategory | null;
  want: Stars;
  effect: Stars;
  easy: Stars;
  refUrls: string[];
  tags: string[];
  fromInbox: string | null;
}

/** 受信箱のメモ（所属がまだ決まっていない） */
export interface InboxItem extends Base {
  title: string;
  memo: string;
}

/** 画像の情報（本体は端末の保存領域とストレージ） */
export interface ImageMeta extends Base {
  mime: string;
  width: number;
  height: number;
  size: number;
}

export type Kind = 'app' | 'idea' | 'common' | 'inbox' | 'image';
export interface KindMap {
  app: AppRec;
  idea: Idea;
  common: CommonIdea;
  inbox: InboxItem;
  image: ImageMeta;
}
export const KINDS: Kind[] = ['app', 'idea', 'common', 'inbox', 'image'];

/** 保存・同期の単位 */
export interface Rec<K extends Kind = Kind> {
  id: string;
  kind: K;
  data: KindMap[K];
  deleted: boolean;
  updatedAt: string;
}

/** 画面が使う まとまった状態（削除されたものは含まない） */
export interface State {
  apps: Map<string, AppRec>;
  ideas: Map<string, Idea>;
  commons: Map<string, CommonIdea>;
  inbox: Map<string, InboxItem>;
  images: Map<string, ImageMeta>;
}

export function emptyState(): State {
  return { apps: new Map(), ideas: new Map(), commons: new Map(), inbox: new Map(), images: new Map() };
}
