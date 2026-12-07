// ぬいぐるみ村 Service Worker（ビルド時に生成。バージョンとプリキャッシュ一覧はビルドで埋め込む）
const VERSION = '492fe1593877';
const CACHE = `nui-${VERSION}`;
const FILES = ["./","assets/Odekake-BDR96wzo.js","assets/PlacePicker-Bw_lOoOd.js","assets/index-BTsGtqxZ.css","assets/index-OHjftW0s.js","assets/leaflet-BYuSk1Zv.js","assets/leaflet-CIGW-MKW.css","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest"];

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
  // ページ本体はネットワーク優先（更新を早く反映）、それ以外はキャッシュ優先
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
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
