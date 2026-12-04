// 表示言語（日本語／英語）。文言は呼び出し側で t('日本語', 'English') のように対で書く。
// 言語を切り替えると App 全体を描き直すので、React 以外の処理（書式化など）からも t() を使える。

export type Lang = 'ja' | 'en';

const KEY = 'world-data-battle:lang';
const listeners = new Set<() => void>();

/** 端末の言語から初期言語を決める（日本語の端末は日本語、それ以外は英語） */
export function detectLang(): Lang {
  // ブラウザ以外（オンライン対戦のサーバー・単体テスト）では常に日本語
  if (typeof document === 'undefined') return 'ja';
  const list = (globalThis.navigator?.languages?.length ? globalThis.navigator.languages : [globalThis.navigator?.language ?? 'ja']) ?? ['ja'];
  return list[0]?.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

function loadLang(): Lang {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    if (v === 'ja' || v === 'en') return v;
  } catch { /* 読めないときは端末の言語 */ }
  return detectLang();
}

let current: Lang = loadLang();
applyDocLang();

function applyDocLang() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = current;
  document.title = current === 'en' ? 'World Data Battle' : '地球データバトル｜WORLD DATA BATTLE';
}

export function getLang(): Lang {
  return current;
}

export function setLang(l: Lang): void {
  if (l === current) return;
  current = l;
  try {
    globalThis.localStorage?.setItem(KEY, l);
  } catch { /* 保存できなくても切り替えは行う */ }
  applyDocLang();
  listeners.forEach((f) => f());
}

export function subscribeLang(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** 現在の言語に合わせて文言を選ぶ */
export function t(ja: string, en: string): string {
  return current === 'en' ? en : ja;
}

export const isEn = (): boolean => current === 'en';

/** 英語の数え方（1 card / 2 cards） */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** 英語の序数（1st, 2nd, 3rd …） */
export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}
