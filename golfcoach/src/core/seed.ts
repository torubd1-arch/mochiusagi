// 初めて開いたときのデータ：指定された3人のコーチと、標準の資料
import { addLibrary } from './library';
import { emptyData } from './ops';
import type { AppData } from './types';

export function seedData(): AppData {
  const d = emptyData();
  return addLibrary({ ...d, settings: { ...d.settings, library: 0 } });
}
