// まなぶの 絵：ます・ものの 絵・タップして 入れる あそび（オリジナルの SVG）
import { useEffect, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { capacity, haiText, type LessonVis, type PourStep, type Thing } from '../learn/lessons';
import { nb } from './text';
import { VisualView } from './Visuals';

const WATER = '#38bdf8';
const MILK = '#f8fafc';
const EDGE = '#334155';

/** 1 L ます（目もりは 1 dL ごと）。fill は 10分の いくつ */
export function MasuL({ fill, size = 1, liquid = WATER }: { fill: number; size?: number; liquid?: string }) {
  const f = Math.max(0, Math.min(10, fill)) / 10;
  return (
    <svg viewBox="0 0 100 110" width={100 * size} height={110 * size} aria-hidden="true" className="masu">
      <rect x="10" y="10" width="80" height="90" fill="#f1f5f9" />
      <rect className="masu-water" x="10" y="10" width="80" height="90" fill={liquid} opacity="0.85" style={{ transform: `scaleY(${f})` }} />
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1="74" x2="90" y1={100 - (i + 1) * 9} y2={100 - (i + 1) * 9} stroke="#64748b" strokeWidth={i === 4 ? 2 : 1.2} />
      ))}
      <path d="M8 6 V102 H92 V6" fill="none" stroke={EDGE} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

/** 1 dL ます（小さい ます。目もりは 10 mL ごと） */
export function MasuDL({ fill, size = 1 }: { fill: number; size?: number }) {
  const f = Math.max(0, Math.min(10, fill)) / 10;
  return (
    <svg viewBox="0 0 60 70" width={60 * size} height={70 * size} aria-hidden="true" className="masu">
      <rect x="10" y="10" width="40" height="52" fill="#f1f5f9" />
      <rect className="masu-water" x="10" y="10" width="40" height="52" fill={WATER} opacity="0.85" style={{ transform: `scaleY(${f})` }} />
      <path d="M8 6 V64 H52 V6" fill="none" stroke={EDGE} strokeWidth="3.5" strokeLinejoin="round" />
    </svg>
  );
}

/** きゅうしょくの ぎゅうにゅうパック（2 dL）。fill は 0〜2 */
function MilkPack({ fill = 2, size = 1, see = false }: { fill?: number; size?: number; see?: boolean }) {
  const f = Math.max(0, Math.min(2, fill)) / 2;
  return (
    <svg viewBox="0 0 70 100" width={70 * size} height={100 * size} aria-hidden="true" className="masu">
      <path d="M12 30 L35 10 L58 30 V94 H12 Z" fill={see ? '#f1f5f9' : '#fff'} stroke={EDGE} strokeWidth="3" strokeLinejoin="round" />
      {see && <rect className="masu-water" x="13.5" y="30" width="43" height="62.5" fill="#e0f2fe" stroke="#93c5fd" style={{ transform: `scaleY(${f})` }} />}
      {!see && <rect x="12" y="52" width="46" height="22" fill="#3b82f6" />}
      {!see && <text x="35" y="68" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">200mL</text>}
      <line x1="35" y1="10" x2="35" y2="2" stroke={EDGE} strokeWidth="3" />
    </svg>
  );
}

function Pack1L() {
  return (
    <svg viewBox="0 0 90 150" width="90" height="150" aria-hidden="true">
      <path d="M12 36 L45 10 L78 36 V144 H12 Z" fill={MILK} stroke={EDGE} strokeWidth="3" strokeLinejoin="round" />
      <rect x="12" y="70" width="66" height="36" fill="#3b82f6" />
      <text x="45" y="96" textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff">1L</text>
      <line x1="45" y1="10" x2="45" y2="2" stroke={EDGE} strokeWidth="3" />
    </svg>
  );
}

function Bottle() {
  return (
    <svg viewBox="0 0 60 150" width="60" height="150" aria-hidden="true">
      <rect x="22" y="4" width="16" height="12" rx="2" fill="#f97316" stroke={EDGE} strokeWidth="2" />
      <path d="M22 16 V30 Q8 40 8 56 V140 Q8 146 14 146 H46 Q52 146 52 140 V56 Q52 40 38 30 V16 Z" fill="#e0f2fe" stroke={EDGE} strokeWidth="3" strokeLinejoin="round" />
      <rect x="10" y="74" width="40" height="26" fill="#86efac" />
    </svg>
  );
}

function CupHalf() {
  return (
    <svg viewBox="0 0 70 90" width="70" height="90" aria-hidden="true">
      <path d="M10 8 L18 84 H52 L60 8 Z" fill="#f8fafc" />
      <path d="M14 46 L18 84 H52 L56 46 Z" fill={WATER} opacity="0.85" />
      <path d="M10 8 L18 84 H52 L60 8" fill="none" stroke={EDGE} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

function Spoon({ full = true }: { full?: boolean }) {
  return (
    <svg viewBox="0 0 80 50" width="80" height="50" aria-hidden="true">
      <rect x="40" y="21" width="36" height="8" rx="4" fill="#cbd5e1" stroke={EDGE} strokeWidth="2" />
      <ellipse cx="22" cy="25" rx="18" ry="14" fill="#e2e8f0" stroke={EDGE} strokeWidth="2.5" />
      {full && <ellipse cx="22" cy="26" rx="13" ry="9" fill={WATER} opacity="0.9" />}
    </svg>
  );
}

function ThingPic({ thing }: { thing: Thing }) {
  switch (thing) {
    case 'milk': return <MilkPack />;
    case 'pack1L': return <Pack1L />;
    case 'bottle': return <Bottle />;
    case 'cupHalf': return <CupHalf />;
    case 'masuL': return <MasuL fill={10} />;
    case 'masuDL': return <MasuDL fill={10} />;
    case 'spoon': return <Spoon />;
    case 'bath': return <span className="thing-emoji" aria-hidden="true">🛁</span>;
  }
}

/** レッスンの 絵 */
export function LessonVisual({ v }: { v: LessonVis }) {
  switch (v.k) {
    case 'masu':
      return (
        <div className="l-row" role="img" aria-label={v.items.map((i) => i.label ?? '').join(' と ')}>
          {v.items.map((it, i) => (
            <figure key={i} className="l-fig">
              {it.kind === 'L' ? <MasuL fill={it.fill} /> : <MasuDL fill={it.fill} />}
              {it.label && <figcaption>{nb(it.label)}</figcaption>}
            </figure>
          ))}
        </div>
      );
    case 'things':
      return (
        <div className="l-row" role="img" aria-label={v.items.map((i) => i.label).join(' と ')}>
          {v.items.map((it, i) => (
            <figure key={i} className="l-fig">
              <ThingPic thing={it.thing} />
              <figcaption>{nb(it.label)}</figcaption>
            </figure>
          ))}
        </div>
      );
    case 'cups': {
      const full = Math.floor(v.count / 10);
      const rest = v.count % 10;
      return (
        <div className="l-cups" role="img" aria-label={`${v.small} が ${v.count}こで ${v.big}`}>
          <div className="l-cup-list">
            {Array.from({ length: v.count }, (_, i) => <MasuDL key={i} fill={10} size={0.55} />)}
            <span className="l-cup-cap">{nb(v.small)} × {v.count}</span>
          </div>
          <span className="arrow" aria-hidden="true">➡</span>
          <div className="l-row tight">
            {Array.from({ length: full }, (_, i) => <MasuL key={i} fill={10} size={0.8} />)}
            {rest > 0 && <MasuL fill={rest} size={0.8} />}
            <span className="l-cup-cap big">{nb(v.big)}</span>
          </div>
        </div>
      );
    }
    case 'ladder':
      return <VisualView v={{ type: 'ladder', dim: 'volume' }} />;
  }
}

/** 入れた あとの かさの 読み（画面に 出す） */
export function pourReading(step: PourStep, n: number): string {
  if (step.from === '10mL') return `${n * 10} mL`;
  if (step.into === 'L') {
    const base = step.base ?? 0;
    if (n === 10) return `${base + 1} L`;
    return base ? `${base} L ${n ? `${n} dL` : ''}`.trim() : `${n} dL`;
  }
  return `${n} dL`;
}

/**
 * タップして 入れる あそび。道具を タップすると かたむいて 水が 入る。
 * onPour：入れた 回数（ふえた あと）を つたえる
 */
export function PourPlay({ step, count, onPour, fx }: { step: PourStep; count: number; onPour: (n: number) => void; fx: (ms: number) => number }) {
  const cap = capacity(step.into);
  // タップするたびに すぐ 1回 ふやす（はやく タップしても 数は へらない）。かたむける 絵は その たびに やりなおす
  const [anim, setAnim] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const full = count >= cap;
  const pour = () => {
    if (full) return;
    sound.unlock();
    sound.se('pour');
    onPour(count + 1);
    setAnim((x) => x + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnim(0), fx(560));
  };
  const tool = step.from === 'dL' ? <MasuDL fill={10} size={1.2} /> : <Spoon />;
  const toolName = step.from === 'dL' ? '1 dL ます' : '10 mL の スプーン';
  return (
    <div className={`pour-play ${anim ? 'pouring' : ''}`} style={{ ['--pour-ms' as string]: `${fx(560)}ms` }}>
      <button type="button" className="btn pour-tool" onClick={pour} disabled={full} aria-label={`${toolName}で 入れる`}>
        <span key={anim} className="pour-tool-pic">{tool}</span>
        <span className="pour-tool-label">{nb(toolName)}</span>
        <span className="pour-tap">{full ? 'いっぱい！' : 'タップ'}</span>
      </button>
      <div className="pour-target">
        <span key={anim} className="pour-stream" aria-hidden="true" />
        <div className="l-row tight">
          {Array.from({ length: step.base ?? 0 }, (_, i) => <MasuL key={i} fill={10} size={1.4} />)}
          {step.into === 'L' && <MasuL fill={count} size={1.4} />}
          {step.into === 'dL' && <MasuDL fill={count} size={1.6} />}
          {step.into === 'milk' && <MilkPack fill={count} size={1.3} see />}
        </div>
      </div>
      <p className="pour-read" aria-live="polite">
        <span className="pour-count">{count ? haiText(count) : '0'}</span>
        <span className="pour-amount">{nb(pourReading(step, count))}</span>
      </p>
    </div>
  );
}
