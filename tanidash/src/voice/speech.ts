// 解説の 読み上げ：文を「数＋たんい」と「きまった 言い回し」の 部品に 分ける。
// 部品ごとに 前もって 作った 音声（VOICEVOX：ずんだもん）を つなげて 読む（その場で 音声合成は しない）。
import type { Explain } from '../core/question';

/** 部品（文字列）か、ひと息 あける 印（null） */
export type Piece = string | null;

// 「3時40分」「2 m 30 cm」の ように 続いた 数と たんいは ひとまとまりで 読む（読み方が 自然に なる）
const NUM = /((?:午前|午後)?\s*(?:\d+\s*(?:dL|mL|L|cm|mm|m|時間|時|分|日|ぱい|こ|かい|つ)?\s*)*\d+\s*(?:dL|mL|L|cm|mm|m|時間|時|分|日|ぱい|こ|かい|つ)?)/;

/** 1行を 部品に 分ける */
export function splitLine(line: string): Piece[] {
  const out: Piece[] = [];
  const push = (p: Piece) => {
    if (p === null) {
      if (out.length && out[out.length - 1] !== null) out.push(null);
    } else out.push(p);
  };
  for (const raw of line.split(NUM)) {
    const t = raw.trim();
    if (!t) continue;
    if (/\d/.test(t)) {
      push(t.replace(/\s+/g, ' '));
      continue;
    }
    // 記号は 言葉か 間（ま）に する
    for (const part of t.split(/([=+→（）()、。])/)) {
      const p = part.trim();
      if (!p) continue;
      if (p === '=') push('は');
      else if (p === '+') push('たす');
      else if (/^[→（）()、。]$/.test(p)) push(null);
      else push(p);
    }
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

/** 解説 ぜんぶの 部品（さいごに「こたえは ○○ なのだ」） */
export function explainPieces(ex: Explain): Piece[] {
  const out: Piece[] = [];
  for (const l of ex.lines) out.push(...splitLine(l), null);
  out.push('こたえは', ...splitLine(ex.answerText), 'なのだ');
  return out;
}

/** 部品の 音声ファイル名（文字列の ハッシュ） */
export function pieceId(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, '0');
}

/** 読み方が まちがえやすい 言い回し */
const SPECIAL: Record<string, string> = {
  '先に「時」': 'さきに、じ',
  '同じなら「分」を くらべる': 'おなじなら、ふんを くらべる',
  '長い はりが すすんだ 分だけ': 'ながい はりが すすんだ ぶんだけ',
  '昼の': 'ひるの',
  '左': 'ひだり',
  '右': 'みぎ',
};

/** 書き方・読み方の 説明では 記号を アルファベットで 読む（「L は リットルと 読むよ」） */
const LETTERS: [RegExp, string][] = [
  [/dL/g, 'ディーエル'], [/mL/g, 'エムエル'], [/cm/g, 'シーエム'], [/mm/g, 'エムエム'], [/L/g, 'エル'], [/m/g, 'エム'],
];

/** 音声合成に わたす 読み（たんいの 記号を カタカナに） */
export function toReading(text: string): string {
  if (SPECIAL[text]) return SPECIAL[text];
  if (/書くよ|読むよ/.test(text)) {
    let t = text;
    for (const [re, r] of LETTERS) t = t.replace(re, r);
    return t.replace(/「|」/g, '');
  }
  return text
    .replace(/(\d)\s+(?=[^\d\s])/g, '$1') // 「1 L」の すきまで 間が あかないように
    .replace(/dL/g, 'デシリットル')
    .replace(/mL/g, 'ミリリットル')
    .replace(/L/g, 'リットル')
    .replace(/cm/g, 'センチメートル')
    .replace(/mm/g, 'ミリメートル')
    .replace(/m/g, 'メートル')
    .replace(/「|」/g, '');
}
