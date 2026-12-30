// 公開範囲の決定と、データ間の関係の計算（ページ生成から使う）
import { parseRef, getByRef, refOf } from "./data.mjs";
import { RELATION_TYPES } from "./schema.mjs";

const HISTORY = new Set(["warlords", "castles", "battles", "historical_spots", "historical_events", "factions",
  "territories", "surprising_facts", "station_articles", "game_parameters", "relations", "images", "features"]);

export function distanceKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function buildModel(db, { preview = false } = {}) {
  const m = { db, preview };

  m.isVisible = (rec) => {
    if (!rec) return false;
    if (!HISTORY.has(rec.__collection)) return true; // 駅・路線・出典は常に表示できる
    if (preview) return rec.status !== "unresearched";
    return rec.status === "published";
  };
  m.get = (ref) => {
    const rec = getByRef(db, ref);
    return m.isVisible(rec) ? rec : null;
  };
  m.list = (collection) => [...db[collection].values()].filter(m.isVisible);

  // 表示できる関係（関係ファイル・両端が表示できるもの）
  m.edges = [];
  for (const rel of db.relations.values()) {
    if (!m.isVisible(rel)) continue;
    for (const e of rel.edges || []) {
      if (m.get(e.from) && m.get(e.to)) m.edges.push({ ...e, __rel: rel.id });
    }
  }
  const byRef = new Map();
  const push = (k, v) => { if (!byRef.has(k)) byRef.set(k, []); byRef.get(k).push(v); };
  for (const e of m.edges) {
    push(e.from, { edge: e, other: e.to, dir: "out" });
    push(e.to, { edge: e, other: e.from, dir: "in" });
  }
  m.edgesOf = (ref) => byRef.get(ref) || [];
  m.relLabel = (e) => RELATION_TYPES[e.type] || "関係";

  const typeOf = (ref) => (parseRef(ref) || {}).type;
  const PLACE = new Set(["castle", "spot"]);

  // ある項目に直接つながる駅（関係の種類つき）
  m.stationsDirect = (ref) => m.edgesOf(ref).filter((x) => typeOf(x.other) === "station");

  // 項目 → 関係する駅（直接 ＋ 関係する城・史跡の近くの駅）。理由つきで返す
  m.stationsOf = (ref) => {
    const out = new Map();
    const add = (sref, reason) => {
      if (!m.get(sref)) return;
      if (!out.has(sref)) out.set(sref, new Set());
      if (reason) out.get(sref).add(reason);
    };
    for (const x of m.stationsDirect(ref)) add(x.other, x.edge.note || m.relLabel(x.edge));
    if (!PLACE.has(typeOf(ref))) {
      for (const x of m.edgesOf(ref)) {
        if (!PLACE.has(typeOf(x.other))) continue;
        const place = m.get(x.other);
        for (const y of m.stationsDirect(x.other)) add(y.other, place.name + (x.edge.note ? "（" + x.edge.note + "）" : ""));
      }
    }
    // 武将の足跡
    const rec = m.get(ref);
    if (rec && rec.__collection === "warlords") {
      for (const f of rec.footsteps || []) for (const s of f.stations || []) add(s, f.place);
    }
    return [...out.entries()].map(([sref, reasons]) => ({ station: m.get(sref), reasons: [...reasons] }));
  };

  // 駅の記事（出典つき）の中で取り上げている城・史跡。近いだけの場所は入らない
  m.toldPlaces = (sref) => {
    const a = m.articleOf(sref), text = JSON.stringify(a ? [a.catchcopy, a.body] : []);
    const out = new Set((text.match(/\{\{(?:castle|spot):[a-z0-9-]+/g) || []).map((s) => s.slice(2)).filter((r) => m.get(r)));
    for (const x of m.placesOfStation(sref)) if (text.includes(x.place.name.replace(/（.*/, ""))) out.add(refOf(x.place));
    return out;
  };

  // 駅 → 関係する城・史跡（直接つながっているもの）
  m.placesOfStation = (sref) => {
    const st = m.get(sref);
    return m.edgesOf(sref).filter((x) => PLACE.has(typeOf(x.other))).map((x) => {
      const place = m.get(x.other);
      return { place, type: typeOf(x.other), edge: x.edge, km: st && place.lat ? distanceKm(st, place) : null };
    }).sort((a, b) => (a.km ?? 99) - (b.km ?? 99));
  };

  // 駅 → 関係する、ある種類の項目（直接 ＋ 駅の城・史跡を経由）
  m.relatedOfStation = (sref, type) => {
    const out = new Map();
    const add = (ref, reason) => {
      if (!m.get(ref)) return;
      if (!out.has(ref)) out.set(ref, new Set());
      if (reason) out.get(ref).add(reason);
    };
    for (const x of m.edgesOf(sref)) if (typeOf(x.other) === type) add(x.other, x.edge.note || m.relLabel(x.edge));
    for (const p of m.placesOfStation(sref)) {
      const pref = refOf(p.place);
      for (const x of m.edgesOf(pref)) {
        if (typeOf(x.other) !== type) continue;
        add(x.other, p.place.name + "：" + (x.edge.note || (x.dir === "in" ? m.get(x.other).name + m.relLabel(x.edge).replace(/^の/, "") : m.relLabel(x.edge))));
      }
    }
    if (type === "warlord") {
      for (const w of m.list("warlords")) {
        for (const f of w.footsteps || []) if ((f.stations || []).includes(sref)) add("warlord:" + w.id, f.place);
      }
    }
    return [...out.entries()].map(([ref, reasons]) => ({ rec: m.get(ref), reasons: [...reasons] }));
  };

  // 項目 → ある種類の項目（直接の関係）
  m.direct = (ref, type) => m.edgesOf(ref).filter((x) => typeOf(x.other) === type).map((x) => ({ rec: m.get(x.other), edge: x.edge, dir: x.dir }));

  // 出来事・意外な事実：refs に含まれるもの
  m.eventsOf = (refs) => {
    const set = new Set(refs);
    return m.list("historical_events").filter((e) => (e.refs || []).some((r) => set.has(r))).sort((a, b) => a.year - b.year);
  };
  m.factsOf = (refs) => {
    const set = new Set(refs);
    return m.list("surprising_facts").filter((f) => (f.refs || []).some((r) => set.has(r)));
  };

  // 特集：新しい順。ある項目を題材・巡る場所・最寄り駅にしている特集
  m.features = () => m.list("features").sort((a, b) => (b.published_on || b.updated || "").localeCompare(a.published_on || a.updated || "") || a.id.localeCompare(b.id));
  m.featuresOf = (ref) => m.features().filter((f) => f.subject === ref || (f.stops || []).some((s) => s.ref === ref || s.station === ref));

  // 駅別記事
  m.articleOf = (sref) => {
    const list = m.list("station_articles").filter((a) => a.station === sref);
    list.sort((a, b) => (a.status === "published" ? -1 : 1) - (b.status === "published" ? -1 : 1));
    return list[0] || null;
  };

  // 駅の「収録済み」判定（表示できる歴史情報があるか）
  m.stationResearched = (sref) => !!m.articleOf(sref) || m.placesOfStation(sref).length > 0;

  // 最寄り駅（距離で計算。歴史上の関係を意味しない）
  m.nearestStations = (pt, n = 3) => {
    if (!pt || typeof pt.lat !== "number") return [];
    return m.list("stations").map((s) => ({ station: s, km: distanceKm(pt, s) })).sort((a, b) => a.km - b.km).slice(0, n);
  };

  // 路線上の前後の駅
  m.neighbors = (sref) => {
    const out = [];
    for (const line of m.list("railway_lines")) {
      const i = line.stations.indexOf(sref);
      if (i < 0) continue;
      out.push({ line, prev: i > 0 ? m.get(line.stations[i - 1]) : null, next: i < line.stations.length - 1 ? m.get(line.stations[i + 1]) : null });
    }
    return out;
  };

  // 能力値（利用許諾が確認できたものだけ）
  m.gameParamsOf = (wref) => m.list("game_parameters").filter((g) => g.warlord === wref && g.permission_confirmed === true);

  // 出典の一覧（重複なし）
  m.collectSources = (rec) => {
    const ids = [];
    const add = (c) => { const id = typeof c === "string" ? c : c && c.source; if (id && !ids.includes(id)) ids.push(id); };
    (rec.sources || []).forEach(add);
    for (const f of ["career", "personality", "achievements", "role", "background", "course", "result", "aftermath", "body", "intro"]) {
      (Array.isArray(rec[f]) ? rec[f] : []).forEach((p) => (p.sources || []).forEach(add));
    }
    (rec.footsteps || []).forEach((f) => (f.sources || []).forEach(add));
    (rec.stops || []).forEach((s) => (s.sources || []).forEach(add));
    return ids.map((id) => db.sources.get(id)).filter(Boolean);
  };

  return m;
}
