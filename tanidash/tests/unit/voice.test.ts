// 解説の 読み上げ：文の 分け方と、すべての 解説の 音声が そろっているか
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { explainPieces, pieceId, splitLine, toReading } from '../../src/voice/speech';
import { collectSpeech } from '../../scripts/voice-lines';

describe('読み上げの 部品', () => {
  it('数＋たんいと 言い回しに 分け、記号は 言葉か 間に する', () => {
    expect(splitLine('1 L = 10 dL')).toEqual(['1 L', 'は', '10 dL']);
    expect(splitLine('8 L と 8 L → 同じ。')).toEqual(['8 L', 'と', '8 L', null, '同じ']);
    expect(splitLine('左（1 L）')).toEqual(['左', null, '1 L']);
    expect(splitLine('60分 + 20分')).toEqual(['60分', 'たす', '20分']);
    expect(splitLine('午後 3時40分')).toEqual(['午後 3時40分']);
  });
  it('さいごは「こたえは ○○ なのだ」', () => {
    const p = explainPieces({ lines: ['1 L = 10 dL'], answerText: '10 dL' });
    expect(p.slice(-3)).toEqual(['こたえは', '10 dL', 'なのだ']);
  });
  it('たんいの 記号は カタカナで 読ませる', () => {
    expect(toReading('3 dL')).toBe('3デシリットル');
    expect(toReading('5 mL')).toBe('5ミリリットル');
    expect(toReading('2 m 30 cm')).toBe('2メートル 30センチメートル');
    expect(toReading('4 mm')).toBe('4ミリメートル');
  });
  it('ID は 文字列ごとに きまる', () => {
    expect(pieceId('1 L')).toBe(pieceId('1 L'));
    expect(pieceId('1 L')).not.toBe(pieceId('1 dL'));
  });
});

const MANIFEST = 'public/voice/manifest.json';
describe.skipIf(!existsSync(MANIFEST))('音声ファイル', () => {
  it('どの 問題の 解説も 読める（音声が そろっている）', () => {
    const ids = new Set<string>(JSON.parse(readFileSync(MANIFEST, 'utf8')).ids);
    const missing = new Set<string>();
    for (const line of collectSpeech(400)) for (const p of splitLine(line)) if (p && !ids.has(pieceId(p))) missing.add(p);
    for (const p of ['こたえは', 'なのだ']) if (!ids.has(pieceId(p))) missing.add(p);
    expect([...missing].slice(0, 20)).toEqual([]);
    for (const id of ids) expect(existsSync(`public/voice/${id}.m4a`)).toBe(true);
  });
});

describe('読み方', () => {
  it('書き方の 説明では 記号を アルファベットで 読む', () => {
    expect(toReading('「リットル」は L と 書くよ')).toBe('リットルは エル と 書くよ');
    expect(toReading('dL は「デシリットル」と 読むよ')).toBe('ディーエル はデシリットルと 読むよ');
  });
});
