# 리포트 프리미엄 연출 붙이는 법 (PREMIUM-FX)

유료 리포트·무료 미리보기·토정비결 결과 화면을 "RPG 게임처럼" 보여 주는 연출 묶음입니다. 민화·한지 톤은 그대로 두고 연출만 게임풍입니다.
사이트 담당이 아래 **1번(두 줄 추가)** 만 하면 기존 마크업 그대로 대부분의 연출이 붙습니다. 토정비결 결과만 새 마크업 규격(4번)을 따르면 됩니다.

| 파일 | 내용 | 크기 |
|---|---|---|
| `public/css/report-premium.css` | 모양·애니메이션 (전부 `html.rfx` 아래에서만 동작) | 54KB (gzip 14KB) |
| `public/js/report-fx.js` | 동작·소리·글자 효과. 의존성·외부 주소 없음 | 59KB (gzip 20KB) |
| `public/demo/report-premium.html` | 가짜 데이터 데모(noindex). 로컬에서 `public` 폴더를 정적 서버로 띄워 `/demo/report-premium.html` | |
| `docs/revamp/FX-ASSETS.md` | 그림 소재 목록(있으면 자동 적용, 없으면 CSS 그림) | |

## 1. 연결 (사이트 담당 작업)

리포트 화면은 전부 `src/pages/report-view.js` 의 `pageOf()` 를 거치므로 두 군데만 고치면 됩니다.

```js
// src/pages/report-view.js
const SCRIPT = '/js/pinda-report.js?v=3';
const FX = '/js/report-fx.js?v=1';                                             // 추가
const head = `\n<style>${REPORT_CSS}</style>\n<link rel="stylesheet" href="/css/report-premium.css?v=1">`;   // link 추가
const pageOf = o => page({ inlineHead: head, scripts: [SCRIPT, FX], active: '/t', ...o });                   // FX 추가
```

`scripts` 를 따로 넘기는 두 곳에도 `FX` 를 넣습니다.

- `renderTodayPage`: `scripts: ['/js/pinda-card.js?v=3', SCRIPT, FX]`
- `renderHub`: `scripts: pay ? [PAYAPP_JS, SCRIPT, FX] : [SCRIPT, FX]`
- `renderTeacherPage` 는 `inlineHead: head + …` 라서 그대로 두면 됩니다.
- 토정비결 화면도 같은 `link` 한 줄과 `script` 한 줄을 넣습니다.

순서는 상관없습니다(`defer`). `report-fx.js` 는 `pinda-report.js` 를 건드리지 않고, 미리보기처럼 나중에 `innerHTML` 로 들어오는 조각은 스스로 알아챕니다(MutationObserver).

선택 사항:

- 첫 화면 깜빡임을 줄이려면 `<html lang="ko" class="rfx">` 처럼 서버에서 `rfx` 클래스를 미리 붙여도 됩니다. `rfx` 만으로는 아무것도 숨기지 않으니 스크립트가 죽어도 글은 다 보입니다. (`fx-on`, `fx-calm` 은 스크립트가 붙이는 것이라 서버에서 붙이지 않습니다.)
- 파일을 고치면 `?v=` 숫자를 올립니다.
- 리포트가 아닌 화면에는 넣지 않습니다(넣어도 해당 마크업이 없으면 설정 버튼도 뜨지 않음).

## 2. 마크업을 고치지 않아도 자동으로 붙는 연출

| 기존 마크업 (만드는 함수) | 붙는 연출 |
|---|---|
| `table.pt` (`pillarsTable`) | 표를 읽어 **사주 기둥 카드 4장**을 만든다. 한지 + 금박 테두리 + 붉은 인장, 천간·지지 큰 한자(오행 색). 카드가 내려앉고 → 빛 → 3D로 뒤집힘(연·월·시 순, 일주는 마지막). 손가락·마우스를 따라 기울고 빛이 지나감. `td.me`(일주) 카드는 금박이 흐르고 숨 쉬듯 빛남. 원래 표는 "표로 자세히 보기" 접힘 상자 안으로 들어감(인쇄 때는 자동으로 펼침) |
| `.viz` 안의 `.hb` 5줄이 목·화·토·금·수 (`elementBars`) | **오각형 레이더**(선이 그려짐) + 상생 방향으로 천천히 도는 화살표 고리 + **능력치 바**(차오름, 10칸 눈금, 숫자 카운트업, 오행 한자 아이콘, `Lv.`) |
| `.viz` 안의 `.hb` 가 비겁·식상·재성·관성·인성 (`groupBars`) | 특성 아이콘(比·食·財·官·印) + 능력치 바 |
| `.chap > h2` (`chapterHtml`) | 스크롤로 보일 때 장 제목이 **먹이 번지듯** 나타나고 붓 획이 그어짐, `N장` 은 붉은 인장으로 찍힘, 장 넘김 소리 |
| `.chap .sec` 의 `p` | 장의 **첫 문단은 타자기**(탭하면 즉시 완료), 나머지 문단은 **문장 단위로 빠르게 번지듯** 나타남 |
| `.sec p.rb` (근거) | 한자·십신·퍼센트·점수에 **금색 하이라이트가 지나감**, `33.2%`·`41점` 같은 숫자는 카운트업 |
| `.tsay` (`teacherSay`) | 화면 아래 **RPG 대화창**(초상 + 이름표 + 타자기 대사 + `다음 ▼`). 탭하면 넘김, 한동안 안 누르면 스스로 넘어가고 닫힘, 말풍선이 화면을 벗어나면 닫힘. 본문 말풍선은 "기록"으로 남음(대사가 끝나면 진해짐) |
| `article.report` 안의 `.chap[id]` + `nav.tabs` (`renderReport`) | 목차 탭 대신 **두루마리 여정 지도**: 장 = 길 위의 등불, 끝까지 읽은 장은 불이 켜지고 길이 이어짐, 지금 읽는 장 표시, `여정 43% · 3/7장`, 화면 맨 위 금색 진행 바. 모두 읽으면 **칭호 획득 팝업** + 본문 끝에 칭호 배지 |
| `ol.toc.lock` + 같은 `section` 의 첫 `.chap` (`previewFragment`) | 미리보기용 여정 지도(1장만 열림, 나머지는 봉인 표시). 잠긴 장 목록은 흐린 글줄 + 살짝 흔들리는 `封` 인장 |
| `form[data-report-order]` 가 든 `section` (`#pay`) | **봉인된 대문** 그림(문짝 + 흔들리는 봉인 부적). 결제 버튼은 금박 + 반짝임, 누르면 풍경 소리 |
| `[data-report-open]`, `[data-pay-open]` (`renderHub`) | 금박 버튼. "리포트 열람하기"를 누르면 화면 가운데 **봉인 해제 연출**(부적이 찢기고 문이 열리며 빛 + 풍경 소리)이 뜨고, 이어서 열린 리포트의 표지가 빛과 함께 나타남. 사이트 스크립트의 열람 요청·이동은 그대로 진행 |
| `.dt` (`daeunTimeline`) | 가로로 넘기는 대운 패, 차례로 등장, `.cur`(지금 대운)이 가운데로 오고 빛남 |
| `.cal td.lk` (`calendar2027`) | 달이 보일 때 길일에 **붉은 인장이 찍힘**(소리는 달마다 세 번까지). 범례의 첫 동그라미도 인장 색으로 바뀜 |
| 전체 | 한지 섬유 질감, 은은한 먹 입자, 금박 모서리, 오른쪽 위 **설정 버튼**(효과음 / 배경음 / 효과 줄이기) |

가짜 확률·남은 시간·반복 결제 유도 같은 요소는 없습니다. `Lv.`는 비율을 10% 단위로 올림한 표시일 뿐이고(14.3% → Lv.2) 계산값은 그대로 보여 줍니다. 빼려면 `level: 'off'`.

## 3. 설정 (필요할 때만)

기본값으로 충분하면 건드리지 않아도 됩니다. 값은 `<script src="/js/report-fx.js" data-fx-assets="…">` 속성이나, 스크립트보다 먼저 실행되는 `window.PINDA_FX = { … }` 로 줍니다(`page()` 가 script 속성을 못 넣으니 `inlineHead` 에 `<script>window.PINDA_FX={dialog:'inline'}</script>` 를 넣는 쪽이 쉬움).

| script 속성 | `PINDA_FX` 키 | 기본 | 뜻 |
|---|---|---|---|
| `data-fx-assets` | `assets` | `/img/fx/` | 그림 소재 폴더. `off` 면 그림을 찾지 않고 CSS 그림만 씀 |
| `data-fx-assets-list` | `assetsList` | (없음) | `hanji-bg,card-back` 처럼 주면 그 그림만 찾음. **없는 파일 요청을 0건으로** 하려면 이걸 권장 |
| `data-fx-assets-v` | `assetsV` | `1` | 그림을 바꿨을 때 올리는 숫자 |
| `data-fx-assets-ext` | `assetsExt` | `webp` | `webp,png` 로 주면 png도 찾음 |
| `data-fx-dialog` | `dialog` | `dock` | 선생님 대사: `dock`(화면 아래 대화창) / `inline`(말풍선 자리에서 타자기) / `off` |
| `data-fx-level` | `level` | `on` | 능력치 바의 `Lv.` 표시 |
| `data-fx-gate` | `gate` | `on` | 결제 칸의 봉인된 대문 그림 |
| `data-fx-hud` | `hud` | `on` | 오른쪽 위 설정 버튼 |
| `data-fx-motes` | `motes` | `on` | 먹 입자 |

마크업에 붙이는 속성:

| 속성 | 어디에 | 뜻 |
|---|---|---|
| `data-fx-dialog="inline"` (또는 `dock`, `off`) | `.tsay` 를 감싸는 아무 요소 | 그 안의 선생님 대사만 방식 바꾸기 |
| `data-fx-title="…"` | `article.report` | 칭호 문구. 없으면 표지의 `「캐릭터 이름」` 을 읽어 `「…」의 여정 완주` |
| `data-fx-journey` | `article.report` 가 아닌 리포트 상자 | 그 안의 `.chap[id]` 로 여정 지도를 만듦(예: 토정비결 유료 결과) |
| `data-fx-tojeong` (또는 `="tap"`) | 토정비결 괘 상자 | 4번 참고 |

그림 소재: `public/img/fx/<이름>.webp` 가 있으면 자동으로 씁니다. 지금 설정(`not_found_handling = "single-page-application"`)에서는 없는 그림을 찾을 때마다 요청이 한 번씩 생깁니다. 스크립트가 "없음"을 브라우저에 3시간 기억해 다시 묻지 않지만, 요청을 아예 없애려면 그림이 준비되기 전에는 `assets: 'off'`, 준비된 뒤에는 `assetsList` 로 있는 이름만 적어 주세요. 목록과 프롬프트는 `FX-ASSETS.md`.

## 4. 토정비결 결과 마크업 (새 규격)

토정비결 화면은 아직 마크업이 없어 아래 규격으로 맞춰 주세요. 스크립트 없이도 나무패 3개와 글이 그대로 보입니다.

```html
<section class="tj" data-fx-tojeong>            <!-- data-fx-tojeong="tap" 이면 산통을 눌러야 뽑힘 -->
  <p class="tj-eyebrow">2027 정미년 토정비결</p>
  <h2>토정대사가 뽑은 올해의 괘</h2>
  <div class="tj-pae-row">
    <div class="tj-pae" data-n="3"><span>상괘</span><b>3</b></div>
    <div class="tj-pae" data-n="4"><span>중괘</span><b>4</b></div>
    <div class="tj-pae" data-n="2"><span>하괘</span><b>2</b></div>
  </div>
  <p class="tj-code">괘 번호 <b>342</b></p>
  <h3 class="tj-name">괘 이름</h3>
  <p class="tj-sum">한 줄 요약</p>
  <div class="tj-after">(선택) 아래에 더 보여 줄 것</div>
</section>
```

- 연출: 화선지 + 먹 번짐 배경. 괘 패 세 개가 하나씩 굴러 떨어져(나무 '딱') 쌓이고, 차례로 뒤집히며 숫자(한자 + 아라비아 숫자)가 드러난 뒤, 괘 번호가 인장처럼 찍히고 괘 이름이 먹 번지듯 나타남.
- 괘는 서버가 계산한 값을 그대로 보여 주는 것이고, 뽑기 연출이 결과를 바꾸지 않습니다(다시 뽑기 버튼 없음).
- 괘 아래 총운·월별 글은 리포트와 같은 `.chap > h2`, `.sec`, `p.rb`, `.tsay` 를 쓰면 2번의 연출이 그대로 붙습니다. 잠긴 달은 `ol.toc.lock`, 결제는 `form[data-report-order]`.
- 토정대사 대사를 말풍선 자리에서 치게 하려면 감싸는 요소에 `data-fx-dialog="inline"`.

## 5. 스크립트에서 직접 부르기 (`window.PindaFX`)

| 함수 | 쓰임 |
|---|---|
| `PindaFX.scan(el)` | 직접 넣은 조각에 연출 붙이기(보통은 자동이라 필요 없음) |
| `PindaFX.unseal(el?)` | 봉인 해제 연출. `el` 이 `.fx-gate` 면 그 자리에서, 없으면 화면 가운데 덮개로. 끝나면 풀리는 Promise (약 2.3초, 탭하면 바로 끝) |
| `PindaFX.say({ img, name, text, done })` | 아래 대화창에 대사 띄우기 |
| `PindaFX.award(title, sub)` | 칭호 팝업 |
| `PindaFX.sound(name)` | 효과음: `paper`(종이 탁) `stamp`(인장 퉁) `page`(장 넘김 사락) `wood`(나무 딱) `chime`(풍경) `bell`(작은 종) `type`(타자) `crack`(봉인 찢김) |
| `PindaFX.set('s'｜'b'｜'m', 0｜1)` | 효과음 / 배경음 / 연출(0 = 효과 줄이기) |
| `PindaFX.type(el, { sound, max, done })` | 임의 요소에 타자기 효과 |

결제 완료를 화면에서 알 수 있는 지점(`pinda-report.js` 에서 결제 상태가 `paid` 로 바뀌는 곳, "리포트 열람하기" 응답을 받은 곳)에서 이동 직전에 `if (window.PindaFX) await PindaFX.unseal();` 을 넣으면 연출이 끝난 뒤 넘어갑니다. 넣지 않아도 "리포트 열람하기" 버튼에는 자동으로 붙어 있습니다.

## 6. 소리

- Web Audio 로 합성합니다(오디오 파일 없음). 브라우저 정책에 따라 **첫 터치·키 입력 뒤부터** 납니다.
- 기본값: 효과음 켜짐, 배경음 꺼짐. 음량은 작게 잡았고 압축기를 거칩니다. 탭이 가려지면 멈춥니다.
- 오른쪽 위 스피커 버튼 = 효과음 켜기/끄기. 옆 버튼 = 배경음(가야금·대금 느낌 합성음), 효과 줄이기. 설정은 `localStorage` 의 `pinda_fx` 에 저장(`{ s, b, m }`).
- 효과 줄이기 또는 기기의 "동작 줄이기"에서는 음량을 절반으로 낮추고 타자·장 넘김 소리는 내지 않습니다.
- 타자 소리는 글자마다가 아니라 네 글자쯤마다 아주 작게 납니다.
- **선생님 목소리 (2026-11-22 추가, report-fx.js v1.1)**: 리포트 화면(`article.report`)의 첫 대사에 `public/audio/teacher/<인물 id>-open.mp3` 가 있으면 대화창과 함께 재생합니다. 효과음 설정을 따르고(꺼짐·효과 줄이기면 안 남), 첫 터치 뒤에만 납니다. 인물 id 는 첫 대사 사진 주소(`/img/p-640/<id>.webp`)에서 읽고, `article.report` 의 `data-fx-voice="<id>"`(끄려면 `"off"`)로 바꿀 수 있습니다. 설정·자세한 동작은 `HERO-FX.md` 3절(`window.PINDA_VOICE`). 직접 부르기: `PindaFX.voice('gi-open')`.

## 7. 접근성 · 성능 · 인쇄

- **글은 처음부터 문서에 전부 들어 있습니다.** 타자기·페이드는 "보이는 것"만 늦추므로(투명도) 화면낭독기·검색·복사는 바로 전체를 읽습니다. 아래 대화창은 `aria-hidden` 이고 같은 글이 본문 말풍선에 있습니다.
- 카드에는 `role="img"` 와 읽어 줄 설명(`aria-label`)이 붙고, 원래 표는 접힘 상자에 남습니다. 여정 지도는 실제 링크로 된 `nav` 입니다.
- 타자기는 탭하면 즉시 끝나고, 대화창에는 `건너뛰기`, Esc 로도 닫힙니다.
- `prefers-reduced-motion` 이거나 "효과 줄이기"를 켜면: 움직임·대화창·타자기를 끄고 모든 글과 카드를 바로 보여 줍니다(`html.fx-calm`).
- 애니메이션은 transform·opacity 위주입니다. 장 제목에만 blur 를 쓰고, 문장 번짐의 blur 는 마우스 기기에서만 씁니다. 먹 입자는 모바일 7개.
- 인쇄(PDF 저장) 때는 연출 요소를 숨기고 카드는 앞면으로, 표는 펼쳐서 인쇄됩니다.
- 스크립트가 실패하면 `fx-on` 이 붙지 않아 기존 화면 그대로 보입니다(숨김 상태는 전부 `fx-on` 아래에만 있음).
- 읽은 장 기록은 `localStorage` 의 `pinda_fx_read:<주소>` 에 장 번호만 저장합니다(개인정보 없음).

## 8. 연출별 클래스 (고칠 때 참고)

스크립트가 만드는 요소는 전부 `fx-` 로 시작합니다: `.fx-pillars .fx-card(.fx-me) .fx-radar .fx-stats .fx-map .fx-node(.fx-done/.fx-now/.fx-locked) .fx-dock .fx-gate .fx-unseal .fx-award .fx-title-badge .fx-hud .fx-bar .fx-motes .fx-day .fx-hl .fx-s`.
상태 클래스: `fx-wait`(보이기 전) → `fx-in`(보임), `fx-hold`(대사 대기), `fx-open`(카드·패·문 열림), `fx-typing`.
색·금박은 `report-premium.css` 맨 위 `.rfx{ --fx-gold … }` 변수에서 바꿉니다. 캐릭터 팔레트(`--c-main` 등)는 그대로 따라갑니다.

## 9. 확인 방법

1. `public` 폴더를 정적 서버로 띄우고 `/demo/report-premium.html` (모바일 390px, PC).
2. 연결 뒤 실제 화면: `/t/love` 에서 미리보기 → 카드·레이더·지도·봉인 대문, 테스트 주문으로 `/report/<주문>` → 열람하기(봉인 해제) → 리포트(지도·대운·달력·칭호).
3. 설정 버튼에서 효과 줄이기를 켠 상태와 인쇄 미리보기도 한 번씩.
