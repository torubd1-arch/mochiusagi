// あそび広場：ルーレット（今日の いっしょに あそぶ子）と うちの子クイズの 入り口
import { useEffect, useMemo, useRef, useState } from 'react';
import { useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Empty, PlushPhoto, Sheet, TopBar } from '../parts/common';
import { PlushMultiPicker } from '../parts/pickers';
import { Confetti } from '../parts/celebrate';
import { useSound } from '../parts/sound';
import { PURPOSES, TEAM_NAMES, drawPlushes, drawPool, purposeOf, splitTeams, type DrawMode } from '../../logic/draw';
import { dayString, makeRng } from '../../logic/random';
import { newId, type Draw } from '../../data/types';

export function AsobiScreen() {
  const { plushies, quizPlays } = useVillage();
  const best = quizPlays.reduce((b, q) => Math.max(b, q.total ? q.correct / q.total : 0), 0);
  return (
    <div className="screen asobi">
      <TopBar title="あそび広場" parent="" />
      {plushies.length < 2 && <Empty>ぬいぐるみが 2にん いじょう いると あそべるよ</Empty>}
      <div className="asobi-menu">
        <button className="asobi-card felt butter" onClick={() => go('asobi/roulette')} data-testid="go-roulette">
          <span className="asobi-icon" aria-hidden="true">🎡</span>
          <strong>ルーレット</strong>
          <span>今日 いっしょに あそぶ子・ねる子・おでかけメンバー・チーム分け</span>
        </button>
        <button className="asobi-card felt sky" onClick={() => go('asobi/quiz')} data-testid="go-quiz">
          <span className="asobi-icon" aria-hidden="true">❓</span>
          <strong>うちの子クイズ</strong>
          <span>しゃしん当て・こえ当て・プロフィール・かんけい・おむかえじゅん</span>
          {quizPlays.length > 0 && <span className="muted small">これまで {quizPlays.length}かい・いちばん {Math.round(best * 100)}てん</span>}
        </button>
      </div>
    </div>
  );
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function RouletteScreen() {
  const { plushies, byId, draws, settings, saveRecord, patchSettings, toast } = useVillage();
  const play = useSound();
  const [purposeKey, setPurposeKey] = useState(() => localStorage.getItem('nui.drawPurpose') || 'play');
  const purpose = purposeOf(purposeKey);
  const [count, setCount] = useState(purpose.defaultCount);
  const [mode, setMode] = useState<DrawMode>(() => (localStorage.getItem('nui.drawMode') as DrawMode) || 'fair');
  const [spinning, setSpinning] = useState(false);
  const [face, setFace] = useState<string | null>(null);
  const [result, setResult] = useState<{ ids: string[]; teams?: string[][]; purpose: string } | null>(null);
  const [exOpen, setExOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const pool = useMemo(() => drawPool(plushies, settings.drawExcluded), [plushies, settings.drawExcluded]);
  const excludedCount = plushies.length - pool.length;
  const max = purpose.teams ? Math.min(6, Math.max(2, pool.length)) : Math.max(1, pool.length);
  const n = Math.min(Math.max(purpose.teams ? 2 : 1, count), max);
  const recent = useMemo(() => [...draws].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8), [draws]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const choosePurpose = (k: string) => {
    setPurposeKey(k);
    localStorage.setItem('nui.drawPurpose', k);
    setCount(purposeOf(k).defaultCount);
    setResult(null);
  };

  const spin = () => {
    if (spinning || !pool.length) return;
    setResult(null);
    setSpinning(true);
    const rng = makeRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    const ids = purpose.teams ? pool.map((p) => p.id) : drawPlushes(pool.map((p) => p.id), n, mode, draws, rng);
    const teams = purpose.teams ? splitTeams(ids, n, rng) : undefined;
    // だんだん ゆっくりに なる
    const steps = reduced() ? 3 : 18;
    let i = 0;
    const tick = () => {
      i++;
      setFace(pool[Math.floor(Math.random() * pool.length)].id);
      play('tick');
      if (i < steps) timer.current = window.setTimeout(tick, 60 + i * i * 1.6);
      else finish(ids, teams);
    };
    tick();
  };

  const finish = async (ids: string[], teams?: string[][]) => {
    setFace(null);
    setSpinning(false);
    setResult({ ids, teams, purpose: purpose.key });
    play('fanfare');
    const rec: Draw = { id: newId(), at: new Date().toISOString(), purpose: purpose.key, plushIds: ids, teams };
    try {
      await saveRecord('draws', rec);
      if (purpose.key === 'star' && ids[0]) await patchSettings({ starOverride: { day: dayString(new Date()), id: ids[0] } });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <div className="screen roulette">
      <TopBar title="ルーレット" parent="asobi" />
      {pool.length < 1 ? (
        <Empty>ぬいぐるみを むかえると あそべるよ</Empty>
      ) : (
        <>
          <div className="chips scroll" role="group" aria-label="なにを きめる？">
            {PURPOSES.map((p) => (
              <button key={p.key} className={`chip ${purposeKey === p.key ? 'on' : ''}`} aria-pressed={purposeKey === p.key} onClick={() => choosePurpose(p.key)}>
                {p.icon} {p.name}
              </button>
            ))}
          </div>

          <section className="felt butter panel wheel-panel">
            <div className={`wheel ${spinning ? 'spin' : ''}`} aria-live="polite">
              {spinning && face ? (
                <PlushPhoto plush={byId.get(face)} round size={150} />
              ) : result ? (
                <ResultView result={result} />
              ) : (
                <div className="wheel-idle">
                  <span className="wheel-icon" aria-hidden="true">{purpose.icon}</span>
                  <p>{purpose.name}を きめよう！</p>
                </div>
              )}
              {result && !spinning && <Confetti n={30} />}
            </div>
            <div className="stepper">
              <span>{purpose.teams ? 'チームの 数' : 'えらぶ 数'}</span>
              <button className="iconbtn" onClick={() => setCount(Math.max(purpose.teams ? 2 : 1, n - 1))} disabled={spinning || n <= (purpose.teams ? 2 : 1)} aria-label="へらす">－</button>
              <b data-testid="draw-count">{n}</b>
              <button className="iconbtn" onClick={() => setCount(Math.min(max, n + 1))} disabled={spinning || n >= max} aria-label="ふやす">＋</button>
            </div>
            {!purpose.teams && (
              <div className="seg" role="group" aria-label="えらびかた">
                <button className={mode === 'fair' ? 'on' : ''} aria-pressed={mode === 'fair'} onClick={() => { setMode('fair'); localStorage.setItem('nui.drawMode', 'fair'); }}>
                  さいきん えらばれて いない子を ゆうせん
                </button>
                <button className={mode === 'random' ? 'on' : ''} aria-pressed={mode === 'random'} onClick={() => { setMode('random'); localStorage.setItem('nui.drawMode', 'random'); }}>
                  かんぜんに ランダム
                </button>
              </div>
            )}
            <button className="btn primary big spin-btn" onClick={spin} disabled={spinning} data-testid="spin">
              {spinning ? 'くるくる…' : result ? 'もう いちど' : 'スタート！'}
            </button>
            <button className="btn link" onClick={() => setExOpen(true)}>
              おやすみ中の子（ルーレットから はずす）：{excludedCount}にん
            </button>
          </section>

          {recent.length > 0 && (
            <section className="felt sky panel">
              <h2>これまでの けっか</h2>
              <ul className="draw-log">
                {recent.map((d) => (
                  <li key={d.id}>
                    <span className="muted small">{new Date(d.at).toLocaleDateString('ja-JP')} {purposeOf(d.purpose).icon}</span>
                    <span>{d.plushIds.filter((id) => byId.has(id)).map((id) => byId.get(id)!.name).join('・') || '（いない子）'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <Sheet open={exOpen} onClose={() => setExOpen(false)} title="おやすみ中の子" wide>
        <p className="hint">えらんだ子は ルーレットに 出ないよ（おせんたく中・おでかけ中 など）。</p>
        <PlushMultiPicker label="はずす子" value={settings.drawExcluded.filter((id) => byId.has(id))} onChange={(v) => void patchSettings({ drawExcluded: v })} />
        <div className="btnrow">
          <button className="btn primary" onClick={() => setExOpen(false)}>きめた</button>
        </div>
      </Sheet>
    </div>
  );
}

function ResultView({ result }: { result: { ids: string[]; teams?: string[][]; purpose: string } }) {
  const { byId } = useVillage();
  const p = purposeOf(result.purpose);
  if (result.teams) {
    return (
      <div className="result" data-testid="draw-result">
        <p className="result-lead">{p.lead}</p>
        <div className="teams">
          {result.teams.map((t, i) => (
            <div key={i} className={`team t${i}`}>
              <b>{TEAM_NAMES[i] ?? `${i + 1}ぐみ`}</b>
              <div className="team-faces">
                {t.map((id) => (
                  <span key={id} className="team-member">
                    <PlushPhoto plush={byId.get(id)} round size={44} />
                    <small>{byId.get(id)?.name}</small>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="result" data-testid="draw-result">
      <p className="result-lead">{p.lead}</p>
      <div className="result-faces">
        {result.ids.map((id) => (
          <button key={id} className="result-one" onClick={() => go(`zukan/${id}`)}>
            <PlushPhoto plush={byId.get(id)} round size={result.ids.length > 2 ? 72 : 110} />
            <strong>{byId.get(id)?.name}</strong>
          </button>
        ))}
      </div>
      {p.key === 'star' && <p className="muted small">村の 今日の しゅやくに なったよ</p>}
    </div>
  );
}
