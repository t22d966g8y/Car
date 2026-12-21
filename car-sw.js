/* 小車庫 離線快取
   跟著所在資料夾運作，不寫死檔名（主頁面叫 index.html 或其他名字都可以）。
   主頁面「先連網、失敗才用快取」：有網路時永遠拿到最新版，沒網路時也能打開。 */
var CACHE = 'diecast-garage-v2';
var CORE = ['./', 'car-manifest.webmanifest', 'car-icon-192.png', 'car-icon-512.png', 'car-apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('diecast-garage-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function isCore(url) {
  var u = url.href.split('?')[0].split('#')[0];
  return CORE.some(function (f) { return u === new URL(f, self.registration.scope).href; });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;            /* AI 辨識等請求直接放行 */
  var url = new URL(req.url);

  /* 打開頁面：先連網，失敗才用快取 */
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put('./', copy); }); }
      return res;
    }).catch(function () { return caches.match('./'); }));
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
