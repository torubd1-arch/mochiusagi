// 点検をまとめて同時に行い、結果だけを短く出す。
// 使い方: npm run -s check                       レビュー待ちも含めて確認（.preview）
//         npm run -s check -- --release          公開用を作って確認（site）。レビュー待ちが残っていれば止める
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLLECTION_TO_TYPE, loadData } from './lib/data.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (args) => new Promise((done) => execFile('node', args, { cwd: root, maxBuffer: 1e8 }, (e, out, err) => done({ ok: !e, text: out + err })));
const release = process.argv.includes('--release');

const waiting = [];
const db = loadData(path.join(root, 'data'));
for (const [c, type] of Object.entries(COLLECTION_TO_TYPE)) for (const r of db[c].values()) if (r.status === 'review') waiting.push(`${type}:${r.id}`);
console.log(`レビュー待ち ${waiting.length} 件`);
if (release && waiting.length) { console.log(waiting.join(' ')); console.log('レビュー待ちが残っています。利用者の承認のあと approve する'); process.exit(1); }

const built = await run(['scripts/build.mjs', ...(release ? [] : ['--preview'])]);
console.log(built.ok ? 'OK   ページ作成' : `NG   ページ作成\n${built.text.slice(-1500)}`);
const tests = readdirSync(path.join(root, 'tests')).filter((f) => f.endsWith('.test.mjs')).map((f) => `tests/${f}`);
const jobs = [['データの検証', ['scripts/validate.mjs']], ['テスト', ['--test', ...tests]], ['年代の矛盾', ['scripts/check-history.mjs']], ['リンク', ['scripts/check-links.mjs', release ? 'site' : '.preview']]];
const results = await Promise.all(jobs.map(async ([name, args]) => ({ name, ...(await run(args)) })));
for (const r of results) {
  const brief = r.name === 'テスト' ? (r.text.match(/^\W*(?:pass|fail) \d+/gm) ?? []).join(' ') : r.text.trim().split('\n').at(-1);
  console.log(`${r.ok ? 'OK  ' : 'NG  '} ${r.name}：${brief}`);
  if (!r.ok) console.log(r.text.split('\n').filter((l) => !l.startsWith('注意')).join('\n').slice(-2500));
}
process.exitCode = built.ok && results.every((r) => r.ok) ? 0 : 1;
