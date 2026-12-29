#!/usr/bin/env node
// 歴史データの矛盾さがし。使い方: npm run check-history（見つかったら終了コード1）
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { loadData } from "./lib/data.mjs";
import { findInconsistencies } from "./lib/consistency.mjs";
// 確認して問題なしと分かったものは research/known-inconsistencies.json に理由つきで書く
const known = JSON.parse(fs.readFileSync(new URL("../research/known-inconsistencies.json", import.meta.url), "utf8"));
const all = findInconsistencies(loadData(fileURLToPath(new URL("../data", import.meta.url))));
const r = all.filter((m) => !known[m]);
for (const m of r) console.log("要確認: " + m);
console.log(`要確認 ${r.length} 件（確認済み ${all.length - r.length} 件）`);
process.exitCode = r.length ? 1 : 0;
