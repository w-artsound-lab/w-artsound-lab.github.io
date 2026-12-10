/* W Stage Plot · 서비스 워커
   - 화면(HTML/JS)은 네트워크 우선: 인터넷이 있으면 항상 최신, 없으면 캐시.
   - 아이콘·매니페스트는 캐시 우선.
   - 외부(CDN pdf.js · xlsx · API)는 캐시하지 않는다.
   고칠 때마다 CACHE_VERSION 을 올려 주세요.
   (wsp-v10: 설명서 이용 조건 — Basic/Pro 버전 · 무료·1주일 렌트·평생 소장
   (wsp-v9: 설명서 모바일 390px 프레임 보정 — 긴 URL·헤더 도구·표 가로 넘침 0 · 기본 기능(무료)과 고급 기능(Pro) 안내
   (wsp-v6: 공연장 일정에서 지난 공연은 기본으로 숨기고 오늘(Asia/Seoul) 이후 남은 공연부터 가까운 날짜순으로.
            기간 공연은 종료일이 지나야 지난 공연 · [지난 공연 N건 보기] 토글 · 그 달에 남은 공연이 없으면 안내와 함께 바로 펼침
    wsp-v5: 공연장 일정에서 — 공연장 이름만 넣으면 그 공연장 홈페이지의 공연 일정을 서버가 긁어와(/api/venue-events)
            날짜·공연명·공연장 카드로 보여 주고, 한 건을 고르면 제목·날짜·공연장이 채워진 새 공연이 만들어지며
            공연장 자료(0단계)의 무대 제원 조회로 이어짐. KOPIS에 없는 대관·기획 공연 포함.
            공연명으로 — KOPIS 공연 DB(/api/show-search)에서 골라 새 공연 생성.
            첫 화면·메뉴를 W Sound Plot · W Stage Meet과 같은 [공연장 일정에서] · [공연명으로] · [새 공연] 구조로 통일
    wsp-v4: 공연명·공연장 자동 추천 — W Sound Plot · W Stage Meet과 같은 카드로 공연명은 KOPIS 공연 DB(/api/show-suggest),
            공연장은 전국 목록(/api/venue-suggest)에서 후보를 보여 주고, 고르면 공연명·날짜·공연장 메타를 채우고
            공연장 자료의 무대 제원 조회로 이어짐. 홈·새 공연 창·상단 공연 카드·공연장 자료 입력칸에 적용
    wsp-v3: DWG 직접 불러오기 — 오픈소스 LibreDWG WASM(@mlightcad/libredwg-web)을 온라인일 때 내려받아 브라우저 안에서 .dwg를 읽고
            LINE·LWPOLYLINE·POLYLINE·CIRCLE·ARC·ELLIPSE·SPLINE·SOLID·INSERT 블록·문자를 밑그림으로 그림, 열리지 않으면 DXF·PDF 안내,
            2단계 도면 카드에 끌어다 놓기 영역 추가
    wsp-v2: 무대 비품 가져오기 — 홈페이지·무대비품내역 문서(xlsx·csv·html·pdf) 읽기, 미리보기 등록,
            공연장 비품 DB, 4단계 배치의 실제 규격·잔여 수량 연동
    wsp-v1: 첫 배포 — 공연장 자료 · 1단계 보유 설비 · 2단계 도면·대조 · 3단계 바튼 스케줄·하중 · 4단계 평면/단면 배치도 · 밑도면 JSON)
   wsp-v13: 바텀시트 핸들을 위로 끌면 92vh까지 커지고(60px 이상이면 고정), 아래로 끌면 닫습니다 — 아래로만 되던 끌기를 위아래로
   (wsp-v12: 설명서 이용 조건 — Basic/Pro 괄호 표기를 BASIC/PRO 풍선 배지로 (W RF Plot과 동일)
*/
const CACHE_VERSION = 'wsp-v22';   /* v22: 공연 코드 [공유] 버튼 · ?show= 뷰어/자동참가 · 행동 시 로그인 유도 */   /* wsp-v21: 헤더 [로그인/내 계정]·[공연 코드] 알약 · 계정 동기화(wstage_plot) · 공연 참가자 공유(wstage_plot) */
const CACHE_NAME = 'w-stage-plot-' + CACHE_VERSION;

const PRECACHE = [
  './',
  './index.html',
  './app.js?v=9',
  './measure.js?v=5',
  './sample-stage.jpg?v=2',
  './guide.html',
  './manifest.webmanifest?v=6',
  './icon.svg?v=6',
  './icon-192.png?v=6',
  './icon-512.png?v=6',
  './apple-touch-icon.png?v=6'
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
