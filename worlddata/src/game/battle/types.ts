export type ModeId = 'standard' | 'intro' | 'maniac' | 'agri' | 'resource' | 'economy' | 'random';
export type CpuLevel = 'easy' | 'normal' | 'hard';
export type PlayerIndex = 0 | 1;

export interface Topic {
  statId: string;
  /** true のとき「少ない方が勝ち」 */
  reverse: boolean;
}

export interface PlayerInfo {
  name: string;
  isCpu: boolean;
}

export interface RoundResult {
  round: number;
  topic: Topic;
  cards: [string, string];
  values: [number, number];
  /** null は引き分け */
  winner: PlayerIndex | null;
  /** 0〜100。対戦に使える国の中での百分位の差（圧勝・僅差の判定用） */
  gap: number;
}

export type Phase = 'intro' | 'select' | 'play' | 'reveal' | 'finished';

export interface BattleState {
  version: 1;
  dataVersion: string;
  seed: number;
  mode: ModeId;
  kind: 'pvp' | 'cpu';
  cpuLevel?: CpuLevel;
  players: [PlayerInfo, PlayerInfo];
  topics: Topic[];
  /** お題成立のための候補国数（全お題でデータのある国） */
  poolSize: number;
  hands: [string[], string[]];
  selected: [string[] | null, string[] | null];
  /** 現在ラウンドで確定したカード（公開前は相手に見せない） */
  pending: [string | null, string | null];
  round: number;
  phase: Phase;
  activePlayer: PlayerIndex;
  results: RoundResult[];
  /** 対戦時の値のスナップショット（データ更新後も判定が変わらないように保持） */
  snapshot: Record<string, Record<string, number>>;
  /** 対戦に使える国の中での百分位（0〜100、逆転ルール反映済み）。CPU・演出用 */
  strength: Record<string, number[]>;
  startedAt: string;
  recorded?: boolean;
}

export type BattleAction =
  | { type: 'start' }
  | { type: 'confirmSelection'; player: PlayerIndex; cards: string[] }
  | { type: 'playCard'; player: PlayerIndex; card: string }
  | { type: 'nextRound' }
  | { type: 'markRecorded' };

export const ROUNDS = 7;
export const HAND_SIZE = 10;
export const PICK_SIZE = 7;
export const MIN_POOL = 20;
