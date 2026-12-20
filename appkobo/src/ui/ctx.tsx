// 画面全体で使う つなぎ（データ・お知らせ・確認ダイアログ・入力シート）
import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Rec } from '../core/types';
import type { Snapshot, Store } from '../data/store';

/** 下から出す 入力シートの種類 */
export type SheetSpec =
  | { type: 'add' }
  | { type: 'app'; appId?: string; preset?: { status?: 'idea' | 'done' } }
  | { type: 'idea'; ideaId?: string; appId?: string }
  | { type: 'inbox' }
  | { type: 'triage'; itemId: string }
  | { type: 'common'; commonId?: string; appIds?: string[] };

export interface Account {
  /** 'local'（この端末だけ）か ユーザー ID */
  id: string;
  email: string | null;
  signOut: (wipe: boolean) => Promise<void>;
}

interface Ui {
  store: Store;
  account: Account;
  /** 変更を保存。失敗したら お知らせを出して false */
  commit: (make: () => Rec[] | Rec) => boolean;
  toast: (msg: string) => void;
  confirm: (o: ConfirmOpts) => Promise<string | null>;
  sheet: SheetSpec | null;
  openSheet: (s: SheetSpec | null) => void;
}

export interface ConfirmOpts {
  title: string;
  body?: ReactNode;
  /** ボタン（value を返す）。なければ「OK」 */
  buttons?: { value: string; label: string; danger?: boolean }[];
  cancel?: string;
}

const Ctx = createContext<Ui | null>(null);

export function useUi(): Ui {
  const u = useContext(Ctx);
  if (!u) throw new Error('UiProvider がありません');
  return u;
}

export function useSnap(): Snapshot {
  const { store } = useUi();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
export const useData = () => useSnap().state;

export function UiProvider({ store, account, children }: { store: Store; account: Account; children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: string | null) => void }) | null>(null);
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const seq = useRef(0);

  const toast = useCallback((msg: string) => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const commit = useCallback(
    (make: () => Rec[] | Rec) => {
      try {
        const r = make();
        const recs = Array.isArray(r) ? r : [r];
        store.commit(recs).catch((e) => toast(`端末に保存できませんでした：${e instanceof Error ? e.message : e}`));
        return true;
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
        return false;
      }
    },
    [store, toast],
  );

  const confirm = useCallback((o: ConfirmOpts) => new Promise<string | null>((resolve) => setDlg({ ...o, resolve })), []);

  const ui = useMemo<Ui>(() => ({ store, account, commit, toast, confirm, sheet, openSheet: setSheet }), [store, account, commit, toast, confirm, sheet]);

  const close = (v: string | null) => {
    dlg?.resolve(v);
    setDlg(null);
  };

  return (
    <Ctx.Provider value={ui}>
      {children}
      {dlg && (
        <div className="modal-back" onClick={() => close(null)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label={dlg.title} onClick={(e) => e.stopPropagation()}>
            <h2>{dlg.title}</h2>
            {dlg.body && <div className="dialog-body">{dlg.body}</div>}
            <div className="dialog-buttons">
              <button className="btn" onClick={() => close(null)}>{dlg.cancel ?? 'やめる'}</button>
              {(dlg.buttons ?? [{ value: 'ok', label: 'OK' }]).map((b) => (
                <button key={b.value} className={b.danger ? 'btn danger' : 'btn primary'} onClick={() => close(b.value)}>{b.label}</button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className="toast">{t.msg}</div>)}
      </div>
    </Ctx.Provider>
  );
}
