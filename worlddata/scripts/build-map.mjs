// 世界地図データの生成：Natural Earth（1:50m、パブリックドメイン）の国境データから、
// 図鑑で使う軽量な SVG パス（public/data/worldmap.json）を作る。
//   node scripts/build-map.mjs          … data_cache に保存済みの元データから生成
//   node scripts/build-map.mjs --fetch  … 元データを取得し直してから生成
// 投影は正距円筒図法（経度・緯度をそのまま x・y に）。南極は含めない。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SRC_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const SRC = 'data_cache/raw/naturalearth/ne_50m_admin_0_countries.geojson';
const OUT = 'public/data/worldmap.json';

const W = 1000; // 地図の幅（SVG 単位）
const LAT_TOP = 84;
const LAT_BOTTOM = -58;
const K = W / 360;
const H = Math.round((LAT_TOP - LAT_BOTTOM) * K);

/** 国として扱う地域の統合（国連の扱いに合わせ、図鑑の国に含めて塗る） */
const MERGE = { SOL: 'SOM', CYN: 'CYP', HKG: 'CHN', MAC: 'CHN', ALA: 'FIN' };
/** 簡略化の許容誤差（度）。国の形は細かめ、背景の世界地図は粗め */
const TOL_FINE = 0.05;
/** 国の形で省く小さな島の面積（平方度）。その国の陸地がそれしかない場合は残す */
const MIN_ISLAND = 0.01;
const TOL_BG = 0.2;

if (process.argv.includes('--fetch') || !existsSync(SRC)) {
  mkdirSync('data_cache/raw/naturalearth', { recursive: true });
  const r = await fetch(SRC_URL);
  if (!r.ok) throw new Error(`地図データを取得できませんでした (${r.status})`);
  writeFileSync(SRC, await r.text());
}

const geo = JSON.parse(readFileSync(SRC, 'utf8'));
const ours = new Set(JSON.parse(readFileSync('public/data/countries.json', 'utf8')).map((c) => c.iso3));

const code = (p) => {
  const c = p.ISO_A3 !== '-99' ? p.ISO_A3 : p.ADM0_A3;
  return MERGE[c] ?? MERGE[p.ADM0_A3] ?? c;
};

const px = ([lon, lat]) => [(lon + 180) * K, (LAT_TOP - lat) * K];

/** 閉じた輪の簡略化：始点と終点が同じなので、輪を半分に分けてそれぞれ簡略化する */
function simplify(ring, tol) {
  const n = ring.length;
  if (n <= 8) return ring;
  const mid = Math.floor(n / 2);
  return [...simplifyLine(ring.slice(0, mid + 1), tol).slice(0, -1), ...simplifyLine(ring.slice(mid), tol)];
}

/** Douglas-Peucker 法による線の簡略化（度単位） */
function simplifyLine(pts, tol) {
  if (pts.length <= 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = pts[a];
    const [x2, y2] = pts[b];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1e-12;
    let max = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

const ringArea = (r) => {
  let s = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return Math.abs(s / 2);
};

/** 多角形の重心（外周のみ、度単位） */
function centroid(r) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) return r[0];
  return [cx / (3 * a), cy / (3 * a)];
}

/** 輪の一覧を相対座標の SVG パスにする（小数1桁） */
function toPath(rings) {
  let d = '';
  for (const ring of rings) {
    const p = ring.map(px).map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
    const out = [];
    for (const q of p) if (!out.length || q[0] !== out[out.length - 1][0] || q[1] !== out[out.length - 1][1]) out.push(q);
    if (out.length < 3) continue;
    d += `M${out[0][0] / 10} ${out[0][1] / 10}l`;
    for (let i = 1; i < out.length; i++) {
      const dx = (out[i][0] - out[i - 1][0]) / 10;
      const dy = (out[i][1] - out[i - 1][1]) / 10;
      d += `${i > 1 && dx >= 0 ? ' ' : ''}${dx}${dy >= 0 ? ' ' : ''}${dy}`;
    }
    d += 'z';
  }
  return d;
}

const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

const byCode = new Map();
const bgRings = [];
for (const f of geo.features) {
  const c = code(f.properties);
  if (c === 'ATA') continue;
  for (const poly of polysOf(f.geometry)) {
    const outer = poly[0];
    // 背景（粗め）：外周だけ、ごく小さい島は省く
    if (ringArea(outer) > 0.08) {
      const s = simplify(outer, TOL_BG);
      if (s.length >= 4) bgRings.push(s);
    }
    if (!byCode.has(c)) byCode.set(c, []);
    byCode.get(c).push(poly);
  }
}

const countries = {};
for (const iso of ours) {
  const polys = byCode.get(iso);
  if (!polys) throw new Error(`地図データに ${iso} がありません`);
  // 一番大きい陸地（拡大地図の範囲とピンの位置に使う）
  const main = polys.reduce((a, b) => (ringArea(b[0]) > ringArea(a[0]) ? b : a))[0];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pt of main) {
    const [x, y] = px(pt);
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const rings = [];
  const big = polys.filter((poly) => ringArea(poly[0]) >= MIN_ISLAND);
  for (const poly of big.length ? big : polys) for (const ring of poly) {
    const s = simplify(ring, TOL_FINE);
    rings.push(s.length >= 4 ? s : ring);
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  const [cx, cy] = px(centroid(main));
  countries[iso] = { d: toPath(rings), b: [r1(x0), r1(y0), r1(x1), r1(y1)], p: [r1(cx), r1(cy)] };
}

// 収録国以外の地域（グリーンランド・西サハラ・台湾など）も、拡大地図で形が欠けないよう細かい形を入れる
const others = {};
for (const [code2, polys] of byCode) {
  if (ours.has(code2)) continue;
  const big = polys.filter((poly) => ringArea(poly[0]) >= MIN_ISLAND);
  if (!big.length) continue;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const rings = [];
  for (const poly of big) {
    for (const pt of poly[0]) {
      const [x, y] = px(pt);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    for (const ring of poly) {
      const s2 = simplify(ring, TOL_FINE);
      rings.push(s2.length >= 4 ? s2 : ring);
    }
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  others[code2] = { d: toPath(rings), b: [r1(x0), r1(y0), r1(x1), r1(y1)] };
}

const out = {
  source: 'Natural Earth 1:50m Admin 0 – Countries (public domain), simplified',
  w: W,
  h: H,
  bg: toPath(bgRings),
  countries,
  others,
};
writeFileSync(OUT, JSON.stringify(out));
const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0);
console.log(`${OUT}: ${kb(JSON.stringify(out))}KB（背景 ${kb(out.bg)}KB・国 ${Object.keys(countries).length}か国）`);
