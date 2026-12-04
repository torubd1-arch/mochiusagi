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
import { t } from '../i18n/lang';

export function QuizPage() {
  const { save } = useApp();
  const [state, setState] = useState<QuizState | null>(null);
  if (!state) {
    return (
      <div className="page">
        <TopBar title={t('どっちが上？', 'Which Is Higher?')} />
        <div className="quiz-start">
          <p className="lead">{t('2つの国のうち、条件に当てはまるのはどっち？', 'Of the two countries, which one fits the question?')}<br />{t('間違えるまで何問続けられるか挑戦しよう。', 'See how many you can get right in a row!')}</p>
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

/** 「N 問連続正解」 */
function streakText(n: number): string {
  return t(`${n} 問連続正解`, `${n} correct in a row`);
}

function DifficultyButton({ id, ja, desc, best, onStart }: { id: QuizDifficulty; ja: string; desc: string; best: number; onStart: (s: QuizState) => void }) {
  const { data } = useApp();
  return (
    <button type="button" className={`diff-btn d-${id}`} data-testid={`quiz-${id}`} onClick={() => { sound.play('confirm'); onStart(startQuiz(data, id, newSeed())); }}>
      <span className="diff-name">{ja}</span>
      <span className="diff-desc">{desc}</span>
      <span className="diff-best">{t(`最高 ${best} 問`, `Best: ${best}`)}</span>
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
        <TopBar title={t('どっちが上？', 'Which Is Higher?')} />
        <div className="quiz-over">
          <h2>{t('全問題を出題しました！', 'You have answered every question!')}</h2>
          <p className="big-num">{streakText(state.streak)}</p>
          <button type="button" className="btn primary" onClick={() => setState(null)}>{t('もう一度', 'Play again')}</button>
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
      <TopBar title={t(`どっちが上？（${diffJa}）`, `Which Is Higher? (${diffJa})`)} right={<span className="streak" data-testid="streak">🔥 {state.streak}</span>} />
      <div className="question" data-testid="question">
        <div className="q-cat">{data.categoryJa(stat.cat)}{t('・', ' · ')}{data.yearLabel(stat)}</div>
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
                footer={state.difficulty === 'intro' ? <div className="hint">{c.continent}{t('・', ' · ')}{c.region}<br />{t('首都', 'Capital:')} {c.capital ?? '—'}</div> : undefined}
              />
              {mark && <div className={`mark ${mark}`}>{mark === 'correct' ? t('◯ 正解', '◯ Correct') : '✕'}</div>}
            </div>
          );
        })}
      </div>
      {answered && (
        <div className={`answer-panel ${state.lastAnswer?.correct ? 'ok' : 'ng'}`} data-testid="answer-panel">
          <div className="verdict">{state.lastAnswer?.correct ? t('正解！', 'Correct!') : t('残念…不正解', 'Sorry, wrong answer')}</div>
          <CompareBars
            unit={stat.unit}
            animate={600 * anim}
            winner={correct === q.a ? 0 : 1}
            items={[q.a, q.b].map((iso) => ({ iso, value: data.value(q.statId, iso)!, label: <>{data.country(iso).ja} <small>{formatRank(data.rank(q.statId, iso))}</small></> }))}
          />
          <p className="src-line">
            {stat.ja}{t('（', ' (')}{data.yearLabel(stat)}{t('）', ')')}{t('出典：', ' · Source: ')}{data.sourceLabel(stat)}
            {(data.isEstimated(q.statId, q.a) || data.isEstimated(q.statId, q.b)) && <span className="est">{t('※推計値を含む', '* Includes estimates')}</span>}
          </p>
          <ul className="trivia">
            {triviaFor(data, q).map((x, i) => <li key={i}>💡 {x}</li>)}
          </ul>
          {state.status === 'answered' ? null : (
            <div className="quiz-over">
              <p className="big-num" data-testid="final-streak">{streakText(state.streak)}</p>
              {state.streak > bestBefore ? <p className="new-record">{t('🎉 自己ベスト更新！', '🎉 New personal best!')}</p> : <p>{t(`自己ベスト ${bestBefore} 問`, `Personal best: ${bestBefore}`)}</p>}
              <div className="row">
                <button type="button" className="btn primary" data-testid="quiz-retry" onClick={() => setState(startQuiz(data, state.difficulty, newSeed()))}>{t('もう一度', 'Play again')}</button>
                <button type="button" className="btn" onClick={() => setState(null)}>{t('難易度を選ぶ', 'Choose difficulty')}</button>
                <a className="btn" href={href(`/ranking/${q.statId}`)}>{t('このランキングを見る', 'See this ranking')}</a>
              </div>
              <div className="row small-links">
                {[q.a, q.b].map((iso) => <a key={iso} href={href(`/zukan/${iso}`)}><Flag iso={iso} className="flag-xs" /> {t(`${data.country(iso).ja}の図鑑`, `${data.country(iso).ja} in the encyclopedia`)}</a>)}
              </div>
            </div>
          )}
        </div>
      )}
      {answered && state.status === 'answered' && (
        // 画面下に固定（解説が長くてもスクロールせずに押せる）
        <div className="sticky-bar quiz-next-bar">
          <button type="button" className="btn primary big" data-testid="next-question" autoFocus onClick={() => { sound.play('tap'); setState(nextQuestion(data, state)); }}>
            {t('次の問題 ›', 'Next question ›')}
          </button>
        </div>
      )}
    </div>
  );
}
