/* W Stage Plot · 서비스 워커
   - 화면(HTML/JS)은 네트워크 우선: 인터넷이 있으면 항상 최신, 없으면 캐시.
   - 아이콘·매니페스트는 캐시 우선.
   - 외부(CDN pdf.js · xlsx · API)는 캐시하지 않는다.
   고칠 때마다 CACHE_VERSION 을 올려 주세요.
   (wsp-v4: 공연명·공연장 자동 추천 — W Sound Plot · W Stage Meet과 같은 카드로 공연명은 KOPIS 공연 DB(/api/show-suggest),
            공연장은 전국 목록(/api/venue-suggest)에서 후보를 보여 주고, 고르면 공연명·날짜·공연장 메타를 채우고
            공연장 자료의 무대 제원 조회로 이어짐. 홈·새 공연 창·상단 공연 카드·공연장 자료 입력칸에 적용
    wsp-v3: DWG 직접 불러오기 — 오픈소스 LibreDWG WASM(@mlightcad/libredwg-web)을 온라인일 때 내려받아 브라우저 안에서 .dwg를 읽고
            LINE·LWPOLYLINE·POLYLINE·CIRCLE·ARC·ELLIPSE·SPLINE·SOLID·INSERT 블록·문자를 밑그림으로 그림, 열리지 않으면 DXF·PDF 안내,
            2단계 도면 카드에 끌어다 놓기 영역 추가
    wsp-v2: 무대 비품 가져오기 — 홈페이지·무대비품내역 문서(xlsx·csv·html·pdf) 읽기, 미리보기 등록,
            공연장 비품 DB, 4단계 배치의 실제 규격·잔여 수량 연동
    wsp-v1: 첫 배포 — 공연장 자료 · 1단계 보유 설비 · 2단계 도면·대조 · 3단계 바튼 스케줄·하중 · 4단계 평면/단면 배치도 · 밑도면 JSON)
*/
const CACHE_VERSION = 'wsp-v4';
const CACHE_NAME = 'w-stage-plot-' + CACHE_VERSION;

const PRECACHE = [
  './',
  './index.html',
  './app.js?v=4',
  './guide.html',
  './manifest.webmanifest?v=4',
  './icon.svg?v=4',
  './icon-192.png?v=4',
  './icon-512.png?v=4',
  './apple-touch-icon.png?v=4'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => Promise.all(PRECACHE.map((u) => c.add(u).catch(() => null))))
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
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') || url.pathname.endsWith('/app.js') || url.pathname.endsWith('/guide.html');

  if (isDoc) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => hit))
  );
});
