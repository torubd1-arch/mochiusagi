// 1系列の かんたんな折れ線（凡例なし・点にツールチップ・表も いっしょに出す）
export interface Pt {
  x: string;
  y: number;
  tip: string;
}

export function LineChart({ points, yLabel, yMax, yMin = 0, fmtY = (v) => String(v) }: { points: Pt[]; yLabel: string; yMax?: number; yMin?: number; fmtY?: (v: number) => string }) {
  if (!points.length) return <p className="hint">まだ データが ありません</p>;
  const W = 560, H = 200, L = 44, R = 12, T = 14, B = 28;
  const hi = yMax ?? Math.max(...points.map((p) => p.y)) * 1.1;
  const lo = yMin;
  const x = (i: number) => (points.length === 1 ? (L + W - R) / 2 : L + (i / (points.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks = [lo, lo + (hi - lo) / 2, hi];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={yLabel}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--ink-2)">{fmtY(t)}</text>
        </g>
      ))}
      <polyline fill="none" stroke="var(--series)" strokeWidth="2" points={points.map((p, i) => `${x(i)},${y(p.y)}`).join(' ')} />
      {points.map((p, i) => (
        <g key={i} className="pt">
          <circle cx={x(i)} cy={y(p.y)} r="14" fill="transparent"><title>{p.tip}</title></circle>
          <circle cx={x(i)} cy={y(p.y)} r="4.5" fill="var(--series)" stroke="var(--surface)" strokeWidth="2" pointerEvents="none" />
        </g>
      ))}
      <text x={L} y={H - 8} fontSize="11" fill="var(--ink-2)">{points[0].x}</text>
      {points.length > 1 && <text x={W - R} y={H - 8} fontSize="11" textAnchor="end" fill="var(--ink-2)">{points[points.length - 1].x}</text>}
    </svg>
  );
}
