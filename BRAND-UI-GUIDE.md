# W ArtSound Lab — 브랜드 UI 규격 (앱 간 연동 표시)

버전 1.9 · 2026-12-10 · 대상: `w-artsound-lab.github.io`의 모든 앱(`W Sound Plot` · `W RF Plot` · `W Stage Meet` · `W Stage Plot` · `W Stage Talk` · `W Com Log` · 대문)과 앞으로 만드는 모든 앱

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

## 3. 지금 적용된 곳

| 위치 | 요소 | 상태 |
|---|---|---|
| `w-rf-plot/index.html` | `● W Sound Plot` 연동 바(`#syncBox`) — 그라데이션 테두리 + **빨간 ON AIR 펄스 도트**(`#FF3B30`) + 쉬머, 라벨은 앱 이름만, 무선 채널이 없으면 회색 | 적용 (wrf-v20) |
| `w-rf-plot/app.js` | 상대 앱(`sdt_projects_v1`) 변경을 `storage` · `focus` · `visibilitychange` · 수동 새로고침에서 감지해 자동 반영 + 변경 안내 | 적용 |
| `w-stage-meet/index.html` | `파트 앱으로 전송` 행의 연동 점(`.wal-live-dot`) — 자동 전송이 켜져 있으면 **빨간 펄스**(`#FF3B30`), 꺼져 있으면 회색 | 적용 (wsm-v42) |
| `W Sound Plot` | `W RF Plot` 미니 아이콘 연동 표시 — 같은 규격으로 맞춘다(별도 저장소) | 다음 반영 |
| `W Stage Plot` · `W Light Plot` | 출시 시 파트 앱 연동 배지에 같은 규격 사용 | 출시 시 |

---

## 4. 변경 기록

| 날짜 | 내용 |
|---|---|
| 2026-12-10 | 1.9 — **연동 배지 라벨에서 `연동` 단어 제거** — 앱 이름만 적는다(`● W Sound Plot`). 빨간 펄스 도트·그라데이션 테두리가 연동 상태를 말하고, 연결할 데이터가 없을 때는 상태 문구로 알린다. `W RF Plot`(wrf-v20) 반영 |
| 2026-12-10 | 1.8 — **ON AIR 펄스 도트를 애플 레드(`#FF3B30`)** 로 변경(펄스 링 `rgba(255,59,48,.45)`). 테두리·라벨 글자는 로고 그라데이션(`#F1B846` → `#13C6D6`) 그대로. 연동 없음은 회색 정지 유지. `W RF Plot`(wrf-v19) · `W Stage Meet`(wsm-v42) 반영 |
| 2026-12-10 | 1.7 — **앱 간 연동 표시 규격 신설.** 로고 그라데이션(`#F1B846` → `#13C6D6`) 테두리 + ON AIR 펄스 도트 + 쉬머, 연동 없음은 정적 회색. `W RF Plot` 연동 바와 `W Stage Meet` 파트 앱 행에 적용. 연동 변경 자동 감지 시 변경 안내(요약: `+1 추가 · 1 수정 · 1 삭제`) 표시 |
