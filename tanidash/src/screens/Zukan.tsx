// たんいずかん：絵で おぼえる きほんを いつでも みかえせる。絵なしで できたら ハンコ
import { useApp } from '../app/ctx';
import { STAGE_TEXT, ZUKAN, zukanStatus } from '../gen/zukan';
import { VisualView } from '../ui/Visuals';
import { nb } from '../ui/text';
import { WORLD_INFO } from './Worlds';

export function Zukan() {
  const { data, go } = useApp();
  const done = ZUKAN.filter((e) => zukanStatus(data.pics, e).done).length;
  return (
    <div className="page zukan">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>たんいずかん</h1>
        <span className="pill" aria-label={`おぼえた ${done}こ`}>💮 {done} / {ZUKAN.length}</span>
      </header>
      <p className="hint zukan-lead">ゲームで 絵を みながら こたえよう。絵が なくても こたえられたら ハンコが もらえるよ。</p>
      {(['water', 'length', 'clock'] as const).map((w) => (
        <section key={w} className="card-box">
          <h2>{WORLD_INFO[w].emoji} {WORLD_INFO[w].name}</h2>
          <div className="zukan-grid">
            {ZUKAN.filter((e) => e.world === w).map((e) => {
              const st = zukanStatus(data.pics, e);
              return (
                <article key={e.id} className={`zcard ${st.done ? 'done' : ''}`} aria-label={`${e.title}${st.done ? '（おぼえた）' : ''}`}>
                  <h3>{nb(e.title)}</h3>
                  <div className="zpic"><VisualView v={e.visual} explain /></div>
                  <div className="zstate">
                    <span className="zdots" aria-hidden="true">
                      {[0, 1, 2].map((i) => <span key={i} className={`zdot ${st.stage != null && st.stage >= i ? 'on' : ''}`} />)}
                    </span>
                    <span>{st.stage == null ? 'まだ あそんで いないよ' : STAGE_TEXT[st.stage]}</span>
                    {st.done && <span className="hanko" aria-hidden="true">おぼえた</span>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
