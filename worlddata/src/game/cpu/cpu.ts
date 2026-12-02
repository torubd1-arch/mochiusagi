// CPU の思考ロジック。外部AIは使わず、ゲーム内のアルゴリズムだけで動く。
// 入力は PlayerView（相手の未公開情報を含まない）と公開データのみ。
import type { DataSet } from '../../data/dataset';
import { viablePool } from '../battle/topics';
import { bestAssignment } from '../battle/scoring';
import type { CpuLevel, Topic } from '../battle/types';
import { PICK_SIZE } from '../battle/types';
import type { PlayerView } from '../battle/view';
import type { Rng } from '../rng';

type Estimator = (card: string, topicIndex: number) => number;

/** NORMAL：レーダーチャートと各国の得意分野から相性を推定（実際の数値は見ない） */
function radarEstimator(data: DataSet, topics: Topic[], rng: Rng, noise: number): Estimator {
  const cache = new Map<string, number>();
  return (card, t) => {
    const key = `${card}:${t}`;
    let v = cache.get(key);
    if (v === undefined) {
      const topic = topics[t];
      const stat = data.stat(topic.statId);
      const axis = data.meta.categoryAxis[stat.cat];
      const c = data.country(card);
      let base = 50;
      if (axis) {
        const r = c.radar[axis];
        base = r ?? 50;
        // 面積・人口系のお題は「規模」をそのまま使う。率（%）のお題は規模の影響が小さいので平均に寄せる
        if (stat.unit === '%' || stat.unit.includes('/')) base = 50 + (base - 50) * 0.3;
      }
      if (topic.reverse) base = 100 - base;
      v = base + (rng.next() * 2 - 1) * noise;
      cache.set(key, v);
    }
    return v;
  };
}

/**
 * HARD：自分のカードについては実際の統計を知っている「物知り」として、
 * 対戦に使える国（公開情報から求まる）の中で相手のカードに勝つ確率を推定する。
 * 相手の手札は未知なので、公開済みカードと自分の手札を除いた国を相手候補とみなす。
 */
function knowledgeEstimator(data: DataSet, view: PlayerView): Estimator {
  const pool = viablePool(data, view.topics.map((t) => t.statId));
  const known = new Set([...view.myHand, ...view.opponentUsed]);
  const opponents = pool.filter((iso) => !known.has(iso));
  const cache = new Map<string, number>();
  return (card, t) => {
    const key = `${card}:${t}`;
    let p = cache.get(key);
    if (p === undefined) {
      const topic = view.topics[t];
      const mine = data.value(topic.statId, card);
      if (mine === undefined || opponents.length === 0) p = 0;
      else {
        let win = 0;
        for (const o of opponents) {
          const ov = data.value(topic.statId, o) as number;
          if (ov === mine) win += 0.5;
          else if (topic.reverse ? mine < ov : mine > ov) win += 1;
        }
        p = (100 * win) / opponents.length;
      }
      cache.set(key, p);
    }
    return p;
  };
}

function estimator(level: CpuLevel, data: DataSet, view: PlayerView, rng: Rng): Estimator {
  if (level === 'hard') return knowledgeEstimator(data, view);
  if (level === 'normal') return radarEstimator(data, view.topics, rng, 12);
  return radarEstimator(data, view.topics, rng, 45);
}

export function cpuSelectCards(level: CpuLevel, data: DataSet, view: PlayerView, rng: Rng): string[] {
  const hand = view.myHand;
  if (level === 'easy' && rng.next() < 0.7) return rng.shuffle(hand).slice(0, PICK_SIZE);
  const est = estimator(level, data, view, rng);
  const { assign } = bestAssignment(hand, view.topics.length, est);
  return assign.slice();
}

export function cpuPlayCard(level: CpuLevel, data: DataSet, view: PlayerView, rng: Rng): string {
  const cards = view.myRemaining;
  if (cards.length === 0) throw new Error('出せるカードがありません');
  if (level === 'easy' && rng.next() < 0.6) return rng.pick(cards);
  const est = estimator(level, data, view, rng);
  const restTopics = view.topics.slice(view.round);
  const { assign } = bestAssignment(cards, restTopics.length, (c, t) => est(c, t + view.round));
  return assign[0];
}
