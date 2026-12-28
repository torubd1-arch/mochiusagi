// 検索と 回答（ルールモード）。選んだコーチの 承認済みカードに 書いてあることだけで 組み立てる
import { THEME_LABEL } from './options';
import { Advice, type AppData, type Card, type Questionnaire, type Source } from './types';

export const MAX_CARDS = 5;

/** 検索の差し替え口（将来 ベクトル検索にできる） */
export interface KnowledgeRepository {
  candidates(coachId: string, q: Questionnaire): Card[];
}
/** 回答の作り手の差し替え口（将来 AI を足すときは ここを実装し、validateAdvice を必ず通す） */
export interface AdviceEngine {
  advise(data: AppData, coachId: string, q: Questionnaire): Advice;
}

/** 入力から 症状タグを作る。左右は利き打ちを考える */
export function symptomsOf(q: Questionnaire): string[] {
  const dominant = q.handed === 'right' ? '右' : '左';
  const out = new Set<string>();
  const side = (d: string, same: string, other: string) => out.add(d === dominant ? same : other);
  for (const m of q.misses) {
    if (m === '右に外れる') side('右', 'プッシュ', 'プル');
    else if (m === '左に外れる') side('左', 'プッシュ', 'プル');
    else if (m === '引っかけ') { out.add('プル'); out.add('フック'); } else out.add(m);
  }
  if (q.theme === 'shot' || q.theme === 'basic') {
    if (q.startDir === '左' || q.startDir === '右') side(q.startDir, 'プッシュ', 'プル');
    if (q.curve === '左' || q.curve === '右') side(q.curve, 'スライス', 'フック');
  }
  return [...out];
}

const freeText = (q: Questionnaire) => [q.lies.join('\n'), q.detail, q.conditions, q.thought, q.tried, q.change, q.distance, q.carryRun].join('\n');

/** カードが、症状・場所・言葉のどれかに直接当てはまるか（当てはまらなければ基本の指導） */
export function isSpecific(card: Card, q: Questionnaire): boolean {
  const symptoms = symptomsOf(q);
  const words = freeText(q);
  return card.symptomTags.some((t) => symptoms.includes(t)) || [...card.conditionTags, ...card.symptomTags].some((t) => t && words.includes(t));
}

/** カードの点数。0 は「関係がない・使えない」 */
export function scoreCard(card: Card, q: Questionnaire): number {
  const topicOk = card.topic === q.theme || (card.topic === 'basic' && q.theme === 'shot');
  if (!topicOk) return 0;
  if (card.clubTags.length && !card.clubTags.includes(q.club)) return 0;
  if (card.levelTags.length && q.level && !card.levelTags.includes(q.level)) return 0;
  const symptoms = symptomsOf(q);
  if (card.avoidTags.some((t) => symptoms.includes(t))) return 0;
  const words = freeText(q);
  const sym = card.symptomTags.filter((t) => symptoms.includes(t)).length;
  const key = [...card.conditionTags, ...card.symptomTags].filter((t) => t && words.includes(t)).length;
  const place = q.lies.join('\n');
  const lie = card.conditionTags.filter((t) => t && place.includes(t)).length;
  // 症状・条件のタグを持つカードは、どれかが合わなければ出さない。タグのないカードはテーマ共通の指導
  if ((card.symptomTags.length || card.conditionTags.length) && !isSpecific(card, q)) return 0;
  return 1 + sym * 10 + key * 3 + lie * 20 + card.priority / 10;
}

export function retrieve(cards: Card[], coachId: string, q: Questionnaire): Card[] {
  const usable = cards
    .filter((c) => c.coachId === coachId && c.status === 'approved')
    .map((c) => ({ c, s: scoreCard(c, q) }))
    .filter((x) => x.s > 0);
  // 直接当てはまる資料があれば、基本の指導は混ぜない
  const specific = usable.filter((x) => isSpecific(x.c, q));
  return (specific.length ? specific : usable)
    .sort((a, b) => b.s - a.s || b.c.priority - a.c.priority || a.c.id.localeCompare(b.c.id))
    .slice(0, MAX_CARDS)
    .map((x) => x.c);
}

export function formatSec(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 動画は開始秒つきのリンクにする（YouTube） */
export function sourceLink(s: Source): string {
  if (!s.url) return '';
  if (s.type !== '動画' || s.locator.startSec == null) return s.url;
  try {
    const u = new URL(s.url);
    if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(u.hostname)) u.searchParams.set('t', `${s.locator.startSec}s`);
    return u.toString();
  } catch {
    return s.url;
  }
}

function where(s: Source): string {
  const { startSec, endSec, note } = s.locator;
  const time = startSec == null ? '' : endSec == null ? `${formatSec(startSec)}〜` : `${formatSec(startSec)}〜${formatSec(endSec)}`;
  return [time, note].filter(Boolean).join(' ／ ');
}

export function observations(q: Questionnaire): string[] {
  const shot = q.theme === 'shot' || q.theme === 'basic';
  return [
    `${q.handed === 'right' ? '右' : '左'}打ち・${THEME_LABEL[q.theme]}・${q.club}`,
    q.lies.length ? `場所：${q.lies.join('、')}` : '',
    q.misses.length ? `ミス：${q.misses.join('、')}` : '',
    shot ? `打ち出し：${q.startDir}／曲がり：${q.curve}` : '',
    `頻度：${q.frequency}`,
    q.distance && `距離：${q.distance}`,
    q.carryRun && `キャリー・ラン：${q.carryRun}`,
    q.conditions && `条件：${q.conditions}`,
    q.thought && `今の意識：${q.thought}`,
    q.tried && `試したこと：${q.tried}`,
    q.change && `最近の変化：${q.change}`,
    q.detail && `くわしく：${q.detail}`,
    q.pain ? '痛みがある' : '',
  ].filter(Boolean);
}

export function followups(q: Questionnaire, found: boolean): string[] {
  const shot = q.theme === 'shot' || q.theme === 'basic';
  return [
    shot && q.startDir === '不明' ? '打ったボールは、最初にどちらへ出ますか？' : '',
    shot && q.curve === '不明' ? 'ボールは途中でどちらに曲がりますか？' : '',
    q.frequency === '不明' ? 'そのミスは、いつも出ますか？ 時々ですか？' : '',
    q.theme === 'putting' && !q.distance ? '何メートルくらいのパットで起きますか？' : '',
    q.theme === 'approach' && !q.distance ? '何ヤードを狙ったときに起きますか？' : '',
    !q.conditions && !q.lies.length ? '傾斜・芝・距離など、起きやすい条件はありますか？' : '',
    !found && !q.detail ? '困っている場面を、言葉でくわしく教えてください。' : '',
  ].filter(Boolean).slice(0, 3);
}

/** ルールモードの回答 */
export function adviseByRules(data: AppData, coachId: string, q: Questionnaire): Advice {
  const cards = retrieve(data.cards, coachId, q);
  const source = (c: Card) => data.sources.find((s) => s.id === c.sourceId && s.coachId === coachId);
  const top = cards.find((c) => c.recommendedAction.trim());
  const drillCard = [top, ...cards].find((c) => c?.drill.trim());
  const cautions = [...new Set(cards.filter((c) => c.avoidWhen.trim()).map((c) => `次の場合は当てはまりません：${c.avoidWhen}`))];
  if (cards.length && q.handed === 'left') cautions.unshift('資料は右打ちの人に向けた書き方です。左右を入れ替えて読んでください。');
  if (cards.length && !cards.some((c) => isSpecific(c, q))) cautions.unshift('この悩みに直接答える資料はまだありません。このコーチの基本の指導を出しています。');
  if (q.pain) cautions.unshift('痛みがあるときは無理に練習しないでください。痛みが続く場合は、医療機関などに相談してください。');
  const advice: Advice = {
    observations: observations(q),
    hypotheses: cards.filter((c) => c.hypothesis.trim()).map((c) => ({ text: c.hypothesis, sourceIds: [c.id] })),
    priorityAction: top ? { text: top.recommendedAction, sourceIds: [top.id] } : null,
    drill: drillCard && !q.pain ? { method: drillCard.drill, reps: drillCard.drillReps || '不明（資料に記載なし）', success: drillCard.drillSuccess || '不明（資料に記載なし）', sourceIds: [drillCard.id] } : null,
    otherConditions: cards.filter((c) => c !== top && c.recommendedAction.trim() && c.applicableWhen.trim())
      .map((c) => ({ text: `${c.applicableWhen}：${c.recommendedAction}`, sourceIds: [c.id] })),
    cautions,
    followupQuestions: followups(q, cards.length > 0),
    sources: cards.map((c) => {
      const s = source(c);
      return { cardId: c.id, summary: c.summary, title: s?.title ?? '（資料なし）', type: s?.type ?? '', url: s ? sourceLink(s) : '', where: s ? where(s) : '', checkedAt: s?.checkedAt ?? '' };
    }),
    evidenceCoverage: cards.length ? '資料あり' : '不足',
    mode: 'rules',
  };
  return advice;
}

/** 参照カードが「選んだコーチの・承認済みの・今回の候補」かを確かめる */
export function validateAdvice(value: unknown, coachId: string, candidates: Card[]): Advice | null {
  const parsed = Advice.safeParse(value);
  if (!parsed.success) return null;
  const a = parsed.data;
  const ok = new Set(candidates.filter((c) => c.coachId === coachId && c.status === 'approved').map((c) => c.id));
  const items = [...a.hypotheses, ...a.otherConditions, ...(a.priorityAction ? [a.priorityAction] : []), ...(a.drill ? [a.drill] : [])];
  if (items.some((i) => !i.sourceIds.length || i.sourceIds.some((x) => !ok.has(x)))) return null;
  if (a.sources.some((s) => !ok.has(s.cardId))) return null;
  return a;
}

export const rulesEngine: AdviceEngine = {
  advise(data, coachId, q) {
    const a = adviseByRules(data, coachId, q);
    const checked = validateAdvice(a, coachId, retrieve(data.cards, coachId, q));
    if (!checked) throw new Error('回答の検証に失敗しました');
    return checked;
  },
};
