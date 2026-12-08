# W Stage Talk

공연 중 **스태프 ↔ FOH ↔ 모니터**가 주고받는 요청·확인을, 폰을 1~2m 떨어뜨려 놔도 읽히는 **초대형 글자와 색**으로 보여 주는 웹앱(PWA)입니다.
말 대신 화면 한 번 — 공연 중 시선은 무대에 두기 위한 도구입니다.

- 앱: <https://w-artsound-lab.github.io/w-stage-talk/>
- API: `https://w-stage-talk-api.gumiartsound.workers.dev` (Cloudflare Worker + D1, 무료 티어)
- 로그인·비밀번호 없음 — **6자리 방 코드**만 알면 입장
- 공연장 와이파이뿐 아니라 **LTE·다른 지역(원격지)** 에서도 동일하게 실시간 동작

## 핵심 동작

| 기능 | 설명 |
|---|---|
| 방 만들기 / 입장 | 공연명으로 방을 만들면 6자리 코드 + 초대 링크(`?room=CODE`) + QR 자동 생성. 코드만 알면 누구나 입장 |
| 역할 선택 | FOH / 모니터 / 무대감독 / 무대 / 조명 / 영상 / 기타 + 짧은 이름 |
| 3탭 전송 | **대상 → 동작 → 정도** 세 번이면 전송. 자주 쓴 조합은 맨 위에 ★로 자동 고정(1탭) |
| 초대형 수신 | 최신 요청 1건만 화면 가득(자동 글자 크기 최적화). [⛶ 크게]로 더 크게 |
| 색 구분 | 전체 요청(시안) / 비상(레드) / 1:1(바이올렛+골드) / 확인 완료(그린) |
| 무음 알림 | 소리 없이 **화면 테두리·배경 3회 번쩍 + 진동**. 새 메시지가 오면 그 한 건만 크게 |
| 확인 왕복 | 받는 쪽은 **✅ 확인(OK)** 한 번 → 전체에 확인 응답, 요청 카드가 초록으로 정리 |
| 1:1 DM | 기본은 전체 브로드캐스트, 필요하면 특정 스태프에게만(색으로 구분) |
| 음성 받아쓰기 | `SpeechRecognition` → 인식 문장 확인 후 전송 (무대 소음 대비 한 번 확인) |
| W Sound Plot 연동 | W Sound Plot에서 내보낸 공연 `.json`을 불러오면 **출력(모니터)=대상**, **입력(마이크)=`MIC n`** 버튼이 자동 생성. 샘플: [`demo-plot.json`](demo-plot.json) |
| 화면 유지 | `navigator.wakeLock` 토글 — 공연 중 화면 꺼짐 방지 |
| 테마·언어 | 다크(기본)/라이트, KOR/EN |

## 초대 링크 (원격지 포함)

```
https://w-artsound-lab.github.io/w-stage-talk/?room=ABC123
```

링크를 받은 사람은 이름과 역할만 고르면 바로 입장합니다. 공연장 와이파이가 아니어도(LTE·다른 지역) 그대로 동작합니다.

## 파일

```
index.html   앱 전체 (화면·전송·수신·폴링)
manifest.json, sw.js  PWA (홈 화면 추가 · 오프라인 캐시)
icon.svg / icon-192 / icon-512 / icon-maskable-512 / apple-touch-icon
```

## API (별도 워커 · 기존 라이선스 서버와 분리)

```
POST /api/talk/create   { name, plot? }            → { code }
GET  /api/talk/room?code=                          → 방 미리보기
POST /api/talk/join     { code, name, role }       → { memberId, msgs, members, plot }
POST /api/talk/send     { code, memberId, kind, target, action, amount, text, to }
POST /api/talk/ack      { code, memberId, msgId }
POST /api/talk/plot     { code, memberId, plot }
GET  /api/talk/poll     ?code=&since=<lastId>&prev=<plotRev>&m=1&hb=1
```

- 폴링은 **메시지 id 커서** 방식(`id > since`)이라 1.5초 간격에서도 놓치는 메시지가 없습니다.
- 화면이 꺼져 있거나 백그라운드일 때는 7초로 자동 완화(무료 티어 요청 절약).
- 수신 화면이 켜져 있는 동안은 1.5초 간격.

## 배포

```sh
# API
cd w-stage-talk-api && CF_API_TOKEN=... sh deploy.sh

# 웹 (GitHub Pages)
git push origin main   # w-artsound-lab/w-stage-talk → Settings 없이 main/root 자동 배포
```

© W ArtSound Lab · You & You = W
