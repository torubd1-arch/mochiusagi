// オンライン対戦の E2E テスト：独立した2つのブラウザ（スマホとPC）で対戦する。
// サーバーはローカル疑似サーバー（本番と同じサーバー処理と SQL）。
import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const EMU = 'http://localhost:54399';
const SHOTS = 'tests/e2e/screenshots';
mkdirSync(SHOTS, { recursive: true });

interface Player { ctx: BrowserContext; page: Page }

async function newPlayer(browser: Browser, kind: 'phone' | 'pc', baseURL: string): Promise<Player> {
  const opts = kind === 'phone' ? { ...devices['Pixel 7'] } : { viewport: { width: 1366, height: 900 } };
  const ctx = await browser.newContext({ ...opts, baseURL, locale: 'ja-JP' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  (page as Page & { errors?: string[] }).errors = errors;
  // 演出を省略してテストを速くする
  await page.goto('/#/settings');
  await page.getByTestId('anim-off').click();
  return { ctx, page };
}

async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const r = await fetch(`${EMU}/__test/sql`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql: text, params }) });
  return (await r.json()) as T[];
}

async function createRoom(p: Page, name: string): Promise<{ code: string; roomId: string }> {
  await p.goto('/#/online');
  await p.getByTestId('online-create').click();
  await p.getByTestId('online-name').fill(name);
  await p.getByTestId('create-room').click();
  await expect(p.getByTestId('room-code')).toHaveText(/^[0-9]{6}$/);
  const code = (await p.getByTestId('room-code').textContent()) as string;
  const roomId = p.url().split('/online/room/')[1];
  return { code, roomId };
}

async function joinByUrl(p: Page, code: string, name: string) {
  await p.goto(`/#/online/join?code=${code}`);
  await expect(p.getByTestId('join-code-fixed')).toHaveText(code); // コード入力は省略される
  await p.getByTestId('online-name').fill(name);
  await p.getByTestId('join-room').click();
  await expect(p.getByTestId('lobby')).toBeVisible();
}

async function readyAndStart(host: Page, guest: Page) {
  await expect(host.getByTestId('opponent-row')).toBeVisible();
  await Promise.all([host.getByTestId('toggle-ready').click(), guest.getByTestId('toggle-ready').click()]);
  await expect(host.getByTestId('opp-ready')).toHaveText('準備OK');
  await expect(host.getByTestId('my-ready')).toHaveText('準備OK');
  await expect(guest.getByTestId('wait-host')).toBeVisible();
  await host.getByTestId('start-online').click();
}

async function selectSeven(p: Page) {
  await expect(p.locator('.topic-list li')).toHaveCount(7); // 全7ラウンドのお題が公開される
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

async function setup(browser: Browser, baseURL: string, names: [string, string] = ['ホスト', 'ゲスト']) {
  const host = await newPlayer(browser, 'phone', baseURL);
  const guest = await newPlayer(browser, 'pc', baseURL);
  const { code, roomId } = await createRoom(host.page, names[0]);
  await expect(host.page.getByTestId('waiting-opponent')).toBeVisible();
  await joinByUrl(guest.page, code, names[1]);
  return { host, guest, code, roomId };
}

test('2台の端末でルームを作って参加し、勝敗が確定するまで対戦できる（相手の未公開カードは通信にも含まれない）', async ({ browser, baseURL }) => {
  const { host, guest, roomId } = await setup(browser, baseURL as string, ['あおい', 'はると']);
  const H = host.page;
  const G = guest.page;
  await H.screenshot({ path: `${SHOTS}/online-lobby-phone.png` });

  // ホストが受け取ったサーバーの応答をすべて記録する
  const received: string[] = [];
  H.on('response', async (r) => {
    if (!r.url().startsWith(EMU) || r.url().includes('/realtime/')) return;
    received.push(await r.text().catch(() => ''));
  });

  await readyAndStart(H, G);
  // 2人同時に選抜
  await Promise.all([selectSeven(H), selectSeven(G)]);
  await expect(H.getByTestId('play-screen')).toBeVisible();
  await H.screenshot({ path: `${SHOTS}/online-play-phone.png` });

  const guestHand = (await sql<{ h: string[] }>(`select state->'hands'->1 as h from public.wdb_private_state where room_id = $1`, [roomId]))[0].h;
  expect(guestHand).toHaveLength(10);

  for (let r = 0; r < 7; r++) {
    if (r === 0) {
      // 先にゲストが決定 → ホストには「決定済み」だけが伝わり、国名は伝わらない
      await playFirst(G);
      await expect(G.getByTestId('wait-play')).toBeVisible();
      await expect(H.locator('.ready-tag')).toBeVisible();
      for (const iso of guestHand) for (const t of received) expect(t).not.toContain(`"${iso}"`);
      await playFirst(H);
    } else {
      await Promise.all([playFirst(H), playFirst(G)]);
    }
    await expect(H.getByTestId('reveal-screen')).toBeVisible();
    await expect(G.getByTestId('reveal-screen')).toBeVisible();
    if (r === 0) await H.screenshot({ path: `${SHOTS}/online-reveal-phone.png` });
    // 勝敗の確定は両端末で一致する
    await expect(H.getByTestId('round-verdict')).toBeVisible();
    await expect(G.getByTestId('round-verdict')).toBeVisible();
    const over = (await H.getByTestId('game-set').count()) > 0;
    expect((await G.getByTestId('game-set').count()) > 0).toBe(over);
    // 片方だけ「次へ」 → 相手の結果確認待ち（決着したラウンドでも相手の確認を待つ）
    await H.getByTestId('next-round').click();
    await expect(H.getByTestId('wait-ack')).toBeVisible();
    if (over) await expect(H.getByTestId('wait-ack')).toContainText('最終結果');
    await G.getByTestId('next-round').click();
    if (over) break;
  }
  await expect(H.getByTestId('result-screen')).toBeVisible();
  await expect(G.getByTestId('result-screen')).toBeVisible();
  const hw = await H.getByTestId('winner').textContent();
  const gw = await G.getByTestId('winner').textContent();
  expect(hw).toBe(gw); // 両端末で同じ判定
  expect(await H.locator('.final-score').textContent()).toBe(await G.locator('.final-score').textContent());
  const skipped = await H.getByTestId('rt-skipped').count();
  await expect(G.getByTestId('rt-skipped')).toHaveCount(skipped);
  const rows = await sql<{ n: number }>(`select count(*)::int as n from public.wdb_round_results where room_id = $1`, [roomId]);
  expect(rows[0].n).toBe(7 - skipped);
  await H.screenshot({ path: `${SHOTS}/online-result-phone.png` });

  // 端末側のプレイ記録にも保存される
  await H.goto('/#/records');
  await expect(H.getByTestId('online-record')).toContainText(/オンライン対戦：\d勝 \d敗 \d分/);
  const rec = (await H.getByTestId('online-record').textContent()) as string;
  const nums = rec.match(/\d+/g)!.map(Number);
  expect(nums.reduce((a, b) => a + b, 0)).toBe(1);
  await expect(H.locator('.history li').first()).toContainText('🌐');

  for (const p of [H, G]) expect((p as Page & { errors?: string[] }).errors).toEqual([]);
  await host.ctx.close();
  await guest.ctx.close();
});

test('ルームコード入力での参加と、存在しない・満員・期限切れ・第三者アクセスのエラー表示', async ({ browser, baseURL }) => {
  const host = await newPlayer(browser, 'phone', baseURL as string);
  const guest = await newPlayer(browser, 'pc', baseURL as string);
  const third = await newPlayer(browser, 'phone', baseURL as string);
  const { code, roomId } = await createRoom(host.page, 'ホスト');

  // コード入力で参加
  await guest.page.goto('/#/online/join');
  await guest.page.getByTestId('join-code').fill(code);
  await guest.page.getByTestId('online-name').fill('ゲスト');
  await guest.page.getByTestId('join-room').click();
  await expect(guest.page.getByTestId('lobby')).toBeVisible();
  await expect(host.page.getByTestId('opponent-row')).toContainText('ゲスト');

  // 存在しないルーム
  const T = third.page;
  await T.goto('/#/online/join');
  const missing = code === '999999' ? '999998' : '999999';
  await T.getByTestId('join-code').fill(missing);
  await T.getByTestId('online-name').fill('だれか');
  await T.getByTestId('join-room').click();
  await expect(T.getByTestId('online-error')).toContainText('見つかりません');

  // 満員
  await T.getByTestId('join-code').fill(code);
  await T.getByTestId('join-room').click();
  await expect(T.getByTestId('online-error')).toContainText('満員');

  // ルームIDを知っていても参加者でなければ入れない
  await T.goto(`/#/online/room/${roomId}`);
  await expect(T.getByTestId('room-message')).toContainText('参加者ではありません');

  // 期限切れ
  const other = await createRoom(host.page, 'ホスト2');
  await sql(`update public.wdb_rooms set expires_at = now() - interval '1 minute' where id = $1`, [other.roomId]);
  await T.goto(`/#/online/join?code=${other.code}`);
  await T.getByTestId('online-name').fill('だれか');
  await T.getByTestId('join-room').click();
  await expect(T.getByTestId('online-error')).toContainText('有効期限');

  await Promise.all([host.ctx.close(), guest.ctx.close(), third.ctx.close()]);
});

test('通信切断・再読み込みから復帰でき、5分の猶予後は切断による中断として終了できる', async ({ browser, baseURL }) => {
  const { host, guest, roomId } = await setup(browser, baseURL as string);
  const H = host.page;
  let G = guest.page;
  await readyAndStart(H, G);
  await Promise.all([selectSeven(H), selectSeven(G)]);

  // ゲストがカードを決定してから再読み込み → 決定済みのカードが復元される
  await playFirst(G);
  await expect(G.getByTestId('wait-play')).toBeVisible();
  const chosen = await G.getByTestId('wait-play').locator('p').first().textContent();
  await G.reload();
  await expect(G.getByTestId('wait-play')).toBeVisible();
  expect(await G.getByTestId('wait-play').locator('p').first().textContent()).toBe(chosen);

  // 二重送信（連打）しても1回分だけ
  await H.getByTestId('play-card').first().click();
  await H.getByTestId('confirm-play').dblclick();
  await expect(H.getByTestId('reveal-screen')).toBeVisible();
  const results = await sql<{ n: number }>(`select count(*)::int as n from public.wdb_round_results where room_id = $1`, [roomId]);
  expect(results[0].n).toBe(1);
  await Promise.all([H.getByTestId('next-round').click(), G.getByTestId('next-round').click()]);
  await expect(H.getByTestId('play-screen')).toBeVisible();

  // ゲストの端末が圏外に → ゲストには「通信が切断されました」
  await guest.ctx.setOffline(true);
  await expect(G.getByTestId('conn-self')).toBeVisible();
  await guest.ctx.setOffline(false);
  await expect(G.getByTestId('conn-self')).toBeHidden({ timeout: 20_000 });
  await expect(G.getByTestId('play-screen')).toBeVisible();

  // ゲストが画面を閉じた → ホストに「相手の通信が切断されました」
  await H.clock.install();
  await G.close();
  await expect(H.getByTestId('conn-opponent')).toBeVisible({ timeout: 20_000 });
  await expect(H.getByTestId('claim-abandon')).toHaveCount(0); // 猶予中は終了できない
  await H.screenshot({ path: `${SHOTS}/online-disconnect-phone.png` });

  // 5分経過（ゲストの最終通信も5分以上前にする）
  await sql(`update public.wdb_players set last_seen = now() - interval '6 minutes' where room_id = $1 and seat = 1`, [roomId]);
  await H.clock.fastForward('05:10');
  await H.getByTestId('claim-abandon').click();
  await expect(H.getByTestId('result-screen')).toBeVisible();
  await expect(H.getByTestId('end-note')).toContainText('通信が戻らなかった');
  const room = await sql<{ end_reason: string }>(`select end_reason from public.wdb_rooms where id = $1`, [roomId]);
  expect(room[0].end_reason).toBe('disconnect');

  // ゲストが同じ端末で開き直すと、「中断した対戦に戻る」から結果を確認できる
  G = await guest.ctx.newPage();
  await G.goto('/#/online');
  await G.getByTestId('online-resume').click();
  await expect(G.getByTestId('result-screen')).toBeVisible();
  await expect(G.getByTestId('end-note')).toContainText('通信切断');

  await host.ctx.close();
  await guest.ctx.close();
});

test('降参と、双方の同意による再戦（同じモード・モード変更）', async ({ browser, baseURL }) => {
  const { host, guest } = await setup(browser, baseURL as string);
  const H = host.page;
  const G = guest.page;
  await readyAndStart(H, G);
  await Promise.all([selectSeven(H), selectSeven(G)]);
  await playFirst(G);
  // 降参
  await G.getByTestId('resign').click();
  await G.getByTestId('resign-confirm').click();
  await expect(G.getByTestId('end-note')).toContainText('あなたが降参しました');
  await expect(H.getByTestId('end-note')).toContainText('ゲスト さんが降参しました');
  await expect(H.getByTestId('winner')).toContainText('ホスト の勝利');

  // 同じ相手と再戦（双方の同意で開始）
  await H.getByTestId('rematch-same').click();
  await expect(H.getByTestId('my-rematch')).toBeVisible();
  await expect(G.getByTestId('opp-rematch')).toBeVisible();
  await G.getByTestId('rematch-same').click();
  await Promise.all([selectSeven(H), selectSeven(G)]);
  await expect(H.getByTestId('play-screen')).toBeVisible();

  // ホストが降参 → モードを変えて再戦を申し込み、ゲストが受ける
  await playFirst(H);
  await H.getByTestId('resign').click();
  await H.getByTestId('resign-confirm').click();
  await expect(H.getByTestId('result-screen')).toBeVisible();
  await H.getByTestId('rematch-mode').click();
  await H.getByTestId('mode-economy').check();
  await H.getByTestId('rematch-mode-go').click();
  await expect(G.getByTestId('opp-rematch')).toContainText('経済王決定戦');
  await G.getByTestId('accept-rematch').click();
  await expect(H.locator('.topbar h1')).toHaveText('経済王決定戦');
  await expect(G.locator('.topbar h1')).toHaveText('経済王決定戦');

  await host.ctx.close();
  await guest.ctx.close();
});

test('対戦相手の参加待ち・メニュー表示・既存メニューも残っている', async ({ browser, baseURL }) => {
  const p = await newPlayer(browser, 'phone', baseURL as string);
  await p.page.goto('/');
  for (const id of ['mode-online', 'mode-local', 'mode-cpu', 'mini-quiz', 'zukan', 'ranking', 'collection', 'records', 'settings']) {
    await expect(p.page.getByTestId(id)).toBeVisible();
  }
  await expect(p.page.getByTestId('mode-online')).toContainText('オンライン対戦');
  await p.page.getByTestId('mode-online').click();
  for (const id of ['create', 'join', 'resume', 'help', 'back']) await expect(p.page.getByTestId(`online-${id}`)).toBeVisible();
  await p.page.screenshot({ path: `${SHOTS}/online-menu-phone.png` });
  await p.page.getByTestId('online-help').click();
  await expect(p.page.locator('.rules').first()).toContainText('6桁のルームコード');
  const over = await p.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(1);
  await p.ctx.close();
});

test('制限時間：残り時間が表示され、時間切れなら自動で決定されてバトルが進む', async ({ browser, baseURL }) => {
  const { host, guest, roomId } = await setup(browser, baseURL as string);
  await readyAndStart(host.page, guest.page);
  // 選抜画面に残り時間（90秒）が出る
  await expect(host.page.locator('.topic-list li')).toHaveCount(7);
  await expect(host.page.getByTestId('turn-timer')).toContainText(/1:[23]\d/);
  await host.page.getByTestId('to-select').click();
  await expect(host.page.getByTestId('turn-timer')).toContainText('残り時間');
  await expect(host.page.getByTestId('hand-card')).toHaveCount(10);
  await host.page.waitForTimeout(1500); // 配る演出が終わってから撮る
  await host.page.screenshot({ path: `${SHOTS}/online-timer-select.png` });
  // 全お題のモーダルが画面全体に表示される（トップバーの中に閉じ込められない）
  await host.page.getByTestId('show-topics').click();
  const modal = host.page.getByRole('dialog');
  await expect(modal.locator('.topic-list li')).toHaveCount(7);
  const box = await modal.boundingBox();
  expect(box!.height).toBeGreaterThan(300);
  await host.page.screenshot({ path: `${SHOTS}/online-topics-modal.png` });
  await modal.getByRole('button', { name: '閉じる' }).click();
  // ゲストだけ選び、ホストは3枚選んだところで時間切れにする
  await selectSeven(guest.page);
  await expect(guest.page.getByTestId('wait-select')).toBeVisible();
  await expect(guest.page.getByTestId('turn-timer')).toContainText('相手の残り時間');
  const cards = host.page.getByTestId('hand-card');
  for (let i = 0; i < 3; i++) await cards.nth(i).click();
  const picked = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).getAttribute('data-iso')) ?? String(i)));
  const past = new Date(Date.now() - 1000).toISOString();
  await sql(`update public.wdb_private_state set state = jsonb_set(state, '{deadlineAt}', to_jsonb($2::text)) where room_id = $1`, [roomId, past]);
  await sql(`update public.wdb_views set view = jsonb_set(view, '{deadline}', to_jsonb($2::text)) where room_id = $1`, [roomId, past]);
  await sql(`update public.wdb_rooms set rev = rev + 1 where id = $1`, [roomId]);
  // 画面の取り直しで締め切り切れを知り、選んだ3枚＋ランダム4枚で自動決定 → バトル開始
  await host.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(host.page.getByTestId('play-screen')).toBeVisible({ timeout: 15_000 });
  await expect(guest.page.getByTestId('play-screen')).toBeVisible({ timeout: 15_000 });
  await expect(host.page.getByTestId('turn-timer')).toContainText(/0:[23]\d/);
  const remaining = await host.page.getByTestId('play-card').count();
  expect(remaining).toBe(7);
  if (picked.every((x) => x.length === 3)) {
    for (const iso of picked) await expect(host.page.locator(`[data-testid="play-card"][data-iso="${iso}"]`)).toHaveCount(1);
  }
  // カード選択：ホストだけ出し、ゲストの端末が止まっている想定で時間切れ → サーバーが自動で出す
  await playFirst(host.page);
  await expect(host.page.getByTestId('wait-play')).toBeVisible();
  await sql(`update public.wdb_private_state set state = jsonb_set(state, '{deadlineAt}', to_jsonb($2::text)) where room_id = $1`, [roomId, new Date(Date.now() - 10_000).toISOString()]);
  await sql(`update public.wdb_views set view = jsonb_set(view, '{deadline}', to_jsonb($2::text)) where room_id = $1`, [roomId, new Date(Date.now() - 10_000).toISOString()]);
  await guest.ctx.setOffline(true); // ゲストの端末は通信できない
  await host.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(host.page.getByTestId('reveal-screen')).toBeVisible({ timeout: 15_000 });
  await guest.ctx.setOffline(false);
  await host.ctx.close();
  await guest.ctx.close();
});
