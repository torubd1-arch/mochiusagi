import { useMemo, useState } from 'react';
import { useApp } from '../app/context';
import { href } from '../app/router';
import { Flag } from '../components/Card';
import { CompareBars, TopBar } from '../components/Common';
import { formatValue } from '../data/format';
import { getLang, t } from '../i18n/lang';

export function RankingList() {
  const { data } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const list = useMemo(() => data.stats.filter((s) => (!cat || s.cat === cat) && (!q || s.ja.toLowerCase().includes(q.toLowerCase()) || s.en.toLowerCase().includes(q.toLowerCase()))), [data, q, cat]);
  return (
    <div className="page ranking">
      <TopBar title={t('世界ランキング', 'World Rankings')} right={<a className="btn small" href={href('/compare')}>{t('国を比較', 'Compare')}</a>} />
      <div className="filters">
        <input type="search" placeholder={t('統計を検索（例：コーヒー、人口）', 'Search stats (e.g. coffee, population)')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('統計検索', 'Stat search')} data-testid="stat-search" />
        <div className="chips">
          <button type="button" className={`chip-btn ${cat === '' ? 'on' : ''}`} onClick={() => setCat('')}>{t('すべて', 'All')}</button>
          {data.meta.categories.map((c) => (
            <button type="button" key={c.id} className={`chip-btn ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>{c.ja}</button>
          ))}
        </div>
        <p className="small">{t(`${list.length} 項目`, `${list.length} stats`)}</p>
      </div>
      <ul className="stat-list">
        {list.map((s) => {
          const top = data.ranking(s.id)[0];
          return (
            <li key={s.id}>
              <a href={href(`/ranking/${s.id}`)} data-testid="stat-link">
                <span className="sl-name">{s.ja}</span>
                <span className="sl-meta">{t(`${data.categoryJa(s.cat)}・${s.year}年・${s.n}か国${s.battle ? '・⚔️バトル' : ''}`, `${data.categoryJa(s.cat)} · ${s.year} · ${s.n} countries${s.battle ? ' · ⚔️ Battle' : ''}`)}</span>
                {top && <span className="sl-top"><Flag iso={top.iso} className="flag-xs" /> {t('1位', '#1')} {data.country(top.iso).ja}</span>}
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
  if (!s) return <div className="page"><TopBar title={t('ランキング', 'Ranking')} back="/ranking" /><p className="empty">{t('統計が見つかりません。', 'Statistic not found.')}</p></div>;
  const rows = data.ranking(statId);
  const shown = (asc ? rows.slice().reverse() : rows).slice(0, limit);
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-12);
  const hasNeg = rows.some((r) => r.value < 0);
  const src = data.meta.sources[s.src];
  return (
    <div className="page ranking-detail">
      <TopBar title={s.ja} back="/ranking" prevBack />
      <section className="panel stat-info">
        {getLang() === 'ja'
          ? <p><b>{data.categoryJa(s.cat)}</b>・{data.yearLabel(s)}・データのある <b>{rows.length}</b> か国（全{data.meta.countryCount}か国中、欠損 {data.meta.countryCount - rows.length}）</p>
          : <p><b>{data.categoryJa(s.cat)}</b> · {data.yearLabel(s)} · <b>{rows.length}</b> countries with data (of {data.meta.countryCount}; {data.meta.countryCount - rows.length} missing)</p>}
        <p className="small">{t('出典：', 'Source: ')}<a href={src.url} target="_blank" rel="noopener noreferrer">{data.sourceLabel(s)}</a>{t('（', ' (')}{s.srcCode}{t('）', ')')}{t('／利用条件：', ' / Terms: ')}{src.license}{t('／取得日 ', ' / Retrieved ')}{s.fetched}</p>
        {s.note && <p className="small note">※ {s.note}</p>}
        <p className="small">{s.en}</p>
        <div className="row">
          <button type="button" className="btn small" onClick={() => setAsc(!asc)} data-testid="toggle-order">{asc ? t('▲ 下位から', '▲ From bottom') : t('▼ 上位から', '▼ From top')}</button>
          <span className="small">{s.battle ? t('⚔️ カードバトルのお題になります', '⚔️ Used as a card battle topic') : t('クイズ・図鑑用（カードバトルには国数・データ条件が不足）', 'For quiz & encyclopedia only (not enough countries/data for card battles)')}</span>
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
              <span className="rk-val">{formatValue(r.value, s.unit)}{data.isEstimated(statId, r.iso) && <span className="est">{t('推計', 'est.')}</span>}</span>
            </li>
          );
        })}
      </ol>
      {limit < rows.length && <div className="row center"><button type="button" className="btn" onClick={() => setLimit(rows.length)}>{t(`すべて表示（${rows.length}か国）`, `Show all (${rows.length} countries)`)}</button></div>}
    </div>
  );
}

export function ComparePage() {
  const { data } = useApp();
  const [picked, setPicked] = useState<string[]>(['JPN', 'BRA', 'FRA']);
  const [statId, setStatId] = useState('population');
  const [q, setQ] = useState('');
  const s = data.stat(statId);
  const cands = q ? data.countries.filter((c) => c.ja.toLowerCase().includes(q.toLowerCase()) && !picked.includes(c.iso3)).slice(0, 8) : [];
  const items = picked.filter((iso) => data.value(statId, iso) !== undefined).map((iso) => ({ iso, value: data.value(statId, iso)!, label: data.country(iso).ja }));
  const missing = picked.filter((iso) => data.value(statId, iso) === undefined);
  return (
    <div className="page compare-page">
      <TopBar title={t('国を比較', 'Compare countries')} back="/ranking" prevBack />
      <section className="panel">
        <h2>{t('比較する国（最大6か国）', 'Countries to compare (up to 6)')}</h2>
        <div className="picked">
          {picked.map((iso) => (
            <button type="button" key={iso} className="chip-btn on" onClick={() => setPicked(picked.filter((x) => x !== iso))}>
              <Flag iso={iso} className="flag-xs" /> {data.country(iso).ja} ✕
            </button>
          ))}
        </div>
        {picked.length < 6 && (
          <>
            <input type="search" placeholder={t('国を追加（国名を入力）', 'Add a country (type a name)')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('比較する国を追加', 'Add a country to compare')} />
            <div className="picked">
              {cands.map((c) => <button type="button" key={c.iso3} className="chip-btn" onClick={() => { setPicked([...picked, c.iso3]); setQ(''); }}><Flag iso={c.iso3} className="flag-xs" /> {c.ja}</button>)}
            </div>
          </>
        )}
        <label className="field">
          <span>{t('統計', 'Statistic')}</span>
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
        <h2>{s.ja}{t('（', ' (')}{data.yearLabel(s)}{t('）', ')')}</h2>
        {items.length > 0 ? <CompareBars unit={s.unit} items={items} /> : <p>{t('データのある国がありません。', 'No countries have data.')}</p>}
        {missing.length > 0 && <p className="small">{t('データなし：', 'No data: ')}{missing.map((m) => data.country(m).ja).join(t('、', ', '))}</p>}
        <p className="small">{t('出典：', 'Source: ')}{data.sourceLabel(s)}</p>
        <p className="small"><a href={href(`/ranking/${s.id}`)}>{t('この統計の世界ランキング ›', 'World ranking for this stat ›')}</a></p>
      </section>
    </div>
  );
}
