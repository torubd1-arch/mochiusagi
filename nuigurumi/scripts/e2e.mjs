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

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true, locale: 'ja-JP', permissions: ['microphone'] });

// 地図の 絵（OpenStreetMap）は テストでは 白い 絵に おきかえ、外に 出る 通信を ぜんぶ きろくする
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const outside = [];
const watchOutside = (c) => {
  c.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('blob') && !u.protocol.startsWith('data')) outside.push(r.url());
  });
  return c.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ contentType: 'image/png', body: TILE }));
};
await watchOutside(ctx);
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

// ════════ フェーズ2 ════════
// P1. 村に さいきんの 思い出
await page.goto(BASE + '#/');
await page.getByTestId('population').waitFor();
ok((await page.locator('.village .mem-card').count()) === 2, '村に さいきんの 思い出 2まい');

// P2. 身分証（5 しゅるい）
await page.goto(BASE + '#/zukan/sample-momo');
await page.getByTestId('go-idcard').click();
await page.getByTestId('idcard-img').waitFor();
const styles = ['村人カード', 'パスポートふう', '学生しょうふう', 'えほんふう', 'トレカふう'];
for (let i = 0; i < styles.length; i++) {
  await page.getByRole('button', { name: styles[i] }).click();
  await page.waitForTimeout(500);
  await page.getByTestId('idcard-img').waitFor();
  await shot(`20-idcard-${i + 1}`);
}
const idSize = await page.getByTestId('idcard-img').evaluate((img) => [img.naturalWidth, img.naturalHeight]);
ok(idSize[0] === 760 && idSize[1] === 1060, `トレカふうの 大きさ ${idSize.join('x')}`);
const [idDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('idcard-save').click()]);
ok(idDl.suggestedFilename().endsWith('.png'), `みぶんしょうを がぞうで ほぞん（${idDl.suggestedFilename()}）`);
await idDl.saveAs(join(SHOTS, '20-idcard-saved.png'));
await noHScroll('みぶんしょう');

// P3. おいわい広場
await page.goto(BASE + '#/oiwai');
await page.getByTestId('cal-title').waitFor();
await page.waitForTimeout(300);
await shot('21-oiwai');
await page.screenshot({ path: join(SHOTS, '21-oiwai-full.png'), fullPage: true });
await noHScroll('おいわい広場');
await page.locator('.oiwai .felt.mint .mini-list button').first().click();
await page.getByTestId('bday-card').waitFor();
await page.waitForTimeout(300);
await shot('21b-bday-card');
ok(await page.getByTestId('bday-card').isVisible(), 'バースデーカードが できる');
await page.getByRole('button', { name: 'とじる' }).click();

// P4. 思い出アルバム：書く（しゃしん・子・地図）
await page.goto(BASE + '#/album');
await page.getByTestId('memory-card').first().waitFor();
ok((await page.getByTestId('memory-card').count()) === 4, 'アルバムに サンプルの 思い出 4こ');
await shot('22-album');
await noHScroll('アルバム');
await page.getByTestId('memory-new').click();
await page.getByLabel('タイトル').fill('こうえんで おにごっこ');
await page.getByRole('button', { name: 'おでかけ', exact: true }).click();
await page.getByTestId('memory-photo-input').setInputFiles(join(here, '..', 'public', 'icons', 'icon-512.png'));
await page.locator('.photo-slot').first().waitFor();
await page.locator('.pick', { hasText: 'ゆきちゃん' }).click();
await page.locator('.pick', { hasText: 'ももちゃん' }).click();
await page.getByLabel('ばしょ', { exact: true }).fill('みどりの こうえん');
await page.getByTestId('pick-place').click();
await page.getByTestId('picker-map').waitFor();
await page.waitForTimeout(700);
const mb = await page.getByTestId('picker-map').boundingBox();
await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
await page.waitForTimeout(300);
await shot('23-place-picker');
await page.getByTestId('place-ok').click();
await page.getByText('地図に しるしを つけたよ').waitFor();
await shot('23b-memory-edit');
await page.getByTestId('save-memory').click();
await page.getByTestId('memory-title').waitFor();
ok((await page.getByTestId('memory-title').innerText()) === 'こうえんで おにごっこ', '思い出を ほぞん');
await page.waitForTimeout(300);
await shot('24-memory-detail');
await page.goto(BASE + '#/zukan/sample-yuki');
await page.getByTestId('detail-name').waitFor();
ok((await page.locator('.detail .mem-card', { hasText: 'こうえんで おにごっこ' }).count()) === 1, 'ゆきちゃんの プロフィールに 新しい 思い出');

// P5. おでかけマップ
await page.goto(BASE + '#/odekake');
await page.getByTestId('odekake-map').waitFor();
await page.locator('.photo-pin').first().waitFor();
await page.waitForTimeout(800);
ok((await page.locator('.photo-pin').count()) === 4, `おでかけマップに ピン 4こ（${await page.locator('.photo-pin').count()}）`);
await shot('25-odekake');
await noHScroll('おでかけマップ');
await page.getByTestId('odekake-who').selectOption('sample-penta');
await page.waitForTimeout(400);
ok((await page.locator('.photo-pin').count()) === 2, 'ペンタの おでかけは 2か所');
await page.locator('.photo-pin').first().click();
await page.waitForTimeout(300);
ok((await page.locator('.odekake .felt.butter .mem-card').count()) >= 1, 'ピンを おすと その場所の 思い出');
await shot('25b-odekake-pin');

// P6. 村の れきし
await page.goto(BASE + '#/rekishi');
await page.getByTestId('tl-item').first().waitFor();
const tlAll = await page.getByTestId('tl-item').count();
ok(tlAll > 25, `れきしに ${tlAll}この できごと`);
await page.waitForTimeout(300);
await shot('26-rekishi');
await page.screenshot({ path: join(SHOTS, '26-rekishi-full.png'), fullPage: true });
await noHScroll('れきし');
ok(await page.getByText('2015年ごろ').first().isVisible(), '日付が あいまいな ものは「ごろ」');
await page.getByTestId('rekishi-who').selectOption('sample-penta');
await page.waitForTimeout(200);
const tlPenta = await page.getByTestId('tl-item').count();
ok(tlPenta > 2 && tlPenta < tlAll, `ペンタで しぼりこみ（${tlPenta}こ）`);
await page.getByTestId('rekishi-who').selectOption('');
await page.getByTestId('event-new').click();
await page.getByPlaceholder('れい：村まつりを した').fill('村まつりを した');
await page.getByTestId('save-event').click();
await page.getByText('れきしに のこしたよ').waitFor();
ok((await page.getByTestId('tl-item').count()) === tlAll + 1, 'とくべつな できごとを ついか');

// P7. ルーレット
await page.goto(BASE + '#/asobi');
await page.getByTestId('go-roulette').click();
await page.getByTestId('spin').click();
await page.getByTestId('draw-result').waitFor({ timeout: 8000 });
await page.waitForTimeout(400);
await shot('27-roulette');
await noHScroll('ルーレット');
await page.getByRole('button', { name: /おまかせ チーム分け/ }).click();
await page.getByTestId('spin').click();
await page.getByTestId('draw-result').waitFor({ timeout: 8000 });
ok((await page.locator('.team').count()) === 2, 'チーム分けで 2チーム');
const members = await page.locator('.team-member').count();
ok(members === 11, `チームに ぜんいん（${members}にん）`);
await shot('27b-teams');
await page.getByRole('button', { name: /今日の しゅやく/ }).click();
await page.getByTestId('spin').click();
await page.getByTestId('draw-result').waitFor({ timeout: 8000 });
const starName = (await page.locator('.result-one strong').innerText()).trim();
await page.waitForTimeout(500);
await page.goto(BASE + '#/');
ok((await page.getByTestId('today-star').innerText()).trim() === starName, `ルーレットの しゅやく（${starName}）が 村の 今日の しゅやくに`);

// P8. 声の ろくおん（マイクは テスト用の 音）
await page.goto(BASE + '#/zukan/sample-momo');
await page.getByTestId('voice-rec').click();
await page.getByTestId('voice-start').click();
await page.getByTestId('voice-stop').waitFor();
await page.waitForTimeout(1600);
await page.getByTestId('voice-stop').click();
await page.getByTestId('voice-save').waitFor();
await shot('28-voice-recorded');
await page.getByTestId('voice-save').click();
await page.getByText('こえを ほぞん したよ').waitFor();
ok((await page.locator('.voice-list li').count()) === 1, 'こえが 1こ ほぞん された');
await page.locator('.voice-list .iconbtn.play').click();
await page.waitForTimeout(300);

// P9. うちの子クイズ（10もん）
await page.goto(BASE + '#/asobi/quiz');
await page.getByTestId('quiz-start').waitFor();
ok(await page.getByTestId('quiz-mode-voice').isEnabled(), 'こえを ろくおんすると こえ当てが できる');
await page.getByRole('button', { name: '10もん' }).click();
await shot('29-quiz-setup');
await page.getByTestId('quiz-start').click();
let answered = 0;
for (let i = 0; i < 10; i++) {
  await page.getByTestId('quiz-q').waitFor();
  if (i === 0) await shot('29b-quiz-q');
  if (await page.getByTestId('order-item').count()) {
    const n = await page.getByTestId('order-item').count();
    for (let k = 0; k < n; k++) await page.getByTestId('order-item').nth(k).click();
    await page.getByTestId('order-ok').click();
  } else {
    await page.getByTestId('answer').first().click();
  }
  await page.getByTestId('verdict').waitFor();
  answered++;
  if (i === 0) await shot('29c-quiz-verdict');
  await page.getByTestId('quiz-next').click();
}
await page.getByTestId('quiz-score').waitFor();
const score = await page.getByTestId('quiz-score').innerText();
ok(answered === 10 && /\d+ \/ 10/.test(score), `クイズ 10もん（${score}）`);
await shot('29d-quiz-result');

// P10. フェーズ2の データも バックアップ → もどす
await page.goto(BASE + '#/settings');
const [bk2] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-btn').click()]);
const zip2 = join(SHOTS, 'phase2-' + bk2.suggestedFilename());
await bk2.saveAs(zip2);
await page.getByTestId('clear-sample').click();
await page.getByRole('button', { name: 'けす', exact: true }).click();
await page.getByText('かえったよ').waitFor();
await page.getByTestId('restore-input').setInputFiles(zip2);
await page.getByText('バックアップから もどしますか？').waitFor();
ok(await page.getByText('思い出 5こ').isVisible(), 'バックアップに 思い出 5こ');
await page.getByRole('button', { name: 'もどす', exact: true }).click();
await page.getByText('バックアップから もどしたよ').waitFor();
await page.goto(BASE + '#/zukan/sample-momo');
await page.getByTestId('detail-name').waitFor();
ok((await page.locator('.voice-list li').count()) === 1, 'もどしたあとも こえが ある');
await page.goto(BASE + '#/album');
ok((await page.getByTestId('memory-card').count()) === 5, 'もどしたあとも 思い出 5こ');

// P11. おたんじょう日の 演出（日付を 3月12日に して、べつの たんまつで）
{
  const c2 = await browser.newContext({ ...devices['iPhone 13'], locale: 'ja-JP' });
  await watchOutside(c2);
  const p2 = await c2.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.clock.setFixedTime(new Date(2026, 2, 12, 10, 0, 0));
  await p2.goto(BASE + '#/settings');
  await p2.getByTestId('load-sample').click();
  await p2.getByText('サンプルの 10にんが 来たよ').waitFor();
  await p2.goto(BASE + '#/');
  await p2.getByTestId('celebrate-btn').waitFor();
  ok(await p2.getByText('くまきちの').first().isVisible(), '3月12日は くまきちの おたんじょう日の 演出');
  await p2.getByTestId('celebrate-btn').click();
  await p2.waitForTimeout(1500);
  await p2.screenshot({ path: join(SHOTS, '30-birthday.png') });
  await p2.getByRole('button', { name: /つぎの 子/ }).click();
  await p2.getByTestId('celebrate-close').click();
  await p2.waitForTimeout(500);
  await p2.reload();
  await p2.getByTestId('population').waitFor();
  await p2.waitForTimeout(500);
  ok((await p2.getByTestId('celebrate-btn').count()) === 0, '演出は 1日 1回');
  await c2.close();
}

// P12. 新聞社：今日の 新聞が とどく・ほんとう／おはなしの 区別・とくべつごう
await page.goto(BASE + '#/');
await page.getByTestId('go-shinbun').click();
await page.getByTestId('paper').waitFor();
const paperNo1 = await page.getByTestId('paper-no').innerText();
ok((await page.getByTestId('article-real').count()) > 0, `新聞に ほんとうの ニュース（${await page.getByTestId('article-real').count()}こ）`);
ok((await page.getByTestId('article-fiction').count()) > 0, `新聞に おはなし ニュース（${await page.getByTestId('article-fiction').count()}こ）`);
ok((await page.locator('.article.fiction .ktag.fiction').count()) === (await page.locator('.article.fiction').count()), 'おはなし ニュースには ぜんぶ ラベルが ある');
await page.waitForTimeout(1300);
await shot('31-shinbun');
await page.screenshot({ path: join(SHOTS, '31-shinbun-full.png'), fullPage: true });
await noHScroll('新聞');
await page.reload();
await page.getByTestId('paper').waitFor();
ok((await page.getByTestId('paper-no').innerText()) === paperNo1, '同じ日は 同じ 新聞');
const [pimg] = await Promise.all([page.waitForEvent('download'), page.getByTestId('paper-save').click()]);
ok(/\.png$/.test(pimg.suggestedFilename()), `新聞を がぞうで ほぞん（${pimg.suggestedFilename()}）`);
await page.getByTestId('paper-special').click();
ok(await page.getByTestId('paper-no').filter({ hasText: 'とくべつごう' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'とくべつごうが 出た');
await page.getByTestId('paper-list').click();
await page.waitForTimeout(300);
ok((await page.locator('.paper-list li').count()) >= 2, `むかしの 新聞が 2ごう いじょう（${await page.locator('.paper-list li').count()}）`);
await shot('31b-shinbun-list');
await page.keyboard.press('Escape');

// P13. ものがたりの家：作る → ほぞん（プロフィールは かわらない）
const realBefore = await page.evaluate(async () => {
  const db = await new Promise((res) => (indexedDB.open('nuigurumi-mura').onsuccess = (e) => res(e.target.result)));
  const get = (s) => new Promise((res) => (db.transaction(s).objectStore(s).getAll().onsuccess = (e) => res(JSON.stringify(e.target.result))));
  return (await get('plushies')) + (await get('relations'));
});
await page.goto(BASE + '#/monogatari');
await page.getByTestId('story-new').click();
await page.getByTestId('genre-bouken').click();
await page.getByTestId('story-hero').first().click();
await shot('32-story-maker');
await noHScroll('ものがたり 作る');
await page.getByTestId('story-make').click();
await page.getByTestId('storybook').waitFor();
ok((await page.locator('.story-part').count()) === 5, 'おはなしは 5つの まとまり');
await page.getByTestId('story-again').click();
await page.waitForTimeout(200);
await shot('32b-story-draft');
await page.getByTestId('story-save').click();
await page.getByTestId('story-fav').waitFor();
await page.getByTestId('story-fav').click();
await page.getByTestId('story-edit').click();
await page.getByLabel('タイトル').fill('テストの おはなし');
await page.getByTestId('story-edit-save').click();
await page.getByTestId('story-title').waitFor();
ok((await page.getByTestId('story-title').innerText()) === 'テストの おはなし', 'タイトルを なおせた');
await page.goto(BASE + '#/monogatari');
ok((await page.getByTestId('story-item').count()) === 1, 'おはなしが 1つ ほぞん された');
const realAfter = await page.evaluate(async () => {
  const db = await new Promise((res) => (indexedDB.open('nuigurumi-mura').onsuccess = (e) => res(e.target.result)));
  const get = (s) => new Promise((res) => (db.transaction(s).objectStore(s).getAll().onsuccess = (e) => res(JSON.stringify(e.target.result))));
  return (await get('plushies')) + (await get('relations'));
});
ok(realBefore === realAfter, '新聞・おはなしを 作っても プロフィールと かんけいは そのまま');

// P14. みんなのおうち：6へや・ぬいぐるみを おいて うごかす
{
await page.goto(BASE + '#/ouchi');
await page.getByTestId('room-card').first().waitFor();
await page.waitForFunction(() => document.querySelectorAll('[data-testid=room-card]').length >= 6);
await page.waitForTimeout(500);
ok((await page.getByTestId('room-card').count()) === 6, 'さいしょの へやは 6つ');
await shot('33-ouchi');
await noHScroll('おうち');
await page.getByTestId('room-card').first().click();
await page.getByTestId('room-stage').waitFor();
await page.getByTestId('room-add-plush').click();
await page.locator('.sheet .pick-grid .pick').first().click();
await page.getByTestId('room-plush-ok').click();
await page.getByTestId('room-plush').first().waitFor();
const it = page.getByTestId('room-plush').first();
const b1 = await it.boundingBox();
const stage = await page.getByTestId('room-stage').boundingBox();
await page.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2);
await page.mouse.down();
await page.mouse.move(stage.x + stage.width * 0.2, stage.y + stage.height * 0.75, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(400);
await page.reload();
await page.getByTestId('room-plush').first().waitFor();
const b2 = await page.getByTestId('room-plush').first().boundingBox();
const st2 = await page.getByTestId('room-stage').boundingBox();
const cx = (b2.x + b2.width / 2 - st2.x) / st2.width;
ok(Math.abs(cx - 0.2) < 0.08, `ドラッグした ばしょが のこる（x=${cx.toFixed(2)}）`);
await page.getByTestId('room-add-thing').click();
await page.getByTestId('thing-opt').nth(3).click();
await page.waitForTimeout(300);
await page.getByTestId('room-plush').first().click();
await page.getByTestId('room-tools').waitFor();
await shot('33b-room');
await noHScroll('へや');
}

// P15. おしゃれやさん：ようふくを ふやす → きせかえ しゃしん
await page.goto(BASE + '#/oshare');
await page.getByTestId('cloth-card').first().waitFor();
ok((await page.getByTestId('cloth-card').count()) === 3, 'サンプルの ようふく 3つ');
await shot('34-oshare');
await noHScroll('おしゃれやさん');
await page.getByTestId('cloth-new').click();
await page.getByLabel('名前').fill('きいろい ベスト');
await page.getByTestId('cloth-owner').selectOption('sample-kumakichi');
await page.getByTestId('save-cloth').click();
await page.getByTestId('cloth-name').waitFor();
ok((await page.getByTestId('cloth-name').innerText()) === 'きいろい ベスト', 'ようふくを とうろく');
const photosBefore = await page.evaluate(async () => {
  const db = await new Promise((res) => (indexedDB.open('nuigurumi-mura').onsuccess = (e) => res(e.target.result)));
  return new Promise((res) => (db.transaction('plushies').objectStore('plushies').get('sample-kumakichi').onsuccess = (e) => res(e.target.result.photoIds.length)));
});
await page.getByTestId('dress-up').click();
await page.locator('.sheet .hero-opt', { hasText: 'くまのすけ' }).first().click();
await page.getByTestId('dress-photo').setInputFiles(join(here, '..', 'public', 'icons', 'icon-512.png'));
await page.locator('.dress-preview').waitFor();
await shot('34b-dress');
await page.getByTestId('dress-save').click();
await page.getByText('きせかえ しゃしんを のせたよ').waitFor();
const photosAfter = await page.evaluate(async () => {
  const db = await new Promise((res) => (indexedDB.open('nuigurumi-mura').onsuccess = (e) => res(e.target.result)));
  return new Promise((res) => (db.transaction('plushies').objectStore('plushies').get('sample-kumakichi').onsuccess = (e) => res(e.target.result.photoIds.length)));
});
ok(photosAfter === photosBefore + 1, 'きせかえ しゃしんが プロフィールに 足された');
await page.goto(BASE + '#/album');
ok(await page.getByText('くまのすけの きせかえ（きいろい ベスト）').first().waitFor({ timeout: 5000 }).then(() => true, () => false), 'きせかえ しゃしんが アルバムに のった');

// P16. びょういん：つぎの おせわ・カルテを 書く
await page.goto(BASE + '#/byouin');
await page.getByTestId('care-row').first().waitFor();
ok((await page.getByTestId('care-row').count()) === 3, 'サンプルの カルテ 3こ');
ok(await page.getByText('つぎの おせわ').isVisible(), 'つぎの おせわが 出る');
await shot('35-byouin');
await noHScroll('びょういん');
await page.getByTestId('patient').nth(4).click();
await page.getByTestId('care-new').click();
await page.getByRole('button', { name: 'おふろ・せんたく' }).first().click();
const nextVal = await page.getByTestId('care-next').inputValue();
ok(/^\d{4}-\d{2}-\d{2}$/.test(nextVal), `つぎの おせわの 日が はいる（${nextVal}）`);
await page.getByLabel('ようす・メモ').fill('ふわふわに なったよ');
await shot('35b-care-edit');
await page.getByTestId('save-care').click();
await page.getByText('カルテに 書いたよ').waitFor();
ok(await page.getByText('ふわふわに なったよ').waitFor({ timeout: 5000 }).then(() => true, () => false), 'カルテに のった');

// P17. ずかんの 本（A4）
await page.goto(BASE + '#/zukan');
await page.getByTestId('go-book').click();
await page.getByTestId('book').waitFor();
await page.getByTestId('book-map').waitFor({ timeout: 8000 });
ok((await page.locator('.bpage').count()) >= 14, `本の ページ（${await page.locator('.bpage').count()}まい）`);
await shot('36-book');
await noHScroll('ずかんの 本');
await page.emulateMedia({ media: 'print' });
const pdf = join(SHOTS, 'book.pdf');
await page.pdf({ path: pdf, format: 'A4', printBackground: true });
await page.emulateMedia({ media: 'screen' });
ok(true, 'PDF を 作れた（' + pdf + '）');

// P18. フェーズ3の データも バックアップに 入る
await page.goto(BASE + '#/settings');
const [bk3] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-btn').click()]);
const zip3 = join(SHOTS, 'phase3-' + bk3.suggestedFilename());
await bk3.saveAs(zip3);
await page.getByTestId('restore-input').setInputFiles(zip3);
await page.getByText('バックアップから もどしますか？').waitFor();
await shot('37-restore-phase3');
ok(await page.getByText(/ようふく 4こ/).isVisible(), 'バックアップに ようふく 4つ');
ok(await page.getByText(/カルテ 4こ/).isVisible(), 'バックアップに カルテ 4こ');
ok(await page.getByText(/おはなし 1さつ/).isVisible(), 'バックアップに おはなし 1つ');
await page.getByRole('button', { name: 'やめる' }).click();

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

t0 = Date.now();
await page.goto(BASE + '#/rekishi');
await page.getByTestId('tl-item').first().waitFor();
ok(Date.now() - t0 < 5000, `れきし 111にん（${Date.now() - t0}ms・${await page.getByTestId('tl-item').count()}こ）`);
t0 = Date.now();
await page.goto(BASE + '#/asobi/quiz');
await page.getByTestId('quiz-start').click();
await page.getByTestId('quiz-q').waitFor();
ok(Date.now() - t0 < 5000, `クイズ 111にん（${Date.now() - t0}ms）`);

t0 = Date.now();
await page.goto(BASE + '#/shinbun');
await page.getByTestId('paper-special').click();
await page.getByTestId('paper-no').filter({ hasText: 'とくべつごう' }).waitFor({ timeout: 8000 });
ok(Date.now() - t0 < 5000, `新聞 111にん（${Date.now() - t0}ms）`);
t0 = Date.now();
await page.goto(BASE + '#/monogatari/new');
await page.getByTestId('story-make').click();
await page.getByTestId('storybook').waitFor();
ok(Date.now() - t0 < 5000, `おはなし 111にん（${Date.now() - t0}ms）`);
t0 = Date.now();
await page.goto(BASE + '#/book');
await page.getByTestId('book').waitFor();
await page.locator('.bpage').nth(20).waitFor();
ok(Date.now() - t0 < 10000, `ずかんの 本 111にん（${Date.now() - t0}ms・${await page.locator('.bpage').count()}まい）`);

// 外に 出た 通信は、地図の 絵（/ずーむ/x/y.png）だけ
const bad = outside.filter((u) => !/^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(u));
ok(bad.length === 0, `外への 通信は 地図の 絵だけ（${outside.length}こ${bad.length ? '・ほか：' + bad.slice(0, 3).join(' ') : ''}）`);

ok(errors.length === 0, `コンソールの エラーなし${errors.length ? '：' + errors.slice(0, 5).join(' / ') : ''}`);
await browser.close();
console.log(fails ? `\n✘ ${fails}こ しっぱい` : '\n✔ ぜんぶ OK');
process.exit(fails ? 1 : 0);
