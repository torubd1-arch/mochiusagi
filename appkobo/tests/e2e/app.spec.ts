// マイアプリ工房：画面を通した 確認（PC・iPhone サイズ、2端末の同期、ほかのユーザーとの分離）
import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const ME = { email: 'me@example.com', password: 'kobo-pass-1' };
const OTHER = { email: 'other@example.com', password: 'kobo-pass-2' };
const uniq = (s: string) => `${s}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

async function login(page: Page, who = ME) {
  await page.goto('./');
  await page.getByLabel('メールアドレス').fill(who.email);
  await page.getByLabel('パスワード').fill(who.password);
  await page.getByRole('button', { name: 'ログイン' }).click();
  await expect(page.getByText('次は なにを作ろう？')).toBeVisible();
}

/** 追加メニュー（PC はサイドバー、スマホは ＋ボタン） */
async function openAdd(page: Page) {
  const fab = page.getByRole('button', { name: '追加メニュー' });
  if (await fab.isVisible()) await fab.click();
  else await page.locator('.sidebar').getByRole('button', { name: '＋ 追加' }).click();
}

async function addApp(page: Page, name: string, done = false) {
  await openAdd(page);
  await page.getByRole('button', { name: /🚀 新規アプリ/ }).click();
  await page.getByLabel('アプリ名（必須）').fill(name);
  if (done) await page.getByRole('radio', { name: '🎉 制作済み' }).click();
  await page.locator('.sheet-foot').getByRole('button', { name: '登録' }).click();
  await expect(page.locator('.hero h1')).toHaveText(name);
}

async function addIdea(page: Page, title: string, want?: number) {
  await page.getByRole('button', { name: '＋ アイデアを追加' }).click();
  await page.getByLabel('タイトル（必須）').fill(title);
  if (want) await page.getByRole('button', { name: `やりたい度 星${want}` }).click();
  await page.locator('.sheet-foot').getByRole('button', { name: '追加' }).click();
  await expect(page.locator('.idea-title', { hasText: title })).toBeVisible();
}

/** 送信待ちが なくなるまで 待つ（同期済み） */
async function synced(page: Page) {
  await page.goto('./#/settings');
  await expect(page.getByText('✅ 同期済み')).toBeVisible({ timeout: 20000 });
}

test('名前だけで登録 → アイデア → 制作済みにしても アイデアが残る → 横断一覧', async ({ page }) => {
  await login(page);
  const app = uniq('構想アプリ');
  await addApp(page, app);
  await expect(page.locator('.hero .badge')).toHaveText('💭 構想中');
  await addIdea(page, `${app}の案A`, 3);
  await addIdea(page, `${app}の案B`);
  await page.getByLabel('アプリのステータス').selectOption('done');
  await expect(page.locator('.hero .badge')).toHaveText('🎉 制作済み');
  await expect(page.locator('.idea-title', { hasText: `${app}の案A` })).toBeVisible();
  await expect(page.locator('.idea-title', { hasText: `${app}の案B` })).toBeVisible();
  // ホームの 制作済みに 出る
  await page.goto('./#/');
  const card = page.locator('#built .app-card', { hasText: app });
  await expect(card).toBeVisible();
  await expect(card).toContainText('未着手 2');
  // 横断一覧に アプリ名つきで 出る。完了は ふだん 隠れる
  await card.click();
  await page.locator('.idea-row', { hasText: `${app}の案B` }).getByRole('button', { name: /完了にする/ }).click();
  await page.goto('./#/ideas');
  await page.getByLabel('アイデアを検索').fill(app);
  await expect(page.locator('.idea-row', { hasText: `${app}の案A` })).toContainText(app);
  await expect(page.locator('.idea-row', { hasText: `${app}の案B` })).toHaveCount(0);
  await page.getByRole('button', { name: /絞り込み/ }).click();
  await page.getByLabel('完了も表示').check();
  await expect(page.locator('.idea-row', { hasText: `${app}の案B` })).toBeVisible();
  await page.getByLabel('完了も表示').uncheck();
});

test('Claude Code 指示文：選んだアイデアだけが入り、コピー・保存できる', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:4191' });
  await login(page);
  const app = uniq('指示アプリ');
  await addApp(page, app, true);
  await addIdea(page, '選ぶ案その1');
  await addIdea(page, '選ばない案その2');
  await addIdea(page, '選ぶ案その3');
  await page.getByRole('link', { name: '🤖 Claude Code 指示' }).click();
  await page.getByLabel('「選ぶ案その1」を選ぶ').check();
  await page.getByLabel('「選ぶ案その3」を選ぶ').check();
  const box = page.getByLabel('指示文（編集できます）');
  await expect(box).toHaveValue(/選ぶ案その1[\s\S]*選ぶ案その3/);
  const text = await box.inputValue();
  expect(text).toContain(app);
  expect(text).toContain('選ぶ案その3');
  expect(text).not.toContain('選ばない案その2');
  for (const must of ['既存', '他の機能', '確認', 'テスト', '報告']) expect(text).toContain(must);
  // 手で直して、下の コピーボタンで コピー
  await box.fill(text + '\n追記：よろしくお願いします');
  await page.locator('.prompt-page .row').getByRole('button', { name: '📋 全文コピー' }).click();
  await expect(page.getByText(/コピーしました/)).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('追記：よろしくお願いします');
  expect(clip).not.toContain('選ばない案その2');
  // .md で 保存
  // この環境の ヘッドレス Chromium は 日本語のファイル名を「download」に 置きかえるので、アプリが 付けた名前を 直接 確かめる
  await page.evaluate(() => {
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      (window as unknown as { __dl: string }).__dl = this.download;
      return orig.call(this);
    };
  });
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: '💾 .md で保存' }).click();
  const file = await dl;
  expect(await page.evaluate(() => (window as unknown as { __dl: string }).__dl)).toMatch(new RegExp(`^${app}_改修指示_\\d{4}-\\d{2}-\\d{2}\\.md$`));
  expect(readFileSync((await file.path())!, 'utf8')).toContain('選ぶ案その1');
});

test('受信箱 → 既存アプリのアイデア／新規構想／共通アイデア（進み具合は アプリごと）', async ({ page }) => {
  await login(page);
  const a1 = uniq('受信先1');
  const a2 = uniq('受信先2');
  await addApp(page, a1, true);
  await addApp(page, a2, true);
  await page.goto('./#/inbox');
  const memoA = uniq('思いつきA');
  const memoB = uniq('思いつきB');
  const memoC = uniq('思いつきC');
  for (const m of [memoA, memoB, memoC]) {
    await page.getByLabel('ひらめいたこと').fill(m);
    if (m === memoA) {
      await page.getByRole('button', { name: '＋ 補足メモ' }).click();
      await page.getByLabel('補足メモ').fill('メモの中身はそのまま');
    }
    await page.getByRole('button', { name: '入れる' }).click();
    await expect(page.locator('.inbox-row', { hasText: m })).toBeVisible();
  }
  // A → 既存アプリのアイデア（メモを引き継ぐ）
  await page.locator('.inbox-row', { hasText: memoA }).getByRole('button', { name: '振り分ける' }).click();
  await page.getByRole('radio', { name: /既存アプリの/ }).click();
  await page.getByLabel('どのアプリ？').selectOption({ label: `${a1}（制作済み）` });
  await page.locator('.sheet-foot').getByRole('button', { name: '振り分ける' }).click();
  await expect(page.locator('.inbox-row', { hasText: memoA })).toHaveCount(0);
  // C → 共通アイデア（2アプリ）
  await page.locator('.inbox-row', { hasText: memoC }).getByRole('button', { name: '振り分ける' }).click();
  await page.getByRole('radio', { name: /共通アイデアへ/ }).click();
  await page.locator('.app-checks label', { hasText: a1 }).click();
  await page.locator('.app-checks label', { hasText: a2 }).click();
  await page.locator('.sheet-foot').getByRole('button', { name: '振り分ける' }).click();
  // B → 新規アプリの構想
  await page.locator('.inbox-row', { hasText: memoB }).getByRole('button', { name: '振り分ける' }).click();
  await page.getByRole('radio', { name: /新規アプリの/ }).click();
  await page.locator('.sheet-foot').getByRole('button', { name: '振り分ける' }).click();
  await expect(page.locator('.hero h1')).toHaveText(memoB);
  await expect(page.locator('.hero .badge')).toHaveText('💭 構想中');

  // A は a1 のアイデアになり、メモが説明に入っている
  await page.goto('./#/ideas');
  await page.getByLabel('アイデアを検索').fill(memoA);
  await page.locator('.idea-row', { hasText: memoA }).locator('.idea-main').click();
  // 説明が 入っていれば 最初から 開いている
  await expect(page.getByRole('button', { name: '＋ 説明・参考URL・画像・タグ' })).toHaveCount(0);
  await expect(page.getByLabel('説明', { exact: true })).toHaveValue('メモの中身はそのまま');
  await expect(page.getByText('📥 受信箱から')).toBeVisible();
  await page.getByRole('button', { name: '閉じる' }).click();

  // 共通アイデア：a1 だけ 完了にしても a2 は 未着手のまま
  await page.goto('./#/commons');
  await page.locator('.common-row', { hasText: memoC }).click();
  await page.getByLabel(`${a1}での進み具合`).selectOption('done');
  await expect(page.locator('.per-app-row', { hasText: a1 }).locator('.badge')).toHaveText('✅ 完了');
  await expect(page.locator('.per-app-row', { hasText: a2 }).locator('.badge')).toHaveText('🌱 未着手');
  await page.goto('./#/commons');
  await expect(page.locator('.common-row', { hasText: memoC })).toContainText('1 / 2 アプリ 完了');
});

test('受信箱のメモは 振り分けずに 直して 保存できる（読みこみ直しても 残る）', async ({ page }) => {
  await login(page);
  const before = uniq('直す前');
  const after = uniq('直した後');
  await page.goto('./#/inbox');
  await page.getByLabel('ひらめいたこと').fill(before);
  await page.getByRole('button', { name: '入れる' }).click();
  await page.locator('.inbox-row', { hasText: before }).getByRole('button', { name: '振り分ける' }).click();
  const save = page.locator('.sheet-foot').getByRole('button', { name: '保存' });
  await expect(save).toBeDisabled();
  await page.getByLabel('タイトル', { exact: true }).fill(after);
  await page.getByLabel('メモ（そのまま引き継ぎます）').fill('あとから足した補足');
  await save.click();
  await expect(page.getByText('メモを保存しました')).toBeVisible();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await synced(page);
  await page.goto('./#/inbox');
  await page.reload();
  const row = page.locator('.inbox-row', { hasText: after });
  await expect(row).toContainText('あとから足した補足');
  await expect(page.locator('.inbox-row', { hasText: before })).toHaveCount(0);
  // 後かたづけ
  await row.getByRole('button', { name: '振り分ける' }).click();
  await page.locator('.sheet-foot').getByRole('button', { name: /削除/ }).click();
  await page.getByRole('button', { name: '削除する' }).click();
  await expect(row).toHaveCount(0);
});

test('2台の端末で 同じデータ（画像も）／ほかのユーザーには 見えない', async ({ browser, page }) => {
  const app = uniq('同期アプリ');
  // 端末A：登録して 画像も つける
  await login(page);
  await addApp(page, app, true);
  await page.getByRole('button', { name: '✏️ 編集' }).click();
  await page.getByRole('button', { name: '絵文字 🎮' }).click();
  await page.locator('input[type=file]').last().setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: png() });
  await expect(page.locator('.img-strip img')).toHaveCount(1);
  await page.locator('.sheet-foot').getByRole('button', { name: '保存' }).click();
  await expect(page.locator('.shots img')).toHaveCount(1);
  await addIdea(page, '端末Aで書いた案');
  await synced(page);

  // 端末B：別の ブラウザ（端末の保存は からっぽ）
  const b = await newDevice(browser);
  await login(b);
  await b.getByLabel('アプリを検索').fill(app);
  await b.locator('.app-card', { hasText: app }).click();
  await expect(b.locator('.idea-title', { hasText: '端末Aで書いた案' })).toBeVisible();
  await expect(b.locator('.shots img')).toHaveCount(1, { timeout: 15000 });
  expect(await b.locator('.shots img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  // 端末Bで 変えて、端末Aに 伝わる
  await addIdea(b, '端末Bで書いた案');
  await synced(b);
  await page.reload();
  await page.goto('./#/ideas');
  await page.getByLabel('アイデアを検索').fill('端末Bで書いた案');
  await expect(page.locator('.idea-row', { hasText: app })).toBeVisible({ timeout: 20000 });
  await b.context().close();

  // ほかのユーザー：見えない
  const o = await newDevice(browser);
  await login(o, OTHER);
  await o.getByLabel('アプリを検索').fill(app);
  await expect(o.locator('.app-card', { hasText: app })).toHaveCount(0);
  await o.goto('./#/ideas');
  await o.getByLabel('アイデアを検索').fill('端末Aで書いた案');
  await expect(o.locator('.idea-row')).toHaveCount(0);
  await o.context().close();
});

test('バックアップ → 削除 → 復元（今のデータは消えず、ちがうものは確認）', async ({ page }) => {
  await login(page);
  const app = uniq('バックアップ');
  await addApp(page, app, true);
  await addIdea(page, '残したい案');
  await page.goto('./#/settings');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: '💾 バックアップを保存' }).click();
  const path = (await (await dl).path())!;
  const json = JSON.parse(readFileSync(path, 'utf8'));
  expect(json.app).toBe('app-kobo');
  expect(JSON.stringify(json.records)).toContain(app);

  // 削除する
  await page.goto('./#/');
  await page.getByLabel('アプリを検索').fill(app);
  await page.locator('.app-card', { hasText: app }).click();
  await page.getByRole('button', { name: '🗑️ 削除' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '削除する' }).click();
  await expect(page.getByText('次は なにを作ろう？')).toBeVisible();
  // 別の アプリを 新しく 作っておく（復元で 消えないこと）
  const keep = uniq('復元後も残る');
  await addApp(page, keep);

  // 復元：新しいものだけ 追加
  await page.goto('./#/settings');
  await page.locator('input[type=file][accept*=json]').setInputFiles(path);
  const dlg = page.getByRole('dialog', { name: 'バックアップを読みこみますか？' });
  await expect(dlg).toContainText('この端末に ないもの');
  await dlg.getByRole('button', { name: /新しいものだけ 追加/ }).click();
  await expect(page.getByText(/読みこみました/)).toBeVisible();
  await page.goto('./#/');
  await page.getByLabel('アプリを検索').fill(app);
  await page.locator('.app-card', { hasText: app }).click();
  await expect(page.locator('.idea-title', { hasText: '残したい案' })).toBeVisible();
  await page.goto('./#/');
  await page.getByLabel('アプリを検索').fill(keep);
  await expect(page.locator('.plan-row', { hasText: keep })).toBeVisible();
});

test('開発実績・画面の大きさ（はみ出しなし・ナビの出しわけ）', async ({ page }, info) => {
  await login(page);
  const app = uniq('実績アプリ');
  await addApp(page, app, true);
  await addIdea(page, '実績になる案');
  await page.locator('.idea-row', { hasText: '実績になる案' }).getByRole('button', { name: /完了にする/ }).click();
  await page.goto('./#/stats');
  const year = new Date().getFullYear();
  await expect(page.getByRole('heading', { name: new RegExp(`完成したアプリ（${year}年：[1-9]`) })).toBeVisible();
  await expect(page.getByRole('heading', { name: new RegExp(`完了した改修アイデア（${year}年：[1-9]`) })).toBeVisible();
  await expect(page.locator('.recent', { hasText: app })).toBeVisible();
  await expect(page.locator('.recent', { hasText: '実績になる案' })).toBeVisible();

  const phone = info.project.name === 'iphone';
  for (const path of ['./#/', './#/ideas', './#/inbox', './#/stats', './#/settings']) {
    await page.goto(path);
    await expect(page.locator('.bottom-nav')).toBeVisible({ visible: phone });
    await expect(page.locator('.sidebar')).toBeVisible({ visible: !phone });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, `${path} が 横に はみ出している`).toBeLessThanOrEqual(0);
  }
});

async function newDevice(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: 'http://localhost:4191/' });
  return ctx.newPage();
}

/** 8×8 の PNG（赤） */
function png(): Buffer {
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Hu6VJ0AAAAAElFTkSuQmCC',
    'base64',
  );
}
