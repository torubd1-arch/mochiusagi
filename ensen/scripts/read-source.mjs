// 資料を読む道具。取得した本文を手元（.cache/sources/）に残し、同じ資料は二度取りに行かない。
// 使い方: npm run read-source -- <URL> [<URL> ...] [--find 正規表現] [--refresh]
// - 同じサイトへは1ページずつ、間隔を空けて読む。混雑（408・429・5xx）のときは、待ってから1回だけ読み直す。
// - 断られたサイトを、名乗りや経路を変えて読もうとしない。代わりの公式資料をさがす（research/unread-sources.md）。
// - .cache は他のサイトの著作物なので、コミットしない。
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = fileURLToPath(new URL('../.cache/sources/', import.meta.url));
const GAP = 2000;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Wikimedia の規則に合わせ、連絡先としてサイトの URL を名乗る（2026-12-29 利用者が承認）。API は混雑で使えないため、通常のページを読む
export const agentFor = (host) => (/(^|\.)wikipedia\.org$/.test(host)
  ? 'BurariEnsenResearch/1.0 (+https://burari-ensen.pages.dev/)' : 'Mozilla/5.0 (compatible; source-reader)');

// もう一度読むまでの待ち時間（ミリ秒）。読み直さないときは null
export function retryDelay(status, retryAfter) {
  if (![408, 425, 429].includes(status) && !(status >= 500)) return null;
  const s = Number(retryAfter);
  if (retryAfter && Number.isFinite(s)) return s > 120 ? null : Math.max(s + 1, 5) * 1000;
  return 20000;
}

// 本文として使えるか（エラー画面や空の PDF を「読めた」ことにしない）
export const isReadable = (status, text) => status === 200 && text.replace(/\s/g, '').length >= 100;

export function htmlToText(html) {
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };
  return html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|dd|dt)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (m, k) => ent[k] ?? m).replace(/[ \t　]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

export function decode(buf) {
  const cs = (buf.subarray(0, 3000).toString('latin1').match(/charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(cs).decode(buf); } catch { return buf.toString('utf8'); }
}

const run = (cmd, args) => new Promise((done) => execFile(cmd, args, { encoding: 'buffer', maxBuffer: 1e8 }, (e, out, err) => done({ e, out, err: String(err || '') })));

async function pdfText(file) {
  const py = "import sys,pypdfium2 as p\nd=p.PdfDocument(sys.argv[1])\nsys.stdout.buffer.write('\\n'.join(f'[PDF {i+1}ページ]\\n'+d[i].get_textpage().get_text_range() for i in range(len(d))).encode('utf-8','replace'))";
  const a = await run('python3', ['-I', '-c', py, file]);
  return (a.e ? (await run('pdftotext', ['-layout', file, '-'])).out : a.out).toString('utf8');
}

async function once(url, raw) {
  const r = await run('curl', ['-sSL', '--compressed', '--max-time', '60', '--max-redirs', '5', '-A', agentFor(new URL(url).hostname),
    '-o', raw, '-w', '%{http_code} %header{retry-after}', url]);
  if (r.e) return { status: 0, error: r.err.trim().split('\n').pop() };
  const [status, retryAfter] = r.out.toString().split(' ');
  return { status: Number(status), retryAfter };
}

async function read(url, refresh) {
  const key = DIR + createHash('sha256').update(url).digest('hex').slice(0, 16);
  if (!refresh && existsSync(key + '.txt')) return { url, file: key + '.txt', cached: true };
  let r = await once(url, key + '.raw');
  const wait = retryDelay(r.status, r.retryAfter);
  if (wait !== null) { await sleep(wait); r = await once(url, key + '.raw'); }
  if (r.status !== 200) return { url, problem: r.error || `状態 ${r.status}` };
  const buf = readFileSync(key + '.raw');
  const text = buf.subarray(0, 4).toString() === '%PDF' ? await pdfText(key + '.raw') : htmlToText(decode(buf));
  if (!isReadable(r.status, text)) return { url, problem: '文字を取り出せない（画像の PDF など）' };
  writeFileSync(key + '.txt', `${url}\n取得日 ${new Date().toISOString().slice(0, 10)}\n\n${text}\n`);
  return { url, file: key + '.txt' };
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--find');
  const find = at >= 0 ? new RegExp(args.splice(at, 2)[1], 'g') : null;
  const refresh = args.includes('--refresh');
  const urls = [...new Set(args.filter((a) => /^https?:\/\//.test(a)))];
  if (!urls.length) { console.log('使い方: npm run read-source -- <URL> [--find 正規表現] [--refresh]'); process.exitCode = 2; return; }
  mkdirSync(DIR, { recursive: true });
  const byHost = new Map();
  for (const u of urls) { const h = new URL(u).hostname; byHost.set(h, [...(byHost.get(h) || []), u]); }
  const rows = (await Promise.all([...byHost.values()].map(async (list) => {
    const out = [];
    for (const u of list) { const r = await read(u, refresh); out.push(r); if (!r.cached && u !== list.at(-1)) await sleep(GAP); }
    return out;
  }))).flat();
  for (const r of rows) {
    if (r.problem) { console.log(`読めない: ${r.url}\n  ${r.problem} → 同じ調査をのせた別の公式資料をさがし、research/unread-sources.md に書く`); continue; }
    console.log(`読めた${r.cached ? '（保存済み）' : ''}: ${r.url}\n  ${r.file}`);
    if (!find) continue;
    const t = readFileSync(r.file, 'utf8').replace(/\s+/g, ' ');
    let last = -999;
    for (const m of t.matchAll(find)) { if (m.index - last < 200) continue; last = m.index; console.log('  …' + t.slice(Math.max(0, m.index - 100), m.index + 200) + '…'); }
  }
  process.exitCode = rows.some((r) => r.problem) ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
