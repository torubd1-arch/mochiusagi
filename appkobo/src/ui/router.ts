// ハッシュで 画面を 切りかえる（GitHub Pages でも 再読みこみで 404 にならない）
import { useEffect, useState } from 'react';

export interface Route {
  /** 例：#/app/xxxx → ['app', 'xxxx'] */
  parts: string[];
  query: URLSearchParams;
}

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, q = ''] = h.split('?');
  return { parts: p.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q) };
}

export function useRoute(): Route {
  const [r, setR] = useState(parse);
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

export function go(path: string) {
  location.hash = '#' + (path.startsWith('/') ? path : '/' + path);
}

export function back(fallback = '/') {
  if (history.length > 1) history.back();
  else go(fallback);
}

export const href = (path: string) => '#' + (path.startsWith('/') ? path : '/' + path);
