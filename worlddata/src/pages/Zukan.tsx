import { useMemo, useState } from 'react';
import { useApp } from '../app/context';
import { href } from '../app/router';
import { CountryCard, Flag } from '../components/Card';
import { TopBar } from '../components/Common';
import { AXES, Radar } from '../components/Radar';
import { formatRank, formatValue } from '../data/format';
import type { AxisId } from '../data/types';

const CONTINENTS = ['アジア', 'ヨーロッパ', 'アフリカ', '北アメリカ', '南アメリカ', 'オセアニア'];

export function ZukanList() {
  const { data, save } = useApp();
  const [q, setQ] = useState('');
  const [cont, setCont] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<'name' | AxisId>('name');
  const [col, setCol] = useState<'all' | 'yes' | 'no'>('all');
  const [view, setView] = useState<'card' | 'list'>('card');
  const regions = useMemo(() => [...new Set(data.countries.filter((c) => !cont || c.continent === cont).map((c) => c.region))].sort(), [data, cont]);
  const list = useMemo(() => {
    const qq = q.trim().toLowerCase();
    let l = data.countries.filter((c) =>
      (!qq || c.ja.includes(q.trim()) || c.en.toLowerCase().includes(qq) || c.iso3.toLowerCase() === qq) &&
      (!cont || c.continent === cont) && (!region || c.region === region) &&
      (col === 'all' || (col === 'yes') === !!save.collection[c.iso3]));
    if (sort === 'name') l = l.slice().sort((a, b) => a.ja.localeCompare(b.ja, 'ja'));
    else l = l.slice().sort((a, b) => (b.radar[sort] ?? -1) - (a.radar[sort] ?? -1));
    return l;
  }, [data, q, cont, region, sort, col, save.collection]);
  return (
    <div className="page zukan">
      <TopBar title="世界データ図鑑" />
      <div className="filters">
        <input type="search" placeholder="国名で検索（日本語・英語）" value={q} onChange={(e) => setQ(e.target.value)} aria-label="国名検索" data-testid="zukan-search" />
        <div className="filter-row">
          <select value={cont} onChange={(e) => { setCont(e.target.value); setRegion(''); }} aria-label="大陸">
            <option value="">すべての大陸</option>
            {CONTINENTS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="地域">
            <option value="">すべての地域</option>
            {regions.map((r) => <option key={r}>{r}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as 'name' | AxisId)} aria-label="並べ替え">
            <option value="name">名前順</option>
            {AXES.map((a) => <option key={a.id} value={a.id}>{a.ja}が高い順</option>)}
          </select>
          <select value={col} onChange={(e) => setCol(e.target.value as 'all' | 'yes' | 'no')} aria-label="コレクション">
            <option value="all">コレクション：すべて</option>
            <option value="yes">登録済みのみ</option>
            <option value="no">未登録のみ</option>
          </select>
          <button type="button" className="btn small" onClick={() => setView(view === 'card' ? 'list' : 'card')}>{view === 'card' ? '一覧表示' : 'カード表示'}</button>
        </div>
        <p className="small">{list.length} か国</p>
      </div>
      {view === 'card' ? (
        <div className="card-grid">
          {list.map((c) => (
            <a key={c.iso3} href={href(`/zukan/${c.iso3}`)} className="card-link" data-testid="zukan-card">
              <CountryCard country={c} size="sm" footer={sort !== 'name' ? <div className="hint">{AXES.find((a) => a.id === sort)!.ja} {c.radar[sort] === null ? '評価不能' : Math.round(c.radar[sort] as number)}</div> : save.collection[c.iso3] ? <div className="hint">★ 登録済み</div> : undefined} />
            </a>
          ))}
        </div>
      ) : (
        <ul className="country-list">
          {list.map((c) => (
            <li key={c.iso3}>
              <a href={href(`/zukan/${c.iso3}`)}><Flag iso={c.iso3} className="flag-sm" /><span>{c.ja}</span><small>{c.region}</small>{save.collection[c.iso3] && <span className="star">★</span>}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const BASIC = ['population', 'area', 'density', 'gdp', 'gdp_pc', 'life_exp'];

export function CountryDetail({ iso }: { iso: string }) {
  const { data, save } = useApp();
  const c = data.countryMap.get(iso);
  const [openCat, setOpenCat] = useState<string | null>(null);
  if (!c) return <div className="page"><TopBar title="図鑑" back="/zukan" /><p className="empty">国が見つかりません。</p></div>;
  const axesSorted = AXES.filter((a) => c.radar[a.id] !== null).sort((a, b) => (c.radar[b.id] as number) - (c.radar[a.id] as number));
  const strong = axesSorted.slice(0, 2);
  const colEntry = save.collection[c.iso3];
  const byCat = data.meta.categories.map((cat) => ({
    cat,
    stats: data.stats.filter((s) => s.cat === cat.id && data.value(s.id, c.iso3) !== undefined),
    missing: data.stats.filter((s) => s.cat === cat.id && data.value(s.id, c.iso3) === undefined).length,
  }));
  return (
    <div className="page detail">
      <TopBar title={c.ja} back="/zukan" />
      <div className="detail-hero">
        <Flag iso={c.iso3} className="flag-lg" alt={`${c.ja}の国旗`} />
        <div>
          <h2>{c.ja}</h2>
          <p className="en">{c.en}（{c.iso3}）</p>
          <p>首都：{c.capital ?? '—'}<br />{c.continent}・{c.region}{!c.unMember && '（国連オブザーバー）'}</p>
          {colEntry ? <p className="small">★ コレクション登録：{colEntry.first}／バトル使用 {colEntry.used} 回・勝利 {colEntry.wins} 回</p> : <p className="small">コレクション未登録</p>}
        </div>
      </div>
      <section className="panel radar-panel">
        <Radar radar={c.radar} size={190} showValues label={`${c.ja}の`} />
        <div>
          <h3>得意分野</h3>
          {strong.length ? <p className="strong">{strong.map((a) => a.ja).join('・')}</p> : <p>評価できるデータがありません</p>}
          <p className="small note">レーダーチャートは統計の世界順位から算出したゲーム用の合成指標で、国の優劣や総合的な国力を表すものではありません。「?」はデータ不足で評価不能な項目です。</p>
        </div>
      </section>
      <section className="panel">
        <h3>基本情報</h3>
        <dl className="basic">
          {BASIC.map((id) => {
            const s = data.stat(id);
            const v = data.value(id, c.iso3);
            return (
              <div key={id}>
                <dt>{s.ja}</dt>
                <dd>{formatValue(v, s.unit)} {v !== undefined && <small>{formatRank(data.rank(id, c.iso3))}・{s.year}年</small>}</dd>
              </div>
            );
          })}
        </dl>
      </section>
      {c.facts.length > 0 && (
        <section className="panel">
          <h3>意外な上位ランキング</h3>
          <ul className="facts">
            {c.facts.map((f) => {
              const s = data.stat(f.s);
              const r = data.rank(f.s, c.iso3);
              return (
                <li key={f.s}>
                  <a href={href(`/ranking/${f.s}`)}><span className="fact-rank">世界{f.r}位</span> {s.ja}</a>
                  <small>{formatValue(data.value(f.s, c.iso3), s.unit)}（{r?.n}か国中・{data.yearLabel(s)}）</small>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="panel">
        <h3>分野別統計</h3>
        {byCat.map(({ cat, stats, missing }) => (
          <div key={cat.id} className="cat-block">
            <button type="button" className="cat-toggle" onClick={() => setOpenCat(openCat === cat.id ? null : cat.id)} aria-expanded={openCat === cat.id}>
              {cat.ja} <small>{stats.length}項目{missing ? `（データなし${missing}）` : ''}</small> <span>{openCat === cat.id ? '−' : '＋'}</span>
            </button>
            {openCat === cat.id && (
              <table className="stat-table">
                <tbody>
                  {stats.map((s) => (
                    <tr key={s.id}>
                      <th><a href={href(`/ranking/${s.id}`)}>{s.ja}</a></th>
                      <td>{formatValue(data.value(s.id, c.iso3), s.unit)}{data.isEstimated(s.id, c.iso3) && <span className="est">推計</span>}</td>
                      <td className="rank-cell">{formatRank(data.rank(s.id, c.iso3))}</td>
                      <td className="year-cell">{s.year}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
