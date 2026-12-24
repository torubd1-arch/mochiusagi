// 入力シート：追加メニュー・アプリ・改修アイデア・受信箱メモ・振り分け・共通アイデア
import { useRef, useState, type FormEvent } from 'react';
import {
  deleteCommon, deleteIdea, deleteInbox, inboxToApp, inboxToCommon, inboxToIdea, linkCommon, newApp, newCommon, newIdea, newInbox,
  rec, today, updateApp, updateCommon, updateIdea, updateInbox,
} from '../core/ops';
import { allTags, categories } from '../core/query';
import { APP_STATUS, IDEA_CATEGORY, IDEA_STATUS, RATINGS, type AppRec, type AppStatus, type CommonIdea, type Idea, type IdeaCategory, type IdeaStatus, type Stars } from '../core/types';
import { useData, useUi, type SheetSpec } from '../ui/ctx';
import { resizeImage } from '../ui/image';
import { go } from '../ui/router';
import { AppIcon, Field, Img, Sheet, StarInput, TagInput, UrlLines, fmtDate } from '../ui/parts';

export function SheetHost({ currentAppId }: { currentAppId: string | null }) {
  const { sheet, openSheet } = useUi();
  if (!sheet) return null;
  const close = () => openSheet(null);
  switch (sheet.type) {
    case 'add': return <AddMenu onClose={close} currentAppId={currentAppId} />;
    case 'app': return <AppSheet key={sheet.appId ?? 'new'} spec={sheet} onClose={close} />;
    case 'idea': return <IdeaSheet key={sheet.ideaId ?? 'new'} spec={sheet} onClose={close} currentAppId={currentAppId} />;
    case 'inbox': return <InboxSheet onClose={close} />;
    case 'triage': return <TriageSheet key={sheet.itemId} itemId={sheet.itemId} onClose={close} />;
    case 'common': return <CommonSheet key={sheet.commonId ?? 'new'} spec={sheet} onClose={close} />;
  }
}

/** 新しく作るときは ID・日時を 入れなおす */
function fresh<T extends { id: string; createdAt: string; updatedAt: string }>(x: T): Partial<T> {
  const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = x;
  return rest as Partial<T>;
}

// ---- 追加メニュー ----

function AddMenu({ onClose, currentAppId }: { onClose: () => void; currentAppId: string | null }) {
  const { openSheet } = useUi();
  const s = useData();
  const app = currentAppId ? s.apps.get(currentAppId) : undefined;
  return (
    <Sheet title="なにを追加する？" onClose={onClose}>
      <div className="add-menu">
        <button className="add-item" onClick={() => openSheet({ type: 'inbox' })}>
          <span className="add-emoji">📥</span>
          <span><b>受信箱メモ</b><small>思いついたことを ひとことで。あとで振り分け</small></span>
        </button>
        <button className="add-item" onClick={() => openSheet({ type: 'idea', appId: currentAppId ?? undefined })}>
          <span className="add-emoji">💡</span>
          <span><b>改修アイデア</b><small>{app ? `「${app.name}」に追加` : 'アプリを選んで追加'}</small></span>
        </button>
        <button className="add-item" onClick={() => openSheet({ type: 'app' })}>
          <span className="add-emoji">🚀</span>
          <span><b>新規アプリ</b><small>構想だけでも、もう完成したアプリでも</small></span>
        </button>
      </div>
    </Sheet>
  );
}

// ---- 画像を 追加する ボタン ----

function ImagePicker({ label, max, multiple, onAdd }: { label: string; max: number; multiple?: boolean; onAdd: (ids: string[]) => void }) {
  const { store, toast } = useUi();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const ids: string[] = [];
    for (const f of [...files]) {
      try {
        const r = await resizeImage(f, max);
        ids.push(await store.addImage(r.blob, r.mime, r.width, r.height));
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
      }
    }
    setBusy(false);
    if (ref.current) ref.current.value = '';
    if (ids.length) onAdd(ids);
  };
  return (
    <label className="btn small file-btn">
      {busy ? '読みこみ中…' : label}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple={multiple} hidden onChange={(e) => void pick(e.target.files)} />
    </label>
  );
}

function ImageStrip({ ids, onRemove }: { ids: string[]; onRemove: (id: string) => void }) {
  if (!ids.length) return null;
  return (
    <div className="img-strip">
      {ids.map((id, n) => (
        <span key={id} className="thumb">
          <Img id={id} alt={`画像${n + 1}`} />
          <button type="button" className="thumb-x" aria-label={`画像${n + 1}を外す`} onClick={() => onRemove(id)}>×</button>
        </span>
      ))}
    </div>
  );
}

// ---- アプリ ----

const COLORS = ['#ff7a59', '#ffb020', '#3cc47c', '#2bb3c0', '#4c8dff', '#8b6cff', '#ff6fae', '#7a8699'];
const EMOJIS = ['📱', '🎮', '🧮', '📚', '🎵', '🍳', '🏃', '💰', '🗺️', '📷', '🧸', '🌱', '⏰', '✏️', '🐰', '🚃'];

function AppSheet({ spec, onClose }: { spec: Extract<SheetSpec, { type: 'app' }>; onClose: () => void }) {
  const { commit, toast } = useUi();
  const s = useData();
  const orig = spec.appId ? s.apps.get(spec.appId) : undefined;
  const [a, setA] = useState<AppRec>(() => orig ?? { ...newApp('（仮）'), name: '', status: spec.preset?.status ?? 'idea' });
  const set = <K extends keyof AppRec>(k: K, v: AppRec[K]) => setA((x) => ({ ...x, [k]: v }));
  const [more, setMore] = useState(!!orig);
  const cats = categories(s);
  const tags = allTags(s);

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (!a.name.trim()) {
      toast('アプリ名を入れてください');
      return;
    }
    let id = a.id;
    const ok = commit(() => {
      if (orig) {
        const next = updateApp(orig, { ...a });
        return rec('app', next);
      }
      const created = newApp(a.name, fresh(a));
      const fixed = { ...created, completedAt: created.status === 'done' && !created.completedAt ? today() : created.completedAt };
      id = fixed.id;
      return rec('app', fixed);
    });
    if (!ok) return;
    toast(orig ? '保存しました' : `「${a.name.trim()}」を登録しました 🎉`);
    onClose();
    if (!orig) go(`/app/${id}`);
  };

  return (
    <Sheet
      title={orig ? 'アプリを編集' : '新規アプリ'}
      onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>やめる</button><button className="btn primary" onClick={() => save()}>{orig ? '保存' : '登録'}</button></>}
    >
      <form onSubmit={save} className="form">
        <div className="app-head-edit">
          <AppIcon app={a} size={64} />
          <Field label="アプリ名（必須）" htmlFor="app-name">
            <input id="app-name" value={a.name} autoFocus={!orig} placeholder="例：ふわふわ家計簿" onChange={(e) => set('name', e.target.value)} />
          </Field>
        </div>
        <Field label="ステータス" htmlFor="app-status">
          <div className="seg wrap" id="app-status" role="radiogroup" aria-label="ステータス">
            {APP_STATUS.filter((x) => x.id !== 'archived' || orig?.status === 'archived').map((x) => (
              <button type="button" key={x.id} role="radio" aria-checked={a.status === x.id} className={a.status === x.id ? 'on' : ''} onClick={() => set('status', x.id as AppStatus)}>
                {x.emoji} {x.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="ひとこと概要" htmlFor="app-summary">
          <input id="app-summary" value={a.summary} placeholder="どんなアプリ？" onChange={(e) => set('summary', e.target.value)} />
        </Field>
        {!more && <button type="button" className="btn ghost" onClick={() => setMore(true)}>＋ アイコン・URL・メモなども入れる</button>}
        {more && (
          <>
            <Field label="アイコン">
              <div className="emoji-pick">
                {EMOJIS.map((em) => (
                  <button type="button" key={em} className={a.emoji === em && !a.iconImage ? 'on' : ''} onClick={() => setA((x) => ({ ...x, emoji: x.emoji === em ? null : em, iconImage: null }))} aria-label={`絵文字 ${em}`}>{em}</button>
                ))}
                <input aria-label="ほかの絵文字" className="emoji-free" maxLength={4} value={a.emoji && !EMOJIS.includes(a.emoji) ? a.emoji : ''} placeholder="他" onChange={(e) => set('emoji', e.target.value.trim() || null)} />
              </div>
              <div className="row gap">
                <ImagePicker label="🖼️ 画像をアイコンに" max={256} onAdd={(ids) => set('iconImage', ids[0])} />
                {a.iconImage && <button type="button" className="btn small" onClick={() => set('iconImage', null)}>画像を外す</button>}
              </div>
            </Field>
            <Field label="テーマカラー">
              <div className="color-pick">
                {COLORS.map((c) => (
                  <button type="button" key={c} className={a.color === c ? 'on' : ''} style={{ background: c }} aria-label={`色 ${c}`} onClick={() => set('color', a.color === c ? null : c)} />
                ))}
                <input type="color" aria-label="自由な色" value={a.color ?? '#4c8dff'} onChange={(e) => set('color', e.target.value)} />
              </div>
            </Field>
            <Field label="コンセプト" htmlFor="app-concept">
              <textarea id="app-concept" rows={3} value={a.concept} placeholder="だれの、どんな「うれしい」のため？" onChange={(e) => set('concept', e.target.value)} />
            </Field>
            {a.status !== 'done' && (
              <Field label="機能案" htmlFor="app-features" hint="1行に1つ。新規開発の指示文に入ります">
                <textarea id="app-features" rows={3} value={a.features} onChange={(e) => set('features', e.target.value)} />
              </Field>
            )}
            <div className="grid2">
              <Field label="カテゴリ" htmlFor="app-cat">
                <input id="app-cat" list="app-cat-list" value={a.category} placeholder="例：ゲーム" onChange={(e) => set('category', e.target.value)} />
                <datalist id="app-cat-list">{cats.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="使用技術" htmlFor="app-tech">
                <input id="app-tech" value={a.tech} placeholder="例：React, Supabase" onChange={(e) => set('tech', e.target.value)} />
              </Field>
            </div>
            <Field label="タグ" htmlFor="app-tags">
              <TagInput id="app-tags" value={a.tags} onChange={(v) => set('tags', v)} suggestions={tags} />
            </Field>
            <Field label="公開URL" htmlFor="app-url">
              <input id="app-url" type="url" inputMode="url" value={a.publicUrl} placeholder="https://" onChange={(e) => set('publicUrl', e.target.value)} />
            </Field>
            <Field label="GitHub リポジトリ URL" htmlFor="app-repo">
              <input id="app-repo" type="url" inputMode="url" value={a.repoUrl} placeholder="https://github.com/…" onChange={(e) => set('repoUrl', e.target.value)} />
            </Field>
            <Field label="仕様書（URL・場所）" htmlFor="app-spec">
              <input id="app-spec" value={a.specUrl} onChange={(e) => set('specUrl', e.target.value)} />
            </Field>
            <Field label="参考情報" htmlFor="app-refs">
              <textarea id="app-refs" rows={2} value={a.references} placeholder="参考にしたいアプリ・URL など" onChange={(e) => set('references', e.target.value)} />
            </Field>
            <Field label="スクリーンショット">
              <ImageStrip ids={a.screenshots} onRemove={(id) => set('screenshots', a.screenshots.filter((x) => x !== id))} />
              <ImagePicker label="📷 画像を追加" max={1440} multiple onAdd={(ids) => set('screenshots', [...a.screenshots, ...ids])} />
            </Field>
            <Field label="メモ" htmlFor="app-memo">
              <textarea id="app-memo" rows={3} value={a.memo} onChange={(e) => set('memo', e.target.value)} />
            </Field>
            {a.status === 'done' && (
              <Field label="完成日" htmlFor="app-done">
                <input id="app-done" type="date" value={a.completedAt ?? ''} onChange={(e) => set('completedAt', e.target.value || null)} />
              </Field>
            )}
          </>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

// ---- 改修アイデア ----

function AppSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const s = useData();
  const apps = [...s.apps.values()].filter((a) => a.status !== 'archived' || a.id === value).sort((x, y) => x.name.localeCompare(y.name, 'ja'));
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">アプリを選ぶ…</option>
      {apps.map((a) => <option key={a.id} value={a.id}>{a.emoji ?? ''} {a.name}（{APP_STATUS.find((x) => x.id === a.status)!.label}）</option>)}
    </select>
  );
}

function CategoryPick({ value, onChange }: { value: IdeaCategory | null; onChange: (v: IdeaCategory | null) => void }) {
  return (
    <div className="seg wrap" role="radiogroup" aria-label="カテゴリ">
      {IDEA_CATEGORY.map((c) => (
        <button type="button" key={c.id} role="radio" aria-checked={value === c.id} className={value === c.id ? 'on' : ''} onClick={() => onChange(value === c.id ? null : c.id)}>{c.emoji} {c.label}</button>
      ))}
    </div>
  );
}

function RatingsInput<T extends { want: Stars; effect: Stars; easy: Stars }>({ v, set }: { v: T; set: (k: 'want' | 'effect' | 'easy', s: Stars) => void }) {
  return (
    <div className="ratings">
      {RATINGS.map((r) => <StarInput key={r.key} label={r.label} emoji={r.emoji} value={v[r.key]} onChange={(x) => set(r.key, x)} />)}
      <small className="hint">評価は あとからでも OK。同じ星を もう一度 押すと 未評価に戻ります。</small>
    </div>
  );
}

function IdeaSheet({ spec, onClose, currentAppId }: { spec: Extract<SheetSpec, { type: 'idea' }>; onClose: () => void; currentAppId: string | null }) {
  const { commit, toast, confirm, openSheet } = useUi();
  const s = useData();
  const orig = spec.ideaId ? s.ideas.get(spec.ideaId) : undefined;
  const [i, setI] = useState<Idea>(() => orig ?? { ...newIdea(spec.appId ?? currentAppId ?? '', '（仮）'), title: '' });
  const set = <K extends keyof Idea>(k: K, v: Idea[K]) => setI((x) => ({ ...x, [k]: v }));
  const [more, setMore] = useState(!!orig && !!(orig.detail || orig.refUrls.length || orig.images.length || orig.tags.length));
  const common = i.commonId ? s.commons.get(i.commonId) : undefined;
  const tags = allTags(s);

  if (spec.ideaId && !orig) return <Sheet title="改修アイデア" onClose={onClose}><p>このアイデアは 削除されました。</p></Sheet>;

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (!i.appId) return toast('どのアプリの アイデアか 選んでください');
    if (!i.title.trim()) return toast('タイトルを入れてください');
    const ok = commit(() => {
      if (orig) return rec('idea', updateIdea(orig, common ? { status: i.status, doneAt: i.doneAt, appId: orig.appId } : { ...i }));
      return rec('idea', newIdea(i.appId, i.title, fresh(i)));
    });
    if (!ok) return;
    toast(orig ? '保存しました' : 'アイデアを追加しました 💡');
    onClose();
  };

  const remove = async () => {
    if (!orig) return;
    const v = await confirm({
      title: 'このアイデアを削除しますか？',
      body: <p>「{orig.title}」を削除します。{common ? '（共通アイデアの このアプリの分だけ 外れます）' : ''}元には戻せません。</p>,
      buttons: [{ value: 'del', label: '削除する', danger: true }],
    });
    if (v !== 'del') return;
    commit(() => deleteIdea(orig));
    toast('削除しました');
    onClose();
  };

  const app = s.apps.get(i.appId);
  return (
    <Sheet
      title={orig ? '改修アイデア' : '改修アイデアを追加'}
      onClose={onClose}
      footer={
        <>
          {orig && <button className="btn danger ghost" onClick={() => void remove()}>削除</button>}
          <span className="spacer" />
          <button className="btn" onClick={onClose}>やめる</button>
          <button className="btn primary" onClick={() => save()}>{orig ? '保存' : '追加'}</button>
        </>
      }
    >
      <form onSubmit={save} className="form">
        {(!orig || !common) && (
          <Field label="アプリ" htmlFor="idea-app">
            <AppSelect id="idea-app" value={i.appId} onChange={(v) => set('appId', v)} />
          </Field>
        )}
        {orig && common && (
          <div className="note">
            🔗 共通アイデア「{common.title}」の <b>{app?.name}</b> の分です。タイトル・説明・評価は
            <button type="button" className="link" onClick={() => openSheet({ type: 'common', commonId: common.id })}>共通アイデア側</button>
            で まとめて 変えます。ここでは このアプリでの 進み具合を 変えます。
          </div>
        )}
        <Field label="タイトル（必須）" htmlFor="idea-title">
          <input id="idea-title" value={i.title} disabled={!!common} autoFocus={!orig} placeholder="例：ボタンを押したら キラッと光らせる" onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="ステータス" htmlFor="idea-status">
          <div className="seg wrap" id="idea-status" role="radiogroup" aria-label="アイデアのステータス">
            {IDEA_STATUS.map((x) => (
              <button type="button" key={x.id} role="radio" aria-checked={i.status === x.id} className={i.status === x.id ? 'on' : ''}
                onClick={() => setI((v) => ({ ...v, status: x.id as IdeaStatus, doneAt: x.id === 'done' ? v.doneAt ?? today() : null }))}>
                {x.emoji} {x.label}
              </button>
            ))}
          </div>
        </Field>
        {i.status === 'done' && (
          <Field label="完了日" htmlFor="idea-done">
            <input id="idea-done" type="date" value={i.doneAt ?? ''} onChange={(e) => set('doneAt', e.target.value || today())} />
          </Field>
        )}
        {!common && (
          <>
            <Field label="カテゴリ"><CategoryPick value={i.category} onChange={(v) => set('category', v)} /></Field>
            <RatingsInput v={i} set={(k, v) => set(k, v)} />
            {!more && <button type="button" className="btn ghost" onClick={() => setMore(true)}>＋ 説明・参考URL・画像・タグ</button>}
            {more && (
              <>
                <Field label="説明" htmlFor="idea-detail">
                  <textarea id="idea-detail" rows={4} value={i.detail} placeholder="どう変えたい？ なぜ？" onChange={(e) => set('detail', e.target.value)} />
                </Field>
                <Field label="参考URL" htmlFor="idea-urls"><UrlLines id="idea-urls" value={i.refUrls} onChange={(v) => set('refUrls', v)} /></Field>
                <Field label="参考画像">
                  <ImageStrip ids={i.images} onRemove={(id) => set('images', i.images.filter((x) => x !== id))} />
                  <ImagePicker label="📷 画像を追加" max={1440} multiple onAdd={(ids) => set('images', [...i.images, ...ids])} />
                </Field>
                <Field label="タグ" htmlFor="idea-tags"><TagInput id="idea-tags" value={i.tags} onChange={(v) => set('tags', v)} suggestions={tags} /></Field>
              </>
            )}
          </>
        )}
        {orig && (
          <p className="meta">
            登録 {fmtDate(orig.createdAt)}・更新 {fmtDate(orig.updatedAt)}{orig.fromInbox ? '・📥 受信箱から' : ''}
          </p>
        )}
        {orig && app && (
          <button type="button" className="btn claude" onClick={() => { onClose(); go(`/app/${app.id}/prompt?ids=${orig.id}`); }}>🤖 この案で Claude Code 指示を作る</button>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

// ---- 受信箱メモ（すばやく） ----

function InboxSheet({ onClose }: { onClose: () => void }) {
  const { commit, toast } = useUi();
  const [title, setTitle] = useState('');
  const [memo, setMemo] = useState('');
  const [open, setOpen] = useState(false);
  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (commit(() => rec('inbox', newInbox(title, memo)))) {
      toast('受信箱に入れました 📥');
      onClose();
    }
  };
  return (
    <Sheet title="受信箱にメモ" onClose={onClose} footer={<><button className="btn" onClick={onClose}>やめる</button><button className="btn primary" onClick={() => save()}>入れる</button></>}>
      <form onSubmit={save} className="form">
        <input aria-label="メモのタイトル" className="big-input" value={title} autoFocus placeholder="ひらめいたこと（ひとことで OK）" onChange={(e) => setTitle(e.target.value)} />
        {open ? (
          <textarea aria-label="メモ" rows={3} value={memo} placeholder="補足（なくても OK）" onChange={(e) => setMemo(e.target.value)} />
        ) : (
          <button type="button" className="btn ghost small" onClick={() => setOpen(true)}>＋ 補足メモ</button>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

// ---- 受信箱の 振り分け ----

function TriageSheet({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const { commit, toast, confirm } = useUi();
  const s = useData();
  const item = s.inbox.get(itemId);
  const [mode, setMode] = useState<'idea' | 'app' | 'common' | null>(null);
  const [title, setTitle] = useState(item?.title ?? '');
  const [memo, setMemo] = useState(item?.memo ?? '');
  const [appId, setAppId] = useState('');
  const [appIds, setAppIds] = useState<string[]>([]);
  const [category, setCategory] = useState<IdeaCategory | null>(null);
  if (!item) return <Sheet title="振り分け" onClose={onClose}><p>このメモは もう 振り分け済みです。</p></Sheet>;
  const cur = updateInboxSafe(item, title, memo);
  const changed = title !== item.title || memo !== item.memo;

  // 振り分けずに、直した内容だけを 保存する
  const save = () => {
    if (!cur) return toast('タイトルを入れてください');
    if (commit(() => rec('inbox', updateInbox(item, { title: cur.title, memo: cur.memo })))) {
      toast('メモを保存しました');
      onClose();
    }
  };

  const run = async () => {
    if (!cur) return toast('タイトルを入れてください');
    if (mode === 'idea') {
      if (!appId) return toast('アプリを選んでください');
      if (commit(() => inboxToIdea(cur, appId, { category }))) toast(`「${s.apps.get(appId)?.name}」のアイデアにしました`);
    } else if (mode === 'app') {
      let id = '';
      if (commit(() => { const r = inboxToApp(cur); id = r[0].id; return r; })) {
        toast('新しいアプリの構想にしました 🚀');
        onClose();
        go(`/app/${id}`);
        return;
      }
    } else if (mode === 'common') {
      if (appIds.length < 1) return toast('アプリを1つ以上選んでください');
      if (commit(() => inboxToCommon(s, cur, appIds, { category }))) toast(`${appIds.length}個のアプリの 共通アイデアにしました`);
    }
    onClose();
  };

  const remove = async () => {
    const v = await confirm({ title: 'このメモを削除しますか？', body: <p>「{item.title}」を削除します。</p>, buttons: [{ value: 'del', label: '削除する', danger: true }] });
    if (v !== 'del') return;
    commit(() => deleteInbox(item));
    toast('削除しました');
    onClose();
  };

  const apps = [...s.apps.values()].filter((a) => a.status !== 'archived').sort((x, y) => x.name.localeCompare(y.name, 'ja'));
  return (
    <Sheet
      title="振り分ける"
      onClose={onClose}
      footer={<><button className="btn danger ghost" onClick={() => void remove()}>🗑️ 削除</button><span className="spacer" /><button className="btn" onClick={onClose}>あとで</button><button className={`btn ${mode ? '' : 'primary'}`} disabled={!changed} onClick={save}>保存</button><button className="btn primary" disabled={!mode} onClick={() => void run()}>振り分ける</button></>}
    >
      <div className="form">
        <Field label="タイトル" htmlFor="tri-title"><input id="tri-title" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="メモ（そのまま引き継ぎます）" htmlFor="tri-memo"><textarea id="tri-memo" rows={2} value={memo} onChange={(e) => setMemo(e.target.value)} /></Field>
        <p className="meta">登録 {fmtDate(item.createdAt)}（登録日時も 引き継ぎます）</p>
        <div className="triage-choices" role="radiogroup" aria-label="振り分け先">
          <button type="button" role="radio" aria-checked={mode === 'idea'} className={mode === 'idea' ? 'on' : ''} onClick={() => setMode('idea')}>💡 既存アプリの<br />改修アイデアへ</button>
          <button type="button" role="radio" aria-checked={mode === 'app'} className={mode === 'app' ? 'on' : ''} onClick={() => setMode('app')}>🚀 新規アプリの<br />構想へ</button>
          <button type="button" role="radio" aria-checked={mode === 'common'} className={mode === 'common' ? 'on' : ''} onClick={() => setMode('common')}>🔗 複数アプリの<br />共通アイデアへ</button>
        </div>
        {mode === 'idea' && (
          <>
            <Field label="どのアプリ？" htmlFor="tri-app"><AppSelect id="tri-app" value={appId} onChange={setAppId} /></Field>
            <Field label="カテゴリ（任意）"><CategoryPick value={category} onChange={setCategory} /></Field>
          </>
        )}
        {mode === 'common' && (
          <>
            <Field label="どのアプリ？（複数）">
              <AppChecks apps={apps} value={appIds} onChange={setAppIds} />
            </Field>
            <Field label="カテゴリ（任意）"><CategoryPick value={category} onChange={setCategory} /></Field>
          </>
        )}
      </div>
    </Sheet>
  );
}

function updateInboxSafe(item: Parameters<typeof updateInbox>[0], title: string, memo: string) {
  if (!title.trim()) return null;
  if (title === item.title && memo === item.memo) return item;
  return { ...item, title: title.trim(), memo: memo.trim() };
}

function AppChecks({ apps, value, onChange }: { apps: AppRec[]; value: string[]; onChange: (v: string[]) => void }) {
  if (!apps.length) return <p className="muted">まだアプリがありません。</p>;
  return (
    <div className="app-checks">
      {apps.map((a) => (
        <label key={a.id} className={value.includes(a.id) ? 'on' : ''}>
          <input type="checkbox" checked={value.includes(a.id)} onChange={(e) => onChange(e.target.checked ? [...value, a.id] : value.filter((x) => x !== a.id))} />
          <AppIcon app={a} size={24} /> {a.name}
        </label>
      ))}
    </div>
  );
}

// ---- 共通アイデア ----

function CommonSheet({ spec, onClose }: { spec: Extract<SheetSpec, { type: 'common' }>; onClose: () => void }) {
  const { commit, toast, confirm } = useUi();
  const s = useData();
  const orig = spec.commonId ? s.commons.get(spec.commonId) : undefined;
  const [c, setC] = useState<CommonIdea>(() => orig ?? { ...newCommon('（仮）'), title: '' });
  const set = <K extends keyof CommonIdea>(k: K, v: CommonIdea[K]) => setC((x) => ({ ...x, [k]: v }));
  const linked = orig ? [...s.ideas.values()].filter((i) => i.commonId === orig.id).map((i) => i.appId) : [];
  const [appIds, setAppIds] = useState<string[]>(spec.appIds ?? []);
  const apps = [...s.apps.values()].filter((a) => a.status !== 'archived' && !linked.includes(a.id)).sort((x, y) => x.name.localeCompare(y.name, 'ja'));
  const tags = allTags(s);
  if (spec.commonId && !orig) return <Sheet title="共通アイデア" onClose={onClose}><p>削除されました。</p></Sheet>;

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (!c.title.trim()) return toast('タイトルを入れてください');
    let id = c.id;
    const ok = commit(() => {
      if (orig) {
        const recs = updateCommon(s, orig, { ...c });
        const next = recs[0].data as CommonIdea;
        return [...recs, ...linkCommon(s, next, appIds)];
      }
      const created = newCommon(c.title, fresh(c));
      id = created.id;
      return [rec('common', created), ...linkCommon(s, created, appIds)];
    });
    if (!ok) return;
    toast(orig ? '保存しました（紐づくアプリにも反映）' : '共通アイデアを作りました 🔗');
    onClose();
    if (!orig) go(`/commons/${id}`);
  };

  const remove = async () => {
    if (!orig) return;
    const v = await confirm({
      title: '共通アイデアを削除しますか？',
      body: <p>「{orig.title}」と、紐づく {linked.length} 個のアプリの分を すべて削除します。</p>,
      buttons: [{ value: 'del', label: '削除する', danger: true }],
    });
    if (v !== 'del') return;
    commit(() => deleteCommon(s, orig.id));
    toast('削除しました');
    onClose();
    go('/commons');
  };

  return (
    <Sheet
      title={orig ? '共通アイデアを編集' : '共通アイデアを作る'}
      onClose={onClose}
      footer={<>{orig && <button className="btn danger ghost" onClick={() => void remove()}>削除</button>}<span className="spacer" /><button className="btn" onClick={onClose}>やめる</button><button className="btn primary" onClick={() => save()}>保存</button></>}
    >
      <form onSubmit={save} className="form">
        <Field label="タイトル（必須）" htmlFor="cm-title">
          <input id="cm-title" value={c.title} autoFocus={!orig} placeholder="例：ダークモードに対応する" onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="説明" htmlFor="cm-detail"><textarea id="cm-detail" rows={3} value={c.detail} onChange={(e) => set('detail', e.target.value)} /></Field>
        <Field label="カテゴリ"><CategoryPick value={c.category} onChange={(v) => set('category', v)} /></Field>
        <RatingsInput v={c} set={(k, v) => set(k, v)} />
        <Field label="参考URL" htmlFor="cm-urls"><UrlLines id="cm-urls" value={c.refUrls} onChange={(v) => set('refUrls', v)} /></Field>
        <Field label="タグ" htmlFor="cm-tags"><TagInput id="cm-tags" value={c.tags} onChange={(v) => set('tags', v)} suggestions={tags} /></Field>
        <Field label={orig ? 'アプリを追加で紐づける' : '紐づけるアプリ（複数）'}>
          <AppChecks apps={apps} value={appIds} onChange={setAppIds} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
