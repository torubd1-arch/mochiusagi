#!/usr/bin/env node
// 使い方: node scripts/build.mjs            … 公開用（status: published だけ）を site/ に作る
//         node scripts/build.mjs --preview  … レビュー用（review・draft も表示）を .preview/ に作る
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "./lib/build.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const preview = process.argv.includes("--preview");
try {
  buildSite({ root, dataDir: path.join(root, "data"), outDir: path.join(root, preview ? ".preview" : "site"), preview });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
