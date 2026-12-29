import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./helpers.mjs";

// 公開リポジトリに事業計画を書かないための見張り（docs/DEVELOPMENT.md）
const NG = /マネタイズ|収益|アフィリエイト|AdSense|アドセンス|KPI|売上|法人向け|有料販売|広告掲載/;

test("公開する文書に、事業計画の内容が入っていない", () => {
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(md|txt)$/.test(f)) files.push(f); } };
  walk("docs"); walk("research");
  for (const f of ["README.md", "CLAUDE.md", "PROGRESS.md", ...files]) {
    const hit = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").findIndex((l) => NG.test(l));
    assert.equal(hit, -1, `${f} の ${hit + 1} 行目`);
  }
});
