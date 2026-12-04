// 数値の表示用フォーマット（勝敗判定には使わない。判定は丸め前の値で行う）
import { isEn, t } from '../i18n/lang';
import type { CmpKind, StatDef } from './types';

const CMP: Record<CmpKind, { more: string; less: string }> = {
  many: { more: '多い', less: '少ない' },
  large: { more: '大きい', less: '小さい' },
  wide: { more: '広い', less: '狭い' },
  high: { more: '高い', less: '低い' },
  long: { more: '長い', less: '短い' },
};

const CMP_EN: Record<CmpKind, { more: string; less: string }> = {
  many: { more: 'higher', less: 'lower' },
  large: { more: 'larger', less: 'smaller' },
  wide: { more: 'larger', less: 'smaller' },
  high: { more: 'higher', less: 'lower' },
  long: { more: 'longer', less: 'shorter' },
};

export function cmpWord(stat: StatDef, reverse: boolean): string {
  const c = (isEn() ? CMP_EN : CMP)[stat.cmp] ?? (isEn() ? CMP_EN.many : CMP.many);
  return reverse ? c.less : c.more;
}

/** 英語の文中で使う統計名（先頭を小文字に。GDP・CO2 などの略語はそのまま） */
export function inSentence(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
}

/** 例: 「人口が多い方が勝ち」／ Higher wins */
export function conditionText(stat: StatDef, reverse: boolean): string {
  if (isEn()) {
    const w = cmpWord(stat, reverse);
    return `${w[0].toUpperCase()}${w.slice(1)} wins`;
  }
  return `${cmpWord(stat, reverse)}方が勝ち`;
}

/** 例: 「人口が多いのはどちら？」／ Which has the higher population? */
export function questionText(stat: StatDef, ask: 'more' | 'less'): string {
  if (isEn()) return `Which has the ${cmpWord(stat, ask === 'less')} ${inSentence(stat.ja)}?`;
  return `${stat.ja}が${cmpWord(stat, ask === 'less')}のはどちら？`;
}

const comma = (n: number, digits = 0) =>
  n.toLocaleString(isEn() ? 'en-US' : 'ja-JP', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** 英語の大きな数（100万以上を M・B・T で表す） */
export function bigEn(v: number): string {
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 1e12) return sign + trim(a / 1e12) + 'T';
  if (a >= 1e9) return sign + trim(a / 1e9) + 'B';
  if (a >= 1e6) return sign + trim(a / 1e6) + 'M';
  if (a >= 100) return sign + comma(Math.round(a));
  if (a >= 1 || a === 0) return sign + trimSmall(a);
  return sign + a.toPrecision(2);
}

const SUFFIX_EN: Record<string, string> = {
  t: ' t',
  '頭': ' head',
  '羽': ' birds',
  kWh: ' kWh',
  'm³': ' m³',
  'カラット': ' carats',
  'バレル/日': ' bbl/day',
  ha: ' ha',
  '件': '',
  '本': '',
};

function formatValueEn(v: number, unit: string): string {
  switch (unit) {
    case '%': return `${comma(v, Math.abs(v) < 1 ? 2 : 1)}%`;
    case '年': return `${comma(v, 1)} yrs`;
    case '‰': return `${comma(v, 1)} per 1,000`;
    case '人/千人': return `${comma(v, 2)} per 1,000`;
    case '件/100人': return `${comma(v, 1)} per 100`;
    case '人/100万人': return `${comma(Math.round(v))} per million`;
    case '人/km²': return `${comma(v, v < 10 ? 1 : 0)}/km²`;
    case 'km²': return `${comma(v, v < 10 ? 1 : 0)} km²`;
    case 'mm': return `${comma(Math.round(v))} mm`;
    case 'kg/ha': return `${comma(Math.round(v))} kg/ha`;
    case 'US$': return `${v < 0 ? '-' : ''}$${bigEn(Math.abs(v))}`;
    case '人':
      if (Math.abs(v) < 100 && !Number.isInteger(v)) return comma(v, 2);
      return bigEn(v);
    default: return `${bigEn(v)}${SUFFIX_EN[unit] ?? ` ${unit}`}`;
  }
}

/** 日本語の大きな数（万・億・兆）。有効数字3〜4桁程度に丸める */
export function bigJa(v: number): string {
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 1e12) return sign + trim(a / 1e12) + '兆';
  if (a >= 1e8) return sign + trim(a / 1e8) + '億';
  if (a >= 1e4) return sign + trim(a / 1e4) + '万';
  if (a >= 100) return sign + comma(Math.round(a));
  if (a >= 1 || a === 0) return sign + trimSmall(a);
  return sign + a.toPrecision(2);
}

function trim(x: number): string {
  // 1.23 / 12.3 / 123 / 1,234
  if (x >= 1000) return comma(Math.round(x));
  if (x >= 100) return comma(Math.round(x));
  if (x >= 10) return comma(x, 1).replace(/\.0$/, '');
  return comma(x, 2).replace(/\.?0+$/, '');
}

function trimSmall(x: number): string {
  if (Number.isInteger(x)) return comma(x);
  return comma(x, x < 10 ? 2 : 1).replace(/\.?0+$/, '');
}

const SUFFIX: Record<string, string> = {
  t: 'トン',
  '頭': '頭',
  '羽': '羽',
  kWh: 'kWh',
  'm³': 'm³',
  'カラット': 'カラット',
  'バレル/日': 'バレル/日',
  ha: 'ha',
  '件': '件',
  '本': '本',
  'US$': 'ドル',
};

export function formatValue(v: number | undefined | null, unit: string): string {
  if (v === undefined || v === null || Number.isNaN(v)) return t('データなし', 'No data');
  if (isEn()) return formatValueEn(v, unit);
  switch (unit) {
    case '%':
      return `${comma(v, Math.abs(v) < 1 ? 2 : 1)}%`;
    case '年':
      return `${comma(v, 1)}年`;
    case '‰':
      return `${comma(v, 1)}人`;
    case '人/千人':
      return `${comma(v, 2)}人`;
    case '件/100人':
      return `${comma(v, 1)}件`;
    case '人/100万人':
      return `${comma(Math.round(v))}人`;
    case '人/km²':
      return `${comma(v, v < 10 ? 1 : 0)}人/km²`;
    case 'km²':
      return `${comma(v, v < 10 ? 1 : 0)}km²`;
    case 'mm':
      return `${comma(Math.round(v))}mm`;
    case 'kg/ha':
      return `${comma(Math.round(v))}kg/ha`;
    case '人':
      if (Math.abs(v) < 100 && !Number.isInteger(v)) return `${comma(v, 2)}人`;
      return `${bigJa(v)}人`;
    default: {
      const s = SUFFIX[unit] ?? unit;
      return `${bigJa(v)}${s}`;
    }
  }
}

export function formatRank(r: { rank: number; n: number } | null): string {
  if (!r) return t('順位なし', 'Unranked');
  return t(`${r.n}か国中 ${r.rank}位`, `#${r.rank} of ${r.n}`);
}
