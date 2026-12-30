import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { excerpts, sameUrl } from '../scripts/find.mjs';
import { expand, save, km } from '../scripts/add-batch.mjs';
import { words } from '../scripts/check-live.mjs';

test('資料さがし：改行で切れた言葉も見つけ、重なる抜き出しはまとめる', () => {
  assert.deepEqual(excerpts('ああ目賀\n田城いい', '目賀田', { before: 1, after: 1 }), ['あ目賀田城']);
  assert.equal(excerpts('城城城', '城', { after: 10 }).length, 1);
  assert.ok(sameUrl('https://ja.wikipedia.org/wiki/%E5%9F%8E', 'http://ja.wikipedia.org/wiki/城'));
});
const batch = {
  name: 'tameshi', wikipedia: { 'wp-x': '城 A' }, castles: { x: { name: 'X', role: [['文', 'a b', 'tradition']], sources: 'a' } },
  articles: { eki: { catchcopy: '題', body: [['見出し', '本文', 'a']] } }, nearby: { eki: 'castle:x' }, relations: [['warlord:w', 'castle:x', 'built', 'a']],
};
test('原稿から作るデータは、すべてレビュー待ちになる', () => {
  const out = expand(batch, '2026-12-30');
  assert.ok(out.every((r) => r.rec.status === 'review'));
  const castle = out.find((r) => r.dir === 'castles').rec;
  assert.deepEqual(castle.role[0], { p: '文', certainty: 'tradition', sources: [{ source: 'a' }, { source: 'b' }] });
  assert.equal(out.find((r) => r.dir === 'relations').rec.edges.length, 2);
  assert.equal(out.find((r) => r.dir === 'sources').rec.priority, 'C');
});
test('公開済みのデータがあれば、何も書かずに止まる', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ensen-batch-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  for (const d of ['sources', 'castles', 'stations', 'station_articles', 'relations']) fs.mkdirSync(path.join(dir, d));
  const put = (f, o) => fs.writeFileSync(path.join(dir, f), JSON.stringify(o));
  put('stations/eki.json', { id: 'eki', status: 'unresearched', name: '駅' });
  put('castles/x.json', { id: 'x', status: 'published' });
  const records = expand(batch, '2026-12-30');
  assert.throws(() => save(records, dir), /上書きしません/);
  assert.equal(fs.readdirSync(path.join(dir, 'sources')).length, 0);
  put('castles/x.json', { id: 'x', status: 'review' });
  save(records, dir);
  const st = JSON.parse(fs.readFileSync(path.join(dir, 'stations/eki.json'), 'utf8'));
  assert.deepEqual([st.status, st.catchcopy, st.name], ['review', '題', '駅']);
});
test('距離の計算と、公開ページの比べ方', () => {
  assert.ok(Math.abs(km({ lat: 35, lng: 135 }, { lat: 36, lng: 135 }) - 111.2) < 0.5);
  assert.equal(words('<head><title>x</title></head><a href="a.html">城 跡</a>'), words('<a href="a">城跡</a>'));
});
