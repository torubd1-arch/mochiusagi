import { useMemo, useState } from 'react';
import { useApp } from '../app/context';
import { href } from '../app/router';
import { CountryCard, Flag } from '../components/Card';
import { TopBar } from '../components/Common';
import { AXES, Radar } from '../components/Radar';
import { CountryMap, MiniMap, useWorldMap, WorldMapDefs } from '../components/WorldMap';
import { formatRank, formatValue } from '../data/format';
import type { AxisId } from '../data/types';
import { CONTINENT_EN } from '../i18n/enData';
import { getLang, isEn, t } from '../i18n/lang';

const CONTINENTS_JA = ['アジア', 'ヨーロッパ', 'アフリカ', '北アメリカ', '南アメリカ', 'オセアニア'];
/** 大陸名（表示言語に合わせる。国データの continent と同じ表記） */
const continents = () => CONTINENTS_JA.map((x) => (isEn() ? CONTINENT_EN[x] : x));

export function ZukanList() {
  const { data, save } = useApp();
  const [q, setQ] = useState('');
  const [cont, setCont] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<'name' | AxisId>('name');
  const [col, setCol] = useState<'all' | 'yes' | 'no'>('all');
  const [view, setView] = useState<'card' | 'list'>('card');
  const map = useWorldMap();
  const regions = useMemo(() => [...new Set(data.countries.filter((c) => !cont || c.continent === cont).map((c) => c.region))].sort(), [data, cont]);
  const list = useMemo(() => {
    const qq = q.trim().toLowerCase();
    let l = data.countries.filter((c) =>
      (!qq || c.ja.toLowerCase().includes(qq) || c.en.toLowerCase().includes(qq) || c.iso3.toLowerCase() === qq) &&
      (!cont || c.continent === cont) && (!region || c.region === region) &&
      (col === 'all' || (col === 'yes') === !!save.collection[c.iso3]));
    if (sort === 'name') l = l.slice().sort((a, b) => a.ja.localeCompare(b.ja, getLang()));
    else l = l.slice().sort((a, b) => (b.radar[sort] ?? -1) - (a.radar[sort] ?? -1));
    return l;
  }, [data, q, cont, region, sort, col, save.collection]);
  return (
    <div className="page zukan">
      <TopBar title={t('世界データ図鑑', 'World Data Encyclopedia')} />
      <div className="filters">
        <input type="search" placeholder={t('国名で検索（日本語・英語）', 'Search by country name')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('国名検索', 'Country search')} data-testid="zukan-search" />
        <div className="filter-row">
          <select value={cont} onChange={(e) => { setCont(e.target.value); setRegion(''); }} aria-label={t('大陸', 'Continent')}>
            <option value="">{t('すべての大陸', 'All continents')}</option>
            {continents().map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label={t('地域', 'Region')}>
            <option value="">{t('すべての地域', 'All regions')}</option>
            {regions.map((r) => <option key={r}>{r}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as 'name' | AxisId)} aria-label={t('並べ替え', 'Sort')}>
            <option value="name">{t('名前順', 'By name')}</option>
            {AXES.map((a) => <option key={a.id} value={a.id}>{t(`${a.ja}が高い順`, `Highest ${a.ja}`)}</option>)}
          </select>
          <select value={col} onChange={(e) => setCol(e.target.value as 'all' | 'yes' | 'no')} aria-label={t('コレクション', 'Collection')}>
            <option value="all">{t('コレクション：すべて', 'Collection: all')}</option>
            <option value="yes">{t('登録済みのみ', 'Collected only')}</option>
            <option value="no">{t('未登録のみ', 'Not collected only')}</option>
          </select>
          <button type="button" className="btn small" onClick={() => setView(view === 'card' ? 'list' : 'card')}>{view === 'card' ? t('一覧表示', 'List view') : t('カード表示', 'Card view')}</button>
        </div>
        <p className="small">{t(`${list.length} か国`, `${list.length} countries`)}</p>
      </div>
      {map && <WorldMapDefs map={map} />}
      {view === 'card' ? (
        <div className="card-grid">
          {list.map((c) => (
            <a key={c.iso3} href={href(`/zukan/${c.iso3}`)} className="card-link" data-testid="zukan-card">
              <CountryCard country={c} size="sm" footer={<>
                <MiniMap map={map} iso={c.iso3} />
                {sort !== 'name' ? <div className="hint">{AXES.find((a) => a.id === sort)!.ja} {c.radar[sort] === null ? t('評価不能', 'n/a') : Math.round(c.radar[sort] as number)}</div> : save.collection[c.iso3] ? <div className="hint">{t('★ 登録済み', '★ Collected')}</div> : null}
              </>} />
            </a>
          ))}
        </div>
      ) : (
        <ul className="country-list">
          {list.map((c) => (
            <li key={c.iso3}>
              <a href={href(`/zukan/${c.iso3}`)}><Flag iso={c.iso3} className="flag-sm" /><span>{c.ja}</span><small>{c.region}</small><MiniMap map={map} iso={c.iso3} />{save.collection[c.iso3] && <span className="star">★</span>}</a>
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
  const map = useWorldMap();
  if (!c) return <div className="page"><TopBar title={t('図鑑', 'Encyclopedia')} back="/zukan" /><p className="empty">{t('国が見つかりません。', 'Country not found.')}</p></div>;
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
      <TopBar title={c.ja} back="/zukan" prevBack />
      <div className="detail-hero">
        <Flag iso={c.iso3} className="flag-lg" alt={t(`${c.ja}の国旗`, `Flag of ${c.ja}`)} />
        <div>
          <h2>{c.ja}</h2>
          {getLang() === 'ja' ? <p className="en">{c.en}（{c.iso3}）</p> : <p className="en">{c.iso3}</p>}
          <p>{t('首都：', 'Capital: ')}{c.capital ?? '—'}<br />{c.continent}{t('・', ' · ')}{c.region}{!c.unMember && t('（国連オブザーバー）', ' (UN observer)')}</p>
          {colEntry ? <p className="small">{t(`★ コレクション登録：${colEntry.first}／バトル使用 ${colEntry.used} 回・勝利 ${colEntry.wins} 回`, `★ Collected: ${colEntry.first} / used in battle ${colEntry.used}× · won ${colEntry.wins}×`)}</p> : <p className="small">{t('コレクション未登録', 'Not in your collection yet')}</p>}
        </div>
      </div>
      {map && <WorldMapDefs map={map} />}
      <section className="panel map-panel">
        <h3>{t('どこにある？', 'Where is it?')}</h3>
        <CountryMap map={map} iso={c.iso3} name={c.ja} />
        <p className="small note">{t('地図は国の位置を示すためのもので、国境の正確さや領有権についての立場を示すものではありません（地図データ：Natural Earth）。', 'The map only shows where the country is. It does not represent accurate borders or any position on territorial claims (map data: Natural Earth).')}</p>
      </section>
      <section className="panel radar-panel">
        <Radar radar={c.radar} size={190} showValues label={t(`${c.ja}の`, `${c.ja}: `)} />
        <div>
          <h3>{t('得意分野', 'Strengths')}</h3>
          {strong.length ? <p className="strong">{strong.map((a) => a.ja).join(t('・', ' · '))}</p> : <p>{t('評価できるデータがありません', 'Not enough data to rate')}</p>}
          <p className="small note">{t('レーダーチャートは統計の世界順位から算出したゲーム用の合成指標で、国の優劣や総合的な国力を表すものではありません。「?」はデータ不足で評価不能な項目です。', 'The radar chart is a game score built from world rankings of statistics. It does not rank countries as better or worse, or measure overall national power. "?" marks items that cannot be rated due to missing data.')}</p>
        </div>
      </section>
      <section className="panel">
        <h3>{t('基本情報', 'Key facts')}</h3>
        <dl className="basic">
          {BASIC.map((id) => {
            const s = data.stat(id);
            const v = data.value(id, c.iso3);
            return (
              <div key={id}>
                <dt>{s.ja}</dt>
                <dd>{formatValue(v, s.unit)} {v !== undefined && <small>{formatRank(data.rank(id, c.iso3))}{t('・', ' · ')}{t(`${s.year}年`, String(s.year))}</small>}</dd>
              </div>
            );
          })}
        </dl>
      </section>
      {c.facts.length > 0 && (
        <section className="panel">
          <h3>{t('意外な上位ランキング', 'Surprising top rankings')}</h3>
          <ul className="facts">
            {c.facts.map((f) => {
              const s = data.stat(f.s);
              const r = data.rank(f.s, c.iso3);
              return (
                <li key={f.s}>
                  <a href={href(`/ranking/${f.s}`)}><span className="fact-rank">{t(`世界${f.r}位`, `World #${f.r}`)}</span> {s.ja}</a>
                  <small>{formatValue(data.value(f.s, c.iso3), s.unit)}{t(`（${r?.n}か国中・${data.yearLabel(s)}）`, ` (of ${r?.n} countries · ${data.yearLabel(s)})`)}</small>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="panel">
        <h3>{t('分野別統計', 'Statistics by field')}</h3>
        {byCat.map(({ cat, stats, missing }) => (
          <div key={cat.id} className="cat-block">
            <button type="button" className="cat-toggle" onClick={() => setOpenCat(openCat === cat.id ? null : cat.id)} aria-expanded={openCat === cat.id}>
              {cat.ja} <small>{t(`${stats.length}項目`, `${stats.length} items`)}{missing ? t(`（データなし${missing}）`, ` (${missing} no data)`) : ''}</small> <span>{openCat === cat.id ? '−' : '＋'}</span>
            </button>
            {openCat === cat.id && (
              <table className="stat-table">
                <tbody>
                  {stats.map((s) => (
                    <tr key={s.id}>
                      <th><a href={href(`/ranking/${s.id}`)}>{s.ja}</a></th>
                      <td>{formatValue(data.value(s.id, c.iso3), s.unit)}{data.isEstimated(s.id, c.iso3) && <span className="est">{t('推計', 'est.')}</span>}</td>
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
