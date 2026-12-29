#!/usr/bin/env node
// 調査・公開の進み具合を表示する（Claude Code の作業前の確認用。出力は短くしてある）
// 使い方:
//   node scripts/status.mjs                         … 全体の件数
//   node scripts/status.mjs --line hankyu-takarazuka … 路線の駅ごとの状態
//   node scripts/status.mjs --next 5 [--line ID]     … 次に調べる未調査の駅（路線の順）
//   node scripts/status.mjs --review                 … レビュー待ちの一覧
//   node scripts/status.mjs --unchecked              … 未確認の出典の一覧
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadData } from "./lib/data.mjs";
import { buildModel } from "./lib/model.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const db = loadData(path.join(root, "data"));
const preview = buildModel(db, { preview: true });
const pub = buildModel(db, { preview: false });

const stationState = (sref) => pub.stationResearched(sref) ? "公開済み" : preview.stationResearched(sref) ? "レビュー待ち/下書き" : "未調査";

if (args.includes("--review")) {
  for (const c of ["features", "station_articles", "warlords", "castles", "battles", "historical_spots", "historical_events", "surprising_facts", "relations", "territories", "factions"]) {
    for (const r of db[c].values()) if (r.status === "review" || r.status === "draft") console.log(`${r.status}\t${r.__file}`);
  }
} else if (args.includes("--unchecked")) {
  for (const s of db.sources.values()) if (!s.checked) console.log(`${s.id}\t${s.title}\t${s.url || ""}`);
} else if (opt("--next")) {
  const n = Number(opt("--next"));
  const lines = opt("--line") ? [db.railway_lines.get(opt("--line"))].filter(Boolean) : [...db.railway_lines.values()];
  const out = [];
  for (const l of lines) for (const s of l.stations) if (stationState(s) === "未調査" && !out.includes(s)) out.push(s);
  console.log(out.slice(0, n).map((s) => `${s}\t${db.stations.get(s.slice(8))?.name}`).join("\n") || "未調査の駅はありません");
} else if (opt("--line")) {
  const l = db.railway_lines.get(opt("--line"));
  if (!l) { console.error("路線がありません"); process.exit(1); }
  console.log(`${l.company} ${l.name}`);
  l.stations.forEach((s, i) => console.log(`${String(i + 1).padStart(2)} ${db.stations.get(s.slice(8))?.name}\t${stationState(s)}`));
} else {
  const cols = ["stations", "railway_lines", "station_articles", "warlords", "castles", "battles", "historical_spots", "historical_events", "surprising_facts", "factions", "territories", "relations", "game_parameters", "sources"];
  console.log("コレクション\t件数\tunresearched/draft/review/published");
  for (const c of cols) {
    const st = { unresearched: 0, draft: 0, review: 0, published: 0 };
    for (const r of db[c].values()) st[r.status] = (st[r.status] || 0) + 1;
    console.log(`${c}\t${db[c].size}\t${st.unresearched}/${st.draft}/${st.review}/${st.published}`);
  }
  const all = [...db.stations.values()].map((s) => stationState("station:" + s.id));
  console.log(`\n駅: 公開済み ${all.filter((x) => x === "公開済み").length} / レビュー待ち・下書き ${all.filter((x) => x !== "公開済み" && x !== "未調査").length} / 未調査 ${all.filter((x) => x === "未調査").length}`);
  console.log(`未確認の出典: ${[...db.sources.values()].filter((s) => !s.checked).length} 件`);
}
