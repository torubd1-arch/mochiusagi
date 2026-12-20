// ホーム：ダッシュボード・制作済みアプリ・開発中・構想・受信箱
import { useMemo, useState } from 'react';
import { isPlan } from '../core/ops';
import { APP_SORTS, categories, dashboard, filterApps, lastUpdated, todoCount, type AppSort } from '../core/query';
import { APP_STATUS, type AppRec, type AppStatus, type Idea, type State } from '../core/types';
import { useData, useUi } from '../ui/ctx';
import { href } from '../ui/router';
import { AppIcon, AppStatusBadge, CategoryChip, Empty, StarView, ago } from '../ui/parts';

const LS = 'appkobo.homeFilter';
function loadFilter(): { q: string; category: string; status: AppStatus | ''; sort: AppSort } {
  try {
    return { q: '', category: '', status: '', sort: 'updated', ...JSON.parse(sessionStorage.getItem(LS) ?? '{}') };
  } catch {
    return { q: '', category: '', status: '', sort: 'updated' };
  }
}

export function Home() {
  const s = useData();
  const { openSheet } = useUi();
  const [f, setF] = useState(loadFilter);
  const upd = (p: Partial<typeof f>) => {
    const n = { ...f, ...p };
    setF(n);
    try {
      sessionStorage.setItem(LS, JSON.stringify(n));
    } catch {
      /* 保存できなくても 動く */
    }
  };
  const d = dashboard(s);
  const all = [...s.apps.values()].filter((a) => a.status !== 'archived');
  const list = filterApps(s, all, f);
  const built = list.filter((a) => a.status === 'done');
  const dev = list.filter((a) => a.status === 'dev');
  const plans = list.filter((a) => isPlan(a) && a.status !== 'dev');
  const archived = [...s.apps.values()].filter((a) => a.status === 'archived').length;
  const cats = categories(s);
  const filtering = !!(f.q || f.category || f.status);
  const inbox = [...s.inbox.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return (
    <div className="page home">
      <section className="hello">
        <h1>🛠️ マイアプリ工房</h1>
        <p>次は なにを作ろう？</p>
      </section>

      <section className="dash" aria-label="ダッシュボード">
        <Tile emoji="🎉" label="制作済みアプリ" n={d.built} to="#built" />
        <Tile emoji="💭" label="新規アプリ構想" n={d.plans} to="#plans" />
        <Tile emoji="🌱" label="未着手アイデア" n={d.todoIdeas} link={href('/ideas?status=todo')} />
        <Tile emoji="✅" label="実現済みアイデア" n={d.doneIdeas} link={href('/stats')} />
      </section>

      <Pick s={s} />

      <section className="filters" aria-label="アプリの絞り込み">
        <input type="search" aria-label="アプリを検索" placeholder="🔍 アプリを検索" value={f.q} onChange={(e) => upd({ q: e.target.value })} />
        <select aria-label="カテゴリ" value={f.category} onChange={(e) => upd({ category: e.target.value })}>
          <option value="">すべてのカテゴリ</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="ステータス" value={f.status} onChange={(e) => upd({ status: e.target.value as AppStatus | '' })}>
          <option value="">すべてのステータス</option>
          {APP_STATUS.filter((x) => x.id !== 'archived').map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.label}</option>)}
        </select>
        <select aria-label="並べ替え" value={f.sort} onChange={(e) => upd({ sort: e.target.value as AppSort })}>
          {APP_SORTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </section>

      {all.length === 0 && (
        <Empty emoji="🐣">
          <p>まだアプリが ありません。</p>
          <p>作ったアプリも、作りたいアプリも、<b>名前だけ</b>で登録できます。</p>
          <div className="row gap center">
            <button className="btn primary" onClick={() => openSheet({ type: 'app', preset: { status: 'done' } })}>🎉 作ったアプリを登録</button>
            <button className="btn" onClick={() => openSheet({ type: 'app' })}>💭 作りたいアプリを登録</button>
          </div>
        </Empty>
      )}
      {all.length > 0 && filtering && !list.length && <p className="muted center">条件に合うアプリは ありません。</p>}

      {built.length > 0 && (
        <section id="built" className="block">
          <h2>🎉 制作済みアプリ <span className="count">{built.length}</span></h2>
          <div className="cards">
            {built.map((a) => <AppCard key={a.id} s={s} a={a} />)}
          </div>
        </section>
      )}

      {dev.length > 0 && (
        <section className="block">
          <h2>🔨 開発中 <span className="count">{dev.length}</span></h2>
          <div className="cards">{dev.map((a) => <AppCard key={a.id} s={s} a={a} />)}</div>
        </section>
      )}

      {(plans.length > 0 || (all.length > 0 && !filtering)) && (
        <section id="plans" className="block">
          <h2>💭 新規アプリ構想 <span className="count">{plans.length}</span></h2>
          {plans.length ? (
            <ul className="plan-list">
              {plans.map((a) => (
                <li key={a.id}>
                  <a href={href(`/app/${a.id}`)} className="plan-row">
                    <AppIcon app={a} size={40} />
                    <span className="plan-main">
                      <b>{a.name}</b>
                      {a.summary && <small>{a.summary}</small>}
                    </span>
                    <AppStatusBadge s={a.status} />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">作りたいアプリを 思いついたら、名前だけでも 登録しておこう。</p>
          )}
          <button className="btn small" onClick={() => openSheet({ type: 'app' })}>＋ 構想を追加</button>
        </section>
      )}

      <section className="block">
        <h2>📥 受信箱 <span className="count">{inbox.length}</span></h2>
        {inbox.length ? (
          <ul className="inbox-mini">
            {inbox.slice(0, 3).map((i) => (
              <li key={i.id}>
                <button className="link-row" onClick={() => openSheet({ type: 'triage', itemId: i.id })}>
                  <span>{i.title}</span>
                  <small>{ago(i.createdAt)}・振り分ける →</small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">思いついたら ＋ボタンから「受信箱メモ」へ。5秒で メモできます。</p>
        )}
        <a className="btn small" href={href('/inbox')}>受信箱を開く</a>
      </section>

      {archived > 0 && <p className="center"><a href={href('/archive')} className="muted">📦 アーカイブ（{archived}）</a></p>}
    </div>
  );
}

function Tile({ emoji, label, n, to, link }: { emoji: string; label: string; n: number; to?: string; link?: string }) {
  const body = (
    <>
      <span className="tile-emoji" aria-hidden="true">{emoji}</span>
      <span className="tile-n">{n}</span>
      <span className="tile-label">{label}</span>
    </>
  );
  if (link) return <a className="tile" href={link}>{body}</a>;
  return (
    <button className="tile" onClick={() => to && document.querySelector(to)?.scrollIntoView({ behavior: 'smooth' })}>{body}</button>
  );
}

function AppCard({ s, a }: { s: State; a: AppRec }) {
  const todo = todoCount(s, a.id);
  return (
    <a className="app-card" href={href(`/app/${a.id}`)} style={a.color ? ({ '--app': a.color } as React.CSSProperties) : undefined}>
      <span className="app-card-band" />
      <AppIcon app={a} size={52} />
      <span className="app-card-name">{a.name}</span>
      {a.summary && <span className="app-card-sum">{a.summary}</span>}
      <span className="app-card-meta">
        <span className={todo ? 'todo-n' : 'todo-n zero'}>🌱 未着手 {todo}</span>
        <span className="upd">{ago(lastUpdated(s, a))}</span>
      </span>
    </a>
  );
}

/** 今日の おすすめ（星の 合計が 高いほど 出やすい）。🎲で 引きなおし */
function Pick({ s }: { s: State }) {
  const { openSheet } = useUi();
  const [roll, setRoll] = useState(0);
  const pool = useMemo(
    () => [...s.ideas.values()].filter((i) => (i.status === 'todo' || i.status === 'consider') && s.apps.get(i.appId)?.status !== 'archived'),
    [s],
  );
  const idea = useMemo(() => pickOne(pool, roll), [pool, roll]);
  if (!idea) return null;
  const app = s.apps.get(idea.appId);
  return (
    <section className="pick" aria-label="今日のおすすめ">
      <div className="pick-head">
        <span>✨ 次に やるなら これ？</span>
        <button className="icon-btn" aria-label="ほかの案を引く" onClick={() => setRoll((r) => r + 1)}>🎲</button>
      </div>
      <button className="pick-body" onClick={() => openSheet({ type: 'idea', ideaId: idea.id })}>
        {app && <span className="pick-app"><AppIcon app={app} size={22} /> {app.name}</span>}
        <b className="pick-title">{idea.title}</b>
        <span className="row gap"><CategoryChip c={idea.category} /><StarView idea={idea} /></span>
      </button>
    </section>
  );
}

function pickOne(pool: Idea[], roll: number): Idea | null {
  if (!pool.length) return null;
  const day = new Date().toDateString();
  let h = roll * 7919;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const w = pool.map((i) => 1 + (i.want ?? 1) + (i.effect ?? 1) + (i.easy ?? 1));
  const total = w.reduce((a, b) => a + b, 0);
  let r = ((h * 2654435761) >>> 0) % total;
  const sorted = [...pool].sort((a, b) => (a.id < b.id ? -1 : 1));
  const ws = sorted.map((i) => 1 + (i.want ?? 1) + (i.effect ?? 1) + (i.easy ?? 1));
  for (let k = 0; k < sorted.length; k++) {
    if (r < ws[k]) return sorted[k];
    r -= ws[k];
  }
  return sorted[0];
}
