// 村（トップ画面）
import { useMemo, useState } from 'react';
import { useVillage } from '../store';
import { go } from '../router';
import { FACILITIES, FacilityArt } from '../parts/facilities';
import { PlushPhoto } from '../parts/common';
import { Meadow } from '../parts/Meadow';
import { todaysNews, todaysStar, upcomingDays, recentArrivals } from '../../logic/village';
import { shouldRemindBackup } from '../../data/backup';
import { daysUntilNext } from '../../logic/fuzzyDate';
import { todaysCelebrations } from '../../logic/calendar';
import { recentMemories } from '../../logic/memories';
import { dayString } from '../../logic/random';
import { BirthdayOverlay } from '../parts/celebrate';
import { MemoryCard } from './Album';

export function VillageScreen() {
  const { plushies, relations, memories, settings, ready, patchSettings } = useVillage();
  const today = useMemo(() => new Date(), []);
  const star = useMemo(() => todaysStar(plushies, today, settings.starOverride), [plushies, today, settings.starOverride]);
  const news = useMemo(() => todaysNews(plushies, relations, today, 4, memories), [plushies, relations, today, memories]);
  const recentMem = useMemo(() => recentMemories(memories, 2), [memories]);
  const celebrations = useMemo(() => todaysCelebrations(plushies, today), [plushies, today]);
  // おいわいの 演出は 1 日 1 回（とじたら その日は もう 出さない）
  const [showParty, setShowParty] = useState(true);
  const party = showParty && celebrations.length > 0 && settings.celebratedDay !== dayString(today);
  const closeParty = () => {
    setShowParty(false);
    void patchSettings({ celebratedDay: dayString(today) });
  };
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
        {FACILITIES.map((f, i) => (
          <button key={f.key} className={`facility ${f.ready ? '' : 'soon'}`} style={{ ['--tilt' as string]: `${((i * 5) % 7) - 3}deg` }} onClick={() => go(f.route)} data-testid={`facility-${f.key}`}>
            <FacilityArt f={f} />
            <span className="facility-name">{f.name}</span>
            {!f.ready && <span className="soon-tag">じゅんびちゅう</span>}
          </button>
        ))}
        <Meadow count={FACILITIES.length} />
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
        {plushies.length > 0 && (
          <button className="btn small board-more" onClick={() => go('shinbun')} data-testid="go-shinbun">
            📰 今日の 新聞を 読む
          </button>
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
        {recentMem.length ? (
          <div className="mem-grid small">
            {recentMem.map((m) => (
              <MemoryCard key={m.id} m={m} />
            ))}
          </div>
        ) : (
          <p className="muted">思い出アルバムに 書くと ここに ならぶよ</p>
        )}
        <div className="btnrow">
          <button className="btn" onClick={() => go('rekishi')} data-testid="go-rekishi">📜 村の れきし</button>
          <button className="btn primary" onClick={() => go('album/new')}>思い出を 書く</button>
        </div>
      </section>
      {party && (
        <BirthdayOverlay
          list={celebrations}
          onClose={closeParty}
          onCard={(c) => {
            closeParty();
            go(`oiwai?card=${c.plush.id}&kind=${c.kind}`);
          }}
        />
      )}
      <footer className="foot">みんなに 名前がある。みんなに ものがたりが ある。</footer>
    </div>
  );
}
