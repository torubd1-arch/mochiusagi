// 保存先：この端末のブラウザの IndexedDB（データベース my-golf-coach）。外部には送らない
import { AppData } from './types';
import { addLibrary } from './library';
import { seedData } from './seed';

const DB = 'my-golf-coach';
const STORE = 'data';
const KEY = 'all';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function loadData(): Promise<AppData> {
  const db = await open();
  const raw = await new Promise<unknown>((resolve, reject) => {
    const r = db.transaction(STORE).objectStore(STORE).get(KEY);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  db.close();
  if (raw === undefined) {
    const d = seedData();
    await saveData(d);
    return d;
  }
  // 壊れていたら上書きせずに知らせる
  const parsed = AppData.safeParse(raw);
  if (!parsed.success) throw new Error('保存されたデータを読めません');
  const d = addLibrary(parsed.data);
  if (d !== parsed.data) await saveData(d);
  return d;
}

export async function saveData(d: AppData): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(d, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}
