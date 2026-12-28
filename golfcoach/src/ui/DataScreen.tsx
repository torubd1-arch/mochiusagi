import { addLibrary } from '../core/library';
import { emptyData, importJson } from '../core/ops';
import { Page, type Ctx } from './common';

export function DataScreen({ data, go, change, toast }: Ctx) {
  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `golfcoach-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Page title="バックアップ" back={() => go({ name: 'home' })}>
      <section className="card">
        <p>データはこの端末のブラウザ（IndexedDB）にだけ保存します。外部には送りません。ブラウザのデータを消すと一緒に消えるので、ときどき書き出してください。</p>
        <p className="muted">コーチ {data.coaches.length}・資料 {data.sources.length}・カード {data.cards.length}・相談 {data.consultations.length}</p>
        <button type="button" className="btn primary" onClick={exportJson}>JSON を書き出す</button>
      </section>
      <section className="card">
        <h2>取り込む</h2>
        <p className="muted">今のデータは残ります。同じものは、ファイルの内容で上書きします。</p>
        <input type="file" accept="application/json,.json" aria-label="バックアップのファイル" onChange={(e) => {
          const input = e.target;
          const f = input.files?.[0];
          if (!f || !window.confirm('このファイルを取り込みますか？')) return;
          void f.text().then((t) => change((d) => importJson(d, t))).then((ok) => { input.value = ''; if (ok) toast('取り込みました'); });
        }} />
      </section>
      <section className="card">
        <h2>標準の資料</h2>
        <p className="muted">最初から入っている3人のコーチの資料のうち、消したものを戻します。直したカードはそのまま残ります。</p>
        <button type="button" className="btn" onClick={() => void change((d) => addLibrary(d, true)).then((ok) => ok && toast('標準の資料を戻しました'))}>標準の資料を戻す</button>
      </section>
      <section className="card">
        <h2>全部消す</h2>
        <button type="button" className="btn danger" onClick={() => window.confirm('コーチ・資料・カード・履歴をすべて削除します。元に戻せません。よろしいですか？') && void change(() => emptyData()).then((ok) => ok && toast('削除しました'))}>すべてのデータを削除</button>
      </section>
    </Page>
  );
}
