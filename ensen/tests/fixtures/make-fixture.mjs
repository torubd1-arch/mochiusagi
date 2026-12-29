// テスト用の見本データ（架空）を tests/fixtures/data に作る。
// ここの武将・城・合戦・寺社はすべて架空で、史実ではない。公開用の data/ には絶対に入れないこと。
// 使い方: node tests/fixtures/make-fixture.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "data");
fs.rmSync(out, { recursive: true, force: true });
const put = (c, rec) => {
  fs.mkdirSync(path.join(out, c), { recursive: true });
  fs.writeFileSync(path.join(out, c, rec.id + ".json"), JSON.stringify(rec, null, 2) + "\n");
};
const D = "2026-12-01";
fs.mkdirSync(path.join(out, "meta"), { recursive: true });
fs.writeFileSync(path.join(out, "meta/prefectures.json"), JSON.stringify([{ id: "hyogo", name: "兵庫県", old_provinces: ["摂津国"] }, { id: "osaka", name: "大阪府" }]));
fs.writeFileSync(path.join(out, "meta/site.json"), JSON.stringify({ base_url: "https://example.invalid/" }));
fs.writeFileSync(path.join(out, "meta/map_years.json"), JSON.stringify([1560, 1580]));
fs.writeFileSync(path.join(out, "meta/game_links.json"), JSON.stringify({ heading: "ゲームでの評価（テスト）", links: [{ title: "「{name}」を検索", url: "https://example.invalid/search?q={q}" }] }));

const st = (id, name, lat, lng, pref, extra = {}) => put("stations", { id, status: "unresearched", updated: D, name, kana: name, lines: ["line:mihon"], prefecture: pref, municipality: "見本市", lat, lng, coord_source: "テスト用の架空の座標", old_province: "摂津国", ...extra });
st("mihon-a", "見本東", 34.80, 135.40, "大阪府");
st("mihon-b", "見本中央", 34.81, 135.38, "兵庫県", { featured: true });
st("mihon-c", "見本西", 34.815, 135.36, "兵庫県");
put("railway_lines", { id: "mihon", status: "published", updated: D, name: "見本線", company: "見本電鉄", company_id: "mihon", color: "#335577", prefectures: ["大阪府", "兵庫県"], stations: ["station:mihon-a", "station:mihon-b", "station:mihon-c"], data_source: "テスト用" });

put("sources", { id: "src-a", status: "published", title: "見本市史（テスト用）", publisher: "見本市", url: "https://example.invalid/shishi", kind: "自治体史", priority: "A", accessed: D, checked: true });
put("sources", { id: "src-c", status: "published", title: "見本ブログ（テスト用）", kind: "ブログ", priority: "C", url: "https://example.invalid/blog", accessed: D, checked: false });

put("factions", { id: "mihon-ke", status: "published", updated: D, name: "見本家", kana: "みほんけ", color: "#9b2226", description: "テスト用の架空の勢力", sources: [{ source: "src-a" }] });
put("warlords", { id: "mihon-taro", status: "published", updated: D, name: "見本太郎", kana: "みほんたろう", aliases: ["見本の殿"], born: "1530年", died: "1590年", factions: ["faction:mihon-ke"], lords: ["見本大殿"], residences: ["castle:mihon-jo"],
  career: [{ p: "{{castle:mihon-jo}}を拠点にした架空の武将（テスト用）。", sources: [{ source: "src-a", locator: "p.1" }] }, { p: "伝承では茶を好んだという。", certainty: "tradition", sources: [{ source: "src-a", locator: "p.2" }] }],
  footsteps: [
    { year: 1530, date_text: "1530年", kind: "birth", place: "見本村", lat: 34.79, lng: 135.41, stations: ["station:mihon-a"], sources: [{ source: "src-a" }] },
    { year: 1560, date_text: "1560年", kind: "castle", place: "見本城", ref: "castle:mihon-jo", lat: 34.812, lng: 135.382, stations: ["station:mihon-b"], sources: [{ source: "src-a" }] },
  ], sources: [{ source: "src-a" }] });
put("warlords", { id: "mihon-jiro", status: "review", updated: D, name: "見本次郎", kana: "みほんじろう", career: [{ p: "レビュー待ちの架空の武将。", sources: [{ source: "src-a" }] }], sources: [{ source: "src-a" }] });
put("castles", { id: "mihon-jo", status: "published", updated: D, name: "見本城", kana: "みほんじょう", address: "兵庫県見本市城山", lat: 34.812, lng: 135.382, castle_type: "山城", built: "1500年ごろ", abandoned: "1580年",
  lords: [{ warlord: "warlord:mihon-taro", faction: "faction:mihon-ke", from: 1555, to: 1580, period: "1555〜1580年", sources: [{ source: "src-a" }] }],
  role: [{ p: "見本線沿いを見下ろす架空の山城。", sources: [{ source: "src-a" }] }], current_state: "公園", remains: "土塁", remains_exist: "一部あり", sources: [{ source: "src-a" }] });
put("battles", { id: "mihon-kassen", status: "published", updated: D, name: "見本合戦", kana: "みほんかっせん", start: "1578年", end: "1579年", place: "見本城", sides: [{ name: "見本家", commanders: ["warlord:mihon-taro"] }, { name: "架空軍", commanders: ["架空大将"] }],
  background: [{ p: "テスト用の架空の合戦。", sources: [{ source: "src-a" }] }], result: [{ p: "諸説ある。", certainty: "theory", sources: [{ source: "src-a" }] }], sources: [{ source: "src-a" }] });
put("historical_spots", { id: "mihon-ji", status: "published", updated: D, name: "見本寺", kana: "みほんじ", kind: "寺院", address: "兵庫県見本市寺町", lat: 34.809, lng: 135.379, background: [{ p: "{{battle:mihon-kassen}}で焼けたとされる架空の寺。", certainty: "tradition", sources: [{ source: "src-a" }] }], visible_now: "本堂", sources: [{ source: "src-a" }] });
put("historical_spots", { id: "mihon-hi", status: "draft", updated: D, name: "見本碑", kana: "みほんひ", kind: "石碑", address: "大阪府見本市", lat: 34.80, lng: 135.401, sources: [] });
put("historical_events", { id: "ev-1578", status: "published", updated: D, year: 1578, date_text: "1578年", title: "見本合戦がはじまる", description: "{{castle:mihon-jo}}で戦いがあった（架空）。", certainty: "fact", refs: ["battle:mihon-kassen", "castle:mihon-jo"], sources: [{ source: "src-a" }] });
put("surprising_facts", { id: "mihon-fact", status: "published", updated: D, title: "見本寺は戦国時代に一度焼けていた（架空）", body: "{{spot:mihon-ji}}は{{battle:mihon-kassen}}で焼けたと伝わる。<script>alert(1)</script>", refs: ["spot:mihon-ji", "station:mihon-b"], certainty: "tradition", sources: [{ source: "src-a", locator: "p.5" }] });
put("features", { id: "mihon-tokushu", status: "published", updated: D, published_on: D, title: "見本太郎を巡る（架空）", lead: "見本線で巡る架空の特集。", subject: "warlord:mihon-taro",
  intro: [{ p: "架空の特集の導入。", sources: [{ source: "src-a" }] }],
  stops: [{ ref: "castle:mihon-jo", station: "station:mihon-b", note: "架空の城。", sources: [{ source: "src-a" }] }, { ref: "spot:mihon-ji", station: "station:mihon-b", approx: true, certainty: "tradition", note: "架空の寺。", sources: [{ source: "src-a" }] }],
  body: [{ h: "見本の見出し", p: "架空の本文。", sources: [{ source: "src-a" }] }] });
put("station_articles", { id: "mihon-b", status: "published", updated: D, station: "station:mihon-b", catchcopy: "山城と寺の町（架空）", reviewed_by: "テスト", reviewed_on: D,
  body: [{ h: "見本城の時代", p: "{{warlord:mihon-taro}}が{{castle:mihon-jo}}に入った（架空）。", sources: [{ source: "src-a", locator: "p.10" }] }, { p: "寺は焼けたと伝わる。", certainty: "tradition", sources: [{ source: "src-a" }] }] });
put("territories", { id: "mihon-ke-1560", status: "published", updated: D, faction: "faction:mihon-ke", year: 1560, certainty: "estimated", label: "テスト用の推定範囲", geometry: { type: "Polygon", coordinates: [[[135.37, 34.80], [135.39, 34.80], [135.39, 34.82], [135.37, 34.82], [135.37, 34.80]]] }, sources: [{ source: "src-a" }] });
put("game_parameters", { id: "mihon-taro-test2", status: "published", updated: D, warlord: "warlord:mihon-taro", game_title: "見本ゲーム2（架空）", version: "テスト版", values: { 統率: 60, 武勇: 75, 知略: 70, 政治: 85 }, source_title: "テスト", permission_confirmed: true, permission_note: "テスト用の架空データ" });
put("game_parameters", { id: "mihon-taro-test", status: "published", updated: D, warlord: "warlord:mihon-taro", game_title: "見本ゲーム（架空）", version: "テスト版", values: { 統率: 70, 武勇: 65, 知略: 80, 政治: 75 }, source_title: "テスト", permission_confirmed: true, permission_note: "テスト用の架空データ" });
put("relations", { id: "mihon", status: "published", updated: D, edges: [
  { from: "station:mihon-b", to: "castle:mihon-jo", type: "nearby" },
  { from: "station:mihon-b", to: "spot:mihon-ji", type: "nearby" },
  { from: "station:mihon-a", to: "spot:mihon-hi", type: "nearby" },
  { from: "warlord:mihon-taro", to: "castle:mihon-jo", type: "resided", sources: [{ source: "src-a" }] },
  { from: "warlord:mihon-taro", to: "battle:mihon-kassen", type: "fought", note: "見本家の大将", sources: [{ source: "src-a" }] },
  { from: "spot:mihon-ji", to: "battle:mihon-kassen", type: "burned", certainty: "tradition", sources: [{ source: "src-a" }] },
  { from: "battle:mihon-kassen", to: "castle:mihon-jo", type: "besieged", sources: [{ source: "src-a" }] },
  { from: "station:mihon-b", to: "station:mihon-c", type: "historical_link", note: "同じ見本家の領地（架空）", sources: [{ source: "src-a" }] },
] });
console.log("見本データを作りました: " + out);
