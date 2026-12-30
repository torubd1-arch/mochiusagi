import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { buildSite, normalize } from "../scripts/lib/build.mjs";
import { placeKnown, placeLevel } from "../scripts/lib/place.mjs";
import { checkLinks } from "../scripts/lib/links.mjs";
import { usedSources } from "../scripts/lib/pages.mjs";
import { esc, isPublicSource } from "../scripts/lib/html.mjs";
import { ROOT, FIXTURE, tmpFixture, edit } from "./helpers.mjs";

const out = () => fs.mkdtempSync(path.join(os.tmpdir(), "ensen-site-"));
const read = (dir, f) => fs.readFileSync(path.join(dir, f), "utf8");

test("公開版にはレビュー待ち・下書きを出さず、プレビューには出す", () => {
  const pub = out(), pre = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: pub, quiet: true });
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: pre, preview: true, quiet: true });
  assert.ok(!fs.existsSync(path.join(pub, "warlord/mihon-jiro.html")));
  assert.ok(!read(pub, "warlords.html").includes("見本次郎"));
  assert.ok(!read(pub, "data/search-index.json").includes("見本次郎"));
  assert.ok(fs.existsSync(path.join(pre, "warlord/mihon-jiro.html")));
  assert.ok(read(pre, "warlords.html").includes("レビュー待ち"));
  assert.ok(read(pre, "index.html").includes('name="robots" content="noindex"'));
});

test("すべてのページでサイト内リンクが切れていない", () => {
  for (const preview of [false, true]) {
    const dir = out();
    buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, preview, quiet: true });
    assert.deepEqual(checkLinks(dir).broken, []);
  }
});

test("本文の HTML は無害化される", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const html = read(dir, "facts.html");
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("駅ページに記事・年表・武将・城・合戦・史跡・意外な事実・関連駅・出典が出る", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const html = read(dir, "station/mihon-b.html");
  for (const id of ["history", "timeline", "warlords", "castles", "battles", "spots", "facts", "related", "sources"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(html.includes("見本太郎"));
  assert.ok(html.includes("伝承"));           // 伝承の表示
  assert.ok(html.includes("見本東"));          // 同じ武将（足跡）が関わる駅
  assert.ok(html.includes("同じ見本家の領地")); // 歴史的に関係の深い駅
  assert.ok(/駅から約\d+m/.test(html));       // 直線距離
  assert.ok(html.includes("見本市史（テスト用）"));
});

test("公的な資料へ直接進めるリンクが、ページの先頭・段落の下・出典・資料の一覧に出る", () => {
  const dir = out();
  const { model } = buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const used = usedSources(model);
  assert.ok(used.length > 0);
  const list = read(dir, "sources.html");
  for (const { s, pages } of used) {
    assert.ok(isPublicSource(s) && s.url);
    assert.ok(list.includes(`href="${esc(s.url)}"`), s.id);
    const html = read(dir, pages[0].url);
    assert.ok(html.includes('class="src-band"') && html.includes('class="src-btn"') && html.includes('id="sources"'), pages[0].url);
  }
  assert.ok(read(dir, "index.html").includes("sources.html"));
  // 百科事典は「公的な資料」として見せない
  assert.equal(isPublicSource({ kind: "百科事典", priority: "C" }), false);
  assert.ok(!list.includes("wikipedia.org"));
});

test("出典のない駅は「未調査」と表示し、歴史を作らない", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const html = read(dir, "station/mihon-c.html");
  assert.ok(html.includes("未調査"));
  assert.ok(!html.includes('id="castles"'));
});

test("武将ページ：足跡（経路は引かない）と能力値（ゲーム内の値と明記）", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const html = read(dir, "warlord/mihon-taro.html");
  assert.ok(html.includes("移動経路は、史料で確認できないため表示していません"));
  assert.ok(html.includes("史実上の評価ではありません"));
  const d = path.join(tmpFixture(), "data");
  for (const f of ["mihon-taro-test", "mihon-taro-test2"]) {
    edit(d, `game_parameters/${f}.json`, (o) => { o.permission_confirmed = false; o.status = "review"; });
  }
  const dir2 = out();
  buildSite({ root: ROOT, dataDir: d, outDir: dir2, preview: true, quiet: true });
  assert.ok(!read(dir2, "warlord/mihon-taro.html").includes("統率"));
});

test("能力値のレーダーチャート（複数作品を重ねる）と外部リンク", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const html = read(dir, "warlord/mihon-taro.html");
  assert.ok(html.includes('<figure class="radar">'));
  assert.equal((html.match(/<polygon points="[^"]*" fill=/g) || []).length, 2); // 2作品
  assert.ok(html.includes("radar-legend"));
  assert.ok(html.includes("https://example.invalid/search?q=" + encodeURIComponent("見本太郎 信長の野望 能力値")));
  assert.ok(html.includes("「見本太郎」を検索"));
  // 能力値がない武将でも外部リンクは出る
  const d = path.join(tmpFixture(), "data");
  edit(d, "game_parameters/mihon-taro-test.json", (o) => { o.permission_confirmed = false; o.status = "review"; });
  edit(d, "game_parameters/mihon-taro-test2.json", (o) => { o.permission_confirmed = false; o.status = "review"; });
  const dir2 = out();
  buildSite({ root: ROOT, dataDir: d, outDir: dir2, preview: true, quiet: true });
  const h2 = read(dir2, "warlord/mihon-taro.html");
  assert.ok(!h2.includes('<figure class="radar">'));
  assert.ok(h2.includes('id="game"'));
});

test("検索・地図のデータ", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: FIXTURE, outDir: dir, quiet: true });
  const idx = JSON.parse(read(dir, "data/search-index.json"));
  assert.ok(idx.some((x) => x.t === "station" && x.n === "見本中央駅" && x.b.includes(normalize("山城と寺の町"))));
  assert.ok(idx.some((x) => x.t === "fact"));
  assert.ok(idx.some((x) => x.t === "pref" && x.n === "兵庫県"));
  const map = JSON.parse(read(dir, "data/map.json"));
  assert.equal(map.castles[0].holders[0].faction, "mihon-ke");
  assert.equal(map.territories[0].certainty, "estimated");
  assert.ok(!fs.existsSync(path.join(dir, "visits.html")) && !read(dir, "index.html").includes("訪問"), "閲覧専用：訪問記録は置かない");
  assert.ok(fs.existsSync(path.join(dir, "sitemap.xml")));
});

test("ひらがな・カタカナ・全角を同じに扱う", () => {
  assert.equal(normalize("ナカヤマ　カンノン"), normalize("なかやまかんのん"));
  assert.equal(normalize("ＡＢＣ"), "abc");
});

test("公開データで全駅のページができ、未調査の駅に歴史が出ない", () => {
  const dir = out();
  const { pages, model } = buildSite({ root: ROOT, dataDir: path.join(ROOT, "data"), outDir: dir, quiet: true });
  const stations = model.list("stations");
  assert.ok(stations.length >= 19);
  for (const s of stations) assert.ok(pages.some((p) => p.path === `station/${s.id}.html`));
  assert.deepEqual(checkLinks(dir).broken, []);
  const line = read(dir, "line/hankyu-takarazuka.html");
  const order = ["大阪梅田", "十三", "池田", "川西能勢口", "中山観音", "宝塚"].map((n) => line.indexOf(">" + n + "<"));
  assert.deepEqual([...order].sort((a, b) => a - b), order); // 駅順どおり
});

test("approve：条件を満たさない項目は公開にならず元にもどる", () => {
  const d = path.join(tmpFixture(), "data");
  const before = fs.readFileSync(path.join(d, "historical_spots/mihon-hi.json"), "utf8");
  assert.throws(() => execFileSync("node", [path.join(ROOT, "scripts/approve.mjs"), "spot:mihon-hi", "--by", "テスト", "--data", d], { stdio: "pipe" }));
  assert.equal(fs.readFileSync(path.join(d, "historical_spots/mihon-hi.json"), "utf8"), before);
  execFileSync("node", [path.join(ROOT, "scripts/approve.mjs"), "warlord:mihon-jiro", "--by", "テスト", "--data", d], { stdio: "pipe" });
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, "warlords/mihon-jiro.json"), "utf8")).status, "published");
});

test("路線図：全駅が線につながり、支線は枝分かれする駅に結ばれる", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: path.join(ROOT, "data"), outDir: dir, quiet: true });
  const d = JSON.parse(read(dir, "data/route-map.json"));
  const used = new Set(d.lines.flatMap((l) => l.paths.flat()));
  assert.equal(used.size, d.stations.length);
  const dist = (a, b) => Math.hypot(d.stations[a].x - d.stations[b].x, d.stations[a].y - d.stations[b].y) / 9; // 約km
  for (const l of d.lines) for (const p of l.paths) for (let i = 1; i < p.length; i++) assert.ok(dist(p[i - 1], p[i]) < 12, `${l.n}: ${d.stations[p[i - 1]].n}〜${d.stations[p[i]].n} が離れすぎ（支線は branches に書く）`);
  const hanwa = d.lines.find((l) => l.id === "jr-hanwa");
  assert.deepEqual(hanwa.paths[1].map((i) => d.stations[i].n), ["東羽衣", "鳳"]);
  assert.ok(read(dir, "index.html").includes("route-map.html") && read(dir, "line/jr-kishin.html").includes("route-map.html?line=jr-kishin"));
});

test("路線図：地形・城は駅と同じ位置の計算で、位置のあいまいな城は出さない", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: path.join(ROOT, "data"), outDir: dir, quiet: true });
  const d = JSON.parse(read(dir, "data/route-map.json")), b = JSON.parse(read(dir, "data/route-map-base.json"));
  const km = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) / 9;
  const st = d.stations.find((s) => s.n === "大阪城公園"), castle = b.sites.find((s) => s.n === "大坂城" || s.n === "大阪城");
  assert.ok(castle && km(st, castle) < 1.5, "大坂城は大阪城公園駅のそば");
  // 琵琶湖（いちばん大きい湖）のすぐ外に、大津駅や近江八幡駅がある
  const rings = b.lakes.map((f) => { let x = 0, y = 0; const p = []; for (let i = 0; i < f.length; i += 2) p.push({ x: (x += f[i]), y: (y += f[i + 1]) }); return p; });
  const near = (n) => Math.min(...rings.flat().map((p) => km(p, d.stations.find((s) => s.n === n))));
  assert.ok(near("膳所") < 2 && near("奈良") > 20);
  assert.ok(b.rivers.length > 100 && b.bounds[0] < 0 && d.stations.every((s) => s.x < b.bounds[2] && s.y < b.bounds[3]));
  assert.equal(placeKnown({ notes: "座標は住所から求めた地区の代表点。" }), false);
  assert.equal(placeKnown({ notes: "座標は石碑の位置。" }), true);
  assert.ok(b.sites.every((s) => fs.existsSync(path.join(dir, s.u))), "城・史跡のリンク先がある");
  assert.ok(b.provinces.some((p) => p.n === "摂津"));
  const html = read(dir, "route-map.html");
  assert.equal(html.match(/<svg viewBox="-11/g).length, 5); // 凡例の印
  assert.ok(html.includes("今のもので、戦国時代とはちがう") && html.includes('value="co:阪急電鉄"') && read(dir, "about.html").includes("L03-b-2021"));
  for (const p of ["route-map.html", "about.html"]) assert.ok(read(dir, p).includes("和紙と山水の絵は、AI生成のイメージイラストです")); // 背景の説明
  assert.ok(read(dir, "index.html").includes("map-thumb is-washi"));
  assert.ok(!fs.existsSync(path.join(dir, "design")) && !fs.existsSync(path.join(dir, "assets/img/rail-B.png"))); // 見本は配らない
});

test("路線図：駅の史跡は、駅の記事で取り上げた場所だけ。位置があいまいな場所は図に出さず、名前だけ伝える", () => {
  const dir = out();
  buildSite({ root: ROOT, dataDir: path.join(ROOT, "data"), outDir: dir, quiet: true });
  const [d, b, x] = ["", "-base", "-spots"].map((n) => JSON.parse(read(dir, `data/route-map${n}.json`)));
  assert.equal(x.s.length, b.sites.length);
  const itami = d.stations.findIndex((s) => s.id === "hankyu-itami");
  const told = b.sites.filter((_, n) => x.s[n].st.some(([i, , t]) => i === itami && t));
  assert.ok(told.some((s) => s.n === "有岡城"));
  assert.ok(x.s.some((s) => s.st.some(([, , t]) => !t)), "近いだけの駅は、記事で取り上げた駅と分けてある");
  const names = new Set(b.sites.map((s) => s.u));
  for (const list of Object.values(x.hide)) for (const [, u, level] of list) assert.ok(!names.has(u) && /だいたいの位置|未確認/.test(level));
  for (const s of x.s) for (const [, u] of s.w) assert.ok(fs.existsSync(path.join(dir, u)));
  assert.deepEqual(["大阪", "京都", "神戸", "奈良", "和歌山", "大津", "姫路", "名古屋"].filter((n) => !d.cities.some((c) => c.n === n)), []);
  assert.equal(placeLevel({ notes: "位置は推定。" }), "unknown");
  assert.equal(placeLevel({ notes: "座標は町の代表点。" }), "approx");
  assert.equal(placeLevel({}), "plain");
  assert.ok(read(dir, "castle/arioka.html").includes("確認済み。座標は国土地理院の地名情報"));
});
