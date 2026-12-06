// アイコン（public/icons/*.png）を scripts/icon.svg から作る。
// Playwright は worlddata の node_modules のものを使う（このフォルダには入れていない）
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', '..', 'worlddata', 'package.json'));
const { chromium } = require('playwright');
const svg = readFileSync(join(here, 'icon.svg'), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: join(here, '..', 'public', 'icons', name), clip: { x: 0, y: 0, width: size, height: size } });
}
await browser.close();
console.log('アイコンを作りました');
