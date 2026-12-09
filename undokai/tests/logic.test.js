// ルールと しあいの すすみかたの テスト（node --test）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENTS, eventById, initEvent, act, actionsOf, cpuAction, runValue, cmText, makeRng,
  newMatch, matchAct, finishEvent, nextEvent, playerFor, isCpuTurn, matchWinner, CPU_NAME,
  emptyRecords, updateBest, addGame, makeBackup, parseBackup, sanitizeRecords, sanitizeLegacy,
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

/** しあいを さいごまで コンピュータに やらせる */
function playAll(m, rng, check) {
  let guard = 0;
  while (!m.over) {
    const ev = EVENTS[m.eventIndex];
    while (!m.ev.done) {
      const before = m.ev;
      m = matchAct(m, cpuAction(ev, m.ev), rng);
      check?.(ev, before, m.ev);
      assert.ok(++guard < 5000, 'おわらない');
    }
    m = finishEvent(m);
    m = nextEvent(m);
  }
  return m;
}

test('6しゅもく そろっていて、ルールの せつめいが ある', () => {
  assert.deepEqual(EVENTS.map((e) => e.id), ['kakekko', 'tamairi', 'shogai', 'softball', 'habatobi', 'relay']);
  for (const e of EVENTS) {
    assert.ok(e.rules.length >= 2, e.id);
    assert.ok([10, 20].includes(e.points));
  }
  assert.equal(eventById('relay').points, 20);
});

test('どの たねでも しあいが さいごまで すすみ、あか・しろが こうごに ふる', () => {
  for (let seed = 1; seed <= 200; seed++) {
    let m = newMatch(['あい']);
    m = playAll(m, makeRng(seed), (ev, before, after) => {
      if (before.turn !== after.turn && !after.done) {
        // ターンが かわる ときは あか→しろ→（つぎの ラウンド）あか
        assert.equal(after.turn, 1 - before.turn);
        if (before.turn === 1) assert.equal(after.round, before.round + 1);
      }
    });
    assert.equal(m.results.length, 6);
    assert.equal(m.points[0] + m.points[1], 70);
    for (const r of m.results) assert.ok([0, 1, -1].includes(r.winner));
  }
});

test('ボタンを おしても もとの じょうたいは かわらない', () => {
  for (const ev of EVENTS) {
    const s = deepFreeze(initEvent(ev));
    const id = actionsOf(ev, s).find((a) => !a.disabled).id;
    const n = act(ev, s, id, makeRng(3));
    assert.notEqual(n, s);
    assert.equal(s.step, 0);
  }
});

test('つかえない ボタンは なにも おきない', () => {
  const ev = eventById('kakekko');
  const s = initEvent(ev);
  assert.equal(act(ev, s, 'go', dice()), s);
  assert.equal(act(ev, s, 'reroll', dice()), s);
  const hb = eventById('habatobi');
  const h = initEvent(hb);
  assert.equal(act(hb, h, 'jump', dice()), h, 'じょそう なしでは とべない');
});

test('かけっこ：6は 0、ふりなおしは 1かい、ふりなおしたら その目で すすむ', () => {
  const ev = eventById('kakekko');
  assert.equal(runValue([6, 6]), 0);
  assert.equal(runValue([3, 6]), 3);
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(1, 6));
  assert.equal(s.phase, 'decide');
  assert.deepEqual(s.marks, ['ok', 'bad']);
  assert.equal(actionsOf(ev, s)[0].label, '🏃 1マス すすむ');
  s = act(ev, s, 'reroll', dice(5, 4));
  assert.equal(s.teams[0].pos, 9);
  assert.equal(s.turn, 1, 'ふりなおしたら つぎの 組の ばん');
  assert.equal(s.phase, 'ready');
});

test('かけっこ：あかが 先に ゴールしても しろは そのラウンドを ふれる。おなじ ラウンドなら 先まで 行った ほうの かち', () => {
  const ev = eventById('kakekko');
  let s = initEvent(ev);
  s.teams[0].pos = 18;
  s.teams[1].pos = 15;
  s = act(ev, s, 'roll', dice(5, 5));
  s = act(ev, s, 'go');
  assert.equal(s.done, false);
  assert.equal(s.turn, 1);
  s = act(ev, s, 'roll', dice(5, 4));
  s = act(ev, s, 'go');
  assert.equal(s.done, true);
  assert.equal(s.winner, 0, '28 と 24');
});

test('玉入れ：1・2・3は 入る。3かいずつ なげて おわり', () => {
  const ev = eventById('tamairi');
  let s = initEvent(ev);
  s = act(ev, s, 'throw', dice(1, 2, 3, 4, 5, 6));
  assert.equal(s.teams[0].balls, 3);
  assert.deepEqual(s.marks, ['hit', 'hit', 'hit', 'miss', 'miss', 'miss']);
  for (let i = 0; i < 5; i++) s = act(ev, s, 'throw', makeRng(i));
  assert.equal(s.done, true);
  assert.equal(s.teams[0].throws.length, 3);
  assert.equal(s.teams[1].throws.length, 3);
});

test('しょうがいぶつ：ごうけいが たりないと すすめない。ゾロ目は 2つ クリア', () => {
  const ev = eventById('shogai');
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(1, 2)); // 3 < 4
  assert.equal(s.teams[0].at, 0);
  assert.equal(s.last.ok, false);
  s = act(ev, s, 'roll', dice(3, 3)); // しろ：ゾロ目 6 ≥ 4
  assert.equal(s.teams[1].at, 2);
  assert.equal(s.msg, 'ゾロ目！ 2つ いっきに クリア！');
  s.teams[0].at = 3;
  s = act(ev, s, 'roll', dice(2, 3)); // パンくい 5いじょう
  assert.equal(s.teams[0].at, 4);
  s = act(ev, s, 'roll', dice(1, 1)); // しろ：とびばこ 2 < 7
  assert.equal(s.done, true);
  assert.equal(s.winner, 0);
});

test('ボールなげ：ごうけい×3m、3つ そろうと 2ばい、いちばん とおい きろくで くらべる', () => {
  const ev = eventById('softball');
  assert.equal(ev.distance([1, 2, 3]), 18);
  assert.equal(ev.distance([4, 4, 4]), 72);
  let s = initEvent(ev);
  s = act(ev, s, 'roll', dice(6, 6, 5));
  s = act(ev, s, 'go');
  assert.equal(s.teams[0].best, 51);
  s = act(ev, s, 'roll', dice(1, 1, 2));
  s = act(ev, s, 'reroll', dice(2, 2, 2));
  assert.equal(s.teams[1].best, 36);
  assert.equal(s.last.super, true);
});

test('はばとび：6で ファウル（0）、ジャンプは ごうけい×20cm、じょそうは 5ほまで', () => {
  const ev = eventById('habatobi');
  let s = initEvent(ev);
  s = act(ev, s, 'run', dice(4));
  s = act(ev, s, 'run', dice(5));
  assert.equal(s.turn, 0);
  s = act(ev, s, 'jump');
  assert.equal(s.teams[0].best, 180);
  assert.equal(s.turn, 1);
  s = act(ev, s, 'run', dice(2));
  s = act(ev, s, 'run', dice(6));
  assert.deepEqual(s.teams[1].jumps, [0]);
  assert.equal(s.turn, 0, 'ファウルで ターン おわり');
  for (const v of [1, 1, 1, 1, 1]) s = act(ev, s, 'run', dice(v));
  assert.equal(actionsOf(ev, s).find((a) => a.id === 'run').disabled, true);
  assert.equal(cmText(180), '1m80cm');
  assert.equal(cmText(60), '60cm');
  assert.equal(cmText(200), '2m');
});

test('リレー：走者ごとに サイコロの 数が かわり、チームの 人が じゅんばんに 走る', () => {
  const ev = eventById('relay');
  let m = newMatch(['あ', 'い', 'う', 'え']);
  m = { ...m, eventIndex: 5, ev: initEvent(ev) };
  const runners = [];
  while (!m.ev.done) {
    if (m.ev.phase === 'ready') {
      runners.push(playerFor(m, m.ev.turn).name);
      const n = ev.legs[m.ev.round - 1];
      m = matchAct(m, 'roll', makeRng(m.ev.step + 1));
      assert.equal(m.ev.dice.length, n);
    } else m = matchAct(m, 'go');
  }
  // あか：あ・う、しろ：い・え が こうたいで 走る
  assert.deepEqual(runners, ['う', 'え', 'あ', 'い', 'う', 'え', 'あ', 'い']);
  m = finishEvent(m);
  assert.equal(m.results[0].gained.reduce((a, b) => a + b), 20);
});

test('しあい：1人なら しろは ロボくん、3人なら あか2人・しろ1人', () => {
  const m1 = newMatch(['ゆい']);
  assert.equal(m1.players[1].name, CPU_NAME);
  assert.equal(m1.players[1].cpu, true);
  assert.equal(isCpuTurn(m1), false);
  assert.equal(isCpuTurn({ ...m1, ev: { ...m1.ev, turn: 1 } }), true);
  const m3 = newMatch(['a', 'b', 'c']);
  assert.deepEqual(m3.teams.map((t) => t.members.length), [2, 1]);
  assert.equal(playerFor(m3, 0).name, 'a');
  assert.equal(playerFor({ ...m3, eventIndex: 1 }, 0).name, 'c', 'しゅもくごとに こうたい');
  const m0 = newMatch(['  <b>なまえが ながすぎる なまえ ', '']);
  assert.equal(m0.players[0].name, 'bなまえが なが');
  assert.equal(m0.players[1].name, '2P');
});

test('とくてん：かつと 10てん、ひきわけは 5てんずつ。2かい finishEvent しても ふえない', () => {
  let m = newMatch(['a', 'b']);
  m.ev.done = true;
  m.ev.winner = -1;
  m = finishEvent(m);
  m = finishEvent(m);
  assert.deepEqual(m.points, [5, 5]);
  m = nextEvent(m);
  assert.equal(m.eventIndex, 1);
  m.ev.done = true;
  m.ev.winner = 1;
  m = finishEvent(nextEvent(m));
  assert.deepEqual(m.points, [5, 15]);
  assert.equal(matchWinner(m), 1);
});

test('きろく：さいこう きろくの こうしんと かち数', () => {
  const ev = eventById('softball');
  let m = newMatch(['ゆい']);
  m = { ...m, eventIndex: 3, ev: { ...initEvent(ev), done: true } };
  m.ev.teams[0].best = 30;
  m.ev.teams[1].best = 45;
  let { records, news } = updateBest(emptyRecords(), m, '2026/12/9');
  assert.equal(records.best.softball.value, 45);
  assert.equal(records.best.softball.name, CPU_NAME);
  assert.equal(news.length, 1);
  assert.equal(news[0].text, '45m');
  ({ records, news } = updateBest(records, m, 'x'));
  assert.equal(news.length, 0, 'おなじ きろくは しんきろくに しない');
  // かけっこは きろく なし
  const k = updateBest(records, { ...newMatch(['a']), ev: { ...initEvent(eventById('kakekko')), done: true } }, 'x');
  assert.equal(k.news.length, 0);
  m.points = [30, 40];
  records = addGame(records, m, '2026/12/9');
  assert.deepEqual(records.tally, [0, 1, 0]);
  assert.deepEqual(records.games[0].names, [['ゆい'], [CPU_NAME]]);
});

test('バックアップ：書き出して 読みこめる。ちがう ファイルや こわれた データは はじく', () => {
  let rec = emptyRecords();
  rec.best.tamairi = { value: 12, name: 'ゆい', team: 0, cpu: false, date: '2026/12/9' };
  rec.tally = [3, 1, 0];
  const legacy = [{ name: 'むかし', score: 120, date: '2026/3/8' }];
  const text = JSON.stringify(makeBackup({ records: rec, legacy, settings: { muted: true } }));
  const back = parseBackup(text);
  assert.deepEqual(back.records.best.tamairi, rec.best.tamairi);
  assert.deepEqual(back.records.tally, [3, 1, 0]);
  assert.deepEqual(back.legacy, legacy);
  assert.equal(back.settings.muted, true);
  assert.throws(() => parseBackup('{'), /よめません/);
  assert.throws(() => parseBackup('{"format":"golf"}'), /ないみたい/);
  assert.throws(() => parseBackup(JSON.stringify({ format: 'undokai-backup', version: 99 })), /あたらしすぎる/);
  const junk = sanitizeRecords({ best: { tamairi: { value: 'x' }, kakekko: { value: 5, name: 'a' } }, tally: [1, 'a', 2], games: [{ points: [1] }, 3] });
  assert.deepEqual(junk, emptyRecords());
  assert.deepEqual(sanitizeLegacy([{ name: 'a', score: 3 }, { name: 1 }, null]), [{ name: 'a', score: 3, date: '' }]);
});
