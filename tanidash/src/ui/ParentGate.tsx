/** @jsxImportSource react */
// おうちの方向けの画面に入る前の かんたんな確認（子どもが うっかり 設定を変えないように）
import { useMemo, useState } from 'react';

export function ParentGate({ onPass, onCancel }: { onPass: () => void; onCancel: () => void }) {
  const [a, b] = useMemo(() => [12 + Math.floor(Math.random() * 7), 3 + Math.floor(Math.random() * 6)], []);
  const [v, setV] = useState('');
  const [err, setErr] = useState(false);
  return (
    <div className="overlay" role="dialog" aria-label="おうちの方の かくにん">
      <form
        className="pause-box"
        onSubmit={(e) => {
          e.preventDefault();
          if (Number(v) === a * b) onPass();
          else setErr(true);
        }}
      >
        <h3>おうちの方へ</h3>
        <p>つづけるには、つぎの 計算の答えを 入力してください。</p>
        <label className="gate-q">
          {a} × {b} ＝{' '}
          <input inputMode="numeric" pattern="[0-9]*" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} aria-label="答え" autoFocus />
        </label>
        {err && <p className="err">ちがいます。</p>}
        <div className="row">
          <button type="button" className="btn ghost" onClick={onCancel}>もどる</button>
          <button type="submit" className="btn primary">ひらく</button>
        </div>
      </form>
    </div>
  );
}
