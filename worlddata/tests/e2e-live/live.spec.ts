// 本番の Supabase につないだ実アプリ（app/）で、独立した2つのブラウザが対戦できるかの確認。
// 実行：npm run online:live-e2e（本番にルームを1つ作る。24時間で自動削除される）
import { devices, expect, test, type Browser, type Page } from '@playwright/test';

async function newPlayer(browser: Browser, kind: 'phone' | 'pc', baseURL: string) {
  const opts = kind === 'phone' ? { ...devices['Pixel 7'] } : { viewport: { width: 1366, height: 900 } };
  const ctx = await browser.newContext({ ...opts, baseURL, locale: 'ja-JP', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('./#/settings');
  await page.getByTestId('anim-off').click();
  return { ctx, page, errors };
}

async function selectSeven(p: Page) {
  await expect(p.locator('.topic-list li')).toHaveCount(7);
  await p.getByTestId('to-select').click();
  const cards = p.getByTestId('hand-card');
  await expect(cards).toHaveCount(10);
  for (let i = 0; i < 7; i++) await cards.nth(i).click();
  await p.getByTestId('confirm-selection').click();
}

async function playFirst(p: Page) {
  await expect(p.getByTestId('play-screen')).toBeVisible();
  await p.getByTestId('play-card').first().click();
  await p.getByTestId('confirm-play').click();
}

test('本番：2台でルーム作成→参加→7ラウンド完走', async ({ browser, baseURL }) => {
  const host = await newPlayer(browser, 'phone', baseURL as string);
  const guest = await newPlayer(browser, 'pc', baseURL as string);
  const H = host.page;
  const G = guest.page;

  await H.goto('./#/online');
  await H.getByTestId('online-create').click();
  await H.getByTestId('online-name').fill('本番確認A');
  await H.getByTestId('create-room').click();
  await expect(H.getByTestId('room-code')).toHaveText(/^[0-9]{6}$/);
  const code = (await H.getByTestId('room-code').textContent()) as string;

  await G.goto(`./#/online/join?code=${code}`);
  await expect(G.getByTestId('join-code-fixed')).toHaveText(code);
  await G.getByTestId('online-name').fill('本番確認B');
  await G.getByTestId('join-room').click();
  await expect(G.getByTestId('lobby')).toBeVisible();

  await expect(H.getByTestId('opponent-row')).toBeVisible();
  await Promise.all([H.getByTestId('toggle-ready').click(), G.getByTestId('toggle-ready').click()]);
  await expect(H.getByTestId('opp-ready')).toHaveText('準備OK');
  await H.getByTestId('start-online').click();

  await Promise.all([selectSeven(H), selectSeven(G)]);
  for (let r = 0; r < 7; r++) {
    await Promise.all([playFirst(H), playFirst(G)]);
    await expect(H.getByTestId('reveal-screen')).toBeVisible();
    await expect(G.getByTestId('reveal-screen')).toBeVisible();
    await H.getByTestId('next-round').click();
    await G.getByTestId('next-round').click();
  }
  await expect(H.getByTestId('result-screen')).toBeVisible();
  await expect(G.getByTestId('result-screen')).toBeVisible();
  expect(await H.getByTestId('winner').textContent()).toBe(await G.getByTestId('winner').textContent());
  await H.screenshot({ path: 'tests/e2e/screenshots/live-result-phone.png' });

  await H.goto('./#/records');
  await expect(H.getByTestId('online-record')).toContainText(/オンライン対戦：\d勝 \d敗 \d分/);

  expect(host.errors).toEqual([]);
  expect(guest.errors).toEqual([]);
  await host.ctx.close();
  await guest.ctx.close();
});
