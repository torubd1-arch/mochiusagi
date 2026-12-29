// データの検証。AI を使わずに、形式・参照・出典・重複を機械的に確かめる。
// 「検証に合格した」ことは「史実が確認できた」ことを意味しない（人のレビューが別に必要）。
import { configErrors } from "./seo.mjs";
import { SCHEMAS, STATUS, CERTAINTY, RELATION_TYPES } from "./schema.mjs";
import { parseRef, getByRef, REF_TYPES } from "./data.mjs";

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const INLINE_REF_RE = /\{\{([a-z_]+:[a-z0-9-]+)(?:\|([^}]*))?\}\}/g;

// 歴史の内容を持つコレクション（出典が必須）
export const HISTORY_COLLECTIONS = [
  "warlords", "castles", "battles", "historical_spots", "historical_events", "factions",
  "territories", "surprising_facts", "station_articles", "features",
];

function typeOk(value, type, db, problems, where) {
  const t = type.replace(/\?$/, "");
  if (t === "string") return typeof value === "string" && value.trim() !== "";
  if (t === "number") return typeof value === "number" && Number.isFinite(value);
  if (t === "integer") return Number.isInteger(value);
  if (t === "boolean") return typeof value === "boolean";
  if (t === "array") return Array.isArray(value);
  if (t === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (t === "date") return typeof value === "string" && DATE_RE.test(value);
  if (t.startsWith("enum:")) return t.slice(5).split("|").includes(value);
  if (t === "ref") {
    if (!parseRef(value)) return false;
    if (!getByRef(db, value)) problems.push(`${where}: 参照先 "${value}" がありません`);
    return true;
  }
  if (t === "ref[]") {
    if (!Array.isArray(value)) return false;
    for (const v of value) {
      if (!parseRef(v)) problems.push(`${where}: 参照 "${v}" の書き方が正しくありません（例: warlord:araki-murashige）`);
      else if (!getByRef(db, v)) problems.push(`${where}: 参照先 "${v}" がありません`);
    }
    return true;
  }
  return true;
}

// 文章の中の {{warlord:xxx|表示名}} を集める
export function inlineRefs(text) {
  const out = [];
  if (typeof text !== "string") return out;
  for (const m of text.matchAll(INLINE_REF_RE)) out.push({ ref: m[1], label: m[2] });
  return out;
}

function checkCitations(list, db, errors, warnings, where, needChecked) {
  if (!Array.isArray(list)) {
    errors.push(`${where}: sources は配列にしてください`);
    return;
  }
  for (const c of list) {
    const sid = typeof c === "string" ? c : c && c.source;
    const src = db.sources.get(sid);
    if (!src) {
      errors.push(`${where}: 出典 "${sid}" が data/sources にありません`);
      continue;
    }
    if (needChecked && src.checked !== true) {
      errors.push(`${where}: 出典 "${sid}" はまだ確認済み（checked: true）になっていません。公開できません`);
    } else if (!needChecked && src.checked !== true) {
      warnings.push(`${where}: 出典 "${sid}" は未確認です（checked: false）`);
    }
  }
}

// 段落の配列（career / background / body など）を調べる
function checkParagraphs(paras, db, errors, warnings, where, status) {
  if (!Array.isArray(paras)) return;
  const strict = status === "published";
  paras.forEach((para, i) => {
    const w = `${where}[${i}]`;
    if (!para || typeof para.p !== "string" || !para.p.trim()) {
      errors.push(`${w}: 段落は { "p": "本文", "sources": [...] } の形にしてください`);
      return;
    }
    if (para.certainty && !CERTAINTY.includes(para.certainty)) errors.push(`${w}: certainty は ${CERTAINTY.join("/")} のどれかです`);
    if (status === "review" || strict) {
      if (!Array.isArray(para.sources) || para.sources.length === 0) {
        errors.push(`${w}: 出典のない段落があります（すべての段落に sources が必要です）`);
      }
    }
    if (para.sources) checkCitations(para.sources, db, errors, warnings, w, strict);
    for (const r of inlineRefs(para.p)) {
      if (!parseRef(r.ref) || !getByRef(db, r.ref)) errors.push(`${w}: 本文中の参照 {{${r.ref}}} がありません`);
    }
  });
}

const PARAGRAPH_FIELDS = ["career", "personality", "achievements", "role", "background", "course", "result", "aftermath", "body", "intro"];

export function validate(db) {
  const errors = [...db.loadErrors];
  const warnings = [];

  for (const [collection, schema] of Object.entries(SCHEMAS)) {
    for (const rec of db[collection].values()) {
      const where = rec.__file;
      const base = rec.__file.split(/[\\/]/).pop().replace(/\.json$/, ""); // Windows の区切り（\）にも対応
      if (!ID_RE.test(rec.id || "")) errors.push(`${where}: id は半角英小文字・数字・ハイフンにしてください`);
      if (rec.id !== base) errors.push(`${where}: id "${rec.id}" とファイル名 "${base}" が一致しません`);
      if (rec.sample === true) errors.push(`${where}: サンプルデータ（sample: true）は data/ に置けません。tests/fixtures を使ってください`);
      for (const [key, type] of Object.entries(schema)) {
        const optional = type.endsWith("?");
        const v = rec[key];
        if (v === undefined || v === null) {
          if (!optional) errors.push(`${where}: 必須の項目 "${key}" がありません`);
          continue;
        }
        const probs = [];
        if (!typeOk(v, type, db, probs, `${where} ${key}`)) errors.push(`${where}: "${key}" の形が正しくありません（${type.replace(/\?$/, "")}）`);
        errors.push(...probs);
      }
      for (const key of Object.keys(rec)) {
        if (key.startsWith("__") || key === "sample") continue;
        if (!(key in schema)) warnings.push(`${where}: 定義にない項目 "${key}" があります（docs/SCHEMA.md を確認）`);
      }
      if (typeof rec.lat === "number" && (rec.lat < 20 || rec.lat > 46 || rec.lng < 122 || rec.lng > 154)) {
        errors.push(`${where}: 緯度・経度が日本の範囲外です`);
      }
      const status = rec.status;
      const strict = status === "published";
      // 出典
      if (HISTORY_COLLECTIONS.includes(collection)) {
        if (rec.sources !== undefined) checkCitations(rec.sources, db, errors, warnings, `${where} sources`, strict);
        const hasAny = (rec.sources && rec.sources.length) ||
          PARAGRAPH_FIELDS.some((f) => Array.isArray(rec[f]) && rec[f].some((p) => p && p.sources && p.sources.length));
        if ((status === "review" || strict) && !hasAny) errors.push(`${where}: 出典が1つもありません（review / published には出典が必要です）`);
        for (const f of PARAGRAPH_FIELDS) checkParagraphs(rec[f], db, errors, warnings, `${where} ${f}`, status);
        if (strict) {
          const cited = new Set();
          (rec.sources || []).forEach((c) => cited.add(typeof c === "string" ? c : c.source));
          PARAGRAPH_FIELDS.forEach((f) => (Array.isArray(rec[f]) ? rec[f] : []).forEach((p) => (p.sources || []).forEach((c) => cited.add(c.source || c))));
          const prios = [...cited].map((s) => db.sources.get(s)).filter(Boolean).map((s) => s.priority);
          if (prios.length && prios.every((p) => p === "C")) warnings.push(`${where}: 出典が優先度C（Wikipedia・個人ブログ等）だけです。A/B の資料で裏付けてください`);
        }
      }
      for (const key of ["description", "body", "catchcopy", "title"]) {
        if (typeof rec[key] === "string") {
          for (const r of inlineRefs(rec[key])) if (!getByRef(db, r.ref)) errors.push(`${where} ${key}: 本文中の参照 {{${r.ref}}} がありません`);
        }
      }
    }
  }

  // 出典
  for (const s of db.sources.values()) {
    if (s.checked === true && !s.accessed) errors.push(`${s.__file}: 確認済みの出典には確認日（accessed）が必要です`);
    if (s.closed_on && s.url) errors.push(`${s.__file}: 公開が終わった資料（closed_on）は、url を closed_url に移してください`);
    if (!s.url && !s.publisher) warnings.push(`${s.__file}: URL も発行者もありません`);
  }

  // 駅と路線の整合
  for (const line of db.railway_lines.values()) {
    for (const sref of line.stations || []) {
      const st = getByRef(db, sref);
      if (st && !(st.lines || []).includes("line:" + line.id)) errors.push(`${line.__file}: ${sref} の lines に line:${line.id} がありません`);
    }
    const seen = new Set();
    for (const sref of line.stations || []) {
      if (seen.has(sref)) errors.push(`${line.__file}: 駅 ${sref} が2回出てきます`);
      seen.add(sref);
    }
  }
  for (const st of db.stations.values()) {
    for (const lref of st.lines || []) {
      const line = getByRef(db, lref);
      if (line && !(line.stations || []).includes("station:" + st.id)) errors.push(`${st.__file}: ${lref} の stations に station:${st.id} がありません`);
    }
  }

  // 外部リンク（攻略サイトなど。実在を確かめたページだけを登録する）
  const checkLinks = (list, where) => (list || []).forEach((l, i) => {
    if (!l || typeof l.title !== "string" || !l.title.trim()) errors.push(`${where}[${i}]: title が必要です`);
    if (!l || typeof l.url !== "string" || !/^https:\/\//.test(l.url)) errors.push(`${where}[${i}]: url は https:// で始めてください`);
  });
  for (const w of db.warlords.values()) checkLinks(w.external_links, `${w.__file} external_links`);
  for (const m of configErrors(db.meta.site)) errors.push(`meta/site.json: ${m}`);
  if (db.meta.game_links) checkLinks(db.meta.game_links.links, "meta/game_links.json links");

  // 武将の足跡
  for (const w of db.warlords.values()) {
    (w.footsteps || []).forEach((f, i) => {
      const where = `${w.__file} footsteps[${i}]`;
      if (!f.kind || !["birth", "castle", "battle", "politics", "late", "death", "grave", "other"].includes(f.kind)) errors.push(`${where}: kind が正しくありません`);
      if (!f.place) errors.push(`${where}: place がありません`);
      if (f.ref && !getByRef(db, f.ref)) errors.push(`${where}: 参照先 ${f.ref} がありません`);
      for (const s of f.stations || []) if (!getByRef(db, s)) errors.push(`${where}: 駅 ${s} がありません`);
      if (w.status === "published" || w.status === "review") {
        if (!f.sources || !f.sources.length) errors.push(`${where}: 足跡の地点にも出典が必要です`);
      }
      if (f.sources) checkCitations(f.sources, db, errors, warnings, where, w.status === "published");
    });
  }

  // 特集：巡る場所
  for (const f of db.features.values()) {
    if (!(f.stops || []).length) errors.push(`${f.__file}: stops（巡る場所）が1つもありません`);
    const seen = new Set();
    (f.stops || []).forEach((s, i) => {
      const where = `${f.__file} stops[${i}]`;
      const place = getByRef(db, s.ref);
      const type = (parseRef(s.ref) || {}).type;
      if (!["castle", "spot"].includes(type) || !place) errors.push(`${where}: ref は登録済みの城か史跡にしてください（${s.ref}）`);
      if (seen.has(s.ref)) errors.push(`${where}: ${s.ref} が2回出てきます`);
      seen.add(s.ref);
      if ((parseRef(s.station) || {}).type !== "station" || !getByRef(db, s.station)) errors.push(`${where}: station は登録済みの駅にしてください（${s.station}）`);
      checkParagraphs([{ p: s.note, sources: s.sources, certainty: s.certainty }], db, errors, warnings, where, f.status);
      // 公開する特集から、公開していない場所へ案内しない
      if (f.status === "published" && place && place.status !== "published") errors.push(`${where}: ${s.ref} がまだ公開されていません`);
    });
  }

  // 城主の参照
  for (const c of db.castles.values()) {
    (c.lords || []).forEach((l, i) => {
      const where = `${c.__file} lords[${i}]`;
      if (!l.warlord && !l.name) errors.push(`${where}: warlord か name が必要です`);
      for (const k of ["warlord", "faction"]) if (l[k] && !getByRef(db, l[k])) errors.push(`${where}: 参照先 ${l[k]} がありません`);
      if (l.from != null && !Number.isInteger(l.from)) errors.push(`${where}: from は西暦の整数にしてください`);
      if (l.sources) checkCitations(l.sources, db, errors, warnings, where, c.status === "published");
    });
  }
  // 駅の座標が概略値のまま
  for (const st of db.stations.values()) {
    if (/概略/.test(st.coord_source || "")) warnings.push(`${st.__file}: 座標が概略値です（scripts/import-stations.mjs で国土数値情報から更新）`);
  }

  // 関係
  for (const rel of db.relations.values()) {
    (rel.edges || []).forEach((e, i) => {
      const where = `${rel.__file} edges[${i}]`;
      if (!RELATION_TYPES[e.type]) errors.push(`${where}: 関係の種類 "${e.type}" は定義されていません`);
      for (const k of ["from", "to"]) {
        if (!parseRef(e[k])) errors.push(`${where}: ${k} の参照の書き方が正しくありません`);
        else if (!getByRef(db, e[k])) errors.push(`${where}: ${k} の参照先 ${e[k]} がありません`);
      }
      const types = [parseRef(e.from), parseRef(e.to)].filter(Boolean).map((r) => r.type);
      if (e.type === "nearby") {
        if (!types.includes("station")) errors.push(`${where}: nearby は駅とのあいだにだけ使えます`);
      } else if (rel.status === "published" || rel.status === "review") {
        if (!e.sources || !e.sources.length) errors.push(`${where}: 歴史上の関係（${e.type}）には出典が必要です。近いだけなら nearby を使ってください`);
      }
      if (e.type === "historical_link" && !(types[0] === "station" && types[1] === "station")) errors.push(`${where}: historical_link は駅と駅のあいだに使います`);
      if (e.sources) checkCitations(e.sources, db, errors, warnings, where, rel.status === "published");
      if (e.certainty && !CERTAINTY.includes(e.certainty)) errors.push(`${where}: certainty が正しくありません`);
    });
  }

  // 能力値（権利が確認できないものは公開しない）
  for (const g of db.game_parameters.values()) {
    if (g.status === "published" && g.permission_confirmed !== true) {
      errors.push(`${g.__file}: 利用許諾が確認できていない能力値は公開できません（permission_confirmed）`);
    }
    for (const [k, v] of Object.entries(g.values || {})) {
      if (typeof v !== "number") errors.push(`${g.__file}: 能力値 "${k}" は数値にしてください`);
    }
  }

  // 画像
  for (const img of db.images.values()) {
    if (img.ai_generated && !/AI|想像|復元/.test(img.caption)) {
      errors.push(`${img.__file}: AI で作った画像は、説明文に「AIによる想像図」などと明記してください`);
    }
  }

  // 勢力範囲
  for (const t of db.territories.values()) {
    const g = t.geometry || {};
    if (!["Polygon", "MultiPolygon", "Point"].includes(g.type)) errors.push(`${t.__file}: geometry は GeoJSON の Polygon / MultiPolygon / Point にしてください`);
  }

  // 重複（同じ武将・城・合戦・史跡を別 id で登録していないか）
  for (const c of ["warlords", "castles", "battles", "historical_spots", "factions"]) {
    const names = new Map();
    for (const rec of db[c].values()) {
      for (const n of [rec.name, ...(rec.aliases || [])].filter(Boolean)) {
        const key = n.replace(/\s/g, "");
        if (names.has(key) && names.get(key) !== rec.id) {
          errors.push(`${rec.__file}: 名前「${n}」が ${c}/${names.get(key)} と重複しています（同じものなら1件にまとめる）`);
        }
        names.set(key, rec.id);
      }
    }
  }
  // 駅の同名は路線・会社がちがえば許す（同じ路線内の同名だけエラー）
  const stationNames = new Map();
  for (const st of db.stations.values()) {
    for (const l of st.lines || []) {
      const key = l + "/" + st.name;
      if (stationNames.has(key)) errors.push(`${st.__file}: 同じ路線に同名の駅「${st.name}」があります`);
      stationNames.set(key, st.id);
    }
  }

  // 駅別記事は1駅1件まで公開
  const articleByStation = new Map();
  for (const a of db.station_articles.values()) {
    if (a.status !== "published") continue;
    if (articleByStation.has(a.station)) errors.push(`${a.__file}: ${a.station} の公開記事が2件あります`);
    articleByStation.set(a.station, a.id);
  }

  return { errors, warnings };
}

export { STATUS, REF_TYPES };
