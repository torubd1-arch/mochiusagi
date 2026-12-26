// まなぶ：ずんだもんの 声で たんいを 学ぶ レッスン。とちゅうに たしかめ問題。じゆうに 見られる（ほかの 画面の じょうけんには しない）
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import {
  CHECK_AGAIN, CHECK_Q, freeLines, karaokeParts, LESSON_CRYSTALS, LESSON_END, LESSONS, PRAISE, tapLine, WORLD_INFO,
  type Lesson, type Line, type QuizStep, type World,
} from '../learn/lessons';
import { LessonArt } from '../ui/LessonArt';
import { LessonVisual, PourPlay } from '../ui/LearnVisuals';
import { Robot } from '../ui/Robot';
import { nb } from '../ui/text';
import { canSpeakLine, onSpeak, speakLine, stopSpeaking } from '../voice/player';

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
      {(['water', 'clock', 'length'] as World[]).map((w) => (
        <section key={w} className="lesson-world">
          <h2>{WORLD_INFO[w].emoji} {WORLD_INFO[w].name}</h2>
          <div className="lesson-list">
            {LESSONS.filter((l) => l.world === w).map((l, i) => {
              const ok = done.includes(l.id);
              return (
                <button key={l.id} type="button" className={`btn lesson-card ${ok ? 'done' : ''}`} data-lesson={l.id} aria-label={`${l.title}${ok ? '（できた）' : ''}`} onClick={() => { sound.unlock(); go({ name: 'learn', lesson: l.id }); }}>
                  <span className="lc-pic">
                    <LessonArt id={l.id} world={w} />
                    <span className="lc-buddy" aria-hidden="true"><Robot look={data.robot} size={104} mood="happy" /></span>
                    <span className="lc-no">{i + 1}</span>
                    <span className="lc-mark">{ok ? '✅ できた' : `💎 ${LESSON_CRYSTALS}`}</span>
                  </span>
                  <span className="lc-title">{nb(l.short)}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/** 声に あわせて ことばを じゅんに 色づける（カラオケ）。声が ないときは ふつうに 出す */
function SayText({ text, play }: { text: string; play: { n: number; delayMs: number; durMs: number } | null }) {
  const t = nb(text);
  if (!play) return <>{t}</>;
  const parts = karaokeParts(t);
  const total = parts.reduce((a, p) => a + p.w, 0) || 1;
  let acc = 0;
  return (
    <span key={play.n} className="karaoke">
      {parts.map((p, k) => {
        if (!p.w) return p.word;
        const at = play.delayMs + (acc / total) * play.durMs;
        acc += p.w;
        return <span key={k} className="kw" style={{ animationDelay: `${Math.round(at)}ms` }}>{p.word}</span>;
      })}
    </span>
  );
}

/** ききとり：「いま 何て 言った？」の 2たく */
function ListenCheckView({ check, seed, ok, miss, praise, onPick }: { check: { answer: string; wrong: string }; seed: number; ok: boolean; miss: string[]; praise: string; onPick: (c: string) => void }) {
  const choices = seed % 2 ? [check.answer, check.wrong] : [check.wrong, check.answer];
  return (
    <div className="listen-check">
      <p className="lc-q">👂 ききとり</p>
      <div className="learn-choices" role="group" aria-label="ききとり">
        {choices.map((c) => (
          <button key={c} type="button" data-check={c} disabled={miss.includes(c) || ok}
            className={`btn choice ${ok && c === check.answer ? 'right' : ''} ${miss.includes(c) ? 'miss' : ''}`} onClick={() => onPick(c)}>{nb(c)}</button>
        ))}
      </div>
      {ok && <p className="learn-msg good" role="status">⭕ {nb(praise)}</p>}
      {!ok && miss.length > 0 && <p className="learn-msg again" role="status">{nb(CHECK_AGAIN.text)} 🔊</p>}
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
const testMode = () => typeof location !== 'undefined' && location.search.includes('e2e=1');
/** テストでは またない（listen=1 の ときは ほんとうの うごきを ためす） */
const noWait = () => testMode() && !location.search.includes('listen=1');
/** テストでは ききとりを 出さない（check=1 / listen=1 の ときは 出す） */
const noCheck = () => testMode() && !/(check|listen)=1/.test(location.search);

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
  // カラオケ：いま 読んでいる 文と その 長さ
  const [play, setPlay] = useState<{ text: string; n: number; delayMs: number; durMs: number } | null>(null);
  useEffect(() => onSpeak((s) => setPlay((p) => ({ text: s.text, n: (p?.n ?? 0) + 1, delayMs: s.delayMs, durMs: s.durMs }))), []);
  // ききとり：はじめて 見る だんで、話を 聞いた あとに 出す
  const [checkFirst, setCheckFirst] = useState(false);
  const [checkOk, setCheckOk] = useState(false);
  const [checkMiss, setCheckMiss] = useState<string[]>([]);

  const say = (l: Line) => {
    if (voiceOn) void speakLine(l.text);
  };

  // だんが かわったら 読む
  useEffect(() => {
    let alive = true;
    const revisit = i < seen.current;
    const skip = noWait() || revisit;
    seen.current = Math.max(seen.current, i + 1);
    setWaited(skip);
    setVoiced(skip || !voiceOn);
    setCheckFirst(!revisit && !noCheck());
    setCheckOk(false);
    setCheckMiss([]);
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

  const askNow = step.t === 'say' && checkFirst && !!step.check && heard && !checkOk && checkMiss.length === 0;
  useEffect(() => {
    if (askNow && voiceOn) void speakLine(CHECK_Q.text);
  }, [askNow, voiceOn]);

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
        <p className="hint lc-book">📖 きょうかしょ {nb(lesson.book)}</p>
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
  const check = step.t === 'say' && checkFirst ? step.check : undefined;
  const checking = !!check && heard && !checkOk;
  canNext = canNext && heard && !(check && !checkOk);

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
          {checking ? (
            <p className="learn-say check-q">{nb(CHECK_Q.text)}</p>
          ) : (
            <p className="learn-say"><SayText text={step.line.text} play={play && play.text === step.line.text ? play : null} /></p>
          )}
          {canVoice && voiceOn && (
            <button type="button" className="btn small ghost voice-btn" aria-label="もういちど きく" onClick={() => { sound.unlock(); say(step.line); }}>🔊 きく</button>
          )}
        </div>
      </section>

      <section className="learn-body">
        {step.t === 'say' && step.vis && !checking && <LessonVisual v={step.vis} />}
        {check && heard && (
          <ListenCheckView key={i} check={check} seed={seed + i} ok={checkOk} miss={checkMiss} praise={PRAISE[i % PRAISE.length].text} onPick={(c) => {
            if (checkOk || checkMiss.includes(c)) return;
            if (c === check.answer) {
              sound.se('correct');
              setCheckOk(true);
              say(PRAISE[i % PRAISE.length]);
            } else {
              sound.se('wrong');
              setCheckMiss([...checkMiss, c]);
              stopSpeaking();
              if (voiceOn) void speakLine(CHECK_AGAIN.text).then((done) => done && speakLine(step.line.text));
            }
          }} />
        )}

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
