#!/usr/bin/env node
// 新しいデータのひな形を作る（status: draft）。
// 使い方: node scripts/new.mjs <種類> <id> <名前>
//   種類: feature warlord castle battle spot event fact faction territory article source relation game image
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REF_TYPES } from "./lib/data.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [type, id, name] = process.argv.slice(2);
const today = new Date().toISOString().slice(0, 10);
const T = {
  warlord: { name, kana: "", aliases: [], born: "", died: "", birthplace: "", factions: [], lords: [], titles: [], residences: [], career: [], personality: [], achievements: [], footsteps: [], sources: [] },
  castle: { name, kana: "", aliases: [], address: "", lat: 0, lng: 0, castle_type: "不明", built: "", builder: "", abandoned: "", lords: [], role: [], current_state: "", remains: "", remains_exist: "不明", sources: [] },
  battle: { name, kana: "", aliases: [], start: "", end: "", place: "", sides: [], background: [], course: [], result: [], aftermath: [], sources: [] },
  spot: { name, kana: "", kind: "その他", address: "", lat: 0, lng: 0, background: [], visible_now: "", sources: [] },
  event: { year: 0, date_text: "", title: name, description: "", certainty: "fact", refs: [], sources: [] },
  fact: { title: name, body: "", refs: [], certainty: "fact", sources: [] },
  faction: { name, kana: "", color: "#888888", leaders: [], description: "", sources: [] },
  territory: { faction: "", year: 0, certainty: "estimated", geometry: { type: "Polygon", coordinates: [] }, label: name || "", sources: [] },
  feature: { title: name, lead: "", intro: [], stops: [], body: [] },
  article: { station: "", catchcopy: "", body: [] },
  source: { title: name, author: "", publisher: "", url: "", kind: "その他", priority: "C", accessed: today, checked: false },
  relation: { edges: [] },
  game: { warlord: "", game_title: "", version: "", values: {}, source_title: "", source_url: "", permission_confirmed: false, permission_note: "" },
  image: { file: "", caption: name || "", rights_holder: "", license: "", source_url: "", ai_generated: false },
};
if (!T[type] || !id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error("使い方: node scripts/new.mjs <種類> <id（半角英小文字・数字・ハイフン）> <名前>\n種類: " + Object.keys(T).join(" "));
  process.exit(1);
}
const dir = path.join(root, "data", REF_TYPES[type]);
const file = path.join(dir, id + ".json");
if (fs.existsSync(file)) { console.error("すでにあります: " + path.relative(root, file)); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const status = type === "source" ? "published" : "draft";
fs.writeFileSync(file, JSON.stringify({ id, status, updated: today, ...T[type] }, null, 2) + "\n");
console.log("作りました: " + path.relative(root, file));
