// ルールと しあいの すすみかたの テスト（node --test）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENTS, eventById, initEvent, act, actionsOf, cpuAction, trayOf, makeRng, poleChance, runPoint, bestOf,
  newMatch, matchAct, finishTurn, nextTurn, eventComplete, totals, standings, eventStandings, isCpuTurn, currentPlayer, CPU_NAME,
  emptyRecords, addToRanking, updateBest, mergeLegacy, makeBackup, parseBackup, sanitizeRecords, isValidMatch,
} from '../js/logic.js';

/** 出る目を じゅんばんに きめた サイコロ */
const dice = (...vals) => {
  let i = 0;
  return () => {
    if (i >= vals.length) throw new Error('サイコロの 目が たりない');
    return (vals[i++] - 1) / 6 + 0.01;
  };
};

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
}

/** しゅもくを ロボくんに さいごまで やらせる */
function cpuPlay(ev, rng, level = 'normal') {
  let s = initEvent(ev);
  let guard = 0;
  while (!s.done) {
    const a = cpuAction(ev, s, level);
    const n = act(ev, s, a.id, rng, a.arg);
    assert.notEqual(n, s, `${ev.id}：ロボくんの ボタン ${JSON.stringify(a)} が つかえない`);
    s = n;
    assert.ok(++guard < 500, `${ev.id} が おわらない`);
  }
  return s;
}

/** しあいを さいごまで ロボくんの かんがえで すすめる */
function playAll(m, rng) {
  let guard = 0;
  while (!m.over) {
    const ev = EVENTS[m.eventIndex];
    while (!m.ev.done) {
      const a = cpuAction(ev, m.ev, m.level);
      const n = matchAct(m, a.id, rng, a.arg);
      assert.notEqual(n, m, `${ev.id}：${JSON.stringify(a)}`);
      m = n;
      assert.ok(++guard < 20000, 'おわらない');
    }
    m = nextTurn(finishTurn(m));
  }
  return m;
}

test('10しゅもくが じっさいの じゅんばんで そろっていて、ルールと まめちしきが ある', () => {
  assert.deepEqual(EVENTS.map((e) => e.id), ['100m', 'long_jump', 'shot_put', 'high_jump', '400m', 'hurdles', 'discus', 'pole_vault', 'javelin', '1500m']);
  assert.deepEqual(EVENTS.map((e) => e.day), [1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
  for (const e of EVENTS) {
    assert.ok(e.rules.length >= 2, e.id);
    assert.ok(e.trivia.length >= 2, e.id);
    assert.ok(e.name && e.icon, e.id);
  }
});

test('どの たね・どの つよさでも しゅもくが おわり、てんは はんいの 中', () => {
  const range = { '100m': [-48, 40], '400m': [-48, 40], '1500m': [-48, 40], hurdles: [5, 30], long_jump: [0, 30], shot_put: [0, 40], high_jump: [0, 30], pole_vault: [0, 40], discus: [0, 30], javelin: [0, 30] };
  for (const ev of EVENTS) {
    for (const level of ['easy', 'normal', 'hard']) {
      for (let seed = 1; seed <= 150; seed++) {
        const s = cpuPlay(ev, makeRng(seed * 7 + level.length), level);
        const [lo, hi] = range[ev.id];
        assert.ok(Number.isInteger(s.score) && s.score >= lo && s.score <= hi, `${ev.id} ${level} ${s.score}`);
      }
    }
  }
});

test('つよい ロボくんは よわい ロボくんより へいきんで てんが 高い', () => {
  const avg = (level) => {
    let t = 0;
    for (let seed = 1; seed <= 60; seed++) t += totals(playAll(newMatch([], { robot: true, level }), makeRng(seed)))[1];
    return t / 60;
  };
  const easy = avg('easy');
  const hard = avg('hard');
  assert.ok(hard > easy + 10, `よわい ${easy.toFixed(1)} / つよい ${hard.toFixed(1)}`);
});

test('ボタンを おしても もとの じょうたいは かわらない', () => {
  for (const ev of EVENTS) {
    const s = deepFreeze(initEvent(ev));
    const a = actionsOf(ev, s).find((x) => !x.disabled && x.id !== 'n');
    const n = act(ev, s, a.id, makeRng(3), a.arg);
    assert.notEqual(n, s);
    assert.equal(s.step, 0);
  }
});

test('100m走：6は マイナス6、ふりなおしは ぜんぶで 5かい、8こ ふって おわり', () => {
  const ev = eventById('100m');
  assert.equal(runPoint(6), -6);
  let s = initEvent(ev);
  assert.equal(act(ev, s, 'ok', dice()), s, 'ふる まえは きめられない');
  s = act(ev, s, 'roll', dice(1, 2, 3, 6));
  assert.equal(actionsOf(ev, s)[0].label, '✅ これで きめる（0てん）');
  for (let i = 0; i < 5; i++) s = act(ev, s, 'reroll', dice(1, 1, 1, 1));
  assert.equal(s.rerolls, 0);
  assert.equal(act(ev, s, 'reroll', dice(5, 5, 5, 5)), s, 'もう ふりなおせない');
  s = act(ev, s, 'ok');
  s = act(ev, s, 'roll', dice(5, 5, 4, 6));
  assert.deepEqual(s.rolled, [4, 5, 6, 7]);
  s = act(ev, s, 'ok');
  assert.equal(s.done, true);
  assert.equal(s.score, 4 + 8);
});

test('400m走：2こずつ 4かい。1500m走：1こずつ 8かい', () => {
  const e4 = eventById('400m');
  let s = initEvent(e4);
  for (let g = 0; g < 4; g++) {
    s = act(e4, s, 'roll', dice(3, 4));
    s = act(e4, s, 'ok');
  }
  assert.equal(s.score, 28);
  const e15 = eventById('1500m');
  let t = initEvent(e15);
  for (let g = 0; g < 8; g++) {
    t = act(e15, t, 'roll', dice(g === 0 ? 6 : 5));
    t = act(e15, t, 'ok');
  }
  assert.equal(t.score, -6 + 35);
});

test('110mハードル：6も そのまま たす。5こ ぜんぶ ふりなおす', () => {
  const ev = eventById('hurdles');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(6, 6, 1, 1, 1));
  s = act(ev, s, 'reroll', dice(6, 6, 6, 2, 2));
  s = act(ev, s, 'ok');
  assert.equal(s.score, 22);
});

test('走りはばとび：ふったら 1こ えらばないと ジャンプも ふりなおしも できない（TODOの ふぐあい）', () => {
  const ev = eventById('long_jump');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(1, 2, 5, 5, 6));
  const jump = () => actionsOf(ev, s).find((a) => a.id === 'jump');
  assert.equal(jump().disabled, true);
  s = act(ev, s, 'tap', undefined, 0); // 1
  assert.equal(jump().disabled, false);
  s = act(ev, s, 'reroll', dice(2, 2, 3, 6)); // [1] 2 2 3 6
  assert.equal(s.rerolls, 4);
  assert.deepEqual(trayOf(ev, s).map((d) => d.st), ['lock', 'tap', 'tap', 'tap', 'tap'], '1+6=7 なので 6も 入る');
  assert.equal(jump().disabled, true, 'まえに えらんだ 分だけでは とべない');
  assert.equal(act(ev, s, 'tap', undefined, 0).sel.length, 0, 'まえの サイコロは もどせない');
  s = act(ev, s, 'tap', undefined, 1);
  s = act(ev, s, 'tap', undefined, 2); // 1+2+2 = 5
  const no = act(ev, s, 'tap', undefined, 4); // +6 = 11 → だめ
  assert.deepEqual(no.sel, [1, 2]);
  assert.match(no.msg, /10いじょう/);
  s = act(ev, s, 'jump');
  assert.equal(s.phase, 'jump');
  assert.equal(s.jn, 3);
  s = act(ev, s, 'roll', dice(6, 2, 4));
  assert.equal(actionsOf(ev, s).find((a) => a.id === 'stop').disabled, true);
  s = act(ev, s, 'tap', undefined, 0);
  s = act(ev, s, 'reroll', dice(5, 1));
  s = act(ev, s, 'tap', undefined, 1);
  s = act(ev, s, 'stop');
  assert.deepEqual(s.tries, [11]);
  assert.equal(s.phase, 'run', 'つぎの ちょうせんへ');
  assert.deepEqual(trayOf(ev, s).map((d) => d.v), [6, 5, 1], 'おわった ときの 目を 見せる');
});

test('走りはばとび：どれを 入れても 10いじょうなら ファウル。3かいで いちばん いい きろく', () => {
  const ev = eventById('long_jump');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(5, 6, 6, 6, 6));
  s = act(ev, s, 'tap', undefined, 0);
  s = act(ev, s, 'reroll', dice(5, 6, 5, 6));
  assert.deepEqual(s.tries, [null]);
  assert.equal(s.last.kind, 'foul');
  s.tries = [null, 12];
  s = act(ev, s, 'roll', dice(1, 1, 1, 1, 1));
  for (let i = 0; i < 5; i++) s = act(ev, s, 'tap', undefined, i);
  assert.equal(actionsOf(ev, s).find((a) => a.id === 'reroll').disabled, true, 'のこりが ない');
  s = act(ev, s, 'jump');
  s = act(ev, s, 'roll', dice(2, 2, 2, 2, 2));
  for (let i = 0; i < 5; i++) s = act(ev, s, 'tap', undefined, i);
  s = act(ev, s, 'stop');
  assert.equal(s.done, true);
  assert.equal(s.score, 12);
});

test('ほうがんなげ：6で ファウル、8こで じどうで なげる', () => {
  const ev = eventById('shot_put');
  let s = initEvent(ev);
  assert.equal(act(ev, s, 'stop'), s);
  s = act(ev, s, 'roll', dice(5));
  s = act(ev, s, 'roll', dice(6));
  assert.deepEqual(s.tries, [null]);
  for (let i = 0; i < 8; i++) s = act(ev, s, 'roll', dice(4));
  assert.deepEqual(s.tries, [null, 32]);
  s = act(ev, s, 'roll', dice(3));
  s = act(ev, s, 'stop');
  assert.equal(s.done, true);
  assert.equal(s.score, 32);
});

test('やりなげ：1・3・5だけ。きめた ぶんは 1かい ぶんだけ たす（TODOの ふぐあい）', () => {
  const ev = eventById('javelin');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(1, 2, 3, 4, 5, 6));
  assert.deepEqual(trayOf(ev, s).map((d) => d.st), ['tap', 'no', 'tap', 'no', 'tap', 'no']);
  const no = act(ev, s, 'tap', undefined, 1);
  assert.deepEqual(no.sel, []);
  assert.match(no.msg, /とっておけない/);
  s = act(ev, s, 'tap', undefined, 4);
  s = act(ev, s, 'tap', undefined, 2);
  s = act(ev, s, 'tap', undefined, 2); // もどす
  assert.deepEqual(s.sel, [4]);
  s = act(ev, s, 'reroll', dice(5, 5, 2, 2, 2)); // 0..3,5 を ふる
  assert.deepEqual(s.dice, [5, 5, 2, 2, 5, 2]);
  s = act(ev, s, 'tap', undefined, 0);
  s = act(ev, s, 'tap', undefined, 1);
  s = act(ev, s, 'stop');
  assert.deepEqual(s.tries, [15]);
  // 2かいめ：さいしょから
  s = act(ev, s, 'roll', dice(3, 2, 2, 2, 2, 2));
  s = act(ev, s, 'tap', undefined, 0);
  s = act(ev, s, 'reroll', dice(2, 4, 6, 2, 4)); // 1・3・5が ない → ファウル
  assert.deepEqual(s.tries, [15, null]);
  s = act(ev, s, 'roll', dice(1, 2, 2, 2, 2, 2));
  s = act(ev, s, 'tap', undefined, 0);
  s = act(ev, s, 'stop');
  assert.equal(s.done, true);
  assert.equal(s.score, 15, 'いちばん いい 1かい ぶん だけ');
});

test('円ばんなげ：2・4・6だけ。さいしょに 1こも なければ ファウル', () => {
  const ev = eventById('discus');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(1, 3, 5, 1, 3));
  assert.deepEqual(s.tries, [null]);
  s = act(ev, s, 'roll', dice(6, 6, 1, 2, 3));
  [0, 1, 3].forEach((i) => (s = act(ev, s, 'tap', undefined, i)));
  s = act(ev, s, 'stop');
  assert.deepEqual(s.tries, [null, 14]);
});

test('走り高とび：せいこうで 2ずつ 上がる。パスしても しっぱいの 数は のこる。3かい しっぱいで おわり', () => {
  const ev = eventById('high_jump');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(2, 2, 2, 2, 2)); // 10
  assert.equal(s.best, 10);
  assert.equal(s.h, 12);
  s = act(ev, s, 'roll', dice(1, 1, 1, 1, 1)); // 5 < 12
  assert.equal(s.fails, 1);
  s = act(ev, s, 'pass');
  assert.equal(s.h, 14);
  assert.equal(s.fails, 1);
  s = act(ev, s, 'roll', dice(1, 1, 1, 1, 1));
  s = act(ev, s, 'roll', dice(1, 1, 1, 1, 1));
  assert.equal(s.done, true);
  assert.equal(s.score, 10);
  // 30を こえたら おわり
  let t = { ...initEvent(ev), h: 30 };
  t = act(ev, t, 'roll', dice(6, 6, 6, 6, 6));
  assert.equal(t.done, true);
  assert.equal(t.score, 30);
  assert.equal(actionsOf(ev, { ...initEvent(ev), h: 30 }).find((a) => a.id === 'pass').disabled, true);
});

test('ぼう高とび：サイコロの 数を えらぶ。6が 1こでも 出たら しっぱい', () => {
  const ev = eventById('pole_vault');
  let s = initEvent(ev);
  s = act(ev, s, 'n', undefined, 3);
  assert.equal(s.n, 3);
  assert.equal(trayOf(ev, s).length, 3);
  s = act(ev, s, 'roll', dice(5, 5, 6)); // 16だが 6
  assert.equal(s.fails, 1);
  assert.equal(s.best, 0);
  s = act(ev, s, 'roll', dice(5, 5, 1));
  assert.equal(s.best, 10);
  s = act(ev, s, 'end');
  assert.equal(s.done, true);
  assert.equal(s.score, 10);
  assert.ok(Math.abs(poleChance(1, 5) - 1 / 6) < 1e-9);
  assert.ok(Math.abs(poleChance(2, 2) - 25 / 36) < 1e-9);
  assert.equal(poleChance(2, 11), 0);
});

test('しあい：1人だけ・ロボくんと・4人。じゅんばんに あそんで ごうけいで きそう', () => {
  const solo = newMatch(['ゆい']);
  assert.equal(solo.players.length, 1);
  const vs = newMatch(['ゆい'], { robot: true, level: 'hard' });
  assert.equal(vs.players[1].name, CPU_NAME);
  assert.equal(vs.level, 'hard');
  assert.equal(isCpuTurn(vs), false);
  assert.equal(newMatch(['a', 'b', 'c', 'd'], { robot: true }).players.length, 4, 'ロボくんを 入れて 4人まで');
  assert.deepEqual(newMatch(['a', 'b']).players.map((p) => p.color), ['red', 'blue']);
  const m0 = newMatch(['  <b>なまえが ながすぎる なまえ ', '']);
  assert.equal(m0.players[0].name, 'bなまえが なが');
  assert.equal(m0.players[1].name, '2P');

  let m = newMatch(['a', 'b'], { robot: true });
  for (let seed = 1; seed <= 30; seed++) {
    const end = playAll(m, makeRng(seed));
    assert.equal(end.over, true);
    assert.ok(end.scores.every((row) => row.every((v) => Number.isInteger(v))));
    const st = standings(end);
    assert.equal(st[0].total, Math.max(...totals(end)));
  }
});

test('しあい：おわった 人の てんを つけて つぎの 人、みんな おわったら つぎの しゅもく', () => {
  let m = newMatch(['a', 'b']);
  assert.equal(nextTurn(m), m, 'おわって いないと すすまない');
  m = { ...m, ev: { ...m.ev, done: true, score: 12 } };
  m = finishTurn(m);
  m = finishTurn({ ...m, ev: { ...m.ev, score: 99 } });
  assert.equal(m.scores[0][0], 12, '2かい つけても かわらない');
  assert.equal(eventComplete(m), false);
  m = nextTurn(m);
  assert.equal(m.turn, 1);
  assert.equal(currentPlayer(m).name, 'b');
  m = nextTurn(finishTurn({ ...m, ev: { ...m.ev, done: true, score: 20 } }));
  assert.equal(m.eventIndex, 1);
  assert.equal(m.turn, 0);
  assert.deepEqual(eventStandings(m, 0).map((x) => x.p), [1, 0]);
});

test('じゅんい：おなじ てんは おなじ じゅんい', () => {
  const m = newMatch(['a', 'b', 'c']);
  assert.deepEqual(standings(m, [10, 20, 10]).map((x) => [x.p, x.rank]), [[1, 1], [0, 2], [2, 2]]);
});

test('ランキング：10いまで。ロボくんは のらない。おなじ てんなら 前の きろくが 上', () => {
  let rec = emptyRecords();
  rec.ranking = Array.from({ length: 10 }, (_, i) => ({ name: `r${i}`, score: 100 - i * 5, date: 'd' }));
  const m = newMatch(['ゆい'], { robot: true });
  m.scores = [Array(10).fill(9), Array(10).fill(20)]; // 90, 200
  const r = addToRanking(rec, m, '2026/12/11');
  assert.equal(r.records.ranking.length, 10);
  assert.deepEqual(r.ranks, [4, 0], '90てんは 前から ある r2（90）の つぎ');
  assert.ok(!r.records.ranking.some((x) => x.name === CPU_NAME));
  assert.equal(r.records.plays, 1);
  const low = { ...m, scores: [Array(10).fill(0), Array(10).fill(0)] };
  assert.deepEqual(addToRanking(r.records, low, 'x').ranks, [0, 0]);
});

test('じこベスト：こえた ときだけ かわる。ロボくんは のらない', () => {
  let { records, isNew } = updateBest(emptyRecords(), 'javelin', { name: 'ゆい' }, 15, 'd');
  assert.equal(isNew, true);
  assert.equal(updateBest(records, 'javelin', { name: 'あ' }, 15, 'd').isNew, false);
  assert.equal(updateBest(records, 'javelin', { name: CPU_NAME, cpu: true }, 30, 'd').isNew, false);
  ({ records } = updateBest(records, 'javelin', { name: 'あ' }, 16, 'd'));
  assert.equal(records.best.javelin.name, 'あ');
});

test('まえの はんの ランキングを ひきつぐ', () => {
  const rec = mergeLegacy(emptyRecords(), [{ name: 'むかし', score: 150, date: '2026/3/8' }, { bad: 1 }, { name: 'x', score: 'NaN' }]);
  assert.deepEqual(rec.ranking, [{ name: 'むかし', score: 150, date: '2026/3/8' }]);
});

test('バックアップ：書き出して 読みこめる。ちがう ファイルや こわれた ものは はじく', () => {
  const rec = { ranking: [{ name: 'ゆい', score: 120, date: 'd' }], best: { '100m': { value: 30, name: 'ゆい', date: 'd' }, nope: { value: 1, name: 'x' } }, plays: 3 };
  const b = makeBackup({ records: rec, settings: { muted: true } }, new Date('2026-12-11T00:00:00Z'));
  const back = parseBackup(JSON.stringify(b));
  assert.deepEqual(back.records.ranking, rec.ranking);
  assert.deepEqual(Object.keys(back.records.best), ['100m']);
  assert.equal(back.settings.muted, true);
  assert.throws(() => parseBackup('{'), /よめません/);
  assert.throws(() => parseBackup(JSON.stringify({ format: 'undokai-backup', version: 1 })), /ないみたい/);
  assert.throws(() => parseBackup(JSON.stringify({ ...b, version: 9 })), /あたらしすぎる/);
  assert.deepEqual(sanitizeRecords(null), emptyRecords());
  assert.deepEqual(sanitizeRecords({ ranking: 'x', plays: -1 }), emptyRecords());
});

test('とちゅうの しあいの チェック', () => {
  const m = newMatch(['a'], { robot: true });
  assert.equal(isValidMatch(JSON.parse(JSON.stringify(m))), true);
  assert.equal(isValidMatch({ ...m, eventIndex: 10 }), false);
  assert.equal(isValidMatch({ ...m, turn: 2 }), false);
  assert.equal(isValidMatch({ ...m, scores: [[1]] }), false);
  assert.equal(isValidMatch({ ...m, level: 'god' }), false);
  assert.equal(isValidMatch(null), false);
});

test('bestOf：ファウル（null）は 0', () => {
  assert.equal(bestOf([null, null]), 0);
  assert.equal(bestOf([null, 7, 3]), 7);
});
