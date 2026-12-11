// icons/icon.svg から PNG アイコンを つくる（Playwright は worlddata の ものを かりる）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', '..', 'worlddata', 'package.json'));
const { chromium } = require('playwright');
const svg = readFileSync(join(here, '..', 'icons', 'icon.svg'), 'utf8');
const browser = await chromium.launch();
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: join(here, '..', 'icons', name) });
  await page.close();
}
await browser.close();
console.log('icons OK');
