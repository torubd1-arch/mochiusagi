// 主人公のロボット（オリジナルの SVG）。きせかえ：いろ・あたま・せなか・かお・きらきら
import { useId } from 'react';
import { colorOf, DEFAULT_LOOK, type Look } from '../store/cosmetics';

type Mood = 'run' | 'happy' | 'think';

const mirror = 'translate(120 0) scale(-1 1)';

export function Robot({ look = DEFAULT_LOOK, size = 80, mood = 'run', label = 'ロボット' }: { look?: Look; size?: number; mood?: Mood; label?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = colorOf(look.color);
  const fill = c.stops ? `url(#g${uid})` : c.body;
  const dark = c.dark;
  const happy = mood === 'happy';
  return (
    <svg className={`robot robot-${mood}`} width={size} height={size} viewBox="-8 -20 136 136" role="img" aria-label={label}>
      <defs>
        {c.stops && (
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
            {c.stops.map((s, i) => <stop key={i} offset={i / (c.stops!.length - 1)} stopColor={s} />)}
          </linearGradient>
        )}
        {c.pattern === 'stars' && (
          <pattern id={`p${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="4" r="1" fill="#fff" />
            <circle cx="11" cy="11" r="1.4" fill="#fde68a" />
            <circle cx="13" cy="3" r="0.7" fill="#fff" />
          </pattern>
        )}
        <radialGradient id={`a${uid}`}>
          <stop offset="0" stopColor="#fde047" stopOpacity="0.9" />
          <stop offset="0.6" stopColor="#fb923c" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ef4444" stopOpacity="0" />
        </radialGradient>
      </defs>

      <FxBack fx={look.fx} uid={uid} />
      <g className="rbody">
        <Back id={look.back} />
        {/* かげ */}
        <ellipse cx="60" cy="110" rx="24" ry="4" fill="#0f172a" opacity="0.12" />
        {/* あし */}
        <g className="legs">
          <rect x="45" y="93" width="12" height="14" rx="5" fill={dark} />
          <rect x="63" y="93" width="12" height="14" rx="5" fill={dark} />
        </g>
        {/* からだ */}
        <rect x="37" y="63" width="46" height="34" rx="15" fill={fill} stroke={dark} strokeWidth="2.5" />
        {c.pattern === 'stars' && <rect x="37" y="63" width="46" height="34" rx="15" fill={`url(#p${uid})`} />}
        <path d="M60 86 C52 80 53 73 57.5 73 C59 73 60 74.5 60 75.5 C60 74.5 61 73 62.5 73 C67 73 68 80 60 86 Z" fill="#fff" opacity="0.92" />
        {/* うで */}
        <g className="arms">
          <rect x="27" y="66" width="10" height="23" rx="5" fill={dark} transform={happy ? 'rotate(50 32 69)' : 'rotate(8 32 69)'} />
          <rect x="83" y="66" width="10" height="23" rx="5" fill={dark} transform={happy ? 'rotate(-50 88 69)' : 'rotate(-8 88 69)'} />
        </g>
        {/* あたま */}
        <circle cx="27" cy="42" r="5.5" fill={dark} />
        <circle cx="93" cy="42" r="5.5" fill={dark} />
        <rect x="28" y="18" width="64" height="48" rx="22" fill={fill} stroke={dark} strokeWidth="2.5" />
        {c.pattern === 'stars' && <rect x="28" y="18" width="64" height="48" rx="22" fill={`url(#p${uid})`} />}
        {c.pattern === 'shine' && <path d="M36 30 Q40 22 50 21" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8" />}
        <rect x="36" y="28" width="48" height="30" rx="13" fill="#0f172a" />
        {/* 顔は どの 場面でも きせかえと 同じ（ポーズだけ かわる） */}
        <Face id={look.face} mood="happy" />
        <Head id={look.head} dark={dark} fill={fill} />
      </g>
      <FxFront fx={look.fx} />
    </svg>
  );
}

function Eyes({ mood, kind }: { mood: Mood; kind: 'normal' | 'heart' | 'star' }) {
  if (kind === 'heart') {
    const h = (x: number) => <path key={x} d={`M${x} 47 C${x - 7} 42 ${x - 6} 36 ${x - 2.5} 36 C${x - 1} 36 ${x} 37.5 ${x} 38.5 C${x} 37.5 ${x + 1} 36 ${x + 2.5} 36 C${x + 6} 36 ${x + 7} 42 ${x} 47 Z`} fill="#fb7185" />;
    return <g className="eyes-pop">{h(49)}{h(71)}</g>;
  }
  if (kind === 'star') {
    const s = (x: number) => <path key={x} d={`M${x} 35 L${x + 2.2} 39.8 L${x + 7} 40.3 L${x + 3.4} 43.6 L${x + 4.4} 48.5 L${x} 46 L${x - 4.4} 48.5 L${x - 3.4} 43.6 L${x - 7} 40.3 L${x - 2.2} 39.8 Z`} fill="#fde047" />;
    return <g className="eyes-pop">{s(49)}{s(71)}</g>;
  }
  if (mood === 'happy') {
    return (
      <g stroke="#67e8f9" strokeWidth="3.2" fill="none" strokeLinecap="round">
        <path d="M43 44 Q49 36 55 44" />
        <path d="M65 44 Q71 36 77 44" />
      </g>
    );
  }
  if (mood === 'think') {
    return (
      <g fill="#67e8f9">
        <rect x="44" y="41" width="10" height="3.5" rx="1.75" />
        <ellipse cx="71" cy="42" rx="4.5" ry="5" />
        <circle cx="72.5" cy="40.3" r="1.5" fill="#fff" />
      </g>
    );
  }
  return (
    <g className="blink">
      <ellipse cx="49" cy="42" rx="4.6" ry="5.6" fill="#67e8f9" />
      <ellipse cx="71" cy="42" rx="4.6" ry="5.6" fill="#67e8f9" />
      <circle cx="50.6" cy="40" r="1.7" fill="#fff" />
      <circle cx="72.6" cy="40" r="1.7" fill="#fff" />
    </g>
  );
}

function Face({ id, mood }: { id: string; mood: Mood }) {
  const cheeks = (
    <g fill="#fb7185" opacity="0.75">
      <ellipse cx="41.5" cy="51" rx="3.6" ry="2.2" />
      <ellipse cx="78.5" cy="51" rx="3.6" ry="2.2" />
    </g>
  );
  const mouth = mood === 'happy'
    ? <path d="M54 50 Q60 57 66 50 Z" fill="#67e8f9" />
    : <path d="M55.5 51 Q60 54.5 64.5 51" stroke="#67e8f9" strokeWidth="2.2" fill="none" strokeLinecap="round" />;
  switch (id) {
    case 'heart': return <>{cheeks}<Eyes mood={mood} kind="heart" />{mouth}</>;
    case 'stars': return <>{cheeks}<Eyes mood={mood} kind="star" />{mouth}</>;
    case 'mustache':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />
        <path d="M60 50 C56 46 49 47 47 51 C50 50 52 53 55 53 C57.5 53 59 51.5 60 51 C61 51.5 62.5 53 65 53 C68 53 70 50 73 51 C71 47 64 46 60 50 Z" fill="#a16207" stroke="#713f12" strokeWidth="0.8" /></>;
    case 'shades':
      return <>{cheeks}
        <g>
          <rect x="39.5" y="36" width="18" height="11" rx="4" fill="#111827" stroke="#e5e7eb" strokeWidth="1.2" />
          <rect x="62.5" y="36" width="18" height="11" rx="4" fill="#111827" stroke="#e5e7eb" strokeWidth="1.2" />
          <line x1="57.5" y1="40" x2="62.5" y2="40" stroke="#e5e7eb" strokeWidth="1.5" />
          <path d="M42 39 L46 38" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M65 39 L69 38" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </g>{mouth}</>;
    case 'mask':
      return <>
        <path d="M33 37 Q60 31 87 37 L87 47 Q60 43 33 47 Z" fill="#dc2626" />
        <path d="M33 40 L22 36 L24 44 Z M87 40 L98 36 L96 44 Z" fill="#dc2626" />
        <g fill="#fff"><ellipse cx="49" cy="41.5" rx="5" ry="3.6" /><ellipse cx="71" cy="41.5" rx="5" ry="3.6" /></g>
        <g fill="#0f172a"><circle cx="49.5" cy="41.5" r="1.8" /><circle cx="71.5" cy="41.5" r="1.8" /></g>
        {mouth}</>;
    case 'scarf':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}
        <g>
          <rect x="35" y="60" width="50" height="10" rx="5" fill="#16a34a" />
          <path d="M41 60 V70 M51 60 V70 M61 60 V70 M71 60 V70 M81 60 V70" stroke="#bbf7d0" strokeWidth="2" />
          <path d="M72 66 L80 86 L87 82 L79 64 Z" fill="#16a34a" />
          <path d="M77 76 L84 73 M80 83 L86 80" stroke="#bbf7d0" strokeWidth="2" />
        </g></>;
    default: return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}</>;
  }
}

function Head({ id, dark, fill }: { id: string; dark: string; fill: string }) {
  switch (id) {
    case 'antenna':
      return <g>
        <line x1="60" y1="18" x2="60" y2="7" stroke={dark} strokeWidth="3" />
        <path className="twinkle" d="M60 -6 L62.8 0 L69 0.6 L64.3 4.6 L65.7 11 L60 7.7 L54.3 11 L55.7 4.6 L51 0.6 L57.2 0 Z" fill="#facc15" stroke="#b45309" strokeWidth="1" />
      </g>;
    case 'cat':
      return <g stroke={dark} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M33 30 L35 4 L54 19 Z" fill={fill} />
        <path d="M87 30 L85 4 L66 19 Z" fill={fill} />
        <path d="M38 24 L39 12 L48 19 Z M82 24 L81 12 L72 19 Z" fill="#f9a8d4" stroke="none" />
      </g>;
    case 'bunny':
      return <g stroke={dark} strokeWidth="2.5">
        <ellipse cx="46" cy="2" rx="7.5" ry="19" fill={fill} transform="rotate(-10 46 20)" />
        <ellipse cx="74" cy="2" rx="7.5" ry="19" fill={fill} transform="rotate(10 74 20)" />
        <ellipse cx="46" cy="4" rx="3.6" ry="13" fill="#f9a8d4" stroke="none" transform="rotate(-10 46 20)" />
        <ellipse cx="74" cy="4" rx="3.6" ry="13" fill="#f9a8d4" stroke="none" transform="rotate(10 74 20)" />
      </g>;
    case 'cap':
      return <g>
        <path d="M30 28 Q31 4 60 3 Q89 4 90 28 Z" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2" />
        <path d="M86 24 H108 Q110 30 102 31 H86 Z" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="2" />
        <circle cx="60" cy="3" r="3.5" fill="#1e3a8a" />
        <path d="M60 10 L62 15 L67.5 15.3 L63.3 18.7 L64.6 24 L60 21 L55.4 24 L56.7 18.7 L52.5 15.3 L58 15 Z" fill="#fde047" />
      </g>;
    case 'ribbon':
      return <g transform="translate(80 18) rotate(18)">
        <path d="M0 0 L-17 -11 L-17 11 Z M0 0 L17 -11 L17 11 Z" fill="#f472b6" stroke="#be185d" strokeWidth="2" strokeLinejoin="round" />
        <circle r="5" fill="#ec4899" stroke="#be185d" strokeWidth="2" />
        <circle cx="-10" cy="-2" r="1.6" fill="#fff" /><circle cx="10" cy="3" r="1.6" fill="#fff" />
      </g>;
    case 'dino':
      return <g fill="#fb923c" stroke="#c2410c" strokeWidth="2" strokeLinejoin="round">
        <path d="M36 23 L40 9 L47 20 Z" />
        <path d="M46 19 L52 3 L58 18 Z" />
        <path d="M57 18 L63 0 L69 18 Z" />
        <path d="M68 18 L75 4 L79 20 Z" />
        <path d="M78 21 L84 10 L86 25 Z" />
      </g>;
    case 'witch':
      return <g>
        <path d="M40 21 L67 -19 L82 21 Z" fill="#7c3aed" stroke="#4c1d95" strokeWidth="2" strokeLinejoin="round" />
        <rect x="42" y="13" width="38" height="6" fill="#facc15" />
        <ellipse cx="61" cy="22" rx="38" ry="6" fill="#6d28d9" stroke="#4c1d95" strokeWidth="2" />
        <path className="twinkle" d="M63 -2 L64.5 1.5 L68 1.8 L65.3 4 L66.2 7.5 L63 5.6 L59.8 7.5 L60.7 4 L58 1.8 L61.5 1.5 Z" fill="#fde047" />
        <circle cx="56" cy="8" r="1.6" fill="#fde047" />
      </g>;
    case 'helmet':
      return <g>
        <circle cx="60" cy="43" r="41" fill="#bae6fd" fillOpacity="0.22" stroke="#e0f2fe" strokeWidth="3" />
        <path d="M30 26 Q40 10 58 7" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.85" />
        <rect x="52" y="0" width="16" height="5" rx="2.5" fill="#94a3b8" />
        <circle className="twinkle" cx="60" cy="-4" r="3" fill="#f87171" />
      </g>;
    case 'halo':
      return <g className="float">
        <ellipse cx="60" cy="4" rx="21" ry="5.5" fill="none" stroke="#fde047" strokeWidth="5" />
        <ellipse cx="60" cy="4" rx="21" ry="5.5" fill="none" stroke="#fff7cc" strokeWidth="1.5" />
      </g>;
    case 'crown':
      return <g>
        <path d="M37 23 L39 2 L50 13 L60 -4 L70 13 L81 2 L83 23 Z" fill="#facc15" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
        <rect x="37" y="18" width="46" height="6" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
        <circle cx="60" cy="9" r="3.4" fill="#ef4444" stroke="#991b1b" strokeWidth="1" />
        <circle cx="46" cy="15" r="2.4" fill="#3b82f6" /><circle cx="74" cy="15" r="2.4" fill="#22c55e" />
        <circle cx="39" cy="2" r="2.2" fill="#fde68a" /><circle cx="81" cy="2" r="2.2" fill="#fde68a" /><circle cx="60" cy="-4" r="2.4" fill="#fde68a" />
      </g>;
    default:
      return <g>
        <line x1="60" y1="18" x2="60" y2="8" stroke={dark} strokeWidth="3" />
        <circle cx="60" cy="6" r="4.5" fill="#f87171" stroke={dark} strokeWidth="1.5" />
      </g>;
  }
}

function Back({ id }: { id: string }) {
  switch (id) {
    case 'jet':
      return <g>
        {[18, 90].map((x) => (
          <g key={x}>
            <path className="flame" d={`M${x + 2} 90 Q${x + 6} 112 ${x + 6} 112 Q${x + 6} 112 ${x + 10} 90 Z`} fill="#f97316" />
            <path className="flame" d={`M${x + 4} 90 Q${x + 6} 104 ${x + 6} 104 Q${x + 6} 104 ${x + 8} 90 Z`} fill="#fde047" />
            <rect x={x} y="64" width="12" height="27" rx="5" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
            <rect x={x} y="70" width="12" height="4" fill="#ef4444" />
          </g>
        ))}
      </g>;
    case 'cape':
      return <path className="sway" d="M40 64 Q28 92 20 110 Q40 102 60 108 Q80 102 100 110 Q92 92 80 64 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="2" strokeLinejoin="round" />;
    case 'butterfly': {
      const w = <g>
        <ellipse cx="28" cy="60" rx="20" ry="15" fill="#f472b6" stroke="#be185d" strokeWidth="2" transform="rotate(-25 28 60)" />
        <circle cx="24" cy="57" r="4.5" fill="#fde047" /><circle cx="33" cy="52" r="2.5" fill="#fff" />
        <ellipse cx="30" cy="86" rx="13" ry="10" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="2" transform="rotate(20 30 86)" />
        <circle cx="28" cy="87" r="3" fill="#fff" />
      </g>;
      return <g className="flap">{w}<g transform={mirror}>{w}</g></g>;
    }
    case 'angel': {
      const w = <path d="M40 72 C26 52 6 52 2 62 C8 60 12 62 10 68 C15 66 19 68 16 75 C22 72 27 75 25 82 C30 79 35 82 42 86 Z" fill="#fff" stroke="#94a3b8" strokeWidth="2" strokeLinejoin="round" />;
      return <g className="flap">{w}<g transform={mirror}>{w}</g></g>;
    }
    case 'tail':
      return <g>
        <path d="M76 86 Q100 92 114 70 Q108 98 78 100 Z" fill="#4ade80" stroke="#15803d" strokeWidth="2" strokeLinejoin="round" />
        <path d="M92 90 L96 80 L100 88 Z M102 84 L108 74 L109 84 Z" fill="#fb923c" stroke="#c2410c" strokeWidth="1.5" strokeLinejoin="round" />
      </g>;
    case 'dragon': {
      const w = <path d="M40 68 L6 40 L12 58 L0 62 L12 70 L2 80 L16 80 L12 92 L40 84 Z" fill="#7c3aed" stroke="#4c1d95" strokeWidth="2" strokeLinejoin="round" />;
      return <g className="flap">{w}<g transform={mirror}>{w}</g></g>;
    }
    default: return null;
  }
}

function FxBack({ fx, uid }: { fx: string; uid: string }) {
  if (fx === 'flame') {
    return <g className="flicker">
      <ellipse cx="60" cy="62" rx="58" ry="58" fill={`url(#a${uid})`} />
      <path d="M14 100 Q8 70 22 50 Q22 70 30 72 Q26 50 40 30 Q40 56 50 52 Q46 30 60 12 Q74 30 70 52 Q80 56 80 30 Q94 50 90 72 Q98 70 98 50 Q112 70 106 100 Z" fill="#fb923c" opacity="0.45" />
    </g>;
  }
  if (fx === 'rainbow') {
    const cs = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#60a5fa', '#a78bfa'];
    return <g opacity="0.85">{cs.map((c, i) => <path key={c} d={`M${2 + i * 5} 74 A${58 - i * 5} ${58 - i * 5} 0 0 1 ${118 - i * 5} 74`} stroke={c} strokeWidth="5.5" fill="none" />)}</g>;
  }
  return null;
}

function FxFront({ fx }: { fx: string }) {
  const star = (x: number, y: number, r: number, d: number, color = '#fde047') => (
    <path key={`${x}-${y}`} className="twinkle" style={{ animationDelay: `${d}s` }}
      d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} fill={color} />
  );
  switch (fx) {
    case 'sparkle':
      return <g>{star(8, 30, 7, 0)}{star(112, 22, 6, 0.4, '#fff')}{star(106, 88, 7, 0.8)}{star(14, 96, 5, 1.2, '#fff')}{star(96, 52, 4, 0.6)}</g>;
    case 'hearts': {
      const h = (x: number, y: number, s: number, d: number) => (
        <path key={x} className="rise" style={{ animationDelay: `${d}s` }} transform={`translate(${x} ${y}) scale(${s})`}
          d="M0 6 C-8 0 -7 -7 -3 -7 C-1.5 -7 0 -5.5 0 -4.5 C0 -5.5 1.5 -7 3 -7 C7 -7 8 0 0 6 Z" fill="#fb7185" />
      );
      return <g>{h(10, 40, 1.3, 0)}{h(110, 30, 1.1, 0.7)}{h(104, 80, 1.4, 1.4)}{h(16, 86, 1, 2.1)}</g>;
    }
    case 'notes':
      return <g fontSize="20" fontWeight="900">
        {[['♪', 6, 38, '#3b82f6', 0], ['♫', 104, 30, '#ec4899', 0.8], ['♪', 108, 86, '#22c55e', 1.6], ['♫', 10, 92, '#f59e0b', 2.4]].map(([t, x, y, col, d]) => (
          <text key={`${x}`} className="rise" style={{ animationDelay: `${d}s` }} x={x as number} y={y as number} fill={col as string}>{t as string}</text>
        ))}
      </g>;
    default: return null;
  }
}
