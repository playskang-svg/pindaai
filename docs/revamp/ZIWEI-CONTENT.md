# 자미두수 콘텐츠 (2026-11-22)

사주핀다 AI(saju.pinda.kr)에 자미두수(紫微斗數) 풀이를 넣기 위한 선생님 1명, 문장 블록 175개, 장 구성안.
작성 시점에 `docs/revamp/ZIWEI.md`, `src/engine/ziwei.js`, `src/report/ziwei-features.js` 가 없었다. 키 규칙은 아래 "엔진 연결 가정"을 따랐고, ZIWEI.md 가 생기면 그 문서와 대조해 **키 이름만** 맞추면 된다(문장은 키와 무관).

산출물
- `content/blocks/ziwei.json` (블록 175개, 약 6만 8천 자)
- `content/personas/personas.json`, `content/personas/cro.json` 에 인물 `jami` 추가(기존 24명은 그대로)
- 이 문서

## 1. 신규 선생님: 백두산 자미선인 (`jami`)

- 형식: 명산 + 호 + 칭호 = 백두산 + 자미(자미두수의 자미성에서 딴 호) + 선인. 산 이름은 호일 뿐 "백두산에서 수행" 같은 경력은 쓰지 않는다(NAMES.md 규칙). 다른 인물과 겹치는 산 이름 없음(백두산 첫 사용).
- 충돌 확인(2026-11-22): 구글 완전일치 `"백두산 자미선인"` 결과 없음, 네이버 완전일치 결과 없음(상세검색 안내만 표시), `"자미선인"` 단독은 설화 속 자미궁 신선 용어(紫微仙人)와 커뮤니티 별명으로만 나오고 상호·무속인은 확인되지 않음. 가까운 상호로 '고산 철학관(자미두수 전문, 서울)', '백두철학관(울산)', '자미원(광명)'이 있으나 이름이 달라 채택. NAMES.md 와 같이 자동 조회 한계가 있으니 출시 전 사람이 한 번 더 검색할 것.
- 분류: 카테고리는 기존 `평생`에 두었다(`personas.json` 의 categories 배열을 건드리지 않기 위해). 자미두수 전용 카테고리 `자미두수` 신설은 사이트 담당이 정한다(제안: 홈 칩 1개 추가).
- 상품: `product.base = 'ziwei'`(신규, PRODUCTS/SPEC 등록 필요), 장 `zw.1`~`zw.12`. 가격 39,800원은 `personas.json` 의 `price`, `packages`, cro 의 `cta.pay` 에만 있고, 소개 카피·FAQ·SEO 에는 가격을 쓰지 않았다(결제 판에서만 노출).
- 묶음(실제 합계 기준, PERSONAS.md 2장 규칙 적용): 백두산 자미선인 + 계룡산 백운도인 79,600 → 69,800(9,800원 절약, 12%) / + 칠갑산 청파도사 109,400 → 99,800(9,600원 절약, 9%).
- 무료 범위: 명반 그림 + 명궁 주성 풀이 1장. cro `tocTeasers` 에서 `zw.1`(명반 그림과 별 캐릭터 카드)·`zw.2`(명궁 풀이)가 `free: true`, 첫 잠금 장 `secondChapter = 'zw.3'`.
- 말투: 노선비. 페이지 카피는 존댓말(해요체), story 의 따옴표 대사와 `zw.letter.*` 편지만 선비 말투(~하외다, ~시구려). 본문 블록은 중립 합쇼체.
- 카피: hero·story 5줄·curious 6·tocTeasers 12·cliffhanger 2·upsellAfter 2·seasonal·FAQ 3(마지막은 AI 가상 인물 고지)은 기존 형식 그대로. SEO 는 cro 의 신규 필드 `seo { title, description, body[3문단 736자] }` 로 넣었다(기존 인물에는 없는 필드).

### 이미지 프롬프트(생성하지 않음, 프롬프트만)
기본(노선비, personas.json `look` 과 같음):
```
Korean man in his early 60s with silver-gray hair tied in a neat topknot and a thin gray beard, wearing a dark indigo scholar robe (dopo) with faint silver constellation embroidery, holding an old hanji star chart of twelve palaces in one hand and a small brass compass in the other, calm gaze lifted toward the stars; deep navy night sky with delicate constellation lines and the Big Dipper glowing behind him, a faint snowy mountain ridge silhouette far below; photorealistic Korean editorial portrait, dark navy oriental backdrop with subtle cloud and lattice patterns, soft rim light, shallow depth of field, 3:4 vertical, no text, no logo, no watermark, fictional person
```
여선인 대안(은하선인과 겹치지 않게 머리·소품을 바꿈):
```
Korean woman in her early 60s with long silver hair in a low braid and a calm gaze, wearing a deep indigo jeogori and long skirt with a thin silver constellation line along the hem, holding a rolled hanji star chart and a small brass lantern, standing under a deep navy night sky filled with faint constellation lines, a distant snowy mountain ridge below; photorealistic Korean editorial portrait, dark navy oriental backdrop with subtle cloud and lattice patterns, soft rim light, shallow depth of field, 3:4 vertical, no text, no logo, no watermark, fictional person
```
OG·가로형이 필요하면 같은 프롬프트에서 `3:4 vertical` 만 `16:9 horizontal, person on the left third` 로 바꾼다.

## 2. 블록 `content/blocks/ziwei.json` (175개)

파일 형식: 최상위 `{ title, product:'ziwei', note, chapters{1..12}, blocks[] }`. 블록은 REPORT.md 5장과 같은 모양 `{ key, chapter, cls, voice, basis, parts[] | text, len }`. `chapter` 는 자미두수 리포트의 장(1~12)이다. `len` 은 줄바꿈을 뺀 글자 수(공백 포함).

| 키 | 개수 | 장 | cls | 분량(공백 포함) | 비고 |
|---|---:|---:|---|---|---|
| `zw.char.<별14>` | 14 | 1 | quip | 55~68 | 명반 그림 아래 별 캐릭터 카드 한 줄 |
| `zw.ming.<별14>` | 14 | 2 | main 4단 | 422~480 | 명궁 주성(단성 기준, 쌍성은 대표 별) |
| `zw.ming.with.<보조별14>` | 14 | 2 | main 4단 | 415~480 | 쌍성의 보조 별 연결 블록. 빈칸 `mainStar` |
| `zw.ming.공궁` | 1 | 2 | main 4단 | 415 이상 | 명궁 공궁. 빈칸 `borrowStar` |
| `zw.guk.<수·목·금·토·화>` | 5 | 3 | sub 4단 | 321~360 | 오행국(수이국~화육국) |
| `zw.shin.<명궁·부처·재백·관록·천이·복덕>` | 6 | 3 | sub 4단 | 324~332 | 신궁 위치(신궁은 이 6궁 중 하나) |
| `zw.gung.부처.<별14>` + `.공궁` | 15 | 4 | main 4단 | 416~448 | 배우자·가까운 관계 |
| `zw.gung.재백.<별14>` + `.공궁` | 15 | 5 | main 4단 | 435~459 | 돈 버는 결·쓰는 결 |
| `zw.gung.관록.<별14>` + `.공궁` | 15 | 6 | main 4단 | 419~474 | 일 |
| `zw.gung.천이.<별14>` + `.공궁` | 15 | 7 | main 4단 | 417~468 | 밖·이동 |
| `zw.gung.복덕.<별14>` + `.공궁` | 15 | 8 | main 4단 | 421~476 | 마음·즐거움·쉬는 법 |
| `zw.sahwa.ming.<록·권·과·기>` | 4 | 9 | main 4단 | 419~486 | 명궁에 사화가 있을 때. 빈칸 `sahwaStar` |
| `zw.daehan.<궁12>` | 12 | 10 | main 4단 | 415~474 | 현재 10년 대한이 놓인 궁. 빈칸 `daehanAge` |
| `zw.y27.ming.<궁12>` | 12 | 11 | main 4단 | 420~468 | 2027 유년 명궁이 본래 명반의 어느 궁에 겹치는지 |
| `zw.sahwa.y27.<록·권·과·기>` | 4 | 11 | main 4단 | 구간 안 | 2027 유년 사화가 들어올 때. 빈칸 `sahwaStar`, `gung` |
| `zw.letter.<별14>` | 14 | 12 | letter 3단 | 185~224 | 별의 편지(선인 말투). 명궁 주성 기준 |
| **합계** | **175** | | | 총 67,807자 | 의뢰서 항목 136개(명궁 14+연결 14+5궁 70+사화 8+대한 12+유년 12+공궁 6) + 보강 39개(char 14, guk 5, shin 6, letter 14) |

- 별 14: 자미·천기·태양·무곡·천동·염정·천부·태음·탐랑·거문·천상·천량·칠살·파군.
- 궁 12: 명궁·형제·부처·자녀·재백·질액·천이·노복(교우)·관록·전택·복덕·부모.
- 의뢰서의 "6궁 × 14 = 84" 는 명궁 14(`zw.ming.*`) + 5궁 70(`zw.gung.*`)으로 구성했다(명궁을 따로 두어 같은 내용을 두 번 쓰지 않음).
- 공궁 6: 명궁(`zw.ming.공궁`)과 5궁(`zw.gung.<궁>.공궁`). 주성이 없으면 대궁(맞은편 궁)의 별을 빌려 읽는 규칙(차성안궁)을 쓴다. 대궁 짝: 명궁↔천이, 부처↔관록, 재백↔복덕.
- 별 캐릭터 비유(블록 안에 모두 들어 있음): 자미=별무리의 임금님 / 천기=궁궐의 책사 / 태양=한낮의 해 / 무곡=곳간을 지키는 장군 / 천동=따뜻한 온돌방 / 염정=붉은 끈을 쥔 심판관 / 천부=궁궐의 안살림꾼 / 태음=달빛 아래 서재의 주인 / 탐랑=잔칫집의 만능 재주꾼 / 거문=말로 여는 큰 문의 열쇠 / 천상=도장을 맡은 재상 / 천량=처마 아래 대들보 / 칠살=전장의 선봉장 / 파군=새 길을 닦는 개척 공병대.
- 사화: 화록=흐름을 여는 풍요·인연, 화권=주도하고 밀고 나가는 힘, 화과=배움·평판·품위, 화기=한곳에 마음이 오래 머무는 집중과 매듭(숙제). 화기는 "나쁜 일"이 아니라 공들일 주제로 풀었다.
- 4단: 근거(별·궁·비유) → 해석(강점과 보완점) → 장면(일상 한 장면) → 처방(행동 1~2개). 느낌표 없음, 영문 없음, 중립 합쇼체.

### 엔진 연결 가정(ZIWEI.md 확인 필요)
| 항목 | 가정 | 비고 |
|---|---|---|
| 명궁 주성 | 한글 별 이름 14개 중 1개. 쌍성이면 **대표 별 1개 + 보조 별 1개** | 권장 규칙: 자미 계열 6성(자미·천기·태양·무곡·천동·염정)이 대표, 천부 계열 8성(천부·태음·탐랑·거문·천상·천량·칠살·파군)이 보조. 24가지 쌍성이 모두 계열이 다른 별끼리라 항상 성립한다. 이 규칙이면 `with` 블록은 8개만 쓰이고 나머지 6개는 예비. 반대로 고르는 규칙이어도 14개로 모두 대응된다 |
| 6궁 주성 | 궁마다 주성 1개(쌍성이면 대표 별만) | 6궁의 쌍성 보조 문장은 쓰지 않았다(명궁만 `with` 연결) |
| 공궁 | 주성이 0개일 때 `공궁`, `borrowStar` = 대궁 주성 이름(대궁도 비면 대궁의 대표 별 없이 `borrowStar` 를 비워 두고 해당 문장이 어색하면 대체 블록 사용) | 대궁 짝은 위 표 |
| 명궁 사화 | `zw.sahwa.ming.<록\|권\|과\|기>` 중 해당하는 것(최대 4개), 빈칸 `sahwaStar` = 사화가 붙은 별 | 어느 궁 천간 기준인지(생년 사화인지)는 ZIWEI.md 에 따른다 |
| 2027 유년 | `zw.y27.ming.<궁>` = 유년 명궁이 본래 명반 어느 궁에 겹치는지. `zw.sahwa.y27.<…>` 는 2027 정년(丁) 사화(태음 화록·천동 화권·천기 화과·거문 화기)가 들어오는 궁 `gung` 을 채워 사용 | 별 이름은 빈칸 `sahwaStar` 로 받는다 |
| 대한 | `zw.daehan.<현재 대한 궁>`, 빈칸 `daehanAge`(예: "34~43") | 숫자는 블록에 직접 쓰지 않음 |
| 오행국 | `zw.guk.<수\|목\|금\|토\|화>` (수이국·목삼국·금사국·토오국·화육국) | |
| 신궁 | `zw.shin.<명궁\|부처\|재백\|관록\|천이\|복덕>` | 신궁이 놓일 수 있는 6궁만 만들었다 |
| 빈칸 | `name` `mainStar` `borrowStar` `sahwaStar` `gung` `daehanAge` | 6개만 사용(REPORT.md 의 `name` 조사 규칙은 그대로) |
| 편지 | `zw.letter.<명궁 주성>`, 공궁이면 빌려 온 별 기준 | 말투는 선인 |

## 3. 리포트 12장 구성안 (`ziwei`, 39,800원)

| 장 | 제목 | 쓰는 블록 | 무료 |
|---:|---|---|---|
| 1 | 내 명반 한눈에 | 명반 그림(엔진이 그림) + `zw.char.<명궁 주성>` 별 캐릭터 카드 | 무료(그림) |
| 2 | 명궁: 내 안에 앉은 별 | `zw.ming.<주성>` (+ 쌍성이면 `zw.ming.with.<보조>`), 공궁이면 `zw.ming.공궁` | **무료 1장** |
| 3 | 신궁과 오행국 | `zw.guk.<국>` + `zw.shin.<신궁 궁>` | |
| 4 | 부처궁: 가까운 사람과의 결 | `zw.gung.부처.<별 또는 공궁>` | |
| 5 | 재백궁: 돈 버는 결과 쓰는 결 | `zw.gung.재백.<…>` | |
| 6 | 관록궁: 일하는 결 | `zw.gung.관록.<…>` | |
| 7 | 천이궁: 밖에서의 나 | `zw.gung.천이.<…>` | |
| 8 | 복덕궁: 마음이 쉬는 자리 | `zw.gung.복덕.<…>` | |
| 9 | 사화: 내 강점과 숙제 | `zw.sahwa.ming.<…>` (있는 것 최대 4개, 없으면 장 첫 줄 안내문을 코드가 생성) | |
| 10 | 대한: 지금 10년의 무대 | `zw.daehan.<현재 대한 궁>` | |
| 11 | 2027 유년: 올해의 무대 | `zw.y27.ming.<궁>` + `zw.sahwa.y27.<록·권·과·기>`(해당 궁이 있는 것 최대 2개) | |
| 12 | 별의 편지 | `zw.letter.<명궁 주성>` | |

- 시간 모름: 명반을 못 그리므로 상품 입력 단계에서 막거나 FAQ 안내(근처 시간대 두 곳 비교)로 처리한다. 그래서 사주식 `note.nohour` 블록은 만들지 않았다.
- 한 리포트 안에서 같은 별은 한 궁에만 앉으므로, 별 문장이 장 사이에서 겹치지 않는다.
- 연결 문장은 기존 `common.json` 의 `conn.neutral.*` 를 재사용하면 된다. 장 끝 한마디(`quip`)는 만들지 않았고, 12장의 편지가 인물 목소리를 맡는다.

### 평생 사주 리포트(계룡산 백운도인)에 '자미두수로 한 번 더 보기' 장을 넣을지: 제안
- **넣기를 권한다(선택 장 1개, 출생 시간이 있을 때만).** 이유: ① 평생 리포트 구매자에게 같은 계산 입력으로 곧바로 업셀 문을 열 수 있다(입력 마찰 0). ② 사주가 큰 그림이라면 자미두수가 영역별이라 "한 번 더 보는" 재미가 있다. ③ 별도 판매(39,800원) 상품과 겹치지 않게 맛보기 분량만 쓴다.
- 위치: 14장(행운 처방) 뒤, 편지 앞의 15장 자리로 넣고 기존 15장 편지는 16장으로 민다. 목차 번호 변경이 부담이면 `ch14b` 로 두고 표시 번호만 15로 한다.
- 구성(약 1,300~1,500자): `zw.char.<명궁 주성>`(카드) → `zw.ming.<주성>` 1개 → 해당하면 `zw.sahwa.ming.*` 1개 → `zw.daehan.<현재 대한 궁>` 1개. 마지막 줄은 코드가 만든 안내문 "나머지 영역(관계·돈·일·마음, 2027 유년)은 백두산 자미선인의 자미두수 리포트에서 이어서 볼 수 있어요" + 상세 링크. 문장은 위 블록을 그대로 쓰므로 추가 집필은 거의 없다.
- 조건: 시간 모름이면 장을 통째로 생략(대체 문장 없음), 사주 결과와 모순처럼 읽히지 않도록 장 첫 줄에 "사주와 자미두수는 다른 지도라 읽는 방식이 달라요" 한 줄(코드 생성)을 둔다.
- 주의: 평생 리포트 가격(39,800원)에 포함되는 맛보기이므로, 자미두수 리포트의 무료 범위(명궁 풀이 1장)보다 넓지 않게 한다(위 구성은 명궁 1 + 사화 1 + 대한 1 로 의도적으로 얇다. 사화·대한은 맛보기 사용 여부를 대표가 정한다).

## 4. 자체 검사 결과 (2026-11-22, `content/blocks/ziwei.json`)

node 스크립트로 검사했다(스크립트는 세션 임시 폴더에 있고 repo 에 넣지 않았다).

| 검사 | 기준 | 결과 |
|---|---|---|
| 키 중복·개수 | 위 표의 개수와 일치, 키 중복 없음 | 통과(175, 중복 0) |
| 4단 | main·sub 는 `parts` 4개 | 통과(147개) |
| 분량(공백 포함) | main 400~700 / sub 250~450 / quip 50~140 / letter 180~420 | 통과. main 최소 415, 평균 444, 최대 486 |
| 금지어 | tools/test-report.mjs `FORBIDDEN` 정규식(임신·질병·투자·합격·단정·공포·무속·가짜 권위) + 추가(이별·재회·수익·느낌표) | 위반 0 |
| 빈칸 | 허용 6종만 사용 | 위반 0 |
| 별 캐릭터 비유 | 단성·궁 블록마다 해당 별의 비유어 포함 | 통과(누락 0) |
| 말투 | 본문 문장 어미가 존댓말(`~니다/~세요/~요`)인지 | 통과(카드 14개는 "별 캐릭터는 '…'." 라벨 문장) |
| 같은 문장 | **같은 리포트에 함께 나올 수 있는 블록끼리** 같은 문장이 있는지 | 위반 0 |

같은 문장 검사 참고: 정의 문장("재백궁은 돈을 …보는 자리입니다", "유년은 …", "오행국은 …")처럼 서로 **한 리포트에 동시에 못 나오는** 블록 사이(같은 궁의 다른 별 5~15개, 오행국 5개, 신궁 6개, 유년 12개)에 같은 문장이 16종 있다. 한 리포트에는 그중 하나만 들어가므로 assemble.js 의 반복 제거(전체 리포트 12자 이상 같은 문장 제거)에 걸리지 않는다. 엄격히 전 블록 유일해야 한다면 해당 16문장을 블록마다 바꿔 쓰는 후속 작업이 필요하다.

## 5. 남은 일 / 주의

1. `docs/revamp/ZIWEI.md` 가 생기면 키 규칙(특히 쌍성 대표·보조 선택, 공궁의 대궁 별, 사화 별·궁 빈칸)을 대조한다. 이름이 다르면 `content/blocks/ziwei.json` 의 `key` 만 일괄 치환하면 된다.
2. 사이트 등록: `product.base 'ziwei'` 를 PRODUCTS·SPEC 에 등록, `personas.json` 상단 `note` 의 인물 수(24)와 PERSONAS.md 표·묶음 표 갱신(이번 작업 범위 밖), 카테고리 `자미두수` 신설 여부 결정, 이미지(`public/img/persona/jami.webp`, og) 생성.
3. 자미두수 해석 내용(별의 뜻·궁 의미·오행국·신궁·사화 설명)은 일반적으로 알려진 설명을 쉬운 말로 풀어 쓴 것이다. 출시 전 자미두수를 아는 사람의 내용 검수(특히 신궁 6궁 규칙, 오행국 대한 시작 나이, 2027 정년 사화)를 권한다. 학파마다 다를 수 있는 부분은 단정하지 않았다.
4. 질액궁 문장은 의료 판단이 아니라는 안내와 "불편함이 이어지면 전문가 상담" 문구를 넣었다. 결제 전 고지에도 "의료 상담 아님"을 둘 것.
5. 인물 사진은 AI 생성 이미지이며 상세페이지에 "AI로 만든 가상 인물" 표기를 둔다(기존 규칙).
