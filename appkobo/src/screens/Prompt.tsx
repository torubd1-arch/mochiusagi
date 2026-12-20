// Claude Code 用の 開発指示文（テンプレートで作る。AI API は 使わない）
import { useEffect, useState } from 'react';
import { localDate } from '../core/ops';
import { improvementPrompt, newAppPrompt, promptFileName } from '../core/prompt';
import { ideasOf, sortIdeas } from '../core/query';
import { useData, useUi } from '../ui/ctx';
import { href } from '../ui/router';
import { AppIcon, CategoryChip, Empty, IdeaStatusBadge, StarView, copyText, download } from '../ui/parts';

export function Prompt({ appId, query }: { appId: string; query: URLSearchParams }) {
  const s = useData();
  const { toast } = useUi();
  const app = s.apps.get(appId);
  const [mode, setMode] = useState<'improve' | 'new'>(query.get('mode') === 'new' ? 'new' : 'improve');
  const [sel, setSel] = useState<string[]>(() => (query.get('ids') ?? '').split(',').filter(Boolean));
  const [showDone, setShowDone] = useState(false);
  const [text, setText] = useState('');
  const [edited, setEdited] = useState(false);

  const ideas = app ? sortIdeas(ideasOf(s, app.id), 'recommend') : [];
  const chosen = sel.map((id) => s.ideas.get(id)).filter((i): i is NonNullable<typeof i> => !!i && i.appId === appId);
  const generated = !app ? '' : mode === 'new' ? newAppPrompt(app, chosen) : chosen.length ? improvementPrompt(app, chosen) : '';

  // 選びなおしたら 作りなおす（手で直したあとは 勝手に 変えない）
  useEffect(() => {
    if (!edited) setText(generated);
  }, [generated, edited]);

  if (!app) return <div className="page"><Empty emoji="🔍"><p>アプリが 見つかりません。</p></Empty></div>;

  const visible = ideas.filter((i) => showDone || i.status !== 'done' || sel.includes(i.id));
  const toggle = (id: string) => setSel((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  const copy = async () => {
    if (!text.trim()) return;
    toast((await copyText(text)) ? '📋 コピーしました。Claude Code に 貼りつけてください' : 'コピーできませんでした。文を選んでコピーしてください');
  };
  const save = () => {
    download(promptFileName(app, mode, localDate(new Date().toISOString())), text, 'text/markdown;charset=utf-8');
    toast('Markdown ファイルを保存しました');
  };
  const regenerate = () => {
    setEdited(false);
    setText(generated);
  };

  return (
    <div className="page prompt-page">
      <p><a href={href(`/app/${app.id}`)} className="muted">← {app.name}</a></p>
      <div className="page-head">
        <h1>🤖 Claude Code 指示文</h1>
      </div>
      <div className="app-line"><AppIcon app={app} size={32} /> <b>{app.name}</b></div>

      <div className="seg" role="radiogroup" aria-label="指示の種類">
        <button role="radio" aria-checked={mode === 'improve'} className={mode === 'improve' ? 'on' : ''} onClick={() => setMode('improve')}>🔧 改修の指示</button>
        <button role="radio" aria-checked={mode === 'new'} className={mode === 'new' ? 'on' : ''} onClick={() => setMode('new')}>🚀 新規開発の指示</button>
      </div>

      <section className="block">
        <h2>{mode === 'improve' ? '① 今回 やるアイデアを選ぶ' : '① 入れたい機能アイデアを選ぶ（なくても OK）'}</h2>
        {mode === 'new' && <p className="muted small">コンセプト・機能案・参考情報は アプリの情報から 入ります。</p>}
        {!ideas.length && <p className="muted">このアプリには まだ アイデアが ありません。</p>}
        <ul className="pick-list">
          {visible.map((i) => (
            <li key={i.id}>
              <label className={sel.includes(i.id) ? 'on' : ''}>
                <input type="checkbox" checked={sel.includes(i.id)} onChange={() => toggle(i.id)} aria-label={`「${i.title}」を選ぶ`} />
                <span className="pick-main">
                  <b>{i.title}</b>
                  <span className="row gap wrap"><IdeaStatusBadge s={i.status} /><CategoryChip c={i.category} /><StarView idea={i} /></span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="row gap wrap">
          {ideas.some((i) => i.status === 'done') && (
            <label className="check-label"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> 完了した案も 表示</label>
          )}
          {sel.length > 0 && <button className="btn small ghost" onClick={() => setSel([])}>選択を外す</button>}
          <span className="muted small">{chosen.length} 件 選択中</span>
        </div>
      </section>

      <section className="block">
        <div className="block-head">
          <h2>② 確認して コピー</h2>
          <button className="btn primary" disabled={!text.trim()} onClick={() => void copy()}>📋 全文コピー</button>
        </div>
        {!text.trim() ? (
          <p className="muted">アイデアを 1 件以上 選ぶと、ここに 指示文が できます。</p>
        ) : (
          <>
            <textarea
              aria-label="指示文（編集できます）"
              className="prompt-text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setEdited(true);
              }}
            />
            <div className="row gap wrap">
              <button className="btn primary" onClick={() => void copy()}>📋 全文コピー</button>
              <button className="btn" onClick={save}>💾 .md で保存</button>
              {edited && <button className="btn ghost" onClick={regenerate}>↺ テンプレートから作りなおす</button>}
            </div>
            <p className="muted small">文は 自由に 直せます。このアプリが Claude などの AI を 呼び出すことは ありません。</p>
          </>
        )}
      </section>
    </div>
  );
}
