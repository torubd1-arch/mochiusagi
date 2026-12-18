// 時計の国（時刻・時間）。1時間 = 60分、1日 = 24時間。同じ日の中だけ（日をまたぐ計算・秒はあつかわない）
import type { Rng } from '../core/rng';
import type { ChoiceOption } from '../core/question';
import { fmtClock12, fmtClockAmPm, fmtDuration, fromMin, q, q2, toMin, type ClockTime, type Qty } from '../core/units';
import { slot, type Plan, type SkillDef } from './types';
import { choice3, choice3Visual, compareDraft, groupsOf, orderDraft, type Draft } from './util';

const next12 = (h: number) => (h % 12) + 1;
const prev12 = (h: number) => ((h + 10) % 12) + 1;

function clockVisual(t: ClockTime, label?: string) {
  return { type: 'clock' as const, time: t, label };
}

function hourHint(t: ClockTime): string[] {
  const h = t.h % 12 || 12;
  if (t.m === 0) return [`みじかい はり → ${h}時`, '長い はりが 12 → ちょうど'];
  return [`みじかい はり → ${h}時`, `長い はり → ${t.m}分`];
}

function readClock(rng: Rng, kind: 'hour' | 'half' | 'five' | 'minute'): Draft {
  const h = rng.int(1, 12);
  let m = 0;
  if (kind === 'half') m = 30;
  if (kind === 'five') m = rng.pick([5, 10, 15, 20, 25, 35, 40, 45, 50, 55]);
  if (kind === 'minute') m = rng.pick([...Array(60).keys()].filter((x) => x % 5 !== 0));
  const t = { h, m };
  const correct = fmtClock12(t);
  const pool: string[] = [];
  if (kind === 'hour') pool.push(fmtClock12({ h: next12(h), m: 0 }), fmtClock12({ h: prev12(h), m: 0 }), fmtClock12({ h, m: 30 }));
  if (kind === 'half') pool.push(fmtClock12({ h: next12(h), m: 30 }), fmtClock12({ h, m: 0 }), fmtClock12({ h: prev12(h), m: 30 }));
  if (kind === 'five') {
    // 長い はりの さす すうじを そのまま「分」と よむ まちがい、みじかい はりの よみまちがい
    pool.push(fmtClock12({ h, m: m / 5 }), fmtClock12({ h: next12(h), m }), fmtClock12({ h, m: m >= 30 ? m - 5 : m + 5 }));
  }
  if (kind === 'minute') {
    pool.push(fmtClock12({ h, m: m > 1 ? m - 1 : m + 2 }), fmtClock12({ h: m >= 30 ? next12(h) : prev12(h), m }), fmtClock12({ h, m: m < 58 ? m + 1 : m - 2 }));
  }
  const c = choice3(rng, correct, pool);
  return {
    kind: 'choice', key: `read:${h}:${m}`, prompt: '時計は 何時何分？', visual: clockVisual(t), ...c,
    explain: { lines: hourHint(t), visual: clockVisual(t), answerText: correct },
  };
}

function matchClock(rng: Rng): Draft {
  const h = rng.int(1, 12);
  const m = rng.pick([5, 10, 15, 20, 25, 35, 40, 45, 50, 55]);
  const t = { h, m };
  const opt = (tt: ClockTime): ChoiceOption => ({ label: fmtClock12(tt), visual: clockVisual(tt) });
  // まちがい：みじかい はりと 長い はりを とりちがえた時計、時の よみちがい
  const swapped = { h: m / 5, m: (h % 12) * 5 };
  const wrongs = [swapped, { h: next12(h), m }, { h: prev12(h), m }]
    .filter((w) => fmtClock12(w) !== fmtClock12(t))
    .filter((w, i, arr) => arr.findIndex((x) => fmtClock12(x) === fmtClock12(w)) === i);
  const c = choice3Visual(rng, opt(t), wrongs.map(opt));
  return {
    kind: 'choice', key: `match:${h}:${m}`, prompt: `「${fmtClock12(t)}」の 時計は どれ？`, ...c,
    explain: { lines: hourHint(t), visual: clockVisual(t), answerText: fmtClock12(t) },
  };
}

function setClock(rng: Rng, level: number): Draft {
  if (level >= 3) {
    const start = { h: rng.int(1, 11), m: rng.pick([10, 20, 30, 40, 50]) };
    const d = rng.pick([10, 20, 30, 40]);
    const target = fromMin(toMin(start) + d);
    return {
      kind: 'clockSet', key: `setafter:${start.h}:${start.m}:${d}`, prompt: `今は ${fmtClock12(start)}。${d}分後に はりを 合わせよう`,
      target, start, step: 5,
      explain: { lines: [`長い はりを ${d}分 すすめる。`], visual: { type: 'clockSpan', from: start, to: target, label: `${d}分` }, answerText: fmtClock12(target) },
    };
  }
  const target = { h: rng.int(1, 12), m: rng.pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]) };
  const start = { h: target.h === 12 ? 3 : 12, m: 0 };
  return {
    kind: 'clockSet', key: `set:${target.h}:${target.m}`, prompt: `時計の はりを ${fmtClock12(target)} に 合わせよう`,
    target, start, step: 5,
    explain: { lines: hourHint(target), visual: clockVisual(target), answerText: fmtClock12(target) },
  };
}

function orderTimes(rng: Rng): Draft {
  const h = rng.int(1, 9);
  const base = h * 60;
  const offs = rng.shuffle([0, 5, 10, 15, 20, 25, 30, 40, 50, 55, 65, 70, 80, 90, 100, 110, 120]).slice(0, 3).sort((a, b) => a - b);
  const times = offs.map((o) => fromMin(base + o));
  const shown = rng.shuffle(times.map((t, i) => ({ t, i })));
  const answer = [0, 1, 2].map((rank) => shown.findIndex((s) => s.i === rank));
  return {
    kind: 'order', key: `ordt:${offs.join(',')}:${h}`, prompt: '早い 時こくの じゅんに タップしよう（同じ 日の 午前）',
    items: shown.map((s) => fmtClock12(s.t)), answer,
    hint: { type: 'clocks', items: shown.map((s) => ({ time: s.t, label: fmtClock12(s.t) })) },
    explain: {
      lines: ['先に「時」、同じなら「分」を くらべる。'],
      visual: { type: 'clocks', items: times.map((t) => ({ time: t, label: fmtClock12(t) })) },
      answerText: times.map(fmtClock12).join(' → '),
    },
  };
}

function hToM(rng: Rng): Draft {
  const v = rng.int(0, 3);
  if (v <= 2) {
    const n = v + 1;
    const c = choice3(rng, `${n * 60}分`, [`${n * 100}分`, `${n * 30}分`, `${n * 10}分`, `${n * 24}分`]);
    return {
      kind: 'choice', key: `h2m:${n}`, prompt: `${n}時間は 何分？`, ...c, hint: groupsOf('時間', n, '分'),
      explain: { lines: ['1時間 = 60分', ...(n > 1 ? [`60分が ${n}つ。`] : [])], visual: groupsOf('時間', n, '分'), answerText: `${n * 60}分` },
    };
  }
  const c = choice3(rng, '2時間', ['12時間', '20時間', '1時間']);
  return {
    kind: 'choice', key: 'm2h:120', prompt: '120分は 何時間？', ...c, hint: groupsOf('時間', 2, '分'),
    explain: { lines: ['60分 = 1時間', '120分は 60分が 2つ。'], visual: groupsOf('時間', 2, '分'), answerText: '2時間' },
  };
}

function dayHours(rng: Rng): Draft {
  const v = rng.int(0, 2);
  if (v === 0) {
    const c = choice3(rng, '24時間', ['12時間', '60時間', '10時間']);
    return { kind: 'choice', key: 'day:24', prompt: '1日は 何時間？', ...c, hint: { type: 'dayline', time: { h: 12, m: 0 }, label: '正午' }, explain: { lines: ['午前 12時間 + 午後 12時間'] , visual: { type: 'dayline', time: { h: 12, m: 0 }, label: '正午' }, answerText: '24時間' } };
  }
  const which = v === 1 ? '午前' : '午後';
  const c = choice3(rng, '12時間', ['24時間', '6時間', '60時間']);
  return {
    kind: 'choice', key: `day:${which}`, prompt: `${which}は 何時間？`, ...c, hint: { type: 'dayline', time: { h: 12, m: 0 }, label: '正午' },
    explain: { lines: ['1日 = 午前 12時間 + 午後 12時間'], visual: { type: 'dayline', time: { h: 12, m: 0 }, label: '正午' }, answerText: '12時間' },
  };
}

function mToHm(rng: Rng): Draft {
  const n = rng.pick([70, 80, 90, 100, 110, 130, 150]);
  const h = Math.floor(n / 60);
  const m = n % 60;
  if (rng.chance(0.5)) {
    const c = choice3(rng, fmtDuration(n), [fmtDuration(n + 10), fmtDuration(n - 10), `${Math.floor(n / 10)}時間${n % 10 ? `${n % 10}分` : ''}`]);
    return {
      kind: 'choice', key: `m2hm:${n}`, prompt: `${n}分は 何時間何分？`, ...c,
      explain: { lines: ['60分 = 1時間', `${n}分 = ${Array(h).fill('60分').join(' と ')} と ${m}分`], visual: groupsOf('時間', h, '分', { u: '分', n: m }), answerText: fmtDuration(n) },
    };
  }
  const c = choice3(rng, `${n}分`, [`${h * 100 + m}分`, `${n + 10}分`, `${n - 10}分`, `${h + m}分`]);
  return {
    kind: 'choice', key: `hm2m:${n}`, prompt: `${fmtDuration(n)}は 何分？`, ...c,
    explain: { lines: ['1時間 = 60分', `${h * 60}分 + ${m}分`], visual: groupsOf('時間', h, '分', { u: '分', n: m }), answerText: `${n}分` },
  };
}

const AMPM = [
  { emoji: '🍚', what: 'あさごはん', t: { h: 7, m: 0 } },
  { emoji: '🏫', what: 'がっこうに つく', t: { h: 8, m: 10 } },
  { emoji: '🍪', what: 'おやつ', t: { h: 15, m: 0 } },
  { emoji: '🛁', what: 'おふろ', t: { h: 19, m: 30 } },
  { emoji: '🌙', what: 'ねる 時間', t: { h: 21, m: 0 } },
  { emoji: '⚽', what: 'こうえんで あそぶ', t: { h: 16, m: 30 } },
  { emoji: '🌞', what: 'おひる（お日さまが いちばん たかい）', t: { h: 12, m: 0 } },
];

function amPm(rng: Rng): Draft {
  const it = rng.pick(AMPM);
  const correct = fmtClockAmPm(it.t);
  const flip = { h: (it.t.h + 12) % 24, m: it.t.m };
  const pool = it.t.h === 12 && it.t.m === 0 ? ['午前6時', '午後6時', '午前0時'] : [fmtClockAmPm(flip), '正午', fmtClockAmPm({ h: it.t.h, m: it.t.m === 0 ? 30 : 0 })];
  const c = choice3(rng, correct, pool);
  const lines = it.t.h === 12 && it.t.m === 0
    ? ['昼の 12時が「正午」。']
    : [it.t.h < 12 ? '正午より 前 → 午前' : '正午より 後 → 午後'];
  return {
    kind: 'choice', key: `ampm:${it.what}`, prompt: `${it.what}。時計は ${fmtClock12(it.t)}。正しい 言い方は？`, ...c,
    visual: { type: 'scene', emoji: it.emoji, caption: `${it.what}（${fmtClock12(it.t)}）` },
    explain: { lines, visual: { type: 'dayline', time: it.t, label: it.what }, extra: clockVisual(it.t, correct), answerText: correct },
  };
}

function durInput(rng: Rng): Draft {
  const v = rng.int(0, 2);
  if (v === 0) {
    const n = rng.int(2, 3);
    return { kind: 'number', key: `din:${n}h`, prompt: '□に 入る 数は？', before: `${n}時間 =`, after: '分', answer: n * 60, explain: { lines: ['1時間 = 60分'], visual: groupsOf('時間', n, '分'), answerText: `${n * 60}分` } };
  }
  if (v === 1) {
    const m = rng.pick([10, 15, 20, 30, 40, 45, 50]);
    return { kind: 'number', key: `din:1h${m}`, prompt: '□に 入る 数は？', before: `1時間${m}分 =`, after: '分', answer: 60 + m, explain: { lines: ['1時間 = 60分', `60分 + ${m}分`], visual: groupsOf('時間', 1, '分', { u: '分', n: m }), answerText: `${60 + m}分` } };
  }
  return { kind: 'number', key: 'din:day', prompt: '□に 入る 数は？', before: '1日 =', after: '時間', answer: 24, explain: { lines: ['1日 = 24時間'], visual: { type: 'dayline', time: { h: 12, m: 0 }, label: '正午' }, answerText: '24時間' } };
}

function durQty(min: number, style: 'hm' | 'm'): Qty {
  if (style === 'm' || min < 60) return q(min, '分');
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? q(h, '時間') : q2(h, '時間', m, '分');
}

function orderDur(rng: Rng, level: number): Draft {
  if (level <= 2) {
    const a = rng.pick([20, 30, 40, 50]);
    const c = rng.pick([70, 80, 90, 100, 110]);
    return orderDraft(rng, [q(a, '分'), q(1, '時間'), q(c, '分')], `ordd2:${a}:${c}`);
  }
  const x = 60 + rng.pick([5, 10, 15, 20]);
  const y = x + rng.pick([-10, -5, 5, 10]);
  const z = rng.pick([100, 110, 120]);
  return orderDraft(rng, [durQty(x, 'hm'), q(y, '分'), durQty(z, 'hm')], `ordd3:${x}:${y}:${z}`);
}

function elapsed(rng: Rng): Draft {
  const startMin = rng.int(6, 16) * 60 + rng.pick([0, 10, 20, 30]);
  const d = rng.pick([10, 20, 30, 40, 50, 60, 90, 120]);
  const t1 = fromMin(startMin);
  const t2 = fromMin(startMin + d);
  const scene = rng.pick([['いえを でた', 'えきに ついた'], ['べんきょうを はじめた', 'おわった'], ['こうえんに ついた', 'かえった']]);
  // 「時刻」の答え（つぎの 時刻）と まちがえないように、時刻も まぎれこませる
  const c = choice3(rng, fmtDuration(d), [fmtDuration(d + 10), fmtDuration(d === 10 ? 20 : d - 10), fmtClock12(t2)]);
  return {
    kind: 'choice', key: `elap:${startMin}:${d}`, prompt: `${fmtClock12(t1)}に ${scene[0]}。${fmtClock12(t2)}に ${scene[1]}。かかった 時間は？`, ...c,
    visual: { type: 'clocks', items: [{ time: t1, label: scene[0] }, { time: t2, label: scene[1] }] },
    explain: {
      lines: ['長い はりが すすんだ 分だけ。'],
      visual: d <= 60
        ? { type: 'clockSpan', from: t1, to: t2, label: fmtDuration(d) }
        : { type: 'clocks', items: [{ time: t1, label: fmtClock12(t1) }, { time: t2, label: fmtClock12(t2) }] },
      extra: d <= 60
        ? { type: 'clocks', items: [{ time: t1, label: fmtClock12(t1) }, { time: t2, label: fmtClock12(t2) }] }
        : groupsOf('時間', Math.floor(d / 60), '分', { u: '分', n: d % 60 }),
      answerText: fmtDuration(d),
    },
  };
}

function afterBefore(rng: Rng): Draft {
  const t = { h: rng.int(2, 10), m: rng.pick([0, 10, 20, 30, 40, 50]) };
  const d = rng.pick([10, 20, 30, 40]);
  const after = rng.chance(0.65);
  const r = fromMin(toMin(t) + (after ? d : -d));
  const wrong = [fromMin(toMin(t) + (after ? -d : d)), fromMin(toMin(r) + 10), fromMin(toMin(r) - 10)].map(fmtClock12);
  const c = choice3(rng, fmtClock12(r), [...wrong, fmtDuration(d)]);
  const word = after ? '後' : '前';
  return {
    kind: 'choice', key: `ab:${t.h}:${t.m}:${after ? '+' : '-'}${d}`, prompt: `${fmtClock12(t)}の ${d}分${word}の 時こくは？`, visual: clockVisual(t), ...c,
    explain: {
      lines: [`長い はりを ${d}分 ${after ? 'すすめる' : 'もどす'}。`],
      visual: after ? { type: 'clockSpan', from: t, to: r, label: `${d}分` } : { type: 'clockSpan', from: r, to: t, label: `${d}分` },
      extra: { type: 'clocks', items: [{ time: t, label: `いま ${fmtClock12(t)}` }, { time: r, label: `${d}分${word} ${fmtClock12(r)}` }] },
      answerText: fmtClock12(r),
    },
  };
}

function compareDur(rng: Rng): Draft {
  const same = rng.chance(0.3);
  const v = rng.int(0, 2);
  let a: Qty, b: Qty;
  if (v === 0) {
    a = q(1, '時間');
    b = q(same ? 60 : rng.pick([50, 70, 80, 90]), '分');
  } else if (v === 1) {
    const m = rng.pick([10, 20, 30]);
    a = q2(1, '時間', m, '分');
    b = q(same ? 60 + m : 60 + m + rng.pick([-10, 10, 20]), '分');
  } else {
    a = q(2, '時間');
    b = q(same ? 120 : rng.pick([100, 110, 130, 150]), '分');
  }
  if (rng.chance(0.5)) [a, b] = [b, a];
  return compareDraft(a, b, `cmpd:${a.parts.map((p) => p.n + p.u).join('')}|${b.parts.map((p) => p.n + p.u).join('')}`);
}

export const CLOCK_SKILLS: SkillDef[] = [
  { id: 'clock.read.hour', world: 'clock', name: '時計を よむ（ちょうど）', gen: (r) => readClock(r, 'hour') },
  { id: 'clock.read.half', world: 'clock', name: '時計を よむ（30分）', gen: (r) => readClock(r, 'half') },
  { id: 'clock.read.five', world: 'clock', name: '時計を よむ（5分きざみ）', gen: (r) => readClock(r, 'five') },
  { id: 'clock.read.minute', world: 'clock', name: '時計を よむ（1分きざみ）', gen: (r) => readClock(r, 'minute') },
  { id: 'clock.match', world: 'clock', name: '時こくと 時計を あわせる', gen: (r) => matchClock(r) },
  { id: 'clock.set', world: 'clock', name: 'はりを うごかして あわせる', gen: (r, lv) => setClock(r, lv) },
  { id: 'clock.order.time', world: 'clock', name: '時こくの じゅんばん', gen: (r) => orderTimes(r) },
  { id: 'clock.dur.h_to_m', world: 'clock', name: '1時間 = 60分', gen: (r) => hToM(r) },
  { id: 'clock.dur.day', world: 'clock', name: '1日 = 24時間', gen: (r) => dayHours(r) },
  { id: 'clock.dur.m_to_hm', world: 'clock', name: '90分 = 1時間30分', gen: (r) => mToHm(r) },
  { id: 'clock.ampm', world: 'clock', name: '午前・午後・正午', gen: (r) => amPm(r) },
  { id: 'clock.dur.input', world: 'clock', name: '時間の かきかえ（かずを いれる）', gen: (r) => durInput(r) },
  { id: 'clock.order.dur', world: 'clock', name: '時間の 長さを ならべる', gen: (r, lv) => orderDur(r, lv) },
  { id: 'clock.elapsed', world: 'clock', name: 'かかった 時間', gen: (r) => elapsed(r) },
  { id: 'clock.after', world: 'clock', name: '〜分後・〜分前の 時こく', gen: (r) => afterBefore(r) },
  { id: 'clock.compare.dur', world: 'clock', name: '時間の 長さくらべ', gen: (r) => compareDur(r) },
];

export const CLOCK_PLAN: Plan = {
  1: [
    ...slot('intro', 'clock.read.hour', 'clock.read.half'),
    ...slot('basic', 'clock.read.five', 'clock.match', 'clock.read.five', 'clock.read.half'),
    ...slot('applied', 'clock.read.minute', 'clock.match', 'clock.read.minute'),
    ...slot('boss', 'clock.order.time'),
  ],
  2: [
    ...slot('intro', 'clock.read.five', 'clock.match'),
    ...slot('basic', 'clock.dur.h_to_m', 'clock.dur.day', 'clock.dur.m_to_hm', 'clock.ampm'),
    ...slot('applied', 'clock.dur.input', 'clock.ampm', 'clock.set'),
    ...slot('boss', 'clock.order.dur'),
  ],
  3: [
    ...slot('intro', 'clock.dur.h_to_m', 'clock.read.minute'),
    ...slot('basic', 'clock.elapsed', 'clock.after', 'clock.elapsed', 'clock.after'),
    ...slot('applied', 'clock.compare.dur', 'clock.set', 'clock.compare.dur'),
    ...slot('boss', 'clock.order.dur'),
  ],
};
