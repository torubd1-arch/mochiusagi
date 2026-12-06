// 村（トップ画面）
import { useMemo } from 'react';
import { useVillage } from '../store';
import { go } from '../router';
import { FACILITIES, FacilityArt } from '../parts/facilities';
import { PlushPhoto } from '../parts/common';
import { todaysNews, todaysStar, upcomingDays, recentArrivals } from '../../logic/village';
import { shouldRemindBackup } from '../../data/backup';
import { daysUntilNext } from '../../logic/fuzzyDate';

export function VillageScreen() {
  const { plushies, relations, settings, ready } = useVillage();
  const today = useMemo(() => new Date(), []);
  const star = useMemo(() => todaysStar(plushies, today), [plushies, today]);
  const news = useMemo(() => todaysNews(plushies, relations, today), [plushies, relations, today]);
  const upcoming = useMemo(() => upcomingDays(plushies, today, 60).slice(0, 4), [plushies, today]);
  const recent = useMemo(() => recentArrivals(plushies, 4), [plushies]);
  const remind = shouldRemindBackup(settings.lastBackupAt, settings.dirtySinceBackup, plushies.length);
  const starBirthday = star && daysUntilNext(star.birthday, today) === 0;

  return (
    <div className="village">
      <div className="sky" aria-hidden="true">
        <span className="cloud c1" />
        <span className="cloud c2" />
        <span className="sun" />
      </div>
      <header className="village-head">
        <div className="village-sign">
          <span className="sign-post" />
          <h1 className="sign big" data-testid="village-name">{settings.villageName}</h1>
        </div>
        <button className="iconbtn settings" onClick={() => go('settings')} aria-label="せってい">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" />
          </svg>
        </button>
      </header>

      {remind && (
        <button className="notice" onClick={() => go('settings')}>
          📦 さいきん バックアップを していないよ。思い出を まもるために、バックアップを とっておこう
        </button>
      )}

      <section className="star-board felt butter">
        {ready && plushies.length === 0 ? (
          <div className="first-visit">
            <p className="lead">ようこそ！ ここは まだ だれも いない 村です。</p>
            <p>おうちの ぬいぐるみを むかえて、村を にぎやかに しよう。</p>
            <button className="btn primary big" onClick={() => go('zukan/new')}>さいしょの なかまを むかえる</button>
            <button className="btn link" onClick={() => go('settings')}>おためしの サンプルを 見る</button>
          </div>
        ) : (
          <>
            <div className="population" data-testid="population">
              <span className="pop-num">{plushies.length}</span>
              <span className="pop-label">にんの<br />村人</span>
            </div>
            {star && (
              <button className="star" onClick={() => go(`zukan/${star.id}`)}>
                <span className="crown" aria-hidden="true">👑</span>
                <PlushPhoto plush={star} round size={84} />
                <span className="star-text">
                  <small>{starBirthday ? 'おたんじょう日の' : '今日の'} しゅやく</small>
                  <strong data-testid="today-star">{star.name}</strong>
                </span>
              </button>
            )}
          </>
        )}
      </section>

      <nav className="town" aria-label="村の しせつ">
        <svg className="path" viewBox="0 0 300 600" preserveAspectRatio="none" aria-hidden="true">
          <path d="M150 0 C 40 80, 260 160, 150 230 S 40 380, 150 450 S 260 560, 150 600" />
        </svg>
        {FACILITIES.map((f, i) => (
          <button key={f.key} className={`facility ${f.ready ? '' : 'soon'}`} style={{ ['--tilt' as string]: `${((i * 5) % 7) - 3}deg` }} onClick={() => go(f.route)} data-testid={`facility-${f.key}`}>
            <FacilityArt f={f} />
            <span className="facility-name">{f.name}</span>
            {!f.ready && <span className="soon-tag">じゅんびちゅう</span>}
          </button>
        ))}
      </nav>

      <section className="board">
        <h2 className="board-title">今日の ぬいぐるみニュース</h2>
        {news.length ? (
          <ul className="news">
            {news.map((n) => (
              <li key={n.id}>
                <span className="news-icon" aria-hidden="true">{n.icon}</span>
                <span>{n.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">まだ ニュースは ないよ</p>
        )}
      </section>

      <section className="felt pink panel">
        <h2>もうすぐ おいわい</h2>
        {upcoming.length ? (
          <ul className="mini-list">
            {upcoming.map((u) => (
              <li key={u.plush.id + u.kind}>
                <button onClick={() => go(`zukan/${u.plush.id}`)}>
                  <PlushPhoto plush={u.plush} round size={44} />
                  <span>
                    {u.plush.name} の {u.kind === 'birthday' ? 'おたんじょう日' : `おむかえ${u.years}年 きねん日`}
                  </span>
                  <b className="days">{u.days === 0 ? '今日！' : `あと${u.days}日`}</b>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">60日いないの おいわいは ないよ</p>
        )}
      </section>

      <section className="felt mint panel">
        <h2>さいきん やってきた なかま</h2>
        {recent.length ? (
          <div className="recent-row">
            {recent.map((p) => (
              <button key={p.id} onClick={() => go(`zukan/${p.id}`)}>
                <PlushPhoto plush={p} round size={64} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">まだ だれも いないよ</p>
        )}
      </section>

      <section className="felt sky panel">
        <h2>さいきんの 思い出</h2>
        <p className="muted">思い出アルバムが できたら ここに ならぶよ（じゅんびちゅう）</p>
      </section>
      <footer className="foot">みんなに 名前がある。みんなに ものがたりが ある。</footer>
    </div>
  );
}
