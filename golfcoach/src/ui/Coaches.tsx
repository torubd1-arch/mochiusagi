import { useState, type FormEvent } from 'react';
import { newId, nowIso, saveCoach } from '../core/ops';
import { Field, Page, type Ctx } from './common';
import { coachStats } from './Home';

export function Coaches({ data, go, change }: Ctx) {
  const [name, setName] = useState('');
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const id = newId('coach');
    if (await change((d) => saveCoach(d, { id, displayName: name, officialUrl: '', description: '', createdAt: nowIso(), updatedAt: nowIso() }))) go({ name: 'coach', coachId: id });
  };
  return (
    <Page title="コーチ管理" back={() => go({ name: 'home' })}>
      {data.coaches.map((c) => {
        const s = coachStats(data, c.id);
        return (
          <button key={c.id} type="button" className="card coach" onClick={() => go({ name: 'coach', coachId: c.id })}>
            <strong>{c.displayName}</strong>
            <span className="muted">資料 {s.sources}件・承認カード {s.cards}件</span>
          </button>
        );
      })}
      <form className="card" onSubmit={add}>
        <h2>コーチを追加</h2>
        <Field label="表示名" hint="本人の名前か公式チャンネルを確認して"><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
        <button type="submit" className="btn primary">追加する</button>
      </form>
    </Page>
  );
}
