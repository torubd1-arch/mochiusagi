// バックアップ（ZIP）の書き出しと読みこみ。形式は docs/DESIGN.md の「バックアップ形式」
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import type { Draw, MediaRecord, Memory, Plush, QuizPlay, Relation, VillageEvent, Voice } from './types';
import type { VillageDump } from './db';

export const BACKUP_FORMAT = 'nuigurumi-backup';
/** 2：思い出・できごと・声・クイズ・ルーレットを足した（1 も読める） */
export const BACKUP_VERSION = 2;

export interface MediaMeta {
  id: string;
  kind: MediaRecord['kind'];
  mime: string;
  width?: number;
  height?: number;
  createdAt: string;
  isSample?: boolean;
  file: string;
  thumbFile?: string;
  /** サムネイルの 形（版 2 から。ないときは ファイル名から きめる） */
  thumbMime?: string;
}

export interface Manifest {
  format: string;
  version: number;
  createdAt: string;
  app: string;
  counts: { plushies: number; relations: number; media: number; memories?: number; voices?: number };
  files: Record<string, string>; // ファイル名 → SHA-256
}

export type BackupData = VillageDump;

function extOf(mime: string): string {
  if (mime.includes('jpeg')) return 'jpg';
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('svg')) return 'svg';
  if (mime.includes('mp4') || mime.includes('aac')) return 'm4a';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('ogg')) return 'ogg';
  return 'bin';
}

/** ファイル名の 拡張子から 形を きめる（古い バックアップ用） */
function mimeOfFile(name: string): string {
  if (name.endsWith('.svg')) return 'image/svg+xml';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function blobBytes(b: Blob): Promise<Uint8Array> {
  return new Uint8Array(await b.arrayBuffer());
}

/** バックアップを作る（設定のうち、端末ごとの状態は入れない） */
export async function buildBackup(data: BackupData, now = new Date()): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const metas: MediaMeta[] = [];
  for (const m of data.media) {
    const file = `media/${m.id}.${extOf(m.mime)}`;
    files[file] = await blobBytes(m.blob);
    let thumbFile: string | undefined;
    if (m.thumb) {
      thumbFile = `media/${m.id}.thumb.${extOf(m.thumb.type || m.mime)}`;
      files[thumbFile] = await blobBytes(m.thumb);
    }
    metas.push({ id: m.id, kind: m.kind, mime: m.mime, width: m.width, height: m.height, createdAt: m.createdAt, isSample: m.isSample, file, thumbFile, thumbMime: m.thumb ? m.thumb.type || m.mime : undefined });
  }
  const settings = data.settings.filter((s) => s.key !== 'lastBackupAt' && s.key !== 'dirtySinceBackup');
  const json = {
    plushies: data.plushies,
    relations: data.relations,
    media: metas,
    settings,
    memories: data.memories,
    events: data.events,
    voices: data.voices,
    quizPlays: data.quizPlays,
    draws: data.draws,
  };
  files['data.json'] = strToU8(JSON.stringify(json));
  const hashes: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(files)) hashes[name] = await sha256(bytes);
  const manifest: Manifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    app: 'ぬいぐるみ村',
    counts: { plushies: data.plushies.length, relations: data.relations.length, media: data.media.length, memories: data.memories.length, voices: data.voices.length },
    files: hashes,
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  // しゃしん・音声はもともと圧縮されているので、data.json だけ圧縮する
  const entries: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  for (const [name, bytes] of Object.entries(files)) entries[name] = [bytes, { level: name.endsWith('.json') ? 6 : 0 }];
  return zipSync(entries);
}

export class BackupError extends Error {}

export interface ParsedBackup {
  manifest: Manifest;
  data: BackupData;
  /** 直した点（つながらない関係を外した、など） */
  notes: string[];
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** バックアップを読む。すべて確かめてから返す（ここではまだ保存しない） */
export async function parseBackup(bytes: Uint8Array): Promise<ParsedBackup> {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new BackupError('ZIP ファイルとして 読めませんでした');
  }
  if (!files['manifest.json'] || !files['data.json']) throw new BackupError('ぬいぐるみ村の バックアップでは ないようです');
  let manifest: Manifest;
  let json: Record<string, unknown>;
  try {
    manifest = JSON.parse(strFromU8(files['manifest.json']));
    json = JSON.parse(strFromU8(files['data.json']));
  } catch {
    throw new BackupError('バックアップの 中みが こわれています');
  }
  if (manifest.format !== BACKUP_FORMAT) throw new BackupError('ぬいぐるみ村の バックアップでは ないようです');
  if (typeof manifest.version !== 'number' || manifest.version > BACKUP_VERSION) {
    throw new BackupError('新しい 形の バックアップです。アプリを 新しくしてから 読みこんでください');
  }
  for (const [name, hash] of Object.entries(manifest.files ?? {})) {
    const f = files[name];
    if (!f) throw new BackupError(`バックアップの ファイルが 足りません（${name}）`);
    if ((await sha256(f)) !== hash) throw new BackupError(`バックアップの ファイルが こわれています（${name}）`);
  }
  if (!Array.isArray(json.plushies) || !Array.isArray(json.relations) || !Array.isArray(json.media) || !Array.isArray(json.settings)) {
    throw new BackupError('バックアップの 中みが こわれています');
  }
  const notes: string[] = [];
  const plushies = (json.plushies as unknown[]).filter((p): p is Plush => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string');
  if (plushies.length !== json.plushies.length) throw new BackupError('ぬいぐるみの データが こわれています');

  const media: MediaRecord[] = [];
  for (const raw of json.media as unknown[]) {
    if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.file !== 'string') throw new BackupError('しゃしんの データが こわれています');
    const m = raw as unknown as MediaMeta;
    const body = files[m.file];
    if (!body) throw new BackupError(`しゃしん・声の ファイルが 足りません（${m.file}）`);
    const thumbBytes = m.thumbFile ? files[m.thumbFile] : undefined;
    media.push({
      id: m.id,
      kind: m.kind === 'audio' ? 'audio' : 'photo',
      mime: m.mime,
      blob: new Blob([body as BlobPart], { type: m.mime }),
      thumb: thumbBytes ? new Blob([thumbBytes as BlobPart], { type: m.thumbMime || mimeOfFile(m.thumbFile!) }) : undefined,
      width: m.width,
      height: m.height,
      createdAt: m.createdAt,
      isSample: m.isSample,
    });
  }
  const mediaIds = new Set(media.map((m) => m.id));
  const ids = new Set(plushies.map((p) => p.id));
  if (ids.size !== plushies.length) throw new BackupError('同じ id の ぬいぐるみが います');

  // しゃしんがない参照は外す（データは残す）
  let missingPhotos = 0;
  for (const p of plushies) {
    if (p.mainPhotoId && !mediaIds.has(p.mainPhotoId)) {
      p.mainPhotoId = null;
      missingPhotos++;
    }
    const before = p.photoIds?.length ?? 0;
    p.photoIds = (p.photoIds ?? []).filter((id) => mediaIds.has(id));
    missingPhotos += before - p.photoIds.length;
  }
  if (missingPhotos) notes.push(`見つからない しゃしん ${missingPhotos}まいを 外しました`);

  const relations = (json.relations as unknown[]).filter((r): r is Relation => isObj(r) && typeof r.id === 'string' && typeof r.from === 'string' && typeof r.to === 'string');
  const okRels = relations.filter((r) => ids.has(r.from) && ids.has(r.to) && r.from !== r.to);
  if (okRels.length !== json.relations.length) notes.push(`あいてが いない かんけい ${json.relations.length - okRels.length}こを 外しました`);

  const settings = (json.settings as unknown[]).filter((s): s is { key: string; value: unknown } => isObj(s) && typeof s.key === 'string');

  // ── フェーズ2のデータ（版 1 のバックアップには ないので 空にする） ──
  const list = (k: string): Record<string, unknown>[] => {
    const v = json[k];
    if (v === undefined) return [];
    if (!Array.isArray(v) || !v.every((x) => isObj(x) && typeof x.id === 'string')) throw new BackupError('バックアップの 中みが こわれています');
    return v as Record<string, unknown>[];
  };
  const onlyIds = (xs: unknown) => (Array.isArray(xs) ? xs.filter((x): x is string => typeof x === 'string') : []);
  let lostLinks = 0;
  const memories = list('memories').map((raw) => {
    const m = raw as unknown as Memory;
    const photos = onlyIds(m.photoIds);
    const who = onlyIds(m.plushIds);
    const okPhotos = photos.filter((id) => mediaIds.has(id));
    const okWho = who.filter((id) => ids.has(id));
    lostLinks += photos.length - okPhotos.length + who.length - okWho.length;
    return { ...m, date: isObj(m.date) ? m.date : {}, photoIds: okPhotos, plushIds: okWho, title: String(m.title ?? ''), comment: String(m.comment ?? ''), eventType: String(m.eventType ?? '') } as Memory;
  });
  const events = list('events').map((raw) => {
    const e = raw as unknown as VillageEvent;
    const who = onlyIds(e.plushIds);
    const okWho = who.filter((id) => ids.has(id));
    lostLinks += who.length - okWho.length;
    return { ...e, date: isObj(e.date) ? e.date : {}, plushIds: okWho, title: String(e.title ?? ''), comment: String(e.comment ?? '') } as VillageEvent;
  });
  if (lostLinks) notes.push(`思い出の 中の 見つからない しゃしん・ぬいぐるみ ${lostLinks}こを 外しました`);
  const allVoices = list('voices') as unknown as Voice[];
  const voices = allVoices.filter((v) => ids.has(v.plushId) && mediaIds.has(v.mediaId));
  if (voices.length !== allVoices.length) notes.push(`あいてが いない 声 ${allVoices.length - voices.length}こを 外しました`);
  const quizPlays = list('quizPlays') as unknown as QuizPlay[];
  const draws = list('draws') as unknown as Draw[];

  return { manifest, data: { plushies, relations: okRels, media, settings, memories, events, voices, quizPlays, draws }, notes };
}

/** バックアップのファイル名（例：nuigurumi-mura-2026-12-06.zip） */
export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `nuigurumi-mura-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.zip`;
}

/** バックアップをすすめるか（変更があって、14 日以上たった、またはまだ 1 回もしていない） */
export function shouldRemindBackup(lastBackupAt: string | null, dirty: boolean, plushCount: number, now = new Date()): boolean {
  if (!dirty || plushCount === 0) return false;
  if (!lastBackupAt) return true;
  return now.getTime() - new Date(lastBackupAt).getTime() > 14 * 86400000;
}
