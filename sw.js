// 家計簿アプリ Service Worker（F2正式版移行時に差し替え）
// 方針: HTML（ナビゲーション）はネットワーク優先で常に最新を取得し、失敗時のみキャッシュを使う。
//       静的ファイル（manifest・アイコン）はキャッシュ優先。
//       版を上げるときは CACHE_NAME を変更すること。古いキャッシュは activate で破棄する。
const CACHE_NAME = 'kb-cache-v2';
const urlsToCache = ['./', './index.html', './manifest.json', './icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const isPage = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isPage) {
    // ネットワーク優先: 最新HTMLを取得し、成功したらキャッシュも更新する
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }
  // 静的ファイルはキャッシュ優先
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
      return res;
    }))
  );
});
