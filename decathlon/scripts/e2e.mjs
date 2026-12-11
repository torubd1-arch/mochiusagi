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

/** 1しゅもく ぶん、ボタンや サイコロを おして すすめる */
async function playEvent(page, tag, e, shot, noHScroll) {
  const t0 = Date.now();
  let taps = 0;
  let shotMid = false;
  for (;;) {
    if (await page.locator('.overlay.result').count()) {
      if (await page.locator('.result-card [data-act="next"]').isVisible()) {
        const label = await page.locator('.result-card [data-act="next"]').innerText();
        if (!label.includes('ばん')) return { taps, sec: (Date.now() - t0) / 1000, label };
        await page.locator('.result-card [data-act="next"]').click();
      }
      await page.waitForTimeout(200);
      continue;
    }
    if (await page.locator('.actions .cpu').count()) {
      await page.waitForTimeout(300);
      continue;
    }
    const main = page.locator('.actions button.act.main:not([disabled])').first();
    const die = page.locator('.tray .die.tap:not([disabled])').first();
    const any = page.locator('.actions button.act:not([disabled]):not(.quiet)').first();
    // えらべる サイコロは ぴょこぴょこ うごき つづけるので、止まるのを またずに おす
    const tapDie = () => die.click({ force: true, timeout: 2000 }).catch(() => {});
    if (await main.count()) {
      // えらべる サイコロが あって まだ えらんで いないなら えらぶ
      if ((await die.count()) && !(await page.locator('.tray .die.keep').count())) await tapDie();
      else await main.click();
      taps++;
    } else if (await die.count()) {
      await tapDie();
      taps++;
    } else if (await any.count()) {
      await any.click();
      taps++;
    }
    if (!shotMid && taps >= 3) {
      await page.waitForTimeout(600);
      await shot(`03-play-${String(e).padStart(2, '0')}`);
      await noHScroll(`しゅもく${e + 1} しあい中`);
      shotMid = true;
    }
    await page.waitForTimeout(120);
    if (Date.now() - t0 > 240000) throw new Error(`${tag} しゅもく${e + 1} が おわらない`);
  }
}

async function run(device, tag, { names, robot, reduced = false }) {
  const ctx = await browser.newContext({ ...devices[device], locale: 'ja-JP', reducedMotion: reduced ? 'reduce' : 'no-preference' });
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

  // まえの はんの ランキングが ひきつがれるか
  await page.addInitScript(() => {
    if (!localStorage.getItem('decathlon.records')) localStorage.setItem('decathlon_ranking_v2', JSON.stringify([{ name: 'むかしの人', score: 150, date: '2026/3/8' }]));
  });
  await page.goto(BASE);
  await page.locator('.logo').waitFor();
  await page.locator(`.seg button[data-n="${names.length}"]`).click();
  const inputs = page.locator('.names input');
  for (let i = 0; i < (await inputs.count()); i++) await inputs.nth(i).fill(names[i]);
  const robotOn = (await page.locator('[data-act="robot"]').count()) && (await page.locator('[data-act="robot"].on').count());
  if (!!robotOn !== robot && (await page.locator('[data-act="robot"]').count())) await page.locator('[data-act="robot"]').click();
  if (robot) await page.locator('.seg button[data-level="hard"]').click();
  await shot('01-title');
  await noHScroll('タイトル');
  await page.locator('[data-act="start"]').click();

  for (let e = 0; e < 10; e++) {
    await page.locator('.ev-card').waitFor();
    const evName = await page.locator('.ev-name').innerText();
    await shot(`02-intro-${String(e).padStart(2, '0')}`);
    await noHScroll(`${evName} せつめい`);
    await page.locator('[data-act="go"]').click();
    await page.locator('#stage').waitFor();
    const r = await playEvent(page, tag, e, shot, noHScroll);
    await page.waitForTimeout(400);
    await shot(`04-result-${String(e).padStart(2, '0')}`);
    ok(true, `${tag} ${evName}：おわった（${r.taps}タップ・${r.sec.toFixed(0)}びょう）`);
    await page.locator('.result-card [data-act="next"]').click();
  }
  await page.locator('.final').waitFor();
  await page.waitForTimeout(2500);
  await shot('05-final');
  await noHScroll('さいごの けっか');
  const n = names.length + (robot ? 1 : 0);
  ok((await page.locator('.fb').count()) === n, `${tag} さいごの けっかに ${n}人`);

  await page.locator('[data-act="records"]').click();
  await page.locator('.sheet').waitFor();
  const rows = await page.locator('.ranking li').allInnerTexts();
  ok(rows.some((t) => t.includes('むかしの人')), `${tag} まえの はんの ランキングを ひきついだ`);
  ok(rows.length === Math.min(10, 1 + names.length), `${tag} ランキングに 人だけ のる（${rows.length}けん）`);
  await shot('06-records');
  await page.locator('[data-act="close"]').click();

  ok(outside.length === 0, `${tag} 外への 通信なし${outside.length ? '：' + outside.slice(0, 3).join(' ') : ''}`);
  ok(errors.length === 0, `${tag} コンソールの エラーなし${errors.length ? '：' + errors.slice(0, 5).join(' / ') : ''}`);
  await ctx.close();
}

await run('iPhone 13', 'iphone13', { names: ['ゆい'], robot: true });
await run('iPhone SE', 'iphonese', { names: ['ゆい', 'パパ', 'ママ'], robot: false, reduced: true });
await browser.close();
console.log(fails ? `\n✘ ${fails}こ しっぱい` : '\n✔ ぜんぶ OK');
process.exit(fails ? 1 : 0);
