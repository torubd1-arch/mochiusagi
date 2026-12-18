// コレクション：ロボットの きせかえ・ごほうび（クリスタルは へらない。ガチャなし）
import { useState } from 'react';
import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import { CONFIG } from '../config';
import { courseId, COURSE_WORLDS, LEVELS } from '../gen';
import { slotItems, SLOT_NAME, SLOTS, withItem, type Slot } from '../store/cosmetics';
import { Robot } from '../ui/Robot';
import { WORLD_INFO } from './Worlds';
import { NextGoal } from './NextGoal';

export function Collection() {
  const { data, update, go } = useApp();
  const [slot, setSlot] = useState<Slot>('color');
  const [cheer, setCheer] = useState(0);
  const look = data.robot;
  const wear = (id: string) => {
    sound.se('reward');
    setCheer((n) => n + 1);
    update((d) => ({ ...d, robot: withItem(d.robot, slot, id) }));
  };
  const items = slotItems(slot);
  return (
    <div className="page collection">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>きせかえ</h1>
        <span className="pill">💎 {data.crystals}</span>
      </header>
      <section className="card-box robot-dress">
        <div key={cheer} className="dress-stage"><Robot look={look} size={240} mood="happy" /></div>
        <NextGoal crystals={data.crystals} />
        <p className="hint">クリスタルは へらないよ。あつめるほど きせかえが ふえる！</p>
      </section>
      <section className="card-box">
        <div className="tabs slot-tabs" role="tablist" aria-label="きせかえの ばしょ">
          {SLOTS.map((sl) => {
            const list = slotItems(sl);
            const own = list.filter((it) => data.crystals >= it.need).length;
            return (
              <button key={sl} type="button" role="tab" aria-selected={slot === sl} className={`btn tab ${slot === sl ? 'on' : ''}`} onClick={() => setSlot(sl)}>
                {SLOT_NAME[sl]} <small>{own}/{list.length}</small>
              </button>
            );
          })}
        </div>
        <div className="dress-grid">
          {items.map((it) => {
            const ok = data.crystals >= it.need;
            const on = look[slot] === it.id;
            return (
              <button key={it.id} type="button" className={`dress-tile ${on ? 'on' : ''} ${ok ? '' : 'locked'}`} disabled={!ok} aria-pressed={on}
                aria-label={`${it.name}${ok ? '' : `（💎${it.need}で ひらく）`}`} onClick={() => wear(it.id)}>
                <span className="dt-pic"><Robot look={withItem(look, slot, it.id)} size={118} mood="happy" label={it.name} /></span>
                <span className="dt-name">{it.name}</span>
                {on && <span className="dt-on" aria-hidden="true">✔</span>}
                {!ok && <span className="dt-lock">🔒 💎{it.need}<small>あと {it.need - data.crystals}</small></span>}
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
