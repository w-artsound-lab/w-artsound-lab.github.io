# W ArtSound Lab · 최고 관리자 대시보드 (`/admin/`)

대표 김현미 · 우성민 님 전용 통합 관리 화면입니다. 대문(`/index.html`) 카드에는 넣지 않았고, 주소를 아는 관리자만 직접 들어옵니다. 검색엔진에는 `noindex` 로 알립니다.

- 주소: <https://w-artsound-lab.github.io/admin/>
- 홈 화면 설치(PWA): Android·iOS 브라우저에서 열고 **홈 화면에 추가**. `manifest.webmanifest` · `sw.js` 포함.

## 로그인

- 첫 화면에서 **관리자 비밀번호**를 넣으면 서버(`wal-license-api`)가 확인하고 **12시간짜리 서명 세션**을 돌려줍니다.
- 비밀번호는 Cloudflare Worker 의 시크릿 `ADMIN_SECRET` 과 같습니다. **이 저장소와 화면 소스에는 들어 있지 않습니다.** 관리자에게 확인하세요.
- 같은 IP 에서 10분에 8번 틀리면 잠시 막힙니다. 로그인·발급·중지·기기 초기화 기록은 `admin_log` 에 남고, IP 는 앞 두 자리만 저장합니다.

## 화면

| 화면 | 내용 |
|---|---|
| 개요 | 누적/오늘/7일 사용자, 사용 중 시리얼, 활성화 기기, 앱별 라이선스, 최근 발급·피드백, 서버 상태. 수집기가 없는 지표(실시간 방문자·트래픽·국가)는 **수집 연동 대기**로 표시합니다. |
| 시리얼 키 | 앱·기간(1주일 렌트/평생 소장)·수량·구매자·메모로 실제 키 발급, 결과 복사, 목록 검색·필터·복사·상세 |
| 라이선스 현황 | 전체/유료/렌트/만료 필터, 검색, 기기 수, 상세에서 상태 변경·기기 해제 |
| 시스템 · 보안 | Worker 버전·응답 시간, D1 테이블 현황, 관리자 접속·발급 기록, 세션 만료·로그아웃 |

## 쓰는 API (`wal-license-server/worker.js`)

- `POST /api/admin/login` `{password}` → `{token, exp}` (12시간)
- `GET /api/admin/stats` — 사용자·라이선스·앱별 현황
- `GET /api/admin/keys?status=&product=&plan=&q=&limit=&offset=` — 발급 목록
- `POST /api/issue` `{product, plan, count, buyer, note}` — 키 발급
- `POST /api/admin/revoke` `{key, restore?}` — 사용 중지/복구
- `POST /api/admin/reset` `{key, deviceId?}` — 기기 슬롯 비우기
- `GET /api/admin/devices?key=` — 등록 기기 목록
- `GET /api/admin/log?limit=` — 관리자 기록

관리자 요청은 `X-Admin-Session`(대시보드) 또는 `X-Admin-Secret`(스크립트) 헤더를 씁니다.

## 수정할 때

- `app.css` · `app.js` · `sw.js` 를 고치면 `index.html` 의 `?v=` 값과 `sw.js` 의 `VERSION` 을 함께 올립니다(캐시 갱신).
- 반응형 기준은 **768px 하나**입니다. 모바일은 하단 탭바, 768px 이상은 왼쪽 사이드바와 넓은 그리드.
