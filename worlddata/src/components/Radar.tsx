import type { AxisId } from '../data/types';

export const AXES: { id: AxisId; ja: string }[] = [
  { id: 'scale', ja: '規模' },
  { id: 'economy', ja: '経済' },
  { id: 'agri', ja: '農業' },
  { id: 'resource', ja: '資源' },
  { id: 'tech', ja: '技術' },
  { id: 'tourism', ja: '観光' },
];

interface Props {
  radar: Record<AxisId, number | null>;
  size?: number;
  /** 比較用に重ねる2つ目の形 */
  compare?: Record<AxisId, number | null>;
  showValues?: boolean;
  label?: string;
}

/** 6項目のレーダーチャート（SVG）。null の項目は「評価不能」として ? を表示 */
export function Radar({ radar, size = 160, compare, showValues = false, label }: Props) {
  const pad = size < 140 ? 24 : 30;
  const W = size + pad * 2;
  const c = W / 2;
  const r = size / 2;
  const pt = (i: number, v: number) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
    return [c + Math.cos(ang) * r * (v / 100), c + Math.sin(ang) * r * (v / 100)];
  };
  const poly = (vals: Record<AxisId, number | null>) =>
    AXES.map((a, i) => pt(i, vals[a.id] ?? 0).map((x) => x.toFixed(1)).join(',')).join(' ');
  const fs = size < 120 ? 11 : 12;
  const desc = AXES.map((a) => `${a.ja}${radar[a.id] === null ? '評価不能' : Math.round(radar[a.id] as number)}`).join('、');
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className="radar" role="img" aria-label={`${label ?? ''}レーダーチャート：${desc}`}>
      {[25, 50, 75, 100].map((g) => (
        <polygon key={g} points={AXES.map((_, i) => pt(i, g).join(',')).join(' ')} className={g === 100 ? 'radar-grid outer' : 'radar-grid'} />
      ))}
      {AXES.map((_, i) => {
        const [x, y] = pt(i, 100);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} className="radar-grid" />;
      })}
      {compare && <polygon points={poly(compare)} className="radar-shape compare" />}
      <polygon points={poly(radar)} className="radar-shape" />
      {AXES.map((a, i) => {
        const [x, y] = pt(i, 100 + (size < 120 ? 26 : 22));
        const v = radar[a.id];
        return (
          <text key={a.id} x={x} y={y + fs / 3} textAnchor="middle" className={v === null ? 'radar-label na' : 'radar-label'} fontSize={fs}>
            {a.ja}
            {v === null ? '?' : showValues ? ` ${Math.round(v)}` : ''}
          </text>
        );
      })}
    </svg>
  );
}
