// ハッシュ方式の簡易ルーター（GitHub Pages のサブディレクトリでもそのまま動く）
import { useEffect, useState } from 'react';

export interface Route {
  path: string[];
  query: URLSearchParams;
}

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [p, q = ''] = h.split('?');
  return { path: p.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q) };
}

export function useRoute(): Route {
  const [r, setR] = useState<Route>(parse);
  useEffect(() => {
    const on = () => {
      setR(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

// アプリ内で辿った画面の履歴（「戻る」で直前の画面へ戻すために使う）。
// ブラウザの戻る操作で1つ前のハッシュに戻ったときは取り除く。
const trail: string[] = [window.location.hash];
let replacing = false;
window.addEventListener('hashchange', () => {
  const h = window.location.hash;
  if (replacing) {
    trail[trail.length - 1] = h;
    replacing = false;
  } else if (trail.length >= 2 && trail[trail.length - 2] === h) {
    trail.pop();
  } else {
    trail.push(h);
  }
});

/** アプリ内に戻れる直前の画面があるか */
export function canGoBack(): boolean {
  return trail.length >= 2;
}

export function go(path: string, replace = false): void {
  const h = path.startsWith('#') ? path : `#${path}`;
  if (replace) {
    replacing = true;
    window.location.replace(h);
  } else window.location.hash = h;
}

export function href(path: string): string {
  return `#${path}`;
}
