// 解説の 読み上げを 再生する。部品の 音声（voice/<id>.m4a）を 順番に つなげて 鳴らす。
// 音声が ない 部品が ひとつでも あれば、その 解説は 読まない（とぎれとぎれに しない）。
import { sound } from '../audio/sound';
import type { Explain } from '../core/question';
import { explainPieces, pieceId, type Piece } from './speech';

interface Manifest {
  speaker: string;
  ids: string[];
}

const GAP = 0.06; // 部品の あいだ
const PAUSE = 0.28; // 「、」「→」など

let manifest: Promise<Set<string> | null> | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let playing: AudioBufferSourceNode[] = [];
let token = 0;

function loadManifest(): Promise<Set<string> | null> {
  if (!manifest) {
    manifest = fetch('./voice/manifest.json')
      .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null))
      .then((m) => (m && Array.isArray(m.ids) ? new Set(m.ids) : null))
      .catch(() => null);
  }
  return manifest;
}

function loadBuffer(ctx: AudioContext, id: string): Promise<AudioBuffer | null> {
  let p = buffers.get(id);
  if (!p) {
    p = fetch(`./voice/${id}.m4a`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((ab) => ctx.decodeAudioData(ab))
      .catch(() => {
        buffers.delete(id);
        return null;
      });
    buffers.set(id, p);
  }
  return p;
}

/** この 解説を 読める（音声が そろっている）か */
export async function canSpeak(ex: Explain): Promise<boolean> {
  const ids = await loadManifest();
  if (!ids) return false;
  return explainPieces(ex).every((p) => p === null || ids.has(pieceId(p)));
}

/** 読み上げる。前の 読み上げは 止める。読みおえたら true */
export async function speak(ex: Explain): Promise<boolean> {
  stopSpeaking();
  const my = ++token;
  const io = sound.voiceOut();
  if (!io || !(await canSpeak(ex))) return false;
  const pieces: Piece[] = explainPieces(ex);
  const bufs = await Promise.all(pieces.map((p) => (p === null ? Promise.resolve(null) : loadBuffer(io.ctx, pieceId(p)))));
  if (my !== token) return false;
  if (pieces.some((p, i) => p !== null && !bufs[i])) return false;
  if (io.ctx.state === 'suspended') await io.ctx.resume().catch(() => undefined);
  let t = io.ctx.currentTime + 0.15;
  sound.duck(true);
  for (let i = 0; i < pieces.length; i++) {
    const b = bufs[i];
    if (!b) {
      t += PAUSE;
      continue;
    }
    const src = io.ctx.createBufferSource();
    src.buffer = b;
    src.connect(io.out);
    src.start(t);
    playing.push(src);
    t += b.duration + GAP;
  }
  const end = playing[playing.length - 1];
  return new Promise((done) => {
    if (!end) {
      sound.duck(false);
      return done(false);
    }
    end.onended = () => {
      if (my === token) {
        playing = [];
        sound.duck(false);
      }
      done(my === token);
    };
  });
}

export function stopSpeaking() {
  token++;
  for (const s of playing) {
    try {
      s.stop();
    } catch {
      /* もう 止まっている */
    }
  }
  playing = [];
  sound.duck(false);
}
