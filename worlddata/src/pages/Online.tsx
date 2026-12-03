// オンライン対戦（別々の端末で2人対戦）の画面。
// 対戦中の画面（選抜・カード選択・公開演出・結果）は既存の国カードバトルの画面をそのまま使う。
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../app/context';
import { go, href, type Route } from '../app/router';
import { sound } from '../audio/sound';
import { Modal, TopBar } from '../components/Common';
import { isModeAvailable, modeDef, MODES } from '../game/battle/topics';
import type { BattleAction, ModeId, PlayerIndex } from '../game/battle/types';
import { NetworkError, type ConnStatus, type OnlineBackend, type RoomConnection } from '../online/client/backend';
import { getBackend, onlineConfigured } from '../online/client/config';
import { OnlineTransport } from '../online/client/transport';
import {
  ERROR_MESSAGES, GRACE_SECONDS, NAME_MAX, isRoomCode, normalizeName,
  type ClientRequest, type ErrorCode, type OnlineView, type ServerResponse,
} from '../online/protocol';
import { IntroScreen, PlayScreen, ResultScreen, RevealScreen, Scoreboard, SelectScreen } from './Battle';

// ---------------------------------------------------------------- 端末に残す「最後のルーム」

const LAST_KEY = 'world-data-battle:online-last';

interface LastRoom { roomId: string; code: string; at: string }

export function loadLastRoom(): LastRoom | null {
  try {
    const s = localStorage.getItem(LAST_KEY);
    return s ? (JSON.parse(s) as LastRoom) : null;
  } catch {
    return null;
  }
}
function saveLastRoom(v: LastRoom | null) {
  try {
    if (v) localStorage.setItem(LAST_KEY, JSON.stringify(v));
    else localStorage.removeItem(LAST_KEY);
  } catch { /* 保存できなくても続行 */ }
}

/** ルームがもう使えない（参加者でない・存在しない・期限切れ・閉鎖）ことを示すエラー */
const FATAL: ErrorCode[] = ['NOT_MEMBER', 'NOT_FOUND', 'EXPIRED', 'CLOSED'];

function useBackend(): { backend: OnlineBackend | null; error: string } {
  const [backend, setBackend] = useState<OnlineBackend | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!onlineConfigured) return;
    let alive = true;
    getBackend()
      .then(async (b) => {
        await b.ensureUser();
        if (alive) setBackend(b);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);
  return { backend, error };
}

function messageOf(r: ServerResponse): string {
  return r.ok ? '' : r.message || ERROR_MESSAGES[r.error];
}

// ---------------------------------------------------------------- 入口

export function OnlinePage({ route }: { route: Route }) {
  const [, sub, id] = route.path;
  if (!onlineConfigured) return <NotConfigured />;
  switch (sub) {
    case 'create': return <CreateRoom />;
    case 'join': return <JoinRoom key={route.query.toString()} initialCode={route.query.get('code') ?? ''} />;
    case 'room': return id ? <OnlineRoom key={id} roomId={id} /> : <OnlineMenu />;
    case 'help': return <OnlineHelp />;
    default: return <OnlineMenu />;
  }
}

function NotConfigured() {
  return (
    <div className="page">
      <TopBar title="オンライン対戦" />
      <div className="empty">
        <p>オンライン対戦はサーバーの準備中です。</p>
        <p className="small">（管理者向け：docs/online-setup.md の手順で Supabase を設定してからビルドしてください）</p>
        <a className="btn" href={href('/')}>メインメニューへ</a>
      </div>
    </div>
  );
}

function OnlineMenu() {
  const last = loadLastRoom();
  const items = [
    { to: '/online/create', icon: '🏠', title: 'ルームを作る', sub: 'コードを相手に伝えて招待', id: 'create' },
    { to: '/online/join', icon: '🔑', title: 'ルームに参加する', sub: '6桁のルームコードで参加', id: 'join' },
  ];
  return (
    <div className="page online-menu">
      <TopBar title="オンライン対戦" />
      <p className="small center">別々のスマホ・タブレット・PCで、ネット経由で2人対戦できます。会員登録は不要です。</p>
      <nav className="menu" aria-label="オンライン対戦メニュー">
        {items.map((m) => (
          <a key={m.id} href={href(m.to)} className="menu-item m-battle" data-testid={`online-${m.id}`}>
            <span className="menu-icon" aria-hidden="true">{m.icon}</span>
            <span className="menu-title">{m.title}</span>
            <span className="menu-sub">{m.sub}</span>
          </a>
        ))}
        {last ? (
          <a href={href(`/online/room/${last.roomId}`)} className="menu-item m-quiz" data-testid="online-resume">
            <span className="menu-icon" aria-hidden="true">⏯️</span>
            <span className="menu-title">中断した対戦に戻る</span>
            <span className="menu-sub">ルーム {last.code}</span>
          </a>
        ) : (
          <span className="menu-item disabled" aria-disabled="true" data-testid="online-resume">
            <span className="menu-icon" aria-hidden="true">⏯️</span>
            <span className="menu-title">中断した対戦に戻る</span>
            <span className="menu-sub">中断した対戦はありません</span>
          </span>
        )}
        <a href={href('/online/help')} className="menu-item" data-testid="online-help">
          <span className="menu-icon" aria-hidden="true">❓</span>
          <span className="menu-title">遊び方</span>
          <span className="menu-sub">オンライン対戦の流れ</span>
        </a>
        <a href={href('/')} className="menu-item" data-testid="online-back">
          <span className="menu-icon" aria-hidden="true">🏁</span>
          <span className="menu-title">メインメニューに戻る</span>
          <span className="menu-sub">地球データバトルのトップへ</span>
        </a>
      </nav>
    </div>
  );
}

function OnlineHelp() {
  return (
    <div className="page">
      <TopBar title="オンライン対戦の遊び方" back="/online" />
      <section className="panel rules">
        <h2>対戦の流れ</h2>
        <ol>
          <li>1人が「ルームを作る」で名前と対戦モードを決めます。</li>
          <li>表示された<b>6桁のルームコード</b>か<b>招待URL</b>を相手に伝えます。</li>
          <li>相手は「ルームに参加する」でコードを入力するか、招待URLを開いて参加します。</li>
          <li>2人とも「準備OK」を押したら、ルームを作った人が「対戦開始」を押します。</li>
          <li>全7ラウンドのお題を見ながら、配られた10枚から7枚を選びます（2人同時）。</li>
          <li>各ラウンドで出すカードを選びます。2人とも決めたら、同時に公開されます。</li>
          <li>2人とも「次のラウンドへ」を押すと次に進みます。7ラウンドで勝ちの多い方が勝利！</li>
        </ol>
      </section>
      <section className="panel rules">
        <h2>通信が切れたとき</h2>
        <ul>
          <li>電波が切れたり、画面を閉じたりしても、同じ端末・同じブラウザで開き直せば続きから遊べます（メニューの「中断した対戦に戻る」）。</li>
          <li>決定したカードや結果はサーバーに保存されています。</li>
          <li>相手の通信が<b>5分以上</b>戻らないときは、対戦を終了できます（通信切断による中断として記録）。</li>
        </ul>
      </section>
      <section className="panel rules">
        <h2>注意</h2>
        <ul>
          <li>相手のカードは、2人とも決定するまで見えません（通信にも含まれません）。</li>
          <li>使い終わったルームは24時間後に自動で削除されます。</li>
          <li>対戦結果はこの端末のプレイ記録にも保存されます。</li>
        </ul>
      </section>
      <div className="sticky-bar">
        <a className="btn primary big" href={href('/online')}>オンライン対戦メニューへ</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- ルーム作成・参加

function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>あなたの名前</span>
      <input data-testid="online-name" value={value} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function ModePicker({ mode, onChange }: { mode: ModeId; onChange: (m: ModeId) => void }) {
  const { data } = useApp();
  return (
    <div className="choices" role="radiogroup" aria-label="対戦モード">
      {MODES.map((m) => {
        const av = isModeAvailable(data, m.id);
        return (
          <label key={m.id} className={`choice-item ${mode === m.id ? 'on' : ''} ${av.ok ? '' : 'disabled'}`}>
            <input type="radio" name="mode" disabled={!av.ok} checked={mode === m.id} onChange={() => onChange(m.id)} data-testid={`mode-${m.id}`} />
            <b>{m.ja}</b><small>{av.ok ? m.desc : `利用不可：${av.reason}`}</small>
          </label>
        );
      })}
    </div>
  );
}

function useMyName(): [string, (v: string) => void, () => string | null] {
  const { save, update } = useApp();
  const [name, setName] = useState(save.settings.playerNames[0]);
  const commit = () => {
    const n = normalizeName(name);
    if (n) update((d) => ({ ...d, settings: { ...d.settings, playerNames: [n, d.settings.playerNames[1]] } }));
    return n;
  };
  return [name, setName, commit];
}

function CreateRoom() {
  const { backend, error: initErr } = useBackend();
  const [name, setName, commitName] = useMyName();
  const [mode, setMode] = useState<ModeId>('standard');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const create = async () => {
    const n = commitName();
    if (!n) { setError(`名前を1〜${NAME_MAX}文字で入力してください`); return; }
    if (!backend || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await backend.call({ action: 'create', name: n, mode });
      if (!r.ok) { setError(messageOf(r)); return; }
      sound.play('confirm');
      saveLastRoom({ roomId: r.roomId as string, code: r.view?.code ?? '', at: new Date().toISOString() });
      go(`/online/room/${r.roomId}`);
    } catch {
      setError('サーバーに接続できませんでした。通信環境を確認してもう一度お試しください。');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page setup">
      <TopBar title="ルームを作る" back="/online" />
      <section className="panel">
        <h2>プレイヤー</h2>
        <NameField value={name} onChange={setName} />
      </section>
      <section className="panel">
        <h2>対戦モード</h2>
        <ModePicker mode={mode} onChange={setMode} />
      </section>
      {(error || initErr) && <p className="error" role="alert" data-testid="online-error">{error || `接続できませんでした：${initErr}`}</p>}
      <div className="sticky-bar">
        <button type="button" className="btn primary big" disabled={!backend || busy} onClick={create} data-testid="create-room">
          {busy ? '作成中…' : backend ? 'ルームを作る' : '接続中…'}
        </button>
      </div>
    </div>
  );
}

function JoinRoom({ initialCode }: { initialCode: string }) {
  const { backend, error: initErr } = useBackend();
  const fromUrl = isRoomCode(initialCode);
  const [code, setCode] = useState(fromUrl ? initialCode : '');
  const [name, setName, commitName] = useMyName();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const join = async () => {
    const c = code.replace(/\D/g, '');
    if (!isRoomCode(c)) { setError('ルームコードは6桁の数字です'); return; }
    const n = commitName();
    if (!n) { setError(`名前を1〜${NAME_MAX}文字で入力してください`); return; }
    if (!backend || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await backend.call({ action: 'join', code: c, name: n });
      if (!r.ok) { setError(messageOf(r)); return; }
      sound.play('confirm');
      saveLastRoom({ roomId: r.roomId as string, code: c, at: new Date().toISOString() });
      go(`/online/room/${r.roomId}`, true);
    } catch {
      setError('サーバーに接続できませんでした。通信環境を確認してもう一度お試しください。');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page setup">
      <TopBar title="ルームに参加する" back="/online" />
      <section className="panel">
        {fromUrl ? (
          <>
            <h2>招待されたルーム</h2>
            <p className="room-code small-code" data-testid="join-code-fixed">{code}</p>
          </>
        ) : (
          <label className="field">
            <span>ルームコード（6桁）</span>
            <input
              data-testid="join-code"
              value={code}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              className="code-input"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
        )}
        <NameField value={name} onChange={setName} />
      </section>
      {(error || initErr) && <p className="error" role="alert" data-testid="online-error">{error || `接続できませんでした：${initErr}`}</p>}
      <div className="sticky-bar">
        <button type="button" className="btn primary big" disabled={!backend || busy} onClick={join} data-testid="join-room">
          {busy ? '参加中…' : backend ? 'ルームに参加する' : '接続中…'}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- ルーム（ロビー・対戦）

function inviteUrl(code: string): string {
  return `${location.origin}${location.pathname}#/online/join?code=${code}`;
}

function useNow(intervalMs: number, active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, active]);
  return now;
}

function OnlineRoom({ roomId }: { roomId: string }) {
  const { backend, error: initErr } = useBackend();
  const [view, setView] = useState<OnlineView | null>(null);
  const [fatal, setFatal] = useState<string>('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [conn, setConn] = useState<ConnStatus>('connecting');
  const [present, setPresent] = useState<number[] | null>(null);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  const revRef = useRef(0);
  const connRef = useRef<RoomConnection | null>(null);
  const busyRef = useRef(false);

  const apply = useCallback((v: OnlineView | null | undefined) => {
    if (!v || v.rev < revRef.current) return;
    revRef.current = v.rev;
    setView(v);
    saveLastRoom(v.status === 'closed' ? null : { roomId: v.roomId, code: v.code, at: new Date().toISOString() });
  }, []);

  const refresh = useCallback(async () => {
    if (!backend) return;
    try {
      const v = await backend.fetchView(roomId);
      if (v) { apply(v); return; }
      // 表示用データが読めない → 理由をサーバーに確認する
      const r = await backend.call({ action: 'view', roomId });
      if (r.ok) apply(r.view);
      else if (FATAL.includes(r.error)) { setFatal(messageOf(r)); saveLastRoom(null); }
    } catch {
      /* 通信できないときは再接続を待つ */
    }
  }, [backend, roomId, apply]);

  // 初回読み込み
  useEffect(() => { void refresh(); }, [refresh]);

  // Realtime 接続（席が分かってから）
  const seat = view?.me;
  useEffect(() => {
    if (!backend || seat === undefined) return;
    let timer = 0;
    const c = backend.connect(roomId, seat, {
      onChange: (rev) => {
        if (rev !== -1 && rev <= revRef.current) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void refresh(), 60);
      },
      onPresence: setPresent,
      onStatus: setConn,
    });
    connRef.current = c;
    return () => { window.clearTimeout(timer); c.close(); connRef.current = null; };
  }, [backend, roomId, seat, refresh]);

  // 画面が前面に戻った・ネットが戻ったら、再接続して最新の状態を取り直す
  useEffect(() => {
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      connRef.current?.poke();
      void refresh();
    };
    const on = () => { setOffline(false); wake(); };
    const off = () => setOffline(true);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('pageshow', wake);
    return () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('pageshow', wake);
    };
  }, [refresh]);

  // 在席の連絡（サーバー側の切断判定用）と、通知が届かなかったときの保険の取り直し
  const live = view && (view.status === 'lobby' || view.status === 'playing');
  useEffect(() => {
    if (!backend || !live) return;
    const ping = window.setInterval(() => {
      if (document.visibilityState === 'visible') void backend.call({ action: 'ping', roomId }).catch(() => undefined);
    }, 30_000);
    return () => window.clearInterval(ping);
  }, [backend, live, roomId]);
  useEffect(() => {
    if (!backend || !live) return;
    const ms = conn === 'connected' && !offline ? 30_000 : 5_000;
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, ms);
    return () => window.clearInterval(id);
  }, [backend, live, conn, offline, refresh]);

  const act = useCallback(async (req: ClientRequest): Promise<ServerResponse | null> => {
    if (!backend || busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    setNotice('');
    try {
      const r = await backend.call(req);
      if (r.ok) apply(r.view);
      else if (FATAL.includes(r.error)) { setFatal(messageOf(r)); saveLastRoom(null); }
      else if (r.error !== 'TOO_EARLY') { setNotice(messageOf(r)); void refresh(); }
      return r;
    } catch (e) {
      setNotice(e instanceof NetworkError || e instanceof TypeError ? '通信できませんでした。通信状態を確認して、もう一度押してください。' : String(e));
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [backend, apply, refresh]);

  if (initErr) return <RoomMessage title="接続できませんでした" text={initErr} />;
  if (fatal) return <RoomMessage title="ルームに入れません" text={fatal} />;
  if (!view) return <div className="loading"><div className="spinner" /><p>ルームに接続中…</p></div>;
  if (view.status === 'closed') return <RoomMessage title="ルームは閉じられました" text="ルームを作った人が退出したため、このルームは使えなくなりました。" />;

  const opp = (1 - view.me) as PlayerIndex;
  const oppPlayer = view.players.find((p) => p.seat === opp) ?? null;
  const oppOnline = present === null ? true : present.includes(opp);
  const meConnected = conn === 'connected' && !offline;
  const banner = (
    <ConnectionBanner
      meConnected={meConnected}
      offline={offline}
      opponentJoined={!!oppPlayer && !oppPlayer.left}
      opponentOnline={oppOnline}
      playing={view.status === 'playing'}
      onClaim={async () => {
        const r = await act({ action: 'claimAbandon', roomId, matchNo: view.matchNo });
        if (r && !r.ok && r.error === 'TOO_EARLY') setNotice(r.message);
      }}
    />
  );
  const overlay = busy ? <div className="busy-overlay" aria-live="polite" data-testid="sending"><div className="spinner" /><span>送信中…</span></div> : null;
  const noticeEl = notice ? <div className="online-notice" role="alert" data-testid="online-notice" onClick={() => setNotice('')}>{notice}</div> : null;

  let body: ReactNode;
  if (view.status === 'lobby' || !view.battle) body = <Lobby view={view} act={act} oppOnline={oppOnline} />;
  // 再戦で対戦番号が変わったら、画面の状態（お題の確認済みなど）を作り直す
  else body = <OnlineBattle key={`${view.roomId}:${view.matchNo}`} view={view} act={act} />;

  return (
    <div className="online-room" data-testid="online-room" data-status={view.status} data-phase={view.battle?.phase ?? ''}>
      {banner}
      {noticeEl}
      {body}
      {overlay}
    </div>
  );
}

function RoomMessage({ title, text }: { title: string; text: string }) {
  return (
    <div className="page">
      <TopBar title="オンライン対戦" back="/online" />
      <div className="empty" data-testid="room-message">
        <h2>{title}</h2>
        <p>{text}</p>
        <a className="btn primary" href={href('/online')}>オンライン対戦メニューへ</a>
        <a className="btn" href={href('/')}>メインメニューへ</a>
      </div>
    </div>
  );
}

function ConnectionBanner({ meConnected, offline, opponentJoined, opponentOnline, playing, onClaim }: {
  meConnected: boolean; offline: boolean; opponentJoined: boolean; opponentOnline: boolean; playing: boolean; onClaim: () => void;
}) {
  // 相手が見えなくなった時刻（少し待ってから表示する：画面の切り替えなどの一瞬の切断で騒がない）
  const [goneAt, setGoneAt] = useState<number | null>(null);
  const oppGone = meConnected && opponentJoined && !opponentOnline;
  useEffect(() => {
    if (oppGone) setGoneAt((t) => t ?? Date.now());
    else setGoneAt(null);
  }, [oppGone]);
  const now = useNow(1000, goneAt !== null || !meConnected);
  if (!meConnected) {
    return (
      <div className="conn-banner warn" role="status" data-testid="conn-self">
        {offline ? '📡 通信が切断されました。電波が戻ると自動で再接続します…' : '🔄 再接続中…'}
      </div>
    );
  }
  if (goneAt === null || now - goneAt < 4000) return null;
  const left = Math.max(0, GRACE_SECONDS - Math.floor((now - goneAt) / 1000));
  return (
    <div className="conn-banner" role="status" data-testid="conn-opponent">
      <span>⚠️ 対戦相手の通信が切断されました。復帰を待っています{playing && left > 0 ? `（あと ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}）` : ''}</span>
      {playing && left === 0 && <button type="button" className="btn small" onClick={onClaim} data-testid="claim-abandon">対戦を終了する</button>}
    </div>
  );
}

type Act = (req: ClientRequest) => Promise<ServerResponse | null>;

function Lobby({ view, act, oppOnline }: { view: OnlineView; act: Act; oppOnline: boolean }) {
  const [copied, setCopied] = useState('');
  const url = inviteUrl(view.code);
  const me = view.players.find((p) => p.seat === view.me);
  const others = view.players.filter((p) => p.seat !== view.me);
  const bothReady = view.players.length === 2 && view.players.every((p) => p.ready);
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied('コピーできませんでした。長押しで選択してください');
    }
    window.setTimeout(() => setCopied(''), 2500);
  };
  const share = async () => {
    try {
      await navigator.share({ title: '地球データバトル', text: `地球データバトルで対戦しよう！ルームコード：${view.code}`, url });
    } catch { /* キャンセル */ }
  };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const leave = async () => {
    await act({ action: 'leave', roomId: view.roomId });
    saveLastRoom(null);
    go('/online');
  };
  return (
    <div className="page lobby" data-testid="lobby">
      <TopBar title="対戦ルーム" back="/online" />
      <section className="panel center">
        <h2>ルームコード</h2>
        <p className="room-code" data-testid="room-code" aria-label={`ルームコード ${view.code.split('').join(' ')}`}>{view.code}</p>
        <div className="row center wrap">
          <button type="button" className="btn small" onClick={() => copy(view.code, 'ルームコードをコピーしました')} data-testid="copy-code">📋 コードをコピー</button>
          <button type="button" className="btn small" onClick={() => copy(url, '招待URLをコピーしました')} data-testid="copy-url">🔗 招待URLをコピー</button>
          {canShare && <button type="button" className="btn small" onClick={share} data-testid="share">📤 共有</button>}
        </div>
        <input className="invite-url" readOnly value={url} aria-label="招待URL" data-testid="invite-url" onFocus={(e) => e.currentTarget.select()} />
        {copied && <p className="small" role="status">{copied}</p>}
        <p className="small">対戦モード：<b>{modeDef(view.mode).ja}</b>（{modeDef(view.mode).desc}）</p>
      </section>

      <section className="panel">
        <h2>プレイヤー</h2>
        <ul className="lobby-players">
          {me && <li className={`p${me.seat}`}><b>{me.name}</b>（あなた{view.isHost ? '・ルーム作成者' : ''}）<span className={`ready-pill ${me.ready ? 'on' : ''}`} data-testid="my-ready">{me.ready ? '準備OK' : '準備中'}</span></li>}
          {others.length ? others.map((p) => (
            <li key={p.seat} className={`p${p.seat}`} data-testid="opponent-row">
              <b>{p.name}</b>{!view.isHost && '（ルーム作成者）'}
              {!oppOnline && <small className="muted">（接続待ち）</small>}
              <span className={`ready-pill ${p.ready ? 'on' : ''}`} data-testid="opp-ready">{p.ready ? '準備OK' : '準備中'}</span>
            </li>
          )) : <li className="waiting-row" data-testid="waiting-opponent">⏳ 対戦相手の参加待ち…</li>}
        </ul>
        {view.players.length === 2 && !bothReady && <p className="small">2人とも「準備OK」を押すと、ルーム作成者が対戦を始められます。</p>}
        {bothReady && !view.isHost && <p className="small" data-testid="wait-host">ルーム作成者が対戦を始めるのを待っています…</p>}
      </section>

      <div className="row center">
        <button type="button" className="btn small danger" onClick={leave} data-testid="leave-room">ルームを出る</button>
      </div>

      <div className="sticky-bar">
        <button
          type="button"
          className={`btn big ${me?.ready ? '' : 'primary'}`}
          onClick={() => { sound.play('tap'); void act({ action: 'ready', roomId: view.roomId, ready: !me?.ready }); }}
          data-testid="toggle-ready"
        >{me?.ready ? '準備を取り消す' : '準備OK'}</button>
        {view.isHost && (
          <button type="button" className="btn primary big" disabled={!bothReady} onClick={() => { sound.play('confirm'); void act({ action: 'start', roomId: view.roomId }); }} data-testid="start-online">
            対戦開始
          </button>
        )}
      </div>
    </div>
  );
}

function WaitScreen({ icon, title, text, s, testId, children }: { icon: string; title: string; text?: string; s: ReturnType<OnlineTransport['publicState']>; testId: string; children?: ReactNode }) {
  return (
    <div className="handoff online-wait" data-testid={testId}>
      <div className="handoff-icon spin">{icon}</div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {children}
      <Scoreboard s={s} />
    </div>
  );
}

function OnlineBattle({ view, act }: { view: OnlineView; act: Act }) {
  const { data } = useApp();
  const b = view.battle!;
  const me = view.me;
  const roomId = view.roomId;
  const matchNo = view.matchNo;
  const send = useCallback((a: BattleAction) => {
    if (a.type === 'confirmSelection') void act({ action: 'select', roomId, matchNo, cards: a.cards });
    else if (a.type === 'playCard') void act({ action: 'play', roomId, matchNo, round: b.round, card: a.card });
    else if (a.type === 'nextRound') void act({ action: 'ack', roomId, matchNo, round: b.round });
  }, [act, roomId, matchNo, b.round]);
  const transport = useMemo(() => new OnlineTransport(view, send), [view, send]);
  const s = transport.publicState();
  const introKey = `world-data-battle:online-intro:${roomId}:${matchNo}`;
  const [introDone, setIntroDone] = useState(() => sessionStorage.getItem(introKey) === '1');
  const [resignOpen, setResignOpen] = useState(false);
  const back = '/online';
  const oppName = b.playerNames[1 - me];
  const ended = view.status === 'finished';

  const missing = b.topics.filter((t) => !data.statMap.has(t.statId));
  if (missing.length) {
    return <RoomMessage title="データの版が違います" text="この端末の統計データが古いか新しいため、お題を表示できません。ページを再読み込みしてください。" />;
  }

  if (ended) return <OnlineResult view={view} transport={transport} act={act} />;

  const resign = (
    <>
      <button type="button" className="btn small danger resign-btn" onClick={() => setResignOpen(true)} data-testid="resign">降参</button>
      <Modal open={resignOpen} onClose={() => setResignOpen(false)} title="降参しますか？">
        <p>この対戦は {oppName} さんの勝ちになります。</p>
        <div className="row center">
          <button type="button" className="btn danger" data-testid="resign-confirm" onClick={() => { setResignOpen(false); void act({ action: 'resign', roomId, matchNo }); }}>降参する</button>
          <button type="button" className="btn" onClick={() => setResignOpen(false)}>続ける</button>
        </div>
      </Modal>
    </>
  );

  if (b.phase === 'select') {
    if (!b.mySelected) {
      if (!introDone) {
        return <IntroScreen s={s} title={modeDef(view.mode).ja} back={back} onStart={() => { sound.play('confirm'); sessionStorage.setItem(introKey, '1'); setIntroDone(true); }} />;
      }
      return <SelectScreen key={`sel:${matchNo}`} s={s} player={me} transport={transport} back={back} />;
    }
    return (
      <WaitScreen icon="🃏" testId="wait-select" s={s}
        title={b.opponentSelected ? 'まもなくバトル開始！' : `${oppName} さんがカード編成中…`}
        text="あなたの7枚は決定済みです。相手が選び終わるとバトルが始まります。">
        {resign}
      </WaitScreen>
    );
  }
  if (b.phase === 'play') {
    if (!b.myPending) return <PlayScreen key={`play:${matchNo}:${b.round}`} s={s} player={me} transport={transport} back={back} />;
    return (
      <WaitScreen icon="🤔" testId="wait-play" s={s} title={`${oppName} さんがカード選択中…`} text={`あなたは「${data.country(b.myPending).ja}」で勝負します。相手が決めたら同時に公開！`}>
        {resign}
      </WaitScreen>
    );
  }
  if (b.phase === 'reveal') {
    if (!b.myAck) return <RevealScreen key={`rev:${matchNo}:${b.round}`} s={s} me={me} onNext={() => { sound.play('tap'); send({ type: 'nextRound', player: me }); }} />;
    return <WaitScreen icon="👀" testId="wait-ack" s={s} title={`${oppName} さんが結果確認中…`} text="相手が「次へ」を押すと次に進みます。" />;
  }
  return <OnlineResult view={view} transport={transport} act={act} />;
}

function OnlineResult({ view, transport, act }: { view: OnlineView; transport: OnlineTransport; act: Act }) {
  const s = transport.publicState();
  const me = view.me;
  const b = view.battle!;
  const [modeOpen, setModeOpen] = useState(false);
  const [mode, setMode] = useState<ModeId>(view.mode);
  const oppSeat = (1 - me) as PlayerIndex;
  const oppName = b.playerNames[oppSeat];
  const mine = view.players.find((p) => p.seat === me);
  const opp = view.players.find((p) => p.seat === oppSeat);
  const end = view.end ?? { reason: 'complete' as const, loser: null };
  const forcedWinner = end.reason !== 'complete' && end.loser !== null ? ((1 - end.loser) as PlayerIndex) : undefined;
  let note = '';
  if (end.reason === 'resign') note = end.loser === me ? 'あなたが降参しました。' : `${oppName} さんが降参しました。`;
  if (end.reason === 'disconnect') note = end.loser === me ? '通信切断が5分以上続いたため、対戦は中断されました。' : `${oppName} さんの通信が戻らなかったため、対戦を終了しました。`;

  const rematch = (m: ModeId | null) => { sound.play('tap'); void act({ action: 'rematch', roomId: view.roomId, mode: m }); };
  const leave = async () => {
    await act({ action: 'leave', roomId: view.roomId });
    saveLastRoom(null);
    go('/');
  };
  const oppLeft = !!opp?.left;
  const extra = (
    <section className="panel rematch-panel" data-testid="rematch-panel">
      <h2>再戦</h2>
      {oppLeft ? <p data-testid="opp-left">{oppName} さんはルームから退出しました。</p> : (
        <>
          {mine?.rematch && <p data-testid="my-rematch">「{modeDef(mine.rematch).ja}」で再戦を希望しています。{opp?.rematch ? '' : `${oppName} さんの返事を待っています…`}</p>}
          {opp?.rematch && opp.rematch !== mine?.rematch && (
            <div className="rematch-offer" data-testid="opp-rematch">
              <p>{oppName} さんが「<b>{modeDef(opp.rematch).ja}</b>」で再戦を希望しています。</p>
              <button type="button" className="btn primary" onClick={() => rematch(opp.rematch)} data-testid="accept-rematch">この条件で再戦する</button>
            </div>
          )}
          {mine?.rematch && <button type="button" className="btn small" onClick={() => rematch(null)} data-testid="cancel-rematch">再戦の希望を取り消す</button>}
          {!mine?.rematch && !opp?.rematch && <p className="small">2人とも同じ条件で「再戦」を選ぶと、同じルームで新しいカードとお題の対戦が始まります。</p>}
        </>
      )}
    </section>
  );
  const actions = (
    <>
      <button type="button" className="btn primary big" disabled={oppLeft} onClick={() => rematch(view.mode)} data-testid="rematch-same">同じ相手と再戦</button>
      <button type="button" className="btn big" disabled={oppLeft} onClick={() => setModeOpen(true)} data-testid="rematch-mode">モードを変えて再戦</button>
      <button type="button" className="btn big" onClick={leave} data-testid="online-to-menu">メニューへ</button>
      <Modal open={modeOpen} onClose={() => setModeOpen(false)} title="対戦モードを変更して再戦">
        <ModePicker mode={mode} onChange={setMode} />
        <div className="row center">
          <button type="button" className="btn primary" onClick={() => { setModeOpen(false); rematch(mode); }} data-testid="rematch-mode-go">このモードで再戦を申し込む</button>
        </div>
      </Modal>
    </>
  );
  return (
    <ResultScreen
      key={`res:${view.matchNo}`}
      s={s}
      transport={transport}
      online={{ me, key: `${view.roomId}:${view.matchNo}`, end: end.reason, forcedWinner, note, extra, actions, back: '/online' }}
    />
  );
}
