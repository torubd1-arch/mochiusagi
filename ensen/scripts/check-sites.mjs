// 出典サイトの安全点検（月1回）。だれでも取れる名前・.or.jp のサイトについて、
// 別サイトへの転送・証明書の異常・表示できない・内容の激変（賭博や通販など）を調べる。
// 使い方: node scripts/check-sites.mjs [--update-baseline]
//         node scripts/check-sites.mjs --all … Wikipedia 以外の出典を全件ひらき、リンク切れを調べる（基準とは比べない）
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
  if ([408, 425, 429].includes(r.status) || r.status >= 500) return { state: '混雑', problems: [`一時的に開けない: ${r.status}`] };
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
  const all = process.argv.includes('--all');
  const urls = new Map();
  for (const f of readdirSync(ROOT + 'data/sources')) {
    const { url } = JSON.parse(readFileSync(`${ROOT}data/sources/${f}`, 'utf8'));
    if (all && url && !/wikipedia\.org\//.test(url)) { urls.set(url, url); continue; }
    if (!all && url && isTarget(new URL(url).hostname) && !urls.has(new URL(url).hostname)) urls.set(new URL(url).hostname, url);
  }
  const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : {};
  const rows = [];
  // 同じサイトへは1ページずつ順番に読む（一度に送ると混雑扱いで断られる）
  const byHost = new Map();
  for (const [, url] of [...urls].sort()) { const h = new URL(url).hostname; byHost.set(h, [...(byHost.get(h) || []), url]); }
  const queue = [...byHost].sort((a, b) => b[1].length - a[1].length);
  const update = !all && process.argv.includes('--update-baseline');
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const [host, list] = queue.shift();
      for (const url of list) {
        let r = await get(url);
        if (judge(url, r).state === '混雑') { await new Promise((ok) => setTimeout(ok, 3000)); r = await get(url); }
        const j = judge(url, r, update || all ? null : base[url]);
        rows.push({ host, url, ...j });
        if (update && j.state === '正常') base[url] = { title: r.title, japanese: /[ぁ-んァ-ヶ]/.test(r.body) };
      }
    }
  }));
  rows.sort((a, b) => a.host.localeCompare(b.host));
  if (update) writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 2) + '\n');
  const n = (s) => rows.filter((r) => r.state === s);
  for (const r of n('異常')) console.log(`異常: ${all ? r.url : r.host} ${r.problems.join(' / ')}`);
  for (const r of n('混雑')) console.log(`あとで再確認: ${all ? r.url : r.host} ${r.problems.join(' / ')}`);
  if (n('点検できず').length) console.log('許可リストに無く点検できず: ' + [...new Set(n('点検できず').map((r) => new URL(r.url).hostname))].join(' '));
  console.log(`${rows.length} ${all ? 'ページ' : 'サイト'}中 正常 ${n('正常').length}・異常 ${n('異常').length}・混雑 ${n('混雑').length}・点検できず ${n('点検できず').length}`);
  process.exitCode = n('異常').length ? 1 : n('点検できず').length * 2 > rows.length ? 2 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
