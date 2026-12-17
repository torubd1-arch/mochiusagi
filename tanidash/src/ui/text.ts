// 子ども向けの文の改行調整。文は「ことばの まとまり」ごとに空白で区切って書いているので、
// CSS の word-break: keep-all で その空白だけで改行させる。数と単位（1 L・3 cm）や「→」の前では改行しない。
const UNIT = '(?:mL|dL|L|mm|cm|m)';
const NB = '\u00a0';

export function nb(text: string): string {
  return text
    .replace(new RegExp(`(\\d)\\s+(${UNIT})(?![A-Za-z])`, 'g'), `$1${NB}$2`)
    .replace(new RegExp(`(${UNIT})\\s+(\\d)`, 'g'), `$1${NB}$2`)
    .replace(/\s+→/g, `${NB}→`)
    .replace(/→\s+([^\s→]{1,4})(?=[\s。、）]|$)/g, `→${NB}$1`)
    .replace(/\s+([=＝+＋])\s+/g, ` $1${NB}`)
    .replace(/\s+([。、）」])/g, '$1');
}
