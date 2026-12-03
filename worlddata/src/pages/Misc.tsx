import { useRef, useState } from 'react';
import { useApp } from '../app/context';
import { href } from '../app/router';
import { sound } from '../audio/sound';
import { Flag } from '../components/Card';
import { TopBar } from '../components/Common';
import { modeDef } from '../game/battle/topics';
import { QUIZ_DIFFICULTIES } from '../game/quiz/quiz';
import { defaultSave, exportSave, importSave, type AnimationSetting } from '../storage/save';

const CONTINENTS = ['アジア', 'ヨーロッパ', 'アフリカ', '北アメリカ', '南アメリカ', 'オセアニア'];

export function CollectionPage() {
  const { data, save } = useApp();
  const [tab, setTab] = useState<'yes' | 'no'>('yes');
  const total = data.countries.length;
  const got = data.countries.filter((c) => save.collection[c.iso3]);
  const list = (tab === 'yes' ? got : data.countries.filter((c) => !save.collection[c.iso3])).slice().sort((a, b) => a.ja.localeCompare(b.ja, 'ja'));
  const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);
  return (
    <div className="page collection">
      <TopBar title="国カードコレクション" />
      <section className="panel col-summary">
        <div className="col-rate"><b data-testid="collection-count">{got.length}</b> / {total}<span>収集率 {pct(got.length, total)}%</span></div>
        <div className="progress"><span style={{ width: `${pct(got.length, total)}%` }} /></div>
        <ul className="cont-rates">
          {CONTINENTS.map((ct) => {
            const all = data.countries.filter((c) => c.continent === ct);
            const g = all.filter((c) => save.collection[c.iso3]).length;
            return <li key={ct}><span>{ct}</span><span className="progress small"><span style={{ width: `${pct(g, all.length)}%` }} /></span><span>{g}/{all.length}</span></li>;
          })}
        </ul>
        <p className="small">クイズで出題された国、バトルで使った・対戦した国が登録されます。図鑑は登録しなくても全部見られます。</p>
      </section>
      <div className="segmented">
        <button type="button" className={tab === 'yes' ? 'on' : ''} onClick={() => setTab('yes')}>登録済み（{got.length}）</button>
        <button type="button" className={tab === 'no' ? 'on' : ''} onClick={() => setTab('no')}>未登録（{total - got.length}）</button>
      </div>
      <ul className="country-list">
        {list.map((c) => {
          const e = save.collection[c.iso3];
          return (
            <li key={c.iso3} className={e ? '' : 'locked'}>
              <a href={href(`/zukan/${c.iso3}`)}>
                <Flag iso={c.iso3} className="flag-sm" />
                <span>{c.ja}</span>
                {e ? <small>初登場 {e.first}・使用 {e.used}・勝利 {e.wins}</small> : <small>{c.continent}</small>}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function RecordsPage() {
  const { save } = useApp();
  const b = save.battle;
  return (
    <div className="page records">
      <TopBar title="プレイ記録" />
      <section className="panel">
        <h2>どっちが上？ 最高連続正解</h2>
        <div className="rec-grid">
          {QUIZ_DIFFICULTIES.map((d) => <div key={d.id} className="rec-box"><span>{d.ja}</span><b data-testid={`best-${d.id}`}>{save.quiz.best[d.id]}</b><small>問</small></div>)}
        </div>
        <p className="small">プレイ回数 {save.quiz.plays} 回・累計正解 {save.quiz.correct} 問</p>
      </section>
      <section className="panel">
        <h2>カードバトル</h2>
        <p>対戦回数 <b data-testid="battle-played">{b.played}</b> 回（2人対戦 {b.pvp} 回）</p>
        <p className="small" data-testid="online-record">オンライン対戦：{b.online.w}勝 {b.online.l}敗 {b.online.d}分</p>
        <table className="wld">
          <thead><tr><th>CPU</th><th>勝ち</th><th>負け</th><th>引分</th></tr></thead>
          <tbody>
            {(['easy', 'normal', 'hard'] as const).map((l) => <tr key={l}><th>{l.toUpperCase()}</th><td>{b.cpu[l].w}</td><td>{b.cpu[l].l}</td><td>{b.cpu[l].d}</td></tr>)}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2>最近の対戦</h2>
        {b.history.length === 0 ? <p>まだ対戦していません。</p> : (
          <ul className="history">
            {b.history.slice(0, 20).map((h, i) => (
              <li key={i}>
                <span className="h-date">{h.at.slice(0, 10)}</span>
                <span>{h.players[0]} <b>{h.wins[0]}−{h.wins[1]}</b> {h.players[1]}</span>
                <span className="h-mode">{h.kind === 'online' ? '🌐 ' : ''}{modeDef(h.mode).ja}{h.end === 'resign' ? '（降参）' : h.end === 'disconnect' ? '（通信切断で終了）' : ''}</span>
                <span className="h-res">{h.winner === null ? '引き分け' : `${h.players[h.winner]} 勝利`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function SettingsPage() {
  const { data, save, update, replaceSave } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const st = save.settings;
  const set = (patch: Partial<typeof st>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const doExport = () => {
    const blob = new Blob([exportSave(save)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `world-data-battle-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('保存データを書き出しました。');
  };
  const doImport = async (f: File) => {
    try {
      replaceSave(importSave(await f.text()));
      setMsg('保存データを読み込みました。');
    } catch (e) {
      setMsg(`読み込みに失敗しました：${e instanceof Error ? e.message : e}`);
    }
  };
  return (
    <div className="page settings">
      <TopBar title="設定" />
      <section className="panel">
        <h2>サウンド</h2>
        <label className="switch">
          <input type="checkbox" checked={st.sound} onChange={(e) => { set({ sound: e.target.checked }); if (e.target.checked) setTimeout(() => sound.play('confirm'), 50); }} data-testid="sound-toggle" />
          <span>効果音 {st.sound ? 'ON' : 'OFF'}</span>
        </label>
        <label className="field">
          <span>音量</span>
          <input type="range" min={0} max={1} step={0.1} value={st.volume} onChange={(e) => set({ volume: Number(e.target.value) })} onPointerUp={() => sound.play('tap')} />
        </label>
      </section>
      <section className="panel">
        <h2>バトル演出</h2>
        <div className="segmented" role="radiogroup">
          {([['full', '豪華'], ['standard', '標準'], ['fast', '高速'], ['off', 'なし']] as [AnimationSetting, string][]).map(([v, l]) => (
            <button type="button" key={v} role="radio" aria-checked={st.animation === v} className={st.animation === v ? 'on' : ''} onClick={() => set({ animation: v })} data-testid={`anim-${v}`}>{l}</button>
          ))}
        </div>
        <p className="small">豪華：すべての演出とパーティクル。標準：パーティクルを減らし演出を短く。高速：対戦テンポを最優先。なし：演出を省略してすぐに結果を表示します。</p>
      </section>
      <section className="panel">
        <h2>プレイヤー名（初期値）</h2>
        {[0, 1].map((i) => (
          <label key={i} className="field">
            <span>プレイヤー{i + 1}</span>
            <input value={st.playerNames[i]} maxLength={12} onChange={(e) => { const n = [...st.playerNames] as [string, string]; n[i] = e.target.value; set({ playerNames: n }); }} />
          </label>
        ))}
      </section>
      <section className="panel">
        <h2>保存データ</h2>
        <div className="row">
          <button type="button" className="btn" onClick={doExport} data-testid="export">エクスポート（JSON）</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} data-testid="import">インポート</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} data-testid="import-file" />
          <button type="button" className="btn danger" onClick={() => { if (confirm('記録・コレクション・設定をすべて消去します。よろしいですか？')) { replaceSave(defaultSave()); setMsg('初期化しました。'); } }}>すべて初期化</button>
        </div>
        {msg && <p className="msg" role="status">{msg}</p>}
      </section>
      <section className="panel">
        <h2>データについて</h2>
        <p className="small">データ版 {data.meta.dataVersion}（{data.meta.generated} 生成）・{data.meta.countryCount}か国・{data.meta.statCount}統計</p>
        <a className="btn small" href={href('/sources')}>データ出典・利用条件</a>
      </section>
    </div>
  );
}

export function SourcesPage() {
  const { data } = useApp();
  const bySrc = Object.entries(data.meta.sources).map(([id, s]) => {
    const stats = data.stats.filter((x) => x.src === id);
    const years = [...new Set(stats.map((x) => x.year))].sort();
    return { id, s, n: stats.length, years };
  });
  return (
    <div className="page sources">
      <TopBar title="データ出典・利用条件" />
      <section className="panel">
        <p>このゲームの勝敗は、以下の公的機関が公開している実際の統計データで決まります。架空のデータや生成AIによる補完は行っていません。</p>
        <ul className="src-list">
          {bySrc.map(({ id, s, n, years }) => (
            <li key={id}>
              <b>{s.ja}</b>
              <span>{n} 統計・年度 {years.length > 1 ? `${years[0]}〜${years[years.length - 1]}` : years[0]}</span>
              <span>利用条件：{s.license}（<a href={s.licenseUrl} target="_blank" rel="noopener noreferrer">詳細</a>）</span>
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>
            </li>
          ))}
          <li><b>国名（日本語）・地域区分</b><span>Unicode CLDR（Unicode License）</span></li>
          <li><b>首都名（日本語）</b><span>Wikidata（CC0）。複数の首都がある国などは外務省の表記に合わせて調整</span></li>
          <li><b>国旗</b><span>flag-icons（MIT License）</span></li>
        </ul>
      </section>
      <section className="panel">
        <h2>データの扱い</h2>
        <ul className="small">
          <li>同じ統計では、すべての国で同じ年度の値を使っています（年度は統計ごとに異なります）。</li>
          <li>データがない国は「データなし」として扱い、ゼロとは区別しています。</li>
          <li>勝敗判定は表示用に丸める前の値で行います。同じ値なら引き分けです。</li>
          <li>レーダーチャートは統計の世界順位から自動計算したゲーム用の合成指標です。国の優劣を示すものではなく、勝敗にも使いません。</li>
          <li>USGS の鉱物統計は主要産出国のみが国別に公表されているため、クイズ・図鑑専用です。</li>
          <li>推計値を含む場合は「推計」と表示しています。</li>
        </ul>
      </section>
    </div>
  );
}
