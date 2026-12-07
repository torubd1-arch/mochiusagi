// 村の れきし（年表）：おむかえ・思い出・かんけい・できごと を 時間の じゅんに
import { useMemo, useState } from 'react';
import { usePhotoUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, FuzzyDateInput, MediaImage, PlushPhoto, Sheet, TextField, TopBar } from '../parts/common';
import { Faces, PlushMultiPicker } from '../parts/pickers';
import { AlbumTabs } from './Album';
import { buildTimeline, filterTimeline, groupByYear, KIND_LABEL, timelineDate, villageStats, type TimelineItem, type TimelineKind } from '../../logic/timeline';
import { formatFuzzy, isValidFuzzy } from '../../logic/fuzzyDate';
import { newId, type VillageEvent } from '../../data/types';

export function RekishiScreen() {
  const { plushies, relations, memories, events } = useVillage();
  const [year, setYear] = useState(0);
  const [month, setMonth] = useState(0);
  const [who, setWho] = useState('');
  const [kinds, setKinds] = useState<TimelineKind[]>([]);
  const [newest, setNewest] = useState(false);
  const [edit, setEdit] = useState<VillageEvent | null>(null);
  const all = useMemo(() => buildTimeline({ plushies, relations, memories, events }), [plushies, relations, memories, events]);
  const years = useMemo(() => [...new Set(all.map((i) => i.date.y).filter((y): y is number => !!y))].sort((a, b) => a - b), [all]);
  const list = useMemo(() => {
    const f = filterTimeline(all, { year: year || undefined, month: month || undefined, plushId: who || undefined, kinds });
    if (!newest) return f;
    // 新しい順でも、日付の 分からないものは さいご
    const known = f.filter((i) => i.date.y).reverse();
    return [...known, ...f.filter((i) => !i.date.y)];
  }, [all, year, month, who, kinds, newest]);
  const groups = useMemo(() => groupByYear(list), [list]);
  const stats = useMemo(() => villageStats(plushies), [plushies]);
  const maxPop = Math.max(1, ...stats.population.map((p) => p.total));
  const toggleKind = (k: TimelineKind) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));

  return (
    <div className="screen rekishi">
      <TopBar
        title="村の れきし"
        parent=""
        right={
          <button className="iconbtn plus" onClick={() => setEdit(blankEvent())} aria-label="できごとを 書く" data-testid="event-new">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
      />
      <AlbumTabs on="rekishi" />

      {plushies.length > 0 && (
        <section className="felt butter panel stats">
          <h2>村の きろく</h2>
          <div className="stat-row">
            <Stat label="さいしょの 村人" p={stats.firstResident} sub={stats.firstResident ? `No.${stats.firstResident.residentNo}` : ''} />
            <Stat label="いちばん 新しい なかま" p={stats.newest} sub={stats.newest ? `No.${stats.newest.residentNo}` : ''} />
            <Stat label="いちばん 長く いる子" p={stats.longest} sub={stats.longest ? formatFuzzy(stats.longest.welcomeDate) + (stats.longestApprox ? '（たぶん）' : '') : 'わからない'} />
          </div>
          {stats.population.length > 1 && (
            <>
              <h3 className="sub">年ごとの 村人の 数</h3>
              <div className="pop-chart" role="img" aria-label="年ごとの 村人の 数">
                {stats.population.map((p) => (
                  <div key={p.year} className="pop-col" title={`${p.year}年 ${p.total}にん`}>
                    <span className="pop-n">{p.total}</span>
                    <span className="pop-bar" style={{ height: `${Math.max(4, (p.total / maxPop) * 100)}%` }}>
                      {p.added > 0 && <span className="pop-add">+{p.added}</span>}
                    </span>
                    <span className="pop-y">{String(p.year).slice(2)}</span>
                  </div>
                ))}
              </div>
              <p className="muted small">下の 数字は 年（2024年 → 24）。{stats.unknownYear > 0 && `おむかえの 年が 分からない子 ${stats.unknownYear}にんは 入っていないよ。`}</p>
            </>
          )}
        </section>
      )}

      <div className="filters">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="年">
          <option value={0}>いつでも</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}年</option>
          ))}
        </select>
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="月">
          <option value={0}>どの月も</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>{m}月</option>
          ))}
        </select>
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="ぬいぐるみ" data-testid="rekishi-who">
          <option value="">みんな</option>
          {[...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>
      <div className="chips scroll" role="group" aria-label="しゅるい">
        {(Object.keys(KIND_LABEL) as TimelineKind[]).map((k) => (
          <button key={k} className={`chip ${kinds.includes(k) ? 'on' : ''}`} aria-pressed={kinds.includes(k)} onClick={() => toggleKind(k)}>
            {KIND_LABEL[k].icon} {KIND_LABEL[k].name}
          </button>
        ))}
        <button className={`chip ${newest ? 'on' : ''}`} aria-pressed={newest} onClick={() => setNewest(!newest)}>
          {newest ? '新しい じゅん' : '古い じゅん'}
        </button>
      </div>

      {!all.length ? (
        <Empty>ぬいぐるみを むかえると、村の れきしが はじまるよ</Empty>
      ) : !list.length ? (
        <Empty>あてはまる できごとは ないよ</Empty>
      ) : (
        <div className="timeline">
          {groups.map((g) => (
            <section key={g.year ?? 'none'} className="tl-year">
              <h2 className="tl-year-title">{g.year ? `${g.year}年` : '日にちが わからない できごと'}</h2>
              <ol className="tl-list">
                {g.items.map((it) => (
                  <TimelineRow key={it.id} it={it} onEvent={(id) => setEdit(events.find((e) => e.id === id) ?? null)} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
      {edit && <EventSheet ev={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function blankEvent(): VillageEvent {
  const d = new Date();
  return { id: newId(), date: { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }, title: '', comment: '', plushIds: [], createdAt: '' };
}

function Stat({ label, p, sub }: { label: string; p: ReturnType<typeof villageStats>['firstResident']; sub: string }) {
  return (
    <button className="stat" onClick={() => p && go(`zukan/${p.id}`)} disabled={!p}>
      <small>{label}</small>
      <PlushPhoto plush={p ?? undefined} round size={56} />
      <strong>{p?.name ?? '—'}</strong>
      <span className="muted small">{sub}</span>
    </button>
  );
}

function TimelineRow({ it, onEvent }: { it: TimelineItem; onEvent: (id: string) => void }) {
  const url = usePhotoUrl(it.photoId, true);
  const k = KIND_LABEL[it.kind];
  const open = () => (it.kind === 'event' ? onEvent(it.id.slice(2)) : it.route && go(it.route));
  return (
    <li className={`tl-item ${it.kind}`} data-testid="tl-item">
      <span className="tl-dot" aria-hidden="true">{k.icon}</span>
      <button className="tl-card" onClick={open}>
        <span className="tl-date">
          {timelineDate(it)}
          {it.approx && it.date.y ? <span className="tl-approx">だいたい</span> : null}
        </span>
        <strong className="tl-title">{it.title}</strong>
        {it.detail && <span className="tl-detail">{it.detail}</span>}
        <span className="tl-foot">
          {url && <MediaImage url={url} alt="" className="tl-photo" />}
          {it.plushIds.length > 1 && <Faces ids={it.plushIds} max={5} size={26} />}
        </span>
      </button>
    </li>
  );
}

function EventSheet({ ev, onClose }: { ev: VillageEvent; onClose: () => void }) {
  const { events, saveRecord, deleteRecord, toast } = useVillage();
  const isNew = !events.some((e) => e.id === ev.id);
  const [d, setD] = useState(ev);
  const [del, setDel] = useState(false);
  const ok = d.title.trim() && isValidFuzzy(d.date);
  return (
    <Sheet open onClose={onClose} title={isNew ? 'とくべつな できごとを 書く' : 'できごとを なおす'} wide>
      <p className="hint">「村が できた日」「はじめて みんなで ねた日」など、れきしに のこしたい ことを 書こう。</p>
      <TextField label="できごと" value={d.title} onChange={(v) => setD({ ...d, title: v })} required placeholder="れい：村まつりを した" />
      <FuzzyDateInput label="いつ？" value={d.date} onChange={(v) => setD({ ...d, date: v })} />
      <PlushMultiPicker label="かかわった子" value={d.plushIds} onChange={(v) => setD({ ...d, plushIds: v })} />
      <TextField label="ひとこと" value={d.comment} onChange={(v) => setD({ ...d, comment: v })} multiline />
      <div className="btnrow">
        {!isNew && (
          <button className="btn danger ghost" onClick={() => setDel(true)}>けす</button>
        )}
        <button
          className="btn primary"
          disabled={!ok}
          data-testid="save-event"
          onClick={async () => {
            try {
              await saveRecord('events', { ...d, title: d.title.trim(), comment: d.comment.trim(), createdAt: d.createdAt || new Date().toISOString() });
              toast('れきしに のこしたよ');
              onClose();
            } catch (e) {
              toast(friendlyError(e), 'error');
            }
          }}
        >
          ほぞんする
        </button>
      </div>
      <Confirm
        open={del}
        title="この できごとを けしますか？"
        okText="けす"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          await deleteRecord('events', d.id);
          onClose();
        }}
      />
    </Sheet>
  );
}
