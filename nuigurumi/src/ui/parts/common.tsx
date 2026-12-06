// 共通の部品
import { useEffect, useId, useState, type ReactNode } from 'react';
import { usePhotoUrl, useVillage } from '../store';
import { isValidFuzzy } from '../../logic/fuzzyDate';
import type { FuzzyDate, Plush } from '../../data/types';
import { back } from '../router';

/** ぬいぐるみの写真（丸・四角）。写真がなければ足あとの絵 */
export function PlushPhoto({ plush, size, round = false, thumb = true, className = '' }: { plush: Plush | undefined; size?: number; round?: boolean; thumb?: boolean; className?: string }) {
  const url = usePhotoUrl(plush?.mainPhotoId, thumb);
  return <MediaImage url={url} alt={plush?.name ?? ''} size={size} round={round} className={className} />;
}

export function MediaImage({ url, alt, size, round, className = '' }: { url: string | null; alt: string; size?: number; round?: boolean; className?: string }) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <span className={`photo ${round ? 'round' : ''} ${className}`} style={style}>
      {url ? <img src={url} alt={alt} draggable={false} loading="lazy" decoding="async" /> : <Paw />}
    </span>
  );
}

export function Paw() {
  return (
    <svg className="paw" viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="64" rx="22" ry="18" />
      <ellipse cx="26" cy="40" rx="9" ry="12" />
      <ellipse cx="42" cy="28" rx="9" ry="12" />
      <ellipse cx="58" cy="28" rx="9" ry="12" />
      <ellipse cx="74" cy="40" rx="9" ry="12" />
    </svg>
  );
}

/** 画面の上の木の看板。parent は戻り先 */
export function TopBar({ title, parent, right, color = 'wood', onBack }: { title: ReactNode; parent?: string; right?: ReactNode; color?: string; onBack?: () => void }) {
  return (
    <header className={`topbar ${color}`}>
      {parent !== undefined || onBack ? (
        <button className="iconbtn back" onClick={() => (onBack ? onBack() : back(parent))} aria-label="もどる">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5 L8 12 L15 19" />
          </svg>
        </button>
      ) : (
        <span className="iconbtn ghost" />
      )}
      <h1 className="sign">{title}</h1>
      <div className="topbar-right">{right ?? <span className="iconbtn ghost" />}</div>
    </header>
  );
}

/** 下から出るシート */
export function Sheet({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        {title && <h2 className="sheet-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

/** かくにん用のシート */
export function Confirm({ open, title, children, okText, danger, onOk, onCancel }: { open: boolean; title: string; children?: ReactNode; okText: string; danger?: boolean; onOk: () => void; onCancel: () => void }) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <div className="confirm-body">{children}</div>
      <div className="btnrow">
        <button className="btn" onClick={onCancel}>やめる</button>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onOk}>{okText}</button>
      </div>
    </Sheet>
  );
}

/** えらぶ＋自由入力（複数） */
export function ChipPicker({ label, options, value, onChange, max }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const extra = value.filter((v) => !options.includes(v));
  const shown = showAll ? options : options.slice(0, 12);
  const toggle = (v: string) => {
    if (value.includes(v)) onChange(value.filter((x) => x !== v));
    else if (!max || value.length < max) onChange([...value, v]);
  };
  const addText = () => {
    const t = text.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="chips">
        {[...extra, ...shown].map((o) => (
          <button type="button" key={o} className={`chip ${value.includes(o) ? 'on' : ''}`} aria-pressed={value.includes(o)} onClick={() => toggle(o)}>
            {o}
          </button>
        ))}
        {options.length > 12 && (
          <button type="button" className="chip more" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'へらす' : 'もっと見る'}
          </button>
        )}
      </div>
      <div className="addrow">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              addText();
            }
          }}
          placeholder="じぶんで 書く"
          aria-label={`${label}を じぶんで 書く`}
        />
        <button type="button" className="btn small" onClick={addText} disabled={!text.trim()}>
          ついか
        </button>
      </div>
    </fieldset>
  );
}

/** えらぶ＋自由入力（1つ） */
export function OnePicker({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="chips">
        {options.map((o) => (
          <button type="button" key={o} className={`chip ${value === o ? 'on' : ''}`} aria-pressed={value === o} onClick={() => onChange(value === o ? '' : o)}>
            {o}
          </button>
        ))}
      </div>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder="じぶんで 書いても いいよ" />
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, multiline, required }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; required?: boolean }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="req">ひつよう</span>}
      </label>
      {multiline ? (
        <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      )}
    </div>
  );
}

type DateMode = 'day' | 'month' | 'year' | 'unknown' | 'md';

function modeOf(f: FuzzyDate, allowNoYear: boolean): DateMode {
  if (!f.y) return allowNoYear && f.m && f.d ? 'md' : 'unknown';
  if (f.m && f.d) return 'day';
  if (f.m) return 'month';
  return 'year';
}

/** あいまいな日付の入力（日まで・年と月・年だけ・わからない、たんじょう日は「月日だけ」も） */
export function FuzzyDateInput({ label, value, onChange, allowNoYear = false }: { label: string; value: FuzzyDate; onChange: (v: FuzzyDate) => void; allowNoYear?: boolean }) {
  const [mode, setMode] = useState<DateMode>(() => modeOf(value, allowNoYear));
  const thisYear = new Date().getFullYear();
  const set = (patch: FuzzyDate, m: DateMode = mode) => {
    const next: FuzzyDate = { ...value, ...patch };
    const out: FuzzyDate = {};
    if (m !== 'unknown' && m !== 'md' && next.y) out.y = next.y;
    if ((m === 'day' || m === 'month' || m === 'md') && next.m) out.m = next.m;
    if ((m === 'day' || m === 'md') && next.d) out.d = next.d;
    onChange(out);
  };
  const modes: [DateMode, string][] = [
    ['day', '日まで'],
    ...(allowNoYear ? ([['md', '月日だけ']] as [DateMode, string][]) : []),
    ['month', '年と月'],
    ['year', '年だけ'],
    ['unknown', 'わからない'],
  ];
  const num = (v: string) => (v ? Number(v) : undefined);
  const invalid = !isValidFuzzy(value);
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="seg">
        {modes.map(([m, t]) => (
          <button
            type="button"
            key={m}
            className={mode === m ? 'on' : ''}
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              set({}, m);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {mode !== 'unknown' && (
        <div className="daterow">
          {mode !== 'md' && (
            <label>
              <select value={value.y ?? ''} onChange={(e) => set({ y: num(e.target.value) })} aria-label={`${label}の 年`}>
                <option value="">ー</option>
                {Array.from({ length: thisYear - 1949 }, (_, i) => thisYear + 1 - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              年
            </label>
          )}
          {(mode === 'day' || mode === 'month' || mode === 'md') && (
            <label>
              <select value={value.m ?? ''} onChange={(e) => set({ m: num(e.target.value) })} aria-label={`${label}の 月`}>
                <option value="">ー</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              月
            </label>
          )}
          {(mode === 'day' || mode === 'md') && (
            <label>
              <select value={value.d ?? ''} onChange={(e) => set({ d: num(e.target.value) })} aria-label={`${label}の 日`}>
                <option value="">ー</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              日
            </label>
          )}
        </div>
      )}
      {invalid && <p className="warn">その 日は ないみたい</p>}
    </fieldset>
  );
}

/** 画面の下に出るお知らせ */
export function Toasts() {
  const { toasts } = useVillage();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
