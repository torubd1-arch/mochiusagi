// ずかん（一覧）
import { useMemo, useState } from 'react';
import { useVillage } from '../store';
import { go } from '../router';
import { Empty, PlushPhoto, TopBar } from '../parts/common';
import { SORT_LABELS, allGroups, allSpecies, filterPlushies, groupBySpecies, sortPlushies, type SortMode } from '../../logic/zukan';
import type { Plush } from '../../data/types';

type View = SortMode | 'species';

export function ZukanScreen() {
  const { plushies } = useVillage();
  const [view, setView] = useState<View>(() => (sessionStorage.getItem('nui.zukanView') as View) || 'welcome');
  const [query, setQuery] = useState('');
  const [fav, setFav] = useState(false);
  const [group, setGroup] = useState('');
  const [species, setSpecies] = useState('');
  const groups = useMemo(() => allGroups(plushies), [plushies]);
  const speciesList = useMemo(() => allSpecies(plushies), [plushies]);

  const filtered = useMemo(() => filterPlushies(plushies, { query, favoriteOnly: fav, group, species }), [plushies, query, fav, group, species]);
  const sorted = useMemo(() => sortPlushies(filtered, view === 'species' ? 'welcome' : view), [filtered, view]);
  const setV = (v: View) => {
    setView(v);
    sessionStorage.setItem('nui.zukanView', v);
  };

  return (
    <div className="screen zukan">
      <TopBar
        title="ずかん"
        parent=""
        right={
          <>
            {plushies.length > 0 && (
              <button className="iconbtn" onClick={() => go('book')} aria-label="ずかんの 本を 作る" data-testid="go-book">
                📕
              </button>
            )}
            <button className="iconbtn plus" onClick={() => go('zukan/new')} aria-label="なかまを むかえる">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </>
        }
      />
      <div className="toolbar">
        <input className="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="名前で さがす" aria-label="名前で さがす" />
        <div className="chips scroll" role="group" aria-label="ならべかた">
          {(Object.keys(SORT_LABELS) as SortMode[]).map((m) => (
            <button key={m} className={`chip ${view === m ? 'on' : ''}`} aria-pressed={view === m} onClick={() => setV(m)}>
              {SORT_LABELS[m]}
            </button>
          ))}
          <button className={`chip ${view === 'species' ? 'on' : ''}`} aria-pressed={view === 'species'} onClick={() => setV('species')}>
            しゅるいべつ
          </button>
          <button className={`chip heart ${fav ? 'on' : ''}`} aria-pressed={fav} onClick={() => setFav(!fav)}>
            ♥ お気に入り
          </button>
        </div>
        {(groups.length > 0 || speciesList.length > 1) && (
          <div className="filters">
            {groups.length > 0 && (
              <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="グループ">
                <option value="">グループ：ぜんぶ</option>
                {groups.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            )}
            {speciesList.length > 1 && (
              <select value={species} onChange={(e) => setSpecies(e.target.value)} aria-label="しゅるい">
                <option value="">しゅるい：ぜんぶ</option>
                {speciesList.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {plushies.length === 0 ? (
        <Empty>
          <p>まだ だれも いないよ。</p>
          <button className="btn primary big" onClick={() => go('zukan/new')}>なかまを むかえる</button>
        </Empty>
      ) : sorted.length === 0 ? (
        <Empty>
          <p>見つからなかったよ</p>
        </Empty>
      ) : view === 'species' ? (
        groupBySpecies(sorted).map((g) => (
          <section key={g.key} className="species-group">
            <h2 className="ribbon">{g.key}<small>{g.items.length}</small></h2>
            <CardGrid list={g.items} />
          </section>
        ))
      ) : (
        <CardGrid list={sorted} />
      )}
      <p className="count muted" data-testid="zukan-count">{sorted.length} / {plushies.length} にん</p>
    </div>
  );
}

function CardGrid({ list }: { list: Plush[] }) {
  return (
    <ul className="cards">
      {list.map((p) => (
        <li key={p.id}>
          <a className="card" href={`#/zukan/${p.id}`} data-testid="plush-card">
            <PlushPhoto plush={p} />
            <span className="card-no">No.{p.residentNo}</span>
            {p.favorite && <span className="card-fav" aria-label="お気に入り">♥</span>}
            <span className="card-name">{p.name}</span>
            {p.nickname && <span className="card-nick">{p.nickname}</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}
