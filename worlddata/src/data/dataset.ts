// 統計データの参照処理。ゲームロジックはこのクラス経由でのみ統計値を読む。
import type { Category, Country, Meta, RankEntry, StatDef, StatValues } from './types';
import { t, type Lang } from '../i18n/lang';
import { localizeRaw } from '../i18n/localizeData';

export interface RawData {
  meta: Meta;
  countries: Country[];
  stats: StatDef[];
  values: Record<string, StatValues>;
}

export class DataSet {
  readonly meta: Meta;
  readonly countries: Country[];
  readonly stats: StatDef[];
  readonly values: Record<string, StatValues>;
  readonly countryMap = new Map<string, Country>();
  readonly statMap = new Map<string, StatDef>();
  readonly categoryMap = new Map<string, Category>();
  private rankCache = new Map<string, { list: RankEntry[]; byIso: Map<string, RankEntry> }>();

  private readonly raw: RawData;

  constructor(raw: RawData) {
    this.raw = raw;
    this.meta = raw.meta;
    this.countries = raw.countries;
    this.stats = raw.stats;
    this.values = raw.values;
    for (const c of raw.countries) this.countryMap.set(c.iso3, c);
    for (const s of raw.stats) this.statMap.set(s.id, s);
    for (const c of raw.meta.categories) this.categoryMap.set(c.id, c);
  }

  /** 表示名を指定の言語に置き換えた DataSet（日本語ならそのまま） */
  localized(lang: Lang): DataSet {
    return lang === 'ja' ? this : new DataSet(localizeRaw(this.raw, lang));
  }

  country(iso: string): Country {
    const c = this.countryMap.get(iso);
    if (!c) throw new Error(`unknown country ${iso}`);
    return c;
  }

  stat(id: string): StatDef {
    const s = this.statMap.get(id);
    if (!s) throw new Error(`unknown stat ${id}`);
    return s;
  }

  /** 丸め前の値。欠損は undefined（0 とは区別する） */
  value(statId: string, iso: string): number | undefined {
    return this.values[statId]?.v[iso];
  }

  isEstimated(statId: string, iso: string): boolean {
    return this.values[statId]?.e?.includes(iso) ?? false;
  }

  /** 大きい順のランキング（欠損国は含まない） */
  ranking(statId: string): RankEntry[] {
    return this.rankData(statId).list;
  }

  rank(statId: string, iso: string): { rank: number; n: number } | null {
    const d = this.rankData(statId);
    const e = d.byIso.get(iso);
    return e ? { rank: e.rank, n: d.list.length } : null;
  }

  private rankData(statId: string) {
    let d = this.rankCache.get(statId);
    if (!d) {
      const v = this.values[statId]?.v ?? {};
      const items = Object.entries(v).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
      const list: RankEntry[] = [];
      let prevVal: number | null = null;
      let prevRank = 0;
      items.forEach(([iso, value], i) => {
        const rank = prevVal !== null && value === prevVal ? prevRank : i + 1;
        list.push({ iso, value, rank });
        prevVal = value;
        prevRank = rank;
      });
      d = { list, byIso: new Map(list.map((e) => [e.iso, e])) };
      this.rankCache.set(statId, d);
    }
    return d;
  }

  categoryJa(cat: string): string {
    return this.categoryMap.get(cat)?.ja ?? cat;
  }

  groupOf(statId: string): 'A' | 'B' | 'C' | 'D' {
    return this.categoryMap.get(this.stat(statId).cat)?.group ?? 'D';
  }

  sourceLabel(s: StatDef): string {
    const base = this.meta.sources[s.src]?.ja ?? s.src;
    if (!(s.srcOrg && s.src === 'worldbank')) return base;
    // 原出典の説明は長いことがあるので URL 部分を除いて短くする
    let org = s.srcOrg.replace(/,?\s*(url|uri):?\s*\S+/gi, '').replace(/\s+/g, ' ').trim().replace(/[.,;]$/, '');
    if (org.length > 70) org = org.slice(0, 68) + '…';
    return t(`${base}（原出典: ${org}）`, `${base} (original source: ${org})`);
  }

  yearLabel(s: StatDef): string {
    return s.yearLabel || t(`${s.year}年`, String(s.year));
  }
}

let cached: Promise<DataSet> | null = null;

export function loadDataSet(base = import.meta.env?.BASE_URL ?? './'): Promise<DataSet> {
  if (!cached) {
    const get = async <T,>(name: string): Promise<T> => {
      const r = await fetch(`${base}data/${name}`);
      if (!r.ok) throw new Error(t(`${name} の読み込みに失敗しました (${r.status})`, `Failed to load ${name} (${r.status})`));
      return r.json() as Promise<T>;
    };
    cached = Promise.all([
      get<Meta>('meta.json'),
      get<Country[]>('countries.json'),
      get<StatDef[]>('stats.json'),
      get<Record<string, StatValues>>('values.json'),
    ]).then(([meta, countries, stats, values]) => new DataSet({ meta, countries, stats, values }));
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}
