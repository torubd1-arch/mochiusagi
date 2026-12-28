import { useState, type FormEvent } from 'react';
import {
  approvalProblem, blankCard, CSV_HEADER, deleteCard, deleteCoach, deleteSource, draftsFromMemo, importCsv, newId, saveCard, saveCoach, saveSource, similarCards,
} from '../core/ops';
import { CLUBS, LEVELS, SOURCE_TYPES, STATUS_LABEL, SYMPTOMS, THEMES, THEME_LABEL } from '../core/options';
import type { Card, Source } from '../core/types';
import { Checks, Field, Page, Pick, type Ctx } from './common';

/** 「1:30」「90」を秒にする。空欄は null */
function toSec(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = t.split(':').reduce((a, x) => a * 60 + Number(x), 0);
  if (!Number.isInteger(n) || n < 0) throw new Error('時間は 1:30 か 90 のように入れてください');
  return n;
}
const fromSec = (s: number | null) => (s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

function SourceForm({ ctx, source, done }: { ctx: Ctx; source: Source; done: () => void }) {
  const [s, setS] = useState(source);
  const [start, setStart] = useState(fromSec(source.locator.startSec));
  const [end, setEnd] = useState(fromSec(source.locator.endSec));
  const set = (x: Partial<Source>) => setS((y) => ({ ...y, ...x }));
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await ctx.change((d) => saveSource(d, { ...s, locator: { ...s.locator, startSec: toSec(start), endSec: toSec(end) } }))) done();
  };
  return (
    <form className="card edit" onSubmit={save}>
      <h2>資料</h2>
      <Field label="タイトル"><input value={s.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="URL" hint="公式の動画・記事"><input type="url" value={s.url} maxLength={500} onChange={(e) => set({ url: e.target.value.trim() })} /></Field>
      <Pick label="種類" options={SOURCE_TYPES} value={s.type} onChange={(type) => set({ type })} />
      <div className="row">
        <Field label="開始" hint="動画"><input value={start} placeholder="1:30" onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="終了"><input value={end} placeholder="2:10" onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Field label="場所" hint="節・ページなど"><input value={s.locator.note} maxLength={200} onChange={(e) => set({ locator: { ...s.locator, note: e.target.value } })} /></Field>
      <Field label="公開日"><input type="date" value={s.publishedDate} onChange={(e) => set({ publishedDate: e.target.value })} /></Field>
      <Field label="利用してよい根拠・注意" hint="任意"><input value={s.rightsNote} maxLength={2000} onChange={(e) => set({ rightsNote: e.target.value })} /></Field>
      <Field label="内容を確認した日" hint="実際に見て確かめたら"><input type="date" value={s.checkedAt} onChange={(e) => set({ checkedAt: e.target.value })} /></Field>
      <div className="row"><button type="submit" className="btn primary">保存</button><button type="button" className="btn" onClick={done}>やめる</button></div>
    </form>
  );
}

const TEXTS = [
  ['summary', '指導の要約（必須・自分の言葉で）'], ['hypothesis', '考えられる原因（仮説）'], ['recommendedAction', 'おすすめの改善'],
  ['drill', '練習方法'], ['drillReps', '回数・時間'], ['drillSuccess', '成功の目安'], ['applicableWhen', '当てはまる場面'], ['avoidWhen', '当てはまらない場面'],
] as const;

function CardForm({ ctx, card, done }: { ctx: Ctx; card: Card; done: () => void }) {
  const [c, setC] = useState(card);
  const [words, setWords] = useState(card.conditionTags.join('、'));
  const [confirmed, setConfirmed] = useState(card.status === 'approved');
  const set = (x: Partial<Card>) => setC((y) => ({ ...y, ...x }));
  const built = (): Card => ({ ...c, conditionTags: words.split(/[、,\s]+/).filter(Boolean) });
  const sources = ctx.data.sources.filter((s) => s.coachId === c.coachId);
  const similar = similarCards(ctx.data, built());
  const save = async (status: Card['status']) => {
    if (status === 'approved' && !confirmed) return ctx.toast('承認するには、資料を確認したことにチェックしてください');
    if (await ctx.change((d) => saveCard(d, { ...built(), status }))) done();
  };
  const problem = approvalProblem(ctx.data, c);
  return (
    <form className="card edit" onSubmit={(e) => { e.preventDefault(); void save('draft'); }}>
      <h2>指導カード（1枚に1つの話）</h2>
      <Field label="根拠の資料">
        <select value={c.sourceId} onChange={(e) => set({ sourceId: e.target.value })}>
          <option value="">（えらぶ）</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </Field>
      <Pick label="テーマ" options={THEMES} names={THEME_LABEL} value={c.topic} onChange={(topic) => set({ topic })} />
      <Checks label="クラブ（選ばなければ全部）" options={CLUBS} value={c.clubTags} onChange={(clubTags) => set({ clubTags })} />
      <Checks label="当てはまる症状" options={SYMPTOMS} value={c.symptomTags} onChange={(symptomTags) => set({ symptomTags })} />
      <details>
        <summary>使わない症状・レベル</summary>
        <Checks label="この症状がある人には使わない" options={SYMPTOMS} value={c.avoidTags} onChange={(avoidTags) => set({ avoidTags })} />
        <Checks label="レベル（選ばなければ全部）" options={LEVELS} value={c.levelTags} onChange={(levelTags) => set({ levelTags })} />
      </details>
      <p className="muted">スライス・プッシュは利き手の側、フック・プルは反対の側です。</p>
      <Field label="条件のことば" hint="「左足下がり、朝」のように"><input value={words} onChange={(e) => setWords(e.target.value)} /></Field>
      {TEXTS.map(([k, label]) => (
        <Field key={k} label={label}><textarea rows={k === 'summary' ? 3 : 2} value={c[k]} maxLength={k === 'summary' ? 600 : k === 'drillReps' ? 100 : k === 'drillSuccess' ? 200 : 2000} onChange={(e) => set({ [k]: e.target.value })} /></Field>
      ))}
      <Pick label="優先度（5が高い）" options={['1', '2', '3', '4', '5']} value={String(c.priority)} onChange={(v) => set({ priority: Number(v) })} />
      {similar.length > 0 && (
        <div className="warnbox card"><b>重複・矛盾の候補があります</b><ul>{similar.map((x) => <li key={x.id}>{x.summary}</li>)}</ul></div>
      )}
      <label className="check"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />資料が実在し、この内容がその資料にあることを確認した</label>
      {problem && <p className="muted">{problem}</p>}
      <div className="row">
        <button type="button" className="btn primary" onClick={() => void save('approved')}>承認して保存</button>
        <button type="submit" className="btn">下書きで保存</button>
        <button type="button" className="btn" onClick={() => void save('archived')}>保管（使わない）</button>
        <button type="button" className="btn" onClick={done}>やめる</button>
      </div>
    </form>
  );
}

export function CoachDetail(ctx: Ctx & { coachId: string }) {
  const { data, go, change, toast, coachId } = ctx;
  const coach = data.coaches.find((c) => c.id === coachId);
  const [name, setName] = useState(coach?.displayName ?? '');
  const [url, setUrl] = useState(coach?.officialUrl ?? '');
  const [desc, setDesc] = useState(coach?.description ?? '');
  const [source, setSource] = useState<Source | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [search, setSearch] = useState('');
  const [memo, setMemo] = useState('');
  const [memoSource, setMemoSource] = useState('');
  const [csv, setCsv] = useState('');
  if (!coach) return <Page title="コーチ" back={() => go({ name: 'coaches' })}><p>コーチが見つかりません。</p></Page>;

  if (source) return <Page title={coach.displayName} back={() => setSource(null)}><SourceForm ctx={ctx} source={source} done={() => setSource(null)} /></Page>;
  if (card) return <Page title={coach.displayName} back={() => setCard(null)}><CardForm ctx={ctx} card={card} done={() => setCard(null)} /></Page>;

  const sources = data.sources.filter((s) => s.coachId === coachId);
  const cards = data.cards.filter((c) => c.coachId === coachId && (c.summary + c.symptomTags.join() + c.conditionTags.join() + THEME_LABEL[c.topic] + STATUS_LABEL[c.status]).includes(search));
  return (
    <Page title={coach.displayName} back={() => go({ name: 'coaches' })}>
      <form className="card" onSubmit={(e) => { e.preventDefault(); void change((d) => saveCoach(d, { ...coach, displayName: name, officialUrl: url, description: desc })).then((ok) => ok && toast('保存しました')); }}>
        <h2>コーチの情報</h2>
        <Field label="表示名"><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="公式サイト・公式チャンネル" hint="確認できたものだけ"><input type="url" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value.trim())} /></Field>
        <Field label="説明" hint="根拠があることだけ"><textarea rows={2} value={desc} maxLength={2000} onChange={(e) => setDesc(e.target.value)} /></Field>
        <div className="row">
          <button type="submit" className="btn primary">保存</button>
          {coach.officialUrl && <a className="btn" href={coach.officialUrl} target="_blank" rel="noreferrer noopener">公式ページを開く</a>}
          <button type="button" className="btn danger" onClick={() => window.confirm(`「${coach.displayName}」と、その資料・カードを削除しますか？`) && void change((d) => deleteCoach(d, coachId)).then((ok) => ok && go({ name: 'coaches' }))}>削除</button>
        </div>
      </form>

      <section className="card">
        <h2>資料（{sources.length}件）</h2>
        <ul className="list">
          {sources.map((s) => (
            <li key={s.id}>
              <span><b>{s.title}</b><br /><small className="muted">{s.type}・{s.checkedAt ? `確認日 ${s.checkedAt}` : '未確認'}</small></span>
              <button type="button" className="btn small" onClick={() => setSource(s)}>編集</button>
              <button type="button" className="btn small danger" onClick={() => window.confirm('資料を削除しますか？ この資料のカードは下書きに戻ります。') && void change((d) => deleteSource(d, s.id))}>削除</button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn" onClick={() => setSource({ id: newId('source'), coachId, title: '', url: '', type: '動画', publishedDate: '', locator: { startSec: null, endSec: null, note: '' }, rightsNote: '', checkedAt: '' })}>＋ 資料を追加</button>
      </section>

      <section className="card">
        <h2>指導カード</h2>
        <input aria-label="カードを検索" placeholder="検索（ことば・症状・承認済み など）" value={search} onChange={(e) => setSearch(e.target.value)} />
        <ul className="list">
          {cards.map((c) => (
            <li key={c.id}>
              <span><span className={`tag ${c.status}`}>{STATUS_LABEL[c.status]}</span> {THEME_LABEL[c.topic]}<br />{c.summary}</span>
              <button type="button" className="btn small" onClick={() => setCard(c)}>編集</button>
              <button type="button" className="btn small danger" onClick={() => window.confirm('カードを削除しますか？') && void change((d) => deleteCard(d, c.id))}>削除</button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn" onClick={() => setCard(blankCard(coachId))}>＋ カードを追加</button>
      </section>

      <details className="card">
        <summary>メモからまとめて下書きにする</summary>
        <p className="muted">使ってよいレッスンメモを貼り付けます。空行で区切ったまとまりが、下書きカードになります。他人の文章の長い書き写しは避けてください。</p>
        <select aria-label="メモの資料" value={memoSource} onChange={(e) => setMemoSource(e.target.value)}>
          <option value="">（資料はあとで選ぶ）</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <textarea aria-label="貼り付けるメモ" rows={5} value={memo} onChange={(e) => setMemo(e.target.value)} />
        <button type="button" className="btn" onClick={() => { const list = draftsFromMemo(coachId, memoSource, memo); if (!list.length) return toast('メモを貼り付けてください'); void change((d) => list.reduce(saveCard, d)).then((ok) => { if (ok) { setMemo(''); toast(`下書きを${list.length}件作りました`); } }); }}>下書きを作る</button>
      </details>

      <details className="card">
        <summary>CSV で一括登録</summary>
        <p className="muted">1行目は次の見出しです。複数の値は | で区切ります。取り込んだカードは下書きになります。</p>
        <code>{CSV_HEADER}</code>
        <textarea aria-label="CSV" rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} />
        <input type="file" accept=".csv,text/csv" aria-label="CSV ファイル" onChange={(e) => void e.target.files?.[0]?.text().then(setCsv)} />
        <button type="button" className="btn" onClick={() => { let n = 0; void change((d) => { const r = importCsv(d, coachId, csv); n = r.count; return r.data; }).then((ok) => { if (ok) { setCsv(''); toast(`${n}件を下書きで登録しました`); } }); }}>取り込む</button>
      </details>
    </Page>
  );
}
