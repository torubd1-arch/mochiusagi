// 公開したページが、2つの公開先（GitHub Pages と Cloudflare Pages）に反映されたかを確かめる。
// 使い方: npm run -s check-live -- station/ohmi-amago castle/megata
// Cloudflare はリンクの書き方が変わるので、文字だけを比べる。反映を待つため、最大80秒くり返す。
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SITES = { GitHub: (p) => `https://torubd1-arch.github.io/mochiusagi/ensen/site/${p}.html`, Cloudflare: (p) => `https://burari-ensen.pages.dev/${p}` };
export const words = (html) => html.replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, '').replace(/\s+/g, '');

async function same(url, want) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(10000), cache: 'no-store' }); return r.ok && words(await r.text()) === want; } catch { return false; }
}
async function main() {
  const pages = [...new Set(['index', ...process.argv.slice(2).map((p) => p.replace(/\.html$/, ''))])];
  let left = pages.flatMap((p) => Object.entries(SITES).map(([site, url]) => ({ site, p, url: url(p === 'index' && site === 'Cloudflare' ? '' : p), want: words(readFileSync(new URL(`../site/${p}.html`, import.meta.url), 'utf8')) })));
  const total = left.length;
  for (const end = Date.now() + 80000; ;) {
    const ok = await Promise.all(left.map((x) => same(x.url, x.want)));
    left = left.filter((_, i) => !ok[i]);
    if (!left.length || Date.now() > end) break;
    await new Promise((r) => setTimeout(r, 8000));
  }
  console.log(`反映を確認 ${total - left.length}／${total}`);
  for (const x of left) console.log(`まだ違う: ${x.site} ${x.url}`);
  process.exitCode = left.length ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
