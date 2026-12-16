// localStorage への保存・読み出し・バックアップ
import { APP_ID, emptyData, SCHEMA_VERSION, validate, type SaveData } from './data';

export const STORAGE_KEY = 'tanidash.v1';

export function load(): { data: SaveData; error: string | null } {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { data: emptyData(), error: 'この ブラウザでは データを ほぞん できません（プライベートモードなど）。' };
  }
  if (!raw) return { data: emptyData(), error: null };
  try {
    return { data: validate(JSON.parse(raw)), error: null };
  } catch (e) {
    // こわれたデータは 消さずに 別名で のこす
    try {
      localStorage.setItem(`${STORAGE_KEY}.broken.${Date.now()}`, raw);
    } catch { /* noop */ }
    return { data: emptyData(), error: `ほぞんデータを 読めませんでした（${(e as Error).message}）。` };
  }
}

/** 保存。失敗したら false（画面で知らせる） */
export function save(data: SaveData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function exportJson(data: SaveData): string {
  const { inProgress: _ip, ...rest } = data;
  void _ip;
  return JSON.stringify({ ...rest, app: APP_ID, schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), inProgress: null }, null, 2);
}

/** バックアップの読みこみ（検証してから置きかえる） */
export function importJson(text: string): SaveData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('JSON ファイルとして 読めません');
  }
  const d = validate(raw);
  d.inProgress = null;
  return d;
}
