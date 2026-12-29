import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildSite } from "../scripts/lib/build.mjs";
import { cleanPath } from "../scripts/lib/cloudflare.mjs";
import { checkLinks } from "../scripts/lib/links.mjs";
import { ROOT, tmpFixture, write } from "./helpers.mjs";

function build(base) {
  const dir = tmpFixture(), out = path.join(dir, "dist");
  write(path.join(dir, "data"), "meta/site.json", { base_url: base });
  buildSite({ root: ROOT, dataDir: path.join(dir, "data"), outDir: out, cloudflare: true, quiet: true });
  return { out, read: (f) => fs.readFileSync(path.join(out, f), "utf8") };
}
const internal = (html) => [...html.matchAll(/\s(?:href|action)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u));

test("拡張子なしのパスに直す", () => {
  for (const [a, b] of [["../station/x.html", "../station/x"], ["facts.html#fact-a", "facts#fact-a"], ["search.html?q=a.html", "search?q=a.html"],
    ["index.html", "./"], ["../index.html", "../"], ["index.html#new", "./#new"], ["#top", "#top"], ["assets/css/site.css", "assets/css/site.css"]]) assert.equal(cleanPath(a), b);
});

test("独自ドメインでは、リンク・canonical・sitemap・データがすべて拡張子なしになる", () => {
  const B = "https://example.com/", { out, read } = build(B);
  const html = read("station/mihon-b.html");
  assert.ok(html.includes(`<link rel="canonical" href="${B}station/mihon-b">`));
  assert.ok(html.includes(`${B}assets/img/ogp.png`));
  assert.ok(!html.includes('"' + B + "lines.html") && html.includes(`"${B}lines"`));
  assert.ok(internal(html).every((u) => !/\.html/.test(u)));
  assert.ok(read("index.html").includes(`<link rel="canonical" href="${B}">`));
  assert.ok(!read("sitemap.xml").includes(".html") && read("sitemap.xml").includes(`<loc>${B}station/mihon-b</loc>`));
  for (const f of ["search-index", "map", "visit-targets", "facts"]) assert.ok(!/"(?:u|url)":"[^"]*\.html/.test(read(`data/${f}.json`)), f);
  assert.deepEqual(checkLinks(out).broken, []);
  assert.ok(read("privacy.html").includes("Cloudflare Pages"));
});

test("プレビュー中（base_url が GitHub Pages）は、canonical が実在する .html を指す", () => {
  const B = "https://example.github.io/s/", { read } = build(B);
  assert.ok(read("station/mihon-b.html").includes(`<link rel="canonical" href="${B}station/mihon-b.html">`));
  assert.ok(read("sitemap.xml").includes(`${B}station/mihon-b.html`));
  assert.ok(internal(read("station/mihon-b.html")).every((u) => !/\.html/.test(u)));
});

test("404 ページは深い階層でも崩れず、pages.dev は noindex になる", () => {
  const { read } = build("https://example.com/");
  const html = read("404.html");
  assert.ok(internal(html).every((u) => u.startsWith("/")), internal(html).join(" "));
  assert.ok(html.includes('data-root="/"'));
  const h = read("_headers");
  assert.ok(/:project\.pages\.dev\/\*\n\s+X-Robots-Tag: noindex/.test(h) && !h.includes("example.com"));
});
