// うんどうかい：しゅもくの ルールと しあいの すすみかた（DOM に さわらない純粋なロジック。tests/ で テストする）
//
// どの しゅもくも「あかぐみ → しろぐみ」の じゅんに 1ターンずつ こうたいで すすむ。
// 1ラウンド ＝ あか・しろ 1ターンずつ。きまった ラウンドが おわるか、ゴールした チームが 出た ラウンドの おわりに しゅもく しゅうりょう。
// （あかが 先に ゴールしても、しろも そのラウンドは ふれるので ふこうへいに ならない）

export const TEAMS = [
  { key: 'red', name: 'あかぐみ', short: 'あか' },
  { key: 'white', name: 'しろぐみ', short: 'しろ' },
];

export const CPU_NAME = 'ロボくん';
export const MAX_PLAYERS = 4;
export const NAME_MAX = 8;

// ===== サイコロ =====

/** 再現できる 乱数（テスト用）。seed が同じなら 同じ目が出る */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const d6 = (rng) => 1 + Math.floor(rng() * 6);
export const rollDice = (rng, n) => Array.from({ length: n }, () => d6(rng));
const sum = (a) => a.reduce((x, y) => x + y, 0);

/** 走る しゅもく：6は ころんで 0 */
export const runValue = (dice) => sum(dice.map((v) => (v === 6 ? 0 : v)));

/** 「3m20cm」 */
export function cmText(cm) {
  const m = Math.floor(cm / 100);
  const c = cm % 100;
  if (!m) return `${c}cm`;
  return c ? `${m}m${c}cm` : `${m}m`;
}

// ===== しゅもく =====

const SHOGAI_OBSTACLES = [
  { key: 'net', name: 'あみくぐり', need: 4, icon: '🕸️' },
  { key: 'beam', name: 'へいきんだい', need: 6, icon: '🪵' },
  { key: 'box', name: 'とびばこ', need: 7, icon: '📦' },
  { key: 'bread', name: 'パンくい', need: 5, icon: '🥐' },
];
const RELAY_DICE = [2, 2, 2, 3];
const RELAY_RUNNERS = ['1そう', '2そう', '3そう', 'アンカー'];

/** ふりなおし つきの「ふる → すすむ／ふりなおす」の 2だんかい */
function rollOrReroll(s, id, rng, n, done) {
  if (id === 'roll') {
    s.dice = rollDice(rng, n);
    s.rolled = s.dice.map((_, i) => i);
    s.phase = 'decide';
    return false;
  }
  if (id === 'reroll') {
    if (s.rerolled) return false;
    s.dice = rollDice(rng, n);
    s.rolled = s.dice.map((_, i) => i);
    s.rerolled = true;
    done(); // ふりなおしたら その目で きまり
    return true;
  }
  if (id === 'go') {
    s.rolled = [];
    done();
    return true;
  }
  return false;
}

export const EVENTS = [
  {
    id: 'kakekko',
    name: 'かけっこ',
    icon: '🏃',
    points: 10,
    goal: 20,
    maxRounds: 10,
    rules: [
      'サイコロを 2こ ふって、出た目の 数だけ すすむよ。',
      '6が出たら ころんじゃって、その目は 0！',
      'いやな 目なら 1かいだけ ふりなおせるよ。',
      'さきに ゴールした 組の かち！',
    ],
    newTeam: () => ({ pos: 0, falls: 0 }),
    raw: (t) => t.pos,
    rawText: (t) => `${t.pos}マス`,
    actions(s) {
      if (s.phase === 'ready') return [{ id: 'roll', label: '🎲 サイコロを ふる', main: true }];
      const v = runValue(s.dice);
      return [
        { id: 'go', label: `🏃 ${v}マス すすむ`, main: true },
        { id: 'reroll', label: '🔄 ふりなおす', disabled: s.rerolled },
      ];
    },
    apply(s, id, rng) {
      const t = s.teams[s.turn];
      return rollOrReroll(s, id, rng, 2, () => {
        const from = t.pos;
        const v = runValue(s.dice);
        const falls = s.dice.filter((d) => d === 6).length;
        t.pos += v;
        t.falls += falls;
        s.last = { kind: 'run', team: s.turn, from, to: t.pos, falls };
        s.msg = falls ? `ころんじゃった！ でも ${v}マス すすんだ` : `${v}マス すすんだ！`;
        if (t.pos >= this.goal) s.msg = 'ゴール！';
      });
    },
    marks: (s) => s.dice.map((d) => (d === 6 ? 'bad' : 'ok')),
    cpu: (s) => (s.phase === 'ready' ? 'roll' : !s.rerolled && runValue(s.dice) <= 4 ? 'reroll' : 'go'),
    finished(s) {
      return s.teams.some((t) => t.pos >= this.goal) || s.round > this.maxRounds;
    },
  },
  {
    id: 'tamairi',
    name: '玉入れ',
    icon: '🧺',
    points: 10,
    rounds: 3,
    balls: 6,
    rules: [
      'サイコロ 6こが 玉だよ。いっぺんに なげよう！',
      '1・2・3が 出た 玉は かごに 入るよ。',
      '3かいずつ なげて、かごに たくさん 入った 組の かち！',
    ],
    newTeam: () => ({ balls: 0, throws: [] }),
    raw: (t) => t.balls,
    rawText: (t) => `${t.balls}こ`,
    record: { unit: (v) => `${v}こ` },
    actions: () => [{ id: 'throw', label: '⚪ 玉を なげる！', main: true }],
    apply(s, id, rng) {
      if (id !== 'throw') return false;
      const t = s.teams[s.turn];
      s.dice = rollDice(rng, this.balls);
      s.rolled = s.dice.map((_, i) => i);
      const hits = s.dice.filter((d) => d <= 3).length;
      t.balls += hits;
      t.throws.push(hits);
      s.last = { kind: 'throw', team: s.turn, hits, misses: this.balls - hits, total: t.balls };
      s.msg = hits ? `${hits}こ 入った！` : 'ざんねん、ぜんぶ はずれ…';
      return true;
    },
    marks: (s) => s.dice.map((d) => (d <= 3 ? 'hit' : 'miss')),
    cpu: () => 'throw',
    finished(s) {
      return s.round > this.rounds;
    },
  },
  {
    id: 'shogai',
    name: 'しょうがいぶつ きょうそう',
    icon: '🚧',
    points: 10,
    obstacles: SHOGAI_OBSTACLES,
    maxRounds: 12,
    rules: [
      'じゅんばんに 4つの しょうがいぶつが あるよ。',
      'サイコロ 2こを ふって、ごうけいが 「〇いじょう」なら クリア！',
      'おなじ目が 2こ そろったら（ゾロ目）、2つ いっきに クリア！',
      'さきに ゴールした 組の かち！',
    ],
    newTeam: () => ({ at: 0, miss: 0 }),
    raw: (t) => t.at,
    rawText(t) {
      return t.at >= this.obstacles.length ? 'ゴール' : `${t.at}こ クリア`;
    },
    actions(s) {
      const o = this.obstacles[Math.min(s.teams[s.turn].at, this.obstacles.length - 1)];
      return [{ id: 'roll', label: `🎲 ${o.name}（${o.need}いじょう）`, main: true }];
    },
    apply(s, id, rng) {
      if (id !== 'roll') return false;
      const t = s.teams[s.turn];
      const o = this.obstacles[t.at];
      s.dice = rollDice(rng, 2);
      s.rolled = [0, 1];
      const total = sum(s.dice);
      const ok = total >= o.need;
      const zoro = s.dice[0] === s.dice[1];
      const from = t.at;
      if (ok) t.at = Math.min(this.obstacles.length, t.at + (zoro ? 2 : 1));
      else t.miss++;
      s.need = o.need;
      s.last = { kind: 'obstacle', team: s.turn, from, to: t.at, ok, zoro, total };
      if (!ok) s.msg = `${total}… ${o.name}で つまずいた！`;
      else if (t.at >= this.obstacles.length) s.msg = zoro && t.at - from === 2 ? 'ゾロ目で いっきに ゴール！' : 'ゴール！';
      else s.msg = zoro && t.at - from === 2 ? `ゾロ目！ 2つ いっきに クリア！` : `${o.name} クリア！`;
      return true;
    },
    marks: (s) => s.dice.map(() => (s.last?.ok ? 'ok' : 'bad')),
    cpu: () => 'roll',
    finished(s) {
      return s.teams.some((t) => t.at >= this.obstacles.length) || s.round > this.maxRounds;
    },
  },
  {
    id: 'softball',
    name: 'ボールなげ',
    icon: '⚾',
    points: 10,
    rounds: 3,
    rules: [
      'サイコロ 3こを ふって、ごうけい × 3m とぶよ。',
      '3こ ぜんぶ おなじ目なら、きょりが 2ばい！',
      'いやな 目なら 1かいだけ ふりなおせるよ。',
      '3かい なげて、いちばん とおくまで とんだ 組の かち！',
    ],
    newTeam: () => ({ throws: [], best: 0 }),
    raw: (t) => t.best,
    rawText: (t) => `${t.best}m`,
    record: { unit: (v) => `${v}m` },
    distance(dice) {
      const d = sum(dice) * 3;
      return dice.every((v) => v === dice[0]) ? d * 2 : d;
    },
    actions(s) {
      if (s.phase === 'ready') return [{ id: 'roll', label: '🎲 サイコロを ふる', main: true }];
      return [
        { id: 'go', label: `⚾ なげる！（${this.distance(s.dice)}m）`, main: true },
        { id: 'reroll', label: '🔄 ふりなおす', disabled: s.rerolled },
      ];
    },
    apply(s, id, rng) {
      const t = s.teams[s.turn];
      return rollOrReroll(s, id, rng, 3, () => {
        const m = this.distance(s.dice);
        const super_ = s.dice.every((v) => v === s.dice[0]);
        t.throws.push(m);
        const isBest = m > t.best;
        t.best = Math.max(t.best, m);
        s.last = { kind: 'ball', team: s.turn, m, best: t.best, super: super_ };
        s.msg = super_ ? `スーパーなげ！ ${m}m！` : isBest && t.throws.length > 1 ? `${m}m！ じこベスト！` : `${m}m とんだ！`;
      });
    },
    marks(s) {
      const same = s.dice.length && s.dice.every((v) => v === s.dice[0]);
      return s.dice.map(() => (same ? 'hit' : 'ok'));
    },
    cpu(s) {
      return s.phase === 'ready' ? 'roll' : !s.rerolled && sum(s.dice) < 10 ? 'reroll' : 'go';
    },
    finished(s) {
      return s.round > this.rounds;
    },
  },
  {
    id: 'habatobi',
    name: 'はばとび',
    icon: '🦘',
    points: 10,
    rounds: 3,
    maxRun: 5,
    rules: [
      '「じょそう」で サイコロを 1こずつ ふるよ。',
      '「ジャンプ！」で、それまでの ごうけい × 20cm とぶよ。',
      'でも 6が出たら ファウル！ その回は 0に なっちゃう。',
      'どこで とぶかが だいじ！ 3かいで いちばん とおくまで とんだ 組の かち！',
    ],
    newTeam: () => ({ jumps: [], best: 0 }),
    raw: (t) => t.best,
    rawText: (t) => cmText(t.best),
    record: { unit: cmText },
    actions(s) {
      const cm = sum(s.run) * 20;
      return [
        { id: 'run', label: s.run.length ? '🏃 もっと じょそう' : '🏃 じょそう スタート', main: !s.run.length, disabled: s.run.length >= this.maxRun },
        { id: 'jump', label: s.run.length ? `🦘 ジャンプ！（${cmText(cm)}）` : '🦘 ジャンプ！', main: s.run.length > 0, disabled: !s.run.length },
      ];
    },
    apply(s, id, rng) {
      const t = s.teams[s.turn];
      if (id === 'run' && s.run.length < this.maxRun) {
        const d = d6(rng);
        s.run.push(d);
        s.dice = [...s.run];
        s.rolled = [s.run.length - 1];
        s.phase = 'decide';
        if (d === 6) {
          t.jumps.push(0);
          s.last = { kind: 'foul', team: s.turn, steps: s.run.length };
          s.msg = 'ファウル！ 6が 出ちゃった…';
          return true;
        }
        s.last = { kind: 'step', team: s.turn, steps: s.run.length };
        s.msg = `じょそう ${s.run.length}ほ目… ${cmText(sum(s.run) * 20)}まで とべそう`;
        return false;
      }
      if (id === 'jump' && s.run.length) {
        const cm = sum(s.run) * 20;
        t.jumps.push(cm);
        const isBest = cm > t.best;
        t.best = Math.max(t.best, cm);
        s.rolled = [];
        s.last = { kind: 'jump', team: s.turn, cm, steps: s.run.length, best: t.best };
        s.msg = isBest && t.jumps.length > 1 ? `${cmText(cm)}！ じこベスト！` : `${cmText(cm)} とんだ！`;
        return true;
      }
      return false;
    },
    marks: (s) => s.dice.map((d) => (d === 6 ? 'bad' : 'ok')),
    cpu(s) {
      if (!s.run.length) return 'run';
      return sum(s.run) >= 9 || s.run.length >= 3 ? 'jump' : 'run';
    },
    finished(s) {
      return s.round > this.rounds;
    },
  },
  {
    id: 'relay',
    name: 'リレー',
    icon: '🏁',
    points: 20,
    legs: RELAY_DICE,
    runners: RELAY_RUNNERS,
    rules: [
      '4人で バトンを つなぐよ。アンカーは サイコロが 3こ！',
      'サイコロの 目の 数だけ すすむよ。6が出たら ころんで 0！',
      '1人 1かいだけ ふりなおせるよ。',
      'さいごの しゅもく。かつと 20てん！',
    ],
    newTeam: () => ({ pos: 0, legs: [] }),
    raw: (t) => t.pos,
    rawText: (t) => `${t.pos}マス`,
    actions(s) {
      const leg = Math.min(s.round, this.legs.length) - 1;
      if (s.phase === 'ready') return [{ id: 'roll', label: `🎲 ${this.runners[leg]}、サイコロを ふる`, main: true }];
      return [
        { id: 'go', label: `🏃 ${runValue(s.dice)}マス すすむ`, main: true },
        { id: 'reroll', label: '🔄 ふりなおす', disabled: s.rerolled },
      ];
    },
    apply(s, id, rng) {
      const t = s.teams[s.turn];
      const leg = s.round - 1;
      return rollOrReroll(s, id, rng, this.legs[leg], () => {
        const from = t.pos;
        const v = runValue(s.dice);
        const falls = s.dice.filter((d) => d === 6).length;
        t.pos += v;
        t.legs.push(v);
        s.last = { kind: 'run', team: s.turn, from, to: t.pos, falls, leg };
        const next = leg < this.legs.length - 1 ? ` ${this.runners[leg + 1]}に バトンタッチ！` : ' ゴール！';
        s.msg = (falls ? `ころんじゃった！ ${v}マス。` : `${v}マス すすんだ！`) + next;
      });
    },
    marks: (s) => s.dice.map((d) => (d === 6 ? 'bad' : 'ok')),
    cpu(s) {
      if (s.phase === 'ready') return 'roll';
      const n = s.dice.length;
      return !s.rerolled && runValue(s.dice) < n * 2.5 ? 'reroll' : 'go';
    },
    finished(s) {
      return s.round > this.legs.length;
    },
  },
];

export const eventById = (id) => EVENTS.find((e) => e.id === id);

// ===== しゅもくの すすみかた =====

export function initEvent(ev) {
  return {
    id: ev.id,
    round: 1,
    turn: 0,
    phase: 'ready',
    teams: [ev.newTeam(), ev.newTeam()],
    dice: [],
    rolled: [],
    rerolled: false,
    run: [],
    need: 0,
    msg: '',
    last: null,
    step: 0,
    done: false,
    winner: null,
  };
}

function endTurn(s, ev) {
  s.phase = 'ready';
  s.rerolled = false;
  s.run = [];
  if (s.turn === 0) {
    s.turn = 1;
    return;
  }
  s.turn = 0;
  s.round++;
  if (ev.finished(s)) {
    s.done = true;
    s.winner = compare(ev.raw(s.teams[0]), ev.raw(s.teams[1]));
  }
}

/** 0：あかの かち、1：しろの かち、-1：ひきわけ */
export function compare(a, b) {
  return a > b ? 0 : b > a ? 1 : -1;
}

export function actionsOf(ev, s) {
  if (s.done) return [];
  return ev.actions(s).map((a) => ({ disabled: false, main: false, ...a }));
}

/** ボタンを おした ときの つぎの じょうたい（もとの じょうたいは かえない） */
export function act(ev, s, id, rng = Math.random) {
  if (s.done) return s;
  const a = actionsOf(ev, s).find((x) => x.id === id);
  if (!a || a.disabled) return s;
  const n = structuredClone(s);
  n.step++;
  n.rolled = [];
  n.last = null; // この ボタンで おきた こと だけを えんしゅつする
  n.msg = '';
  const turnDone = ev.apply(n, id, rng);
  n.marks = ev.marks(n);
  n.lastTeam = s.turn;
  if (turnDone) endTurn(n, ev);
  return n;
}

export const cpuAction = (ev, s) => ev.cpu(s);

// ===== しあい =====

/**
 * players：[{ name }]（1〜4人）。1人なら しろぐみは ロボくん（コンピュータ）。
 * あか・しろ こうごに わける（1P あか、2P しろ、3P あか、4P しろ）。
 */
export function newMatch(names) {
  const list = names.slice(0, MAX_PLAYERS).map((n, i) => ({ name: cleanName(n) || `${i + 1}P`, team: i % 2, cpu: false }));
  if (list.length === 0) list.push({ name: '1P', team: 0, cpu: false });
  if (list.length === 1) list.push({ name: CPU_NAME, team: 1, cpu: true });
  const teams = [0, 1].map((t) => ({ members: list.map((p, i) => (p.team === t ? i : -1)).filter((i) => i >= 0) }));
  return { players: list, teams, eventIndex: 0, ev: initEvent(EVENTS[0]), points: [0, 0], results: [], over: false };
}

export function cleanName(s) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, NAME_MAX);
}

export const currentEvent = (m) => EVENTS[m.eventIndex];

/** その ターンに サイコロを ふる 人（リレーは 走る じゅんに こうたい） */
export function playerFor(m, team, s = m.ev) {
  const mem = m.teams[team].members;
  const ev = currentEvent(m);
  const k = ev.id === 'relay' ? m.eventIndex + Math.min(s.round, ev.legs.length) - 1 : m.eventIndex;
  return m.players[mem[k % mem.length]];
}

export const isCpuTurn = (m) => !m.ev.done && playerFor(m, m.ev.turn).cpu;

export function matchAct(m, id, rng) {
  const ev = currentEvent(m);
  const s = act(ev, m.ev, id, rng);
  if (s === m.ev) return m;
  return { ...m, ev: s };
}

/** しゅもくが おわったら とくてんを つける */
export function finishEvent(m) {
  const ev = currentEvent(m);
  const s = m.ev;
  if (!s.done || m.results.length > m.eventIndex) return m;
  const pts = s.winner === -1 ? [ev.points / 2, ev.points / 2] : s.winner === 0 ? [ev.points, 0] : [0, ev.points];
  const result = {
    id: ev.id,
    winner: s.winner,
    gained: pts,
    raw: s.teams.map((t) => ev.raw(t)),
    text: s.teams.map((t) => ev.rawText(t)),
    players: [0, 1].map((t) => (ev.id === 'relay' ? m.teams[t].members.map((i) => m.players[i].name) : [playerFor(m, t).name])),
  };
  return { ...m, points: [m.points[0] + pts[0], m.points[1] + pts[1]], results: [...m.results, result] };
}

export function nextEvent(m) {
  if (m.results.length <= m.eventIndex) return m;
  if (m.eventIndex >= EVENTS.length - 1) return { ...m, over: true };
  const i = m.eventIndex + 1;
  return { ...m, eventIndex: i, ev: initEvent(EVENTS[i]) };
}

export const matchWinner = (m) => compare(m.points[0], m.points[1]);

export const teamNames = (m, t) => m.teams[t].members.map((i) => m.players[i].name);

// ===== きろく =====

export function emptyRecords() {
  return { best: {}, tally: [0, 0, 0], games: [] };
}

/** しゅもくの けっかで「さいこう きろく」を こうしん。あたらしい きろくの 一らんも かえす */
export function updateBest(records, m, date) {
  const rec = structuredClone(records);
  const news = [];
  const ev = currentEvent(m);
  if (!ev.record || !m.ev.done) return { records: rec, news };
  for (const t of [0, 1]) {
    const p = playerFor(m, t);
    const v = ev.raw(m.ev.teams[t]);
    const cur = rec.best[ev.id];
    if (v > 0 && (!cur || v > cur.value)) {
      rec.best[ev.id] = { value: v, name: p.name, team: t, cpu: p.cpu, date };
      news.push({ id: ev.id, team: t, name: p.name, text: ev.record.unit(v) });
    }
  }
  // 2チームとも こえたら、あとから こえた（＝たかい）ほうだけ「しんきろく」
  return { records: rec, news: news.slice(-1) };
}

/** しあいが おわったら かち数と れきしを のこす（れきしは 新しい 30かいぶん） */
export function addGame(records, m, date) {
  const rec = structuredClone(records);
  const w = matchWinner(m);
  rec.tally[w === -1 ? 2 : w]++;
  rec.games.unshift({ date, points: [...m.points], winner: w, names: [teamNames(m, 0), teamNames(m, 1)] });
  rec.games = rec.games.slice(0, 30);
  return rec;
}

// ===== バックアップ =====

export const BACKUP_FORMAT = 'undokai-backup';
export const BACKUP_VERSION = 1;

export function makeBackup(data, now = new Date()) {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), records: data.records, legacy: data.legacy ?? [], settings: data.settings ?? {} };
}

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isStr = (x) => typeof x === 'string';

/** きろくの かたちを たしかめて、おかしい ところは すてる（こわれた データで アプリが 止まらないように） */
export function sanitizeRecords(r) {
  const out = emptyRecords();
  if (!isObj(r)) return out;
  if (isObj(r.best)) {
    for (const ev of EVENTS) {
      const b = r.best[ev.id];
      if (ev.record && isObj(b) && isNum(b.value) && b.value > 0 && isStr(b.name)) {
        out.best[ev.id] = { value: b.value, name: cleanName(b.name), team: b.team === 1 ? 1 : 0, cpu: !!b.cpu, date: isStr(b.date) ? b.date : '' };
      }
    }
  }
  if (Array.isArray(r.tally) && r.tally.length === 3 && r.tally.every((n) => isNum(n) && n >= 0)) out.tally = r.tally.map(Math.floor);
  if (Array.isArray(r.games)) {
    out.games = r.games
      .filter((g) => isObj(g) && Array.isArray(g.points) && g.points.length === 2 && g.points.every(isNum) && [0, 1, -1].includes(g.winner) && Array.isArray(g.names) && g.names.length === 2)
      .map((g) => ({ date: isStr(g.date) ? g.date : '', points: g.points, winner: g.winner, names: g.names.map((ns) => (Array.isArray(ns) ? ns.filter(isStr).map(cleanName) : [])) }))
      .slice(0, 30);
  }
  return out;
}

/** むかしの ランキング（undokai_ranking_v1：{ name, score, date }） */
export function sanitizeLegacy(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((r) => isObj(r) && isStr(r.name) && isNum(r.score))
    .map((r) => ({ name: cleanName(r.name), score: r.score, date: isStr(r.date) ? r.date : '' }))
    .slice(0, 10);
}

export function parseBackup(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('ファイルが よめませんでした');
  }
  if (!isObj(j) || j.format !== BACKUP_FORMAT) throw new Error('うんどうかいの バックアップでは ないみたい');
  if (!isNum(j.version) || j.version > BACKUP_VERSION) throw new Error('あたらしすぎる バックアップです。アプリを 新しく してね');
  return {
    records: sanitizeRecords(j.records),
    legacy: sanitizeLegacy(j.legacy),
    settings: { muted: !!(isObj(j.settings) && j.settings.muted) },
  };
}

/** ほぞんした とちゅうの しあいが つかえるか（かたちが こわれていたら すてる） */
export function isValidMatch(m) {
  if (!isObj(m) || !Array.isArray(m.players) || m.players.length < 2 || m.players.length > MAX_PLAYERS) return false;
  if (!m.players.every((p) => isObj(p) && isStr(p.name) && (p.team === 0 || p.team === 1))) return false;
  if (!Array.isArray(m.teams) || m.teams.length !== 2 || !m.teams.every((t) => isObj(t) && Array.isArray(t.members) && t.members.length > 0 && t.members.every((i) => Number.isInteger(i) && m.players[i]))) return false;
  if (!Number.isInteger(m.eventIndex) || m.eventIndex < 0 || m.eventIndex >= EVENTS.length || m.over) return false;
  if (!isObj(m.ev) || m.ev.id !== EVENTS[m.eventIndex].id || !Array.isArray(m.ev.teams) || m.ev.teams.length !== 2) return false;
  if (!Array.isArray(m.points) || m.points.length !== 2 || !m.points.every(isNum)) return false;
  return Array.isArray(m.results) && m.results.length >= m.eventIndex && m.results.length <= m.eventIndex + 1;
}
