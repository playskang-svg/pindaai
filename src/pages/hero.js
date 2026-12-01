/* 히어로 v2 (포스터형 상세 /t/<id>·/tojeong 과 홈의 첫 화면) 공통 조각.
   모양: public/css/dark.css 끝의 'hero v2' 묶음, 동작: public/js/hero-fx.js. 연결·수정 방법: docs/revamp/HERO-FX.md
   · 첫 화면 진입 연출(별·구름 걷힘·사진 떠오름·제목 붓글씨)은 CSS 만으로 돈다. 스크립트는 금가루·패럴랙스·목소리 버튼·탭 유도만 얹는다.
   · 스크립트가 없거나 '동작 줄이기' 설정이면 모든 글과 사진이 바로 보인다. */
import { esc } from './layout.js';
import { dayPillarIndex } from '../engine/pillars.js';

export const HERO_V = 5;   // public/js/hero-fx.js 를 고치면 올림
// <head> 에 넣는다: 화면이 그려지기 전에 html.hvx 를 붙이고(아래쪽 요소의 등장 대기 상태), 스크립트가 4초 안에 안 뜨면 다시 떼어 전부 보이게 한다
export const HERO_HEAD = `\n<script>(function(d){d.classList.add('hvx');setTimeout(function(){if(!window.PindaHero)d.classList.remove('hvx')},4000)})(document.documentElement)</script>\n<script src="/js/hero-fx.js?v=${HERO_V}" defer></script>`;

/** 홈 첫 화면 배경 영상(MonoGPT Seedance 반복, public/video/hero-loop.mp4 + 첫 장면 public/img/hero-loop.webp). 영상은 hero-fx.js 가 켤 때만 받는다 */
export const heroVideo = () => `<video class="hv-vid" muted loop playsinline preload="none" tabindex="-1" poster="/img/hero-loop.webp" data-src="/video/hero-loop.mp4"></video>`;

/** 밤하늘 층: 배경 그림(--pz-bg) + 별. 반짝이는 별과 금가루는 hero-fx.js 가 얹는다 */
export const heroSky = (vid = '') => `<div class="hv-sky" aria-hidden="true">${vid}<i class="hv-bgi"></i><i class="hv-st"></i></div>`;

/** 큰 제목. 서버 HTML 은 평문이다(줄바꿈 <br>, 강조 구절 <em>): 검색 로봇과 스크립트가 없는 환경이 제목을 그대로 읽는다.
    한 글자씩 붓으로 쓰이듯 나오는 연출은 hero-fx.js 가 실행될 때 이 제목을 글자마다 감싸서 만든다(그때 aria-label 로 한 문장을 따로 둔다).
    강조할 구절(em)이 없으면 물음표로 끝나는 줄, 그것도 없으면 가장 짧은 줄을 금색으로.
    돌려주는 값: html(<h1 data-hv-title> 안쪽), label(한 줄 글), vars(글자 수에 맞춘 시간 변수: section 의 style 에 넣는다) */
export function heroTitle(text, em = '') {
  const lines = String(text || '').split('\n').map(x => x.trim()).filter(Boolean);
  let hi = -1, a = 0, b = 0;
  if (em) { hi = lines.findIndex(l => l.includes(em)); if (hi >= 0) { a = lines[hi].indexOf(em); b = a + em.length; } }
  if (hi < 0 && lines.length > 1) { hi = lines.findIndex(l => /[?？]$/.test(l)); if (hi < 0) hi = lines.reduce((m, l, i) => (l.length < lines[m].length ? i : m), 0); a = 0; b = lines[hi].length; }
  const n = [...lines.join('')].filter(ch => ch.trim()).length;   // 글자 수(공백 제외): hero-fx.js 가 감싸는 글자 수와 같다
  const html = lines.map((l, i) => (i === hi ? `${esc(l.slice(0, a))}<em>${esc(l.slice(a, b))}</em>${esc(l.slice(b))}` : esc(l))).join('<br>');
  const step = Math.max(28, Math.min(58, Math.round(1050 / Math.max(n, 1))));   // 글자가 많아도 제목은 1초 남짓 안에 다 쓰인다
  return { html, label: lines.join(' '), vars: `--hv-st:${step}ms;--hv-te:${((350 + n * step + 250) / 1000).toFixed(2)}s` };
}

/** "지금 무료로 확인할 수 있어요" 칩 3개 (실제로 결제 없이 보여 주는 것만 적는다) */
export const heroFree = (items, cap = '지금 무료로 확인할 수 있어요') => `<div class="hv-free"><p>${esc(cap)}</p><ul>${items.map((x, i) => `<li style="--k:${i}">${esc(x)}</li>`).join('')}</ul></div>`;

/** 사진 무대: 뒤에서 도는 십이지·팔괘 원판 + 후광 + 사진(inner) + 좌우로 걷히는 구름. 목소리 버튼은 hero-fx.js 가 음성 파일이 있을 때만 붙인다 */
export const heroStage = inner => `<div class="hv-stage"><i class="hv-wh a" aria-hidden="true"></i><i class="hv-wh b" aria-hidden="true"></i><i class="hv-halo" aria-hidden="true"></i>${inner}<i class="hv-cl l" aria-hidden="true"></i><i class="hv-cl r" aria-hidden="true"></i></div>`;

/** 홈 회전목마: 선생님 사진이 원형으로 천천히 돈다. items: [{ href, img, name, cat }] */
export const heroOrbit = items => `<div class="hv-orbit" style="--hv-on:${items.length}"><div class="hv-floor" aria-hidden="true"><i></i></div><div class="hv-ring">${items.map((x, i) =>
  `<a class="hv-o" href="${esc(x.href)}" style="--k:${i}" aria-label="${esc(x.cat)} · ${esc(x.name)}"><span><img src="${esc(x.img)}" alt="${esc(x.name)}" width="160" height="160" decoding="async"><b>${esc(x.cat)}</b></span></a>`).join('')}</div></div>`;

/* ==========================================================================
   홈 첫 화면 '등장 영상' (2026-12-01, '지금 이 순간의 만세력'을 대신함)
   한복 무녀·도사가 안개 속에서 걸어 나와 얼굴 클로즈업으로 끝나는 6초 영상(MonoGPT Seedance 2.5, 소리 없음) 위에 h1·한 줄·버튼만 둔다.
   사용자 지시: "텍스트 누가 봐", 장면(인물 등장·클로즈업)이 주인공. 모양: public/css/dark.css 끝 'hero movie' · 동작: public/js/hero-mv.js
   문구: cro-common.json homeHero.movie · 설명: docs/revamp/HERO-FX.md 7장
   파일: /video/hero-<id>.mp4 · 첫 장면 /img/hero-<id>-0.webp · 마지막 클로즈업 /img/hero-<id>-1.webp (원본 assets-src/video/hero/<id>-01-raw.mp4)
   서버 HTML 은 첫 인물의 마지막 클로즈업 그림 + 첫 문구 + 버튼으로 완성된 화면이다(스크립트가 없으면 그대로 보인다).
   ========================================================================== */
export const MV_V = 2;   // public/js/hero-mv.js 를 고치면 올림
// <head>: 화면이 그려지기 전에 html.mvx 를 붙여 영상·글을 숨겨 두고(재생 준비), hero-mv.js 가 4초 안에 안 뜨면 떼어 서버가 그린 화면을 그대로 보인다
export const HERO_MV_HEAD = `\n<script>(function(d){d.classList.add('mvx');setTimeout(function(){if(!window.PindaMv)d.classList.remove('mvx')},4000)})(document.documentElement)</script>\n<script src="/js/hero-mv.js?v=${MV_V}" defer></script>`;

/** 홈 히어로 안쪽. copy: homeHero.movie { h1, cta, href, cast: [{ id, lines: ['윗줄|아랫줄', …] }] }
    day: 오늘의 일주(dayNow()). 주면 h1 아래에 '오늘 ○○일 · 띠별 오늘의 운세' 알약(날이 바뀐 캐시 화면은 hero-mv.js 가 날짜 없는 글로 바꾼다), 없으면(정적 사본) 날짜 없는 글 */
export function heroMovie(copy, day = null) {
  const c = copy.cast[0], line = String(c.lines[0] || '').split('|');
  const data = { cast: copy.cast.map(x => ({ id: x.id, lines: x.lines })) };
  return `<video class="mv-v" muted playsinline preload="none" tabindex="-1" aria-hidden="true" disablepictureinpicture disableremoteplayback poster="/img/hero-${esc(c.id)}-1.webp"></video>
<div class="mv-top"><h1 class="mv-h1">${esc(copy.h1)}</h1><a class="mv-day" href="/today?utm_source=site&amp;utm_medium=hero"${day ? ` data-di="${day.di}" data-any="띠별 오늘의 운세"` : ''}>${day ? `오늘은 ${esc(day.nm)}일 · 띠별 오늘의 운세` : '띠별 오늘의 운세'} <b>→</b></a></div>
<div class="mv-t"><p class="mv-q" data-mv-q>${line.map(x => `<span>${esc(x)}</span>`).join('')}</p>
<a class="mv-cta" href="${esc(copy.href || '/t/lifetime#start')}">${esc(copy.cta)}</a></div>
<script type="application/json" data-mv-data>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥', GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해';
/** 한국 시간 오늘의 일주: di(0~59, 甲子=0) · han(간지) · nm(문장 속 이름. 丙申·壬申 은 한글만 쓰면 다른 말로 읽혀 한자를 붙인다).
    홈 훅 띠 문구가 쓰고, hero-mv.js 의 dayIdx() 가 같은 식으로 '날이 바뀐 캐시 화면'을 알아본다 */
export function dayNow(utcMs = Date.now()) {
  const k = new Date(utcMs + 9 * 3600e3), di = dayPillarIndex(k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate());
  const han = GAN[di % 10] + ZHI[di % 12], ko = GAN_KO[di % 10] + ZHI_KO[di % 12];
  return { di, han, nm: han === '丙申' || han === '壬申' ? `${ko}(${han})` : ko };
}
