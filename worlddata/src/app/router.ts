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

export function go(path: string, replace = false): void {
  const h = path.startsWith('#') ? path : `#${path}`;
  if (replace) window.location.replace(h);
  else window.location.hash = h;
}

export function href(path: string): string {
  return `#${path}`;
}
