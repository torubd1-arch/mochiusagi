// オンライン対戦の通信層。画面はこのインターフェースだけを使う。
// 本番は Supabase（supabase.ts）、自動テスト・ローカル開発はローカル疑似サーバー（local.ts）。
import type { ClientRequest, OnlineView, ServerResponse } from '../protocol';

export type ConnStatus = 'connecting' | 'connected' | 'reconnecting';

export interface RoomHandlers {
  /** ルームの状態が変わった（rev は新しい版。-1 は「念のため取り直す」） */
  onChange: (rev: number) => void;
  /** 接続中の席（0/1）の一覧 */
  onPresence: (seats: number[]) => void;
  onStatus: (s: ConnStatus) => void;
}

export interface RoomConnection {
  close(): void;
  /** 再接続を促す（画面が前面に戻ったときなど） */
  poke(): void;
}

export interface OnlineBackend {
  readonly kind: 'supabase' | 'local';
  /** 匿名ユーザーでログインする（ログイン済みならそのまま） */
  ensureUser(): Promise<string>;
  /** サーバー処理を呼ぶ。通信できなかったときは例外 */
  call(req: ClientRequest): Promise<ServerResponse>;
  /** 自分用の表示データを読む（RLS で本人の行だけ読める） */
  fetchView(roomId: string): Promise<OnlineView | null>;
  connect(roomId: string, seat: number, h: RoomHandlers): RoomConnection;
}

export class NetworkError extends Error {}
