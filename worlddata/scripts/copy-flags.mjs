// 国旗 SVG（flag-icons, MIT License）を public/flags/ にコピーする。
// 国の一覧は生成済みの public/data/countries.json から読む。
import { readFileSync, mkdirSync, copyFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const countries = JSON.parse(readFileSync(join(root, 'public/data/countries.json'), 'utf8'));
const src = join(root, 'node_modules/flag-icons/flags/4x3');
const dest = join(root, 'public/flags');
mkdirSync(dest, { recursive: true });
let total = 0;
const missing = [];
for (const c of countries) {
  const f = join(src, `${c.iso2.toLowerCase()}.svg`);
  if (!existsSync(f)) { missing.push(c.iso3); continue; }
  copyFileSync(f, join(dest, `${c.iso3}.svg`));
  total += statSync(f).size;
}
copyFileSync(join(root, 'node_modules/flag-icons/LICENSE'), join(dest, 'LICENSE-flag-icons.txt'));
console.log(`国旗 ${countries.length - missing.length} 件をコピー（${(total / 1024).toFixed(0)} KB）`);
if (missing.length) { console.error('国旗が見つからない:', missing.join(', ')); process.exit(1); }
