// 画面に 出る 文字が 小学2年生までの 漢字だけか しらべる（コメントは 見ない）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const GRADE1 = '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六';
const GRADE2 =
  '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話';
const ALLOWED = new Set([...GRADE1, ...GRADE2]);
/** OS の ボタンの 名前など、そのまま 書かないと つたわらない もの */
const EXCEPTIONS = ['「共有」', '「ホーム画面に追加」', '「追加」'];
const isKanji = (c) => (c >= '一' && c <= '鿿') || c === '々';

function stripJs(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|[^:'"`\\])\/\/.*$/, '$1'))
    .join('\n');
}

function badKanji(text) {
  for (const e of EXCEPTIONS) text = text.split(e).join('');
  return [...new Set([...text].filter((c) => isKanji(c) && !ALLOWED.has(c)))];
}

const files = [
  ...readdirSync(join(root, 'js')).map((f) => ['js/' + f, (s) => stripJs(s)]),
  ['index.html', (s) => s.replace(/<!--[\s\S]*?-->/g, '')],
  ['manifest.webmanifest', (s) => s],
];

for (const [file, clean] of files) {
  test(file, () => {
    const bad = badKanji(clean(readFileSync(join(root, file), 'utf8')));
    assert.deepEqual(bad, [], `小2で ならわない 漢字：${bad.join('')}`);
  });
}
