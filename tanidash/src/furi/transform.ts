// JSX の 文字に ふりがなを つける。HTML の 要素の 子の 文字だけを かえる（属性・SVG の 文字・入力欄は そのまま）。
import { Fragment, jsx as rjsx } from 'react/jsx-runtime';
import { furiPieces, furiState } from './furi';

const SKIP = new Set(['ruby', 'rt', 'rp', 'svg', 'text', 'tspan', 'title', 'desc', 'option', 'textarea', 'style', 'script', 'input', 'select']);
const KANJI = /[\u4E00-\u9FFF]/;

function convert(text: string, lead = ''): unknown {
  const pieces = furiPieces(text, lead);
  if (pieces.length === 1 && typeof pieces[0] === 'string') return text;
  return rjsx(Fragment, {
    children: pieces.map((p, i) => (typeof p === 'string' ? p : rjsx('ruby', { children: [p.kanji, rjsx('rt', { children: p.yomi })] }, i))),
  });
}

/** {n}分 の ように 分かれた とき、前の 子の 数 */
function leadOf(prev: unknown): string {
  if (typeof prev === 'number' && Number.isInteger(prev) && prev >= 0) return String(prev);
  if (typeof prev === 'string') return /(\d+)$/.exec(prev)?.[1] ?? '';
  return '';
}

function mapChild(c: unknown, i: number | null, prev?: unknown): unknown {
  if (typeof c === 'string' && KANJI.test(c)) {
    const r = convert(c, leadOf(prev));
    return i == null || typeof r === 'string' ? r : rjsx(Fragment, { children: (r as { props: { children: unknown } }).props.children }, `f${i}`);
  }
  return c;
}

/** props.children の 文字を ふりがなつきに した props（変える ものが なければ もとの まま） */
export function furiProps(type: unknown, props: Record<string, unknown>): Record<string, unknown> {
  if (!furiState.on || typeof type !== 'string' || SKIP.has(type) || props == null) return props;
  const ch = props.children;
  if (typeof ch === 'string') {
    if (!KANJI.test(ch)) return props;
    return { ...props, children: mapChild(ch, null) };
  }
  if (Array.isArray(ch) && ch.some((c) => typeof c === 'string' && KANJI.test(c))) {
    return { ...props, children: ch.map((c, i) => mapChild(c, i, ch[i - 1])) };
  }
  return props;
}
