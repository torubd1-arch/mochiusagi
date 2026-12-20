// ゲーム画面：10のゲートを ロボットが かけぬける。最後はボス
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { CONFIG } from '../config';
import { useApp } from '../app/ctx';
import { canRetry, liveMs, fmtSec, newSession, reduce, type Action, type SessionState } from '../game/session';
import type { Response } from '../core/question';
import { applyPics, finishSession } from '../store/progress';
import { questionVisual } from '../core/pics';
import { AnswerArea } from '../ui/Answers';
import { Robot } from '../ui/Robot';
import { VisualView } from '../ui/Visuals';
import { nb } from '../ui/text';
import { canSpeak, speak, stopSpeaking } from '../voice/player';
import type { GameSetup } from '../app/ctx';

const WORLD_EMOJI: Record<string, string> = { water: '💧', clock: '⏰', length: '📏' };

export function Game({ setup }: { setup: GameSetup }) {
  const { data, update, go, today, fx } = useApp();
  const [s, dispatch] = useReducer((st: SessionState, a: Action) => reduce(st, a), setup, (su) => su.restored ?? newSession(su.mode, su.courseId, su.questions));
  const [count, setCount] = useState<number | null>(setup.restored ? null : 3);
  const [now, setNow] = useState(() => performance.now());
  const [confirmQuit, setConfirmQuit] = useState(false);
  const timed = setup.mode !== 'check';
  const doneRef = useRef(false);
  const q = s.questions[s.index];
  const [showHint, setShowHint] = useState(false);
  useEffect(() => setShowHint(false), [s.index]);
  // 絵の だんかい（このプレイの あいだは かわらない。おわりに すすむ）
  const stage = data.pics[q.skill]?.stage ?? 0;
  const qv = questionVisual(q, stage);
  const visual = qv.visual ?? (showHint ? q.hint : undefined);
  // せんたくしの 単位の絵：絵なしの だんかいでは ださない
  const icons = !qv.hintButton;

  // 3・2・1
  useEffect(() => {
    if (count == null) return;
    sound.se(count > 0 ? 'count' : 'go');
    const t = window.setTimeout(() => {
      if (count > 0) setCount(count - 1);
      else {
        setCount(null);
        dispatch({ type: 'go', now: performance.now() });
      }
    }, fx(CONFIG.FX.countdownStep));
    return () => window.clearTimeout(t);
  }, [count, fx]);

  // タイマー表示（0.1秒ごと）
  useEffect(() => {
    if (s.runningSince == null) return;
    const id = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(id);
  }, [s.runningSince]);

  // バックグラウンド・ホームに いったら 一時停止
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') dispatch({ type: 'pause', now: performance.now() });
    };
    const onHide = () => dispatch({ type: 'pause', now: performance.now() });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  // 途中のプレイを保存（再読みこみ後に再開できる）
  useEffect(() => {
    if (!timed || s.phase === 'finished' || s.phase === 'countdown') return;
    const stopped = s.runningSince == null ? s : reduce(s, { type: 'pause', now: performance.now() });
    update((d) => ({ ...d, inProgress: { state: { ...stopped, paused: false }, savedAt: Date.now() } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.index, s.phase, s.paused]);

  // 正解演出のあと つぎへ
  useEffect(() => {
    if (s.phase !== 'correct' || s.paused) return;
    const boss = q.tier === 'boss';
    sound.se(s.comboEvent ? 'combo' : boss ? 'boss' : 'correct');
    const t = window.setTimeout(() => dispatch({ type: 'next', now: performance.now() }), fx(boss ? CONFIG.FX.boss : CONFIG.FX.correct));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase, s.index, s.paused]);

  useEffect(() => {
    if (s.phase === 'explain') sound.se('wrong');
  }, [s.phase, s.penalties]);

  // 解説の 読み上げ（ずんだもん）。解説を とじたら 止める
  const voiceOn = data.settings.voice && !data.settings.mute;
  const [voiceReady, setVoiceReady] = useState(false);
  useEffect(() => {
    if (s.phase !== 'explain') return;
    let live = true;
    setVoiceReady(false);
    void canSpeak(q.explain).then((ok) => live && setVoiceReady(ok));
    // 効果音の あとに 読む
    const t = voiceOn ? window.setTimeout(() => void speak(q.explain), 350) : 0;
    return () => {
      live = false;
      window.clearTimeout(t);
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase, s.penalties, voiceOn]);

  // はやすぎる まちがいの あとは、すこしの あいだ ボタンを おせない（よく みて もらう）
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (s.phase !== 'explain' || !s.hasty) return;
    setLocked(true);
    const t = window.setTimeout(() => setLocked(false), CONFIG.HASTY_LOCK_MS);
    return () => { window.clearTimeout(t); setLocked(false); };
  }, [s.phase, s.hasty, s.penalties]);

  // おわり
  useEffect(() => {
    if (s.phase !== 'finished' || doneRef.current) return;
    doneRef.current = true;
    if (setup.mode === 'check') {
      update((d) => ({ ...applyPics(d, s), inProgress: null }));
      go({ name: 'checkDone', correct: s.records.filter((r) => r.firstCorrect).length, total: s.records.length, back: setup.back ?? { name: 'practice' } });
      return;
    }
    sound.se('clear');
    let res: ReturnType<typeof finishSession>['result'] | null = null;
    update((d) => {
      const out = finishSession(d, s, today, Date.now());
      res = out.result;
      return out.data;
    });
    if (res) go({ name: 'result', result: res, setup });
  }, [s, setup, update, go, today]);

  // E2E テスト用（URL に ?e2e=1 があるときだけ、いまの問題を公開する）
  useEffect(() => {
    if (location.search.includes('e2e=1')) (window as unknown as { __tdq?: unknown }).__tdq = { q, phase: s.phase, paused: s.paused };
  }, [q, s.phase, s.paused]);

  const onAnswer = useCallback((r: Response) => {
    sound.unlock();
    dispatch({ type: 'answer', response: r, now: performance.now() });
  }, []);

  const quit = () => {
    update((d) => ({ ...d, inProgress: null }));
    go(setup.back ?? { name: 'home' });
  };

  const ms = liveMs(s, now);
  const penaltySec = s.penalties * CONFIG.PENALTY_SEC;
  const robot = data.robot;
  const progress = s.phase === 'finished' ? s.questions.length : s.index + (s.phase === 'correct' || s.phase === 'explain' ? 1 : 0);

  return (
    <div className={`game ${q.tier === 'boss' ? 'is-boss' : ''}`}>
      <header className="game-top">
        <button type="button" className="btn small ghost" onClick={() => { dispatch({ type: 'pause', now: performance.now() }); setConfirmQuit(true); }} aria-label="とめる">⏸ とめる</button>
        <div className="gate-track" aria-label={`${s.questions.length}もん中 ${Math.min(s.index + 1, s.questions.length)}もんめ`}>
          {s.questions.map((qq, i) => (
            <span key={i} className={`gate ${i < progress ? 'passed' : ''} ${i === s.index ? 'current' : ''} ${qq.tier === 'boss' ? 'boss' : ''}`} aria-hidden="true">
              {qq.tier === 'boss' ? '👾' : i < progress ? (s.records[i].firstCorrect ? '★' : '☆') : i + 1}
            </span>
          ))}
          <span className="track-robot" style={{ left: `calc(${(Math.min(progress, s.questions.length - 1) / (s.questions.length - 1)) * 100}% - 22px)` }}>
            <Robot look={robot} size={44} mood={s.phase === 'correct' ? 'happy' : 'run'} />
          </span>
        </div>
        {timed && data.settings.showTimer ? (
          <div className="timer" aria-label="タイム">
            <span className="t-main">{fmtSec(ms)}</span><span className="t-unit">びょう</span>
            {penaltySec > 0 && <span className="t-pen">（+{penaltySec}びょう ふくむ）</span>}
          </div>
        ) : <div className="timer" />}
      </header>

      <main className="question" aria-live="polite">
        <div className="q-head">
          <span className="q-no">{q.tier === 'boss' ? 'ボス' : `ゲート ${s.index + 1}`}</span>
          <span className="q-world" aria-hidden="true">{WORLD_EMOJI[q.world]}</span>
          {s.combo >= 2 && <span className="combo">{s.combo} れんぞく！</span>}
        </div>
        <div className={`q-body ${visual && visual.type !== 'ruler' && visual.type !== 'bars' ? 'has-visual' : ''}`}>
          <h2 className="prompt">{nb(q.prompt)}</h2>
          {visual && <div className="q-visual"><VisualView v={visual} /></div>}
          {qv.hintButton && !showHint && (
            <div className="q-hint">
              <button type="button" className="btn hint-btn" disabled={s.phase !== 'answer' || s.paused}
                onClick={() => { sound.se('tap'); setShowHint(true); dispatch({ type: 'hint' }); }}>💡 ヒント（絵を 見る）</button>
            </div>
          )}
          <AnswerArea key={q.id} q={q} icons={icons} disabled={s.phase !== 'answer' || s.paused} reveal={s.phase === 'explain'} onAnswer={onAnswer} />
        </div>
      </main>

      {count != null && (
        <div className="overlay countdown" role="status">
          <span key={count} className="count-num">{count > 0 ? count : 'GO!'}</span>
        </div>
      )}

      {s.phase === 'correct' && (
        <div className="overlay correct-fx" role="status">
          <div className="fx-box">
            <Robot look={robot} size={110} mood="happy" />
            <div className="fx-text">{q.tier === 'boss' ? 'ボスを たおした！' : '正かい！ ゲート とっぱ！'}</div>
            {s.comboEvent && <div className="fx-combo">{s.comboEvent} コンボ！</div>}
          </div>
        </div>
      )}

      {s.phase === 'explain' && (
        <div className="explain" role="dialog" aria-label="かいせつ">
          <div className="explain-box">
            {s.hasty && (
              <div className="hasty" role="status">
                <Robot look={robot} size={56} mood="think" />
                <p><b>早すぎたよ！</b> よく 見てから 答えよう。</p>
              </div>
            )}
            <div className="ex-head">
              <h3>こう 考えよう</h3>
              {voiceReady && (
                <button type="button" className="btn small ghost voice-btn" aria-label="かいせつを もういちど きく" onClick={() => { sound.unlock(); void speak(q.explain); }}>🔊 きく</button>
              )}
              {timed && <p className="pen-note">+{CONFIG.PENALTY_SEC}びょう</p>}
            </div>
            <div className="ex-main">
              {(q.explain.visual || q.explain.extra) && (
                <div className="ex-pics">
                  {q.explain.visual && <div className="ex-visual"><VisualView v={q.explain.visual} explain /></div>}
                  {q.explain.extra && <div className="ex-visual"><VisualView v={q.explain.extra} explain /></div>}
                </div>
              )}
              <div className="ex-text">
                <ul>{q.explain.lines.map((l, i) => <li key={i}>{nb(l)}</li>)}</ul>
                <p className="ex-answer"><span>答え</span><b>{nb(q.explain.answerText)}</b></p>
                {voiceReady && <p className="voice-credit">こえ：VOICEVOX:ずんだもん</p>}
              </div>
            </div>
            <button type="button" className="btn primary big" disabled={locked} onClick={() => { sound.se('tap'); dispatch({ type: 'confirm', now: performance.now() }); }}>
              {locked ? 'よく 見てね…' : canRetry(s) ? 'わかった！ にた もんだいに ちょうせん' : 'わかった！ つぎへ'}
            </button>
          </div>
        </div>
      )}

      {s.paused && count == null && s.phase !== 'finished' && (
        <div className="overlay pause" role="dialog" aria-label="ていし ちゅう">
          <div className="pause-box">
            <h3>ひとやすみ ちゅう</h3>
            <p>タイムは とまって いるよ。</p>
            <button type="button" className="btn primary big" onClick={() => { sound.unlock(); setConfirmQuit(false); dispatch({ type: 'resume', now: performance.now() }); }}>
              ▶ つづける
            </button>
            {confirmQuit && <button type="button" className="btn ghost" onClick={quit}>やめて もどる</button>}
            {!confirmQuit && <button type="button" className="btn ghost" onClick={() => setConfirmQuit(true)}>やめる…</button>}
            {s.resumed && <p className="note">とちゅうから つづけた ときは、きろくに のこらないよ。</p>}
          </div>
        </div>
      )}
    </div>
  );
}
