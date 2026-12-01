#!/usr/bin/env node
// 出力したサイトの中のリンク切れを調べる（外部リンクは調べない）。
// 使い方: node scripts/check-links.mjs [site フォルダ]
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkLinks } from "./lib/links.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.resolve(process.argv[2] || path.join(root, "site"));
const { broken, pages } = checkLinks(dir);
for (const b of broken) console.log(`リンク切れ: ${b.from} → ${b.href}`);
console.log(`${pages} ページを確認、リンク切れ ${broken.length} 件`);
process.exit(broken.length ? 1 : 0);
