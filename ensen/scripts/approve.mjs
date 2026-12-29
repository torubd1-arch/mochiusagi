#!/usr/bin/env node
// 人がレビューした項目を公開（status: published）にする。
// 使い方: node scripts/approve.mjs <参照> [<参照>...] --by レビューした人の名前
//   例:   node scripts/approve.mjs article:nakayama-kannon warlord:araki-murashige --by 山田
// ※ Claude Code は、利用者が「承認する」と明示したときだけこれを実行すること。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadData, getByRef } from "./lib/data.mjs";
import { validate } from "./lib/validate.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const byIdx = args.indexOf("--by");
const by = byIdx >= 0 ? args[byIdx + 1] : null;
const dataIdx = args.indexOf("--data");
const refs = args.filter((a, i) => !a.startsWith("--") && i !== byIdx + 1 && (dataIdx < 0 || i !== dataIdx + 1));
if (!refs.length || !by) {
  console.error("使い方: node scripts/approve.mjs <参照...> --by レビューした人");
  process.exit(1);
}
const dataDir = dataIdx >= 0 ? path.resolve(args[dataIdx + 1]) : path.join(root, "data");
const today = new Date().toISOString().slice(0, 10);
const db = loadData(dataDir);
const backups = [];
for (const ref of refs) {
  const rec = getByRef(db, ref);
  if (!rec) { console.error(`見つかりません: ${ref}`); process.exit(1); }
  const file = path.join(dataDir, rec.__file);
  const raw = fs.readFileSync(file, "utf8");
  backups.push([file, raw]);
  const obj = JSON.parse(raw);
  obj.status = "published";
  obj.updated = today;
  if (rec.__collection === "features" && !obj.published_on) obj.published_on = today;
  if (["station_articles", "features"].includes(rec.__collection)) { obj.reviewed_by = by; obj.reviewed_on = today; }
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + "\n");
}
const { errors } = validate(loadData(dataDir));
if (errors.length) {
  for (const [f, raw] of backups) fs.writeFileSync(f, raw);
  console.error("公開の条件を満たしていないため、元にもどしました:\n" + errors.join("\n"));
  process.exit(1);
}
console.log(`公開にしました: ${refs.join(", ")}（レビュー: ${by}）。npm run build で公開用ページに反映されます。`);
