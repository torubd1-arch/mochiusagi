// 図：ビーカー・ます・棒・時計・ものさし・場面・単位のはしご。量の比が正しくなるように描く
import { furiState } from '../furi/furi';
import { useRef } from 'react';
import type { UnitGroup, Visual } from '../core/question';
import { fmtClock12, fmtPart, handAngles, toMin, UNIT_READING, type ClockTime, type Unit } from '../core/units';
import { nb } from './text';

/** explain：解説の中の絵（時計に「みじかい はり・ながい はり」の説明をつける など） */
export function VisualView({ v, small = false, explain = false }: { v: Visual; small?: boolean; explain?: boolean }) {
  switch (v.type) {
    case 'beakers': return <Beakers items={v.items} />;
    case 'pour': return <Pour small={v.small} count={v.count} big={v.big} masked={v.masked} />;
    case 'bars': return <Bars items={v.items} />;
    case 'clock': return <ClockFace time={v.time} label={v.label} size={small ? 150 : explain ? 220 : 250} legend={explain} />;
    case 'clocks': return <div className="vis-row">{v.items.map((it, i) => <ClockFace key={i} time={it.time} label={it.label} size={explain ? 160 : 190} />)}</div>;
    case 'ruler': return <Ruler {...v} />;
    case 'scene': return <div className="vis-scene"><span className="scene-emoji" aria-hidden="true">{v.emoji}</span><span>{nb(v.caption)}</span></div>;
    case 'ladder': return <Ladder dim={v.dim} />;
    case 'units': return <UnitsView left={v.left} right={v.right} caption={v.caption} list={v.list} masked={v.masked} />;
    case 'unitCards': return <UnitCards units={v.units} highlight={v.highlight} hide={v.hide} />;
    case 'dayline': return <DayLine time={v.time} label={v.label} />;
    case 'clockSpan': return <ClockSpan from={v.from} to={v.to} label={v.label} />;
  }
}

// ---- 単位の絵 ----

/** 単位1つぶんの絵（オリジナルの SVG） */
/** 時計の円を frac（0〜1）だけ ぬった絵（1時間 = ぜんぶ） */
function pie(frac: number) {
  const f = Math.max(0, Math.min(1, frac));
  if (f >= 1) return <circle cx="20" cy="20" r="15" fill="#c4b5fd" />;
  const a = f * 2 * Math.PI;
  const x = 20 + Math.sin(a) * 15, y = 20 - Math.cos(a) * 15;
  return <path d={`M20 20 L20 5 A15 15 0 ${f > 0.5 ? 1 : 0} 1 ${x} ${y} Z`} fill="#c4b5fd" />;
}

export function UnitIcon({ u, scale = 1, frac = 1 }: { u: Unit; scale?: number; frac?: number }) {
  const W = (w: number, h: number, body: React.ReactNode) => (
    <svg className={`uicon u-${u}`} viewBox={`0 0 ${w} ${h}`} width={w * scale} height={h * scale} aria-hidden="true">{body}</svg>
  );
  switch (u) {
    case 'L': // 1 L の パック
      return W(40, 66, <>
        <path d="M6 18 L12 4 H28 L34 18 Z" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="2" />
        <rect x="6" y="18" width="28" height="44" rx="2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" />
        <text x="20" y="46" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">1L</text>
      </>);
    case 'dL': // 1 dL の コップ
      return W(30, 36, <>
        <path d="M3 4 L7 33 H23 L27 4 Z" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="2" />
        <text x="15" y="24" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0c4a6e">dL</text>
      </>);
    case 'mL': // スプーン
      return W(30, 36, <>
        <ellipse cx="15" cy="10" rx="9" ry="7" fill="#bae6fd" stroke="#0c4a6e" strokeWidth="2" />
        <rect x="13" y="16" width="4" height="18" rx="2" fill="#94a3b8" />
      </>);
    case 'm': // 1 m の テープ
      return W(120, 22, <>
        <rect x="1" y="3" width="118" height="16" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={12 * (i + 1)} x2={12 * (i + 1)} y1="3" y2="10" stroke="#92400e" strokeWidth="1" />)}
        <text x="60" y="16" textAnchor="middle" fontSize="10" fontWeight="800" fill="#451a03">1 m</text>
      </>);
    case 'cm': // 1 cm の ブロック
      return W(24, 24, <>
        <rect x="2" y="2" width="20" height="20" rx="2" fill="#fcd34d" stroke="#92400e" strokeWidth="2" />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={2 + 2 * (i + 1)} x2={2 + 2 * (i + 1)} y1="2" y2={i === 4 ? 10 : 7} stroke="#92400e" strokeWidth="0.6" />)}
      </>);
    case 'mm':
      return W(8, 24, <rect x="2" y="2" width="4" height="20" rx="1" fill="#fde68a" stroke="#92400e" strokeWidth="1.2" />);
    case '時間':
      return W(40, 40, <>
        <circle cx="20" cy="20" r="17" fill="#fff" stroke="#5b21b6" strokeWidth="2.5" />
        {pie(1)}
        <line x1="20" y1="20" x2="20" y2="6" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="20" cy="20" r="2.5" fill="#1e1b4b" />
      </>);
    case '分':
      return W(40, 40, <>
        <circle cx="20" cy="20" r="17" fill="#fff" stroke="#5b21b6" strokeWidth="2.5" />
        {pie(frac)}
        <line x1="20" y1="20" x2="20" y2="6" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="20" cy="20" r="2.5" fill="#1e1b4b" />
      </>);
    case '日':
      return W(40, 40, <>
        <circle cx="20" cy="20" r="17" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
        <text x="20" y="26" textAnchor="middle" fontSize="16">☀</text>
      </>);
  }
}

const COMPACT: Unit[] = ['mL', '分'];

/** masked：かずを「？」に する（絵は そのまま） */
function Group({ g, masked = false }: { g: UnitGroup; masked?: boolean }) {
  const compact = g.n > 12 || COMPACT.includes(g.u);
  if (compact) {
    return (
      <div className="ugroup compact">
        <div className="uicons"><UnitIcon u={g.u} scale={g.u === '分' ? 1.6 : 1.4} frac={g.u === '分' ? g.n / 60 : 1} /></div>
        <div className="ulabel">{nb(masked ? fmtPart(g.n, g.u).replace(/\d+/g, '？') : fmtPart(g.n, g.u))}</div>
      </div>
    );
  }
  return (
    <div className="ugroup">
      <div className={`uicons ${g.u === 'm' ? 'col' : ''}`}>
        {Array.from({ length: g.n }, (_, i) => (
          <div key={i} className="uitem">
            <UnitIcon u={g.u} scale={g.u === 'mm' || g.u === 'cm' ? 1.3 : g.u === '時間' ? 1.6 : 1} />
            {g.note && <span className="unote">{nb(g.note)}</span>}
          </div>
        ))}
      </div>
      <div className="ulabel">{g.n === 1 ? nb(fmtPart(1, g.u)) : <>{nb(fmtPart(1, g.u))} が {masked ? '？' : g.n}こ</>}</div>
    </div>
  );
}

function UnitsView({ left, right, caption, list, masked }: { left: UnitGroup[]; right?: UnitGroup[]; caption?: string; list?: boolean; masked?: boolean }) {
  const side = (gs: UnitGroup[]) => gs.map((g, i) => (
    <div key={i} className="useg">
      {i > 0 && !list && <span className="uop" aria-hidden="true">＋</span>}
      <Group g={g} masked={masked} />
    </div>
  ));
  return (
    <figure className="vis-units" role="img" aria-label={caption ?? ''}>
      <div className={`urow ${list ? 'list' : ''}`}>
        {side(left)}
        {right && <><span className="uop eq" aria-hidden="true">＝</span>{side(right)}</>}
      </div>
      {caption && <figcaption className="ucap">{nb(caption)}</figcaption>}
    </figure>
  );
}

function UnitCards({ units, highlight, hide }: { units: Unit[]; highlight?: Unit; hide?: 'reading' | 'symbol' }) {
  return (
    <div className="ucards">
      {units.map((u) => (
        <div key={u} className={`ucard ${u === highlight ? 'hl' : ''}`}>
          {u === highlight && <span className="ustar" aria-hidden="true">★</span>}
          <UnitIcon u={u} scale={u === 'm' ? 0.8 : 1.2} />
          <b className="usym">{hide === 'symbol' ? '？' : u}</b>
          <span className="uread">{hide === 'reading' ? '？' : UNIT_READING[u] ?? ''}</span>
        </div>
      ))}
    </div>
  );
}

/** 1日の帯：よる0時 → 正午 → よる12時 */
function DayLine({ time, label }: { time: ClockTime; label?: string }) {
  const W = 600, L = 30, R = 30;
  const x = (min: number) => L + (min / 1440) * (W - L - R);
  const ticks = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  const tx = x(toMin(time));
  return (
    <svg className="vis-dayline" viewBox={`0 0 ${W} 150`} width="100%" role="img" aria-label={`1日の なかの ${label ?? ''}`}>
      <text x={x(360)} y="22" textAnchor="middle" fontSize="20" fontWeight="800" fill="#b45309">午前{furiState.on && <tspan fontSize="12" dx="3">ごぜん</tspan>}</text>
      <text x={x(1080)} y="22" textAnchor="middle" fontSize="20" fontWeight="800" fill="#3730a3">午後{furiState.on && <tspan fontSize="12" dx="3">ごご</tspan>}</text>
      <rect x={x(0)} y="34" width={x(720) - x(0)} height="34" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
      <rect x={x(720)} y="34" width={x(1440) - x(720)} height="34" fill="#e0e7ff" stroke="#3730a3" strokeWidth="2" />
      <text x={x(0) + 14} y="58" fontSize="16" aria-hidden="true">🌙</text>
      <text x={x(720)} y="58" textAnchor="middle" fontSize="18" aria-hidden="true">☀</text>
      <text x={x(1440) - 14} y="58" textAnchor="end" fontSize="16" aria-hidden="true">🌙</text>
      {ticks.map((h) => (
        <g key={h}>
          <line x1={x(h * 60)} x2={x(h * 60)} y1="68" y2="78" stroke="#334155" strokeWidth="2" />
          <text x={x(h * 60)} y="96" textAnchor="middle" fontSize="15" fontWeight={h === 12 ? 800 : 600} fill="#0f172a">
            {h === 12 ? '正午' : `${h % 12 === 0 && h > 0 ? 12 : h % 12}時`}
          </text>
        </g>
      ))}
      <path d={`M${tx} 72 l-9 -16 h18 z`} fill="#dc2626" transform="translate(0 -44)" />
      <line x1={tx} x2={tx} y1="30" y2="104" stroke="#dc2626" strokeWidth="3" />
      <text x={Math.min(Math.max(tx, 90), W - 90)} y="128" textAnchor="middle" fontSize="17" fontWeight="800" fill="#dc2626">
        {label ? `${label}（${fmtClock12(time)}）` : fmtClock12(time)}
      </text>
    </svg>
  );
}

/** 長い針が すすんだ ぶんを ぬった時計 */
function ClockSpan({ from, to, label }: { from: ClockTime; to: ClockTime; label: string }) {
  const d = toMin(to) - toMin(from);
  const a1 = (from.m * 6 * Math.PI) / 180;
  const a2 = a1 + (Math.min(d, 60) * 6 * Math.PI) / 180;
  const r = 80;
  const p = (a: number) => `${Math.sin(a) * r} ${-Math.cos(a) * r}`;
  const sector = d >= 60
    ? <circle r={r} fill="#fde047" opacity="0.55" />
    : <path d={`M0 0 L${p(a1)} A${r} ${r} 0 ${d > 30 ? 1 : 0} 1 ${p(a2)} Z`} fill="#fde047" opacity="0.7" />;
  return (
    <div className="vis-span">
      <ClockFace time={to} size={230} under={sector}>
        <line y2={-72} stroke="#2563eb" strokeWidth="4" strokeDasharray="6 5" opacity="0.6" transform={`rotate(${from.m * 6})`} />
      </ClockFace>
      <p className="span-cap">
        <span className="span-sw" aria-hidden="true" /> 長い はりが {fmtClock12(from)} から {fmtClock12(to)} まで <b>{nb(label)}</b> すすんだ
      </p>
    </div>
  );
}

/** 同じ形のビーカー。いちばん多いものを 8割の高さにして比例させる */
export function Beakers({ items }: { items: { label: string; mL: number; sub?: string }[] }) {
  const max = Math.max(...items.map((i) => i.mL));
  return (
    <div className="vis-row beakers" role="img" aria-label={items.map((i) => i.label).join(' と ')}>
      {items.map((it, i) => {
        const h = Math.max(1.5, (it.mL / max) * 80);
        return (
          <figure key={i} className="beaker">
            <svg viewBox="0 0 80 110" width="96" height="132" aria-hidden="true">
              <rect x="10" y={100 - h} width="60" height={h} fill="#38bdf8" opacity="0.85" />
              <path d="M8 8 V100 Q8 104 12 104 H68 Q72 104 72 100 V8" fill="none" stroke="#334155" strokeWidth="3" />
              {[20, 40, 60, 80].map((y) => <line key={y} x1="56" x2="72" y1={100 - y} y2={100 - y} stroke="#94a3b8" strokeWidth="1.5" />)}
            </svg>
            <figcaption>{nb(it.label)}{it.sub && <span className="sub">{nb(it.sub)}</span>}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

function Pour({ small, count, big, masked = false }: { small: string; count: number; big: string; masked?: boolean }) {
  return (
    <div className="vis-pour" role="img" aria-label={masked ? `${small} を なんこで ${big}？` : `${small} が ${count}こで ${big}`}>
      <div className="cups">
        {Array.from({ length: count }, (_, i) => (
          <svg key={i} viewBox="0 0 30 36" width="30" height="36" aria-hidden="true">
            <path d="M3 3 L6 33 H24 L27 3" fill="#bae6fd" stroke="#334155" strokeWidth="2" />
          </svg>
        ))}
        <div className="cup-label">{small} が {masked ? '？' : count}こ</div>
      </div>
      <span className="arrow" aria-hidden="true">➡</span>
      <div className="big-cup">
        <svg viewBox="0 0 70 90" width="80" height="100" aria-hidden="true">
          <path d="M5 5 V82 H65 V5" fill={big === '?' ? '#f1f5f9' : '#7dd3fc'} stroke="#334155" strokeWidth="3" />
        </svg>
        <div className="cup-label big">{big === '?' ? '？' : big}</div>
      </div>
    </div>
  );
}

function Bars({ items }: { items: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(...items.map((i) => i.value));
  return (
    <div className="vis-bars" role="img" aria-label={items.map((i) => i.label).join(' と ')}>
      {items.map((it, i) => (
        <div key={i} className="bar-row">
          <span className="bar-label">{nb(it.label)}{it.sub && <span className="sub">{nb(it.sub)}</span>}</span>
          <span className="bar-track"><span className="bar" style={{ width: `${Math.max(0.6, (it.value / max) * 100)}%` }} /></span>
        </div>
      ))}
    </div>
  );
}

export function ClockFace({ time, label, size = 190, children, under, legend = false }: { time: ClockTime; label?: string; size?: number; children?: React.ReactNode; under?: React.ReactNode; legend?: boolean }) {
  const a = handAngles(time);
  return (
    <figure className="clock-fig">
      <svg viewBox="-100 -100 200 200" width={size} height={size} role="img" aria-label={`とけい ${label ?? ''}`}>
        <circle r="95" fill="#fff" stroke="#334155" strokeWidth="5" />
        {under}
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} y1={-88} y2={i % 5 === 0 ? -76 : -83} stroke="#334155" strokeWidth={i % 5 === 0 ? 3 : 1.2} transform={`rotate(${i * 6})`} />
        ))}
        {Array.from({ length: 12 }, (_, i) => {
          const n = i + 1;
          const r = (n * 30 * Math.PI) / 180;
          return <text key={n} x={Math.sin(r) * 62} y={-Math.cos(r) * 62 + 7} textAnchor="middle" fontSize="20" fontWeight="700" fill="#0f172a">{n}</text>;
        })}
        {children}
        <line y2={-44} stroke="#0f172a" strokeWidth="8" strokeLinecap="round" transform={`rotate(${a.hour})`} />
        <line y2={-72} stroke="#2563eb" strokeWidth="5" strokeLinecap="round" transform={`rotate(${a.minute})`} />
        <circle r="6" fill="#0f172a" />
      </svg>
      {label && <figcaption>{nb(label)}</figcaption>}
      {legend && (
        <div className="clock-legend">
          <span><i className="hand short" aria-hidden="true" />みじかい はり（くろ）→「時」</span>
          <span><i className="hand long" aria-hidden="true" />長い はり（あお）→「分」</span>
        </div>
      )}
    </figure>
  );
}

/** 長い針をドラッグ（または ボタン）で動かす時計。長い針が 12 をこえると 時が かわる */
export function ClockSetter({ value, onChange, step, showDigital = false }: { value: ClockTime; onChange: (t: ClockTime) => void; step: number; showDigital?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const total = (value.h % 12) * 60 + value.m;
  const setTotal = (t: number) => {
    const x = ((t % 720) + 720) % 720;
    onChange({ h: Math.floor(x / 60) || 12, m: x % 60 });
  };
  const fromPointer = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    let m = Math.round(deg / 6 / step) * step;
    if (m === 60) m = 0;
    // 12 をまたいだら 時を すすめる／もどす
    let d = m - value.m;
    if (d > 30) d -= 60;
    if (d < -30) d += 60;
    if (d !== 0) setTotal(total + d);
  };
  return (
    <div className="clock-setter">
      <div
        ref={ref}
        className="clock-drag"
        onPointerDown={(e) => { dragging.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => dragging.current && fromPointer(e)}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      >
        <ClockFace time={value} size={270} />
      </div>
      <div className="clock-buttons">
        <button type="button" className="btn small" onClick={() => setTotal(total - 60)} aria-label="1時間 もどす">◀ 時</button>
        <button type="button" className="btn small" onClick={() => setTotal(total - step)} aria-label={`${step}分 もどす`}>◀ {step}分</button>
        <button type="button" className="btn small" onClick={() => setTotal(total + step)} aria-label={`${step}分 すすめる`}>{step}分 ▶</button>
        <button type="button" className="btn small" onClick={() => setTotal(total + 60)} aria-label="1時間 すすめる">時 ▶</button>
      </div>
      {showDigital && <div className="digital" aria-live="polite">{fmtClock12(value)}</div>}
    </div>
  );
}

export function Ruler({ fromMm, toMm, startMm, endMm, item }: { fromMm: number; toMm: number; startMm: number; endMm: number; item?: string }) {
  const span = toMm - fromMm;
  const W = 600;
  const pad = 20;
  const x = (mm: number) => pad + ((mm - fromMm) / span) * (W - 2 * pad);
  return (
    <svg className="vis-ruler" viewBox={`0 0 ${W} 130`} width="100%" role="img" aria-label={`ものさし ${item ?? ''}`}>
      {/* もの */}
      <rect x={x(startMm)} y="14" width={Math.max(2, x(endMm) - x(startMm))} height="30" rx="6" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
      {item && <text x={(x(startMm) + x(endMm)) / 2} y="35" textAnchor="middle" fontSize="16" fontWeight="700" fill="#451a03">{item}</text>}
      <line x1={x(startMm)} x2={x(startMm)} y1="44" y2="62" stroke="#92400e" strokeDasharray="3 2" />
      <line x1={x(endMm)} x2={x(endMm)} y1="44" y2="62" stroke="#92400e" strokeDasharray="3 2" />
      {/* ものさし */}
      <rect x="4" y="60" width={W - 8} height="64" rx="6" fill="#fef9c3" stroke="#a16207" strokeWidth="2" />
      {Array.from({ length: span + 1 }, (_, i) => {
        const mm = fromMm + i;
        const len = mm % 10 === 0 ? 24 : mm % 5 === 0 ? 16 : 9;
        return <line key={mm} x1={x(mm)} x2={x(mm)} y1="60" y2={60 + len} stroke="#422006" strokeWidth={mm % 10 === 0 ? 2 : 1} />;
      })}
      {Array.from({ length: Math.floor(span / 10) + 1 }, (_, i) => {
        const mm = fromMm + i * 10;
        return <text key={mm} x={x(mm)} y="108" textAnchor="middle" fontSize="17" fontWeight="700" fill="#422006">{mm / 10}</text>;
      })}
      <text x={W - 14} y="120" textAnchor="end" fontSize="12" fill="#422006">cm</text>
    </svg>
  );
}

function Ladder({ dim }: { dim: 'volume' | 'length' | 'time' }) {
  const rows = dim === 'volume'
    ? [['1 L', '10 dL', '1000 mL'], ['1 dL', '100 mL']]
    : dim === 'length'
      ? [['1 m', '100 cm', '1000 mm'], ['1 cm', '10 mm']]
      : [['1日', '24時間'], ['1時間', '60分']];
  return (
    <div className="vis-ladder" role="img" aria-label={rows.map((r) => r.join(' は ')).join('、')}>
      {rows.map((r, i) => (
        <div key={i} className="ladder-row">
          {r.map((t, j) => (
            <span key={j}>
              {j > 0 && <b className="eq"> = </b>}
              <span className="chip">{t}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
