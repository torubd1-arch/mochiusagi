import { useState } from 'react';
import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import { buildDaily } from '../gen';
import { restore } from '../game/session';
import { dailyCandidates, playedDailyToday } from '../store/progress';
import { Robot } from '../ui/Robot';
import { ParentGate } from '../ui/ParentGate';
import { NextGoal } from './NextGoal';
import { LESSONS } from '../learn/lessons';

export function Home() {
  const { data, go, today, update } = useApp();
  const [gate, setGate] = useState<null | 'parent' | 'settings'>(null);
  const done = playedDailyToday(data, today);
  const ip = data.inProgress;

  const startDaily = () => {
    sound.unlock();
    const qs = buildDaily(dailyCandidates(data, today), Date.now() % 2147483647);
    go({ name: 'game', setup: { mode: 'daily', courseId: 'daily', questions: qs } });
  };

  const resume = () => {
    if (!ip) return;
    sound.unlock();
    const st = restore(ip.state);
    go({ name: 'game', setup: { mode: st.mode, courseId: st.courseId, questions: st.questions, restored: st } });
  };

  return (
    <div className="home">
      <header className="home-top">
        <h1 className="title">たんいダッシュ！</h1>
        <div className="stats">
          <span className="pill" aria-label={`クリスタル ${data.crystals}こ`}>💎 {data.crystals}</span>
          <span className="pill" aria-label={`あそんだ日 ${data.playDays.length}日`}>📅 {data.playDays.length}日</span>
          <button type="button" className="btn small ghost" aria-pressed={data.settings.mute}
            onClick={() => update((d) => ({ ...d, settings: { ...d.settings, mute: !d.settings.mute } }))}>
            {data.settings.mute ? '🔇 おと なし' : '🔊 おと あり'}
          </button>
        </div>
      </header>

      <section className="hero">
        <Robot look={data.robot} size={130} mood="happy" />
        <p className="hero-text">かさ・時計・長さの ゲートを かけぬけよう！</p>
      </section>
      <button type="button" className="btn ghost goal-btn" onClick={() => go({ name: 'collection' })}><NextGoal crystals={data.crystals} /></button>

      {ip && (
        <div className="resume-card">
          <span>とちゅうの ぼうけんが あるよ（つづきは きろくに のこらない）</span>
          <button type="button" className="btn" onClick={resume}>つづきから</button>
          <button type="button" className="btn ghost small" onClick={() => update((d) => ({ ...d, inProgress: null }))}>すてる</button>
        </div>
      )}

      <nav className="menu">
        <button type="button" className="btn menu-btn learn" onClick={() => go({ name: 'learn' })}>
          <span className="m-icon" aria-hidden="true">📘</span>
          <span className="m-title">まなぶ</span>
          <span className="m-sub">{`ずんだもんと たんいを 学ぶ（${data.lessons.filter((id) => LESSONS.some((l) => l.id === id)).length}/${LESSONS.length}）`}</span>
        </button>
        <button type="button" className="btn menu-btn daily" onClick={startDaily}>
          <span className="m-icon" aria-hidden="true">🗺️</span>
          <span className="m-title">きょうの ぼうけん</span>
          <span className="m-sub">{done ? 'きょうは たっせい！ もう1回も OK' : 'にがてを ふくしゅう 10もん'}</span>
        </button>
        <button type="button" className="btn menu-btn attack" onClick={() => go({ name: 'worlds' })}>
          <span className="m-icon" aria-hidden="true">⏱️</span>
          <span className="m-title">タイムアタック</span>
          <span className="m-sub">4つの くにの コースに ちょうせん</span>
        </button>
        <button type="button" className="btn menu-btn practice" onClick={() => go({ name: 'practice' })}>
          <span className="m-icon" aria-hidden="true">🧪</span>
          <span className="m-title">れんしゅう</span>
          <span className="m-sub">じかん なしで さわって たしかめる</span>
        </button>
      </nav>

      <nav className="submenu">
        <button type="button" className="btn" onClick={() => go({ name: 'zukan' })}>📖 たんいずかん</button>
        <button type="button" className="btn" onClick={() => go({ name: 'records' })}>📈 きろく</button>
        <button type="button" className="btn" onClick={() => go({ name: 'collection' })}>👕 きせかえ</button>
        <button type="button" className="btn ghost" onClick={() => setGate('parent')}>おうちの かたへ</button>
        <button type="button" className="btn ghost" onClick={() => setGate('settings')}>⚙️ せってい</button>
      </nav>

      {gate && <ParentGate onCancel={() => setGate(null)} onPass={() => go({ name: gate })} />}
    </div>
  );
}
