/** @jsxImportSource react */
// 保護者向けの記録
import { useState } from 'react';
import { useApp } from '../app/ctx';
import { parseCourseId } from '../gen';
import { fmtSec } from '../game/session';
import { parentStats } from '../store/progress';
import { LineChart } from '../ui/LineChart';
import { ZUKAN, zukanStatus } from '../gen/zukan';
import { LEVEL_NAME, WORLD_INFO } from './Worlds';
import { LESSONS } from '../learn/lessons';

const PERIODS = [
  { id: '7', label: '7日', days: 7 },
  { id: '30', label: '30日', days: 30 },
  { id: 'all', label: 'すべて', days: null },
] as const;

const pct = (x: number | null) => (x == null ? '－' : `${Math.round(x * 100)}%`);

export function Parent() {
  const { data, go, today } = useApp();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['id']>('7');
  const p = PERIODS.find((x) => x.id === period)!;
  const st = parentStats(data, today, p.days);
  const courseName = (id: string) => {
    const c = parseCourseId(id);
    return c ? `${WORLD_INFO[c.world].name} Lv${c.level}（${LEVEL_NAME[c.level]}）` : id;
  };
  return (
    <div className="page parent">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>保護者向けの記録</h1>
        <button type="button" className="btn small" onClick={() => go({ name: 'settings' })}>設定</button>
      </header>
      <div className="tabs" role="tablist" aria-label="期間">
        {PERIODS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={period === x.id} className={`btn tab ${period === x.id ? 'on' : ''}`} onClick={() => setPeriod(x.id)}>{x.label}</button>
        ))}
      </div>
      <section className="tiles">
        <div className="tile"><span className="tile-v">{st.days}</span><span className="tile-l">遊んだ日数</span></div>
        <div className="tile"><span className="tile-v">{st.sessions.length}</span><span className="tile-l">プレイ回数</span></div>
        <div className="tile"><span className="tile-v">{pct(st.firstRate)}</span><span className="tile-l">初回正解率</span></div>
        <div className="tile"><span className="tile-v">{data.playDays.length}</span><span className="tile-l">累計の遊んだ日数</span></div>
      </section>

      <section className="card-box">
        <h2>まなぶ（ずんだもんの声のレッスン）</h2>
        <p className="hint">練習の前に、水のかさ・時計・長さを声と絵で学ぶレッスンです（大きさの感じと、L・dL・mL、1時間＝60分、cm・mm・m などの関係）。いつでも自由に見られます（ほかの画面の条件にはしていません）。途中に確認の問題があり、まちがえると説明をもう一度聞いてから選びなおします。</p>
        <ul className="lesson-progress">{LESSONS.map((l) => <li key={l.id}>{data.lessons.includes(l.id) ? '✔' : '・'} {l.title}</li>)}</ul>
      </section>

      <section className="card-box">
        <h2>絵なしでできる単位（たんいずかん）</h2>
        <p className="hint">基本の単位は、絵を見て答える → 数字を「？」にした絵で答える → 絵なしで答える、と段階的に進みます。1回目の正解が続くと進み（絵あり2回・「？」3回）、まちがえると1段階もどります。絵なしでヒントを見た回は進みません。</p>
        <p><b>{ZUKAN.filter((e) => zukanStatus(data.pics, e).done).length} / {ZUKAN.length}</b> 項目を絵なしで答えられるようになりました。</p>
        <table className="data-table"><thead><tr><th>項目</th><th>いまの段階</th></tr></thead>
          <tbody>{ZUKAN.map((e) => {
            const z = zukanStatus(data.pics, e);
            const now = z.stage == null ? 'まだ出題なし' : ['絵を見て答える', '「？」の絵で答える', '絵なしで答える'][z.stage];
            return <tr key={e.id}><td>{e.title}</td><td>{now}{z.done ? ' ✔ 達成' : ''}</td></tr>;
          })}</tbody>
        </table>
      </section>

      <section className="card-box">
        <h2>今日の復習候補</h2>
        {st.dueToday.length ? (
          <ul className="list">{st.dueToday.map((d) => <li key={d.skill}>{d.name}<small>（予定日 {d.due}）</small></li>)}</ul>
        ) : <p className="hint">今日の復習候補はありません。</p>}
        <p className="hint">「きょうのぼうけん」で、復習候補から優先して出題されます（新しい技能3・復習4・得意3が目安）。</p>
      </section>

      <section className="card-box">
        <h2>苦手な技能（初回正解率80%未満・2問以上）</h2>
        {st.weak.length ? (
          <table className="data-table"><thead><tr><th>技能</th><th>初回正解率</th><th>出題数</th></tr></thead>
            <tbody>{st.weak.map((w) => <tr key={w.skill}><td>{w.name}</td><td>{pct(w.rate)}</td><td>{w.n}</td></tr>)}</tbody>
          </table>
        ) : <p className="hint">この期間に苦手な技能は見つかっていません。</p>}
      </section>

      <section className="card-box">
        <h2>初回正解率の推移（日ごと）</h2>
        <LineChart yLabel="初回正解率" yMax={1} fmtY={(x) => `${Math.round(x * 100)}%`}
          points={st.accuracy.map((a) => ({ x: a.date.slice(5).replace('-', '/'), y: a.rate, tip: `${a.date} ${pct(a.rate)}` }))} />
      </section>

      <section className="card-box">
        <h2>コース別のタイムの推移</h2>
        {st.courseTrends.length === 0 && <p className="hint">この期間のタイムアタックはありません。</p>}
        {st.courseTrends.map((c) => (
          <div key={c.courseId} className="trend">
            <h3>{courseName(c.courseId)}</h3>
            <LineChart yLabel={`${courseName(c.courseId)} のタイム（秒）`} fmtY={(x) => `${Math.round(x)}秒`}
              points={c.points.map((pt) => ({ x: pt.date.slice(5).replace('-', '/'), y: pt.sec, tip: `${pt.date} ${pt.sec.toFixed(1)}秒（初回正解 ${pt.first}/10）` }))} />
          </div>
        ))}
      </section>

      <section className="card-box">
        <h2>プレイの一覧</h2>
        <table className="data-table">
          <thead><tr><th>日付</th><th>モード</th><th>タイム</th><th>初回正解</th><th>記録</th></tr></thead>
          <tbody>
            {[...st.sessions].reverse().slice(0, 50).map((r) => (
              <tr key={r.id}>
                <td>{r.date}</td>
                <td>{r.mode === 'daily' ? 'きょうのぼうけん' : courseName(r.courseId)}</td>
                <td>{fmtSec(r.timeMs)}秒{r.penalties ? `（誤答${r.penalties}）` : ''}</td>
                <td>{r.firstCorrect}/{r.total}</td>
                <td>{r.official ? '公式' : '中断→再開'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
