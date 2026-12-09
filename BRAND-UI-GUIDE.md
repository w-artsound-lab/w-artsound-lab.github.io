# W ArtSound Lab — 브랜드 UI 규격 (앱 간 연동 표시)

버전 2.1 · 2026-12-10 · 대상: `w-artsound-lab.github.io`의 모든 앱(`W Sound Plot` · `W RF Plot` · `W Stage Meet` · `W Stage Plot` · `W Stage Talk` · `W Com Log` · 대문)과 앞으로 만드는 모든 앱

> 이 문서는 공개 저장소에 두는 **UI 부품 규격**입니다. 사업·라이선스·세션 설계가 포함된 전체 규격서는 별도 내부 문서에서 관리합니다.
> **한 줄 원칙** — "같은 회사가 만든 제품"으로 보이게 한다. 화면마다 색을 새로 고르지 않고, 아래 값을 그대로 복사해서 쓴다.

---

## 1. 로고 색

| 이름 | 값 | 쓰는 곳 |
|---|---|---|
| 골드 | `#F1B846` | 로고 라인 시작, 브랜드 포인트 |
| 골드(중간) | `#E7AC3F` | 그라데이션 중간 |
| 그린(연결) | `#A8BE83` | 골드 → 시안 사이 연결색 |
| 시안 | `#13C6D6` | 로고 라인 끝, 그라데이션 끝 |
| 시안(밝은) | `#12BFCD` | 그라데이션 보조 |
| 애플 레드 | `#FF3B30` | **ON AIR 펄스 도트**(연동 중 표시) 전용 |

로고 그라데이션은 **골드 → 시안 한 방향(약 100°)** 으로만 쓴다. 넓은 면에 깔지 않고 **테두리 · 배지 · 라벨 글자**에만 쓴다. **연동 중을 알리는 펄스 도트만 애플 레드(`#FF3B30`)**로 둔다(ON AIR의 빨간 점 — 그라데이션에 섞지 않는다).

---

## 2. 앱 간 연동 표시 — ON AIR 배지

`W ArtSound Lab` 앱끼리 데이터가 이어지는 화면(예: `W Stage Meet` ↔ `W Sound Plot`, `W Sound Plot` ↔ `W RF Plot`)은 **같은 모양의 연동 배지**로 표시한다.

### 2-1. 두 가지 상태

| 상태 | 표시 | 규칙 |
|---|---|---|
| **연동 중 (살아 있음)** | 로고 그라데이션 테두리 + **빨간 ON AIR 펄스 도트** + 은은한 **쉬머** | 도트(`#FF3B30`)가 2.4초 주기로 빨간 링(`rgba(255,59,48,.45)`)을 숨 쉬듯 퍼뜨리고, 배지 위로 그라데이션 빛이 4.8초마다 한 번 지나간다 |
| **연동 없음 · 해제 · 받을 데이터 없음** | 정적인 회색 | 테두리 `--sep`, 점 `--label3`, 애니메이션 없음 |

**라벨은 앱 이름만 적는다** — `● W Sound Plot`(영문 `W Sound Plot`). 빨간 도트와 그라데이션 테두리가 이미 "연동 중"을 말하므로 라벨에 `연동` · `Linked` 같은 단어를 붙이지 않는다. 연결할 공연·데이터가 없을 때는 라벨은 그대로 두고 상태 문구(`무선 채널 없음` · `연동 대기` 등)로 알린다.

- **테두리 · 라벨 글자만** 로고 그라데이션(골드→시안)을 쓴다. **ON AIR 펄스 도트는 애플 레드 `#FF3B30`, 펄스 링은 `rgba(255,59,48,.45)`** — 라이브 표시는 시안이 아니라 빨강이다. 연동 없음은 회색 정지.
- 움직임은 **"지금 연결돼 있다"는 뜻일 때만** 쓴다. 자동 전송이 꺼졌거나 받을 채널이 없으면 반드시 정적인 회색으로 둔다.
- 색만으로 구분하지 않는다. 상태 문구(예: `무선 채널 없음`, `자동 전송이 꺼져 있습니다`)를 항상 함께 적는다.

### 2-2. CSS (그대로 복사)

```css
/* 연동 바 — 로고 그라데이션 테두리 + ON AIR 빨간 펄스 + 쉬머 */
.syncbar{display:flex;align-items:center;gap:8px;padding:7px 8px 7px 12px;min-height:40px;
  border-radius:12px;position:relative;overflow:hidden;border:1px solid transparent;
  background-image:linear-gradient(var(--group),var(--group)),
    linear-gradient(100deg,#F1B846 0%,#E7AC3F 24%,#A8BE83 52%,#12BFCD 78%,#13C6D6 100%);
  background-origin:border-box;background-clip:padding-box,border-box}
.syncbar .sk{display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:.02em;
  background:linear-gradient(95deg,#F1B846,#E7AC3F 30%,#12BFCD 72%,#13C6D6);
  -webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.syncbar .sk::before{content:'';width:7px;height:7px;border-radius:50%;flex:none;background:#FF3B30;
  box-shadow:0 0 0 0 rgba(255,59,48,.45);animation:spPulse 2.4s cubic-bezier(.4,0,.6,1) infinite}
.syncbar::after{content:'';position:absolute;inset:0;pointer-events:none;transform:translateX(-125%);
  background:linear-gradient(100deg,transparent 18%,rgba(241,184,70,.13) 40%,rgba(19,198,214,.20) 60%,transparent 82%);
  animation:spSweep 4.8s ease-in-out infinite}
/* 연동 없음 — 정적인 회색 */
.syncbar.off{border-color:var(--sep);background-image:linear-gradient(var(--group),var(--group))}
.syncbar.off .sk{background:none;color:var(--label2);-webkit-text-fill-color:currentColor}
.syncbar.off .sk::before{background:var(--label3);box-shadow:none;animation:none}
.syncbar.off::after{display:none}
@keyframes spPulse{
  0%{box-shadow:0 0 0 0 rgba(255,59,48,.45);opacity:1}
  40%{box-shadow:0 0 0 6px rgba(255,59,48,0);opacity:.72}
  70%{box-shadow:0 0 0 0 rgba(255,59,48,.45);opacity:1}
  100%{box-shadow:0 0 0 0 rgba(255,59,48,.45);opacity:1}}
@keyframes spSweep{0%,52%{transform:translateX(-125%)}100%{transform:translateX(125%)}}
/* 라이트 — 글자용은 어둡게(대비 확보) */
html[data-theme="light"] .syncbar .sk{background-image:linear-gradient(95deg,#B8791A,#C08A1E 26%,#0E8794 74%,#0C7C88)}
html[data-theme="light"] .syncbar.off .sk{background-image:none;color:var(--label2);-webkit-text-fill-color:currentColor}
@media(prefers-reduced-motion:reduce){.syncbar::after{display:none}.syncbar .sk::before{animation:none;box-shadow:none}}
```

### 2-3. 작은 행에 쓰는 점 하나짜리 (목록·행 안)

```css
.wal-live-dot{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:5px;vertical-align:1px;
  background:#FF3B30;animation:walLivePulse 2.4s cubic-bezier(.4,0,.6,1) infinite}
.wal-live-dot.off{background:var(--dim);animation:none;opacity:.55}
@keyframes walLivePulse{
  0%{box-shadow:0 0 0 0 rgba(255,59,48,.45);opacity:1}
  40%{box-shadow:0 0 0 5px rgba(255,59,48,0);opacity:.7}
  70%{box-shadow:0 0 0 0 rgba(255,59,48,.45);opacity:1}
  100%{box-shadow:0 0 0 0 rgba(255,59,48,.45);opacity:1}}
@media(prefers-reduced-motion:reduce){.wal-live-dot{animation:none;box-shadow:none}}
```

### 2-4. 지켜야 할 것

- **연동 상태가 바뀌면 화면에도 바로 알린다.** 상대 앱에서 데이터가 추가·삭제·변경되면 채널·표를 다시 그리고, 배지 옆에 `변경 내용이 반영되었습니다` 안내를 띄운다(자동으로 사라지되 닫을 수 있게, `role="status"` · `aria-live="polite"`).
- 움직임은 **장식이 아니라 상태**다. `prefers-reduced-motion`에서 멈춘다.
- 라이트 모드에서 골드·시안을 **글자색**으로 쓸 때는 `#A6700A` · `#0B7C96` 계열로 어둡게 바꾼다.
- 앱 간 상호 연동(실시간 데이터 · 채널 · 회의 결과)은 **Pro 버전의 고급 기능**이다. 배지의 상태 문구도 이를 전제로 쓴다.

---

## 3. 화면 검수 5원칙 — Apple HIG 기준

앱을 고치거나 새로 만들 때, 배포 전에 이 다섯 가지를 확인한다. 하나라도 어긋나면 그 화면은 아직 끝난 것이 아니다. (`W Sound Plot` · `W Stage Talk` · `W Com Log`처럼 다른 저장소의 앱에도 같은 기준을 쓴다.)

| # | 원칙 | 지키는 방법 | 어긋난 예 |
|---|---|---|---|
| ① | **1화면 1주인공** | 한 화면에는 가장 중요한 것 하나만 크게 둔다. 부가 컨트롤은 **한 줄로 접거나** 메뉴·시트 안으로 넣는다 | 주 동작·보조 동작·설정·안내가 같은 무게로 늘어선 화면 |
| ② | **완료 단계는 자동으로 접는다** | 끝난 단계(입력 완료·연동 완료·저장 완료)의 폼·옵션은 스스로 접고 **결과 요약 한 줄**만 남긴다 | 다 끝낸 설정 카드가 계속 펼쳐져 화면을 차지함 |
| ③ | **중복 배지·버튼 제로** | 같은 뜻의 배지·버튼·설명을 두 번 두지 않는다. 상태는 배지 한 곳에서, 같은 동작은 한 자리에서만 | `연동 중` 배지 + `연동 중` 문구 + 점이 한 줄에 함께 |
| ④ | **모바일 2열 · 넓은 화면은 확장 그리드** | 폰에서는 2열 그리드, 768px 이상에서는 열을 늘려 화면을 채운다 | 폰에서 카드 1열로 길게, 아이패드에서도 같은 1열 |
| ⑤ | **바텀시트는 핸들로 위·아래** | 핸들을 **위로 끌면 92vh까지 커지고**(60px 이상 올리거나 위로 튕기면 고정), **아래로 끌면 닫힌다**. 넓은 화면(768px 이상)은 가운데 카드를 유지한다 | 핸들이 장식으로만 있고 톡 눌러 닫기만 됨 |

### 3-1. 반응형 — 같은 화면, 다른 밀도 (기준 768px)

지금 불편이 생기는 곳은 **스마트폰**이다. 그래서 **접기는 폰에서만** 하고, 태블릿·PC에서는 숨기지 않고 펼쳐 둔다. 좁은 화면을 기준으로 만든 접힘을 넓은 화면까지 끌고 가지 않는다.

| 폭 | 화면 | 메뉴 · 툴바 |
|---|---|---|
| **모바일 `< 768px`** | **1주인공** · 2열 그리드 | 부가 메뉴는 **한 줄로 접기 · 드롭다운 · `☰`** 안에. 첫 화면에는 대표 동작 1~2개만 |
| **태블릿 · PC `≥ 768px`** | **확장 그리드** (열을 늘려 화면을 채움) | **툴바 · 정렬 · 필터 같은 주요 메뉴를 자동으로 펼친다** — 버튼을 눌러야 나오게 두지 않는다 |

- 기준은 **한 값**만 쓴다 — `768px`. CSS는 `@media(min-width:768px)`, 스크립트는 `matchMedia('(min-width:768px)')`. 한 화면에 두 기준을 섞지 않는다.
- 같은 기능이면 폰에서는 접히고, 넓은 화면에서는 **처음부터 펼쳐진 채**로 보인다. 접힘 상태를 기억해 넓은 화면에서도 접어 두지 않는다.
- 넓은 화면에서 늘어난 자리는 **열 수**(카드 2 → 3 → 4열)·**표 열**·**동시에 보이는 목록 수**로 채운다. 글자·버튼을 무작정 키우지 않는다.
- `W Sound Plot` · `W Stage Talk` · `W Com Log`처럼 다른 저장소의 앱도 같은 기준을 쓴다.

### 3-2. 바텀시트 확장 — 동작 계약과 CSS

```css
/* 핸들을 위로 끌어 크게 연 상태 — 화면 높이의 92% */
.sheet.wal-up{height:92vh;height:92dvh;max-height:92vh;max-height:92dvh}
```

앱마다 같은 함수 하나(`bindSheetGrip(sheetEl, gripEl, onClose)`)로 아래를 지킨다.

| 손짓 | 결과 |
|---|---|
| 핸들을 위로 **60px 이상** 올림 · 위로 튕김 | 시트가 **92vh로 고정** |
| 핸들을 아래로 **90px 이상** 내림 · 아래로 튕김 | 닫힘 |
| 확장 상태에서 아래로 끌기 | 먼저 **기본 크기로 줄고**, 계속 내리면 닫힘 |
| 애매하게 끌다 놓음 | 제자리로 복귀 |
| 핸들을 톡 누름 | 닫힘 |
| 768px 이상(가운데 카드) | 늘리지 않고 아래로만 닫힘 |

- 끄는 동안 시트는 **손가락을 그대로 따라온다**(놓기 전까지 높이·위치가 실시간으로 변한다).
- 핸들에는 `touch-action:none` 을 둬서 끄는 동안 화면이 스크롤되지 않게 한다.
- 애니메이션은 `prefers-reduced-motion` 과 무관하게 **동작의 결과**이므로 유지하되, 240ms를 넘기지 않는다.

---

## 4. 푸터 · 헤더 부제 — 랩 이름은 대문 포털 링크

앱의 푸터(`© W ArtSound Lab`)와 헤더 부제(`… · by W ArtSound Lab`)에 나오는 **랩 이름은 모두 대문 포털(`https://w-artsound-lab.github.io/`) 링크**다. 헤더 로고 아이콘 링크와 같은 목적지이며, 같은 탭에서 연다.

```html
<footer>
  <div class="mk"><a class="wal-link" href="https://w-artsound-lab.github.io/" title="W ArtSound Lab">W ArtSound Lab</a></div>
  <div class="cp">© <a class="wal-link" href="https://w-artsound-lab.github.io/" title="W ArtSound Lab">W ArtSound Lab</a></div>
</footer>
```

```css
/* 랩 이름 → 대문 포털 링크 — 밑줄 없이, 호버·터치에서만 은은하게 */
a.wal-link{color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent;
  transition:color .18s ease,opacity .18s ease}
a.wal-link:hover{color:var(--cyan2)}            /* W RF Plot 은 var(--accent) */
a.wal-link:active{opacity:.55}
a.wal-link:focus-visible{outline:2px solid rgba(19,198,214,.55);outline-offset:2px;border-radius:4px}
```

- **밑줄 없음 · 글자색은 주변과 같게**(`color:inherit`). 강조는 호버·터치에서만(시안, `W RF Plot`은 액센트 블루), 누를 때는 0.55로 흐려진다.
- 화살표·이모지·`프로젝트 대문 →` 같은 꼬리표를 새로 붙이지 않는다. 이미 쓰던 문구가 있으면 그대로 둔다.
- 문장 속 **문의처**로 나오는 랩 이름(`의견은 W ArtSound Lab으로 보내 주십시오`)은 링크하지 않는다 — 링크는 푸터·헤더의 브랜드 자리에만.
- `W Sound Plot`은 별도 저장소에서 같은 규격으로 맞춘다.

---

## 5. 지금 적용된 곳

| 위치 | 요소 | 상태 |
|---|---|---|
| `w-rf-plot/index.html` | `● W Sound Plot` 연동 바(`#syncBox`) — 그라데이션 테두리 + **빨간 ON AIR 펄스 도트**(`#FF3B30`) + 쉬머, 라벨은 앱 이름만, 무선 채널이 없으면 회색 | 적용 (wrf-v20) |
| `w-rf-plot/app.js` | 상대 앱(`sdt_projects_v1`) 변경을 `storage` · `focus` · `visibilitychange` · 수동 새로고침에서 감지해 자동 반영 + 변경 안내 | 적용 |
| `w-stage-meet/index.html` | `파트 앱으로 전송` 행의 연동 점(`.wal-live-dot`) — 자동 전송이 켜져 있으면 **빨간 펄스**(`#FF3B30`), 꺼져 있으면 회색 | 적용 (wsm-v42) |
| `W Sound Plot` | `W RF Plot` 미니 아이콘 연동 표시 — 같은 규격으로 맞춘다(별도 저장소) | 다음 반영 |
| `W Stage Plot` · `W Light Plot` | 출시 시 파트 앱 연동 배지에 같은 규격 사용 | 출시 시 |
| `w-rf-plot` · `w-stage-meet` · `w-stage-plot` · `w-stage-talk` | 바텀시트 핸들 **위로 끌어 확장(92vh)** · 아래로 끌어 닫기 (`bindSheetGrip` · `.sheet.wal-up`) | 적용 (wrf-v25 · wsm-v45 · wsp-v13 · wst-v29) |
| `w-stage-meet` · `w-stage-plot` · `w-rf-plot` · `w-stage-talk` | 푸터(`© W ArtSound Lab`)·헤더 부제(`by W ArtSound Lab`)의 랩 이름 → 대문 포털 링크(`a.wal-link`) | 적용 (wsm-v47 · wsp-v19 · wrf-v26 · wst-v30) |

---

## 6. 변경 기록

| 날짜 | 내용 |
|---|---|
| 2026-12-10 | 2.1 — **4장 푸터 · 헤더 부제 규격 신설** — 랩 이름 `W ArtSound Lab`은 대문 포털(`https://w-artsound-lab.github.io/`) 링크 필수. `a.wal-link` CSS(밑줄 없음 · `color:inherit` · 호버/터치에서만 시안 강조 · 누를 때 0.55)와 문의처 표기는 링크하지 않는 규칙. `W Stage Meet`(wsm-v47) · `W Stage Plot`(wsp-v19) · `W RF Plot`(wrf-v26) · `W Stage Talk`(wst-v30) 반영 |
| 2026-12-10 | 2.0 — **3장 화면 검수 5원칙(Apple HIG)** 신설 — ① 1화면 1주인공(부가 컨트롤 1줄 접힘) ② 완료 단계 자동 접힘 ③ 중복 배지·버튼 제로 ④ 모바일 2열·넓은 화면 확장 그리드 ⑤ 바텀시트 핸들 위·아래 드래그. **3-1 반응형 기준(768px)** — 모바일 `< 768px`는 1주인공·1줄 접기/드롭다운, 태블릿·PC `≥ 768px`는 툴바·정렬 등 주요 메뉴 자동 펼침. 3-2에 **바텀시트 위로 끌어 확장(92vh)** 동작 계약 추가. `W RF Plot`(wrf-v25) · `W Stage Meet`(wsm-v45) · `W Stage Plot`(wsp-v13) · `W Stage Talk`(wst-v29) 반영 |
| 2026-12-10 | 1.9 — **연동 배지 라벨에서 `연동` 단어 제거** — 앱 이름만 적는다(`● W Sound Plot`). 빨간 펄스 도트·그라데이션 테두리가 연동 상태를 말하고, 연결할 데이터가 없을 때는 상태 문구로 알린다. `W RF Plot`(wrf-v20) 반영 |
| 2026-12-10 | 1.8 — **ON AIR 펄스 도트를 애플 레드(`#FF3B30`)** 로 변경(펄스 링 `rgba(255,59,48,.45)`). 테두리·라벨 글자는 로고 그라데이션(`#F1B846` → `#13C6D6`) 그대로. 연동 없음은 회색 정지 유지. `W RF Plot`(wrf-v19) · `W Stage Meet`(wsm-v42) 반영 |
| 2026-12-10 | 1.7 — **앱 간 연동 표시 규격 신설.** 로고 그라데이션(`#F1B846` → `#13C6D6`) 테두리 + ON AIR 펄스 도트 + 쉬머, 연동 없음은 정적 회색. `W RF Plot` 연동 바와 `W Stage Meet` 파트 앱 행에 적용. 연동 변경 자동 감지 시 변경 안내(요약: `+1 추가 · 1 수정 · 1 삭제`) 표시 |
