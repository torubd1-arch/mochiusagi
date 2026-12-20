/** @jsxImportSource react */
// 設定（保護者向け）：音・演出・タイマー表示・レベル選択・バックアップ・削除
import { useRef, useState } from 'react';
import { useApp } from '../app/ctx';
import { sound } from '../audio/sound';
import { emptyData, type Settings as S } from '../store/data';
import { exportJson, importJson } from '../store/storage';
import { localDate } from '../store/progress';

export function Settings() {
  const { data, update, go } = useApp();
  const st = data.settings;
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<S>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const doExport = () => {
    const blob = new Blob([exportJson(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tanidash-backup-${localDate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg('バックアップを書き出しました。');
  };

  const doImport = async (f: File) => {
    try {
      const d = importJson(await f.text());
      if (!window.confirm(`このファイル（記録 ${d.sessions.length}件・遊んだ日 ${d.playDays.length}日）で、今のデータを置きかえますか？`)) return;
      update(() => d);
      setMsg('読みこみました。');
    } catch (e) {
      setMsg(`読みこめませんでした：${(e as Error).message}`);
    }
  };

  return (
    <div className="page settings">
      <header className="page-top">
        <button type="button" className="btn small ghost" onClick={() => go({ name: 'home' })}>◀ もどる</button>
        <h1>設定</h1>
        <button type="button" className="btn small" onClick={() => go({ name: 'parent' })}>記録</button>
      </header>

      <section className="card-box form">
        <h2>音</h2>
        <label className="check"><input type="checkbox" checked={st.mute} onChange={(e) => set({ mute: e.target.checked })} /> 音を消す（ミュート）</label>
        <label className="check"><input type="checkbox" checked={st.voice} onChange={(e) => set({ voice: e.target.checked })} /> まちがえた ときの 解説を 声で 読む（ずんだもん）</label>
        <label>BGM の音量 <input type="range" min={0} max={100} value={Math.round(st.bgm * 100)} onChange={(e) => set({ bgm: Number(e.target.value) / 100 })} /> <span>{Math.round(st.bgm * 100)}</span></label>
        <label>効果音の音量 <input type="range" min={0} max={100} value={Math.round(st.se * 100)} onChange={(e) => set({ se: Number(e.target.value) / 100 })} onPointerUp={() => { sound.unlock(); sound.se('correct'); }} /> <span>{Math.round(st.se * 100)}</span></label>
      </section>

      <section className="card-box form">
        <h2>画面</h2>
        <label className="check"><input type="checkbox" checked={st.reduced} onChange={(e) => set({ reduced: e.target.checked })} /> 演出・動きを減らす</label>
        <label className="check"><input type="checkbox" checked={st.furigana} onChange={(e) => set({ furigana: e.target.checked })} /> 漢字に ふりがなを つける（おうちの人の画面には つけません）</label>
        <label className="check"><input type="checkbox" checked={st.showTimer} onChange={(e) => set({ showTimer: e.target.checked })} /> ゲーム中にタイマーを表示する（記録は表示しなくても取ります）</label>
      </section>

      <section className="card-box form">
        <h2>レベル選択</h2>
        <label className="check"><input type="checkbox" checked={st.freeLevel} onChange={(e) => set({ freeLevel: e.target.checked })} /> すべてのコースを自由に選べるようにする</label>
        <p className="hint">オフのときは、各国の Lv1 から始まり、初回正解9問以上を異なる2日で達成すると次のレベルが開きます。ミックス王国は3つの国の Lv1 をクリアすると開きます。</p>
      </section>

      <section className="card-box form">
        <h2>バックアップ</h2>
        <p className="hint">データはこの端末の中だけに保存されています。機種変更やブラウザのデータ消去の前に書き出してください。</p>
        <div className="row">
          <button type="button" className="btn" onClick={doExport}>JSON に書き出す</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>JSON から読みこむ</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
        </div>
        {msg && <p className="msg" role="status">{msg}</p>}
      </section>

      <section className="card-box form danger">
        <h2>データの削除</h2>
        {confirmDel === 0 && <button type="button" className="btn" onClick={() => setConfirmDel(1)}>すべての記録を削除する…</button>}
        {confirmDel === 1 && (
          <div>
            <p>記録・クリスタル・きせかえ・設定をすべて削除します。元に戻せません。先にバックアップをおすすめします。</p>
            <div className="row">
              <button type="button" className="btn ghost" onClick={() => setConfirmDel(0)}>やめる</button>
              <button type="button" className="btn danger" onClick={() => { update(() => emptyData()); setConfirmDel(0); setMsg('削除しました。'); }}>削除する</button>
            </div>
          </div>
        )}
      </section>
      <p className="hint center">たんいダッシュ！ ・ アカウント・通信・広告・課金はありません。</p>
    </div>
  );
}
