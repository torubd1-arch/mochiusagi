import { saveConsultation } from '../core/ops';
import { fmtDate, Page, type Ctx } from './common';

export function Result({ data, go, change, toast, id }: Ctx & { id: string }) {
  const t = data.consultations.find((x) => x.id === id);
  if (!t) return <Page title="結果" back={() => go({ name: 'home' })}><p>記録が見つかりません。</p></Page>;
  const a = t.advice;
  /** 根拠の番号（下の資料の一覧と対応） */
  const refs = (ids: string[]) => <sup>{ids.map((x) => `[${a.sources.findIndex((s) => s.cardId === x) + 1}]`).join('')}</sup>;
  const keep = () => {
    const p = a.priorityAction;
    if (p) void change((d) => ({ ...d, settings: { ...d.settings, focus: { text: p.text, coachName: t.coachName, at: t.at } } })).then((ok) => ok && toast('ホームに残しました'));
  };
  const exists = data.coaches.some((c) => c.id === t.coachId);

  return (
    <Page title="アドバイス" back={() => go({ name: 'home' })}>
      <p className="coach-bar">コーチ：<b>{t.coachName}</b>・{fmtDate(t.at)}</p>
      {a.evidenceCoverage === '不足' ? (
        <section className="card priority">
          <h2>このコーチの確認済み資料が不足しています</h2>
          <p>この相談に合う指導カードがないので、アドバイスは出しません。資料を登録して承認するか、下の質問に答えて相談し直してください。</p>
          {exists && <button type="button" className="btn" onClick={() => go({ name: 'coach', coachId: t.coachId })}>資料を登録する</button>}
        </section>
      ) : (
        <>
          <section className="card priority">
            <h2>いちばん大事な1つ</h2>
            {a.priorityAction ? <p className="big">{a.priorityAction.text}{refs(a.priorityAction.sourceIds)}</p> : <p>資料に、具体的な改善方法の記載がありません。</p>}
            {a.priorityAction && <button type="button" className="btn small" onClick={keep}>今日意識することにする</button>}
          </section>
          <section className="card">
            <h2>考えられる理由（仮説）</h2>
            {a.hypotheses.length ? <ul>{a.hypotheses.map((h) => <li key={h.sourceIds[0]}>{h.text}{refs(h.sourceIds)}</li>)}</ul> : <p>資料に記載がありません。</p>}
          </section>
          <section className="card">
            <h2>練習方法</h2>
            {a.drill ? (
              <dl>
                <dt>やり方</dt><dd>{a.drill.method}{refs(a.drill.sourceIds)}</dd>
                <dt>回数・時間</dt><dd>{a.drill.reps}</dd>
                <dt>成功の目安</dt><dd>{a.drill.success}</dd>
              </dl>
            ) : <p>{t.questionnaire.pain ? '痛みがあるので、練習は勧めません。' : '資料に記載がありません。'}</p>}
          </section>
          {a.otherConditions.length > 0 && (
            <section className="card"><h2>条件によって変わる指導</h2><ul>{a.otherConditions.map((o) => <li key={o.sourceIds[0]}>{o.text}{refs(o.sourceIds)}</li>)}</ul></section>
          )}
        </>
      )}
      {a.cautions.length > 0 && <section className="card warnbox"><h2>注意</h2><ul>{a.cautions.map((c) => <li key={c}>{c}</li>)}</ul></section>}
      {a.sources.length > 0 && (
        <section className="card">
          <h2>根拠となる資料</h2>
          <p className="muted">下の文は資料をもとにした要約で、本人の発言そのままではありません。標準の資料は AI が公開記事を読んで要約したものです。くわしくは元の記事で確かめてください。</p>
          <ol>
            {a.sources.map((s) => (
              <li key={s.cardId}>
                <p>{s.summary}</p>
                <p className="muted">{s.type}：{s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener">{s.title}</a> : s.title}{s.where && `（${s.where}）`}・確認日 {s.checkedAt || '—'}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="card">
        <h2>入力した内容（自己申告）</h2>
        <ul>{a.observations.map((o) => <li key={o}>{o}</li>)}</ul>
      </section>
      {(a.followupQuestions.length > 0 || exists) && (
        <section className="card">
          <h2>次に確認すること</h2>
          <ul>{a.followupQuestions.map((x) => <li key={x}>{x}</li>)}</ul>
          {exists && <button type="button" className="btn" onClick={() => go({ name: 'ask', coachId: t.coachId, prefill: t.questionnaire })}>答えを足して相談し直す</button>}
        </section>
      )}
      <section className="card">
        <h2>練習の記録</h2>
        <label className="check"><input type="checkbox" checked={t.practiced} onChange={(e) => void change((d) => saveConsultation(d, { ...t, practiced: e.target.checked }))} />実践した</label>
        <div className="row">
          {([['better', '改善した'], ['same', '変わらない'], ['worse', '悪化した']] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={t.result === v} className={`btn ${t.result === v ? 'primary' : ''}`} onClick={() => void change((d) => saveConsultation(d, { ...t, result: t.result === v ? '' : v }))}>{label}</button>
          ))}
        </div>
        <textarea aria-label="メモ" rows={3} placeholder="自由メモ" defaultValue={t.memo} maxLength={2000} onBlur={(e) => e.target.value !== t.memo && void change((d) => saveConsultation(d, { ...d.consultations.find((x) => x.id === t.id)!, memo: e.target.value }))} />
      </section>
    </Page>
  );
}
