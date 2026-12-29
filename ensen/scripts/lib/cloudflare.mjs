// Cloudflare Pages 用の仕上げ。Cloudflare は /x.html を /x へ転送するので、リンクを最初から拡張子なしにそろえる。
import fs from "node:fs";
import path from "node:path";

// *.pages.dev（プレビュー用のアドレス）は検索結果に出さない
export const HEADERS = `https://:project.pages.dev/*
  X-Robots-Tag: noindex

https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`;

// "../station/x.html#a" → "../station/x#a"、"../index.html" → "../"、"index.html" → "./"
export function cleanPath(u) {
  const m = u.match(/^([^?#]*)([?#].*)?$/);
  const rest = m[2] || "";
  const p = m[1].replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
  return (p || (m[1] ? "./" : "")) + rest;
}

const isExternal = (u) => /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(u);

// base: 公開 URL も拡張子なしにするとき渡す（GitHub Pages の URL のままなら "" にして、実在する .html を指し続ける）
export function cleanHtml(html, { base = "", rootLinks = false } = {}) {
  let out = html.replace(/(\s(?:href|src|action|data-src)=")([^"]*)"/g, (all, head, u) => {
    if (!u || u.startsWith("#") || isExternal(u)) return all;
    // 404 ページはどの階層でも表示されるので、リンクを / から始める
    const c = cleanPath(u);
    return `${head}${rootLinks ? "/" + c.replace(/^\.\//, "") : c}"`;
  });
  if (rootLinks) out = out.replace(/(<body[^>]* data-root=")"/, '$1/"');
  if (base) out = out.split(base).map((s, i) => (i ? s.replace(/^[^"<>\s]*/, (u) => (u ? cleanPath(u).replace(/^\.\//, "") : u)) : s)).join(base);
  return out;
}

export function finishForCloudflare(outDir, baseUrl = "") {
  const base = /github\.io/.test(baseUrl) ? "" : baseUrl;
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const edit = (f, fn) => fs.writeFileSync(f, fn(fs.readFileSync(f, "utf8")));
  for (const f of walk(outDir)) {
    const rel = path.relative(outDir, f).split(path.sep).join("/");
    if (rel.endsWith(".html")) edit(f, (s) => cleanHtml(s, { base, rootLinks: rel === "404.html" }));
    else if (/^data\/.+\.json$/.test(rel)) edit(f, (s) => JSON.stringify(JSON.parse(s, (k, v) => ((k === "url" || k === "u") && typeof v === "string" ? cleanPath(v) : v))));
    else if (rel === "sitemap.xml" && base) edit(f, (s) => cleanHtml(s, { base }));
  }
  fs.writeFileSync(path.join(outDir, "_headers"), HEADERS);
}
