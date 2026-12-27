// 主人公のロボット（オリジナルの SVG）。きせかえ：いろ・あたま・せなか・かお・きらきら・もちもの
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
        <g transform={happy ? 'translate(103 82) rotate(-25)' : 'translate(91 89)'}><Hand id={look.hand} /></g>
      </g>
      <FxFront fx={look.fx} />
    </svg>
  );
}

function Eyes({ mood, kind }: { mood: Mood; kind: 'normal' | 'heart' | 'star' | 'diamond' | 'wink' }) {
  if (kind === 'heart') {
    const h = (x: number) => <path key={x} d={`M${x} 47 C${x - 7} 42 ${x - 6} 36 ${x - 2.5} 36 C${x - 1} 36 ${x} 37.5 ${x} 38.5 C${x} 37.5 ${x + 1} 36 ${x + 2.5} 36 C${x + 6} 36 ${x + 7} 42 ${x} 47 Z`} fill="#fb7185" />;
    return <g className="eyes-pop">{h(49)}{h(71)}</g>;
  }
  if (kind === 'star') {
    const s = (x: number) => <path key={x} d={`M${x} 35 L${x + 2.2} 39.8 L${x + 7} 40.3 L${x + 3.4} 43.6 L${x + 4.4} 48.5 L${x} 46 L${x - 4.4} 48.5 L${x - 3.4} 43.6 L${x - 7} 40.3 L${x - 2.2} 39.8 Z`} fill="#fde047" />;
    return <g className="eyes-pop">{s(49)}{s(71)}</g>;
  }
  if (kind === 'diamond') {
    const d = (x: number) => <path key={x} d={`M${x} 35 L${x + 6} 42 L${x} 49 L${x - 6} 42 Z`} fill="#a5f3fc" stroke="#fff" strokeWidth="1.2" />;
    return <g className="eyes-pop">{d(49)}{d(71)}<circle cx="47" cy="40" r="1.3" fill="#fff" /><circle cx="69" cy="40" r="1.3" fill="#fff" /></g>;
  }
  if (kind === 'wink') {
    return (
      <g>
        <ellipse cx="49" cy="42" rx="4.6" ry="5.6" fill="#67e8f9" />
        <circle cx="50.6" cy="40" r="1.7" fill="#fff" />
        <path d="M65 43 Q71 36 77 43" stroke="#67e8f9" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      </g>
    );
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
    case 'glasses':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}
        <g fill="none" stroke="#f8fafc" strokeWidth="2"><circle cx="49" cy="42" r="8" /><circle cx="71" cy="42" r="8" /><path d="M57 41 Q60 38 63 41" /></g></>;
    case 'tie':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}
        <g><path d="M60 67 L47 60 L47 74 Z M60 67 L73 60 L73 74 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" strokeLinejoin="round" /><circle cx="60" cy="67" r="3.5" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" /></g></>;
    case 'wink':
      return <>{cheeks}<Eyes mood={mood} kind="wink" /><path d="M54 50 Q60 57 66 50 Z" fill="#67e8f9" /><ellipse cx="62" cy="53.5" rx="2.6" ry="2" fill="#fb7185" /></>;
    case 'whisker':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}
        <path d="M57.5 47 H62.5 L60 49.5 Z" fill="#f9a8d4" />
        <g stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round"><path d="M38 47 L24 44 M38 50 L23 51 M38 53 L25 57 M82 47 L96 44 M82 50 L97 51 M82 53 L95 57" /></g></>;
    case 'smile':
      return <>{cheeks}<Eyes mood="happy" kind="normal" /><path d="M49 48 Q60 61 71 48 Z" fill="#67e8f9" /><ellipse cx="60" cy="54" rx="4" ry="2.6" fill="#fb7185" /></>;
    case 'visor':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}
        <rect x="35" y="34" width="50" height="15" rx="7.5" fill="#22d3ee" opacity="0.55" stroke="#a5f3fc" strokeWidth="1.5" />
        <rect className="scan" x="37" y="36" width="5" height="11" rx="2" fill="#fff" opacity="0.7" /></>;
    case 'goggles':
      return <>{cheeks}<Eyes mood={mood} kind="normal" />{mouth}
        <rect x="27" y="38" width="66" height="8" fill="#78350f" />
        <g fill="#fbbf24" fillOpacity="0.45" stroke="#92400e" strokeWidth="3"><circle cx="49" cy="42" r="9.5" /><circle cx="71" cy="42" r="9.5" /></g>
        <path d="M44 38 L47 36 M66 38 L69 36" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></>;
    case 'diamond': return <>{cheeks}<Eyes mood={mood} kind="diamond" />{mouth}</>;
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
    case 'leaf':
      return <g>
        <path d="M60 19 Q59 12 62 7" stroke="#15803d" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path className="sway" d="M62 8 Q72 -6 86 0 Q78 14 62 8 Z" fill="#4ade80" stroke="#15803d" strokeWidth="2" strokeLinejoin="round" />
        <path d="M62 8 Q52 -2 42 3 Q50 12 62 8 Z" fill="#86efac" stroke="#15803d" strokeWidth="2" strokeLinejoin="round" />
      </g>;
    case 'bear':
      return <g stroke={dark} strokeWidth="2.5">
        <circle cx="36" cy="21" r="10" fill={fill} /><circle cx="84" cy="21" r="10" fill={fill} />
        <circle cx="36" cy="21" r="5" fill="#fcd9b6" stroke="none" /><circle cx="84" cy="21" r="5" fill="#fcd9b6" stroke="none" />
      </g>;
    case 'chef':
      return <g fill="#fff" stroke="#cbd5e1" strokeWidth="2">
        <circle cx="44" cy="6" r="10" /><circle cx="76" cy="6" r="10" /><circle cx="60" cy="0" r="12" />
        <rect x="40" y="8" width="40" height="15" rx="3" />
      </g>;
    case 'flower':
      return <g>
        <path d="M30 26 Q60 12 90 26" stroke="#16a34a" strokeWidth="4" fill="none" />
        {[[34, 23, '#f472b6'], [47, 17, '#fde047'], [60, 15, '#60a5fa'], [73, 17, '#fb923c'], [86, 23, '#c084fc']].map(([x, y, col]) => (
          <g key={x as number}>
            {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={(x as number) + 4 * Math.sin((a * Math.PI) / 180)} cy={(y as number) - 4 * Math.cos((a * Math.PI) / 180)} r="3.2" fill={col as string} />)}
            <circle cx={x as number} cy={y as number} r="2.2" fill="#fef08a" />
          </g>
        ))}
      </g>;
    case 'propeller':
      return <g>
        <path d="M34 26 Q36 4 60 4 Q84 4 86 26 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        <path d="M48 6 Q46 16 46 26 M72 6 Q74 16 74 26" stroke="#fde047" strokeWidth="5" fill="none" />
        <line x1="60" y1="4" x2="60" y2="-5" stroke="#475569" strokeWidth="3" />
        <g className="whirl"><ellipse cx="48" cy="-6" rx="13" ry="3.5" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="1.5" /><ellipse cx="72" cy="-6" rx="13" ry="3.5" fill="#22c55e" stroke="#15803d" strokeWidth="1.5" /></g>
        <circle cx="60" cy="-6" r="3" fill="#fde047" stroke="#a16207" strokeWidth="1.2" />
      </g>;
    case 'ninja':
      return <g>
        <rect x="27" y="24" width="66" height="9" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
        <rect x="50" y="23" width="20" height="11" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
        <circle cx="60" cy="28.5" r="2.5" fill="#64748b" />
        <path className="sway" d="M92 27 Q104 24 112 32 L106 34 Q100 30 92 31 Z M92 30 Q102 34 108 44 L102 44 Q98 37 92 33 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
      </g>;
    case 'santa':
      return <g>
        <path d="M34 24 Q44 -12 84 -2 Q96 2 98 14 L90 16 Q86 8 80 8 L84 24 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="2" strokeLinejoin="round" />
        <rect x="30" y="18" width="60" height="10" rx="5" fill="#fff" stroke="#e2e8f0" strokeWidth="1.5" />
        <circle cx="96" cy="16" r="6" fill="#fff" stroke="#e2e8f0" strokeWidth="1.5" />
      </g>;
    case 'pirate':
      return <g>
        <path d="M22 26 Q36 -4 60 6 Q84 -4 98 26 Q60 16 22 26 Z" fill="#111827" stroke="#000" strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 23 Q60 13 96 23" stroke="#facc15" strokeWidth="2" fill="none" />
        <circle cx="60" cy="12" r="4.5" fill="#fff" />
        <path d="M53 19 L67 11 M53 11 L67 19" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </g>;
    case 'unicorn':
      return <g>
        <path d="M53 21 L60 -16 L67 21 Z" fill="#fde68a" stroke="#d97706" strokeWidth="2" strokeLinejoin="round" />
        <path d="M55 12 L65 8 M56 4 L64 0 M58 -4 L62 -6" stroke="#f472b6" strokeWidth="2" strokeLinecap="round" />
        <path d="M66 20 Q78 8 92 18 Q84 18 86 26 Q78 20 70 24 Z" fill="#c084fc" stroke="#7e22ce" strokeWidth="1.5" strokeLinejoin="round" />
      </g>;
    case 'tiara':
      return <g>
        <path d="M38 23 L41 9 L50 17 L60 2 L70 17 L79 9 L82 23 Z" fill="#e5e7eb" stroke="#94a3b8" strokeWidth="2" strokeLinejoin="round" />
        <circle className="twinkle" cx="60" cy="10" r="3.6" fill="#f472b6" stroke="#be185d" strokeWidth="1" />
        <circle cx="48" cy="19" r="2.2" fill="#60a5fa" /><circle cx="72" cy="19" r="2.2" fill="#60a5fa" />
      </g>;
    case 'hakase':
      return <g>
        <rect x="40" y="10" width="40" height="13" rx="2" fill="#1f2937" />
        <path d="M22 10 L60 -3 L98 10 L60 22 Z" fill="#111827" stroke="#374151" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="60" cy="9" r="2.5" fill="#facc15" />
        <path className="sway" d="M60 9 L90 14 L90 26" stroke="#facc15" strokeWidth="2" fill="none" />
        <path d="M86 26 L94 26 L92 33 L88 33 Z" fill="#facc15" />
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
    case 'randoseru':
      return <g>
        <rect x="29" y="54" width="62" height="46" rx="10" fill="#dc2626" stroke="#991b1b" strokeWidth="2.5" />
        <path d="M33 60 H87" stroke="#fca5a5" strokeWidth="2" />
      </g>;
    case 'balloon':
      return <g className="float">
        <path d="M90 78 Q100 60 104 36" stroke="#64748b" strokeWidth="1.5" fill="none" />
        <ellipse cx="105" cy="20" rx="11" ry="14" fill="#f43f5e" stroke="#be123c" strokeWidth="2" />
        <path d="M102 35 L105 33 L108 35 Z" fill="#be123c" />
        <path d="M99 13 Q101 9 105 8" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>;
    case 'fairy': {
      const w = <g fill="#a5f3fc" fillOpacity="0.7" stroke="#0891b2" strokeWidth="1.8">
        <ellipse cx="24" cy="56" rx="13" ry="24" transform="rotate(-35 24 56)" />
        <ellipse cx="26" cy="88" rx="9" ry="15" transform="rotate(30 26 88)" fill="#f5d0fe" stroke="#a21caf" />
        <circle cx="20" cy="52" r="2.4" fill="#fff" stroke="none" />
      </g>;
      return <g className="flap">{w}<g transform={mirror}>{w}</g></g>;
    }
    case 'bat': {
      const w = <path d="M40 70 L6 52 Q12 64 6 72 Q14 70 18 80 Q22 72 28 84 Q32 76 40 84 Z" fill="#4b5563" stroke="#111827" strokeWidth="2" strokeLinejoin="round" />;
      return <g className="flap">{w}<g transform={mirror}>{w}</g></g>;
    }
    case 'shell':
      return <g>
        <ellipse cx="60" cy="80" rx="35" ry="27" fill="#65a30d" stroke="#365314" strokeWidth="2.5" />
        <path d="M26 80 H94 M38 60 L46 80 L38 100 M82 60 L74 80 L82 100" stroke="#365314" strokeWidth="2" fill="none" />
      </g>;
    case 'fox':
      return <g className="sway">
        <path d="M78 94 Q106 98 110 64 Q122 90 104 104 Q90 110 76 102 Z" fill="#f97316" stroke="#9a3412" strokeWidth="2" strokeLinejoin="round" />
        <path d="M110 64 Q114 74 112 82 Q106 76 104 70 Z" fill="#fff" />
      </g>;
    case 'rocket':
      return <g>
        <path className="flame" d="M93 96 Q98 118 98 118 Q98 118 103 96 Z" fill="#f97316" />
        <path className="flame" d="M95 96 Q98 110 98 110 Q98 110 101 96 Z" fill="#fde047" />
        <path d="M98 28 Q110 42 110 66 V96 H86 V66 Q86 42 98 28 Z" fill="#e5e7eb" stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
        <path d="M86 80 L78 96 H86 Z M110 80 L118 96 H110 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
        <circle cx="98" cy="56" r="5.5" fill="#38bdf8" stroke="#475569" strokeWidth="2" />
      </g>;
    case 'phoenix': {
      const w = <g strokeLinejoin="round">
        <path d="M40 72 C24 44 0 40 -6 50 C2 50 6 54 2 60 C10 58 14 62 8 70 C18 68 22 72 18 80 C26 78 32 82 42 86 Z" fill="#f97316" stroke="#9a3412" strokeWidth="2" />
        <path d="M38 74 C28 58 14 56 8 62 C16 62 18 66 14 70 C22 70 26 74 24 80 Z" fill="#fde047" />
      </g>;
      return <g className="flap">{w}<g transform={mirror}>{w}</g></g>;
    }
    default: return null;
  }
}

/** もちもの（右手に もつ。0,0 が 手の 中） */
function Hand({ id }: { id: string }) {
  switch (id) {
    case 'ruler':
      return <g>
        <rect x="-4" y="-38" width="8" height="42" rx="1.5" fill="#fde047" stroke="#a16207" strokeWidth="1.5" />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1="-4" x2={i % 5 === 0 ? 1 : -1} y1={-34 + i * 4} y2={-34 + i * 4} stroke="#a16207" strokeWidth="1" />)}
      </g>;
    case 'flag':
      return <g>
        <line x1="0" y1="5" x2="0" y2="-36" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
        <path className="wave" d="M0 -36 L24 -29 L0 -22 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1.2" strokeLinejoin="round" />
      </g>;
    case 'masu':
      return <g>
        <rect x="-10" y="-22" width="20" height="24" fill="#f1f5f9" />
        <rect x="-10" y="-12" width="20" height="14" fill="#60a5fa" opacity="0.85" />
        <path d="M-11 -24 V3 H11 V-24" fill="none" stroke="#475569" strokeWidth="2.5" strokeLinejoin="round" />
        <text x="0" y="-14" textAnchor="middle" fontSize="7" fontWeight="800" fill="#1e3a8a">dL</text>
      </g>;
    case 'clock':
      return <g>
        <circle cx="0" cy="-14" r="13" fill="#fff" stroke="#ef4444" strokeWidth="3" />
        {[0, 90, 180, 270].map((a) => <circle key={a} cx={10 * Math.sin((a * Math.PI) / 180)} cy={-14 - 10 * Math.cos((a * Math.PI) / 180)} r="1.2" fill="#334155" />)}
        <line x1="0" y1="-14" x2="0" y2="-24" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="0" y1="-14" x2="6" y2="-12" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
      </g>;
    case 'flower':
      return <g>
        <path d="M0 5 Q2 -10 0 -22" stroke="#16a34a" strokeWidth="2.5" fill="none" />
        <path d="M1 -8 Q10 -14 12 -6 Q5 -4 1 -8 Z" fill="#4ade80" />
        {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={6 * Math.sin((a * Math.PI) / 180)} cy={-28 - 6 * Math.cos((a * Math.PI) / 180)} r="5" fill="#f472b6" />)}
        <circle cx="0" cy="-28" r="3.6" fill="#fde047" />
      </g>;
    case 'lollipop':
      return <g>
        <line x1="0" y1="5" x2="0" y2="-20" stroke="#f1f5f9" strokeWidth="3" strokeLinecap="round" />
        <circle cx="0" cy="-30" r="11" fill="#f472b6" stroke="#be185d" strokeWidth="1.5" />
        <path d="M0 -30 m-6 0 a6 6 0 1 1 6 6 a3.5 3.5 0 1 1 -3.5 -3.5" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>;
    case 'umbrella':
      return <g>
        <path d="M0 -28 V4 Q0 9 -5 7" stroke="#334155" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M-22 -28 Q0 -52 22 -28 Q16.5 -32 11 -28 Q5.5 -32 0 -28 Q-5.5 -32 -11 -28 Q-16.5 -32 -22 -28 Z" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M0 -46 V-28 M-11 -28 Q-8 -40 0 -46 M11 -28 Q8 -40 0 -46" stroke="#1d4ed8" strokeWidth="1" fill="none" />
      </g>;
    case 'wand':
      return <g>
        <line x1="0" y1="5" x2="0" y2="-24" stroke="#4c1d95" strokeWidth="3" strokeLinecap="round" />
        <path className="twinkle" d="M0 -40 L3 -33 L10 -32.5 L4.6 -28 L6.3 -21 L0 -25 L-6.3 -21 L-4.6 -28 L-10 -32.5 L-3 -33 Z" fill="#fde047" stroke="#b45309" strokeWidth="1" />
      </g>;
    case 'net':
      return <g>
        <line x1="0" y1="6" x2="0" y2="-24" stroke="#a16207" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M-11 -34 Q-10 -18 0 -14 Q10 -18 11 -34" fill="#e2e8f0" fillOpacity="0.7" stroke="#94a3b8" strokeWidth="1" />
        <path d="M-5 -34 Q-4 -20 0 -16 M5 -34 Q4 -20 0 -16 M-10 -26 Q0 -22 10 -26" stroke="#94a3b8" strokeWidth="0.8" fill="none" />
        <ellipse cx="0" cy="-34" rx="11" ry="4" fill="none" stroke="#64748b" strokeWidth="2" />
      </g>;
    case 'trophy':
      return <g>
        <path d="M-10 -30 H10 Q10 -14 0 -12 Q-10 -14 -10 -30 Z" fill="#facc15" stroke="#b45309" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M-10 -27 Q-17 -26 -14 -19 Q-12 -16 -8 -17 M10 -27 Q17 -26 14 -19 Q12 -16 8 -17" stroke="#b45309" strokeWidth="1.8" fill="none" />
        <rect x="-2.5" y="-12" width="5" height="7" fill="#f59e0b" />
        <rect x="-8" y="-5" width="16" height="6" rx="1.5" fill="#92400e" />
        <path className="twinkle" d="M-4 -25 L-2 -21" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </g>;
    case 'sword':
      return <g>
        <rect className="glow" x="-3" y="-44" width="6" height="40" rx="3" fill="#a5f3fc" stroke="#22d3ee" strokeWidth="1.5" />
        <rect x="-7" y="-5" width="14" height="4" rx="1.5" fill="#64748b" />
        <rect x="-2.5" y="-1" width="5" height="8" rx="1.5" fill="#78350f" />
      </g>;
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
  if (fx === 'aurora') {
    return <g className="flicker" opacity="0.55">
      <path d="M-6 40 Q20 10 40 30 T80 20 T126 34 V60 Q100 44 80 52 T40 50 T-6 64 Z" fill="#4ade80" />
      <path d="M-6 26 Q24 0 46 18 T86 8 T126 18 V34 Q100 22 80 30 T40 34 T-6 44 Z" fill="#a78bfa" />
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
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path className="rise" style={{ animationDelay: `${d}s` }} d="M0 6 C-8 0 -7 -7 -3 -7 C-1.5 -7 0 -5.5 0 -4.5 C0 -5.5 1.5 -7 3 -7 C7 -7 8 0 0 6 Z" fill="#fb7185" />
        </g>
      );
      return <g>{h(10, 40, 1.3, 0)}{h(110, 30, 1.1, 0.7)}{h(104, 80, 1.4, 1.4)}{h(16, 86, 1, 2.1)}</g>;
    }
    case 'notes':
      return <g fontSize="20" fontWeight="900">
        {[['♪', 6, 38, '#3b82f6', 0], ['♫', 104, 30, '#ec4899', 0.8], ['♪', 108, 86, '#22c55e', 1.6], ['♫', 10, 92, '#f59e0b', 2.4]].map(([t, x, y, col, d]) => (
          <text key={`${x}`} className="rise" style={{ animationDelay: `${d}s` }} x={x as number} y={y as number} fill={col as string}>{t as string}</text>
        ))}
      </g>;
    case 'bubbles':
      return <g fill="#e0f2fe" fillOpacity="0.5" stroke="#38bdf8" strokeWidth="1.5">
        {[[8, 70, 6, 0], [112, 60, 5, 0.7], [104, 98, 7, 1.4], [16, 30, 4, 2.1], [96, 24, 4, 1]].map(([x, y, r, d]) => (
          <circle key={`${x}-${y}`} className="rise" style={{ animationDelay: `${d}s` }} cx={x} cy={y} r={r} />
        ))}
      </g>;
    case 'leaves':
    case 'petals': {
      const cols = fx === 'leaves' ? ['#f97316', '#facc15', '#ef4444', '#a3e635'] : ['#f9a8d4', '#fbcfe8', '#f472b6', '#fce7f3'];
      return <g>
        {[[10, -10, 0], [104, -14, 0.8], [30, -18, 1.6], [90, -6, 2.4], [62, -16, 3.2]].map(([x, y, d], k) => (
          <g key={k} transform={`translate(${x} ${y})`}>
            <path className="fall" style={{ animationDelay: `${d}s` }} d={fx === 'leaves' ? 'M0 0 Q6 -6 10 0 Q6 6 0 0 Z' : 'M0 0 Q4 -5 7 0 Q4 4 0 0 Z'} fill={cols[k % cols.length]} />
          </g>
        ))}
      </g>;
    }
    case 'snow': {
      // 雪の けっしょう：6本の えだに 小さな えだ（白い ふちで 色の こい ロボットの 上でも 見える）
      const arms = [0, 60, 120, 180, 240, 300].map((deg) => <path key={deg} transform={`rotate(${deg})`} d="M0 0 V-10 M0 -5.5 L-3.2 -8.5 M0 -5.5 L3.2 -8.5" />);
      const flake = (x: number, y: number, r: number, d: number, move: 'fall' | 'twinkle') => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${r / 10})`}>
          <g className={move} style={{ animationDelay: `${d}s` }} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <g stroke="#fff" strokeWidth="4.6">{arms}</g>
            <g stroke="#0ea5e9" strokeWidth="2.2">{arms}</g>
          </g>
        </g>
      );
      return <g>
        {[[6, -8, 9, 0], [112, -10, 8, 1.2], [40, -12, 6, 2.4], [86, -8, 7, 3]].map(([x, y, r, d]) => flake(x, y, r, d, 'fall'))}
        {[[5, 42, 10, 0], [115, 58, 9, 0.6], [110, 18, 7, 1.1], [10, 88, 7, 1.6]].map(([x, y, r, d]) => flake(x, y, r, d, 'twinkle'))}
      </g>;
    }
    case 'thunder': {
      const b = (x: number, y: number, d: number) => (
        <g key={x} transform={`translate(${x} ${y})`}><path className="twinkle" style={{ animationDelay: `${d}s` }} d="M4 0 L-4 12 L1 12 L-3 24 L8 8 L2 8 L6 0 Z" fill="#facc15" stroke="#a16207" strokeWidth="1" strokeLinejoin="round" /></g>
      );
      return <g>{b(6, 20, 0)}{b(108, 12, 0.5)}{b(104, 70, 1)}{b(10, 76, 1.5)}</g>;
    }
    case 'shooting': {
      const s = (x: number, y: number, d: number) => (
        <g key={x} className="twinkle" style={{ animationDelay: `${d}s` }}>
          <path d={`M${x} ${y} L${x - 22} ${y + 14}`} stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          {star(x, y, 6, d)}
        </g>
      );
      return <g>{s(116, 4, 0)}{s(20, 20, 0.8)}{s(112, 66, 1.6)}</g>;
    }
    default: return null;
  }
}
