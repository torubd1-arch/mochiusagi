// せってい（村の名前・バックアップ・サンプル・ようりょう）
import { useEffect, useRef, useState } from 'react';
import { useVillage, friendlyError } from '../store';
import { Confirm, TopBar } from '../parts/common';
import { backupFileName, BackupError, type ParsedBackup } from '../../data/backup';
import { formatBytes, storageInfo, type StorageInfo } from '../../data/media';
import { saveFile } from '../mapImage';

export function SettingsScreen() {
  const v = useVillage();
  const { settings, plushies, relations, memories, voices, toast } = v;
  const [name, setName] = useState(settings.villageName);
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedBackup | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasSample = plushies.some((p) => p.isSample);

  useEffect(() => {
    void storageInfo().then(setInfo);
  }, [plushies.length]);
  useEffect(() => setName(settings.villageName), [settings.villageName]);

  const saveName = async () => {
    const n = name.trim() || 'ぬいぐるみ村';
    await v.patchSettings({ villageName: n });
    setName(n);
    toast('村の 名前を かえたよ');
  };

  const doBackup = async () => {
    setBusy('backup');
    try {
      const bytes = await v.exportBackup();
      const blob = new Blob([bytes as BlobPart], { type: 'application/zip' });
      const r = await saveFile(blob, backupFileName());
      if (r !== 'cancelled') {
        await v.markBackedUp();
        toast(`バックアップを 作ったよ（${formatBytes(blob.size)}）`);
      }
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const pickRestore = async (f: File | undefined) => {
    if (!f) return;
    setBusy('read');
    try {
      const p = await v.readBackup(new Uint8Array(await f.arrayBuffer()));
      setParsed(p);
    } catch (e) {
      toast(e instanceof BackupError ? e.message : 'ファイルを 読めませんでした', 'error');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doRestore = async () => {
    const p = parsed!;
    setParsed(null);
    setBusy('restore');
    try {
      await v.restoreBackup(p);
      toast('バックアップから もどしたよ');
      for (const n of p.notes) toast(n);
    } catch (e) {
      toast('もどせませんでした。いまの データは そのまま のこっています。' + friendlyError(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const used = info ? info.usage / Math.max(1, info.quota) : 0;

  return (
    <div className="screen settings">
      <TopBar title="せってい" parent="" />

      <section className="felt butter panel">
        <h2>村の 名前</h2>
        <div className="addrow">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} aria-label="村の 名前" data-testid="village-name-input" />
          <button className="btn small primary" onClick={saveName} disabled={name.trim() === settings.villageName}>かえる</button>
        </div>
      </section>

      <section className="felt mint panel">
        <h2>バックアップ（思い出を まもる）</h2>
        <p>しゃしん・こえ・プロフィール・かんけい・思い出・おへや・ようふく・カルテ・おはなし・新聞を ぜんぶ 1つの ファイルに まとめます。iPhone では「ファイルに保存」で しまっておけます。</p>
        <p className="muted">さいごの バックアップ：{settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString('ja-JP') : 'まだ していない'}{settings.dirtySinceBackup && settings.lastBackupAt ? '（そのあと かわったところ あり）' : ''}</p>
        <div className="btnrow wrap">
          <button className="btn primary" onClick={doBackup} disabled={!!busy || plushies.length === 0} data-testid="backup-btn">
            {busy === 'backup' ? '作っています…' : 'バックアップを 作る'}
          </button>
          <label className="btn">
            {busy === 'read' || busy === 'restore' ? '読んでいます…' : 'バックアップから もどす'}
            <input ref={fileRef} type="file" accept=".zip,application/zip" hidden onChange={(e) => pickRestore(e.target.files?.[0])} data-testid="restore-input" />
          </label>
        </div>
        <p className="muted small">ブラウザの データを けしたり、スマホを かえたりすると、村も きえてしまいます。ときどき バックアップを とってね。</p>
      </section>

      <section className="felt sky panel">
        <h2>ほぞんの ようりょう</h2>
        {info ? (
          <>
            <div className="meter" role="meter" aria-valuenow={Math.round(used * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="つかっている ようりょう">
              <span style={{ width: `${Math.min(100, Math.max(2, used * 100))}%` }} className={used > 0.8 ? 'high' : ''} />
            </div>
            <p className="muted">{formatBytes(info.usage)} つかっています（のこり およそ {formatBytes(Math.max(0, info.quota - info.usage))}）</p>
            {used > 0.8 && <p className="warn">ようりょうが 少なく なっています。バックアップを とって、いらない しゃしんを へらしてね。</p>}
            <p className="muted small">{info.persisted ? '✔ このブラウザは データを かってに けさない せっていです' : 'ホームがめんに ついかすると、データが きえにくく なります'}</p>
          </>
        ) : (
          <p className="muted">このブラウザでは ようりょうが 分かりません</p>
        )}
        <p className="muted small">村人 {plushies.length}にん・かんけい {relations.length}こ・思い出 {memories.length}こ・こえ {voices.length}こ</p>
      </section>

      <section className="felt butter panel">
        <h2>おと</h2>
        <label className="switch">
          <input type="checkbox" checked={settings.sound} onChange={(e) => void v.patchSettings({ sound: e.target.checked })} data-testid="sound-toggle" />
          <span>こうかおん（ルーレット・クイズ・おいわい）</span>
        </label>
        <p className="muted small">ボタンを おしたときだけ 鳴ります。BGM は これから 作るよ。</p>
      </section>

      <section className="felt lilac panel">
        <h2>おためしの サンプル</h2>
        <p>くまきち・ぱんちゃん など、10にんの サンプルの ぬいぐるみと 思い出・ようふく・カルテを 村に よびます。あなたの ぬいぐるみとは べつに あつかい、あとで まとめて けせます。</p>
        <div className="btnrow wrap">
          <button
            className="btn"
            disabled={hasSample || !!busy}
            data-testid="load-sample"
            onClick={async () => {
              try {
                const n = await v.loadSample();
                toast(n ? `サンプルの ${n}にんが 来たよ` : 'サンプルは もう いるよ');
              } catch (e) {
                toast(friendlyError(e), 'error');
              }
            }}
          >
            サンプルを よぶ
          </button>
          <button className="btn danger ghost" disabled={!hasSample} onClick={() => setConfirmClear(true)} data-testid="clear-sample">
            サンプルを けす
          </button>
        </div>
      </section>

      <section className="felt pink panel">
        <h2>ホームがめんに ついか</h2>
        <p className="small">iPhone：Safari の 下の「共有」ボタン →「ホーム画面に追加」</p>
        <p className="small">Android：Chrome の メニュー →「ホーム画面に追加」</p>
        <p className="muted small">データは この たんまつの 中だけに ほぞんされ、ほかへ おくられることは ありません。</p>
      </section>
      <p className="center muted small">ぬいぐるみ村 ver.{__APP_VERSION__}</p>

      <Confirm open={!!parsed} title="バックアップから もどしますか？" okText="もどす" danger onCancel={() => setParsed(null)} onOk={doRestore}>
        {parsed && (
          <>
            <p>
              {new Date(parsed.manifest.createdAt).toLocaleString('ja-JP')} の バックアップ<br />
              村人 {parsed.manifest.counts.plushies}にん・かんけい {parsed.manifest.counts.relations}こ・思い出 {parsed.manifest.counts.memories ?? 0}こ・ようふく {parsed.manifest.counts.clothes ?? 0}こ・カルテ {parsed.manifest.counts.careLogs ?? 0}こ・おはなし {parsed.manifest.counts.stories ?? 0}さつ・しゃしんと こえ {parsed.manifest.counts.media}こ
            </p>
            <p className="warn">いまの 村（村人 {plushies.length}にん）は、この バックアップの 中みに 入れかわります。</p>
            {parsed.notes.map((n) => (
              <p key={n} className="muted">{n}</p>
            ))}
          </>
        )}
      </Confirm>
      <Confirm
        open={confirmClear}
        title="サンプルを けしますか？"
        okText="けす"
        danger
        onCancel={() => setConfirmClear(false)}
        onOk={async () => {
          setConfirmClear(false);
          const n = await v.clearSample();
          toast(`サンプルの ${n}にんが かえったよ`);
        }}
      >
        <p>サンプルの ぬいぐるみと、その子たちとの かんけい・サンプルの 思い出・ようふく・カルテ、サンプルの 子が 出てくる おはなしと 新聞が きえます。あなたが とうろくした ぬいぐるみは のこります。</p>
      </Confirm>
    </div>
  );
}
