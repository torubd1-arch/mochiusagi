// アイデア一覧（全アプリ横断）と 共通アイデア
import { useState } from 'react';
import { rec, updateIdea } from '../core/ops';
import { IDEA_SORTS, allTags, filterIdeas, type IdeaFilter, type IdeaSort } from '../core/query';
import { IDEA_CATEGORY, IDEA_STATUS, RATINGS, type IdeaCategory, type IdeaStatus, type RatingKey } from '../core/types';
import { useData, useUi } from '../ui/ctx';
import { href } from '../ui/router';
import { AppIcon, CategoryChip, Empty, IdeaStatusBadge, StarView, fmtDate } from '../ui/parts';
import { IdeaList } from './AppDetail';

const KEY = 'appkobo.ideaFilter';

export function Ideas({ query }: { query: URLSearchParams }) {
  const s = useData();
  const { openSheet } = useUi();
  const [f, setF] = useState<IdeaFilter>(() => {
    let saved: IdeaFilter = {};
    try {
      saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    } catch {
      /* なし */
    }
    const st = query.get('status') as IdeaStatus | null;
    const app = query.get('app');
    return { sort: 'recommend', ...saved, ...(st ? { status: st } : {}), ...(app ? { appId: app } : {}) };
  });
  const [open, setOpen] = useState(false);
  const upd = (p: Partial<IdeaFilter>) => {
    const n = { ...f, ...p };
    setF(n);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(n));
    } catch {
      /* なし */
    }
  };
  const setMin = (k: RatingKey, v: string) => upd({ min: { ...f.min, [k]: v === 'none' ? 'none' : Number(v) || undefined } });
  const live = [...s.ideas.values()].filter((i) => s.apps.get(i.appId)?.status !== 'archived' || f.appId === i.appId);
  const list = filterIdeas(live, f);
  const apps = [...s.apps.values()].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  const tags = allTags(s);
  const nFilters = [f.appId, f.category, f.status, f.tag, f.from, f.to, ...Object.values(f.min ?? {})].filter(Boolean).length;
  const doneHidden = !f.status && !f.showDone ? live.filter((i) => i.status === 'done').length : 0;

  return (
    <div className="page">
      <div className="page-head">
        <h1>💡 アイデア一覧</h1>
        <a className="btn small" href={href('/commons')}>🔗 共通アイデア（{s.commons.size}）</a>
      </div>

      <section className="filters" aria-label="アイデアの絞り込み">
        <input type="search" aria-label="アイデアを検索" placeholder="🔍 アイデアを検索" value={f.q ?? ''} onChange={(e) => upd({ q: e.target.value })} />
        <select aria-label="並べ替え" value={f.sort} onChange={(e) => upd({ sort: e.target.value as IdeaSort })}>
          {IDEA_SORTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        <button className={nFilters ? 'btn small on' : 'btn small'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          ⚙️ 絞り込み{nFilters ? `（${nFilters}）` : ''}
        </button>
      </section>
      {open && (
        <section className="filter-panel" aria-label="くわしい絞り込み">
          <label>アプリ
            <select value={f.appId ?? ''} onChange={(e) => upd({ appId: e.target.value || undefined })}>
              <option value="">すべて</option>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label>カテゴリ
            <select value={f.category ?? ''} onChange={(e) => upd({ category: (e.target.value || undefined) as IdeaCategory | 'none' | undefined })}>
              <option value="">すべて</option>
              {IDEA_CATEGORY.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
              <option value="none">未分類</option>
            </select>
          </label>
          <label>ステータス
            <select value={f.status ?? ''} onChange={(e) => upd({ status: (e.target.value || undefined) as IdeaStatus | undefined })}>
              <option value="">完了以外すべて</option>
              {IDEA_STATUS.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
            </select>
          </label>
          {RATINGS.map((r) => (
            <label key={r.key}>{r.emoji} {r.label}
              <select value={String(f.min?.[r.key] ?? '')} onChange={(e) => setMin(r.key, e.target.value)}>
                <option value="">指定なし</option>
                <option value="3">★★★</option>
                <option value="2">★★ 以上</option>
                <option value="1">★ 以上</option>
                <option value="none">未評価</option>
              </select>
            </label>
          ))}
          <label>タグ
            <select value={f.tag ?? ''} onChange={(e) => upd({ tag: e.target.value || undefined })}>
              <option value="">すべて</option>
              {tags.map((t) => <option key={t} value={t}>#{t}</option>)}
            </select>
          </label>
          <label>登録日（から）<input type="date" value={f.from ?? ''} onChange={(e) => upd({ from: e.target.value || undefined })} /></label>
          <label>登録日（まで）<input type="date" value={f.to ?? ''} onChange={(e) => upd({ to: e.target.value || undefined })} /></label>
          <label className="check-label"><input type="checkbox" checked={!!f.showDone} onChange={(e) => upd({ showDone: e.target.checked })} /> 完了も表示</label>
          <button className="btn small" onClick={() => upd({ appId: undefined, category: undefined, status: undefined, tag: undefined, from: undefined, to: undefined, min: {}, showDone: false })}>条件をクリア</button>
        </section>
      )}

      <p className="muted small">{list.length} 件{doneHidden ? `（完了 ${doneHidden} 件は 非表示）` : ''}</p>
      {list.length ? (
        <IdeaList ideas={list} showApp />
      ) : (
        <Empty emoji="💡">
          {s.apps.size ? <p>条件に合う アイデアは ありません。</p> : <p>まずは アプリを登録しよう。</p>}
          {s.apps.size > 0 && <button className="btn primary" onClick={() => openSheet({ type: 'idea', appId: f.appId })}>＋ アイデアを追加</button>}
        </Empty>
      )}
    </div>
  );
}

// ---- 共通アイデア ----

export function Commons() {
  const s = useData();
  const { openSheet } = useUi();
  const list = [...s.commons.values()].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return (
    <div className="page">
      <div className="page-head">
        <h1>🔗 共通アイデア</h1>
        <button className="btn primary small" onClick={() => openSheet({ type: 'common' })}>＋ 作る</button>
      </div>
      <p className="muted small">「全部のアプリをダークモードに」のように、複数のアプリに まとめて入れたい案。進み具合は アプリごとに 記録します。</p>
      {!list.length && <Empty emoji="🔗"><p>まだ ありません。</p></Empty>}
      <ul className="common-list">
        {list.map((c) => {
          const linked = [...s.ideas.values()].filter((i) => i.commonId === c.id);
          const done = linked.filter((i) => i.status === 'done').length;
          return (
            <li key={c.id}>
              <a className="common-row" href={href(`/commons/${c.id}`)}>
                <b>{c.title}</b>
                <span className="row gap wrap"><CategoryChip c={c.category} /><StarView idea={c} /></span>
                <span className="progress" aria-label={`${linked.length}個中 ${done}個 完了`}>
                  <span className="bar"><span style={{ width: linked.length ? `${(done / linked.length) * 100}%` : 0 }} /></span>
                  <small>{done} / {linked.length} アプリ 完了</small>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function CommonDetail({ id }: { id: string }) {
  const s = useData();
  const { openSheet, commit } = useUi();
  const c = s.commons.get(id);
  if (!c) return <div className="page"><Empty emoji="🔍"><p>見つかりません。</p><a className="btn" href={href('/commons')}>一覧へ</a></Empty></div>;
  const linked = [...s.ideas.values()].filter((i) => i.commonId === c.id);
  return (
    <div className="page">
      <p><a href={href('/commons')} className="muted">← 共通アイデア</a></p>
      <div className="page-head">
        <h1>🔗 {c.title}</h1>
        <button className="btn small" onClick={() => openSheet({ type: 'common', commonId: c.id })}>✏️ 編集</button>
      </div>
      <div className="row gap wrap"><CategoryChip c={c.category} /><StarView idea={c} />{c.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>
      {c.detail && <p className="pre">{c.detail}</p>}
      {c.refUrls.length > 0 && <ul className="urls">{c.refUrls.map((u) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer">{u}</a></li>)}</ul>}
      <p className="meta">登録 {fmtDate(c.createdAt)}</p>
      <section className="block">
        <h2>アプリごとの 進み具合</h2>
        {!linked.length && <p className="muted">まだ アプリに 紐づいていません。「編集」から 追加できます。</p>}
        <ul className="per-app">
          {linked.map((i) => {
            const app = s.apps.get(i.appId);
            return (
              <li key={i.id}>
                <div className="per-app-row">
                  <a href={href(`/app/${i.appId}`)} className="per-app-name">
                    {app && <AppIcon app={app} size={32} />}
                    <b>{app?.name ?? '（不明なアプリ）'}</b>
                  </a>
                  <IdeaStatusBadge s={i.status} />
                  <select aria-label={`${app?.name ?? ''}での進み具合`} value={i.status} onChange={(e) => commit(() => rec('idea', updateIdea(i, { status: e.target.value as IdeaStatus })))}>
                    {IDEA_STATUS.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.label}</option>)}
                  </select>
                  {i.doneAt && <small>完了 {fmtDate(i.doneAt)}</small>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
