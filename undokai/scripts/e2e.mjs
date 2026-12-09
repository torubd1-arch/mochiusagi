// 画面の 通し かくにん（npm run serve の あとに 実行）
// 使い方: node scripts/e2e.mjs [URL] [スクリーンショットの ほぞん先]
// Playwright は worlddata の ものを かりる
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', '..', 'worlddata', 'package.json'));
const { chromium, devices } = require('playwright');

const BASE = process.argv[2] ?? 'http://localhost:8080/';
const SHOTS = process.argv[3] ?? join(here, '..', 'test-results');
mkdirSync(SHOTS, { recursive: true });

let fails = 0;
const ok = (c, m) => {
  console.log(`${c ? '✔' : '✘'} ${m}`);
  if (!c) fails++;
};

const browser = await chromium.launch();
async function run(device, tag, playersN) {
  const ctx = await browser.newContext({ ...devices[device], locale: 'ja-JP' });
  const page = await ctx.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => !r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && outside.push(r.url()));
  const shot = (n) => page.screenshot({ path: join(SHOTS, `${tag}-${n}.png`) });
  const noHScroll = async (w) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 1, `${tag} ${w}：横に はみ出さない（${over}px）`);
  };

  await page.goto(BASE);
  await page.locator('.logo').waitFor();
  await page.locator(`.seg button[data-n="${playersN}"]`).click();
  const inputs = page.locator('.names input');
  const nm = ['ゆい', 'パパ', 'ママ', 'じいじ'];
  for (let i = 0; i < (await inputs.count()); i++) await inputs.nth(i).fill(nm[i]);
  await shot('01-title');
  await noHScroll('タイトル');
  await page.locator('[data-act="start"]').click();

  for (let e = 0; e < 6; e++) {
    await page.locator('.ev-card').waitFor();
    const evName = await page.locator('.ev-name').innerText();
    if (e === 0 || e === 5) await shot(`02-intro-${e}`);
    await noHScroll(`${evName} せつめい`);
    await page.locator('[data-act="go"]').click();
    await page.locator('#stage').waitFor();
    let taps = 0;
    let shotMid = false;
    const t0 = Date.now();
    while (!(await page.locator('.overlay.result').count())) {
      const btn = page.locator('.actions button.act.main:not([disabled]), .actions button.act:not([disabled]):not(.cpu)').first();
      if (await btn.count()) {
        await btn.click();
        taps++;
        if (!shotMid && taps >= 3) {
          await page.waitForTimeout(500);
          await shot(`03-play-${e}`);
          await noHScroll(`${evName} しあい中`);
          shotMid = true;
        }
      }
      await page.waitForTimeout(150);
      if (Date.now() - t0 > 120000) throw new Error(`${evName} が おわらない`);
    }
    await page.waitForTimeout(600);
    await shot(`04-result-${e}`);
    ok(true, `${tag} ${evName}：おわった（${taps}タップ・${((Date.now() - t0) / 1000).toFixed(0)}びょう）`);
    await page.locator('[data-act="next"]').click();
  }
  await page.locator('.final').waitFor();
  await page.waitForTimeout(2500);
  await shot('05-final');
  await noHScroll('さいごの けっか');
  const pts = await page.locator('.fb b').allInnerTexts();
  ok(pts.map(Number).reduce((a, b) => a + b) === 70, `${tag} とくてんの ごうけいは 70（${pts.join(' - ')}）`);

  // きろく
  await page.locator('[data-act="title"]').click();
  await page.locator('.logo').waitFor();
  await page.locator('[data-act="records"]').click();
  await page.locator('.sheet').waitFor();
  ok((await page.locator('.games li').count()) === 1, `${tag} さいきんの しあいに 1けん`);
  await shot('06-records');
  await page.locator('[data-act="close"]').click();

  ok(outside.length === 0, `${tag} 外への 通信なし${outside.length ? '：' + outside.slice(0, 3).join(' ') : ''}`);
  ok(errors.length === 0, `${tag} コンソールの エラーなし${errors.length ? '：' + errors.slice(0, 5).join(' / ') : ''}`);
  await ctx.close();
}

await run('iPhone 13', 'iphone13', 1);
await run('iPhone SE', 'iphonese', 3);
await browser.close();
console.log(fails ? `\n✘ ${fails}こ しっぱい` : '\n✔ ぜんぶ OK');
process.exit(fails ? 1 : 0);
