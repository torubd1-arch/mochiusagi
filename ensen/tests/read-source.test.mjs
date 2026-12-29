import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { agentFor, retryDelay, isReadable, htmlToText, decode } from '../scripts/read-source.mjs';

test('Wikipedia にだけ、連絡先の入った名乗りを使う', () => {
  assert.match(agentFor('ja.wikipedia.org'), /BurariEnsenResearch.*https:/);
  assert.doesNotMatch(agentFor('www.city.daito.lg.jp'), /Burari/);
  assert.doesNotMatch(agentFor('evilwikipedia.org'), /Burari/);
  assert.doesNotMatch(agentFor('ja.wikipedia.org'), /@/);
});
test('混雑のときだけ、指示された時間を待って読み直す', () => {
  assert.equal(retryDelay(429, '44'), 45000);
  assert.equal(retryDelay(408, ''), 20000);
  assert.equal(retryDelay(429, '3600'), null);
  for (const s of [200, 403, 404, 0]) assert.equal(retryDelay(s, ''), null);
});
test('エラー画面や文字の無い PDF を、読めたことにしない', () => {
  assert.equal(isReadable(408, 'あ'.repeat(500)), false);
  assert.equal(isReadable(200, '[PDF 1ページ]\n'), false);
  assert.equal(isReadable(200, 'あ'.repeat(100)), true);
});
test('Shift_JIS のページを読み、本文だけを取り出す', () => {
  const b = Buffer.concat([Buffer.from('<meta charset="Shift_JIS"><script>x</script><p>'), Buffer.from([0x8f, 0xe9]), Buffer.from('&amp;</p>')]);
  assert.equal(htmlToText(decode(b)), '城&');
});
test('取得した資料は、公開リポジトリに入れない', () => {
  assert.match(readFileSync(new URL('../.gitignore', import.meta.url), 'utf8'), /^\.cache\/$/m);
});
