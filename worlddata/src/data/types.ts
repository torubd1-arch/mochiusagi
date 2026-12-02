// 生成済み統計 JSON（public/data）の型定義

export type AxisId = 'scale' | 'economy' | 'agri' | 'resource' | 'tech' | 'tourism';
export type CmpKind = 'many' | 'large' | 'wide' | 'high' | 'long';
export type SourceId = 'worldbank' | 'faostat' | 'eia' | 'usgs' | 'unesco';

export interface Country {
  iso3: string;
  iso2: string;
  ja: string;
  en: string;
  capital: string | null;
  continent: string;
  region: string;
  unMember: boolean;
  /** 0〜100。null は評価不能 */
  radar: Record<AxisId, number | null>;
  /** 意外な上位ランキング（s=統計ID, r=順位） */
  facts: { s: string; r: number }[];
}

export interface StatDef {
  id: string;
  ja: string;
  en: string;
  cat: string;
  unit: string;
  src: SourceId;
  srcCode: string;
  srcOrg: string;
  year: number;
  fetched: string;
  d: 1 | 2 | 3;
  cmp: CmpKind;
  /** 逆転ルール（少ない方が勝ち）に使えるか */
  rev: boolean;
  battle: boolean;
  quiz: boolean;
  n: number;
  missingRate: number;
  note: string;
  yearLabel: string;
}

export interface StatValues {
  y: number;
  v: Record<string, number>;
  /** 推計値の国 */
  e?: string[];
}

export interface Category {
  id: string;
  ja: string;
  group: 'A' | 'B' | 'C' | 'D';
}

export interface SourceInfo {
  ja: string;
  url: string;
  api: string;
  license: string;
  licenseUrl: string;
}

export interface Meta {
  dataVersion: string;
  generated: string;
  countryCount: number;
  statCount: number;
  battleStatCount: number;
  battleByGroup: Record<string, number>;
  radarAxes: { id: AxisId; ja: string; stats: { id: string; w: number }[] }[];
  categoryAxis: Record<string, AxisId | null>;
  categories: Category[];
  groups: Record<string, string>;
  sources: Record<SourceId, SourceInfo>;
}

export interface RankEntry {
  iso: string;
  value: number;
  /** 大きい順の順位（同値は同順位） */
  rank: number;
}
