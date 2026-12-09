import { describe, expect, it } from 'vitest';
import { canReloadNow, canRetryReload, FRESH_MS, RETRY_GAP_MS } from '../../src/swUpdate';

describe('新しい版への入れかえ', () => {
  it('うらにいるときは すぐ読みなおす', () => {
    expect(canReloadNow({ hidden: true, sinceShownMs: 60_000 })).toBe(true);
  });
  it('前に出てきた直後なら すぐ読みなおす', () => {
    expect(canReloadNow({ hidden: false, sinceShownMs: 0 })).toBe(true);
    expect(canReloadNow({ hidden: false, sinceShownMs: FRESH_MS - 1 })).toBe(true);
  });
  it('あそんでいる とちゅうは 読みなおさない', () => {
    expect(canReloadNow({ hidden: false, sinceShownMs: FRESH_MS })).toBe(false);
  });
  it('読みこみ失敗の読みなおしは くり返さない', () => {
    expect(canRetryReload(1000, null)).toBe(true);
    expect(canRetryReload(1000 + RETRY_GAP_MS - 1, 1000)).toBe(false);
    expect(canRetryReload(1000 + RETRY_GAP_MS, 1000)).toBe(true);
    expect(canRetryReload(500, 1000)).toBe(true); // 時計が もどったとき
  });
});
