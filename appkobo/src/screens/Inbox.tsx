// 受信箱：すばやく メモして、あとで 振り分ける
import { useRef, useState, type FormEvent } from 'react';
import { newInbox, rec } from '../core/ops';
import { useData, useUi } from '../ui/ctx';
import { Empty, ago, fmtDate } from '../ui/parts';

export function Inbox() {
  const s = useData();
  const { commit, toast, openSheet } = useUi();
  const [title, setTitle] = useState('');
  const [memo, setMemo] = useState('');
  const [memoOpen, setMemoOpen] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const list = [...s.inbox.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (commit(() => rec('inbox', newInbox(title, memo)))) {
      setTitle('');
      setMemo('');
      setMemoOpen(false);
      toast('受信箱に入れました 📥');
      ref.current?.focus();
    }
  };

  return (
    <div className="page">
      <div className="page-head"><h1>📥 受信箱</h1></div>
      <form className="quick" onSubmit={add}>
        <input ref={ref} aria-label="ひらめいたこと" className="big-input" value={title} placeholder="ひらめいたこと（ひとことで OK）" onChange={(e) => setTitle(e.target.value)} />
        {memoOpen && <textarea aria-label="補足メモ" rows={2} value={memo} placeholder="補足（なくても OK）" onChange={(e) => setMemo(e.target.value)} />}
        <div className="row gap">
          {!memoOpen && <button type="button" className="btn ghost small" onClick={() => setMemoOpen(true)}>＋ 補足メモ</button>}
          <span className="spacer" />
          <button type="submit" className="btn primary" disabled={!title.trim()}>入れる</button>
        </div>
      </form>
      <p className="muted small">どのアプリの話か 決まっていなくても OK。あとで「振り分け」ます。</p>
      {!list.length && <Empty emoji="🫧"><p>受信箱は からっぽ。すっきり！</p></Empty>}
      <ul className="inbox-list">
        {list.map((i) => (
          <li key={i.id} className="inbox-row">
            <div className="inbox-main">
              <b>{i.title}</b>
              {i.memo && <p className="pre small">{i.memo}</p>}
              <small className="muted" title={fmtDate(i.createdAt)}>{ago(i.createdAt)}</small>
            </div>
            <button className="btn small primary" onClick={() => openSheet({ type: 'triage', itemId: i.id })}>振り分ける</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
