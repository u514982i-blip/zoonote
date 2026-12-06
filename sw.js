// 電波が弱い園内でも開けるように、アプリ本体を端末に保存しておく
const CACHE = 'zoolog-v10';
const IMG_CACHE = 'zoolog-img-v1';
const FILES = [
  './', 'index.html', 'styles.css?v=10', 'app.js?v=10', 'app.js', 'styles.css', 'db.js', 'illust.js', 'map.js', 'map-data.js',
  'data/zoos.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png', 'icons/favicon-48.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // GAS への通信はキャッシュしない
  if (e.request.method !== 'GET' || url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) return;
  if (url.origin === location.origin) {
    // 自分のファイル：まずネット、だめなら保存分
    e.respondWith(fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' })).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
  } else if (url.hostname === 'upload.wikimedia.org') {
    // 動物と園の写真：一度見たら端末に保存して、次からはすぐ出す
    e.respondWith(caches.open(IMG_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }))));
  } else if (url.hostname.includes('fonts.g')) {
    // フォント：保存分を優先
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    })));
  }
});
