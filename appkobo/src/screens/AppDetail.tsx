// アプリ詳細：情報・リンク・改修アイデア（未着手／検討中／実装中／保留／完了）
import { useState } from 'react';
import { archiveApp, deleteApp, rec, restoreApp, updateApp, updateIdea } from '../core/ops';
import { IDEA_SORTS, ideasOf, sortIdeas, type IdeaSort } from '../core/query';
import { APP_STATUS, IDEA_STATUS, type AppRec, type AppStatus, type Idea, type IdeaStatus } from '../core/types';
import { useData, useUi } from '../ui/ctx';
import { go, href } from '../ui/router';
import { AppIcon, AppStatusBadge, CategoryChip, Empty, ExtLink, IdeaStatusBadge, Img, StarView, fmtDate } from '../ui/parts';

export function AppDetail({ id }: { id: string }) {
  const s = useData();
  const { openSheet, commit, toast, confirm } = useUi();
  const app = s.apps.get(id);
  const [sort, setSort] = useState<IdeaSort>('recommend');
  const [showDone, setShowDone] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  if (!app) {
    return (
      <div className="page">
        <Empty emoji="🔍"><p>このアプリは 見つかりません（削除されたかもしれません）。</p><a className="btn" href={href('/')}>ホームへ</a></Empty>
      </div>
    );
  }
  const ideas = ideasOf(s, app.id);
  const groups = (st: IdeaStatus) => sortIdeas(ideas.filter((i) => i.status === st), sort === 'done' && st !== 'done' ? 'recommend' : sort);
  const done = sortIdeas(ideas.filter((i) => i.status === 'done'), 'done');
  const openIdeas = ideas.filter((i) => i.status !== 'done');

  const setStatus = (st: AppStatus) => {
    if (st === app.status) return;
    if (commit(() => rec('app', updateApp(app, { status: st })))) {
      toast(st === 'done' ? `🎉 「${app.name}」完成おめでとう！ 制作済みに移しました` : `ステータスを「${APP_STATUS.find((x) => x.id === st)!.label}」にしました`);
    }
  };
  const archive = async () => {
    const v = await confirm({ title: 'アーカイブしますか？', body: <p>「{app.name}」をホームから しまいます。アイデアやメモは 残り、いつでも 元に戻せます。</p>, buttons: [{ value: 'ok', label: 'アーカイブ' }] });
    if (v === 'ok' && commit(() => rec('app', archiveApp(app)))) toast('アーカイブしました 📦');
  };
  const restore = () => commit(() => rec('app', restoreApp(app))) && toast('元に戻しました');
  const remove = async () => {
    const v = await confirm({
      title: '完全に削除しますか？',
      body: <p>「{app.name}」と、その改修アイデア {ideas.length} 件を 削除します。<b>元には戻せません。</b>しまうだけなら「アーカイブ」を使ってください。</p>,
      buttons: [{ value: 'del', label: '削除する', danger: true }],
    });
    if (v !== 'del') return;
    commit(() => deleteApp(s, app.id));
    toast('削除しました');
    go('/');
  };

  return (
    <div className="page detail" style={app.color ? ({ '--app': app.color } as React.CSSProperties) : undefined}>
      <section className="hero">
        <AppIcon app={app} size={84} />
        <div className="hero-main">
          <h1>{app.name}</h1>
          <div className="row gap wrap">
            <AppStatusBadge s={app.status} />
            {app.category && <span className="chip">{app.category}</span>}
            {app.tags.map((t) => <span key={t} className="tag">#{t}</span>)}
          </div>
          {app.summary && <p className="hero-sum">{app.summary}</p>}
        </div>
      </section>

      <div className="actions">
        {app.publicUrl && <ExtLink url={app.publicUrl} className="btn primary">▶ アプリを開く</ExtLink>}
        {app.repoUrl && <ExtLink url={app.repoUrl}>🐙 リポジトリ</ExtLink>}
        {app.specUrl && /^https?:/.test(app.specUrl) && <ExtLink url={app.specUrl}>📄 仕様書</ExtLink>}
        <button className="btn" onClick={() => openSheet({ type: 'app', appId: app.id })}>✏️ 編集</button>
        <a className="btn claude" href={href(`/app/${app.id}/prompt${app.status === 'done' || ideas.length ? '' : '?mode=new'}`)}>🤖 Claude Code 指示</a>
      </div>

      {app.status !== 'archived' ? (
        <label className="status-change">
          <span>ステータス</span>
          <select aria-label="アプリのステータス" value={app.status} onChange={(e) => setStatus(e.target.value as AppStatus)}>
            {APP_STATUS.filter((x) => x.id !== 'archived').map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.label}</option>)}
          </select>
        </label>
      ) : (
        <div className="note">📦 アーカイブ中です。<button className="btn small" onClick={restore}>元に戻す</button></div>
      )}

      <Info app={app} />

      {app.screenshots.length > 0 && (
        <section className="block">
          <h2>📷 スクリーンショット</h2>
          <div className="shots">
            {app.screenshots.map((sid, n) => (
              <button key={sid} className="shot" onClick={() => setZoom(sid)} aria-label={`スクリーンショット${n + 1}を大きく見る`}>
                <Img id={sid} alt={`スクリーンショット${n + 1}`} />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="block ideas-block">
        <div className="block-head">
          <h2>💡 改修アイデア <span className="count">{openIdeas.length}</span></h2>
          <select aria-label="アイデアの並べ替え" value={sort} onChange={(e) => setSort(e.target.value as IdeaSort)}>
            {IDEA_SORTS.filter((x) => x.id !== 'done').map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </div>
        <button className="btn primary wide" onClick={() => openSheet({ type: 'idea', appId: app.id })}>＋ アイデアを追加</button>
        {!ideas.length && <p className="muted">「こうしたら もっと楽しい」を 思いついたら 追加しよう。</p>}
        {(['doing', 'todo', 'consider', 'hold'] as IdeaStatus[]).map((st) => {
          const g = groups(st);
          if (!g.length) return null;
          const x = IDEA_STATUS.find((v) => v.id === st)!;
          return (
            <div key={st} className="idea-group">
              <h3>{x.emoji} {x.label}（{g.length}）</h3>
              <IdeaList ideas={g} />
            </div>
          );
        })}
        {done.length > 0 && (
          <div className="idea-group done">
            <button className="group-toggle" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
              ✅ 完了（{done.length}）{showDone ? '▲' : '▼'}
            </button>
            {showDone && <IdeaList ideas={done} />}
          </div>
        )}
      </section>

      <section className="block danger-zone">
        {app.status === 'archived' ? (
          <button className="btn" onClick={restore}>📤 アーカイブから戻す</button>
        ) : (
          <button className="btn" onClick={() => void archive()}>📦 アーカイブ</button>
        )}
        <button className="btn danger ghost" onClick={() => void remove()}>🗑️ 削除</button>
      </section>

      {zoom && (
        <div className="modal-back zoom" onClick={() => setZoom(null)} role="dialog" aria-label="スクリーンショット">
          <Img id={zoom} alt="スクリーンショット（拡大）" />
        </div>
      )}
    </div>
  );
}

function Info({ app }: { app: AppRec }) {
  const rows: [string, string][] = [];
  if (app.concept) rows.push(['コンセプト', app.concept]);
  if (app.features && app.status !== 'done') rows.push(['機能案', app.features]);
  if (app.tech) rows.push(['使用技術', app.tech]);
  if (app.references) rows.push(['参考情報', app.references]);
  if (app.specUrl && !/^https?:/.test(app.specUrl)) rows.push(['仕様書', app.specUrl]);
  if (app.memo) rows.push(['メモ', app.memo]);
  return (
    <section className="block info">
      {rows.map(([k, v]) => (
        <div key={k} className="info-row">
          <h3>{k}</h3>
          <p className="pre">{v}</p>
        </div>
      ))}
      <dl className="dates">
        <div><dt>登録日</dt><dd>{fmtDate(app.createdAt)}</dd></div>
        {app.completedAt && <div><dt>完成日</dt><dd>{fmtDate(app.completedAt)}</dd></div>}
        <div><dt>更新日</dt><dd>{fmtDate(app.updatedAt)}</dd></div>
      </dl>
      {!rows.length && <p className="muted small">コンセプトや使用技術は「✏️ 編集」から入れられます。</p>}
    </section>
  );
}

export function IdeaList({ ideas, showApp }: { ideas: Idea[]; showApp?: boolean }) {
  const s = useData();
  const { openSheet, commit, toast } = useUi();
  const toggleDone = (i: Idea) => {
    const to: IdeaStatus = i.status === 'done' ? 'todo' : 'done';
    if (commit(() => rec('idea', updateIdea(i, { status: to })))) toast(to === 'done' ? `✅ 「${i.title}」完了！` : `「${i.title}」を再開しました`);
  };
  return (
    <ul className="idea-list">
      {ideas.map((i) => {
        const app = s.apps.get(i.appId);
        return (
          <li key={i.id} className={`idea-row row-${i.status}`}>
            <button className={i.status === 'done' ? 'check on' : 'check'} aria-label={i.status === 'done' ? `「${i.title}」を再開` : `「${i.title}」を完了にする`} onClick={() => toggleDone(i)}>
              {i.status === 'done' ? '✓' : ''}
            </button>
            <button className="idea-main" onClick={() => openSheet({ type: 'idea', ideaId: i.id })}>
              {showApp && app && <span className="idea-app"><AppIcon app={app} size={18} /> {app.name}</span>}
              <span className="idea-title">{i.commonId && <span title="共通アイデア">🔗 </span>}{i.title}</span>
              <span className="idea-meta">
                <IdeaStatusBadge s={i.status} />
                <CategoryChip c={i.category} />
                <StarView idea={i} />
                {i.status === 'done' && i.doneAt && <span className="muted small">完了 {fmtDate(i.doneAt)}</span>}
                {i.tags.map((t) => <span key={t} className="tag">#{t}</span>)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
