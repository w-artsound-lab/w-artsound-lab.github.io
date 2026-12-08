# W ArtSound Lab — 공식 브랜드 대문

`https://w-artsound-lab.github.io/` — W ArtSound Lab 프로젝트 허브(링크트리).

- **You & You = W** · 공연을 만드는 사람들을 위한 도구를 만듭니다.
- 프로젝트 카드는 `index.html` 안의 `PROJECTS` 배열에 한 줄 추가하면 자동 생성됩니다.

| 항목 | 경로 |
| --- | --- |
| 대문 페이지 | `index.html` |
| PWA 매니페스트 | `manifest.webmanifest` |
| 서비스 워커 | `sw.js` |
| 히어로 배너 | `hero-banner.png` / `hero-banner.webp` |
| 로고 · 아이콘 | `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` |
| OG 이미지 | `og-image.jpg` (1200×630) |

## 앱 설치(홈 화면에 추가)

- 대문 자체도 PWA로 설치됩니다. 히어로 왼쪽 위 **📲 앱 설치** 알약 버튼 또는 카드 아래 **홈 화면에 추가** 버튼을 누르면 — 안드로이드 크롬·삼성 인터넷·PC 크롬·엣지는 OS 설치 팝업이, iOS 사파리·인앱 브라우저는 공유 → ‘홈 화면에 추가’ 안내가 뜼니다.
- 이미 설치되어 `standalone`으로 실행 중이면 버튼이 자동으로 숨겨집니다.
- 고칠 때마다 `sw.js`의 `CACHE_VERSION`을 올려 주세요. (`wals-hub-v1` → `v2`)

GitHub Pages: `main` 브랜치 루트.
