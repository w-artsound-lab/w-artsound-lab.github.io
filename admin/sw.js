/* W ArtSound Lab · 관리자 대시보드 서비스 워커
   - 화면(HTML)은 네트워크 우선: 최신 대시보드를 먼저 보여 주고, 오프라인일 때만 캐시를 쓴다.
   - CSS·JS·아이콘은 캐시 우선 후 조용히 갱신(stale-while-revalidate).
   - API(wal-license-api)는 다른 출처라 여기서 건드리지 않는다. 관리자 데이터는 절대 캐시하지 않는다.
   고칠 때마다 VERSION 을 올린다. */
const VERSION = 'wal-admin-v12';
const CACHE = 'wal-admin-' + VERSION;
const ASSETS = [
  './',
  './index.html',
  './app.css?v=11',
  './app.js?v=11',
  './copy.js?v=3',
  './manifest.webmanifest?v=1',
  './icon.svg?v=1',
  './icon-192.png?v=1',
  './icon-512.png?v=1'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((u) => cache.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.indexOf('wal-admin-') === 0).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/admin/') !== 0) return;

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');

  if (isDoc) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
