// HTML の部品。すべての文字列は esc() を通してから出す。
import { headTags, reportUrl, siteConfig } from "./seo.mjs";
import { parseRef } from "./data.mjs";

export const SITE_NAME = "ぶらり沿線戦国史";
export const CATCHCOPY = "いつもの駅に、知らなかった戦国時代がある。";

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// 自治体・博物館・寺社など、公的な資料か（百科事典・個人のページは除く）
export const isPublicSource = (s) => Boolean(s) && s.priority !== "C" && s.kind !== "百科事典" && !(s.kind === "その他" && s.priority !== "A");
// 題名に「PDF」と書いていない PDF だけ、しるしを付ける
export const isPdf = (s) => /\.pdf($|[?#])/i.test(s.url || "") && !/PDF/.test(s.title);
const sourceButton = (s) => `<a class="src-btn" href="${esc(s.url)}" target="_blank" rel="noopener"><span class="pub">${esc(s.publisher)}</span><span class="ttl">${esc(s.title)}${isPdf(s) ? "（PDF）" : ""}</span></a>`;

const DIRS = { station: "station", line: "line", warlord: "warlord", castle: "castle", battle: "battle", spot: "spot", feature: "feature", pref: "pref" };

// ページの場所（サイトのルートからの相対パス）
export function pathOf(ref) {
  if (ref.startsWith("pref:")) return `pref/${ref.slice(5)}.html`;
  const r = parseRef(ref);
  if (!r) return null;
  if (DIRS[r.type]) return `${DIRS[r.type]}/${r.id}.html`;
  if (r.type === "fact") return `facts.html#fact-${r.id}`;
  return null;
}

export const TYPE_LABEL = {
  station: "駅", line: "路線", warlord: "武将", castle: "城", battle: "合戦", spot: "史跡", event: "出来事",
  fact: "意外な事実", faction: "勢力", feature: "特集", pref: "都道府県",
};

export const CERTAINTY_LABEL = { tradition: "伝承", theory: "諸説あり", inference: "推測" };
export const STATUS_LABEL = { unresearched: "未調査", draft: "下書き", review: "レビュー待ち", published: "公開" };

export function certaintyBadge(c) {
  if (!c || c === "fact") return "";
  return `<span class="badge badge-${esc(c)}" title="史料で確定した事実ではありません">${esc(CERTAINTY_LABEL[c] || c)}</span>`;
}

export function statusBadge(rec, ctx) {
  if (!ctx.preview || !rec || !rec.status || rec.status === "published") return "";
  return `<span class="badge badge-status">${esc(STATUS_LABEL[rec.status] || rec.status)}</span>`;
}

// ページごとの文脈：ルートへの相対パス、表示できる項目の判定、出典番号
export function makeCtx(model, depth) {
  const ctx = {
    model,
    preview: model.preview,
    root: depth ? "../".repeat(depth) : "",
    citeOrder: [],
  };
  ctx.href = (ref) => {
    const p = pathOf(ref);
    return p ? ctx.root + p : null;
  };
  ctx.link = (ref, label) => {
    const rec = ref.startsWith("pref:") ? true : model.get(ref);
    const text = label ?? (rec && rec.name) ?? ref;
    const h = ctx.href(ref);
    if (!rec || !h) return esc(text);
    return `<a href="${esc(h)}">${esc(text)}</a>`;
  };
  // 本文：{{type:id|表示名}} をリンクにする（表示できない項目は名前だけ）
  ctx.text = (s) => {
    const parts = String(s ?? "").split(/(\{\{[a-z_]+:[a-z0-9-]+(?:\|[^}]*)?\}\})/g);
    return parts.map((part) => {
      const m = /^\{\{([a-z_]+:[a-z0-9-]+)(?:\|([^}]*))?\}\}$/.exec(part);
      if (!m) return esc(part).replace(/\n/g, "<br>");
      const rec = model.db && model.get(m[1]);
      const label = m[2] || (rec && rec.name) || (model.db && (model.db[parseRef(m[1])?.collection]?.get(parseRef(m[1])?.id)?.name)) || "";
      return rec ? ctx.link(m[1], label) : esc(label);
    }).join("");
  };
  // 出典番号
  ctx.cite = (list) => {
    if (!list || !list.length) return "";
    const marks = list.map((c) => {
      const id = typeof c === "string" ? c : c.source;
      let n = ctx.citeOrder.findIndex((x) => x.id === id);
      if (n < 0) { ctx.citeOrder.push({ id, locators: new Set(), count: 0 }); n = ctx.citeOrder.length - 1; }
      ctx.citeOrder[n].count += 1;
      if (c.locator) ctx.citeOrder[n].locators.add(c.locator);
      return `<a class="cite" href="#src-${n + 1}" aria-label="出典${n + 1}">[${n + 1}]</a>`;
    });
    return `<sup class="cites">${marks.join("")}</sup>`;
  };
  ctx.paras = (list, done = new Set()) => (list || []).map((para) =>
    `${para.h ? `<h3>${esc(para.h)}</h3>` : ""}<p>${certaintyBadge(para.certainty)}${ctx.text(para.p)}${ctx.cite(para.sources)}</p>${ctx.sourceLinks(para.sources, done)}`).join("\n");
  // 出典一覧（ページの最後）
  ctx.sourcesSection = (extraIds = []) => {
    for (const id of extraIds) if (!ctx.citeOrder.find((x) => x.id === id)) ctx.citeOrder.push({ id, locators: new Set() });
    if (!ctx.citeOrder.length) return "";
    const row = (c, i) => {
      const s = model.db.sources.get(c.id);
      if (!s) return `<li id="src-${i + 1}">（出典 ${esc(c.id)} が見つかりません）</li>`;
      const title = s.url ? `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.title)}</a>` : esc(s.title);
      const meta = [s.author, s.publisher].filter(Boolean).map(esc).join("・");
      const loc = [...c.locators].map(esc).join("、");
      const acc = s.accessed ? `確認日 ${esc(s.accessed)}` : "";
      const closed = s.closed_on ? "ネットでの公開は終了" : "";
      const unchecked = s.checked ? "" : `<span class="badge badge-status">未確認</span>`;
      const small = [loc, acc, closed].filter(Boolean).join("　");
      return `<li id="src-${i + 1}"${s.url ? ` class="has-link"` : ""}><span class="src-no">[${i + 1}]</span><div><p class="src-pub"><span class="tag">${esc(s.kind)}</span>${meta}${unchecked}</p><p class="src-title">${title}${isPdf(s) ? `<span class="pdf">PDF</span>` : ""}</p>${small ? `<p class="note">${small}</p>` : ""}</div></li>`;
    };
    const rows = ctx.citeOrder.map((c, i) => ({ pub: isPublicSource(model.db.sources.get(c.id)), html: row(c, i) }));
    const pub = rows.filter((r) => r.pub), rest = rows.filter((r) => !r.pub);
    return `<section class="sources" id="sources"><h2>出典：もとの資料を読む</h2>
${pub.length ? `<p class="lead">自治体・博物館・寺社などが公開している資料です。押すと、その資料のページが開きます。</p><ul class="src-list">${pub.map((r) => r.html).join("")}</ul>` : ""}
${rest.length ? `${pub.length ? `<h3>そのほかの出典（百科事典など）</h3>` : ""}<ul class="src-list sub">${rest.map((r) => r.html).join("")}</ul>` : ""}
<p class="note">本文の［番号］は上の出典に対応します。資料によって書かれている範囲や説が違うことがあります。諸説ある内容・伝承・推測は本文中にその旨を表示しています。</p>
<p class="more"><a href="${ctx.root}sources.html">すべての資料から探す</a></p></section>`;
  };
  // 段落のすぐ下に出す、公的な資料への直接リンク（done に入れた資料は、同じまとまりの中でくり返さない）
  ctx.sourceLinks = (list, done = new Set()) => {
    const out = [];
    for (const c of list || []) {
      const s = model.db.sources.get(typeof c === "string" ? c : c.source);
      if (!isPublicSource(s) || !s.url || done.has(s.id)) continue;
      done.add(s.id);
      if (out.length < 2) out.push(sourceButton(s));
    }
    return out.length ? `<p class="src-links"><span class="src-label">もとの資料</span>${out.join("")}</p>` : "";
  };
  // ページの先頭に出す案内。本文でよく使った順に、発行元が重ならないように3つまで
  ctx.sourceBand = () => {
    const list = ctx.citeOrder.map((c) => ({ s: model.db.sources.get(c.id), n: c.count || 0 })).filter((x) => isPublicSource(x.s) && x.s.url);
    if (!list.length) return "";
    const top = [], pubs = new Set();
    for (const x of [...list].sort((a, b) => b.n - a.n)) if (top.length < 3 && !pubs.has(x.s.publisher)) { pubs.add(x.s.publisher); top.push(x.s); }
    return `<aside class="src-band" aria-label="もとの資料"><p><b>自治体・博物館などの資料を、直接読めます</b><a class="src-all" href="#sources">このページの公的な資料 ${list.length}件</a></p><p class="src-links">${top.map(sourceButton).join("")}</p></aside>`;
  };
  return ctx;
}

export function nav(ctx) {
  const r = ctx.root;
  const items = [
    ...(ctx.model.features().length ? [["features.html", "特集"]] : []),
    ["route-map.html", "路線図"], ["lines.html", "路線"], ["prefectures.html", "都道府県"], ["map.html", "勢力図・地図"],
    ["warlords.html", "武将"], ["castles.html", "城"], ["battles.html", "合戦"], ["spots.html", "史跡"],
    ["facts.html", "意外な事実"], ["sources.html", "もとの資料"],
  ];
  return items.map(([h, t]) => `<a href="${r}${h}">${esc(t)}</a>`).join("");
}

// トップページのメニュー。広い画面では6つにまとめ、せまい画面では全部を並べる
function homeNav(ctx) {
  const a = ([h, t]) => `<a href="${ctx.root}${h}">${esc(t)}</a>`;
  const group = (id, title, items) => `<div class="nav-group"><button type="button" aria-expanded="false" aria-controls="${id}">${esc(title)}</button><div class="nav-sub" id="${id}">${items.map(a).join("")}</div></div>`;
  return [
    a(["route-map.html", "路線図"]), group("nav-area", "路線・地域", [["lines.html", "路線"], ["prefectures.html", "都道府県"]]),
    a(["map.html", "戦国勢力図"]), group("nav-people", "武将・城・合戦", [["warlords.html", "武将"], ["castles.html", "城"], ["battles.html", "合戦"], ["spots.html", "史跡"], ["facts.html", "意外な事実"]]),
    ...(ctx.model.features().length ? [a(["features.html", "特集"])] : []), a(["sources.html", "もとの資料"]),
  ].join("");
}

export function layout(ctx, { home = false, title, description, body, breadcrumbs = [], scripts = [], styles = [], bodyClass = "", path = "", noindex = false, article = false }) {
  const r = ctx.root;
  const fullTitle = title ? `${title}｜${SITE_NAME}` : `${SITE_NAME}｜${CATCHCOPY}`;
  const desc = description || CATCHCOPY;
  const cfg = siteConfig(ctx.model);
  const report = article ? reportUrl(ctx, { path, title: fullTitle }) : "";
  const crumbs = breadcrumbs.length
    ? `<nav class="crumbs" aria-label="パンくず"><a href="${r}index.html">トップ</a>${breadcrumbs.map(([h, t]) => h ? ` › <a href="${esc(h)}">${esc(t)}</a>` : ` › <span>${esc(t)}</span>`).join("")}</nav>`
    : "";
  const previewBar = ctx.preview
    ? `<div class="preview-bar">プレビュー表示：レビュー待ち・下書きの内容も表示しています。公開サイトには出ません。</div>` : "";
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
${headTags(ctx, { path, fullTitle, description: desc, breadcrumbs, noindex, article })}
<meta name="theme-color" content="#2b2622">
<link rel="icon" href="${r}assets/img/icon.svg" type="image/svg+xml">
${styles.map((s) => `<link rel="stylesheet" href="${esc(s)}">`).join("\n")}
<link rel="stylesheet" href="${r}assets/css/site.css">${home ? `
<link rel="preload" href="${r}assets/font/home-mincho.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}assets/css/home.css">` : ""}
</head>
<body class="${esc(bodyClass)}" data-root="${esc(r)}">
${previewBar}
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="${r}index.html"><span class="logo-mark" aria-hidden="true">戦</span><span class="logo-text">${esc(SITE_NAME)}</span></a>
${home ? "" : `    <form class="header-search" action="${r}search.html" method="get" role="search">
      <input type="search" name="q" placeholder="駅・武将・城・合戦" aria-label="サイト内検索">
      <button type="submit" aria-label="検索">検索</button>
    </form>
`}    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav"${home ? ' aria-label="メニュー"><span class="bars" aria-hidden="true"></span>' : ">メニュー"}</button>
  </div>
  <nav class="site-nav" id="site-nav"><div class="wrap">${home ? homeNav(ctx) : nav(ctx)}</div></nav>
</header>
<main class="${home ? "home-main" : "wrap main"}">
${crumbs}
${article ? body.replace("</header>", () => `</header>${ctx.sourceBand()}`) : body}
${report ? `<p class="report"><a class="ext" href="${esc(report)}" target="_blank" rel="noopener">このページの誤りを知らせる</a></p>` : ""}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p class="footer-title">${esc(SITE_NAME)}</p>
    <p>${esc(CATCHCOPY)}</p>
    <p class="note">掲載内容は公開資料をもとに整理したものです。各ページの「出典」と<a href="${r}sources.html">もとの資料の一覧</a>から、自治体や博物館などの資料を直接読めます。伝承・諸説・推測はその旨を表示しています。${cfg.contact_form_url || cfg.report_form_url ? "誤りに気づいたらお知らせください。" : ""}</p>
    <p><a href="${r}about.html">このサイトについて・編集方針</a>　<a href="${r}privacy.html">プライバシーポリシー</a>　${cfg.contact_form_url ? `<a href="${esc(cfg.contact_form_url)}" target="_blank" rel="noopener">お問い合わせ</a>　` : ""}<a href="${r}search.html">検索</a></p>
  </div>
</footer>
<script src="${r}assets/js/common.js"></script>
${scripts.map((s) => `<script src="${esc(s)}"></script>`).join("\n")}
</body>
</html>
`;
}

// 小さな部品
export function emptyNote(text) {
  return `<p class="empty">${esc(text)}</p>`;
}

export function section(id, title, inner, { lead } = {}) {
  if (!inner) return "";
  return `<section class="block" id="${esc(id)}"><h2>${esc(title)}</h2>${lead ? `<p class="lead">${esc(lead)}</p>` : ""}${inner}</section>`;
}

export function dl(rows) {
  const r = rows.filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!r.length) return "";
  return `<dl class="info">${r.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}

export function fmtKm(km) {
  if (km == null) return "";
  return km < 1 ? `約${Math.round(km * 1000 / 10) * 10}m` : `約${km.toFixed(1)}km`;
}
