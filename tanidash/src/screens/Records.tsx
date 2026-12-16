// こども向けの きろく：カレンダー・コースごとの ベストと グラフ
import { useState } from 'react';
import { useApp } from '../app/ctx';
import { COURSE_VERSION } from '../config';
import { COURSE_WORLDS, courseId, LEVELS } from '../gen';
import { fmtSec } from '../game/session';
import { courseStat } from '../store/progress';
import { LineChart } from '../ui/LineChart';
import { LEVEL_NAME, WORLD_INFO } from './Worlds';

export function Calendar({ days, month }: { days: string[]; month: Date }) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const first = new Date(y, m, 1).getDay();
  const n = new Date(y, m + 1, 0).getDate();
  const set = new Set(days);
  const cells = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  const key = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return (
    <div className="calendar" role="grid" aria-label={`${y}ねん ${m + 1}がつ`}>
      {['にち', 'げつ', 'か', 'すい', 'もく', 'きん', 'ど'].map((w) => <span key={w} className="cal-h">{w}</span>)}
      {cells.map((d, i) => d == null ? <span key={i} /> : (
        <span key={i} className={`cal-d ${set.has(key(d)) ? 'played' : ''}`} aria-label={`${d}にち${set.has(key(d)) ? ' あそんだ' : ''}`}>
          {d}{set.has(key(d)) && <span className="stamp" aria-hidden="true">★</span>}
        </span>
      ))}
    </div>
  );
}

export function Records() {
  const { data, go } = useApp();
  const [month, setMonth] = useState(() => new Date());
  const [sel, setSel] = useState('water-1');
  const v = String(COURSE_VERSION);
  const runs = data.sessions.filter((r) => r.courseId === sel && r.official && r.courseVersion === COURSE_VERSION).slice(-15);
  return (
    <div className="page records">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>きろく</h1>
      </header>
      <section className="card-box">
        <div className="row spread">
          <button type="button" className="btn small" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="まえの つき">◀</button>
          <h2>{month.getFullYear()}ねん {month.getMonth() + 1}がつ</h2>
          <button type="button" className="btn small" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="つぎの つき">▶</button>
        </div>
        <Calendar days={data.playDays} month={month} />
        <p>あそんだ日：ぜんぶで <b>{data.playDays.length}日</b></p>
      </section>
      <section className="card-box">
        <h2>コースの ベスト</h2>
        <table className="best-table">
          <thead><tr><th>くに</th>{LEVELS.map((lv) => <th key={lv}>Lv{lv}</th>)}</tr></thead>
          <tbody>
            {COURSE_WORLDS.map((w) => (
              <tr key={w}>
                <th>{WORLD_INFO[w].emoji} {WORLD_INFO[w].name}</th>
                {LEVELS.map((lv) => {
                  const id = courseId(w, lv);
                  const c = courseStat(data, id);
                  return (
                    <td key={lv}>
                      <button type="button" className={`btn small cell ${sel === id ? 'on' : ''}`} aria-pressed={sel === id} onClick={() => setSel(id)}>
                        {c.best[v] != null ? `${fmtSec(c.best[v])}` : c.clears ? 'クリア' : '－'}
                        {c.bestPerfect[v] != null && <span aria-label="ぜんもん せいかい"> 💯</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card-box">
        <h2>{WORLD_INFO[sel.split('-')[0] as 'water'].name} Lv{sel.split('-')[1]} {LEVEL_NAME[Number(sel.split('-')[1]) as 1]} の タイム</h2>
        <LineChart yLabel="タイム（びょう）" fmtY={(x) => `${Math.round(x)}`}
          points={runs.map((r) => ({ x: r.date.slice(5).replace('-', '/'), y: r.timeMs / 1000, tip: `${r.date} ${fmtSec(r.timeMs)}びょう（せいかい ${r.firstCorrect}）` }))} />
        {runs.length > 0 && (
          <details>
            <summary>ひょうで みる</summary>
            <table className="data-table"><thead><tr><th>ひ</th><th>タイム</th><th>1かいめ せいかい</th></tr></thead>
              <tbody>{runs.map((r) => <tr key={r.id}><td>{r.date}</td><td>{fmtSec(r.timeMs)}</td><td>{r.firstCorrect}/{r.total}</td></tr>)}</tbody>
            </table>
          </details>
        )}
      </section>
    </div>
  );
}
