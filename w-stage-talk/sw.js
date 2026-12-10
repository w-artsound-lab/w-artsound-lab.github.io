/* W Stage Talk · 서비스 워커
   앱을 수정해 배포할 때마다 CACHE_VERSION 을 올려 주세요. (v2 → v3)
   - 화면(HTML)은 네트워크 우선: 인터넷이 있으면 항상 최신 화면
   - 아이콘·매니페스트는 캐시 우선: 빠르고 오프라인에서도 표시
   - API(workers.dev) 요청은 캐시하지 않습니다. (실시간 값)
   - v4: 뮤트 레드 카드 · 현장 문장 표시(대상 줄 + 초대형 핵심)
   - v5: PWA 설치(manifest.webmanifest · PNG 아이콘) 캐시 추가
   - v6: 자주 쓰는 문장 머리줄 · 최근 10개 목록 · 사진 카드 높이 조정
   - v7: 앱 설치 안내를 화면 정가운데 카드로
   - v11: 설명서 guide.html 추가 · 앱·메뉴에서 사용 설명서 연결
   - v18: ☰ 메뉴 [이 앱에 대해서] — 아이콘·버전·최종 업데이트·마지막 업데이트 요약·제작사
   v29: 바텀시트 핸들을 위로 끌면 92vh까지 커지고(60px 이상이면 고정), 아래로 끌면 닫습니다 — 아래로만 되던 끌기를 위아래로
   - v26: 설명서 이용 조건 — Basic/Pro 버전 · 무료·1주일 렌트·평생 소장
   - v25: 설명서 모바일 390px 프레임 보정 — 긴 URL·헤더 도구·표 가로 넘침 0 · 기본 기능(무료)과 고급 기능(Pro) 안내
   - v20: 이름·공연장 입력칸의 예시 이름을 빈칸으로 · 설명서 이름 예시를 중립적으로 · 데모 라이더 공연장 비우기
   - v21: 설명서(guide.html) 한·영 문체를 공식 매뉴얼 문체로 정리(구어체·홍보 표현 제거)
   - v28: 설명서 이용 조건 — Basic/Pro 괄호 표기를 BASIC/PRO 풍선 배지로 (W RF Plot과 동일)
*/
const CACHE_VERSION = 'wst-v33';   /* v33: 공연 코드 [공유] 버튼 · ?show= 뷰어/자동참가 · 행동 시 로그인 유도 */   /* v32: 헤더 [로그인/내 계정]·[공연 코드] 알약 · 계정 동기화(wst_state) · 공연 참가자 공유(wst_talk) */
/* v12: 공통 토글 스위치·설명서 알약·헤더 by W ArtSound Lab */
const CACHE_NAME = 'w-stage-talk-' + CACHE_VERSION;
const PRECACHE = [
  './', './index.html', './guide.html', './manifest.webmanifest?v=3.5',
  './icon.svg?v=3.4', './icon-192.png?v=3.4', './icon-512.png?v=3.4', './icon-maskable-512.png?v=3.4', './apple-touch-icon.png?v=3.4'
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

function isDoc(req, url) {
  if (req.mode === 'navigate') return true;
  const p = url.pathname;
  return p.endsWith('/') || p.endsWith('/index.html');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;  // API·QR 등 외부는 그대로

  if (isDoc(req, url)) {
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
      }).catch(() => caches.match('./index.html'));
    })
  );
});

/* ── 백그라운드 Web Push ────────────────────────────────
   서버가 보낸 { title, body, kind, roomCode, roomName, id, url, image }
   · 태그를 방 단위로 묶어 새 알림이 이전 알림을 교체하되 다시 울린다(renotify)
   · 무음 정책은 OS 알림 설정을 따른다 (silent:false) */
const KIND_CLASS = { 'k-em': 'k-em', em: 'k-em', 'k-dm': 'k-dm', dm: 'k-dm', 'k-ok': 'k-ok', ack: 'k-ok', 'k-note': 'k-note', note: 'k-note', 'k-req': 'k-req', req: 'k-req' };

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {
    try { data = { body: event.data ? event.data.text() : '' }; } catch (e2) { data = {}; }
  }
  const kind = KIND_CLASS[data.kind] || 'k-req';
  const roomCode = data.roomCode || '';
  const title = data.title || 'W Stage Talk';
  const body = data.body || '';
  const tag = 'wst-' + (roomCode || 'room');
  const options = {
    body,
    tag,
    renotify: true,
    requireInteraction: kind === 'k-em',
    vibrate: [200, 100, 200],
    silent: false,
    icon: './icon-192.png?v=3.4',
    badge: './icon-192.png?v=3.4',
    lang: /[가-힣]/.test(title + body) ? 'ko' : 'en',
    timestamp: Date.now(),
    data: { url: data.url || './', roomCode, kind, id: data.id || 0 }
  };
  if (data.image) options.image = data.image;

  event.waitUntil((async () => {
    // 그 방을 보고 있는 탭이 있으면 OS 알림은 생략하고 화면만 번쩍이게 한다
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const isSameRoom = (u) => {
        try {
          const x = new URL(u);
          return x.pathname.indexOf('/w-stage-talk') >= 0 &&
            (x.searchParams.get('room') === roomCode || x.hash.indexOf(roomCode) >= 0);
        } catch (e) { return false; }
      };
      const live = roomCode && list.find((c) => c.visibilityState === 'visible' && c.focused && isSameRoom(c.url));
      if (live) {
        try { live.postMessage({ type: 'WST_PUSH_FLASH', kind, roomCode, id: data.id || 0 }); } catch (e) {}
        return;
      }
    } catch (e) {}
    await self.registration.showNotification(title, options);
    // 열려 있는 다른 탭에는 "이미 알림이 갔다"고 알려 중복 표시를 막는다
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      list.forEach((c) => c.postMessage({ type: 'WST_PUSH_SHOWN', id: data.id || 0, kind, roomCode }));
    } catch (e) {}
  })());
});

/* ── 알림을 누르면: 그 방 탭이 있으면 포커스 + 번쩍임, 없으면 바로 방 열기 ── */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = (event.notification && event.notification.data) || {};
  const kind = d.kind || 'k-req';
  const roomCode = d.roomCode || '';
  const url = d.url || ('./' + (roomCode ? '?room=' + roomCode + '&flash=' + kind : ''));

  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const sameRoom = list.find((c) => {
      try {
        const u = new URL(c.url);
        return u.pathname.indexOf('/w-stage-talk') >= 0 &&
          (u.searchParams.get('room') === roomCode || u.hash.indexOf(roomCode) >= 0);
      } catch (e) { return false; }
    });
    if (sameRoom) {
      try { sameRoom.postMessage({ type: 'WST_PUSH_FLASH', kind, roomCode }); } catch (e) {}
      try { return await sameRoom.focus(); } catch (e) {}
    }
    const anyApp = list.find((c) => { try { return new URL(c.url).pathname.indexOf('/w-stage-talk') >= 0; } catch (e) { return false; } });
    if (anyApp && roomCode) {
      // 앱은 열려 있지만 다른 방 — 새 창으로 그 방을 연다
      try { if (self.clients.openWindow) return await self.clients.openWindow(url); } catch (e) {}
    }
    if (anyApp) {
      try { anyApp.postMessage({ type: 'WST_PUSH_FLASH', kind, roomCode }); } catch (e) {}
      return anyApp.focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});

/* 구독이 바뀌면 열려 있는 탭에 다시 구독하라고 알린다 */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      list.forEach((c) => c.postMessage({ type: 'WST_PUSH_RESUBSCRIBE' }));
    } catch (e) {}
  })());
});

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
});
