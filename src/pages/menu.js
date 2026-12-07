/* 모바일 햄버거 메뉴 (17차, docs/revamp/SITE-NOTES.md)
   화면 폭 768px 이하에서는 상단이 "로고 + 오른쪽 ☰ 버튼"이 되고, 버튼을 누르면 오른쪽에서 메뉴 판이 나온다. 769px 이상은 기존 가로 메뉴 그대로.
   이 파일 한 곳이 메뉴 항목·마크업·스타일의 기준이다:
     · 서버가 그리는 화면: layout.js 의 header()·page()
     · 블로그·약관 등 생성 페이지: tools/build-blog.mjs
     · 손으로 고친 정적 페이지(guide·about·privacy·ask): tools/apply-menu.mjs 가 표시(<!--smn:…-->) 사이를 이 파일 내용으로 바꿔 끼운다
   동작(열기·닫기·ESC·뒤로가기·스크롤 잠금·포커스 가두기)은 public/js/menu.js. 스크립트가 없어도 :target 으로 열리고 닫힌다. */
import PGEN from './personas.gen.js';
import { BRAND } from '../brand.js';

export const MENU_V = 1;   // public/js/menu.js 를 고치면 올림
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 고민별 바로가기: 인물 자료의 분류 차례 = /t 목록의 #c1…(report-view.js 의 목록과 같은 차례)
const CATS = (() => { try { return JSON.parse(PGEN.json).categories || []; } catch { return []; } })();
export const MENU_CATS = CATS.map((c, i) => ({ href: `/t#c${i + 1}`, label: c }));
/** 메뉴 항목(이 차례대로 그린다). two: 한 줄에 두 개 */
export const MENU = [
  { href: '/t', label: '사주 선생님', note: '고민에 맞는 AI 선생님 고르기', cats: true },
  { href: '/my', label: '내 풀이', note: '구매한 풀이 다시 보기' },
  { two: [{ href: '/t/y2027', label: '2027 신년 풀이' }, { href: '/tojeong', label: '토정비결' }] },
  { href: '/ilju', label: '일주 도감' },
  { href: '/gunghap', label: '궁합 초대' },
  { href: '/today', label: '띠별 오늘의 운세', tag: '무료', note: '12띠, 로그인 없이 바로' },
  { href: '/t/today', label: '내 오늘의 운세', tag: '무료', note: '생년월일로 내 사주에 맞춰서' },
  { href: '/blog/', label: '블로그' },
  { href: '/ask', label: '사주 질문하기' },
  { href: '/guide', label: '이용안내' },
  { href: 'https://taro.pinda.kr/', label: '타로핀다', tag: '무료', note: '고민을 떠올리며 고르는 타로' },
  { href: 'https://palja.pinda.kr/', label: '팔자핀다', note: '사주×MBTI 무료 풀이·2027 신년운세' },
  { href: 'https://fortune.pinda.kr/', label: '핀다 운세 모음', note: '인생핀다 만세력까지 한눈에' },
];
const cur = (href, active) => (href === active ? ' aria-current="page"' : '');

/** ☰ 버튼. 스크립트가 없으면 #site-menu 로 가는 링크로 동작한다(:target) */
export const menuButton = () => `<a class="smn-btn" href="#site-menu" role="button" aria-label="메뉴 열기" aria-haspopup="dialog" aria-expanded="false" aria-controls="site-menu" data-menu-open><span aria-hidden="true"></span></a>`;
/** 메뉴 항목 목록(판 안쪽). ask.html 의 서랍에도 같은 목록을 넣는다 */
export const menuList = (active = '') => `<ul class="smn-list">${MENU.map(m => m.two
  ? `<li class="smn-two">${m.two.map(x => `<a href="${x.href}"${cur(x.href, active)}>${esc(x.label)}</a>`).join('')}</li>`
  : `<li><a class="smn-a" href="${m.href}"${cur(m.href, active)}><span>${esc(m.label)}${m.tag ? `<em>${esc(m.tag)}</em>` : ''}${m.note ? `<small>${esc(m.note)}</small>` : ''}</span></a>${m.cats && MENU_CATS.length
    ? `<div class="smn-cats" role="group" aria-label="고민별 바로가기">${MENU_CATS.map(c => `<a href="${c.href}">${esc(c.label)}</a>`).join('')}</div>` : ''}</li>`).join('')}</ul>`;
/** 오른쪽에서 나오는 메뉴 판(문서 끝, </body> 앞에 한 번) */
export const menuPanel = (active = '') => `<div class="smn" id="site-menu" data-menu><a class="smn-dim" href="#_" tabindex="-1" aria-hidden="true" data-menu-close></a>
<div class="smn-panel" role="dialog" aria-modal="true" aria-label="전체 메뉴" tabindex="-1"><div class="smn-head"><b><i></i>${BRAND}</b><a class="smn-x" href="#_" role="button" aria-label="메뉴 닫기" data-menu-close><span aria-hidden="true">✕</span></a></div>
<nav aria-label="전체 메뉴">${menuList(active)}</nav></div></div>`;
export const menuScript = () => `<script src="/js/menu.js?v=${MENU_V}" defer></script><script src="/js/hit.js?v=1" defer></script>`;   // hit.js: 유입 집계(src/traffic.js)
/* 사이트 공통 상단 후킹 띠(2026-11-23 사용자 지시): 헤더 바로 아래, 모든 페이지에 같은 고민 한 줄 → 선생님 고르기 */
// h: 홈만 그날 일진으로 계산한 한 줄을 넘긴다({ href, html } 둘 다 이미 이스케이프한 값). 그 밖의 페이지는 고정 문구
export const hookBar = (h = null) => `<p class="hookbar"><a href="${h ? h.href : '/t?utm_source=site&amp;utm_medium=hookbar'}"${h && h.any ? ` data-di="${h.di}" data-any="${esc(h.any)}"` : ''}>${h ? h.html : '열심히 사는데, 왜 나만 늘 제자리일까요? <b>내 사주로 이유부터 보기 →</b>'}</a></p>`;

/* 좌우 고정(17차): 모바일에서 화면이 옆으로 밀리지 않게 하는 공통 규칙. 원인 요소는 각자 자기 구역에서 잘라 두고(dark.css 17차 묶음), 이 규칙은 그 위의 안전망이다.
   · overflow-x:clip 은 스크롤 상자를 만들지 않아 상단 고정(sticky)이 그대로 동작한다. clip 을 모르는 옛 브라우저는 body 의 hidden 만 쓴다(html 에도 hidden 을 주면 sticky 가 풀린다)
   · touch-action: 세로 스크롤과 두 손가락 확대만 허용(가로로 미는 동작은 화면을 움직이지 않는다). 안쪽 가로 스크롤 상자는 자기 안에서만 움직인다
   · 확대를 막는 viewport 설정(maximum-scale)은 쓰지 않는다. 루트에는 overscroll-behavior-x 를 주지 않는다(PC 터치패드·크롬의 뒤로 가기 쓸어넘기기가 꺼진다) */
export const GUARD_CSS = `
html,body{max-width:100%}body{overflow-x:hidden}
@supports (overflow:clip){html,body{overflow-x:clip}}
html,body{touch-action:pan-y pinch-zoom}
`;

/* 블로그·약관 등 생성 페이지 틀(header.site)에 덧붙이는 규칙: 768px 이하에서는 가로 메뉴를 숨기고 ☰ 버튼만. 표·가로 메뉴는 자기 안에서만 스크롤 */
export const MENU_CSS_BLOG = `
header.site .smn-btn{margin-left:auto;color:var(--text)}
@media (max-width:768px){header.site nav.site{display:none}}
nav.site,table{overscroll-behavior-x:contain}
`;

/* 스타일: 색을 직접 적어 어느 페이지(다크 화면·블로그·ask)에 넣어도 같은 모양이 나온다. 목록 색만 변수(--smn-*)로 바꿀 수 있다(ask.html 의 PC 옆 서랍) */
export const MENU_CSS = `
.hookbar{margin:0;padding:9px 14px;text-align:center;font-size:14px;line-height:1.45;background:linear-gradient(90deg,#0e1a40,#1a2a58,#0e1a40);border-bottom:1px solid rgba(217,182,106,.45)}
.hookbar a{color:#f6e7bd!important;text-decoration:none;font-weight:600}.hookbar b{display:inline-block;margin-left:4px;color:#ffd36e;font-weight:800;text-decoration:underline;text-underline-offset:3px}
@media print{.hookbar{display:none}}
.smn-btn{display:none;flex:none;width:44px;height:44px;margin-right:-8px;place-items:center;border-radius:12px;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}
.smn-btn span,.smn-btn span::before,.smn-btn span::after{display:block;width:22px;height:2px;border-radius:2px;background:currentColor}
.smn-btn span{position:relative}.smn-btn span::before,.smn-btn span::after{content:"";position:absolute;left:0}.smn-btn span::before{top:-7px}.smn-btn span::after{top:7px}
.smn-btn:focus-visible,.smn-x:focus-visible,.smn-list a:focus-visible{outline:2px solid #e8cf8f;outline-offset:2px}
.smn{position:fixed;inset:0;z-index:100;overflow:hidden;visibility:hidden;pointer-events:none;transition:visibility 0s linear .3s}
.smn.on,.smn:target{visibility:visible;pointer-events:auto;transition-delay:0s}
.smn-dim{position:absolute;inset:0;background:rgba(3,7,20,.68);opacity:0;transition:opacity .24s ease;touch-action:none;-webkit-tap-highlight-color:transparent;cursor:default}
.smn.on .smn-dim,.smn:target .smn-dim{opacity:1}
.smn-panel{position:absolute;top:0;right:0;bottom:0;width:min(86%,340px);box-sizing:border-box;display:flex;flex-direction:column;gap:6px;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
padding:max(8px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(22px,env(safe-area-inset-bottom)) 16px;background:linear-gradient(180deg,#101d44,#0a132e 70%);border-left:1px solid rgba(217,182,106,.4);box-shadow:-20px 0 44px rgba(0,0,0,.5);
color:#e9eefb;font:16px/1.5 Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;transform:translate3d(103%,0,0);transition:transform .28s cubic-bezier(.22,.8,.24,1);outline:0}
.smn.on .smn-panel,.smn:target .smn-panel{transform:none}
.smn-head{display:flex;align-items:center;justify-content:space-between;min-height:48px;margin:0 -6px 4px 0;padding-bottom:6px;border-bottom:1px solid rgba(217,182,106,.28)}
.smn-head b{display:flex;align-items:center;gap:8px;font:700 18px "Gowun Batang","Nanum Myeongjo","Noto Serif KR",serif;color:#f3e3b5;letter-spacing:-.01em}
.smn-head b i{width:18px;height:18px;border-radius:50%;background:#b8402d;box-shadow:inset 0 0 0 2.5px #0d1838,0 0 0 1.5px #b8402d}
.smn-x{width:44px;height:44px;display:grid;place-items:center;border-radius:12px;color:#e9eefb;font-size:20px;line-height:1;text-decoration:none}
.smn-list{list-style:none;margin:0;padding:0;display:grid;gap:2px}.smn-list li{margin:0;padding:0}
.smn-list a,.smn-list a:hover,.smn-head a,.smn-head a:hover,a.smn-btn:hover,a.smn-dim:hover{text-decoration:none}.smn-list a{color:var(--smn-ink,#eef3ff);-webkit-tap-highlight-color:transparent}
.smn-a{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:50px;padding:8px 10px;border-radius:12px;font-weight:700;font-size:16.5px;letter-spacing:-.01em}
.smn-a::after{content:"";flex:none;width:8px;height:8px;border-top:2px solid var(--smn-gold,#d9b66a);border-right:2px solid var(--smn-gold,#d9b66a);transform:rotate(45deg);opacity:.85;margin-right:4px}
.smn-a small{display:block;margin-top:1px;font-weight:400;font-size:12.5px;color:var(--smn-sub,#9db0d3)}
.smn-a em{font-style:normal;font-size:11.5px;font-weight:800;color:#1a1405;background:var(--smn-gold,#d9b66a);border-radius:999px;padding:1px 8px;margin-left:7px;vertical-align:1.5px}
.smn-a[aria-current],.smn-a:active,.smn-two a:active,.smn-cats a:active{background:var(--smn-on,rgba(217,182,106,.16))}.smn-a[aria-current]{color:var(--smn-gold2,#f3e3b5)}
.smn-cats{display:flex;flex-wrap:wrap;gap:6px;padding:2px 6px 12px 10px}
.smn-cats a{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--smn-line,#2f4273);background:var(--smn-chip,rgba(255,255,255,.05));font-size:13.5px;font-weight:600;color:var(--smn-ink2,#dfe8fb)}
.smn-list .smn-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px 6px 10px 10px;border-top:1px solid var(--smn-line2,rgba(217,182,106,.2));border-bottom:1px solid var(--smn-line2,rgba(217,182,106,.2));margin:2px 0 6px}
.smn-two a{display:flex;align-items:center;justify-content:center;min-height:46px;padding:4px 8px;border-radius:12px;border:1px solid var(--smn-gold,#d9b66a);background:var(--smn-on,rgba(217,182,106,.1));color:var(--smn-gold2,#f3e3b5);font-weight:700;font-size:14.5px;text-align:center;line-height:1.3}
html.smn-lock,html.smn-lock body{overflow:hidden!important}
@media (max-width:768px){.smn-btn{display:inline-grid}}
@media (min-width:769px){.smn{display:none}}
@media (prefers-reduced-motion:reduce){.smn,.smn-dim,.smn-panel{transition:none}}
@media print{.smn,.smn-btn{display:none!important}}
`;
