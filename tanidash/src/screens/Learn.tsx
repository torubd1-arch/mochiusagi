// まなぶ：ずんだもんの 声で たんいを 学ぶ レッスン。とちゅうに たしかめ問題。じゆうに 見られる（ほかの 画面の じょうけんには しない）
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import {
  freeLines, LESSON_CRYSTALS, LESSON_END, LESSONS, PRAISE, tapLine, WORLD_INFO,
  type Lesson, type Line, type QuizStep, type World,
} from '../learn/lessons';
import { LessonVisual, PourPlay } from '../ui/LearnVisuals';
import { Robot } from '../ui/Robot';
import { nb } from '../ui/text';
import { canSpeakLine, speakLine, stopSpeaking } from '../voice/player';

export function Learn({ lesson }: { lesson?: string }) {
  const { data, go } = useApp();
  const cur = LESSONS.find((l) => l.id === lesson);
  if (cur) return <LessonPlayer key={cur.id} lesson={cur} />;
  const done = data.lessons;
  return (
    <div className="page learn">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>まなぶ</h1>
      </header>
      <p className="learn-lead">ずんだもんと いっしょに たんいを 学ぼう。 どれからでも いいよ。</p>
      {(['water', 'clock', 'length'] as World[]).map((w) => (
        <section key={w} className="lesson-world">
          <h2>{WORLD_INFO[w].emoji} {WORLD_INFO[w].name}</h2>
          <div className="lesson-list">
            {LESSONS.filter((l) => l.world === w).map((l, i) => {
              const ok = done.includes(l.id);
              return (
                <button key={l.id} type="button" className={`btn lesson-card ${ok ? 'done' : ''}`} data-lesson={l.id} onClick={() => { sound.unlock(); go({ name: 'learn', lesson: l.id }); }}>
                  <span className="lc-no">{i + 1}</span>
                  <span className="lc-emoji" aria-hidden="true">{l.emoji}</span>
                  <span className="lc-title">{nb(l.title)}</span>
                  <span className="lc-sub">{nb(l.sub)}</span>
                  <span className="lc-book">📖 きょうかしょ {nb(l.book)}</span>
                  <span className="lc-mark">{ok ? '✅ できた' : `💎 ${LESSON_CRYSTALS}`}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <p className="hint">おわったら 「れんしゅう」でも たしかめてみよう</p>
    </div>
  );
}

/** 0〜n-1 を まぜる（同じ 問題では 同じ ならび） */
function shuffled<T>(xs: T[], seed: number): T[] {
  const a = [...xs];
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 話を 聞かずに とばさないよう、はじめて 見る だんでは 「つぎへ」を すこし まつ（声が おわるまで・さいてい 5びょう）。E2E では またない */
const LISTEN_MS = 5000;
const VOICE_MAX_MS = 25000;
const noWait = () => typeof location !== 'undefined' && location.search.includes('e2e=1');

function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const { data, update, go, fx } = useApp();
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [ok, setOk] = useState(false);
  const [msg, setMsg] = useState<Line | null>(null);
  const [end, setEnd] = useState<null | { crystals: number }>(null);
  const [seed] = useState(() => Date.now() % 100000);
  const [canVoice, setCanVoice] = useState(false);
  const step = lesson.steps[i];
  const voiceOn = data.settings.voice && !data.settings.mute;
  // 聞いた（時間が たった・声が おわった）。もう 見た だんは またない
  const seen = useRef(0);
  const [waited, setWaited] = useState(false);
  const [voiced, setVoiced] = useState(false);
  const heard = waited && voiced;

  const say = (l: Line) => {
    if (voiceOn) void speakLine(l.text);
  };

  // だんが かわったら 読む
  useEffect(() => {
    let alive = true;
    const skip = noWait() || i < seen.current;
    seen.current = Math.max(seen.current, i + 1);
    setWaited(skip);
    setVoiced(skip || !voiceOn);
    const w = skip ? 0 : window.setTimeout(() => alive && setWaited(true), LISTEN_MS);
    const vmax = skip ? 0 : window.setTimeout(() => alive && setVoiced(true), VOICE_MAX_MS);
    void canSpeakLine(step.line.text).then((v) => alive && setCanVoice(v));
    const t = voiceOn && !end ? window.setTimeout(() => void speakLine(step.line.text).then(() => alive && setVoiced(true)), 250) : 0;
    return () => {
      alive = false;
      window.clearTimeout(t);
      window.clearTimeout(w);
      window.clearTimeout(vmax);
    };
  }, [i, voiceOn, end, step.line.text]);
  useEffect(() => () => stopSpeaking(), []);

  const choices = useMemo(() => (step.t === 'quiz' ? shuffled(step.choices, seed + i * 7) : []), [step, seed, i]);

  const next = () => {
    sound.se('tap');
    stopSpeaking();
    if (i + 1 < lesson.steps.length) {
      setI(i + 1);
      setN(0);
      setWrong([]);
      setOk(false);
      setMsg(null);
      return;
    }
    const first = !data.lessons.includes(lesson.id);
    const crystals = first ? LESSON_CRYSTALS : 0;
    update((d) => (d.lessons.includes(lesson.id) ? d : { ...d, lessons: [...d.lessons, lesson.id], crystals: d.crystals + LESSON_CRYSTALS }));
    sound.se('clear');
    setEnd({ crystals });
    window.setTimeout(() => say(LESSON_END), 600);
  };
  const back = () => {
    sound.se('tap');
    stopSpeaking();
    if (i > 0) {
      setI(i - 1);
      setN(0);
      setWrong([]);
      setOk(false);
      setMsg(null);
    }
  };

  const pick = (q: QuizStep, c: string) => {
    if (ok || wrong.includes(c)) return;
    if (c === q.answer) {
      sound.se('correct');
      setOk(true);
      setMsg(null);
      say(PRAISE[(i + wrong.length) % PRAISE.length]);
    } else {
      sound.se('wrong');
      setWrong([...wrong, c]);
      setMsg(q.again);
      say(q.again);
    }
  };

  if (end) {
    return (
      <div className="page learn lesson-end">
        <Robot look={data.robot} size={140} mood="happy" />
        <h1>できた！</h1>
        <p className="learn-say">{nb(LESSON_END.text)}</p>
        {end.crystals > 0 && <p className="lesson-reward">💎 ＋{end.crystals}</p>}
        <div className="row">
          <button type="button" className="btn primary" onClick={() => go({ name: 'practice', tab: WORLD_INFO[lesson.world].practice })}>🧪 れんしゅうで たしかめる</button>
          <button type="button" className="btn" onClick={() => go({ name: 'learn' })}>📘 まなぶに もどる</button>
        </div>
        {canVoice && <p className="voice-credit">こえ：VOICEVOX:ずんだもん</p>}
      </div>
    );
  }

  let canNext = true;
  if (step.t === 'quiz') canNext = ok;
  const tap = step.t === 'pour' || step.t === 'clock' || step.t === 'tape' ? step : null;
  if (tap) canNext = ok;
  canNext = canNext && heard;

  return (
    <div className="page learn lesson">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => { stopSpeaking(); go({ name: 'learn' }); }}>✕ やめる</button>
        <h1 className="lesson-title">{lesson.emoji} {nb(lesson.title)}</h1>
        <ol className="steps-dots" aria-label={`${lesson.steps.length}この うち ${i + 1}こ目`}>
          {lesson.steps.map((s, k) => <li key={k} className={`${k < i ? 'past' : ''} ${k === i ? 'now' : ''} ${s.t}`} />)}
        </ol>
      </header>

      <section className="learn-talk">
        <svg className="zunda" viewBox="0 0 60 60" width="56" height="56" aria-hidden="true">
          <path d="M8 40 Q4 22 22 14 Q40 6 52 14 Q58 20 50 30 Q40 46 20 50 Q10 50 8 40 Z" fill="#86efac" stroke="#15803d" strokeWidth="3" />
          <circle cx="20" cy="34" r="7" fill="#4ade80" /><circle cx="32" cy="27" r="7" fill="#4ade80" /><circle cx="44" cy="20" r="6" fill="#4ade80" />
        </svg>
        <div className="bubble">
          <p className="learn-say">{nb(step.line.text)}</p>
          {canVoice && voiceOn && (
            <button type="button" className="btn small ghost voice-btn" aria-label="もういちど きく" onClick={() => { sound.unlock(); say(step.line); }}>🔊 きく</button>
          )}
        </div>
      </section>

      <section className="learn-body">
        {step.t === 'say' && step.vis && <LessonVisual v={step.vis} />}

        {tap && (
          <>
            <PourPlay step={tap} count={n} fx={fx} locked={ok} onPour={(m) => {
              setN(m);
              setMsg(null);
              say(tapLine(tap, m));
            }} />
            {!ok && (
              <div className="row">
                <button type="button" className="btn primary" onClick={() => {
                  if (n === tap.target) {
                    sound.se('correct');
                    setOk(true);
                    setMsg(tap.done);
                    say(tap.done);
                  } else {
                    sound.se('wrong');
                    const fl = freeLines(tap);
                    const m = n < tap.target ? fl.less : fl.more;
                    setMsg(m);
                    say(m);
                  }
                }}>できた！</button>
                <button type="button" className="btn ghost" onClick={() => { sound.se('tap'); setN(0); setMsg(null); }} disabled={n === 0}>{freeLines(tap).reset}</button>
              </div>
            )}
            {!ok && n === 0 && <p className="hint">タップして、ちょうどに なったら 「できた！」を おしてね</p>}
          </>
        )}

        {step.t === 'quiz' && (
          <>
            {step.vis && <LessonVisual v={step.vis} />}
            <div className="learn-choices" role="group" aria-label="こたえを えらぶ">
              {choices.map((c) => (
                <button key={c} type="button" data-choice={c} disabled={wrong.includes(c)}
                  className={`btn choice ${ok && c === step.answer ? 'right' : ''} ${wrong.includes(c) ? 'miss' : ''}`}
                  onClick={() => pick(step, c)}>{nb(c)}</button>
              ))}
            </div>
            {!ok && wrong.length > 0 && step.againVis && <LessonVisual v={step.againVis} />}
          </>
        )}

        {msg && (
          <p className={`learn-msg ${step.t === 'quiz' && !ok ? 'again' : ''}`} role="status">
            {nb(msg.text)}{step.t === 'quiz' && !ok && ' もう1回 えらんでね。'}
          </p>
        )}
        {step.t === 'quiz' && ok && <p className="learn-msg good" role="status">⭕ {nb(PRAISE[(i + wrong.length) % PRAISE.length].text)}</p>}
      </section>

      {!heard && (
        <p className="listen-hint" role="status">
          🔊 ずんだもんの 話を さいごまで きいてね
          <span className="listen-bar" aria-hidden="true"><span key={i} style={{ animationDuration: `${LISTEN_MS}ms` }} /></span>
        </p>
      )}
      <footer className="learn-nav">
        <button type="button" className="btn ghost" onClick={back} disabled={i === 0}>◀ まえ</button>
        <button type="button" className="btn primary big" onClick={next} disabled={!canNext}>
          {i + 1 < lesson.steps.length ? 'つぎへ ▶' : 'おわり ✅'}
        </button>
      </footer>
      {canVoice && <p className="voice-credit">こえ：VOICEVOX:ずんだもん</p>}
    </div>
  );
}
