// 全ページ共通のヘッダーとメニュー。項目を変えるときは、ここの MENU だけを直す。
// 見た目は assets/css/site.css の「ヘッダー」、開け閉めは assets/js/common.js。
import { esc, SITE_NAME } from "./html.mjs";

// [行き先, 名前] か { id, name, items }（広い画面では押すと一覧が開き、せまい画面では中の項目をそのまま並べる）
export const MENU = [
  ["route-map.html", "路線図"],
  { id: "nav-area", name: "路線・地域", items: [["lines.html", "路線"], ["prefectures.html", "都道府県"]] },
  ["map.html", "戦国勢力図"],
  { id: "nav-people", name: "武将・城・合戦", items: [["warlords.html", "武将"], ["castles.html", "城"], ["battles.html", "合戦"], ["spots.html", "史跡"], ["facts.html", "意外な事実"]] },
  ["features.html", "特集"],
  ["sources.html", "もとの資料"],
];

// path: いま見ているページ（一覧ページなら、その項目に印をつける）
export function siteHeader(ctx, path = "") {
  const r = ctx.root;
  const link = ([h, t]) => `<a href="${r}${h}"${h === path ? ' aria-current="page"' : ""}>${esc(t)}</a>`;
  // 特集が1つも無いあいだは、特集のページも無い
  const menu = MENU.filter((m) => m[0] !== "features.html" || ctx.model.features().length).map((m) => (Array.isArray(m) ? link(m)
    : `<div class="nav-group${m.items.some(([h]) => h === path) ? " is-here" : ""}"><button type="button" aria-expanded="false" aria-controls="${m.id}">${esc(m.name)}</button><div class="nav-sub" id="${m.id}">${m.items.map(link).join("")}</div></div>`)).join("");
  // トップは絵の上に大きな検索があるので、虫めがねを出さない
  const search = path === "index.html" ? "" : `
    <a class="head-search" href="${r}search.html" aria-label="サイト内検索"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg></a>`;
  return `<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="${r}index.html"><span class="logo-mark" aria-hidden="true">戦</span><span class="logo-text">${esc(SITE_NAME)}</span></a>${search}
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="メニュー"><span class="bars" aria-hidden="true"></span></button>
    <nav class="site-nav" id="site-nav" aria-label="メインメニュー">${menu}</nav>
  </div>
</header>`;
}
