import { useEffect } from 'react';
import { useApp, type GameSetup, type Screen } from '../app/ctx';
import { sound } from '../audio/sound';
import { COURSE_VERSION, CONFIG } from '../config';
import { buildCourse, buildDaily, parseCourseId } from '../gen';
import { fmtSec } from '../game/session';
import { courseStat, dailyCandidates, type FinishResult } from '../store/progress';
import { Robot } from '../ui/Robot';
import { cosmeticByKey, withItem } from '../store/cosmetics';
import { NextGoal } from './NextGoal';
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
      <div className="r-first" aria-label={`1回目で 正かい ${result.firstCorrect} / ${result.record.total}`}>
        <span className="r-label">1回目で 正かい</span>
        <span className="r-stars" aria-hidden="true">
          {result.record.items.map((it, i) => <span key={i} className={it.first ? 'on' : ''}>{it.first ? '★' : '☆'}</span>)}
        </span>
        <span className="r-count">{result.firstCorrect}<small> / {result.record.total}もん</small></span>
        <span className="r-msg">{result.firstCorrect === result.record.total ? 'ぜんぶ よく 考えたね！' : result.firstCorrect >= 7 ? 'よく 考えたね！' : 'つぎは よく 見て 答えよう！'}</span>
      </div>
      <div className="r-main">
        <Robot look={data.robot} size={120} mood="happy" />
        <div className="r-time">
          <span className="r-label">タイム</span>
          <span className="r-sec" data-testid="result-time">{fmtSec(result.timeMs)}<small>びょう</small></span>
          {result.record.penalties > 0 && <span className="r-pen">（答えた 時間 {fmtSec(result.record.answerMs)} ＋ ペナルティ {result.record.penalties * CONFIG.PENALTY_SEC}びょう）</span>}
        </div>
      </div>
      <ul className="r-badges">
        {result.noMiss && <li className="badge-good">✨ ノーミス！</li>}
        {result.newBest && <li className="badge-good" data-testid="new-best">🏆 ベストタイム こうしん！</li>}
        {result.newBestPerfect && <li className="badge-good">💯 ぜんもん 正かいの ベスト！</li>}
        {diff != null && <li>前の 回 より {diff <= 0 ? `${fmtSec(-diff)}びょう はやい！` : `${fmtSec(diff)}びょう おそい`}</li>}
        {c && !result.bestEligible && result.official && <li>ベストタイムは {CONFIG.BEST_MIN_FIRST_CORRECT}もん いじょう 1回目で 正かい すると きろく されるよ</li>}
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
      {result.newCosmetics.length > 0 && (
        <section className="r-newdress" aria-label="あたらしい きせかえ">
          <h2>🎉 あたらしい きせかえ！</h2>
          <div className="r-dress-row">
            {result.newCosmetics.map((k) => {
              const c = cosmeticByKey(k);
              if (!c) return null;
              return (
                <div key={k} className="r-dress">
                  <Robot look={withItem(data.robot, c.slot, c.id)} size={90} mood="happy" label={c.name} />
                  <span>{c.name}</span>
                </div>
              );
            })}
          </div>
          <button type="button" className="btn" onClick={() => go({ name: 'collection' })}>👕 きがえる</button>
        </section>
      )}
      {result.newCosmetics.length === 0 && <NextGoal crystals={data.crystals} />}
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
      <Robot look={data.robot} size={110} mood="happy" />
      <p className="r-course">1回目で 正かい {correct} / {total}</p>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => go(back)}>れんしゅうに もどる</button>
        <button type="button" className="btn ghost" onClick={() => go({ name: 'home' })}>ホーム</button>
      </div>
    </div>
  );
}
