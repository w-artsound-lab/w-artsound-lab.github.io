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
| 3탭 전송 | **대상 → 동작 → 정도** 세 번이면 전송. 고른 조합은 **현장 문장 그대로**(`보컬 모니터에 보컬 3dB 올려`, `1번 채널 뮤트`) 만들어 보냅니다 |
| 현장 문장 조합 | 모니터 + 소스(보컬·기타·베이스·건반·드럼…) + 정도 + 올려/내려. 소스를 안 고르면 `보컬 모니터 3dB 올려`. 동작은 `올려` `내려` `뮤트` `켜기(언뮤트)` `교체 필요` `배터리 교체` `배터리 교체 완료` `확인 부탁` — 뮤트 문장은 `1번 채널 뮤트해 주세요` |
| 기본 1탭 | `🚨 전체 팬텀 빼주세요`(비상 레드) · `사회자 등장` · `1번 채널 뮤트해 주세요` · `보컬 모니터에 기타 1dB 올려` · `1번 채널 배터리 교체 완료` · `보컬 모니터에 보컬 3dB 올려` · `전체 뮤트해 주세요` · `🚨 무대 피드백 돌고 있습니다`. 누르면 바로 전송, 길게 누르면 이 기기에서 숨김 |
| 한/영 | KOR/EN 전환 시 동작·대상·소스·1탭 추천·도구 칩·음성 받아쓰기 언어(`ko-KR`/`en-US`)까지 함께 바뀝니다. 받은 카드도 각자의 언어로 그려집니다 |
| 초대형 수신 | 최신 요청 1건만 화면 가득(자동 글자 크기 최적화). 대상 줄(`보컬 모니터에`)은 작게, 핵심(`보컬 3dB 올려` · `뮤트`)은 최대한 크게. [⛶ 크게]로 더 크게 |
| 색 구분 | 전체 요청(시안) / 비상·뮤트(레드) / 1:1(바이올렛+골드) / 확인 완료(그린) — 뮤트는 콘솔처럼 **빨간 카드·빨간 번쩍임** |
| 무음 알림 | 소리 없이 **화면 테두리·배경 3회 번쩍 + 진동**. 새 메시지가 오면 그 한 건만 크게 |
| 확인 왕복 | 받는 쪽은 **✅ 확인(OK)** 한 번 → 전체에 확인 응답, 요청 카드가 초록으로 정리 |
| 1:1 DM | 기본은 전체 브로드캐스트, 필요하면 특정 스태프에게만(색으로 구분) |
| 음성 받아쓰기 | `SpeechRecognition` → 인식 문장 확인 후 전송 (무대 소음 대비 한 번 확인) |
| W Sound Plot 연동 | W Sound Plot에서 내보낸 공연 `.json`을 불러오면 **출력(모니터)=대상**, **입력(마이크)=`MIC n`** 버튼이 자동 생성. 샘플: [`demo-plot.json`](demo-plot.json) |
| 화면 유지 | `navigator.wakeLock` 토글 — 공연 중 화면 꺼짐 방지 |
| 테마·언어 | 다크(기본)/라이트, KOR/EN |
| 백그라운드 알림 | 방 상단 🔔 — Web Push(VAPID). 브라우저·앱을 닫아도 OS 알림이 오고, 알림을 누르면 그 방이 바로 열립니다. 탭이 숨어 있을 때(onVisibility hidden)도 폴링 수신 즉시 OS 알림 |
| 자주 쓰는 문장 목록 | 조작부 맨 앞 **📋 자주 쓰는 문장 n ▾** — 누르면 **내 문구 → 자주 쓴 문장(빈도·최신) → 최근 보낸 문장 → 기본 1탭** 순서로 최대 10개가 한 줄에 하나씩 펼쳐집니다. 문장을 한 번 탭하면 바로 전송되고 목록이 닫힙니다(최근 보낸 문장은 이 기기에만 저장) |
| 사진·파일 | 📎 버튼 — 사진은 자동 압축(최대 폭 1280px · JPEG 0.8), 파일은 2MB까지. 받는 쪽은 사진 썸네일 탭→전체 화면+저장, 문서는 파일명·용량·저장 버튼 |

## 초대 링크 (원격지 포함)

```
https://w-artsound-lab.github.io/w-stage-talk/?room=ABC123
```

링크를 받은 사람은 이름과 역할만 고르면 바로 입장합니다. 공연장 와이파이가 아니어도(LTE·다른 지역) 그대로 동작합니다.

## 파일

```
index.html   앱 전체 (화면·전송·수신·폴링·알림·첨부)
manifest.json, sw.js  PWA (홈 화면 추가 · 오프라인 캐시 · Web Push 수신, 캐시 버전 wst-v6)
icon.svg / icon-192 / icon-512 / icon-maskable-512 / apple-touch-icon
```

## API (별도 워커 · 기존 라이선스 서버와 분리)

```
POST /api/talk/create   { name, plot? }            → { code }
GET  /api/talk/room?code=                          → 방 미리보기
POST /api/talk/join     { code, name, role }       → { memberId, msgs, members, plot }
POST /api/talk/send     { code, memberId, kind, target, action, amount, text, to, fileId }
POST /api/talk/ack      { code, memberId, msgId }
POST /api/talk/plot     { code, memberId, plot }
GET  /api/talk/poll     ?code=&since=<lastId>&prev=<plotRev>&m=1&hb=1
GET  /api/talk/push-key                            → { publicKey } (VAPID 공개키)
POST /api/talk/push-subscribe   { code, memberId, sub:{endpoint, keys} }
POST /api/talk/push-unsubscribe { code, memberId, endpoint? }
POST /api/talk/upload   { code, memberId, name, mime, data(base64) } → { file:{id,…} }
GET  /api/talk/file/:id[?dl=1]                     → 이미지는 inline, 나머지는 다운로드
```

### Web Push (백그라운드 알림)

- 서버가 `ctx.waitUntil()`로 **보낸 본인 기기 제외** 발송. 1:1(DM)은 받는 사람 기기에만, 확인(ACK)은 요청한 사람에게.
- VAPID `ES256` JWT + RFC 8291 `aes128gcm` 암호화를 **Web Crypto로 직접 구현**(외부 라이브러리 없음).
- `404`/`410` 응답을 받은 구독은 만료로 보고 D1에서 자동 삭제.
- 비밀키는 `wrangler secret`(=`VAPID_PRIVATE_KEY`)으로만 두고 저장소에 남기지 않습니다.
- 아이폰은 iOS 16.4+ 에서 **홈 화면에 추가한 PWA**만 알림을 받을 수 있어, 일반 탭에서는 안내 배너를 띄웁니다.

- 폴링은 **메시지 id 커서** 방식(`id > since`)이라 1.5초 간격에서도 놓치는 메시지가 없습니다.
- 화면이 꺼져 있거나 백그라운드일 때는 7초로 자동 완화(무료 티어 요청 절약).
- 수신 화면이 켜져 있는 동안은 1.5초 간격.

## 문장 규칙 (메시지 필드)

서버 칸을 늘리지 않고 문장을 그대로 살리기 위해, **정도(amount) 칸에 소스를 함께** 실어 보냅니다.

```
target: "보컬 모니터"   action: "올려"   amount: "보컬 3dB"   text: "보컬 모니터에 보컬 3dB 올려"
target: "1번 채널"      action: "뮤트"   amount: ""          text: "1번 채널 뮤트해 주세요"
```

- 동작 칸은 한국어 코드 그대로 두고(`뮤트`·`올려`…), 화면에서는 그 말을 현재 언어와 말투로 그립니다(뮤트 → `뮤트해 주세요` / EN `MUTE`). 그래서 받는 사람이 어떤 언어로 보고 있어도 같은 요청이 제 언어로 읽힙니다.

- 받는 화면은 `action`이 있으면 `target`·`action`·`amount`로 **대상 줄 + 초대형 핵심**을 다시 조립하고, 없으면 `text`를 그대로 크게 보여 줍니다.
- `action === '뮤트'`(또는 문장에 뮤트) 메시지는 **빨간 카드(k-mute) + 빨간 번쩍임**으로 표시합니다.

## 배포

```sh
# API
cd w-stage-talk-api && CF_API_TOKEN=... sh deploy.sh

# 웹 (GitHub Pages) — 라이브는 w-artsound-lab.github.io 저장소의 w-stage-talk/ 폴더가 서비스
# 수정은 이 폴더(w-artsound-lab-hub/w-stage-talk/)에서 하고 push 해야 라이브에 반영됩니다
git push origin main
```

© W ArtSound Lab · You & You = W
