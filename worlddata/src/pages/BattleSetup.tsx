import { useState } from 'react';
import { useApp } from '../app/context';
import { go, type Route } from '../app/router';
import { sound } from '../audio/sound';
import { TopBar } from '../components/Common';
import { createBattle } from '../game/battle/engine';
import { isModeAvailable, MODES } from '../game/battle/topics';
import type { CpuLevel, ModeId } from '../game/battle/types';
import { newSeed } from '../game/rng';

const LEVELS: { id: CpuLevel; ja: string; desc: string }[] = [
  { id: 'easy', ja: 'EASY', desc: 'ランダムな選択が多い' },
  { id: 'normal', ja: 'NORMAL', desc: 'レーダーチャートと得意分野を考える' },
  { id: 'hard', ja: 'HARD', desc: '7ラウンド全体で選抜と順番を最適化' },
];

export function BattleSetup({ route }: { route: Route }) {
  const { data, save, update } = useApp();
  const [kind, setKind] = useState<'pvp' | 'cpu'>(route.query.get('kind') === 'cpu' ? 'cpu' : 'pvp');
  const [names, setNames] = useState<[string, string]>(save.settings.playerNames);
  const [level, setLevel] = useState<CpuLevel>('normal');
  const [mode, setMode] = useState<ModeId>('standard');
  const [error, setError] = useState('');
  const inProgress = save.inProgress.battle && save.inProgress.battle.phase !== 'finished';

  const start = () => {
    const n0 = names[0].trim() || 'プレイヤー1';
    const n1 = kind === 'cpu' ? `CPU（${level.toUpperCase()}）` : names[1].trim() || 'プレイヤー2';
    if (kind === 'pvp' && n0 === n1) { setError('2人の名前は別々にしてください'); return; }
    try {
      const state = createBattle(data, {
        seed: newSeed(), mode, kind, cpuLevel: kind === 'cpu' ? level : undefined,
        players: [{ name: n0, isCpu: false }, { name: n1, isCpu: kind === 'cpu' }],
      });
      sound.play('confirm');
      update((d) => ({
        ...d,
        settings: { ...d.settings, playerNames: kind === 'pvp' ? [n0, n1] : [n0, d.settings.playerNames[1]] },
        inProgress: { ...d.inProgress, battle: state },
      }));
      go('/battle');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="page setup">
      <TopBar title={kind === 'cpu' ? 'CPUバトル' : '国カードバトル'} />
      <div className="segmented" role="tablist">
        <button type="button" role="tab" aria-selected={kind === 'pvp'} className={kind === 'pvp' ? 'on' : ''} onClick={() => setKind('pvp')}>👥 2人対戦</button>
        <button type="button" role="tab" aria-selected={kind === 'cpu'} className={kind === 'cpu' ? 'on' : ''} onClick={() => setKind('cpu')}>🤖 CPU対戦</button>
      </div>

      <section className="panel">
        <h2>プレイヤー</h2>
        <label className="field">
          <span>{kind === 'cpu' ? 'あなたの名前' : 'プレイヤー1'}</span>
          <input data-testid="name-0" value={names[0]} maxLength={12} onChange={(e) => setNames([e.target.value, names[1]])} />
        </label>
        {kind === 'pvp' ? (
          <label className="field">
            <span>プレイヤー2</span>
            <input data-testid="name-1" value={names[1]} maxLength={12} onChange={(e) => setNames([names[0], e.target.value])} />
          </label>
        ) : (
          <div className="choices" role="radiogroup" aria-label="CPUの強さ">
            {LEVELS.map((l) => (
              <label key={l.id} className={`choice-item ${level === l.id ? 'on' : ''}`}>
                <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} data-testid={`level-${l.id}`} />
                <b>{l.ja}</b><small>{l.desc}</small>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>対戦モード</h2>
        <div className="choices" role="radiogroup" aria-label="対戦モード">
          {MODES.map((m) => {
            const av = isModeAvailable(data, m.id);
            return (
              <label key={m.id} className={`choice-item ${mode === m.id ? 'on' : ''} ${av.ok ? '' : 'disabled'}`}>
                <input type="radio" name="mode" disabled={!av.ok} checked={mode === m.id} onChange={() => setMode(m.id)} data-testid={`mode-${m.id}`} />
                <b>{m.ja}</b><small>{av.ok ? m.desc : `利用不可：${av.reason}`}</small>
              </label>
            );
          })}
        </div>
      </section>

      <section className="panel rules">
        <h2>ルール</h2>
        <ul>
          <li>各プレイヤーに<b>10枚</b>の国カードが配られ、そこから<b>7枚</b>を選びます。</li>
          <li>全7ラウンドの<b>お題と勝利条件は最初に公開</b>されます。</li>
          <li>各ラウンドでカードを1枚ずつ出し、<b>実際の統計データ</b>で勝負。使ったカードはもう使えません。</li>
          <li>「▼少ない方が勝ち」のお題もあります。勝ったラウンドが多い方の勝利！</li>
        </ul>
      </section>

      {inProgress && <p className="warn">※ 進行中の対戦があります。新しく始めると前の対戦は終了します。</p>}
      {error && <p className="error">{error}</p>}
      <div className="sticky-bar">
        <button type="button" className="btn primary big" onClick={start} data-testid="start-battle">対戦開始</button>
      </div>
    </div>
  );
}
