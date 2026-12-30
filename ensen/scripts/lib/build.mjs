// サイト全体を作る。data/ を読み、出力フォルダにページと JSON を書き出す。
import fs from "node:fs";
import path from "node:path";
import { loadData, refOf } from "./data.mjs";
import { validate } from "./validate.mjs";
import { buildModel } from "./model.mjs";
import { pathOf } from "./html.mjs";
import * as P from "./pages.mjs";
import { pageIndex, todayList } from "./home.mjs";
import { sitemap, plainText } from "./seo.mjs";
import { finishForCloudflare } from "./cloudflare.mjs";

export function normalize(s) {
  return String(s ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\{\{[a-z_]+:[a-z0-9-]+\|([^}]*)\}\}/g, "$1")
    .replace(/\{\{[a-z_]+:[a-z0-9-]+\}\}/g, "")
    .replace(/[\s　・、。「」（）()]/g, "");
}

function plain(paras) {
  return (paras || []).map((p) => (p.h || "") + (p.p || "")).join(" ").replace(/\{\{[a-z_]+:[a-z0-9-]+\|([^}]*)\}\}/g, "$1").replace(/\{\{[^}]*\}\}/g, "");
}

function searchIndex(model) {
  const items = [];
  const add = (t, rec, extra = {}) => {
    const ref = extra.ref || refOf(rec);
    items.push({ t, n: extra.n || rec.name || rec.title, u: extra.u || pathOf(ref), s: extra.s || "", k: normalize([rec.name, rec.kana, rec.title, ...(rec.aliases || []), ...(extra.k || [])].join(" ")), b: normalize(extra.b || "").slice(0, 4000) });
  };
  for (const s of model.list("stations")) {
    const lines = s.lines.map((l) => model.get(l)).filter(Boolean);
    const a = model.articleOf("station:" + s.id);
    add("station", s, { n: s.name + "駅", s: lines.map((l) => l.company + " " + l.name).join("・") + "／" + s.prefecture + s.municipality,
      k: [s.municipality, s.prefecture, s.old_province, s.old_district, ...lines.map((l) => l.name + l.company)], b: a ? plain(a.body) + (a.catchcopy || "") : s.catchcopy || "" });
  }
  for (const l of model.list("railway_lines")) add("line", l, { n: l.company + " " + l.name, k: [l.company], s: l.stations.length + "駅" });
  for (const w of model.list("warlords")) add("warlord", w, { s: [w.born, w.died].filter(Boolean).join("〜"), b: plain(w.career) + plain(w.personality) + plain(w.achievements) + (w.birthplace || "") });
  for (const c of model.list("castles")) add("castle", c, { s: c.castle_type + "・" + c.address, k: [c.address], b: plain(c.role) + (c.current_state || "") + (c.remains || "") });
  for (const b of model.list("battles")) add("battle", b, { s: b.start + "・" + b.place, k: [b.place], b: plain(b.background) + plain(b.course) + plain(b.result) + plain(b.aftermath) });
  for (const s of model.list("historical_spots")) add("spot", s, { s: s.kind + "・" + s.address, k: [s.address, s.kind], b: plain(s.background) + (s.visible_now || "") });
  for (const f of model.features()) add("feature", f, { n: "特集：" + f.title, s: "", b: f.lead + plain(f.intro) + plain(f.body) + (f.stops || []).map((s) => (model.get(s.ref)?.name || "") + s.note).join("") });
  for (const f of model.list("surprising_facts")) add("fact", f, { n: f.title, b: f.body });
  for (const p of model.db.meta.prefectures || []) {
    if (model.list("stations").some((s) => s.prefecture === p.name)) items.push({ t: "pref", n: p.name, u: `pref/${p.id}.html`, s: (p.old_provinces || []).join("・"), k: normalize(p.name + (p.old_provinces || []).join("")), b: "" });
  }
  return items;
}

// 路線図のデータ。駅の位置を平面に直し、支線の手前で線を切る
export function routeMapData(model) {
  const lines = model.list("railway_lines");
  const refs = [...new Set(lines.flatMap((l) => l.stations))].filter((r) => model.get(r));
  const at = new Map(refs.map((r, i) => [r, i]));
  const sts = refs.map((r) => model.get(r));
  const west = Math.min(...sts.map((s) => s.lng)), north = Math.max(...sts.map((s) => s.lat));
  const round = (n) => Math.round(n * 10) / 10;
  return {
    stations: sts.map((s, i) => {
      const a = model.articleOf(refs[i]);
      return {
        id: s.id, n: s.name, k: normalize(s.kana), a: s.prefecture, d: model.stationResearched(refs[i]) ? 1 : 0,
        c: (a && a.catchcopy) || "", x: round((s.lng - west) * 820), y: round((north - s.lat) * 1000),
        l: lines.flatMap((l, n) => (l.stations.includes(refs[i]) ? [n] : [])),
      };
    }),
    lines: lines.map((l) => {
      const paths = [[]];
      let joins = null;
      const close = () => { if (joins) paths.at(-1).push(joins); };
      for (const r of l.stations) {
        const b = (l.branches || []).find((x) => x.start === r);
        if (b) { close(); paths.push([]); joins = b.joins; }
        paths.at(-1).push(r);
      }
      close();
      if (l.loop) paths[0].push(l.stations[0]);
      return { id: l.id, n: l.name, co: l.company, c: l.color || "#9b2226", ...(l.loop && { loop: 1 }), paths: paths.map((p) => p.filter((r) => at.has(r)).map((r) => at.get(r))) };
    }),
  };
}

function mapData(model) {
  const lineOf = (s) => s.lines;
  return {
    years: model.db.meta.map_years || [1467, 1500, 1550, 1560, 1570, 1580, 1590, 1600, 1615],
    stations: model.list("stations").map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, url: pathOf("station:" + s.id), lines: lineOf(s), done: model.stationResearched("station:" + s.id) })),
    castles: model.list("castles").map((c) => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, url: pathOf("castle:" + c.id), type: c.castle_type,
      holders: (c.lords || []).filter((l) => Number.isInteger(l.from)).map((l) => ({ faction: (l.faction || "").replace(/^faction:/, ""), from: l.from, to: l.to ?? l.from, name: l.name || (model.get(l.warlord || "")?.name) || "" })),
      lords: (c.lords || []).map((l) => [l.name || model.get(l.warlord || "")?.name, l.period].filter(Boolean).join("　")) })),
    events: model.list("historical_events").map((e) => ({ y: e.year, d: e.date_text, t: e.title, u: pathOf((e.refs || []).find((r) => /^(castle|spot|battle|warlord|station):/.test(r) && model.get(r)) || "") || "" })),
    spots: model.list("historical_spots").map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, url: pathOf("spot:" + s.id), kind: s.kind })),
    factions: model.list("factions").map((f) => ({ id: f.id, name: f.name, color: f.color, description: f.description || "" })),
    territories: model.list("territories").map((t) => ({ id: t.id, faction: t.faction.replace(/^faction:/, ""), year: t.year, certainty: t.certainty, label: t.label || "", geometry: t.geometry,
      sources: model.collectSources(t).map((s) => s.title) })),
  };
}

// 個別ページの更新日（データの updated）。駅は記事の更新日も見る
function lastUpdated(model, file) {
  const m = file.match(/^(station|line|warlord|castle|battle|spot|feature)\/(.+)\.html$/);
  if (!m) return "";
  const ref = `${m[1]}:${m[2]}`;
  return [model.get(ref)?.updated, m[1] === "station" ? model.articleOf(ref)?.updated : ""].filter(Boolean).sort().pop() || "";
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

// root: プロジェクトのフォルダ。dataDir/outDir を変えるとテスト用データで作れる。
// cloudflare: Cloudflare Pages 用に、拡張子なしのリンクと _headers を付けて仕上げる。
export function buildSite({ root, dataDir, outDir, preview = false, cloudflare = false, quiet = false, allowErrors = false }) {
  const db = loadData(dataDir);
  const { errors, warnings } = validate(db);
  if (errors.length && !allowErrors) {
    const e = new Error(`データにエラーが ${errors.length} 件あります。npm run validate で確認してください。\n` + errors.slice(0, 20).join("\n"));
    e.errors = errors;
    throw e;
  }
  if (cloudflare) db.meta.site = { ...db.meta.site, host_name: "Cloudflare Pages（Cloudflare, Inc.）" };
  const model = buildModel(db, { preview });
  const routeMap = routeMapData(model), map = mapData(model);
  // 特集の画像は、assets/img/features/<特集のid>.webp（jpg・png も可）を置くだけで出る
  model.featureImage = (id) => ["webp", "jpg", "png"].map((x) => `assets/img/features/${id}.${x}`).find((f) => fs.existsSync(path.join(root, f))) || "";
  const pages = [
    pageIndex(model, { routeMap, map }), P.pagePrefectures(model), ...P.pagesPref(model), P.pageLines(model), P.pageRouteMap(model), ...P.pagesLine(model),
    ...P.pagesStation(model), P.pageWarlords(model), ...P.pagesWarlord(model), P.pageCastles(model), ...P.pagesCastle(model),
    P.pageBattles(model), ...P.pagesBattle(model), P.pageSpots(model), ...P.pagesSpot(model), P.pageFacts(model),
    ...P.pageFeatures(model), ...P.pagesFeature(model),
    P.pageMap(model), P.pageSearch(model), P.pageSources(model), P.pageAbout(model), P.pagePrivacy(model), P.page404(model),
  ];
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  for (const p of pages) {
    const file = path.join(outDir, p.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, p.html);
  }
  copyDir(path.join(root, "assets"), path.join(outDir, "assets"));
  const json = (name, obj) => {
    const f = path.join(outDir, "data", name);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(obj));
  };
  json("search-index.json", searchIndex(model));
  json("map.json", map);
  json("route-map.json", routeMap);
  json("today.json", todayList(model));
  json("facts.json", model.list("surprising_facts").map((f) => ({ id: f.id, title: f.title, body: plainText(model, f.body), url: `facts.html#fact-${f.id}` })));

  // サイトマップ（公開版だけ）
  const site = db.meta.site || {};
  if (!preview && site.base_url) {
    for (const p of pages) {
      p.noindex = /<meta name="robots" content="noindex/.test(p.html);
      p.updated = lastUpdated(model, p.path);
    }
    fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap(site.base_url, pages));
    // robots.txt は、独自ドメインの直下に置いたときだけ検索エンジンに読まれる
    fs.writeFileSync(path.join(outDir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site.base_url}sitemap.xml\n`);
  }
  if (cloudflare) finishForCloudflare(outDir, site.base_url);
  else fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
  if (!quiet) {
    console.log(`${preview ? "プレビュー" : "公開用"}サイトを作りました: ${path.relative(root, outDir) || outDir}（${pages.length}ページ）`);
    if (warnings.length) console.log(`注意 ${warnings.length} 件（npm run validate で確認）`);
  }
  return { pages, model, warnings, errors };
}
