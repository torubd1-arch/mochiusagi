import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../logic.js');

test('初回は「マイセット」1つ（初期クラブ入り）', () => {
  const st = L.loadState(null, null);
  assert.equal(st.sets.length, 1);
  assert.equal(st.sets[0].name, 'マイセット');
  assert.equal(st.sets[0].clubs.length, L.DEFAULT_CLUBS.length);
  assert.equal(st.currentId, st.sets[0].id);
});

test('旧版（v1 のクラブ配列）を1つ目のセットに移す', () => {
  const v1 = JSON.stringify([{ name: 'DR', carry: 200, total: 220 }, { name: 'PW', carry: '', total: '90' }]);
  const st = L.loadState(null, v1);
  assert.equal(st.sets.length, 1);
  assert.deepEqual(st.sets[0].clubs, [
    { name: 'DR', carry: 200, total: 220 },
    { name: 'PW', carry: null, total: 90 },
  ]);
});

test('v2 があれば v1 より優先、壊れた v2 は v1 にフォールバック', () => {
  const a = L.loadState(null, null);
  a.sets[0].name = 'A';
  const v1 = JSON.stringify([{ name: 'X', carry: 1, total: 2 }]);
  assert.equal(L.loadState(JSON.stringify(a), v1).sets[0].name, 'A');
  assert.equal(L.loadState('{壊れ', v1).sets[0].clubs[0].name, 'X');
  assert.equal(L.loadState(JSON.stringify({ sets: [] }), null).sets[0].name, 'マイセット');
});

test('新しいセットはクラブ構成だけ写し、複製は距離も写す（元とは別物）', () => {
  const st = L.loadState(null, JSON.stringify([{ name: 'DR', carry: 200, total: 220 }]));
  const base = st.sets[0];
  const n = L.addSet(st, '冬用', base, false);
  assert.deepEqual(n.clubs, [{ name: 'DR', carry: null, total: null }]);
  assert.equal(st.currentId, n.id);
  const c = L.addSet(st, '複製', base, true);
  assert.deepEqual(c.clubs, [{ name: 'DR', carry: 200, total: 220 }]);
  c.clubs[0].carry = 1;
  assert.equal(base.clubs[0].carry, 200);
});

test('同じ名前には番号が付き、名前は20文字まで', () => {
  const st = L.loadState(null, null);
  assert.equal(L.addSet(st, 'マイセット', null).name, 'マイセット (2)');
  assert.equal(L.addSet(st, 'マイセット', null).name, 'マイセット (3)');
  assert.equal(L.addSet(st, 'あ'.repeat(30), null).name.length, 20);
  const id = st.sets[1].id;
  assert.equal(L.renameSet(st, id, 'マイセット'), true);
  assert.equal(st.sets[1].name, 'マイセット (2)');
  assert.equal(L.renameSet(st, id, '  '), false);
});

test('セットは20個まで', () => {
  const st = L.loadState(null, null);
  for (let i = 1; i < L.MAX_SETS; i++) assert.ok(L.addSet(st, 'S', null));
  assert.equal(L.canAddSet(st), false);
  assert.equal(L.addSet(st, 'S', null), null);
});

test('削除：最後の1つは消せない・表示中を消すと隣に移る', () => {
  const st = L.loadState(null, null);
  const first = st.sets[0];
  assert.equal(L.removeSet(st, first.id), false);
  const b = L.addSet(st, 'B', null);
  const c = L.addSet(st, 'C', null);
  st.currentId = b.id;
  assert.equal(L.removeSet(st, b.id), true);
  assert.equal(st.currentId, c.id);
  assert.equal(L.removeSet(st, c.id), true);
  assert.equal(st.currentId, first.id);
});

test('並べ替え', () => {
  const st = L.loadState(null, null);
  const b = L.addSet(st, 'B', null);
  assert.equal(L.moveSet(st, b.id, 1), false);
  assert.equal(L.moveSet(st, b.id, -1), true);
  assert.equal(st.sets[0].id, b.id);
});

test('バックアップ：書き出したものを読み込める・v1 配列も受け付ける・不正は null', () => {
  const st = L.loadState(null, null);
  L.addSet(st, 'B', st.sets[0], true);
  const back = L.parseBackup(L.backupText(st));
  assert.deepEqual(back, st);
  assert.equal(L.parseBackup('[{"name":"DR","total":200}]').sets[0].clubs[0].total, 200);
  assert.equal(L.parseBackup('nope'), null);
  assert.equal(L.parseBackup('{"a":1}'), null);
  assert.equal(L.parseBackup('{"sets":[{"name":"x"}]}'), null);
});

test('読み込み時の整形：重複 id・負の数・名前の重複を直す', () => {
  const st = L.normalizeState({
    currentId: 'zzz',
    sets: [
      { id: 'a', name: 'A', clubs: [{ name: 'DR', carry: -5, total: 'abc' }] },
      { id: 'a', name: 'A', clubs: [] },
    ],
  });
  assert.equal(st.sets.length, 2);
  assert.notEqual(st.sets[0].id, st.sets[1].id);
  assert.equal(st.sets[1].name, 'A (2)');
  assert.deepEqual(st.sets[0].clubs[0], { name: 'DR', carry: null, total: null });
  assert.equal(st.currentId, 'a');
});
