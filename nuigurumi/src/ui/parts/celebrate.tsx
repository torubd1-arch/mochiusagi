// お祝いの演出（お迎え・親友のハート）
import { useEffect, useMemo, useState } from 'react';
import type { Plush } from '../../data/types';
import { PlushPhoto } from './common';
import type { Celebration } from '../../logic/calendar';
import { useSound } from './sound';

const COLORS = ['#f7a5b8', '#ffd86b', '#9fd8b4', '#a9cdf2', '#d3b6ee', '#ffb98a'];

export function Confetti({ n = 40, hearts = false }: { n?: number; hearts?: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => ({
        left: (i * 37) % 100,
        delay: ((i * 13) % 20) / 10,
        dur: 2.4 + ((i * 7) % 10) / 6,
        color: COLORS[i % COLORS.length],
        rot: (i * 47) % 360,
        size: 8 + ((i * 5) % 9),
      })),
    [n],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className={hearts ? 'heart-piece' : 'piece'}
          style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, background: hearts ? undefined : p.color, color: p.color, width: p.size, height: hearts ? undefined : p.size * 0.6, fontSize: hearts ? p.size * 2 : undefined, transform: `rotate(${p.rot}deg)` }}
        >
          {hearts ? '♥' : ''}
        </span>
      ))}
    </div>
  );
}

/** 新しいなかまが村にやってきた！ */
export function WelcomeOverlay({ plush, villageName, onClose }: { plush: Plush; villageName: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 9000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className="celebrate" role="dialog" aria-label="おむかえ" onClick={onClose}>
      <Confetti />
      <div className="celebrate-card">
        <p className="celebrate-small">{villageName}に</p>
        <p className="celebrate-big">新しい なかまが<br />やってきた！</p>
        <div className="welcome-photo">
          <PlushPhoto plush={plush} round thumb={false} />
          <span className="sparkle s1">✦</span>
          <span className="sparkle s2">✧</span>
          <span className="sparkle s3">✦</span>
        </div>
        <p className="welcome-name">ようこそ、{plush.name}！</p>
        <p className="welcome-no">村人ばんごう No.{plush.residentNo}</p>
        <button className="btn primary">よろしくね</button>
      </div>
    </div>
  );
}

/** 親友になった！ のハート */
export function HeartOverlay({ a, b, label, onClose }: { a: Plush | undefined; b: Plush | undefined; label: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3600);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className="celebrate hearts" onClick={onClose} role="dialog" aria-label={label}>
      <Confetti n={26} hearts />
      <div className="celebrate-card">
        <div className="pair">
          <PlushPhoto plush={a} round />
          <span className="big-heart">♥</span>
          <PlushPhoto plush={b} round />
        </div>
        <p className="celebrate-big">{label}</p>
      </div>
    </div>
  );
}

/** 今日は おたんじょう日！（アプリを ひらいたとき 1 日 1 回） */
export function BirthdayOverlay({ list, onClose, onCard }: { list: Celebration[]; onClose: () => void; onCard: (c: Celebration) => void }) {
  const play = useSound();
  const [burst, setBurst] = useState(0);
  const [i, setI] = useState(0);
  const c = list[i];
  return (
    <div className="celebrate birthday" role="dialog" aria-label="おいわい">
      <Confetti key={burst} n={burst ? 70 : 44} />
      <div className="celebrate-card">
        <div className="cake" aria-hidden="true">
          <span className="candle" />
          <span className="candle" />
          <span className="candle" />
        </div>
        <p className="celebrate-small">{c.kind === 'birthday' ? '今日は' : `おうちに 来て ${c.years}年`}</p>
        <p className="celebrate-big">
          {c.plush.name}の
          <br />
          {c.kind === 'birthday' ? 'おたんじょう日！' : 'きねん日！'}
        </p>
        <div className="welcome-photo">
          <PlushPhoto plush={c.plush} round thumb={false} />
          <span className="sparkle s1">✦</span>
          <span className="sparkle s2">✧</span>
          <span className="sparkle s3">✦</span>
        </div>
        <p className="welcome-name">おめでとう！</p>
        <div className="btnrow wrap center">
          <button
            className="btn primary"
            data-testid="celebrate-btn"
            onClick={() => {
              play('celebrate');
              setBurst((b) => b + 1);
            }}
          >
            🎉 おいわいする
          </button>
          <button className="btn" onClick={() => onCard(c)}>
            カードを 作る
          </button>
        </div>
        <div className="btnrow center">
          {list.length > 1 && i < list.length - 1 ? (
            <button className="btn link" onClick={() => setI(i + 1)}>
              つぎの 子（{i + 2}/{list.length}）
            </button>
          ) : (
            <button className="btn link" onClick={onClose} data-testid="celebrate-close">
              とじる
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
