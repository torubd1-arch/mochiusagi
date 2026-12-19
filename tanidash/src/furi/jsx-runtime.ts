// ふりがなつきの JSX ランタイム（tsconfig・vite の jsxImportSource で つかう）
import { Fragment, jsx as rjsx, jsxs as rjsxs } from 'react/jsx-runtime';
import { furiProps } from './transform';

export { Fragment };
export type { JSX } from 'react/jsx-runtime';
type P = Parameters<typeof rjsx>;
export const jsx = (type: P[0], props: P[1], key?: P[2]) => rjsx(type, furiProps(type, props as Record<string, unknown>) as P[1], key);
export const jsxs = (type: P[0], props: P[1], key?: P[2]) => rjsxs(type, furiProps(type, props as Record<string, unknown>) as P[1], key);
