# 개편 1차 사이트 구현 메모 (2026-11-19)

담당: 사이트 에이전트. 범위: 새 홈, 일주 도감(서버 렌더), 궁합 초대, 사이트맵·내부 링크.
git commit/push·wrangler deploy 는 하지 않았다. 통합·배포는 오케스트레이터 몫.

## 1. 라우트

| 주소 | 내용 | 처리 |
|---|---|---|
| `/` | 새 홈: 생년월일 → 내 일주 캐릭터 카드 → 이미지 저장·공유 → 궁합 초대 | Worker 렌더 (`src/pages/home.js`) |
| `/?ask=…` `/?pay=…` `/?rel=…` | 옛 홈(채팅)으로 들어오던 주소 | `/ask` 로 302 (블로그 글의 `/?ask=질문` 링크가 그대로 동작) |
| `/ask` | 기존 채팅 화면 (질문권·대화 기록·로그인 그대로) | 정적 `public/ask.html` |
| `/welcome`, `/s/<id>` | 로그인 화면, 대화 공유 화면 | `ask.html` 을 내보냄 (기존 동작 유지) |
| `/pay/return` | 결제 후 복귀 | `/ask?pay=return` 으로 302 |
| `/ilju` | 도감 목록 60 (천간별 6명씩 10묶음) | Worker 렌더 (`src/pages/ilju.js`) |
| `/ilju/<id>` | 캐릭터 상세. 한글(`/ilju/갑자`)·한자·다른 로마자 표기는 대표 주소로 301, 없는 id 는 404 | Worker 렌더 |
| `/gunghap` | 궁합 초대 링크 만들기 | Worker 렌더 (`src/pages/gunghap.js`) |
| `/g/<token>` | 초대받은 사람 화면 (noindex) | Worker 렌더 |
| `/g/<token>?with=<token>` | 두 캐릭터 케미 결과 화면 (noindex, 초대한 사람에게 돌려보내는 주소) | Worker 렌더 |
| `POST /api/ilju/card` | 생년월일 → 카드 데이터 + 카드 HTML | 저장·기록 없음 |
| `POST /api/gunghap/invite` | 초대 링크 생성. `{ilju, gender, nick}` 만 보내도 됨 | 저장 없음 (서명 토큰) |
| `POST /api/gunghap/match` | 초대 토큰 + 내 생년월일 → 케미 카드 + 내 카드 + 내 초대 링크 | 저장 없음 |
| `/img/ilju/<id>.webp` | 캐릭터 그림(1024 정사각). 파일이 없으면 팔레트 SVG 자리표시 | 정적 파일 우선, 브라우저 캐시 1일 |
| `/img/thumb/ilju/<id>.webp`, `/img/thumb/stem/<id>.webp` | 작은 그림(384px / 192px): 목록·케미 카드·천간 얼굴 | 정적 파일 → 없으면 원본 그림 → 없으면 자리표시 |
| `/og/ilju/<id>.jpg` (`.png` 도 같은 응답) | 캐릭터별 OG(1200×630, 그림 합성) | 정적 파일 → 없으면 글자 카드를 즉석 생성 후 엣지 캐시 |
| `/sitemap.xml` | 블로그 빌드가 만든 파일에 `/ilju`, `/gunghap`, `/ilju/<id>` 를 덧붙여 내보냄 | 정적 파일은 그대로 |
| `/blog/<글>` | 글 끝(`</article>` 뒤)에 관련 일주·도감 링크 블록을 덧붙여 내보냄 | 글 파일은 그대로 |

그 밖의 주소(`/api/*`, `/blog/`, `/guide`, `/admin` …)는 손대지 않았다.

## 2. 파일

신규
- `src/pages/routes.js` 개편 라우트 묶음. `worker.js` 는 `handleRevamp()` 하나만 부른다 (오류가 나도 기존 처리로 넘어감).
- `src/pages/layout.js` 공통 틀·CSS(한지·민화 톤, 캐릭터 팔레트는 CSS 변수)·입력창·푸터 고지 문구
- `src/pages/home.js`, `ilju.js`, `gunghap.js`, `card.js`(카드 HTML), `md.js`(도감 본문용 작은 마크다운 변환기)
- `src/ilju/data.js` 로더 (60개 채우기, 표기 별칭, 케미·형제 캐릭터)
- `src/ilju/calc.js` `charts.js` 의 `calculateSajuReading`, `compareDayPillars` 만 호출하는 어댑터 + 초대 토큰
- `src/ilju/art.js` 그림 자리표시 SVG, `src/ilju/og.js` OG 노드 트리(글자 카드)
- `src/ilju/make-images.browser.js` 파생 이미지(작은 그림·OG 합성 카드) 생성기 (2차)
- `public/img/thumb/ilju/*.webp` 60개(1.5MB), `public/img/thumb/stem/*.webp` 10개(50KB), `public/og/ilju/*.jpg` 60개(6.6MB): 위 생성기로 만든 파생 파일 (2차). 원본 그림은 손대지 않았다.
- `src/ilju/sync-data.mjs` 데이터 동기화 스크립트, `src/ilju/data.gen.js` 그 결과물(자동 생성)
- `public/js/pinda-card.js` 입력창·카드·9:16 이미지 저장·공유·궁합 초대 (브라우저)
- `public/ask.html` 옛 홈(채팅 SPA)을 옮긴 것. 바뀐 곳: title, canonical·og:url(`/ask`), 로그인 뒤 돌아갈 주소, `location.href='/'` 3곳 → `/ask`, 메뉴·푸터에 새 홈·도감 링크
- `content/ilju/_sample.json` 임시 데이터 (천간 10 + 갑자·을축·경자)

수정
- `src/worker.js` 5곳: `handleRevamp` 호출, `renderPng`(OG 렌더 공용 함수), `sharePage` 가 `/ask` 를 읽음, `/pay/return` → `/ask?pay=return`, `CALENDARS` 상수 추가
- `public/index.html` 새 홈의 정적 사본으로 교체 (없는 주소로 들어왔을 때 보이는 대체 화면. 실제 `/` 는 Worker 가 렌더). 원본은 `git show HEAD:public/index.html`

## 3. 데이터 연결 방식 (중요)

현재 상태(2026-11-19 2차 동기화): `stems.json` 10개, `characters.json` 60개, 본문(`pages/*.md`) 60편이 모두 연결됨. 임시 캐릭터 0개, "확인 필요" 0건.
본문 md 처리: `## 자주 묻는 질문` 아래의 `**질문**`+답은 페이지 FAQ 영역과 FAQPage 구조화 데이터로 옮기고(본문에는 두 번 안 나옴), 첫 문단은 검색 설명(meta description)으로 쓰며, `##` 제목으로 목차 칩을 만든다. 지원 문법: 제목·문단·목록·인용(>)·굵게·링크. 표·이미지·HTML 은 지원하지 않는다(글자로 나옴).
`_sample.json` 은 이제 쓰이지 않는다(실제 파일이 없거나 깨졌을 때만 대체). `branches.json`(지지 12, 스키마 문서에 없는 파일)은 아직 읽지 않는다. 캐릭터의 `season` 값은 상세 페이지 칩으로 표시한다.

Worker 는 번들에 들어간 `src/ilju/data.gen.js` 만 읽는다. `content/ilju/` 가 바뀌면 아래를 실행해야 반영된다.

```
node src/ilju/sync-data.mjs
```

- `stems.json`, `characters.json` 이 있고 형식이 맞으면 그것을 쓰고, 없거나 깨졌으면 `_sample.json` 을 쓴다.
- `characters.json` 이 일부만 채워져도 된다. 빠진 일주는 "천간 호칭 × 지지 시간" 임시 캐릭터로 채운다.
  임시 캐릭터 페이지는 `noindex` 이고 사이트맵·블로그 링크에서 빠진다. 데이터가 들어오면 자동으로 색인 대상이 된다.
- `content/ilju/pages/<id>.md` 가 있으면 상세 페이지 본문으로 쓴다 (없으면 데이터로 만든 기본 본문).
- 형식 오류·중복·모르는 케미 id·40자 넘는 oneLiner 는 실행 결과에 "확인 필요"로 나온다.
- 같은 스크립트가 `public/index.html` 정적 사본도 다시 만든다.

배포 때 빠뜨리지 않으려면 `wrangler.toml` 에 아래를 넣으면 `wrangler dev/deploy` 때마다 자동 실행된다 (내 쓰기 범위 밖이라 넣지 않았음).

```toml
[build]
command = "node src/ilju/sync-data.mjs"
watch_dir = "content/ilju"
```

id 규칙: 로더는 `ganji`(甲子)로 일주를 찾으므로 `characters.json` 의 id 가 무엇이든 동작한다. 임시 캐릭터 id 는 천간+지지 로마자를 그대로 붙인 것(gapja, eulchuk, gapo …)이고, gabo·gabin·euryu 표기도 받아 준다.

## 4. 궁합 초대의 개인정보

- D1 테이블을 추가하지 않았다. 초대 링크는 `일주 번호 + 성별 + 별명(10자)` 에 HMAC 서명(SESSION_SECRET)을 붙인 토큰이다.
- 생년월일은 계산에만 쓰고 서버 저장·로그·응답·링크 어디에도 남기지 않는다. 브라우저 localStorage(`pinda_birth`)에만 기억하고 "입력 정보 지우기" 버튼으로 지운다.
- 초대 수·응답 수 같은 집계가 필요해지면 그때 D1 테이블을 추가하면 된다.

## 5. 그림·OG 교체 방법

- 캐릭터 그림 원본: `public/img/ilju/<id>.webp` (1024 정사각), 천간 얼굴 `public/img/stem/<stem>.webp`. 상세 페이지 첫 화면, 내 캐릭터 카드, 9:16 저장 이미지가 원본을 쓴다.
- 파생 파일(원본에서 만든 것, 없어도 사이트는 동작):
  - 작은 그림 `public/img/thumb/ilju/<id>.webp`(384px), `public/img/thumb/stem/<id>.webp`(192px). 목록 60장을 원본으로 부르면 8.5MB라서 만들었다(작은 그림은 합계 1.5MB, 화면에 보일 때만 불러옴).
  - OG 합성 카드 `public/og/ilju/<id>.jpg`(1200×630, 왼쪽 글자 + 오른쪽 그림). Worker 의 그림 엔진(@cf-wasm/og)은 webp 를 그리지 못해(빈 칸으로 나옴) 즉석 합성 대신 미리 만든 파일을 쓴다.
- 다시 만드는 때: 그림을 교체했거나 캐릭터 이름·별명이 바뀌었을 때. 방법은 `src/ilju/make-images.browser.js` 머리말 참고(로컬 Worker 페이지에서 실행 → data URL 을 파일로 저장). 브라우저 canvas 가 필요해 CI 에서는 못 만든다.
  다시 만들지 않으면: 작은 그림은 옛 그림이 남고, OG 카드는 옛 이름이 남는다. 급하면 해당 파일을 지우면 원본 그림·글자 카드로 자동 대체된다.
- 캐시 버전: 그림을 같은 이름으로 교체하면 `src/pages/layout.js` 의 `IMG_V`, OG 카드를 바꾸면 `src/pages/ilju.js` 의 `OG_VERSION` 을 올린다 (지금 둘 다 2).
  1차 배포 직후 자리표시 SVG 를 받은 브라우저가 1시간 동안 그것을 계속 보여 준 것이 "카드에 SVG 가 나온다"의 원인이었고, 주소에 `?v=2` 를 붙여 해결했다.

## 6. 로컬 확인

- `node --check` 전 파일 통과, 점검 스크립트 통과 (데이터 60개·표기 별칭, 2000-01-01=戊午, 음력 변환, 잘못된 날짜 거절, 합·충 판정, 토큰 왕복·변조 거절, 라우트 상태코드, JSON-LD 파싱, FAQ 화면=구조화 데이터, 금지어, 생년월일 미노출).
- `wrangler dev`(로컬 127.0.0.1:8799)에서 실제 Worker 로 확인: 홈·도감·상세·궁합 초대 전 흐름, 사이트맵 병합, 블로그 글 하단 블록, 그림 자리표시, OG PNG 생성, 기존 `/api/chat`·`/api/auth/me`·`/guide`·`/s/<id>` 정상.
- 모바일 폭(390px) 화면 확인: 가로 넘침 없음.
- 서버 렌더 페이지는 `cache-control: public, max-age=300` 이라 수정 직후 같은 주소를 다시 열면 5분간 옛 화면이 보일 수 있다 (확인할 때는 `?x=1` 같은 꼬리를 붙이면 됨).

## 7. 배포 전 남은 일

1. `characters.json`·`stems.json` 이 더 바뀌면 커밋 전에 `node src/ilju/sync-data.mjs` 를 한 번 더 실행 → `data.gen.js`, `public/index.html` 같이 커밋. (지금 결과물은 16시대 파일 기준)
2. 엔진 에이전트가 `calculateSajuReading` / `compareDayPillars` 의 이름·반환 형식을 바꾸면 `src/ilju/calc.js` 한 곳만 맞추면 된다 (기둥은 한자 두 글자를 정규식으로 뽑으므로 표기 변화에는 견딤).
3. (2차에서 해결) 캐릭터 그림 60장과 도감 본문 60편이 연결됨. 본문 md 를 더 고치면 1번처럼 동기화를 다시 실행해야 반영된다.
4. 배포 후: 서치콘솔·서치어드바이저에 사이트맵 다시 제출, `/ilju/<id>` 몇 개 색인 요청, OG 미리보기(카톡·페이스북 디버거) 확인.
5. PWA: `manifest.webmanifest` 의 start_url(`/?source=app`)은 이제 새 홈으로 열린다. 앱에서 채팅을 첫 화면으로 두려면 `/ask?source=app` 으로 바꿀지 결정 필요 (바꾸지 않았음).
6. 애드센스 로더는 홈·도감(색인 대상)에만 넣었다. 빼려면 `src/pages/layout.js` 의 `ADS = false`.
7. FAQPage 구조화 데이터는 화면의 FAQ 와 같은 내용으로 넣었다. 구글은 2026년 5월부터 FAQ 리치 결과를 보여주지 않으므로 검색 결과 모양이 달라지지는 않는다 (의미 표기 용도).

## 8. 알아 둘 점

- `worker.js` 의 `PUT /api/me/profile` 이 정의되지 않은 `CALENDARS` 를 참조해 로그인 회원의 프로필 저장이 500 이 나던 상태였다. 상수 한 줄을 추가해 바로잡았다 (기존 버그, 개편과 무관).
- 壬申 일주의 한글 표기가 "임신일주"라서 금지어 검사(임신)에 걸린다. 검사 스크립트에서는 일주 이름을 예외로 둬야 한다.
- 케미 카드는 점수를 쓰지 않는다 (찰떡·불꽃·밀고 당기는·티키타카·닮은꼴·든든한·성장 7가지 이름 + 근거 한 줄).
- 23시대 출생과 시간 모름은 카드에 안내 문구가 붙는다. 야자시 처리 자체는 `charts.js` 를 따른다.
