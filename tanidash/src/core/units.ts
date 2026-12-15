// 単位と量。計算はすべて整数の基準単位で行う（かさ = mL、長さ = mm、時間 = 分）。小数は使わない。

export type Dim = 'volume' | 'length' | 'time';
export type Unit = 'L' | 'dL' | 'mL' | 'm' | 'cm' | 'mm' | '日' | '時間' | '分';

export const UNIT_BASE: Record<Unit, number> = {
  L: 1000, dL: 100, mL: 1,
  m: 1000, cm: 10, mm: 1,
  日: 1440, 時間: 60, 分: 1,
};

export const UNIT_DIM: Record<Unit, Dim> = {
  L: 'volume', dL: 'volume', mL: 'volume',
  m: 'length', cm: 'length', mm: 'length',
  日: 'time', 時間: 'time', 分: 'time',
};

/** 大きい単位から順に */
export const DIM_UNITS: Record<Dim, Unit[]> = {
  volume: ['L', 'dL', 'mL'],
  length: ['m', 'cm', 'mm'],
  time: ['日', '時間', '分'],
};

export const UNIT_READING: Partial<Record<Unit, string>> = {
  L: 'リットル', dL: 'デシリットル', mL: 'ミリリットル',
  m: 'メートル', cm: 'センチメートル', mm: 'ミリメートル',
};

/** 量。「1 L 2 dL」のような複合表記は parts を複数持つ */
export interface Qty {
  parts: { n: number; u: Unit }[];
}

export const q = (n: number, u: Unit): Qty => ({ parts: [{ n, u }] });
export const q2 = (n1: number, u1: Unit, n2: number, u2: Unit): Qty => ({ parts: [{ n: n1, u: u1 }, { n: n2, u: u2 }] });

export function dimOf(x: Qty): Dim {
  return UNIT_DIM[x.parts[0].u];
}

export function toBase(x: Qty): number {
  let s = 0;
  for (const p of x.parts) s += p.n * UNIT_BASE[p.u];
  return s;
}

/** 量の表示。L・dL・mL・m・cm・mm は数字と単位の間に空白、時間は日本語の単位をつなげる */
export function fmt(x: Qty): string {
  return x.parts.map((p) => fmtPart(p.n, p.u)).join(dimOf(x) === 'time' ? '' : ' ');
}

export function fmtPart(n: number, u: Unit): string {
  return UNIT_DIM[u] === 'time' ? `${n}${u}` : `${n} ${u}`;
}

/** 基準単位の値を、指定した単位の組（大きい順）に分けて表す。0 の部分は省く（すべて 0 なら最小単位で 0） */
export function split(base: number, units: Unit[]): Qty {
  const parts: { n: number; u: Unit }[] = [];
  let rest = base;
  for (const u of units) {
    const n = Math.floor(rest / UNIT_BASE[u]);
    rest -= n * UNIT_BASE[u];
    if (n > 0) parts.push({ n, u });
  }
  if (rest !== 0) throw new Error(`split: ${base} は ${units.join(',')} で割り切れません`);
  if (!parts.length) parts.push({ n: 0, u: units[units.length - 1] });
  return { parts };
}

/** 基準単位の値を、1つの単位でぴったり表せるか */
export function exactIn(base: number, u: Unit): number | null {
  return base % UNIT_BASE[u] === 0 ? base / UNIT_BASE[u] : null;
}

export function compareQty(a: Qty, b: Qty): 'left' | 'same' | 'right' {
  if (dimOf(a) !== dimOf(b)) throw new Error('ちがう種類の量は比べない');
  const x = toBase(a);
  const y = toBase(b);
  return x === y ? 'same' : x > y ? 'left' : 'right';
}

// ---- 時刻（同じ日の中だけ。0:00〜23:59） ----

export interface ClockTime {
  h: number; // 0〜23
  m: number; // 0〜59
}

export const toMin = (t: ClockTime) => t.h * 60 + t.m;
export const fromMin = (min: number): ClockTime => {
  if (min < 0 || min >= 1440) throw new Error('日をまたぐ時刻は扱わない');
  return { h: Math.floor(min / 60), m: min % 60 };
};

/** 12時間制の「7時30分」「7時」（午前・午後なし） */
export function fmtClock12(t: ClockTime): string {
  const h = t.h % 12 === 0 ? 12 : t.h % 12;
  return t.m === 0 ? `${h}時` : `${h}時${t.m}分`;
}

/** 「午前7時30分」「午後3時」。おひるの 12:00 は「正午」と表す（12時台の他の時刻は出題しない） */
export function fmtClockAmPm(t: ClockTime): string {
  if (t.h === 12 && t.m === 0) return '正午';
  const ap = t.h < 12 ? '午前' : '午後';
  const h = t.h % 12;
  return `${ap}${t.m === 0 ? `${h}時` : `${h}時${t.m}分`}`;
}

/** 経過時間の表示（分）：60分以上は「1時間30分」 */
export function fmtDuration(min: number, style: 'hm' | 'm' = 'hm'): string {
  if (style === 'm' || min < 60) return `${min}分`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}

/** アナログ時計の針の角度（12時の方向が 0 度、時計回り） */
export function handAngles(t: ClockTime): { hour: number; minute: number } {
  return { minute: 6 * t.m, hour: 30 * (t.h % 12) + 0.5 * t.m };
}

/** 12時間制で同じ時刻か（針の位置が同じか） */
export const sameOnDial = (a: ClockTime, b: ClockTime) => a.h % 12 === b.h % 12 && a.m === b.m;
