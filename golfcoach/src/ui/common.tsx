import type { ReactNode } from 'react';

export type Screen =
  | { name: 'home' }
  | { name: 'ask'; coachId: string; prefill?: import('../core/types').Questionnaire }
  | { name: 'result'; consultationId: string }
  | { name: 'history' }
  | { name: 'coaches' }
  | { name: 'coach'; coachId: string }
  | { name: 'data' };

export interface Ctx {
  data: import('../core/types').AppData;
  go: (s: Screen) => void;
  /** 変更して保存する。失敗したらメッセージを出して false */
  change: (f: (d: import('../core/types').AppData) => import('../core/types').AppData) => Promise<boolean>;
  toast: (m: string) => void;
}

export function Page({ title, back, children }: { title: string; back: () => void; children: ReactNode }) {
  return (
    <main>
      <header className="top">
        <button type="button" className="btn small" onClick={back}>← もどる</button>
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}{hint && <small>（{hint}）</small>}</span>
      {children}
    </label>
  );
}

/** 大きなボタンの選択肢（1つ） */
export function Pick<T extends string>({ label, options, value, onChange, names }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void; names?: Record<string, string> }) {
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={value === o} className={value === o ? 'on' : ''} onClick={() => onChange(o)}>{names?.[o] ?? (o || '不明')}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** 複数選択 */
export function Checks<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value.includes(o)} className={value.includes(o) ? 'on' : ''} onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>{o}</button>
        ))}
      </div>
    </fieldset>
  );
}

export const fmtDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString('ja-JP') : '—');
