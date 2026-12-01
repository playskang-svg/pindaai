/* 히어로 v2 (포스터형 상세 /t/<id>·/tojeong 과 홈의 첫 화면) 공통 조각.
   모양: public/css/dark.css 끝의 'hero v2' 묶음, 동작: public/js/hero-fx.js. 연결·수정 방법: docs/revamp/HERO-FX.md
   · 첫 화면 진입 연출(별·구름 걷힘·사진 떠오름·제목 붓글씨)은 CSS 만으로 돈다. 스크립트는 금가루·패럴랙스·목소리 버튼·탭 유도만 얹는다.
   · 스크립트가 없거나 '동작 줄이기' 설정이면 모든 글과 사진이 바로 보인다. */
import { esc } from './layout.js';
import { dayPillarIndex, hourPillar, yearMonthPillars } from '../engine/pillars.js';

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
  `<a class="hv-o" href="${esc(x.href)}" style="--k:${i}" aria-label="${esc(x.cat)} · ${esc(x.name)}"><span><img src="${esc(x.img)}" alt="${esc(x.name)} (AI로 만든 이미지)" width="160" height="160" decoding="async"><b>${esc(x.cat)}</b></span></a>`).join('')}</div></div>`;

/* ==========================================================================
   홈 첫 화면 "지금 이 순간의 만세력" (2026-12-01)
   모양: public/css/dark.css 끝 'hero now' · 동작: public/js/hero-now.js · 문구: content/personas/cro-common.json homeHero.now · 설명: docs/revamp/HERO-FX.md 7장
   서버 HTML 만으로 완성된 화면이다(요청 시각의 네 기둥·그날 문구·버튼). 스크립트는 시계·기둥 넘김·문구 교체·내 일주 공개를 얹는다.
   ========================================================================== */
export const NOW_V = 1;   // public/js/hero-now.js 를 고치면 올림
export const HERO_NOW_HEAD = `${HERO_HEAD}\n<script src="/js/hero-now.js?v=${NOW_V}" defer></script>`;

const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥', GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해', WEEK = '일월화수목금토';
const G_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], Z_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];   // 오행 번호: 목 화 토 금 수
const EL_COL = ['푸른', '붉은', '황금', '흰', '검은'], ZHI_ANI = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
/** 간지 두 글자 → 읽기(ko)·문장 속 이름(nm: 丙申·壬申 은 한글만 쓰면 다른 말로 읽혀 한자를 붙인다)·오행 번호(천간 e, 지지 ze)·색 이름·동물 */
export const pillarInfo = p => { const g = GAN.indexOf(p[0]), z = ZHI.indexOf(p[1]), ko = GAN_KO[g] + ZHI_KO[z]; return { han: p, ko, nm: p === '丙申' || p === '壬申' ? `${ko}(${p})` : ko, e: G_EL[g], ze: Z_EL[z], col: EL_COL[G_EL[g]], ani: ZHI_ANI[z] }; };

/** 지금 하늘의 네 기둥(한국 시간). 시진 경계는 태어난 시간 표(poster.js SIJIN)와 같은 :30 이고, 일주는 0시에 바뀐다(23:30~ 는 야자시: 시간만 다음 날 일간 기준).
    jie: 다음 절입 3개 [UTC ms, 절기, 그때부터의 연주, 월주]. 묵은 HTML(5분 캐시·정적 홈 사본)에서도 브라우저가 연주·월주를 넘길 수 있게 함께 내려보낸다 */
export function skyNow(utcMs = Date.now()) {
  const k = new Date(utcMs + 9 * 3600e3), y = k.getUTCFullYear(), mo = k.getUTCMonth() + 1, d = k.getUTCDate(), h = k.getUTCHours(), mi = k.getUTCMinutes(), mins = h * 60 + mi;
  const at = t => { const a = yearMonthPillars(t); return a.nextJie ? a : { ...a, nextJie: yearMonthPillars(t, { forceFallback: true }).nextJie }; };   // 천문연 표가 끝나는 해에는 다음 절입을 계산식으로
  const di = dayPillarIndex(y, mo, d), hb = Math.floor((mins + 30) / 120) % 12, ym = at(utcMs), jie = [];
  for (let j = ym.nextJie, n = 0; j && n < 3; n++) { const nx = at(j.utcMs + 60000); jie.push([j.utcMs, j.name, nx.year, nx.month]); j = nx.nextJie; }
  return { y, mo, d, w: k.getUTCDay(), h, mi, di, hb, year: ym.year, month: ym.month, day: GAN[di % 10] + ZHI[di % 12], hour: hourPillar(hb, di + (mins >= 1410 ? 1 : 0)), jie };
}

const NOW_P = [['h', '지금 · 時', '시주', '시', 3], ['d', '오늘 · 日', '일주', '일', 2], ['m', '이달 · 月', '월주', '월', 1], ['y', '올해 · 年', '연주', '년', 0]];   // 사주 표와 같은 순서(시·일·월·연). 마지막 숫자는 등장 순서
const p2 = n => String(n).padStart(2, '0');
/** 서버가 첫 화면에 쓰는 문구: lead 목록에서 그날 일진과 시진으로 하나(날·시진마다 달라진다). 돌려주는 값 { id, text } */
export function leadLine(sky, copy, fill) {
  const pool = copy.pool || [], lead = (copy.lead || []).map(id => pool.find(x => x.id === id)).filter(Boolean), l = lead[(sky.di + sky.hb) % (lead.length || 1)] || pool[0] || {};
  const D = pillarInfo(sky.day), Y = pillarInfo(sky.year);
  return { id: l.id || '', text: fill(l.t, { dKo: D.nm, dCol: D.col, dAni: D.ani, yKo: Y.nm, yCol: Y.col, yAni: Y.ani }) || '지금 태어나면 이 여덟 글자.|나는 어떤 글자를 받았을까요?' };
}
/** 홈 히어로 안쪽. sky: skyNow() · copy: homeHero.now · fill: 빈칸 채우기(cro.js fillCopy) · names: 60갑자 순서의 [기질 이름, 도감 id] · n: 선생님 수 · trust: 근거 한 줄 · ipchun: 'YYYY-MM-DD' */
export function heroNow({ sky, copy, fill, names, n, trust, ipchun }) {
  const P = { h: sky.hour, d: sky.day, m: sky.month, y: sky.year }, q = leadLine(sky, copy, fill), [iy, im, id] = String(ipchun).split('-').map(Number);
  const data = { di: sky.di, hookAny: copy.hookAny || '', ym: [sky.year, sky.month], jie: sky.jie, ipchun: Date.UTC(iy, im - 1, id), pool: copy.pool, done: copy.done, back: copy.back, say: copy.say, coach: copy.coach, err: copy.err, mine: copy.mine, same: copy.same, rel: copy.rel, cta: copy.cta, alt: copy.alt.map(x => x.replace('{{n}}', n)), names };
  const pillar = ([k, label, nm, suf, i]) => { const o = pillarInfo(P[k]); return `<li class="nw-p" data-p="${k}" style="--i:${i}"><span class="nw-k" aria-hidden="true">${label}</span><span class="nw-c" aria-hidden="true"><b class="nw-g e${o.e}">${o.han[0]}</b><b class="nw-g e${o.ze}">${o.han[1]}</b>${k === 'h' ? '<i class="nw-prog"><i></i></i>' : ''}</span><span class="nw-r" aria-hidden="true">${o.ko}${suf}</span><span class="nw-sr">${nm} ${o.ko}(${o.han})</span></li>`; };
  return `<h1 class="nw-h1">${esc(copy.h1)}</h1>
<p class="nw-q" data-nw-q="${esc(q.id)}">${q.text.split('|').map(x => `<span>${esc(x)}</span>`).join('')}</p>
<p class="nw-cap"><b data-nw-date>${sky.mo}월 ${sky.d}일 ${WEEK[sky.w]}요일</b><span data-nw-clock>${p2(sky.h)}:${p2(sky.mi)} 기준 · ${ZHI_KO[sky.hb]}시</span></p>
<ol class="nw-ps" role="list" aria-label="지금 이 순간의 사주 네 기둥">${NOW_P.map(pillar).join('')}</ol>
<div class="nw-me" aria-hidden="true">${NOW_P.map(([k, , nm]) => `<span class="nw-s${k === 'd' ? ' hot' : ''}" data-p="${k}"><b>?</b><small>내 ${nm}</small></span>`).join('')}</div>
<p class="nw-say" data-nw-say><b>${esc(copy.say[0])}</b><span>${esc(copy.say[1])}</span></p>
<div class="nw-field"><input class="nw-in" data-nw-in type="text" inputmode="numeric" autocomplete="off" maxlength="10" enterkeyhint="go" placeholder="생년월일 8자리" aria-label="생년월일 8자리 (양력, 예: 19940517)"><a class="nw-cta" data-nw-cta href="/t/lifetime#start">${esc(copy.cta[0])}</a></div>
<p class="nw-alt"><a href="/t" data-nw-alt>${esc(data.alt[0])} →</a><a href="#me" data-nw-re>${esc(copy.alt[1])}</a></p>${trust ? `
<p class="nw-trust">${esc(trust)}</p>` : ''}
<script type="application/json" data-nw-data>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}
