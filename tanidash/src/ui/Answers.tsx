// こたえる部品：3択・くらべる・ならべる・かずを いれる・時計あわせ
import { useState } from 'react';
import type { ClockSetQ, CompareQ, NumberQ, OrderQ, ChoiceQ, Question, Response } from '../core/question';
import { UNIT_READING, type ClockTime, type Unit } from '../core/units';
import { ClockSetter, UnitIcon, VisualView } from './Visuals';
import { nb } from './text';

interface Props<Q> {
  q: Q;
  disabled: boolean;
  /** 解説のあと、正しい答えを しめす */
  reveal: boolean;
  onAnswer: (r: Response) => void;
  /** 単位の絵を ボタンに そえる（絵なしの だんかいでは false） */
  icons?: boolean;
}

const METRIC: Unit[] = ['L', 'dL', 'mL', 'm', 'cm', 'mm'];
/** 「3 dL」「デシリットル」「dL」のような 1つの単位だけの ラベルなら その単位 */
export function unitOfLabel(label: string): Unit | null {
  const m = /^(?:\d+\s?)?(L|dL|mL|m|cm|mm)$/.exec(label.trim());
  if (m) return m[1] as Unit;
  return METRIC.find((u) => UNIT_READING[u] === label.trim()) ?? null;
}

/** ラベルの まえに 単位の 小さな絵 */
function Labeled({ label, icons }: { label: string; icons?: boolean }) {
  const u = icons ? unitOfLabel(label) : null;
  return (
    <span className={`lab ${u ? 'with-icon' : ''}`}>
      {u && <span className="lab-icon" aria-hidden="true"><UnitIcon u={u} scale={u === 'm' ? 0.55 : u === 'L' ? 0.6 : 0.8} /></span>}
      <span>{nb(label)}</span>
    </span>
  );
}

export function AnswerArea(p: Props<Question>) {
  switch (p.q.kind) {
    case 'choice': return <Choice {...(p as Props<ChoiceQ>)} />;
    case 'compare': return <Compare {...(p as Props<CompareQ>)} />;
    case 'order': return <Order key={p.q.id} {...(p as Props<OrderQ>)} />;
    case 'number': return <NumberPad key={p.q.id} {...(p as Props<NumberQ>)} />;
    case 'clockSet': return <ClockSet key={p.q.id} {...(p as Props<ClockSetQ>)} />;
  }
}

function Choice({ q, disabled, reveal, onAnswer, icons }: Props<ChoiceQ>) {
  return (
    <div className={`choices ${q.choices.some((c) => c.visual) ? 'pictures' : ''}`}>
      {q.choices.map((c, i) => (
        <button
          key={i}
          type="button"
          className={`btn choice ${reveal && i === q.answer ? 'is-answer' : ''}`}
          disabled={disabled}
          onClick={() => onAnswer({ kind: 'choice', index: i })}
          aria-label={c.label}
        >
          {c.visual ? <VisualView v={c.visual} small /> : <Labeled label={c.label} icons={icons} />}
          {reveal && i === q.answer && <span className="mark" aria-hidden="true">◎</span>}
        </button>
      ))}
    </div>
  );
}

function Compare({ q, disabled, reveal, onAnswer, icons }: Props<CompareQ>) {
  const opts: { side: 'left' | 'same' | 'right'; label: string; cls: string }[] = [
    { side: 'left', label: q.left, cls: 'side' },
    { side: 'same', label: 'おなじ', cls: 'same' },
    { side: 'right', label: q.right, cls: 'side' },
  ];
  return (
    <div className="compare">
      {opts.map((o) => (
        <button
          key={o.side}
          type="button"
          className={`btn cmp ${o.cls} ${reveal && q.answer === o.side ? 'is-answer' : ''}`}
          disabled={disabled}
          onClick={() => onAnswer({ kind: 'compare', side: o.side })}
          aria-label={o.side === 'same' ? 'おなじ' : `${o.side === 'left' ? 'ひだり' : 'みぎ'} ${o.label}`}
        >
          {o.side !== 'same' && <span className="cmp-dir" aria-hidden="true">{o.side === 'left' ? '◀ ひだり' : 'みぎ ▶'}</span>}
          <span className="cmp-val">{o.side === 'same' ? nb(o.label) : <Labeled label={o.label} icons={icons} />}</span>
          {reveal && q.answer === o.side && <span className="mark" aria-hidden="true">◎</span>}
        </button>
      ))}
    </div>
  );
}

function Order({ q, disabled, reveal, onAnswer, icons }: Props<OrderQ>) {
  const [picked, setPicked] = useState<number[]>([]);
  const shown = reveal ? q.answer : picked;
  const tap = (i: number) => {
    if (disabled) return;
    const at = picked.indexOf(i);
    if (at >= 0) {
      setPicked(picked.slice(0, at)); // そこから あとを とりけす
      return;
    }
    const next = [...picked, i];
    setPicked(next);
    if (next.length === q.items.length) {
      onAnswer({ kind: 'order', order: next });
      setPicked([]);
    }
  };
  return (
    <div className="order">
      <div className="order-items">
        {q.items.map((it, i) => {
          const n = shown.indexOf(i);
          return (
            <button key={i} type="button" className={`btn order-item ${n >= 0 ? 'picked' : ''}`} disabled={disabled} onClick={() => tap(i)}
              aria-label={`${it}${n >= 0 ? `（${n + 1}ばんめ）` : ''}`} aria-pressed={n >= 0}>
              <span className="badge" aria-hidden="true">{n >= 0 ? n + 1 : '・'}</span>
              <Labeled label={it} icons={icons} />
            </button>
          );
        })}
      </div>
      <p className="hint">{reveal ? nb(`こたえ：${q.answer.map((i) => q.items[i]).join(' → ')}`) : 'もういちど タップすると とりけせるよ'}</p>
    </div>
  );
}

function NumberPad({ q, disabled, reveal, onAnswer }: Props<NumberQ>) {
  const [s, setS] = useState('');
  const text = reveal ? String(q.answer) : s;
  const push = (d: string) => !disabled && setS((x) => (x.length >= 5 ? x : (x === '0' ? d : x + d)));
  return (
    <div className="numpad">
      <div className="num-line" aria-live="polite">
        {q.before && <span>{nb(q.before)}</span>}
        <span className={`num-box ${reveal ? 'is-answer' : ''}`} aria-label="こたえの かず">{text || '　'}</span>
        <span>{q.after}</span>
      </div>
      <div className="keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className="btn key" disabled={disabled} onClick={() => push(d)}>{d}</button>
        ))}
        <button type="button" className="btn key sub" disabled={disabled} onClick={() => setS((x) => x.slice(0, -1))} aria-label="1もじ けす">けす</button>
        <button type="button" className="btn key" disabled={disabled} onClick={() => push('0')}>0</button>
        <button
          type="button"
          className="btn key ok"
          disabled={disabled || s === ''}
          onClick={() => {
            onAnswer({ kind: 'number', value: Number(s) });
            setS('');
          }}
        >
          OK
        </button>
      </div>
    </div>
  );
}

function ClockSet({ q, disabled, reveal, onAnswer }: Props<ClockSetQ>) {
  const [t, setT] = useState<ClockTime>({ ...q.start });
  return (
    <div className="clockset">
      <ClockSetter value={reveal ? q.target : t} onChange={(x) => !disabled && setT(x)} step={q.step} />
      <button type="button" className="btn primary" disabled={disabled} onClick={() => onAnswer({ kind: 'clockSet', time: t })}>これで OK</button>
    </div>
  );
}
