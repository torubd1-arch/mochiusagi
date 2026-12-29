import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildSite } from "../scripts/lib/build.mjs";
import { configErrors } from "../scripts/lib/seo.mjs";
import { eraMismatches, findInconsistencies } from "../scripts/lib/consistency.mjs";
import { judge } from "../scripts/check-sites.mjs";
import { ROOT, tmpFixture, write } from "./helpers.mjs";

const BASE = "https://example.com/s/";
function build(site, preview = false) {
  const dir = tmpFixture(), out = path.join(dir, "out");
  write(path.join(dir, "data"), "meta/site.json", { base_url: BASE, ...site });
  buildSite({ root: ROOT, dataDir: path.join(dir, "data"), outDir: out, preview, quiet: true });
  return (f) => fs.readFileSync(path.join(out, f), "utf8");
}

test("canonical・OGP・パンくずの構造化データが全ページで正しい", () => {
  const read = build({});
  const html = read("station/mihon-b.html");
  assert.ok(html.includes(`<link rel="canonical" href="${BASE}station/mihon-b.html">`));
  assert.ok(html.includes(`content="${BASE}assets/img/ogp.png"`));
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(ld["@type"], "BreadcrumbList");
  assert.equal(ld.itemListElement[0].item, BASE);
  assert.equal(ld.itemListElement[1].item, BASE + "lines.html");
  assert.equal(ld.itemListElement.at(-1).item, BASE + "station/mihon-b.html");
  assert.ok(read("index.html").includes(`<link rel="canonical" href="${BASE}">`));
});

test("未調査の駅・検索・訪問記録は noindex で、sitemap に入らない", () => {
  const read = build({}), map = read("sitemap.xml");
  for (const p of ["station/mihon-c.html", "search.html", "visits.html"]) {
    assert.ok(read(p).includes('content="noindex,follow"'), p);
    assert.ok(!map.includes(p), p);
  }
  assert.ok(map.includes(`${BASE}station/mihon-b.html`));
  assert.ok(!read("station/mihon-b.html").includes("noindex"));
  assert.ok(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(map));
  assert.ok(read("robots.txt").includes(`Sitemap: ${BASE}sitemap.xml`));
});

test("外部サービスは、設定が空なら何も出ず、入れると出る。プレビューでは計測しない", () => {
  const off = build({});
  for (const p of ["index.html", "station/mihon-b.html", "privacy.html"]) assert.ok(!/googletagmanager|google-site-verification|誤りを知らせる|お問い合わせ/.test(off(p)), p);
  const cfg = { ga4_id: "G-TEST123", search_console_verification: "abc_DEF-1", contact_form_url: "https://forms.example/c", report_form_url: "https://forms.example/r?t={title}&u={url}" };
  const on = build(cfg);
  assert.ok(on("station/mihon-b.html").includes("gtag/js?id=G-TEST123"));
  assert.ok(on("index.html").includes('name="google-site-verification" content="abc_DEF-1"'));
  assert.ok(on("station/mihon-b.html").includes(encodeURIComponent(BASE + "station/mihon-b.html")));
  assert.ok(on("privacy.html").includes("Google アナリティクス"));
  assert.ok(!build(cfg, true)("index.html").includes("googletagmanager"));
});

test("設定の書きまちがいを見つける", () => {
  assert.equal(configErrors({ base_url: BASE, ga4_id: "", contact_form_url: "" }).length, 0);
  assert.equal(configErrors({ base_url: "https://example.com", ga4_id: "UA-1", contact_form_url: "javascript:1", search_console_verification: '<meta "' }).length, 4);
});

test("和暦と西暦のずれ・没後の出来事を見つける", () => {
  assert.deepEqual(eraMismatches("天正10年（1582）と元和元年（1615年）、慶長5年（1600）"), []);
  assert.equal(eraMismatches("天正10年（1583）と永禄20年（1577）").length, 2);
  const db = { warlords: new Map([["a", { id: "a", name: "甲", born: "1530年", died: "天正10年（1582）" }]]),
    historical_events: new Map([["x", { id: "x", year: 1590, refs: ["warlord:a"] }], ["y", { id: "y", year: 1570, refs: ["warlord:a"] }]]) };
  assert.equal(findInconsistencies(db).length, 1);
});

test("出典の点検：混雑（408・503）はリンク切れと区別する", () => {
  const u = "https://example.com/a", r = { finalUrl: u, body: "あ", title: "" };
  assert.equal(judge(u, { ...r, status: 408 }).state, "混雑");
  assert.equal(judge(u, { ...r, status: 404 }).state, "異常");
});
