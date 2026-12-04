// 英語表示：端末の言語が英語なら英語で表示され、画面に日本語（全角記号を含む）が残っていないこと
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOTS = 'tests/e2e/screenshots';
mkdirSync(SHOTS, { recursive: true });

test.use({ locale: 'en-US' });

/** 画面の文字に日本語・全角記号が含まれないこと（言語切り替えボタンの「日本語」は除く） */
async function noJapanese(page: Page, where: string) {
  const text = await page.evaluate(() => {
    const clone = document.body.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-testid="lang-ja"], [data-testid="lang-toggle"], noscript, script').forEach((e) => e.remove());
    return clone.innerText;
  });
  const bad = text.match(/[ぁ-んァ-ヶ一-龠（）「」、。：！？・〜]+/g);
  expect(bad, `${where} に日本語が残っています: ${bad?.slice(0, 5).join(' / ')}`).toBeNull();
}

async function fresh(page: Page, path = '/') {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(path);
  await page.reload();
}

test('英語：トップ・クイズ・図鑑・ランキング・設定が英語で表示される', async ({ page }, info) => {
  await fresh(page, '/');
  await expect(page.locator('.logo')).toContainText('WORLD DATA BATTLE');
  await expect(page.getByTestId('mode-online')).toContainText('Online Battle');
  await noJapanese(page, 'トップ');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-en-home.png` });

  await page.goto('/#/quiz');
  await page.getByTestId('quiz-intro').click();
  await expect(page.getByTestId('question')).toContainText('Which has the');
  await page.locator('[data-testid^=choice-]').first().click();
  await expect(page.getByTestId('answer-panel')).toBeVisible();
  await noJapanese(page, 'クイズ');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-en-quiz.png` });

  await page.goto('/#/zukan');
  await page.getByTestId('zukan-search').fill('brazil');
  await expect(page.getByTestId('zukan-card')).toHaveCount(1);
  await page.getByTestId('zukan-card').click();
  await expect(page.locator('.detail-hero h2')).toHaveText('Brazil');
  await expect(page.locator('.detail-hero')).toContainText('Brasília');
  await noJapanese(page, '図鑑');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-en-detail.png`, fullPage: true });

  await page.goto('/#/ranking');
  await page.getByTestId('stat-search').fill('coffee');
  await page.getByTestId('stat-link').first().click();
  await expect(page.locator('.rank-table li').first()).toContainText('Brazil');
  await noJapanese(page, 'ランキング');

  for (const p of ['/#/ranking', '/#/compare', '/#/collection', '/#/records', '/#/sources', '/#/online', '/#/battle/new?kind=pvp', '/#/battle/new?kind=cpu']) {
    await page.goto(p);
    await expect(page.locator('.topbar h1')).toBeVisible();
    await noJapanese(page, p);
  }

  // 設定で日本語に切り替えられ、再読み込み後も保たれる
  await page.goto('/#/settings');
  await noJapanese(page, '設定');
  await page.getByTestId('lang-ja').click();
  await expect(page.locator('.topbar h1')).toHaveText('設定');
  await page.reload();
  await expect(page.locator('.topbar h1')).toHaveText('設定');
  // トップのボタンで英語に戻せる
  await page.goto('/');
  await page.getByTestId('lang-toggle').click();
  await expect(page.getByTestId('mode-online')).toContainText('Online Battle');
});

test('英語：CPU対戦を最後まで英語で遊べる', async ({ page }, info) => {
  await fresh(page, '/#/battle/new?kind=cpu');
  await noJapanese(page, '対戦準備');
  await page.getByTestId('start-battle').click();
  await noJapanese(page, 'お題一覧');
  await page.getByTestId('to-select').click();
  const cards = page.getByTestId('hand-card');
  await expect(cards).toHaveCount(10);
  for (let i = 0; i < 7; i++) await cards.nth(i).click();
  await noJapanese(page, 'カード選抜');
  await page.getByTestId('confirm-selection').click();
  for (let round = 0; round < 7; round++) {
    await expect(page.getByTestId('play-screen')).toBeVisible({ timeout: 15000 });
    await page.getByTestId('round-intro').click({ timeout: 1500 }).catch(() => {});
    if (round === 0) await noJapanese(page, 'カードを出す画面');
    await page.getByTestId('play-card').first().click();
    await page.getByTestId('confirm-play').click();
    await expect(page.getByTestId('reveal-screen')).toBeVisible({ timeout: 15000 });
    await page.getByTestId('skip').click({ timeout: 1500 }).catch(() => {});
    await expect(page.getByTestId('round-verdict')).toBeVisible();
    await expect(page.getByTestId('round-verdict')).toContainText(/wins|Draw/);
    await noJapanese(page, `ラウンド${round + 1}の結果`);
    if (round === 0) await page.screenshot({ path: `${SHOTS}/${info.project.name}-en-reveal.png` });
    const over = (await page.getByTestId('game-set').count()) > 0;
    await page.getByTestId('next-round').click();
    if (over) break;
  }
  await expect(page.getByTestId('winner')).toBeVisible();
  await page.getByTestId('finale-cutin').click({ timeout: 1500 }).catch(() => {});
  await noJapanese(page, '対戦結果');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-en-result.png`, fullPage: true });
});
