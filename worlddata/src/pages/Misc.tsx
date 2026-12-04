import { useRef, useState } from 'react';
import { useApp, useSwitchLang } from '../app/context';
import { href } from '../app/router';
import { sound } from '../audio/sound';
import { Flag } from '../components/Card';
import { TopBar } from '../components/Common';
import { modeDef } from '../game/battle/topics';
import { QUIZ_DIFFICULTIES } from '../game/quiz/quiz';
import { CONTINENT_EN } from '../i18n/enData';
import { defaultSave, exportSave, importSave, type AnimationSetting } from '../storage/save';
import { getLang, isEn, t, type Lang } from '../i18n/lang';

const CONTINENTS_JA = ['アジア', 'ヨーロッパ', 'アフリカ', '北アメリカ', '南アメリカ', 'オセアニア'];
/** 大陸名（表示言語に合わせる。国データの continent と同じ表記） */
const continents = () => CONTINENTS_JA.map((x) => (isEn() ? CONTINENT_EN[x] : x));

export function CollectionPage() {
  const { data, save } = useApp();
  const [tab, setTab] = useState<'yes' | 'no'>('yes');
  const total = data.countries.length;
  const got = data.countries.filter((c) => save.collection[c.iso3]);
  const list = (tab === 'yes' ? got : data.countries.filter((c) => !save.collection[c.iso3])).slice().sort((a, b) => a.ja.localeCompare(b.ja, getLang()));
  const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);
  return (
    <div className="page collection">
      <TopBar title={t('国カードコレクション', 'Country Card Collection')} />
      <section className="panel col-summary">
        <div className="col-rate"><b data-testid="collection-count">{got.length}</b> / {total}<span>{t('収集率', 'Collected')} {pct(got.length, total)}%</span></div>
        <div className="progress"><span style={{ width: `${pct(got.length, total)}%` }} /></div>
        <ul className="cont-rates">
          {continents().map((ct) => {
            const all = data.countries.filter((c) => c.continent === ct);
            const g = all.filter((c) => save.collection[c.iso3]).length;
            return <li key={ct}><span>{ct}</span><span className="progress small"><span style={{ width: `${pct(g, all.length)}%` }} /></span><span>{g}/{all.length}</span></li>;
          })}
        </ul>
        <p className="small">{t('クイズで出題された国、バトルで使った・対戦した国が登録されます。図鑑は登録しなくても全部見られます。', 'Countries are added when they appear in a quiz or when you use or face them in battle. The encyclopedia shows every country either way.')}</p>
      </section>
      <div className="segmented">
        <button type="button" className={tab === 'yes' ? 'on' : ''} onClick={() => setTab('yes')}>{t(`登録済み（${got.length}）`, `Collected (${got.length})`)}</button>
        <button type="button" className={tab === 'no' ? 'on' : ''} onClick={() => setTab('no')}>{t(`未登録（${total - got.length}）`, `Not yet (${total - got.length})`)}</button>
      </div>
      <ul className="country-list">
        {list.map((c) => {
          const e = save.collection[c.iso3];
          return (
            <li key={c.iso3} className={e ? '' : 'locked'}>
              <a href={href(`/zukan/${c.iso3}`)}>
                <Flag iso={c.iso3} className="flag-sm" />
                <span>{c.ja}</span>
                {e ? <small>{t(`初登場 ${e.first}・使用 ${e.used}・勝利 ${e.wins}`, `First seen ${e.first} · used ${e.used} · won ${e.wins}`)}</small> : <small>{c.continent}</small>}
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
      <TopBar title={t('プレイ記録', 'Records')} />
      <section className="panel">
        <h2>{t('どっちが上？ 最高連続正解', 'Which Is Higher? Best streaks')}</h2>
        <div className="rec-grid">
          {QUIZ_DIFFICULTIES.map((d) => <div key={d.id} className="rec-box"><span>{d.ja}</span><b data-testid={`best-${d.id}`}>{save.quiz.best[d.id]}</b><small>{t('問', 'in a row')}</small></div>)}
        </div>
        <p className="small">{t(`プレイ回数 ${save.quiz.plays} 回・累計正解 ${save.quiz.correct} 問`, `Played ${save.quiz.plays} times · ${save.quiz.correct} correct in total`)}</p>
      </section>
      <section className="panel">
        <h2>{t('カードバトル', 'Card Battle')}</h2>
        {getLang() === 'ja'
          ? <p>対戦回数 <b data-testid="battle-played">{b.played}</b> 回（2人対戦 {b.pvp} 回）</p>
          : <p>Battles played: <b data-testid="battle-played">{b.played}</b> ({b.pvp} two-player)</p>}
        <p className="small" data-testid="online-record">{t(`オンライン対戦：${b.online.w}勝 ${b.online.l}敗 ${b.online.d}分`, `Online: ${b.online.w}W ${b.online.l}L ${b.online.d}D`)}</p>
        <table className="wld">
          <thead><tr><th>CPU</th><th>{t('勝ち', 'Won')}</th><th>{t('負け', 'Lost')}</th><th>{t('引分', 'Drawn')}</th></tr></thead>
          <tbody>
            {(['easy', 'normal', 'hard'] as const).map((l) => <tr key={l}><th>{l.toUpperCase()}</th><td>{b.cpu[l].w}</td><td>{b.cpu[l].l}</td><td>{b.cpu[l].d}</td></tr>)}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2>{t('最近の対戦', 'Recent battles')}</h2>
        {b.history.length === 0 ? <p>{t('まだ対戦していません。', 'No battles yet.')}</p> : (
          <ul className="history">
            {b.history.slice(0, 20).map((h, i) => (
              <li key={i}>
                <span className="h-date">{h.at.slice(0, 10)}</span>
                <span>{h.players[0]} <b>{h.wins[0]}−{h.wins[1]}</b> {h.players[1]}</span>
                <span className="h-mode">{h.kind === 'online' ? '🌐 ' : ''}{modeDef(h.mode).ja}{h.end === 'resign' ? t('（降参）', ' (resigned)') : h.end === 'disconnect' ? t('（通信切断で終了）', ' (ended by disconnect)') : ''}</span>
                <span className="h-res">{h.winner === null ? t('引き分け', 'Draw') : t(`${h.players[h.winner]} 勝利`, `${h.players[h.winner]} won`)}</span>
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
  const switchLang = useSwitchLang();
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
    setMsg(t('保存データを書き出しました。', 'Save data exported.'));
  };
  const doImport = async (f: File) => {
    try {
      replaceSave(importSave(await f.text()));
      setMsg(t('保存データを読み込みました。', 'Save data imported.'));
    } catch (e) {
      setMsg(t(`読み込みに失敗しました：${e instanceof Error ? e.message : e}`, `Import failed: ${e instanceof Error ? e.message : e}`));
    }
  };
  return (
    <div className="page settings">
      <TopBar title={t('設定', 'Settings')} />
      <section className="panel">
        <h2>{t('言語', 'Language')} / Language</h2>
        <div className="segmented" role="radiogroup">
          {([['ja', '日本語'], ['en', 'English']] as [Lang, string][]).map(([v, l]) => (
            <button type="button" key={v} role="radio" aria-checked={getLang() === v} className={getLang() === v ? 'on' : ''} onClick={() => switchLang(v)} data-testid={`lang-${v}`}>{l}</button>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>{t('サウンド', 'Sound')}</h2>
        <label className="switch">
          <input type="checkbox" checked={st.sound} onChange={(e) => { set({ sound: e.target.checked }); if (e.target.checked) setTimeout(() => sound.play('confirm'), 50); }} data-testid="sound-toggle" />
          <span>{t('効果音', 'Sound effects')} {st.sound ? 'ON' : 'OFF'}</span>
        </label>
        <label className="field">
          <span>{t('音量', 'Volume')}</span>
          <input type="range" min={0} max={1} step={0.1} value={st.volume} onChange={(e) => set({ volume: Number(e.target.value) })} onPointerUp={() => sound.play('tap')} />
        </label>
      </section>
      <section className="panel">
        <h2>{t('バトル演出', 'Battle effects')}</h2>
        <div className="segmented" role="radiogroup">
          {([['full', t('豪華', 'Full')], ['standard', t('標準', 'Standard')], ['fast', t('高速', 'Fast')], ['off', t('なし', 'Off')]] as [AnimationSetting, string][]).map(([v, l]) => (
            <button type="button" key={v} role="radio" aria-checked={st.animation === v} className={st.animation === v ? 'on' : ''} onClick={() => set({ animation: v })} data-testid={`anim-${v}`}>{l}</button>
          ))}
        </div>
        <p className="small">{t('豪華：すべての演出とパーティクル。標準：パーティクルを減らし演出を短く。高速：対戦テンポを最優先。なし：演出を省略してすぐに結果を表示します。', 'Full: every effect and particle. Standard: fewer particles, shorter effects. Fast: battle tempo comes first. Off: skip effects and show results right away.')}</p>
      </section>
      <section className="panel">
        <h2>{t('プレイヤー名（初期値）', 'Default player names')}</h2>
        {[0, 1].map((i) => (
          <label key={i} className="field">
            <span>{t(`プレイヤー${i + 1}`, `Player ${i + 1}`)}</span>
            <input value={st.playerNames[i]} maxLength={12} onChange={(e) => { const n = [...st.playerNames] as [string, string]; n[i] = e.target.value; set({ playerNames: n }); }} />
          </label>
        ))}
      </section>
      <section className="panel">
        <h2>{t('保存データ', 'Save data')}</h2>
        <div className="row">
          <button type="button" className="btn" onClick={doExport} data-testid="export">{t('エクスポート（JSON）', 'Export (JSON)')}</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} data-testid="import">{t('インポート', 'Import')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} data-testid="import-file" />
          <button type="button" className="btn danger" onClick={() => { if (confirm(t('記録・コレクション・設定をすべて消去します。よろしいですか？', 'This erases all records, your collection and settings. Continue?'))) { replaceSave(defaultSave()); setMsg(t('初期化しました。', 'Reset complete.')); } }}>{t('すべて初期化', 'Reset everything')}</button>
        </div>
        {msg && <p className="msg" role="status">{msg}</p>}
      </section>
      <section className="panel">
        <h2>{t('データについて', 'About the data')}</h2>
        <p className="small">{t(`データ版 ${data.meta.dataVersion}（${data.meta.generated} 生成）・${data.meta.countryCount}か国・${data.meta.statCount}統計`, `Data version ${data.meta.dataVersion} (built ${data.meta.generated}) · ${data.meta.countryCount} countries · ${data.meta.statCount} stats`)}</p>
        <a className="btn small" href={href('/sources')}>{t('データ出典・利用条件', 'Data sources & terms')}</a>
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
      <TopBar title={t('データ出典・利用条件', 'Data sources & terms')} />
      <section className="panel">
        <p>{t('このゲームの勝敗は、以下の公的機関が公開している実際の統計データで決まります。架空のデータや生成AIによる補完は行っていません。', 'Every result in this game is decided by real statistics published by the public organizations below. No made-up data or AI-generated gap filling is used.')}</p>
        <ul className="src-list">
          {bySrc.map(({ id, s, n, years }) => (
            <li key={id}>
              <b>{s.ja}</b>
              <span>{t(`${n} 統計・年度 `, `${n} stats · years `)}{years.length > 1 ? `${years[0]}${t('〜', '–')}${years[years.length - 1]}` : years[0]}</span>
              <span>{t('利用条件：', 'Terms: ')}{s.license}{t('（', ' (')}<a href={s.licenseUrl} target="_blank" rel="noopener noreferrer">{t('詳細', 'details')}</a>{t('）', ')')}</span>
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>
            </li>
          ))}
          <li><b>{t('国名（日本語）・地域区分', 'Country names & regions')}</b><span>Unicode CLDR{t('（', ' (')}Unicode License{t('）', ')')}</span></li>
          <li><b>{t('首都名（日本語）', 'Capital names')}</b><span>{t('Wikidata（CC0）。複数の首都がある国などは外務省の表記に合わせて調整', 'Japanese names: Wikidata (CC0), adjusted to the Japanese Ministry of Foreign Affairs style where needed. English names use common English spellings.')}</span></li>
          <li><b>{t('世界地図', 'World map')}</b><span>{t('Natural Earth（パブリックドメイン）を簡略化して使用。国境の正確さや領有権についての立場を示すものではありません', 'Natural Earth (public domain), simplified. It does not represent accurate borders or any position on territorial claims')}</span></li>
          <li><b>{t('国旗', 'Flags')}</b><span>flag-icons{t('（', ' (')}MIT License{t('）', ')')}</span></li>
        </ul>
      </section>
      <section className="panel">
        <h2>{t('データの扱い', 'How the data is used')}</h2>
        <ul className="small">
          <li>{t('同じ統計では、すべての国で同じ年度の値を使っています（年度は統計ごとに異なります）。', 'Within a statistic, every country uses the same year (the year differs between statistics).')}</li>
          <li>{t('データがない国は「データなし」として扱い、ゼロとは区別しています。', 'Countries without data are shown as "No data", which is different from zero.')}</li>
          <li>{t('勝敗判定は表示用に丸める前の値で行います。同じ値なら引き分けです。', 'Results are decided using values before rounding for display. Equal values are a draw.')}</li>
          <li>{t('レーダーチャートは統計の世界順位から自動計算したゲーム用の合成指標です。国の優劣を示すものではなく、勝敗にも使いません。', 'The radar chart is a game score calculated from world rankings. It does not rank countries as better or worse and is never used to decide results.')}</li>
          <li>{t('USGS の鉱物統計は主要産出国のみが国別に公表されているため、クイズ・図鑑専用です。', 'USGS mineral statistics list only major producers by country, so they are used only in the quiz and encyclopedia.')}</li>
          <li>{t('推計値を含む場合は「推計」と表示しています。', 'Estimated values are marked "est.".')}</li>
        </ul>
      </section>
    </div>
  );
}
