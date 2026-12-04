import { useState } from 'react';
import { useApp } from '../app/context';
import { go, type Route } from '../app/router';
import { sound } from '../audio/sound';
import { TopBar } from '../components/Common';
import { createBattle } from '../game/battle/engine';
import { isModeAvailable, MODES } from '../game/battle/topics';
import type { CpuLevel, ModeId } from '../game/battle/types';
import { newSeed } from '../game/rng';
import { defaultPlayerNames } from '../storage/save';
import { getLang, t } from '../i18n/lang';

const LEVELS: { id: CpuLevel; ja: string; desc: string }[] = [
  { id: 'easy', ja: 'EASY', get desc() { return t('ランダムな選択が多い', 'Often picks at random'); } },
  { id: 'normal', ja: 'NORMAL', get desc() { return t('レーダーチャートと得意分野を考える', 'Thinks about radar charts and strengths'); } },
  { id: 'hard', ja: 'HARD', get desc() { return t('7ラウンド全体で選抜と順番を最適化', 'Optimizes picks and order across all 7 rounds'); } },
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
    const n0 = names[0].trim() || defaultPlayerNames()[0];
    const n1 = kind === 'cpu' ? t(`CPU（${level.toUpperCase()}）`, `CPU (${level.toUpperCase()})`) : names[1].trim() || defaultPlayerNames()[1];
    if (kind === 'pvp' && n0 === n1) { setError(t('2人の名前は別々にしてください', 'The two players need different names')); return; }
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
      <TopBar title={kind === 'cpu' ? t('CPU対戦', 'VS CPU') : t('ローカル対戦', 'Local Battle')} />
      <div className="segmented" role="tablist">
        <button type="button" role="tab" aria-selected={kind === 'pvp'} className={kind === 'pvp' ? 'on' : ''} onClick={() => setKind('pvp')}>👥 {t('2人対戦', '2 players')}</button>
        <button type="button" role="tab" aria-selected={kind === 'cpu'} className={kind === 'cpu' ? 'on' : ''} onClick={() => setKind('cpu')}>🤖 {t('CPU対戦', 'VS CPU')}</button>
      </div>

      <section className="panel">
        <h2>{t('プレイヤー', 'Players')}</h2>
        <label className="field">
          <span>{kind === 'cpu' ? t('あなたの名前', 'Your name') : t('プレイヤー1', 'Player 1')}</span>
          <input data-testid="name-0" value={names[0]} maxLength={12} onChange={(e) => setNames([e.target.value, names[1]])} />
        </label>
        {kind === 'pvp' ? (
          <label className="field">
            <span>{t('プレイヤー2', 'Player 2')}</span>
            <input data-testid="name-1" value={names[1]} maxLength={12} onChange={(e) => setNames([names[0], e.target.value])} />
          </label>
        ) : (
          <div className="choices" role="radiogroup" aria-label={t('CPUの強さ', 'CPU strength')}>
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
        <h2>{t('対戦モード', 'Battle mode')}</h2>
        <div className="choices" role="radiogroup" aria-label={t('対戦モード', 'Battle mode')}>
          {MODES.map((m) => {
            const av = isModeAvailable(data, m.id);
            return (
              <label key={m.id} className={`choice-item ${mode === m.id ? 'on' : ''} ${av.ok ? '' : 'disabled'}`}>
                <input type="radio" name="mode" disabled={!av.ok} checked={mode === m.id} onChange={() => setMode(m.id)} data-testid={`mode-${m.id}`} />
                <b>{m.ja}</b><small>{av.ok ? m.desc : t(`利用不可：${av.reason}`, `Unavailable: ${av.reason}`)}</small>
              </label>
            );
          })}
        </div>
      </section>

      <section className="panel rules">
        <h2>{t('ルール', 'Rules')}</h2>
        <ul>
          {getLang() === 'ja' ? (
            <>
              <li>各プレイヤーに<b>10枚</b>の国カードが配られ、そこから<b>7枚</b>を選びます。</li>
              <li>全7ラウンドの<b>お題と勝利条件は最初に公開</b>されます。</li>
              <li>各ラウンドでカードを1枚ずつ出し、<b>実際の統計データ</b>で勝負。使ったカードはもう使えません。</li>
              <li>「▼少ない方が勝ち」のお題もあります。勝ったラウンドが多い方の勝利！</li>
            </>
          ) : (
            <>
              <li>Each player is dealt <b>10</b> country cards and picks <b>7</b> of them.</li>
              <li><b>All 7 topics and win conditions are revealed at the start.</b></li>
              <li>Each round, both players play one card and the <b>real statistics</b> decide the winner. Used cards can't be played again.</li>
              <li>Some topics are "▼ Lower wins". Whoever wins more rounds wins the battle!</li>
            </>
          )}
        </ul>
      </section>

      {inProgress && <p className="warn">{t('※ 進行中の対戦があります。新しく始めると前の対戦は終了します。', '* A battle is in progress. Starting a new one will end it.')}</p>}
      {error && <p className="error">{error}</p>}
      <div className="sticky-bar">
        <button type="button" className="btn primary big" onClick={start} data-testid="start-battle">{t('対戦開始', 'Start battle')}</button>
      </div>
    </div>
  );
}
