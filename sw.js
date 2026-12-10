/* W ArtSound Lab · 대문(허브) 서비스 워커
   대문은 가벼운 링크 페이지라 캐시는 최소로만 씁니다.
   - 화면(HTML)은 '네트워크 우선': 인터넷이 있으면 항상 최신 대문을 보여 주고,
     오프라인일 때만 캐시를 씁니다.
   - 아이콘·매니페스트 같은 고정 파일은 '캐시 우선': 빠르고 오프라인에서도 표시.
   고칠 때마다 아래 CACHE_VERSION 을 올려 주세요. (v33: W Com Log 아이콘의 텍스트 줄을 글자 마디(점선)로 다듬음 · v32: 카드 아이콘 교체 — W Com Log의 인터컴 아이콘을 W Stage Master로 옮기고, W Com Log는 음성 파형이 아래로 텍스트 줄로 흘러내리는 스트림 아이콘으로 · v30: 헤더 로그인·내 계정(통합 로그인 Google·Apple·이메일) · shared/wal-auth.js · v29: 대문 언어 드롭다운(KOR ▾) — 한국어·English·中文·日本語 4개 언어 · v28: W RF Plot 배지 '곧 출시 예정 · 미리보기' · 카드·랩 소개 표기 '무선 RF 통합 모니터링' · v27: W RF Plot 카드를 W Sound Plot 바로 다음으로 · 배지 '곧 출시 예정 (미리보기)' · 랩 소개도 미리보기 · v26: 대문 8번째 카드 W RF Plot(개발 중) — 안테나 + 전파 호 아이콘 · 한 줄 설명 · /w-rf-plot/ 연결 · 랩 소개 도구 8종 · v25: W Stage Talk·W Light Plot 카드 설명 한 줄 · W Light Plot 아이콘 = 램프 헤드·바닥선 없이 위 한 점에서 아래로 부드럽게 사라지는 그라데이션 스팟 빛 · v24: W Stage Plot 아이콘 = 무대 메인 막(양쪽으로 벌어진 드레이프)·W Light Plot 아이콘 = 작은 램프 헤드 + 빛 내림 단순화 · W Stage Plot 설명 한 줄 · W Stage Master 설명에서 수료증 빼고 '진행'으로 · v23: 신작 3종 카드 — W Stage Plot·W Stage Master·W Light Plot (개발 중) · W Stage Talk 상태 배지 개발 중으로 통일 · 랩 소개 도구 7종 · v22: 대문 푸터 [랩 소개] — 로고·우리는·만드는 도구들·업데이트 정보 모달 · v21: 대문 푸터 [이 앱에 대해서] — 아이콘·버전·최종 업데이트·마지막 업데이트 요약·제작사 · v20: W Stage Meet 카드 설명을 한 줄로 정리(부연·KOPIS 안내 삭제) · v19: LIGHT|DARK 테마 토글 라벨 · 기능 아이콘 단색 라인 SVG 복구 · 최근 공연 삭제 텍스트 버튼 · sw v19/v22/v16 · v16: W Stage Talk·W Com Log 티저 영상을 최신 시리즈 포맷(새 아이콘·최신 화면)으로 교체 · v15: 공통 토글 스위치(언어·테마)·라이트 테마·W Stage Meet 카드 문구/생태계 안내 · v14: W Stage Meet 티저 영상 연결 · v13: 대문 PWA 설치 범위를 /index.html 로 분리 · v12: W Stage Meet 카드 COMING SOON + 티저 자리 · v11: 앱 카드 아이콘 포인트 우측 상단 큰 마크)
*/
const CACHE_VERSION = 'wals-hub-v34';
const CACHE_NAME = 'w-artsound-lab-hub-' + CACHE_VERSION;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest?v=3.2',
  './icon.svg?v=3.2',
  './icon-192.png?v=3.2',
  './icon-512.png?v=3.2',
  './apple-touch-icon.png?v=3.2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => null))))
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

function isDocumentRequest(req, url) {
  if (req.mode === 'navigate') return true;
  const p = url.pathname;
  return p.endsWith('/') || p.endsWith('/index.html');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // 0) 공통 SDK(/shared/) — 네트워크 우선 (고친 것이 바로 반영되게)
  if (url.pathname.indexOf('/shared/') === 0) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 1) 화면(HTML) — 네트워크 우선, 실패하면 캐시
  if (isDocumentRequest(req, url)) {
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

  // 2) 아이콘·매니페스트 등 — 캐시 우선 (없으면 받아서 저장)
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
