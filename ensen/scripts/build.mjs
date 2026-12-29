#!/usr/bin/env node
// 使い方: node scripts/build.mjs            … 公開用（status: published だけ）を site/ に作る
//         node scripts/build.mjs --preview  … レビュー用（review・draft も表示）を .preview/ に作る
//         node scripts/build.mjs --cloudflare … Cloudflare Pages 用（公開の内容・拡張子なしのリンク）を dist/ に作る
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "./lib/build.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const preview = process.argv.includes("--preview");
const cloudflare = process.argv.includes("--cloudflare");
if (preview && cloudflare) {
  console.error("--preview と --cloudflare は一緒に使えません（レビュー待ちの記事を公開しないため）");
  process.exit(1);
}
try {
  buildSite({ root, dataDir: path.join(root, "data"), outDir: path.join(root, cloudflare ? "dist" : preview ? ".preview" : "site"), preview, cloudflare });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
