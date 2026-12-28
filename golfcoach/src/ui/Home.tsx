import { THEME_LABEL } from '../core/options';
import type { AppData } from '../core/types';
import { fmtDate, type Ctx } from './common';

export function coachStats(d: AppData, coachId: string) {
  const cards = d.cards.filter((c) => c.coachId === coachId && c.status === 'approved');
  const sources = d.sources.filter((s) => s.coachId === coachId).length;
  const themes = [...new Set(cards.map((c) => THEME_LABEL[c.topic]))];
  const coach = d.coaches.find((c) => c.id === coachId)!;
  const updated = [coach.updatedAt, ...cards.map((c) => c.updatedAt)].sort().at(-1)!;
  return { cards: cards.length, sources, themes, updated };
}

export function Home({ data, go, change }: Ctx) {
  const last = [...data.consultations].sort((a, b) => b.at.localeCompare(a.at))[0];
  const focus = data.settings.focus;
  return (
    <main>
      <header className="top"><h1>⛳ マイゴルフコーチ</h1></header>
      {focus && (
        <section className="card focus">
          <h2>今日意識すること</h2>
          <p className="big">{focus.text}</p>
          <p className="muted">{focus.coachName} の資料より・{fmtDate(focus.at)}</p>
          <button type="button" className="btn small" onClick={() => void change((d) => ({ ...d, settings: { ...d.settings, focus: null } }))}>消す</button>
        </section>
      )}
      <h2>コーチを選んで相談する</h2>
      {data.coaches.length === 0 && <p className="muted">コーチがいません。「コーチ管理」で登録してください。</p>}
      {data.coaches.map((c) => {
        const s = coachStats(data, c.id);
        return (
          <button key={c.id} type="button" className="card coach" onClick={() => go({ name: 'ask', coachId: c.id })}>
            <strong>{c.displayName}</strong>
            <span className="muted">資料 {s.sources}件・承認カード {s.cards}件・更新 {fmtDate(s.updated)}</span>
            <span>{s.themes.length ? s.themes.join('・') : '確認済みの資料がまだありません'}</span>
          </button>
        );
      })}
      {last && (
        <section className="card">
          <h2>前回の相談</h2>
          <p>{fmtDate(last.at)}・{last.coachName}・{THEME_LABEL[last.questionnaire.theme]}／{last.questionnaire.club}</p>
          <button type="button" className="btn" onClick={() => go({ name: 'result', consultationId: last.id })}>結果を見る</button>
        </section>
      )}
      <nav className="row">
        <button type="button" className="btn" onClick={() => go({ name: 'history' })}>履歴</button>
        <button type="button" className="btn" onClick={() => go({ name: 'coaches' })}>コーチ管理</button>
        <button type="button" className="btn" onClick={() => go({ name: 'data' })}>バックアップ</button>
      </nav>
    </main>
  );
}
