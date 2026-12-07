// 서버 렌더 페이지 공통 틀: 밝은 한지·민화 톤, 모바일 우선. 기질 팔레트는 CSS 변수(--c-main/sub/accent)로 페이지마다 바뀜.
export const SITE = 'https://saju.pinda.kr';
import { BRAND, BRAND_EN } from '../brand.js';
import { familyBlock, familyScript, FAMILY_CSS } from '../family.js';   // 핀다 운세 패밀리 꼬리말(2026-12-07)
import { EL_COLOR } from '../ilju/data.js';
import { ink, inkBig } from './contrast.js';   // 글자 대비(18차)   // 사이트 이름은 src/brand.js 한 곳에서 정한다
import { MENU_CSS, GUARD_CSS, menuButton, menuPanel, menuScript, hookBar } from './menu.js';   // 모바일 햄버거 메뉴·좌우 고정(17차)
export { BRAND, BRAND_EN };
export const DISCLAIMER = '전통 명리학을 바탕으로 한 해석입니다. 운의 흐름을 미리 읽어 좋은 기운은 더 살리고, 나쁜 기운은 피해 갈 수 있도록 돕습니다.';
const ADS = true;   // 애드센스 로더(기존 홈·블로그와 같은 것). 도감·홈 같은 색인 대상 페이지에만 넣음

export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
export const SHARE_V = 6;   // public/js/pinda-share.js(결과 공유 버튼)를 고치면 올림
export const SHARE_JS = `/js/pinda-share.js?v=${SHARE_V}`;
// 팔레트 색은 종이 위 글자·흰 글자의 바탕으로 쓰이므로 읽히는 값으로 바꿔 내보낸다(18차 대비 점검). 원래 색은 --c-raw
export const paletteStyle = p => p ? `--c-main:${ink(p.main)};--c-sub:${p.sub};--c-accent:${ink(p.accent)};--c-raw:${p.main}` : '';
export const EL_INK = Object.fromEntries(Object.entries(EL_COLOR).map(([k, v]) => [k, ink(v)]));      // 오행 색: 종이 위 작은 글자용
export const EL_BIG = Object.fromEntries(Object.entries(EL_COLOR).map(([k, v]) => [k, inkBig(v)]));   // 오행 색: 종이 위 큰 글자(한자)용
// 그림 주소: 실제 webp 가 없으면 Worker 가 팔레트 SVG 를 대신 내보냄. opts.inlineArt 는 로컬 미리보기(파일로 열기)용
export const DARK_V = 16;   // public/css/dark.css(다크 테마·포스터형 화면)를 고치면 올림
export const OG_HOME_V = 6;   // public/og/home.jpg·og/t/*.jpg 를 다시 만들면 올림(seo.js 의 OG_T_V 와 같은 값)
export const IMG_V = 2;   // 그림 파일을 같은 이름으로 교체하면 올림 (브라우저에 남은 옛 그림·자리표시를 새로 받게)
export const artSrc = (c, opts) => opts?.inlineArt ? opts.inlineArt(c) : `/img/ilju/${c.id}.webp?v=${IMG_V}`;
// 기질 큰 그림은 640 파생(public/img/ilju-640, 장당 약 100KB)을 기본으로 쓰고, 넓은 화면에서만 1024 원본(약 400KB)을 받는다.
// sizes 를 실제 폭보다 작게(54vw) 적어 고해상도 휴대폰도 640 을 받게 한다. 파생 만들기: node tools/make-ilju-640.mjs
export const ART_SIZES = '(max-width: 700px) 54vw, 320px';   // 도감 상세의 그림 칸은 PC에서 약 300px
export const art640 = c => `/img/ilju-640/${c.id}.webp?v=${IMG_V}`;
export const artSet = c => `${art640(c)} 640w, ${artSrc(c)} 1024w`;
export const artImg = (c, opts, sizes = ART_SIZES) => opts?.inlineArt ? `src="${opts.inlineArt(c)}"` : `src="${art640(c)}" srcset="${artSet(c)}" sizes="${sizes}"`;
// 목록·케미 카드용 작은 그림(384px). 파일(public/img/thumb/…)이 없으면 Worker 가 원본 그림을 대신 내보냄
export const thumbSrc = (c, opts) => opts?.inlineArt ? opts.inlineArt(c) : `/img/thumb/ilju/${c.id}.webp?v=${IMG_V}`;
export const stemSrc = st => `/img/thumb/stem/${st.id}.webp?v=${IMG_V}`;

export const CSS = `
:root{--bg:#f6efe1;--paper:#fffaf0;--ink:#2b2420;--muted:#675a4d;--line:#e3d5bb;--red:#b8402d;--c-main:#2f6b4f;--c-sub:#e6efe2;--c-accent:#b8492f;
--serif:"Gowun Batang","Nanum Myeongjo","Noto Serif KR","Apple SD Gothic Neo","Batang",serif;--sans:Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background-color:var(--bg);color:var(--ink);font:16px/1.75 var(--sans);word-break:keep-all;overflow-wrap:anywhere;
background-image:radial-gradient(rgba(120,90,40,.07) 1px,transparent 1.2px),radial-gradient(rgba(120,90,40,.045) 1px,transparent 1.2px);background-size:23px 23px,13px 13px;background-position:0 0,7px 9px}
a{color:var(--c-main);text-underline-offset:3px}img{max-width:100%;height:auto;display:block}
h1,h2,h3{font-family:var(--serif);line-height:1.35;letter-spacing:-.02em;margin:0}
h1{font-size:clamp(25px,6.6vw,34px)}h2{font-size:clamp(20px,5.2vw,25px);margin:0 0 12px}h3{font-size:17px}
p{margin:0 0 12px}ul{margin:0;padding-left:20px}small{color:var(--muted)}
.wrap{max-width:720px;margin:0 auto;padding:0 16px}
.top{position:sticky;top:0;z-index:20;background:rgba(246,239,225,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;height:54px;gap:4px;padding:0 12px}
.logo{font-family:var(--serif);font-weight:700;font-size:18px;color:var(--ink);text-decoration:none;display:flex;align-items:center;gap:7px;white-space:nowrap}
.logo i{width:20px;height:20px;flex:none;border-radius:50%;background:var(--red);display:inline-block;box-shadow:inset 0 0 0 3px var(--paper),0 0 0 1.5px var(--red)}
.top nav{display:flex;gap:2px;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch}.top nav::-webkit-scrollbar{display:none}.top nav a{flex:none;padding:7px 8px;font-size:14px;font-weight:600;letter-spacing:-.02em;color:var(--ink);text-decoration:none;border-radius:999px;white-space:nowrap}
/* 좁은 화면: 로고·글자·간격을 줄여 메뉴 네 개가 한 줄에 들어오게(390px 기준). 그래도 넘치는 폭(380px 미만)은 가로로 밀어 보고, 더 있다는 표시로 오른쪽 끝을 흐리게 */
/* 768px 이하: 가로 메뉴 대신 로고 + 오른쪽 ☰ 버튼(판은 menu.js). 가로로 미는 메뉴는 쓰지 않는다(17차) */
@media (max-width:768px){.top nav{display:none}.top .wrap{padding:0 14px}}
@media (max-width:430px){.logo{font-size:17px;gap:6px}.logo i{width:18px;height:18px;box-shadow:inset 0 0 0 2.5px var(--paper),0 0 0 1.5px var(--red)}}
.top nav a[aria-current],.top nav a:hover{background:var(--c-sub);color:var(--c-main)}
main{padding:18px 0 40px}section{margin:0 0 28px}
.crumb{font-size:13px;color:var(--muted);margin:0 0 12px}.crumb a{color:var(--muted)}
.panel{background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:0 2px 0 rgba(120,90,40,.06)}
.hero{background:linear-gradient(180deg,var(--c-sub),var(--paper) 78%);border:1px solid var(--line);border-radius:22px;padding:22px 18px;position:relative;overflow:hidden}
.hero:before{content:"";position:absolute;right:-46px;top:-46px;width:150px;height:150px;border-radius:50%;background:var(--c-accent);opacity:.16}
.hero>*{position:relative}
/* 기질 상세 첫 화면: 그림(정사각)을 제목 카드 맨 위에 크게 */
.hero.char{padding:14px 14px 20px}.hero.char:before{display:none}
.portrait{margin:0 0 16px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:var(--c-sub)}
.portrait img{width:100%;aspect-ratio:1/1;object-fit:cover}.portrait figcaption{font-size:11.5px;color:var(--muted);padding:5px 10px;background:var(--paper)}
.hero.char .in{padding:0 4px}
@media(min-width:640px){.hero.char{display:grid;grid-template-columns:300px 1fr;gap:20px;align-items:start;padding:18px}.hero.char .portrait{margin:0}}
.eyebrow{font-size:13px;font-weight:700;color:var(--c-main);letter-spacing:.04em;margin:0 0 6px}
.lead{font-size:16.5px;color:#4a3f36;margin:10px 0 0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:50px;padding:0 20px;border:0;border-radius:14px;background:var(--c-main);color:#fff;font:700 16px var(--sans);text-decoration:none;cursor:pointer;width:100%;box-shadow:0 3px 0 rgba(0,0,0,.14)}
.btn:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.14)}.btn[disabled]{opacity:.6}
.btn.alt{background:var(--c-accent)}.btn.ghost{background:var(--paper);color:var(--c-main);border:1.5px solid var(--c-main);box-shadow:none}.btn.sm{min-height:42px;font-size:14.5px;padding:0 14px}
.row{display:grid;gap:8px}.row.two{grid-template-columns:1fr 1fr}.row.three{grid-template-columns:repeat(3,1fr)}
form.birth{display:grid;gap:12px;margin-top:14px}
.f{display:grid;gap:5px;font-size:14px;font-weight:700}.f input{height:50px;border:1.5px solid var(--line);border-radius:12px;padding:0 14px;font:500 17px var(--sans);background:#fff;color:var(--ink);width:100%}
.f input:focus{outline:2px solid var(--c-main);outline-offset:1px}.f input:disabled{background:#f1eadb;color:var(--muted)}
fieldset.seg{border:0;margin:0;padding:0;display:grid;gap:5px;min-width:0}fieldset.seg legend{font-size:14px;font-weight:700;padding:0;margin-bottom:5px}
.seg div{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;border:1.5px solid var(--line);border-radius:12px;overflow:hidden;background:#fff}
.seg label{position:relative;display:block}.seg input{position:absolute;opacity:0;inset:0}.seg span{display:block;text-align:center;padding:12px 4px;font-size:15px;font-weight:600;color:var(--muted);cursor:pointer}
.seg input:checked+span{background:var(--c-main);color:#fff}.seg input:focus-visible+span{outline:2px solid var(--c-accent);outline-offset:-3px}
.chk{display:flex;align-items:center;gap:8px;font-size:14.5px;font-weight:600}.chk input{width:20px;height:20px;accent-color:var(--c-main)}
.hint{font-size:13px;color:var(--muted);margin:0;text-align:center}.err{font-size:14px;color:var(--red);font-weight:700;margin:0}
[hidden]{display:none!important}
/* 내 타고난 기질 카드 */
.mycard{margin-top:16px;background:var(--paper);border:1.5px solid var(--c-main);border-radius:22px;overflow:hidden;box-shadow:0 10px 30px rgba(90,60,20,.14)}
.mycard .art{background:var(--c-sub)}.mycard .art img{width:100%;aspect-ratio:1/1;object-fit:cover}
.mycard .body{padding:16px 18px 6px}.ganji{font-size:14px;font-weight:700;color:var(--c-main);margin:0 0 2px;letter-spacing:.03em}
.mycard h3{font-size:25px}.nick{color:var(--muted);margin:4px 0 12px;font-size:15px}
.quote{margin:0 0 14px;padding:12px 14px;border-radius:14px;background:var(--c-sub);border-left:5px solid var(--c-accent);font-family:var(--serif);font-weight:700;font-size:17px;line-height:1.5}
.pillars{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;margin:0 0 12px}
.pillars div{text-align:center;border:1px solid var(--line);border-radius:12px;padding:7px 2px;background:#fff;font-size:12px;color:var(--muted)}
.pillars b{display:block;font:700 19px var(--serif);color:var(--ink)}.pillars .me{border-color:var(--c-main);background:var(--c-sub)}
.bars{display:grid;gap:6px;margin:0 0 10px}.bar{display:grid;grid-template-columns:34px 1fr 22px;align-items:center;gap:8px;font-size:13.5px;font-weight:700}
.bar i{display:block;height:12px;border-radius:999px;background:#eee3cd;overflow:hidden}.bar i b{display:block;height:100%;border-radius:999px}
.note{font-size:13px;color:var(--muted);margin:0 0 6px}
.actions{display:grid;gap:8px;padding:10px 18px 18px}
/* 목록·카드 */
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}@media(min-width:600px){.grid{grid-template-columns:repeat(3,1fr)}}
.ch{display:block;text-decoration:none;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-bottom:4px solid var(--c-main);border-radius:16px;position:relative;overflow:hidden}
.ch .th{width:100%;aspect-ratio:1/1;object-fit:cover;background:var(--c-sub)}
.ch .tx{display:block;padding:9px 11px 11px}.ch b{display:block;font:700 15.5px var(--serif);line-height:1.35}
.ch small{display:block;font-size:12.5px;color:var(--muted);margin-top:2px}.ch small i{font-style:normal;font-family:var(--serif);color:var(--c-main);font-weight:700;margin-left:4px}
.ch em{position:absolute;right:8px;top:8px;font-style:normal;font-size:11px;font-weight:700;color:var(--c-main);border-radius:999px;padding:1px 8px;background:rgba(255,250,240,.93)}
/* AI 사주 선생님 카드 */
.tgrid{display:grid;grid-template-columns:1fr;gap:9px}@media(min-width:560px){.tgrid{grid-template-columns:1fr 1fr}}
.tc{display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center;text-decoration:none;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-left:5px solid var(--c-main);border-radius:16px;padding:9px 12px 9px 9px}
.tc img{width:72px;height:72px;border-radius:50%;object-fit:cover;background:var(--c-sub)}.tc .tx{display:block;min-width:0;position:relative}
.tc em{font-style:normal;font-size:11.5px;font-weight:700;color:#fff;background:var(--c-main);border-radius:999px;padding:1px 8px}.tc b{display:block;font:700 16.5px var(--serif);margin-top:3px}
.tc small{display:block;font-size:13px;color:var(--muted)}.tc i{position:absolute;right:0;top:0;font-style:normal;font-size:13px;font-weight:700;color:var(--c-main)}
.tlinks{margin:18px 0 0;padding:14px;border-radius:16px;background:var(--paper);border:1px solid var(--line)}.tlinks h3{margin:0 0 10px;font-size:16px}.tlinks .note{margin:8px 0 0}
.cats{display:flex;flex-wrap:wrap;gap:7px;margin:14px 0 0}.cats a{font-size:14.5px;font-weight:700;padding:8px 14px;border-radius:999px;background:#fff;border:1.5px solid var(--c-main);color:var(--c-main);text-decoration:none}
.avatar{width:84px;height:84px;border-radius:50%;object-fit:cover;border:3px solid var(--c-main);box-shadow:0 0 0 4px var(--c-sub);background:var(--c-sub)}
.stemhead{display:flex;align-items:center;gap:12px;margin:0 0 10px}.stemhead .avatar{width:62px;height:62px;flex:none}.stemhead h2{margin:0 0 2px}.stemhead p{margin:0}
.says{display:grid;grid-template-columns:54px 1fr;gap:10px;align-items:start}.says .avatar{width:54px;height:54px;border-width:2px;box-shadow:none}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0;padding:0;list-style:none}.chips li,.chip{font-size:13px;font-weight:600;padding:4px 10px;border-radius:999px;background:#fff;border:1px solid var(--line);color:#4a3f36;text-decoration:none}
.tabs{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}.tabs a{flex:none;font-size:14px;font-weight:700;padding:7px 12px;border-radius:999px;border:1px solid var(--line);background:var(--paper);text-decoration:none;color:var(--ink)}
.two-col{display:grid;gap:10px}@media(min-width:600px){.two-col{grid-template-columns:1fr 1fr}}
.list{list-style:none;padding:0;display:grid;gap:8px}.list li{padding:10px 12px 10px 38px;border-radius:12px;background:#fff;border:1px solid var(--line);position:relative}
.list li:before{position:absolute;left:12px;top:9px;font-weight:700}.good li:before{content:"◎";color:var(--c-main)}.care li:before{content:"△";color:var(--c-accent)}
.figure{border-radius:18px;overflow:hidden;border:1px solid var(--line);background:var(--c-sub);margin:14px 0 0}.figure img{width:100%;aspect-ratio:1/1;object-fit:cover}
.figure figcaption{font-size:12px;color:var(--muted);padding:6px 10px;background:var(--paper)}figure{margin:0}
.say{margin:0 0 8px;padding:12px 14px;border-radius:4px 16px 16px 16px;background:var(--c-sub);font-family:var(--serif);font-weight:700}
section[id],.prose h2[id]{scroll-margin-top:66px}.prose h2{margin-top:26px}.prose h3{margin:16px 0 6px}.prose blockquote{margin:0 0 12px;padding:10px 14px;border-left:4px solid var(--c-accent);background:var(--c-sub);border-radius:0 12px 12px 0}
.basis{font-size:14.5px;background:#fff;border:1px dashed var(--c-main);border-radius:14px;padding:12px 14px}
.faq details{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:0 14px;margin-bottom:8px}
.faq summary{cursor:pointer;font-weight:700;padding:13px 0;list-style:none;display:flex;justify-content:space-between;gap:10px}.faq summary::-webkit-details-marker{display:none}
.faq summary:after{content:"＋";color:var(--c-main)}.faq details[open] summary:after{content:"－"}.faq details p{padding-bottom:6px}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pager a{display:block;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--paper);text-decoration:none;color:var(--ink);font-weight:700;font-size:14.5px}
.pager a small{display:block;font-weight:500}.pager a:last-child{text-align:right}
.pair{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;text-align:center}.pair .avatar{display:block;margin:4px auto 10px}.pair .x{font:700 22px var(--serif);color:var(--c-accent)}
.steps{counter-reset:s;list-style:none;padding:0;display:grid;gap:8px}.steps li{counter-increment:s;padding:12px 12px 12px 50px;position:relative;background:var(--paper);border:1px solid var(--line);border-radius:14px}
.steps li:before{content:counter(s);position:absolute;left:12px;top:11px;width:28px;height:28px;border-radius:50%;background:var(--c-main);color:#fff;display:grid;place-items:center;font-weight:700;font-size:14px}
footer.site{border-top:1px solid var(--line);padding:22px 0 40px;font-size:13px;color:var(--muted);background:rgba(255,250,240,.6)}
footer.site a{color:var(--muted);margin-right:10px;white-space:nowrap}footer.site p{margin:0 0 8px}
.toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#2b2420;color:#fff;padding:11px 16px;border-radius:12px;font-size:14px;z-index:50;max-width:88vw;text-align:center}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
.mine{display:grid;gap:10px;margin:0 0 4px;padding:12px 14px;border-radius:14px;background:rgba(217,182,106,.12);border:1px solid rgba(217,182,106,.55);text-align:left}
.mine p{margin:0;line-height:1.45}.mine b{display:block;font-size:15px}.mine span{font-size:12.5px;opacity:.85}
.mine div{display:flex;flex-wrap:wrap;gap:8px}.mine button{min-height:42px;padding:0 12px;border-radius:10px;border:1px solid rgba(217,182,106,.65);background:transparent;color:inherit;font-weight:700;font-size:13.5px;cursor:pointer}
.mine .mine-go{background:#d9b66a;border-color:#d9b66a;color:#1b1608}
.mine-ck{display:flex;align-items:center;gap:8px;font-size:13.5px;line-height:1.4}.mine-ck input{width:18px;height:18px;flex:none}
${GUARD_CSS}${MENU_CSS}${FAMILY_CSS}`;

const NAV = [['/t', '사주 선생님'], ['/today', '오늘의 운세'], ['/ilju', '일주 도감'], ['/gunghap', '궁합 초대'], ['/blog/', '블로그'], ['/my', '내 풀이']];
// 판매자 정보: wrangler.toml [vars] 의 BIZ_* 가 기준(요청마다 setSite 로 들어옴). 값이 비어 있으면 아래 기본값을 써서 표시가 빠지지 않게 한다
// 통신판매업 신고번호(BIZ_MAIL_ORDER_NO)는 값이 있을 때만 항목을 표시한다(비어 있으면 라벨도 나오지 않음)
const SELLER = { name: '애드블스', ceo: '박서희', regNo: '479-93-02093', address: '충청남도 천안시 동남구 청수로 15, 101동 1504호', kakao: 'newtr' };
let BIZ = {};
export const setSite = s => { BIZ = s?.biz || {}; };
export const seller = () => ({ name: BIZ.name || SELLER.name, ceo: BIZ.ceo || SELLER.ceo, regNo: BIZ.regNo || SELLER.regNo, address: BIZ.address || SELLER.address,
  mailOrderNo: BIZ.mailOrderNo || '', kakao: BIZ.kakao || SELLER.kakao, phone: BIZ.phone || '', email: BIZ.email || '' });
// address:false → 주소 없이(사이트 푸터. 2026-11-25 사용자 지시). 결제 전 '판매자 정보'에는 주소를 그대로 둔다
export function sellerText({ address = true } = {}) {
  const s = seller();
  return `상호 ${esc(s.name)} · 대표 ${esc(s.ceo)} · 사업자등록번호 ${esc(s.regNo)}${s.mailOrderNo ? ` · 통신판매업 신고번호: ${esc(s.mailOrderNo)}` : ''}<br>${address ? `사업장 주소 ${esc(s.address)} · ` : ''}문의 카카오톡 ${esc(s.kakao)}${s.phone ? ` · 전화 ${esc(s.phone)}` : ''}${s.email ? ` · 이메일 ${esc(s.email)}` : ''}`;
}
export function header(active, hook = null) {
  return `<header class="top"><div class="wrap"><a class="logo" href="/" aria-label="${BRAND} 홈"><i></i>${BRAND}</a>
<nav aria-label="주요 메뉴">${NAV.map(([h, t]) => `<a href="${h}"${h === active ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>${menuButton()}</div></header>${hookBar(hook)}`;
}
export function footer() {
  return `<footer class="site"><div class="wrap">
${familyBlock('footer')}
<p><b>${DISCLAIMER}</b></p>
<p><a href="/t">사주 선생님</a><a href="/#me">내 타고난 기질 카드</a><a href="/ilju">일주 도감</a><a href="/gunghap">궁합 초대</a><a href="/ask">사주 질문하기</a><a href="/blog/">블로그</a><a href="/guide">이용안내</a><a href="/about">소개</a><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a></p>
<p>${sellerText({ address: false })}</p>
<p>© 2026 ${BRAND}</p></div></footer>${familyScript()}`;
}

// 생년월일 입력창 (홈·도감 상단·궁합 공통). 실제 동작은 /js/pinda-card.js
// compact: 도감 페이지 상단용(성별 칸 생략 — 카드 계산에는 필요 없고 궁합 초대 때만 씀)
export function birthForm({ cta = '내 타고난 기질 카드 보기', endpoint = '/api/ilju/card', token = '', auto = false, nick = false, compact = false, idp = 'b' } = {}) {
  const seg = (legend, name, opts) => `<fieldset class="seg"><legend>${legend}</legend><div>${opts.map(([v, t, on]) =>
    `<label><input type="radio" name="${name}" value="${esc(v)}"${on ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  return `<form class="birth" data-pinda-birth data-endpoint="${esc(endpoint)}"${token ? ` data-token="${esc(token)}"` : ''}${auto ? ' data-auto' : ''} novalidate>
<label class="f"><span>생년월일</span><input name="date" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="예: 19900215" required aria-describedby="${idp}-hint"></label>
${seg('양력 / 음력', 'calendar', [['양력', '양력', 1], ['음력', '음력'], ['음력(윤달)', '음력 윤달']])}
<div class="row two" style="align-items:end"><label class="f"><span>태어난 시간 <small>(선택)</small></span><input name="time" type="time" disabled aria-label="태어난 시간"></label>
<label class="chk" style="height:50px"><input type="checkbox" name="notime" checked> 시간 모름</label></div>
${compact ? '' : seg('성별 <small>(선택)</small>', 'gender', [['여성', '여성'], ['남성', '남성'], ['', '선택 안 함', 1]])}
${nick ? '<label class="f"><span>별명 <small>(선택, 상대에게 보여요 · 10자 이내)</small></span><input name="nick" maxlength="10" autocomplete="off" placeholder="예: 민지"></label>' : ''}
<button class="btn" type="submit">${esc(cta)}</button>
<p class="err" role="alert" hidden></p>
<p class="hint" id="${idp}-hint">로그인 없이 바로 확인 · 입력한 생년월일은 서버에 저장하지 않아요</p>
</form><div data-pinda-result aria-live="polite"></div>`;
}

export function page({ title, description, canonical, path, ogImage, ogType = 'website', keywords, robots, palette, active, body, ld = [], scripts = true, ads = false, origin = SITE, inlineHead = '', htmlClass = 'dk', themeColor = '#0b1530', hook = null }) {
  const url = canonical || origin + (path || '/');
  const img = ogImage || `${origin}/og/home.jpg?v=${OG_HOME_V}`;   // 기본 공유 그림 = 홈 카드(tools/make-teacher-og.mjs). 옛 /og.png 는 이름이 바뀌어 쓰지 않는다
  return `<!doctype html>
<html lang="ko"${htmlClass ? ` class="${htmlClass}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${themeColor}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${keywords?.length ? `<meta name="keywords" content="${esc(keywords.join(', '))}">\n` : ''}<meta name="robots" content="${robots || 'index, follow, max-image-preview:large, max-snippet:-1'}">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%23b8402d'/%3E%3Ccircle cx='16' cy='16' r='10' fill='none' stroke='%23fffaf0' stroke-width='2.5'/%3E%3C/svg%3E">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="alternate" type="application/rss+xml" title="${BRAND} 새 글" href="/rss.xml">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="${BRAND_EN} (${BRAND})">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
${ld.map(jsonLd).join('\n')}
<style>${CSS}</style>
<link rel="stylesheet" href="/css/dark.css?v=${DARK_V}">${inlineHead}
${ads && ADS ? '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4030620718116834" crossorigin="anonymous"></script>' : ''}
</head>
<body${palette ? ` style="${paletteStyle(palette)}"` : ''}>
${header(active, hook)}
<main><div class="wrap">
${body}
</div></main>
${footer()}
${menuPanel(active)}
${scripts === true ? '<script src="/js/pinda-card.js?v=8" defer></script>' : scripts ? [].concat(scripts).map(s => `<script src="${s}" defer></script>`).join('') : ''}${scripts === false ? '' : `<script src="${SHARE_JS}" defer></script>`}${menuScript()}
</body></html>`;
}

export const breadcrumbLd = (origin, items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + p })) });
