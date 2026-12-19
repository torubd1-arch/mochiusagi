// 調整できる定数。値を変えたら、記録の比較に関わるもの（★）は COURSE_VERSION を上げること。

/** 出題構成・採点基準の版。★の値や出題配分を変えたら上げる（違う版のベストタイムは比べない） */
export const COURSE_VERSION = 1;

export const CONFIG = {
  /** 1コースの問題数（9問目までゲート、最後がボス）★ */
  QUESTIONS: 10,
  /** 誤答1回あたりのペナルティ秒数（実際には待たせず、記録に足すだけ）★ */
  PENALTY_SEC: 3,
  /** ベストタイムの対象になる初回正解数（これ未満でもクリアにはなる）★ */
  BEST_MIN_FIRST_CORRECT: 9,
  /** 次のレベルの解放：初回正解がこの数以上の完走を… */
  UNLOCK_FIRST_CORRECT: 9,
  /** …異なるこの日数で達成したら解放 */
  UNLOCK_DAYS: 2,
  /** コースの難易度の枠（導入・基礎・応用・ボスの問題数）★ */
  SLOTS: { intro: 2, basic: 4, applied: 3, boss: 1 },
  /** きょうのぼうけんの目安（新しい技能・復習・得意）。ボスは復習の枠に数える */
  DAILY_MIX: { fresh: 3, review: 4, strong: 3 },
  /** 復習の間隔（日）。誤答で最初（翌日）に戻る */
  REVIEW_INTERVALS: [1, 3, 7, 14],
  /** 演出の長さ（ミリ秒）。設定の「えんしゅつ へらす」で短くなる */
  FX: {
    countdownStep: 700,
    correct: 650,
    boss: 1100,
    reducedFactor: 0.4,
  },
  /** これより はやく まちがえたら「よく みてね」（こたえた時間・ミリ秒） */
  /** まちがえた あとの にた問題の かず（これを こえて まちがえたら 答えを 見せて つぎへ） */
  RETRY_MAX: 3,
  HASTY_MS: 1000,
  /** 「よく みてね」の あと、ボタンを おせない 時間（ミリ秒） */
  HASTY_LOCK_MS: 2000,
  /** 1かいめで せいかい この かずごとに クリスタル 1こ（ていねいボーナス） */
  CAREFUL_PER: 3,
  /** 累計で遊んだ日数の報酬 */
  PLAY_DAY_REWARDS: [3, 7, 15, 30, 50, 100],
} as const;

export type Tier = 'intro' | 'basic' | 'applied' | 'boss';
export const TIER_ORDER: Tier[] = ['intro', 'basic', 'applied', 'boss'];

/** コースの枠を並べた一覧（長さ = QUESTIONS） */
export function slotTiers(): Tier[] {
  const out: Tier[] = [];
  for (const t of TIER_ORDER) for (let i = 0; i < CONFIG.SLOTS[t]; i++) out.push(t);
  return out;
}
