// 選択肢（画面とエンジンで共通）

/** 標準の資料（library.ts）の版。資料を足したら上げる */
export const LIBRARY_VERSION = 1;

export const THEMES = ['shot', 'approach', 'putting', 'basic'] as const;
export const THEME_LABEL: Record<(typeof THEMES)[number], string> = {
  shot: 'ショット', approach: 'アプローチ', putting: 'パッティング', basic: 'スイング基礎',
};
export const CLUBS = ['ドライバー', 'フェアウェイウッド', 'UT', 'アイアン', 'ウェッジ', 'パター'] as const;
export const LEVELS = ['初心者', '中級者', '上級者'] as const;
export const SCORES = ['〜89', '90〜99', '100〜109', '110〜'] as const;
export const START_DIRS = ['左', '真っすぐ', '右', '不明'] as const;
export const CURVES = ['左', 'ほぼなし', '右', '不明'] as const;
export const FREQUENCIES = ['いつも', '時々', '特定の条件のみ', '不明'] as const;

/** 画面で選ぶ「ミス」。テーマごとに出し分ける */
export const MISSES: Record<(typeof THEMES)[number], readonly string[]> = {
  shot: ['スライス', '引っかけ', 'ダフリ', 'トップ', 'シャンク', '薄い当たり', 'ヒール', 'トウ', '飛距離不足', '方向不安定', 'その他'],
  basic: ['スライス', '引っかけ', 'ダフリ', 'トップ', 'シャンク', '薄い当たり', 'ヒール', 'トウ', '飛距離不足', '方向不安定', 'その他'],
  approach: ['ダフリ', 'トップ', 'シャンク', '距離感', 'ショート', 'オーバー', '方向不安定', 'その他'],
  putting: ['距離感', 'ショート', 'オーバー', '左に外れる', '右に外れる', 'その他'],
};

/**
 * 指導カードの「症状タグ」。左右は利き打ちに よらない言い方にする
 * （スライス＝利き手側へ曲がる、プッシュ＝利き手側へ出る）
 */
export const SYMPTOMS = [
  'ダフリ', 'トップ', '薄い当たり', 'ヒール', 'トウ', '飛距離不足', '方向不安定',
  'スライス', 'フック', 'プッシュ', 'プル', '距離感', 'ショート', 'オーバー', 'シャンク', 'その他',
] as const;

/** ボールのある場所（指導カードの「条件のことば」と同じ言葉にする） */
export const LIES = ['つま先上がり', 'つま先下がり', '左足上がり', '左足下がり', '沈んだラフ', '浮いたラフ', 'バンカー', 'バンカーでアゴが高い', 'バンカーの目玉'] as const;

export const SOURCE_TYPES = ['動画', '記事', '書籍', 'レッスンメモ'] as const;
export const STATUS_LABEL = { draft: '下書き', approved: '承認済み', archived: '保管' } as const;
export const RESULT_LABEL = { '': '未記録', better: '改善した', same: '変わらない', worse: '悪化した' } as const;
