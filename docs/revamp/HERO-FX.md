# 히어로 v2: 상세페이지·홈 첫 화면 연출 (2026-11-22)

포스터형 상세(`/t/<id>`, `/tojeong`)와 홈(`/`)의 첫 화면을 "들어오자마자 눈이 가는" 연출로 바꿨다. 외부 라이브러리 없음, transform·opacity 위주.

| 파일 | 내용 |
|---|---|
| `src/pages/hero.js` (새 파일) | 히어로 마크업 조각: `HERO_HEAD` `heroSky` `heroTitle` `heroFree` `heroStage` `heroOrbit` |
| `src/pages/poster.js` | 히어로 `<section>` 만 고침(제목 글자 감싸기, 무료 칩, 사진 무대), `<head>` 에 `HERO_HEAD` |
| `src/pages/home.js` | 히어로 `<section>` 만 고침(제목 글자 감싸기, 선생님 회전목마), `<head>` 에 `HERO_HEAD` |
| `public/css/dark.css` | 맨 끝 `hero v2` 묶음 (`layout.js` 의 `DARK_V` 3 → 4) |
| `public/js/hero-fx.js` (새 파일) | 금가루·패럴랙스·화면 진입 등장·목소리 버튼·탭 유도·스크롤 힌트 |
| `public/js/report-fx.js` | 리포트 첫 대사에 여는 목소리(`<id>-open.mp3`) 재생 추가 (`report-view.js` 의 `?v=1` → `?v=2`) |

## 1. 화면에서 일어나는 일 (상세페이지)

시간은 화면이 처음 그려진 때부터.

| 때 | 연출 |
|---|---|
| 0초 | 짙은 남색 밤하늘 + 별. 사진 자리는 구름에 덮여 있다. 금가루가 천천히 위로 흐른다 |
| 0.1초~ | 띠 문구가 나타나고 위아래 금선이 가운데서 그어진다. 금박 빛이 5초마다 지나간다 |
| 0.35초~ | 큰 제목이 한 글자씩 붓으로 쓰이듯 나타난다(글자 수에 맞춰 1초 남짓). 핵심 구절은 금색 + 금빛 밑줄 |
| 0.35~2.3초 | 구름이 좌우로 걷힌다 |
| 0.75~2.1초 | 선생님 사진이 금테 안에서 떠오른다(커지며 흐림이 풀리고, 빛이 번쩍) |
| 1초~ | 사진 뒤에 십이지 원판(바깥)과 팔괘 원판(안쪽)이 서로 반대로 천천히 돈다. 금빛 후광이 숨 쉬듯 커졌다 작아진다 |
| 제목이 끝나면 | 부제 → "지금 무료로 확인할 수 있어요" → 칩 3개가 차례로 |
| 3.3초 | 하단 버튼 위에 손가락이 두 번 톡톡(1회만). 버튼은 금빛 테두리가 숨 쉬고 빛이 지나간다 |
| 3.9초 | 하단 바 왼쪽 위에 스크롤 힌트(첫 스크롤에 사라짐) |
| 스크롤 | 배경 그림과 별은 사진보다 느리게 흐른다. 월계관 배지 2개는 화면에 들어올 때 월계관이 금빛으로 돌며 펼쳐진다 |
| 손가락·마우스 | 사진 위에서 움직이면 사진이 살짝 기울고, 원판·후광·배경이 서로 다른 깊이로 움직인다. 안드로이드는 폰을 기울여도 움직인다 |

홈은 같은 밤하늘·제목 연출에, 선생님 사진 10장이 원형으로 도는 회전목마(바닥에 팔괘 원판), 금박 주 버튼, 금빛 테두리가 도는 신년 배너.

## 2. 마크업 (어디에 무엇이 붙는가)

```html
<section class="pz-hero hv" data-hero="gi" data-hero-name="모악산 금곡보살" style="--pz-bg:url(...);--hv-st:58ms;--hv-te:1.24s">
  <div class="hv-sky" aria-hidden="true"><i class="hv-bgi"></i><i class="hv-st"></i></div>      <!-- heroSky() -->
  <p class="pz-ribbon">…</p>
  <h1 class="pz-title" aria-label="버는 만큼 왜 안 모일까요?"><span aria-hidden="true">…글자마다 .hv-c…<em>…</em></span></h1>   <!-- heroTitle() -->
  <p class="pz-sub">…</p>
  <div class="hv-free"><p>지금 무료로 확인할 수 있어요</p><ul><li>사주팔자</li>…</ul></div>      <!-- heroFree() -->
  <div class="hv-stage"><i class="hv-wh a"></i><i class="hv-wh b"></i><i class="hv-halo"></i>
    <div class="pz-portrait"><img …></div><i class="hv-cl l"></i><i class="hv-cl r"></i></div>   <!-- heroStage() -->
  …(기존 그대로: .pz-ai .pz-sold .pz-badges .pz-lead)
</section>
```

- `.hv` 가 붙은 히어로에만 연출이 걸린다. `.hv` 를 떼면 예전 모습 그대로다.
- `data-hero` = 인물 id(`personaId(t)`: love → `eul`, money → `gi` …). 목소리 파일 이름에 쓴다. `data-hero-name` = 버튼에 쓰는 이름.
- `--hv-st`(글자 간격)·`--hv-te`(제목이 다 쓰인 시각)는 `heroTitle()` 이 글자 수로 계산한다. 부제·칩은 `--hv-te` 뒤에 나온다.
- `<head>` 의 `HERO_HEAD`: 한 줄 스크립트가 `html.hvx` 를 붙이고(아래쪽 요소의 "등장 대기"), `hero-fx.js` 가 4초 안에 안 뜨면 다시 뗀다 → 스크립트가 죽어도 글이 숨겨진 채 남지 않는다.

### 제목의 강조 구절

- 기본: 여러 줄이면 **물음표로 끝나는 첫 줄**, 물음표가 없으면 **가장 짧은 줄**을 금색으로.
- 직접 정하려면 카피(`content/…/cro.json` 의 인물 `hero`)에 `"em": "왜 안 모일까요"` 를 넣는다. 제목 안에 그대로 들어 있는 구절이어야 한다.

### 무료 칩

실제로 결제 없이 보여 주는 것만 적는다. 사주 상품 `사주팔자 · 오행 분포 · 1장 전체`, 자녀 상품 `아이 사주팔자 · …`, 토정비결 `내 괘 이름 · 한 줄 요약 · 총운 앞부분`. 준비 중(`t.soon`) 상품에는 칩을 내지 않는다. 무료 범위가 바뀌면 `poster.js` 의 `heroFree([...])` 를 같이 고친다.

## 3. 목소리

음성 파일 기록은 `VOICES.md`. 파일만 넣으면 자동으로 붙고, 없으면 아무것도 보이지 않는다.

| 파일 | 어디서 | 동작 |
|---|---|---|
| `public/audio/teacher/<인물 id>-hello.mp3` | 상세페이지 사진 아래 | "○○의 인사 듣기" 버튼이 생긴다. 누르면 재생, 다시 누르면 멈춤. 재생 중에는 사진 테두리에서 금빛 음파 고리가 퍼지고 후광이 빨리 뛴다. 손님이 직접 누른 것이라 효과음 설정과 관계없이 난다 |
| `public/audio/teacher/<인물 id>-open.mp3` | 리포트 화면(`article.report`)의 첫 대사 | 대화창 첫 대사와 함께 재생. **효과음 설정을 따른다**(효과음 꺼짐·효과 줄이기·동작 줄이기면 안 남). 화면에서 첫 터치가 있은 뒤에만 나고, 그 전에 대사가 지나갔으면 재생하지 않는다. 목소리가 나오는 동안 타자 소리는 끄고 배경음은 줄인다. 대화창은 목소리가 끝날 때까지(길어도 15초) 마지막 쪽에서 기다린다. 대화창을 닫거나 효과음을 끄면 목소리도 멈춘다 |

- 인물 id 는 상세페이지는 `data-hero`, 리포트는 첫 대사 사진 주소(`/img/p-640/<id>.webp`)에서 읽는다. 리포트에서 따로 정하려면 `article.report` 에 `data-fx-voice="gi"`(끄려면 `"off"`).
- 파일이 있는지는 HEAD 요청으로 확인한다. 이 사이트는 없는 주소에 앱 화면(html, 200)이 대신 오므로 **응답 종류가 audio 인지**까지 본다. 결과는 브라우저에 기억한다(`localStorage.pinda_voice`: 있음은 계속, 없음은 1시간).
- 확인 요청을 아예 없애거나 끄려면 스크립트보다 먼저 `window.PINDA_VOICE` 를 둔다.

```html
<script>window.PINDA_VOICE = { list: 'eul-hello,eul-open,gi-hello,gi-open' }</script>   <!-- 이 이름만 있다고 보고 확인 요청을 보내지 않는다 -->
<script>window.PINDA_VOICE = { off: true }</script>                                       <!-- 목소리 전부 끔 -->
```

- 아이폰은 음성 부분 요청(Range)에 206 이 와야 바로 재생한다. `worker.js` 는 지금 `/video/` 만 206 으로 잘라 준다. 인사 버튼은 바로 재생이 안 되면 파일을 통째로 받아 다시 재생하도록 해 두었지만(느려질 뿐 동작은 함), `/audio/` 도 같은 처리에 넣으면 더 빠르다.
- 여는 목소리는 Web Audio 로 재생해서 아이폰 무음 스위치를 따른다(무음이면 안 남). 인사 버튼은 `<audio>` 라서 무음 스위치와 관계없이 난다.

## 4. 끄기·줄이기

- 기기의 "동작 줄이기"(`prefers-reduced-motion`) 또는 리포트 연출의 "효과 줄이기"(`localStorage.pinda_fx.m = 0`, `html.fx-calm`)면 애니메이션·금가루·패럴랙스·탭 유도를 모두 끄고 전부 바로 보여 준다. 목소리 버튼은 그대로 쓸 수 있다.
- 히어로가 화면 밖으로 나가면 애니메이션을 멈춘다(`.hv-off`).
- 특정 연출만 빼려면 `dark.css` 의 해당 줄을 지우면 된다. 바탕값이 "다 보이는 최종 모습"이고 keyframes 에는 출발점만 적혀 있어서, 애니메이션 줄을 지워도 요소는 그대로 보인다.

## 5. 성능·접근성 메모

- 진입 연출은 CSS 만으로 돈다(스크립트를 기다리지 않음). 스크립트는 `defer`.
- 합성 전용(transform·opacity)이 아닌 것: 사진 흐림 풀림(1.4초, 한 번), 제목 글자 드러남(clip-path, 글자당 0.5초), 금박 빛 지나감(작은 영역의 background-position). 스크롤·포인터 패럴랙스는 값이 바뀔 때만 requestAnimationFrame 으로 돈다.
- 별은 한 겹(정지), 반짝이는 별과 금가루는 작은 점 23개(모바일)·38개(PC).
- 홈 회전목마는 선생님 640 사진 10장을 첫 화면에서 받는다(아래 "선생님 고르기" 카드와 같은 파일).
- 제목은 글자마다 `<span>` 이지만 `<h1 aria-label="…">` + 안쪽 `aria-hidden` 이라 화면낭독기는 한 문장으로 읽는다. 장식 요소는 모두 `aria-hidden`. 회전목마의 사진은 실제 링크이고 `aria-label`(주제 · 선생님 이름)이 있다. 마우스를 올리거나 포커스가 가면 회전이 멈춘다.
- 큰 사진이 0.75초 뒤에 떠오르므로 LCP 는 그만큼 늦게 잡힌다(약 1~2초대).

## 6. 확인 방법

```
node node_modules/wrangler/bin/wrangler.js dev --local --port 8795
```
`http://127.0.0.1:8795/t/money`, `/t/love`, `/tojeong`, `/` 를 390px 로 연다.

특정 시각의 화면을 정확히 보려면 개발자도구 콘솔에서 애니메이션을 멈추고 시각을 맞춘다(예: 1.5초).
```js
const tl = document.timeline.currentTime, an = document.getAnimations().map(a => [a, a.startTime ?? tl - a.currentTime]), t0 = Math.min(...an.map(x => x[1]));
an.forEach(([a, st]) => { a.pause(); a.currentTime = t0 + 1500 - st; });
```

확인한 것: 데스크톱 크롬에서 진입·스크롤 중 60fps(25ms 넘는 프레임 0), 390px·1280px 화면, 동작 줄이기, 인사 버튼 재생/멈춤, 리포트 첫 대사 목소리(터치 뒤 시작, 끝날 때까지 대화창 유지), 22개 인물 페이지 서버 렌더.
확인하지 못한 것: **실제 휴대폰(아이폰 사파리·안드로이드 크롬·카카오톡 인앱)에서의 프레임과 소리**, 기울기 패럴랙스, 목소리를 귀로 듣는 확인(음소거 상태로 동작만 봄).
