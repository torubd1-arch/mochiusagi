// ぬいぐるみ村 Service Worker（ビルド時に生成。バージョンとプリキャッシュ一覧はビルドで埋め込む）
const VERSION = '9db363857d8b';
const CACHE = `nui-${VERSION}`;
const FILES = ["./","assets/Book-D64If8VA.js","assets/Byouin-D5KFMXZr.js","assets/Monogatari-CT8vIsty.js","assets/Odekake-C0HOnn5x.js","assets/Oshare-COWrPd9f.js","assets/Ouchi-Ia2xOnoF.js","assets/PlacePicker-BEbLSjON.js","assets/Shinbun-Ba_r7Pwn.js","assets/index-CIKsPhha.css","assets/index-Cb4Eosp6.js","assets/leaflet-CIGW-MKW.css","assets/leaflet-gxDPMEk_.js","assets/story-B6JotQOc.js","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest"];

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
