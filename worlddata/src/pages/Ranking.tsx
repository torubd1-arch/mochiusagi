import { useMemo, useState } from 'react';
import { useApp } from '../app/context';
import { href } from '../app/router';
import { Flag } from '../components/Card';
import { CompareBars, TopBar } from '../components/Common';
import { formatValue } from '../data/format';

export function RankingList() {
  const { data } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const list = useMemo(() => data.stats.filter((s) => (!cat || s.cat === cat) && (!q || s.ja.includes(q) || s.en.toLowerCase().includes(q.toLowerCase()))), [data, q, cat]);
  return (
    <div className="page ranking">
      <TopBar title="世界ランキング" right={<a className="btn small" href={href('/compare')}>国を比較</a>} />
      <div className="filters">
        <input type="search" placeholder="統計を検索（例：コーヒー、人口）" value={q} onChange={(e) => setQ(e.target.value)} aria-label="統計検索" data-testid="stat-search" />
        <div className="chips">
          <button type="button" className={`chip-btn ${cat === '' ? 'on' : ''}`} onClick={() => setCat('')}>すべて</button>
          {data.meta.categories.map((c) => (
            <button type="button" key={c.id} className={`chip-btn ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>{c.ja}</button>
          ))}
        </div>
        <p className="small">{list.length} 項目</p>
      </div>
      <ul className="stat-list">
        {list.map((s) => {
          const top = data.ranking(s.id)[0];
          return (
            <li key={s.id}>
              <a href={href(`/ranking/${s.id}`)} data-testid="stat-link">
                <span className="sl-name">{s.ja}</span>
                <span className="sl-meta">{data.categoryJa(s.cat)}・{s.year}年・{s.n}か国{s.battle ? '・⚔️バトル' : ''}</span>
                {top && <span className="sl-top"><Flag iso={top.iso} className="flag-xs" /> 1位 {data.country(top.iso).ja}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function RankingDetail({ statId }: { statId: string }) {
  const { data } = useApp();
  const s = data.statMap.get(statId);
  const [asc, setAsc] = useState(false);
  const [limit, setLimit] = useState(50);
  if (!s) return <div className="page"><TopBar title="ランキング" back="/ranking" /><p className="empty">統計が見つかりません。</p></div>;
  const rows = data.ranking(statId);
  const shown = (asc ? rows.slice().reverse() : rows).slice(0, limit);
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-12);
  const hasNeg = rows.some((r) => r.value < 0);
  const src = data.meta.sources[s.src];
  return (
    <div className="page ranking-detail">
      <TopBar title={s.ja} back="/ranking" />
      <section className="panel stat-info">
        <p><b>{data.categoryJa(s.cat)}</b>・{data.yearLabel(s)}・データのある <b>{rows.length}</b> か国（全{data.meta.countryCount}か国中、欠損 {data.meta.countryCount - rows.length}）</p>
        <p className="small">出典：<a href={src.url} target="_blank" rel="noopener noreferrer">{data.sourceLabel(s)}</a>（{s.srcCode}）／利用条件：{src.license}／取得日 {s.fetched}</p>
        {s.note && <p className="small note">※ {s.note}</p>}
        <p className="small">{s.en}</p>
        <div className="row">
          <button type="button" className="btn small" onClick={() => setAsc(!asc)} data-testid="toggle-order">{asc ? '▲ 下位から' : '▼ 上位から'}</button>
          <span className="small">{s.battle ? '⚔️ カードバトルのお題になります' : 'クイズ・図鑑用（カードバトルには国数・データ条件が不足）'}</span>
        </div>
      </section>
      <ol className="rank-table" data-testid="rank-table">
        {shown.map((r) => {
          const pct = (Math.abs(r.value) / max) * (hasNeg ? 50 : 100);
          return (
            <li key={r.iso}>
              <span className="rk">{r.rank}</span>
              <a href={href(`/zukan/${r.iso}`)} className="rk-country"><Flag iso={r.iso} className="flag-xs" /> {data.country(r.iso).ja}</a>
              <span className="rk-bar">
                {hasNeg && <span className="zero-line" />}
                <span className={`bar ${r.value < 0 ? 'neg' : ''}`} style={hasNeg ? { width: `${pct}%`, [r.value < 0 ? 'right' : 'left']: '50%' } : { width: `${Math.max(pct, 0.5)}%` }} />
              </span>
              <span className="rk-val">{formatValue(r.value, s.unit)}{data.isEstimated(statId, r.iso) && <span className="est">推計</span>}</span>
            </li>
          );
        })}
      </ol>
      {limit < rows.length && <div className="row center"><button type="button" className="btn" onClick={() => setLimit(rows.length)}>すべて表示（{rows.length}か国）</button></div>}
    </div>
  );
}

export function ComparePage() {
  const { data } = useApp();
  const [picked, setPicked] = useState<string[]>(['JPN', 'BRA', 'FRA']);
  const [statId, setStatId] = useState('population');
  const [q, setQ] = useState('');
  const s = data.stat(statId);
  const cands = q ? data.countries.filter((c) => c.ja.includes(q) && !picked.includes(c.iso3)).slice(0, 8) : [];
  const items = picked.filter((iso) => data.value(statId, iso) !== undefined).map((iso) => ({ iso, value: data.value(statId, iso)!, label: data.country(iso).ja }));
  const missing = picked.filter((iso) => data.value(statId, iso) === undefined);
  return (
    <div className="page compare-page">
      <TopBar title="国を比較" back="/ranking" />
      <section className="panel">
        <h2>比較する国（最大6か国）</h2>
        <div className="picked">
          {picked.map((iso) => (
            <button type="button" key={iso} className="chip-btn on" onClick={() => setPicked(picked.filter((x) => x !== iso))}>
              <Flag iso={iso} className="flag-xs" /> {data.country(iso).ja} ✕
            </button>
          ))}
        </div>
        {picked.length < 6 && (
          <>
            <input type="search" placeholder="国を追加（国名を入力）" value={q} onChange={(e) => setQ(e.target.value)} aria-label="比較する国を追加" />
            <div className="picked">
              {cands.map((c) => <button type="button" key={c.iso3} className="chip-btn" onClick={() => { setPicked([...picked, c.iso3]); setQ(''); }}><Flag iso={c.iso3} className="flag-xs" /> {c.ja}</button>)}
            </div>
          </>
        )}
        <label className="field">
          <span>統計</span>
          <select value={statId} onChange={(e) => setStatId(e.target.value)}>
            {data.meta.categories.map((c) => (
              <optgroup key={c.id} label={c.ja}>
                {data.stats.filter((x) => x.cat === c.id).map((x) => <option key={x.id} value={x.id}>{x.ja}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      </section>
      <section className="panel">
        <h2>{s.ja}（{data.yearLabel(s)}）</h2>
        {items.length > 0 ? <CompareBars unit={s.unit} items={items} /> : <p>データのある国がありません。</p>}
        {missing.length > 0 && <p className="small">データなし：{missing.map((m) => data.country(m).ja).join('、')}</p>}
        <p className="small">出典：{data.sourceLabel(s)}</p>
        <p className="small"><a href={href(`/ranking/${s.id}`)}>この統計の世界ランキング ›</a></p>
      </section>
    </div>
  );
}
