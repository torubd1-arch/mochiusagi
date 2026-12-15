// 図：ビーカー・ます・棒・時計・ものさし・場面・単位のはしご。量の比が正しくなるように描く
import { useRef } from 'react';
import type { Visual } from '../core/question';
import { fmtClock12, handAngles, type ClockTime } from '../core/units';

export function VisualView({ v, small = false }: { v: Visual; small?: boolean }) {
  switch (v.type) {
    case 'beakers': return <Beakers items={v.items} />;
    case 'pour': return <Pour small={v.small} count={v.count} big={v.big} />;
    case 'bars': return <Bars items={v.items} />;
    case 'clock': return <ClockFace time={v.time} label={v.label} size={small ? 150 : 250} />;
    case 'clocks': return <div className="vis-row">{v.items.map((it, i) => <ClockFace key={i} time={it.time} label={it.label} size={190} />)}</div>;
    case 'ruler': return <Ruler {...v} />;
    case 'scene': return <div className="vis-scene"><span className="scene-emoji" aria-hidden="true">{v.emoji}</span><span>{v.caption}</span></div>;
    case 'ladder': return <Ladder dim={v.dim} />;
  }
}

/** 同じ形のビーカー。いちばん多いものを 8割の高さにして比例させる */
export function Beakers({ items }: { items: { label: string; mL: number }[] }) {
  const max = Math.max(...items.map((i) => i.mL));
  return (
    <div className="vis-row" role="img" aria-label={items.map((i) => i.label).join(' と ')}>
      {items.map((it, i) => {
        const h = Math.max(1.5, (it.mL / max) * 80);
        return (
          <figure key={i} className="beaker">
            <svg viewBox="0 0 80 110" width="96" height="132" aria-hidden="true">
              <rect x="10" y={100 - h} width="60" height={h} fill="#38bdf8" opacity="0.85" />
              <path d="M8 8 V100 Q8 104 12 104 H68 Q72 104 72 100 V8" fill="none" stroke="#334155" strokeWidth="3" />
              {[20, 40, 60, 80].map((y) => <line key={y} x1="56" x2="72" y1={100 - y} y2={100 - y} stroke="#94a3b8" strokeWidth="1.5" />)}
            </svg>
            <figcaption>{it.label}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

function Pour({ small, count, big }: { small: string; count: number; big: string }) {
  return (
    <div className="vis-pour" role="img" aria-label={`${small} が ${count}こで ${big}`}>
      <div className="cups">
        {Array.from({ length: count }, (_, i) => (
          <svg key={i} viewBox="0 0 30 36" width="30" height="36" aria-hidden="true">
            <path d="M3 3 L6 33 H24 L27 3" fill="#bae6fd" stroke="#334155" strokeWidth="2" />
          </svg>
        ))}
        <div className="cup-label">{small} × {count}</div>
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

function Bars({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(...items.map((i) => i.value));
  return (
    <div className="vis-bars" role="img" aria-label={items.map((i) => i.label).join(' と ')}>
      {items.map((it, i) => (
        <div key={i} className="bar-row">
          <span className="bar-label">{it.label}</span>
          <span className="bar-track"><span className="bar" style={{ width: `${Math.max(0.6, (it.value / max) * 100)}%` }} /></span>
        </div>
      ))}
    </div>
  );
}

export function ClockFace({ time, label, size = 190, children }: { time: ClockTime; label?: string; size?: number; children?: React.ReactNode }) {
  const a = handAngles(time);
  return (
    <figure className="clock-fig">
      <svg viewBox="-100 -100 200 200" width={size} height={size} role="img" aria-label={`とけい ${label ?? ''}`}>
        <circle r="95" fill="#fff" stroke="#334155" strokeWidth="5" />
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} y1={-88} y2={i % 5 === 0 ? -76 : -83} stroke="#334155" strokeWidth={i % 5 === 0 ? 3 : 1.2} transform={`rotate(${i * 6})`} />
        ))}
        {Array.from({ length: 12 }, (_, i) => {
          const n = i + 1;
          const r = (n * 30 * Math.PI) / 180;
          return <text key={n} x={Math.sin(r) * 62} y={-Math.cos(r) * 62 + 7} textAnchor="middle" fontSize="20" fontWeight="700" fill="#0f172a">{n}</text>;
        })}
        <line y2={-44} stroke="#0f172a" strokeWidth="8" strokeLinecap="round" transform={`rotate(${a.hour})`} />
        <line y2={-72} stroke="#2563eb" strokeWidth="5" strokeLinecap="round" transform={`rotate(${a.minute})`} />
        <circle r="6" fill="#0f172a" />
        {children}
      </svg>
      {label && <figcaption>{label}</figcaption>}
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
