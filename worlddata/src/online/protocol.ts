// オンライン対戦：クライアントとサーバー（Edge Function／ローカル疑似サーバー）で共有する型と定数。
// サーバーは各プレイヤーに「その人が見てよい情報（OnlineView）」だけを送る。
import type { PlayerView } from '../game/battle/view';
import type { ModeId, PlayerIndex } from '../game/battle/types';

export const ROOM_CODE_LENGTH = 6;
export const NAME_MAX = 12;
/** 通信切断からの復帰猶予（秒） */
export const GRACE_SECONDS = 5 * 60;
/** 終了済み・放置ルームを削除するまでの時間（時間） */
export const ROOM_TTL_HOURS = 24;
/** 7枚の選抜の制限時間（秒）。対戦開始（お題の公開）から数える */
export const SELECT_SECONDS = 90;
/** 各ラウンドのカード選択の制限時間（秒） */
export const PLAY_SECONDS = 30;
/** 時間切れの自動決定をサーバーが受け付けるまでの猶予（秒）。本人の端末からの自動送信を優先するため */
export const TIMEOUT_GRACE_SECONDS = 3;

export type RoomStatus = 'lobby' | 'playing' | 'finished' | 'closed';
export type EndReason = 'complete' | 'resign' | 'disconnect';

export interface OnlinePlayer {
  seat: PlayerIndex;
  name: string;
  ready: boolean;
  /** 再戦の希望（希望するモード。未回答は null） */
  rematch: ModeId | null;
  /** ルームから退出済み（対戦終了後） */
  left: boolean;
}

export interface OnlineView {
  roomId: string;
  code: string;
  /** 変更のたびに増える番号（古い情報で上書きしないため） */
  rev: number;
  status: RoomStatus;
  mode: ModeId;
  /** 同じルームでの対戦番号（再戦で増える） */
  matchNo: number;
  me: PlayerIndex;
  isHost: boolean;
  players: OnlinePlayer[];
  dataVersion: string | null;
  startedAt: string | null;
  /** 対戦中・終了後のプレイヤー視点の情報（相手の手札・未公開カードは含まない） */
  battle: PlayerView | null;
  /** 対戦が終わった理由と、降参・切断で負けた席 */
  end: { reason: EndReason; loser: PlayerIndex | null } | null;
  expiresAt: string;
  /** 選抜・カード選択の締め切り（ISO 時刻）。時間制限のない場面や旧サーバーでは null/未定義 */
  deadline?: string | null;
}

export type ClientRequest =
  | { action: 'create'; name: string; mode: ModeId }
  | { action: 'join'; code: string; name: string }
  | { action: 'ready'; roomId: string; ready: boolean }
  | { action: 'start'; roomId: string }
  | { action: 'select'; roomId: string; matchNo: number; cards: string[] }
  | { action: 'play'; roomId: string; matchNo: number; round: number; card: string }
  | { action: 'ack'; roomId: string; matchNo: number; round: number }
  | { action: 'resign'; roomId: string; matchNo: number }
  | { action: 'claimAbandon'; roomId: string; matchNo: number }
  /** 締め切りを過ぎても決めていない人のカードを、サーバーがランダムに決める */
  | { action: 'timeout'; roomId: string; matchNo: number; phase: 'select' | 'play'; round: number }
  | { action: 'rematch'; roomId: string; mode: ModeId | null }
  | { action: 'leave'; roomId: string }
  | { action: 'ping'; roomId: string }
  | { action: 'view'; roomId: string };

export type ActionName = ClientRequest['action'];

export interface ServerOk {
  ok: true;
  roomId?: string;
  view?: OnlineView;
  /** claimAbandon が早すぎたときの残り秒数 */
  waitSeconds?: number;
}

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'BAD_REQUEST'
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'EXPIRED'
  | 'FULL'
  | 'CLOSED'
  | 'NOT_MEMBER'
  | 'NOT_HOST'
  | 'NOT_READY'
  | 'NAME_TAKEN'
  | 'BAD_STATE'
  | 'INVALID_MOVE'
  | 'STALE'
  | 'TOO_EARLY'
  | 'MODE_UNAVAILABLE'
  | 'SERVER_ERROR';

export interface ServerError {
  ok: false;
  error: ErrorCode;
  message: string;
  waitSeconds?: number;
}

export type ServerResponse = ServerOk | ServerError;

/** 利用者向けのエラーメッセージ */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  UNAUTHORIZED: '接続の確認ができませんでした。ページを再読み込みしてください。',
  BAD_REQUEST: '入力内容を確認してください。',
  RATE_LIMITED: '操作が多すぎます。しばらく待ってからもう一度お試しください。',
  NOT_FOUND: 'そのルームは見つかりません。ルームコードを確認してください。',
  EXPIRED: 'このルームは有効期限が切れています。新しいルームを作ってください。',
  FULL: 'このルームは満員です（2人まで）。',
  CLOSED: 'このルームは閉じられました。',
  NOT_MEMBER: 'このルームの参加者ではありません。',
  NOT_HOST: 'ルームを作った人だけが操作できます。',
  NOT_READY: '2人とも準備完了になってから開始できます。',
  NAME_TAKEN: '相手と同じ名前は使えません。別の名前にしてください。',
  BAD_STATE: 'いまはその操作ができません。画面を最新の状態にします。',
  INVALID_MOVE: 'そのカードは使えません。',
  STALE: '画面の情報が古くなっています。最新の状態にします。',
  TOO_EARLY: '相手の復帰を待っています。',
  MODE_UNAVAILABLE: 'その対戦モードは現在のデータでは遊べません。',
  SERVER_ERROR: 'サーバーでエラーが起きました。しばらくしてからお試しください。',
};

export function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // 制御文字を除き、前後の空白を取る
  // eslint-disable-next-line no-control-regex
  const n = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (n.length < 1 || [...n].length > NAME_MAX) return null;
  return n;
}

export function isRoomCode(x: unknown): x is string {
  return typeof x === 'string' && /^[0-9]{6}$/.test(x);
}

export function isUuid(x: unknown): x is string {
  return typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
}
