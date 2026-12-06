// 村のしせつ（手描き風の建物の絵）
export interface Facility {
  key: string;
  name: string;
  desc: string;
  route: string;
  roof: string;
  wall: string;
  /** できあがっているか（まだのものは「じゅんびちゅう」の看板） */
  ready: boolean;
  phase: number;
}

export const FACILITIES: Facility[] = [
  { key: 'zukan', name: 'ずかん', desc: 'みんなの しょうかい', route: 'zukan', roof: '#e98a7a', wall: '#fff3e0', ready: true, phase: 1 },
  { key: 'map', name: 'なかよしマップ', desc: 'だれと だれが なかよし？', route: 'map', roof: '#f0a3bd', wall: '#fff0f4', ready: true, phase: 1 },
  { key: 'ouchi', name: 'みんなのおうち', desc: 'おへやに ならべよう', route: 'f/ouchi', roof: '#8fc79c', wall: '#f3fbef', ready: false, phase: 3 },
  { key: 'album', name: '思い出アルバム', desc: 'いっしょの 思い出', route: 'f/album', roof: '#f3c35f', wall: '#fffaf0', ready: false, phase: 2 },
  { key: 'odekake', name: 'おでかけマップ', desc: 'いっしょに 行った ところ', route: 'f/odekake', roof: '#7fb7e0', wall: '#f0f7fd', ready: false, phase: 2 },
  { key: 'oiwai', name: 'おいわい広場', desc: 'たんじょう日・きねん日', route: 'f/oiwai', roof: '#f29a6b', wall: '#fff4ec', ready: false, phase: 2 },
  { key: 'monogatari', name: 'ものがたりの家', desc: 'おはなしを 作ろう', route: 'f/monogatari', roof: '#b49ae0', wall: '#f7f2ff', ready: false, phase: 3 },
  { key: 'shinbun', name: '新聞社', desc: '村の ニュース', route: 'f/shinbun', roof: '#c9a27c', wall: '#fbf6ee', ready: false, phase: 3 },
  { key: 'asobi', name: 'あそび広場', desc: 'クイズ・ルーレット', route: 'f/asobi', roof: '#6cc4b8', wall: '#effaf8', ready: false, phase: 2 },
  { key: 'oshare', name: 'おしゃれやさん', desc: 'おようふく・こもの', route: 'f/oshare', roof: '#f39bb0', wall: '#fff2f5', ready: false, phase: 3 },
  { key: 'byouin', name: 'びょういん', desc: 'おふろ・なおす きろく', route: 'f/byouin', roof: '#9cc7e8', wall: '#ffffff', ready: false, phase: 3 },
];

function Symbol({ k }: { k: string }) {
  const s = { stroke: '#6b4a3c', strokeWidth: 3, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (k) {
    case 'zukan':
      return (
        <g {...s}>
          <path d="M30 62 Q40 56 50 62 Q60 56 70 62 L70 84 Q60 78 50 84 Q40 78 30 84 Z" fill="#fff" />
          <path d="M50 62 L50 84" />
        </g>
      );
    case 'map':
      return (
        <g {...s}>
          <circle cx="36" cy="72" r="8" fill="#ffd3df" />
          <circle cx="64" cy="72" r="8" fill="#cdebd5" />
          <path d="M44 72 L56 72" />
          <path d="M50 64 q-4 -5 -7 -1 q-2 4 7 9 q9 -5 7 -9 q-3 -4 -7 1" fill="#f27c9d" stroke="#c75577" strokeWidth={2} />
        </g>
      );
    case 'ouchi':
      return (
        <g {...s}>
          <rect x="34" y="68" width="32" height="14" rx="4" fill="#f5d0a9" />
          <path d="M34 68 q0 -10 8 -10 h16 q8 0 8 10" fill="#f5d0a9" />
        </g>
      );
    case 'album':
      return (
        <g {...s}>
          <rect x="33" y="60" width="34" height="26" rx="3" fill="#fff" />
          <path d="M37 82 L47 71 L54 78 L58 74 L64 82" />
          <circle cx="58" cy="67" r="3" fill="#ffd86b" />
        </g>
      );
    case 'odekake':
      return (
        <g {...s}>
          <path d="M50 88 Q36 72 38 64 a12 12 0 0 1 24 0 Q64 72 50 88 Z" fill="#ff9e9e" />
          <circle cx="50" cy="65" r="4" fill="#fff" />
        </g>
      );
    case 'oiwai':
      return (
        <g {...s}>
          <rect x="34" y="70" width="32" height="16" rx="3" fill="#ffe0ea" />
          <path d="M34 77 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0" />
          <path d="M50 70 L50 62" />
          <path d="M50 56 q3 3 0 6 q-3 -3 0 -6" fill="#ffb04a" stroke="#e98b2a" strokeWidth={2} />
        </g>
      );
    case 'monogatari':
      return (
        <g {...s}>
          <rect x="36" y="60" width="28" height="26" rx="3" fill="#e6dcff" />
          <path d="M50 66 l2.5 5 5.5 .8 -4 3.8 1 5.5 -5 -2.6 -5 2.6 1 -5.5 -4 -3.8 5.5 -.8 Z" fill="#ffd86b" strokeWidth={2} />
        </g>
      );
    case 'shinbun':
      return (
        <g {...s}>
          <rect x="33" y="60" width="34" height="26" rx="2" fill="#fff" />
          <path d="M37 66 H63 M37 72 H48 M37 77 H48 M37 82 H48" />
          <rect x="52" y="71" width="11" height="11" fill="#d8e6f5" strokeWidth={2} />
        </g>
      );
    case 'asobi':
      return (
        <g {...s}>
          <rect x="38" y="62" width="24" height="24" rx="5" fill="#fff" transform="rotate(-8 50 74)" />
          <circle cx="44" cy="68" r="2" fill="#6b4a3c" />
          <circle cx="50" cy="74" r="2" fill="#6b4a3c" />
          <circle cx="56" cy="80" r="2" fill="#6b4a3c" />
        </g>
      );
    case 'oshare':
      return (
        <g {...s}>
          <path d="M50 72 L34 63 L34 81 Z" fill="#ffb3c6" />
          <path d="M50 72 L66 63 L66 81 Z" fill="#ffb3c6" />
          <circle cx="50" cy="72" r="4.5" fill="#f27c9d" />
        </g>
      );
    case 'byouin':
      return (
        <g {...s}>
          <rect x="36" y="66" width="28" height="13" rx="6.5" fill="#ffe1c4" transform="rotate(-25 50 72)" />
          <rect x="45" y="67.5" width="10" height="9" rx="2" fill="#fff4e8" strokeWidth={2} transform="rotate(-25 50 72)" />
        </g>
      );
    default:
      return null;
  }
}

/** 建物の絵。filter で線を少しゆらして手描き風に */
export function FacilityArt({ f, size = 92 }: { f: Facility; size?: number }) {
  const tall = f.key === 'shinbun' || f.key === 'byouin';
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="facility-art">
      <g filter="url(#sketch)">
        <ellipse cx="50" cy="94" rx="38" ry="5" fill="#000" opacity=".08" />
        <path d={tall ? 'M20 50 L20 92 L80 92 L80 50' : 'M22 54 L22 92 L78 92 L78 54'} fill={f.wall} stroke="#6b4a3c" strokeWidth={3} strokeLinejoin="round" />
        <path d={tall ? 'M12 52 L50 16 L88 52 Z' : 'M12 56 L50 22 L88 56 Z'} fill={f.roof} stroke="#6b4a3c" strokeWidth={3} strokeLinejoin="round" />
        {f.key === 'shinbun' && <rect x="44" y="6" width="12" height="16" fill="#c9a27c" stroke="#6b4a3c" strokeWidth={2.5} />}
        {f.key === 'byouin' && <path d="M50 30 V44 M43 37 H57" stroke="#fff" strokeWidth={5} strokeLinecap="round" />}
        {(f.key === 'oiwai' || f.key === 'asobi') && <path d="M50 22 L50 6 L64 11 L50 16" fill="#ffd86b" stroke="#6b4a3c" strokeWidth={2.5} strokeLinejoin="round" />}
        <Symbol k={f.key} />
      </g>
    </svg>
  );
}

/** 手描き風の線にするフィルター（アプリに 1 つだけ置く） */
export function SketchFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="sketch" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
      </filter>
    </svg>
  );
}
