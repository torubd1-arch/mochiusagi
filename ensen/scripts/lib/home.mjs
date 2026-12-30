// トップページ。デザインの見本は design/top-a/（PC・スマホの完成図と DESIGN.md）。
import { refOf } from "./data.mjs";
import { esc, layout, makeCtx, emptyNote, statusBadge, pathOf, SITE_NAME, CATCHCOPY } from "./html.mjs";
import "../../assets/js/faction-rules.js"; // 勢力図のページと同じ決まりを使う
import { INTRO_PARAGRAPHS, SITE_CONCEPT, HERO_NOTE, ROUTE_ICONS, usedSources, prefIdByName } from "./pages.mjs";
import { plainText, clip } from "./seo.mjs";

const rules = globalThis.FactionRules;
const W = 220, H = 160; // 地図の小さな図の大きさ
const r1 = (n) => Math.round(n * 10) / 10;

// 路線図の一部。いちばん多くの路線が集まる駅のまわりを切り出す
export function routePreview({ stations, lines }, base = {}) {
  if (!stations.length) return "";
  const hub = stations.reduce((a, b) => (b.l.length > a.l.length ? b : a));
  const near = stations.map((s) => Math.max(Math.abs(s.x - hub.x) / W, Math.abs(s.y - hub.y) / H)).sort((a, b) => a - b);
  const k = 0.5 / (near[Math.min(near.length - 1, 34)] || 1);
  const at = stations.map((s) => [r1((s.x - hub.x) * k + W / 2), r1((s.y - hub.y) * k + H / 2)]);
  const inside = ([x, y], m = 0) => x > -m && y > -m && x < W + m && y < H + m;
  const paths = lines.map((l) => {
    const d = l.paths.map((p) => p.map((i, n) => {
      const seen = [p[n - 1], i, p[n + 1]].some((j) => j !== undefined && inside(at[j], 40));
      return seen ? at[i].join(" ") : null;
    }).reduce((out, pt) => { if (pt === null) out.push([]); else out.at(-1).push(pt); return out; }, [[]])
      .filter((a) => a.length > 1).map((a) => "M" + a.join("L")).join("")).join("");
    return d && [`<path d="${d}"/>`, `<path stroke="${esc(l.c)}" d="${d}"/>`];
  }).filter(Boolean);
  // 海・湖・川と城も、路線図のページと同じデータから
  const undelta = (f) => { const out = []; let x = 0, y = 0; for (let i = 0; i < f.length; i += 2) out.push([(x += f[i]), (y += f[i + 1])]); return out.map(([a, b]) => [(a - hub.x) * k + W / 2, (b - hub.y) * k + H / 2]); };
  const area = (list = []) => list.map((f) => clipToBox(undelta(f))).filter((p) => p.length > 2).map((p) => "M" + p.map((q) => q.map(r1).join(" ")).join("L") + "Z").join("");
  const rivers = (base.rivers || []).filter((r) => r.w > 0.15).map((r) => [r.w, undelta(r.p)]).filter(([, p]) => p.some((q) => inside(q, 10)))
    .map(([w, p]) => `<path stroke-width="${r1(Math.max(1.2, Math.min(5, w * 9 * k)))}" d="M${p.map((q) => q.map(r1).join(" ")).join("L")}"/>`).join("");
  const water = base.land ? `<path d="M0 0H${W}V${H}H0Z${area(base.land)}" fill="#8fbcc0" fill-opacity=".4" fill-rule="evenodd"/><path d="${area(base.lakes)}" fill="#8fbcc0" fill-opacity=".6"/><g fill="none" stroke="#8fbcc0" stroke-linejoin="round" stroke-linecap="round">${rivers}</g>` : "";
  // 重なる駅は1つの大きな丸にまとめる
  const dots = [];
  stations.map((s, i) => [s, at[i]]).filter(([, p]) => inside(p)).sort((a, b) => b[0].l.length - a[0].l.length).forEach(([s, p]) => {
    const same = dots.find((d) => Math.hypot(d.p[0] - p[0], d.p[1] - p[1]) < 11);
    if (same) same.n += s.l.length; else dots.push({ p, n: s.l.length });
  });
  const castles = [];
  for (const s of (base.sites || []).filter((x) => x.t === "c" && x.r >= 4)) {
    const p = [r1((s.x - hub.x) * k + W / 2), r1((s.y - hub.y) * k + H / 2)];
    if (inside(p, -10) && !dots.some((d) => Math.hypot(d.p[0] - p[0], d.p[1] - p[1]) < 15) && !castles.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 22)) castles.push(p);
  }
  return `<svg class="map-thumb is-washi" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(hub.n)}駅のまわりの路線図">${water}<g fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="#fffaf0" stroke-width="6.5">${paths.map((p) => p[0]).join("")}</g><g stroke-width="4">${paths.map((p) => p[1]).join("")}</g></g><g fill="#40362a" stroke="#fffaf0" stroke-width="2.5" paint-order="stroke">${castles.map((p) => `<path transform="translate(${p})" d="${ROUTE_ICONS.c}"/>`).join("")}</g><g fill="#fffaf0" stroke="#302920" stroke-width="2">${dots.map((d) => `<circle cx="${d.p[0]}" cy="${d.p[1]}" r="${d.n > 2 ? 7.5 : d.n > 1 ? 5.5 : 4}"/>`).join("")}</g></svg>`;
}

// 多角形を、図の枠で切り取る
function clipToBox(points) {
  const edges = [[0, 0, 1], [0, W, -1], [1, 0, 1], [1, H, -1]];
  return edges.reduce((pts, [axis, v, sign]) => pts.flatMap((b, i) => {
    const a = pts.at(i - 1), ia = (a[axis] - v) * sign >= 0, ib = (b[axis] - v) * sign >= 0;
    const t = (v - a[axis]) / (b[axis] - a[axis] || 1);
    const cross = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return ia === ib ? (ib ? [b] : []) : ib ? [cross, b] : [cross];
  }), points);
}

// 勢力図の小さな図。勢力図のページと同じデータ（map.json）・同じ年・同じ色・同じ範囲を、作るたびに描き直す
export function factionPreview(data, { land = [], lakes = [] } = {}) {
  const year = data.castles.length ? rules.startYear(data) : 0;
  const list = data.castles.map((c) => ({ c, h: rules.holderAt(c, year) })).filter((x) => x.h);
  if (!list.length) return null;
  const color = (id) => rules.faction(data, id).color;
  const xs = list.map((x) => x.c.lng), ys = list.map((x) => x.c.lat);
  const mid = (a) => (Math.min(...a) + Math.max(...a)) / 2;
  const cx = mid(xs), cy = mid(ys), kx = Math.cos((cy * Math.PI) / 180);
  const k = Math.min((W - 36) / Math.max(0.2, (Math.max(...xs) - Math.min(...xs)) * kx), (H - 36) / Math.max(0.2, Math.max(...ys) - Math.min(...ys)));
  const pos = (lng, lat) => [(lng - cx) * kx * k + W / 2, (cy - lat) * k + H / 2];
  const area = (polys) => polys.map((p) => clipToBox(p.map(([x, y]) => pos(x, y)))).filter((p) => p.length > 2)
    .map((p) => "M" + p.map((q) => q.map(r1).join(" ")).join("L") + "Z").join("");
  const shore = area(land), lake = area(lakes), water = "#9cc6d2", edge = ' stroke="#5f97a6" stroke-width=".8" stroke-linejoin="round"';
  const pts = list.map((x) => ({ p: pos(x.c.lng, x.c.lat).map(r1), f: rules.faction(data, x.h.faction).id }));
  const groups = [...new Set(pts.map((x) => x.f))].filter(Boolean); // 勢力が分からない城は、丸だけ
  // 色の広がりは、勢力図のページ（aura.js）と同じ決まりで描く
  const { km, opacity, stops } = rules.AURA, size = (f) => pts.filter((x) => x.f === f).length;
  groups.sort((a, b) => size(b) - size(a));
  const grads = groups.map((f) => `<radialGradient id="aura-${esc(f)}">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="${esc(color(f))}" stop-opacity="${a}"/>`).join("")}</radialGradient>`).join("");
  const halo = groups.map((f) => `<g fill="url(#aura-${esc(f)})" opacity="${opacity}">${pts.filter((x) => x.f === f).map((x) => `<circle cx="${x.p[0]}" cy="${x.p[1]}" r="${r1((km / 110.95) * k)}"/>`).join("")}</g>`).join("");
  const svg = `<svg class="map-thumb" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${year}年の城と、城主の勢力"><rect width="${W}" height="${H}" fill="${shore ? water : "#e9dfc6"}"/><defs>${grads}</defs>${shore ? `<path d="${shore}" fill="#e9dfc6"${edge}/>` : ""}${halo}${lake ? `<path class="lake" d="${lake}" fill="${water}" fill-opacity=".75"${edge}/>` : ""}<g stroke="#fff" stroke-width="1.5">${pts.map((x) => `<circle cx="${x.p[0]}" cy="${x.p[1]}" r="4.2" fill="${esc(color(x.f))}"/>`).join("")}</g></svg>`;
  return { svg, year };
}

// 「今日の一駅」の候補。承認した記事のキャッチコピーと、書き出しだけを使う。並びは id から決める（毎回同じ）
export function todayList(model) {
  const mix = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return model.list("stations").flatMap((s) => {
    const a = model.articleOf("station:" + s.id);
    if (!a?.catchcopy) return [];
    // 伝承・諸説・推測の段落は、印がないと誤解されるので使わない
    const first = (a.body || []).find((p) => p.p && (!p.certainty || p.certainty === "fact"));
    return [{ id: s.id, n: s.name + "駅", l: s.lines.map((l) => model.get(l)).filter(Boolean).map((l) => l.company + " " + l.name)[0] || "", c: a.catchcopy, p: first ? clip(plainText(model, first.p), 90) : "", u: pathOf("station:" + s.id) }];
  }).sort((a, b) => mix(a.id) - mix(b.id)).map(({ id, ...x }) => x);
}

const block = (id, title, inner) => (inner ? `<section class="home-block" id="${id}"><h2>${esc(title)}</h2>${inner}</section>` : "");
const more = (h, t) => `<a class="go" href="${h}">${esc(t)}</a>`;

// 特集のカード。assets/img/features/<特集のid>.webp を置くと、自動で画像つきになる
function featureCards(ctx, list) {
  const model = ctx.model, imgs = list.map((f) => model.featureImage?.(f.id));
  return `<div class="home-cards">${list.map((f, i) => {
    const prefs = [...new Set(f.stops.map((s) => model.get(s.station)?.prefecture).filter(Boolean))].map((p) => p.replace(/[府県]$/, ""));
    const pic = imgs[i] ? `<img class="feature-pic" src="${esc(imgs[i])}" alt="" width="1200" height="675" loading="lazy" decoding="async">` : imgs.some(Boolean) ? `<span class="feature-pic" aria-hidden="true"></span>` : "";
    return `<article class="home-card feature-item">${pic}<div><p class="kick">${esc(prefs.slice(0, 3).join("・") + (prefs.length > 3 ? "ほか" : ""))}${prefs.length ? "　／　" : ""}${f.stops.length}か所</p><h3>${ctx.link("feature:" + f.id, f.title)}${statusBadge(f, ctx)}</h3><p>${esc(f.lead)}</p></div></article>`;
  }).join("")}</div>`;
}

export function pageIndex(model, { routeMap, routeBase, map }) {
  const ctx = makeCtx(model, 0);
  const stations = model.list("stations");
  const researched = stations.filter((s) => model.stationResearched("station:" + s.id));
  const lines = model.list("railway_lines");
  const counts = [
    ["収録駅", researched.length, "lines.html"], ["路線", lines.length, "lines.html"],
    ["武将", model.list("warlords").length, "warlords.html"], ["城・城跡", model.list("castles").length, "castles.html"],
    ["合戦", model.list("battles").length, "battles.html"], ["公開資料", usedSources(model).length, "sources.html"],
  ];
  const prefs = (model.db.meta.prefectures || []).map((p) => p.name).filter((n) => stations.some((s) => s.prefecture === n));
  const companies = [...new Set(lines.map((l) => l.company))].map((c) => [c, lines.filter((l) => l.company === c)]).sort((a, b) => b[1].length - a[1].length);
  const featured = researched.filter((s) => s.featured).concat(researched.filter((s) => !s.featured)).slice(0, 6);
  const recent = ["features", "station_articles", "warlords", "castles", "battles", "historical_spots", "surprising_facts"]
    .flatMap((c) => model.list(c)).filter((r) => r.updated).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 8);
  const today = todayList(model)[0], features = model.features().slice(0, 3), faction = factionPreview(map, model.db.meta.coastline);
  const mapCard = (cls, h, title, text, go, svg) => `<article class="map-card ${cls}"><div><h3>${esc(title)}</h3><p>${esc(text)}</p><a class="go" href="${h}">${esc(go)}</a></div>${svg}</article>`;

  const body = `
<section class="home-hero">
  <img class="hero-pic" src="assets/img/hero-1440.webp" srcset="assets/img/hero-828.webp 828w, assets/img/hero-1440.webp 1440w, assets/img/hero-2172.webp 2172w" sizes="100vw" width="2172" height="724" alt="紅葉の谷を走る電車と、山の上の城（想像の風景）" fetchpriority="high">
  <div class="hero-text">
    <p class="hero-kicker">駅からはじまる郷土の戦国史</p>
    <h1>${esc(SITE_NAME)}</h1>
    <p class="hero-copy">${esc(CATCHCOPY)}</p>
    <form class="hero-search" action="search.html" method="get" role="search">
      <input type="search" name="q" placeholder="駅名・武将名・城名・合戦名で探す" aria-label="サイト内検索">
      <button type="submit">検索</button>
    </form>
  </div>
</section>
<div class="wrap">
<ul class="home-stats">${counts.map(([k, v, h]) => `<li><a href="${h}"><span class="num">${v}</span><span class="lbl">${esc(k)}</span></a></li>`).join("")}</ul>

${block("maps", "地図から探す", `<div class="map-cards">${mapCard("is-route", "route-map.html", "鉄道路線図", "いつもの駅をタップして、戦国へ。", "路線図をひらく", routePreview(routeMap, routeBase))}${mapCard("is-faction", "map.html", "戦国勢力図", "年代ごとに城主の変化をたどる", "勢力図をひらく", faction?.svg || "")}</div>`)}

${block("today", "今日の一駅", today ? `<article class="today-card" data-src="data/today.json"><p class="kick"><span data-k="l">${esc(today.l)}</span>　／　<span data-k="n">${esc(today.n)}</span></p><h3 data-k="c">${esc(today.c)}</h3><p data-k="p">${esc(today.p)}</p><a class="go" href="${esc(today.u)}">この駅の戦国史を読む</a></article>` : "")}

${block("features", "特集　歴史をたどる沿線の旅", features.length ? `${featureCards(ctx, features)}<p class="home-more">${more("features.html", "特集の一覧")}</p>` : "")}

${block("lines", "路線から探す", `<div class="company-list">${companies.map(([c, ls]) => `<details><summary>${esc(c)}<span>${ls.length}路線</span></summary><div class="line-cards">${ls.map((l) => `<a class="line-card" href="line/${esc(l.id)}.html" style="--lc:${esc(l.color || "#9b2226")}"><span class="nm">${esc(l.name)}</span><span class="ct">${l.stations.length}駅</span></a>`).join("")}</div></details>`).join("")}</div><p class="home-more">${more("lines.html", "すべての路線")}</p>`)}

${block("prefs", "地域から探す", `<ul class="home-chips">${prefs.map((p) => `<li><a href="pref/${esc(prefIdByName(model, p))}.html">${esc(p)}</a></li>`).join("")}</ul><p class="home-more">${more("prefectures.html", "都道府県の一覧")}</p>`)}

${block("random-fact", "歴史の意外な事実", `<div class="fact-slot" data-src="data/facts.json">${model.list("surprising_facts").length ? "" : emptyNote("現在、公開できる「意外な事実」を調査・確認中です。")}</div><p class="home-more">${more("facts.html", "意外な事実の一覧")}</p>`)}

${block("featured", "おすすめの駅の戦国史", featured.length ? `<div class="home-cards">${featured.map((s) => {
    const sref = "station:" + s.id, a = model.articleOf(sref);
    return `<article class="home-card"><p class="kick">${s.lines.map((l) => esc(model.get(l)?.name || "")).join("・")}</p><h3>${ctx.link(sref, s.name + "駅")}${statusBadge(s, ctx)}</h3><p>${esc(a?.catchcopy || s.catchcopy || "")}</p></article>`;
  }).join("")}</div>` : emptyNote("ただいま駅の歴史を調査中です。出典を確認した内容から順に公開します。"))}

${block("recent", "最近追加された歴史コンテンツ", recent.length ? `<ul class="home-recent">${recent.map((r) => {
    const isArticle = r.__collection === "station_articles", h = ctx.href(isArticle ? r.station : refOf(r));
    const label = isArticle ? model.get(r.station)?.name + "の戦国史" : r.name || r.title;
    return `<li><span class="date">${esc(r.updated)}</span> ${h ? `<a href="${esc(h)}">${esc(label)}</a>` : esc(label)}</li>`;
  }).join("")}</ul>` : emptyNote("まだありません。"))}

${block("originals", "もとの資料を、自分の目で", `<p>このサイトの出典は、自治体・博物館・寺社などがネットで公開している資料<b>${usedSources(model).length}件</b>へ直接つながっています。気になった話は、ぜひもとの資料も開いてみてください。</p><p>${more("sources.html", "公開資料を探す")}</p>`)}

${block("about", "このサイトについて・編集方針", `${[...INTRO_PARAGRAPHS.slice(0, 2), SITE_CONCEPT].map((p) => `<p>${esc(p)}</p>`).join("")}<p class="note">${esc(HERO_NOTE)}${features.some((f) => model.featureImage?.(f.id)) ? "特集の絵も、AI生成のイメージイラストです。" : ""}</p>${faction ? `<p class="note">戦国勢力図の小さな絵は、${faction.year}年のようすです。${esc(rules.AURA.note)}</p>` : ""}<p>${more("about.html", "続きと編集方針を読む")}</p>`)}
</div>`;
  return { path: "index.html", html: layout(ctx, { path: "index.html", title: "", description: `${lines.length}路線・${stations.length}駅から、駅のまわりの城跡・合戦・寺社・武将など戦国時代の歴史を探せるサイト。出典つきで紹介します。`, body, home: true, scripts: ["assets/js/facts.js", "assets/js/today.js"], bodyClass: "home" }) };
}
