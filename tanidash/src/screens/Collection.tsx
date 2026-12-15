// コレクション：ロボットの きせかえ・ごほうび（クリスタルは へらない。ガチャなし）
import { useApp } from '../app/ctx';
import { CONFIG } from '../config';
import { courseId, COURSE_WORLDS, LEVELS } from '../gen';
import { ROBOT_ACCS, ROBOT_COLORS } from '../store/progress';
import { Robot } from '../ui/Robot';
import { WORLD_INFO } from './Worlds';

export function Collection() {
  const { data, update, go } = useApp();
  const setRobot = (patch: Partial<typeof data.robot>) => update((d) => ({ ...d, robot: { ...d.robot, ...patch } }));
  return (
    <div className="page collection">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>コレクション</h1>
        <span className="pill">💎 {data.crystals}</span>
      </header>
      <section className="card-box robot-dress">
        <Robot color={data.robot.color} acc={data.robot.acc} size={150} mood="happy" />
        <p className="hint">クリスタルを あつめると、きせかえが ふえるよ（へらないよ）</p>
      </section>
      <section className="card-box">
        <h2>いろ</h2>
        <div className="swatches">
          {ROBOT_COLORS.map((c) => {
            const ok = data.crystals >= c.need;
            const on = data.robot.color === c.id;
            return (
              <button key={c.id} type="button" className={`btn swatch ${on ? 'on' : ''}`} disabled={!ok} aria-pressed={on} onClick={() => setRobot({ color: c.id })}>
                <span className="dot" style={{ background: c.body, borderColor: c.dark }} aria-hidden="true" />
                {c.name}{on && ' ✔'}{!ok && <small>💎{c.need}で ひらく</small>}
              </button>
            );
          })}
        </div>
      </section>
      <section className="card-box">
        <h2>アクセサリー</h2>
        <div className="swatches">
          {ROBOT_ACCS.map((a) => {
            const ok = data.crystals >= a.need;
            const on = data.robot.acc === a.id;
            return (
              <button key={a.id} type="button" className={`btn swatch ${on ? 'on' : ''}`} disabled={!ok} aria-pressed={on} onClick={() => setRobot({ acc: a.id })}>
                {a.name}{on && ' ✔'}{!ok && <small>💎{a.need}で ひらく</small>}
              </button>
            );
          })}
        </div>
      </section>
      <section className="card-box">
        <h2>ごほうび</h2>
        <ul className="rewards">
          {COURSE_WORLDS.flatMap((w) => LEVELS.map((lv) => {
            const id = `first:${courseId(w, lv)}`;
            const got = data.rewards.includes(id);
            return <li key={id} className={got ? 'got' : ''}>{got ? '🏅' : '⬜'} {WORLD_INFO[w].name} Lv{lv} はじめての クリア</li>;
          }))}
          {CONFIG.PLAY_DAY_REWARDS.map((n) => {
            const got = data.rewards.includes(`days:${n}`);
            return <li key={n} className={got ? 'got' : ''}>{got ? '🏅' : '⬜'} {n}日 あそんだ</li>;
          })}
        </ul>
      </section>
    </div>
  );
}
