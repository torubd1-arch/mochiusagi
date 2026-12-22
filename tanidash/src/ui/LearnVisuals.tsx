// まなぶの 絵：ます・ものの 絵・タップして 入れる あそび（オリジナルの SVG）
import { useEffect, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { clockAt, haiText, overflow, tapCap, tapeMm, tapReading, type LessonVis, type TapStep, type Thing } from '../learn/lessons';
import { nb } from './text';
import { ClockFace, Ruler, VisualView } from './Visuals';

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

/** 1円玉（はば 2 cm）。下に 2 cm の ものさし */
function Coin() {
  return (
    <svg viewBox="0 0 120 120" width="150" height="150" aria-hidden="true">
      <circle cx="60" cy="50" r="40" fill="#e5e7eb" stroke="#6b7280" strokeWidth="3" />
      <circle cx="60" cy="50" r="33" fill="none" stroke="#9ca3af" strokeWidth="1.5" />
      <text x="60" y="64" textAnchor="middle" fontSize="40" fontWeight="800" fill="#6b7280">1</text>
      <line x1="20" x2="100" y1="104" y2="104" stroke="#a16207" strokeWidth="3" />
      <line x1="20" x2="20" y1="94" y2="112" stroke="#a16207" strokeWidth="3" />
      <line x1="60" x2="60" y1="98" y2="110" stroke="#a16207" strokeWidth="2" />
      <line x1="100" x2="100" y1="94" y2="112" stroke="#a16207" strokeWidth="3" />
    </svg>
  );
}

/** 10 cm ごとに 色を かえた テープ。cm は 長さ（1 m = 100 cm の わくの 上に） */
export function MeterTape({ cm }: { cm: number }) {
  const max = Math.max(100, Math.ceil(cm / 100) * 100);
  const segs = Math.ceil(cm / 10);
  const W = 600, pad = 10, unit = (W - 2 * pad) / max;
  return (
    <svg className="meter-tape" viewBox={`0 0 ${W} 96`} width="100%" role="img" aria-label={`テープ ${cm} cm`}>
      {Array.from({ length: segs }, (_, i) => {
        const w = Math.min(10, cm - i * 10) * unit;
        return <rect key={i} className="seg" x={pad + i * 10 * unit} y="14" width={w} height="34" fill={i % 2 ? '#fbbf24' : '#f97316'} stroke="#92400e" strokeWidth="1.5" />;
      })}
      <line x1={pad} x2={W - pad} y1="62" y2="62" stroke="#334155" strokeWidth="2" />
      {Array.from({ length: max / 10 + 1 }, (_, i) => (
        <g key={i}>
          <line x1={pad + i * 10 * unit} x2={pad + i * 10 * unit} y1="56" y2={i % 10 === 0 ? 74 : 68} stroke="#334155" strokeWidth={i % 10 === 0 ? 3 : 1.5} />
          {i % 10 === 0 && <text x={pad + i * 10 * unit} y="92" textAnchor={i === 0 ? 'start' : i === max / 10 ? 'end' : 'middle'} fontSize="18" fontWeight="700" fill="#0f172a">{i === 0 ? '0' : `${i / 10} m`}</text>}
        </g>
      ))}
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
    case 'coin': return <Coin />;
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
      return <VisualView v={{ type: 'ladder', dim: v.dim ?? 'volume' }} />;
    case 'clock':
      return <ClockFace time={v.time} label={v.label} size={220} legend={v.legend} />;
    case 'day':
      return <VisualView v={{ type: 'dayline', time: v.time, label: v.label }} />;
    case 'ruler':
      return <div className="l-ruler"><Ruler fromMm={v.from} toMm={v.to} startMm={v.start} endMm={v.end} item={v.item} /></div>;
    case 'meter':
      return <div className="l-ruler"><MeterTape cm={v.cm} /></div>;
  }
}

/** 入れた あとの かさの 読み（画面に 出す。テスト用に のこす） */
export const pourReading = tapReading;

function toolOf(step: TapStep): { pic: React.ReactNode; name: string; aria: string } {
  if (step.t === 'pour') {
    const name = step.from === 'dL' ? '1 dL ます' : '10 mL の スプーン';
    return { pic: step.from === 'dL' ? <MasuDL fill={10} size={1.2} /> : <Spoon />, name, aria: `${name}で 入れる` };
  }
  if (step.t === 'clock') return { pic: <span className="tool-emoji" aria-hidden="true">⏩</span>, name: '5分 すすめる', aria: '長い はりを 5分 すすめる' };
  if (step.unit === 'mm') return { pic: <span className="tool-emoji" aria-hidden="true">➕</span>, name: '1 mm のばす', aria: 'テープを 1 mm のばす' };
  return { pic: <span className="tool-tape" aria-hidden="true" />, name: '10 cm つなぐ', aria: '10 cm の テープを つなぐ' };
}

function countText(step: TapStep, n: number): string {
  if (step.t === 'pour') return overflow(step, n) ? 'あふれた！' : n ? haiText(n) : '0';
  if (step.t === 'clock') return `${n * 5}分 すすんだ`;
  return `${n}かい`;
}

/**
 * タップして くり返す あそび（ますで 入れる・時計の はりを すすめる・テープを のばす）。
 * onPour：タップした 回数（ふえた あと）を つたえる
 */
export function PourPlay({ step, count, onPour, fx, locked = false }: { step: TapStep; count: number; onPour: (n: number) => void; fx: (ms: number) => number; locked?: boolean }) {
  const cap = tapCap(step);
  // タップするたびに すぐ 1回 ふやす（はやく タップしても 数は へらない）。うごく 絵は その たびに やりなおす
  const [anim, setAnim] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const full = count >= cap || locked;
  const spill = overflow(step, count);
  const pour = () => {
    if (full) return;
    sound.unlock();
    sound.se(step.t === 'pour' ? 'pour' : 'tap');
    onPour(count + 1);
    setAnim((x) => x + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnim(0), fx(560));
  };
  const tool = toolOf(step);
  let target: React.ReactNode = null;
  if (step.t === 'pour') {
    target = (
      <div className={`pour-target ${spill ? 'spill' : ''}`}>
        <span key={anim} className="pour-stream" aria-hidden="true" />
        {spill && <span className="spill-drops" aria-hidden="true">💦</span>}
        <div className="l-row tight">
          {Array.from({ length: step.base ?? 0 }, (_, i) => <MasuL key={i} fill={10} size={1.4} />)}
          {step.into === 'L' && <MasuL fill={count} size={1.4} />}
          {step.into === 'dL' && <MasuDL fill={count} size={1.6} />}
          {step.into === 'milk' && <MilkPack fill={count} size={1.3} see />}
        </div>
      </div>
    );
  } else if (step.t === 'clock') {
    target = <div className="tap-clock"><ClockFace time={clockAt(step, count)} size={240} /></div>;
  } else if (step.unit === 'mm') {
    const to = (step.base ?? 0) >= 20 ? 50 : 20;
    target = <div className="l-ruler tap-ruler"><Ruler fromMm={0} toMm={to} startMm={0} endMm={Math.max(0.3, tapeMm(step, count))} item="" /></div>;
  } else {
    target = <div className="l-ruler tap-ruler"><MeterTape cm={tapeMm(step, count) / 10} /></div>;
  }
  return (
    <div className={`pour-play tap-${step.t} ${anim ? 'pouring' : ''}`} style={{ ['--pour-ms' as string]: `${fx(560)}ms` }}>
      <button type="button" className="btn pour-tool" onClick={pour} disabled={full} aria-label={tool.aria}>
        <span key={anim} className="pour-tool-pic">{tool.pic}</span>
        <span className="pour-tool-label">{nb(tool.name)}</span>
        <span className="pour-tap">{spill ? 'あふれた！' : full && !locked ? 'これ いじょうは むり' : 'タップ'}</span>
      </button>
      {target}
      <p className="pour-read" aria-live="polite">
        <span className="pour-count">{countText(step, count)}</span>
        <span className="pour-amount">{nb(tapReading(step, count))}</span>
      </p>
    </div>
  );
}
