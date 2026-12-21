// まなぶ：ずんだもんの 声の レッスン（タップして 入れる・たしかめ問題・まちがえたら 言いなおし）
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __voiceStarts: number };
    w.__voiceStarts = 0;
    const orig = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: Parameters<AudioBufferSourceNode['start']>) {
      w.__voiceStarts++;
      return orig.apply(this, a);
    };
  });
  await page.goto('./?e2e=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

const choice = (page: Page, name: string) => page.locator('.learn-choices').getByRole('button', { name, exact: true });
const next = (page: Page) => page.getByRole('button', { name: /つぎへ|おわり/ });

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
}

test('1 L の レッスン：10ぱい 入れる → 問題（まちがえると 言いなおし）→ できた・クリスタル', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await expect(page.locator('.lesson-card')).toHaveCount(4);
  await page.locator('.lesson-card').nth(1).click();
  await expect(page.locator('.learn-say')).toContainText('リットル');
  // 声が 鳴る
  await page.waitForFunction(() => (window as unknown as { __voiceStarts: number }).__voiceStarts > 0);
  await expect(page.getByText('こえ：VOICEVOX:ずんだもん')).toBeVisible();
  await noHorizontalScroll(page);
  await next(page).click();
  await next(page).click();

  // タップして 入れる：いっぱいに なるまで「つぎへ」は おせない
  await expect(next(page)).toBeDisabled();
  const tool = page.getByRole('button', { name: /ますで 入れる/ });
  for (let k = 1; k <= 10; k++) {
    await tool.click();
    await expect(page.locator('.pour-amount')).toHaveText(k === 10 ? '1 L' : `${k} dL`.replace(' ', '\u00a0'));
  }
  await expect(tool).toBeDisabled();
  await expect(page.locator('.learn-msg')).toContainText('10 dL');
  await noHorizontalScroll(page);
  await next(page).click();
  await next(page).click();

  // 問題：まちがえると 言いなおしと 絵。その こたえは もう えらべない
  await expect(next(page)).toBeDisabled();
  await choice(page, '100 dL').click();
  await expect(page.locator('.learn-msg.again')).toContainText('えらんでね');
  await expect(page.locator('.l-cups')).toBeVisible();
  await expect(choice(page, '100 dL')).toBeDisabled();
  await choice(page, '10 dL').click();
  await expect(page.locator('.learn-msg.good')).toBeVisible();
  await next(page).click();
  await choice(page, '1 L').click();
  await next(page).click();
  await choice(page, '200 L くらい').click();
  await page.getByRole('button', { name: /おわり/ }).click();

  await expect(page.getByRole('heading', { name: 'できた！' })).toBeVisible();
  await expect(page.locator('.lesson-reward')).toHaveText('💎 ＋3');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tanidash.v1')!));
  expect(saved.lessons).toEqual(['water-l']);
  expect(saved.crystals).toBe(3);

  // 一覧に できた。2回目は クリスタルなし
  await page.getByRole('button', { name: /まなぶに もどる/ }).click();
  await expect(page.locator('.lesson-card.done')).toHaveCount(1);
  await page.getByRole('button', { name: '◀ もどる' }).click();
  await expect(page.getByRole('button', { name: /まなぶ/ })).toContainText('1/4');
});

test('1 L 3 dL の レッスン：自分で とめる（少ない・入れすぎ → からに する → ぴったり）', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('.lesson-card').nth(2).click();
  await next(page).click();
  const tool = page.getByRole('button', { name: /ますで 入れる/ });
  const done = page.getByRole('button', { name: 'できた！' });
  await expect(page.locator('.pour-amount')).toHaveText('1\u00a0L');
  const pourTo = async (k: number) => {
    await tool.click();
    await expect(page.locator('.pour-amount')).toHaveText(`1\u00a0L ${k}\u00a0dL`);
  };
  await pourTo(1);
  await pourTo(2);
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('まだ');
  for (let k = 3; k <= 6; k++) await pourTo(k);
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('すぎたのだ');
  await expect(next(page)).toBeDisabled();
  await page.getByRole('button', { name: 'からに する' }).click();
  for (let k = 1; k <= 4; k++) await pourTo(k);
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('ぴったり');
  await expect(next(page)).toBeEnabled();
  // まえに もどれる
  await page.getByRole('button', { name: '◀ まえ' }).click();
  await expect(page.locator('.masu')).toHaveCount(2);
  await noHorizontalScroll(page);
});

test('声を オフに すると 読まない（おわった レッスンは ✅）', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('tanidash.v1', JSON.stringify({
    app: 'tani-dash', schema: 1, sessions: [], skills: {}, courses: {}, playDays: [], crystals: 3, rewards: [],
    settings: { voice: false }, inProgress: null, lessons: ['water-dl'],
  })));
  await page.reload();
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await expect(page.locator('.lesson-card.done')).toHaveCount(1);
  await page.locator('.lesson-card').nth(0).click();
  await expect(page.locator('.learn-say')).toBeVisible();
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { __voiceStarts: number }).__voiceStarts)).toBe(0);
  await expect(page.getByRole('button', { name: 'もういちど きく' })).toHaveCount(0);
});
