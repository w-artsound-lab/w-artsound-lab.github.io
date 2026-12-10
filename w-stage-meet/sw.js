/* W Stage Meet · 서비스 워커
   - 화면(HTML)은 네트워크 우선: 인터넷이 있으면 항상 최신, 없으면 캐시.
   - 아이콘·매니페스트는 캐시 우선.
   - API(wal-license-api)와 Jitsi 요청은 캐시하지 않는다.
   고칠 때마다 CACHE_VERSION 을 올려 주세요. (v1: 첫 배포 — 공연장 이름 검색·크로스체크·원격 회의)
   (v3: 표준 크로스체크를 국내 주요 공연장 대관규약·기술회의 제출서류 기준 3항목×5파트로 정비)
   (v10: 설명서 guide.html 캐시 추가)
   (v19: 기본정보 직접 수정 · 회의 전날 밤 서버 변경 감지(배너·알림) · 회의 중 5파트 분할 크로스체크 · 다가오는 회의 임박순 · 2개월 우선 검색+더보기 · 개별 공연 JSON/텍스트 저장)
   (v13: 첫 화면 두 가지 불러오기(공연장·공연명) 동일 비중 · v12: PIN 인증·프로필·ON AIR·D-day·파트 자동 전송 · v11: 원격 회의 — 나갔다 들어와도 이전 방으로 돌아가지 않음 · 회의실 초대하기 · 장비 테스트 접이식 카드 · 서버 선택 제거)
   (v48: 대여 비품 [담당] 자동 채움 — 회의 참석자(입장 인원)의 직책으로 미리 채우고, 직접 고친 담당은 유지. 회의 정보에 참석자 명단 · 담당 후보 목록(datalist) · 대관팀 직책 5종)
   (v46: 회의 저장 시 음향·조명·무대 항목을 구조화 데이터(structuredSound·structuredStage·structuredLight)로 함께 추출·저장 — 공연 화면에서 확인·수정, W Sound Plot INPUT/OUTPUT 패치 연동, JSON 내보내기 포함)
   v45: 바텀시트 핸들을 위로 끌면 92vh까지 커지고(60px 이상이면 고정), 아래로 끌면 닫습니다 — 아래로만 되던 끌기를 위아래로
   (v42: 앱 간 연동 점(.wal-live-dot)을 ON AIR 빨간 펄스(#FF3B30)로 변경
   (v41: 설명서 이용 조건 — Basic/Pro 버전 · 무료·1주일 렌트·평생 소장)
   (v40: 설명서 모바일 390px 프레임 보정 — 긴 URL·헤더 도구·표 가로 넘침 0 · 기본 기능(무료)과 고급 기능(Pro) 안내 추가)
   (v37: 공연장 일정에서 지난 공연은 숨기고 오늘 이후 남은 공연부터 (지난 공연 N건 보기 토글 · 전체 선택은 보이는 목록만)
   (v36: 부대설비·비품 대여 체크리스트(사용 여부+수량+단가+비고) · 항목 직접 추가·수정·삭제 · 내 기본 포맷/공연장별 요금표 저장 · 평일/공휴일·오전/오후/야간 연동 대관·부대설비 예상 사용료 산출 · 회의 중 실시간 패널 수량·비고
   (v35: 회의 자료의 스태프 · 출연진 · 담당자 연락처를 눌러 바로 전화(tel:) · [저장]으로 연락처 파일(.vcf) 내려받기 — 공연 상세 카드 · 구조화 자료 시트 · 참석자 열람 시트
   (v34: 외부 문서(PDF·Excel·Word·CSV·텍스트·사진) 임포트 → w_stage_meet_brief_v1 표준 규격 카드 UI · 참석자 열람 · 보관 기한을 공연 종료 후 30일로
   (v33: 참석자 30일 공유 — 회의록·전사·오디오 현장 자료 업로드/열람, 녹음 중 배지, 현장 자료 촬영·첨부
   (v32: 오프라인(대면) 회의 모드 — 회의실 현장 녹음·실시간 전사, 상단 녹음 바(시간·일시정지·전사·종료), 발언을 체크 항목으로, 참석자 체크·공유 QR, 종료 시 오디오·전사 원본·요약본을 공연 아카이브에 저장
   (v31: 이름·공연장 입력칸의 예시 이름을 빈칸으로 · 설명서 이름 예시를 중립적으로
   (v30: 공연장·공연명 자동 추천(자동완성) · 공연일정 주소 직접 넣기 복구 · 연결된 공연장 주소 자가 치유
   (v29: ☰ 메뉴 [이 앱에 대해서] — 아이콘·버전·최종 업데이트·마지막 업데이트 요약·제작사 · v28: 미니 창에서 [✕]로 나가면 보던 화면에 그대로 머묾 · v27: 설명서에 영상/음성 회의 선택·미니 영상 창 안내 추가 · v26: 회의 영상 iframe 영속화 — 테마/언어/체크리스트/화면 이동에도 재입장·중복 참가자 없음)
   (v44: 설명서 이용 조건 — Basic/Pro 괄호 표기를 BASIC/PRO 풍선 배지로 (W RF Plot과 동일)
*/
const CACHE_VERSION = 'wsm-v56';   /* v56: 화상 제거 — 음성 회의·대면 녹음만 · 공유/뷰어/로그인 유도 */   /* v55: 헤더 [로그인/내 계정]·[공연 코드] 알약 · 계정 동기화(wsm_state) · 공연 참가자 공유(wsm_meeting) */
/* v48: 대여 비품 [담당]을 참석 스태프(입장 인원) 직책으로 자동 채움 — 극장 스태프 우선, 없으면 대관팀, 담당 후보 목록 · 대관팀 직책(연출(대관팀)·무대(대관팀)·조명(대관팀)·음향(대관팀)·영상(대관팀)) 추가 */
/* v12: 직책·이름 프로필 · 4자리 PIN 참석 인증 · 주최자 삭제/입장 마감 · ON AIR · 회의 D-day · 파트 앱 자동 전송 · 헤더 통일 */
const CACHE_NAME = 'w-stage-meet-' + CACHE_VERSION;

const PRECACHE = [
  './',
  './index.html',
  './guide.html',
  './manifest.webmanifest?v=5',
  './icon.svg?v=3',
  './icon-192.png?v=3',
  './icon-512.png?v=3',
  './apple-touch-icon.png?v=3'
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
  if (url.origin !== self.location.origin) return;   /* API · Jitsi 는 건드리지 않는다 */

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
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
