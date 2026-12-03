#!/usr/bin/env node
// 国土数値情報「鉄道データ（N02）」の駅 GeoJSON から、駅の座標を取り込む（AI は使わない）。
// 歴史の項目には触れず、駅の lat / lng / coord_source だけを作成・更新する。
//
// 使い方:
//   node scripts/import-stations.mjs --file N02-23_Station.geojson --company 阪急電鉄 --line 宝塚線 \
//        --line-id hankyu-takarazuka [--id-prefix hankyu] [--dry-run]
//
// ・路線（data/railway_lines/<line-id>.json）の駅の並びは変えない。並びに無い駅は一覧に表示するだけ。
// ・駅の id は「<id-prefix>-<既存の駅の id の残り>」で照合し、無い駅は名前で照合する。
// ・国土数値情報の利用規約（出典表示）に従い、coord_source に出典を書き込む。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const file = opt("--file"), company = opt("--company"), lineName = opt("--line"), lineId = opt("--line-id");
const dry = args.includes("--dry-run");
if (!file || !company || !lineName || !lineId) {
  console.error("使い方は scripts/import-stations.mjs の先頭のコメントを見てください");
  process.exit(1);
}
const gj = JSON.parse(fs.readFileSync(file, "utf8"));
const prop = (f, ...keys) => { for (const k of keys) if (f.properties[k] != null) return f.properties[k]; return undefined; };
const centroid = (g) => {
  const pts = [];
  const walk = (c) => (typeof c[0] === "number" ? pts.push(c) : c.forEach(walk));
  walk(g.coordinates);
  const lng = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const lat = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
};
const found = new Map();
for (const f of gj.features) {
  const co = prop(f, "N02_004", "運営会社");
  const ln = prop(f, "N02_003", "路線名");
  const nm = prop(f, "N02_005", "駅名");
  if (co !== company || ln !== lineName || !nm) continue;
  if (!found.has(nm)) found.set(nm, []);
  found.get(nm).push(centroid(f.geometry));
}
if (!found.size) { console.error("該当する駅がありません。会社名・路線名の表記（例: 阪急電鉄 / 宝塚線）を確認してください"); process.exit(1); }
const year = (path.basename(file).match(/N02-(\d{2})/) || [])[1];
const credit = `国土数値情報（鉄道データ${year ? " 20" + year + "年度" : ""}）国土交通省 をもとに駅の中心を計算`;
const lineFile = path.join(root, "data/railway_lines", lineId + ".json");
const line = fs.existsSync(lineFile) ? JSON.parse(fs.readFileSync(lineFile, "utf8")) : null;
const stDir = path.join(root, "data/stations");
const existing = fs.readdirSync(stDir).map((n) => JSON.parse(fs.readFileSync(path.join(stDir, n), "utf8")));
let updated = 0;
for (const [nm, list] of found) {
  const c = { lat: list.reduce((a, p) => a + p.lat, 0) / list.length, lng: list.reduce((a, p) => a + p.lng, 0) / list.length };
  const st = existing.find((s) => s.name === nm && (s.lines || []).includes("line:" + lineId));
  if (!st) { console.log(`未登録の駅: ${nm}（${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}）… 路線データに追加してから再実行してください`); continue; }
  st.lat = Math.round(c.lat * 1e6) / 1e6; st.lng = Math.round(c.lng * 1e6) / 1e6; st.coord_source = credit;
  if (!dry) fs.writeFileSync(path.join(stDir, st.id + ".json"), JSON.stringify(st, null, 2) + "\n");
  updated++;
}
if (line) for (const s of line.stations) if (!existing.find((e) => "station:" + e.id === s && found.has(e.name))) console.log(`データに見つからない駅: ${s}`);
console.log(`${dry ? "（試行）" : ""}座標を更新した駅: ${updated}`);
