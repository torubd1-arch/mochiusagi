// 設定：アカウント・同期・接続先・バックアップ／復元・アーカイブ
import { useRef, useState } from 'react';
import { BackupError, makeBackup, parseBackup, planImport, importRecs } from '../core/backup';
import { localDate, nowIso, rec, restoreApp } from '../core/ops';
import { checkPublicKey, clearConfig, normalizeProjectUrl, saveConfig, SUPA, supabaseBuiltIn, supabaseConfigured } from '../data/supabase';
import { useSnap, useUi } from '../ui/ctx';
import { href } from '../ui/router';
import { AppIcon, AppStatusBadge, Empty, ago, download, fmtDate } from '../ui/parts';

export function Settings() {
  const { state: s, sync } = useSnap();
  const { store, account, toast, confirm, commit } = useUi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const exportAll = async () => {
    setBusy(true);
    try {
      const images: Record<string, { mime: string; base64: string }> = {};
      let missing = 0;
      for (const m of s.images.values()) {
        const b = await store.imageBlob(m.id);
        if (!b) {
          missing++;
          continue;
        }
        images[m.id] = { mime: m.mime, base64: await toBase64(b) };
      }
      const file = makeBackup(s, images, nowIso());
      download(`マイアプリ工房_バックアップ_${localDate(nowIso())}.json`, JSON.stringify(file), 'application/json');
      toast(missing ? `保存しました（画像 ${missing} 枚は 取得できず 入っていません）` : '💾 バックアップを保存しました');
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (f: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    let parsed;
    try {
      parsed = parseBackup(await f.text());
    } catch (e) {
      toast(e instanceof BackupError ? e.message : '読みこめませんでした');
      return;
    }
    const plan = planImport(s, parsed);
    if (!plan.added.length && !plan.conflicts.length) {
      toast(`このバックアップの内容は すべて 入っています（${plan.same}件）`);
      return;
    }
    const v = await confirm({
      title: 'バックアップを読みこみますか？',
      body: (
        <div>
          <p className="small muted">作成日時：{parsed.exportedAt ? fmtDate(parsed.exportedAt) + ' ' + new Date(parsed.exportedAt).toLocaleTimeString('ja-JP') : '不明'}</p>
          <ul className="plan-summary">
            <li>🆕 この端末に ないもの：<b>{plan.added.length}</b> 件</li>
            <li>⚠️ 同じデータで 内容が ちがうもの：<b>{plan.conflicts.length}</b> 件</li>
            <li>✔ 同じもの：{plan.same} 件</li>
            {parsed.skipped > 0 && <li>読めなかったもの：{parsed.skipped} 件（無視します）</li>}
          </ul>
          <p className="small">今のデータが 消えることは ありません。「ちがうもの」は 上書きするか 選べます。</p>
        </div>
      ),
      buttons: [
        ...(plan.added.length ? [{ value: 'add', label: `新しいものだけ 追加（${plan.added.length}）` }] : []),
        ...(plan.conflicts.length ? [{ value: 'overwrite', label: `ちがうものも 上書き（${plan.added.length + plan.conflicts.length}）`, danger: true }] : []),
      ],
    });
    if (v !== 'add' && v !== 'overwrite') return;
    const recs = importRecs(plan, v, nowIso());
    for (const r of recs) {
      if (r.kind !== 'image') continue;
      const img = parsed.images[r.id];
      if (img) await store.importImage(r.id, img.mime, fromBase64(img.base64, img.mime));
    }
    commit(() => recs);
    toast(`📥 ${recs.length} 件 読みこみました`);
  };

  const logout = async () => {
    const v = await confirm({
      title: 'ログアウトしますか？',
      body: <p>この端末に 残した データは、次に ログインしたとき すぐ 表示されます。共用の 端末なら「端末から消して ログアウト」を 選んでください（サーバーの データは 消えません）。</p>,
      buttons: [{ value: 'keep', label: 'ログアウト' }, { value: 'wipe', label: '端末から消して ログアウト', danger: true }],
    });
    if (!v) return;
    if (sync.pending && v === 'wipe') {
      const ok = await confirm({ title: 'まだ 送っていない 変更が あります', body: <p>{sync.pending} 件の 変更が サーバーに まだ 届いていません。消すと 失われます。</p>, buttons: [{ value: 'yes', label: 'それでも 消す', danger: true }] });
      if (ok !== 'yes') return;
    }
    await account.signOut(v === 'wipe');
  };

  return (
    <div className="page settings">
      <div className="page-head"><h1>⚙️ 設定</h1></div>

      <section className="block">
        <h2>☁️ 同期</h2>
        {account.id === 'local' ? (
          <p>今は <b>この端末だけ</b> に 保存しています。ほかの端末と 同期するには 下の「接続先」を 設定してください。</p>
        ) : (
          <>
            <p>ログイン中：<b>{account.email}</b></p>
            <p className="small">
              {sync.running ? '🔄 同期中…' : sync.error ? `⚠️ ${sync.error}` : sync.pending ? `⏳ 送信待ち ${sync.pending} 件` : '✅ 同期済み'}
              {sync.lastSyncAt && <span className="muted">（最後の同期：{ago(sync.lastSyncAt)}）</span>}
            </p>
            <div className="row gap wrap">
              <button className="btn" onClick={() => void store.sync()} disabled={sync.running}>今すぐ同期</button>
              <button className="btn" onClick={() => void logout()}>ログアウト</button>
            </div>
          </>
        )}
      </section>

      {!supabaseBuiltIn && <ConnectSettings />}

      <section className="block">
        <h2>💾 バックアップ</h2>
        <p className="small">アプリ・アイデア・受信箱・共通アイデア・画像を まとめて 1つの JSON ファイルにします。</p>
        <div className="row gap wrap">
          <button className="btn primary" onClick={() => void exportAll()} disabled={busy}>{busy ? '作成中…' : '💾 バックアップを保存'}</button>
          <label className="btn file-btn">
            📂 バックアップから復元
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void importFile(e.target.files?.[0])} />
          </label>
        </div>
        <p className="muted small">復元しても 今のデータは 消えません。同じデータが ちがう内容のときは、上書きするか 確認します。</p>
      </section>

      <section className="block">
        <h2>📦 アーカイブ</h2>
        <a className="btn" href={href('/archive')}>アーカイブしたアプリを見る</a>
      </section>

      <section className="block about">
        <h2>このアプリについて</h2>
        <p className="small">マイアプリ工房 v1.0.0 ・ データ {s.apps.size} アプリ / {s.ideas.size} アイデア / 受信箱 {s.inbox.size} 件 / 画像 {s.images.size} 枚</p>
        <p className="small muted">Claude Code の指示文は テンプレートで 作っています。AI の API を 呼び出すことは ありません。</p>
      </section>
    </div>
  );
}

function ConnectSettings() {
  const { toast, confirm } = useUi();
  const [url, setUrl] = useState(SUPA.url);
  const [key, setKey] = useState(SUPA.key);
  const keyErr = key ? checkPublicKey(key) : null;
  const save = async () => {
    const err = saveConfig(url, key);
    if (err) return toast(err);
    const n = normalizeProjectUrl(url);
    const fixed = 'url' in n && n.url !== url.trim().replace(/\/+$/, '') ? n.url : null;
    if (fixed) setUrl(fixed);
    toast(fixed ? `Project URL を ${fixed} に 直して 保存しました。読みこみなおします` : '保存しました。読みこみなおします');
    setTimeout(() => location.reload(), fixed ? 1600 : 600);
  };
  const clear = async () => {
    const v = await confirm({ title: '接続先を消しますか？', body: <p>「この端末だけ」の保存に 戻ります（サーバーの データは 消えません）。</p>, buttons: [{ value: 'ok', label: '消す', danger: true }] });
    if (v !== 'ok') return;
    clearConfig();
    location.reload();
  };
  return (
    <section className="block">
      <h2>🔌 接続先（Supabase）</h2>
      <p className="small">README の手順で 作った Supabase の Project URL と <b>publishable key</b> を入れます。秘密鍵（service_role / sb_secret_）は 入れないでください。</p>
      <div className="form">
        <label className="field"><span>Project URL</span><input value={url} placeholder="https://xxxx.supabase.co" onChange={(e) => setUrl(e.target.value)} inputMode="url" /></label>
        <label className="field"><span>Publishable key</span><input value={key} placeholder="sb_publishable_…" onChange={(e) => setKey(e.target.value)} autoComplete="off" /></label>
        {keyErr && <p className="error small">{keyErr}</p>}
        <div className="row gap">
          <button className="btn primary" onClick={() => void save()}>保存して つなぐ</button>
          {supabaseConfigured && <button className="btn danger ghost" onClick={() => void clear()}>接続先を消す</button>}
        </div>
      </div>
    </section>
  );
}

export function Archive() {
  const { state: s } = useSnap();
  const { commit, toast } = useUi();
  const list = [...s.apps.values()].filter((a) => a.status === 'archived').sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return (
    <div className="page">
      <div className="page-head"><h1>📦 アーカイブ</h1></div>
      {!list.length && <Empty emoji="📦"><p>アーカイブした アプリは ありません。</p></Empty>}
      <ul className="plan-list">
        {list.map((a) => (
          <li key={a.id}>
            <div className="plan-row">
              <a href={href(`/app/${a.id}`)} className="row gap grow"><AppIcon app={a} size={40} /><b>{a.name}</b></a>
              <AppStatusBadge s={a.status} />
              <button className="btn small" onClick={() => commit(() => rec('app', restoreApp(a))) && toast(`「${a.name}」を戻しました`)}>戻す</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function toBase64(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
function fromBase64(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
  return new Blob([u], { type: mime });
}
