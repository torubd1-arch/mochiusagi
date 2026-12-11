// デカスロン：10しゅもくの ルールと しあいの すすみかた（DOM に さわらない純粋なロジック。tests/ で テストする）
//
// 1しゅもくずつ、プレイヤーが じゅんばんに さいごまで あそぶ。
// しゅもくの「てん」が そのまま とくてんに なり、10しゅもくの ごうけいで きそう。

export const CPU_NAME = 'ロボくん';
export const MAX_PLAYERS = 4;
export const NAME_MAX = 8;
export const LEVELS = [
  { key: 'easy', name: 'よわい' },
  { key: 'normal', name: 'ふつう' },
  { key: 'hard', name: 'つよい' },
];
/** プレイヤーの 色（4人目まで） */
export const COLORS = ['red', 'blue', 'green', 'orange'];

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
export const sum = (a) => a.reduce((x, y) => x + y, 0);
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);

/** 走る しゅもく：6は マイナス6 */
export const runPoint = (v) => (v === 6 ? -6 : v);

/**
 * ぼう高とびの せいこうする かくりつ：n こ ふって 6が 1こも 出ず、ごうけいが h いじょう
 * （6が 出ない 目は 1〜5 なので、その 目の ならびかたを かぞえる）
 */
export function poleChance(n, h) {
  let ways = [1]; // ways[s]：ごうけいが s に なる ならびかた（6を つかわない）
  for (let k = 0; k < n; k++) {
    const next = Array(ways.length + 5).fill(0);
    ways.forEach((w, s) => {
      for (let v = 1; v <= 5; v++) next[s + v] += w;
    });
    ways = next;
  }
  const ok = ways.reduce((a, w, s) => (s >= h ? a + w : a), 0);
  return ok / 6 ** n;
}

// ===== しゅもくの かた =====
//
// どの しゅもくも 次の かたちを もつ。
//   init()                 … しゅもく ごとの はじめの じょうたい
//   tray(s)                … サイコロの ならび [{ v, st }]（st：'' | 'lock' | 'keep' | 'tap' | 'no' | 'bad' | 'ok'）
//   actions(s)             … ボタン [{ id, label, main?, disabled?, arg?, group? }]
//   apply(s, id, arg, rng) … ボタンを おした ときに s を かえる（s は コピー）
//   cpu(s, level)          … ロボくんが つぎに おす ボタン { id, arg? }
//   hint(s)                … いまの ようすの せつめい

const BEST_OF = 3;

/** 3かい ちょうせんして いちばん いい きろくの しゅもく：1かい おわった ときの しまつ */
function endTry(ev, s, score, foul) {
  const kept = (d) => d.st === 'lock' || d.st === 'keep';
  s.prev = ev
    .tray(s)
    .filter((d) => d.v != null)
    .map((d) => ({ v: d.v, st: kept(d) ? 'lock' : foul ? 'bad' : 'no' }));
  s.tries.push(foul ? null : score);
  const best = bestOf(s.tries);
  s.last = { ...(s.last ?? {}), kind: foul ? 'foul' : 'done', score: foul ? 0 : score, best, tryNo: s.tries.length };
  if (s.tries.length >= BEST_OF) {
    s.done = true;
    s.score = best;
  } else {
    Object.assign(s, ev.newTry());
  }
}

export const bestOf = (tries) => Math.max(0, ...tries.map((t) => t ?? 0));
const triesText = (s) => `${Math.min(s.tries.length + 1, BEST_OF)}/${BEST_OF}かいめ`;
const bestText = (s) => (s.tries.length ? `ベスト ${bestOf(s.tries)}てん` : 'ベスト まだ なし');

// ───── 走る しゅもく（100m・400m・1500m・110mハードル） ─────

function runEvent(o) {
  const ev = {
    kind: 'run',
    rerolls: 5,
    sixMinus: true,
    ...o,
    value(dice) {
      return sum(dice.map((v) => (this.sixMinus ? runPoint(v) : v)));
    },
    init: () => ({ g: 0, fixed: [], cur: null, rerolls: o.rerolls ?? 5 }),
    tray(s) {
      const out = [];
      const bad = (v) => this.sixMinus && v === 6;
      s.fixed.flat().forEach((v) => out.push({ v, st: bad(v) ? 'bad' : 'lock' }));
      this.groups.forEach((n, g) => {
        if (g < s.g) return;
        for (let i = 0; i < n; i++) {
          const v = g === s.g && s.cur ? s.cur[i] : null;
          out.push({ v, st: v == null ? '' : bad(v) ? 'bad' : 'ok' });
        }
      });
      return out;
    },
    actions(s) {
      if (!s.cur) return [{ id: 'roll', label: `🎲 ${this.rollLabel(s.g)}`, main: true }];
      return [
        { id: 'ok', label: `✅ これで きめる（${this.value(s.cur)}てん）`, main: true },
        { id: 'reroll', label: `🔄 ふりなおす（あと ${s.rerolls}かい）`, disabled: s.rerolls <= 0 },
      ];
    },
    apply(s, id, arg, rng) {
      const offset = s.fixed.flat().length;
      const n = this.groups[s.g];
      if (id === 'roll' || id === 'reroll') {
        if (id === 'reroll') s.rerolls--;
        s.cur = rollDice(rng, n);
        s.rolled = range(offset, offset + n);
        const v = this.value(s.cur);
        s.msg = this.sixMinus && s.cur.includes(6) ? `6が 出た！ ${v}てん…` : `${v}てん！`;
        return;
      }
      if (id === 'ok') {
        const v = this.value(s.cur);
        s.fixed.push(s.cur);
        s.cur = null;
        s.g++;
        const total = this.value(s.fixed.flat());
        s.last = { kind: 'run', part: s.g, of: this.groups.length, v, total };
        if (s.g >= this.groups.length) {
          s.done = true;
          s.score = total;
          s.msg = `ゴール！ ${total}てん`;
        } else s.msg = `${this.partName(s.g - 1)}は ${v}てん。つぎへ！`;
      }
    },
    cpu(s, level) {
      if (!s.cur) return { id: 'roll' };
      const n = s.cur.length;
      const v = this.value(s.cur);
      const left = this.groups.length - s.g;
      let th;
      if (!this.sixMinus) th = level === 'easy' ? 12 : level === 'normal' ? 17 : s.rerolls >= 3 ? 20 : 18;
      else if (level === 'easy') th = 0;
      else if (level === 'normal') th = n * 2;
      else {
        // つよい：のこりの ふりなおしが すくないときは 6（マイナス）の ために とっておく
        const ratio = s.rerolls / left;
        th = n * 1.5 + (ratio >= 1 ? n * 0.8 : ratio >= 0.5 ? 0 : -3);
      }
      return { id: s.rerolls > 0 && v < th ? 'reroll' : 'ok' };
    },
    hint(s) {
      const sofar = this.value(s.fixed.flat());
      const head = this.groups.length > 1 ? `${this.partName(s.g)}　` : '';
      return `${head}ここまで ${sofar}てん　ふりなおし あと ${s.rerolls}かい`;
    },
  };
  return ev;
}

// ───── とぶ・なげる しゅもく：えらんで とっておく（走りはばとび） ─────

const LJ_LIMIT = 9;

function ljTry() {
  return { phase: 'run', dice: null, lock: [], sel: [], rerolls: 5, jn: 0, runSum: 0 };
}

const longJump = {
  id: 'long_jump',
  name: '走りはばとび',
  icon: '🦘',
  kind: 'long',
  tapable: true,
  newTry: ljTry,
  init: () => ({ tries: [], ...ljTry() }),
  keptSum(s) {
    return sum([...s.lock, ...s.sel].map((i) => s.dice[i]));
  },
  free(s) {
    return range(0, s.dice ? s.dice.length : 0).filter((i) => !s.lock.includes(i) && !s.sel.includes(i));
  },
  canPick(s, i) {
    if (!s.dice || s.lock.includes(i) || s.sel.includes(i)) return false;
    return s.phase === 'jump' || this.keptSum(s) + s.dice[i] <= LJ_LIMIT;
  },
  tray(s) {
    if (!s.dice) return Array.from({ length: s.phase === 'run' ? 5 : s.jn }, () => ({ v: null, st: '' }));
    return s.dice.map((v, i) => ({ v, st: s.lock.includes(i) ? 'lock' : s.sel.includes(i) ? 'keep' : this.canPick(s, i) ? 'tap' : 'no' }));
  },
  actions(s) {
    if (!s.dice) return [{ id: 'roll', label: s.phase === 'run' ? '🏃 じょそう スタート！（5こ）' : `🦘 ジャンプ！（${s.jn}こ）`, main: true }];
    const picked = s.sel.length > 0;
    const free = this.free(s).length;
    if (s.phase === 'run') {
      return [
        { id: 'jump', label: picked ? `🦘 ふみきる！（${s.lock.length + s.sel.length}こで ジャンプ）` : '🦘 ふみきる！', main: picked, disabled: !picked },
        { id: 'reroll', label: `🔄 のこりを ふる（あと ${s.rerolls}かい）`, disabled: !picked || s.rerolls <= 0 || free === 0 },
      ];
    }
    return [
      { id: 'stop', label: picked ? `✅ これで きめる（${this.keptSum(s)}てん）` : '✅ これで きめる', main: picked, disabled: !picked },
      { id: 'reroll', label: `🔄 のこり ${free}こを ふる`, disabled: !picked || free === 0 },
    ];
  },
  apply(s, id, arg, rng) {
    if (id === 'tap') {
      const i = arg;
      if (s.sel.includes(i)) {
        s.sel = s.sel.filter((x) => x !== i);
        s.msg = `${s.dice[i]}を もどしたよ`;
      } else if (this.canPick(s, i)) {
        s.sel.push(i);
        s.msg = s.phase === 'run' ? `じょそうの ごうけい ${this.keptSum(s)}（9まで）` : `ジャンプ ${this.keptSum(s)}てん`;
      } else if (s.dice && !s.lock.includes(i)) {
        s.msg = `${s.dice[i]}を 入れると 10いじょうに なっちゃう！`;
      }
      return;
    }
    if (id === 'roll') {
      s.dice = rollDice(rng, s.phase === 'run' ? 5 : s.jn);
      s.rolled = range(0, s.dice.length);
    } else if (id === 'reroll') {
      if (s.phase === 'run') s.rerolls--;
      s.lock = [...s.lock, ...s.sel];
      s.sel = [];
      const free = this.free(s);
      free.forEach((i) => (s.dice[i] = d6(rng)));
      s.rolled = free;
    } else if (id === 'jump') {
      s.runSum = this.keptSum(s);
      s.jn = s.lock.length + s.sel.length;
      s.last = { kind: 'takeoff', steps: s.jn, runSum: s.runSum };
      s.msg = `じょそう ${s.runSum}で ふみきり！ サイコロ ${s.jn}こで ジャンプ`;
      Object.assign(s, { phase: 'jump', dice: null, lock: [], sel: [] });
      return;
    } else if (id === 'stop') {
      const score = this.keptSum(s);
      s.last = { kind: 'done' };
      s.msg = `${score}てんの ジャンプ！`;
      endTry(this, s, score, false);
      return;
    }
    // ふった あと
    if (s.phase === 'run') {
      const pickable = this.free(s).some((i) => this.canPick(s, i));
      s.last = { kind: 'step', steps: s.lock.length };
      if (!pickable) {
        s.msg = 'ファウル！ どれを 入れても 10いじょう…';
        endTry(this, s, 0, true);
      } else s.msg = 'サイコロを 1こ いじょう えらんでね（ごうけい 9まで）';
    } else {
      s.msg = 'とっておく サイコロを 1こ いじょう えらんでね';
    }
  },
  cpu(s, level) {
    if (!s.dice) return { id: 'roll' };
    const free = this.free(s);
    if (s.phase === 'run') {
      const can = free.filter((i) => this.canPick(s, i)).sort((a, b) => s.dice[a] - s.dice[b]);
      const lim = level === 'hard' ? 2 : level === 'normal' ? 1 : 0;
      if (can.length && (s.sel.length === 0 || s.dice[can[0]] <= lim)) return { id: 'tap', arg: can[0] };
      const room = LJ_LIMIT - this.keptSum(s);
      const need = level === 'hard' ? 2 : level === 'normal' ? 3 : 5;
      const left = this.free(s).length;
      return { id: s.rerolls > 0 && left > 0 && room >= need ? 'reroll' : 'jump' };
    }
    const order = free.slice().sort((a, b) => s.dice[b] - s.dice[a]);
    const lim = level === 'easy' ? 1 : 4;
    if (order.length && (s.sel.length === 0 || s.dice[order[0]] >= lim || order.length === 1)) return { id: 'tap', arg: order[0] };
    return { id: order.length ? 'reroll' : 'stop' };
  },
  hint(s) {
    if (s.phase === 'run') {
      const kept = s.dice ? this.keptSum(s) : 0;
      return `${triesText(s)}　じょそう ${kept}/9　ふりなおし あと ${s.rerolls}かい　${bestText(s)}`;
    }
    return `${triesText(s)}　ジャンプ（サイコロ ${s.jn}こ）　${bestText(s)}`;
  },
};

// ───── ほうがんなげ ─────

const SHOT_MAX = 8;

const shotPut = {
  id: 'shot_put',
  name: 'ほうがんなげ',
  icon: '🏋️',
  kind: 'throw',
  newTry: () => ({ cur: [] }),
  init: () => ({ tries: [], cur: [] }),
  tray(s) {
    const out = s.cur.map((v) => ({ v, st: v === 6 ? 'bad' : 'lock' }));
    if (out.length < SHOT_MAX) out.push({ v: null, st: '' });
    return out;
  },
  actions(s) {
    const total = sum(s.cur);
    return [
      { id: 'roll', label: `🎲 もう 1こ ふる（${s.cur.length + 1}こめ）`, main: s.cur.length === 0 },
      { id: 'stop', label: s.cur.length ? `💪 なげる！（${total}てん）` : '💪 なげる！', main: s.cur.length > 0, disabled: s.cur.length === 0 },
    ];
  },
  apply(s, id, arg, rng) {
    if (id === 'roll') {
      const v = d6(rng);
      s.cur.push(v);
      s.rolled = [s.cur.length - 1];
      s.last = { kind: 'power', total: sum(s.cur.filter((x) => x !== 6)), n: s.cur.length };
      if (v === 6) {
        s.msg = '6が 出た！ ファウル…';
        endTry(this, s, 0, true);
      } else if (s.cur.length >= SHOT_MAX) {
        const score = sum(s.cur);
        s.msg = `8こ ぜんぶ！ ${score}てん`;
        s.last = { kind: 'done' };
        endTry(this, s, score, false);
      } else s.msg = `ごうけい ${sum(s.cur)}。まだ ふる？ なげる？`;
      return;
    }
    if (id === 'stop') {
      const score = sum(s.cur);
      s.last = { kind: 'done' };
      s.msg = `${score}てんの なげ！`;
      endTry(this, s, score, false);
    }
  },
  cpu(s, level) {
    const total = sum(s.cur);
    const th = level === 'easy' ? 9 : level === 'normal' ? 13 : 15;
    if (level === 'hard' && s.tries.length === BEST_OF - 1 && total <= bestOf(s.tries) && s.cur.length < SHOT_MAX) return { id: 'roll' };
    return { id: s.cur.length && total >= th ? 'stop' : 'roll' };
  },
  hint(s) {
    return `${triesText(s)}　ごうけい ${sum(s.cur)}　${bestText(s)}`;
  },
};

// ───── やりなげ・円ばんなげ（きめられた 目だけ とっておける） ─────

function keepEvent(o) {
  const newTry = () => ({ dice: null, lock: [], sel: [] });
  return {
    kind: 'throw',
    tapable: true,
    newTry,
    init: () => ({ tries: [], ...newTry() }),
    ...o,
    keptSum(s) {
      return sum([...s.lock, ...s.sel].map((i) => s.dice[i]));
    },
    free(s) {
      return range(0, s.dice ? s.dice.length : 0).filter((i) => !s.lock.includes(i) && !s.sel.includes(i));
    },
    tray(s) {
      if (!s.dice) return Array.from({ length: this.total }, () => ({ v: null, st: '' }));
      return s.dice.map((v, i) => ({ v, st: s.lock.includes(i) ? 'lock' : s.sel.includes(i) ? 'keep' : this.ok(v) ? 'tap' : 'no' }));
    },
    actions(s) {
      if (!s.dice) return [{ id: 'roll', label: `🎲 サイコロを ふる（${this.total}こ）`, main: true }];
      const picked = s.sel.length > 0;
      const free = this.free(s).length;
      return [
        { id: 'stop', label: this.keptSum(s) ? `💪 なげる！（${this.keptSum(s)}てん）` : '💪 なげる！', main: picked && free === 0, disabled: !picked && !s.lock.length },
        { id: 'reroll', label: `🔄 のこり ${free}こを ふる`, main: picked && free > 0, disabled: !picked || free === 0 },
      ];
    },
    apply(s, id, arg, rng) {
      if (id === 'tap') {
        const i = arg;
        if (!s.dice || s.lock.includes(i)) return;
        if (s.sel.includes(i)) {
          s.sel = s.sel.filter((x) => x !== i);
          s.msg = `${s.dice[i]}を もどしたよ`;
        } else if (this.ok(s.dice[i])) {
          s.sel.push(i);
          s.msg = `ごうけい ${this.keptSum(s)}てん`;
        } else s.msg = `${s.dice[i]}は とっておけないよ（${this.okText}だけ）`;
        return;
      }
      if (id === 'roll' || id === 'reroll') {
        if (id === 'roll') s.dice = rollDice(rng, this.total);
        s.lock = [...s.lock, ...s.sel];
        s.sel = [];
        const free = this.free(s);
        if (id === 'reroll') free.forEach((i) => (s.dice[i] = d6(rng)));
        s.rolled = free;
        if (!free.some((i) => this.ok(s.dice[i]))) {
          s.msg = `${this.okText}が 出なかった！ ファウル…`;
          s.last = { kind: 'power', total: 0 };
          endTry(this, s, 0, true);
        } else s.msg = `${this.okText}の サイコロを えらんでね`;
        return;
      }
      if (id === 'stop') {
        const score = this.keptSum(s);
        s.last = { kind: 'done' };
        s.msg = `${score}てんの なげ！`;
        endTry(this, s, score, false);
      }
    },
    cpu(s, level) {
      if (!s.dice) return { id: 'roll' };
      const free = this.free(s);
      const can = free.filter((i) => this.ok(s.dice[i])).sort((a, b) => s.dice[b] - s.dice[a]);
      if (can.length && (s.sel.length === 0 || s.dice[can[0]] >= this.goodAt || level === 'easy')) return { id: 'tap', arg: can[0] };
      const left = this.free(s).length;
      const need = level === 'easy' ? 4 : level === 'normal' ? 3 : 2;
      return { id: s.sel.length && left >= need ? 'reroll' : 'stop' };
    },
    hint(s) {
      return `${triesText(s)}　${this.okText}だけ とっておける　${bestText(s)}`;
    },
  };
}

// ───── 走り高とび・ぼう高とび ─────

function barEvent(o) {
  return {
    kind: 'bar',
    start: 10,
    step: 2,
    ...o,
    init() {
      return { h: this.start, fails: 0, best: 0, n: this.pole ? 4 : 5, dice: null, log: [] };
    },
    tray(s) {
      const n = this.pole ? s.n : 5;
      if (!s.dice) return Array.from({ length: n }, () => ({ v: null, st: '' }));
      const ok = s.lastOk;
      return s.dice.map((v) => ({ v, st: ok ? 'ok' : this.pole && v === 6 ? 'bad' : 'no' }));
    },
    actions(s) {
      const list = [];
      if (this.pole) {
        for (let k = 1; k <= 8; k++) list.push({ id: 'n', arg: k, label: String(k), group: 'count', on: s.n === k });
      }
      list.push({ id: 'roll', label: `🎲 高さ ${s.h}に ちょうせん！`, main: true });
      list.push({ id: 'pass', label: `⏭️ ${s.h}は パス（つぎは ${s.h + this.step}）`, disabled: s.h + this.step > this.max });
      list.push({ id: 'end', label: s.best ? `🏁 ここで おわる（${s.best}てん）` : '🏁 ここで おわる（0てん）' });
      return list;
    },
    apply(s, id, arg, rng) {
      if (id === 'n') {
        s.n = Math.max(1, Math.min(8, arg | 0));
        s.dice = null;
        s.msg = `サイコロ ${s.n}こで とぶよ（さいだい ${s.n * 5}）`;
        return;
      }
      if (id === 'roll') {
        const h = s.h;
        s.dice = rollDice(rng, this.pole ? s.n : 5);
        s.rolled = range(0, s.dice.length);
        const total = sum(s.dice);
        const six = this.pole && s.dice.includes(6);
        const ok = total >= h && !six;
        s.lastH = h;
        s.lastOk = ok;
        s.log.push({ h, ok });
        s.last = { kind: 'bar', ok, h, total, six };
        if (ok) {
          s.best = h;
          s.fails = 0;
          s.h = h + this.step;
          s.msg = `ごうけい ${total}！ 高さ ${h} せいこう！`;
          if (s.h > this.max) {
            s.done = true;
            s.msg = `さいこうの 高さ ${h}を クリア！`;
          }
        } else {
          s.fails++;
          s.msg = six ? `6が 出て しっぱい…（${s.fails}かいめ）` : `ごうけい ${total}… あと ${h - total} たりない（しっぱい ${s.fails}かいめ）`;
          if (s.fails >= 3) {
            s.done = true;
            s.msg += '　3かい しっぱいで おわり';
          }
        }
        if (s.done) s.score = s.best;
        return;
      }
      if (id === 'pass') {
        s.last = { kind: 'pass', h: s.h };
        s.msg = `${s.h}を パスしたよ`;
        s.h += this.step;
        return;
      }
      if (id === 'end') {
        s.done = true;
        s.score = s.best;
        s.msg = `${s.best}てんで おわり`;
        s.last = { kind: 'end' };
      }
    },
    cpu(s, level) {
      if (this.pole) {
        let bestN = 4;
        let bestP = -1;
        for (let k = 1; k <= 8; k++) {
          const p = poleChance(k, s.h);
          if (p > bestP + 1e-9) {
            bestP = p;
            bestN = k;
          }
        }
        if (level === 'easy') bestN = Math.min(bestN, 4);
        if (s.n !== bestN) return { id: 'n', arg: bestN };
        if (level === 'easy' && s.best && s.h >= 22) return { id: 'end' };
        return { id: 'roll' };
      }
      if (level === 'easy' && s.best && s.h >= 20) return { id: 'end' };
      return { id: 'roll' };
    },
    hint(s) {
      const left = 3 - s.fails;
      return `バーの 高さ ${s.h}　のこり ${left}かい　さいこう ${s.best ? s.best : 'まだ なし'}`;
    },
  };
}

// ===== 10しゅもく =====
// じっさいの デカスロンと おなじ じゅんばん（1日目 5しゅもく・2日目 5しゅもく）

export const EVENTS = [
  runEvent({
    id: '100m',
    name: '100m走',
    icon: '⚡',
    day: 1,
    groups: [4, 4],
    rollLabel: (g) => (g === 0 ? 'ふる（前半 4こ）' : 'ふる（後半 4こ）'),
    partName: (g) => (g === 0 ? '前半' : '後半'),
    rules: [
      'サイコロ 8こを、前半 4こ・後半 4こに わけて ふるよ。',
      '出た目が そのまま てんに なる。でも 6は「マイナス6」！',
      'いやな 目なら ふりなおせる（ぜんぶで 5かいまで）。',
    ],
    trivia: [
      'デカスロンの さいしょの しゅもく。100mを いちばん 早く 走る きょうそうだよ。',
      'せかいで いちばん 早い 人は 9びょう58で 走ったよ。1びょうで 10mいじょう すすむ はやさ！',
      'スタートは しゃがんだ かたちから とびだす「クラウチングスタート」。',
    ],
  }),
  { ...longJump, day: 1,
    rules: [
      '【じょそう】サイコロ 5こを ふって、とっておく サイコロを えらぶよ。',
      'とっておいた 目の ごうけいが 10いじょうに なると ファウル（9まで OK）。',
      'ふるたびに かならず 1こ いじょう えらんでね。えらべないと ファウル！',
      '【ジャンプ】とっておいた 数だけ サイコロを ふって、えらんだ 目の ごうけいが てん。3かいで いちばん いい きろく！',
    ],
    trivia: [
      'いきおいよく 走ってきて、ふみきり 線の 手前で とんで すなばに おりる しゅもく。',
      'ふみきり 線を こえて しまうと ファウル。走る はやさと ふみきりの ばしょが だいじ！',
      'せかい きろくは 8m95cm。おとな 5人が ねころんだ くらいの ながさだよ。',
    ],
  },
  { ...shotPut, day: 1,
    rules: [
      'サイコロを 1こずつ ふって、目を たしていくよ（8こまで）。',
      '6が 出たら ファウル！ その回は 0てん。',
      'いい ところで「なげる！」を おそう。3かいで いちばん いい きろくが てん。',
    ],
    trivia: [
      'おもい 金ぞくの 玉を、かたから おしだすように とばす しゅもく。',
      'おとなの 男の人の 玉は 7.26kg。2リットルの ペットボトル 3本と すこしの おもさ！',
      'なげる 人は 半けい 1mちょっとの 円の 中から 出ては いけないよ。',
    ],
  },
  barEvent({
    id: 'high_jump',
    name: '走り高とび',
    icon: '🏔️',
    day: 1,
    max: 30,
    rules: [
      'バーの 高さは 10から。サイコロ 5この ごうけいが 高さ いじょうなら せいこう！',
      'せいこうすると バーが 2ずつ 上がるよ。',
      'おなじ 高さで 3かい つづけて しっぱいすると おわり。',
      'つぎの 高さへ「パス」したり、「ここで おわる」も できるよ。とんだ いちばん 高い 高さが てん。',
    ],
    trivia: [
      'バーを たおさずに とびこえた 高さを きそう しゅもく。',
      'いまは せなかを バーに むけて とぶ「はいめんとび」が ふつう。1968年に はやったよ。',
      'せかい きろくは 2m45cm。おとなの 人の せの 高さより 70cmも 高い！',
    ],
  }),
  runEvent({
    id: '400m',
    name: '400m走',
    icon: '⏱️',
    day: 1,
    groups: [2, 2, 2, 2],
    rollLabel: (g) => `ふる（${(g + 1) * 100}mまで・2こ）`,
    partName: (g) => `${(g + 1) * 100}m`,
    rules: [
      'サイコロを 2こずつ、4かいに わけて ふるよ（ぜんぶで 8こ）。',
      '出た目が てんに なる。6は「マイナス6」！',
      'いやな 目なら ふりなおせる（ぜんぶで 5かいまで）。',
    ],
    trivia: [
      'トラックを ちょうど 1しゅう 走る しゅもく。1日目の さいごだよ。',
      'さいしょから さいごまで ほぼ 本気で 走るので、とても くるしい きょりと いわれているよ。',
      'せかい きろくは 43びょう03。',
    ],
  }),
  runEvent({
    id: 'hurdles',
    name: '110mハードル',
    icon: '🚧',
    day: 2,
    groups: [5],
    sixMinus: false,
    rollLabel: () => 'ふる（5こ）',
    partName: () => 'ハードル',
    rules: [
      'サイコロ 5こを いっしょに ふるよ。',
      '5この ごうけいが てん。この しゅもくは 6も そのまま 6てん！',
      'いやなら 5こ ぜんぶ ふりなおせる（5かいまで）。',
    ],
    trivia: [
      '2日目の さいしょ。110mの あいだに ならんだ 10この ハードルを とびこえて 走るよ。',
      'おとなの 男の人の ハードルの 高さは 106.7cm。小学生の せと おなじ くらい！',
      'ハードルを たおしても ファウルには ならないよ。でも おそく なっちゃう。',
    ],
  }),
  keepEvent({
    id: 'discus',
    name: '円ばんなげ',
    icon: '🥏',
    day: 2,
    total: 5,
    ok: (v) => v % 2 === 0,
    okText: '2・4・6',
    goodAt: 4,
    rules: [
      'サイコロ 5こを ふって、2・4・6の 目だけ とっておけるよ。',
      'ふるたびに 1こ いじょう えらんで、のこりを ふりなおす。',
      'ふった サイコロに 2・4・6が 1こも ないと ファウル（0てん）！',
      'いい ところで「なげる！」。とっておいた 目の ごうけいが てん。3かいで いちばん いい きろく！',
    ],
    trivia: [
      'おさらのような 円ばんを、くるっと 回って とばす しゅもく。',
      'むかしの ギリシャの オリンピックでも やっていた、とても 古い しゅもくだよ。',
      'おとなの 男の人の 円ばんは 2kg。せかい きろくは 74mを こえているよ。',
    ],
  }),
  barEvent({
    id: 'pole_vault',
    name: 'ぼう高とび',
    icon: '🎋',
    day: 2,
    max: 40,
    pole: true,
    rules: [
      'バーの 高さは 10から。まず ふる サイコロの 数（1〜8こ）を えらぶよ。',
      '6が 1こも 出ないで、ごうけいが 高さ いじょうなら せいこう！',
      'サイコロが おおいと ごうけいは ふえるけど、6も 出やすく なるよ。',
      '3かい つづけて しっぱいで おわり。パスや「ここで おわる」も できるよ。',
    ],
    trivia: [
      'ながい ぼうを しならせて、その 力で 高く とぶ しゅもく。',
      'ぼうは グラスファイバーなどで できていて、ぐにゃっと まがるよ。',
      'せかい きろくは 6mを こえている！ 家の 2かいの やねより 高いよ。',
    ],
  }),
  keepEvent({
    id: 'javelin',
    name: 'やりなげ',
    icon: '🎯',
    day: 2,
    total: 6,
    ok: (v) => v % 2 === 1,
    okText: '1・3・5',
    goodAt: 3,
    rules: [
      'サイコロ 6こを ふって、1・3・5の 目だけ とっておけるよ。',
      'ふるたびに 1こ いじょう えらんで、のこりを ふりなおす。',
      'ふった サイコロに 1・3・5が 1こも ないと ファウル（0てん）！',
      'いい ところで「なげる！」。とっておいた 目の ごうけいが てん。3かいで いちばん いい きろく！',
    ],
    trivia: [
      'ながい やりを 走りながら なげる しゅもく。',
      'やりの 先から 地めんに ささらないと きろくに ならないよ。',
      'せかい きろくは 98m48cm。サッカーの コートの はしから はし くらい とんだよ。',
    ],
  }),
  runEvent({
    id: '1500m',
    name: '1500m走',
    icon: '🏃',
    day: 2,
    groups: [1, 1, 1, 1, 1, 1, 1, 1],
    rollLabel: (g) => `ふる（${g + 1}こめ）`,
    partName: (g) => `${g + 1}こめ`,
    rules: [
      'サイコロを 1こずつ、8かい ふるよ。',
      '出た目が てんに なる。6は「マイナス6」！',
      'いやな 目なら ふりなおせる（ぜんぶで 5かいまで）。',
    ],
    trivia: [
      'デカスロンの さいごの しゅもく。トラックを 3しゅう と 4分の 3 走るよ。',
      '9しゅもくを おえて つかれた 体で 走る、がまんの しゅもく。',
      'ゴールした あとは、みんなで たたえあうのが デカスロンの おやくそく。',
    ],
  }),
];

export const eventById = (id) => EVENTS.find((e) => e.id === id);

/** 10しゅもく ぜんぶの まめちしき（タイトルや さいごの がめん用） */
export const DECATHLON_TRIVIA = [
  'デカスロンは 2日間で 10しゅもくを たたかう りくじょうの しゅもく。「十しゅきょうぎ」とも いうよ。',
  'ぜんぶ こなすのは とても たいへん。かった 人は「キング・オブ・アスリート（スポーツの 王さま）」と よばれるよ。',
  'ほんとうの デカスロンでも、しゅもくごとの きろくを てんに かえて、ごうけいで きそうよ。',
];

// ===== しゅもくの すすみかた =====

export function initEvent(ev) {
  return { id: ev.id, step: 0, done: false, score: 0, msg: '', last: null, rolled: [], prev: null, ...ev.init() };
}

/** サイコロの ならび（1かい おわった すぐ あとは その ときの 目を 見せる） */
export const trayOf = (ev, s) => s.prev ?? ev.tray(s);

export function actionsOf(ev, s) {
  if (s.done) return [];
  return ev.actions(s).map((a) => ({ disabled: false, main: false, ...a }));
}

/** サイコロを タップ できるか */
export function canTap(ev, s, i) {
  if (s.done || s.prev) return false;
  const d = ev.tray(s)[i];
  return !!d && (d.st === 'tap' || d.st === 'keep');
}

/** ボタンを おした ときの つぎの じょうたい（もとの じょうたいは かえない） */
export function act(ev, s, id, rng = Math.random, arg) {
  if (s.done) return s;
  if (id === 'tap') {
    // とっておけない サイコロでも「なぜ だめか」を 出すため、ふった サイコロなら うけつける
    const d = s.prev ? null : ev.tray(s)[arg];
    if (!d || d.v == null || d.st === 'lock' || !ev.tapable) return s;
  } else {
    const a = actionsOf(ev, s).find((x) => x.id === id && (x.arg === undefined || x.arg === arg));
    if (!a || a.disabled) return s;
  }
  const n = structuredClone(s);
  n.step++;
  n.rolled = [];
  n.last = null; // この ボタンで おきた こと だけを えんしゅつする
  n.msg = '';
  n.prev = null;
  ev.apply(n, id, arg, rng);
  return n;
}

export const cpuAction = (ev, s, level = 'normal') => ev.cpu(s, level);

// ===== しあい =====

export function cleanName(s) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, NAME_MAX);
}

/**
 * names：人の 名前（1〜4人）。robot が true なら ロボくんも 入る（4人まで）。
 * 1人で robot なしなら ひとりで 10しゅもくに ちょうせん。
 */
export function newMatch(names, { robot = false, level = 'normal' } = {}) {
  const max = robot ? MAX_PLAYERS - 1 : MAX_PLAYERS;
  const list = names.slice(0, max).map((n, i) => ({ name: cleanName(n) || `${i + 1}P`, cpu: false }));
  if (list.length === 0) list.push({ name: '1P', cpu: false });
  if (robot) list.push({ name: CPU_NAME, cpu: true });
  list.forEach((p, i) => (p.color = COLORS[i]));
  const lv = LEVELS.some((l) => l.key === level) ? level : 'normal';
  return {
    players: list,
    level: lv,
    eventIndex: 0,
    turn: 0,
    ev: initEvent(EVENTS[0]),
    scores: list.map(() => Array(EVENTS.length).fill(null)),
    over: false,
  };
}

export const currentEvent = (m) => EVENTS[m.eventIndex];
export const currentPlayer = (m) => m.players[m.turn];
export const isCpuTurn = (m) => !m.over && !m.ev.done && currentPlayer(m).cpu;

export function matchAct(m, id, rng, arg) {
  const s = act(currentEvent(m), m.ev, id, rng, arg);
  if (s === m.ev) return m;
  return { ...m, ev: s };
}

/** いまの プレイヤーが しゅもくを おえたら てんを つける（2かい よんでも ふえない） */
export function finishTurn(m) {
  if (!m.ev.done || m.scores[m.turn][m.eventIndex] != null) return m;
  const scores = m.scores.map((row, p) => (p === m.turn ? row.map((v, e) => (e === m.eventIndex ? m.ev.score : v)) : row));
  return { ...m, scores };
}

/** つぎの 人へ。みんな おわったら つぎの しゅもくへ */
export function nextTurn(m) {
  if (m.scores[m.turn][m.eventIndex] == null) return m;
  if (m.turn < m.players.length - 1) {
    return { ...m, turn: m.turn + 1, ev: initEvent(currentEvent(m)) };
  }
  if (m.eventIndex >= EVENTS.length - 1) return { ...m, over: true };
  const i = m.eventIndex + 1;
  return { ...m, eventIndex: i, turn: 0, ev: initEvent(EVENTS[i]) };
}

/** しゅもくの さいごの 人が おわったか */
export const eventComplete = (m) => m.scores.every((row) => row[m.eventIndex] != null);

export const totalOf = (m, p) => sum(m.scores[p].map((v) => v ?? 0));
export const totals = (m) => m.players.map((_, p) => totalOf(m, p));

/** じゅんい（おなじ てんは おなじ じゅんい）。[{ p, total, rank }] */
export function standings(m, scores = totals(m)) {
  const order = m.players.map((_, p) => p).sort((a, b) => scores[b] - scores[a] || a - b);
  return order.map((p) => ({ p, total: scores[p], rank: 1 + order.filter((q) => scores[q] > scores[p]).length }));
}

/** その しゅもくだけの じゅんい */
export const eventStandings = (m, e = m.eventIndex) =>
  standings(
    m,
    m.scores.map((row) => row[e] ?? -999),
  ).filter((x) => m.scores[x.p][e] != null);

// ===== きろく =====

export const RANK_MAX = 10;

export function emptyRecords() {
  return { ranking: [], best: {}, plays: 0 };
}

/** しあいが おわったら ランキングに のせる（ロボくんは のせない）。のった じゅんいも かえす */
export function addToRanking(records, m, date) {
  const rec = structuredClone(records);
  const entries = m.players
    .map((p, i) => ({ p: i, name: p.name, score: totalOf(m, i), date }))
    .filter((e) => !m.players[e.p].cpu);
  const all = [...rec.ranking.map((r) => ({ ...r, p: -1 })), ...entries];
  // おなじ てんなら 前から ある きろくが 上
  all.sort((a, b) => b.score - a.score);
  const top = all.slice(0, RANK_MAX);
  const ranks = m.players.map((_, i) => {
    const k = top.findIndex((e) => e.p === i);
    return k >= 0 ? k + 1 : 0;
  });
  rec.ranking = top.map(({ name, score, date: d }) => ({ name, score, date: d }));
  rec.plays++;
  return { records: rec, ranks };
}

/** しゅもくの じこベスト（ロボくんは のせない） */
export function updateBest(records, evId, player, score, date) {
  const rec = structuredClone(records);
  if (player.cpu || !(score > 0)) return { records: rec, isNew: false };
  const cur = rec.best[evId];
  if (cur && cur.value >= score) return { records: rec, isNew: false };
  rec.best[evId] = { value: score, name: player.name, date };
  return { records: rec, isNew: true };
}

// ===== バックアップ =====

export const BACKUP_FORMAT = 'decathlon-backup';
export const BACKUP_VERSION = 1;

export function makeBackup(data, now = new Date()) {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), records: data.records, settings: data.settings ?? {} };
}

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isStr = (x) => typeof x === 'string';

function sanitizeRanking(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((r) => isObj(r) && isStr(r.name) && isNum(r.score))
    .map((r) => ({ name: cleanName(r.name) || '？', score: Math.round(r.score), date: isStr(r.date) ? r.date.slice(0, 20) : '' }))
    .sort((a, b) => b.score - a.score)
    .slice(0, RANK_MAX);
}

/** きろくの かたちを たしかめて、おかしい ところは すてる（こわれた データで アプリが 止まらないように） */
export function sanitizeRecords(r) {
  const out = emptyRecords();
  if (!isObj(r)) return out;
  out.ranking = sanitizeRanking(r.ranking);
  if (isObj(r.best)) {
    for (const ev of EVENTS) {
      const b = r.best[ev.id];
      if (isObj(b) && isNum(b.value) && b.value > 0 && isStr(b.name)) out.best[ev.id] = { value: b.value, name: cleanName(b.name), date: isStr(b.date) ? b.date : '' };
    }
  }
  if (isNum(r.plays) && r.plays >= 0) out.plays = Math.floor(r.plays);
  return out;
}

/** まえの はんの ランキング（decathlon_ranking_v2：[{ name, score, date }]）を ひきつぐ */
export function mergeLegacy(records, legacy) {
  const rec = structuredClone(records);
  rec.ranking = sanitizeRanking([...rec.ranking, ...(Array.isArray(legacy) ? legacy : [])]);
  return rec;
}

export function parseBackup(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('ファイルが よめませんでした');
  }
  if (!isObj(j) || j.format !== BACKUP_FORMAT) throw new Error('デカスロンの バックアップでは ないみたい');
  if (!isNum(j.version) || j.version > BACKUP_VERSION) throw new Error('あたらしすぎる バックアップです。アプリを 新しく してね');
  return {
    records: sanitizeRecords(j.records),
    settings: { muted: !!(isObj(j.settings) && j.settings.muted) },
  };
}

/** ほぞんした とちゅうの しあいが つかえるか（かたちが こわれていたら すてる） */
export function isValidMatch(m) {
  if (!isObj(m) || !Array.isArray(m.players) || m.players.length < 1 || m.players.length > MAX_PLAYERS) return false;
  if (!m.players.every((p) => isObj(p) && isStr(p.name) && COLORS.includes(p.color))) return false;
  if (!LEVELS.some((l) => l.key === m.level)) return false;
  if (!Number.isInteger(m.eventIndex) || m.eventIndex < 0 || m.eventIndex >= EVENTS.length || m.over) return false;
  if (!Number.isInteger(m.turn) || m.turn < 0 || m.turn >= m.players.length) return false;
  if (!isObj(m.ev) || m.ev.id !== EVENTS[m.eventIndex].id) return false;
  if (!Array.isArray(m.scores) || m.scores.length !== m.players.length) return false;
  return m.scores.every((row) => Array.isArray(row) && row.length === EVENTS.length && row.every((v) => v === null || isNum(v)));
}
