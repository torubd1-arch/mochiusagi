// 画面の通し確認（iPhone の大きさ）。npm run build && npm run preview のあとに実行する
// 使い方: node scripts/e2e.mjs [URL] [スクリーンショットの保存先]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', '..', 'worlddata', 'package.json'));
const { chromium, devices } = require('playwright');

const BASE = process.argv[2] ?? 'http://localhost:4174/';
const SHOTS = process.argv[3] ?? join(here, '..', 'test-results', 'shots');
mkdirSync(SHOTS, { recursive: true });

let fails = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '✔' : '✘'} ${msg}`);
  if (!cond) fails++;
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true, locale: 'ja-JP' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: false });
const noHScroll = async (where) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(over <= 1, `${where}：横にはみ出していない（${over}px）`);
};

// 1. はじめての村
await page.goto(BASE);
await page.getByText('さいしょの なかまを むかえる').waitFor();
await shot('01-empty-village');
await noHScroll('はじめての村');

// 2. サンプルをよぶ
await page.goto(BASE + '#/settings');
await page.getByTestId('load-sample').click();
await page.getByText('サンプルの 10にんが 来たよ').waitFor();
await page.goto(BASE + '#/');
await page.getByTestId('population').waitFor();
ok((await page.getByTestId('population').innerText()).includes('10'), '村人の数が 10');
await page.waitForTimeout(400);
await shot('02-village');
await page.screenshot({ path: join(SHOTS, '02-village-full.png'), fullPage: true });
await noHScroll('村');

// 3. ずかん
await page.getByTestId('facility-zukan').click();
await page.getByTestId('plush-card').first().waitFor();
ok((await page.getByTestId('plush-card').count()) === 10, 'ずかんに 10まい');
await page.waitForTimeout(300);
await shot('03-zukan');
await noHScroll('ずかん');
await page.getByRole('button', { name: '名前じゅん' }).click();
ok((await page.getByTestId('plush-card').first().innerText()).includes('くまお'), '名前じゅんの先頭は くまお');
await page.getByRole('button', { name: 'しゅるいべつ' }).click();
await shot('03b-zukan-species');

// 4. プロフィール
await page.goto(BASE + '#/zukan/sample-kumakichi');
await page.getByTestId('detail-name').waitFor();
await page.waitForTimeout(300);
await shot('04-detail');
await page.screenshot({ path: join(SHOTS, '04-detail-full.png'), fullPage: true });
ok(await page.getByText('お父さん').first().isVisible(), 'くまきちの なかよしに お父さん');
await noHScroll('プロフィール');

// 5. なかよしマップ
await page.goto(BASE + '#/map');
await page.locator('.pnode').first().waitFor();
await page.waitForTimeout(800);
ok((await page.locator('.pnode').count()) === 10, 'マップに 10にん');
ok((await page.locator('.react-flow__edge').count()) === 9, 'マップに 線 9本');
await shot('05-map');
await page.getByRole('button', { name: '家けいず' }).click();
await page.waitForTimeout(700);
await shot('05b-map-family');
await page.getByRole('button', { name: 'この子 中心' }).click();
await page.waitForTimeout(700);
await shot('05c-map-focus');
await page.getByRole('button', { name: 'ぜんいん' }).click();
await page.waitForTimeout(500);

// 6. かんけいを作る（ぱんちゃん と ももちゃん を 親友に）
await page.getByTestId('connect-btn').click();
await page.locator('.pnode', { hasText: 'ぱんちゃん' }).click();
await page.locator('.pnode', { hasText: 'ももちゃん' }).click();
await page.getByTestId('rel-sentence').waitFor();
await page.getByRole('button', { name: '親友', exact: true }).click();
await shot('06-relation-editor');
await page.getByTestId('save-relation').click();
await page.getByText('親友に なったよ').waitFor();
await page.waitForTimeout(600);
await shot('06b-hearts');
await page.locator('.celebrate').click();
await page.waitForTimeout(300);
ok((await page.locator('.react-flow__edge').count()) === 10, '線が 10本に ふえた');

// 位置の保存：1人をドラッグして、ページを読みなおしても同じ位置
const node = page.locator('.react-flow__node', { hasText: 'ふわり' });
const b1 = await node.boundingBox();
await page.mouse.move(b1.x + b1.width / 2, b1.y + 30);
await page.mouse.down();
await page.mouse.move(b1.x + b1.width / 2 + 40, b1.y + 70, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(400);
const tf1 = await node.getAttribute('style');
await page.reload();
await page.locator('.pnode').first().waitFor();
await page.waitForTimeout(800);
const tf2 = await page.locator('.react-flow__node', { hasText: 'ふわり' }).getAttribute('style');
ok(tf1?.match(/translate\([^)]+\)/)?.[0] === tf2?.match(/translate\([^)]+\)/)?.[0], 'うごかした位置が 読みなおしても のこる');

// 画像ほぞん（ダウンロード）
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /がぞうほぞん/ }).click()]);
ok(dl.suggestedFilename().endsWith('.png'), `相関図の がぞう（${dl.suggestedFilename()}）`);
await dl.saveAs(join(SHOTS, '07-map-export.png'));

// 7. おまかせ ていあん
await page.goto(BASE + '#/map/suggest');
await page.getByTestId('suggestion').first().waitFor();
await page.waitForTimeout(600);
await shot('08-suggest');
const before = await page.getByTestId('suggestion').count();
await page.getByTestId('suggestion').first().getByRole('button', { name: 'OK' }).click();
await page.waitForTimeout(500);
if (await page.locator('.celebrate').count()) await page.locator('.celebrate').click();
ok((await page.getByTestId('suggestion').count()) === before - 1, 'OK した ていあんが きえた');

// 8. 新しいなかまを むかえる（しゃしんつき）
await page.goto(BASE + '#/zukan/new');
await page.getByTestId('photo-input').setInputFiles(join(here, '..', 'public', 'icons', 'icon-512.png'));
await page.locator('.photo-slot').first().waitFor();
await page.getByLabel('名前').fill('もふたろう');
await page.getByRole('button', { name: 'クマ' }).first().click();
await shot('09-edit');
await page.getByTestId('save-plush').click();
await page.getByText('ようこそ、もふたろう！').waitFor();
await page.waitForTimeout(1500);
await shot('10-welcome');
await page.locator('.celebrate').click();
await page.getByTestId('detail-name').waitFor();
ok((await page.getByTestId('detail-name').innerText()) === 'もふたろう', 'もふたろうの プロフィールへ');
ok((await page.locator('.hero-no').innerText()).includes('No.11'), '村人ばんごう No.11');

// 名前を変えても関係が残る
await page.goto(BASE + '#/zukan/sample-kumakichi');
await page.getByTestId('detail-name').waitFor();
const relBefore = await page.locator('.rel-list li').count();
await page.goto(BASE + '#/zukan/sample-kumakichi/edit');
await page.getByLabel('名前').fill('くまのすけ');
await page.getByTestId('save-plush').click();
await page.getByTestId('detail-name').waitFor();
ok((await page.getByTestId('detail-name').innerText()) === 'くまのすけ', '名前が かわった');
ok(relBefore >= 3 && (await page.locator('.rel-list li').count()) === relBefore, `名前を かえても かんけいは ${relBefore}この まま`);

// 9. バックアップ → サンプルをけす → もどす
await page.goto(BASE + '#/settings');
const [bk] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-btn').click()]);
const zipPath = join(SHOTS, bk.suggestedFilename());
await bk.saveAs(zipPath);
ok(bk.suggestedFilename().endsWith('.zip'), `バックアップ（${bk.suggestedFilename()}）`);
await page.getByTestId('village-name-input').fill('ふわふわ村');
await page.getByRole('button', { name: 'かえる' }).click();
await page.getByTestId('clear-sample').click();
await page.getByRole('button', { name: 'けす', exact: true }).click();
await page.getByText('かえったよ').waitFor();
await page.goto(BASE + '#/');
ok((await page.getByTestId('population').innerText()).includes('1'), 'サンプルを けすと 1にん（もふたろう）');
ok((await page.getByTestId('village-name').innerText()) === 'ふわふわ村', '村の名前が かわった');
await page.goto(BASE + '#/settings');
await page.getByTestId('restore-input').setInputFiles(zipPath);
await page.getByText('バックアップから もどしますか？').waitFor();
await shot('11-restore-confirm');
await page.getByRole('button', { name: 'もどす', exact: true }).click();
await page.getByText('バックアップから もどしたよ').waitFor();
await page.goto(BASE + '#/');
ok((await page.getByTestId('population').innerText()).includes('11'), 'もどすと 11にん');

// 10. 読みなおしても のこる
await page.reload();
await page.getByTestId('population').waitFor();
ok((await page.getByTestId('population').innerText()).includes('11'), '読みなおしても 11にん');

// 11. じゅんびちゅう の しせつ
await page.getByTestId('facility-shinbun').click();
await page.getByText('ただいま じゅんびちゅう').waitFor();
await shot('12-soon');

// 12. オフライン（Service Worker のキャッシュ）
await page.goto(BASE);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForTimeout(800);
await ctx.setOffline(true);
await page.reload();
await page.getByTestId('population').waitFor({ timeout: 8000 }).catch(() => undefined);
ok(await page.getByTestId('population').isVisible().catch(() => false), 'オフラインでも ひらける');
await ctx.setOffline(false);

// 13. 100にん（写真なし）でも ずかん・マップが 表示できる
await page.goto(BASE);
await page.evaluate(async () => {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('nuigurumi-mura');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const tx = db.transaction(['plushies', 'relations'], 'readwrite');
  const now = new Date().toISOString();
  const kinds = ['クマ', 'ウサギ', 'ネコ', 'イヌ', 'パンダ'];
  for (let i = 0; i < 100; i++) {
    tx.objectStore('plushies').put({
      id: 'bulk-' + i, residentNo: 100 + i, createdAt: now, updatedAt: now, name: 'たくさん' + (i + 1), nickname: '', species: kinds[i % 5],
      birthday: { m: (i % 12) + 1, d: (i % 28) + 1 }, welcomeDate: { y: 2000 + (i % 25) }, welcomePlace: '', welcomeMethod: '', maker: '', size: '', memo: '',
      mainPhotoId: null, photoIds: [], favorite: false, groups: [], customFields: [],
      character: { gender: '', age: '', personality: [], likeFoods: [], dislikeFoods: [], likes: [], dislikes: [], skills: [], hobbies: [], catchphrase: '', dream: '', job: '', charmPoint: '', secret: '', free: '' },
    });
    if (i > 0) tx.objectStore('relations').put({ id: 'bulk-r' + i, from: 'bulk-' + Math.floor((i - 1) / 3), to: 'bulk-' + i, type: ['friend', 'bestFriend', 'rival'][i % 3], source: 'manual', createdAt: now });
  }
  await new Promise((res) => (tx.oncomplete = res));
});
await page.reload();
await page.getByTestId('population').waitFor();
let t0 = Date.now();
await page.goto(BASE + '#/zukan');
await page.getByTestId('plush-card').first().waitFor();
const zukanMs = Date.now() - t0;
ok((await page.getByTestId('zukan-count').innerText()).includes('111'), `ずかんに 111にん（${zukanMs}ms）`);
t0 = Date.now();
await page.goto(BASE + '#/map');
await page.locator('.pnode').first().waitFor();
const mapMs = Date.now() - t0;
ok((await page.locator('.react-flow__node').count()) === 111 && mapMs < 8000, `マップに 111にん（${mapMs}ms）`);
await page.waitForTimeout(800);
await shot('13-map-111');

ok(errors.length === 0, `コンソールの エラーなし${errors.length ? '：' + errors.slice(0, 5).join(' / ') : ''}`);
await browser.close();
console.log(fails ? `\n✘ ${fails}こ しっぱい` : '\n✔ ぜんぶ OK');
process.exit(fails ? 1 : 0);
