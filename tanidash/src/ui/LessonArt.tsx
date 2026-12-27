// まなぶの カードの 絵：レッスンごとの オリジナルの SVG（顔の ある どうぐたち）
import type { ReactNode } from 'react';
import type { World } from '../learn/lessons';

const EDGE = '#334155';
const WATER = '#38bdf8';

/** にこにこの 顔 */
function Face({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="-10" cy="0" r="3.6" fill="#0f172a" />
      <circle cx="10" cy="0" r="3.6" fill="#0f172a" />
      <circle cx="-9" cy="-1.2" r="1.2" fill="#fff" />
      <circle cx="11" cy="-1.2" r="1.2" fill="#fff" />
      <path d="M-6 6 Q0 13 6 6" fill="none" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="-17" cy="7" rx="4.5" ry="3" fill="#fb7185" opacity="0.65" />
      <ellipse cx="17" cy="7" rx="4.5" ry="3" fill="#fb7185" opacity="0.65" />
    </g>
  );
}

/** ます（左上 x,y・はば w・高さ h・水は 0〜1） */
function Masu({ x, y, w, h, f, label, face = true }: { x: number; y: number; w: number; h: number; f: number; label?: string; face?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#fff" />
      <rect x={x} y={y + h * (1 - f)} width={w} height={h * f} fill={WATER} opacity="0.85" />
      <path d={`M${x} ${y - 4} V${y + h} H${x + w} V${y - 4}`} fill="none" stroke={EDGE} strokeWidth="4" strokeLinejoin="round" />
      {face && <Face x={x + w / 2} y={y + h * 0.56} s={Math.min(1, w / 60)} />}
      {label && <Label x={x + w / 2} y={y + h + 17} t={label} />}
    </g>
  );
}

function Label({ x, y, t, size = 16 }: { x: number; y: number; t: string; size?: number }) {
  return <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill="#0f172a" stroke="#fff" strokeWidth="4" paintOrder="stroke">{t}</text>;
}

function Drop({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -14 Q11 2 8 8 Q4 15 0 14 Q-4 15 -8 8 Q-11 2 0 -14Z" fill={WATER} stroke="#0284c7" strokeWidth="1.5" />;
}

/** 時計（中心 x,y・半けい r・何時何分） */
function Clock({ x, y, r, h, m, face = true, rim = '#f97316' }: { x: number; y: number; r: number; h: number; m: number; face?: boolean; rim?: string }) {
  const at = (deg: number, len: number) => [x + Math.sin((deg * Math.PI) / 180) * len, y - Math.cos((deg * Math.PI) / 180) * len];
  const [hx, hy] = at(h * 30 + m / 2, r * 0.45);
  const [mx, my] = at(m * 6, r * 0.68);
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={rim} strokeWidth="7" />
      {Array.from({ length: 12 }, (_, i) => {
        const [a, b] = at(i * 30, r * 0.82);
        return <circle key={i} cx={a} cy={b} r={i % 3 ? 1.6 : 3} fill={EDGE} />;
      })}
      <line x1={x} y1={y} x2={hx} y2={hy} stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
      <line x1={x} y1={y} x2={mx} y2={my} stroke="#2563eb" strokeWidth="4" strokeLinecap="round" />
      <circle cx={x} cy={y} r="4" fill="#0f172a" />
      {face && <Face x={x} y={y + r * 0.38} s={Math.min(0.9, r / 56)} />}
    </g>
  );
}

/** ものさし（左上 x,y・めもりの 数と 間） */
function Stick({ x, y, n, gap, h = 30, num = true }: { x: number; y: number; n: number; gap: number; h?: number; num?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={n * gap + 16} height={h} rx="4" fill="#fde68a" stroke="#a16207" strokeWidth="2.5" />
      {Array.from({ length: n + 1 }, (_, i) => (
        <g key={i}>
          <line x1={x + 8 + i * gap} x2={x + 8 + i * gap} y1={y} y2={y + (i % 5 === 0 ? 14 : 9)} stroke="#713f12" strokeWidth="1.8" />
          {num && i % 5 === 0 && <text x={x + 8 + i * gap} y={y + h - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#713f12">{i}</text>}
        </g>
      ))}
    </g>
  );
}

function Star({ x, y, s = 1, fill = '#facc15' }: { x: number; y: number; s?: number; fill?: string }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -10 L3 -3 L10 -3 L4 2 L6 9 L0 5 L-6 9 L-4 2 L-10 -3 L-3 -3Z" fill={fill} />;
}

const ART: Record<string, ReactNode> = {
  'water-l': (
    <>
      <path d="M38 56 L68 30 L98 56 V128 H38 Z" fill="#fff" stroke={EDGE} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="40" y="60" width="56" height="20" fill="#3b82f6" />
      <Label x={68} y={76} t="1 L" />
      <Face x={68} y={100} />
      <Masu x={160} y={46} w={76} h={82} f={0.9} />
      <path d="M108 52 Q132 26 158 40" fill="none" stroke="#0284c7" strokeWidth="4" strokeDasharray="3 8" strokeLinecap="round" />
      <Drop x={132} y={60} />
    </>
  ),
  'water-dl': (
    <>
      <Masu x={40} y={32} w={84} h={96} f={1} />
      <Masu x={176} y={82} w={46} h={46} f={1} />
      <Drop x={152} y={50} /><Drop x={168} y={66} s={0.7} /><Drop x={232} y={44} s={0.6} />
    </>
  ),
  'water-ldl': (
    <>
      <Masu x={30} y={44} w={74} h={84} f={1} />
      <Label x={126} y={94} t="＋" size={28} />
      <Masu x={148} y={80} w={34} h={48} f={1} face={false} />
      <Masu x={190} y={80} w={34} h={48} f={1} face={false} />
      <Masu x={232} y={80} w={34} h={48} f={1} face={false} />
      <Face x={207} y={108} s={0.6} />
    </>
  ),
  'water-ml': (
    <>
      <rect x="112" y="78" width="130" height="18" rx="9" fill="#cbd5e1" stroke={EDGE} strokeWidth="3" />
      <ellipse cx="80" cy="88" rx="52" ry="38" fill="#e2e8f0" stroke={EDGE} strokeWidth="3.5" />
      <ellipse cx="80" cy="90" rx="39" ry="27" fill={WATER} opacity="0.9" />
      <Face x={80} y={88} />
      <Drop x={160} y={44} s={0.9} /><Drop x={192} y={58} s={0.6} /><Drop x={216} y={36} s={0.7} />
    </>
  ),
  'clock-min': (
    <>
      <Clock x={90} y={76} r={56} h={3} m={5} />
      <path d="M150 28 Q178 44 176 72" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" />
      <path d="M167 66 L176 80 L186 66" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  'clock-hour': (
    <>
      <Clock x={100} y={76} r={54} h={3} m={0} rim="#a855f7" />
      <path d="M100 8 A68 68 0 1 1 40 44" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 10" />
      <path d="M32 58 L39 40 L55 48" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  'clock-day': (
    <>
      <path d="M0 0 H144 V150 H0 Z" fill="#fde68a" />
      <path d="M144 0 H400 V150 H144 Z" fill="#312e81" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1="68" y1="24" x2="68" y2="34" stroke="#f97316" strokeWidth="5" strokeLinecap="round" transform={`rotate(${i * 45} 68 64)`} />
      ))}
      <circle cx="68" cy="64" r="28" fill="#fbbf24" />
      <Face x={68} y={62} />
      <path d="M232 36 A32 32 0 1 0 248 92 A26 26 0 1 1 232 36 Z" fill="#fef9c3" />
      <Face x={214} y={74} s={0.8} />
      <Star x={176} y={28} /><Star x={262} y={30} s={0.7} /><Star x={170} y={100} s={0.6} />
      <Label x={68} y={132} t="午前" size={22} />
      <Label x={216} y={132} t="午後" size={22} />
    </>
  ),
  'clock-calc': (
    <>
      <Clock x={62} y={60} r={42} h={3} m={0} face={false} />
      <Clock x={222} y={60} r={42} h={3} m={30} face={false} rim="#16a34a" />
      <line x1="24" x2="264" y1="128" y2="128" stroke={EDGE} strokeWidth="4" strokeLinecap="round" />
      {[62, 102, 142, 182, 222].map((x) => <line key={x} x1={x} x2={x} y1="122" y2="134" stroke={EDGE} strokeWidth="3" />)}
      <path d="M62 120 Q142 76 222 120" fill="none" stroke="#ef4444" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />
    </>
  ),
  'length-mm': (
    <>
      <Stick x={28} y={84} n={20} gap={11} h={40} />
      <ellipse cx="76" cy="56" rx="30" ry="22" fill="#f87171" stroke={EDGE} strokeWidth="3" />
      <line x1="76" x2="76" y1="34" y2="54" stroke={EDGE} strokeWidth="2.5" />
      <circle cx="62" cy="64" r="4" fill={EDGE} /><circle cx="92" cy="62" r="4" fill={EDGE} />
      <circle cx="108" cy="52" r="15" fill={EDGE} />
      <circle cx="104" cy="49" r="3" fill="#fff" /><circle cx="115" cy="49" r="3" fill="#fff" />
      <Star x={180} y={50} s={1.4} />
    </>
  ),
  'length-cmmm': (
    <>
      <g transform="translate(32 40)">
        <path d="M0 0 H150 L182 18 L150 36 H0 Z" fill="#facc15" stroke={EDGE} strokeWidth="3" strokeLinejoin="round" />
        <path d="M150 0 L182 18 L150 36 Z" fill="#fde68a" stroke={EDGE} strokeWidth="3" strokeLinejoin="round" />
        <path d="M172 12 L182 18 L172 24 Z" fill={EDGE} />
        <rect x="0" y="0" width="22" height="36" fill="#f472b6" stroke={EDGE} strokeWidth="3" />
        <Face x={88} y={14} />
      </g>
      <Stick x={24} y={98} n={20} gap={11} h={34} />
    </>
  ),
  'length-m': (
    <>
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={22 + i * 24} y="92" width="24" height="24" fill={i % 2 ? '#fbbf24' : '#f97316'} stroke="#92400e" strokeWidth="2" />)}
      <circle cx="58" cy="52" r="34" fill="#60a5fa" stroke={EDGE} strokeWidth="3.5" />
      <Face x={58} y={50} />
      <path d="M58 86 Q62 96 74 92" fill="none" stroke="#f97316" strokeWidth="10" />
      <path d="M22 124 V136 H262 V124" fill="none" stroke={EDGE} strokeWidth="3" />
      <Star x={150} y={50} s={1.6} /><Star x={188} y={34} />
    </>
  ),
  'length-calc': (
    <>
      <rect x="24" y="42" width="120" height="28" rx="6" fill="#86efac" stroke={EDGE} strokeWidth="3" />
      <rect x="24" y="96" width="70" height="28" rx="6" fill="#93c5fd" stroke={EDGE} strokeWidth="3" />
      <Face x={84} y={54} s={0.85} />
      <Face x={59} y={108} s={0.85} />
      <Label x={120} y={118} t="＋" size={32} />
      <Label x={208} y={66} t="1 m 20 cm" size={20} />
      <Label x={208} y={116} t="50 cm" size={20} />
    </>
  ),
};

const SKY: Record<World, [string, string]> = {
  water: ['#e0f2fe', '#bae6fd'],
  clock: ['#fff7ed', '#fed7aa'],
  length: ['#f0fdf4', '#bbf7d0'],
};

export function LessonArt({ id, world }: { id: string; world: World }) {
  const [sky, hill] = SKY[world];
  return (
    <svg className="lc-art" viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-20" width="400" height="150" fill={sky} />
      {id !== 'clock-day' && <path d="M-20 130 Q80 104 180 128 T380 120 V150 H-20 Z" fill={hill} />}
      <g transform={id === 'clock-day' ? undefined : 'translate(4 0)'}>{ART[id]}</g>
    </svg>
  );
}
