import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSite } from "../scripts/lib/build.mjs";
import { routePreview, factionPreview } from "../scripts/lib/home.mjs";
import { checkLinks } from "../scripts/lib/links.mjs";
import { ROOT, FIXTURE } from "./helpers.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "ensen-home-"));
const build = (opt = {}) => {
  const dir = tmp();
  const { model } = buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true, ...opt });
  return { dir, model, html: fs.readFileSync(path.join(dir, "index.html"), "utf8") };
};

test("トップ：収録数はデータから数え、決めた順に並べる", () => {
  const { html, model } = build();
  const nums = [...html.matchAll(/class="num">(\d+)</g)].map((m) => Number(m[1]));
  assert.equal(nums.length, 6);
  assert.equal(nums[1], model.list("railway_lines").length);
  assert.equal(nums[3], model.list("castles").length);
  const at = ["maps", "today", "features", "lines", "prefs", "random-fact", "featured", "recent", "originals", "about"].map((id) => html.indexOf(`class="home-block" id="${id}"`));
  assert.ok(at.every((n, i) => n > (at[i - 1] ?? 0)), String(at));
});

test("トップ：メニューから全部の一覧へ進める", () => {
  const { html } = build();
  const nav = html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)[0];
  for (const p of ["route-map", "lines", "prefectures", "map", "warlords", "castles", "battles", "spots", "facts", "features", "sources"]) assert.ok(nav.includes(`href="${p}.html"`), p);
});

test("トップ：今日の一駅は、表示できる記事だけから作る", () => {
  const { dir, model } = build();
  const list = JSON.parse(fs.readFileSync(path.join(dir, "data/today.json"), "utf8"));
  assert.equal(list.length, model.list("station_articles").filter((a) => a.catchcopy).length);
  for (const s of list) assert.ok(fs.existsSync(path.join(dir, s.u)) && s.c && !/\{\{/.test(s.p), s.n);
});

test("トップ：特集の画像は、ファイルを置くと出て、無ければ文字だけになる", () => {
  assert.ok(!build().html.includes("feature-pic"));
  const root = tmp();
  fs.cpSync(path.join(ROOT, "assets"), path.join(root, "assets"), { recursive: true });
  fs.mkdirSync(path.join(root, "assets/img/features"), { recursive: true });
  fs.writeFileSync(path.join(root, "assets/img/features/mihon-tokushu.webp"), "x");
  const { html, dir } = build({ root });
  assert.ok(html.includes('src="assets/img/features/mihon-tokushu.webp"') && html.includes("特集の絵も、AI生成"));
  assert.deepEqual(checkLinks(dir).broken, []);
});

test("地図の小さな図は、データの駅・路線の色・城主の勢力から描く", () => {
  const st = (n, x, y, l) => ({ n, x, y, l });
  const svg = routePreview({ stations: [st("甲", 0, 0, [0]), st("乙", 50, 50, [0, 1]), st("丙", 90, 0, [1])], lines: [{ c: "#112233", paths: [[0, 1]] }, { c: "#445566", paths: [[1, 2]] }] });
  assert.ok(svg.includes("#112233") && svg.includes("#445566") && svg.includes("乙駅"));
  assert.ok(!/NaN|undefined/.test(svg));
  const castle = (lat, holders) => ({ lat, lng: 135, holders });
  const f = factionPreview({ years: [1560, 1580], factions: [{ id: "a", color: "#aa0000" }], castles: [castle(34.5, [{ faction: "a", from: 1570, to: 1590 }]), castle(34.9, [{ faction: "a", from: 1580, to: 1580 }]), castle(35, [])] }, { land: [[[134, 34], [136, 34], [136, 36], [134, 36]]], lakes: [[[134.9, 34.6], [135.1, 34.6], [135, 34.8]], [[140, 36], [141, 36], [141, 37]]] });
  assert.equal(f.year, 1580);
  assert.equal(f.svg.match(/class="lake" d="([^"]+)"/)[1].split("M").length - 1, 1); // 枠の中の湖だけ描く
  assert.ok(f.svg.includes("#aa0000") && !/NaN/.test(f.svg));
  assert.equal(factionPreview({ years: [1560], castles: [], factions: [] }), null);
  assert.equal(routePreview({ stations: [], lines: [] }), "");
});

test("意外な事実の JSON で、城や人の名前が抜けない", () => {
  const { dir, model } = build();
  const list = JSON.parse(fs.readFileSync(path.join(dir, "data/facts.json"), "utf8"));
  const f = list.find((x) => x.id === "mihon-fact");
  assert.ok(f.body.startsWith(`${model.get("spot:mihon-ji").name}は${model.get("battle:mihon-kassen").name}で`), f.body);
});

test("全部のページが、同じヘッダーとメニューを使う", () => {
  const { dir } = build();
  const links = (f) => {
    const nav = fs.readFileSync(path.join(dir, f), "utf8").match(/<nav class="site-nav"[\s\S]*?<\/nav>/)?.[0];
    assert.ok(nav, f);
    return nav.replaceAll('href="../', 'href="').replace(/ aria-current="page"| is-here/g, "");
  };
  const top = links("index.html");
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".html"));
  assert.ok(files.length > 20);
  for (const f of files) assert.equal(links(f), top, f);
  assert.ok(fs.readFileSync(path.join(dir, "map.html"), "utf8").includes('href="map.html" aria-current="page"'));
  // トップ以外は、ヘッダーから検索へ進める
  assert.ok(fs.readFileSync(path.join(dir, "station/mihon-b.html"), "utf8").includes('class="head-search" href="../search.html"'));
});

test("琵琶湖の形が入っていて、湖の位置が合っている", () => {
  const { lakes } = JSON.parse(fs.readFileSync(path.join(ROOT, "data/meta/coastline.json"), "utf8"));
  const xs = lakes[0].map((p) => p[0]), ys = lakes[0].map((p) => p[1]);
  assert.ok(Math.min(...xs) > 135.8 && Math.max(...xs) < 136.4 && Math.min(...ys) > 34.9 && Math.max(...ys) < 35.6);
});

test("勢力図：色の広がりの注記と切りかえがあり、トップの図も同じ設定で描く", () => {
  const { dir, html } = build();
  const map = fs.readFileSync(path.join(dir, "map.html"), "utf8"), { AURA } = globalThis.FactionRules;
  assert.ok(map.includes(AURA.note) && map.includes('id="map-aura" checked') && map.includes("aura.js"));
  assert.equal(AURA.note, "色の広がりは、収録されている城の位置と所属勢力をもとにしたイメージです。実際の領地や支配範囲を示すものではありません。");
  assert.ok(AURA.stops[0][1] > 0 && AURA.stops.at(-1)[0] === 1 && AURA.stops.at(-1)[1] === 0); // 外周で消える
  if (html.includes("map-thumb") && html.includes("aura-")) assert.ok(html.includes(AURA.note));
  const castle = (lat, faction) => ({ lat, lng: 135, holders: [{ faction, from: 1580, to: 1580 }] });
  const { svg } = factionPreview({ years: [1580], factions: [{ id: "a", color: "#aa0000" }], castles: [castle(34.5, "a"), castle(35, "")] });
  assert.equal(svg.match(/<radialGradient/g).length, 1); // 勢力が分からない城には、色の広がりを出さない
  assert.equal(svg.match(/r="4.2"/g).length, 2);
  assert.ok(svg.includes(`opacity="${AURA.opacity}"`));
});
