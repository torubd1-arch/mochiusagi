#!/usr/bin/env node
// データの形式・参照・出典・重複を確かめる。エラーがあれば終了コード 1。
// 合格しても「史実が確認できた」ことにはならない（人のレビューが必要）。
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadData } from "./lib/data.mjs";
import { validate } from "./lib/validate.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, "data");
const db = loadData(dataDir);
const { errors, warnings } = validate(db);
for (const w of warnings) console.log("注意: " + w);
for (const e of errors) console.log("エラー: " + e);
const count = Object.fromEntries(["stations", "railway_lines", "warlords", "castles", "battles", "historical_spots", "surprising_facts", "station_articles", "sources"].map((c) => [c, db[c].size]));
console.log(`\n件数: ${JSON.stringify(count)}`);
console.log(errors.length ? `エラー ${errors.length} 件・注意 ${warnings.length} 件` : `OK（エラー 0 件・注意 ${warnings.length} 件）`);
process.exit(errors.length ? 1 : 0);
