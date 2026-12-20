// マイアプリ工房：ログイン → データの準備 → 画面（PC はサイドバー、スマホは下のナビ）
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { openLocal } from './data/local';
import { Store } from './data/store';
import { clearConfig, currentSession, onAuthChange, signIn, signOut, signUp, supa, SupabaseRemote, supabaseBuiltIn, supabaseConfigured } from './data/supabase';
import { UiProvider, useSnap, useUi, type Account } from './ui/ctx';
import { href, useRoute } from './ui/router';
import { Home } from './screens/Home';
import { AppDetail } from './screens/AppDetail';
import { Commons, CommonDetail, Ideas } from './screens/Ideas';
import { Inbox } from './screens/Inbox';
import { Prompt } from './screens/Prompt';
import { Stats } from './screens/Stats';
import { Archive, Settings } from './screens/Settings';
import { SheetHost } from './screens/Sheets';

export function App() {
  if (!supabaseConfigured) return <Workspace key="local" accountId="local" email={null} />;
  return <AuthGate />;
}

function AuthGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    currentSession().then((s) => live && setSession(s), () => live && setSession(null));
    const off = onAuthChange((s) => setSession((cur) => (cur?.user.id === s?.user.id && s ? cur : s)));
    return () => {
      live = false;
      off();
    };
  }, []);
  if (session === undefined) return <Splash />;
  if (!session) return <Login />;
  return <Workspace key={session.user.id} accountId={session.user.id} email={session.user.email ?? null} />;
}

function Splash() {
  return <div className="splash"><span className="splash-logo">🛠️</span><p>工房を ひらいています…</p></div>;
}

function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      if (mode === 'in') await signIn(email, pw);
      else if (!(await signUp(email, pw))) setMsg('確認メールを送りました。メールのリンクを開いてから ログインしてください。');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo" aria-hidden="true">🛠️</div>
        <h1>マイアプリ工房</h1>
        <p className="muted">自分専用の アプリ工房へ ようこそ</p>
        <label className="field"><span>メールアドレス</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field"><span>パスワード</span><input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} /></label>
        {err && <p className="error" role="alert">{err}</p>}
        {msg && <p className="note">{msg}</p>}
        <button className="btn primary wide" disabled={busy}>{busy ? '…' : mode === 'in' ? 'ログイン' : 'アカウントを作る'}</button>
        <button type="button" className="link small" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'はじめて使う（自分のアカウントを作る）' : 'ログインに戻る'}
        </button>
        {!supabaseBuiltIn && (
          <button type="button" className="link small muted" onClick={() => { clearConfig(); location.reload(); }}>接続先を消して「この端末だけ」で使う</button>
        )}
      </form>
    </div>
  );
}

function Workspace({ accountId, email }: { accountId: string; email: string | null }) {
  const store = useMemo(() => {
    const remote = accountId === 'local' ? null : new SupabaseRemote(supa(), accountId);
    return new Store(openLocal(accountId), remote);
  }, [accountId]);
  const account = useMemo<Account>(
    () => ({
      id: accountId,
      email,
      signOut: async (wipe) => {
        if (!wipe) await store.sync().catch(() => undefined);
        if (wipe) await store.wipe();
        await signOut();
      },
    }),
    [accountId, email, store],
  );

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    void store.init().then(() => store.sync());
    if (accountId === 'local') return;
    const kick = () => document.visibilityState === 'visible' && void store.sync();
    window.addEventListener('focus', kick);
    window.addEventListener('online', kick);
    document.addEventListener('visibilitychange', kick);
    timer = setInterval(kick, 60_000);
    return () => {
      window.removeEventListener('focus', kick);
      window.removeEventListener('online', kick);
      document.removeEventListener('visibilitychange', kick);
      if (timer) clearInterval(timer);
    };
  }, [store, accountId]);

  return (
    <UiProvider store={store} account={account}>
      <Shell />
    </UiProvider>
  );
}

const NAV = [
  { path: '/', match: (p: string[]) => !p.length || p[0] === 'app', emoji: '🏠', label: 'ホーム' },
  { path: '/ideas', match: (p: string[]) => p[0] === 'ideas' || p[0] === 'commons', emoji: '💡', label: 'アイデア一覧' },
  { path: '/inbox', match: (p: string[]) => p[0] === 'inbox', emoji: '📥', label: '受信箱' },
  { path: '/stats', match: (p: string[]) => p[0] === 'stats', emoji: '🏆', label: '開発実績' },
];

function Shell() {
  const { ready, state, sync } = useSnap();
  const { openSheet, sheet } = useUi();
  const route = useRoute();
  const p = route.parts;
  const currentAppId = p[0] === 'app' && p[1] ? p[1] : null;

  // 「n」で すばやく 受信箱メモ（入力中は 反応しない）
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (sheet || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
      if (e.key === 'n') {
        e.preventDefault();
        openSheet({ type: 'inbox' });
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [openSheet, sheet]);

  let page;
  if (!ready) page = <Splash />;
  else if (p[0] === 'app' && p[1] && p[2] === 'prompt') page = <Prompt key={p[1]} appId={p[1]} query={route.query} />;
  else if (p[0] === 'app' && p[1]) page = <AppDetail key={p[1]} id={p[1]} />;
  else if (p[0] === 'ideas') page = <Ideas query={route.query} />;
  else if (p[0] === 'commons' && p[1]) page = <CommonDetail id={p[1]} />;
  else if (p[0] === 'commons') page = <Commons />;
  else if (p[0] === 'inbox') page = <Inbox />;
  else if (p[0] === 'stats') page = <Stats />;
  else if (p[0] === 'settings') page = <Settings />;
  else if (p[0] === 'archive') page = <Archive />;
  else page = <Home />;

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="メニュー">
        <a className="brand" href={href('/')}><span aria-hidden="true">🛠️</span> マイアプリ工房</a>
        <nav>
          {NAV.map((n) => (
            <a key={n.path} href={href(n.path)} className={n.match(p) ? 'nav-item on' : 'nav-item'} aria-current={n.match(p) ? 'page' : undefined}>
              <span aria-hidden="true">{n.emoji}</span> {n.label}
              {n.path === '/inbox' && state.inbox.size > 0 && <span className="nav-badge">{state.inbox.size}</span>}
            </a>
          ))}
          <a href={href('/commons')} className={p[0] === 'commons' ? 'nav-item sub on' : 'nav-item sub'}>🔗 共通アイデア</a>
          <a href={href('/archive')} className={p[0] === 'archive' ? 'nav-item sub on' : 'nav-item sub'}>📦 アーカイブ</a>
          <a href={href('/settings')} className={p[0] === 'settings' ? 'nav-item sub on' : 'nav-item sub'}>⚙️ 設定</a>
        </nav>
        <button className="btn primary wide" onClick={() => openSheet({ type: 'add' })}>＋ 追加</button>
        <SyncDot />
      </aside>

      <header className="topbar">
        <a className="brand" href={href('/')}><span aria-hidden="true">🛠️</span> マイアプリ工房</a>
        <SyncDot />
        <a className="icon-btn" href={href('/settings')} aria-label="設定">⚙️</a>
      </header>

      <main className="main">
        {sync.enabled && sync.error && <div className="banner warn" role="status">⚠️ {sync.error}</div>}
        <MoveLocalData />
        {page}
      </main>

      <button className="fab" aria-label="追加メニュー" onClick={() => openSheet({ type: 'add' })}>＋</button>

      <nav className="bottom-nav" aria-label="メインメニュー">
        {NAV.map((n) => (
          <a key={n.path} href={href(n.path)} className={n.match(p) ? 'on' : ''} aria-current={n.match(p) ? 'page' : undefined}>
            <span className="bn-emoji" aria-hidden="true">{n.emoji}</span>
            <span className="bn-label">{n.label}</span>
            {n.path === '/inbox' && state.inbox.size > 0 && <span className="nav-badge">{state.inbox.size}</span>}
          </a>
        ))}
      </nav>

      <SheetHost currentAppId={currentAppId} />
    </div>
  );
}

function SyncDot() {
  const { sync } = useSnap();
  const { account } = useUi();
  if (account.id === 'local') return <a className="sync-dot local" href={href('/settings')} title="この端末だけに保存中">📱 この端末だけ</a>;
  const st = sync.running ? ['run', '同期中'] : sync.error ? ['err', '同期エラー'] : sync.pending ? ['wait', `送信待ち ${sync.pending}`] : ['ok', '同期済み'];
  return <a className={`sync-dot ${st[0]}`} href={href('/settings')} aria-label={`同期：${st[1]}`}><i />{st[1]}</a>;
}

/** 「この端末だけ」で 使っていた データを、ログインした アカウントへ 移す */
function MoveLocalData() {
  const { store, account, toast, confirm } = useUi();
  const [count, setCount] = useState(0);
  const [old] = useState(() => (account.id === 'local' ? null : new Store(openLocal('local'), null)));
  useEffect(() => {
    if (!old) return;
    void old.init().then(() => {
      const s = old.state;
      setCount(s.apps.size + s.ideas.size + s.inbox.size + s.commons.size);
    });
  }, [old]);
  if (!old || !count) return null;
  const move = async () => {
    const v = await confirm({ title: 'この端末の データを 移しますか？', body: <p>ログイン前に「この端末だけ」で 登録した {count} 件を、このアカウントに 追加します。</p>, buttons: [{ value: 'ok', label: '移す' }] });
    if (v !== 'ok') return;
    const { recs, blobs } = await old.exportLocal();
    for (const b of blobs) await store.importImage(b.id, b.mime, b.blob);
    await store.commit(recs);
    await old.wipe();
    setCount(0);
    toast(`${recs.length} 件 移しました`);
  };
  return (
    <div className="banner" role="status">
      📱 ログイン前に この端末だけで 登録した データが {count} 件 あります。
      <button className="btn small primary" onClick={() => void move()}>アカウントへ移す</button>
    </div>
  );
}
