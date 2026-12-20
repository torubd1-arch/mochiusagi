// 小さな 部品（星・ステータス・アイコン・画像・タグ入力 など）
import { useEffect, useState, type ReactNode } from 'react';
import { APP_STATUS, IDEA_CATEGORY, IDEA_STATUS, RATINGS, type AppRec, type AppStatus, type Idea, type IdeaCategory, type IdeaStatus, type Stars } from '../core/types';
import { useUi } from './ctx';

/** 日付の表示（2026/12/1） */
export function fmtDate(v: string | null | undefined): string {
  if (!v) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-').map(Number);
    return `${y}/${m}/${d}`;
  }
  const d = new Date(v);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

/** 「3日前」のような 表示 */
export function ago(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'たった今';
  if (s < 3600) return `${Math.floor(s / 60)}分前`;
  if (s < 86400) return `${Math.floor(s / 3600)}時間前`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}日前`;
  return fmtDate(iso);
}

/** 星の入力。同じ星を もう一度 押すと 未評価に戻る */
export function StarInput({ value, onChange, label, emoji }: { value: Stars; onChange: (v: Stars) => void; label: string; emoji: string }) {
  return (
    <div className="star-input" role="group" aria-label={label}>
      <span className="star-label">{emoji} {label}</span>
      <span className="stars">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            className={value && n <= value ? 'star on' : 'star'}
            aria-label={`${label} 星${n}`}
            aria-pressed={value === n}
            onClick={() => onChange(value === n ? null : (n as Stars))}
          >★</button>
        ))}
      </span>
      <span className="star-value">{value ? `${value}` : '未評価'}</span>
    </div>
  );
}

/** 評価の 小さな 表示（🔥★★☆ 🌟★☆☆ ⚡未） */
export function StarView({ idea }: { idea: Pick<Idea, 'want' | 'effect' | 'easy'> }) {
  if (!idea.want && !idea.effect && !idea.easy) return <span className="stars-view muted">未評価</span>;
  return (
    <span className="stars-view">
      {RATINGS.map((r) => (
        <span key={r.key} title={r.label} className="sv">
          {r.emoji}
          {idea[r.key] ? <b>{'★'.repeat(idea[r.key]!)}</b> : <i>－</i>}
        </span>
      ))}
    </span>
  );
}

export function AppStatusBadge({ s }: { s: AppStatus }) {
  const x = APP_STATUS.find((a) => a.id === s)!;
  return <span className={`badge st-${s}`}>{x.emoji} {x.label}</span>;
}
export function IdeaStatusBadge({ s }: { s: IdeaStatus }) {
  const x = IDEA_STATUS.find((a) => a.id === s)!;
  return <span className={`badge is-${s}`}>{x.emoji} {x.label}</span>;
}
export function CategoryChip({ c }: { c: IdeaCategory | null }) {
  if (!c) return null;
  const x = IDEA_CATEGORY.find((a) => a.id === c)!;
  return <span className="chip">{x.emoji} {x.label}</span>;
}

/** 画像（端末か サーバーから） */
export function Img({ id, alt, className, onClick }: { id: string; alt: string; className?: string; onClick?: () => void }) {
  const { store } = useUi();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    store.imageUrl(id).then((u) => live && (u ? setUrl(u) : setFailed(true)), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id, store]);
  if (!url) return <span className={`img-ph ${className ?? ''}`} aria-label={alt}>{failed ? '🖼️' : '…'}</span>;
  return <img src={url} alt={alt} className={className} onClick={onClick} loading="lazy" />;
}

/** アプリのアイコン（画像 → 絵文字 → 汎用アイコン） */
export function AppIcon({ app, size = 56 }: { app: Pick<AppRec, 'name' | 'emoji' | 'iconImage' | 'color'>; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.55, background: app.color ?? undefined };
  if (app.iconImage) return <span className="app-icon has-img" style={style}><Img id={app.iconImage} alt={`${app.name}のアイコン`} /></span>;
  return (
    <span className={app.color ? 'app-icon' : 'app-icon generic'} style={style} aria-hidden="true">
      {app.emoji || <GenericIcon />}
    </span>
  );
}

function GenericIcon() {
  return (
    <svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3" width="16" height="18" rx="3" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

/** タグの入力（読点・カンマ・スペースで区切る） */
export function TagInput({ value, onChange, suggestions = [], id }: { value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; id?: string }) {
  const [text, setText] = useState('');
  const add = (t: string) => {
    const parts = t.split(/[,、，\s]+/).map((x) => x.replace(/^#/, '').trim()).filter(Boolean);
    if (parts.length) onChange([...new Set([...value, ...parts])]);
    setText('');
  };
  const listId = id ? `${id}-list` : undefined;
  return (
    <div className="tag-input">
      {value.map((t) => (
        <span key={t} className="tag">#{t}<button type="button" aria-label={`タグ ${t} を外す`} onClick={() => onChange(value.filter((x) => x !== t))}>×</button></span>
      ))}
      <input
        id={id}
        list={listId}
        value={text}
        placeholder={value.length ? '' : 'タグ（スペース区切り）'}
        onChange={(e) => (/[,、，\s]$/.test(e.target.value) ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            add(text);
          } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => text && add(text)}
      />
      {listId && <datalist id={listId}>{suggestions.filter((s) => !value.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>}
    </div>
  );
}

/** 複数の URL（1行に1つ） */
export function UrlLines({ value, onChange, id }: { value: string[]; onChange: (v: string[]) => void; id?: string }) {
  const [text, setText] = useState(value.join('\n'));
  return (
    <textarea
      id={id}
      rows={2}
      value={text}
      placeholder="https://…（1行に1つ）"
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split('\n').map((x) => x.trim()).filter(Boolean));
      }}
    />
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <small className="hint">{hint}</small>}
    </div>
  );
}

/** 外部リンク（安全に 新しいタブで） */
export function ExtLink({ url, children, className = 'btn' }: { url: string; children: ReactNode; className?: string }) {
  const safe = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return <a className={className} href={safe} target="_blank" rel="noopener noreferrer">{children}</a>;
}

/** 下から出る シート（PC では 中央の パネル） */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', on);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="閉じる" onClick={onClose}>✕</button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Empty({ emoji, children }: { emoji: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-emoji" aria-hidden="true">{emoji}</div>
      <div>{children}</div>
    </div>
  );
}

/** クリップボードに コピー（使えない 環境では 選択して コピー） */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** ファイルとして 保存 */
export function download(name: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
