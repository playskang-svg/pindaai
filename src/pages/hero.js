/* 히어로 v2 (포스터형 상세 /t/<id>·/tojeong 과 홈의 첫 화면) 공통 조각.
   모양: public/css/dark.css 끝의 'hero v2' 묶음, 동작: public/js/hero-fx.js. 연결·수정 방법: docs/revamp/HERO-FX.md
   · 첫 화면 진입 연출(별·구름 걷힘·사진 떠오름·제목 붓글씨)은 CSS 만으로 돈다. 스크립트는 금가루·패럴랙스·목소리 버튼·탭 유도만 얹는다.
   · 스크립트가 없거나 '동작 줄이기' 설정이면 모든 글과 사진이 바로 보인다. */
import { esc } from './layout.js';

export const HERO_V = 3;   // public/js/hero-fx.js 를 고치면 올림
// <head> 에 넣는다: 화면이 그려지기 전에 html.hvx 를 붙이고(아래쪽 요소의 등장 대기 상태), 스크립트가 4초 안에 안 뜨면 다시 떼어 전부 보이게 한다
export const HERO_HEAD = `\n<script>(function(d){d.classList.add('hvx');setTimeout(function(){if(!window.PindaHero)d.classList.remove('hvx')},4000)})(document.documentElement)</script>\n<script src="/js/hero-fx.js?v=${HERO_V}" defer></script>`;

/** 밤하늘 층: 배경 그림(--pz-bg) + 별. 반짝이는 별과 금가루는 hero-fx.js 가 얹는다 */
export const heroSky = () => `<div class="hv-sky" aria-hidden="true"><i class="hv-bgi"></i><i class="hv-st"></i></div>`;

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
  `<a class="hv-o" href="${esc(x.href)}" style="--k:${i}" aria-label="${esc(x.cat)} · ${esc(x.name)}"><span><img src="${esc(x.img)}" alt="${esc(x.name)} (AI로 만든 가상 인물)" width="160" height="160" decoding="async"><b>${esc(x.cat)}</b></span></a>`).join('')}</div></div>`;
