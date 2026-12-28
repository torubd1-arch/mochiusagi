import { deleteConsultation } from '../core/ops';
import { RESULT_LABEL, THEME_LABEL } from '../core/options';
import { fmtDate, Page, type Ctx } from './common';

export function History({ data, go, change }: Ctx) {
  const list = [...data.consultations].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Page title="履歴" back={() => go({ name: 'home' })}>
      {!list.length && <p className="muted">まだ相談はありません。</p>}
      {list.map((t) => (
        <section key={t.id} className="card history">
          <h2>{fmtDate(t.at)}・{t.coachName}</h2>
          <p>{THEME_LABEL[t.questionnaire.theme]}／{t.questionnaire.club}・{[...t.questionnaire.lies, ...t.questionnaire.misses].join('、') || t.questionnaire.detail.slice(0, 30)}</p>
          <p className="muted">{t.practiced ? '実践した' : '未実践'}・{RESULT_LABEL[t.result]}{t.memo && `・${t.memo}`}</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => go({ name: 'result', consultationId: t.id })}>結果を見る</button>
            {data.coaches.some((c) => c.id === t.coachId) && <button type="button" className="btn" onClick={() => go({ name: 'ask', coachId: t.coachId, prefill: t.questionnaire })}>再相談</button>}
            <button type="button" className="btn danger" onClick={() => window.confirm('この記録を削除しますか？') && void change((d) => deleteConsultation(d, t.id))}>削除</button>
          </div>
        </section>
      ))}
    </Page>
  );
}
