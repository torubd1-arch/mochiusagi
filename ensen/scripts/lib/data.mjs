// データの読み込み。data/<collection>/<id>.json を1件1ファイルで管理する。
import fs from "node:fs";
import path from "node:path";

export const COLLECTIONS = [
  "stations", "railway_lines", "warlords", "castles", "battles", "historical_spots",
  "historical_events", "factions", "territories", "surprising_facts", "station_articles",
  "game_parameters", "relations", "sources", "images", "features",
];

// 参照の書き方 "warlord:araki-murashige" の型名 → コレクション名
export const REF_TYPES = {
  station: "stations",
  line: "railway_lines",
  warlord: "warlords",
  castle: "castles",
  battle: "battles",
  spot: "historical_spots",
  event: "historical_events",
  faction: "factions",
  territory: "territories",
  fact: "surprising_facts",
  article: "station_articles",
  game: "game_parameters",
  source: "sources",
  image: "images",
  feature: "features",
  relation: "relations", // 承認（approve relation:<id>）に使う
};
export const COLLECTION_TO_TYPE = Object.fromEntries(Object.entries(REF_TYPES).map(([k, v]) => [v, k]));

export function parseRef(ref) {
  if (typeof ref !== "string") return null;
  const m = /^([a-z_]+):([a-z0-9][a-z0-9-]*)$/.exec(ref);
  if (!m || !REF_TYPES[m[1]]) return null;
  return { type: m[1], id: m[2], collection: REF_TYPES[m[1]] };
}

function readJson(file) {
  const text = fs.readFileSync(file, "utf8");
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${file}: JSON の書き方が正しくありません (${e.message})`);
  }
}

// dataDir を読み込み { stations: Map, ... , meta: {...}, files: {ref: path} } を返す
export function loadData(dataDir) {
  const db = { dir: dataDir, files: {}, loadErrors: [] };
  for (const c of COLLECTIONS) {
    db[c] = new Map();
    const dir = path.join(dataDir, c);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).sort()) {
      if (!name.endsWith(".json")) continue;
      const file = path.join(dir, name);
      let rec;
      try {
        rec = readJson(file);
      } catch (e) {
        db.loadErrors.push(e.message);
        continue;
      }
      rec.__file = path.relative(dataDir, file);
      rec.__collection = c;
      const id = rec.id;
      if (db[c].has(id)) db.loadErrors.push(`${rec.__file}: id "${id}" が重複しています`);
      db[c].set(id, rec);
    }
  }
  const metaDir = path.join(dataDir, "meta");
  db.meta = {};
  if (fs.existsSync(metaDir)) {
    for (const name of fs.readdirSync(metaDir)) {
      if (name.endsWith(".json")) db.meta[name.replace(/\.json$/, "")] = readJson(path.join(metaDir, name));
    }
  }
  return db;
}

export function getByRef(db, ref) {
  const r = parseRef(ref);
  if (!r) return null;
  return db[r.collection].get(r.id) || null;
}

export function refOf(rec) {
  return COLLECTION_TO_TYPE[rec.__collection] + ":" + rec.id;
}
