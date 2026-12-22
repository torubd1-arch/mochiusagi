import { describe, expect, it } from 'vitest';
import { canRetry, newSession, reduce, reshuffle, totalMs, liveMs, fmtSec, restore, type SessionState } from '../../src/game/session';
import { correctResponse, type Question, type Response } from '../../src/core/question';
import { buildCourse, buildDaily, COURSE_WORLDS, LEVELS } from '../../src/gen';
import { answerSig, keyDistance, similarQuestion } from '../../src/gen/similar';
import { emptyData, validate, type SaveData } from '../../src/store/data';
import { addDays, availableSkills, dailyCandidates, finishSession, isUnlocked, parentStats } from '../../src/store/progress';
import { exportJson, importJson } from '../../src/store/storage';
import { CONFIG } from '../../src/config';
import { readFileSync } from 'node:fs';
import { furiPieces, unknownKanji } from '../../src/furi/furi';
import { handAngles, fmtClockAmPm, fmt, q2 } from '../../src/core/units';
import { maskVisual, nextPic, questionVisual } from '../../src/core/pics';
import { unitOfLabel } from '../../src/ui/Answers';
import { ZUKAN, zukanStatus } from '../../src/gen/zukan';
import { ALL_COSMETICS, cosmeticsOwned, nextCosmetic, SLOTS, slotItems, toLook } from '../../src/store/cosmetics';

function wrongResponse(q: Question): Response {
  switch (q.kind) {
    case 'choice': return { kind: 'choice', index: (q.answer + 1) % 3 };
    case 'compare': return { kind: 'compare', side: q.answer === 'left' ? 'right' : 'left' };
    case 'order': return { kind: 'order', order: [...q.answer].reverse() };
    case 'number': return { kind: 'number', value: q.answer + 1 };
    case 'clockSet': return { kind: 'clockSet', time: { h: q.target.h, m: (q.target.m + 5) % 60 } };
  }
}

/** 1問 1000ms で こたえ、wrongAt の問題だけ 1回 まちがえる */
function play(courseId: string, qs: Question[], wrongAt: number[] = []): SessionState {
  let s = newSession('attack', courseId, qs);
  let t = 0;
  s = reduce(s, { type: 'go', now: t });
  for (let i = 0; i < qs.length; i++) {
    if (wrongAt.includes(i)) {
      t += 1000;
      s = reduce(s, { type: 'answer', response: wrongResponse(qs[i]), now: t });
      t += 5000; // 解説を読む時間は はからない
      s = reduce(s, { type: 'confirm', now: t });
      // おなじ 問題に もういちど こたえる（ならびが かわって いる）
      t += 1000;
      s = reduce(s, { type: 'answer', response: correctResponse(s.questions[i]), now: t });
      t += 650;
      s = reduce(s, { type: 'next', now: t });
      continue;
    }
    t += 1000;
    s = reduce(s, { type: 'answer', response: correctResponse(qs[i]), now: t });
    t += 650; // 正解演出
    s = reduce(s, { type: 'next', now: t });
  }
  return s;
}

describe('セッション', () => {
  const qs = buildCourse('water', 1, 1);
  it('こたえる時間だけ はかる・誤答は +3秒', () => {
    const s = play('water-1', qs, [2, 5]);
    expect(s.phase).toBe('finished');
    expect(s.answerMs).toBe(12000); // まちがえた 問題は 2かい こたえる
    expect(s.penalties).toBe(2);
    expect(totalMs(s)).toBe(12000 + 2 * CONFIG.PENALTY_SEC * 1000);
    expect(s.records.filter((r) => r.firstCorrect).length).toBe(8);
  });
  it('まちがえたら 少しだけ 変えた にた問題（答えが ちがう）・せいかい するまで すすまない', () => {
    const i = qs.findIndex((q) => q.kind === 'choice');
    let s = reduce(newSession('attack', 'water-1', qs), { type: 'go', now: 0 });
    for (let k = 0; k < i; k++) {
      s = reduce(s, { type: 'answer', response: correctResponse(qs[k]), now: k * 10 + 5 });
      s = reduce(s, { type: 'next', now: k * 10 + 9 });
    }
    const q0 = s.questions[i];
    s = reduce(s, { type: 'answer', response: wrongResponse(q0), now: 5000 });
    s = reduce(s, { type: 'confirm', now: 6000 });
    expect(s.index).toBe(i);
    expect(s.phase).toBe('answer');
    const q1 = s.questions[i];
    expect(q1.kind).toBe('choice');
    expect(q1.skill).toBe(q0.skill);
    expect(q1.key).not.toBe(q0.key);
    expect(answerSig(q1)).not.toBe(answerSig(q0));
    expect(q1.id).not.toBe(q0.id);
    // もういちど まちがえると また +3秒
    s = reduce(s, { type: 'answer', response: wrongResponse(q1), now: 9000 });
    expect(s.penalties).toBe(2);
    expect(s.records[i].firstCorrect).toBe(false);
    s = reduce(s, { type: 'confirm', now: 9500 });
    s = reduce(s, { type: 'answer', response: correctResponse(s.questions[i]), now: 12000 });
    expect(s.phase).toBe('correct');
    expect(s.records[i].firstCorrect).toBe(false);
  });
  it(`にた問題を ${CONFIG.RETRY_MAX}回 まちがえたら 答えを 見せて つぎへ`, () => {
    let s = reduce(newSession('attack', 'water-1', qs), { type: 'go', now: 0 });
    let t = 0;
    for (let k = 0; k <= CONFIG.RETRY_MAX; k++) {
      expect(s.index).toBe(0);
      expect(canRetry(s)).toBe(true);
      s = reduce(s, { type: 'answer', response: wrongResponse(s.questions[0]), now: (t += 2000) });
      expect(s.phase).toBe('explain');
      if (k < CONFIG.RETRY_MAX) expect(canRetry(s)).toBe(true);
      s = reduce(s, { type: 'confirm', now: (t += 100) });
    }
    expect(s.index).toBe(1);
    expect(s.phase).toBe('answer');
    expect(s.penalties).toBe(CONFIG.RETRY_MAX + 1);
    expect(s.records[0].firstCorrect).toBe(false);
    expect(s.records[0].tried?.length).toBe(CONFIG.RETRY_MAX);
  });
  it('にた問題：どの 技能でも 同じ 技能・同じ 形で 答えが ちがう（作れない ときは null）', () => {
    for (const w of COURSE_WORLDS) for (const lv of LEVELS) for (const seed of [1, 2, 3]) {
      for (const q of buildCourse(w, lv, seed)) {
        const c = similarQuestion(q, 1, [q.key]);
        if (!c) continue;
        expect(c.skill).toBe(q.skill);
        expect(c.kind).toBe(q.kind);
        expect(c.level).toBe(q.level);
        expect(answerSig(c)).not.toBe(answerSig(q));
      }
    }
    // 少しだけ 変える：時計の 読み 5時3分 → 分か 時が 少し ちがう
    expect(keyDistance('a|read:5:3', 'a|read:5:4')).toBeLessThan(keyDistance('a|read:5:3', 'a|read:9:40'));
  });
  it('ならべる問題の やりなおしも 正しく ずれる', () => {
    const oq = buildCourse('water', 1, 1).find((q) => q.kind === 'order')!;
    const r = reshuffle(oq, 1);
    if (oq.kind === 'order' && r.kind === 'order') {
      expect(r.answer.map((j) => r.items[j])).toEqual(oq.answer.map((j) => oq.items[j]));
      expect(r.items).not.toEqual(oq.items);
    }
  });
  it('はやすぎる まちがいは hasty（1びょう みまん）', () => {
    let s = reduce(newSession('attack', 'water-1', qs), { type: 'go', now: 0 });
    s = reduce(s, { type: 'answer', response: wrongResponse(qs[0]), now: 400 });
    expect(s.hasty).toBe(true);
    s = reduce(s, { type: 'confirm', now: 3000 });
    expect(s.hasty).toBe(false);
    s = reduce(s, { type: 'answer', response: wrongResponse(s.questions[0]), now: 5500 });
    expect(s.hasty).toBe(false); // 2.5びょう かんがえた
  });
  it('二重タップは うけつけない', () => {
    let s = reduce(newSession('attack', 'water-1', qs), { type: 'go', now: 0 });
    s = reduce(s, { type: 'answer', response: correctResponse(qs[0]), now: 500 });
    const s2 = reduce(s, { type: 'answer', response: wrongResponse(qs[0]), now: 510 });
    expect(s2).toBe(s);
  });
  it('一時停止中は 時間が すすまない', () => {
    let s = reduce(newSession('attack', 'water-1', qs), { type: 'go', now: 0 });
    s = reduce(s, { type: 'pause', now: 1000 });
    expect(liveMs(s, 99999)).toBe(1000);
    s = reduce(s, { type: 'resume', now: 50000 });
    expect(liveMs(s, 50500)).toBe(1500);
  });
  it('コンボ 3・5・10', () => {
    let s = reduce(newSession('attack', 'water-1', qs), { type: 'go', now: 0 });
    const ev: number[] = [];
    for (let i = 0; i < 10; i++) {
      s = reduce(s, { type: 'answer', response: correctResponse(qs[i]), now: i * 10 + 5 });
      if (s.comboEvent) ev.push(s.comboEvent);
      s = reduce(s, { type: 'next', now: i * 10 + 9 });
    }
    expect(ev).toEqual([3, 5, 10]);
  });
  it('秒は 小数1けた', () => {
    expect(fmtSec(12345)).toBe('12.3');
    expect(fmtSec(9999)).toBe('9.9');
  });
});

describe('記録・解放・復習', () => {
  const day1 = '2026-04-01';
  it('ベスト・ノーミス・はじめてのクリア', () => {
    const { data, result } = finishSession(emptyData(), play('water-1', buildCourse('water', 1, 1)), day1, 1);
    expect(result.official).toBe(true);
    expect(result.newBest).toBe(true);
    expect(result.newBestPerfect).toBe(true);
    expect(result.noMiss).toBe(true);
    expect(result.rewards.map((r) => r.label)).toContain('はじめての クリア');
    expect(data.courses['water-1'].best['1']).toBe(10000);
    expect(data.crystals).toBe(result.crystals);
    // ていねいボーナス：1かいめ せいかい 10もん → 3こ
    expect(result.rewards.find((r) => r.label.startsWith('1回目で 正かい'))?.crystals).toBe(3);
  });
  it('初回正解 8問は ベストにならない', () => {
    const { data, result } = finishSession(emptyData(), play('water-1', buildCourse('water', 1, 1), [0, 1]), day1, 1);
    expect(result.bestEligible).toBe(false);
    expect(data.courses['water-1'].best['1']).toBeUndefined();
  });
  it('9問以上を ちがう2日で 達成すると つぎのレベル', () => {
    let d: SaveData = emptyData();
    expect(isUnlocked(d, 'water', 2)).toBe(false);
    d = finishSession(d, play('water-1', buildCourse('water', 1, 1), [3]), day1, 1).data;
    d = finishSession(d, play('water-1', buildCourse('water', 1, 2)), day1, 2).data;
    expect(isUnlocked(d, 'water', 2)).toBe(false);
    const r = finishSession(d, play('water-1', buildCourse('water', 1, 3)), addDays(day1, 1), 3);
    expect(r.result.unlocked).toEqual(['water-2']);
    expect(isUnlocked(r.data, 'water', 2)).toBe(true);
    expect(isUnlocked(r.data, 'water', 3)).toBe(false);
  });
  it('ミックスは 3つの国の Lv1 を クリアで ひらく', () => {
    let d = emptyData();
    for (const w of ['water', 'clock'] as const) d = finishSession(d, play(`${w}-1`, buildCourse(w, 1, 1), [0, 1, 2]), day1, 1).data;
    expect(isUnlocked(d, 'mix', 1)).toBe(false);
    d = finishSession(d, play('length-1', buildCourse('length', 1, 1), [0, 1, 2]), day1, 1).data;
    expect(isUnlocked(d, 'mix', 1)).toBe(true);
  });
  it('中断から再開した回は 公式記録にしない', () => {
    const s = { ...play('water-1', buildCourse('water', 1, 1)), resumed: true };
    const { data, result } = finishSession(emptyData(), restore(s), day1, 1);
    expect(result.official).toBe(false);
    expect(data.courses['water-1']).toBeUndefined();
    expect(data.crystals).toBe(0);
  });
  it('復習の間隔：誤答→翌日、正解→3・7・14日', () => {
    const qs = buildCourse('water', 1, 1);
    const sk = qs[9].skill; // ボス（1問だけの技能）
    let d = finishSession(emptyData(), play('water-1', qs, [9]), day1, 1).data;
    expect(d.skills[sk].due).toBe(addDays(day1, 1));
    d = finishSession(d, play('water-1', qs), day1, 2).data; // 同じ日は更新しない
    expect(d.skills[sk].due).toBe(addDays(day1, 1));
    let day = addDays(day1, 1);
    for (const gap of [3, 7, 14, 14]) {
      d = finishSession(d, play('water-1', qs), day, 3).data;
      expect(d.skills[sk].due).toBe(addDays(day, gap));
      day = addDays(day, gap);
    }
  });
  it('きょうのぼうけん：はじめは 新しい技能から', () => {
    const d = emptyData();
    const c = dailyCandidates(d, day1);
    expect(c.every((x) => x.kind === 'fresh')).toBe(true);
    expect(availableSkills(d).every((x) => x.level === 1)).toBe(true);
    expect(buildDaily(c, 3).length).toBe(10);
  });
  it('保護者の集計', () => {
    let d = emptyData();
    d = finishSession(d, play('water-1', buildCourse('water', 1, 1), [0]), day1, 1).data;
    const st = parentStats(d, day1, 7);
    expect(st.sessions.length).toBe(1);
    expect(st.courseTrends[0].points.length).toBe(1);
    expect(st.accuracy[0].rate).toBeCloseTo(0.9);
  });
});

describe('バックアップ', () => {
  it('書き出し → 読みこみで もとどおり', () => {
    const d = finishSession(emptyData(), play('water-1', buildCourse('water', 1, 1)), '2026-04-01', 1).data;
    const back = importJson(exportJson(d));
    expect(back.sessions).toEqual(d.sessions);
    expect(back.courses).toEqual(d.courses);
    expect(back.crystals).toBe(d.crystals);
    expect(back.pics).toEqual(d.pics);
    expect(Object.keys(d.pics).length).toBeGreaterThan(0);
    // 絵の だんかいが ない 古い データも よめる
    const old = JSON.parse(exportJson(d));
    delete old.pics;
    expect(validate(old).pics).toEqual({});
  });
  it('ちがうデータは はじく', () => {
    expect(() => importJson('{')).toThrow();
    expect(() => importJson('{"app":"other"}')).toThrow();
    const bad = JSON.parse(exportJson(emptyData()));
    bad.sessions = [{ id: 1 }];
    expect(() => importJson(JSON.stringify(bad))).toThrow();
    expect(() => validate({ ...JSON.parse(exportJson(emptyData())), schema: 99 })).toThrow();
  });
});

describe('絵で おぼえる', () => {
  it('せいかい 2かいで「？」、さらに 3かいで 絵なし。まちがえると もどる', () => {
    let p = nextPic(undefined, true, false);
    expect(p).toEqual({ stage: 0, streak: 1, best: 0 });
    p = nextPic(p, true, false);
    expect(p).toEqual({ stage: 1, streak: 0, best: 1 });
    p = nextPic(nextPic(nextPic(p, true, false), true, false), true, false);
    expect(p).toEqual({ stage: 2, streak: 0, best: 2 });
    expect(nextPic(p, true, true)).toEqual(p); // ヒントを みた
    p = nextPic(p, false, false);
    expect(p).toEqual({ stage: 1, streak: 0, best: 2 }); // もどっても ハンコは のこる
    expect(nextPic({ stage: 1, streak: 2, best: 1 }, true, true)).toEqual({ stage: 1, streak: 2, best: 1 });
    expect(nextPic({ stage: 0, streak: 1, best: 0 }, false, false)).toEqual({ stage: 0, streak: 0, best: 0 });
  });

  it('プレイの おわりに 技能ごとの だんかいが すすむ（中断・たしかめでも）', () => {
    const qs = buildCourse('water', 1, 3);
    const picIdx = qs.map((q, i) => (q.hint ? i : -1)).filter((i) => i >= 0);
    expect(picIdx.length).toBeGreaterThan(3);
    const d = finishSession(emptyData(), play('water-1', qs, [picIdx[0]]), '2026-04-01', 1).data;
    const wrongSkill = qs[picIdx[0]].skill;
    expect(d.pics[wrongSkill].stage).toBe(0);
    for (const i of picIdx.slice(1)) expect(d.pics[qs[i].skill]).toBeTruthy();
    // 絵の ない 問題（時計を よむ など）は かわらない
    for (const [i, q] of qs.entries()) if (!q.hint && !picIdx.includes(i)) expect(d.pics[q.skill]).toBeUndefined();
  });

  it('ヒントを みた 問題は すすまない', () => {
    const qs = buildCourse('length', 1, 2);
    const i = qs.findIndex((q) => q.hint);
    let s = newSession('attack', 'length-1', qs);
    s = reduce(s, { type: 'go', now: 0 });
    for (let k = 0; k < qs.length; k++) {
      if (k === i) s = reduce(s, { type: 'hint' });
      s = reduce(s, { type: 'answer', response: correctResponse(qs[k]), now: k * 10 + 5 });
      s = reduce(s, { type: 'next', now: k * 10 + 9 });
    }
    expect(s.records[i].hint).toBe(true);
    const before = emptyData();
    before.pics[qs[i].skill] = { stage: 2, streak: 0, best: 2 };
    const d = finishSession(before, s, '2026-04-01', 1).data;
    expect(d.pics[qs[i].skill]).toEqual({ stage: 2, streak: 0, best: 2 });
  });

  it('だんかいで 問題の 絵が かわる・「？」の 絵は こたえの 数字を かくす', () => {
    for (let seed = 0; seed < 50; seed++) for (const q of buildCourse('water', 1, seed)) {
      if (!q.hint) continue;
      expect(questionVisual(q, 0)).toEqual({ visual: q.hint, hintButton: false });
      expect(questionVisual(q, 2)).toEqual({ hintButton: true });
      const m = JSON.stringify(questionVisual(q, 1).visual);
      if (q.kind === 'choice' && q.key.includes('rel:')) {
        const ans = q.explain.answerText;
        expect(m.includes(`"label":"${ans}"`), m).toBe(false);
      }
    }
    expect(maskVisual({ type: 'unitCards', units: ['L', 'dL'] }, { key: 'x|write:dL', explain: { answerText: 'dL' } } as Question))
      .toEqual({ type: 'unitCards', units: ['L', 'dL'], hide: 'symbol' });
  });

  it('せんたくしの 単位の絵・ずかん', () => {
    expect(unitOfLabel('3 dL')).toBe('dL');
    expect(unitOfLabel('デシリットル')).toBe('dL');
    expect(unitOfLabel('1 L 2 dL')).toBeNull();
    expect(unitOfLabel('3時25分')).toBeNull();
    const pics = { 'volume.compare.base': { stage: 2 as const, streak: 0, best: 2 as const } };
    const order = ZUKAN.find((e) => e.id === 'v-order')!;
    expect(zukanStatus(pics, order).done).toBe(false);
    expect(zukanStatus({ ...pics, 'volume.order.base': { stage: 1, streak: 0, best: 2 } }, order)).toEqual({ done: true, stage: 1 });
    expect(zukanStatus({}, order)).toEqual({ done: false, stage: null });
  });
});

describe('きせかえ', () => {
  it('ばしょごとに id が かさならない・はじめから 1つは つかえる', () => {
    for (const sl of SLOTS) {
      const ids = slotItems(sl).map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(slotItems(sl).some((i) => i.need === 0)).toBe(true);
    }
  });
  it('クリスタルで ひらく・つぎの もくひょう', () => {
    expect(cosmeticsOwned(0).length).toBe(SLOTS.length);
    expect(cosmeticsOwned(9999).length).toBe(ALL_COSMETICS.length);
    expect(nextCosmetic(0)?.need).toBe(1);
    expect(nextCosmetic(9999)).toBeNull();
    // はじめの うちは すぐ ふえる（10こまでに 8こ いじょう）
    expect(ALL_COSMETICS.filter((c) => c.need > 0 && c.need <= 10).length).toBeGreaterThanOrEqual(8);
    // 100こ いじょう。100こ こえても 300まで あたらしい ものが ひらく
    expect(ALL_COSMETICS.length).toBeGreaterThanOrEqual(100);
    expect(ALL_COSMETICS.filter((c) => c.need > 100).length).toBeGreaterThanOrEqual(25);
    expect(toLook({ hand: 'ruler' }).hand).toBe('ruler');
  });
  it('古い データ（color・acc）も よめる', () => {
    expect(toLook({ color: 'red', acc: 'crown' })).toEqual({ color: 'red', head: 'crown', back: 'none', face: 'none', fx: 'none', hand: 'none' });
    expect(toLook({ color: 'gold', acc: 'jet' }).back).toBe('jet');
    expect(toLook({ color: '???', head: 'cat', fx: 'nope' })).toEqual({ color: 'blue', head: 'cat', back: 'none', face: 'none', fx: 'none', hand: 'none' });
    const old = JSON.parse(exportJson(emptyData()));
    old.robot = { color: 'green', acc: 'scarf' };
    expect(validate(old).robot.face).toBe('scarf');
  });
});

describe('単位・時計', () => {
  it('針の角度', () => {
    expect(handAngles({ h: 3, m: 0 })).toEqual({ hour: 90, minute: 0 });
    expect(handAngles({ h: 15, m: 30 })).toEqual({ hour: 105, minute: 180 });
  });
  it('午前・午後・正午', () => {
    expect(fmtClockAmPm({ h: 12, m: 0 })).toBe('正午');
    expect(fmtClockAmPm({ h: 7, m: 30 })).toBe('午前7時30分');
    expect(fmtClockAmPm({ h: 19, m: 0 })).toBe('午後7時');
  });
  it('表記', () => {
    expect(fmt(q2(1, '時間', 30, '分'))).toBe('1時間30分');
    expect(fmt(q2(1, 'L', 2, 'dL'))).toBe('1 L 2 dL');
  });
});

describe('ふりがな', () => {
  const yomi = (t: string) => furiPieces(t).map((p) => (typeof p === 'string' ? p : `${p.kanji}(${p.yomi})`)).join('');
  it('ことば・数の あとの よみ', () => {
    expect(yomi('時計は 何時何分？')).toBe('時計(とけい)は 何時(なんじ)何(なん)分(ぷん)？');
    expect(yomi('1時間 = 60分')).toBe('1時間(じかん) = 60分(ぷん)');
    expect(yomi('3時45分')).toBe('3時(じ)45分(ふん)');
    expect(yomi('5分後 と 10分前')).toBe('5分(ふん)後(ご) と 10分(ぷん)前(まえ)');
    expect(yomi('正午より 後')).toBe('正午(しょうご)より 後(あと)');
    expect(yomi('正しい 答え・正かい')).toBe('正(ただ)しい 答(こた)え・正(せい)かい');
    expect(yomi('数を 数える')).toBe('数(かず)を 数(かぞ)える');
    expect(yomi('ぎゅうにゅう 1本・3本')).toBe('ぎゅうにゅう 1本(ぽん)・3本(ぼん)');
    expect(yomi('1日は 24時間・お日さま')).toBe('1日(にち)は 24時間(じかん)・お日(ひ)さま');
    expect(yomi('ABC')).toBe('ABC');
    expect(yomi('1分間・その 間・2時間後')).toBe('1分(ぷん)間(かん)・その 間(あいだ)・2時間(じかん)後(ご)');
    expect(yomi('10こに 分けた・2年上・2通り・何ばい分・いくつ分')).toBe('10こに 分(わ)けた・2年上(ねんじょう)・2通り(とおり)・何(なん)ばい分(ぶん)・いくつ分(ぶん)');
    expect(furiPieces('日', '0')).toEqual([{ kanji: '日', yomi: 'にち' }]);
    expect(furiPieces('分', '3')).toEqual([{ kanji: '分', yomi: 'ぷん' }]);
  });
  it('子どもが 見る 文字の 漢字には ぜんぶ よみが ある', () => {
    const texts = new Set<string>();
    const walk = (v: unknown) => { if (typeof v === 'string') texts.add(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    for (const w of COURSE_WORLDS) for (const lv of LEVELS) for (let s = 0; s < 30; s++) walk(buildCourse(w, lv, s));
    walk(ZUKAN);
    walk(ALL_COSMETICS);
    const dir = 'src/screens/';
    const files = ['Home', 'Worlds', 'Game', 'Result', 'Practice', 'Records', 'Collection', 'Zukan', 'NextGoal', 'Learn'].map((f) => `${dir}${f}.tsx`)
      .concat(['src/ui/Answers.tsx', 'src/ui/Visuals.tsx', 'src/ui/LearnVisuals.tsx', 'src/store/progress.ts', 'src/learn/lessons.ts']);
    for (const f of files) {
      for (const line of readFileSync(f, 'utf8').split('\n')) {
        if (/^\s*(\/\/|\*|\/\*)/.test(line) || /throw new Error|console\./.test(line)) continue;
        texts.add(line.replace(/\/\/.*$/, ''));
      }
    }
    const missing = new Map<string, string>();
    for (const t of texts) for (const k of unknownKanji(t)) if (!missing.has(k)) missing.set(k, t.trim().slice(0, 60));
    expect(Object.fromEntries(missing)).toEqual({});
  });
});
