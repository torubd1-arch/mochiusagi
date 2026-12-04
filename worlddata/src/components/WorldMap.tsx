// 世界地図（図鑑用）：国の位置を金色で示す。地図データ（data/worldmap.json）は図鑑を開いたときに一度だけ読み込む。
// 元データは Natural Earth（パブリックドメイン）。scripts/build-map.mjs で簡略化して作る。
import { useEffect, useState } from 'react';
import { t } from '../i18n/lang';

export interface WorldMapData {
  w: number;
  h: number;
  /** 背景の世界地図（粗め） */
  bg: string;
  /** 国ごとの形（d）・一番大きい陸地の範囲（b: x0,y0,x1,y1）・ピンの位置（p） */
  countries: Record<string, { d: string; b: [number, number, number, number]; p: [number, number] }>;
  /** 収録国以外の地域の細かい形（拡大地図用） */
  others: Record<string, { d: string; b: [number, number, number, number] }>;
}

let cache: Promise<WorldMapData> | null = null;

function loadWorldMap(): Promise<WorldMapData> {
  if (!cache) {
    const base = import.meta.env?.BASE_URL ?? './';
    cache = fetch(`${base}data/worldmap.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<WorldMapData>;
    });
    cache.catch(() => { cache = null; });
  }
  return cache;
}

/** 地図データ（読み込み中・失敗時は null） */
export function useWorldMap(): WorldMapData | null {
  const [m, setM] = useState<WorldMapData | null>(null);
  useEffect(() => {
    let alive = true;
    loadWorldMap().then((d) => alive && setM(d), () => undefined);
    return () => { alive = false; };
  }, []);
  return m;
}

/** 背景の世界地図を1回だけ定義する（各地図は <use> で参照する。一覧で同じ地図を何度も描かないため） */
export function WorldMapDefs({ map }: { map: WorldMapData }) {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs><path id="wm-bg" d={map.bg} /></defs>
    </svg>
  );
}

/** 地図上で小さすぎて見えない国（ピンの丸を大きめに出す） */
const isTiny = (b: [number, number, number, number]) => b[2] - b[0] < 12 && b[3] - b[1] < 12;
/** 一覧の小さな地図で見つけにくい国（丸で囲む） */
const isSmall = (b: [number, number, number, number]) => b[2] - b[0] < 45 && b[3] - b[1] < 45;

/** 一覧のカード用の小さな世界地図 */
export function MiniMap({ map, iso }: { map: WorldMapData | null; iso: string }) {
  const c = map?.countries[iso];
  if (!map || !c) return <div className="mini-map placeholder" aria-hidden="true" />;
  return (
    <svg className="mini-map" viewBox={`0 0 ${map.w} ${map.h}`} aria-hidden="true" focusable="false">
      <use href="#wm-bg" className="wm-land" />
      <path d={c.d} className="wm-target" />
      {isTiny(c.b) && <circle cx={c.p[0]} cy={c.p[1]} r={14} className="wm-dot" />}
      {isSmall(c.b) && <circle cx={c.p[0]} cy={c.p[1]} r={38} className="wm-circle" />}
    </svg>
  );
}

/** 国の詳細ページ用：世界全体の地図と、その国の周りを拡大した地図 */
export function CountryMap({ map, iso, name }: { map: WorldMapData | null; iso: string; name: string }) {
  if (!map || !map.countries[iso]) {
    return <div className="country-map"><div className="map-box placeholder" /><div className="map-box placeholder" /></div>;
  }
  const c = map.countries[iso];
  // 拡大地図の範囲：一番大きい陸地のまわりに余白をとり、16:10 にそろえる（最小で経度約14度分）
  const [x0, y0, x1, y1] = c.b;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  let zw = Math.max((x1 - x0) * 1.6, 40);
  let zh = Math.max((y1 - y0) * 1.6, 25);
  if (zw / zh > 1.6) zh = zw / 1.6;
  else zw = zh * 1.6;
  const vb = [cx - zw / 2, cy - zh / 2, zw, zh];
  // 拡大範囲に入る国は細かい形で描く
  const inView = (b: [number, number, number, number]) => b[2] >= vb[0] - 40 && b[0] <= vb[0] + zw + 40 && b[3] >= vb[1] - 40 && b[1] <= vb[1] + zh + 40;
  const near = [...Object.entries(map.countries), ...Object.entries(map.others ?? {})].filter(([k, v]) => k !== iso && inView(v.b));
  const pinR = Math.max(zw / 45, 0.6);
  return (
    <div className="country-map" data-testid="country-map">
      <svg className="map-box world" viewBox={`0 0 ${map.w} ${map.h}`} role="img" aria-label={t(`世界地図：${name}の位置`, `World map: location of ${name}`)}>
        <use href="#wm-bg" className="wm-land" />
        <path d={c.d} className="wm-target" />
        <circle cx={c.p[0]} cy={c.p[1]} r={isTiny(c.b) ? 14 : 9} className="wm-pin-ring" />
        <circle cx={c.p[0]} cy={c.p[1]} r={5} className="wm-pin" />
      </svg>
      <svg className="map-box zoom" viewBox={vb.map((v) => v.toFixed(1)).join(' ')} role="img" aria-label={t(`${name}の周辺の地図`, `Map around ${name}`)}>
        {near.map(([k, v]) => <path key={k} d={v.d} className="wm-land fine" />)}
        <path d={c.d} className="wm-target" />
        {isTiny(c.b) && <circle cx={c.p[0]} cy={c.p[1]} r={pinR * 1.6} className="wm-pin-ring" />}
      </svg>
    </div>
  );
}
