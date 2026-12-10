/* W RF Plot · 서비스 워커
   · 화면(HTML)은 '네트워크 우선' — 인터넷이 있으면 항상 최신 화면
   · 아이콘·매니페스트는 '캐시 우선'
   · 브리지 API(/api/*, ws)는 캐시하지 않습니다 (실시간 값)
   고칠 때마다 아래 CACHE_VERSION 을 올립니다.
   v32: 클라우드 중계 — 아이패드·폰 정식 앱이 연결 코드 하나로 브리지에 붙는다(?relay=코드·wss 중계·폴링 대체)
   v31: Sennheiser ew G4 — EM 500 G4(RF A/B %·AF·배터리) · SR IEM G4(IEM 배지·AC 전원·RF ON/MUTE·AF L/R·스테레오/모노) 표시
   v29: 다중 수신기 안정화 — 브리지 전체 채널을 한 스냅샷으로 유지(패치 upsert) · 카드 순서를 시트 IN·수신기·슬롯으로 고정 · 송신기 꺼짐(NoLink)은 회색 '송신기 대기' · W Sound Plot 실시간 값 0.7초 갱신
   v25: 바텀시트 핸들을 위로 끌면 92vh까지 커지고(60px 이상이면 고정), 아래로 끌면 닫습니다 — 아래로만 되던 끌기를 위아래로
   v24: 언어 드롭다운(KOR ▾) — 한국어·English·中文·日本語 4개 언어 (앱·설명서)
   v21: 설명서 — Pro 버전 괄호 표기를 PRO/BASIC 풍선 배지로 교체 (기능 카드·이용 조건·절 제목·안내 문장)
   v20: 연동 배지 라벨에서 '연동' 단어 제거 — 앱 이름만 표기 (W Sound Plot 연동 → W Sound Plot)
   v19: W Sound Plot 연동 바의 ON AIR 펄스 도트를 빨간색(#FF3B30)으로 — 테두리·라벨 그라데이션은 그대로
   v18: 연동 채널 카드에서 브랜드가 장비명에 이미 있으면 한 번만 표시 (Shure Shure ULXD2 → Shure ULXD2)
   v17: W Sound Plot에서 채널이 추가·삭제·변경되면 자동 반영 + 상단 변경 안내(배너) · 설명서 Basic/Pro · 무료·1주일 렌트·평생 소장 · RF 통합 모니터링
   v16: 연동한 공연의 배정표를 함께 저장 — W Sound Plot 패치 행이 같은 이름으로 RF·배터리를 읽을 수 있게 함
   v15: 실시간 스냅샷(wrf_live_v1)을 데모·연동·브리지 모든 경우에 갱신 — W Sound Plot 패치 행 미니 아이콘과 양방향
   v14: 설명서 — 소개 문구 자연스럽게 · W Sound Plot ↔ W RF Plot 상호 연동 안내(고급 기능 Pro)
   v13: W Sound Plot 연동 — 진행 중 공연의 무선(TX)·인이어(IEM) 채널을 자동으로 당겨오고
        연동 공연명·채널 수 배지, 실측값은 wrf_live_v1로 남겨 W Sound Plot과 이어 줌
   v12: 설명서 모바일 390px 프레임 보정 — 긴 URL·헤더 도구·표 가로 넘침 0 · 기본 기능(무료)과 고급 기능(Pro) 안내
   v9: 세로 스트립 마감 — RF는 연속 세로 기둥, 배터리는 5칸 블록으로 구분하고
       dBm·%·잔여 시간을 상태 색으로
   v8: 스트립 보기를 폭 최소의 세로 채널 스트립으로 — RF·배터리 미터가 아래에서
       위로 차오르는 세로 막대(정상 녹색/주의 주황/경고 빨강), 잔여 시간은 맨 아래
   v7: 정상 채널 녹색 상태 띠 · 카드 | 스트립 보기 전환(WWB/WSM 스타일 컴팩트 스트립)
   v6: 상세 시트를 새로 그려도 스크롤 위치를 유지
   v5: 수동 입력 채널 카드에 [수동] 표시
   v4: 연결 칩 시각 숫자 고정폭
   v3: 채널 상세 RF 추이에 −50/−100 기준선
   v2: 주파수 지도 여백 정리 · 근접 채널 점 3단 배치 · 충돌 목록 제목
   v1: 최초 프로토타입 — 모니터(데모 신호) · 주파수 지도(470–698 · DTV 회피) ·
       IMD 검사 · 배정표(CSV/JSON) · 설명서 */
const CACHE_VERSION = 'wrf-v32';   /* v31: ew G4 표시 — EM 500 G4(RF A/B %·AF·배터리) · SR IEM G4(IEM·AC 전원·RF ON/MUTE·AF L/R·모노/스테레오) */   /* v30: 공연 코드 [공유] 버튼 · ?show= 뷰어/자동참가 · 행동 시 로그인 유도 */   /* v28: 헤더 [로그인/내 계정]·[공연 코드] 알약 · 계정 동기화(wrf_state) · 공연 참가자 공유(wrf_live) */
const CACHE_NAME = 'w-rf-plot-' + CACHE_VERSION;
const PRECACHE = [
  './', './index.html', './app.js?v=21', './guide.html',
  './manifest.webmanifest?v=1',
  './icon.svg?v=1', './icon-192.png?v=1', './icon-512.png?v=1',
  './icon-maskable-512.png?v=1', './apple-touch-icon.png?v=1'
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
  return p.endsWith('/') || p.endsWith('/index.html') || p.endsWith('/guide.html');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  // 브리지 API 는 캐시하지 않는다
  if (url.pathname.indexOf('/api/') >= 0) return;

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
