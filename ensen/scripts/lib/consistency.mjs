// 歴史データの矛盾を機械的に見つける。見つかったものは「要確認」で、誤りと決まったわけではない。
// 1) 和暦と西暦のずれ 2) 武将の生没年と出来事の年の食い違い 3) 城主の期間の逆転
const ERAS = { 応仁: [1467, 3], 文明: [1469, 19], 長享: [1487, 3], 延徳: [1489, 4], 明応: [1492, 10], 文亀: [1501, 4], 永正: [1504, 18], 大永: [1521, 8],
  享禄: [1528, 5], 天文: [1532, 24], 弘治: [1555, 4], 永禄: [1558, 13], 元亀: [1570, 4], 天正: [1573, 20], 文禄: [1592, 5], 慶長: [1596, 20], 元和: [1615, 10], 寛永: [1624, 21] };
const RE = new RegExp(`(${Object.keys(ERAS).join("|")})(元|\\d{1,2})年（(\\d{4})(?:年)?）`, "g");

export function eraMismatches(text) {
  const out = [];
  for (const m of String(text).matchAll(RE)) {
    const [start, len] = ERAS[m[1]], n = m[2] === "元" ? 1 : Number(m[2]);
    if (n > len || start + n - 1 !== Number(m[3])) out.push(`${m[0]} → ${n > len ? `${m[1]}は${len}年まで` : `西暦は${start + n - 1}年`}`);
  }
  return out;
}

const yearOf = (s) => { const m = String(s || "").match(/(\d{4})/); return m ? Number(m[1]) : null; };

export function findInconsistencies(db) {
  const out = [];
  const each = (k) => [...(db[k]?.values?.() || [])];
  for (const [k, v] of Object.entries(db)) {
    if (!(v instanceof Map) || k === "sources" || k === "files") continue;
    for (const rec of v.values()) for (const m of eraMismatches(JSON.stringify(rec))) out.push(`${k}/${rec.id}: 和暦と西暦が合わない ${m}`);
  }
  const lords = new Map(each("warlords").map((w) => ["warlord:" + w.id, w]));
  for (const w of lords.values()) { const b = yearOf(w.born), d = yearOf(w.died); if (b && d && d < b) out.push(`warlords/${w.id}: 没年が生年より前`); }
  for (const e of each("historical_events")) for (const ref of e.refs || []) {
    const w = lords.get(typeof ref === "string" ? ref : ref.ref); if (!w || !e.year) continue;
    const b = yearOf(w.born), d = yearOf(w.died);
    if (b && e.year < b) out.push(`historical_events/${e.id}（${e.year}年）: ${w.name}の生年（${b}）より前`);
    if (d && e.year > d) out.push(`historical_events/${e.id}（${e.year}年）: ${w.name}の没年（${d}）より後`);
  }
  for (const c of each("castles")) for (const l of c.lords || []) {
    if (l.from && l.to && l.to < l.from) out.push(`castles/${c.id}: 城主 ${l.name || l.warlord} の期間が逆`);
    const d = yearOf(lords.get(l.warlord)?.died); if (d && l.from && l.from > d) out.push(`castles/${c.id}: 城主 ${lords.get(l.warlord).name} の期間が没年（${d}）より後`);
  }
  return [...new Set(out)];
}
