import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOTS = 'tests/e2e/screenshots';
mkdirSync(SHOTS, { recursive: true });

async function fresh(page: Page, path = '/') {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(path);
}

async function noHorizontalOverflow(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(1);
}

async function setAnimationOff(page: Page) {
  await page.goto('/#/settings');
  await page.getByTestId('anim-off').click();
}

/** 2人対戦：選抜まで進める */
async function selectSeven(page: Page) {
  const cards = page.getByTestId('hand-card');
  await expect(cards).toHaveCount(10);
  for (let i = 0; i < 7; i++) await cards.nth(i).click();
  await expect(page.getByTestId('pick-counter')).toHaveText('7 / 7');
  await page.getByTestId('confirm-selection').click();
}

test('トップ画面とメニュー', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await fresh(page);
  await expect(page.locator('.logo-ja')).toHaveText('地球データバトル');
  for (const id of ['mode-online', 'mode-local', 'mode-cpu', 'mini-quiz', 'zukan', 'ranking', 'collection', 'records', 'settings']) {
    await expect(page.getByTestId(id)).toBeVisible();
  }
  await expect(page.getByTestId('mode-online')).toContainText('オンライン対戦');
  await noHorizontalOverflow(page);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-home.png` });
  expect(errors).toEqual([]);
});

test('二択クイズ：正解で連続記録、不正解で終了し最高記録が保存される', async ({ page }, info) => {
  await fresh(page, '/#/quiz');
  await page.getByTestId('quiz-intro').click();
  await expect(page.getByTestId('question')).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-quiz.png` });
  // 正解を選び続ける（正解はページ上のデータで判定できないため、回答後の表示で確認）
  let streak = 0;
  for (let i = 0; i < 6; i++) {
    await page.locator('[data-testid^=choice-]').first().click();
    await expect(page.getByTestId('answer-panel')).toBeVisible();
    const ok = await page.locator('.answer-panel.ok').count();
    if (!ok) break;
    streak++;
    await expect(page.getByTestId('streak')).toHaveText(`🔥 ${streak}`);
    await page.getByTestId('next-question').click();
  }
  if (streak === 6) {
    // まだ続いている場合は、わざと間違える
    await page.locator('[data-testid^=choice-]').first().click();
    if (await page.locator('.answer-panel.ok').count()) return; // 運良く正解が続いた場合はここまで
  }
  await expect(page.getByTestId('final-streak')).toHaveText(`${streak} 問連続正解`);
  await page.goto('/#/records');
  await expect(page.getByTestId('best-intro')).toHaveText(String(streak));
});

test('2人対戦：端末受け渡し画面で相手の手札を隠し、最後まで対戦できる', async ({ page }, info) => {
  await fresh(page);
  await setAnimationOff(page);
  await page.goto('/#/battle/new?kind=pvp');
  await page.getByTestId('name-0').fill('あおい');
  await page.getByTestId('name-1').fill('はると');
  await page.getByTestId('start-battle').click();
  // 全7ラウンドのお題が先に公開される
  await expect(page.locator('.topic-list li')).toHaveCount(7);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-intro.png` });
  await page.getByTestId('to-select').click();

  // 受け渡し画面ではカードが一切表示されない
  await expect(page.getByTestId('handoff')).toContainText('あおい');
  await expect(page.locator('[data-iso]')).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-handoff.png` });
  await page.getByTestId('handoff-ready').click();
  const p1Hand = await page.getByTestId('hand-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-iso')));
  // 6枚では確定できない
  const cards = page.getByTestId('hand-card');
  for (let i = 0; i < 6; i++) await cards.nth(i).click();
  await expect(page.getByTestId('confirm-selection')).toBeDisabled();
  await cards.nth(6).click();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-select.png` });
  await page.getByTestId('confirm-selection').click();

  // プレイヤー2の受け渡し画面：プレイヤー1のカードは見えない
  await expect(page.getByTestId('handoff')).toContainText('はると');
  await expect(page.locator('[data-iso]')).toHaveCount(0);

  // 再読み込みしても受け渡し画面から始まり、手札は表示されない
  await page.reload();
  await expect(page.getByTestId('handoff')).toContainText('はると');
  await expect(page.locator('[data-iso]')).toHaveCount(0);
  // 戻る→進むでも同様
  await page.goBack();
  await page.goForward();
  await expect(page.getByTestId('handoff')).toBeVisible();

  await page.getByTestId('handoff-ready').click();
  const p2Hand = await page.getByTestId('hand-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-iso')));
  expect(p2Hand.filter((x) => p1Hand.includes(x))).toEqual([]);
  await selectSeven(page);

  for (let round = 0; round < 7; round++) {
    for (let k = 0; k < 2; k++) {
      await expect(page.getByTestId('handoff')).toBeVisible();
      await expect(page.locator('[data-iso]')).toHaveCount(0);
      await page.getByTestId('handoff-ready').click();
      await expect(page.getByTestId('topic-banner')).toBeVisible();
      const remaining = page.getByTestId('play-card');
      await expect(remaining).toHaveCount(7 - round);
      if (round === 2 && k === 0) await page.screenshot({ path: `${SHOTS}/${info.project.name}-play.png` });
      await remaining.first().click();
      await page.getByTestId('confirm-play').click();
    }
    await page.getByTestId('reveal-go').click();
    await expect(page.getByTestId('round-verdict')).toBeVisible();
    if (round === 0) await page.screenshot({ path: `${SHOTS}/${info.project.name}-reveal.png` });
    await page.getByTestId('next-round').click();
  }
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await expect(page.locator('.rt-row')).toHaveCount(7);
  await noHorizontalOverflow(page);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-result.png`, fullPage: true });
  await page.goto('/#/records');
  await expect(page.getByTestId('battle-played')).toHaveText('1');
  await page.goto('/#/collection');
  expect(Number(await page.getByTestId('collection-count').textContent())).toBeGreaterThanOrEqual(14);
});

test('CPU対戦（演出あり→スキップ）を最後まで行い、成績が記録される', async ({ page }) => {
  await fresh(page, '/#/battle/new?kind=cpu');
  await page.getByTestId('level-hard').check();
  await page.getByTestId('start-battle').click();
  await page.getByTestId('to-select').click();
  // CPU対戦では受け渡し画面なしで自分の選抜へ
  await selectSeven(page);
  for (let round = 0; round < 7; round++) {
    await expect(page.getByTestId('play-screen')).toBeVisible({ timeout: 15000 });
    await page.getByTestId('play-card').first().click();
    await page.getByTestId('confirm-play').click();
    await expect(page.getByTestId('reveal-screen')).toBeVisible({ timeout: 15000 });
    // 演出のスキップ（演出が時間経過で先に終わっていれば押さずに進む）
    // スキップは演出中だけ存在するため、短い待ち時間で押せたら押す
    await page.getByTestId('skip').click({ timeout: 1500 }).catch(() => {});
    await expect(page.getByTestId('round-verdict')).toBeVisible();
    await page.getByTestId('next-round').click();
  }
  await expect(page.getByTestId('winner')).toBeVisible();
  await page.goto('/#/records');
  await expect(page.locator('.wld tbody tr').nth(2)).not.toHaveText('HARD000');
});

test('設定：音声OFFが保存され、データのエクスポート・インポートができる', async ({ page }) => {
  await fresh(page, '/#/settings');
  const toggle = page.getByTestId('sound-toggle');
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await page.reload();
  await expect(page.getByTestId('sound-toggle')).not.toBeChecked();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
  const path = await download.path();
  expect(path).toBeTruthy();
  // 初期化してからインポートで復元
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('sound-toggle')).toBeChecked();
  await page.getByTestId('import-file').setInputFiles(path!);
  await expect(page.locator('.msg')).toContainText('読み込みました');
  await expect(page.getByTestId('sound-toggle')).not.toBeChecked();
});

test('図鑑・ランキング・比較の閲覧', async ({ page }, info) => {
  await fresh(page, '/#/zukan');
  await page.getByTestId('zukan-search').fill('ブラジル');
  await expect(page.getByTestId('zukan-card')).toHaveCount(1);
  await page.getByTestId('zukan-card').click();
  await expect(page.locator('.detail-hero h2')).toHaveText('ブラジル');
  await expect(page.locator('.facts li').first()).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-detail.png` });
  await page.goto('/#/ranking');
  await page.getByTestId('stat-search').fill('コーヒー');
  await page.getByTestId('stat-link').first().click();
  await expect(page.locator('.rank-table li').first()).toContainText('ブラジル');
  await expect(page.locator('.stat-info')).toContainText('か国');
  await page.getByTestId('toggle-order').click();
  await noHorizontalOverflow(page);
  await page.goto('/#/compare');
  await expect(page.locator('.compare-row')).toHaveCount(3);
});

test('PWA：マニフェストとService Workerが有効', async ({ page }) => {
  await fresh(page);
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.short_name).toBe('地球データバトル');
  expect(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512')).toBe(true);
  for (const i of manifest.icons) expect((await page.request.get(`/${i.src}`)).ok()).toBe(true);
  const ready = await page.evaluate(async () => {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 15000))]);
    return !!reg;
  });
  expect(ready).toBe(true);
  // オフラインでも起動できる
  await page.reload();
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator('.logo-ja')).toBeVisible();
  await page.context().setOffline(false);
});

test('バトル演出：開始・編成完了・ラウンド開始・激突・最終勝利が表示され、タップで飛ばせる', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await fresh(page, '/#/battle/new?kind=cpu');
  await page.getByTestId('start-battle').click();
  // 対戦開始演出（タップでスキップ）
  await expect(page.getByTestId('battle-opening')).toBeVisible();
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-fx-opening.png` });
  await page.getByTestId('battle-opening').click();
  await expect(page.getByTestId('battle-opening')).toHaveCount(0);
  await page.getByTestId('to-select').click();
  // 配布と編成完了
  const cards = page.getByTestId('hand-card');
  await expect(cards).toHaveCount(10);
  for (let i = 0; i < 7; i++) await cards.nth(i).click();
  await expect(page.getByTestId('deck-complete')).toBeVisible();
  await page.getByTestId('confirm-selection').click();
  for (let round = 0; round < 7; round++) {
    await expect(page.getByTestId('play-screen')).toBeVisible({ timeout: 15000 });
    if (round === 0) {
      // ラウンド開始のカットインは操作を妨げない
      await expect(page.getByTestId('round-intro')).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/${info.project.name}-fx-round.png` });
    }
    await page.getByTestId('play-card').first().click();
    await page.getByTestId('confirm-play').click();
    await expect(page.getByTestId('reveal-screen')).toBeVisible({ timeout: 15000 });
    if (round === 0) {
      await page.waitForTimeout(1400);
      await page.screenshot({ path: `${SHOTS}/${info.project.name}-fx-clash.png` });
      await expect(page.getByTestId('verdict-cutin')).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: `${SHOTS}/${info.project.name}-fx-verdict.png` });
      await noHorizontalOverflow(page);
    } else {
      await page.getByTestId('skip').click({ timeout: 1500 }).catch(() => {});
    }
    await expect(page.getByTestId('round-verdict')).toBeVisible();
    // 負けた側（CPUの勝ち）には勝者向けの言葉を出さず、勝った側には負け側の言葉を出さない
    const verdict = (await page.getByTestId('round-verdict').textContent()) ?? '';
    if (/CPU.*の勝ち/.test(verdict)) {
      for (const w of ['圧勝！', '僅差！', 'WIN STREAK']) expect(verdict).not.toContain(w);
    } else if (verdict.includes('の勝ち')) {
      for (const w of ['完敗', '惜敗', '逆転負け', '大金星を許す', '連勝中']) expect(verdict).not.toContain(w);
    }
    await page.getByTestId('next-round').click();
  }
  // 最終勝利の演出（タップでスキップすると通常の結果画面へ）
  await expect(page.getByTestId('finale-cutin')).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-fx-finale.png` });
  await page.getByTestId('finale-cutin').click();
  await expect(page.getByTestId('finale-cutin')).toHaveCount(0);
  await expect(page.getByTestId('winner')).toBeVisible();
  await noHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('演出レベル：標準を選ぶと保存され、なしでは演出が出ない', async ({ page }) => {
  await fresh(page, '/#/settings');
  await page.getByTestId('anim-standard').click();
  await page.reload();
  await expect(page.getByTestId('anim-standard')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('anim-off').click();
  await page.goto('/#/battle/new?kind=cpu');
  await page.getByTestId('start-battle').click();
  await expect(page.getByTestId('to-select')).toBeVisible();
  await expect(page.getByTestId('battle-opening')).toHaveCount(0);
});

test('演出プレビュー（開発用）は通常メニューに出ず、URLで開ける', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('a[href="#/fx-preview"]')).toHaveCount(0);
  await page.goto('/#/fx-preview');
  await page.getByTestId('fx-world1').click();
  await expect(page.getByTestId('fx-cutin')).toContainText('WORLD No.1');
});
