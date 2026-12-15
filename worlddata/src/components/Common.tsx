import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../app/context';
import { canGoBack, href } from '../app/router';
import { conditionText, formatValue } from '../data/format';
import type { RoundResult, Topic } from '../game/battle/types';
import { Flag } from './Card';
import { t } from '../i18n/lang';

// prevBack：アプリ内に直前の画面があればそこへ戻る（無ければ back へ）。
export function TopBar({ title, back = '/', right, prevBack = false }: { title: string; back?: string | null; right?: ReactNode; prevBack?: boolean }) {
  const onBack = (e: MouseEvent) => {
    if (prevBack && canGoBack()) {
      e.preventDefault();
      window.history.back();
    }
  };
  return (
    <header className="topbar">
      {back !== null ? <a className="back" href={href(back)} aria-label={t('戻る', 'Back')} onClick={onBack} data-testid="topbar-back">‹</a> : <span className="back-spacer" />}
      <h1>{title}</h1>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
  if (!open) return null;
  // body 直下に描画する。トップバー（backdrop-filter あり）の中に置くと、position: fixed が
  // トップバーの枠を基準にしてしまい、モーダルが画面全体に広がらないため
  return createPortal(
    <div className="modal-back" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('閉じる', 'Close')}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** 締め切り（エポックミリ秒）までの残り秒数。締め切りがなければ null */
export function useCountdown(deadline: number | null | undefined): number | null {
  const calc = () => (deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : null);
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (!deadline) return;
    const id = window.setInterval(() => setLeft(calc()), 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  return left;
}

/** 残り時間の表示（10秒以下で赤く点滅） */
export function TimerBadge({ left, label }: { left: number | null; label?: string }) {
  if (left === null) return null;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className={`timer-badge ${left <= 10 ? 'hurry' : ''}`} role="timer" aria-live={left <= 10 ? 'assertive' : 'off'} data-testid="turn-timer">
      ⏱ {label ? <span className="timer-label">{label}</span> : null}<b>{mm}:{ss}</b>
    </div>
  );
}

/** 全7ラウンドのお題一覧（結果があれば勝敗も表示） */
export function TopicList({ topics, current, results, names }: { topics: Topic[]; current?: number; results?: RoundResult[]; names?: [string, string] }) {
  const { data } = useApp();
  return (
    <ol className="topic-list">
      {topics.map((tp, i) => {
        const s = data.stat(tp.statId);
        const r = results?.find((x) => x.round === i);
        return (
          <li key={i} className={`${i === current ? 'current' : ''} ${r ? 'done' : ''}`}>
            <span className="topic-no">R{i + 1}</span>
            <span className="topic-name">
              {s.ja}
              <span className="topic-cat">{data.categoryJa(s.cat)}</span>
            </span>
            <span className={`cond ${tp.reverse ? 'rev' : ''}`}>{tp.reverse ? '▼ ' : '▲ '}{conditionText(s, tp.reverse)}</span>
            {r && names && (
              <span className="topic-result">
                <Flag iso={r.cards[0]} className="flag-xs" /> {formatValue(r.values[0], s.unit)}
                <b> {r.winner === null ? '△' : r.winner === 0 ? '○−●' : '●−○'} </b>
                <Flag iso={r.cards[1]} className="flag-xs" /> {formatValue(r.values[1], s.unit)}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** 数値のカウントアップ */
export function useCountUp(target: number, ms: number, start: boolean): number {
  const [v, setV] = useState(ms > 0 ? 0 : target);
  const raf = useRef(0);
  useEffect(() => {
    if (!start) return;
    if (ms <= 0) { setV(target); return; }
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setV(target * e);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, ms, start]);
  return v;
}

/**
 * 2つの値の比較バー。負の値を含む場合は0を中心にした左右のバーで表示し、
 * 単純な棒の長さで誤解を与えないようにする。
 */
export function CompareBars({ items, unit, reverse, animate = 0, winner }: {
  items: { label: ReactNode; value: number; iso?: string }[];
  unit: string;
  reverse?: boolean;
  animate?: number;
  winner?: number | null;
}) {
  const [go, setGo] = useState(animate <= 0);
  useEffect(() => {
    if (animate > 0) {
      const id = requestAnimationFrame(() => setGo(true));
      return () => cancelAnimationFrame(id);
    }
  }, [animate]);
  const hasNeg = items.some((i) => i.value < 0);
  const maxAbs = Math.max(...items.map((i) => Math.abs(i.value)), 1e-12);
  return (
    <div className={`compare ${hasNeg ? 'diverging' : ''}`} data-reverse={reverse ? 'true' : 'false'}>
      {items.map((it, idx) => {
        const pct = (Math.abs(it.value) / maxAbs) * (hasNeg ? 50 : 100);
        const style = hasNeg
          ? { width: `${go ? pct : 0}%`, [it.value < 0 ? 'right' : 'left']: '50%', transitionDuration: `${animate}ms` }
          : { width: `${go ? Math.max(pct, 0.8) : 0}%`, transitionDuration: `${animate}ms` };
        return (
          <div key={idx} className={`compare-row ${winner === idx ? 'win' : ''}`}>
            <div className="compare-label">
              {it.iso && <Flag iso={it.iso} className="flag-xs" />} {it.label}
              {winner === idx && <span className="win-mark">WIN</span>}
            </div>
            <div className="compare-track">
              {hasNeg && <span className="zero-line" aria-hidden="true" />}
              <span className={`compare-bar p${idx} ${it.value < 0 ? 'neg' : ''}`} style={style} />
            </div>
            <CountValue value={it.value} unit={unit} ms={animate} />
          </div>
        );
      })}
      {hasNeg && <div className="compare-note">{t('0を中心に、右がプラス・左がマイナス', 'Centered on 0: right is positive, left is negative')}</div>}
    </div>
  );
}

function CountValue({ value, unit, ms }: { value: number; unit: string; ms: number }) {
  const v = useCountUp(value, ms, true);
  // カウント中は概数、終了時は正式な表示
  return <div className="compare-value">{formatValue(ms > 0 && v !== value ? v : value, unit)}</div>;
}

export function Loading({ text }: { text?: string }) {
  return <div className="loading"><div className="spinner" />{text ?? t('読み込み中…', 'Loading…')}</div>;
}
