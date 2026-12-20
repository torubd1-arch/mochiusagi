// 開発実績：合計・月ごとの 完成数（年を 切りかえ）・最近 完成したもの
import { useState } from 'react';
import { stats } from '../core/query';
import { useData } from '../ui/ctx';
import { href } from '../ui/router';
import { AppIcon, CategoryChip, fmtDate } from '../ui/parts';

export function Stats() {
  const s = useData();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const st = stats(s, year, thisYear);
  const idx = st.years.indexOf(year);

  return (
    <div className="page">
      <div className="page-head"><h1>🏆 開発実績</h1></div>
      <section className="dash">
        <div className="tile"><span className="tile-emoji">🎉</span><span className="tile-n">{st.built}</span><span className="tile-label">制作済みアプリ</span></div>
        <div className="tile"><span className="tile-emoji">💭</span><span className="tile-n">{st.plans}</span><span className="tile-label">構想・開発中</span></div>
        <div className="tile"><span className="tile-emoji">✅</span><span className="tile-n">{st.doneIdeas}</span><span className="tile-label">実現したアイデア</span></div>
      </section>

      <div className="year-switch" role="group" aria-label="年の切りかえ">
        <button className="icon-btn" aria-label="前の年" disabled={idx >= st.years.length - 1} onClick={() => setYear(st.years[idx + 1])}>◀</button>
        <select aria-label="年" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {st.years.map((y) => <option key={y} value={y}>{y}年</option>)}
        </select>
        <button className="icon-btn" aria-label="次の年" disabled={idx <= 0} onClick={() => setYear(st.years[idx - 1])}>▶</button>
      </div>

      <section className="block">
        <h2>🎉 完成したアプリ（{year}年：{st.yearApps}個）</h2>
        <BarChart values={st.monthlyApps} series="s1" unit="個" title={`${year}年の 月ごとの 完成アプリ数`} />
      </section>
      <section className="block">
        <h2>✅ 完了した改修アイデア（{year}年：{st.yearIdeas}件）</h2>
        <BarChart values={st.monthlyIdeas} series="s2" unit="件" title={`${year}年の 月ごとの 改修完了数`} />
      </section>

      <section className="block">
        <h2>最近 完成したアプリ</h2>
        {!st.recentApps.length && <p className="muted">ステータスを「制作済み」にすると ここに 並びます。</p>}
        <ul className="recent">
          {st.recentApps.map((a) => (
            <li key={a.id}><a href={href(`/app/${a.id}`)}><AppIcon app={a} size={28} /> <b>{a.name}</b> <small>{fmtDate(a.completedAt)}</small></a></li>
          ))}
        </ul>
      </section>
      <section className="block">
        <h2>最近 完了した改修</h2>
        {!st.recentIdeas.length && <p className="muted">アイデアを「完了」にすると ここに 並びます。</p>}
        <ul className="recent">
          {st.recentIdeas.map((i) => {
            const app = s.apps.get(i.appId);
            return (
              <li key={i.id}>
                <a href={href(`/app/${i.appId}`)}>{app && <AppIcon app={app} size={22} />} <span className="muted small">{app?.name}</span> <b>{i.title}</b> <CategoryChip c={i.category} /> <small>{fmtDate(i.doneAt)}</small></a>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** 月ごとの 縦棒（1系列なので 凡例なし。値は 棒の上と ツールチップ、表でも 見られる） */
function BarChart({ values, series, unit, title }: { values: number[]; series: 's1' | 's2'; unit: string; title: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  const nice = max <= 4 ? max : Math.ceil(max / 2) * 2;
  const W = 600, H = 200, L = 28, B = 24, T = 18;
  const pw = W - L - 8, ph = H - B - T;
  const slot = pw / 12;
  const bw = Math.min(28, slot * 0.6);
  const ticks = nice <= 4 ? Array.from({ length: nice + 1 }, (_, k) => k) : [0, nice / 2, nice];
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}：${values.map((v, m) => `${m + 1}月 ${v}${unit}`).join('、')}`}>
        {ticks.map((t) => {
          const y = T + ph - (t / nice) * ph;
          return (
            <g key={t}>
              <line x1={L} x2={W - 8} y1={y} y2={y} className={t === 0 ? 'axis' : 'grid'} />
              <text x={L - 6} y={y + 4} textAnchor="end" className="tick">{t}</text>
            </g>
          );
        })}
        {values.map((v, m) => {
          const x = L + slot * m + (slot - bw) / 2;
          const h = (v / nice) * ph;
          const y = T + ph - h;
          const r = Math.min(4, h);
          return (
            <g key={m} onMouseEnter={() => setHover(m)} onMouseLeave={() => setHover(null)} onClick={() => setHover(m)}>
              <rect x={L + slot * m} y={T} width={slot} height={ph + B} fill="transparent" />
              {v > 0 && (
                <path className={`bar ${series}${hover === m ? ' hot' : ''}`} d={`M${x},${T + ph} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${T + ph} Z`} />
              )}
              {v > 0 && <text x={x + bw / 2} y={y - 5} textAnchor="middle" className="val">{v}</text>}
              <text x={L + slot * m + slot / 2} y={H - 6} textAnchor="middle" className="tick">{m + 1}月</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && <div className="chart-tip" role="status">{hover + 1}月：{values[hover]}{unit}</div>}
      <details className="chart-table">
        <summary>表で見る</summary>
        <table>
          <thead><tr>{values.map((_, m) => <th key={m}>{m + 1}月</th>)}</tr></thead>
          <tbody><tr>{values.map((v, m) => <td key={m}>{v}</td>)}</tr></tbody>
        </table>
      </details>
    </figure>
  );
}
