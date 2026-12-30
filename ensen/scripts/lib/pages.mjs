// 各ページの生成。データから HTML を作る（ページごとの手書き HTML は使わない）。
import { refOf } from "./data.mjs";
import {
  esc, layout, makeCtx, section, dl, fmtKm, emptyNote, statusBadge, certaintyBadge,
  SITE_NAME, CATCHCOPY, TYPE_LABEL, isPublicSource, isPdf, pathOf,
} from "./html.mjs";
import { CERTAINTY_LABEL } from "./html.mjs";
import { distanceKm } from "./model.mjs";
import { siteConfig, summary, clip } from "./seo.mjs";


// 同じ名前の駅（例：JR と近鉄の京都駅）は、鉄道会社を付けて区別する
export function stationTitle(model, st) {
  const same = model.list("stations").filter((s) => s.name === st.name).length > 1;
  const company = same ? [...new Set(st.lines.map((l) => model.get(l)?.company).filter(Boolean))].join("・") : "";
  return `${st.name}駅${company ? `（${company}）` : ""}`;
}

function stationDescription(model, st, { copy, researched, lines, castles, spots, warlords }) {
  const place = `${stationTitle(model, st)}（${st.prefecture}${st.municipality}・${lines.map((l) => l.name).join("・")}）`;
  if (!researched) return clip(`${place}周辺の戦国時代の歴史は未調査です。`);
  const names = [...castles.slice(0, 2).map((p) => p.place.name), ...spots.slice(0, 2).map((p) => p.place.name), ...warlords.slice(0, 2).map((w) => w.rec.name)];
  return clip(`${copy ? copy.replace(/。$/, "") + "。" : ""}${place}のまわりの戦国時代の歴史を、出典つきで紹介。${names.length ? names.join("・") + "など。" : ""}`);
}

// 長い一覧は、はじめの10件だけ出して残りを折りたたむ
function foldList(items, n = 10) {
  const ul = (a) => `<ul class="list">${a.join("")}</ul>`;
  return items.length <= n + 2 ? ul(items) : `${ul(items.slice(0, n))}<details class="fold"><summary>残り${items.length - n}件を見る</summary>${ul(items.slice(n))}</details>`;
}

const byKana = (a, b) => (a.kana || a.name).localeCompare(b.kana || b.name, "ja");

function mapBox(ctx, id, points, { height = 280, numbered = false } = {}) {
  const pts = points.filter((p) => typeof p.lat === "number");
  if (!pts.length) return "";
  const data = JSON.stringify(pts.map((p) => ({ lat: p.lat, lng: p.lng, name: p.name, kind: p.kind, url: p.url, n: p.n })));
  return `<div class="map-box" id="${esc(id)}" style="height:${height}px" data-points="${esc(data)}" data-numbered="${numbered ? 1 : 0}"><p class="map-fallback">地図を読み込んでいます…（表示されない場合は下の地図リンクをご利用ください）</p></div>
<p class="map-credit">地図：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>（国土地理院）</p>`;
}

function gsiLink(p) {
  return `<a class="ext" href="https://maps.gsi.go.jp/#16/${p.lat}/${p.lng}/" target="_blank" rel="noopener">地図で見る</a>`;
}

function card(ctx, ref, rec, inner, cls = "") {
  return `<article class="card ${cls}"><h3>${ctx.link(ref, rec.name)}${statusBadge(rec, ctx)}</h3>${inner}</article>`;
}

function reasons(list) {
  if (!list || !list.length) return "";
  return `<p class="reason">${list.map(esc).join("／")}</p>`;
}

function prefName(model, id) {
  const p = (model.db.meta.prefectures || []).find((x) => x.id === id);
  return p ? p.name : id;
}
function prefIdByName(model, name) {
  const p = (model.db.meta.prefectures || []).find((x) => x.name === name);
  return p ? p.id : null;
}

// ===== 駅の集計（路線一覧・トップで使う） =====
function stationStats(model, st) {
  const sref = "station:" + st.id;
  const places = model.placesOfStation(sref);
  const castles = places.filter((p) => p.type === "castle").length;
  const spots = places.filter((p) => p.type === "spot").length;
  const warlords = model.relatedOfStation(sref, "warlord").length;
  const battles = model.relatedOfStation(sref, "battle").length;
  const article = model.articleOf(sref);
  const facts = model.factsOf([sref, ...places.map((p) => refOf(p.place))]);
  const researched = model.stationResearched(sref);
  return { castles, spots, warlords, battles, article, facts, researched };
}

// ===== トップページ =====
// サイトの一言紹介（トップページにも出す）
const SITE_CONCEPT = "「ぶらり沿線戦国史」は、各地の自治体や博物館、研究機関などが公開する歴史資料をもとに、地域に埋もれた戦国時代の歴史を、鉄道の駅を起点として体系的に紹介するサイトです。";
// サイト紹介文（トップページと「このサイトについて」で使う）
const INTRO_PARAGRAPHS = [
  "歴史の教科書に登場するのは、有名な武将や大きな合戦ばかりです。しかし、その陰には、語られることの少ない数多くの地域の歴史があります。",
  "戦火に見舞われた寺社、今は住宅街となった城跡、歴史の表舞台にはほとんど登場しない武将たち。",
  "全国の歴史から見れば小さな出来事でも、その土地にとっては大きな歴史だったはずです。",
  "こうした歴史は、地域の図書館や郷土資料に数多く残されています。しかし、専門的な研究資料も多く、気軽に触れる機会は決して多くありません。",
  SITE_CONCEPT,
  "歴史を探す入り口は、市区町村ではなく、鉄道の駅。",
  "普段利用する駅、通勤途中に通り過ぎる駅、休日に訪れる駅。身近な場所を起点とすることで、遠い昔の歴史を、より実感を持って楽しめるのではないでしょうか。",
  "歴史を知り、電車に乗り、実際にその地を訪ねる。",
  "いつもの街の風景が、少し違って見えるかもしれません。",
];

export function pageIndex(model) {
  const ctx = makeCtx(model, 0);
  const stations = model.list("stations");
  const researched = stations.filter((s) => model.stationResearched("station:" + s.id));
  const counts = [
    ["収録済みの駅", researched.length, "lines.html"],
    ["武将", model.list("warlords").length, "warlords.html"],
    ["城・城跡", model.list("castles").length, "castles.html"],
    ["合戦", model.list("battles").length, "battles.html"],
  ];
  const prefs = [...new Set(stations.map((s) => s.prefecture))];
  const lines = model.list("railway_lines");
  const featured = researched.filter((s) => s.featured).concat(researched.filter((s) => !s.featured)).slice(0, 6);
  const recent = ["features", "station_articles", "warlords", "castles", "battles", "historical_spots", "surprising_facts"]
    .flatMap((c) => model.list(c)).filter((r) => r.updated).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 8);

  const body = `
<section class="hero">
  <p class="hero-kicker">駅からはじまる郷土の戦国史</p>
  <h1>${esc(SITE_NAME)}</h1>
  <p class="hero-copy">${esc(CATCHCOPY)}</p>
  <form class="big-search" action="search.html" method="get" role="search">
    <input type="search" name="q" placeholder="駅名・武将名・城名・合戦名で探す" aria-label="検索">
    <button type="submit">探す</button>
  </form>
  <ul class="stats">${counts.map(([k, v, h]) => `<li><a href="${h}"><span class="num">${v}</span><span class="lbl">${esc(k)}</span></a></li>`).join("")}</ul>
</section>

<section class="block intro-text">
  <h2>このサイトについて</h2>
  ${[...INTRO_PARAGRAPHS.slice(0, 2), SITE_CONCEPT].map((p) => `<p>${esc(p)}</p>`).join("")}
  <p class="more"><a href="about.html">続きを読む</a></p>
</section>

<section class="block src-home">
  <h2>もとの資料を、自分の目で</h2>
  <p>このサイトの出典は、自治体・博物館・寺社などがネットで公開している資料<b>${usedSources(model).length}件</b>へ直接つながっています。気になった話は、ぜひもとの資料も開いてみてください。</p>
  <p><a class="btn" href="sources.html">資料から探す</a></p>
</section>

<section class="block">
  <h2>路線図から探す</h2>
  <p>指で動かせる路線図です。駅を押すと、その駅の戦国史へ進めます。</p>
  <p><a class="btn" href="route-map.html">路線図をひらく</a></p>
</section>

<section class="block">
  <h2>路線から探す</h2>
  <div class="line-cards">${lines.map((l) => `<a class="line-card" href="line/${esc(l.id)}.html" style="--lc:${esc(l.color || "#9b2226")}"><span class="co">${esc(l.company)}</span><span class="nm">${esc(l.name)}</span><span class="ct">${l.stations.length}駅</span></a>`).join("")}</div>
  <p class="more"><a href="lines.html">すべての路線</a></p>
</section>

<div class="grid-2">
<section class="block">
  <h2>都道府県から探す</h2>
  <ul class="chips">${prefs.map((p) => { const id = prefIdByName(model, p); return id ? `<li><a href="pref/${esc(id)}.html">${esc(p)}</a></li>` : `<li>${esc(p)}</li>`; }).join("")}</ul>
  <p class="more"><a href="prefectures.html">都道府県の一覧</a></p>
</section>
<section class="block">
  <h2>地図から探す・勢力図</h2>
  <p>年を動かすと、城の色（城主の勢力）が変わる地図です。</p>
  <p><a class="btn" href="map.html">戦国勢力図をひらく</a></p>
</section>
</div>

<section class="block fact-random" id="random-fact">
  <h2>歴史の意外な事実</h2>
  <div class="fact-slot" data-src="data/facts.json">${model.list("surprising_facts").length ? "" : emptyNote("現在、公開できる「意外な事実」を調査・確認中です。")}</div>
  <p class="more"><a href="facts.html">意外な事実の一覧</a></p>
</section>

${section("features", "特集", model.features().length ? `<div class="cards">${model.features().slice(0, 3).map((f) => featureCard(ctx, f)).join("")}</div><p class="more"><a href="features.html">特集の一覧</a></p>` : "")}${section("featured", "おすすめの駅の戦国史", featured.length ? `<div class="cards">${featured.map((s) => {
    const sref = "station:" + s.id; const a = model.articleOf(sref);
    return card(ctx, sref, s, `<p class="catch">${esc((a && a.catchcopy) || s.catchcopy || "")}</p><p class="meta">${s.lines.map((l) => esc(model.get(l)?.name || "")).join("・")}</p>`);
  }).join("")}</div>` : emptyNote("ただいま初期対象の駅（阪急宝塚線）の歴史を調査中です。出典を確認した内容から順に公開します。"))}

${section("recent", "最近追加された歴史コンテンツ", recent.length ? `<ul class="list">${recent.map((r) => {
    const ref = refOf(r); const label = r.__collection === "station_articles" ? (model.get(r.station)?.name + "の戦国史") : (r.name || r.title);
    const h = r.__collection === "station_articles" ? ctx.href(r.station) : ctx.href(ref);
    return `<li><span class="date">${esc(r.updated)}</span> ${h ? `<a href="${esc(h)}">${esc(label)}</a>` : esc(label)}</li>`;
  }).join("")}</ul>` : emptyNote("まだありません。"))}`;
  return { path: "index.html", html: layout(ctx, { path: "index.html", title: "", description: `${model.list("railway_lines").length}路線・${model.list("stations").length}駅から、駅のまわりの城跡・合戦・寺社・武将など戦国時代の歴史を探せるサイト。出典つきで紹介します。`, body, scripts: ["assets/js/facts.js"], bodyClass: "home" }) };
}

// ===== 都道府県 =====
export function pagePrefectures(model) {
  const ctx = makeCtx(model, 0);
  const stations = model.list("stations");
  const byPref = new Map();
  for (const s of stations) { if (!byPref.has(s.prefecture)) byPref.set(s.prefecture, []); byPref.get(s.prefecture).push(s); }
  const order = (model.db.meta.prefectures || []).map((p) => p.name);
  const rows = order.filter((n) => byPref.has(n)).map((n) => {
    const list = byPref.get(n); const r = list.filter((s) => model.stationResearched("station:" + s.id)).length;
    return `<li><a href="pref/${esc(prefIdByName(model, n))}.html"><span class="nm">${esc(n)}</span><span class="ct">${list.length}駅（収録済み ${r}）</span></a></li>`;
  }).join("");
  const body = `<h1>都道府県から探す</h1><p class="lead">現在収録している駅がある都道府県です。今後、全国へ広げていきます。</p><ul class="pref-list">${rows}</ul>`;
  return { path: "prefectures.html", html: layout(ctx, { path: "prefectures.html", title: "都道府県から探す", description: "都道府県ごとに、駅のまわりの戦国時代の歴史・城跡・史跡を探せます。", body, breadcrumbs: [[null, "都道府県"]] }) };
}

export function pagesPref(model) {
  const out = [];
  const stations = model.list("stations");
  for (const p of model.db.meta.prefectures || []) {
    const list = stations.filter((s) => s.prefecture === p.name);
    if (!list.length) continue;
    const ctx = makeCtx(model, 1);
    const lines = model.list("railway_lines").filter((l) => l.stations.some((sr) => list.some((s) => "station:" + s.id === sr)));
    const body = `<h1>${esc(p.name)}の駅</h1>
${p.old_provinces ? `<p class="lead">戦国時代のおもな旧国：${esc(p.old_provinces.join("・"))}</p>` : ""}
<section class="block"><h2>路線</h2><ul class="list">${lines.map((l) => `<li>${ctx.link("line:" + l.id, l.company + " " + l.name)}</li>`).join("")}</ul></section>
<section class="block"><h2>駅</h2><ul class="station-mini">${list.sort(byKana).map((s) => {
      const r = model.stationResearched("station:" + s.id);
      return `<li>${ctx.link("station:" + s.id, s.name + "駅")} <span class="muni">${esc(s.municipality)}</span> ${r ? `<span class="badge badge-ok">収録済み</span>` : `<span class="badge badge-none">未調査</span>`}</li>`;
    }).join("")}</ul></section>`;
    out.push({ path: `pref/${p.id}.html`, html: layout(ctx, { path: `pref/${p.id}.html`, title: `${p.name}の戦国史・城跡・史跡`, description: `${p.name}の駅から探す、戦国時代の歴史。駅のまわりの城跡・合戦・寺社・武将を出典つきで紹介します。`, body, breadcrumbs: [[ctx.root + "prefectures.html", "都道府県"], [null, p.name]] }) });
  }
  return out;
}

// ===== 路線 =====
export function pageLines(model) {
  const ctx = makeCtx(model, 0);
  const lines = model.list("railway_lines");
  const companies = [...new Set(lines.map((l) => l.company))];
  const body = `<h1>鉄道会社・路線から探す</h1>
<p><a class="rm-link" href="route-map.html">路線図から探す</a></p>
${companies.map((c) => `<section class="block"><h2>${esc(c)}</h2><div class="line-cards">${lines.filter((l) => l.company === c).map((l) => {
    const r = l.stations.filter((s) => model.stationResearched(s)).length;
    return `<a class="line-card" href="line/${esc(l.id)}.html" style="--lc:${esc(l.color || "#9b2226")}"><span class="nm">${esc(l.name)}</span><span class="ct">${l.stations.length}駅・収録済み${r}駅</span></a>`;
  }).join("")}</div></section>`).join("")}`;
  return { path: "lines.html", html: layout(ctx, { path: "lines.html", title: "路線一覧", description: clip(`沿線の戦国時代の歴史を路線から探せます。${model.list("railway_lines").map((l) => l.name).join("・")}など。`), body, breadcrumbs: [[null, "路線"]] }) };
}

// 路線図から探す（図は assets/js/route-map.js が描く。動かないときも下の一覧から進める）
export function pageRouteMap(model) {
  const ctx = makeCtx(model, 0);
  const lines = model.list("railway_lines");
  const companies = [...new Set(lines.map((l) => l.company))];
  const stations = model.list("stations");
  const prefs = (model.db.meta.prefectures || []).map((p) => p.name).filter((n) => stations.some((s) => s.prefecture === n));
  const area = (v, t) => `<button type="button" data-area="${esc(v)}">${esc(t)}</button>`;
  const body = `<h1>路線図から探す</h1>
<p class="lead">指で動かし、広げられます。駅を押すと、戦国史へ進めます。</p>
<div class="rm-tools">
  <form id="rm-form" class="rm-search" role="search"><input type="search" id="rm-q" placeholder="駅名" aria-label="駅名で路線図を動かす" autocomplete="off"><button type="submit">さがす</button><ul id="rm-list"></ul></form>
  <select id="rm-line" aria-label="路線をえらぶ"><option value="">すべての路線</option>${companies.map((c) => `<optgroup label="${esc(c)}">${lines.filter((l) => l.company === c).map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join("")}</optgroup>`).join("")}</select>
</div>
<div class="rm-areas" role="group" aria-label="地域へ動かす">${area("", "全体")}${lines.some((l) => l.loop) ? area("loop", "大阪の中心") : ""}${prefs.map((p) => area(p, p)).join("")}</div>
<div id="route-map" class="map-box rm-box" data-src="data/route-map.json"><canvas tabindex="0" role="img" aria-label="路線図。矢印キーで動かし、+ と - で大きさを変えます"></canvas><p class="map-fallback">路線図を読み込んでいます…</p>
  <div class="rm-zoom"><button type="button" data-zoom="1.6" aria-label="広げる">＋</button><button type="button" data-zoom="0.625" aria-label="ちぢめる">−</button></div>
  <div id="rm-panel" class="rm-panel" aria-live="polite"></div></div>
<p class="rm-legend"><span class="d1"></span>記事のある駅　<span class="d0"></span>まだ記事のない駅</p>
<p class="note">駅の位置をもとにした図です。駅と駅の間はまっすぐな線で結んでいて、実際の線路の形とはちがいます。</p>
<details class="rm-all"><summary>路線の一覧（${lines.length}路線）</summary><ul class="list">${lines.map((l) => `<li>${ctx.link("line:" + l.id, l.company + " " + l.name)}</li>`).join("")}</ul></details>`;
  return { path: "route-map.html", html: layout(ctx, { path: "route-map.html", title: "路線図から探す", description: `${lines.length}路線・${stations.length}駅の路線図から、駅のまわりの戦国時代の歴史を探せます。指で動かして、駅を押すだけです。`, body, breadcrumbs: [[null, "路線図"]], scripts: ["assets/js/route-map.js"] }) };
}

export function pagesLine(model) {
  return model.list("railway_lines").map((line) => {
    const ctx = makeCtx(model, 1);
    const rows = line.stations.map((sref, i) => {
      const st = model.get(sref);
      const s = stationStats(model, st);
      const copy = (s.article && s.article.catchcopy) || st.catchcopy || "";
      const episode = s.facts[0] ? s.facts[0].title : (s.article && s.article.body[0] && s.article.body[0].h) || "";
      return `<li class="route-stop ${s.researched ? "is-done" : "is-none"}">
  <span class="dot" aria-hidden="true"></span>
  <div class="stop-body">
    <p class="stop-name">${ctx.link(sref, st.name)}<span class="no">${i + 1}</span>${s.researched ? `<span class="badge badge-ok">収録済み</span>` : `<span class="badge badge-none">未調査</span>`}</p>
    ${copy ? `<p class="catch">${esc(copy)}</p>` : ""}
    ${s.researched ? `<p class="counts"><span>武将 ${s.warlords}</span><span>城・城跡 ${s.castles}</span><span>史跡 ${s.spots}</span></p>` : ""}
    ${episode ? `<p class="episode">${esc(episode)}</p>` : ""}
  </div></li>`;
    }).join("");
    const body = `<h1 class="line-title" style="--lc:${esc(line.color || "#9b2226")}"><span class="co">${esc(line.company)}</span>${esc(line.name)}</h1>
<p class="lead">駅の順にたどりながら、沿線の戦国史を探索できます。「未調査」の駅は、出典を確認した歴史情報がまだない駅です（架空の歴史は載せません）。</p>
<p><a class="rm-link" href="../route-map.html?line=${esc(line.id)}">この路線を路線図で見る</a></p>
<ol class="route" style="--lc:${esc(line.color || "#9b2226")}">${rows}</ol>
<p class="note">駅の並び：${esc(line.data_source)}</p>`;
    return { path: `line/${line.id}.html`, html: layout(ctx, { path: `line/${line.id}.html`, title: `${line.company} ${line.name}沿線の戦国史`, description: clip(`${line.company} ${line.name}（${line.stations.length}駅）の沿線に残る戦国時代の歴史。${line.stations.map((x) => model.get(x)).filter((x) => x && model.stationResearched("station:" + x.id)).map((x) => x.name).join("・")}など、駅ごとに城跡・合戦・武将を紹介します。`), body, breadcrumbs: [[ctx.root + "lines.html", "路線"], [null, line.name]] }) };
  });
}

// ===== 駅別戦国史（最重要） =====
export function pagesStation(model) {
  return model.list("stations").map((st) => {
    const ctx = makeCtx(model, 1);
    const sref = "station:" + st.id;
    const article = model.articleOf(sref);
    const places = model.placesOfStation(sref);
    const castles = places.filter((p) => p.type === "castle");
    const spots = places.filter((p) => p.type === "spot");
    const warlords = model.relatedOfStation(sref, "warlord");
    const battles = model.relatedOfStation(sref, "battle");
    const allRefs = [sref, ...places.map((p) => refOf(p.place)), ...battles.map((b) => refOf(b.rec)), ...warlords.map((w) => refOf(w.rec))];
    const events = model.eventsOf([sref, ...places.map((p) => refOf(p.place)), ...battles.map((b) => refOf(b.rec))]);
    const facts = model.factsOf([sref, ...places.map((p) => refOf(p.place))]);
    const lines = st.lines.map((l) => model.get(l)).filter(Boolean);
    const copy = (article && article.catchcopy) || st.catchcopy || "";
    const researched = model.stationResearched(sref);

    const info = dl([
      ["鉄道会社・路線", lines.map((l) => ctx.link("line:" + l.id, l.company + " " + l.name)).join("<br>")],
      ["所在地", esc(st.prefecture + st.municipality)],
      ["戦国時代の旧国・郡", esc([st.old_province, st.old_district].filter(Boolean).join(" ")) || "（調査中）"],
    ]);

    const mapPts = [{ lat: st.lat, lng: st.lng, name: st.name + "駅", kind: "station" },
      ...places.map((p) => ({ lat: p.place.lat, lng: p.place.lng, name: p.place.name, kind: p.type, url: ctx.href(refOf(p.place)) }))];

    const articleHtml = article
      ? `${statusBadge(article, ctx)}${ctx.paras(article.body)}${article.reviewed_by ? `<p class="note">公開の承認：${esc(article.reviewed_by)}（${esc(article.reviewed_on || "")}）</p>` : ""}`
      : emptyNote(researched ? "この駅の解説記事は準備中です。下の城・史跡の情報をご覧ください。" : "この駅周辺の戦国史は、まだ出典を確認できた情報がないため未調査です。架空の歴史は掲載しません。");

    const timeline = events.length ? `<ol class="timeline">${events.map((e) => `<li><span class="yr">${esc(e.date_text)}</span><div><p class="ev">${esc(e.title)}${certaintyBadge(e.certainty)}${ctx.cite(e.sources)}</p><p class="desc">${ctx.text(e.description)}</p></div></li>`).join("")}</ol>` : "";

    const warlordCards = warlords.length ? `<div class="cards">${warlords.map(({ rec, reasons: rs }) => warlordCard(ctx, rec, rs)).join("")}</div>` : "";
    const castleCards = castles.length ? `<div class="cards">${castles.map((p) => castleCard(ctx, p.place, p.km)).join("")}</div>` : "";
    const battleCards = battles.length ? `<div class="cards">${battles.map(({ rec, reasons: rs }) => card(ctx, "battle:" + rec.id, rec, `<p class="meta">${esc(rec.start)}${rec.end && rec.end !== rec.start ? "〜" + esc(rec.end) : ""}　${esc(rec.sides.map((s) => s.name).join(" 対 "))}</p>${reasons(rs)}`)).join("")}</div>` : "";
    const spotCards = spots.length ? `<div class="cards">${spots.map((p) => spotCard(ctx, p.place, p.km)).join("")}</div>` : "";
    const factHtml = facts.length ? factList(ctx, facts) : "";

    // 関連駅
    const near = model.nearestStations(st, 12).filter((n) => n.station.id !== st.id && model.stationResearched("station:" + n.station.id)).slice(0, 5);
    const neigh = model.neighbors(sref);
    const relWarlordStations = new Map();
    for (const w of warlords) for (const x of model.stationsOf("warlord:" + w.rec.id)) if (x.station.id !== st.id) relWarlordStations.set(x.station.id, { st: x.station, why: w.rec.name });
    const relBattleStations = new Map();
    for (const b of battles) for (const x of model.stationsOf("battle:" + b.rec.id)) if (x.station.id !== st.id) relBattleStations.set(x.station.id, { st: x.station, why: b.rec.name });
    const histLinks = model.direct(sref, "station").filter((x) => x.edge.type === "historical_link");
    const relStations = `
${near.length ? `<h3>近くの駅の戦国史</h3><ul class="list">${near.map((n) => `<li>${ctx.link("station:" + n.station.id, stationTitle(model, n.station))}<span class="why">（直線${esc(fmtKm(n.km))}）</span></li>`).join("")}</ul>` : ""}
<div class="neighbors">${neigh.map((n) => `<div class="nb"><span class="nb-line">${esc(n.line.name)}</span>${n.prev ? `<a class="prev" href="${esc(ctx.href("station:" + n.prev.id))}">← ${esc(n.prev.name)}</a>` : "<span></span>"}${n.next ? `<a class="next" href="${esc(ctx.href("station:" + n.next.id))}">${esc(n.next.name)} →</a>` : "<span></span>"}</div>`).join("")}</div>
${relWarlordStations.size ? `<h3>同じ武将が関わる駅</h3>${foldList([...relWarlordStations.values()].map((x) => `<li>${ctx.link("station:" + x.st.id, x.st.name)}<span class="why">（${esc(x.why)}）</span></li>`))}` : ""}
${relBattleStations.size ? `<h3>同じ合戦が関わる駅</h3>${foldList([...relBattleStations.values()].map((x) => `<li>${ctx.link("station:" + x.st.id, x.st.name)}<span class="why">（${esc(x.why)}）</span></li>`))}` : ""}
${histLinks.length ? `<h3>歴史的に関係の深い駅</h3><ul class="list">${histLinks.map((x) => `<li>${ctx.link("station:" + x.rec.id, x.rec.name)}<span class="why">（${ctx.text(x.edge.note || "")}）</span>${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : ""}`;

    const body = `
<header class="page-head station-head">
  <p class="kicker">${lines.map((l) => esc(l.company + " " + l.name)).join("／")}</p>
  <h1>${esc(st.name)}<small>駅</small> の戦国史</h1>
  ${copy ? `<p class="page-copy">${esc(copy)}</p>` : ""}
  ${researched ? "" : `<p><span class="badge badge-none">未調査</span></p>`}
</header>
<nav class="toc" aria-label="もくじ">${[["history", "戦国史"], ["timeline", "年表", timeline], ["warlords", "武将", warlordCards], ["castles", "城", castleCards], ["battles", "合戦", battleCards], ["spots", "史跡", spotCards], ["facts", "意外な事実", factHtml], ["related", "関連駅"]].filter((x) => x.length < 3 || x[2]).map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join("")}</nav>
<section class="block" id="basic"><h2>基本情報</h2>${info}${mapBox(ctx, "station-map", mapPts)}<p>${gsiLink(st)}</p></section>
${section("history", "この地域の戦国史", articleHtml)}
${section("timeline", "地域の歴史年表", timeline)}
${section("warlords", "関連する武将", warlordCards)}
${section("castles", "関連する城・城跡", castleCards, { lead: "駅からの距離は直線距離です。" })}
${section("battles", "関連する合戦", battleCards)}
${section("spots", "歴史スポット", spotCards)}
${section("facts", "歴史の意外な事実", factHtml)}
${section("related", "関連駅", relStations)}
${featureSection(ctx, sref)}${ctx.sourcesSection(article ? model.collectSources(article).map((s) => s.id) : [])}
<p class="note">座標：${esc(st.coord_source)}</p>`;
    return {
      path: `station/${st.id}.html`,
      html: layout(ctx, { path: `station/${st.id}.html`,
        title: `${stationTitle(model, st)}の戦国史`, description: stationDescription(model, st, { copy, researched, lines, castles, spots, warlords }), noindex: !researched, article: true, body,
        breadcrumbs: lines[0] ? [[ctx.root + "lines.html", "路線"], [ctx.href("line:" + lines[0].id), lines[0].name], [null, st.name]] : [[null, st.name]],
        scripts: [ctx.root + "assets/js/minimap.js"],
      }),
      allRefs,
    };
  });
}

function warlordCard(ctx, w, rs) {
  const life = [w.born, w.died].some(Boolean) ? `${esc(w.born || "?")}〜${esc(w.died || "?")}` : "";
  const factions = (w.factions || []).map((f) => ctx.model.get(f)?.name).filter(Boolean).join("・");
  const params = ctx.model.gameParamsOf("warlord:" + w.id);
  return `<article class="card warlord-card">
  <div class="wc-head"><span class="crest" aria-hidden="true">${esc((w.name || "").slice(0, 1))}</span><div><h3>${ctx.link("warlord:" + w.id, w.name)}${statusBadge(w, ctx)}</h3><p class="meta">${life}${factions ? "　" + esc(factions) : ""}</p></div></div>
  ${reasons(rs)}
  ${params.length ? paramBars(params[0], true) : ""}
</article>`;
}

function castleCard(ctx, c, km) {
  return `<article class="card castle-card"><h3>${ctx.link("castle:" + c.id, c.name)}${statusBadge(c, ctx)}</h3>
<p class="meta"><span class="tag">${esc(c.castle_type)}</span>${c.remains_exist ? `<span class="tag">遺構${esc(c.remains_exist)}</span>` : ""}${km != null ? `<span class="tag">駅から${esc(fmtKm(km))}</span>` : ""}</p>
${c.current_state ? `<p>${esc(c.current_state)}</p>` : ""}</article>`;
}

function spotCard(ctx, s, km) {
  return `<article class="card spot-card"><h3>${ctx.link("spot:" + s.id, s.name)}${statusBadge(s, ctx)}</h3>
<p class="meta"><span class="tag">${esc(s.kind)}</span>${km != null ? `<span class="tag">駅から${esc(fmtKm(km))}</span>` : ""}</p>
${s.visible_now ? `<p>${esc(s.visible_now)}</p>` : ""}</article>`;
}

function factList(ctx, facts) {
  return `<div class="facts">${facts.map((f) => `<article class="fact" id="fact-${esc(f.id)}"><h3>${esc(f.title)}${certaintyBadge(f.certainty)}${statusBadge(f, ctx)}</h3><p>${ctx.text(f.body)}${ctx.cite(f.sources)}</p>${ctx.sourceLinks(f.sources)}
<p class="refs">${(f.refs || []).map((r) => ctx.model.get(r) ? ctx.link(r) : "").filter(Boolean).join("　")}</p></article>`).join("")}</div>`;
}

function paramBars(g, compact = false) {
  const max = g.max || 100;
  const rows = Object.entries(g.values).map(([k, v]) => `<div class="pbar"><span class="pk">${esc(k)}</span><span class="pv"><span style="width:${Math.max(0, Math.min(100, (v / max) * 100))}%"></span></span><span class="pn">${esc(v)}</span></div>`).join("");
  return `<div class="params${compact ? " compact" : ""}">${rows}<p class="note">${esc(g.game_title)}（${esc(g.version)}）の設定値。ゲーム内の値で、史実上の評価ではありません。</p></div>`;
}

// レーダーチャート（SVG）。複数作品の値を重ねて比べられる。項目が3つ未満なら作らない。
const RADAR_COLORS = ["#9b2226", "#1f4e8c", "#2d6a4f", "#a8842f", "#6b3fa0"];
export function radarSvg(sets) {
  const keys = [];
  for (const g of sets) for (const k of Object.keys(g.values)) if (!keys.includes(k)) keys.push(k);
  if (keys.length < 3) return "";
  const W = 300, cx = 150, cy = 140, R = 100;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / keys.length;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const fmt = (p) => p.map((n) => n.toFixed(1)).join(",");
  const grid = [0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${keys.map((_, i) => fmt(pt(i, R * f))).join(" ")}" class="rg"/>`).join("");
  const axes = keys.map((k, i) => {
    const [x, y] = pt(i, R);
    const [lx, ly] = pt(i, R + 16);
    const anchor = Math.abs(lx - cx) < 4 ? "middle" : lx < cx ? "end" : "start";
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="ra"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" class="rl">${esc(k)}</text>`;
  }).join("");
  const polys = sets.map((g, si) => {
    const max = g.max || 100;
    const c = RADAR_COLORS[si % RADAR_COLORS.length];
    const pts = keys.map((k, i) => fmt(pt(i, R * Math.max(0, Math.min(1, (g.values[k] ?? 0) / max))))).join(" ");
    return `<polygon points="${pts}" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="2"/>`;
  }).join("");
  const label = sets.map((g) => `${g.game_title}（${g.version}）：` + keys.map((k) => `${k}${g.values[k] ?? "なし"}`).join("、")).join("／");
  const legend = sets.length > 1 ? `<ul class="radar-legend">${sets.map((g, si) => `<li><span style="background:${RADAR_COLORS[si % RADAR_COLORS.length]}"></span>${esc(g.game_title)}（${esc(g.version)}）</li>`).join("")}</ul>` : "";
  return `<figure class="radar"><svg viewBox="0 0 ${W} 290" role="img" aria-label="${esc("能力値のレーダーチャート。" + label)}">${grid}${axes}${polys}</svg>${legend}</figure>`;
}

// 武将ページの「ゲームでの評価」欄：許諾確認済みの能力値（レーダー＋横棒）と外部リンク
function gameSection(ctx, model, w, params) {
  const cfg = model.db.meta.game_links || {};
  const fill = (s) => String(s).replace(/\{name\}/g, w.name).replace(/\{q\}/g, encodeURIComponent(`${w.name} 信長の野望 能力値`));
  const links = [...(w.external_links || []), ...(cfg.links || [])].map((l) =>
    `<li><a href="${esc(fill(l.url))}" target="_blank" rel="noopener">${esc(fill(l.title))}</a>${l.note ? `<span class="why">（${esc(l.note)}）</span>` : ""}</li>`).join("");
  const paramsHtml = params.length
    ? `${radarSvg(params)}${params.map((g) => `<h3>${esc(g.game_title)}（${esc(g.version)}）</h3>${paramBars(g)}<p class="note">出典：${g.source_url ? `<a href="${esc(g.source_url)}" target="_blank" rel="noopener">${esc(g.source_title)}</a>` : esc(g.source_title)}</p>`).join("")}`
    : "";
  if (!paramsHtml && !links) return "";
  return section("game", cfg.heading || "ゲームでの評価（外部サイト）", `${paramsHtml}${links ? `<ul class="list ext-links">${links}</ul>` : ""}<p class="note">${esc(cfg.note || "ゲーム内の能力値は作品ごとの設定値で、史実上の評価ではありません。リンク先は外部サイトです。")}</p>`);
}

// ===== 武将 =====
export function pageWarlords(model) {
  const ctx = makeCtx(model, 0);
  const list = model.list("warlords").sort(byKana);
  const body = `<h1>武将一覧</h1><p class="lead">有名な大名だけでなく、地域の歴史に関わった武将も収録します。</p>
${list.length ? `<div class="cards">${list.map((w) => warlordCard(ctx, w, [])).join("")}</div>` : emptyNote("出典を確認した武将情報を準備中です。")}`;
  return { path: "warlords.html", html: layout(ctx, { path: "warlords.html", title: "武将一覧", description: clip(`関西の駅にゆかりのある戦国武将${list.length}人。足跡と関連する駅・城・合戦を出典つきで紹介します。`), body, breadcrumbs: [[null, "武将"]] }) };
}

const FOOT_LABEL = { birth: "出生", castle: "居城", battle: "合戦", politics: "政治", late: "晩年", death: "死没", grave: "墓所", other: "ゆかり" };

export function pagesWarlord(model) {
  return model.list("warlords").map((w) => {
    const ctx = makeCtx(model, 1);
    const wref = "warlord:" + w.id;
    const stations = model.stationsOf(wref);
    const castles = [...(w.residences || []).map((r) => ({ rec: model.get(r), edge: { type: "resided" } })), ...model.direct(wref, "castle")].filter((x) => x.rec);
    const uniqCastles = [...new Map(castles.map((x) => [x.rec.id, x])).values()];
    const battles = model.direct(wref, "battle");
    const spots = model.direct(wref, "spot");
    const params = model.gameParamsOf(wref);
    const events = model.eventsOf([wref]);
    const facts = model.factsOf([wref]);
    const feet = (w.footsteps || []).slice().sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999));
    const info = dl([
      ["読み", esc(w.kana)],
      ["別名", esc((w.aliases || []).join("、"))],
      ["生没年", [w.born, w.died].some(Boolean) ? esc(`${w.born || "不明"}〜${w.died || "不明"}`) : ""],
      ["出身地", esc(w.birthplace || "")],
      ["所属勢力", (w.factions || []).map((f) => esc(model.get(f)?.name || "")).filter(Boolean).join("・")],
      ["主君", esc((w.lords || []).join("、"))],
      ["官位", esc((w.titles || []).join("、"))],
      ["主な居城", uniqCastles.map((x) => ctx.link("castle:" + x.rec.id)).join("・")],
    ]);
    const feetHtml = feet.length ? `${mapBox(ctx, "foot-map", feet.filter((f) => f.lat).map((f, i) => ({ lat: f.lat, lng: f.lng, name: `${f.date_text || f.year || ""} ${f.place}`, kind: f.kind, n: i + 1, url: f.ref ? ctx.href(f.ref) : null })), { numbered: true, height: 320 })}
<p class="note">地図の番号は年代の順です。地点どうしを結ぶ移動経路は、史料で確認できないため表示していません。</p>
<ol class="footsteps">${feet.map((f) => `<li><span class="yr">${esc(f.date_text || f.year || "")}</span><div><p><span class="tag">${esc(FOOT_LABEL[f.kind] || f.kind)}</span>${f.ref && model.get(f.ref) ? ctx.link(f.ref, f.place) : esc(f.place)}${certaintyBadge(f.certainty)}${ctx.cite(f.sources)}</p>${f.note ? `<p class="desc">${ctx.text(f.note)}</p>` : ""}${(f.stations || []).length ? `<p class="st">関連駅：${f.stations.map((s) => model.get(s) ? ctx.link(s) : "").join("・")}</p>` : ""}</div></li>`).join("")}</ol>` : "";
    const body = `
<header class="page-head"><p class="kicker">武将</p><h1>${esc(w.name)}${statusBadge(w, ctx)}</h1></header>
<section class="block">${info}</section>
${section("career", "経歴", ctx.paras(w.career))}
${section("person", "人物像", ctx.paras(w.personality))}
${section("achieve", "主な功績", ctx.paras(w.achievements))}
${section("footsteps", "武将の足跡", feetHtml)}
${gameSection(ctx, model, w, params)}
${section("stations", "ゆかりの駅", stations.length ? `<ul class="list">${stations.map((x) => `<li>${ctx.link("station:" + x.station.id, x.station.name + "駅")}${reasons(x.reasons)}</li>`).join("")}</ul>` : "")}
${section("battles", "関わった合戦", battles.length ? `<ul class="list">${battles.map((x) => `<li>${ctx.link("battle:" + x.rec.id)}${x.edge.note ? `<span class="why">（${ctx.text(x.edge.note)}）</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("spots", "ゆかりの史跡", spots.length ? `<ul class="list">${spots.map((x) => `<li>${ctx.link("spot:" + x.rec.id)}${x.edge.note ? `<span class="why">（${ctx.text(x.edge.note)}）</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("timeline", "年表", events.length ? `<ol class="timeline">${events.map((e) => `<li><span class="yr">${esc(e.date_text)}</span><div><p class="ev">${esc(e.title)}${certaintyBadge(e.certainty)}${ctx.cite(e.sources)}</p></div></li>`).join("")}</ol>` : "")}
${section("facts", "意外な事実", facts.length ? factList(ctx, facts) : "")}
${featureSection(ctx, wref)}${ctx.sourcesSection(model.collectSources(w).map((s) => s.id))}`;
    return { path: `warlord/${w.id}.html`, html: layout(ctx, { path: `warlord/${w.id}.html`, title: `${w.name}の足跡とゆかりの駅`, description: summary(model, `${w.name}（${w.kana}）の足跡と、ゆかりの駅・城・合戦。`, w.career), article: true, body, breadcrumbs: [[ctx.root + "warlords.html", "武将"], [null, w.name]], scripts: [ctx.root + "assets/js/minimap.js"] }) };
  });
}

// ===== 城 =====
export function pageCastles(model) {
  const ctx = makeCtx(model, 0);
  const list = model.list("castles").sort(byKana);
  const body = `<h1>城・城跡一覧</h1><p class="lead">天守のある城だけでなく、山城・砦・館・陣城や、今は住宅街や公園になった城跡も紹介します。</p>
${list.length ? `<div class="cards">${list.map((c) => { const n = model.nearestStations(c, 1)[0]; return castleCard(ctx, c, null).replace("</article>", n ? `<p class="meta">最寄り駅：${ctx.link("station:" + n.station.id)}（${esc(fmtKm(n.km))}）</p></article>` : "</article>"); }).join("")}</div>` : emptyNote("出典を確認した城の情報を準備中です。")}`;
  return { path: "castles.html", html: layout(ctx, { path: "castles.html", title: "城・城跡一覧", description: `駅から探す城・城跡${list.length}か所。天守のある城から、住宅街や公園になった山城・砦・館の跡まで、最寄り駅つきで紹介します。`, body, breadcrumbs: [[null, "城"]] }) };
}

export function pagesCastle(model) {
  return model.list("castles").map((c) => {
    const ctx = makeCtx(model, 1);
    const cref = "castle:" + c.id;
    const nearest = model.nearestStations(c, 3);
    const direct = model.stationsDirect(cref);
    const lords = (c.lords || []).map((l) => `${l.warlord && model.get(l.warlord) ? ctx.link(l.warlord) : esc(l.name || "")}${l.period ? `（${esc(l.period)}）` : ""}${ctx.cite(l.sources)}`).join("<br>");
    const warlords = model.direct(cref, "warlord");
    const battles = model.direct(cref, "battle");
    const events = model.eventsOf([cref]);
    const facts = model.factsOf([cref]);
    const info = dl([
      ["読み", esc(c.kana)], ["別名", esc((c.aliases || []).join("、"))], ["所在地", esc(c.address)],
      ["種類", esc(c.castle_type)], ["築城", esc(c.built || "")], ["築城者", esc(c.builder || "")],
      ["歴代城主", lords], ["廃城", esc(c.abandoned || "")], ["遺構", esc([c.remains_exist, c.remains].filter(Boolean).join("　"))],
      ["現在のようす", esc(c.current_state || "")],
      ["最寄り駅", nearest.map((n) => `${ctx.link("station:" + n.station.id)}（直線${esc(fmtKm(n.km))}）`).join("<br>")],
    ]);
    const body = `
<header class="page-head"><p class="kicker">城・城跡</p><h1>${esc(c.name)}${statusBadge(c, ctx)}</h1></header>
<section class="block">${info}${mapBox(ctx, "castle-map", [{ lat: c.lat, lng: c.lng, name: c.name, kind: "castle" }, ...nearest.map((n) => ({ lat: n.station.lat, lng: n.station.lng, name: n.station.name + "駅", kind: "station", url: ctx.href("station:" + n.station.id) }))])}<p>${gsiLink(c)}</p></section>
${section("role", "戦国時代に果たした役割", ctx.paras(c.role))}
${section("warlords", "関連する武将", warlords.length ? `<ul class="list">${warlords.map((x) => `<li>${ctx.link("warlord:" + x.rec.id)}<span class="why">（${esc(x.edge.note || (x.dir === "in" ? ctx.model.relLabel(x.edge).replace(/^の/, "") : ""))}）</span>${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("battles", "関連する合戦", battles.length ? `<ul class="list">${battles.map((x) => `<li>${ctx.link("battle:" + x.rec.id)}${x.edge.note ? `<span class="why">（${ctx.text(x.edge.note)}）</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("stations", "関連する駅", direct.length ? `<ul class="list">${direct.map((x) => `<li>${ctx.link(x.other)}<span class="why">（${esc(x.edge.note || model.relLabel(x.edge))}）</span></li>`).join("")}</ul>` : "")}
${section("timeline", "年表", events.length ? `<ol class="timeline">${events.map((e) => `<li><span class="yr">${esc(e.date_text)}</span><div><p class="ev">${esc(e.title)}${certaintyBadge(e.certainty)}${ctx.cite(e.sources)}</p></div></li>`).join("")}</ol>` : "")}
${section("facts", "意外な事実", facts.length ? factList(ctx, facts) : "")}
${featureSection(ctx, "castle:" + c.id)}${ctx.sourcesSection(model.collectSources(c).map((s) => s.id))}`;
    return { path: `castle/${c.id}.html`, html: layout(ctx, { path: `castle/${c.id}.html`, title: `${c.name}の歴史と最寄り駅`, description: summary(model, `${c.name}（${c.address}）の歴史と最寄り駅。`, c.role), article: true, body, breadcrumbs: [[ctx.root + "castles.html", "城"], [null, c.name]], scripts: [ctx.root + "assets/js/minimap.js"] }) };
  });
}

// ===== 合戦 =====
export function pageBattles(model) {
  const ctx = makeCtx(model, 0);
  const list = model.list("battles").sort((a, b) => a.start.localeCompare(b.start));
  const body = `<h1>合戦一覧</h1>
${list.length ? `<div class="cards">${list.map((b) => card(ctx, "battle:" + b.id, b, `<p class="meta">${esc(b.start)}　${esc(b.place)}</p><p>${esc(b.sides.map((s) => s.name).join(" 対 "))}</p>`)).join("")}</div>` : emptyNote("出典を確認した合戦の情報を準備中です。")}`;
  return { path: "battles.html", html: layout(ctx, { path: "battles.html", title: "合戦一覧", description: `駅のまわりで起きた戦国時代の合戦${model.list("battles").length}件。背景・経過・結果と、関連する駅を出典つきで紹介します。`, body, breadcrumbs: [[null, "合戦"]] }) };
}

export function pagesBattle(model) {
  return model.list("battles").map((b) => {
    const ctx = makeCtx(model, 1);
    const bref = "battle:" + b.id;
    const places = [...model.direct(bref, "castle"), ...model.direct(bref, "spot")];
    const stations = model.stationsOf(bref);
    const warlords = model.direct(bref, "warlord");
    const events = model.eventsOf([bref]);
    const info = dl([
      ["読み", esc(b.kana)], ["別名", esc((b.aliases || []).join("、"))],
      ["期間", esc(b.start + (b.end && b.end !== b.start ? "〜" + b.end : ""))], ["場所", esc(b.place)],
      ["対立勢力", b.sides.map((s) => `${esc(s.name)}${(s.commanders || []).length ? "：" + s.commanders.map((c) => c.startsWith("warlord:") ? ctx.link(c) : esc(c)).join("・") : ""}`).join("<br>")],
    ]);
    const placeRows = places.map((x) => `<li>${ctx.link(refOf(x.rec))}<span class="tag">${esc(model.relLabel(x.edge).replace(/^[のをに]/, ""))}</span>${x.edge.note ? `<span class="why">${ctx.text(x.edge.note)}</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("");
    const body = `
<header class="page-head"><p class="kicker">合戦</p><h1>${esc(b.name)}${statusBadge(b, ctx)}</h1></header>
<section class="block">${info}</section>
${section("background", "合戦の背景", ctx.paras(b.background))}
${section("course", "合戦の経過", ctx.paras(b.course))}
${section("result", "結果", ctx.paras(b.result))}
${section("aftermath", "その後の地域への影響", ctx.paras(b.aftermath))}
${section("places", "関連する城・寺社・地点", placeRows ? `<ul class="list place-list">${placeRows}</ul>${mapBox(ctx, "battle-map", places.map((x) => ({ lat: x.rec.lat, lng: x.rec.lng, name: x.rec.name, kind: x.rec.__collection === "castles" ? "castle" : "spot", url: ctx.href(refOf(x.rec)) })))}` : "", { lead: "籠城・駐屯・焼失・再建など、関係の種類を示しています。" })}
${section("stations", "関連する駅", stations.length ? `<ul class="list">${stations.map((x) => `<li>${ctx.link("station:" + x.station.id, x.station.name + "駅")}${reasons(x.reasons)}</li>`).join("")}</ul>` : "")}
${section("warlords", "主な武将", warlords.length ? `<ul class="list">${warlords.map((x) => `<li>${ctx.link("warlord:" + x.rec.id)}${x.edge.note ? `<span class="why">（${ctx.text(x.edge.note)}）</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("timeline", "年表", events.length ? `<ol class="timeline">${events.map((e) => `<li><span class="yr">${esc(e.date_text)}</span><div><p class="ev">${esc(e.title)}${certaintyBadge(e.certainty)}${ctx.cite(e.sources)}</p><p class="desc">${ctx.text(e.description)}</p></div></li>`).join("")}</ol>` : "")}
${featureSection(ctx, "battle:" + b.id)}${ctx.sourcesSection(model.collectSources(b).map((s) => s.id))}`;
    return { path: `battle/${b.id}.html`, html: layout(ctx, { path: `battle/${b.id}.html`, title: `${b.name}の経過と関連する駅`, description: summary(model, `${b.name}（${b.start}）。`, [...(b.background || []), ...(b.course || [])]), article: true, body, breadcrumbs: [[ctx.root + "battles.html", "合戦"], [null, b.name]], scripts: [ctx.root + "assets/js/minimap.js"] }) };
  });
}

// ===== 史跡 =====
export function pageSpots(model) {
  const ctx = makeCtx(model, 0);
  const list = model.list("historical_spots").sort(byKana);
  const body = `<h1>寺社・歴史スポット一覧</h1>
${list.length ? `<div class="cards">${list.map((s) => spotCard(ctx, s, null)).join("")}</div>` : emptyNote("出典を確認した史跡の情報を準備中です。")}`;
  return { path: "spots.html", html: layout(ctx, { path: "spots.html", title: "歴史スポット一覧", description: `駅から訪ねられる戦国時代ゆかりの寺社・石碑・墓所・古戦場${model.list("historical_spots").length}か所を紹介します。`, body, breadcrumbs: [[null, "史跡"]] }) };
}

export function pagesSpot(model) {
  return model.list("historical_spots").map((s) => {
    const ctx = makeCtx(model, 1);
    const ref = "spot:" + s.id;
    const stations = model.stationsDirect(ref);
    const nearest = model.nearestStations(s, 2);
    const battles = model.direct(ref, "battle");
    const warlords = model.direct(ref, "warlord");
    const events = model.eventsOf([ref]);
    const facts = model.factsOf([ref]);
    const info = dl([
      ["読み", esc(s.kana)], ["種類", esc(s.kind)], ["所在地", esc(s.address)],
      ["現在見られるもの", esc(s.visible_now || "")],
      ["最寄り駅", nearest.map((n) => `${ctx.link("station:" + n.station.id)}（直線${esc(fmtKm(n.km))}）`).join("<br>")],
    ]);
    const body = `
<header class="page-head"><p class="kicker">${esc(s.kind)}</p><h1>${esc(s.name)}${statusBadge(s, ctx)}</h1></header>
<section class="block">${info}${mapBox(ctx, "spot-map", [{ lat: s.lat, lng: s.lng, name: s.name, kind: "spot" }])}<p>${gsiLink(s)}</p></section>
${section("background", "歴史的背景", ctx.paras(s.background))}
${section("battles", "関連する合戦", battles.length ? `<ul class="list">${battles.map((x) => `<li>${ctx.link("battle:" + x.rec.id)}<span class="tag">${esc(model.relLabel(x.edge).replace(/^[のをに]/, ""))}</span>${x.edge.note ? `<span class="why">${ctx.text(x.edge.note)}</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("warlords", "関連する武将", warlords.length ? `<ul class="list">${warlords.map((x) => `<li>${ctx.link("warlord:" + x.rec.id)}${x.edge.note ? `<span class="why">（${ctx.text(x.edge.note)}）</span>` : ""}${ctx.cite(x.edge.sources)}</li>`).join("")}</ul>` : "")}
${section("stations", "関連する駅", stations.length ? `<ul class="list">${stations.map((x) => `<li>${ctx.link(x.other)}</li>`).join("")}</ul>` : "")}
${section("timeline", "年表", events.length ? `<ol class="timeline">${events.map((e) => `<li><span class="yr">${esc(e.date_text)}</span><div><p class="ev">${esc(e.title)}${certaintyBadge(e.certainty)}${ctx.cite(e.sources)}</p></div></li>`).join("")}</ol>` : "")}
${section("facts", "意外な事実", facts.length ? factList(ctx, facts) : "")}
${featureSection(ctx, "spot:" + s.id)}${ctx.sourcesSection(model.collectSources(s).map((x) => x.id))}`;
    return { path: `spot/${s.id}.html`, html: layout(ctx, { path: `spot/${s.id}.html`, title: `${s.name}と戦国時代`, description: summary(model, `${s.name}（${s.address}）と戦国時代の関わり。`, s.background), article: true, body, breadcrumbs: [[ctx.root + "spots.html", "史跡"], [null, s.name]], scripts: [ctx.root + "assets/js/minimap.js"] }) };
  });
}

// ===== 意外な事実 =====
// 特集記事。駅・城・史跡をまとめて、順番に巡れる形で紹介する
function featureSection(ctx, ref) {
  const list = ctx.model.featuresOf(ref);
  return section("features", "関連する特集", list.length ? `<ul class="list">${list.map((f) => `<li>${ctx.link("feature:" + f.id, f.title)}${statusBadge(f, ctx)}</li>`).join("")}</ul>` : "");
}
function featureCard(ctx, f) {
  return `<article class="card feature-card"><h3>${ctx.link("feature:" + f.id, f.title)}${statusBadge(f, ctx)}</h3><p>${esc(f.lead)}</p><p class="meta"><span class="tag">巡る場所 ${f.stops.length}か所</span></p></article>`;
}

export function pageFeatures(model) {
  const list = model.features();
  if (!list.length) return [];
  const ctx = makeCtx(model, 0);
  const body = `<header class="page-head"><p class="kicker">特集</p><h1>特集記事</h1><p class="lead">武将や合戦をテーマに、ゆかりの場所を駅から巡れる形でまとめました。</p></header>
<div class="cards">${list.map((f) => featureCard(ctx, f)).join("")}</div>`;
  return [{ path: "features.html", html: layout(ctx, { path: "features.html", title: "特集記事の一覧", description: "武将や合戦をテーマに、ゆかりの城跡・寺社・駅をまとめた特集記事の一覧です。", body, breadcrumbs: [[null, "特集"]] }) }];
}

export function pagesFeature(model) {
  return model.features().map((f) => {
    const ctx = makeCtx(model, 1);
    const stops = f.stops.map((s, i) => ({ ...s, n: i + 1, place: model.get(s.ref), st: model.get(s.station) })).filter((s) => s.place && s.st);
    const paras = f.body || [];
    // 見出しごとに分けて、目次からたどれるようにする
    const groups = [];
    for (const p of paras) { if (p.h || !groups.length) groups.push({ h: p.h || "くわしく", ps: [] }); groups[groups.length - 1].ps.push({ ...p, h: undefined }); }
    const toc = [["stops", "巡る場所"], ...groups.map((g, i) => [`part-${i + 1}`, g.h]), ["sources", "出典"]];
    const shown = new Set();
    const intro = ctx.paras(f.intro, shown);
    const stopHtml = `${mapBox(ctx, "feature-map", stops.map((s) => ({ lat: s.place.lat, lng: s.place.lng, name: `${s.n}. ${s.place.name}`, kind: (s.ref.startsWith("castle:") ? "castle" : "other"), n: s.n, url: ctx.href(s.ref) })), { numbered: true, height: 340 })}
<ol class="stops">${stops.map((s) => `<li><span class="stop-no" aria-hidden="true">${s.n}</span><div><h3>${ctx.link(s.ref)}</h3>
<p class="meta">降りる駅：${ctx.link(s.station, s.st.name + "駅")}${s.approx ? "（位置はおおよそ）" : `（直線距離で${esc(fmtKm(distanceKm(s.st, s.place)))}）`}　${gsiLink(s.place)}</p>
<p>${certaintyBadge(s.certainty)}${ctx.text(s.note)}${ctx.cite(s.sources)}</p>${ctx.sourceLinks(s.sources)}
${s.place.visible_now || s.place.current_state ? `<p class="now"><b>いま見られるもの</b>　${esc(s.place.visible_now || s.place.current_state)}</p>` : ""}</div></li>`).join("")}</ol>
${f.access_note ? `<p class="note">${esc(f.access_note)}</p>` : ""}`;
    const subject = f.subject && model.get(f.subject);
    const others = model.features().filter((x) => x.id !== f.id).slice(0, 4);
    const path = `feature/${f.id}.html`;
    const body = `
<header class="page-head"><p class="kicker">特集</p><h1>${esc(f.title)}${statusBadge(f, ctx)}</h1><p class="lead">${esc(f.lead)}</p>
${f.published_on ? `<p class="meta">公開 ${esc(f.published_on)}${f.updated && f.updated > f.published_on ? `　更新 ${esc(f.updated)}` : ""}</p>` : ""}</header>
<section class="block">${intro}${subject ? `<p class="more">${ctx.link(f.subject, subject.name + (f.subject.startsWith("warlord:") ? "の足跡・年表を見る" : "のページを見る"))}</p>` : ""}</section>
<nav class="feature-toc" aria-label="目次"><h2>目次</h2><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join("")}</ol></nav>
${section("stops", "巡る場所", stopHtml)}
${groups.map((g, i) => section(`part-${i + 1}`, g.h, ctx.paras(g.ps, shown))).join("\n")}
${section("other-features", "ほかの特集", others.length ? `<div class="cards">${others.map((x) => featureCard(ctx, x)).join("")}</div>` : "")}
${ctx.sourcesSection(model.collectSources(f).map((s) => s.id))}`;
    return { path, html: layout(ctx, { path, title: f.title, description: clip(f.lead), article: true, body, breadcrumbs: [[ctx.root + "features.html", "特集"], [null, f.title]], scripts: [ctx.root + "assets/js/minimap.js"] }) };
  });
}

export function pageFacts(model) {
  const ctx = makeCtx(model, 0);
  const list = model.list("surprising_facts");
  const body = `<h1>歴史の意外な事実</h1><p class="lead">今の街と戦国時代の、意外なつながり。すべて出典つきで紹介します（誇張や創作はしません）。</p>
${list.length ? factList(ctx, list) : emptyNote("出典を確認できた「意外な事実」から順に掲載します。")}
${ctx.sourcesSection()}`;
  return { path: "facts.html", html: layout(ctx, { path: "facts.html", title: "歴史の意外な事実", description: clip(`駅のまわりに残る、戦国時代の意外な事実${model.list("surprising_facts").length}件。${model.list("surprising_facts").slice(0, 3).map((f) => f.title).join("／")}など。`), body, breadcrumbs: [[null, "意外な事実"]] }) };
}

// ===== 勢力図・地図 =====
export function pageMap(model) {
  const ctx = makeCtx(model, 0);
  const years = model.db.meta.map_years || [1467, 1500, 1550, 1560, 1570, 1580, 1590, 1600, 1615];
  const box = (id, text) => `<label><input type="checkbox" id="${id}"> ${text}</label>`;
  const body = `<h1>戦国時代の勢力図</h1>
<p class="lead">年を動かすと、城の色（城主の勢力）が変わります。城を押すと、城主が分かります。</p>
<div class="map-years">
  <div class="map-year-row"><button type="button" data-step="-1" aria-label="1年前">◀</button><output id="map-year-text" for="map-year">　</output><button type="button" data-step="1" aria-label="1年後">▶</button><input type="range" id="map-year" min="${Math.min(...years)}" max="${Math.max(...years)}" step="1" aria-label="年"></div>
</div>
<div id="map-factions" class="map-factions" role="group" aria-label="勢力でしぼる"></div>
<div class="map-stage"><div id="big-map" class="map-box big" data-src="data/map.json"><p class="map-fallback">地図を読み込んでいます…</p></div><div id="map-panel" class="rm-panel" aria-live="polite"></div></div>
<p class="map-credit">地図：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>（国土地理院）</p>
<div class="map-layers" role="group" aria-label="地図に足すもの">${box("map-unknown", "城主を確かめられていない城")}${box("map-stations", "駅")}${box("map-spots", "史跡")}</div>
<section class="block"><h2>このころのできごと</h2><div id="map-events"></div></section>
<section class="block"><h2>表示のきまり</h2><ul class="legend-rules">
<li>色のついた丸は、その年の城主を資料で確かめた城です。丸の字は、勢力の名前の1文字目です。</li>
<li>城主の勢力がはっきりしない城は「他」と表示します。</li>
<li>色のない場所は、だれもいなかったのではなく、まだ確かめられていない場所です。</li>
<li>城の位置には、地区の代表点を使ったものがあります。</li></ul></section>`;
  return { path: "map.html", html: layout(ctx, { path: "map.html", title: "戦国時代の勢力図", description: "1467年から1615年まで、年代を切り替えて城主の勢力を見られる地図。駅・城・史跡の場所も表示します。", body, breadcrumbs: [[null, "勢力図"]], scripts: ["assets/js/leaflet-loader.js", "assets/js/map.js"], bodyClass: "map-page" }) };
}

// ===== 検索 =====
export function pageSearch(model) {
  const ctx = makeCtx(model, 0);
  const body = `<h1>横断検索</h1>
<form class="big-search" action="search.html" method="get" role="search"><input type="search" name="q" id="q" placeholder="駅・路線・武将・城・合戦・寺社・地名・旧国名" aria-label="検索語"><button type="submit">検索</button></form>
<p class="note">本文や「意外な事実」も検索します。ひらがな・カタカナのどちらでも探せます。</p>
<div id="results" aria-live="polite"></div>`;
  return { path: "search.html", html: layout(ctx, { path: "search.html", title: "検索", noindex: true, body, breadcrumbs: [[null, "検索"]], scripts: ["assets/js/search.js"] }) };
}

// ===== もとの資料 =====
const SOURCE_GROUPS = [
  ["自治体・教育委員会", ["自治体", "教育委員会", "自治体史"]], ["博物館・資料館", ["博物館"]],
  ["国の機関・大学・研究機関", ["国立機関", "大学・研究機関", "研究者"]], ["寺社", ["寺社"]], ["そのほか", []],
];
// 公開中のページで使っている公的な資料と、それを使っているページ
const usedCache = new WeakMap();
export function usedSources(model) {
  if (usedCache.has(model)) return usedCache.get(model);
  const used = new Map();
  for (const c of ["features", "station_articles", "castles", "historical_spots", "battles", "warlords"]) {
    for (const rec of c === "features" ? model.features() : model.list(c)) {
      const st = c === "station_articles" ? model.get(rec.station) : null;
      if (c === "station_articles" && !st) continue;
      const page = { url: pathOf(st ? rec.station : refOf(rec)), name: st ? stationTitle(model, st) : rec.name || rec.title };
      for (const s of model.collectSources(rec)) {
        if (!isPublicSource(s) || !s.url) continue;
        if (!used.has(s.id)) used.set(s.id, { s, pages: [] });
        used.get(s.id).pages.push(page);
      }
    }
  }
  const list = [...used.values()];
  usedCache.set(model, list);
  return list;
}

export function pageSources(model) {
  const ctx = makeCtx(model, 0);
  const all = usedSources(model);
  const groupOf = (s) => { const i = SOURCE_GROUPS.findIndex(([, k]) => k.includes(s.kind)); return i < 0 ? SOURCE_GROUPS.length - 1 : i; };
  const link = (p) => `<a href="${esc(p.url)}">${esc(p.name)}</a>`;
  const item = ({ s, pages }) => `<li><a class="src-open" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}${isPdf(s) ? "（PDF）" : ""}</a>
<p class="note">使っているページ：${pages.slice(0, 4).map(link).join("、")}${pages.length > 4 ? ` ほか${pages.length - 4}件` : ""}</p></li>`;
  const groups = SOURCE_GROUPS.map(([label], gi) => {
    const byPub = new Map();
    for (const x of all) if (groupOf(x.s) === gi) byPub.set(x.s.publisher, [...(byPub.get(x.s.publisher) || []), x]);
    const pubs = [...byPub].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "ja"));
    const n = pubs.reduce((k, [, v]) => k + v.length, 0);
    return { id: `kind-${gi + 1}`, label, n, html: pubs.map(([p, v]) => `<details class="src-pubs"><summary>${esc(p)}<span class="why">（${v.length}件）</span></summary><ul>${v.sort((a, b) => b.pages.length - a.pages.length).map(item).join("")}</ul></details>`).join("") };
  }).filter((g) => g.n);
  const body = `<h1>もとの資料から探す</h1>
<p class="lead">このサイトが使っている、自治体・博物館・寺社などの公開資料${all.length}件の一覧です。資料の名前を押すと、発行元のページが開きます。</p>
<div class="src-filter" hidden><label for="src-q">発行元・資料の名前・駅や城の名前で絞りこむ</label><input type="search" id="src-q" placeholder="例：八尾市、山城、大坂の陣"><p class="note" id="src-count" aria-live="polite"></p></div>
<nav class="toc" aria-label="もくじ">${groups.map((g) => `<a href="#${g.id}">${esc(g.label)}</a>`).join("")}</nav>
${groups.map((g) => section(g.id, `${g.label}（${g.n}件）`, g.html)).join("\n")}
<p class="note">Wikipedia などの百科事典は、この一覧に入れていません。各ページの「出典」で確認できます。資料のページは、発行元の都合で移動したり公開が終わったりすることがあります。</p>`;
  return { path: "sources.html", html: layout(ctx, { path: "sources.html", title: "もとの資料から探す", description: `関西の戦国史を伝える、自治体・博物館・寺社などの公開資料${all.length}件の一覧。発行元ごとに、資料のページへ直接進めます。`, body, breadcrumbs: [[null, "もとの資料"]], scripts: ["assets/js/sources.js"] }) };
}

// ===== このサイトについて =====
export function pageAbout(model) {
  const ctx = makeCtx(model, 0);
  const cfg = siteConfig(model), contact = cfg.contact_form_url || "";
  const body = `<h1>このサイトについて</h1>
<section class="block intro-text"><h2>${esc(CATCHCOPY)}</h2>
${INTRO_PARAGRAPHS.map((p) => `<p>${esc(p)}</p>`).join("")}
</section>
<section class="block" id="policy"><h2>編集方針</h2><ul>
<li>記事とデータの作成には生成AIを利用しています。生成AIが自治体・博物館・寺社の公式サイトや Wikipedia などの公開資料を読んで下書きし、運営者が内容の一覧と確認点を見て承認してから公開します。AIの知識だけで歴史を書くことはせず、実際に読んだ資料を出典として記載します。</li>
<li>すべての記述について、もとの資料との照合が完了しているわけではありません。</li>
<li>公的機関や公式サイトの資料を優先しますが、Wikipedia のみを出典とする記述もあります。各ページの「出典」で確認できます。使っている公的な資料は<a href="sources.html">もとの資料の一覧</a>から直接読めます。</li>
<li>伝承と史実を区別し、諸説ある場合はその旨を記します。推測は推測と明記します。</li>
<li>資料が見つからない地域は「未調査」とし、架空の歴史は作りません。</li>
<li>他サイトの文章は転載せず、確認できた事実を独自の文章で整理しています。</li>
<li>誤りのご指摘を歓迎します。資料を確かめたうえで直します。${contact ? "" : "（受付フォームは準備中です）"}</li>
<li>歴史シミュレーションゲームの能力値は、利用条件を確認できたものだけを「ゲーム内の設定値」として参考表示します。史実上の評価ではありません。</li>
<li>閲覧時に生成AIを呼び出すことはありません。</li>
</ul>
${contact ? `<p><a class="btn" href="${esc(contact)}" target="_blank" rel="noopener">お問い合わせ・誤りの報告</a></p>` : ""}</section>
<section class="block"><h2>地図・データ</h2><ul>
<li>地図：国土地理院の地理院タイル</li>
<li>駅の位置：<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html" target="_blank" rel="noopener">「国土数値情報（鉄道データ）」（国土交通省）</a>の2024年度版（<a href="https://creativecommons.org/licenses/by/4.0/deed.ja" target="_blank" rel="noopener">CC BY 4.0</a>）を加工して、駅の中心を計算しています。</li>
<li>画像は出典・権利者・ライセンスを確認できたものだけを掲載します。AIで作った想像図を使う場合は、その旨を明記します。</li></ul></section>
<section class="block"><h2>プライバシー</h2><p><a href="privacy.html">プライバシーポリシー</a>をご覧ください。</p></section>`;
  return { path: "about.html", html: layout(ctx, { path: "about.html", title: "このサイトについて・編集方針", description: "ぶらり沿線戦国史の目的と編集方針。記事の作り方、生成AIの使い方、出典の選び方、地図とデータの利用条件を説明します。", body, breadcrumbs: [[null, "このサイトについて"]] }) };
}

// ===== プライバシーポリシー（site.json の設定に合わせて、実際に使っているものだけを書く） =====
export function pagePrivacy(model) {
  const ctx = makeCtx(model, 0);
  const cfg = siteConfig(model);
  const host = cfg.host_name || (/github\.io/.test(cfg.base_url || "") ? "GitHub Pages（GitHub, Inc.）" : "ホスティング事業者");
  const body = `<h1>プライバシーポリシー</h1>
<section class="block"><h2>外部サービスへの通信</h2><p>ページを表示すると、次のサービスへ IP アドレス・ブラウザの種類・見ているページなどの情報が送られます。</p><ul>
<li>サイトの配信：${esc(host)}。配信と安全のために、アクセスの記録が残ることがあります。</li>
<li>地図の画像：国土地理院（地図のあるページだけ）。地図を表示するために使います。</li>
${cfg.ga4_id ? `<li>アクセス解析：Google アナリティクス（Google LLC）。見られたページ・流入元・端末の種類・地図を使ったかどうかを、サイトの改善のために調べます。Cookie を使います。個人を特定する情報は送りません。<a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener">Google による情報の利用</a>／<a href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener">計測を止める方法</a></li>` : ""}
</ul>${cfg.ga4_id ? "" : "<p>アクセス解析と広告は、いまは使っていません。使い始めるときは、このページを更新します。</p>"}</section>
${cfg.contact_form_url || cfg.report_form_url ? `<section class="block"><h2>お問い合わせ</h2><p>お問い合わせと誤りの報告は、外部のフォームで受け付けます。送られた内容は、返信と記事の修正のためだけに使います。</p>${cfg.contact_form_url ? `<p><a class="ext" href="${esc(cfg.contact_form_url)}" target="_blank" rel="noopener">お問い合わせフォーム</a></p>` : ""}</section>` : ""}
<p class="note">最終更新：${esc(cfg.privacy_updated || "")}</p>`;
  return { path: "privacy.html", html: layout(ctx, { path: "privacy.html", title: "プライバシーポリシー", description: "ぶらり沿線戦国史で扱う情報と、外部サービスへの通信について説明します。", body, breadcrumbs: [[null, "プライバシーポリシー"]] }) };
}

export function page404(model) {
  const ctx = makeCtx(model, 0);
  const body = `<h1>ページが見つかりません</h1><p>お探しのページは移動したか、まだありません。</p><p><a class="btn" href="index.html">トップへ</a> <a class="btn" href="search.html">検索する</a></p>`;
  return { path: "404.html", html: layout(ctx, { path: "404.html", title: "ページが見つかりません", noindex: true, body }) };
}

export { CERTAINTY_LABEL, TYPE_LABEL };
