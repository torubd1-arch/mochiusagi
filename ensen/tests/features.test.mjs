import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSite } from "../scripts/lib/build.mjs";
import { loadData } from "../scripts/lib/data.mjs";
import { validate } from "../scripts/lib/validate.mjs";
import { ROOT, FIXTURE, tmpFixture, edit } from "./helpers.mjs";

const F = "features/mihon-tokushu.json";
const build = (dir, preview = false) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "ensen-feature-"));
  buildSite({ root: ROOT, dataDir: dir, outDir, preview, quiet: true });
  return (f) => (fs.existsSync(path.join(outDir, f)) ? fs.readFileSync(path.join(outDir, f), "utf8") : null);
};

test("特集：巡る場所・目次・出典が出て、トップ・駅・武将・城・史跡・検索・サイトマップからたどれる", () => {
  const read = build(FIXTURE);
  const html = read("feature/mihon-tokushu.html");
  for (const s of ["巡る場所", "目次", "見本の見出し", 'id="sources"', "../castle/mihon-jo.html", "../station/mihon-b.html", "直線距離で", "位置はおおよそ", "badge-tradition"]) assert.ok(html.includes(s), s);
  for (const f of ["index.html", "features.html", "station/mihon-b.html", "warlord/mihon-taro.html", "castle/mihon-jo.html", "spot/mihon-ji.html", "data/search-index.json", "sitemap.xml"]) assert.ok(read(f).includes("feature/mihon-tokushu.html"), f);
  assert.ok(!read("station/mihon-a.html").includes("mihon-tokushu"));
});

test("特集：レビュー待ちは公開版のどこにも出ない", () => {
  const dir = tmpFixture();
  edit(path.join(dir, "data"), F, (o) => { o.status = "review"; });
  const read = build(path.join(dir, "data"));
  assert.equal(read("feature/mihon-tokushu.html"), null);
  assert.equal(read("features.html"), null);
  for (const f of ["index.html", "station/mihon-b.html", "warlord/mihon-taro.html", "data/search-index.json", "sitemap.xml"]) assert.ok(!/features?(\.html|\/)/.test(read(f)), f);
  assert.ok(build(path.join(dir, "data"), true)("feature/mihon-tokushu.html"));
});

test("特集：出典なし・重複・未登録の場所・未公開の場所はエラーにする", () => {
  const errorsWith = (fn) => {
    const data = path.join(tmpFixture(), "data");
    edit(data, F, fn);
    return validate(loadData(data)).errors.join("\n");
  };
  assert.match(errorsWith((o) => { o.stops[0].sources = []; }), /出典のない段落/);
  assert.match(errorsWith((o) => { o.stops[1].ref = o.stops[0].ref; }), /2回/);
  assert.match(errorsWith((o) => { o.stops[0].ref = "castle:nai"; }), /登録済みの城か史跡/);
  assert.match(errorsWith((o) => { o.stops[0].ref = "spot:mihon-hi"; }), /まだ公開されていません/);
  assert.match(errorsWith((o) => { o.stops = []; }), /1つもありません/);
});
