// 解説の 読み上げ音声を 作る（開発用。アプリの 中では 音声合成しない）。
// 使い方：手元で VOICEVOX ENGINE を 起動してから `npm run voice`（ENGINE の 場所は VOICEVOX_URL、既定 http://127.0.0.1:50021）
// 出力：public/voice/<id>.m4a と public/voice/manifest.json。すでに ある ファイルは 作りなおさない（--force で 作りなおす）
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pieceId, splitLine, toReading } from '../src/voice/speech';
import { collectSpeech } from './voice-lines';
import { lessonLines } from '../src/learn/lessons';

const ENGINE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const OUT = 'public/voice';
const SPEAKER_NAME = 'ずんだもん';
const STYLE_NAME = 'ノーマル';
const force = process.argv.includes('--force');

async function speakerId(): Promise<number> {
  const list = (await (await fetch(`${ENGINE}/speakers`)).json()) as { name: string; styles: { name: string; id: number }[] }[];
  const sp = list.find((s) => s.name === SPEAKER_NAME);
  const st = sp?.styles.find((s) => s.name === STYLE_NAME) ?? sp?.styles[0];
  if (!st) throw new Error(`${SPEAKER_NAME} が 見つかりません`);
  return st.id;
}

async function synth(text: string, id: number): Promise<Buffer> {
  const q = await fetch(`${ENGINE}/audio_query?speaker=${id}&text=${encodeURIComponent(text)}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query ${q.status}: ${text}`);
  const query = (await q.json()) as Record<string, unknown>;
  // 子ども向けに すこし ゆっくり。前後の 無音は みじかく（つなげるので）
  Object.assign(query, { speedScale: 0.95, prePhonemeLength: 0.05, postPhonemeLength: 0.05 });
  const w = await fetch(`${ENGINE}/synthesis?speaker=${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) });
  if (!w.ok) throw new Error(`synthesis ${w.status}: ${text}`);
  return Buffer.from(await w.arrayBuffer());
}

async function main() {
  // 部品を あつめる（問題を たくさん 作って 出てくる 文を すべて 分ける）
  const pieces = new Set<string>(['こたえは', 'なのだ']);
  for (const line of collectSpeech(Number(process.env.VOICE_TRIES ?? 20000))) for (const p of splitLine(line)) if (p) pieces.add(p);
  // まなぶの 文は 文 まるごとで 1つ（読みを 指定できる）
  // 読みの 空白は 間（ま）に なるので つめる（文の 区切りは 「、」「。」で）
  const readings = new Map<string, string>();
  for (const l of lessonLines()) {
    pieces.add(l.text);
    readings.set(l.text, (l.read ?? toReading(l.text)).replace(/[ \u3000]+/g, ''));
  }
  console.log(`部品：${pieces.size} 個`);

  mkdirSync(OUT, { recursive: true });
  const id = await speakerId();
  const ids = new Set<string>();
  const tmp = join(tmpdir(), 'tanidash-voice.wav');
  let made = 0;
  for (const p of [...pieces].sort()) {
    const pid = pieceId(p);
    if (ids.has(pid)) throw new Error(`ID が かさなりました：${p}`);
    ids.add(pid);
    const file = join(OUT, `${pid}.m4a`);
    if (existsSync(file) && !force) continue;
    writeFileSync(tmp, await synth(readings.get(p) ?? toReading(p), id));
    // AAC（iPhone・iPad でも 再生できる）・モノラル・小さめ
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '40k', file]);
    if (++made % 50 === 0) console.log(`  ${made} 個 作成`);
  }
  // 使わなくなった ファイルを 消す
  for (const f of readdirSync(OUT)) {
    const m = /^(.+)\.m4a$/.exec(f);
    if (m && !ids.has(m[1])) rmSync(join(OUT, f));
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ speaker: `VOICEVOX:${SPEAKER_NAME}（${STYLE_NAME}）`, ids: [...ids].sort() }));
  console.log(`作成 ${made} 個 ／ 合計 ${ids.size} 個`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
