// Service Worker の登録と、新しい版への入れかえ。
// iPad のホーム画面アプリは、裏に回して戻しただけでは読みなおさないので、
// 前に出てきたときに新しい版を確かめ、切りかわったら安全なときに読みなおす。

/** 前に出てきてから、この時間までなら すぐ読みなおす（まだ操作を始めていないとみなす） */
export const FRESH_MS = 8000;
/** 読みこみ失敗での読みなおしは、この間かくより短く くり返さない */
export const RETRY_GAP_MS = 10000;

/** 新しい版に切りかわったとき、いま読みなおしてよいか */
export function canReloadNow(s: { hidden: boolean; sinceShownMs: number }): boolean {
  return s.hidden || s.sinceShownMs < FRESH_MS;
}

/** 読みこみ失敗のあと、読みなおしてよいか（くり返しを防ぐ） */
export function canRetryReload(now: number, last: number | null): boolean {
  return last === null || !(now - last >= 0 && now - last < RETRY_GAP_MS);
}

const RETRY_KEY = 'nui.swReloadAt';

export function setupServiceWorker(): void {
  const sw = navigator.serviceWorker;
  let controlled = !!sw.controller;
  let shownAt = performance.now();
  let pending = false;
  let reloading = false;

  const reload = () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  };

  sw.addEventListener('controllerchange', () => {
    const was = controlled;
    controlled = true;
    if (!was) return; // はじめての インストールでは 読みなおさない
    const hidden = document.visibilityState === 'hidden';
    if (canReloadNow({ hidden, sinceShownMs: performance.now() - shownAt })) reload();
    else pending = true; // あそんでいる とちゅうなら、次に前に出てきたときに
  });

  // 古い版の画面が、もう消えた部品（チャンク）を読もうとして失敗したとき
  window.addEventListener('vite:preloadError', (e) => {
    let last: number | null = null;
    try {
      const v = sessionStorage.getItem(RETRY_KEY);
      last = v ? Number(v) : null;
    } catch {
      /* 読めなくても続ける */
    }
    const now = Date.now();
    if (!canRetryReload(now, last)) return;
    e.preventDefault();
    try {
      sessionStorage.setItem(RETRY_KEY, String(now));
    } catch {
      /* 書けなくても続ける */
    }
    reload();
  });

  window.addEventListener('load', () => {
    sw.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          if (pending) {
            reload();
            return;
          }
          shownAt = performance.now();
          reg.update().catch(() => undefined);
        });
      })
      .catch(() => undefined);
  });
}
