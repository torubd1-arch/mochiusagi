// 統計データの表示名（ja・capital・continent など）を表示言語に合わせて置き換えたコピーを作る。
// 画面側は従来どおり country.ja / stat.ja を表示名として読む（英語表示のときは英語が入る）。
import type { RawData } from '../data/dataset';
import type { Lang } from './lang';
import {
  AXIS_EN, CAPITAL_EN, CATEGORY_EN, CONTINENT_EN, COUNTRY_EN_OVERRIDE, GROUP_EN, NOTE_EN, REGION_EN, SOURCE_EN, STAT_EN, yearLabelEn,
} from './enData';

export function localizeRaw(raw: RawData, lang: Lang): RawData {
  if (lang === 'ja') return raw;
  const meta = raw.meta;
  return {
    values: raw.values,
    countries: raw.countries.map((c) => ({
      ...c,
      ja: COUNTRY_EN_OVERRIDE[c.iso3] ?? c.en,
      capital: c.capital === null ? null : (CAPITAL_EN[c.iso3] ?? c.capital),
      continent: CONTINENT_EN[c.continent] ?? c.continent,
      region: REGION_EN[c.region] ?? c.region,
    })),
    stats: raw.stats.map((s) => ({
      ...s,
      ja: STAT_EN[s.id] ?? s.en,
      note: s.note ? (NOTE_EN[s.note] ?? s.note) : s.note,
      yearLabel: s.yearLabel ? yearLabelEn(s.yearLabel) : s.yearLabel,
    })),
    meta: {
      ...meta,
      radarAxes: meta.radarAxes.map((a) => ({ ...a, ja: AXIS_EN[a.id] ?? a.ja })),
      categories: meta.categories.map((c) => ({ ...c, ja: CATEGORY_EN[c.id] ?? c.ja })),
      groups: Object.fromEntries(Object.entries(meta.groups).map(([k, v]) => [k, GROUP_EN[k] ?? v])),
      sources: Object.fromEntries(Object.entries(meta.sources).map(([k, v]) => [k, { ...v, ja: SOURCE_EN[k]?.name ?? v.ja, license: SOURCE_EN[k]?.license ?? v.license }])) as typeof meta.sources,
    },
  };
}
