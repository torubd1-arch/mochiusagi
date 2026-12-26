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

const choice = (page: Page, name: string) => page.locator(`.learn-choices [data-choice="${name}"]`);
/** ふりがな（rt）を のぞいた 文字 */
const plain = (page: Page, sel: string) => expect.poll(() => page.locator(sel).evaluate((el) => {
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll('rt').forEach((r) => r.remove());
  return (c.textContent ?? '').replace(/\u00a0/g, ' ');
}));
const next = (page: Page) => page.getByRole('button', { name: /つぎへ|おわり/ });

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
}

test('1 dL の レッスン：10ぱい 入れる → 問題（まちがえると 言いなおし）→ できた・クリスタル', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await expect(page.locator('.lesson-card')).toHaveCount(12);
  // えらぶ 画面は 絵と みじかい 名前だけ
  await expect(page.locator('[data-lesson="water-l"] .lc-art')).toBeVisible();
  await plain(page, '[data-lesson="water-l"] .lc-title').toContain('1');
  await page.locator('[data-lesson="water-dl"]').click();
  await expect(page.locator('.learn-say')).toContainText('dL');
  // 声に あわせて ことばが 色づく
  await expect(page.locator('.learn-say .karaoke .kw').first()).toBeVisible();
  // 声が 鳴る
  await page.waitForFunction(() => (window as unknown as { __voiceStarts: number }).__voiceStarts > 0);
  await expect(page.getByText('こえ：VOICEVOX:ずんだもん')).toBeVisible();
  await noHorizontalScroll(page);
  await next(page).click();
  await next(page).click();

  // タップして 入れる：いっぱいに なっても 自分で 「できた！」を おすまで「つぎへ」は おせない
  await expect(next(page)).toBeDisabled();
  const tool = page.getByRole('button', { name: /ますで 入れる/ });
  const done = page.getByRole('button', { name: 'できた！' });
  for (let k = 1; k <= 10; k++) {
    await tool.click();
    await expect(page.locator('.pour-amount')).toHaveText(k === 10 ? '1 L' : `${k} dL`.replace(' ', '\u00a0'));
  }
  await expect(next(page)).toBeDisabled();
  await done.click();
  await expect(tool).toBeDisabled();
  await expect(page.locator('.learn-msg')).toContainText('10 dL');
  await noHorizontalScroll(page);
  await next(page).click();
  await next(page).click();
  await next(page).click();
  // ぎゅうにゅうパック：れんだすると あふれて やりなおし。2はいで 「できた！」
  for (let k = 0; k < 5; k++) await tool.click();
  await expect(page.locator('.pour-amount')).toHaveText('あふれた！');
  await expect(tool).toBeDisabled();
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('すぎたのだ');
  await expect(next(page)).toBeDisabled();
  await page.getByRole('button', { name: 'からに する' }).click();
  await tool.click();
  await tool.click();
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('2 dL');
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
  await choice(page, '2 dL').click();
  await page.getByRole('button', { name: /おわり/ }).click();

  await expect(page.getByRole('heading', { name: 'できた！' })).toBeVisible();
  await expect(page.locator('.lesson-reward')).toHaveText('💎 ＋3');
  await plain(page, '.lesson-end .lc-book').toContain('きょうかしょ');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tanidash.v1')!));
  expect(saved.lessons).toEqual(['water-dl']);
  expect(saved.crystals).toBe(3);

  // 一覧に できた。2回目は クリスタルなし
  await page.getByRole('button', { name: /まなぶに もどる/ }).click();
  await expect(page.locator('.lesson-card.done')).toHaveCount(1);
  await page.getByRole('button', { name: '◀ もどる' }).click();
  await expect(page.getByRole('button', { name: /まなぶ/ })).toContainText('1/12');
});

test('1 L 3 dL の レッスン：自分で とめる（少ない・入れすぎ → からに する → ぴったり）', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="water-ldl"]').click();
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
  await page.locator('[data-lesson="water-dl"]').click();
  await expect(page.locator('.learn-say')).toBeVisible();
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { __voiceStarts: number }).__voiceStarts)).toBe(0);
  await expect(page.getByRole('button', { name: 'もういちど きく' })).toHaveCount(0);
});

test('時計：5分ずつ すすめて ひと回り → 1時間 = 60分 → 自分で 3時20分に あわせる', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="clock-hour"]').click();
  await next(page).click();
  const go5 = page.getByRole('button', { name: '長い はりを 5分 すすめる' });
  for (let k = 1; k <= 12; k++) {
    await go5.click();
    await plain(page, '.pour-count').toBe(`${k * 5}分 すすんだ`);
  }
  await plain(page, '.pour-amount').toBe('4時');
  await page.getByRole('button', { name: 'できた！' }).click();
  await plain(page, '.learn-msg').toContain('60分');
  await expect(go5).toBeDisabled();
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: '✕ やめる' }).click();

  await page.locator('[data-lesson="clock-min"]').click();
  await expect(page.locator('.clock-legend')).toBeVisible();
  for (let k = 0; k < 3; k++) await next(page).click();
  for (let k = 0; k < 6; k++) await go5.click();
  await plain(page, '.pour-amount').toBe('3時30分');
  await page.getByRole('button', { name: 'できた！' }).click();
  await next(page).click();
  // 時こくと 時間の ちがい
  await next(page).click();
  await choice(page, '3時30分').click();
  await plain(page, '.learn-msg.again').toContain('時こく');
  await choice(page, '30分間').click();
  await next(page).click();
  await choice(page, '4分').click();
  await plain(page, '.learn-msg.again').toContain('20分');
  await choice(page, '20分').click();
  await next(page).click();
  await choice(page, '8時35分').click();
  await next(page).click();
  // 自分で とめる：すぎたら もどして ぴったりに
  for (let k = 0; k < 5; k++) await go5.click();
  await page.getByRole('button', { name: 'できた！' }).click();
  await expect(page.locator('.learn-msg')).toContainText('すぎたのだ');
  await page.getByRole('button', { name: 'はじめに もどす' }).click();
  for (let k = 0; k < 4; k++) await go5.click();
  await plain(page, '.pour-amount').toBe('3時20分');
  await page.getByRole('button', { name: 'できた！' }).click();
  await expect(page.locator('.learn-msg')).toContainText('ぴったり');
  await page.getByRole('button', { name: /おわり/ }).click();
  await expect(page.getByRole('heading', { name: 'できた！' })).toBeVisible();
});

test('長さ：1 mm ずつ のばして 1 cm、10 cm ずつ つないで 1 m', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="length-mm"]').click();
  for (let k = 0; k < 4; k++) await next(page).click();
  const mm = page.getByRole('button', { name: 'テープを 1 mm のばす' });
  for (let k = 1; k <= 10; k++) {
    await mm.click();
    await expect(page.locator('.pour-amount')).toHaveText(k === 10 ? '1\u00a0cm' : `${k}\u00a0mm`);
  }
  await page.getByRole('button', { name: 'できた！' }).click();
  await expect(page.locator('.learn-msg')).toContainText('10 mm');
  await next(page).click();
  await choice(page, '1 mm').click();
  await expect(page.locator('.learn-msg.again')).toBeVisible();
  await expect(page.locator('.vis-ruler')).toBeVisible();
  await choice(page, '10 mm').click();
  await next(page).click();
  await choice(page, '4 cm くらい').click();
  await page.getByRole('button', { name: /おわり/ }).click();
  await expect(page.getByRole('heading', { name: 'できた！' })).toBeVisible();
  await page.getByRole('button', { name: /れんしゅうで たしかめる/ }).click();
  await expect(page.getByRole('tab', { name: /ものさし/ })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('button', { name: '◀ もどる' }).click();
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="length-m"]').click();
  await next(page).click();
  const cm10 = page.getByRole('button', { name: '10 cm の テープを つなぐ' });
  for (let k = 1; k <= 10; k++) {
    await cm10.click();
    await expect(page.locator('.pour-amount')).toHaveText(k === 10 ? '1\u00a0m' : `${k * 10}\u00a0cm`);
  }
  await page.getByRole('button', { name: 'できた！' }).click();
  await expect(page.locator('.meter-tape .seg')).toHaveCount(10);
  await expect(page.locator('.learn-msg')).toContainText('100 cm');
  await noHorizontalScroll(page);
});

test('長さ：自分で とめる（3 cm 7 mm）', async ({ page }) => {
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="length-cmmm"]').click();
  await next(page).click();
  const mm = page.getByRole('button', { name: 'テープを 1 mm のばす' });
  const done = page.getByRole('button', { name: 'できた！' });
  for (let k = 1; k <= 9; k++) {
    await mm.click();
    await expect(page.locator('.pour-amount')).toHaveText(`3\u00a0cm ${k}\u00a0mm`);
  }
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('すぎたのだ');
  await page.getByRole('button', { name: 'はじめに もどす' }).click();
  for (let k = 1; k <= 7; k++) await mm.click();
  await expect(page.locator('.pour-amount')).toHaveText('3\u00a0cm 7\u00a0mm');
  await done.click();
  await expect(page.locator('.learn-msg')).toContainText('ぴったり');
  await expect(next(page)).toBeEnabled();
});

test('話を 聞かずに とばせない：はじめて 見る だんは 5びょう（声が おわるまで）まつ・もどった だんは またない', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="water-l"]').click();
  await expect(page.locator('.listen-hint')).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await page.waitForTimeout(3000);
  await expect(next(page)).toBeDisabled();
  await expect(next(page)).toBeEnabled({ timeout: 30000 });
  await expect(page.locator('.listen-hint')).toHaveCount(0);
  await next(page).click();
  await expect(next(page)).toBeDisabled();
  await page.getByRole('button', { name: '◀ まえ' }).click();
  await expect(next(page)).toBeEnabled();
});

test('ききとり：話の あとに「何て 言った？」。まちがえると もう1回 きく・正かいで つぎへ', async ({ page }) => {
  await page.goto('./?e2e=1&check=1');
  await page.getByRole('button', { name: /まなぶ/ }).click();
  await page.locator('[data-lesson="water-l"]').click();
  await next(page).click();
  // 2つ目の 話に ききとりが ある
  await plain(page, '.learn-say').toContain('何て 言った');
  await expect(page.locator('.listen-check')).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await page.locator('[data-check="1 L ます いっぱいが 1 dL"]').click();
  await expect(page.locator('.listen-check .learn-msg.again')).toBeVisible();
  await expect(page.locator('[data-check="1 L ます いっぱいが 1 dL"]')).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await page.locator('[data-check="1 L ます いっぱいが 1 L"]').click();
  await expect(page.locator('.listen-check .learn-msg.good')).toBeVisible();
  await expect(next(page)).toBeEnabled();
  await noHorizontalScroll(page);
  // もどってきた ときは 出さない
  await next(page).click();
  await page.getByRole('button', { name: '◀ まえ' }).click();
  await expect(page.locator('.listen-check')).toHaveCount(0);
  await expect(next(page)).toBeEnabled();
});
