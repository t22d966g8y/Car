/* 小車庫 離線快取
   只管理小車庫自己的檔案，不影響同一個 GitHub 網站上的其他頁面。
   主頁面「先連網、失敗才用快取」：有網路時永遠拿到最新版，沒網路時也能打開。 */
var CACHE = 'diecast-garage-v1';
var CORE = ['Car.html', 'car-manifest.webmanifest', 'car-icon-192.png', 'car-icon-512.png', 'car-apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('diecast-garage-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function isCore(url) {
  if (url.origin !== self.location.origin) return false;
  var base = self.registration.scope.replace(/[^/]*$/, '');
  return CORE.some(function (f) { return url.href.split('?')[0] === base + f; });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;            /* AI 辨識等請求直接放行 */
  var url = new URL(req.url);

  /* 主頁面：先連網，失敗才用快取 */
  if (req.mode === 'navigate' || /\/Car\.html$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put('Car.html', copy); }); }
      return res;
    }).catch(function () { return caches.match('Car.html'); }));
    return;
  }

  /* 圖示、設定檔、手寫字型：先用快取，背景再更新 */
  if (isCore(url) || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
  }
  /* 其他請求不處理，照一般方式連網 */
});
