// テスト用：生成済みの実データ（public/data）を読み込む。テスト用ダミーデータは tests/unit/fixtures に分離。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSet } from '../../src/data/dataset';

const dir = join(__dirname, '../../public/data');
const read = (n: string) => JSON.parse(readFileSync(join(dir, n), 'utf8'));

let ds: DataSet | null = null;
export function realData(): DataSet {
  if (!ds) ds = new DataSet({ meta: read('meta.json'), countries: read('countries.json'), stats: read('stats.json'), values: read('values.json') });
  return ds;
}
export function rawJson(name: string) {
  return read(name);
}
