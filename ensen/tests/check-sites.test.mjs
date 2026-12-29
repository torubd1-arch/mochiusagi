import test from 'node:test';
import assert from 'node:assert/strict';
import { isTarget, judge } from '../scripts/check-sites.mjs';

const U = 'https://www.example.com/a';
const ok = { status: 200, finalUrl: U, body: '<p>お寺の歴史</p>', title: '歴史' };
const base = { title: '歴史', japanese: true };

test('点検の対象：公的な名前と Wikipedia は外し、だれでも取れる名前は入れる', () => {
  for (const h of ['www.city.kobe.lg.jp', 'www.kyohaku.go.jp', 'www.city.uji.kyoto.jp', 'www.pref.nara.jp', 'www2.city.kyoto.lg.jp', 'ja.wikipedia.org']) assert.equal(isTarget(h), false, h);
  for (const h of ['inari.jp', 'www.todaiji.or.jp', 'www.gokounomiya.kyoto.jp', 'www.city.example.com', 'www.city.kobe.lg.jp.example.com']) assert.equal(isTarget(h), true, h);
});

test('正常なサイトは異常にしない（www の有無だけの転送も正常）', () => {
  assert.equal(judge(U, ok, base).state, '正常');
  assert.equal(judge(U, { ...ok, finalUrl: 'https://example.com/a' }, base).state, '正常');
});

test('転送・証明書・開けない・内容の激変を見つける', () => {
  const bad = [
    { ...ok, finalUrl: 'https://other.example.net/' }, { tls: true }, { error: 'timeout' }, { ...ok, status: 404 },
    { ...ok, body: 'オンラインカジノのお寺' }, { ...ok, body: 'buy now' }, { ...ok, title: '別の題名' },
  ];
  for (const r of bad) assert.equal(judge(U, r, base).state, '異常', JSON.stringify(r));
});

test('許可リストに無くて読めないサイトは「異常」と区別する', () => {
  assert.equal(judge(U, { blocked: true }, base).state, '点検できず');
});
