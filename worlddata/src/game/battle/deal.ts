// カード配布。両者に異なる10か国を配り、潜在的な強さの差が大きすぎないように調整する。
// 完全には均等化せず、許容差以内に入った時点で止める（ランダム性と個性を残す）。
import type { Rng } from '../rng';
import { handPotential } from './scoring';
import { HAND_SIZE } from './types';

export interface DealResult {
  hands: [string[], string[]];
  potentials: [number, number];
  swaps: number;
}

/** 許容差：7お題×100点＝700点満点に対して */
export const BALANCE_TOLERANCE = 30;

export function dealHands(pool: string[], strength: Record<string, number[]>, nTopics: number, rng: Rng): DealResult {
  if (pool.length < HAND_SIZE * 2) throw new Error('配布できる国が不足しています');
  const picked = rng.shuffle(pool).slice(0, HAND_SIZE * 2);
  const a = picked.slice(0, HAND_SIZE);
  const b = picked.slice(HAND_SIZE);
  const pot = (h: string[]) => handPotential(h, strength, nTopics);
  let pa = pot(a);
  let pb = pot(b);
  let swaps = 0;
  for (let iter = 0; iter < 200 && Math.abs(pa - pb) > BALANCE_TOLERANCE; iter++) {
    const i = rng.int(HAND_SIZE);
    const j = rng.int(HAND_SIZE);
    const na = a.slice();
    const nb = b.slice();
    [na[i], nb[j]] = [nb[j], na[i]];
    const qa = pot(na);
    const qb = pot(nb);
    if (Math.abs(qa - qb) < Math.abs(pa - pb)) {
      a.splice(0, HAND_SIZE, ...na);
      b.splice(0, HAND_SIZE, ...nb);
      pa = qa;
      pb = qb;
      swaps++;
    }
  }
  return { hands: [a, b], potentials: [pa, pb], swaps };
}
