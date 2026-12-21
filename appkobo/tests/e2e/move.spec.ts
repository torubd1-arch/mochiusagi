// 「この端末だけ」で 使っていた データが、Supabase に つないで ログインしたあと アカウントへ 移せる（画像も）
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const LOCAL = 'http://localhost:4192/';
const SYNCED = 'http://localhost:4191/';
const ME = { email: 'me@example.com', password: 'kobo-pass-1' };
const env = readFileSync('.env.e2e', 'utf8');
const URL_ = /VITE_SUPABASE_URL=(.+)/.exec(env)![1].trim();
const KEY = /VITE_SUPABASE_ANON_KEY=(.+)/.exec(env)![1].trim();
const uniq = (s: string) => `${s}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

async function openAdd(page: Page) {
  const fab = page.getByRole('button', { name: '追加メニュー' });
  if (await fab.isVisible()) await fab.click();
  else await page.locator('.sidebar').getByRole('button', { name: '＋ 追加' }).click();
}

async function login(page: Page) {
  await page.getByLabel('メールアドレス').fill(ME.email);
  await page.getByLabel('パスワード').fill(ME.password);
  await page.getByRole('button', { name: 'ログイン' }).click();
  await expect(page.getByText('次は なにを作ろう？')).toBeVisible();
}

function png(): Buffer {
  return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Hu6VJ0AAAAAElFTkSuQmCC', 'base64');
}

test('この端末だけ → 接続先を入れて ログイン → アカウントへ移す → 別の端末でも見える', async ({ page, browser }) => {
  const app = uniq('端末だけアプリ');
  const memo = uniq('端末だけメモ');

  // 1. 接続先なし（この端末だけ）で 登録する
  await page.goto(LOCAL);
  await expect(page.getByText('次は なにを作ろう？')).toBeVisible();
  await expect(page.locator('.sync-dot.local').filter({ visible: true })).toContainText('この端末だけ');
  await openAdd(page);
  await page.getByRole('button', { name: /🚀 新規アプリ/ }).click();
  await page.getByLabel('アプリ名（必須）').fill(app);
  await page.getByRole('radio', { name: '🎉 制作済み' }).click();
  await page.getByRole('button', { name: '＋ アイコン・URL・メモなども入れる' }).click();
  await page.locator('input[type=file]').last().setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: png() });
  await expect(page.locator('.img-strip img')).toHaveCount(1);
  await page.locator('.sheet-foot').getByRole('button', { name: '登録' }).click();
  await expect(page.locator('.hero h1')).toHaveText(app);
  await page.getByRole('button', { name: '＋ アイデアを追加' }).click();
  await page.getByLabel('タイトル（必須）').fill('端末だけで書いた案');
  await page.locator('.sheet-foot').getByRole('button', { name: '追加' }).click();
  await expect(page.locator('.idea-title', { hasText: '端末だけで書いた案' })).toBeVisible();
  await page.goto(LOCAL + '#/inbox');
  await page.getByLabel('ひらめいたこと').fill(memo);
  await page.getByRole('button', { name: '入れる' }).click();
  await expect(page.locator('.inbox-row', { hasText: memo })).toBeVisible();
  const createdAt = await page.locator('.inbox-row', { hasText: memo }).locator('small').getAttribute('title');

  // 2. 設定で 接続先を 入れる（読みこみなおして ログイン画面へ）
  await page.goto(LOCAL + '#/settings');
  await page.getByLabel('Project URL').fill(URL_);
  await page.getByLabel('Publishable key').fill(KEY);
  await page.getByRole('button', { name: '保存して つなぐ' }).click();
  await expect(page.getByRole('button', { name: 'ログイン' })).toBeVisible({ timeout: 10000 });

  // 3. ログインすると 案内が出る。押すまでは 移さない
  await page.goto(LOCAL);
  await login(page);
  const banner = page.locator('.banner', { hasText: 'この端末だけで 登録した データが' });
  await expect(banner).toContainText('3 件');
  await banner.getByRole('button', { name: 'アカウントへ移す' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '移す', exact: true }).click();
  await expect(page.getByText(/件 移しました/)).toBeVisible();
  await expect(banner).toHaveCount(0);

  // アカウント側に 入っている（受信箱の 登録日も そのまま）
  await page.getByLabel('アプリを検索').fill(app);
  await page.locator('.app-card', { hasText: app }).click();
  await expect(page.locator('.idea-title', { hasText: '端末だけで書いた案' })).toBeVisible();
  await expect(page.locator('.shots img')).toHaveCount(1);
  await page.goto(LOCAL + '#/inbox');
  await expect(page.locator('.inbox-row', { hasText: memo }).locator('small')).toHaveAttribute('title', createdAt!);

  // サーバーに 送りおわるまで 待つ
  await page.goto(LOCAL + '#/settings');
  await expect(page.getByText('✅ 同期済み')).toBeVisible({ timeout: 20000 });

  // 読みこみなおしても 案内は 出ない（この端末だけの 分は 移しおわった）
  await page.goto(LOCAL);
  await page.reload();
  await expect(page.getByText('次は なにを作ろう？')).toBeVisible();
  await expect(page.locator('.banner', { hasText: 'この端末だけで 登録した データが' })).toHaveCount(0);

  // 4. 別の端末（別の ブラウザ）で ログインしても 見える（画像も）
  const other = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await other.goto(SYNCED);
  await login(other);
  await other.getByLabel('アプリを検索').fill(app);
  await other.locator('.app-card', { hasText: app }).click();
  await expect(other.locator('.idea-title', { hasText: '端末だけで書いた案' })).toBeVisible();
  await expect(other.locator('.shots img')).toHaveCount(1, { timeout: 15000 });
  expect(await other.locator('.shots img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await other.goto(SYNCED + '#/inbox');
  await expect(other.locator('.inbox-row', { hasText: memo })).toBeVisible();
  await other.context().close();
});
