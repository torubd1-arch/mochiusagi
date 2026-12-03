// 数値の表示用フォーマット（勝敗判定には使わない。判定は丸め前の値で行う）
import type { CmpKind, StatDef } from './types';

const CMP: Record<CmpKind, { more: string; less: string }> = {
  many: { more: '多い', less: '少ない' },
  large: { more: '大きい', less: '小さい' },
  wide: { more: '広い', less: '狭い' },
  high: { more: '高い', less: '低い' },
  long: { more: '長い', less: '短い' },
};

export function cmpWord(stat: StatDef, reverse: boolean): string {
  const c = CMP[stat.cmp] ?? CMP.many;
  return reverse ? c.less : c.more;
}

/** 例: 「人口が多い方が勝ち」 */
export function conditionText(stat: StatDef, reverse: boolean): string {
  return `${cmpWord(stat, reverse)}方が勝ち`;
}

/** 例: 「人口が多いのはどちら？」 */
export function questionText(stat: StatDef, ask: 'more' | 'less'): string {
  return `${stat.ja}が${cmpWord(stat, ask === 'less')}のはどちら？`;
}

const comma = (n: number, digits = 0) =>
  n.toLocaleString('ja-JP', { minimumFractionDigits: digits, maximumFractionDigits: digits });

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
  if (v === undefined || v === null || Number.isNaN(v)) return 'データなし';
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
  if (!r) return '順位なし';
  return `${r.n}か国中 ${r.rank}位`;
}
