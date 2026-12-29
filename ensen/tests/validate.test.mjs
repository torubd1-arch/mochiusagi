import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadData } from "../scripts/lib/data.mjs";
import { validate } from "../scripts/lib/validate.mjs";
import { ROOT, FIXTURE, tmpFixture, edit, write } from "./helpers.mjs";

const run = (dir) => validate(loadData(dir));
const has = (errors, re) => errors.some((e) => re.test(e));

test("公開データ（data/）は検証に合格する", () => {
  const { errors } = run(path.join(ROOT, "data"));
  assert.deepEqual(errors, []);
});

test("見本データは検証に合格する", () => {
  assert.deepEqual(run(FIXTURE).errors, []);
});

test("公開する段落に出典がないとエラー", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "station_articles/mihon-b.json", (o) => { o.body.push({ p: "出典のない文" }); });
  assert.ok(has(run(d).errors, /出典のない段落/));
});

test("未確認の出典を使った項目は公開できない", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "warlords/mihon-taro.json", (o) => { o.career[0].sources = [{ source: "src-c" }]; });
  assert.ok(has(run(d).errors, /確認済み.*公開できません/));
});

test("レビュー待ちなら未確認の出典は注意だけ", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "warlords/mihon-jiro.json", (o) => { o.career[0].sources = [{ source: "src-c" }]; });
  const r = run(d);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => /未確認/.test(w)));
});

test("存在しない出典・参照はエラー", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "castles/mihon-jo.json", (o) => { o.sources = [{ source: "nai" }]; o.role[0].p = "{{warlord:nai-busho}}の城"; });
  const e = run(d).errors;
  assert.ok(has(e, /出典 "nai"/));
  assert.ok(has(e, /\{\{warlord:nai-busho\}\}/));
});

test("近いだけの関係（nearby）は駅とのあいだにしか使えない", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "relations/mihon.json", (o) => { o.edges.push({ from: "warlord:mihon-taro", to: "spot:mihon-ji", type: "nearby" }); });
  assert.ok(has(run(d).errors, /nearby は駅/));
});

test("歴史上の関係には出典が必要", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "relations/mihon.json", (o) => { o.edges.push({ from: "spot:mihon-ji", to: "battle:mihon-kassen", type: "damaged" }); });
  assert.ok(has(run(d).errors, /出典が必要/));
});

test("同じ武将を別 id で登録すると重複エラー", () => {
  const d = path.join(tmpFixture(), "data");
  write(d, "warlords/mihon-taro2.json", { id: "mihon-taro2", status: "draft", name: "見本の殿", kana: "みほんのとの", sources: [] });
  assert.ok(has(run(d).errors, /重複/));
});

test("サンプルデータを data/ に入れるとエラー", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "castles/mihon-jo.json", (o) => { o.sample = true; });
  assert.ok(has(run(d).errors, /サンプルデータ/));
});

test("利用許諾が確認できない能力値は公開できない", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "game_parameters/mihon-taro-test.json", (o) => { o.permission_confirmed = false; });
  assert.ok(has(run(d).errors, /利用許諾/));
});

test("外部リンクは https の URL とタイトルが必要", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "warlords/mihon-taro.json", (o) => { o.external_links = [{ title: "攻略", url: "http://example.invalid/" }, { url: "https://example.invalid/" }]; });
  const e = run(d).errors;
  assert.ok(has(e, /https:\/\/ で始めて/));
  assert.ok(has(e, /title が必要/));
});

test("AI 画像は説明に明記が必要", () => {
  const d = path.join(tmpFixture(), "data");
  write(d, "images/fukugen.json", { id: "fukugen", status: "draft", file: "x.png", caption: "城の様子", rights_holder: "自作", license: "CC0", ai_generated: true });
  assert.ok(has(run(d).errors, /AI で作った画像/));
});

test("id とファイル名の不一致・路線と駅の不整合を見つける", () => {
  const d = path.join(tmpFixture(), "data");
  edit(d, "stations/mihon-c.json", (o) => { o.id = "mihon-x"; });
  edit(d, "railway_lines/mihon.json", (o) => { o.stations.push("station:mihon-a"); });
  const e = run(d).errors;
  assert.ok(has(e, /ファイル名/));
  assert.ok(has(e, /2回出てきます/));
});

test("公開が終わった出典は、url を残すとエラーになる", () => {
  const dir = tmpFixture(), d = path.join(dir, "data");
  const f = fs.readdirSync(path.join(d, "sources")).find((x) => JSON.parse(fs.readFileSync(path.join(d, "sources", x), "utf8")).url);
  edit(d, "sources/" + f, (s) => { s.closed_on = "2026-12-29"; });
  assert.ok(validate(loadData(d)).errors.some((e) => e.includes("closed_url")));
  edit(d, "sources/" + f, (s) => { s.closed_url = s.url; delete s.url; });
  assert.ok(!validate(loadData(d)).errors.some((e) => e.includes("closed_url")));
});
