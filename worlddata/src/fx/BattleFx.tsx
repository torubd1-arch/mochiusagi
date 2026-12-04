// 対戦の開始演出（暗転 → 名前が左右から → 激突 → VS → WORLD DATA BATTLE）。
// タップで飛ばせる。演出は見せ方だけで、対戦の状態には触らない。
import { useEffect, useState } from 'react';
import { sound } from '../audio/sound';
import type { BattleState } from '../game/battle/types';
import { modeDef } from '../game/battle/topics';
import { t } from '../i18n/lang';

const CPU_LABEL = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD' } as const;

export function BattleOpening({ s, scale, onDone }: { s: BattleState; scale: number; onDone: () => void }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (scale <= 0) {
      onDone();
      return;
    }
    sound.play('opening');
    const clash = window.setTimeout(() => sound.play('clash'), 950 * scale);
    const end = window.setTimeout(() => setDone(true), 2700 * scale);
    return () => { window.clearTimeout(clash); window.clearTimeout(end); };
    // 開始時に一度だけ再生する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (done) onDone();
  }, [done, onDone]);
  if (scale <= 0) return null;
  const skip = () => setDone(true);
  return (
    <div className="fx-opening" data-testid="battle-opening" onClick={skip} role="presentation">
      <div className="op-globe" aria-hidden="true">🌏</div>
      <div className="op-names">
        <span className="op-name l">{s.players[0].name}</span>
        <div className="op-clash" aria-hidden="true" />
        <span className="op-vs">VS</span>
        <span className="op-name r">{s.players[1].name}</span>
      </div>
      <div className="op-mode">{modeDef(s.mode).ja}</div>
      {s.kind === 'cpu' && s.cpuLevel && <div className="op-cpu">{t('CPU レベル：', 'CPU level: ')}{CPU_LABEL[s.cpuLevel]}</div>}
      <div className="op-brand">WORLD DATA BATTLE</div>
      <div className="op-skip">{t('タップでスキップ', 'Tap to skip')}</div>
    </div>
  );
}
