import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildItem, updateItem, CATEGORIES } from '../js/logic.js';
import {
  stampItems, countByCategory, computeAwards, newAwards, parseSeen, nextGoal, stampPages, stampTilt, becameStamp,
} from '../js/stamps.js';

const NOW = '2026-12-01T00:00:00.000Z';
let seq = 0;
function done(category = 'travel', date = '', extra = {}) {
  seq += 1;
  return { ...buildItem({ title: `項目${seq}`, kind: 'done', category, date }, null, NOW), ...extra };
}
function wish(category = 'travel') {
  return buildItem({ title: 'やりたい', kind: 'wish', category }, null, NOW);
}
const byId = (awards, id) => awards.find((a) => a.id === id);

test('スタンプは保管中でない思い出だけ', () => {
  const items = [done(), wish(), done('food', '', { archived: true })];
  assert.equal(stampItems(items).length, 1);
  assert.deepEqual(countByCategory(items), { travel: 1 });
});

test('合計の賞：0個では何も取れず、1個で「はじめてのスタンプ」', () => {
  assert.equal(computeAwards([]).filter((a) => a.earned).length, 0);
  const a = computeAwards([done()]);
  assert.equal(byId(a, 'total-1').earned, true);
  assert.equal(byId(a, 'total-10').earned, false);
  assert.equal(byId(a, 'total-10').count, 1);
});

test('カテゴリの賞は 3・10・25 個で段階が上がる', () => {
  const two = Array.from({ length: 2 }, () => done('food'));
  assert.equal(byId(computeAwards(two), 'cat-food-bronze').earned, false);
  const three = [...two, done('food')];
  const a = computeAwards(three);
  assert.equal(byId(a, 'cat-food-bronze').earned, true);
  assert.equal(byId(a, 'cat-food-silver').earned, false);
  assert.equal(byId(a, 'cat-food-silver').count, 3);
  const ten = Array.from({ length: 10 }, () => done('food'));
  assert.equal(byId(computeAwards(ten), 'cat-food-silver').earned, true);
  // カテゴリなしの思い出はカテゴリの賞に数えないが、合計には数える
  const none = Array.from({ length: 3 }, () => done(''));
  const b = computeAwards(none);
  assert.equal(b.filter((x) => x.category && x.earned).length, 0);
  assert.equal(byId(b, 'total-1').earned, true);
});

test('全カテゴリ制覇', () => {
  const almost = CATEGORIES.slice(1).map((c) => done(c.id));
  assert.equal(byId(computeAwards(almost), 'all-categories').earned, false);
  assert.equal(byId(computeAwards(almost), 'all-categories').count, CATEGORIES.length - 1);
  const all = [...almost, done(CATEGORIES[0].id)];
  assert.equal(byId(computeAwards(all), 'all-categories').earned, true);
});

test('賞の id は重複しない', () => {
  const ids = computeAwards([]).map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('新しく取った賞だけを返す', () => {
  const items = [done('food'), done('food'), done('food')];
  const awards = computeAwards(items);
  assert.deepEqual(newAwards(awards, []).map((a) => a.id), ['total-1', 'cat-food-bronze']);
  assert.deepEqual(newAwards(awards, ['total-1']).map((a) => a.id), ['cat-food-bronze']);
  assert.deepEqual(newAwards(awards, ['total-1', 'cat-food-bronze']), []);
});

test('見せた賞の保存値の読み込み', () => {
  assert.deepEqual(parseSeen('["a","b"]'), ['a', 'b']);
  assert.equal(parseSeen(null), null);
  assert.equal(parseSeen('{'), null);
  assert.equal(parseSeen('[1]'), null);
});

test('台紙の空きマスは次の段階まで', () => {
  assert.equal(nextGoal(0), 3);
  assert.equal(nextGoal(2), 3);
  assert.equal(nextGoal(3), 10);
  assert.equal(nextGoal(24), 25);
  assert.equal(nextGoal(25), 30);
  assert.equal(nextGoal(30), 40);
});

test('スタンプ帳：カテゴリ順・カテゴリなしは最後・中は日付の古い順', () => {
  const a = done('food', '2024-05');
  const b = done('travel', '2023');
  const c = done('travel', '2020-01-02');
  const d = done('', '2022');
  const pages = stampPages([a, b, c, d, wish('learning')]);
  assert.deepEqual(pages.map((p) => p.category), ['travel', 'food', '']);
  assert.deepEqual(pages[0].stamps.map((s) => s.id), [c.id, b.id]);
  assert.equal(pages[0].goal, 3);
  assert.equal(pages[2].label, 'カテゴリなし');
  const food = stampPages(Array.from({ length: 3 }, () => done('food')))[0];
  assert.deepEqual(food.medals, ['🥉']);
  assert.equal(food.goal, 10);
});

test('スタンプの傾きは -8〜8 度で、同じ項目なら同じ', () => {
  for (const id of ['a', 'abc', 'zzzzzz', '0123456789']) {
    const t = stampTilt(id);
    assert.ok(t >= -8 && t <= 8);
    assert.equal(stampTilt(id), t);
  }
});

test('ハンコを押すのは、新しい思い出と、やりたいこと→達成のときだけ', () => {
  const w = wish();
  const achieved = updateItem(w, { kind: 'done' });
  assert.equal(becameStamp(w, achieved), true);
  assert.equal(becameStamp(null, done()), true);
  assert.equal(becameStamp(null, w), false);
  const d = done();
  assert.equal(becameStamp(d, updateItem(d, { title: '変更' })), false);
  assert.equal(becameStamp(d, updateItem(d, { archived: true })), false);
});
