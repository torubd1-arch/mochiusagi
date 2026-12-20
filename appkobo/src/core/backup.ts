// バックアップ（JSON）。画像も base64 で 1つのファイルに入れて、紐づけごと復元できるようにする。
import { isKind, isUuid, normalize } from './normalize';
import type { Kind, Rec, State } from './types';
import { allRecs } from './ops';

export const BACKUP_APP = 'app-kobo';
export const BACKUP_FORMAT = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  records: { id: string; kind: Kind; data: unknown; updatedAt: string }[];
  /** 画像 ID → base64（data URL ではなく 中身だけ） */
  images: Record<string, { mime: string; base64: string }>;
}

export function makeBackup(s: State, images: Record<string, { mime: string; base64: string }>, exportedAt: string): BackupFile {
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt,
    records: allRecs(s).map((r) => ({ id: r.id, kind: r.kind, data: r.data, updatedAt: r.updatedAt })),
    images,
  };
}

export class BackupError extends Error {}

export interface ParsedBackup {
  exportedAt: string;
  recs: Rec[];
  images: Record<string, { mime: string; base64: string }>;
  /** 読めずに とばした 記録の数 */
  skipped: number;
}

/** バックアップを読む。ほかのアプリのファイル・新しすぎる形式は はじく */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('JSON として読めません。マイアプリ工房のバックアップファイルを選んでください。');
  }
  const o = raw as Partial<BackupFile>;
  if (!o || typeof o !== 'object' || o.app !== BACKUP_APP) throw new BackupError('マイアプリ工房のバックアップではありません。');
  if (typeof o.format !== 'number' || o.format > BACKUP_FORMAT) throw new BackupError('新しい版のアプリで作られたバックアップです。アプリを更新してから読みこんでください。');
  if (!Array.isArray(o.records)) throw new BackupError('バックアップの中身が壊れています（records がありません）。');
  const recs: Rec[] = [];
  let skipped = 0;
  for (const r of o.records) {
    const kind = (r as { kind?: unknown })?.kind;
    const data = isKind(kind) ? normalize(kind, (r as { data?: unknown }).data) : null;
    if (!isKind(kind) || !data) {
      skipped++;
      continue;
    }
    recs.push({ id: data.id, kind, data, deleted: false, updatedAt: data.updatedAt } as Rec);
  }
  const images: ParsedBackup['images'] = {};
  if (o.images && typeof o.images === 'object') {
    for (const [id, v] of Object.entries(o.images)) {
      if (isUuid(id) && v && typeof v.base64 === 'string' && /^image\//.test(String(v.mime))) images[id.toLowerCase()] = { mime: v.mime, base64: v.base64 };
    }
  }
  return { exportedAt: typeof o.exportedAt === 'string' ? o.exportedAt : '', recs, images, skipped };
}

export interface ImportPlan {
  /** 端末にない（新しく 追加される） */
  added: Rec[];
  /** 同じ ID が 端末にあり、中身が ちがう */
  conflicts: Rec[];
  /** 同じ ID で 中身も 同じ */
  same: number;
}

/** 取りこみの計画。端末のデータは この時点では 変えない */
export function planImport(s: State, b: ParsedBackup): ImportPlan {
  const plan: ImportPlan = { added: [], conflicts: [], same: 0 };
  const maps: Record<Kind, Map<string, unknown>> = { app: s.apps, idea: s.ideas, common: s.commons, inbox: s.inbox, image: s.images };
  for (const r of b.recs) {
    const cur = maps[r.kind].get(r.id);
    if (!cur) plan.added.push(r);
    else if (JSON.stringify(cur) === JSON.stringify(r.data)) plan.same++;
    else plan.conflicts.push(r);
  }
  return plan;
}

/**
 * 取りこむ記録。mode = 'add'：新しいものだけ追加（端末のデータは変えない）、'overwrite'：同じ ID も バックアップの内容で上書き。
 * どちらの場合も、バックアップに ない 端末のデータは 消さない。上書きした記録は 更新日時を 今にして、ほかの端末にも 伝わるようにする。
 */
export function importRecs(plan: ImportPlan, mode: 'add' | 'overwrite', now: string): Rec[] {
  const touch = (r: Rec): Rec => ({ ...r, updatedAt: now, data: { ...r.data, updatedAt: now } } as Rec);
  return mode === 'add' ? [...plan.added] : [...plan.added, ...plan.conflicts.map(touch)];
}
