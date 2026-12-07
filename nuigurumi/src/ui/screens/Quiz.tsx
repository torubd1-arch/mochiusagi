// うちの子クイズ
import { useEffect, useMemo, useState } from 'react';
import { loadPhotoUrl, usePhotoUrl, useVillage, friendlyError } from '../store';
import { Empty, MediaImage, PlushPhoto, TopBar } from '../parts/common';
import { Confetti } from '../parts/celebrate';
import { useSound } from '../parts/sound';
import { availableCount, judge, longestStreak, makeQuiz, MODE_LABELS, type ChoiceQuestion, type OrderQuestion, type Question, type QuizMode } from '../../logic/quiz';
import { makeRng } from '../../logic/random';
import { newId } from '../../data/types';

type Phase = 'setup' | 'play' | 'done';

export function QuizScreen() {
  const { plushies, relations, memories, voices, quizPlays, saveRecord, toast } = useVillage();
  const play = useSound();
  const data = useMemo(() => ({ plushies, relations, memories, voices }), [plushies, relations, memories, voices]);
  const [mode, setMode] = useState<QuizMode>('mix');
  const [count, setCount] = useState<5 | 10>(5);
  const [choices, setChoices] = useState<2 | 4>(4);
  const [phase, setPhase] = useState<Phase>('setup');
  const [qs, setQs] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [picked, setPicked] = useState<string | string[] | null>(null);
  const avail = useMemo(() => Object.fromEntries((Object.keys(MODE_LABELS) as QuizMode[]).map((m) => [m, availableCount(data, m, choices)])) as Record<QuizMode, number>, [data, choices]);

  const start = () => {
    const list = makeQuiz(data, mode, count, choices, makeRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0));
    if (!list.length) return;
    setQs(list);
    setI(0);
    setResults([]);
    setPicked(null);
    setPhase('play');
  };

  const answer = (a: string | string[]) => {
    if (picked !== null) return;
    const ok = judge(qs[i], a);
    setPicked(a);
    setResults((r) => [...r, ok]);
    play(ok ? 'correct' : 'wrong');
  };

  const next = async () => {
    if (i + 1 < qs.length) {
      setI(i + 1);
      setPicked(null);
      return;
    }
    setPhase('done');
    const correct = results.filter(Boolean).length;
    if (correct === qs.length) play('fanfare');
    try {
      await saveRecord('quizPlays', { id: newId(), at: new Date().toISOString(), mode, total: qs.length, correct, maxStreak: longestStreak(results) });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  if (plushies.length < 2) {
    return (
      <div className="screen quiz">
        <TopBar title="うちの子クイズ" parent="asobi" />
        <Empty>ぬいぐるみが 2にん いじょう いると クイズが 作れるよ</Empty>
      </div>
    );
  }

  if (phase === 'play') {
    const q = qs[i];
    return (
      <div className="screen quiz">
        <TopBar title="うちの子クイズ" onBack={() => setPhase('setup')} />
        <div className="quiz-progress">
          <span data-testid="quiz-no">{i + 1} / {qs.length}もん</span>
          <span className="dots">{qs.map((_, k) => <span key={k} className={k < results.length ? (results[k] ? 'ok' : 'ng') : k === i ? 'now' : ''} />)}</span>
        </div>
        {q.kind === 'choice' ? <ChoiceView q={q} picked={picked as string | null} onPick={answer} /> : <OrderView key={q.id} q={q} picked={picked as string[] | null} onDone={answer} />}
        {picked !== null && (
          <div className="quiz-next">
            <p className={`verdict ${results[i] ? 'ok' : 'ng'}`} data-testid="verdict">{results[i] ? '⭕ せいかい！' : '❌ ざんねん…'}</p>
            <button className="btn primary big" onClick={next} data-testid="quiz-next">{i + 1 < qs.length ? 'つぎの もんだい' : 'けっかを 見る'}</button>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'done') {
    const correct = results.filter(Boolean).length;
    const sameSize = quizPlays.filter((p) => p.total === qs.length);
    const high = Math.max(correct, ...sameSize.map((p) => p.correct));
    return (
      <div className="screen quiz">
        <TopBar title="うちの子クイズ" parent="asobi" />
        <section className="felt butter panel quiz-result">
          {correct === qs.length && <Confetti n={50} />}
          <p className="result-lead">けっか</p>
          <p className="score" data-testid="quiz-score">{correct} / {qs.length}</p>
          <p>せいかいりつ {Math.round((correct / qs.length) * 100)}%・れんぞく せいかい {longestStreak(results)}かい</p>
          <p className="muted">{qs.length}もんの ハイスコア：{high}もん</p>
          <p className="big-msg">{correct === qs.length ? 'ぜんもん せいかい！ うちの子 はかせだね！' : correct >= qs.length / 2 ? 'よく 知ってるね！' : 'もっと なかよく なろう！'}</p>
          <div className="btnrow">
            <button className="btn" onClick={() => setPhase('setup')}>やめる</button>
            <button className="btn primary" onClick={start}>もう いちど</button>
          </div>
        </section>
      </div>
    );
  }

  const recent = [...quizPlays].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  return (
    <div className="screen quiz">
      <TopBar title="うちの子クイズ" parent="asobi" />
      <section className="felt sky panel">
        <h2>どんな クイズ？</h2>
        <div className="chips">
          {(Object.keys(MODE_LABELS) as QuizMode[]).map((m) => (
            <button key={m} className={`chip ${mode === m ? 'on' : ''}`} aria-pressed={mode === m} disabled={!avail[m]} onClick={() => setMode(m)} data-testid={`quiz-mode-${m}`}>
              {MODE_LABELS[m]}
              {!avail[m] && '（まだ 作れない）'}
            </button>
          ))}
        </div>
        {!avail.voice && <p className="muted small">こえ当ては、プロフィールで 声を ろくおんすると あそべるよ。</p>}
        <h3 className="sub">もんだいの 数</h3>
        <div className="seg">
          {([5, 10] as const).map((c) => (
            <button key={c} className={count === c ? 'on' : ''} aria-pressed={count === c} onClick={() => setCount(c)}>{c}もん</button>
          ))}
        </div>
        <h3 className="sub">えらぶ 数</h3>
        <div className="seg">
          {([2, 4] as const).map((c) => (
            <button key={c} className={choices === c ? 'on' : ''} aria-pressed={choices === c} onClick={() => setChoices(c)}>{c}こから えらぶ</button>
          ))}
        </div>
        {avail[mode] > 0 && avail[mode] < count && <p className="hint">いまの じょうほうで 作れるのは {avail[mode]}もん だよ。プロフィールや かんけいを ふやすと もっと 出せるよ。</p>}
        <button className="btn primary big wide" disabled={!avail[mode]} onClick={start} data-testid="quiz-start">はじめる</button>
        {!avail[mode] && <p className="hint">この クイズを 作るには、プロフィールや しゃしんを もう少し 書いてね。</p>}
      </section>
      {recent.length > 0 && (
        <section className="felt butter panel">
          <h2>これまでの きろく</h2>
          <ul className="draw-log">
            {recent.map((p) => (
              <li key={p.id}>
                <span className="muted small">{new Date(p.at).toLocaleDateString('ja-JP')} {MODE_LABELS[p.mode as QuizMode] ?? ''}</span>
                <span>{p.correct}/{p.total}もん・れんぞく{p.maxStreak}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ChoiceView({ q, picked, onPick }: { q: ChoiceQuestion; picked: string | null; onPick: (a: string) => void }) {
  const { byId } = useVillage();
  const photo = usePhotoUrl(q.photoId, false);
  return (
    <section className="felt butter panel quiz-q">
      {q.subjectId && <PlushPhoto plush={byId.get(q.subjectId)} round size={64} className="q-subject" />}
      <h2 className="q-text" data-testid="quiz-q">{q.prompt}</h2>
      {q.photoId && <MediaImage url={photo} alt="だれかな？" className="q-photo" />}
      {q.voiceMediaId && <VoiceButton mediaId={q.voiceMediaId} />}
      <div className={`answers ${q.choices.length === 2 ? 'two' : ''}`}>
        {q.choices.map((c) => {
          const state = picked === null ? '' : c.key === q.answer ? 'right' : c.key === picked ? 'wrong' : 'dim';
          return (
            <button key={c.key} className={`answer ${state}`} onClick={() => onPick(c.key)} disabled={picked !== null} data-testid="answer">
              {c.plushId && q.format !== 'photo' && <PlushPhoto plush={byId.get(c.plushId)} round size={44} />}
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function VoiceButton({ mediaId }: { mediaId: string }) {
  const { getMedia } = useVillage();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadPhotoUrl(getMedia, mediaId, false).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [mediaId, getMedia]);
  return (
    <button className="btn big voice-play" disabled={!url} onClick={() => url && void new Audio(url).play()}>
      🔊 こえを きく
    </button>
  );
}

function OrderView({ q, picked, onDone }: { q: OrderQuestion; picked: string[] | null; onDone: (a: string[]) => void }) {
  const { byId } = useVillage();
  const [seq, setSeq] = useState<string[]>([]);
  const done = picked !== null;
  const tap = (id: string) => {
    if (done) return;
    setSeq((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  return (
    <section className="felt butter panel quiz-q">
      <h2 className="q-text" data-testid="quiz-q">{q.prompt}</h2>
      <p className="hint">早く 来た 子から じゅんばんに タップしてね（もう いちど タップで とりけし）</p>
      <div className="order-items">
        {q.items.map((id) => {
          const n = seq.indexOf(id);
          const right = done ? q.answer.indexOf(id) : -1;
          return (
            <button key={id} className={`order-item ${n >= 0 ? 'on' : ''} ${done ? (seq[right] === id ? 'right' : 'wrong') : ''}`} onClick={() => tap(id)} data-testid="order-item">
              <PlushPhoto plush={byId.get(id)} round size={60} />
              <span>{byId.get(id)?.name}</span>
              {n >= 0 && <b className="order-no">{n + 1}</b>}
              {done && <small className="order-ans">こたえ {right + 1}ばん</small>}
            </button>
          );
        })}
      </div>
      {!done && (
        <button className="btn primary wide" disabled={seq.length !== q.items.length} onClick={() => onDone(seq)} data-testid="order-ok">
          これで けってい
        </button>
      )}
    </section>
  );
}
