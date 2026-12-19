// 開発用（vite dev）の ふりがなつき JSX ランタイム
import { Fragment, jsxDEV as rjsxDEV } from 'react/jsx-dev-runtime';
import { furiProps } from './transform';

export { Fragment };
export type { JSX } from 'react/jsx-dev-runtime';
type P = Parameters<typeof rjsxDEV>;
export const jsxDEV = (type: P[0], props: P[1], key: P[2], isStatic: P[3], source: P[4], self: P[5]) =>
  rjsxDEV(type, furiProps(type, props as Record<string, unknown>) as P[1], key, isStatic, source, self);
