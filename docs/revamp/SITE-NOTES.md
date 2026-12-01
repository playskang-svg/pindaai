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


---

# 3차: AI 사주 선생님 + 유료 리포트 (2026-11-19, docs/revamp/TEACHERS.md 구조)

## 라우트

| 주소 | 내용 |
|---|---|
| `/` | 첫 화면이 선생님 고르기(카테고리 9개 + 선생님 카드), 아래에 무료 내 캐릭터 카드·도감·궁합 초대 |
| `/t` | 선생님 목록 |
| `/t/<id>` | 선생님 상세: 그림 → 소개 → 이런 분께 → 목차 → 샘플 1장 → 입력 → 무료 미리보기 → 잠긴 장 → 결제 → 환불·고지 → 다른 선생님. id: love reunion gunghap money career lifetime y2027 mind study. 천간 글자·호칭으로 들어오면 301 |
| `/t/today` | 햇살 도령(무료): 로그인 후 오늘의 운세 + 내 일주 캐릭터 → 유료 선생님 연결 |
| `/t/allinone` | 올인원 패키지(평생 + 2027 + 궁합) |
| `/report/<주문>?k=<서명>` | 주문 화면: 결제 확인 → "리포트 열람하기" → 리포트 목록·재열람 링크·한 사람 추가 |
| `/report/<주문>/<번호>?k=` | 웹 리포트 한 편 (인쇄용 CSS 로 PDF 저장) |
| `/report/add?parent=&pk=` | 가족·연인 한 사람 추가 |
| `/report`, `/report/preview` | `/t` 로 302 |
| `POST /api/report/preview` | 무료 미리보기(로그인·결제 없이, 저장 없음) |
| `POST /api/report/order` | 주문 생성 → 페이앱 결제창 주소 (테스트 모드면 바로 결제 완료) |
| `POST /api/report/open`, `GET /api/report/status` | 열람 시작(이때 리포트를 만들어 저장), 결제 확인 대기용 상태 |
| `POST /api/teacher/today` | 햇살 도령 무료(로그인 필요) |
| `POST /api/pay/feedback` | 기존 주소 그대로. 주문번호가 `R` 로 시작하면 리포트 주문으로 처리 |

## 상품 (worker.js 의 PLANS = 질문권 3종(hidden) + src/pages/teachers.js 의 REPORT_PLANS 11종)

- 선생님 9명: 39,800원 6종(연애·재회·궁합·재물·직업·평생), 29,800원 3종(2027·관계·진로). 올인원 69,800원, 가족·연인 추가 19,800원.
- 질문권은 `hidden: true` 로 신규 판매 화면에서 빠졌다. 보유분·차감·환불 처리 코드는 그대로다. `/api/auth/me` 의 `payEnabled` 는 질문권 판매 여부(지금 false), `reportPayEnabled` 가 리포트 판매 여부다.
- 장 구성은 `teachers.js` 의 `compose` (TEACHERS.md 표 그대로). 엔진(src/report)이 만든 평생·2027·궁합 리포트에서 해당 장만 골라 엮는다. 엔진 파일은 고치지 않았다.
- 2027 분야별 장은 주제에 맞는 한 분야만 넣는다(연애·재회 → 관계, 재물 → 돈, 직업 → 일).

## 판매 스위치와 테스트 모드

- 선생님 페이지와 무료 미리보기는 늘 열려 있다. **결제는 `PAYMENT_ENABLED = "true"` 일 때만** 된다(지금 false → 결제 칸에 "준비 중" 안내, 주문 API 403).
- 테스트 모드: `/admin` 에 로그인한 브라우저이거나, 주소에 `?test=<REPORT_TEST_KEY>` 를 붙이면 결제 없이 전 흐름(주문 → 열람 → 재열람 → 한 사람 추가)을 볼 수 있다.
  `REPORT_TEST_KEY` 는 8자 이상 비밀값으로 넣는다: `npx wrangler secret put REPORT_TEST_KEY`. 넣지 않으면 관리자 로그인으로만 테스트된다.
  테스트 주문은 `test = 1` 로 저장되고 30일 뒤 입력 정보가 지워진다. `/report/<주문>/<번호>?k=…&refresh=1` 로 새 블록을 반영해 다시 만들 수 있다(테스트 주문만).

## 데이터 연결

- `node src/ilju/sync-data.mjs` 가 `content/blocks/*.json` 을 `src/pages/report-blocks.gen.js` 로 묶는다(Worker 에는 fs 가 없음). **블록이 바뀌면 커밋 전에 다시 실행해야 한다.**
- `features.js` 의 `import … with { type: 'json' }` 는 wrangler 번들에서 동작한다(로컬 Worker 로 확인).
- 선생님 말투 `content/blocks/teachers.json`: 아직 없어 대체 문구(report-lib.js 의 FALLBACK)를 쓴다. 받아 주는 모양은 report-lib.js 주석 참고:
  `{ "teachers": [ { "id": "love" 또는 "stem": "을", "open": "…", "between": { "ch03": "…", "default": ["…"] }, "close": "…" } ] }`, 천간·id 를 키로 한 객체, 또는 블록 모양 `teacher.<id|천간>.open|close|between.ch03`. 빈칸: `{{name}} {{charName}} {{ilju}} {{teacher}} {{product}}`.
- 일간 말투로 쓴 대목(1장·15장·한마디)은 리포트에서 "당신 안의 「캐릭터」가 하는 말" 상자로 들어간다.

## D1

- `report_orders`(주문, 생년월일 등은 `people` 한 칸에만), `report_cache`(처음 열람할 때 만든 리포트). `schema.sql` 끝과 `migrations/20261119_report_orders.sql` 에 같은 내용(모두 IF NOT EXISTS).
- 보관: 결제한 주문은 365일, 결제하지 않은 주문은 7일, 테스트 주문은 30일 뒤 `people` 과 저장된 리포트를 지운다(주문이 새로 만들어질 때 정리). 주문·결제 기록(상품, 금액, 일시)은 남는다. 휴대폰 번호는 받지도 저장하지도 않는다.
- 무료 미리보기·캐릭터 카드·오늘의 운세는 저장하지 않는다.

## 환불·고지·판매자 정보

- 결제 칸: 필수 동의 2개(디지털 콘텐츠 청약철회 제한 확인, 약관·개인정보). 환불 안내와 판매자 정보는 선생님 페이지·결제 칸·주문 화면에 들어간다.
- "리포트 열람하기"를 누르는 순간을 제공 개시로 기록(`opened_at`). 그 전에는 전액 환불.
- 이용약관은 `tools/build-blog.mjs` 가 배포 때마다 다시 만들기 때문에 생성기와 `public/terms.html` 을 함께 고쳤다(제2·4·5·6조, 제13조 사업자 정보). 개인정보처리방침은 `public/privacy.html`.
- 판매자 정보는 `wrangler.toml [vars]` 의 `BIZ_*`. 값이 비면 코드의 기본값(같은 내용)을 쓴다. 통신판매업 신고번호는 `BIZ_MAIL_ORDER_NO` 에 값이 있을 때만 표시한다(비어 있으면 항목 자체가 안 나옴).

## 아직 안 한 것

- 서버 PDF(Browser Rendering): 새 바인딩과 `@cloudflare/puppeteer` 설치가 필요해 넣지 않았다. 지금은 인쇄용 CSS + "PDF로 저장" 버튼.
- 관리자 화면(/admin)의 결제 현황에는 리포트 주문이 아직 안 나온다(`report_orders` 는 별도 테이블).
- 결제 후 재열람 링크를 문자·카톡으로 보내는 기능은 없다(주문 화면에 링크 표시 + 복사, 브라우저에도 기억).


---

# 3차 수정: 페이앱 JS 결제창, 휴대폰 번호 미수집, 환불 문구, 1장 전체 무료 (2026-11-19 밤)

위 3차 설명 가운데 아래 내용이 바뀌었다. (판매 스위치 `PAYMENT_ENABLED` 는 배포 때 "true" 로 켜졌다.)

## 결제: 페이앱 JS 방식

- 우리 화면에서 휴대폰 번호를 받지 않는다. 페이앱 REST `payrequest` 는 `recvphone` 이 필수라서, 리포트 결제는 **페이앱 JS API**(`https://lite.payapp.kr/public/api/v2/payapp-lite.js`)로 바꿨다. 구매자가 페이앱 결제창에서 번호를 직접 넣는다.
- 순서: `POST /api/report/order` 가 주문을 만들고(가격은 서버 값) 결제창에 넘길 값 `pay` 를 내려준다 → 브라우저가 `PayApp.setDefault(userid, shopname)` + `PayApp.setParam(...)` + `PayApp.payrequest()` → 원래 창은 주문 화면(`/report/<주문>?k=`)으로 가서 결제 확인을 기다린다.
- 넘기는 값(`report-routes.js` 의 `payParams`): `userid, shopname=핀다AI, goodname, price, recvphone=''(빈 값), feedbackurl, returnurl, var1=주문번호, var2=재열람 서명, smsuse=n, redirectpay=1, skip_cstpage=y, checkretry=y`. 연동 KEY/VALUE 는 브라우저로 내려가지 않는다.
- 팝업 차단 대비: 결제 버튼을 누른 그 순간에 `PayAppWindow` 라는 빈 창을 먼저 열고, 주문이 만들어지면 그 창에 결제창을 띄운다. 창이 안 떴으면 주문 화면의 "결제창 열기" 버튼(페이앱 스크립트를 미리 불러 둠)으로 다시 연다.
- 통보(`/api/pay/feedback`) 검증은 그대로(userid, 연동 KEY/VALUE, hash, 금액)이고 JS 주문은 `var2` 서명도 대조한다. 금액이나 서명이 다르면 FAIL 로 답한다. JS 방식은 첫 통보(`pay_state=1`)에 SUCCESS 를 못 받으면 결제가 진행되지 않는다.
- JS 방식은 결제창을 열 때마다 페이앱 결제번호(`mul_no`)가 새로 생긴다. 결제 전 요청의 취소·만료는 주문을 닫지 않는다. 결제된 주문에 새 결제요청이 오면 FAIL(중복 결제 방지), 다른 결제번호의 결제 완료가 오면 `data.extraPaid` 에 적고 로그를 남긴다(환불 확인용).
- 통보에 들어 있는 `recvphone` 은 저장하지 않는다. 배포 직후 REST 방식으로 만들어진 주문에는 `data.phone` 이 남아 있을 수 있다. 지우려면:
  `npx wrangler d1 execute pindaai --remote --yes --command "UPDATE report_orders SET data = json_remove(data, '$.phone') WHERE json_extract(data, '$.phone') IS NOT NULL"`
- REST 방식으로 만들어진 기존 주문(`data.payurl` 있음, `data.js` 없음)은 예전 처리 그대로 동작한다. 질문권 결제 코드(`payappRequest`)도 그대로다.

## 무료 미리보기

- 1장은 전체를 무료로 보여 준다(결제 전 시험 사용). 잠긴 장 목록은 2장부터이고 분량도 2장부터의 합계다. `report-lib.js` 의 `previewOf`.

## 환불 안내·판매자 정보

- 환불 안내 목록은 세 줄이다: 디지털 콘텐츠와 무료 미리보기 범위 / 열람 전 전액 환불 / "열람 후에는 전자상거래법 제17조 제2항에 따라 청약철회가 제한됩니다. 다만 같은 법 제17조 제3항에 해당하는 경우는 예외입니다." 계산 오류 환불 약속과 카카오톡 문의 줄은 뺐다. 문의 연락처는 판매자 정보(하단·결제 칸)에만 있다.
- 이용약관 제6조 리포트 항목도 같은 기준으로 맞췄다(`tools/build-blog.mjs` 와 `public/terms.html` 을 함께 수정).
- 통신판매업 신고번호는 `BIZ_MAIL_ORDER_NO` 에 값이 있을 때만 "통신판매업 신고번호: …" 로 나온다. 비어 있으면 항목 자체가 없다("신고 준비 중" 문구 삭제).
- 개인정보처리방침: 리포트 구매 항목과 보관 기록에서 휴대폰 번호를 뺐고, 번호는 페이앱 결제창에서 직접 입력한다는 안내를 넣었다. 질문권(판매 중단, 기존 구매분) 항목에는 그때 받은 번호가 남아 있어 표시를 유지했다.

## 로컬 확인 방법

- `wrangler dev --var PAYAPP_USER_ID:localshop --var PAYAPP_LINK_KEY:… --var PAYAPP_LINK_VAL:… --var REPORT_TEST_KEY:… --var SESSION_SECRET:…` 로 띄우면 결제 칸이 JS 방식(`data-mode="js"`)으로 나온다. 키가 없으면 개발용 가짜 결제창(`mockpay`)이다.
- 실제 페이앱 결제창의 화면 동작(번호 입력 → 결제 → 돌아오기)은 운영 키로만 볼 수 있다.


---

# 5차: 결제자 자유 질문 + 토정비결(토정대사) (2026-11-19 밤)

## 선생님께 더 물어보기 (결제자 자유 질문)

- 대상: 결제를 마치고 "리포트 열람하기"를 누른 주문. 리포트 화면 하단에 질문 칸이 나온다. 주문 1건당 3개, 올인원 5개(`report-ask.js` 의 `askQuota`). 올인원은 리포트마다 선생님이 달라도 횟수는 주문 전체로 센다.
- `POST /api/report/ask` `{ id, k, no(리포트 번호), q }`. 질문은 300자까지. 답은 600자 내외.
- 답변은 Claude API. 지금 `/api/chat` 은 Claude 를 부르지 않아서(2026-11-14 무료 풀이 전환), 그때 빠진 `chat()` 의 요청 모양(헤더·`output_config.effort`·`fallbacks`)을 `report-ask.js` 의 `callClaude` 로 가져왔다.
- 모델: `CLAUDE_REPORT_MODEL`(wrangler.toml [vars], 기본 `claude-sonnet-5-5`). 그 모델을 쓸 수 없다는 응답(404 등)이면 기존 `CLAUDE_MODEL` 로 한 번 더 부른다. 키는 기존 `ANTHROPIC_API_KEY`. 선택 변수: `CLAUDE_REPORT_EFFORT`(low·medium·high, 기본 low), `CLAUDE_REPORT_MAX_TOKENS`(기본 4000).
- 시스템 프롬프트(약 3,400자): 선생님 말투(`content/ilju/stems.json` 의 voice + 리포트를 열며 한 말) + 엔진 계산값(8글자·십신군·강약 점수·용신·조후·대운·2027 세운·월운) + 리포트 장 제목과 요지 + 안전 규칙 8개. 생년월일 원문은 넣지 않는다.
- 이전 문답은 같은 리포트의 최근 3쌍까지 이어 보낸다. 질문은 `<질문>` 태그 안에만 넣고 질문 속 꺾쇠는 바꿔서 주입을 막는다.
- 기록: D1 `report_qa`(주문·번호·상태·질문·답·모델·입력/출력 토큰). 답변 성공(`ok`)만 횟수에 넣는다. 실패·거절은 횟수에 넣지 않고 질문 글을 지우되 쓴 토큰은 남긴다. 주문 보관 기간이 지나면 질문·답 글만 지운다.
- `/admin` 에 "리포트 추가 질문 · Claude 사용량"(오늘·이번 달·누적 호출 수와 입력/출력 토큰, 모델별, 최근 30건). 질문 글은 관리자 화면에 내보내지 않는다.
- 표가 아직 없으면(마이그레이션 전) 질문 칸만 숨기고 리포트는 그대로 나온다.
- 개인정보처리방침에 Anthropic(미국) 위탁·국외 이전과 질문·답변 보관을 넣었고, 약관 제6조에 추가 질문 조항을 넣었다.

## 토정비결 (토정대사)

- 계산은 `src/tojeong/calc.js`(다른 에이전트 것, 호출만 함). 사이트 쪽은 `src/pages/tojeong-lib.js`(자료·조립)와 `src/pages/tojeong.js`(화면).
- 괘 글 `content/tojeong/gwae/<코드>.json` 과 띠별 글 `content/tojeong/tti/<띠>.md`(파일 이름은 rat·ox… 또는 쥐·쥐띠)는 `node src/ilju/sync-data.mjs` 가 `src/pages/tojeong.gen.js` 로 묶는다. **글이 바뀌면 커밋 전에 다시 실행하고 `tojeong.gen.js` 도 함께 커밋한다.**
- 주소:
  - `/tojeong` 2027 무료 보기(괘 이름·요약·괘 구성·총운 앞부분 약 40%), `/t/tojeong` 선생님 페이지
  - `/tojeong/2026·2027·2028` 년도별(그 해 간지·월건표·출생 해별 상괘 표 + 그 해 무료 보기). 2026·2028 은 무료 보기만 있다.
  - `/tojeong/2027/<띠>` 12개(rat ox tiger rabbit dragon snake horse sheep monkey rooster dog pig). 출생 해별 상괘와 받을 수 있는 괘를 계산해 본문을 만든다. 띠별 글이 있으면 함께 보여 준다.
  - `/tojeong/gwae/<코드>` 144괘 상세. 글이 있는 괘만 색인·사이트맵에 넣고, 없는 괘는 대체 문구 + noindex.
- 상품: `tojeong` 19,800원(`teachers.js` 의 `TOJEONG`, PLANS 에 포함). 총운 전체 + 음력 12개월 + 좋은 일/조심할 일 + 토정대사의 편지 + 자유 질문 3개. 주문·결제·열람·재열람·한 사람 추가는 리포트 공통 흐름 그대로다.
- **괘 글이 아직 없는 괘는 무료 보기(대체 문구)만 되고 결제 칸이 나오지 않는다**(주문 API 는 `not_ready`). 글이 채워지고 sync 를 돌리면 자동으로 팔린다.
- 토정대사의 추가 질문은 사주 계산값 대신 괘와 풀이(총운·12개월·좋은 일/조심할 일)를 근거로 답한다.
- 그림은 경로만 참조한다: `/img/teacher/tojeong.webp`, `tojeong-hero.webp`, `/img/thumb/teacher/tojeong.webp`, `/og/tojeong.jpg`. 파일을 바꾸면 `layout.js` 의 `IMG_V` 를 올려야 캐시가 갱신된다.


---

# 6차: 프리미엄 연출 연결 · 선생님 영상 자리 · 640 그림 (2026-11-20)

## 연출 연결 (docs/revamp/PREMIUM-FX.md)

- `report-view.js` 의 `head` 에 `/css/report-premium.css?v=1` 과 `window.PINDA_FX` 설정을, `pageOf()` 의 scripts 에 `/js/report-fx.js?v=1` 을 넣었다. `pageOf` 를 거치는 화면 전부(선생님 페이지와 무료 미리보기, 올인원, 한 사람 추가, 주문 화면, 리포트, 토정비결 화면들)와 오늘의 운세(`/t/today`)에 붙는다. 홈·도감·궁합에는 넣지 않았다.
- 그림 소재는 켰다: `FX_ASSETS`(report-view.js) 에 `public/img/fx` 의 21종 이름을 적어 그 그림만 찾게 했다(없는 파일 요청 0건). **소재를 더하거나 이름을 바꾸면 `FX_ASSETS` 를 고치고, 같은 이름으로 그림만 바꾸면 `FX_ASSETS_V` 를 올린다.** CSS·JS 를 고치면 `FX`, `FX_CSS` 의 `?v=` 를 올린다.
- 기존 마크업(`table.pt`, `.viz .hb`, `.chap > h2`, `.tsay`, `nav.tabs`, `ol.toc.lock`, `form[data-report-order]`, `[data-report-open]`, `.dt`, `.cal`)은 그대로 두었다. `<html class="rfx">` 를 서버에서 미리 붙이는 선택 사항은 쓰지 않았다(스크립트가 붙임).
- 토정비결 괘 상자는 규격대로 바꿨다(`tojeong.js` 의 `tjBox`): `section.tj[data-fx-tojeong]` > `.tj-eyebrow`, `h2`, `.tj-pae-row` > `.tj-pae[data-n]` 3개, `.tj-code`, `.tj-name`, `.tj-sum`, `.tj-after`(괘 구성 설명·세는 나이). 무료 결과·년도별 결과·유료 리포트가 같은 상자를 쓴다. 유료 리포트는 `article.report` + `.chap#c1~c4` 라 여정 지도가 붙고 칭호는 `data-fx-title="2027 토정비결 완독"`.
- 연출 스크립트가 꺼져 있어도 괘 패가 보이게 `html:not(.rfx)` 용 기본 모양을 `tojeong.js` 의 CSS 에 두었다.

## 선생님 영상 자리

- 파일: `public/video/teacher/<id>.mp4`. 짝: gap 장승 도령(/t/study) · eul 꽃 아씨(/t/love) · byeong 햇살 도령(/t/today) · jeong 등불 아씨(/t/reunion) · mu 산 할배(/t/lifetime) · gi 텃밭 할매(/t/money) · gyeong 작두 도령(/t/career) · sin 은장도 아씨(/t/gunghap) · im 뱃사공 도사(/t/y2027) · gye 샘물 보살(/t/mind) · tojeong 토정대사(/tojeong). (`teachers.js` 의 `teacherVideo`)
- 파일이 있으면 그 자리가 `<video muted loop playsinline autoplay poster=그림>` + "소리 켜기" 버튼으로 바뀌고, 없으면 지금처럼 그림이다. **파일만 올리면 되고 코드·sync 는 필요 없다**(`report-routes.js` 의 `hasVideo` 가 정적 파일에 물어보고 10분 기억).
- 자리: `/t/<id>` 첫 화면(선생님 그림 자리), `/t/today`, `/tojeong`·`/t/tojeong` 첫 화면, 리포트 시작 장면(표지 다음·선생님 첫 말 앞, 영상이 있을 때만 생김), 토정비결 리포트 표지.
- 소리: 처음에는 늘 소리 없이 돈다(브라우저 정책). 버튼을 누르면 영상 소리가 켜지고 꺼져 있던 연출 효과음도 켠다. 오른쪽 위 스피커 버튼으로 효과음을 끄면 영상 소리도 꺼진다. 기기의 "동작 줄이기"가 켜져 있으면 자동 재생하지 않는다. 영상을 못 불러오면 그림으로 바뀐다. (`pinda-report.js`)
- 영상은 정사각 칸(토정대사 첫 화면은 3:2)에 `object-fit: cover` 로 들어가므로 16:9 영상은 좌우가 잘린다.

## 640 그림

- `node tools/make-ilju-640.mjs` 가 `public/img/ilju/*.webp`(1024², 평균 390KB)에서 `public/img/ilju-640/<id>.webp`(640², q82, 평균 96KB)를 만든다. **캐릭터 그림을 바꾸면 다시 실행한다**(원본이 더 새것인 파일만 다시 만듦).
- `layout.js` 의 `artImg(c)` 가 `src=640` + `srcset="640 640w, 원본 1024w"` + `sizes` 를 낸다. 쓰는 곳: 도감 상세(preload 도 `imagesrcset`), 리포트 표지, 내 캐릭터 카드, 궁합 초대 그림. `sizes` 를 실제 폭보다 작게 적어(54vw) 3배율 휴대폰도 640 을 받는다.
- `/img/ilju-640/<id>.webp` 는 파일이 없으면 원본으로 대신 응답한다(`routes.js`).


## 8차: 포스터형 상세 · 결제 판 · 분석 중 · 책장 결과 · 인물 24명 (VIDEO2-FLOW 기준)

### 화면 흐름
1. `/t/<id>`, `/tojeong` : `src/pages/poster.js` 의 `renderPosterPage`. 남색 포스터(위 띠 문구 → 큰 제목 → 원형 사진 → 월계수 배지 2개) → 입력(이름, 성별 토글, 양력/음력/윤달, 시진 선택 + 모름) → 궁금증 → 목차 → 받는 것 → FAQ → 환불·판매자 고지. 하단 고정 바(상품명·가격·CTA).
2. 입력 뒤 같은 화면 아래에 결과 조각(`posterPreview`, `POST /api/report/preview` 에 `poster:1`): 요약 카드 → 사주표(시·일·월·년, 오행 색) → 오행 원 5개 → 1장 전체(종이 카드) → 잠긴 장 목록 → 결제 판.
3. 결제 판(`checkoutSheet`): 단품 1 + 묶음 최대 2(BEST 1개). 묶음은 "따로 사면 합계"와 절약액을 같이 보여 준다. 금액 내역, 휴대폰 번호(필수), 동의 2개, 환불·판매자 고지.
4. 결제 뒤 "리포트 열람하기" → "사주팔자 분석 중" 화면(4단계, 최소 4초, 열람 요청이 끝나야 넘어감) → 책장 결과.
5. 결과(`renderReport`, `renderTojeongReport`): 표지 + 장마다 한 쪽 + 맺음. 좌우 넘김(스와이프·◀▶·방향키), 목차 이동, 전체 보기 전환. 읽던 쪽은 브라우저에 기억. 인쇄·PDF 는 전체가 나온다.

### 지켜야 할 것
- 가짜 정가·카운트다운·감수 문구 금지. 묶음 할인은 `teachers.js` 의 `PACKS` 가 "단품 합계 = 실제 단품 가격의 합"이고 "묶음가 < 합계"일 때만 판다(자료의 합계가 실제와 다르면 그 묶음은 빠진다).
- 목차와 장 수는 실제 리포트에서 가져온다(`report-lib.js` 의 `tocTitles`). 인물 자료(personas.json)의 목차는 만들 수 없는 상품에만 쓴다.
- 사이트 화면에는 선생님 영상을 쓰지 않는다(`report-view.js` 의 `SITE_VIDEO = false`, `report-routes.js` 의 `hasVideo` 는 항상 false). 파일(public/video/teacher)은 SNS용으로 그대로 둔다.

### 인물·상품
- `content/personas/personas.json`, `voice-blocks.json` → `node src/ilju/sync-data.mjs` → `src/pages/personas.gen.js`. 기존 9명 + 토정대사는 주소·상품 id 를 그대로 쓰고(인물 id eul = 상품 love 식으로 연결), 신규 13명은 `/t/<인물 id>`.
- 자녀 상품(dodam·haesol·onsaemi)과 토정 쉬운 말판(hanyang)은 준비 중으로 보이고 주문은 not_ready. `content/blocks/kid.json` 이 생기면 다시 sync 해서 연다.
- `/t` 는 카테고리 9개에 인물 카드 24장.

### 사진·배경 파일 이름
| 쓰임 | 파일 | 없을 때 |
|---|---|---|
| 기존 11명 사진 | public/img/teacher-photo/<천간 id 또는 tojeong>.webp | 기존 선생님 그림 |
| 신규 13명 사진 | public/img/persona-photo/<인물 id>.webp | "사진 준비 중" 자리표시 |
| 포스터 배경 | public/img/poster-bg/<id>.webp | CSS 그라데이션 |
| 일주 실사 | public/img/ilju-photo/<id>.webp, ilju-photo-640/<id>.webp | 기존 민화 그림 |
화면은 `/img/p/<id>.webp`, `/img/p-bg/<id>.webp`, `/img/ilju/<id>.webp` 주소만 쓰고 `routes.js` 가 있는 파일을 골라 준다. 사진을 올리면 코드 수정 없이 바뀐다(대신 보여 주던 그림은 10분 캐시).
일주 실사가 다 올라오면 `node tools/make-ilju-og.mjs --force` 로 OG 카드를 다시 만들고 `ilju.js` 의 OG_VERSION 을 올린다.

### 휴대폰 번호
- 결제 판에서 받는다(필수, 테스트 주문 제외). 주문의 `data.phone` 에 숫자만 저장하고 페이앱 `recvphone` 으로 넘긴다(`smsuse=n`). 보관 기간이 지나면 생년월일과 함께 지운다. 개인정보처리방침·결제 동의 문구에 반영.

### 자유 질문 횟수(결제 금액 기준)
19,900원 이하 2 · 29,800원 3 · 39,800원 5 · 49,000~59,900원 7 · 묶음(69,800~99,800)과 올인원 10 · 가족/커플 추가 2 · 토정비결 2. 주문할 때 `data.ask` 에 저장한다. 그 값이 없는 옛 주문은 예전 횟수(3개·올인원 5개)보다 줄지 않는다.
- 운영 키 점검: /admin 의 "Claude 1문항 점검" 버튼(`POST /api/admin/ask-test`). 실제로 한 번 호출해 모델·토큰 수를 보여 주고 호출 기록만 남긴다.

### 어두운 바탕
- `public/css/dark.css` 를 모든 화면이 읽는다(`layout.js` 의 `page()` 가 `<html class="dk">`). 종이 카드(.paper, 리포트 본문) 안은 밝은 색 변수로 되돌린다. 연출(report-fx.js, report-premium.css)은 건드리지 않고 dark.css 에서 위치·크기만 맞춘다.


## 9차: 결제 전환(CRO) 기능 + 자녀 3종 판매 (docs/revamp/CRO.md 13원리)

### 카피가 화면으로 들어오는 길
- `content/personas/cro.json`(인물 24명) · `cro-common.json`(공통) → `node src/ilju/sync-data.mjs` → `src/pages/cro.gen.js` → `src/pages/cro.js` 가 읽는다. 파일이 없으면 빈 값이고 화면은 기본 문구(사실만 적은 것)로 나온다.
- 카피의 규칙 이름(when: dohwa · wealthOver · palaceChung · seunUnfit · age30plus · hasChild …)은 `cro.js` 의 `RULES` 에 코드로 있다. 카피 파일의 `expr` 글자는 설명이고 실행하지 않는다. 새 규칙 이름을 카피에 쓰면 `RULES` 에도 넣어야 한다(없는 이름은 거짓으로 본다).
- 빈칸(`{{name}}` · `{{age}}` · `{{wealthPct}}` · `{{dohwaPos}}` · `{{seunFitLevel}}` · `{{nextDaeunYear}}` …)은 `varsOf` 가 그 사람의 실제 계산값으로 채운다. 못 채운 빈칸이 하나라도 있으면 그 문구는 통째로 쓰지 않는다.
- 배너가 보낼 인물 가운데 글로 적힌 규칙(to.rule: "30세 미만 eul, 이상 dongbaek" 등)은 `cro.js` 의 `BAIT_TO` 에 코드로 옮겨 두었다.

### 카피를 쓰지 않는 경우(사실과 어긋날 때 자동으로 기본 문구)
| 카피 | 쓰는 조건 |
|---|---|
| 목차 제목·예고(tocTeasers) | `map` 이 실제 리포트의 장과 같을 때 그 장에 붙인다. 리포트에 없는 장은 화면에 나오지 않는다 |
| 질문 카드의 "○장에서 풀어 드려요" | 카피의 장 번호 → map → 실제 리포트에서의 순서로 바꿔 적는다. 리포트에 없으면 번호를 붙이지 않는다 |
| 미리보기 끝 예고(cliffhanger) | 실제 2장이 카피의 `secondChapter` 와 같을 때만 |
| 결제 버튼(cta.pay) | 적힌 가격과 "N장"이 실제 값과 같을 때만. 아니면 공통 문구(payment.buttons.single) |
| "계산값으로 골랐다"(reportEnd.recommendTitle·Lead) | 추천 가운데 그 사람 계산값 규칙이 실제로 맞은 것이 있을 때만 |
- 리포트의 장 제목도 카피의 제목을 쓴다(`report-lib.js` 의 `croTitles`). 상세 화면 목차 = 미리보기의 잠긴 장 = 리포트 제목.

### 화면 기능
1. **상세**(`poster.js`): 띠·큰 제목·부제(hero), 사진 아래 스토리(story, "AI 가상 인물·연출" 표기), "이런 게 궁금하지 않으세요?" 질문 카드, 실제 장 기준 목차 + 예고 + 예시 분량, 시즌 문구(입춘 전), 구매 수(30건 이상). 첫 버튼은 늘 "무료로 … 보기".
2. **미리보기 끝 예고**: 1장 전체 뒤에 실제 2장 첫 두 문장(`previewOf().peek`) + 흐린 줄(글자 없는 막대, 본문은 내려보내지 않음) + 예고 문구 + "이어서 보기"(결제 판 열기).
3. **결제 판**: 신뢰 블록(payment.trust), 단품/묶음에 따라 바뀌는 버튼 문구, 안심 문구.
4. **결제 뒤 추가 구매**(주문 화면 `#more`, `POST /api/report/order` 에 `from`·`fk`): 추천 2명(upsellAfter) + 실제 묶음으로 올려 사기. 값은 서버가 계산한다(`upgradeQuote`): 단품은 제값, 묶음은 "묶음가 − 이미 낸 돈"이고 따로 사는 값보다 쌀 때만. 사람·휴대폰 번호는 원래 주문 것을 쓰고, 궁합을 더할 때만 상대 정보를 받는다. 추가 주문은 `data.add`(새로 받는 리포트), `parent_id`(원래 주문)로 남는다. 마감 시간·한정 수량 문구 없음.
5. **리포트 끝**: 닫는 한 줄, 추천 2명, 가족·연인 추가(상품별 문구), 자녀 리포트 권유.
6. **무료 미끼**(/t/today, 로그인 필수): 결과 사이 세 자리에 규칙이 맞는 배너만(근거 줄 표시). 입춘 전에는 2027 배너 먼저, 같은 묶음·인물은 한 번, 모자라면 기본 배너. 자녀 배너는 입력에서 "자녀가 있어요"를 고른 경우만.
7. **홈·목록**: 히어로 카피, 신년 배너(입춘 전/입춘 뒤~4월 말 두 문구를 보는 날짜로 바꿔 보임, "입춘까지 N일"은 실제 날짜 계산), 카테고리 소개, 인물 카드 한 줄(카피의 hero.title).
8. **실제 구매 수**: `report_orders` 의 결제 완료(테스트 제외) 건수를 인물별로 세어(묶음·추가 구매는 든 리포트마다) 10분 기억. 30건 이상인 인물에만 "○○ 리포트를 본 분 N명 (결제 완료 기준)". D1 변경 없음.

### 자녀 3종(도담 마님·해솔 훈장·온새미 선생)
- `report-lib.js` 의 `buildKidReport`. 아이 사주로 계산하고 부모가 읽는다. ch1·ch3·ch4·ch5 는 평생 리포트의 장을 쓰되 `kid.<원본 키>` 대체 블록이 있으면 그것으로 바꾼다. 나머지 장은 아이 계산값으로 고른다: 일간(open·study·careerstyle·y27·letter) · 주도 십신(temper·talk) · 그 십신군(talkavoid) · 가장 넘치는/옅은 오행(energy) · 월지(season) · 격(career) · 지금 대운 천간 십신(daeun) · 2027 부합(y27fit) · 용신 오행(tip) · 부모 일간 오행 × 아이 일간 오행(pair).
- 입력: 아이 이름(필수)·생년월일·성별·시간 + 부모 이름·생년월일(선택). 부모 생년월일이 없으면 결 맞추기 장, 성별이 없거나 대운 전이면 대운 장을 뺀다. 시간 모름·만 3세 이하·성별 없음 안내문은 첫 장에 붙는다.
- 화면 표기: "아이 안의 「캐릭터」", 편지는 "아이 캐릭터 「…」의 말투로 쓴 편지". 아이 정보는 브라우저에 "내 정보"로 기억하지 않는다.
- 가족 추가(19,800원)는 자녀 상품(다른 아이, 부모 정보는 원래 주문 것)과 토정비결에도 된다.

### 카피 담당 지적 반영
- 목차·장 번호는 실제 리포트 기준(위 표).
- 양지 도령 6장(ch12)은 4장(y27.2)과 같은 글이라 2027 리포트 3장(원국과 정미년의 합·충)으로 바꿨다(`report-lib.js` 의 `CHAPTER_REMAP`). 인물 자료가 고쳐지면 이 줄은 지운다. 같은 블록이 두 장에 겹치면 뒤 장에서 빼는 안전장치도 넣었다.
- 작두 도령(직업)·장승 도령(진로)에 14장(행운 처방)을 더해 인물 자료의 product.chapters 와 같게 했다(8장·6장).
- 한양 서생: 값은 19,800원으로 맞췄다(`teachers.js` 의 `PRICE_FIX`). **판매는 열지 않았다.** 144괘 글이 토정대사 말투(하게체)라 그대로 쓰면 상세 화면의 "옛말 없이 쉬운 말" 약속과 어긋난다. 쉬운 말 글이 준비되면 `NOT_READY` 에서 빼고 tj.* 장 조립을 붙인다.

### 도감 OG
- `node tools/make-ilju-og.mjs --force` 로 실사 60장으로 다시 만들었고 `ilju.js` 의 OG_VERSION 을 3으로 올렸다.


## 10차: 결제 알림 메일 + 한양 서생 제거

### 결제 알림 메일 (`src/pages/notify.js`)
- 언제: 페이앱 결제 통보로 주문 상태가 **바뀐 순간에만** 한 통. 결제 완료(`결제`), 결제 뒤 추가 구매·가족 추가(`추가 구매`), 결제된 주문의 취소(`환불`), 부분 취소. 같은 통보가 여러 번 와도 다시 보내지 않는다. 결제 전 요청·취소, 테스트 주문은 보내지 않는다.
- 제목: `[핀다AI] 결제 39,800원 · 꽃 아씨 연애운` (묶음은 든 리포트를 모두 적는다).
- 본문: 시각(KST) · 상품 · 금액 · 주문번호 · 결제수단(페이앱 pay_type 이름) · 손님 이름 첫 글자 · 오늘 누적 건수/금액(한국 시각 오늘, 결제 완료, 테스트 제외, 리포트 주문 기준) · 관리자 화면 주소. **휴대폰 번호·생년월일·재열람 링크는 넣지 않는다.**
- 결제 처리와 분리: `worker.js` 의 결제 통보 처리에서 `ctx.waitUntil` 로 응답 뒤에 보낸다. `notify.js` 의 함수는 예외를 밖으로 던지지 않는다. 메일이 실패해도 페이앱에는 SUCCESS 로 답하고 주문 상태는 그대로 바뀐다.
- 기록: D1 `notify_log`(시각·구분·주문번호·제목·성공 여부·실패 원인). 표가 없으면 콘솔 로그(`[notify] …`)만 남는다. 개인정보는 넣지 않는다.
- 관리자 화면: "알림 메일 시험 보내기" 버튼(`POST /api/admin/notify-test`, 관리자 로그인 필요). 실제로 한 통 보내고 결과·실패 원인 안내·최근 발송 기록을 보여 준다.

### 보내는 길: Cloudflare Email Routing 의 send_email 바인딩
- `wrangler.toml`: `[[send_email]] name = "NOTIFY_MAIL"`(받는 주소를 바인딩에 고정하지 않음), `NOTIFY_FROM = "noreply@pinda.kr"`, `NOTIFY_TO = "cosmos0302@kakao.com"`.
- 2026-11-20 에 한 설정(Cloudflare API, wrangler 로그인 토큰): pinda.kr 에 Email Routing 켬(MX 3개 route1~3.mx.cloudflare.net + SPF TXT 가 자동으로 추가됨. 그 전에는 MX·SPF 기록이 없었다), 목적지 주소 cosmos0302@kakao.com 추가(확인 메일 발송, 확인 대기).
- **받는 사람이 확인 메일의 링크를 눌러야** 메일이 간다. 누르기 전에는 발송이 실패하고(`E_RECIPIENT_NOT_ALLOWED` 등) 기록에 남는다. 결제 처리에는 영향이 없다.
- 받는 주소를 바꾸려면: Cloudflare 대시보드 → pinda.kr → Email → Email Routing → Destination addresses 에 새 주소를 추가·확인한 뒤 `NOTIFY_TO` 를 바꾸고 배포.
- 실패 원인 안내(관리자 버튼에 표시): 받는 주소 미확인 / 보내는 도메인 설정 필요 / 바인딩 없음 / 주소 비어 있음.
- 이 길이 막힐 때의 대안(제안만, 구현하지 않음): Resend(무료 월 3,000통·하루 100통, 도메인 DNS 인증과 API 키 필요), Brevo(무료 하루 300통). MailChannels 는 2024-08 에 Workers 무료 발송을 끝냈다. 어느 쪽이든 `notify.js` 의 `viaBinding` 자리에 HTTP 호출을 넣고 API 키를 secret 으로 둔다.

### 배포할 때
1. D1(원격): `npx wrangler d1 execute pindaai --remote --file migrations/20261120_notify_log.sql` (안 해도 배포·결제·메일은 되고 발송 기록만 콘솔에 남는다).
2. 배포 뒤 /admin → "알림 메일 시험 보내기".

### 한양 서생 제거
- 토정비결은 토정대사 한 명만 둔다. `teachers.js` 의 `REMOVED_PERSONAS` 가 인물 자료에서 걸러 내므로 목록(/t)·홈·묶음·추천·배너·사이트맵에 나오지 않는다(인물 23명 = 유료 22 + 무료 햇살 도령).
- 옛 주소 `/t/hanyang`(과 "한양 서생" 주소)은 `/tojeong` 으로 301. 상품 id `hanyang` 은 없다(unknown_plan).
- 인물 자료(personas.json)·카피(cro.json, cro-common.json)에는 항목이 남아 있다(쓰이지 않음). 홈 띠 문구의 "선생님 N명"은 실제 인원으로 바꿔 보여 준다.


---

## 12차: 사진 규칙(선생님 사진과 손님 일주 캐릭터 구분) · 사이트 이름 상수

### 사진 규칙
손님 화면에서 큰 사진은 항상 그 상품의 선생님(실사, AI로 만든 가상 인물)이다. 손님의 일주 캐릭터 그림은 1장 안에서만 작게 나온다.

| 자리 | 그림 | 비고 |
|---|---|---|
| 리포트 표지 | 선생님 사진 `/img/p/<id>.webp` (`.cover img.tph`) | 아래 줄에 "○○님의 일주 캐릭터 · ○○일주 「이름」" 글만 |
| 무료 미리보기 결과 맨 위 | 선생님 사진 104px 원형 (`.pz-sum-t`) + "이름 · AI 사주 선생님" | |
| 말풍선·아래 대화창 초상 | 선생님 사진 (`teacherPhotoS`) | 일주 그림을 쓰지 않는다 |
| 1장 첫머리 | 일주 캐릭터 40px 원형·점선 테두리 (`.mychar`) + "○○님의 일주 캐릭터 · 「이름」" | 아이 리포트는 "아이의 일주 캐릭터", 궁합은 두 사람 것 |
| "당신 안의 ○○이 하는 말" 상자 | 같은 작은 그림 34px (`b.mc .mc-i`) + 같은 표시 | 아이 리포트는 "아이 안의 …" |

- 고친 곳: `src/pages/report-view.js`(`charLabel`·`charChip`·`charChips`, `teacherSay`, `teacherMedia`, 표지), `src/pages/poster.js`(결과 요약 카드), `public/css/dark.css` 끝의 12차 묶음, `layout.js` `DARK_V = 3`.
- 그대로 둔 것: 리포트 색(손님 일주 캐릭터 팔레트), `/t/today` 의 내 캐릭터 카드(그 화면은 캐릭터 소개가 목적).
- 확인: 판매 상품 전부 + 토정비결 + 아이 3종을 주문해 표지·1장·말풍선 그림 주소를 검사(`test-v12` 14/14), 390px 헤드리스 캡처(텃밭 할매·꽃 아씨·도담 마님 표지와 1장, 미리보기 결과 상단).

### 사이트 이름 상수
- 정의는 `src/brand.js` 한 곳: `BRAND = '핀다AI'`, `BRAND_EN = 'PindaAI'`. 값은 바꾸지 않았다. (→ 18차에 `사주핀다AI`·`SajuPindaAI` 로 바꿨다. 아래 목록을 그대로 따라 고쳤고 결과는 18차 절에 있다.) `layout.js` 는 이 값을 다시 내보낸다(기존 `import { BRAND } from './layout.js'` 유지).
- 상수로 바꾼 곳(서버 코드·생성기, 주석 제외 68곳): `worker.js` 6(결제 상품명·메모, 관리자 제목, 공유 제목), `notify.js` 7(메일 제목 머리말·본문·보내는 이름), `report-view.js` 9, `tojeong.js` 8, `gunghap.js` 4, `home.js` 4, `ilju.js` 3, `report-ask.js` 2(AI 프롬프트), `report-routes.js` 2, `poster.js` 1, `routes.js` 1, `tools/build-blog.mjs` 23(+ 제목 꼬리 자르는 정규식), `layout.js` og:site_name, `home.js`·`ilju.js` 구조화 데이터의 영문 이름.
- 바꾸기 전후 26개 화면·메일·결제 값·AI 프롬프트를 견줘 글자 수와 내용이 모두 같음을 확인. `build-blog.mjs` 는 옛 생성기와 결과물(about·guide·terms·sitemap·블로그 목록·RSS)이 같음을 확인.

**이름을 실제로 바꿀 때 손으로 고쳐야 하는 곳(코드가 읽지 못함)**
1. `src/brand.js` 값 → `node tools/build-blog.mjs` 로 약관·소개·안내·블로그 틀 다시 만들기(about 27, guide 12, terms 13곳은 생성물이라 자동).
2. 정적 파일: `public/index.html` 10곳, `public/ask.html` 17곳, `public/privacy.html` 3곳.
3. 앱 설치 정보: `public/manifest.webmanifest`(name·short_name "PindaAI"), `public/sw.js` 주석.
4. 조사: `tools/build-blog.mjs` 12곳("핀다AI가/는/로", 370·375·452·503·512·562·563·570·574·577·593행). 새 이름의 받침에 따라 "이/가·은/는·으로/로" 를 봐야 한다.
5. 이름이 들어간 다른 표기: "핀다 일주 도감"(`layout.js` AI_NOTE, `ilju.js`, `routes.js`, `tools/make-ilju-og.mjs`), 검색용 다른 이름 `['핀다AI','사주핀다','핀다 사주']`(`home.js`), 인물·문구 자료(`content/personas/*.json`, 담당 에이전트 소유).
6. 이미 만들어 둔 그림: 공유 그림(`public/og/*.png`, 도감 OG — `OG_VERSION` 올리고 다시 만들기), 로고 글자.
7. 바깥 설정: 페이앱 상점명, 메일 보내는 이름·주소(`NOTIFY_FROM`), 카카오 로그인 앱 이름, 도메인 `saju.pinda.kr`(`SITE` 상수), 저장소 이름 `pindaai`, D1 이름.
8. 블로그 본문(`content/blog/*.md`)은 글을 고치지 않는 원칙이라 그대로 둔다(본문에 이름이 직접 쓰인 곳 없음).


---

## 13차: 선생님 이름 개편 반영 · 카피의 장 수·장 번호 맞추기

### 선생님 표시 이름
- 이름표는 `docs/revamp/NAMES.md`(23명, 토정대사만 그대로). 표시 이름의 출처는 인물 자료 `content/personas/personas.json` 의 `name` 하나다.
- `teachers.js` `teacherName(t)` = `t.persona.name`(없을 때만 천간 호칭). 전에는 기존 선생님 10명과 무료 선생님이 `stems.json` 의 천간 호칭(꽃 아씨·텃밭 할매…)을 이름으로 써서, 표지·이름표는 옛 이름인데 인사말은 새 이름으로 어긋났다.
- 이 함수 하나를 표지·이름표·목록 카드·상세·묶음 이름(결제창 상품명)·메일 제목·AI 프롬프트·페이지 제목이 모두 쓴다. 코드에 이름을 직접 적은 곳은 없다.
- **천간 호칭은 그대로 둔다**: `stems.json` 의 title 은 도감의 일주 캐릭터 이름(「눈 덮인 우물가의 샘물 보살」)과 리포트의 "일간 癸(수) · 샘물 보살" 표시에만 쓴다. 선생님 이름으로는 쓰지 않는다.
- 주소: `/t/꽃 아씨`(옛 호칭), `/t/지리산 연화보살`(새 이름), `/t/을` 모두 `/t/love` 로 301. 새 이름은 인코딩하면 60자를 넘어 주소 길이 제한을 40 → 120자로 늘렸다(`report-routes.js`).
- `report-lib.js`: 말풍선 글 찾기(`teacherLines`)에 새 이름도 넣음. 글 자료(teachers.json)가 없을 때 쓰는 대체 인사말의 조사 4곳 바로잡음(금곡보살이야, 연등보살이랍니다, 장송도사요, 백검도사요).
- `public/index.html`(정적 홈 사본)은 `node src/ilju/sync-data.mjs` 로 다시 만들었다.
- 남은 옛 이름: `public/demo/report-premium.html`(연출 담당의 시연 화면, 12곳 — 담당 확인 필요), `public/js` 주석 2곳(화면에 안 나옴).

### 카피의 장 수·장 번호 (`cro.js` `chapterMapper`·`renumber`)
- 원인: 11차에 심화 장(`dp.*`)을 중간에 끼워 넣으면서 목차(tocTeasers)와 장 구성은 새 차례로 바뀌었는데, 카피의 숫자(결제 문구 "7장 모두 보기", 부제 "12장으로", 시즌 문구 "5장과 6장에 2027…", 예고 문구 "4장에서 이어져요", 질문 카드의 장 번호)는 옛 차례 그대로였다. 예: 연애 7장 → 11장, 2027 장은 5·6장 → 7·8장.
- 글(cro.json)은 고치지 않고 코드에서 옮긴다: 옛 번호 → 그 장의 키(인물 자료 chapters 에서 `dp.*` 를 뺀 차례) → 실제 리포트에서 몇 번째인지. "N장 모두/N장으로" 처럼 전체 수를 말하는 곳은 실제 장 수로. 가리킨 장이 그 사람 리포트에 없으면 그 문구는 쓰지 않는다.
- 옮길지 판단: 결제 문구(없으면 부제)의 "N장"이 심화 장을 뺀 수와 같을 때만 옛 차례로 본다. **카피 담당이 나중에 새 번호로 고쳐 쓰면 결제 문구의 장 수도 지금 장 수로 적어야 하고, 그러면 코드는 옮기지 않는다**(한 인물 안에서 옛 번호와 새 번호를 섞어 쓰면 안 됨).
- 심화 장이 없는 인물(평생·신년·은하 등)과 토정비결은 그대로. personas.json 의 "15장"(평생 사주 기준)은 실제와 같아 손대지 않았다. `product.desc` 의 "(12장)" 등 괄호 안 숫자는 화면에 나오지 않는다(`cleanDesc`).
- 확인(`test-v13`): 21명 모두 결제 문구·부제의 장 수 = 실제 장 수, 시즌 문구가 가리키는 장 제목이 2027 장, 질문 카드 번호가 실제 장 안.


---

## 14차: 검색 최적화(네이버·구글) + 모바일 상단 메뉴

### 한 번에 돌리는 순서
1. 글을 고친다: 검색용 제목·설명·본문은 `content/seo/teachers.json`.
2. `node src/ilju/sync-data.mjs` — 기존 동기화에 더해 `seo.gen.js`(검색용 글)를 만들고, 맨 끝에 `tools/build-seo.mjs` 를 새 프로세스로 돌려 `seo-feed.gen.js`(변경일·RSS 목록)와 `content/seo/lastmod.json`(본문 지문·날짜), 정적 홈 사본을 만든다.
3. 이름·큰 제목·사진이 바뀌었으면 `node tools/make-teacher-og.mjs --force` 후 `src/pages/seo.js` 의 `OG_T_V` 를 올린다.
4. 블로그 글을 고쳤으면 `node tools/build-blog.mjs`(아래 "생성기 주의" 참고).

### 모바일 상단 메뉴 (`layout.js` CSS)
- 430px 이하: 로고 16px, 메뉴 글자 13px·좌우 6px → 390px·375px 에서 네 메뉴가 한 줄에 다 보인다(390px 기준 마지막 메뉴 오른쪽 380px).
- 380px 미만(360px 등): 가로로 밀어 보기 + 오른쪽 22px 흐림(`mask-image`). 끝에 22px 빈칸을 둬서 끝까지 밀면 마지막 메뉴가 흐림 밖에 다 보인다.

### h1 (`hero.js` `heroTitle`, `public/js/hero-fx.js` `splitTitle`, `dark.css`)
- 서버 HTML: `<h1 class="pz-title" data-hv-title>버는 만큼<br><em>왜 안 모일까요?</em></h1>` — 평문. 글자 조각(span)·aria-label 은 서버가 만들지 않는다.
- 실행 시점: `hero-fx.js` 가 글자마다 `.hv-c` 로 감싸고 `aria-label` + 안쪽 `aria-hidden` 을 붙인다(붓글씨 연출은 그대로). 늦게 뜨거나 '동작 줄이기'면 평문 유지.
- 스크립트가 없으면 `html.hvx` 가 붙지 않아 평문 제목이 바로 보인다. 스크립트가 있을 때만 쪼개기를 기다리며 잠깐 숨기고, 1.2초 안에 안 오면 평문이 나타난다.
- 전 페이지 h1 은 1개. `public/ask.html` 은 로그인 화면 머리의 두 번째 h1 을 `div.h1` 으로 바꿨다.
- 판 번호: `HERO_V = 2`, `DARK_V = 5`.

### 제목·설명 (`content/seo/teachers.json` → `seo.js`)
- 선생님 상세: `핵심 키워드 | 한 줄 훅 - 사이트 이름`(예: "재물운 사주 보는 법 | 버는 만큼 왜 안 모일까요? - 핀다AI"). 설명은 80~150자, 페이지마다 다르게 직접 썼다.
- 홈·목록·묶음 제목도 같은 파일(`home`·`list`·`allinone`). 도감 상세는 소개 글이 짧으면 한 줄을 덧붙여 80자를 넘긴다. 토정 연도 페이지 설명 보강.
- 색인 대상 323쪽(서버 247 + 정적 76) 모두 제목 25~48자·설명 80~150자·중복 없음. 예외 1건: 블로그 글 `gunghap-contact-style` 제목 51자(글 제목 그대로라 손대지 않음).
- canonical 절대 주소, `<html lang="ko">`, `meta robots index, follow…` 는 전 페이지. `?test`·`/report/*`·`/g/*` 는 noindex.

### 검색용 본문 (`seoSection`, `.pz-seo`)
- 선생님 상세 23쪽(/t/<id> 22 + /tojeong, 오늘의 운세 포함) 하단, 자주 묻는 질문 아래·결제 안내 위. 접지 않고 기본 노출. 소제목(h2) + 3문단, 644~694자.
- 내용: 그 주제를 사주에서 무엇으로 보는지(개념) → 이 리포트가 어떻게 풀어 주는지(실제 장 구성) → 무엇을 하지 않는지·무료 범위. 결과 단정·가짜 경력·수치 없음.
- 다른 선생님 이름은 `{{t:인물id}}`, 자기 이름은 `{{name}}` 으로 적어 이름이 바뀌어도 따라간다. 조사는 `은(는)`·`이(가)` 로 적으면 받침에 맞춘다.
- 점검(`seo-text-check.mjs`, 지금은 저장소에 없음): 300~400자(2026-11-23 사용자 지시로 600~900자에서 줄임), 3문단, 페이지끼리 같은 문장 없음, 기존 카피(cro·인물 소개·FAQ 답)와 같은 문장 없음, 글투(연결어미 뒤 쉼표·같은 종결 4연속·"A가 아니라 B" 반복·긴 문장 없음).

### 공유 그림 (`tools/make-teacher-og.mjs`)
- `public/og/t/<주소 id>.jpg` 25장(선생님 23명: 유료 21 + 토정대사 + 오늘의 운세, 목록 `index`, 묶음 `allinone`) + `public/og/home.jpg`, 모두 1200×630 JPG(장당 약 80~110KB). 짙은 남색, 왼쪽 주제·큰 제목·이름·사이트 이름, 오른쪽 실사 사진, AI 표기 문구는 2026-12-01에 뺐다(OG_T_V 6).
- `og:image:width/height`, `twitter:card summary_large_image` 는 `page()` 가 전 페이지에 넣는다. 토정 하위 페이지(연도·띠·괘)는 기존 `/og/tojeong.jpg`.

### 구조화 데이터 (`seo.js`)
- /t/<id>·/tojeong: `WebPage` + `BreadcrumbList` + `Organization` + `Service`(이름·`offers.price`·KRW) + `FAQPage`. FAQ 는 화면에 그린 글 그대로만 넣고, 화면에 FAQ 가 없는 오늘의 운세에는 넣지 않는다. `Product`·평점·후기는 없다.
- 홈: `Organization`(name·url·logo `/icons/icon-512.png`·sameAs 인스타그램) 추가. `WebSite` 에 SearchAction 없음.
- /t: `CollectionPage` + `ItemList` 23명. /t/allinone: `Service`(묶음 가격).

### 사이트맵·RSS·robots (`routes.js`, `tools/build-seo.mjs`)
- `<lastmod>` 는 본문이 실제로 바뀐 날. `build-seo.mjs` 가 색인 대상 페이지를 그려 `<main>` 글자의 지문을 뜨고, 지난번과 다를 때만 날짜를 오늘로 바꾼다. 틀·`<head>` 만 바뀐 것은 변경으로 치지 않는다. 처음 등록할 때는 그 글 파일의 마지막 커밋 날짜에서 시작한다.
- 그림 사이트맵 태그: 선생님 사진·도감 그림 83개. 정적 `sitemap.xml` 의 고정 페이지 날짜도 Worker 가 실제 변경일로 바꿔 내보낸다.
- `/rss.xml`: 최근 갱신순 50개. 후보는 홈·목록·선생님 23·묶음·토정(연도·띠)·도감 60·궁합(103쪽) + 블로그 글(정적 `/blog/rss.xml` 을 읽어 합침). 지금은 11월에 바뀐 페이지가 50개를 넘어 블로그 글(최근 10월 26일)은 들어가지 않는다. 새 글이 올라오면 맨 위에 온다.
- `robots.txt`: `User-agent: Yeti / Allow: /` 추가(파일과 `build-blog.mjs` 둘 다).

### 정적 페이지
- 블로그 글 62편·목록·카테고리 8쪽: `meta robots` 추가, 관련 글 카드 그림 alt 를 글 제목으로. 글 본문은 그대로.
- 카테고리 제목·설명 보강, `/blog/` 설명 보강, 약관 제목·설명, 개인정보처리방침 제목·설명·robots·공유 정보, 이용안내·소개 제목·설명, `/ask` 설명.

### 생성기 주의 (`tools/build-blog.mjs`)
- 운영 중인 `public/guide.html`·`about.html` 은 손으로 고친 판이고 생성기 안의 글은 옛 판이다. 그대로 돌리면 두 페이지 내용이 되돌아간다. 그래서 기본 실행은 두 파일을 덮어쓰지 않게 했다(`--fixed-pages` 를 줄 때만 씀).

### 그 밖에 고친 것
- 상세 화면의 자주 묻는 질문이 남색 바탕에 어두운 글자로 나와 거의 안 보였다(`main details` 가 종이용 색을 받는데 종이 상자 밖에 있었음). `.pz>section>details` 를 남색 카드 + 밝은 글자로.

### 알아 둘 것
- 로컬 확인: `http → https` 301 때문에 `wrangler dev` 는 `--upstream-protocol https` 를 붙여야 한다(안 붙이면 로컬에서 301 이 되풀이된다).
- `.gitignore` 의 `data/` 가 `src/report/data/joohu.json` 까지 가려 저장소에 없다. 새로 받은 저장소·GitHub Actions 에서는 빌드가 안 된다(엔진 담당 확인 필요).
- 궁합 리포트 목차에 같은 제목 "함께 쓰는 처방"이 15·16장에 두 번 나온다(글 담당 확인 필요).


## 15차: 분량 표시(글자 수·장 수) 빼기, 가치 신호로 바꾸기 (SEO 배포 dc7910a 다음 작업)

사용자 피드백: "몇 글자, 리포트 1장 같은 분량 표시는 중요하지 않다." 화면과 검색용 글에서 `○자`(글자 수), `○장`(장 수·장 번호), "1장 전체"를 빼고, 그 자리에 무엇을 알 수 있는지를 적는다.

### 규칙
- 화면·메타 설명·검색용 본문·FAQ에 글자 수와 장 수를 쓰지 않는다. 무료 범위는 "첫 풀이"라고 부른다.
- 예외는 두 가지다. 리포트 본문의 장 번호(`<i>N장</i>` 제목, 책장 "제 N장", 본문 위 장 바로가기)와, 목차 번호(미리보기 잠긴 목록의 "2장, 3장…" 번호, 상세 목차의 01·02)는 그대로 둔다.
- 입력 칸의 글자 수 제한("10자 이내", "0/300자")은 분량 표시가 아니므로 그대로 둔다.
- 법적 안내의 무료 범위는 정확히 적는다: "사주팔자와 오행, 첫 번째 풀이 전체, 나머지 풀이의 제목". 환불 안내(`refundNotice`), 약관(`tools/build-blog.mjs` → `public/terms.html`), 홈 FAQ, 신뢰 블록이 같은 범위를 말한다. 글자 수("분량")는 이제 보여 주지 않으므로 약속에서 뺐다.

### 카피를 읽을 때 바꾼다 (`src/pages/vol.js`)
- 카피 자료(`content/personas/cro.json`, `cro-common.json`, `personas.json`)는 다른 담당의 글이라 파일을 고치지 않는다. `cro.js`와 `teachers.js`가 자료를 읽어 올 때 `deepNovol`로 분량 표현을 뺀 사본을 만든다.
- 바꾸는 방식: "1장 전체/무료/을" → "첫 풀이…", "N장 모두 보기" → "모두 보기", "12장으로 짚어 드립니다" → "짚어 드립니다", "이 리포트 5장과 6장에 2027…" → "이 리포트에 2027…", "이어서 2장:" → 지움, "2장에서" → "다음 풀이에서", "평생 사주 15장" → "평생 사주", "(연애 7장 + …)" 괄호 → 지움. 짧은 표시 "1장 무료"(신뢰 블록 제목, 홈 신뢰 줄)는 "사주팔자·오행·첫 풀이 무료".
- 전체 장 수로 보는 수는 3 이상이다. 1장과 2장은 "첫 풀이", "다음 풀이"로 바꾼다.
- 예고 문구(`cliffhanger`)는 규칙으로 못 바꾼 문장을 통째로 뺀다(예: "그다음 3장에서 …").
- 손대지 않는 값: 인물 말투(`voice`, 리포트 본문에 쓰임), 장 키·규칙 이름·인물 id(`map`, `secondChapter`, `when`, `personaId`, `to`, `id`, `group`, `em`).
- `volLeft(글)`은 남은 분량 표현을 돌려준다. 카피를 새로 쓰면 점검 스크립트(test-v15)가 이 함수로 남은 표현을 잡는다.
- 카피 원문(`RAW`)은 따로 들고 있다. 장 차례 계산(`chapterMapper`)과 "카피가 가리킨 장이 실제 리포트에 있는지" 확인(`live`)은 원문으로 한다. 가리킨 장이 없으면 그 시즌·예고 문구는 쓰지 않는다(13차 규칙 그대로).

### 결제 버튼 (`posterCopy` → `ctaPay`)
- 모양은 "○○원 결제하고 <내용>"이다. 금액은 실제 가격, 내용은 카피의 하단 바 문구(`cta.bar`, 예: "내 돈 그릇 끝까지 보기")다. 바 문구가 없거나 22자를 넘거나 "전체 보기"처럼 내용이 없으면 "남은 풀이 열기"를 쓴다.
- 예전에는 카피의 결제 문구(`cta.pay`)를 가격·장 수가 실제와 같을 때만 썼다. 이제 `cta.pay`의 장 수는 쓰지 않는다.

### 화면별로 바뀐 것
- 상세(`poster.js`): 무료 칩 "사주팔자 / 오행 분포 / 첫 풀이". 목차는 줄마다 "무료" 또는 자물쇠만 표시하고 "약 ○자", "모두 N장", "분량은 예시 사주 기준" 안내를 뺐다. 질문 카드는 "N장에서 풀어 드려요" 대신 "'<그 풀이의 제목>'에서 풀어 드려요". "결제하면 받는 것"의 첫 칸은 "전체 리포트 · 책장을 넘기듯 이어서 읽어요".
- 미리보기: 머리 "첫 풀이를 무료로 보여 드려요", 안내 "첫 풀이는 여기까지 전체예요. 이어지는 풀이는 결제 후 열람할 수 있어요." 예고 머리는 "이어서 · <제목>". 잠긴 목록 머리는 "결제하면 이어서 보는 풀이"이고, 줄마다 제목 아래에 카피의 `tocTeasers` 한 줄을 넣었다(글자 수 자리). 한 줄 소개가 제목과 같으면 빼고 "제목: …" 꼴이면 제목 부분을 뗀다(`cro.js` `lineUnder`). 묶음·추가 구매 미리보기(`report-view.js` `previewFragment`)도 같다.
- 결제 판: 맨 위에 "이 리포트에서 알 수 있는 것" 세 줄(`.ck-know`, 상품별 `curious` 상위 3개). 단품 옵션 설명은 "리포트 1종 · 선생님께 자유 질문 N회". 묶음 미리보기 결제 칸의 "모두 N장 · 본문 약 ○자"를 뺐다.
- 리포트 표지: "모두 N장 · 작성 …" → "작성 YYYY-MM-DD". 본문 장 번호는 그대로다.
- 토정비결(`tojeong.js` `TJ_LOCK`): 잠긴 내용 옆 글자 수 대신 한 줄 풀이. 근거는 괘 글 144편이다(총운 뒷부분에 모두 '처방'이 있고, 좋은 일·조심할 일은 두 가지씩).
- 검색용 글(`content/seo/teachers.json`): 설명 21곳과 본문 39곳에서 "1장", "첫 장", "15장", "한 장으로", "분량" 표현을 "첫 풀이", "대목", "따로" 등으로 바꿨다. 글자 수 600~900자와 문장 중복 점검은 그대로 통과한다.

### 연출(`public/js/report-fx.js`, 수정 금지)이 덧붙이는 표시
- 묶음 미리보기의 여정 지도 머리 "여정 0/15장 · 봉인 14장"은 `dark.css`에서 가린다(`[data-report-result] .fx-map-pct{display:none}`). 리포트 본문의 진행 표시는 그대로다.
- 결제 칸 봉인 문의 "잠긴 장 N개 · 봉인됨"은 지금 화면에서는 문이 만들어지지 않아 보이지 않는다. 다시 켜질 때를 대비해 "봉인됨"만 보이게 하는 규칙을 넣어 두었다.
- 연출 스타일은 잠긴 목록의 `<small>`을 흐린 글자 수 표시로 다뤘다(`inline-block`, 흐림). 한 줄 소개가 제목 아래 줄에 또렷하게 보이도록 `dark.css`에서 덮어썼다(`.rfx ol.toc.lock li small`).
- 여정 지도의 등불 글(화면 낭독기용 "잠긴 장 2장 …")은 연출 파일 안에 있어 그대로다. 연출 담당이 바꿀 일이다.

### 카피 담당에게
- 새 카피에는 장 수·장 번호·글자 수를 쓰지 않아도 된다. 써도 화면에는 나가지 않는다.
- `cta.bar`가 결제 버튼의 뒷부분이 된다. 22자 안쪽의 내용 중심 문구로 쓴다("내 돈 그릇 끝까지 보기").
- `tocTeasers[].teaser`가 잠긴 목록과 상세 목차의 한 줄 소개가 된다. 제목을 되풀이하지 않는 한 줄이면 좋다. 지금은 양지도사 한 장(원국과 정미년의 합·충)만 비어 있다.
- `curious`의 앞 세 개가 결제 판의 "이 리포트에서 알 수 있는 것"이 된다.

### 점검
- `test-v15`(14항목): 규칙, 카피 22명, 화면 72개 훑기, 칩, 목차, 잠긴 목록, 결제 판, 토정비결, 묶음, 무료 범위 안내, 리포트 표지와 장 번호, 검색용 글, 스타일.
- 기존 점검의 기대 문구를 새 화면에 맞췄다: test-teachers, v8, v9b, v13, v14.
- `shots7.mjs`(헤드리스 390px): 상세 → 미리보기 → 결제 판 → 토정비결 → 홈 → 리포트 표지. `shots7b.mjs`: 묶음 미리보기의 여정 지도.
- `DARK_V` 5 → 6.


## 17차: 모바일 좌우 고정 + 햄버거 메뉴 (16차 배포 f7c9f30 다음 작업)

차수 표기: 이 문서의 "15차: 분량 표시 빼기"가 배포 기준으로는 16차(f7c9f30)다. 여기부터는 배포 차수에 맞춰 17차로 적는다.

### 1. 좌우 흔들림: 찾은 원인과 고친 곳
헤드리스 크롬 검사(`ovf-scan.mjs`)로는 수정 전에도 멈춰 있는 화면의 문서 가로 넘침(`scrollWidth > clientWidth`)은 한 건도 없었다(화면 38개 × 360·375·390·414px). 구름·후광·원판·금가루·회전목마는 히어로 구역(`overflow:hidden`)이 이미 잘라 주고 있었다. 넘침은 리포트 책장을 넘기는 순간에만 2px 있었고, 나머지 흔들림은 넘침이 아닌 움직임·확대·튕김이었다. 원인은 아래 다섯 가지다.

| 원인 | 어디서 | 고친 방법 |
|---|---|---|
| 히어로 패럴랙스가 기기 기울기(안드로이드)와 손가락 위치에 반응해 원판·후광·사진·회전목마가 좌우로 움직임 | `public/js/hero-fx.js` | 터치에서는 기울기·손가락 반응을 없앴다. 스크롤에 따른 세로 움직임과 PC 마우스 반응은 그대로. `hero-fx.js` 1.2.0, `HERO_V` 3 |
| 상단 메뉴가 380px 미만(갤럭시 360px)에서 가로로 미는 메뉴였음. 블로그 틀의 메뉴도 375px 이하에서 넘쳐 가로로 밀림 | `layout.js`, `tools/build-blog.mjs` | 768px 이하는 햄버거 메뉴로 바꿔 가로로 미는 메뉴를 없앴다 |
| 입력 칸 글자가 16px 미만이면 아이폰이 누를 때 화면을 확대하고, 그 뒤로 화면이 좌우로 움직임 | `/ask` 입력창 15px·시트 입력 칸 13px(12곳), 주문 화면의 다시 보기 링크 칸 13px | 모두 16px. 확대 자체는 막지 않는다(viewport 에 maximum-scale 없음) |
| 가로 스크롤 상자(대운 타임라인·여정 지도·도감 탭·토정 표·블로그 표)의 끝에서 바깥으로 이어지는 튕김 | `dark.css`, `report-view.js`, 블로그 틀 | `overscroll-behavior-x:contain` |
| 리포트 책장 넘김 애니메이션(`pgin`)이 18px 움직여 화면 옆 여백(16px)을 2px 넘음. 넘기는 0.3초 동안 문서 폭이 2px 늘어 화면이 옆으로 밀릴 수 있었음 | `dark.css` `pgin`, `public/js/pinda-poster.js` | 이동 거리 12px. `POSTER_JS` v=3. 시작 순간에 멈춰 재서 확인(360px: 오른쪽 끝 356px, 옛 값이면 362px) |

그 위에 안전망(`src/pages/menu.js` `GUARD_CSS`)을 모든 페이지 틀에 넣었다.
- `html,body{max-width:100%}`, `body{overflow-x:hidden}`, 지원하는 브라우저는 `html,body{overflow-x:clip}`. clip 은 스크롤 상자를 만들지 않아 상단 고정(sticky)이 그대로 동작한다. html 에 hidden 을 주면 sticky 가 풀리므로 옛 브라우저는 body 만 hidden.
- `html,body{touch-action:pan-y pinch-zoom}`. 가로로 미는 동작은 화면을 움직이지 않는다. 루트에 `overscroll-behavior-x`는 주지 않았다(PC 터치패드와 크롬의 뒤로 가기 쓸어넘기기가 꺼진다). 안쪽 가로 스크롤 상자는 자기 안에서만 움직인다(터치 규칙은 누른 요소에서 가장 가까운 스크롤 상자까지만 본다). 두 손가락 확대는 된다.
- 연출 파일(`report-fx.js`)의 카드 기울임은 카드 안에서만 움직이고 화면 밖으로 나가지 않아 그대로 두었다.

### 2. 햄버거 메뉴 (`src/pages/menu.js` 한 곳이 기준)
- 768px 이하: 상단은 로고 + 오른쪽 ☰ 버튼(44×44px). 769px 이상: 기존 가로 메뉴 그대로, 버튼과 판은 없다.
- 판: 오른쪽에서 나온다(폭 `min(86%, 340px)`), 짙은 남색 바탕에 금색 테두리. 화면에 고정된 틀(`.smn`, `overflow:hidden`) 안에서 움직여 닫혀 있을 때도 화면 밖으로 넘치지 않는다. `z-index:100`이라 연출 버튼(35)·하단 결제 바(40)·결제 판(70) 위에 온다. ☰ 버튼은 머리(54px) 안에 있고 연출 버튼은 그 아래(62px부터)라 겹치지 않는다.
- 항목(차례 고정): 사주 선생님(+ 고민별 바로가기 9개 `/t#c1`~`#c9`, 인물 자료의 분류 차례) · 2027 신년 리포트 + 토정비결 · 일주 도감 · 궁합 초대 · 오늘의 운세(무료) · 블로그 · 사주 질문하기 · 이용안내. 지금 화면은 `aria-current="page"`.
- 동작(`public/js/menu.js`, `MENU_V`): 닫기는 ✕·배경 누르기·ESC·뒤로가기. 열 때 기록을 한 칸 쌓고(`{smn:1}`), 닫을 때 지금 기록이 그 칸일 때만 되돌린다. 메뉴 안 링크는 기록을 치운 뒤 이동해 뒤로가기 한 번이면 원래 화면이다. 같은 화면 안 바로가기는 주소만 바꾸고 그 자리로 내려간다. 열린 동안 `html.smn-lock`으로 스크롤 잠금, Tab 은 판 안에서만 돈다, `aria-expanded` 갱신.
- 스크립트가 없으면 버튼이 `#site-menu` 링크로 동작해 `:target`으로 열리고 닫힌다.
- 들어가는 곳
  - 서버 화면: `layout.js`의 `header()`(버튼), `page()`(판·스크립트), `CSS`(스타일). `public/index.html`은 `node src/ilju/sync-data.mjs`로 다시 만든다.
  - 블로그 글·분류·목록·약관: `tools/build-blog.mjs` 틀.
  - 손으로 고친 정적 페이지(guide·about·privacy·ask): `tools/apply-menu.mjs`가 표시(`<!--smn:css-->`, `btn`, `panel`, `list`, `ask`) 사이를 바꿔 끼운다. 여러 번 돌려도 같다. `build-blog.mjs`가 끝에 함께 돌린다.
- `ask.html`: 원래 있던 왼쪽 서랍(대화 기록·프로필)을 1023px 이하에서 같은 모양의 오른쪽 메뉴 판으로 쓴다. ☰ 버튼을 머리 오른쪽 끝으로 옮겼고, 판 안에는 대화 항목(새 대화·내 프로필·내 캐릭터 카드·최근 대화·계정) 아래에 사이트 메뉴가 같은 목록으로 들어간다. 여닫기는 ask 의 기존 코드가 하고, 접근성(ESC·포커스·뒤로가기·`aria-expanded`)만 덧붙였다. 1024px 이상은 왼쪽 고정 서랍 그대로(고민별 칩은 숨김). 480px 이하에서는 머리의 "블로그" 알약을 숨긴다(메뉴 안에 있음).
- `privacy.html`: 상단이 "← 돌아가기" 한 줄뿐이라 그 줄 오른쪽에 ☰ 버튼을 두었다.

### 메뉴를 고칠 때
1. 항목·모양은 `src/pages/menu.js`만 고친다.
2. `node tools/build-blog.mjs`(정적 페이지와 블로그) → `node src/ilju/sync-data.mjs`(홈 정적 사본).
3. `public/js/menu.js`를 고쳤으면 `MENU_V`를 올린다.

### 점검
- `test-v17`(15항목): 메뉴 자료와 주소, 서버 화면 9종, 스타일, 히어로, 입력 칸 글자 크기, 생성 페이지 74개, privacy·index·ask, 블로그 본문 불변, 한 곳 관리, 동작 스크립트.
- `shots8.mjs`(헤드리스): 버튼 크기·판 내용·닫기 네 가지·스크롤 잠금·포커스 가두기·이동, 360~768px 과 PC 769·1024·1280px, 정적 페이지 7종, ask.
- `ovf-scan.mjs`(헤드리스, 360·375·390·414px): 화면마다 루트 안전망을 끈 상태의 `scrollWidth`(불러온 직후 3초 + 끝까지 내려가며)와, 배포 상태에서 손가락으로 가로로 밀었을 때의 `scrollX`·`visualViewport.pageLeft`를 잰다. 넘치면 원인 요소를 찾는다(가상 요소는 숨겨 보며 찾음).
- `ovf-all.mjs`: 사이트맵의 모든 주소를 빠르게 훑는다.
- 기존 점검 기대값 갱신: test-v14(상단 메뉴, 판 번호), test-v15(판 번호).
- `shots9.mjs`: 책장 넘김을 시작 순간에 멈춰 재기, 히어로를 손가락으로 문질러도 움직이지 않는지(PC 마우스는 움직임). `shots10.mjs`: 스크립트를 끈 상태의 메뉴, 상단 고정.
- 결과(2026-11-22, 로컬 헤드리스): 화면 42개 × 360·375·390·414px = 168건 모두 `scrollWidth = clientWidth`(안전망 끈 상태), 가로 밀림 0px. 412px 배율 2.625 주요 화면 21개도 0. 사이트맵 전체 323개 주소를 360·390·414px, 412px(배율 2.625), 360px(배율 3)로 훑어 넘침 0, ☰ 버튼 없는 화면 0, 16px 미만 입력 칸 0.
- 재지 못한 것: 오늘의 운세 결과 화면(카카오 로그인 필요).
- 실제 휴대폰(아이폰 사파리·갤럭시·카카오톡 인앱)에서는 확인하지 못했다.

## 18차: 사이트 이름 변경(사주핀다AI) · 결과 공유 · 글자 대비 점검 (17차 배포 832a067 다음 작업)

### 1. 사이트 이름: 핀다AI → 사주핀다AI (SajuPindaAI)
- `src/brand.js`: `BRAND = '사주핀다AI'`, `BRAND_EN = 'SajuPindaAI'`. 로고·제목 꼬리·메타·구조화 데이터(Organization 이름)·알림 메일 보낸이("사주핀다AI 알림")와 제목 머리("[사주핀다AI]")·페이앱 상품명 머리("사주핀다AI 재물운 리포트")·관리자 화면은 모두 이 값을 읽는다.
- 12차에 적어 둔 "손으로 고쳐야 하는 곳"을 모두 고쳤다.
  - 생성물: `node tools/build-blog.mjs`(블로그 글 62·분류 8·목록·약관 = 72쪽의 틀), `node src/ilju/sync-data.mjs`(`public/index.html`, `*.gen.js`).
  - 손으로 관리하는 정적 페이지: `public/guide.html`(13곳), `about.html`(28곳), `privacy.html`(9곳), `ask.html`(제목·og·twitter·앱 이름·구조화 데이터·화면 글자 22곳). 로고 글꼴은 글자 묶음(`&text=`)에 '사주'를 더했다.
  - `public/manifest.webmanifest`: `name` "사주핀다AI - 사주·타로 운세 상담", `short_name` "사주핀다AI".
  - 도감 이름: '핀다 일주 도감' → '사주핀다 일주 도감'(`ilju.js`, `layout.js`, `routes.js`, `src/ilju/og.js`, `make-ilju-og.mjs`, `pinda-card.js`). 도감 상세 제목은 48자를 넘으면 꼬리를 "사주핀다 도감"으로 줄인다(신축일주 1쪽).
  - 조사: 이름 끝이 'AI'(아이)라 받침이 없다. `는`·`가`·`로`·`의`·`에서` 그대로 맞다(build-blog 7곳 확인).
  - 검색용 다른 이름: 홈과 ask 의 WebSite `alternateName` = `["사주핀다AI", "사주핀다", "핀다AI", "핀다 사주"]`. 옛 이름으로 찾는 사람을 위해 '핀다AI'를 남겼다(화면에는 나오지 않음). Organization 은 `name` 사주핀다AI, `alternateName` SajuPindaAI.
  - 공유 그림을 새 이름으로 다시 만들었다: 홈 1 + 선생님·목록·묶음 25(`tools/make-teacher-og.mjs --force`), 일주 60(`tools/make-ilju-og.mjs --force`), 블로그의 이름 배지가 든 11장. `OG_T_V` 1→2, 도감 `OG_VERSION` 3→4, `OG_HOME_V = 2`(새 상수).
  - 기본 공유 그림: 옛 `/og.png`(PindaAI·옛 주소가 적힌 그림)를 쓰던 곳을 `/og/home.jpg`로 바꿨다. `public/og.png` 파일도 새 홈 카드로 바꿔 두었다(이미 공유된 옛 주소용).
  - 인물·카피 자료의 화면 글자만: `content/personas/personas.json`(24곳), `cro-common.json`(3), `voice-blocks.json`(13). 손댄 범위 밖이지만 화면에 나오는 이름이라 함께 바꾼 것: `content/blocks/common.json`(1), `content/blocks/teachers.json`(10), `content/tojeong/tti/rat.md`(1). 값만 바꿨고 구조·문장은 그대로다.
- 바꾸지 않은 것(식별자·내부 이름): Workers 이름과 D1 이름 `pindaai`, 앱 파일 `pindaai.apk`, 서비스 워커 캐시 이름, `assetlinks.json`, 저장소 폴더 이름, `server.js` 등 옛 서버 파일, 다른 담당 파일의 주석(`report-fx.js`, `report-premium.css`, `og-card.mjs`).
- 밖에서 바꿔야 하는 것(코드로 못 바꿈): **페이앱 상점 이름**(결제창·영수증·문자에 나오는 판매자 이름), **카카오 로그인 앱 이름**(동의 화면에 나오는 이름), 인스타그램 프로필, 네이버 서치어드바이저·구글 서치콘솔의 사이트 이름 표시(자동 반영에 시간이 걸림).

### 2. 결과 공유
- 파일: `src/pages/share.js`(서버), `public/js/pinda-share.js`(화면 동작, `SHARE_V` 는 `layout.js`), `migrations/20261122_share_cards.sql`, CSS 는 `dark.css` 18차 묶음.
- 공유 버튼이 붙는 곳(모두 `shareBar(kind, …)` 한 함수):
  | 결과 | kind | 붙는 자리 |
  |---|---|---|
  | 무료 미리보기(포스터형 상세) | preview | `poster.js` 결과 맨 끝(잠긴 목록 아래) |
  | 무료 미리보기(묶음·추가 구매) | preview | `report-view.js previewFragment` 리포트마다 |
  | 내 캐릭터 카드 | card | `card.js` 카드의 버튼 칸 맨 위(옛 "이미지 저장·공유하기" 두 버튼을 대신함) |
  | 궁합 케미 카드 | pair | `gunghap.js pairCard`(옛 "케미 카드 저장·결과 보내기"를 대신함) |
  | 토정비결 무료 결과 | tojeong | `tojeong.js tojeongPreviewHtml` |
  | 오늘의 운세 | today | `report-routes.js` → `todayFragment` 운세 판 안 |
  | 유료 리포트 | report | `renderReport` 맺음 쪽, 토정 리포트는 편지 쪽 |
- 버튼: 카카오톡(`KAKAO_JS_KEY` 가 있을 때만) · 공유하기(Web Share API, 없으면 링크 복사) · 링크 복사 · 이미지 저장 9:16(1080×1920) · 이미지 저장 1:1(1080×1080). 복사가 막힌 브라우저에서는 창을 띄우지 않고 주소 칸을 보여 준다.
- 공유 화면 `/s/<11자>`: 요약 카드 한 장(종류, 선생님, 일주·캐릭터, 오행 비율, 캐릭터 한 줄, "나도 무료로 보기"). 검색 제외(noindex). 기존 상담 대화 공유 `/s/<10자>`(worker.js)는 그대로이고 글자 수로 구분한다.
- 개인정보:
  - 저장·공유하는 것: 일주 id, 오행 비율(%), 선생님 id, 가린 이름(첫 글자 + ○○, 없으면 '친구'), 괘 번호·해. 그 밖의 것(생년월일·시간·성별·이름 원문·사주 기둥·리포트 본문·주문 번호·재열람 링크)은 요약에 넣지 않는다. 자녀 리포트는 이름도 넣지 않는다('친구').
  - 요약은 서버가 결과를 만들 때 서명한다(HMAC, `data-share-token`). 서명이 맞는 요약만 저장하므로 임의의 글을 우리 주소에 올릴 수 없다. 화면 스크립트는 현재 주소를 넘기지 않는다(유료 리포트 주소가 새지 않음).
  - 유료 리포트는 "표지와 요약 카드만 공유돼요"라고 버튼 위에 적는다. 공유되는 것은 무료 미리보기와 같은 요약뿐이다.
- 미리보기 그림(OG): 공유 버튼을 누르면 브라우저가 요약 카드(1200×630 JPEG)를 그려 함께 올린다(`share_images`, 이미 있으면 바꾸지 않음). `/og/s/<11자>.jpg`. 그림이 없으면 그 선생님의 공유 카드(`/og/t/<id>.jpg`)를 쓴다.
- "나도 무료로 보기" → `/s/<id>/go` 가 누른 수를 세고 같은 선생님 상세로 보낸다: `/t/<id>?utm_source=share&utm_medium=<kind>&utm_campaign=result`. 카드는 `/#me`, 케미는 `/gunghap`, 토정은 `/tojeong`, 오늘의 운세는 `/t/today`.
- 집계(D1): `share_cards`(카드마다 `views`, `cta`), `share_stats`(한국 날짜·종류·경로별 수. 경로: kakao·native·copy·story·square = 버튼, view = 공유 화면 열림, cta = 나도 무료로 보기). 검색·미리보기 로봇은 세지 않는다.
  - 보기: `npx wrangler d1 execute pindaai --remote --command "SELECT day, kind, channel, n FROM share_stats ORDER BY day DESC, kind, channel"`
- 카카오톡 버튼을 켜려면: 카카오 개발자 콘솔 → 앱 → 플랫폼(Web)에 `https://saju.pinda.kr` 등록 → "JavaScript 키"를 `wrangler.toml [vars]` 의 `KAKAO_JS_KEY` 에 넣는다(공개돼도 되는 키). 지금은 키가 없어 버튼을 그리지 않는다. 로그인에 쓰는 REST API 키와는 다른 키다.

### 3. 글자 대비 점검(WCAG 2.1 AA)
- 기준: 본문 4.5:1, 큰 글자(24px 이상 또는 굵은 18.66px 이상) 3:1.
- 도구 `cr-audit.mjs`(헤드리스 Edge, 390px): 화면마다 글자 요소의 색·크기·굵기를 모으고, 글자를 투명하게 만든 화면을 한 번 더 찍어 **글자가 놓인 픽셀의 실제 바탕색**(그림·그라데이션·겹친 요소 포함)으로 대비를 잰다. 미달로 나온 글자는 그 요소만 투명하게 바꿔 다시 찍어 확인한다(실제로 그려진 글자인지, 바로 밑 바탕).
  - 세지 않는 것: `aria-hidden` 장식, 꺼진 버튼, 접힌 `details` 안, 넘쳐서 잘린 부분, 뒤집힌 카드의 뒷면처럼 그려지지 않은 글자, 열린 메뉴·시트 뒤의 어둡게 가려진 화면.
  - 검사한 화면: 사이트맵의 모든 주소(블로그·안내·소개·약관은 밝은 화면·어두운 화면 둘 다) + 입력 뒤 화면(선생님 22명 미리보기, 손님 일주 60가지 색 미리보기, 결제 판, 주문 화면, 리포트 8종 전체 보기, 내 캐릭터 카드, 케미 카드, 메뉴·시트 열림).
- 결과(같은 도구로 수정 전 832a067 과 수정 후를 각각 잰 값):
  | 구역 | 화면 수 | 수정 전: 검사한 글자 요소 | 수정 전: 미달 | 수정 전: 미달 있는 화면 | 수정 후: 검사한 글자 요소 | 수정 후: 미달 |
  |---|---|---|---|---|---|---|
  | 홈·궁합·기타 | 5 | 597 | 97 | 5 | 652 | 0 |
  | 이용안내·소개·약관·개인정보 | 9 | 524 | 3 | 3 | 524 | 0 |
  | 블로그(밝은·어두운) | 142 | 14,156 | 142 | 80 | 14,156 | 0 |
  | 선생님 목록·상세 | 25 | 3,855 | 89 | 24 | 3,860 | 0 |
  | 토정비결 상세·해·미리보기 | 5 | 1,276 | 16 | 5 | 1,282 | 0 |
  | 토정 띠 12 | 12 | 3,972 | 2,604 | 12 | 3,972 | 0 |
  | 토정 괘 144 | 144 | 15,262 | 5,616 | 144 | 15,262 | 0 |
  | 도감 상세 60 | 60 | 10,640 | 3,603 | 60 | 10,640 | 0 |
  | ask·정적 메뉴 | 8 | 392 | 3 | 3 | 392 | 0 |
  | 미리보기 결과(상품별) | 22 | 7,238 | 1,155 | 22 | 7,385 | 0 |
  | 미리보기(손님 일주 60색) | 60 | 18,750 | 2,507 | 60 | 19,137 | 0 |
  | 결제 판·주문 화면 | 5 | 880 | 34 | 5 | 973 | 0 |
  | 리포트 | 9 | 5,499 | 549 | 9 | 5,590 | 0 |
  | 도감 목록 | 1 | 244 | 39 | 1 | 244 | 0 |
  | 결과 공유 화면(18차에 생긴 화면) | 6 | - | - | - | 170 | 0 |
  | **합계** | 507 → 513 | **83,285** | **16,457** | **433** | **84,239** | **0** |
  - 수정 전 미달 16,457개는 검사한 글자 요소의 19.8%, 화면 507개 가운데 433개에 있었다. 수정 후는 화면 513개·글자 요소 84,239개에서 미달 0, 검사 오류 0.
  - 화면 수가 6개 늘어난 것은 새로 생긴 공유 화면이다. 글자 요소 수가 조금 다른 것은 공유 버튼이 붙고 사이트 이름이 길어졌기 때문이다.
- 원인과 고친 방법:
  | 원인 | 보이던 모습 | 고친 방법 |
  |---|---|---|
  | 종이 색(짙은 갈색) 글자가 남색 바탕에 그대로 놓임 | 도감 상세 본문 60쪽(1.18:1), 토정 괘 144쪽의 총운 앞부분(1.2:1) | 본문을 종이 판 안으로(`.prose` 에 종이 바탕, 괘 화면은 `chap paper`) |
  | 흰 칸에 밝은 글자 | 토정 괘·띠 화면의 괘 목록 칸(1.16:1) | 남색 칸 + 밝은 글자 |
  | 테마의 "버튼 글자는 흰색" 규칙이 금색 버튼을 덮어씀 | "리포트 열람하기", "결제하고 전체 보기"가 금색 위 흰 글자(1.5:1) | 금색 버튼은 짙은 글자 |
  | 기본 버튼 그라데이션 끝색이 밝음 | 흰 글자 3.0:1 (모든 화면의 기본 버튼, 하단 고정 버튼) | 양 끝을 짙게(`--cta1 #2a5fd8`, `--cta2 #0e7a90`) |
  | 캐릭터·선생님 팔레트를 글자색·흰 글자 바탕으로 그대로 씀 | 선생님 카드의 이름·가격·분류 칩, 도감 카드의 간지, 구분 버튼 | `paletteStyle`·`tVars` 가 '읽히는 값'으로 바꿔 내보냄(`src/pages/contrast.js` 의 `ink`). 색상은 그대로, 밝기만 조정. 원래 색은 `--c-raw` |
  | 오행 색을 글자색으로 그대로 씀 | 사주 기둥의 한자(토·금), 오행 막대의 이름·단계 | `EL_INK`(작은 글자), `EL_BIG`(큰 한자) |
  | 종이 위 흐린 글자가 조금 모자람 | `--muted` #77695b 4.3~4.4:1 | #675a4d |
  | 사진·그림 위 글자 | 상세 히어로 아래 배지 목록·안내 문구, 토정 패의 글자, 여정 지도 글자 | 짙은 반투명 판(배지·안내), 밝은 반투명 칩(패·지도) |
  | 연출 카드의 흐린 갈색·인장 글자 | 십신·12운성·"封" | `dark.css` 에서 색만 덮어씀(연출 파일은 손대지 않음) |
  | 홈 인물 띠의 뒤쪽 이름표가 흐리게 겹침 | 움직임을 끈 화면에서 뒤쪽 이름표까지 모두 보임 | 이름표는 앞쪽에 있을 때만, 흐려지는 것은 사진만 |
  | 카카오 로그인 버튼 | 노란 바탕에 흰 글자(1.28:1) | 짙은 글자 |
  | 블로그·안내·소개·약관(밝은 화면) | 로고 그라데이션 3.4:1, 흐린 글자 4.4:1, 어두운 화면의 고른 분류 칩 2.2:1 | 로고는 밝은 화면에서 짙은 색, `--muted` #63636b, 칩은 바탕에 맞는 글자색 |
  | ask(어두운 화면) | 연보라 바탕 위 흰 글자(2.8:1) | `--on-brand` 글자색 |
- 유지 규칙:
  - 팔레트·오행 색을 글자나 흰 글자의 바탕으로 쓸 때는 원래 값을 직접 쓰지 말고 `paletteStyle`·`tVars`·`EL_INK`·`EL_BIG`·`ink()` 를 거친다.
  - 남색 바탕에 놓는 블록에 종이 색 변수(`--ink`)를 쓰지 않는다. 종이 색 글자는 종이 판(`.paper`·`.panel`·`.pg`·`.prose`) 안에서만.
  - 사진 위에 글자를 올릴 때는 판을 깐다(그림자만으로는 모자란다).
  - `dark.css` 의 `.dk` 로 시작하는 규칙은 화면 안 `<style>` 과 `report-premium.css` 보다 우선하게 하려는 것이다.
- 재지 못한 것: 오늘의 운세 결과 화면(카카오 로그인 필요. 같은 부품인 운세 판·캐릭터 카드·공유 버튼은 다른 화면에서 검사됨), PC 폭(390px 만 검사), 마우스를 올렸을 때·눌렀을 때의 색, 영상 위 자막.

### 판 번호
`DARK_V` 7→8, `pinda-card.js?v=3`→`4`, `SHARE_V = 1`(새로), `OG_T_V` 1→2, 도감 `OG_VERSION` 3→4, `OG_HOME_V = 2`(새로).

### D1
`npx wrangler d1 execute pindaai --remote --file=migrations/20261122_share_cards.sql` (표 2개 추가: `share_cards`, `share_stats`. 기존 표는 건드리지 않는다. 배포 전에 실행해야 공유 링크가 만들어진다. 실행 전에는 공유 버튼의 "공유하기·링크 복사"가 오류 문구를 보이고, 이미지 저장만 동작한다.)

### 점검
- `test-v18`(78항목): 이름(화면 16종·구조화 데이터·manifest·공유 그림·메일·결제 상품명), 공유 버튼 6곳, 공유 링크·화면·이동·집계, 개인정보가 없는지, 대비 규칙.
- 기존 점검 기대값 갱신: 새 이름(test-v9b·v10·v13·v14·teachers·tojeong-site), 공유 버튼(test-revamp), 블로그 본문 비교는 틀이 넣는 사이트 이름만 빼고 견줌(test-v17).
- `cr-audit.mjs`(대비 전수), `shot18.mjs`(390px 화면: 도감 상세 본문, 공유 버튼, 공유 화면, 요약 카드 그림 3종).
- 실제 휴대폰에서는 확인하지 못했다(카카오톡 인앱 브라우저의 공유창·이미지 저장 동작 포함).


## 19차: 가격은 결제 판에서만 · 로그인하고 구매(휴대폰 번호 없음, 내 리포트) · 카드형 본문과 읽는 재미 · 장별 의견 · 신살 삽입 (18차 배포 e69e0f0 다음 작업)

### 1. 가격은 결제 판 안에서만

- 원칙: **구매하기를 누른 뒤 열리는 결제 판(상품 고르기·금액 내역) 밖에는 금액 0건.** 홈·목록·상세·배너·목차·추천 카드·미리보기 결과·리포트·내 리포트 모두 해당. 검색용 JSON-LD(`offers.price`)는 그대로 둔다.
- 예외 한 곳: 결제를 마친 주문 화면의 결제 내역 줄(`구매해 주셔서 고맙습니다. 결제 날짜 · 금액`). 구매자 본인의 영수 정보라 남겼다.
- `src/pages/noprice.js` `noprice(text)`: 카피 원문(`cro.json`·`cro-common.json`)은 고치지 않고 화면에 낼 때 금액 구절만 뺀다. "… · 19,800원" → 금액만, "○원에 " → 그 낱말만, 금액을 적은 문장이 따로 있으면 그 문장을 뺀다.
- 하단 바: 선생님 이름 + 행동 문구("무료로 내 사주 보기" → 미리보기 뒤에는 카피의 `ctaBar`). 구매 버튼은 `○○ 풀이 구매하기`(`cro.js posterCopy().ctaPay`), 묶음은 `리포트 N종 묶음 구매하기`.
- 목록·홈 카드는 금액 대신 `첫 풀이 무료`(`teachers.js freeTag`), 추천 카드는 `첫 풀이 무료 →`.
- 일반형 미리보기(묶음·추가 1인)와 주문 화면의 추가 구매는 `구매하기`(`data-buy-open`)를 눌러야 금액이 든 칸(`data-buy-box`)이 열린다.
- 점검: 공개 327쪽의 HTML(스크립트 제외, 메타·속성 포함)에서 `\d,\d{3}원` 0건. 미리보기 25종 × 로그인 전·뒤 × 화면 2종 = 100개에서 결제 판 밖 0건.

### 2. 로그인하고 구매 · 휴대폰 번호 없음 · 내 리포트

- 구매(`/api/report/order`, 추가 구매 포함)는 로그인한 회원만. 로그인 전에는 `401 login_required`. 운영자 테스트 키 주문(결제 없음)만 예외.
- 결제 판: 로그인 전에는 로그인 안내(`report-view.js loginGate`: 카카오 먼저, 구글 보조, 금액·주문 폼 없음). 로그인 주소는 `/api/auth/<kakao|google>/start?returnTo=<지금 화면>`.
- 이어 가기: 로그인 버튼을 누르면 입력한 사주 정보·고른 상품을 `sessionStorage['pinda_resume']`(30분)에 적어 두고, 돌아오면 폼을 다시 채워 미리보기를 돌리고 결제 판을 연다(`pinda-report.js`, `pinda-poster.js`). 한 번 쓰면 지운다.
- 휴대폰 번호: 받지도 저장하지도 않는다. 주문 폼·동의 문구·개인정보처리방침에서 뺐고, 요청에 `phone` 이 와도 버린다. 페이앱 JS 결제창에는 `recvphone: ''`. 안내 한 줄은 `report-view.js PAY_NOTE`. 질문권(지금은 판매 숨김, `worker.js /api/pay/request`)도 번호를 받지 않고 형식용 대체 번호만 보낸다(`ask.html` 의 번호 칸 삭제).
- 주문과 회원: 주문의 `data.uid`(JSON)에 회원 식별값을 적는다. 표 구조는 그대로. `report-lib.js reportStore().byUser(uid)`.
- 내 리포트 `/my`(`renderMyPage`, noindex): 결제된 내 주문 목록. 메뉴(☰·위쪽)에 추가(`menu.js`, `layout.js NAV`). 재열람 링크(`/report/<주문>?k=`)는 그대로 쓸 수 있다.
- 예전(로그인 전) 주문 잇기: 주문 화면에서 로그인한 사람이 `내 리포트에 담기` → `POST /api/report/claim`(재열람 링크의 서명 필요, 이미 이어진 주문은 다른 계정이 못 가져감).
- 카카오 동의 항목: 코드는 닉네임만 쓴다(`worker.js` 카카오 로그인에서 이메일을 저장하지 않음, `scope` 는 지정하지 않음). 콘솔 설정은 아래 '운영자가 할 일'.
- 개인정보처리방침(`public/privacy.html`): 리포트 구매 항목에서 휴대폰 번호 삭제, 카카오는 회원번호·닉네임만, 페이앱 위탁 항목 수정, 장별 의견 항목 추가. **개정 날짜(11월 23일)가 실제 배포일과 다르면 79행 날짜만 고친다.** 약관(`tools/build-blog.mjs` → `terms.html`)에 "구매는 로그인한 회원만 · 내 리포트" 한 줄.
- 예전 주문에 남은 번호: 보관 기간이 끝나면 지워진다. 바로 지우려면 `migrations/20261123_report_orders_uid.sql` 끝의 주석 명령(선택).

### 3. 카드형 본문(블록 글자는 그대로)

- `report-view.js`: `sectionHtml`(4단 구분), `chapterBody`(장 본문), `basisChips`(근거 칩), `checklist`, `tipsDeck`(맺음 쪽 처방 모음). 무료 미리보기 1장(`poster.js`)도 같은 함수를 쓴다.
- 4단: 문단이 4·5개인 섹션(편지·한마디·대체 문장 제외)을 근거 상자(`sx-why`) → 해석(`sx-read`, 2~3문장씩) → 장면 말풍선(`sx-scene`, "이런 장면, 익숙하지 않나요?") → ✓ 체크 목록(`sx-do`)으로 그린다. 해 볼 일 문장은 끝맺음(`ACTION`: 하세요·하셔요·하시오·하게·해 보세·하렴 …)으로 찾고, 이유를 적은 문장은 바로 아래에 이어 둔다. 순서와 글은 그대로.
- 카드 묶음(`swp`, 옆으로 넘김): 같은 종류의 섹션이 셋 이상일 때만. 2027 월별·계절, 10년 대운, 분야별, 궁합의 말 통하는 결·부딪히는 지점(네 단을 카드 넉 장으로), 처방 모음. 나머지 장은 세로. 동작은 `pinda-poster.js swpInit`(점·이전/다음·위치 표시·키보드), 인쇄할 때는 세로로 펼친다.
- 일주 캐릭터 그림은 이름표가 붙은 작은 표시(`mc-i`)뿐이라는 12차 규칙 유지(말풍선 얼굴은 선생님 사진만).
- 점검: 리포트 8종에서 블록 본문의 모든 문장이 화면에 그대로 있다(빠지거나 바뀐 문장 0, `test-v19 [3]`).

### 4. 읽는 재미

- **쉬운 말 풀이**: `content/glossary.json`(50개: 용어·한자·한 줄 쉬운 설명·비유) → `node src/ilju/sync-data.mjs` → `public/js/glossary.gen.js`(`window.PINDA_GLOSS`). 화면 동작은 `public/js/pinda-read.js`: 장마다 용어가 처음 나온 곳을 `<span class="glt">`로 감싸 점선 밑줄을 긋고, 누르면 아래에서 설명 시트(`.gls`)가 올라온다(Esc·바깥·✕ 로 닫힘). 본문 글자는 바꾸지 않는다.
  - 일상어와 겹치는 낱말은 `in: "basis"`(근거 줄·근거 상자에서만), `not`(뒤 글자), `nb`(앞 글자)로 거른다. 예: "상관없이", "일주일", "3일간", "세운 계획", "식상한", "비겁한".
  - 클래스 이름은 `glt` 다. `gl` 은 강약 게이지 눈금에 이미 쓰고 있어 겹치면 안 된다.
- **한 줄로 말하면**(`keyQuote`·`quoteCard`): 장 맨 위. 해석 문단에서 25~40자 문장을 먼저 고르고(없으면 16~46자), 문장은 본문 그대로.
- **장별 작은 스탯**(`fun.js miniStats`): 그 장의 근거 줄에 나온 십신(군)을 세 개까지, 그 사람의 비중·구간·Lv(`statLv` = 위쪽 십신군 그림과 같은 셈)로. 큰 그림이 있는 장과 두 사람 리포트, 무료 미리보기에는 붙이지 않는다.
- **오늘 해볼 것 1가지**(`missionCard`): 장 끝. 그 장 처방에서 처음 나오는 해 볼 일 한 문장(70자 이하) 그대로. `해 볼게요` 버튼은 이 기기에만 기억한다(`localStorage`).
- **자미두수 명반 틀**(`fun.js ziweiBoard`): 12궁 원형 판 + 누른 궁의 설명. `rep.ziwei` 가 있으면 리포트에 한 쪽(`자미두수 · 열두 궁 명반`)으로 붙고, 없으면 아무것도 그리지 않는다. 지금은 엔진 값이 없어 화면에 나오지 않는다. 받는 모양:
  `{ title?, owner?, note?, palaces: [12개 { name, branch?, stars?: [], minor?: [], tag?: '명궁'|'신궁'|'', desc?, read? }] }` (차례는 준 순서대로 시계 방향, 맨 위가 첫째). 엔진 쪽에서 `report-lib.js` 의 리포트 객체에 `ziwei` 를 넣어 주면 된다.

### 5. 장별 의견(👍/👎)과 블록 집계

- 화면: 결제해 열람한 리포트의 장 끝마다 `내 얘기 같아요 👍 / 아니에요 👎`(`fun.js fbBar`). 아니에요를 누르면 사유 칩(너무 일반적·내 상황과 다름·어려운 말·너무 길어요)과 한마디(100자) 칸이 열린다. 토정비결(괘 글)은 대상이 아니다.
- `POST /api/report/feedback` `{ id, k, no, ch, vote: 1|-1, reasons[], note }`: 재열람 링크의 서명이 맞고 열람을 시작한 주문만. 같은 주문·상품·장은 한 줄(다시 누르면 바뀜).
- 저장(`src/pages/feedback.js`, 표 `report_feedback`): 주문번호의 일방향 변환값(24자), 상품, 장 번호, 그 장에 실제로 쓰인 블록 키, 계산값 요약(일주·월지·강약·용신·격 등 조건 키만), 👍/👎, 사유, 한마디. 생년월일·이름·주문번호 원문·본문은 저장하지 않는다. 한마디는 365일 뒤 지운다.
- 노출 수(`report_block_stats`): 리포트를 처음 열람할 때 그 리포트에 들어간 블록마다 +1. 블록 키는 리포트 섹션의 `k`(이번에 추가).
- 표가 없으면(마이그레이션 전): 리포트는 그대로 열리고 의견 버튼만 숨는다.
- 관리자(`/admin` → 블록 피드백): 블록 키별 노출·👍·👎·👎 비율(👎 ÷ 노출)·사유, 노출 20 이상을 👎 비율 높은 순으로. `노출 20 미만도 보기`, `테스트 주문 보기`, `CSV 내려받기`(`/api/admin/feedback.csv`). 최근 한마디 30건.
- `node tools/feedback-rewrite.mjs`: 운영 D1 에서 같은 집계를 읽어 `docs/revamp/FEEDBACK-QUEUE.md`(👎 비율 상위 블록, 원고 파일·본문·사유·한마디)를 만든다. 읽기만 한다. 시험은 `--local --test --min 1`. 다시 쓰는 일은 그 목록을 보고 사람(또는 글 담당)이 한다.

### 6. 신살 블록 · 도화 판정

- 글은 `content/blocks/sinsal.json`, 판정은 엔진 `src/report/features.js sinsalOf`(역마·화개·도화는 연지·일지 기준, 천을귀인·문창귀인은 일간 기준). 넣는 곳은 `report-lib.js addSinsal`.
- 평생 계열(평생·덕유산 은하선생): 5장(성격의 강점과 보완점) 끝에 있는 신살 최대 2개(있음 + 자리 블록), 하나도 없으면 '모두 없음' 1개.
- 주제별(있는 것만, 최대 2개, 없으면 넣지 않음): 연애·재회·궁합 = 도화·천을귀인 / 직업·진로 = 역마·문창·화개 / 재물 = 역마·천을귀인 / 자녀 = 문창·화개 / 2027 = 역마. 성격·적성을 다루는 장 끝(`ch5` → `ch8` → `kid.temper` → `ch6` → `ch3` → `ch4` → `y2` → `y5` 순으로 처음 있는 장, 무료로 여는 1장은 제외). 궁합은 `서로에게 나는 어떤 사람`(g5) 끝에 사람마다 1개씩 '있음' 블록만. 마음(관계)·산막 동행에는 넣지 않는다.
- 근거 줄은 그 사람의 글자로 적는다(예: `화개 있음 · 연지 申 기준 · 시지 辰`).
- 결제 전환 카피의 도화 규칙(`cro.js dohwaOf`)도 같은 기준으로 맞췄다(전에는 일지·연지가 子午卯酉인지만 봄). `{{dohwaPos}}` 는 이제 연지·월지·일지·시지가 될 수 있다(카피 담당: `cro-common.json` placeholders 설명 줄만 옛 설명).

### 판 번호

`DARK_V` 10 · `pinda-report.js?v=7` · `pinda-poster.js?v=4` · `pinda-read.js?v=1` · `glossary.gen.js?v=1`(용어를 고치면 `report-view.js GLOSS_JS` 의 숫자를 올린다).

### D1 (배포 전에 실행)

- `migrations/20261123_report_feedback.sql`: 장별 의견 표 2개. 실행하지 않으면 의견 버튼이 보이지 않는다(리포트는 정상).
- `migrations/20261123_report_orders_uid.sql`: 내 리포트 조회용 색인(선택, 없어도 동작).

### 운영자가 할 일

- 카카오 개발자 콘솔: 내 애플리케이션 → 카카오 로그인 → Redirect URI 에 `https://saju.pinda.kr/api/auth/kakao/callback` 이 있는지, 동의항목에서 닉네임만 '필수 동의'이고 이메일·전화번호 등은 '사용 안 함'인지 확인. (운영에서 `/api/auth/kakao/start` 는 카카오 로그인 화면까지 정상으로 넘어간다. 동의 화면의 항목은 로그인해야 보인다.)
- 페이앱 결제창은 번호 없이 열린다. 결제 수단에 따라 페이앱이 직접 번호를 물을 수 있다(우리에게 오지 않음). 실결제 1건으로 확인.

### 점검

- `test-v19.mjs` 39/0(가격 숨김 5 · 로그인 구매 9 · 카드형 3 · 읽는 재미 7 · 장별 의견 9 · 신살 4 · 로컬 서버 2). 예전 묶음(v8~v18, revamp, teachers, ask, tojeong-site, fx)은 19차에 일부러 바꾼 기대값(구매 버튼 문구·번호 칸·메뉴 9줄·도화 규칙)만 고쳐 모두 통과.
- 390px 캡처: 상세 첫 화면(금액 없음), 로그인 안내, 결제 판, 카드형 장, 카드 묶음, 쉬운 말 풀이 시트, 오늘 해볼 것·의견, 신살 블록, 명반 틀(예시 값), 관리자 표. 가로 넘침 0.
- 글자 대비(18차 도구에 시험용 로그인과 새 화면을 더한 `cr-audit19.mjs`, 390px): 19차에 바뀐 화면 166개(홈·목록·상세 25, 미리보기 뒤 22, 손님 일주 60색, 결제 판·주문·추가 구매, 리포트 9종, 공유 6, 로그인 안내·내 리포트·쉬운 말 풀이 시트·의견 사유·명반 틀 등 새 화면 12) 글자 요소 약 6만 개. 처음 9건 미달(리포트의 긴 근거 줄 앞머리 "근거", 4.2:1) → 색을 짙게 고친 뒤 0건. 바뀌지 않은 도감 상세·토정·블로그는 표본 25화면 0건.
- 다른 담당의 작업이 같은 폴더에 섞여 있다(자미두수 인물 `jami`, `content/blocks/ziwei.json`, `src/engine/ziwei.js` 등). `jami` 는 아직 리포트가 만들어지지 않아(`not_ready`) 예전 묶음 v8·v10·v12·v13·v14 의 인물 수·제목 길이·전 상품 점검이 그 인물 때문에 실패한다. 19차 범위의 실패는 없다.

### 남은 일

- 실제 기기 확인(카카오 인앱 포함): 로그인 → 같은 화면으로 돌아와 결제 판이 열리는지, 페이앱 결제창이 번호 없이 열리는지.
- 자미두수: 엔진(`src/engine/ziwei.js`)이 값을 내려주면 `rep.ziwei` 연결과 궁 설명 글.
- 용어 사전에 신살 이름(역마·화개·천을귀인·문창귀인)은 넣지 않았다(50개 한도, 블록 첫 문단이 뜻을 설명한다).
- 카피 담당: `cro.json` 의 `cta.pay`(금액이 든 버튼 문구)는 이제 쓰지 않는다. `cro-common.json` 의 `dohwaPos` 설명 줄.


## 19차 추가: 자미두수 연결(자미선인 판매 열기) · 산 이름 빼기 · 반말 금지 · 블로그 상단 배너 · 말하는 영상 자리

위 19차와 같은 배포에 들어간다(기준 e69e0f0, 아직 커밋·배포 전).

### 7. 자미두수 연결 (자미선인 판매 중)

- 엔진·특징·블록은 읽기만 한다: `src/engine/ziwei.js`(`buildZiwei`), `src/report/ziwei-features.js`(`ziweiFeaturesOf`), `content/blocks/ziwei.json`(175블록). 이 세 파일은 담당이 따로 있다.
- 조립은 `src/pages/report-lib.js`:
  - `ziweiParts(person, now)` → `{ S: 장 번호 → 섹션들, board: 명반 그림 자료 }`. 태어난 시간이 없거나 계산하지 못하면 null.
  - `buildZiweiReport(t, r, now)`: 12장(`zw.1`~`zw.12`), `free: 2`(명반 그림 + 명궁 풀이까지 무료), `rep.ziwei = board`.
  - 엔진 키 → 블록 키: 명궁 한 별 `zw.ming.<대표 별>`, 쌍성이면 `zw.ming.with.<보조 별>` 추가, 주성이 없으면 `zw.ming.공궁` / `zw.gung.<궁>.공궁`, 오행국 `zw.guk.<오행>`, 신궁 `zw.shin.<궁>`, 명궁 사화 `zw.sahwa.ming.<록·권·과·기>`, 대한 `zw.daehan.<궁>`, 2027 유년 `zw.y27.ming.<궁>` + `zw.sahwa.y27.<록·기>`, 편지 `zw.letter.<대표 별>`.
  - 빈칸은 `zwFill` 이 채운다: `name` + 자미 전용 5종(`mainStar` `borrowStar` `sahwaStar` `gung` `daehanAge`). 별·궁 이름 뒤 조사(와/과, 은/는, 이/가, 을/를, 로/으로)는 받침에 맞춘다.
  - 블록 없이 코드가 쓰는 문단은 둘뿐이다: 명궁에 사화가 없을 때(`zw.hua.ming.none`), 성별이 없거나 첫 대한 전일 때(`zw.daehan.nogender` / `zw.daehan.before`).
- 태어난 시간이 꼭 필요하다(30분 보정 없음). 없으면 `time_required`: 미리보기는 422, 주문·추가 구매·묶음 주문(`needsTime`, `report-routes.js`)은 결제 전에 막는다. 상세 폼 아래에 "태어난 시간을 꼭 넣어 주세요" 안내(`poster.js`).
- 23시대 출생은 명반 아래에 "자미두수는 다음 날 자시로 봅니다" 를 적는다.
- 평생 리포트: 태어난 시간이 있을 때만 맨 끝에 선택 장 `zw.x` "자미두수로 한 번 더 보기"(`opt: 1`). 상세 목차·미리보기 잠긴 목록·샘플에는 세지 않는다.
- 미리보기의 잠긴 목록은 무료 장 수에 맞춰 번호와 한 줄 소개를 장 번호로 찾는다(`poster.js`: 자미선인은 3번부터).
- `teachers.js`: `NOT_READY = new Set()`. 준비 중으로 되돌리려면 여기에 id 를 넣는다(상세는 `noindex, follow`, 주문은 `not_ready`).
- 검색 문구: `content/seo/teachers.json` 의 `jami`. 이 파일을 다른 작업이 통째로 덮어써 항목이 두 번 빠진 일이 있어, `src/pages/seo.js` 의 `SEO_FALLBACK.jami` 에 같은 제목·설명·본문을 넣어 두었다(원본을 고치면 같이 맞춘다).
- 검사: `tools/test-report.mjs` 의 블록 정적 검사가 자미 블록을 알아보게 했다. `ZW_VARS`(zw.* 블록에서만 허용하는 빈칸 5종), `zwFamily`(한 리포트에 하나만 나오는 묶음: char·ming·ming.with·guk·shin·gung.<궁>·daehan·y27.ming·letter). 전에는 사주용 허용 목록만 있어서 "허용 목록 밖 빈칸 63건", "블록 간 같은 문장 40건"으로 잡혔다(63건 = mainStar 28 + daehanAge 12 + sahwaStar 8 + gung 8 + borrowStar 7, 40건은 모두 같은 묶음 안의 대안 블록끼리). 지금은 둘 다 0건, 판정 통과.
- 1,000건(음력 143, 23시대 152, 성별 없음 166)을 돌린 결과: 오류 0, 빈 장 0, 안 채워진 빈칸 0, 한 리포트 안의 같은 문장 0, 조사 어긋남 0. 글자 수 5,226~6,752.
- 쓰이지 않는 블록 9개(고칠 것은 아님, 콘텐츠 담당 참고): `zw.ming.with.<자미·천기·태양·무곡·천동·염정>`(쌍성에서 이 여섯 별은 늘 대표 별이라 보조 자리에 오지 않는다), `zw.daehan.명궁`(첫 대한이라 15세 이하에서만 나온다), `zw.sahwa.y27.<권·과>`(11장은 화록·화기 둘만 쓴다. 문서의 "최대 2개" 기준).

### 8. 선생님 이름에서 산 이름 빼기

- 화면에 보이는 이름은 [호] + [칭호]다(예: 연화보살, 금곡보살, 자미선인). 표는 `docs/revamp/NAMES.md`.
- 일괄 치환 도구 `tools/rename-teachers.mjs`(`--check` 는 남은 곳만 센다. 지금 0곳).
- 옛 주소(산 이름이 들어간 이름)로 들어와도 같은 선생님을 찾는다: `teachers.js` 의 `OLD_MT`.
- 공유 그림을 다시 만들었다(`tools/make-teacher-og.mjs --force`). `seo.js` `OG_T_V = 3`.

### 9. 반말 금지

- 선생님 대사와 화면 문구는 존댓말(해요체·하십시오체)만 쓴다. 캐릭터는 어휘와 비유로만 드러낸다.
- 코드 쪽: `report-ask.js` 프롬프트 두 곳(존댓말 필수, 하게체·하오체 금지), `report-lib.js` 대체 인사말, `tojeong-lib.js`·`tojeong.js`·`teachers.js`·`pinda-card.js` 의 고정 문구.
- 검사 도구 `tools/check-honorific.mjs`: 기본(코드 + 블록), `--content`(content/ 전체, 콘텐츠 담당이 넓힘), `--strict`(1건이라도 있으면 종료 코드 1). 지금 코드 65개 파일 0건, content 319개 파일 0건.

### 10. 블로그 유입 배너

- `tools/build-blog.mjs`: 글 제목·요약 바로 아래에 `aside.topcta`("무료로 내 사주 보기"), 글 끝에는 작은 글 링크 `p.botlink` 만 둔다. 예전 하단 큰 배너는 없앴다.
- 연결할 선생님은 `teacherFor(p)`: 제목 낱말 규칙(`T_RULES`) → 분류(`CAT_T`) → 오늘의 운세. 준비 중인 선생님으로는 보내지 않는다.
- 62편을 다시 만들었고 원고(본문)는 그대로다(`test-v17` 이 배너·링크를 뺀 본문을 비교).

### 11. 말하는 영상 자리

- `public/video/talk/<id>.mp4` 가 있으면 상세 첫 화면의 "인사 듣기"가 사진 자리에서 그 영상을 튼다(누를 때만, 소리 켬, 끝나면 사진으로). 없으면 `public/audio/teacher/<id>-hello.mp3`, 그것도 없으면 버튼이 나오지 않는다. `public/js/hero-fx.js`(1.3.0) `voice()` · `hasTalk()`.
- 리포트 첫 대화창의 선생님 얼굴에도 작은 ▶ 버튼이 붙는다(`public/js/pinda-read.js` `talkInit`).
- 목소리 파일(`public/audio/teacher/`)은 50개가 들어와 있어 지금은 목소리로 나온다. 말하는 영상(`public/video/talk/`)은 아직 없다(영상 담당). 시험에서는 `window.PINDA_VOICE = { talk: '/video/teacher/' }` 로 기존 영상을 가리켜 재생 → 끝 → 사진 복귀까지 확인했다.

### 판 번호 (최종)

`DARK_V = 11`, `HERO_V = 4`, hero-fx 1.3.0, `OG_T_V = 3`, `pinda-report.js?v=8`, `pinda-poster.js?v=4`, `pinda-read.js?v=2`, `glossary.gen.js?v=1`, `pinda-card.js?v=5`.

### 점검 (2026-11-23 00:40 기준)

- 자동 점검 15묶음 모두 통과: v19 49, v18 78, v17 15, v15 14, v14 22, v13 13, v12 14, v10 18, v9b 32, v8 24, revamp 84, teachers 67, ask 26, tojeong-site 19, fx 14.
- 인원 관련 기대값을 자미선인 판매에 맞춰 고쳤다: 인물 24명(신규 13), 판매 상품 23종, 공유 그림 27장.
- 블록 정적 검사(`node tools/test-report.mjs --no-write`): 판정 통과.
- 글자 대비: 바뀐 화면 17개(자미선인 상세·미리보기·리포트, 블로그 글, 평생 리포트 등) 글자 요소 8,781개 중 미달 0.
- 390px 화면: 가로 넘침 0(상세·미리보기·결제 판·리포트·내 리포트·블로그 글·자미선인).
- 배포 시험(dry-run): 13,280.35 KiB / gzip 2,574.74 KiB. `PAYMENT_ENABLED = "true"`.

### 남은 일 (추가)

- 위 19차 "남은 일"의 자미두수 줄은 끝났다(7번).
- 말하는 영상 파일이 들어오면 실제 파일로 "인사 듣기"를 한 번 확인한다(특히 아이폰 사파리의 소리 재생).
- `content/seo/teachers.json` 을 통째로 다시 쓰는 작업은 `jami` 항목을 지키는지 확인한다.
- 쓰지 않는 코드 정리: `report-lib.js` 의 `cleanPhone` import, `worker.js` 의 `normalizePhone`, `build-blog.mjs` 의 `postCta`.
- 시험용 주문(`REPORT_TEST_KEY`)은 로그인 없이 만들어진다(운영자 확인용으로 남긴 예외).
