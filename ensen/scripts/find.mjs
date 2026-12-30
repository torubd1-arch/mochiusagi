// 読んだ資料（.cache/sources/）の中から、言葉の前後だけを抜き出す。全文を表示しないので軽い。
// 使い方: npm run -s find -- <正規表現> [--in URLの一部] [--before 80] [--after 250] [--max 3]
//         npm run -s find -- --known <URL...>   その URL が出典に登録済みかを調べる
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CACHE = new URL('../.cache/sources/', import.meta.url);
const SOURCES = new URL('../data/sources/', import.meta.url);

// 空白と改行を取ってから探す（PDF は言葉の途中で改行されるため）
export function excerpts(text, re, { before = 80, after = 250, max = 3 } = {}) {
  const t = text.replace(/\s+/g, '');
  const out = [];
  let end = -1;
  for (const m of t.matchAll(new RegExp(re, 'g'))) {
    if (out.length >= max) break;
    if (m.index < end) continue;
    end = m.index + m[0].length + after;
    out.push(t.slice(Math.max(0, m.index - before), end));
  }
  return out;
}

const plain = (u) => { try { return decodeURI(u); } catch { return u; } };
export const sameUrl = (a, b) => plain(a).replace(/^http:/, 'https:') === plain(b).replace(/^http:/, 'https:');

function main() {
  const args = process.argv.slice(2);
  const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
  if (args[0] === '--known') {
    const all = readdirSync(SOURCES).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, SOURCES), 'utf8')));
    for (const u of args.slice(1)) console.log(`${all.find((s) => s.url && sameUrl(s.url, u))?.id ?? '未登録'}\t${u}`);
    return;
  }
  const o = { before: +opt('--before', 80), after: +opt('--after', 250), max: +opt('--max', 3) };
  const where = opt('--in', '');
  if (!args[0]) { console.log('使い方: npm run -s find -- <正規表現> [--in URLの一部] [--before 80] [--after 250] [--max 3]'); process.exitCode = 2; return; }
  let n = 0;
  for (const f of existsSync(CACHE) ? readdirSync(CACHE).filter((x) => x.endsWith('.txt')) : []) {
    const text = readFileSync(new URL(f, CACHE), 'utf8');
    const cut = text.indexOf('\n');
    const url = text.slice(0, cut);
    if (!plain(url).includes(where)) continue;
    const hits = excerpts(text.slice(cut), args[0], o);
    if (!hits.length) continue;
    n++;
    console.log(`■ ${plain(url)}\n${hits.map((h) => `  …${h}…`).join('\n')}`);
  }
  if (!n) console.log('見つからない（先に npm run read-source で資料を読む）');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
