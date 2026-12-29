// 出典サイトの安全点検（月1回）。だれでも取れる名前・.or.jp のサイトについて、
// 別サイトへの転送・証明書の異常・表示できない・内容の激変（賭博や通販など）を調べる。
// 使い方: node scripts/check-sites.mjs [--update-baseline]
// 終了コード: 0=異常なし / 1=異常あり / 2=大半のサイトにつながらず点検できていない
import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = ROOT + 'research/site-check.json';
const MARK = '\n@@META@@';
// 自治体・国・大学の名前は第三者が取れないので対象外。Wikipedia は例外として使い続ける（CLAUDE.md）
const PUBLIC = /\.(lg|go|ac)\.jp$|(^|\.)(city|town|vill)\.[a-z-]+\.[a-z]+\.jp$|(^|\.)pref\.[a-z]+\.jp$|(^|\.)wikipedia\.org$/;
const BAD = /オンラインカジノ|ブックメーカー|スロットゲーム|カジノボーナス|激安通販|スーパーコピー|ブランドコピー|精力剤|出会い系|online casino|slot gacor|situs judi|viagra/i;

export const isTarget = (host) => !PUBLIC.test(host);
const strip = (h) => h.replace(/^www\./, '');

export function judge(url, r, base) {
  const p = [];
  const host = new URL(url).hostname;
  if (r.blocked) return { state: '点検できず', problems: [] };
  if (r.tls) return { state: '異常', problems: ['証明書に問題がある'] };
  if (r.error) return { state: '異常', problems: ['つながらない: ' + r.error] };
  const end = new URL(r.finalUrl).hostname;
  if (strip(end) !== strip(host)) p.push(`別のサイトへ転送される: ${end}`);
  if (r.status >= 400) p.push(`ページが開けない: ${r.status}`);
  const bad = r.body.match(BAD);
  if (bad) p.push(`賭博・通販などの言葉がある: ${bad[0]}`);
  if (base && r.status < 400) {
    if (base.japanese && !/[ぁ-んァ-ヶ]/.test(r.body)) p.push('日本語のページではなくなった');
    if (base.title && r.title !== base.title) p.push(`題名が変わった: 「${base.title}」→「${r.title}」`);
  }
  return { state: p.length ? '異常' : '正常', problems: p };
}

function decode(buf) {
  const head = buf.subarray(0, 3000).toString('latin1');
  const cs = (head.match(/charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(cs).decode(buf); } catch { return buf.toString('utf8'); }
}

function get(url) {
  return new Promise((done) => {
    execFile('curl', ['-sSL', '--max-time', '20', '--max-redirs', '5', '-A', 'Mozilla/5.0 (compatible; site-check)',
      '-w', MARK + '%{http_code} %{url_effective}', url], { encoding: 'buffer', maxBuffer: 5e7 }, (e, out, err) => {
      const msg = String(err || '').trim().split('\n').pop();
      if (e) {
        if (/CONNECT tunnel failed|response 40[37]/.test(msg)) return done({ blocked: true });
        return done([35, 51, 58, 60, 77, 83].includes(e.code) ? { tls: true } : { error: msg || String(e.code) });
      }
      const at = out.lastIndexOf(MARK);
      const [status, finalUrl] = out.subarray(at + MARK.length).toString().split(' ');
      const body = decode(out.subarray(0, at));
      const title = ((body.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
      done({ status: Number(status), finalUrl, body, title });
    });
  });
}

async function main() {
  const urls = new Map();
  for (const f of readdirSync(ROOT + 'data/sources')) {
    const { url } = JSON.parse(readFileSync(`${ROOT}data/sources/${f}`, 'utf8'));
    if (url && isTarget(new URL(url).hostname) && !urls.has(new URL(url).hostname)) urls.set(new URL(url).hostname, url);
  }
  const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : {};
  const queue = [...urls].sort(); const rows = [];
  const update = process.argv.includes('--update-baseline');
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (queue.length) {
      const [host, url] = queue.shift();
      const r = await get(url);
      const j = judge(url, r, update ? null : base[url]);
      rows.push({ host, url, ...j });
      if (update && j.state === '正常') base[url] = { title: r.title, japanese: /[ぁ-んァ-ヶ]/.test(r.body) };
    }
  }));
  rows.sort((a, b) => a.host.localeCompare(b.host));
  if (update) writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 2) + '\n');
  const n = (s) => rows.filter((r) => r.state === s);
  for (const r of n('異常')) console.log(`異常: ${r.host} ${r.problems.join(' / ')}`);
  if (n('点検できず').length) console.log('許可リストに無く点検できず: ' + n('点検できず').map((r) => r.host).join(' '));
  console.log(`${rows.length} サイト中 正常 ${n('正常').length}・異常 ${n('異常').length}・点検できず ${n('点検できず').length}`);
  process.exitCode = n('異常').length ? 1 : n('点検できず').length * 2 > rows.length ? 2 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
