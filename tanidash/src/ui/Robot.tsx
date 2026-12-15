// 主人公のロボット（オリジナルの SVG）
import { ROBOT_COLORS } from '../store/progress';

export function Robot({ color = 'blue', acc = 'none', size = 80, mood = 'run' }: { color?: string; acc?: string; size?: number; mood?: 'run' | 'happy' | 'think' }) {
  const c = ROBOT_COLORS.find((x) => x.id === color) ?? ROBOT_COLORS[0];
  return (
    <svg className={`robot robot-${mood}`} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="ロボット">
      {acc === 'cape' && <path d="M30 48 L18 88 L50 80 L82 88 L70 48 Z" fill="#dc2626" />}
      {acc === 'jet' && (
        <g>
          <rect x="14" y="50" width="12" height="24" rx="4" fill="#94a3b8" />
          <path d="M16 74 L20 90 L24 74 Z" fill="#f97316" className="flame" />
        </g>
      )}
      {/* からだ */}
      <rect x="28" y="46" width="44" height="32" rx="10" fill={c.body} stroke={c.dark} strokeWidth="3" />
      <circle cx="50" cy="62" r="6" fill="#fff" stroke={c.dark} strokeWidth="2" />
      {/* あし */}
      <g className="legs">
        <rect x="34" y="78" width="10" height="12" rx="4" fill={c.dark} />
        <rect x="56" y="78" width="10" height="12" rx="4" fill={c.dark} />
      </g>
      {/* うで */}
      <rect x="18" y="52" width="10" height="20" rx="5" fill={c.dark} />
      <rect x="72" y="52" width="10" height="20" rx="5" fill={c.dark} />
      {acc === 'scarf' && <path d="M30 44 H70 V52 H30 Z M60 50 L66 64 L72 60 L66 50 Z" fill="#16a34a" />}
      {/* あたま */}
      <rect x="26" y="12" width="48" height="34" rx="12" fill={c.body} stroke={c.dark} strokeWidth="3" />
      <rect x="32" y="20" width="36" height="18" rx="8" fill="#0f172a" />
      {mood === 'happy' ? (
        <g stroke="#67e8f9" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M38 31 Q42 25 46 31" />
          <path d="M54 31 Q58 25 62 31" />
        </g>
      ) : (
        <g fill="#67e8f9">
          <circle cx="42" cy="29" r="4" />
          <circle cx="58" cy="29" r="4" />
        </g>
      )}
      {acc === 'antenna' && (
        <g>
          <line x1="50" y1="12" x2="50" y2="3" stroke={c.dark} strokeWidth="3" />
          <path d="M50 -3 L52 2 L57 2 L53 5 L55 10 L50 7 L45 10 L47 5 L43 2 L48 2 Z" fill="#facc15" transform="translate(0 0)" />
        </g>
      )}
      {acc === 'cap' && <path d="M26 20 Q50 -2 74 20 Z M70 18 H86 V22 H70 Z" fill="#2563eb" />}
      {acc === 'crown' && <path d="M32 14 L36 2 L44 10 L50 0 L56 10 L64 2 L68 14 Z" fill="#facc15" stroke="#b45309" strokeWidth="1.5" />}
    </svg>
  );
}
