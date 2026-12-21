import { createContext, useContext } from 'react';
import type { Question } from '../core/question';
import type { Mode, SessionState } from '../game/session';
import type { SaveData } from '../store/data';
import type { FinishResult } from '../store/progress';

export interface GameSetup {
  mode: Mode;
  courseId: string;
  questions: Question[];
  /** 中断からの再開 */
  restored?: SessionState;
  /** れんしゅうの確認：おわったら もどる画面 */
  back?: Screen;
}

export type Screen =
  | { name: 'home' }
  | { name: 'worlds' }
  | { name: 'game'; setup: GameSetup }
  | { name: 'result'; result: FinishResult; setup: GameSetup }
  | { name: 'checkDone'; correct: number; total: number; back: Screen }
  | { name: 'practice'; tab?: string }
  | { name: 'records' }
  | { name: 'parent' }
  | { name: 'settings' }
  | { name: 'collection' }
  | { name: 'zukan' }
  | { name: 'learn'; lesson?: string };

export interface AppCtx {
  data: SaveData;
  update: (fn: (d: SaveData) => SaveData) => void;
  go: (s: Screen) => void;
  today: string;
  /** 演出の長さに かける係数（へらす設定で小さく） */
  fx: (ms: number) => number;
}

export const Ctx = createContext<AppCtx | null>(null);
export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('no ctx');
  return c;
}
