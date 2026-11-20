# 프리미엄 연출용 그림 소재 목록 (FX-ASSETS)

리포트·미리보기·토정비결 화면의 RPG풍 연출(`public/css/report-premium.css`, `public/js/report-fx.js`)에 쓰는 그림 소재입니다.
**그림이 없어도 화면은 CSS 그림으로 전부 동작합니다.** 아래 파일이 `public/img/fx/` 에 생기면 스크립트가 찾아서 자동으로 바꿔 씁니다(연결 작업 불필요).

## 공통 규칙

- 저장 위치: `public/img/fx/<이름>.webp` (투명 배경이 필요한 것도 **알파 채널이 있는 webp**로 저장. png만 가능하면 같은 이름의 `.png`로 두고 사이트 쪽에 `assetsExt: 'webp,png'` 설정을 부탁)
- 파일 이름은 아래 표와 **한 글자도 다르지 않게**. 이름으로 자동 연결됩니다.
- **글자·한자·숫자·로고·워터마크를 그림에 넣지 않습니다.** 한자·숫자는 화면에서 CSS 글자로 얹습니다(그래서 가운데가 비어 있어야 하는 소재가 많음).
- 화풍: 기존 선생님 그림과 같은 밝은 민화·한지 톤 + RPG 게임 UI 소재 느낌. 실사 사진풍·3D 렌더풍·어두운 판타지풍 금지.
- 색: 한지 크림 `#f6efe1`·`#fffaf0`, 먹 `#2b2420`, 인주 빨강 `#b7352b`, 금박 `#c9a24a`·`#f8e7ad`, 나무 `#a8733f`.
- 용량: 한 장 150KB 이하를 목표로(바탕 타일은 60KB 이하). 표의 크기는 최종 저장 크기입니다. 더 크게 만들어 줄여도 됩니다.
- 사람·캐릭터는 넣지 않습니다(캐릭터는 기존 그림을 그대로 씀).

공통 프롬프트 꼬리말(모든 프롬프트 끝에 붙임):

> `Korean minhwa folk painting style, warm hanji paper tones (cream, ochre, muted vermilion red, deep ink brown, soft gold leaf), hand-painted gouache texture, soft even lighting, game UI asset, clean edges, centered, no text, no letters, no Chinese characters, no numbers, no watermark, no people`

투명 배경 소재에는 추가로: `isolated on a fully transparent background, PNG with alpha, no drop shadow on the background`

## 우선순위 1 (화면에서 가장 크게 보이는 것)

| 파일 | 용도 | 크기(px) | 투명 | 프롬프트 (영문) |
|---|---|---|---|---|
| `dialog-frame.webp` ✅완료 | 화면 아래 RPG 대화창 틀. 9조각으로 늘려 씀(모서리 60px는 그대로, 변과 가운데는 늘어남) | 900×300 | 바깥쪽만 투명 | `An ornate horizontal RPG dialogue box frame, dark lacquered wood panel interior (deep brown-black, plain and empty), thin double gold leaf border with small traditional Korean cloud ornaments only at the four corners, each corner ornament fits inside a 60 pixel square, the straight edges between corners are simple uniform gold lines so the frame can be stretched, empty center` |
| `card-back.webp` ✅완료 | 사주 기둥 카드 뒷면(뒤집히기 전) | 640×1600 (세로) | 불투명 | `The back of a tall vertical fortune card, dark lacquer brown background with a fine gold lattice pattern like Korean window grilles, a round gold medallion ring in the exact center left empty inside, thin gold double border, symmetrical, important detail kept inside the central 70 percent because edges may be cropped` |
| `card-frame.webp` ✅완료 | 사주 카드 앞면의 금박 테두리(가운데는 화면 글자가 보여야 함) | 640×1600 (세로) | 가운데·바깥 투명 | `A tall vertical thin gold leaf card border frame only, delicate double line with tiny cloud-shaped corner ornaments, border thickness about 4 percent of the width, the entire inside of the frame is empty and transparent` |
| `card-frame-legend.webp` ✅완료 | 일주(나) 카드 전용 화려한 테두리 | 640×1600 (세로) | 가운데·바깥 투명 | `A tall vertical luxurious gold leaf card border frame only, richer than a normal frame, with phoenix feather and peony motifs at the four corners and a small jewel-like ornament at the top center, glowing warm gold, border thickness about 6 percent of the width, the entire inside of the frame is empty and transparent` |
| `gate-left.webp` ✅완료 | 봉인된 대문의 왼쪽 문짝(결제 칸 위, 봉인 해제 때 바깥으로 열림) | 640×600 | 불투명 | `The left half of a traditional Korean wooden palace gate door seen straight from the front, reddish-brown painted planks, rows of round brass studs, a dark iron band on the right edge where the two doors meet, flat frontal view with no perspective, fills the whole image edge to edge` |
| `gate-right.webp` ✅완료 | 오른쪽 문짝 (왼쪽과 짝) | 640×600 | 불투명 | `The right half of a traditional Korean wooden palace gate door seen straight from the front, reddish-brown painted planks, rows of round brass studs, a dark iron band on the left edge where the two doors meet, flat frontal view with no perspective, fills the whole image edge to edge, matching the left half` |
| `seal-talisman.webp` ✅완료 | 문 가운데 붙은 봉인 부적(세로 종이 띠). 화면에서 붉은 封印 글자를 얹음 | 160×440 (세로) | 투명 | `A vertical strip of aged hanji paper talisman, cream colored with a thin vermilion red hand-drawn border line, slightly torn fibrous edges, completely blank inside` |
| `map-scroll.webp` ✅완료 | 여정 지도(장 목록) 두루마리 바탕. 가로로 이어 붙여 씀 | 2048×512 (가로) | 불투명 | `A wide horizontal old Korean landscape map painted on light parchment hanji, very pale and low contrast, faint ink mountains, a winding river, small pine trees and tiny tiled-roof pavilions scattered, lots of empty light space in the middle band, seamless left and right edges so it tiles horizontally, no path line drawn` |

## 우선순위 2

| 파일 | 용도 | 크기(px) | 투명 | 프롬프트 (영문) |
|---|---|---|---|---|
| `lantern-on.webp` ✅완료 | 지도 위 "읽은 장" 등불(불 켜짐). 가운데에 장 번호를 얹음 | 256×256 | 투명 | `A round Korean silk lantern (cheongsachorong style) glowing warm yellow from inside, soft halo, simple and iconic, the front face plain so a number can be placed on it, top-down centered icon` |
| `lantern-off.webp` ✅완료 | "아직 안 읽은 장" 등불(불 꺼짐) | 256×256 | 투명 | `A round Korean silk lantern (cheongsachorong style) unlit, pale cream paper with thin ink outline, simple and iconic, the front face plain so a number can be placed on it, top-down centered icon, same shape as the glowing version` |
| `seal-broken.webp` ✅완료 | 봉인 해제 순간 찢어진 부적 | 160×440 (세로) | 투명 | `A vertical strip of aged hanji paper talisman torn diagonally into two pieces drifting slightly apart, cream paper with a thin vermilion red border line, fibrous torn edge, completely blank inside` |
| `seal-stamp.webp` ✅완료 | 붉은 인장(도장 자국). 카드 귀퉁이·잠긴 장 표시. 화면에서 글자를 얹음 | 256×256 | 투명 | `A square vermilion red ink seal stamp impression, solid red fill with slightly uneven rough stamped edges and tiny ink gaps, completely blank inside with no carving` |
| `badge-frame.webp` ✅완료 | 칭호 획득 배지 틀. 가운데에 붉은 인장을 얹음 | 512×512 | 투명 | `A round gold medal badge frame in Korean traditional style, gold leaf ring with lotus petal rim and two short ribbons hanging at the bottom in red and blue, the center disc is plain light gold and empty` |
| `pae-1.webp` ✅완료 | 토정비결 괘 패(나무패) 1 · 상괘. 화면에서 숫자 한자를 얹음 | 296×624 (세로) | 투명 | `A vertical wooden fortune tablet (Korean hopae style), light warm wood with visible grain, rounded top with a small hole and a short red cord tassel, completely blank face, straight frontal view` |
| `pae-2.webp` ✅완료 | 괘 패 2 · 중괘 (나뭇결·색이 조금 다른 것) | 296×624 (세로) | 투명 | `A vertical wooden fortune tablet (Korean hopae style), medium brown wood with a different grain pattern, rounded top with a small hole and a short red cord tassel, completely blank face, straight frontal view` |
| `pae-3.webp` ✅완료 | 괘 패 3 · 하괘 | 296×624 (세로) | 투명 | `A vertical wooden fortune tablet (Korean hopae style), slightly darker aged wood with fine grain, rounded top with a small hole and a short red cord tassel, completely blank face, straight frontal view` |
| `santong.webp` ✅완료 | 산통(괘를 뽑는 통). "통을 눌러 괘 뽑기" 버튼 그림 | 368×448 | 투명 | `A cylindrical wooden fortune stick container (Korean santong) with several thin wooden sticks poking out of the top, warm brown wood with brass bands, a plain empty red square label on the front, straight frontal view` |

## 우선순위 3 (바탕·질감)

| 파일 | 용도 | 크기(px) | 투명 | 프롬프트 (영문) |
|---|---|---|---|---|
| `hanji-bg.webp` ✅완료 | 페이지 전체 한지 바탕(타일로 반복). **아주 밝고 무늬가 약해야 함**(위에 글이 올라감) | 1024×1024 | 불투명 | `Seamless tileable texture of handmade Korean hanji mulberry paper, very light warm cream color close to #f6efe1, subtle long fibers and tiny flecks, extremely low contrast, flat even brightness with no vignette and no visible seams` |
| `hwaseonji-bg.webp` ✅완료 | 토정비결 결과 상자 바탕(화선지) | 1600×1200 | 불투명 | `A sheet of light cream hwaseonji rice paper texture with very soft pale ink wash clouds drifting only near the corners, the center is clean and bright for text, extremely low contrast` |
| `ink-wash.webp` ✅완료 | 먹 번짐 텍스처(토정비결 상자 오른쪽 위에 겹침) | 1200×900 | 투명 | `A soft sumi ink wash bloom spreading on wet paper, translucent grey-black ink with feathered edges and darker pooled spots, abstract, only the ink on a transparent background` |
| `gold-corner.webp` ✅완료 | 그래프 상자 모서리 금박 장식(왼쪽 위 기준, 화면에서 돌려 씀) | 256×256 | 투명 | `A single gold leaf corner ornament for the top-left corner of a frame, traditional Korean cloud scroll motif, thin elegant lines, the ornament hugs the top and left edges and the rest is empty` |

## 만들 때 확인할 점

1. 투명 소재는 실제로 알파가 살아 있는지(흰 배경으로 저장되지 않았는지) 확인.
2. `dialog-frame`은 모서리 장식이 60×60px 안에 들어와야 합니다(그 밖은 늘어남). 가운데는 어두운 단색(글자가 크림색으로 올라감).
3. `card-frame*`, `seal-talisman`, `seal-stamp`, `pae-*`, `lantern-*`, `badge-frame`, `santong`은 **가운데가 비어 있어야** 합니다(화면 글자를 얹음).
4. `hanji-bg`·`map-scroll`은 이어 붙였을 때 이음매가 보이지 않아야 합니다.
5. 넣은 뒤 확인: `/demo/report-premium.html` 을 열면 바로 반영됩니다(브라우저가 "없음"을 3시간 기억하니, 바로 안 보이면 개발자도구에서 localStorage 의 `pinda_fx_assets` 를 지우고 새로고침).
6. 그림이 마음에 안 들면 파일만 지우면 CSS 그림으로 돌아갑니다.

## 파일 이름 ↔ 쓰이는 곳 (CSS 변수)

스크립트가 `--fx-img-<이름>` 변수와 `html.fx-has-<이름>` 클래스를 붙입니다. 예: `hanji-bg.webp` → `--fx-img-hanji-bg`, `html.fx-has-hanji-bg`.
새 소재를 더 쓰려면 `report-fx.js` 의 `GROUP` 표에 이름을 넣고 `report-premium.css` 에 `.rfx.fx-has-<이름> …` 규칙을 추가하면 됩니다.

## 생성 기록 (MonoGPT, 2026-11-19)

- 도구: MonoGPT 이미지 스튜디오, 모델 GPT Image 2.6, 품질 High. 투명 소재는 마젠타 단색 배경으로 만든 뒤 알파로 제거(assets-src/gpt/fx.mjs). 원본 png는 assets-src/gpt/fx/.
- gate-right 는 gate-left 를 좌우 반전해 만들었고, map-scroll 은 좌우 이음매를 섞어 이어 붙여도 티가 안 나게 처리했습니다.
- dialog-frame 은 모서리 장식이 60px 안에 들어오게 작게 다시 만들었습니다(첫 버전은 assets-src/gpt/fx/dialog-frame_v1.png). hanji-bg 도 그림이 들어가 한 번 다시 만들었습니다.

