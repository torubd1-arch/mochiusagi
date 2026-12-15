import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import { CONFIG, COURSE_VERSION } from '../config';
import type { CourseWorld, Level } from '../core/question';
import { buildCourse, COURSE_WORLDS, courseId, LEVELS } from '../gen';
import { fmtSec } from '../game/session';
import { courseStat, isUnlocked, qualifyCount } from '../store/progress';

export const WORLD_INFO: Record<CourseWorld, { name: string; emoji: string; sub: string }> = {
  water: { name: '水の国', emoji: '💧', sub: 'L・dL・mL' },
  clock: { name: '時計の国', emoji: '⏰', sub: 'とけい・時間' },
  length: { name: '長さの国', emoji: '📏', sub: 'm・cm・mm' },
  mix: { name: 'ミックス王国', emoji: '👑', sub: 'ぜんぶ まぜこぜ' },
};
export const LEVEL_NAME: Record<Level, string> = { 1: 'はじめのコース', 2: 'スピードコース', 3: 'ボスコース' };

export function Worlds() {
  const { data, go } = useApp();
  const v = String(COURSE_VERSION);

  const start = (w: CourseWorld, lv: Level) => {
    sound.unlock();
    const id = courseId(w, lv);
    go({ name: 'game', setup: { mode: 'attack', courseId: id, questions: buildCourse(w, lv, Date.now() % 2147483647) } });
  };

  return (
    <div className="page worlds">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>タイムアタック</h1>
      </header>
      <div className="world-grid">
        {COURSE_WORLDS.map((w) => {
          const info = WORLD_INFO[w];
          const open1 = isUnlocked(data, w, 1);
          return (
            <section key={w} className={`world-card w-${w} ${open1 ? '' : 'locked'}`}>
              <h2><span aria-hidden="true">{info.emoji}</span> {info.name} <small>{info.sub}</small></h2>
              {!open1 && <p className="lock-note">🔒 3つの くにの「はじめのコース」を クリアすると ひらくよ</p>}
              <div className="levels">
                {LEVELS.map((lv) => {
                  const id = courseId(w, lv);
                  const open = isUnlocked(data, w, lv);
                  const c = courseStat(data, id);
                  const best = c.best[v];
                  const prev = lv > 1 ? courseId(w, (lv - 1) as Level) : null;
                  return (
                    <button key={lv} type="button" className="btn level" disabled={!open} onClick={() => start(w, lv)}
                      aria-label={`${info.name} Lv${lv} ${LEVEL_NAME[lv]}${open ? '' : '（まだ ひらいて いない）'}`}>
                      <span className="lv">Lv{lv}</span>
                      <span className="lv-name">{LEVEL_NAME[lv]}</span>
                      {open ? (
                        <span className="lv-best">{best != null ? `ベスト ${fmtSec(best)}びょう` : c.clears ? 'クリア ずみ' : 'はじめて'}</span>
                      ) : (
                        <span className="lv-lock">🔒 {prev && open1 ? `Lv${lv - 1}で ${CONFIG.UNLOCK_FIRST_CORRECT}もん いじょう せいかい を ${CONFIG.UNLOCK_DAYS}日（いま ${Math.min(qualifyCount(data, prev), CONFIG.UNLOCK_DAYS)}日）` : 'まだ'}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
