// おいわい広場：たんじょう日カレンダー・きねん日・バースデーカード
import { useEffect, useMemo, useState } from 'react';
import { useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Empty, PlushPhoto, Sheet, TopBar } from '../parts/common';
import { Faces } from '../parts/pickers';
import { marksOfMonth, monthGrid, welcomeAges, WEEK_NAMES, type CalendarMark } from '../../logic/calendar';
import { upcomingDays } from '../../logic/village';
import { roughSince } from '../../logic/fuzzyDate';
import { canvasToBlob, renderBirthdayCard } from '../cards';
import { saveFile } from '../mapImage';
import type { Plush } from '../../data/types';

const ICON: Record<CalendarMark['kind'], string> = { birthday: '🎂', welcome: '🏠', memory: '📷' };

export function OiwaiScreen({ cardFor, cardKind }: { cardFor?: string; cardKind?: string }) {
  const { plushies, memories, byId } = useVillage();
  const today = useMemo(() => new Date(), []);
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() + 1 });
  const [sel, setSel] = useState<number | null>(ym.y === today.getFullYear() ? today.getDate() : null);
  const [card, setCard] = useState<{ plush: Plush; kind: 'birthday' | 'welcome'; years?: number } | null>(() => {
    const p = cardFor ? byId.get(cardFor) : undefined;
    if (!p) return null;
    const kind = cardKind === 'welcome' ? 'welcome' : 'birthday';
    return { plush: p, kind, years: kind === 'welcome' && p.welcomeDate.y ? today.getFullYear() - p.welcomeDate.y : undefined };
  });
  const marks = useMemo(() => marksOfMonth(plushies, memories, ym.y, ym.m), [plushies, memories, ym]);
  const grid = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const upcoming = useMemo(() => upcomingDays(plushies, today, 366).slice(0, 8), [plushies, today]);
  const ages = useMemo(() => welcomeAges(plushies, today), [plushies, today]);
  const monthBirthdays = useMemo(() => [...marks.entries()].flatMap(([d, ms]) => ms.filter((m) => m.kind === 'birthday').map((m) => ({ d, m }))).sort((a, b) => a.d - b.d), [marks]);
  const isToday = (d: number) => d === today.getDate() && ym.m === today.getMonth() + 1 && ym.y === today.getFullYear();
  const move = (k: number) => {
    setSel(null);
    setYm(({ y, m }) => {
      const t = new Date(y, m - 1 + k, 1);
      return { y: t.getFullYear(), m: t.getMonth() + 1 };
    });
  };

  return (
    <div className="screen oiwai">
      <TopBar title="おいわい広場" parent="" />
      {!plushies.length && <Empty>ぬいぐるみを むかえると、たんじょう日が ここに のるよ</Empty>}

      <section className="felt butter panel cal">
        <div className="cal-head">
          <button className="iconbtn" onClick={() => move(-1)} aria-label="前の 月">‹</button>
          <h2 data-testid="cal-title">{ym.y}年 {ym.m}月</h2>
          <button className="iconbtn" onClick={() => move(1)} aria-label="つぎの 月">›</button>
        </div>
        <div className="cal-grid" role="grid">
          {WEEK_NAMES.map((w, i) => (
            <span key={w} className={`cal-week ${i === 0 ? 'wk-sun' : i === 6 ? 'wk-sat' : ''}`}>{w}</span>
          ))}
          {grid.flat().map((d, i) =>
            d ? (
              <button key={i} className={`cal-day ${isToday(d) ? 'today' : ''} ${sel === d ? 'sel' : ''} ${marks.has(d) ? 'has' : ''}`} onClick={() => setSel(d)} aria-label={`${ym.m}月${d}日`}>
                <span className="cal-num">{d}</span>
                <span className="cal-icons">{[...new Set((marks.get(d) ?? []).map((m) => ICON[m.kind]))].join('')}</span>
              </button>
            ) : (
              <span key={i} className="cal-day blank" />
            ),
          )}
        </div>
        {sel && (
          <div className="cal-detail">
            <h3>{ym.m}月{sel}日</h3>
            {(marks.get(sel) ?? []).length ? (
              <ul className="mini-list">
                {marks.get(sel)!.map((m, i) => (
                  <li key={i}>
                    <button onClick={() => (m.memoryId ? go(`album/${m.memoryId}`) : go(`zukan/${m.plushIds[0]}`))}>
                      <Faces ids={m.plushIds} max={3} size={40} />
                      <span>{ICON[m.kind]} {m.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">この 日の おいわいは ないよ</p>
            )}
          </div>
        )}
      </section>

      <section className="felt pink panel">
        <h2>{ym.m}月の おたんじょう日</h2>
        {monthBirthdays.length ? (
          <ul className="mini-list">
            {monthBirthdays.map(({ d, m }) => {
              const p = byId.get(m.plushIds[0])!;
              return (
                <li key={p.id}>
                  <button onClick={() => setCard({ plush: p, kind: 'birthday' })}>
                    <PlushPhoto plush={p} round size={44} />
                    <span>{ym.m}月{d}日 {p.name}</span>
                    <b className="days">カード</b>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">この 月は いないよ</p>
        )}
      </section>

      <section className="felt mint panel">
        <h2>つぎの おいわい</h2>
        {upcoming.length ? (
          <ul className="mini-list">
            {upcoming.map((u) => (
              <li key={u.plush.id + u.kind}>
                <button onClick={() => setCard({ plush: u.plush, kind: u.kind, years: u.years })}>
                  <PlushPhoto plush={u.plush} round size={44} />
                  <span>{u.plush.name} の {u.kind === 'birthday' ? 'おたんじょう日' : `おむかえ${u.years}年`}</span>
                  <b className="days">{u.days === 0 ? '今日！' : `あと${u.days}日`}</b>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">たんじょう日（月と日）を 入れると ここに 出るよ</p>
        )}
      </section>

      <section className="felt sky panel">
        <h2>おうちに 来て なん日？</h2>
        <ul className="mini-list">
          {ages.map(({ plush: p, days }) => (
            <li key={p.id}>
              <button onClick={() => go(`zukan/${p.id}`)}>
                <PlushPhoto plush={p} round size={44} />
                <span>{p.name}</span>
                <b className="days">{days !== null ? `${days.toLocaleString()}日` : roughSince(p.welcomeDate, today) ?? 'わからない'}</b>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {card && <CardSheet card={card} onClose={() => setCard(null)} />}
    </div>
  );
}

function CardSheet({ card, onClose }: { card: { plush: Plush; kind: 'birthday' | 'welcome'; years?: number }; onClose: () => void }) {
  const { settings, getMedia, toast } = useVillage();
  const def = card.kind === 'birthday' ? `${card.plush.name}、おたんじょう日 おめでとう！ これからも ずっと いっしょだよ。` : `${card.plush.name}、うちに 来てくれて ありがとう！ これからも よろしくね。`;
  const [message, setMessage] = useState(def);
  const [debounced, setDebounced] = useState(def);
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(message), 400);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    let photo: string | null = null;
    (async () => {
      const m = card.plush.mainPhotoId ? await getMedia(card.plush.mainPhotoId) : undefined;
      photo = m ? URL.createObjectURL(m.blob) : null;
      const c = await renderBirthdayCard({ plush: card.plush, photoUrl: photo, villageName: settings.villageName, kind: card.kind, years: card.years, message: debounced, date: new Date() });
      const b = await canvasToBlob(c);
      c.width = c.height = 0;
      if (!alive) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    })().catch((e) => toast(friendlyError(e), 'error'));
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      if (photo) URL.revokeObjectURL(photo);
    };
  }, [card, debounced, settings.villageName, getMedia, toast]);
  return (
    <Sheet open onClose={onClose} title={card.kind === 'birthday' ? 'バースデーカード' : 'きねん日カード'} wide>
      <div className="bcard printable">{url ? <img src={url} alt="カード" data-testid="bday-card" /> : <div className="card-wait">かいています…</div>}</div>
      <div className="field no-print">
        <label htmlFor="bmsg">メッセージ</label>
        <textarea id="bmsg" rows={2} value={message} maxLength={80} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <div className="btnrow no-print">
        <button className="btn" onClick={onClose}>とじる</button>
        <button
          className="btn primary"
          disabled={!blob}
          onClick={async () => {
            const r = await saveFile(blob!, `${card.plush.name}-カード.png`);
            if (r === 'downloaded') toast('がぞうを ほぞん したよ');
          }}
        >
          がぞうで ほぞん
        </button>
      </div>
    </Sheet>
  );
}
