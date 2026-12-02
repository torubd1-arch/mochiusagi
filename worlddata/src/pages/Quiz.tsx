import { useEffect, useState } from 'react';
import { useAnimScale, useApp } from '../app/context';
import { href } from '../app/router';
import { sound } from '../audio/sound';
import { CountryCard, Flag } from '../components/Card';
import { CompareBars, TopBar } from '../components/Common';
import { formatRank, questionText } from '../data/format';
import {
  answerQuiz, correctAnswer, nextQuestion, QUIZ_DIFFICULTIES, startQuiz, triviaFor,
  type QuizDifficulty, type QuizState,
} from '../game/quiz/quiz';
import { newSeed } from '../game/rng';
import { recordQuiz, registerSeen } from '../storage/save';

export function QuizPage() {
  const { save } = useApp();
  const [state, setState] = useState<QuizState | null>(null);
  if (!state) {
    return (
      <div className="page">
        <TopBar title="どっちが上？" />
        <div className="quiz-start">
          <p className="lead">2つの国のうち、条件に当てはまるのはどっち？<br />間違えるまで何問続けられるか挑戦しよう。</p>
          <div className="diff-list">
            {QUIZ_DIFFICULTIES.map((d) => (
              <DifficultyButton key={d.id} id={d.id} ja={d.ja} desc={d.desc} best={save.quiz.best[d.id]} onStart={setState} />
            ))}
          </div>
        </div>
      </div>
    );
  }
  return <QuizPlay key={state.seed} state={state} setState={setState} />;
}

function DifficultyButton({ id, ja, desc, best, onStart }: { id: QuizDifficulty; ja: string; desc: string; best: number; onStart: (s: QuizState) => void }) {
  const { data } = useApp();
  return (
    <button type="button" className={`diff-btn d-${id}`} data-testid={`quiz-${id}`} onClick={() => { sound.play('confirm'); onStart(startQuiz(data, id, newSeed())); }}>
      <span className="diff-name">{ja}</span>
      <span className="diff-desc">{desc}</span>
      <span className="diff-best">最高 {best} 問</span>
    </button>
  );
}

function QuizPlay({ state, setState }: { state: QuizState; setState: (s: QuizState | null) => void }) {
  const { data, save, update } = useApp();
  const anim = useAnimScale();
  const [recorded, setRecorded] = useState(false);
  const [bestBefore] = useState(() => save.quiz.best[state.difficulty]);
  const q = state.current;
  const finished = state.status === 'over' || state.status === 'exhausted';

  useEffect(() => {
    if (finished && !recorded) {
      update((d) => recordQuiz(d, state.difficulty, state.streak, state.streak));
      setRecorded(true);
    }
  }, [finished, recorded, state.difficulty, state.streak, update]);

  const answer = (iso: string) => {
    if (state.status !== 'asking' || !q) return;
    const next = answerQuiz(data, state, iso);
    sound.play(next.lastAnswer?.correct ? 'correct' : 'wrong');
    update((d) => registerSeen(d, [q.a, q.b]));
    setState(next);
  };

  if (!q) {
    return (
      <div className="page">
        <TopBar title="どっちが上？" />
        <div className="quiz-over">
          <h2>全問題を出題しました！</h2>
          <p className="big-num">{state.streak} 問連続正解</p>
          <button type="button" className="btn primary" onClick={() => setState(null)}>もう一度</button>
        </div>
      </div>
    );
  }
  const stat = data.stat(q.statId);
  const answered = state.status !== 'asking';
  const correct = correctAnswer(data, q);
  const showRadar = state.difficulty !== 'master';
  const diffJa = QUIZ_DIFFICULTIES.find((d) => d.id === state.difficulty)!.ja;

  return (
    <div className="page quiz-page">
      <TopBar title={`どっちが上？（${diffJa}）`} right={<span className="streak" data-testid="streak">🔥 {state.streak}</span>} />
      <div className="question" data-testid="question">
        <div className="q-cat">{data.categoryJa(stat.cat)}・{data.yearLabel(stat)}</div>
        <h2>{questionText(stat, q.ask)}</h2>
      </div>
      <div className="quiz-choices">
        {[q.a, q.b].map((iso) => {
          const c = data.country(iso);
          const mark = answered ? (iso === correct ? 'correct' : iso === state.lastAnswer?.chosen ? 'wrong' : '') : '';
          return (
            <div key={iso} className={`choice ${mark}`}>
              <CountryCard
                country={c}
                size="md"
                showRadar={showRadar}
                onClick={answered ? undefined : () => answer(iso)}
                testId={`choice-${iso}`}
                footer={state.difficulty === 'intro' ? <div className="hint">{c.continent}・{c.region}<br />首都 {c.capital ?? '—'}</div> : undefined}
              />
              {mark && <div className={`mark ${mark}`}>{mark === 'correct' ? '◯ 正解' : '✕'}</div>}
            </div>
          );
        })}
      </div>
      {answered && (
        <div className={`answer-panel ${state.lastAnswer?.correct ? 'ok' : 'ng'}`} data-testid="answer-panel">
          <div className="verdict">{state.lastAnswer?.correct ? '正解！' : '残念…不正解'}</div>
          <CompareBars
            unit={stat.unit}
            animate={600 * anim}
            winner={correct === q.a ? 0 : 1}
            items={[q.a, q.b].map((iso) => ({ iso, value: data.value(q.statId, iso)!, label: <>{data.country(iso).ja} <small>{formatRank(data.rank(q.statId, iso))}</small></> }))}
          />
          <p className="src-line">
            {stat.ja}（{data.yearLabel(stat)}）出典：{data.sourceLabel(stat)}
            {(data.isEstimated(q.statId, q.a) || data.isEstimated(q.statId, q.b)) && <span className="est">※推計値を含む</span>}
          </p>
          <ul className="trivia">
            {triviaFor(data, q).map((t, i) => <li key={i}>💡 {t}</li>)}
          </ul>
          {state.status === 'answered' ? (
            <button type="button" className="btn primary big" data-testid="next-question" autoFocus onClick={() => { sound.play('tap'); setState(nextQuestion(data, state)); }}>
              次の問題 ›
            </button>
          ) : (
            <div className="quiz-over">
              <p className="big-num" data-testid="final-streak">{state.streak} 問連続正解</p>
              {state.streak > bestBefore ? <p className="new-record">🎉 自己ベスト更新！</p> : <p>自己ベスト {bestBefore} 問</p>}
              <div className="row">
                <button type="button" className="btn primary" data-testid="quiz-retry" onClick={() => setState(startQuiz(data, state.difficulty, newSeed()))}>もう一度</button>
                <button type="button" className="btn" onClick={() => setState(null)}>難易度を選ぶ</button>
                <a className="btn" href={href(`/ranking/${q.statId}`)}>このランキングを見る</a>
              </div>
              <div className="row small-links">
                {[q.a, q.b].map((iso) => <a key={iso} href={href(`/zukan/${iso}`)}><Flag iso={iso} className="flag-xs" /> {data.country(iso).ja}の図鑑</a>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
