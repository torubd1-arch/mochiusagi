// うちの子クイズ：登録した情報から もんだいを 作る。
// 答えが 2 つ以上に なる もんだい・あいまいな もんだいは 作らない（作れないときは 出さない）。
import type { FuzzyDate, Memory, Plush, Relation, Voice } from '../data/types';
import { labelFromViewpoint } from './relations';
import { shuffle } from './random';

export type QuizMode = 'mix' | 'photo' | 'voice' | 'profile' | 'relation' | 'order';
export type QuizFormat = 'photo' | 'voice' | 'profile' | 'who' | 'first' | 'outing' | 'relation' | 'order';

export const MODE_LABELS: Record<QuizMode, string> = {
  mix: 'おまかせ',
  photo: 'しゃしん当て',
  voice: 'こえ当て',
  profile: 'プロフィール',
  relation: 'かんけい',
  order: 'おむかえじゅん',
};

const MODE_FORMATS: Record<QuizMode, QuizFormat[]> = {
  mix: ['photo', 'voice', 'profile', 'who', 'first', 'outing', 'relation', 'order'],
  photo: ['photo'],
  voice: ['voice'],
  profile: ['profile', 'who', 'first', 'outing'],
  relation: ['relation'],
  order: ['order'],
};

export interface Choice {
  key: string;
  label: string;
  /** ぬいぐるみが 答えの もんだい */
  plushId?: string;
}

export interface ChoiceQuestion {
  kind: 'choice';
  id: string;
  format: QuizFormat;
  prompt: string;
  /** しゃしんを 見せる（しゃしん当て） */
  photoId?: string;
  /** 声を きかせる（こえ当て） */
  voiceMediaId?: string;
  /** もんだいに 出てくる子（しゃしんを 小さく 出す） */
  subjectId?: string;
  choices: Choice[];
  answer: string;
}

export interface OrderQuestion {
  kind: 'order';
  id: string;
  format: 'order';
  prompt: string;
  /** ならべる子（ばらばらの じゅん） */
  items: string[];
  /** 正しい じゅん */
  answer: string[];
}

export type Question = ChoiceQuestion | OrderQuestion;

export interface QuizData {
  plushies: Plush[];
  relations: Relation[];
  memories: Memory[];
  voices: Voice[];
}

/** 答えが 合っているか */
export function judge(q: Question, answer: string | string[]): boolean {
  if (q.kind === 'choice') return typeof answer === 'string' && answer === q.answer;
  return Array.isArray(answer) && answer.length === q.answer.length && answer.every((a, i) => a === q.answer[i]);
}

// ── 日付の はば（あいまいな日付を「この日から この日の あいだ」にする） ──
function dateRange(f: FuzzyDate): [number, number] | null {
  if (!f.y) return null;
  if (f.m && f.d) {
    const t = Date.UTC(f.y, f.m - 1, f.d);
    return [t, t];
  }
  if (f.m) return [Date.UTC(f.y, f.m - 1, 1), Date.UTC(f.y, f.m, 0)];
  return [Date.UTC(f.y, 0, 1), Date.UTC(f.y, 11, 31)];
}

/** list を おむかえ順に ならべられるか（はばが 重ならないときだけ）。できれば その じゅんばん */
export function strictWelcomeOrder(list: Plush[]): Plush[] | null {
  const withRange = list.map((p) => ({ p, r: dateRange(p.welcomeDate) }));
  if (withRange.some((x) => !x.r)) return null;
  withRange.sort((a, b) => a.r![0] - b.r![0]);
  for (let i = 1; i < withRange.length; i++) if (withRange[i - 1].r![1] >= withRange[i].r![0]) return null;
  return withRange.map((x) => x.p);
}

/** 名前が ほかの子と かぶっていない子だけ（名前で えらぶ もんだいが あいまいに ならないように） */
function uniqueNamed(plushies: Plush[]): Plush[] {
  const count = new Map<string, number>();
  for (const p of plushies) count.set(p.name.trim(), (count.get(p.name.trim()) ?? 0) + 1);
  return plushies.filter((p) => p.name.trim() && count.get(p.name.trim()) === 1);
}

function plushChoices(answer: Plush, others: Plush[], n: number, rng: () => number): Choice[] | null {
  if (others.length < n - 1) return null;
  const picked = shuffle(rng, others).slice(0, n - 1);
  return shuffle(rng, [answer, ...picked]).map((p) => ({ key: p.id, label: p.name, plushId: p.id }));
}

function valueChoices(answer: string, wrong: string[], n: number, rng: () => number): Choice[] | null {
  const uniq = [...new Set(wrong.filter((w) => w && w !== answer))];
  if (uniq.length < n - 1) return null;
  const picked = shuffle(rng, uniq).slice(0, n - 1);
  return shuffle(rng, [answer, ...picked]).map((v) => ({ key: v, label: v }));
}

type Field = { key: 'likeFoods' | 'hobbies' | 'skills' | 'likes'; ask: string; who: string };
const LIST_FIELDS: Field[] = [
  { key: 'likeFoods', ask: 'すきな 食べものは どれ？', who: 'が すきな 食べものなのは だれ？' },
  { key: 'hobbies', ask: 'しゅみは どれ？', who: 'が しゅみなのは だれ？' },
  { key: 'skills', ask: 'とくいなことは どれ？', who: 'が とくいなのは だれ？' },
  { key: 'likes', ask: 'すきなことは どれ？', who: 'が すきなのは だれ？' },
];

/** すきな食べもの・しゅみ・とくいなこと・すきなこと ぜんぶ */
function allOf(p: Plush): string[] {
  return LIST_FIELDS.flatMap((f) => p.character[f.key]);
}

/** すべての 作れる もんだい（format ごと） */
function candidates(data: QuizData, format: QuizFormat, n: number, rng: () => number): Question[] {
  const named = uniqueNamed(data.plushies);
  const byId = new Map(data.plushies.map((p) => [p.id, p]));
  const out: Question[] = [];
  switch (format) {
    case 'photo':
      for (const p of named) {
        if (!p.mainPhotoId) continue;
        // ほかの子と 同じ しゃしんを つかっている子は 出さない
        if (data.plushies.some((o) => o !== p && o.mainPhotoId === p.mainPhotoId)) continue;
        const ch = plushChoices(p, named.filter((o) => o !== p), n, rng);
        if (ch) out.push({ kind: 'choice', id: 'photo-' + p.id, format, prompt: 'この しゃしんは だれでしょう？', photoId: p.mainPhotoId, choices: ch, answer: p.id });
      }
      break;
    case 'voice':
      for (const v of data.voices) {
        const p = byId.get(v.plushId);
        if (!p || !named.includes(p)) continue;
        const ch = plushChoices(p, named.filter((o) => o !== p), n, rng);
        if (ch) out.push({ kind: 'choice', id: 'voice-' + v.id, format, prompt: 'この こえは だれの こえ？', voiceMediaId: v.mediaId, choices: ch, answer: p.id });
      }
      break;
    case 'profile':
      for (const p of named) {
        for (const f of LIST_FIELDS) {
          const mine = p.character[f.key];
          if (!mine.length) continue;
          const answer = mine[Math.floor(rng() * mine.length)];
          // ほかの子の 答えから まちがいを えらぶ（この子の すきなもの・とくいなことに あるものは 入れない）
          const wrong = data.plushies.filter((o) => o !== p).flatMap((o) => o.character[f.key]).filter((w) => !allOf(p).includes(w));
          const ch = valueChoices(answer, wrong, n, rng);
          if (ch) out.push({ kind: 'choice', id: `profile-${f.key}-${p.id}`, format, prompt: `${p.name}の ${f.ask}`, subjectId: p.id, choices: ch, answer });
        }
        if (p.species.trim()) {
          const wrong = data.plushies.map((o) => o.species.trim()).filter((s) => s && s !== p.species.trim());
          const ch = valueChoices(p.species.trim(), wrong, n, rng);
          if (ch) out.push({ kind: 'choice', id: 'profile-species-' + p.id, format, prompt: `${p.name}は なんの どうぶつ？`, subjectId: p.id, choices: ch, answer: p.species.trim() });
        }
      }
      break;
    case 'who':
      // 「○○が とくいなのは だれ？」：○○が すきなもの・とくいなことに ある子が 1 にんだけの とき
      for (const f of LIST_FIELDS) {
        const owners = new Map<string, Plush[]>();
        for (const p of data.plushies) for (const v of p.character[f.key]) owners.set(v, [...(owners.get(v) ?? []), p]);
        for (const [v, ps] of owners) {
          if (ps.length !== 1 || !named.includes(ps[0])) continue;
          if (data.plushies.some((o) => o !== ps[0] && allOf(o).includes(v))) continue;
          const ch = plushChoices(ps[0], named.filter((o) => o !== ps[0]), n, rng);
          if (ch) out.push({ kind: 'choice', id: `who-${f.key}-${v}`, format, prompt: `「${v}」${f.who}`, choices: ch, answer: ps[0].id });
        }
      }
      for (const p of named) {
        const c = p.character.catchphrase.trim();
        if (!c || data.plushies.some((o) => o !== p && o.character.catchphrase.trim() === c)) continue;
        const ch = plushChoices(p, named.filter((o) => o !== p), n, rng);
        if (ch) out.push({ kind: 'choice', id: 'who-catch-' + p.id, format, prompt: `「${c}」が 口ぐせなのは だれ？`, choices: ch, answer: p.id });
      }
      break;
    case 'first': {
      // n にんの 中で いちばん 早く 来た子（はっきり 分かる くみあわせだけ）
      const dated = named.filter((p) => p.welcomeDate.y);
      for (let tries = 0; tries < 12 && dated.length >= n; tries++) {
        const group = shuffle(rng, dated).slice(0, n);
        const order = strictWelcomeOrder(group);
        if (!order) continue;
        const id = 'first-' + group.map((p) => p.id).sort().join(',');
        if (out.some((q) => q.id === id)) continue;
        out.push({ kind: 'choice', id, format, prompt: 'この中で いちばん 早く おうちに 来たのは だれ？', choices: shuffle(rng, group).map((p) => ({ key: p.id, label: p.name, plushId: p.id })), answer: order[0].id });
      }
      break;
    }
    case 'order': {
      const k = Math.min(4, Math.max(3, n));
      const dated = named.filter((p) => p.welcomeDate.y);
      for (let tries = 0; tries < 12 && dated.length >= k; tries++) {
        const group = shuffle(rng, dated).slice(0, k);
        const order = strictWelcomeOrder(group);
        if (!order) continue;
        const id = 'order-' + group.map((p) => p.id).sort().join(',');
        if (out.some((q) => q.id === id)) continue;
        out.push({ kind: 'order', id, format: 'order', prompt: 'おうちに 来た じゅんに ならべよう（早い 子から）', items: shuffle(rng, group).map((p) => p.id), answer: order.map((p) => p.id) });
      }
      break;
    }
    case 'outing':
      for (const m of data.memories) {
        if (!m.title.trim()) continue;
        const inside = m.plushIds.map((id) => byId.get(id)).filter((p): p is Plush => !!p && named.includes(p));
        if (!inside.length) continue;
        const p = inside[Math.floor(rng() * inside.length)];
        const ch = plushChoices(p, named.filter((o) => !m.plushIds.includes(o.id)), n, rng);
        if (ch) out.push({ kind: 'choice', id: `outing-${m.id}`, format, prompt: `「${m.title}」の とき、いっしょに いた子は だれ？`, choices: ch, answer: p.id });
      }
      break;
    case 'relation':
      for (const r of data.relations) {
        const viewer = byId.get(r.to);
        const target = byId.get(r.from);
        if (!viewer || !target || !named.includes(target)) continue;
        const label = labelFromViewpoint(r, viewer.id, target);
        // viewer から見て 同じ よびかたに なる子を ぜんぶ 集める（2 にん以上なら 出さない）
        const same = new Set<string>();
        for (const o of data.relations) {
          if (o.from !== viewer.id && o.to !== viewer.id) continue;
          const otherId = o.from === viewer.id ? o.to : o.from;
          if (labelFromViewpoint(o, viewer.id, byId.get(otherId)) === label) same.add(otherId);
        }
        if (same.size !== 1) continue;
        const ch = plushChoices(target, named.filter((o) => o.id !== viewer.id && !same.has(o.id)), n, rng);
        if (ch) out.push({ kind: 'choice', id: `rel-${r.id}`, format, prompt: `${viewer.name}の ${label}は だれ？`, subjectId: viewer.id, choices: ch, answer: target.id });
      }
      break;
  }
  return out;
}

/** そのモードで 作れる もんだいの 数 */
export function availableCount(data: QuizData, mode: QuizMode, choices: number): number {
  const rng = () => 0.5;
  return MODE_FORMATS[mode].reduce((s, f) => s + candidates(data, f, choices, rng).length, 0);
}

/** count もん 作る。しゅるいが かたよらないように 順番に とる。足りなければ 少なくなる */
export function makeQuiz(data: QuizData, mode: QuizMode, count: number, choices: 2 | 4, rng: () => number): Question[] {
  const pools = shuffle(rng, MODE_FORMATS[mode])
    .map((f) => shuffle(rng, candidates(data, f, choices, rng)))
    .filter((p) => p.length);
  const out: Question[] = [];
  const used = new Set<string>();
  while (out.length < count && pools.some((p) => p.length)) {
    for (const p of pools) {
      const q = p.shift();
      if (q && !used.has(q.id)) {
        used.add(q.id);
        out.push(q);
        if (out.length >= count) break;
      }
    }
  }
  return shuffle(rng, out);
}

/** いちばん 長く つづけて 正かいした 数 */
export function longestStreak(results: boolean[]): number {
  let best = 0;
  let cur = 0;
  for (const r of results) {
    cur = r ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}
