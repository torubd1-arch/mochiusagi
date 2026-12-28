import { useState, type FormEvent } from 'react';
import { rulesEngine } from '../core/engine';
import { newId, nowIso, saveConsultation } from '../core/ops';
import { CLUBS, CURVES, FREQUENCIES, LEVELS, LIES, MISSES, SCORES, START_DIRS, THEMES, THEME_LABEL } from '../core/options';
import type { Questionnaire } from '../core/types';
import { Checks, Field, Page, Pick, type Ctx } from './common';

/** 前回の「人とクラブ」の設定だけを引き継ぐ */
function initial(last: Questionnaire | null): Questionnaire {
  return {
    handed: last?.handed ?? 'right', level: last?.level ?? '', score: last?.score ?? '', club: last?.club ?? 'ドライバー', theme: last?.theme ?? 'shot',
    misses: [], lies: [], startDir: '不明', curve: '不明', frequency: '不明', distance: '', carryRun: '', conditions: '', thought: '', tried: '', change: '', detail: '', pain: false,
  };
}

export function Ask({ data, go, change, toast, coachId, prefill }: Ctx & { coachId: string; prefill?: Questionnaire }) {
  const coach = data.coaches.find((c) => c.id === coachId);
  const [q, setQ] = useState<Questionnaire>(() => prefill ?? initial(data.settings.last));
  const set = <K extends keyof Questionnaire>(k: K, v: Questionnaire[K]) => setQ((x) => ({ ...x, [k]: v }));
  const shot = q.theme === 'shot' || q.theme === 'basic';
  if (!coach) return <Page title="相談" back={() => go({ name: 'home' })}><p>コーチが見つかりません。</p></Page>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!q.misses.length && !q.lies.length && !q.detail.trim()) return toast('困りごとを選ぶか、くわしく書いてください');
    const id = newId('talk');
    const ok = await change((d) => {
      const advice = rulesEngine.advise(d, coachId, q);
      const next = saveConsultation(d, { id, at: nowIso(), coachId, coachName: coach.displayName, questionnaire: q, advice, practiced: false, result: '', memo: '' });
      return { ...next, settings: { ...next.settings, last: q } };
    });
    if (ok) go({ name: 'result', consultationId: id });
  };

  const setTheme = (theme: Questionnaire['theme']) =>
    setQ((x) => ({ ...x, theme, misses: x.misses.filter((m) => MISSES[theme].includes(m)), lies: theme === 'putting' ? [] : x.lies, club: theme === 'putting' ? 'パター' : x.club === 'パター' ? 'ドライバー' : x.club }));

  return (
    <Page title="相談する" back={() => go({ name: 'home' })}>
      <p className="coach-bar">コーチ：<b>{coach.displayName}</b></p>
      <form onSubmit={submit}>
        <Pick label="テーマ（必須）" options={THEMES} names={THEME_LABEL} value={q.theme} onChange={setTheme} />
        <Pick label="使うクラブ（必須）" options={CLUBS} value={q.club} onChange={(v) => set('club', v)} />
        <Checks label="困っていること（必須）" options={MISSES[q.theme]} value={q.misses} onChange={(v) => set('misses', v)} />
        {q.theme !== 'putting' && <Checks label="ボールのある場所（平らなら選ばない）" options={LIES} value={q.lies as (typeof LIES)[number][]} onChange={(v) => set('lies', v)} />}
        {shot && (
          <>
            <Pick label="打ったボールが最初に出る向き" options={START_DIRS} value={q.startDir} onChange={(v) => set('startDir', v)} />
            <Pick label="そのあと曲がる向き" options={CURVES} value={q.curve} onChange={(v) => set('curve', v)} />
          </>
        )}
        {!shot && <Field label={q.theme === 'putting' ? '距離（例：2m）' : '狙った距離（例：30ヤード）'}><input value={q.distance} maxLength={50} onChange={(e) => set('distance', e.target.value)} /></Field>}
        {q.theme === 'approach' && <Field label="キャリーとラン" hint="分かれば"><input value={q.carryRun} maxLength={100} onChange={(e) => set('carryRun', e.target.value)} /></Field>}
        <Pick label="どのくらい起きる？" options={FREQUENCIES} value={q.frequency} onChange={(v) => set('frequency', v)} />
        <Pick label="利き打ち" options={['right', 'left'] as const} names={{ right: '右打ち', left: '左打ち' }} value={q.handed} onChange={(v) => set('handed', v)} />
        <Field label="くわしく" hint="自由に"><textarea rows={3} value={q.detail} maxLength={2000} onChange={(e) => set('detail', e.target.value)} /></Field>
        <details>
          <summary>もっと入力する（任意）</summary>
          <Pick label="レベル" options={['', ...LEVELS] as const} value={q.level} onChange={(v) => set('level', v)} />
          <Pick label="普段のスコア" options={['', ...SCORES]} value={q.score} onChange={(v) => set('score', v)} />
          <Field label="起きやすい条件" hint="打点・高さ・傾斜・芝など"><input value={q.conditions} maxLength={2000} onChange={(e) => set('conditions', e.target.value)} /></Field>
          <Field label="今、意識していること"><input value={q.thought} maxLength={2000} onChange={(e) => set('thought', e.target.value)} /></Field>
          <Field label="もう試したこと"><input value={q.tried} maxLength={2000} onChange={(e) => set('tried', e.target.value)} /></Field>
          <Field label="最近の変化"><input value={q.change} maxLength={2000} onChange={(e) => set('change', e.target.value)} /></Field>
        </details>
        <label className="check"><input type="checkbox" checked={q.pain} onChange={(e) => set('pain', e.target.checked)} />体に痛みがある</label>
        <button type="submit" className="btn primary block">アドバイスを見る</button>
      </form>
    </Page>
  );
}
