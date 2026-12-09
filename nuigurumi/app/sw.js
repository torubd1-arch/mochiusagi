// ぬいぐるみ村 Service Worker（ビルド時に生成。バージョンとプリキャッシュ一覧はビルドで埋め込む）
const VERSION = 'c7e15caf92e6';
const CACHE = `nui-${VERSION}`;
const FILES = ["./","assets/Book-DWhTk1xF.js","assets/Byouin-BTTFL1XN.js","assets/Monogatari-D0bmBsOO.js","assets/Odekake-ByTyavaK.js","assets/Oshare-D9M9-I5Q.js","assets/Ouchi-HQaAat5s.js","assets/PlacePicker-Cyx-nUgK.js","assets/Shinbun-DZj9Z2LM.js","assets/index-CIKsPhha.css","assets/index-ClQwsbgn.js","assets/leaflet-CIGW-MKW.css","assets/leaflet-DauTRNY3.js","assets/story-BvFSgDlS.js","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nui-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // ページ本体はネットワーク優先（更新を早く反映）、それ以外はキャッシュ優先。
  // ブラウザの HTTP キャッシュ（Pages は 10 分）に古いページが残るので、ページは必ず取りなおす
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./', copy));
        return res;
      }).catch(() => caches.match('./')),
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
