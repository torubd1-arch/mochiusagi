// 解説の 読み上げに つかう 文を ぜんぶ あつめる（問題を たくさん 作って、出てくる 文を 重ならないように 集める）
import { ALL_SKILLS, LEVELS } from '../src/gen/index';
import { makeRng } from '../src/core/rng';

export function collectSpeech(tries = 3000): Set<string> {
  const out = new Set<string>();
  for (const def of ALL_SKILLS) {
    for (const lv of LEVELS) {
      for (let seed = 1; seed <= tries; seed++) {
        try {
          const q = def.gen(makeRng(seed * 7919 + lv), lv);
          for (const l of q.explain.lines) out.add(l);
          out.add(q.explain.answerText);
        } catch {
          /* その レベルでは 作れない 技能 */
        }
      }
    }
  }
  return out;
}

if (process.env.VOICE_LINES_MAIN) {
  const s = collectSpeech(Number(process.argv[2] ?? 3000));
  console.log(s.size);
  for (const x of s) console.log(x);
}
