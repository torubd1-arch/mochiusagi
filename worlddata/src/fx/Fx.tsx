// バトル演出の共通部品：カットイン・パーティクル・紙吹雪。
// 演出は見せ方だけを担当し、勝敗やスコアには一切関与しない。
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useFxLevel } from '../app/context';

export type CutInTone = 'gold' | 'blue' | 'red' | 'rainbow' | 'plain' | 'draw' | 'lose';

/** 演出レベルに加えて、OSの「視差効果を減らす」設定を尊重する */
export function useFx(): { scale: number; mul: number; reduced: boolean } {
  const level = useFxLevel();
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return reduced ? { scale: level.scale * 0.5, mul: 0, reduced } : { ...level, reduced };
}

/** 画面全体の演出レベルを <html data-fx> に反映する（CSS の省略に使う） */
export function useDocFx(scale: number): void {
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.fx = scale === 0 ? 'off' : scale < 1 ? 'low' : 'full';
    return () => { delete el.dataset.fx; };
  }, [scale]);
}

interface CutInProps {
  title: string;
  sub?: string;
  tone?: CutInTone;
  /** 表示時間（ミリ秒。演出レベルで縮めた後の値） */
  ms: number;
  /** true のとき画面全体で受け止め、タップで飛ばせる。false は操作を妨げない（非ブロッキング） */
  blocking?: boolean;
  onDone?: () => void;
  testId?: string;
}

/** 大きな文字のカットイン。ms 経過かタップで onDone */
export function CutIn({ title, sub, tone = 'gold', ms, blocking = false, onDone, testId }: CutInProps) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (ms <= 0) {
      done.current?.();
      return;
    }
    const id = window.setTimeout(() => done.current?.(), ms);
    return () => window.clearTimeout(id);
  }, [ms]);
  if (ms <= 0) return null;
  return (
    <div
      className={`fx-cutin tone-${tone} ${blocking ? 'blocking' : ''}`}
      style={{ '--fx-ms': `${ms}ms` } as CSSProperties}
      onClick={blocking ? () => done.current?.() : undefined}
      data-testid={testId}
      role="status"
      aria-live="polite"
    >
      <div className="fx-cutin-inner">
        <CutInTitle title={title} />
        {sub && <div className="fx-cutin-sub">{sub}</div>}
      </div>
    </div>
  );
}

/**
 * カットインの大見出し。長い英字（OVERWHELMING WIN など）は単語の途中で折り返さず、
 * 一番長い単語が1行に収まる大きさまで文字を小さくする（--longest で CSS が計算）。
 */
function CutInTitle({ title }: { title: string }) {
  const words = title.split(' ');
  const longest = Math.max(...words.map((w) => [...w].length));
  if (title.length <= 9 || words.length < 2) return <div className={`fx-cutin-title ${title.length > 9 ? 'long' : ''}`}>{title}</div>;
  return (
    <div className="fx-cutin-title long words" style={{ '--longest': longest } as CSSProperties}>
      {words.map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span className="w">{w}</span></Fragment>)}
    </div>
  );
}

const GOLD = ['#ffd84a', '#fff3b0', '#ffb300', '#ffffff'];

/** 中心から放射状に散るパーティクル。count は演出レベル込みの最終数 */
export function Burst({ count, colors = GOLD, spread = 300, ms = 1400, origin = 'center' }: { count: number; colors?: string[]; spread?: number; ms?: number; origin?: 'center' | 'top' }) {
  const [parts] = useState(() => Array.from({ length: Math.max(0, Math.round(count)) }, (_, i) => {
    const a = Math.random() * Math.PI * 2;
    const d = spread * (0.4 + Math.random() * 0.6);
    return { i, dx: Math.cos(a) * d, dy: Math.sin(a) * d, rot: Math.random() * 720 - 360, c: colors[i % colors.length], size: 4 + Math.random() * 7, delay: Math.random() * 150 };
  }));
  return (
    <div className={`fx-burst origin-${origin}`} aria-hidden="true">
      {parts.map((p) => (
        <span
          key={p.i}
          className="fx-particle"
          style={{
            '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`,
            background: p.c, width: p.size, height: p.size,
            animationDelay: `${p.delay}ms`, animationDuration: `${ms}ms`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** 上から降る紙吹雪。勝利の最終演出に使う */
export function Confetti({ count, ms = 3200 }: { count: number; ms?: number }) {
  const [parts] = useState(() => Array.from({ length: Math.max(0, Math.round(count)) }, (_, i) => ({
    i,
    left: Math.random() * 100,
    drift: Math.random() * 120 - 60,
    rot: Math.random() * 900 - 450,
    delay: Math.random() * 900,
    dur: ms * (0.6 + Math.random() * 0.4),
    c: GOLD[i % GOLD.length],
    w: 6 + Math.random() * 6,
  })));
  return (
    <div className="fx-confetti" aria-hidden="true">
      {parts.map((p) => (
        <span
          key={p.i}
          className="fx-paper"
          style={{
            left: `${p.left}%`, background: p.c, width: p.w, height: p.w * 0.45,
            '--drift': `${p.drift}px`, '--rot': `${p.rot}deg`,
            animationDelay: `${p.delay}ms`, animationDuration: `${p.dur}ms`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}
