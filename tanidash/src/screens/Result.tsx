import { useEffect } from 'react';
import { useApp, type GameSetup, type Screen } from '../app/ctx';
import { sound } from '../audio/sound';
import { COURSE_VERSION, CONFIG } from '../config';
import { buildCourse, buildDaily, parseCourseId } from '../gen';
import { fmtSec } from '../game/session';
import { courseStat, dailyCandidates, type FinishResult } from '../store/progress';
import { Robot } from '../ui/Robot';
import { LEVEL_NAME, WORLD_INFO } from './Worlds';

export function Result({ result, setup }: { result: FinishResult; setup: GameSetup }) {
  const { data, go, today } = useApp();
  const c = parseCourseId(setup.courseId);
  const title = c ? `${WORLD_INFO[c.world].name} Lv${c.level} ${LEVEL_NAME[c.level]}` : 'きょうの ぼうけん';
  const best = c ? courseStat(data, setup.courseId).best[String(COURSE_VERSION)] : undefined;

  useEffect(() => {
    if (result.crystals > 0) {
      const t = window.setTimeout(() => sound.se('reward'), 500);
      return () => window.clearTimeout(t);
    }
  }, [result.crystals]);

  const again = () => {
    sound.unlock();
    const seed = Date.now() % 2147483647;
    const qs = c ? buildCourse(c.world, c.level, seed) : buildDaily(dailyCandidates(data, today), seed);
    go({ name: 'game', setup: { ...setup, questions: qs, restored: undefined } });
  };

  const diff = result.diffMs;
  return (
    <div className="page result">
      <h1>ゴール！</h1>
      <p className="r-course">{title}</p>
      <div className="r-main">
        <Robot color={data.robot.color} acc={data.robot.acc} size={120} mood="happy" />
        <div className="r-time">
          <span className="r-label">タイム</span>
          <span className="r-sec" data-testid="result-time">{fmtSec(result.timeMs)}<small>びょう</small></span>
          {result.record.penalties > 0 && <span className="r-pen">（こたえた じかん {fmtSec(result.record.answerMs)} ＋ ペナルティ {result.record.penalties * CONFIG.PENALTY_SEC}びょう）</span>}
        </div>
      </div>
      <ul className="r-badges">
        <li><b>1かいめで せいかい</b> {result.firstCorrect} / {result.record.total}</li>
        {result.noMiss && <li className="badge-good">✨ ノーミス！</li>}
        {result.newBest && <li className="badge-good" data-testid="new-best">🏆 ベストタイム こうしん！</li>}
        {result.newBestPerfect && <li className="badge-good">💯 ぜんもん せいかいの ベスト！</li>}
        {diff != null && <li>まえの かい より {diff <= 0 ? `${fmtSec(-diff)}びょう はやい！` : `${fmtSec(diff)}びょう おそい`}</li>}
        {c && !result.bestEligible && result.official && <li>ベストタイムは {CONFIG.BEST_MIN_FIRST_CORRECT}もん いじょう 1かいめで せいかい すると きろく されるよ</li>}
        {c && best != null && !result.newBest && <li>ベスト {fmtSec(best)}びょう</li>}
        {!result.official && <li>とちゅうから つづけた ので、きろくには のこらないよ</li>}
      </ul>
      {result.rewards.length > 0 && (
        <section className="r-rewards" aria-label="ごほうび">
          <h2>💎 クリスタル +{result.crystals}</h2>
          <ul>{result.rewards.map((r, i) => <li key={i}>{r.label} +{r.crystals}</li>)}</ul>
        </section>
      )}
      {result.unlocked.length > 0 && (
        <p className="r-unlock">🔓 あたらしい コースが ひらいた！ {result.unlocked.map((id) => {
          const p = parseCourseId(id)!;
          return `${WORLD_INFO[p.world].name} Lv${p.level}`;
        }).join('、')}</p>
      )}
      {result.newCosmetics.length > 0 && <p className="r-unlock">🤖 あたらしい きせかえが つかえるよ！（コレクション）</p>}
      <div className="row">
        <button type="button" className="btn primary big" onClick={again}>もういちど</button>
        <button type="button" className="btn" onClick={() => go(c ? { name: 'worlds' } : { name: 'home' })}>{c ? 'コースを えらぶ' : 'ホーム'}</button>
        <button type="button" className="btn ghost" onClick={() => go({ name: 'home' })}>ホーム</button>
      </div>
    </div>
  );
}

export function CheckDone({ correct, total, back }: { correct: number; total: number; back: Screen }) {
  const { data, go } = useApp();
  return (
    <div className="page result">
      <h1>たしかめ おわり！</h1>
      <Robot color={data.robot.color} acc={data.robot.acc} size={110} mood="happy" />
      <p className="r-course">1かいめで せいかい {correct} / {total}</p>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => go(back)}>れんしゅうに もどる</button>
        <button type="button" className="btn ghost" onClick={() => go({ name: 'home' })}>ホーム</button>
      </div>
    </div>
  );
}
