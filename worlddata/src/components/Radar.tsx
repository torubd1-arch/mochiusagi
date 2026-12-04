import type { AxisId } from '../data/types';
import { isEn, t } from '../i18n/lang';

// ja は表示名、short はチャートの軸に書く短い名前（どちらも表示言語に合わせて返す）
export const AXES: { id: AxisId; readonly ja: string; readonly short: string }[] = [
  { id: 'scale', get ja() { return t('規模', 'Size'); }, get short() { return t('規模', 'Size'); } },
  { id: 'economy', get ja() { return t('経済', 'Economy'); }, get short() { return t('経済', 'Econ.'); } },
  { id: 'agri', get ja() { return t('農業', 'Farming'); }, get short() { return t('農業', 'Farm'); } },
  { id: 'resource', get ja() { return t('資源', 'Resources'); }, get short() { return t('資源', 'Resources'); } },
  { id: 'tech', get ja() { return t('技術', 'Tech'); }, get short() { return t('技術', 'Tech'); } },
  { id: 'tourism', get ja() { return t('観光', 'Tourism'); }, get short() { return t('観光', 'Travel'); } },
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
  const desc = AXES.map((a) => `${a.ja}${radar[a.id] === null ? t('評価不能', ' n/a') : (isEn() ? ' ' : '') + Math.round(radar[a.id] as number)}`).join(t('、', ', '));
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className="radar" role="img" aria-label={t(`${label ?? ''}レーダーチャート：${desc}`, `${label ?? ''}radar chart: ${desc}`)}>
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
            {a.short}
            {v === null ? '?' : showValues ? ` ${Math.round(v)}` : ''}
          </text>
        );
      })}
    </svg>
  );
}
