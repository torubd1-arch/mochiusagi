import { expect, test, type Page } from '@playwright/test';

const noOverflow = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test('相談 → 根拠つき結果 → 記録 → 再読み込み → 削除', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4188/') && !r.url().startsWith('blob:')) outside.push(r.url()); });
  await page.goto('./');
  await noOverflow(page);
  await page.screenshot({ path: `test-results/${test.info().project.name}-home.png`, fullPage: true });
  await page.getByRole('button', { name: /三浦桃香/ }).click();
  await page.getByRole('button', { name: 'スライス' }).click();
  await page.getByRole('radiogroup', { name: 'そのあと曲がる向き' }).getByRole('radio', { name: '右', exact: true }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'アドバイスを見る' }).click();
  await expect(page.getByRole('heading', { name: 'いちばん大事な1つ' })).toBeVisible();
  await expect(page.getByText('ひじを返し').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /真っ直ぐ、遠くに飛ばす/ }).first()).toHaveAttribute('href', 'https://www.descente.co.jp/media/editors_picks/feature/28751/');
  await expect(page.getByText('背中が目標')).toHaveCount(0);
  await page.getByRole('button', { name: '今日意識することにする' }).click();
  await page.getByLabel('実践した').check();
  await page.getByRole('button', { name: '改善した' }).click();
  await noOverflow(page);
  await page.screenshot({ path: `test-results/${test.info().project.name}-result.png`, fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: '今日意識すること' })).toBeVisible();
  await page.getByRole('button', { name: '履歴' }).click();
  await expect(page.getByText('実践した・改善した')).toBeVisible();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: '削除' }).click();
  await expect(page.getByText('まだ相談はありません。')).toBeVisible();
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});

test('資料のないコーチは不足と表示。登録して承認すると使える。バックアップを戻せる', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'コーチ管理' }).click();
  await page.getByLabel(/^表示名/).fill('試験コーチ');
  await page.getByRole('button', { name: '追加する' }).click();
  await page.getByRole('button', { name: '← もどる' }).click();
  await page.getByRole('button', { name: '← もどる' }).click();
  await page.getByRole('button', { name: /試験コーチ/ }).click();
  await page.getByRole('button', { name: 'ダフリ' }).click();
  await page.getByRole('button', { name: 'アドバイスを見る' }).click();
  await expect(page.getByRole('heading', { name: 'このコーチの確認済み資料が不足しています' })).toBeVisible();
  await page.getByRole('button', { name: '資料を登録する' }).click();

  await page.getByRole('button', { name: '＋ 資料を追加' }).click();
  await page.getByLabel('タイトル').fill('テスト資料');
  await page.getByLabel(/^URL/).fill('https://example.com/video');
  await page.getByLabel(/内容を確認した日/).fill('2026-01-02');
  await page.getByRole('button', { name: '保存', exact: true }).click();

  await page.getByRole('button', { name: '＋ カードを追加' }).click();
  await page.getByLabel('根拠の資料').selectOption({ label: 'テスト資料' });
  await page.getByRole('group', { name: '当てはまる症状' }).getByRole('button', { name: 'ダフリ' }).click();
  await page.getByLabel(/指導の要約/).fill('試験の要約');
  await page.getByLabel('おすすめの改善').fill('試験の改善');
  await page.getByRole('button', { name: '承認して保存' }).click();
  await expect(page.getByRole('status')).toContainText('チェック');
  await page.getByLabel(/確認した$/).check();
  await noOverflow(page);
  await page.getByRole('button', { name: '承認して保存' }).click();
  await expect(page.getByText('承認済み').first()).toBeVisible();

  await page.getByRole('button', { name: '← もどる' }).click();
  await page.getByRole('button', { name: '← もどる' }).click();
  await page.getByRole('button', { name: /試験コーチ/ }).click();
  await page.getByRole('button', { name: 'ダフリ' }).click();
  await page.getByRole('button', { name: 'アドバイスを見る' }).click();
  await expect(page.getByText('試験の改善').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'テスト資料' })).toHaveAttribute('href', 'https://example.com/video');

  await page.getByRole('button', { name: '← もどる' }).click();
  await page.getByRole('button', { name: 'バックアップ' }).click();
  const before = await page.getByText(/^コーチ \d+・資料/).textContent();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'JSON を書き出す' }).click()]);
  const file = await download.path();
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'すべてのデータを削除' }).click();
  await expect(page.getByText('コーチ 0・資料 0・カード 0・相談 0')).toBeVisible();
  await page.getByLabel('バックアップのファイル').setInputFiles(file);
  await expect(page.getByText(before!)).toBeVisible();
});

test('前の版で名前だけ登録された端末にも、標準の資料が入る', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: /てらゆー/ })).toBeVisible();
  // 前の版のデータ（資料なし・library や lies の項目なし）に置き換える
  await page.evaluate(() => new Promise<void>((done, fail) => {
    const r = indexedDB.open('my-golf-coach', 1);
    r.onsuccess = () => {
      const at = '2026-01-01T00:00:00.000Z';
      const tx = r.result.transaction('data', 'readwrite');
      tx.objectStore('data').put({
        app: 'my-golf-coach', schema: 1, sources: [], cards: [], consultations: [], settings: { last: null, focus: null },
        coaches: ['三浦桃香', 'てらゆー', '侍伊織'].map((displayName, i) => ({ id: `coach-${i + 1}`, displayName, officialUrl: '', description: '', createdAt: at, updatedAt: at })),
      }, 'all');
      tx.oncomplete = () => { r.result.close(); done(); };
      tx.onerror = () => fail(tx.error);
    };
  }));
  await page.reload();
  await expect(page.getByText('確認済みの資料がまだありません')).toHaveCount(0);
  await page.getByRole('button', { name: /てらゆー/ }).click();
  await page.getByRole('radio', { name: 'アプローチ' }).click();
  await page.getByRole('button', { name: 'バンカーの目玉' }).click();
  await noOverflow(page);
  await page.screenshot({ path: `test-results/${test.info().project.name}-ask.png`, fullPage: true });
  await page.getByRole('button', { name: 'アドバイスを見る' }).click();
  await expect(page.getByText(/自分に向くくらいかぶせ/).first()).toBeVisible();
  await page.screenshot({ path: `test-results/${test.info().project.name}-bunker.png` });
});
