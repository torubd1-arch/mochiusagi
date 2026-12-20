import { expect, test, type Page } from '@playwright/test';

type Q = {
  kind: string; answer: unknown; choices?: { label: string }[]; items?: string[]; left?: string; right?: string;
  target?: { h: number; m: number }; start?: { h: number; m: number }; step?: number;
};

async function current(page: Page): Promise<{ q: Q; phase: string; paused: boolean }> {
  await page.waitForFunction(() => {
    const t = (window as unknown as { __tdq?: { phase: string; paused: boolean } }).__tdq;
    return t && t.phase === 'answer' && !t.paused;
  });
  return page.evaluate(() => (window as unknown as { __tdq: { q: Q; phase: string; paused: boolean } }).__tdq);
}

async function answer(page: Page, correct: boolean) {
  const { q } = await current(page);
  const area = page.locator('main.question');
  if (q.kind === 'choice') {
    const i = correct ? (q.answer as number) : ((q.answer as number) + 1) % 3;
    await area.locator('.choice').nth(i).click();
  } else if (q.kind === 'compare') {
    const side = correct ? (q.answer as string) : q.answer === 'left' ? 'right' : 'left';
    await area.locator('.cmp').nth(['left', 'same', 'right'].indexOf(side)).click();
  } else if (q.kind === 'order') {
    const ord = correct ? (q.answer as number[]) : [...(q.answer as number[])].reverse();
    for (const i of ord) await area.locator('.order-item').nth(i).click();
  } else if (q.kind === 'number') {
    const v = String(correct ? (q.answer as number) : (q.answer as number) + 1);
    for (const d of v) await area.getByRole('button', { name: d, exact: true }).click();
    await area.getByRole('button', { name: 'OK', exact: true }).click();
  } else if (q.kind === 'clockSet') {
    if (correct) {
      const s = q.start!, t = q.target!;
      const diff = ((((t.h % 12) * 60 + t.m) - ((s.h % 12) * 60 + s.m)) % 720 + 720) % 720;
      for (let i = 0; i < Math.floor(diff / 60); i++) await area.getByRole('button', { name: '1時間 すすめる' }).click();
      for (let i = 0; i < (diff % 60) / q.step!; i++) await area.getByRole('button', { name: `${q.step}分 すすめる` }).click();
    }
    await area.getByRole('button', { name: 'これで OK' }).click();
  }
}

async function startCourse(page: Page, name: RegExp) {
  await page.getByRole('button', { name: /タイムアタック/ }).click();
  await page.getByRole('button', { name }).click();
}

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  await page.goto('./?e2e=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('10問を ノーミスで クリア → ベスト・ノーミス・クリスタル', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'たんいダッシュ！' })).toBeVisible();
  await noHorizontalScroll(page);
  await startCourse(page, /水の国 Lv1/);
  await answer(page, true);
  await noHorizontalScroll(page);
  for (let i = 1; i < 10; i++) await answer(page, true);
  await expect(page.getByRole('heading', { name: 'ゴール！' })).toBeVisible();
  await expect(page.getByText('ノーミス！')).toBeVisible();
  await expect(page.getByTestId('new-best')).toBeVisible();
  await expect(page.locator('.r-first')).toContainText('10 / 10');
  await expect(page.getByText(/クリスタル \+\d+/)).toBeVisible();
  await noHorizontalScroll(page);
  // 再読みこみしても 記録が のこる
  await page.reload();
  await page.getByRole('button', { name: /きろく/ }).click();
  await expect(page.locator('.best-table')).toContainText(/\d+\.\d/);
});

test('まちがえると 解説 → +3びょう → にた問題に こたえる', async ({ page }) => {
  await startCourse(page, /長さの国 Lv1/);
  await answer(page, false);
  const ex = page.getByRole('dialog', { name: 'かいせつ' });
  await expect(ex).toBeVisible();
  await expect(ex.locator('.ex-answer ruby').first()).toContainText('答');
  await expect(ex.locator('.ex-answer rt').first()).toHaveText('こた'); // ふりがな
  await expect(ex).toContainText('+3びょう');
  await expect(page.locator('.is-answer').first()).toBeVisible();
  await expect(page.locator('.t-pen')).toContainText('+3');
  await ex.getByRole('button', { name: /にた もんだいに ちょうせん/ }).click();
  // にた問題に もういちど（せいかい するまで すすまない）
  await expect(page.locator('.q-no')).toHaveText('ゲート 1');
  await answer(page, true);
  for (let i = 1; i < 10; i++) await answer(page, true);
  await expect(page.getByRole('heading', { name: 'ゴール！' })).toBeVisible();
  await expect(page.locator('.r-first')).toContainText('9 / 10');
  await expect(page.getByText(/ペナルティ 3びょう/)).toBeVisible();
  await expect(page.getByText('ノーミス！')).toHaveCount(0);
});

test('まちがえると 解説を ずんだもんの 声で 読む（もういちど きける）', async ({ page }) => {
  // 鳴らした 音声の 数を 数える
  await page.addInitScript(() => {
    const w = window as unknown as { __voiceStarts: number };
    w.__voiceStarts = 0;
    const orig = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: Parameters<AudioBufferSourceNode['start']>) {
      w.__voiceStarts++;
      return orig.apply(this, a);
    };
  });
  await page.reload();
  const voices: string[] = [];
  page.on('response', (r) => { if (/\/voice\/[0-9a-z]+\.m4a$/.test(r.url()) && r.ok()) voices.push(r.url()); });
  await startCourse(page, /水の国 Lv1/);
  await answer(page, false);
  const ex = page.getByRole('dialog', { name: 'かいせつ' });
  await expect(ex.getByRole('button', { name: 'かいせつを もういちど きく' })).toBeVisible();
  await expect(ex).toContainText('こえ：VOICEVOX:ずんだもん');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __voiceStarts: number }).__voiceStarts)).toBeGreaterThanOrEqual(3);
  expect(voices.length).toBeGreaterThanOrEqual(3);
  const first = await page.evaluate(() => (window as unknown as { __voiceStarts: number }).__voiceStarts);
  await ex.getByRole('button', { name: 'かいせつを もういちど きく' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __voiceStarts: number }).__voiceStarts)).toBeGreaterThan(first);
});

test('とちゅうで 再読みこみ → つづきから（きろくには のこらない）', async ({ page }) => {
  await startCourse(page, /時計の国 Lv1/);
  for (let i = 0; i < 3; i++) await answer(page, true);
  await page.reload();
  await page.getByRole('button', { name: 'つづきから' }).click();
  await expect(page.getByRole('dialog', { name: 'ていし ちゅう' })).toBeVisible();
  await page.getByRole('button', { name: /つづける/ }).click();
  for (let i = 3; i < 10; i++) await answer(page, true);
  await expect(page.getByRole('heading', { name: 'ゴール！' })).toBeVisible();
  await expect(page.getByText('とちゅうから つづけた ので、きろくには のこらないよ')).toBeVisible();
});

test('きょうのぼうけん と れんしゅうの たしかめ', async ({ page }) => {
  await page.getByRole('button', { name: /きょうの ぼうけん/ }).click();
  for (let i = 0; i < 10; i++) await answer(page, true);
  await expect(page.getByText('きょうの ぼうけん', { exact: true })).toBeVisible();
  await expect(page.getByText(/きょうの ぼうけん たっせい/)).toBeVisible();
  await page.getByRole('button', { name: 'ホーム' }).last().click();
  await page.getByRole('button', { name: /れんしゅう/ }).click();
  await page.getByRole('tab', { name: /カップ/ }).click();
  await page.getByRole('button', { name: /くむ/ }).click();
  await expect(page.getByText('100 mL ＝ 1 dL')).toBeVisible();
  await page.getByRole('button', { name: /たしかめ 3もん/ }).click();
  for (let i = 0; i < 3; i++) await answer(page, true);
  await expect(page.getByRole('heading', { name: 'たしかめ おわり！' })).toBeVisible();
});

async function openSettings(page: Page) {
  await page.getByRole('button', { name: /せってい/ }).click();
  const txt = await page.locator('.gate-q').innerText();
  const [a, b] = txt.match(/\d+/g)!.map(Number);
  await page.getByLabel('答え').fill(String(a * b));
  await page.getByRole('button', { name: 'ひらく' }).click();
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
}

test('音の設定・保護者画面・レベル自由選択が 保存される', async ({ page }) => {
  await openSettings(page);
  await page.getByLabel(/音を消す/).check();
  await page.getByLabel(/すべてのコースを自由に/).check();
  await page.reload();
  await expect(page.getByRole('button', { name: /おと なし/ })).toBeVisible();
  await page.getByRole('button', { name: /タイムアタック/ }).click();
  await expect(page.getByRole('button', { name: /ミックス王国 Lv3/ })).toBeEnabled();
  await page.getByRole('button', { name: /もどる/ }).click();
  await page.getByRole('button', { name: /おうちの かたへ/ }).click();
  const txt = await page.locator('.gate-q').innerText();
  const [a, b] = txt.match(/\d+/g)!.map(Number);
  await page.getByLabel('答え').fill(String(a * b));
  await page.getByRole('button', { name: 'ひらく' }).click();
  await expect(page.getByRole('heading', { name: '保護者向けの記録' })).toBeVisible();
  await page.getByRole('tab', { name: '30日' }).click();
  await noHorizontalScroll(page);
});

test('絵で おぼえる：だんかいが すすむ・絵なしでは ヒント・たんいずかん', async ({ page }) => {
  // はじめは 絵つき。ノーミスで クリアすると だんかいが すすむ
  await startCourse(page, /水の国 Lv1/);
  await current(page);
  await expect(page.locator('.q-visual')).toBeVisible();
  for (let i = 0; i < 10; i++) await answer(page, true);
  await expect(page.getByRole('heading', { name: 'ゴール！' })).toBeVisible();
  const pics = await page.evaluate(() => JSON.parse(localStorage.getItem('tanidash.v1')!).pics);
  expect(Object.values(pics).some((p) => (p as { stage: number }).stage >= 1)).toBe(true);
  // 絵なしの だんかいにして、ヒントを おすと 絵が でる
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('tanidash.v1')!);
    for (const k of Object.keys(d.pics)) d.pics[k] = { stage: 2, streak: 0, best: 2 };
    localStorage.setItem('tanidash.v1', JSON.stringify(d));
  });
  await page.reload();
  await startCourse(page, /水の国 Lv1/);
  await current(page);
  const hint = page.getByRole('button', { name: /ヒント/ });
  await expect(hint).toBeVisible();
  await expect(page.locator('.q-visual')).toHaveCount(0);
  await hint.click();
  await expect(page.locator('.q-visual')).toBeVisible();
  await page.getByRole('button', { name: 'とめる' }).click();
  await page.getByRole('button', { name: /やめて もどる/ }).click();
  // ずかん：ハンコ
  await page.getByRole('button', { name: /たんいずかん/ }).click();
  await expect(page.getByRole('heading', { name: 'たんいずかん' })).toBeVisible();
  await expect(page.locator('.zcard.done').first()).toBeVisible();
  await noHorizontalScroll(page);
});

test('ロックされた コースは えらべない', async ({ page }) => {
  await page.getByRole('button', { name: /タイムアタック/ }).click();
  await expect(page.getByRole('button', { name: /水の国 Lv2/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /ミックス王国 Lv1/ })).toBeDisabled();
});

test('オフラインでも ひらける（Service Worker）', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // SW の管理下に入る
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'たんいダッシュ！' })).toBeVisible();
  await context.setOffline(false);
});
