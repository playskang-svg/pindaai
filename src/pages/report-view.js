// AI 사주 선생님 화면: /t(목록), /t/<id>(상세·무료 미리보기·결제), /t/today(일광도령 무료), /report/<주문>(결제 확인·열람·재열람), 웹 풀이(그래프·대운·달력·인쇄용 CSS)
import { BRAND } from '../brand.js';
import { page, esc, paletteStyle, artSrc, thumbSrc, stemSrc, sellerText, seller, breadcrumbLd, DISCLAIMER, SITE, artImg, EL_INK, EL_BIG } from './layout.js';
import { ink } from './contrast.js';   // 글자 대비(18차)
import { EL_COLOR, STEMS_H, BR_H, stems, ELEMENTS, josa } from '../ilju/data.js';
import { TEACHERS, TODAY, PACKAGE, ADDON, TOJEONG, REPORT_PLANS, findTeacher, stemOf, teacherName, teacherImg, teacherThumb, teacherVideo, teacherPhoto, teacherPhotoS, teacherCard, byCategory, won } from './teachers.js';
import { characterOf, sampleOf, needsPartner, KEEP_DAYS } from './report-lib.js';
import { ASK_MAX, askQuota } from './report-ask.js';
import { posterCopy } from './cro.js';
import { shareBar } from './share.js';   // 결과 공유 버튼(18차)   // 잠긴 풀이 옆 한 줄 소개(카피의 tocTeasers)
import { seoOf, seoSection, seoTitle, teacherLd, packageLd, listLd, ogT } from './seo.js';   // 검색용 제목·설명·본문·구조화 데이터·공유 그림

import { miniStats, fbBar, ziweiBoard } from './fun.js';   // 읽는 재미 요소(19차): 장별 스탯·장 끝 의견·명반 틀
import { TODAY_CSS } from './today-css.js';
const SCRIPT = '/js/pinda-report.js?v=17', POSTER_JS = '/js/pinda-poster.js?v=6', GLOSS_JS = '/js/glossary.gen.js?v=1', READ_JS = '/js/pinda-read.js?v=2', TTS_JS = '/js/pinda-tts.js?v=4';   // pinda-read.js: 쉬운 말 풀이·장 끝 의견·오늘 해볼 것   // pinda-poster.js: 하단 고정 바·결제 판·분석 중·책장 넘김
// 프리미엄 연출(docs/revamp/PREMIUM-FX.md): 모양은 report-premium.css, 동작·소리는 report-fx.js. 그림 소재는 public/img/fx 에 있는 이름만 찾게 한다(없는 파일 요청 0건).
// 소재를 더하거나 바꾸면 FX_ASSETS 목록과 FX_ASSETS_V 를 고친다.
const FX = '/js/report-fx.js?v=3', FX_CSS = '/css/report-premium.css?v=1', FX_ASSETS_V = '1';
const FX_ASSETS = 'badge-frame,card-back,card-frame,card-frame-legend,dialog-frame,gate-left,gate-right,gold-corner,hanji-bg,hwaseonji-bg,ink-wash,lantern-off,lantern-on,map-scroll,pae-1,pae-2,pae-3,santong,seal-broken,seal-stamp,seal-talisman';
const AI_TEACHER = '선생님은 AI 사주 선생님입니다. 실제 인물이 아니며 상담 경력이나 이력은 없습니다. 사주 풀이는 만세력 계산 결과에 맞춰 미리 써 둔 글을 엮어 만듭니다.';
export const sellerInfo = () => `<div class="seller"><b>판매자 정보</b><br>${sellerText()}</div>`;
/** 측정용 상품 정보(2026-12-14): 폼에 상품 이름·값을 실어 보내 화면 스크립트가 GA4 이벤트에 그대로 쓴다. 가격표는 teachers.js REPORT_PLANS 하나만 본다 */
const planMeta = id => REPORT_PLANS.find(p => p.id === id) || {};
export const refundNotice = () => `<div class="refund"><b>환불 안내 (결제 전에 꼭 확인해 주세요)</b><ul>
<li>사주 풀이는 결제 후 바로 볼 수 있는 디지털 콘텐츠입니다. 결제 전에 내 사주팔자와 오행, 첫 번째 풀이 전체, 나머지 풀이의 제목을 무료로 보여 드립니다.</li>
<li><b>'사주 풀이 열람하기'를 눌러 내용을 열기 전에는 전액 환불</b>됩니다.</li>
<li><b>열람 후에는 전자상거래법 제17조 제2항에 따라 청약철회가 제한됩니다.</b> 다만 같은 법 제17조 제3항에 해당하는 경우는 예외입니다.</li></ul></div>`;
const PAYAPP_JS = 'https://lite.payapp.kr/public/api/v2/payapp-lite.js';   // 페이앱 JS 방식 결제창 (휴대폰 번호는 우리 화면에서 받지 않는다: recvphone 은 빈 값)
export const PAY_NOTE = '결제는 페이앱(PayApp) 결제창에서 진행돼요. 결제창에서 휴대폰 번호를 묻는다면 페이앱의 결제 절차이고, 사주핀다AI는 그 번호를 받거나 저장하지 않아요.'.replace('사주핀다AI', BRAND);
/** 동의 문구의 수집 항목(휴대폰 번호는 받지 않는다, 19차) */
export const AGREE_ITEMS = `(항목: 이름, 생년월일·태어난 시간, 성별, 로그인 계정의 식별값·닉네임 / 목적: 사주 풀이 제공과 내 풀이 다시 보기, 결제 확인·환불 처리 / 보관: 사주 풀이 재열람 기간 ${KEEP_DAYS}일, 결제 기록은 법령에 따라 5년)`;
/** 구매 전 로그인 안내(19차). 금액은 넣지 않는다. 버튼은 화면 스크립트(pinda-report.js)가 지금 입력·선택을 기억해 두고 로그인으로 보낸다. back: 로그인 뒤 돌아올 주소 */
// kind 'view': 로그인 전 미리보기 자리(2026-12-01 사용자 지시 '로그인 안하면 아무것도 못 보는거야'). 로그인하고 돌아오면 미리보기만 다시 만든다(구매 판은 열지 않음)
export const loginGate = ({ providers = {}, back = '/t', title = '', kind = 'buy' } = {}) => { const r = encodeURIComponent(back || '/t'), view = kind === 'view';
  return `<div class="lg" data-login-gate="${view ? 'view' : 'buy'}">${title ? `<p class="lg-p">${esc(title)}</p>` : ''}<p class="lg-t">${view ? '로그인하면 바로 무료로 볼 수 있어요' : '구매는 로그인한 뒤에 할 수 있어요'}</p>
<ul class="lg-l">${view ? `<li>내 사주팔자·오행과 첫 풀이를 무료로 봐요</li><li>처음 한 번은 전체 풀이도 <b>⏱️ ${TRIAL_MIN}분 무료</b>예요</li>` : '<li>구매한 풀이는 <b>내 풀이</b>에서 언제든 다시 볼 수 있어요</li>'}<li>휴대폰 번호를 입력하지 않아요</li><li>입력한 사주 정보${view ? '는' : '와 고른 상품은'} 그대로 이어져요</li></ul>
${providers.kakao ? `<a class="btn kakao" data-login="kakao" href="/api/auth/kakao/start?returnTo=${r}">카카오로 계속하기</a>` : ''}${providers.google ? `
<a class="btn ghost" data-login="google" href="/api/auth/google/start?returnTo=${r}">구글로 계속하기</a>` : ''}${!providers.kakao && !providers.google ? '<p class="hint">지금은 로그인을 쓸 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>' : ''}
<p class="hint">로그인하면 이 화면으로 돌아와 ${view ? '미리보기가' : '구매 화면이'} 열려요. 카카오 로그인에는 닉네임만 써요.</p></div>`; };

export const REPORT_CSS = `
.thero{text-align:center;padding:18px 16px 22px}.thero img{width:min(100%,360px);aspect-ratio:1/1;object-fit:cover;border-radius:18px;margin:0 auto 14px;border:1px solid var(--line)}.thero .lead{margin-top:8px}
.tsay{display:grid;grid-template-columns:54px 1fr;gap:10px;align-items:start;margin:0 0 16px}.tsay img{width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid var(--t-main,var(--c-main))}
.tsay b{display:block;font-size:12.5px;color:var(--t-main,var(--c-main));margin:0 0 3px}.tsay p{margin:0;padding:11px 14px;border-radius:4px 16px 16px 16px;background:var(--t-sub,var(--c-sub));font-family:var(--serif);font-weight:700;line-height:1.55}
.inner{margin:0 0 16px;padding:12px 14px;border-radius:14px;background:var(--c-sub);border:1px solid var(--line)}.inner>b{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--c-main);margin:0 0 8px}.inner>b img{width:32px;height:32px;border-radius:50%;object-fit:cover}
.inner p{margin:0 0 9px}.inner p:last-child{margin:0}
.banner{background:#2b2420;color:#fff;border-radius:12px;padding:9px 13px;font-size:13.5px;margin:0 0 12px}
.sum{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:end;padding:12px 14px;border-radius:14px;background:var(--c-sub);margin:0 0 12px}
.sum b{font:700 17px var(--serif)}.sum span{grid-column:1;font-size:13px;color:var(--muted)}.sum strong{grid-row:1/3;grid-column:2;font:700 22px var(--serif);color:var(--c-main)}
.agree{align-items:flex-start;font-size:13.5px;font-weight:500;line-height:1.55}.agree input{flex:none;margin-top:2px}
.refund,.seller{font-size:12.5px;color:var(--muted);line-height:1.65;margin-top:14px;padding-top:12px;border-top:1px dashed var(--line)}.refund ul{padding-left:17px;margin-top:4px}.refund b,.seller b{color:#4a3f36}
.toc{list-style:none;padding:0;display:grid;gap:6px;counter-reset:t}.toc li{counter-increment:t;background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:9px 12px 9px 44px;position:relative;font-weight:600}
.toc li:before{content:counter(t) "장";position:absolute;left:12px;top:9px;font-size:13px;color:var(--c-main);font-weight:700}.toc.lock li{color:#5b4d41}.toc.lock li:after{content:"🔒";float:right;font-size:13px}.toc small{font-weight:500;margin-left:6px}
.fade{position:relative;max-height:none}.fade:after{content:"";position:absolute;left:0;right:0;bottom:0;height:54px;background:linear-gradient(180deg,rgba(255,250,240,0),var(--bg))}
.cover{text-align:center;background:linear-gradient(180deg,var(--c-sub),var(--paper) 85%);border:1px solid var(--line);border-radius:22px;padding:16px 16px 22px;margin:0 0 16px}
.cover>img{width:min(100%,400px);aspect-ratio:1/1;object-fit:cover;border-radius:16px;margin:0 auto 14px;border:1px solid var(--line)}.cover .duo{display:flex;justify-content:center;gap:10px;margin:0 0 14px}.cover .duo img{width:46%;aspect-ratio:1/1;object-fit:cover;border-radius:14px;border:1px solid var(--line)}
.cover.mini{display:grid;grid-template-columns:88px 1fr;gap:14px;text-align:left;align-items:center;padding:12px}.cover.mini>img{width:88px;margin:0;border-radius:14px}
.chap{margin:0 0 30px}.chap>h2{display:flex;align-items:baseline;gap:8px;padding-bottom:8px;border-bottom:2px solid var(--c-main);margin-bottom:14px}.chap>h2 i{font-style:normal;font-size:14px;color:var(--c-main);white-space:nowrap}
.sec{margin:0 0 16px}.sec p{margin:0 0 10px}
.rb{font-size:13px;color:var(--muted);background:#fff;border:1px dashed var(--line);border-radius:10px;padding:7px 10px;margin:0 0 9px!important;line-height:1.55}.rb:before{content:"근거 ";font-weight:700;color:var(--c-main)}
.viz{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:14px;margin:0 0 16px}.viz h3{font-size:15px;margin:0 0 10px}.viz .note{margin:8px 0 0}
.pt{width:100%;border-collapse:separate;border-spacing:5px 0;text-align:center;table-layout:fixed}.pt th{font-size:12px;color:var(--muted);font-weight:600;padding-bottom:4px}
.pt td{border:1px solid var(--line);background:#fff;padding:6px 2px;font-size:11.5px;color:var(--muted);line-height:1.35}.pt td b{display:block;font:700 23px var(--serif)}.pt td.me{border-color:var(--c-main);background:var(--c-sub)}
.pt tr:first-of-type td{border-radius:10px 10px 0 0;border-bottom:0}.pt tr.b td{border-top:0}.pt tr.h td{border-top:0;border-radius:0 0 10px 10px;font-size:11px}
.hb{display:grid;grid-template-columns:38px 1fr 80px;align-items:center;gap:8px;font-size:13.5px;font-weight:700;margin:0 0 7px}.hb i{display:block;height:13px;border-radius:999px;background:#eee3cd;position:relative;overflow:hidden}
.hb i b{position:absolute;left:0;top:0;bottom:0;border-radius:999px}.hb span:last-child{font-weight:600;font-size:12.5px;text-align:right}.hb em{font-style:normal;font-size:11px;border-radius:999px;padding:0 6px;margin-left:4px;background:#f1eadb}
.gauge{position:relative;height:18px;border-radius:999px;background:linear-gradient(90deg,#9fb8cf 0 34%,#d9cfb4 34% 47%,#d9a08a 47% 100%);margin:26px 0 6px}
.gauge i{position:absolute;top:-7px;width:4px;height:32px;background:var(--ink);border-radius:2px;transform:translateX(-2px)}.gauge b{position:absolute;top:-27px;transform:translateX(-50%);font-size:13px;white-space:nowrap}
.gl{display:grid;grid-template-columns:34% 13% 53%;font-size:11.5px;color:var(--muted);text-align:center}
.dt{overscroll-behavior-x:contain;display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px}.dt div{flex:none;width:88px;text-align:center;border:1px solid var(--line);border-radius:12px;padding:8px 4px;background:#fff;font-size:11.5px;color:var(--muted)}
.dt b{display:block;font:700 21px var(--serif);color:var(--ink)}.dt .cur{border:2px solid var(--c-main);background:var(--c-sub)}.dt em{display:inline-block;font-style:normal;font-size:11px;border-radius:999px;padding:0 7px;margin-top:3px}
.f-용신{background:#d7ead9;color:#245c36}.f-희신{background:#e6efd8;color:#4a6a25}.f-중립{background:#eee8da;color:#6a5f52}.f-기신{background:#f3dfd6;color:#8a4a34}
.cal{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}@media(min-width:600px){.cal{grid-template-columns:repeat(3,1fr)}}
.cal table{width:100%;border-collapse:collapse;font-size:11px;text-align:center}.cal caption{font:700 13.5px var(--serif);padding-bottom:3px;text-align:left}.cal th{color:var(--muted);font-weight:600;font-size:10px}.cal td{padding:2px 0;height:21px}
.cal .lk{background:var(--c-main);color:#fff;border-radius:50%;font-weight:700}.cal .rs{outline:1.5px dashed var(--c-accent);outline-offset:-3px;border-radius:50%;color:var(--c-accent);font-weight:700}
.legend{font-size:12px;color:var(--muted);margin:8px 0 0}.legend i{display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:-2px;margin:0 4px 0 10px}
.rlist{display:grid;gap:10px}.rlist a{display:grid;grid-template-columns:64px 1fr auto;gap:12px;align-items:center;background:var(--paper);border:1.5px solid var(--c-main);border-radius:16px;padding:10px 14px 10px 10px;text-decoration:none;color:var(--ink)}
.rlist img{width:64px;height:64px;border-radius:50%;object-fit:cover}.rlist b{font:700 16.5px var(--serif)}.rlist small{display:block}.rlist span{font-weight:700;color:var(--c-main)}
.linkbox{display:grid;grid-template-columns:1fr auto;gap:8px}.linkbox input{height:44px;border:1.5px solid var(--line);border-radius:12px;padding:0 12px;font:500 16px var(--sans);background:#fff;min-width:0}
.ask{margin-top:28px;background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:18px 16px}.ask h2{margin:0 0 6px;font-size:20px}.ask .left{display:inline-block;background:var(--c-main);color:#fff;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700;white-space:nowrap}
.qa{border-top:1px dashed var(--line);padding:14px 0}.qa .q{font-weight:700;margin:0 0 8px}.qa .q i{font-style:normal;color:var(--c-main);margin-right:6px}.qa .a{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px}.qa .a b{display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:6px}.qa .a b img{width:28px;height:28px;border-radius:50%}.qa .a p{margin:0 0 10px;line-height:1.75}.qa .a p:last-child{margin:0}
.ask textarea{width:100%;min-height:96px;border:1.5px solid var(--line);border-radius:12px;padding:12px 14px;font:500 16px/1.6 var(--sans);background:#fff;color:var(--ink);resize:vertical}.ask textarea:focus{outline:2px solid var(--c-main);outline-offset:1px}.ask form.birth{margin-top:6px}
.ask-fab{position:fixed;right:14px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:45;display:flex;align-items:center;gap:8px;height:48px;padding:0 16px;border:0;border-radius:999px;background:var(--c-main);color:#fff;font:700 15px var(--sans);box-shadow:0 6px 18px rgba(0,0,0,.3);cursor:pointer}.ask-fab small{background:#fff;color:var(--c-main);border-radius:999px;padding:0 8px;font-size:12px;line-height:20px}
html.bk-on.ask-open:not(.bk-all):not(.bk-last) .bk-after{display:block}html.ask-open .bk-after>:not(.ask):not(.ask-bd){display:none}
.rv-seg{display:flex;gap:4px;max-width:320px;margin:0 auto 12px;padding:4px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid #33477a}.rv-seg button{flex:1;height:38px;border:0;border-radius:999px;background:none;color:#c9d5ee;font:700 14px var(--sans);cursor:pointer}.rv-seg button[aria-pressed=true]{background:#f4d58a;color:#2b2420}
html:not(.rv-sum) .pg[data-v="sum"],html.rv-sum .pg[data-v="full"]{display:none!important}
.sm-head h2{margin:0 0 6px;font:700 21px var(--serif);color:#2b2420}.sm-head p{margin:0 0 14px;font-size:15px;line-height:1.7;color:#4a3f36}.sm-list{display:grid;gap:10px}
.sm-card{display:flex;gap:12px;padding:12px;border-radius:14px;background:#fff;border:1px solid #e9dcc0}.sm-card>div{min-width:0}.sm-card small{display:block;font-size:12px;font-weight:700;color:#8a7a66}.sm-card b{display:block;font:700 16.5px/1.4 var(--serif);color:#2b2420}
.sm-p{margin:6px 0 0;font-size:14px;line-height:1.65;color:#3b322b;word-break:keep-all}.nx-hook{margin:18px 0 0;padding:14px 16px;border:1.5px dashed var(--c-main);border-radius:14px;background:#fffaf0}.nx-hook b{display:block;font:700 15.5px var(--serif);color:var(--c-main)}.nx-hook p{margin:6px 0 8px;font-size:14.5px;line-height:1.55;color:#4a3f36}.nx-hook a{font-weight:700;color:var(--c-main)}.nx-hook .nx-peek{margin:-2px 0 10px;font:italic 500 15px/1.6 var(--serif);color:#6b5a48}.sm-q{margin:4px 0 0;font-size:14.5px;line-height:1.6;color:#4a3f36;word-break:keep-all}.sm-do{margin:7px 0 0;padding:6px 10px;border-radius:10px;background:#fff7df;font-size:13.5px;line-height:1.55;color:#5a4710}.sm-do i{font-style:normal;margin-right:4px}.sm-card a{display:inline-block;margin-top:6px;font-size:13px;font-weight:700;color:var(--c-main)}
.sm-ic,.ch-art span,.stk{display:inline-flex;align-items:center;justify-content:center;flex:none;border-radius:50%;background:linear-gradient(160deg,#fff6dc,#ffe2a0);border:1px solid #ecd49a}.sm-ic{width:48px;height:48px;font-size:26px}.ch-art{display:flex;align-items:center;gap:12px;margin:0 0 14px}.ch-art:before,.ch-art:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,#dcc994)}.ch-art:after{transform:scaleX(-1)}.ch-art span{width:54px;height:54px;font-size:30px}.stk{float:left;width:40px;height:40px;font-size:22px;margin:2px 10px 4px 0}.sx-read:after{content:"";display:block;clear:both}
.tts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 12px;padding:8px 10px;border-radius:12px;background:#f6efdd;border:1px solid #eadfc4;font-size:13px;color:#4a3f36}.tts[hidden]{display:none}.tts label{display:flex;align-items:center;gap:6px}.tts button{height:36px;padding:0 14px;border:0;border-radius:999px;background:var(--c-main);color:#fff;font:700 14px var(--sans);cursor:pointer}.tts.on button{background:#8a3b2e}.tts select{height:34px;border:1px solid #d9c9a3;border-radius:8px;background:#fff;color:#2b2420;font:600 13px var(--sans)}.tts-now{background:rgba(244,213,138,.5);border-radius:6px;box-shadow:0 0 0 4px rgba(244,213,138,.5)}
.ask-bd,.ask-x{display:none}html.ask-open .ask-fab{display:none}@media print{.pg[data-v="sum"]{display:none!important}html.rv-sum .pg[data-v="full"]{display:block!important}}html.ask-open .ask-bd{display:block;position:fixed;inset:0;z-index:59;border:0;background:rgba(0,0,0,.55)}
html.ask-open .ask{position:fixed;left:0;right:0;bottom:0;z-index:60;max-width:560px;margin:0 auto;max-height:84vh;overflow:auto;border-radius:18px 18px 0 0;padding-bottom:calc(18px + env(safe-area-inset-bottom))}html.ask-open .ask-x{display:block;position:absolute;top:10px;right:12px;width:36px;height:36px;border:0;border-radius:50%;background:var(--line);color:var(--ink);font-size:18px;cursor:pointer}
.ask-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.ask-chips button,.ask-nudge button{border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);padding:7px 12px;font:600 13.5px/1.4 var(--sans);text-align:left;cursor:pointer}.ask-nudge{margin:14px 0 0}.ask-nudge button{border-color:var(--c-main);color:var(--c-main)}
.tvid{position:relative;overflow:hidden;border-radius:18px;border:1px solid var(--line);background:var(--paper)}.tvid video{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover}
.tvid-snd{position:absolute;right:8px;bottom:8px;border:0;border-radius:999px;background:rgba(30,22,14,.74);color:#fff;font:600 13px var(--sans);padding:7px 12px;cursor:pointer}.tvid-snd[aria-pressed=true]{background:var(--c-main,#8A6A3B)}
.thero .tvid{width:min(100%,360px);margin:0 auto 14px}.cover>.tvid{width:min(100%,400px);margin:0 auto 14px}.tscene{margin:0 0 14px}.tscene .tvid{width:min(100%,420px);margin:0 auto}
.acts{position:sticky;bottom:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:18px 0 0;z-index:5}
@media print{@page{size:A4;margin:14mm 12mm}html,body{background:#fff!important;background-image:none!important}body{font-size:11.5pt}.top,.noprint,footer.site,.toast,.acts,.crumb{display:none!important}
main{padding:0}.wrap{max-width:none;padding:0}.chap{break-before:page}.sec,.viz,.inner,.tsay,.pt,.cal table{break-inside:avoid}.cover{break-after:avoid;border:0}.dt{flex-wrap:wrap;overflow:visible}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}a{color:inherit;text-decoration:none}}
`;
const head = `\n<style>${REPORT_CSS}</style>\n<link rel="stylesheet" href="${FX_CSS}">\n<script>window.PINDA_FX={assets:"/img/fx/",assetsList:"${FX_ASSETS}",assetsV:"${FX_ASSETS_V}",gate:"off"}</script>`;
const testBanner = t => t ? '<p class="banner noprint">🧪 테스트 모드: 결제 없이 전체 흐름을 확인합니다. 일반 방문자에게는 결제 버튼이 보이지 않습니다.</p>' : '';
const tVars = t => { const p = stemOf(t).palette; return `--t-main:${ink(p.main)};--t-sub:${p.sub}`; };   // 선생님 색도 종이 위 글자로 쓰이므로 읽히는 값으로(18차)
/** 선생님 그림 또는 영상. 영상(public/video/teacher/<id>.mp4)이 있으면 소리 없이 자동 반복하고, 소리는 버튼으로 켠다(pinda-report.js 가 연출 소리 설정과 함께 움직이게 함). 없으면 그림 */
// 사이트에서는 선생님 영상을 쓰지 않는다(영상은 SNS 용). video 를 넘겨도 그림만 낸다. 다시 켜려면 SITE_VIDEO 를 true 로
const SITE_VIDEO = false;
export const teacherMedia = (t, { video: wantVideo = false, src = teacherPhoto(t), alt = '', w = 1024, h = 1024, hi = false, video = SITE_VIDEO && wantVideo } = {}) => (video
  ? `<div class="tvid" data-teacher-video><video muted loop playsinline autoplay preload="metadata" poster="${src}" width="${w}" height="${h}" aria-label="${esc(alt)}"><source src="${teacherVideo(t)}?v=${FX_ASSETS_V}" type="video/mp4"></video><button type="button" class="tvid-snd noprint" data-video-sound aria-pressed="false">🔇 소리 켜기</button></div>`
  : `<img src="${src}" alt="${esc(alt)}" width="${w}" height="${h}"${hi ? ' fetchpriority="high"' : ''}>`);
// 말풍선·대화창의 초상은 늘 그 상품의 선생님(실사 사진)이다. 손님의 타고난 기질 그림은 여기에 쓰지 않는다
export const teacherSay = (t, text, img = '') => !text ? '' : `<div class="tsay" style="${tVars(t)}"><img src="${img || teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="192" height="192" loading="lazy"><div><b>${esc(teacherName(t))} · AI 사주 선생님</b><p>${esc(text)}</p></div></div>`;

/* ---------- 입력칸 ---------- */
function personFields(px, legend, hint = '') {
  const seg = (label, nm, opts) => `<fieldset class="seg"><legend>${label}</legend><div>${opts.map(([v, t, on]) => `<label><input type="radio" name="${px}${nm}" value="${esc(v)}"${on ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  return `<fieldset data-person="${px}" style="border:0;padding:0;margin:0;display:grid;gap:12px;min-width:0"><legend style="font:700 17px var(--serif);padding:0;margin-bottom:4px">${legend}</legend>${hint ? `<p class="hint" style="text-align:left">${hint}</p>` : ''}
<label class="f"><span>이름 <small>(선택 · 풀이에서 불러 드려요)</small></span><input name="${px}name" maxlength="20" autocomplete="off" placeholder="예: 민지"></label>
<label class="f"><span>생년월일</span><input name="${px}date" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="예: 19900215" required></label>
${seg('양력 / 음력', 'calendar', [['양력', '양력', 1], ['음력', '음력'], ['음력(윤달)', '음력 윤달']])}
<div class="row two" style="align-items:end"><label class="f"><span>태어난 시간 <small>(선택)</small></span><input name="${px}time" type="time" disabled></label>
<label class="chk" style="height:50px"><input type="checkbox" name="${px}notime" checked> 시간 모름</label></div>
${seg('성별 <small>(대운 계산에 필요)</small>', 'gender', [['여성', '여성'], ['남성', '남성'], ['', '선택 안 함', 1]])}</fieldset>`;
}
const reportForm = ({ plan, partner, parent, testKey, cta = '무료로 사주팔자·오행 미리보기', me = '내 정보' }) => `<form class="birth" data-report-form data-plan="${esc(plan)}" data-plan-name="${esc(planMeta(plan).name || plan)}" data-plan-price="${Number(planMeta(plan).price) || 0}"${parent ? ` data-parent="${esc(parent.id)}" data-pk="${esc(parent.k)}"` : ''}${testKey ? ` data-test="${esc(testKey)}"` : ''} novalidate>
${personFields('a_', me)}
${partner ? `<hr style="border:0;border-top:1px dashed var(--line);margin:6px 0">${personFields('b_', '상대 정보', '궁합 풀이에 쓰입니다. 상대의 태어난 시간을 몰라도 됩니다.')}` : ''}
<button class="btn" type="submit">${esc(cta)}</button><p class="err" role="alert" hidden></p>
<p class="hint">사주팔자·오행·첫 문단까지는 로그인 없이 무료 · 이어지는 자세한 해석은 로그인하면 볼 수 있어요 · 입력한 정보는 결제 전에는 저장하지 않아요</p></form><div data-report-result aria-live="polite"></div>`;

/* ---------- 그래프 ---------- */
const elOfStem = h => ELEMENTS[STEMS_H.indexOf(h) >> 1], BR_ELI = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4], elOfBranch = h => ELEMENTS[BR_ELI[BR_H.indexOf(h)]];
export function pillarsTable(pl, title = '사주팔자 (사주 원국)') {
  const cols = [['hour', '시주'], ['day', '일주'], ['month', '월주'], ['year', '연주']];
  const cell = (k, f) => { const v = pl[k]; return `<td${k === 'day' ? ' class="me"' : ''}>${v ? f(v) : '<b>?</b>모름'}</td>`; };
  return `<div class="viz"><h3>${esc(title)}</h3><table class="pt"><thead><tr>${cols.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
<tr>${cols.map(([k]) => cell(k, v => `${k === 'day' ? '일간(나)' : esc(v.ss)}<b style="color:${EL_BIG[elOfStem(v.gz[0])]}">${v.gz[0]}</b>${v.ko[0]}`)).join('')}</tr>
<tr class="b">${cols.map(([k]) => cell(k, v => `<b style="color:${EL_BIG[elOfBranch(v.gz[1])]}">${v.gz[1]}</b>${v.ko[1]} · ${esc(v.bs)}`)).join('')}</tr>
<tr class="h">${cols.map(([k]) => cell(k, v => `${esc(v.hid.join(' / '))}${v.un ? `<br>12운성 ${esc(v.un)}` : ''}`)).join('')}</tr></tbody></table>
<p class="note">글자 색은 오행(목·화·토·금·수)입니다. 아랫줄은 지지 속에 든 글자(지장간)와 그 십신입니다.</p></div>`;
}
const LEVEL_NOTE = '기준: 30% 이상 과다 · 10% 미만 부족';
export const elementBars = el => `<div class="viz"><h3>오행 분포</h3>${ELEMENTS.map(e => `<div class="hb"><span style="color:${EL_INK[e]}">${e}</span><i><b style="width:${Math.min(100, el[e].pct * 2)}%;background:${EL_COLOR[e]}"></b></i><span>${el[e].pct}%<em>${esc(el[e].level)}</em></span></div>`).join('')}<p class="note">${LEVEL_NOTE} (막대는 50%를 끝으로 그렸어요)</p></div>`;
export const groupBars = gr => `<div class="viz"><h3>십신군 분포 (일간 제외)</h3>${Object.entries(gr).map(([g, v]) => `<div class="hb"><span>${g}</span><i><b style="width:${Math.min(100, v.pct * 2)}%;background:${EL_COLOR[v.element] || '#999'}"></b></i><span>${v.pct}%<em>${esc(v.level)}</em></span></div>`).join('')}<p class="note">${LEVEL_NOTE}</p></div>`;
export function strengthGauge(s) {
  const x = Math.max(4, Math.min(96, s.score)), names = ['득령', '득지', '득세'];
  return `<div class="viz"><h3>신강·신약 점수</h3><div class="gauge"><b style="left:${Math.max(16, Math.min(84, x))}%">${s.score}점 · ${esc(s.label)}</b><i style="left:${x}%"></i></div>
<div class="gl"><span>신약 (${s.limits?.weak ?? 34} 미만)</span><span>중화</span><span>신강 (${s.limits?.strong ?? 47} 이상)</span></div>
<p class="note">${s.parts.map((p, i) => `${names[i]} ${p.score}/${p.max}${p.ok ? ' ○' : ' ×'}`).join(' · ')}</p></div>`;
}
export const daeunTimeline = (list, d) => !list?.length ? '' : `<div class="viz"><h3>대운 흐름 (10년 단위${d ? ` · ${esc(d.dir)}` : ''})</h3><div class="dt">${list.map(v =>
  `<div${v.current ? ' class="cur"' : ''}>만 ${v.fullAge}세~<b>${v.ganzhi}</b>${esc(v.ko)} · ${esc(v.sipsin)}<br>${v.startYear}~${v.endYear}<br><em class="f-${esc(v.fitLevel)}">${esc(v.fitLevel)}</em>${v.current ? '<br><span style="font-weight:700;color:var(--c-main)">지금</span>' : ''}</div>`).join('')}</div>
<p class="note">색 표시는 대운 천간이 용신·희신·기신 가운데 어디에 해당하는지입니다.</p></div>`;
export function calendar2027(months) {
  const lucky = new Set(months.flatMap(m => m.lucky)), rest = new Set(months.flatMap(m => m.rest)), grids = [];
  for (let i = 0; i < 12; i++) {
    const y = 2027 + Math.floor((1 + i) / 12), mo = (1 + i) % 12, first = new Date(Date.UTC(y, mo, 1)).getUTCDay(), days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    let cells = '<tr>' + '<td></td>'.repeat(first);
    for (let d = 1; d <= days; d++) {
      const date = `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells += `<td${lucky.has(date) ? ' class="lk"' : rest.has(date) ? ' class="rs"' : ''}>${d}</td>` + ((first + d) % 7 === 0 && d < days ? '</tr><tr>' : '');
    }
    grids.push(`<table><caption>${y}년 ${mo + 1}월</caption><thead><tr>${[...'일월화수목금토'].map(w => `<th>${w}</th>`).join('')}</tr></thead><tbody>${cells}</tr></tbody></table>`);
  }
  return `<div class="viz"><h3>2027 정미년 길일 달력</h3><div class="cal">${grids.join('')}</div>
<p class="legend"><i style="background:var(--c-main);margin-left:0"></i>힘이 실리는 날<i style="outline:1.5px dashed var(--c-accent);outline-offset:-2px"></i>쉬어 갈 날 · 정미년은 2027년 2월 4일(입춘)부터 2028년 2월 3일까지로 봅니다.</p></div>`;
}

/* ---------- 본문 조각 ---------- */
const paras = t => String(t || '').split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('');
// 손님 타고난 기질 말투로 쓴 대목(1장·15장, 한마디)은 "당신 안의 ○○이 하는 말" 상자로 넣는다
/* 손님의 타고난 기질 표시 규칙: 큰 사진(표지·결과 상단)과 말풍선 초상은 늘 그 상품의 선생님이다.
   손님(또는 아이·상대)의 타고난 기질은 1장 안의 작은 원형 그림 + "○○님의 타고난 기질 · 「이름」" 라벨로만 보여 주고(점선 테두리, 선생님 사진보다 작게),
   "당신 안의 ○○이 하는 말" 인용 상자에도 같은 작은 그림과 라벨을 붙인다. who: { char, name, kid, partner: { char, name } } */
export const charLabel = (who, partner = false) => (partner ? `${who?.partner?.name ? esc(who.partner.name) + '님' : '상대'}의 타고난 기질` : who?.kid ? '아이의 타고난 기질' : `${who?.name ? esc(who.name) + '님' : '나'}의 타고난 기질`);
const chipImg = c => `<img class="mc-i" src="${thumbSrc(c)}" alt="" width="96" height="96" loading="lazy" decoding="async">`;
export const charChip = (c, label) => (!c ? '' : `<div class="mychar">${chipImg(c)}<span><b>${label} · 「${esc(c.name)}」</b><small>${esc(c.ko)}일주 · 사주의 일주를 기질로 그린 그림이에요. 선생님 사진과 다른 그림입니다.</small></span></div>`);
/** 1장 맨 위에 붙이는 타고난 기질 표시(궁합은 두 사람) */
export const charChips = who => charChip(who?.char, charLabel(who)) + (who?.partner?.char ? charChip(who.partner.char, charLabel(who, true)) : '');
/* ---------- 읽기 좋게 그리기 (19차) ----------
   블록의 글은 한 글자도 바꾸지 않는다. 문단을 짧게 끊고, 4단 블록(근거 → 해석 → 장면 → 처방)은 단마다 모양을 달리한다.
   · 근거 줄(s.b): '사주 근거' 칩  · 근거 문단: 옅은 상자  · 해석: 2~3문장씩 짧은 문단  · 장면: 말풍선(선생님 또는 타고난 기질 얼굴)  · 처방: ✓ 체크 카드
   · 장마다 핵심 문장 하나를 큰 인용 카드로  · 달·계절·대운처럼 나란한 풀이는 가로로 넘기는 카드 묶음(.swp, 동작은 pinda-poster.js)
   문단 수가 4·5개가 아니거나 편지·한마디는 단을 나누지 않고 짧은 문단으로만 끊는다 */
const sentsOf = t => String(t || '').split(/(?<=[.!?…][”’"')\]]?)\s+/).map(x => x.trim()).filter(Boolean);
/** 문장을 2~3개씩(한 문단이 휴대폰에서 서너 줄을 넘지 않게) 묶는다. 긴 문장은 혼자 둔다 */
export function chunk(t, max = 62, maxS = 3) {
  const out = []; let cur = [], len = 0;
  for (const s of sentsOf(t)) { const n = [...s].length; if (cur.length && (len + n > max || cur.length >= maxS)) { out.push(cur.join(' ')); cur = []; len = 0; } cur.push(s); len += n + 1; }
  if (cur.length) out.push(cur.join(' '));
  return out;
}
const shortPs = (t, cls = '') => chunk(t).map(x => `<p${cls ? ` class="${cls}"` : ''}>${esc(x)}</p>`).join('');
const EL_OF = { 목: '목', 화: '화', 토: '토', 금: '금', 수: '수', 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };
/** 근거 줄 → 칩. 가운뎃점(·)으로 나뉜 짧은 조각만 칩으로 만들고, 긴 설명이 섞여 있으면 예전처럼 한 줄로 둔다 */
export function basisChips(b, skip = 0) {
  const raw = String(b || '').split(/\s+·\s+/).map(x => x.trim()).filter(Boolean).slice(skip), parts = [];
  for (const x of raw) {   // "일간 癸(수) · 샘물 보살": 뒤 조각은 그 일간의 도감 호칭이라 따로 떼면 선생님 이름처럼 읽힌다. 한 칩으로 둔다
    const prev = parts[parts.length - 1];
    if (prev && /^일간 \S+$/.test(prev) && [...x].length <= 12 && !/[\d:：(（]/.test(x)) parts[parts.length - 1] = `${prev} · ${x}`; else parts.push(x);
  }
  if (!parts.length) return '';
  if (parts.some(x => [...x].length > 34) || parts.length > 7) return `<p class="rb">${esc(skip ? parts.join(' · ') : b)}</p>`;
  return `<p class="rb rb-chips"><i>사주 근거</i>${parts.map(x => { const m = x.match(/[（(]([목화토금수])[)）]|([木火土金水])/), el = m ? EL_OF[m[1] || m[2]] : ''; return `<span>${el ? `<u style="background:${EL_COLOR[el]}"></u>` : ''}${esc(x)}</span>`; }).join('')}</p>`;
}
const CALC3 = /\d+(?:\.\d+)?\s?%|[\u3400-\u9fff]|십신|용신|희신|득령|득지|득세|점수/;
const SCENE = /^(예를 들어|이를테면|가령)|장면|모습|떠올려|익숙|던 (날|밤|때|순간|아침|저녁)|하루를|어느 날/;
// 해 볼 일을 적은 문장의 끝맺음. 선생님·타고난 기질마다 말투가 달라(하세요·하셔요·하시오·하게·해 보세·하렴·해 보자고 …) 블록 전체의 처방 문단에서 모은 것이다
const ACTION = /(세요|셔요|십시오|시오|(?:하|으|히|쓰|끄|주|베|두|보|마)오|[가-힣]게|게나|봐요|줘요|둬요|해 봐|보렴|하렴|으렴|두렴|해라|어라|합시다|하자|보자|자고|보세|주세|두세|바랍니다|권합니다|좋습니다|좋아요|좋겠습니다|좋겠어요|필요합니다|필요해요|됩니다|돼요)[.!~]*[”’"']?$/;
/** 이 섹션을 4단으로 나눠 그릴지: 문단이 4·5개이고 편지·한마디·대체 문장이 아닐 때 */
function roleOf(s, opt = {}) {
  if (opt.plain || s.q || s.k === 'letter' || s.fb === true || /편지/.test(String(s.b || ''))) return null;
  const ps = String(s.t || '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
  return ps.length === 4 || ps.length === 5 ? ps : null;
}
/** 처방 문단 → 체크 목록. 해 볼 일(~하세요 등)에는 ✓ 를 붙이고, 그 이유를 적은 문장은 바로 아래에 이어 둔다. 순서와 글은 그대로 */
function checklist(p) {
  const ss = sentsOf(p), act = ss.map(x => ACTION.test(x)); if (!act.some(Boolean)) act[0] = true;
  return `<ul>${ss.map((x, i) => `<li${act[i] ? ' class="on"' : ''}>${esc(x)}</li>`).join('')}</ul>`;
}
/** 본문: 4단이면 단마다 다른 모양, 아니면 짧은 문단. av: 장면 말풍선의 얼굴(선생님 또는 타고난 기질), who: 말하는 이 이름 */
function partsHtml(s, ps, av = '', who = '') {
  if (!ps) return String(s.t || '').split(/\n{2,}/).map(x => shortPs(x)).join('');
  const [why, read, scene, todo, note] = ps, sc = SCENE.test(scene) || !CALC3.test(scene);   // 셋째 문단은 장면이다. 계산값을 풀어 쓴 문단(숫자·한자·용어)일 때만 '내 사주에서는'
  return `<div class="sx-why">${shortPs(why)}</div><div class="sx-read"><span class="stk" aria-hidden="true">${wordIcon(read, '🔎')}</span>${shortPs(read)}</div>
<div class="sx-scene${av ? '' : ' noav'}">${av ? `<img class="sx-av" src="${av}" alt="${esc(who)}" width="80" height="80" loading="lazy" decoding="async">` : ''}<div class="sx-bub"><b>${sc ? (/^이런 (장면|일|모습|하루|날)/.test(scene) ? '💭 이런 장면' : '💭 이런 장면, 익숙하지 않나요?') : '🔎 내 사주에서는'}</b>${shortPs(scene)}</div></div>
<div class="sx-do"><b>✅ 이렇게 해 보세요</b>${checklist(todo)}</div>${note ? `<p class="sx-note">📌 ${esc(note)}</p>` : ''}`;
}
export function sectionHtml(s, who, opt = {}) {
  const role = roleOf(s, opt);
  if (s.v && s.v !== '중립') {
    const st = stems.find(x => x.stem === s.v), mine = who?.char && who.char.stem === s.v, theirs = !mine && who?.partner?.char && who.partner.char.stem === s.v, c = mine ? who.char : theirs ? who.partner.char : null;
    const nm = c?.name || '', tail = s.q ? '의 한마디' : josa(nm, '이', '가').slice(nm.length) + ' 하는 말';   // 자녀 상품은 "아이 안의 ○○", 편지는 아이 기질 말투로 쓴 글임을 밝힌다
    const label = mine ? (s.k === 'letter' ? `아이 기질 「${esc(nm)}」의 말투로 쓴 편지` : `${who.kid ? '아이' : '당신'} 안의 「${esc(nm)}」${tail}`) : theirs ? `상대 안의 「${esc(nm)}」${tail}` : `${esc(st?.title || '기질')} 기운의 한마디`;
    // 초상은 손님(또는 상대)의 타고난 기질일 때만 작은 원형 + 라벨로. 그 밖의 한마디에는 그림을 붙이지 않는다(다른 선생님 얼굴로 보이지 않게)
    return `<div class="sec${role ? ' sx' : ''}">${s.b && !s.q ? basisChips(s.b) : ''}<div class="inner"><b${c ? ' class="mc"' : ''}>${c ? `${chipImg(c)}<span><small>${charLabel(who, theirs)}</small>${label}</span>` : label}</b>${partsHtml(s, role)}</div></div>`;
  }
  return `<div class="sec${role ? ' sx' : ''}">${s.b ? basisChips(s.b, opt.skipB || 0) : ''}${partsHtml(s, role, who?.teacher ? teacherPhotoS(who.teacher) : '', who?.teacher ? teacherName(who.teacher) : '')}</div>`;
}
/** 장의 핵심 문장 하나('한 줄로 말하면'): 해석 문단에서 길이(25~40자를 먼저, 없으면 16~46자)와 낱말로 고른다. 문장은 본문 그대로. 계산값이 든 문장·이음말로 시작하는 문장은 피한다. 마땅한 것이 없으면 '' */
export function keyQuote(ch) {
  const pool = [];
  for (const s of ch.sections || []) { const r = roleOf(s); if (r) pool.push(...sentsOf(r[1])); }
  if (!pool.length) for (const s of (ch.sections || []).slice(0, 1)) if (!s.q && s.k !== 'letter') pool.push(...sentsOf(String(s.t || '').split(/\n{2,}/).slice(0, 2).join(' ')));
  let best = '', top = -1e9;
  for (const x of pool) {
    const n = [...x].length; if (n < 16 || n > 46) continue;
    let sc = -Math.abs(n - 32) / 6 + (n >= 25 && n <= 40 ? 2 : 0);
    if (/(강점|힘|결|중심|핵심|결국|그래서|때문|사람|마음|흐름|기회|먼저)/.test(x)) sc += 3;
    if (/\d|%|[（(]|[\u3400-\u9fff]|십신|용신|희신|기신|비겁|식상|재성|관성|인성|득령|득지|득세|월운|대운|세운|일간|일지|지장간/.test(x)) sc -= 6;
    if (/^(다만|그러나|하지만|예를 들어|참고로|이 대목|다음은|다음 대목|여기|앞|함께|같은|이번에는|그런데|또한|그리고|한편)/.test(x)) sc -= 5;
    if (sc > top) { top = sc; best = x; }
  }
  return top > -3 ? best : '';
}
const quoteCard = q => (q ? `<blockquote class="kq"><small><i aria-hidden="true">💡</i>한 줄로 말하면</small><span>${esc(q.replace(/[.]$/, ''))}</span></blockquote>` : '');
/* 가로로 넘기는 카드 묶음. 근거 줄의 첫머리로 카드 종류를 알아본다: 달(○○월) · 계절(봄 석 달) · 대운(31세~) · 분야(일·돈·관계·리듬) */
const SEASON_I = { 봄: '🌱', 여름: '☀️', 가을: '🍂', 겨울: '❄️' }, AREA_I = { 일: '💼', 돈: '💰', 관계: '💞', 사랑: '💞', 리듬: '🌿', 건강: '🌿', 공부: '📚' };
function cardHead(b) {
  const x = String(b || ''); let m;
  if ((m = x.match(/^(\S+월)\s+·\s+([^·]+?)(?:\s+·|$)/))) return { kind: 'month', icon: '🗓', title: m[1], sub: m[2].trim(), skip: 2 };
  if ((m = x.match(/^(봄|여름|가을|겨울) 석 달[（(]([^)）]*)[)）]/))) return { kind: 'season', icon: SEASON_I[m[1]], title: `${m[1]} 석 달`, sub: m[2], skip: 0 };
  if ((m = x.match(/^(\d+세~)[（(](\d{4}~\d{4})[)）]\s*(\S+)\s*대운(\s+·\s+지금)?/))) return { kind: 'daeun', icon: '⏳', title: `${m[1]} ${m[3]} 대운`, sub: `${m[2]}년`, tag: m[4] ? '지금' : '', skip: m[4] ? 2 : 1 };
  if ((m = x.match(/^(일|돈|관계|사랑|리듬|건강|공부)\s+·\s+(.+)$/))) return { kind: 'area', icon: AREA_I[m[1]] || '✨', title: m[1], sub: m[2], skip: 9 };
  return null;
}
const swp = (label, cards) => `<div class="swp" data-swp><div class="swp-track" tabindex="0" role="group" aria-label="${esc(label)} · 옆으로 넘겨 보세요">${cards.map((c, i) => `<article class="swp-card" aria-label="${i + 1} / ${cards.length}">${c}</article>`).join('')}</div>
<div class="swp-nav noprint"><button type="button" data-swp-prev aria-label="이전 카드">‹</button><span class="swp-dots" aria-hidden="true">${cards.map((c, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</span><b data-swp-pos>1 / ${cards.length}</b><button type="button" data-swp-next aria-label="다음 카드">›</button></div></div>`;
const PARTS_DECK = { g8: ['말이 통하는 결', '이런 장면', '이렇게 말해 보세요'], g9: ['부딪히는 지점', '이런 장면', '이렇게 풀어 보세요'] };   // 궁합: 한 섹션의 네 단을 카드 넉 장으로
/** 장의 본문: 핵심 문장 카드 + 섹션들(나란한 풀이는 카드 묶음). ch: { src, title, sections } */
export function chapterBody(ch, who) {
  const secs = ch.sections || [], plain = /편지/.test(ch.title || ''), q = plain ? '' : quoteCard(keyQuote(ch));
  const pd = PARTS_DECK[ch.src], r0 = pd && secs.length === 1 && !(secs[0].v && secs[0].v !== '중립') ? roleOf(secs[0]) : null;
  if (r0) {   // 네 단을 카드로: 근거 → 풀이 → 장면 → 처방
    const s = secs[0], av = who?.teacher ? teacherPhotoS(who.teacher) : '', head = (i, t) => `<header><i aria-hidden="true">${i}</i><div><b>${esc(t)}</b></div></header>`;
    return q + swp(ch.title || '카드', [
      `${head('🔎', '사주 근거')}<div class="sec sx">${s.b ? basisChips(s.b) : ''}<div class="sx-why">${shortPs(r0[0])}</div></div>`,
      `${head('📖', pd[0])}<div class="sec sx"><div class="sx-read">${shortPs(r0[1])}</div></div>`,
      `${head('💭', pd[1])}<div class="sec sx"><div class="sx-scene${av ? '' : ' noav'}">${av ? `<img class="sx-av" src="${av}" alt="${esc(teacherName(who.teacher))}" width="80" height="80" loading="lazy" decoding="async">` : ''}<div class="sx-bub">${shortPs(r0[2])}</div></div></div>`,
      `${head('✅', pd[2])}<div class="sec sx"><div class="sx-do">${checklist(r0[3])}</div>${r0[4] ? `<p class="sx-note">📌 ${esc(r0[4])}</p>` : ''}</div>`]);
  }
  const heads = secs.map(s => (s.v && s.v !== '중립') || s.q ? null : cardHead(s.b)), kinds = {}; heads.forEach(h => { if (h) kinds[h.kind] = (kinds[h.kind] || 0) + 1; });
  const kind = Object.keys(kinds).find(k => kinds[k] >= 3);
  if (!kind) return q + secs.map(s => sectionHtml(s, who, { plain })).join('');
  // 같은 종류가 셋 이상이면 카드 묶음으로. 앞에 놓인 다른 섹션은 그대로 위에, 카드 사이·뒤의 다른 섹션은 바로 앞 카드 안에 이어 붙인다(차례 유지)
  let before = '', after = ''; const cards = [];
  secs.forEach((s, i) => { const h = heads[i]?.kind === kind ? heads[i] : null;
    if (h) cards.push(`<header><i aria-hidden="true">${h.icon}</i><div><b>${esc(h.title)}</b>${h.sub ? `<small>${esc(h.sub)}</small>` : ''}</div>${h.tag ? `<em>${esc(h.tag)}</em>` : ''}</header>${sectionHtml(s, who, { skipB: h.skip || 0 })}`);
    else if (!cards.length) before += sectionHtml(s, who, { plain });
    else if (s.q || (s.v && s.v !== '중립')) after += sectionHtml(s, who, { plain });
    else cards[cards.length - 1] += sectionHtml(s, who); });
  return q + before + swp(ch.title || '카드', cards) + after;
}
/** 맺음 쪽의 '처방 모음': 장마다 처방 문단의 해 볼 일(✓)을 두 가지까지 모아 카드로. 글은 본문에 있는 문장 그대로 */
export function tipsDeck(chapters) {
  const cards = [];
  for (const ch of chapters || []) { if (/편지/.test(ch.title || '')) continue; const acts = [];
    for (const s of ch.sections || []) { const r = roleOf(s); if (!r) continue; for (const x of sentsOf(r[3])) if (ACTION.test(x) && acts.length < 2 && !acts.includes(x)) acts.push(x); }
    if (acts.length) cards.push(`<header><i aria-hidden="true">✅</i><div><b>${esc(ch.title)}</b><small>${ch.no}장에서</small></div></header><div class="sx-do bare"><ul>${acts.map(x => `<li class="on">${esc(x)}</li>`).join('')}</ul></div>`); }
  return cards.length >= 3 ? `<section class="tips noprint"><h3>한눈에 보는 처방 모음</h3><p class="note" style="margin:0 0 10px">사주 풀이 곳곳의 '이렇게 해 보세요'를 한 장씩 모았어요. 옆으로 넘겨 보세요.</p>${swp('처방 모음', cards)}</section>` : '';
}
/* ---------- 그림 요소(스티커)와 요약 쪽 ----------
   글은 그대로 두고, 장 제목 앞과 풀이 문단 앞에 내용과 맞는 작은 그림(이모지)을 붙인다. 문단 글에서 낱말을 찾고, 없으면 기본 그림 */
const TOPIC_ICON = [[/봄 석/, '🌱'], [/여름 석/, '☀️'], [/가을 석/, '🍂'], [/겨울 석/, '❄️'], [/궁합|두 사람|서로|함께/, '💞'], [/재회|속마음/, '💌'], [/연애|인연|사랑|배우자/, '💕'], [/재물|돈|살림|곳간/, '💰'], [/직업|일터|일의|일과|일 분야|적성|결단|이직/, '💼'], [/공부|진로|시험/, '📚'], [/생활 리듬|건강|지치|회복/, '🌿'], [/대운/, '⏳'], [/달력|월별|분기|2027|정미년/, '🗓'], [/가족|부모|자녀|아이/, '🏠'], [/오행|균형|계절|조후|용신/, '☯️'], [/성격|기질|일주|강점/, '🧭'], [/처방|행운/, '🍀'], [/돕는|귀인|사람|거리/, '🤝'], [/말/, '💬'], [/감정|마음/, '🫧'], [/자리|순서|속도/, '🧩'], [/편지/, '💌'], [/자미두수/, '⭐']];
export const topicIcon = ch => (TOPIC_ICON.find(([re]) => re.test(ch.title || '')) || [0, '✨'])[1];
const WORD_ICON = [[/돈|지출|소비|저축|통장|월급/, '💰'], [/연락|말투|대화|말을|말이/, '💬'], [/잠|휴식|피로|지치/, '😴'], [/직장|회사|업무|야근|일터/, '💼'], [/친구|동료|사람들|거리/, '🤝'], [/가족|부모/, '🏠'], [/감정|서운|불안|속마음/, '🫧'], [/결정|선택|고민|망설/, '⚖️'], [/시작|도전|새로/, '🚀'], [/계획|준비|정리/, '📝'], [/불꽃|열정|뜨거/, '🔥'], [/물처럼|흐름|유연/, '💧'], [/나무|성장|자라/, '🌳']];
const wordIcon = (txt, fb) => (WORD_ICON.find(([re]) => re.test(String(txt || ''))) || [0, fb])[1];
const clip = (x, n = 70) => ([...x].length > n ? [...x].slice(0, n - 1).join('') + '…' : x);
const firstSent = ch => { const s = (ch.sections || []).find(x => !x.q && x.t); return s ? sentsOf(String(s.t).split(/\n{2,}/)[0])[0] || '' : ''; };
/** 장 끝 '오늘 해볼 것'의 글(없으면 ''). missionCard 와 요약 쪽이 같이 쓴다 */
function missionText(ch) {
  if (/편지/.test(ch.title || '')) return '';
  for (const s of ch.sections || []) { const r = roleOf(s); if (!r) continue; const a = sentsOf(r[3]).find(x => ACTION.test(x) && [...x].length <= 70); if (a) return a; }
  return '';
}
/** 요약 분량: 장 본문의 약 30%. 문단마다 첫 문장부터 고르게 골라 원래 순서대로 잇는다(핵심이 빠지지 않게) */
function digest(ch, ratio = 0.3, skip = '') {   // skip: 위에 크게 보인 한 줄(같은 문장을 두 번 쓰지 않는다)
  const paras = (ch.sections || []).filter(s => !s.q && s.t).flatMap(s => String(s.t).replace(/\*\*/g, '').split(/\n{2,}/)).map(p => sentsOf(p)).filter(a => a.length);
  const goal = paras.reduce((n, a) => n + a.join(' ').length, 0) * ratio, pick = paras.map(() => 0);
  let got = 0;
  for (let r = 0; got < goal; r++) { let any = false; paras.forEach((a, i) => { if (got >= goal || r >= a.length) return; pick[i] = r + 1; got += a[r].length; any = true; }); if (!any) break; }
  return paras.map((a, i) => a.slice(0, pick[i]).filter(x => x !== skip).join(' ')).filter(Boolean);
}
/** 요약 쪽: 장마다 그림·본문의 약 30% 요약·해 볼 것 하나. '자세히 보기'는 그 장으로 가서 자세히보기로 바뀐다(pinda-poster.js) */
function summaryPage(rep, name) {
  const cards = rep.chapters.map(ch => { const q = /편지/.test(ch.title || '') ? firstSent(ch) : keyQuote(ch) || firstSent(ch), a = missionText(ch);
    return `<article class="sm-card"><span class="sm-ic" aria-hidden="true">${topicIcon(ch)}</span><div><small>${ch.no}장</small><b>${esc(ch.title)}</b>${q ? `<p class="sm-q">${esc(clip(q))}</p>` : ''}${digest(ch, 0.3, q).map(p => `<p class="sm-p">${esc(p)}</p>`).join('')}${a ? `<p class="sm-do"><i aria-hidden="true">🎯</i>${esc(a)}</p>` : ''}<a href="#c${ch.no}">자세히 보기 →</a></div></article>`; }).join('');
  return bookPage('요약', '한눈에 보는 요약', `<header class="sm-head"><h2>한눈에 보는 요약</h2><p>${esc(name)}이(가) 장마다 핵심을 추렸어요(전체의 약 30%). 궁금한 장은 '자세히 보기'로 이어서 읽어 보세요.</p></header><div class="sm-list">${cards}</div><button class="btn noprint" type="button" data-rv="full" style="margin-top:14px">자세히보기로 처음부터 읽기</button>`, 'sum');
}
/** 3장부터 장 끝마다 다음 장 예고: 그 장이 답하는 물음(카피 tocTeasers) 또는 첫 문장 앞부분. 계속 읽고 싶게(2026-12-01 사용자 지시) */
function nextHook(rep, ch, cp) {
  const i = rep.chapters.indexOf(ch), nx = rep.chapters[i + 1];
  if (ch.no < 3 || !nx) return '';
  const q = cp && cp.teaserOf(nx.src, nx.title), peek = /편지/.test(nx.title || '') ? '' : clip(firstSent(nx), 44);   // 다음 장이 답하는 것 + 첫 문장 앞부분(말줄임)으로 궁금하게
  return `<aside class="nx-hook noprint"><b>👀 다음 장 · ${esc(nx.title)}</b>${q ? `<p>${esc(q)}</p>` : ''}${peek ? `<p class="nx-peek">“${esc(peek)}”</p>` : ''}<a href="#c${nx.no}">이어서 보기 →</a></aside>`;
}
/** 장마다 붙는 '이 장 듣기' 막대. 음성을 못 쓰는 브라우저에서는 pinda-tts.js 가 열지 않아 숨은 채로 있다 */
const TTS_BAR = `<div class="tts noprint" data-tts hidden><button type="button" data-tts-play aria-pressed="false">🔊 이 장 듣기</button><label>속도 <select data-tts-rate aria-label="읽는 속도">${[0.8, 1, 1.25, 1.5, 1.75, 2].map(x => `<option value="${x}">${x}배</option>`).join('')}</select></label><label><input type="checkbox" data-tts-next> 이어서 듣기</label></div>`;
const rvSeg = '<div class="rv-seg noprint" role="group" aria-label="보기 방식"><button type="button" data-rv="sum" aria-pressed="false">요약보기</button><button type="button" data-rv="full" aria-pressed="true">자세히보기</button></div>';
/** 장 끝의 '오늘 해볼 것 1가지': 그 장 처방 문단에서 처음 나오는 해 볼 일 한 문장(본문에 있는 문장 그대로). 없으면 '' */
export function missionCard(ch) {
  if (/편지/.test(ch.title || '')) return '';
  { const a = missionText(ch);
    if (a) return `<aside class="msn"><b><i aria-hidden="true">🎯</i>오늘 해볼 것 1가지</b><p>${esc(a)}</p><button type="button" class="msn-b noprint" data-msn aria-pressed="false">해 볼게요</button></aside>`; }
  return '';
}
// 장 한 쪽: 제목 → (큰 그림 또는 작은 스탯) → 한 줄로 말하면 → 본문 → 오늘 해볼 것 → 의견 버튼(tail). 큰 그림이 있는 장·두 사람 풀이에는 작은 스탯을 붙이지 않는다
const chapterHtml = (ch, who, extra = '', tail = '') => `<section class="chap" id="c${ch.no}"><h2><i>${ch.no}장</i>${esc(ch.title)}</h2><div class="ch-art" aria-hidden="true"><span>${topicIcon(ch)}</span></div>${TTS_BAR}${extra}${VIZ_AT[ch.src] || who?.partner ? '' : miniStats(ch, who?.viz, who?.kid)}${chapterBody(ch, who)}${missionCard(ch)}${tail}</section>`;
const VIZ_AT = { 'zw.1': (v, r) => ziweiBoard(r.ziwei), 'zw.x': (v, r) => ziweiBoard(r.ziwei), ch3: v => groupBars(v.groups), ch4: v => strengthGauge(v.strength), ch11: (v, r) => daeunTimeline(r.meta.daeun, v.daeun), ch13: v => calendar2027(v.months), y10: v => calendar2027(v.months) };
/* ---------- 선생님께 더 물어보기 (결제자 자유 질문). ask: { id, k, no, quota, left, items:[{question, answer}], on } ---------- */
export const qaItemHtml = (t, it, i) => `<div class="qa"><p class="q"><i>Q${i}.</i>${esc(it.question).replace(/\n/g, '<br>')}</p><div class="a"><b><img src="${teacherPhotoS(t)}" alt="" width="56" height="56" loading="lazy">${esc(teacherName(t))}의 답</b>${paras(it.answer)}</div></div>`;
/* 풀이 중 어디서든 질문 시트를 여는 둥근 버튼(결제·열람을 마친 주문 화면). 시트는 아래 #ask 칸을 화면 아래에서 올려 보여 준다(pinda-report.js) */
/* 책 모양 화면에서는 .bk-after 가 마지막 쪽에서만 보이므로, 이 버튼은 .bk-after 밖(책 바로 뒤)에 둔다 */
export const askFab = (t, ask) => (ask?.on ? `<button class="ask-fab noprint" type="button" data-ask-fab style="${tVars(t)}" aria-label="${esc(teacherName(t))}에게 질문하기">✍ ${esc(teacherName(t))}에게 질문 <small data-ask-fab-left>${ask.left ? `남은 ${ask.left}개` : '문답 보기'}</small></button>` : '');
/* 장 끝에서 그 장 얘기로 바로 질문하게 하는 한 줄. 질문 시작 말머리(「장 제목」에서)만 채우고 뒤는 손님이 잇는다 */
const askNudge = (name, ask, ch) => (ask?.on && ask.left ? `<p class="ask-nudge noprint"><button type="button" data-ask-open data-ask-stem="${esc(`「${ch.title}」 이야기에서, `)}">이 장이 더 궁금하면 ${esc(name)}에게 물어보기 →</button></p>` : '');
function askSection(t, ask) {
  if (!ask) return '';
  const name = teacherName(t), n = ask.items.length, chips = (ask.chips || t?.persona?.questions || []).slice(0, 4);
  return `<button class="ask-bd noprint" type="button" data-ask-close aria-label="질문창 닫기" tabindex="-1"></button><section class="ask${n ? '' : ' noprint'}" id="ask" style="${tVars(t)}" data-ask data-id="${esc(ask.id)}" data-k="${esc(ask.k)}" data-no="${ask.no}" data-count="${n}">
<button class="ask-x noprint" type="button" data-ask-close aria-label="닫기">✕</button><h2>${esc(name)}에게 더 물어보기</h2>
<p class="basis" style="margin:0 0 10px">${esc(ask.lead || `사주 풀이를 읽고 더 궁금한 점을 물어보세요. ${name}(AI)의 답은 내 사주 계산값과 이 풀이를 바탕으로 해요.`)} ${esc(ask.unit || '이 주문으로')} 모두 ${ask.quota}개까지 물어볼 수 있어요. <span class="left" data-ask-left>남은 질문 ${ask.left}개</span></p>
<div data-ask-list>${ask.items.map((it, i) => qaItemHtml(t, it, i + 1)).join('')}</div>
${ask.on ? `<form class="birth noprint" data-ask-form novalidate${ask.left ? '' : ' hidden'}>
${chips.length ? `<p class="basis" style="margin:0 0 6px">이런 게 궁금하신가요? 눌러서 질문으로 써 보세요.</p><div class="ask-chips">${chips.map(q => `<button type="button" data-ask-pick="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}<label class="f"><span>질문 <small>(${ASK_MAX}자까지)</small></span><textarea name="q" maxlength="${ASK_MAX}" rows="3" placeholder="예: 내년 상반기에 이직을 준비해도 괜찮을까요?"></textarea></label>
<button class="btn" type="submit">질문 보내기</button><p class="hint"><span data-ask-count>0</span>/${ASK_MAX}자 · 답이 오기까지 20~40초쯤 걸려요. 창을 닫지 말고 기다려 주세요.</p><p class="err" role="alert" hidden></p></form>
<p class="basis noprint" data-ask-done${ask.left ? ' hidden' : ''}>${esc(ask.done || `질문 ${ask.quota}개를 모두 사용했어요. 위 문답은 풀이와 함께 다시 볼 수 있어요.`)}</p>` : '<p class="basis noprint">지금은 질문을 받을 수 없어요. 잠시 뒤 다시 열어 주세요.</p>'}
<p class="note">답변은 AI가 작성하는 참고용 풀이예요. 건강·법률·투자에 관한 판단은 전문가와 상의해 주세요. 답변을 만들기 위해 질문과 사주 계산값(생년월일 원문은 제외)이 AI 서비스 제공사 Anthropic(미국)으로 전송되고, 질문과 답변은 ${ask.unit ? '이 질문권' : '이 주문'}에 저장되어 재열람 기간 동안 다시 볼 수 있어요.</p></section>`;
}
/* 결과 화면을 책처럼: 표지·장·맺음을 한 쪽(.pg)씩 넘겨 본다. 넘김·목차·전체 보기는 pinda-poster.js. 스크립트가 없으면 전부 이어서 보인다 */
export const bookPage = (no, title, html, v = '') => `<section class="pg" data-pg${v ? ` data-v="${v}"` : ''} data-no="${esc(no)}" data-title="${esc(title)}">${html}</section>`;
export const bookBar = () => `<nav class="bk-bar noprint" aria-label="책장 넘기기"><div><button type="button" data-bk-toc>☰ 목차</button><button type="button" data-bk-all aria-pressed="false">전체 보기</button><span class="now" data-bk-now></span><button type="button" class="nav" data-bk-prev aria-label="이전 장">◀</button><span class="pos" data-bk-pos></span><button type="button" class="nav" data-bk-next aria-label="다음 장">▶</button></div></nav>
<div class="bk-toc noprint" data-bk-list hidden><div><h3>목차</h3></div></div>`;
export { askSection, pageOf, paras, testBanner, tVars };   // 토정비결 화면(tojeong.js)에서 같이 쓴다
export const otherTeachers = (ids, title) => `<section><h2>${esc(title)}</h2><div class="tgrid">${ids.map(findTeacher).filter(Boolean).map(t => teacherCard(t)).join('')}</div></section>`;
const pageOf = ({ inlineHeadExtra = '', ...o }) => page({ inlineHead: head + inlineHeadExtra, scripts: [SCRIPT, POSTER_JS, GLOSS_JS, READ_JS, TTS_JS, FX], active: '/t', ...o });

/* ---------- /t : 선생님 목록 ---------- */
import { TRIAL_MIN, kstClock } from './free-trial.js';   // ⏱️ 120분 무료 전체 풀이
import { croOf, categoryIntro, soldLine, seasonBanner, endCopy, recCard, quoteLabel, trustBlock } from './cro.js';   // 결제 전환 기능(docs/revamp/CRO.md)
import { NEW_TEACHERS as NEW_T, needsPartnerProduct as needsB, ADDON as ADD_ON, freeTag } from './teachers.js';
export function renderTeacherList({ origin = SITE, test, sold = null } = {}) {
  const cats = byCategory(), n = cats.reduce((k, [, l]) => k + l.length, 0);
  const title = seoTitle('list', { n }) || 'AI 사주 선생님 ' + n + '명: 연애·궁합·재회·재물·직업·평생·2027·토정비결 | ' + BRAND, description = '고민에 맞는 AI 사주 선생님을 골라 보세요. 연애, 궁합, 재회, 재물, 직업, 평생 사주, 2027 신년운세, 토정비결. 로그인하면 사주팔자와 오행, 첫 풀이를 무료로 미리 볼 수 있어요.';
  const card = t => `<a class="pc" href="/t/${t.id}"><img src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="512" height="640" loading="lazy" decoding="async"><span><em>${esc(t.product)}</em><b>${esc(teacherName(t))}</b><small>${esc(String(croOf(t).hero?.title || t.persona?.title || t.line || t.topic).replace(/\s*\n\s*/g, ' '))}</small>${soldLine(t, sold) ? `<u>${esc(soldLine(t, sold))}</u>` : ''}<i>${freeTag(t)}</i></span></a>`;
  const body = `<p class="crumb"><a href="/">홈</a> › 사주 선생님</p>${testBanner(test)}
<section class="hero"><p class="eyebrow">AI 사주 선생님 ${n}명</p><h1>어떤 고민으로 오셨나요?</h1>
<p class="lead">주제마다 다른 AI 사주 선생님이 내 사주를 근거와 함께 풀어 드려요. 이름과 생년월일을 넣으면 사주팔자와 오행, 첫 풀이를 무료로 볼 수 있어요.</p>
<div class="cats">${cats.map(([c], i) => `<a href="#c${i + 1}">${esc(c)}</a>`).join('')}</div></section>
${seasonBanner()}
${cats.map(([c, list], i) => `<section id="c${i + 1}"><h2>${esc(c)}</h2>${categoryIntro(c).desc ? `<p class="cat-intro">${categoryIntro(c).title ? `<b>${esc(categoryIntro(c).title)}</b> ` : ''}${esc(categoryIntro(c).desc)}</p>` : ''}<div class="pgrid">${list.map(card).join('')}</div></section>`).join('')}
<section class="panel"><h2>${esc(PACKAGE.name)}</h2><p>백운도인의 평생 사주, 청파도사의 2027 신년, 은월보살의 궁합 풀이를 한 번에 받는 묶음이에요. 세 풀이의 첫 풀이를 무료로 먼저 볼 수 있어요.</p>
<a class="btn ghost" href="/t/${PACKAGE.id}">올인원 패키지 보기</a></section>
<section class="paper"><h2 style="margin:0 0 8px;font-size:18px">결제 전에 확인해 주세요</h2>${refundNotice()}${sellerInfo()}<p class="note">선생님들은 모두 AI 사주 선생님이에요. 실제 사람이 아닙니다. ${DISCLAIMER}</p></section>`;
  return pageOf({ title, description, path: '/t', origin, body, ads: false, robots: test ? 'noindex, nofollow' : undefined, ogImage: ogT(origin, 'index'),
    ld: listLd({ origin, title, description, image: ogT(origin, 'index'), items: cats.flatMap(([, list]) => list).map(t => ({ name: `${teacherName(t)} · ${t.product}`, path: t === TOJEONG ? '/tojeong' : `/t/${t.id}` })) }) });
}

/* ---------- /t/<id> : 선생님 상세 (그림 → 소개 → 이런 분께 → 목차 → 샘플 1장 → 입력 → 미리보기·결제 → 환불·고지 → 다른 선생님) ---------- */
export function renderTeacherPage({ origin = SITE, t, test, testKey = '', video = false }) {
  const st = stemOf(t), name = teacherName(t), sm = sampleOf(t.id), sc = sm?.chapter, who = sm && { char: characterOf(sm.meta.ilju) };
  const title = `${name}의 ${t.product}: ${t.topic} | ${BRAND}`, description = `${t.line} AI 사주 선생님 ${name}. 이름과 생년월일을 넣으면 사주팔자와 오행을 무료로 미리 볼 수 있어요.`;
  const body = `<p class="crumb"><a href="/">홈</a> › <a href="/t">사주 선생님</a> › ${esc(name)}</p>${testBanner(test)}
<section class="hero thero">${teacherMedia(t, { video, alt: `${name}`, hi: true })}
<p class="eyebrow">${esc(t.cat)} · AI 사주 선생님</p><h1>${esc(name)}의 ${esc(t.product)}</h1><p class="lead">${esc(t.line)}</p>
<p style="margin:14px 0 0"><a class="btn" href="#start">무료로 사주팔자·오행 미리보기</a></p></section>
<section><h2>이런 분께 권해요</h2><ul class="list good">${t.forWhom.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${t.caution ? `<p class="note" style="margin-top:10px">※ ${esc(t.caution)}</p>` : ''}</section>
<section><h2>사주 풀이 목차</h2><ol class="toc">${(sm?.toc || []).map(c => `<li>${esc(c.title)}</li>`).join('')}</ol>
<p class="note" style="margin-top:8px">장마다 어떤 글자와 점수를 근거로 풀이했는지 함께 보여 드려요. 선생님의 여는 말과 한마디가 장 사이에 들어갑니다.</p></section>
${sc ? `<section style="${who.char ? paletteStyle(who.char.palette) : ''}"><h2>샘플로 보는 풀이</h2><p class="note">예시 인물(홍길동, 1990년 2월 15일 오전 7시 30분생)의 풀이 가운데 한 대목입니다. 실제 풀이는 내 사주에 맞는 글로 채워집니다.</p>${chapterHtml(sc, who)}</section>` : ''}
<section class="panel" id="start"><h2>내 사주로 무료 미리보기</h2><p>이름과 생년월일을 넣으면 내 사주팔자와 오행, 첫 풀이를 바로 보여 드려요.</p>
${reportForm({ plan: t.id, partner: !!t.partner, testKey })}</section>
<section class="panel"><p>${esc(josa(name, '은', '는'))} ${AI_TEACHER.replace('선생님은 ', '')}</p>${refundNotice()}${sellerInfo()}</section>
${otherTeachers(t.up, '다른 선생님도 만나 보세요')}
<p><a href="/t">← 선생님 전체 보기</a></p>`;
  return pageOf({ title, description, path: `/t/${t.id}`, origin, palette: st.palette, body, ogImage: `${origin}/img/stem/${st.id}.webp`,
    keywords: [t.product, `${t.cat} 사주`, `AI 사주 ${t.cat}`, name, '무료 사주팔자', '오행 분포'], robots: test ? 'noindex, nofollow' : undefined,
    inlineHead: head + `\n<link rel="preload" as="image" href="${teacherImg(t)}" fetchpriority="high">`,
    ld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: `${origin}/t/${t.id}`, inLanguage: 'ko-KR' }, breadcrumbLd(origin, [['홈', '/'], ['사주 선생님', '/t'], [name, `/t/${t.id}`]])] });
}

/* ---------- /t/allinone, 한 사람 추가 ---------- */
export function renderPackagePage({ origin = SITE, test, testKey = '' }) {
  const ts = PACKAGE.includes.map(findTeacher);
  const body = `<p class="crumb"><a href="/">홈</a> › <a href="/t">사주 선생님</a> › ${esc(PACKAGE.name)}</p>${testBanner(test)}
<section class="hero"><p class="eyebrow">묶음 풀이</p><h1>${esc(PACKAGE.name)}: 평생 + 2027 + 궁합</h1>
<p class="lead">세 선생님의 풀이를 한 번에 받는 묶음이에요. 세 풀이의 첫 풀이를 무료로 먼저 볼 수 있어요.</p></section>
<section><h2>함께 받는 풀이</h2><div class="tgrid">${ts.map(t => teacherCard(t)).join('')}</div></section>
<section class="panel" id="start"><h2>내 사주로 무료 미리보기</h2><p>내 정보와 궁합 상대의 생년월일을 넣으면 세 풀이의 미리보기를 한 번에 보여 드려요.</p>${reportForm({ plan: PACKAGE.id, partner: true, testKey })}</section>
<section class="panel"><p>${AI_TEACHER}</p>${refundNotice()}${sellerInfo()}</section>`;
  const title = seoTitle('allinone') || `${PACKAGE.name}: 평생 사주 + 2027 신년 + 궁합 | ${BRAND}`, path = `/t/${PACKAGE.id}`, og = ogT(origin, PACKAGE.id);
  const description = `평생 사주·2027 신년운세·궁합 풀이를 한 번에 받는 ${PACKAGE.name}예요. 내 정보와 상대 생년월일을 넣으면 세 풀이의 미리보기를 무료로 볼 수 있어요.`;
  return pageOf({ title, description, path, origin, body, robots: test ? 'noindex, nofollow' : undefined, ogImage: og, ld: packageLd({ origin, path, title, description, image: og, name: PACKAGE.name, price: PACKAGE.price }) });
}
export function renderAddonPage({ origin = SITE, parent, parentPlan, test, testKey = '' }) {
  const body = `${testBanner(test)}<section class="hero"><p class="eyebrow">${esc(ADDON.name)}</p><h1>가족·연인 한 사람 추가</h1>
<p class="lead">구매하신 「${esc(parentPlan?.name || '사주 풀이')}」를 추가한 사람 기준으로 한 번 더 만들어 드려요(궁합 풀이는 나와 그 사람).</p></section>
<section class="panel" id="start"><h2>추가할 사람의 사주로 미리보기</h2>${reportForm({ plan: ADDON.id, parent, testKey, me: '추가할 사람' })}</section>
<section class="panel">${refundNotice()}${sellerInfo()}</section><p><a href="/report/${esc(parent.id)}?k=${esc(parent.k)}">← 주문 화면으로</a></p>`;
  return pageOf({ title: `${ADDON.name} | ${BRAND}`, description: '구매한 풀이에 가족·연인 한 사람을 추가합니다.', path: '/report', origin, body, robots: 'noindex, nofollow' });
}

/* ---------- /t/today : 일광도령 (로그인 후 무료) ---------- */
export function renderTodayPage({ origin = SITE, user, providers = {}, video = false }) {
  const t = TODAY, st = stemOf(t), name = teacherName(t), back = encodeURIComponent('/t/today');
  const login = `<p>오늘의 운세는 로그인한 분께 무료로 보여 드려요. 로그인하고 생년월일을 한 번 저장해 두면 다음부터는 열자마자 바로 보여요.</p><p style="margin:6px 0 10px"><a href="/today">로그인 없이 띠별 오늘의 운세 먼저 보기 →</a></p><div class="row" style="margin-top:6px">
${providers.kakao !== false ? `<a class="btn kakao" href="/api/auth/kakao/start?returnTo=${back}">카카오로 1초 로그인</a>` : ''}
${providers.google ? `<a class="btn ghost" href="/api/auth/google/start?returnTo=${back}">구글로 로그인</a>` : ''}
<a class="btn ghost" href="/welcome?loginOptions=all">다른 방법으로 로그인</a></div><p class="hint" style="margin-top:8px">로그인에는 닉네임 정도만 쓰이고, 생년월일은 '내 계정에 저장'을 직접 고른 경우에만 저장해요.</p>`;
  const form = `<p>${esc(user?.name || '회원')}님, 생년월일을 넣으면 오늘의 운세와 내 타고난 기질을 바로 보여 드릴게요.</p>
<form class="birth" data-today-form novalidate>${personFields('a_', '내 정보').replace(/<label class="f"><span>이름[\s\S]*?<\/label>/, '')}
<label class="chk" style="margin:4px 0 10px"><input type="checkbox" name="hasChild"> <span>자녀가 있어요 <small>(선택 · 아이 풀이 안내를 함께 보여 드려요)</small></span></label>
<button class="btn" type="submit">오늘의 운세 보기</button><p class="err" role="alert" hidden></p></form><div data-report-result aria-live="polite"></div>`;
  const body = `<p class="crumb"><a href="/">홈</a> › <a href="/t">사주 선생님</a> › ${esc(name)}</p>
<section class="hero thero">${teacherMedia(t, { video, alt: `${name}`, hi: true })}
<p class="eyebrow">${esc(croOf(t).hero?.ribbon || '무료 · AI 사주 선생님')}</p><h1>${croOf(t).hero?.title ? esc(croOf(t).hero.title).replace(/\n/g, '<br>') : `${esc(name)}의 오늘의 운세`}</h1><p class="lead">${esc(croOf(t).hero?.subtitle || t.line)}</p></section>
<section class="panel" id="start"><h2>${user ? '오늘의 운세 보기' : '로그인하고 무료로 보기'}</h2>${user ? form : login}</section>
<section class="panel"><p>${esc(josa(name, '은', '는'))} ${AI_TEACHER.replace('선생님은 ', '')}</p><p>${DISCLAIMER}</p></section>
${seoSection(t)}
${otherTeachers(t.up, '더 깊이 보고 싶다면')}`;
  const seo = seoOf(t), title = seo?.title || `${name}의 오늘의 운세·내 타고난 기질 (무료) | ${BRAND}`, description = seo?.desc || `${t.line} 로그인하면 무료로 볼 수 있어요.`, og = ogT(origin, t.id);
  return pageOf({ title, description, path: '/t/today', origin, palette: st.palette, body, inlineHeadExtra: TODAY_CSS,
    scripts: ['/js/pinda-card.js?v=8', SCRIPT, POSTER_JS, FX], ogImage: og, ld: teacherLd({ origin, t, path: '/t/today', title, description, image: og }) });
}
// banners: 그 사람 계산값이 조건에 맞는 유료 풀이 배너(cro.js baitBanners). 결과 사이사이에 하나씩 넣는다
const baitWrap = (b, head) => (b ? `<div class="bait-w"><p class="bait-h">${head}</p>${b}</div>` : '');
export const todayFragment = ({ open, close, fortune, cardHtml, banners = [], share = '', cta = '' }) => `<div class="reveal">${teacherSay(TODAY, open)}
<section class="panel"><h2>오늘의 운세</h2>${fortune}${share}</section>${cta}
<div class="ddi-cta"><a class="btn ghost" href="/today">띠별 오늘의 운세 보기</a><a class="btn" href="/t">사주 풀이 보러 가기</a></div></div>
${baitWrap(banners[0], '오늘 말고, 내 사주에서 눈에 띄는 것')}
<h2 style="margin:22px 0 0">내 타고난 기질</h2>${cardHtml}
${baitWrap(banners[1], '이 기질의 사주를 더 깊이 보면')}
<div style="margin-top:18px">${teacherSay(TODAY, close)}</div>
${baitWrap(banners[2], '한 가지 더')}${banners.length ? '' : otherTeachers(TODAY.up, '오늘 운세와 이어지는 선생님')}`;

/* ---------- 결제 뒤 추가 구매(업셀): 주문 화면의 "함께 보면 좋은 풀이". 값은 실제 묶음가 기준이고 마감 시간은 없다 ---------- */
function upsellSection({ order, key, ups, logged = true, providers = {} }) {
  const e = endCopy({ name: order.people?.[0]?.name || '', saving: Math.max(0, ...ups.options.map(q => q.saving || 0)), hit: ups.picks.some(p => p.hit) }), needB = q => (!ups.hasPartner && q.add.some(needsB) ? 1 : 0), first = ups.options[0];
  const label = q => (q.pack ? q.add.map(id => teacherName(findTeacher(id))).join(' + ') + ' 사주 풀이 함께' : quoteLabel(q));
  const opt = (q, i) => `<label class="ck-opt"><input type="radio" name="plan" value="${esc(q.planId)}"${i === 0 ? ' checked' : ''} data-price="${q.price}" data-partner="${needB(q)}">
<span class="t">${q.pack && i === 0 ? '<i>BEST</i>' : ''}${esc(label(q))}</span>
<span class="d">${q.pack ? `묶음가 ${won(q.pack)} − 이미 낸 ${won(q.paid)} = ${won(q.price)} · 따로 사면 합계 ${won(q.listSum)}` : '사주 풀이 1종 · 단품 값 그대로'}</span>
<span class="p">${won(q.price)}${q.saving ? `<s>${won(q.listSum)}</s>` : ''}</span>${q.saving ? `<em>${won(q.saving)} 절약</em>` : ''}</label>`;
  // 금액은 '추가 구매하기'를 누른 뒤에 열리는 칸에서만 보인다(19차). 로그인 전에는 그 칸에 로그인 안내가 나온다
  const box = !logged ? loginGate({ providers, back: `/report/${order.id}?k=${key}` })
    : `<form class="ups-form" data-upsell-order data-from="${order.id}" data-fk="${key}" data-mode="${esc(ups.mode)}" novalidate>
<h3>추가할 풀이 고르기 <small>묶음은 이미 낸 금액을 뺀 차액만 결제해요</small></h3>
${ups.options.map(opt).join('')}${e.bundle ? `
<p class="hint" style="margin-top:8px;color:#c9d5ee">${esc(e.bundle)}</p>` : ''}
<div class="paper" data-ck-partner${needB(first) ? '' : ' hidden'} style="margin-top:12px">${personFields('b_', '상대 정보 (궁합 풀이에 필요해요)')}</div>
<label class="chk agree"><input type="checkbox" name="agreeDigital"> <span>[필수] 추가하는 풀이도 디지털 콘텐츠이며, <b>'사주 풀이 열람하기'를 눌러 내용을 연 뒤에는 청약철회(환불)가 제한</b>된다는 점을 확인했습니다. 열람 전에는 전액 환불됩니다.</span></label>
<label class="chk agree"><input type="checkbox" name="agreeTerms"> <span>[필수] <a href="/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의합니다. (원래 주문에 입력한 이름·생년월일을 그대로 씁니다)</span></label>
<button class="pz-go" type="submit" style="margin-top:12px">${ups.mode === 'test' ? '🧪 테스트로 추가 (결제 없이)' : '고른 풀이 구매하기'}</button><p class="err" role="alert" hidden></p>${ups.mode === 'js' ? `
<p class="hint" style="margin-top:8px;color:#c9d5ee">${PAY_NOTE}</p>` : ''}
<p class="hint" style="margin-top:8px;color:#c9d5ee">마감 시간이나 한정 수량은 없어요. 필요할 때 이 화면에서 언제든 추가할 수 있어요.</p></form>`;
  return `<section class="ups" id="more"><h2>${esc(e.recTitle)}</h2>
<p class="ups-lead">${esc(e.recText)}</p>
<div class="recs">${ups.picks.map(recCard).join('')}</div>
<p style="margin:14px 0 0"><button class="pz-go" type="button" data-buy-open aria-expanded="false" aria-controls="ups-box">추가 구매하기</button></p>
<div id="ups-box" data-buy-box hidden>${box}</div></section>`;
}
/** 사주 풀이 끝: 이어서 볼 선생님(그 사람 계산값으로 고른 이유) + 가족·연인 추가 + 자녀 풀이 권유. end 가 없으면 예전처럼 다른 선생님 카드만 */
export function endSection(t, end) {
  if (!end) return t.up?.length ? `<div class="noprint" style="margin-top:26px">${otherTeachers(t.up, '다음으로 이런 선생님은 어떠세요')}</div>` : '';
  const e = endCopy({ name: end.name || '', kind: end.kind || (end.kid ? 'child' : ''), hit: !!end.rec?.some(r => r.hit) }), kid = NEW_T.find(x => x.base === 'child' && !x.soon);
  const rec = end.rec?.length ? `<h2>${esc(e.recTitle)}</h2><p class="ups-lead">${esc(e.recText)}</p><div class="recs">${end.rec.map(recCard).join('')}</div>${end.more ? `<p style="margin:12px 0 0"><a class="btn ghost" href="${esc(end.more)}">묶음가로 추가하기 · 이미 낸 금액은 빼고 계산 →</a></p>` : ''}` : '';
  const fam = [end.addon ? `<div><b>${esc(e.addTitle)}</b><p>${esc(e.addText)}</p><a class="btn ghost sm" href="${esc(end.addon)}">${esc(e.addCta)}</a></div>` : '',
    !end.kid && kid ? `<div><b>${esc(e.kidTitle)}</b><p>${esc(e.kidText)}</p><a class="btn ghost sm" href="/t/${kid.id}">${esc(teacherName(kid))} 만나기</a></div>` : ''].filter(Boolean).join('');
  return rec || fam ? `<div class="noprint endrec">${e.closing ? `<p class="end-close">${esc(e.closing)}</p>` : ''}${rec}${fam ? `<div class="fam">${fam}</div>` : ''}</div>` : '';
}

/* ---------- 무료 미리보기 + 결제 칸 (API 가 돌려주는 조각) ---------- */
// mode: 'js'(페이앱 결제창) | 'test'(테스트 모드, 결제 없이) | 'mock'(개발용 가짜 결제창)
export function previewFragment({ plan, previews, canBuy, test, parent, mode = test ? 'test' : 'js', askOn = false, logged = true, providers = {}, back = '' }) {
  const one = pv => {
    if (pv.html) return pv.html;   // 토정비결처럼 미리보기 모양이 다른 상품은 만들어 온 조각을 그대로 쓴다
    const c = characterOf(pv.meta.ilju), t = findTeacher(pv.product), who = { char: c, name: pv.meta.name, kid: !!pv.kid, partner: pv.meta.partner ? { char: characterOf(pv.meta.partner.ilju), name: pv.meta.partner.name } : null, teacher: t };
    const cp = t ? posterCopy(t, { chapters: (pv.srcs || []).map(src => ({ src })) }) : null;   // 글자 수 대신 그 풀이가 답하는 내용 한 줄
    return `<section style="${c ? paletteStyle(c.palette) : ''}">${teacherSay(t, pv.open)}
<div class="cover mini"><img class="tph" src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="384" height="384"><div><p class="eyebrow" style="margin:0">${esc(pv.title)} · 무료 미리보기</p>
<h3 style="font-size:19px">${pv.meta.name ? esc(pv.meta.name) + '님' : '당신'}의 일주는 ${esc(pv.meta.ilju)}, 「${esc(pv.meta.character)}」</h3>${pv.meta.partner ? `<p class="nick" style="margin:2px 0 0">상대 ${esc(pv.meta.partner.ilju)}일주 「${esc(pv.meta.partner.character)}」</p>` : ''}</div></div>
${pillarsTable(pv.pillars, pv.pillarsB ? '내 사주팔자' : '사주팔자 (사주 원국)')}${pv.pillarsB ? pillarsTable(pv.pillarsB, '상대 사주팔자') : ''}${elementBars(pv.elements)}
<section class="chap"><h2><i>1장</i>${esc(pv.first.title)} <small style="font-size:12px;color:var(--muted);font-weight:400">무료 공개</small></h2>${charChips(who)}${chapterBody({ src: (pv.srcs || [])[0], title: pv.first.title, sections: pv.first.sections }, who)}
<p class="lock">✅ 첫 풀이는 여기까지 전체예요. 🔒 이어지는 풀이는 결제 후 열람할 수 있어요.</p></section>
${pv.locked.length ? `<h3 style="margin:0 0 10px">결제하면 이어서 보는 풀이</h3>
<ol class="toc lock" start="2" style="counter-reset:t 1">${pv.locked.map((ch, i) => { const q = cp ? cp.teaserOf((pv.srcs || [])[i + 1], ch.title) : ''; return `<li><b>${esc(ch.title)}</b>${q ? `<small>${esc(q)}</small>` : ''}</li>`; }).join('')}</ol>` : ''}
${pv.meta.noGender && pv.product !== 'gunghap' ? '<p class="note" style="margin-top:10px">※ 성별을 선택하지 않아 대운(10년 단위 흐름)은 계산하지 않았어요. 성별을 넣고 다시 미리보기를 만들면 대운이 채워집니다.</p>' : ''}
${pv.meta.noHour ? '<p class="note">※ 태어난 시간을 몰라 시주를 빼고 연·월·일 세 기둥으로 풀이합니다.</p>' : ''}
${t && c ? shareBar('preview', { teacher: t, name: pv.kid ? '' : pv.meta.name, ilju: c.id, elements: pv.elements }) : ''}</section>`;
  };
  const buyLabel = `${plan.name} 구매하기`;
  const payForm = !canBuy ? '<p class="basis">결제는 준비 중이에요. 열리면 이 자리에서 바로 결제하고 전체 풀이를 볼 수 있어요. 지금은 무료 미리보기까지 볼 수 있습니다.</p>'
    : !logged ? loginGate({ providers, back })
    : `<form class="birth" data-report-order data-mode="${esc(mode)}" data-plan-id="${esc(plan.id)}" data-plan-name="${esc(plan.name)}" data-plan-price="${Number(plan.price) || 0}" novalidate>
<div class="sum"><b>${esc(plan.name)}</b><span>${previews.map(p => esc(p.title)).join(' + ')}</span><strong>${won(plan.price)}</strong></div>
${plan.listSum ? `<p class="note">세 가지를 따로 구매하면 합계 ${won(plan.listSum)}입니다.</p>` : ''}
${askOn ? `<p class="note">사주 풀이를 읽은 뒤 풀이 화면에서 선생님(AI)에게 질문 ${askQuota(plan.id)}개를 더 물어볼 수 있어요.</p>` : ''}
<label class="chk agree"><input type="checkbox" name="agreeDigital"> <span>[필수] 사주 풀이는 결제 후 바로 볼 수 있는 디지털 콘텐츠이며, <b>'사주 풀이 열람하기'를 눌러 내용을 연 뒤에는 청약철회(환불)가 제한</b>된다는 점을 확인했습니다. 열람 전에는 전액 환불됩니다.</span></label>
<label class="chk agree"><input type="checkbox" name="agreeTerms"> <span>[필수] <a href="/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의합니다. ${AGREE_ITEMS}</span></label>
<button class="btn" type="submit">${test ? '🧪 테스트 주문 (결제 없이 열람)' : esc(buyLabel)}</button><p class="err" role="alert" hidden></p>${mode === 'js' ? `<p class="hint">${PAY_NOTE}</p>` : ''}</form>`;
  // 금액은 '구매하기'를 누른 뒤에 열리는 칸에서만 보인다(19차)
  return `${previews.map(one).join('<hr style="border:0;border-top:2px dashed var(--line);margin:26px 0">')}
<section class="panel" id="pay"><h2>${parent ? '한 사람 추가하고 풀이 받기' : '이어지는 풀이까지 전체 풀이 받기'}</h2>
${canBuy ? `<p>${previews.map(p => esc(p.title)).join(' + ')}</p><button class="btn" type="button" data-buy-open aria-expanded="false" aria-controls="pay-box">구매하기</button><div id="pay-box" data-buy-box hidden style="margin-top:14px">${payForm}</div>` : payForm}
${refundNotice()}${sellerInfo()}</section>`;
}

/* ---------- 비로그인 부분 미리보기 (2026-12-14 대표님 결정) ----------
   로그인하지 않은 사람에게도 사주팔자(8자)·오행 분포·첫 문단 한 줄은 보여 주고, 이어지는 풀이와 결제는 로그인으로 잠근다.
   로그인한 사람은 지금처럼 previewFragment 전체 미리보기 + 120분 무료 체험을 그대로 쓴다. */
export function anonPreviewFragment({ plan, previews, providers = {}, back = '/t' }) {
  const one = pv => {
    if (pv.html) return pv.html;   // 토정비결: 앞부분 한 문단만 담아 온 조각을 그대로 쓴다
    const t = findTeacher(pv.product), c = pv.meta && characterOf(pv.meta.ilju), sec = (pv.first?.sections || []).find(s => !s.q && s.t);
    const raw = String(sec?.t || '').replace(/\s+/g, ' ').trim(), cut = raw.slice(0, 220), at = cut.lastIndexOf('다.');
    const line = raw ? (at > 60 ? cut.slice(0, at + 2) : raw.slice(0, 120) + '…') : '';
    return `<section style="${c ? paletteStyle(c.palette) : ''}">
<div class="cover mini">${t ? `<img class="tph" src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="384" height="384">` : ''}<div><p class="eyebrow" style="margin:0">${esc(pv.title)} · 무료 미리보기</p>
<h3 style="font-size:19px">${pv.meta.name ? esc(pv.meta.name) + '님' : '당신'}의 일주는 ${esc(pv.meta.ilju)}, 「${esc(pv.meta.character)}」</h3>${pv.meta.partner ? `<p class="nick" style="margin:2px 0 0">상대 ${esc(pv.meta.partner.ilju)}일주 「${esc(pv.meta.partner.character)}」</p>` : ''}</div></div>
${pv.pillars ? pillarsTable(pv.pillars, pv.pillarsB ? '내 사주팔자' : '사주팔자 (사주 원국)') : ''}${pv.pillarsB ? pillarsTable(pv.pillarsB, '상대 사주팔자') : ''}${pv.elements ? elementBars(pv.elements) : ''}
${line ? `<p class="basis" style="margin-top:10px"><b>${esc(pv.first.title)}</b> · ${esc(line)}</p>` : ''}
<p class="lock">✅ 여기까지는 누구나 무료로 볼 수 있어요. 🔒 이어지는 풀이 ${(pv.locked || []).length}장은 로그인하면 이어서 볼 수 있어요.</p></section>`;
  };
  return `${previews.map(one).join('<hr style="border:0;border-top:2px dashed var(--line);margin:26px 0">')}
<section class="panel" id="pay"><h2>자세한 풀이는 로그인하면 이어서 볼 수 있어요</h2>
<p>${esc(plan.name)}의 전체 풀이와 첫 장 이후 해석은 로그인한 뒤 무료로 미리 볼 수 있어요. 로그인해도 입력한 생년월일은 결제 전까지 저장하지 않아요.</p>
${loginGate({ providers, back, kind: 'view' })}${sellerInfo()}</section>`;
}

/* ---------- /report/<주문> ---------- */
const STATE_TEXT = { requested: '결제 확인 중', pending: '입금 대기 중', paid: '결제 완료', canceled: '취소·환불된 주문' };
export function renderHub({ origin = SITE, order, plan, key, list, children = [], parentLink = '', addon, pay = null, testKey = '', ups = null, viewer = null, providers = {}, purchase = null }) {
  const link = `${origin}/report/${order.id}?k=${key}`, q = `?k=${key}`, who = order.people?.[0];
  let main;
  if (order.state === 'canceled') main = `<section class="panel"><h2>취소·환불된 주문입니다</h2><p>이 주문은 취소되어 풀이를 볼 수 없어요. 문의는 화면 아래 판매자 정보의 연락처로 부탁드립니다.</p><a class="btn ghost" href="/t">선생님 다시 보러 가기</a></section>`;
  else if (order.state !== 'paid') main = `<section class="panel" data-report-wait data-id="${order.id}" data-k="${key}"><h2>${STATE_TEXT[order.state] || '결제 확인 중'}</h2>
<p>결제가 끝나면 이 화면이 자동으로 바뀝니다. 가상계좌는 입금이 확인된 뒤에 열람할 수 있어요.</p>
${pay ? `<button class="btn" type="button" data-pay-open data-pay="${esc(JSON.stringify(pay))}">결제창 열기</button><p class="hint" style="margin-top:8px">결제창이 뜨지 않았거나 닫았다면 위 버튼을 눌러 주세요. ${PAY_NOTE}</p>`
  : order.data?.payurl ? `<a class="btn" href="${esc(order.data.payurl)}">결제창 다시 열기</a>` : ''}<p class="hint" style="margin-top:10px">결제했는데 화면이 바뀌지 않으면 잠시 뒤 새로고침해 주세요.</p></section>`;
  else if (!order.people) main = `<section class="panel"><h2>재열람 기간이 지났어요</h2><p>재열람 기간(${KEEP_DAYS}일)이 지나 풀이와 입력 정보를 삭제했습니다. 주문·결제 기록만 남아 있어요.</p></section>`;
  else if (!order.openedAt) main = `<section class="panel"><h2>사주 풀이 열람하기</h2>
<p>${order.data?.payType === 'free' ? `아래 버튼을 누르면 전체 풀이가 열려요. ⏱️ ${esc(kstClock(order.data.freeUntil))}까지 무료로 볼 수 있어요.` : '아래 버튼을 누르면 풀이가 열립니다. <b>열람을 시작한 뒤에는 청약철회(환불)가 제한</b>되고, 열기 전에는 전액 환불받을 수 있어요.'}</p>
<button class="btn" type="button" data-report-open data-id="${order.id}" data-k="${key}">사주 풀이 열람하기</button><p class="err" role="alert" hidden></p></section>`;
  else main = `<section><h2>내 풀이</h2><div class="rlist">${list.map((r, i) => { const t = findTeacher(r.product); return `<a href="/report/${order.id}/${i + 1}${q}"><img src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="192" height="192"><div><b>${esc(teacherName(t))}의 ${esc(t.product)}</b><small>${esc(r.label)}</small></div><span>보기 →</span></a>`; }).join('')}</div></section>
${children.length ? `<section><h2>추가로 구매한 것</h2><div class="rlist">${children.map(ch => `<a href="/report/${ch.id}?k=${ch.k}"><span></span><div><b>${esc(ch.add || ch.name || '추가한 사람')}</b><small>${ch.add ? '추가 구매한 풀이' : '가족·연인 추가'}</small></div><span>보기 →</span></a>`).join('')}</div></section>` : ''}
${ups ? upsellSection({ order, key, ups, logged: !!viewer || !!order.test, providers }) : ''}
${addon ? `<section class="panel"><h2>가족·연인 한 사람 추가</h2><p>이 주문에 한 사람을 추가하면, 구매한 풀이를 그 사람 기준으로 한 번 더 만들어 드려요(궁합 풀이는 나와 그 사람).</p>
<a class="btn ghost" href="/report/add?parent=${order.id}&pk=${key}${testKey ? '&test=' + encodeURIComponent(testKey) : ''}">한 사람 추가 미리보기</a></section>` : ''}`;
  // GA4 purchase 값(서버가 결제를 확인한 주문에만 내려온다). 화면 스크립트가 한 번만 보내고 서버에 확인을 남긴다
  const ga = purchase ? `<i hidden data-ga-purchase="${esc(JSON.stringify(purchase))}" data-id="${order.id}" data-k="${esc(key)}"></i>` : '';
  const body = `${testBanner(order.test)}${ga}<section class="hero"><p class="eyebrow">주문 ${esc(order.id.slice(0, 8))} · ${STATE_TEXT[order.state] || ''}</p><h1>${esc(plan?.name || '사주 풀이')}</h1>
<p class="lead">${who?.name ? esc(who.name) + '님, ' : ''}${order.data?.payType === 'free' ? `⏱️ ${TRIAL_MIN}분 무료 전체 풀이예요. ${esc(kstClock(order.data.freeUntil))}까지 볼 수 있어요.` : order.state === 'paid' ? '구매해 주셔서 고맙습니다.' : '주문을 확인하고 있어요.'}${order.paidAt && order.data?.payType !== 'free' ? ` 결제 ${esc(order.paidAt.slice(0, 10))} · ${won(order.price)}` : ''}</p></section>
${main}${parentLink ? `<p><a href="${esc(parentLink)}">← 원래 주문으로 돌아가기</a></p>` : ''}
${order.data?.payType === 'free' ? `<section class="panel"><h2>⏱️ 무료 열람 시간</h2><p>${esc(kstClock(order.data.freeUntil))}까지 볼 수 있어요. 그 뒤에는 닫히고, 계속 보려면 구매해 주세요. 무료 전체 풀이는 한 분께 한 번이에요.</p></section>` : order.state === 'paid' && order.people ? `<section class="panel"><h2>다시 볼 때는</h2>${order.data?.uid ? `<p><a class="btn ghost" href="/my">내 풀이에서 보기</a></p><p style="margin-top:10px">로그인하면 <b>내 풀이</b>에 이 주문이 보여요. 아래 링크로도 ${KEEP_DAYS}일 동안 다시 볼 수 있어요.` : viewer ? `<p><button class="btn ghost" type="button" data-report-claim data-id="${order.id}" data-k="${key}">내 풀이에 담기</button></p><p class="err" role="alert" hidden></p><p style="margin-top:10px">담아 두면 로그인만으로 <b>내 풀이</b>에서 다시 볼 수 있어요. 아래 링크로도 ${KEEP_DAYS}일 동안 다시 볼 수 있어요.` : `<p>아래 링크로 ${KEEP_DAYS}일 동안 다시 볼 수 있어요. <a href="/my">로그인</a>한 뒤 이 화면에서 '내 풀이에 담기'를 누르면 링크 없이도 볼 수 있어요.`} 링크를 아는 사람은 누구나 볼 수 있으니 본인만 보관해 주세요.</p>
<div class="linkbox"><input readonly value="${esc(link)}" aria-label="재열람 링크" onfocus="this.select()"><button class="btn sm" type="button" data-copy="${esc(link)}" style="width:auto">복사</button></div></section>` : ''}
<section class="panel">${refundNotice()}${sellerInfo()}</section>`;
  return pageOf({ title: `${plan?.name || '사주 풀이'} 주문 | ${BRAND}`, description: '주문하신 사주 풀이를 확인하는 화면입니다.', path: '/report', origin, body, robots: 'noindex, nofollow',
    scripts: pay ? [PAYAPP_JS, SCRIPT, POSTER_JS, FX] : [SCRIPT, POSTER_JS, FX] });   // 결제 대기 화면에서는 페이앱 결제창 스크립트를 미리 불러 버튼을 누르면 바로 열리게 함
}

/** 웹 풀이 한 편: 선생님 여는 말 → 사주팔자·오행 → 장(장 사이 선생님 한마디) → 닫는 말 → 다른 선생님 2명. 다운로드(PDF 저장) 버튼은 없앴다(2026-12-01) */
export function renderReport({ origin = SITE, rep, back = '', test = false, ask = null, end = null, fb = null, tts = null, trialUntil = '' }) {   // fb: { votes: { 장 번호: { v, reasons } } } 가 오면 장 끝에 의견 버튼. tts: { id, k, no } 가 오면 선생님 목소리(서버)로 읽는다
  const t = findTeacher(rep.product), c = characterOf(rep.meta.ilju), cb = rep.meta.partner ? characterOf(rep.meta.partner.ilju) : null, v = rep.viz, who = { char: c, kid: !!rep.kid, name: rep.meta.name, partner: cb ? { char: cb, name: rep.meta.partner?.name } : null, teacher: t, viz: v }, name = teacherName(t);
  const cp = t ? posterCopy(t, { chapters: rep.chapters.map(ch => ({ src: ch.src })) }) : null;   // 다음 장 예고 문구(nextHook)
  const plain = `${rep.meta.name ? rep.meta.name + (rep.kid ? '의 ' : '님의 ') : ''}${rep.title}`, title = esc(plain), say = x => teacherSay(t, x, teacherPhotoS(t));
  // 표지의 큰 사진은 늘 이 풀이의 선생님이다(손님의 타고난 기질 그림을 크게 쓰면 다른 인물이 나온 것처럼 보인다). 타고난 기질은 1장 맨 위의 작은 표시로만
  const cover = `<img class="tph" src="${teacherPhoto(t)}" alt="${esc(name)}" width="1024" height="1024">`;
  const body = `${testBanner(test)}${trialUntil ? `<p class="note noprint" style="text-align:center;font-weight:700">⏱️ 무료 전체 풀이 · ${esc(kstClock(trialUntil))}까지 볼 수 있어요</p>` : ''}${tts ? `<i hidden data-tts-srv data-id="${esc(tts.id)}" data-k="${esc(tts.k)}" data-no="${esc(tts.no)}"></i>` : ''}<div class="bk" data-book style="${tVars(t)}">
<header class="bk-head noprint"><p data-bk-no>표지</p><h2 data-bk-title>${title}</h2></header>
${rvSeg}
<article class="report">
${bookPage('표지', plain, `<header class="cover">${cover}
<p class="eyebrow">${esc(name)} · AI 사주 선생님</p><h1>${title}</h1>
<p class="nick" style="margin:8px 0 0">${charLabel(who)} · ${esc(rep.meta.ilju)}일주 「${esc(rep.meta.character)}」${rep.meta.partner ? ` × ${esc(rep.meta.partner.ilju)}일주 「${esc(rep.meta.partner.character)}」` : ''}<br>작성 ${esc(rep.at.slice(0, 10))}</p></header>
${say(rep.voice.open)}
<nav class="tabs noprint" aria-label="목차">${rep.chapters.map(ch => `<a href="#c${ch.no}">${ch.no}장</a>`).join('')}</nav>
${pillarsTable(v.pillars, rep.vizB ? `${rep.meta.name ? esc(rep.meta.name) + '님' : '나'}의 사주팔자` : '사주팔자 (사주 원국)')}${rep.vizB ? pillarsTable(rep.vizB.pillars, `${rep.meta.partner?.name ? esc(rep.meta.partner.name) + '님' : '상대'}의 사주팔자`) : ''}${elementBars(v.elements)}`)}
${summaryPage(rep, name)}
${rep.chapters.map(ch => bookPage(`제 ${ch.no}장`, ch.title, (rep.voice.between[ch.no] ? say(rep.voice.between[ch.no]) : '') + chapterHtml(ch, who, (ch.no === 1 ? charChips(who) : '') + (VIZ_AT[ch.src] ? VIZ_AT[ch.src](v, rep) : ''), askNudge(name, ask, ch) + nextHook(rep, ch, cp) + (fb ? fbBar(ch.no, fb.votes?.[ch.no]) : '') +(c ? shareBar('report', { teacher: t, name: rep.kid ? '' : rep.meta.name, ilju: c.id, elements: v.elements, chapter: `제${ch.no}장 ${ch.title}` }) : '')), 'full')).join('\n')}
${rep.ziwei && !rep.chapters.some(ch => ch.src === 'zw.1' || ch.src === 'zw.x') ? bookPage('자미두수', '열두 궁 명반', ziweiBoard({ owner: rep.meta.name ? rep.meta.name + (rep.kid ? '' : '님') : '', ...rep.ziwei }), 'full') : ''}
${bookPage('맺음', `${name}의 마지막 말`, `${say(rep.voice.close)}
${tipsDeck(rep.chapters)}
${c ? shareBar('report', { teacher: t, name: rep.kid ? '' : rep.meta.name, ilju: c.id, elements: v.elements }) : ''}
<p class="note">${DISCLAIMER} 의료·법률·투자 조언이 아니며, 생활 리듬에 관한 내용은 일반적인 생활 습관 안내입니다. ${esc(josa(name, '은', '는'))} AI 사주 선생님이고, 이 풀이는 미리 써 둔 글을 사주 계산 결과에 맞춰 엮은 것입니다. © ${BRAND} saju.pinda.kr</p>`)}
</article>
${bookBar()}</div>
${askFab(t, ask)}<div class="bk-after"><div class="acts noprint">${back ? `<a class="btn ghost" href="${esc(back)}">주문 화면으로</a>` : '<a class="btn ghost" href="/t">선생님 목록</a>'}</div>
${askSection(t, ask)}
${endSection(t, end)}</div>`;
  return pageOf({ title: `${title} | ${BRAND}`, description: rep.title, path: '/report', origin, palette: c?.palette, body, robots: 'noindex, nofollow' });
}

/* ---------- /my : 내 풀이 (로그인한 사람의 구매 풀이 목록, 19차) ----------
   items: [{ id, k, name, who, paidAt, opened, gone, test, products }]. 로그인 전에는 로그인 안내만 보인다. 재열람 링크(/report/<주문>?k=…)는 그대로 쓸 수 있다 */
export function renderMyPage({ origin = SITE, user = null, providers = {}, items = [] }) {
  const back = encodeURIComponent('/my');
  const login = `<section class="panel"><h2>로그인하고 내 풀이 보기</h2><p>구매할 때 로그인한 계정으로 들어오면, 구매한 풀이를 링크 없이 다시 볼 수 있어요.</p><div class="row" style="margin-top:8px">
${providers.kakao ? `<a class="btn kakao" href="/api/auth/kakao/start?returnTo=${back}">카카오로 로그인</a>` : ''}${providers.google ? `<a class="btn ghost" href="/api/auth/google/start?returnTo=${back}">구글로 로그인</a>` : ''}${!providers.kakao && !providers.google ? '<p class="hint">지금은 로그인을 쓸 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>' : ''}</div>
<p class="hint" style="margin-top:10px">카카오 로그인에는 닉네임만 써요. 휴대폰 번호는 받지 않아요.</p></section>`;
  const row = it => { const t = findTeacher(it.products?.[0]) || null, date = String(it.paidAt || '').slice(0, 10);
    if (it.over) return `<a class="my-row" href="/t/${t ? t.id : ''}#start">${t ? `<img src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="192" height="192" loading="lazy">` : '<span></span>'}<div><b>${esc(it.name)}</b><small>⏱️ 무료 열람이 끝났어요 · 구매하면 다시 볼 수 있어요</small></div><span>구매하기 →</span></a>`;
    return it.gone ? `<div class="my-row gone"><span></span><div><b>${esc(it.name)}</b><small>구매 ${esc(date)} · 재열람 기간(${KEEP_DAYS}일)이 지나 풀이를 삭제했어요</small></div><span></span></div>`
      : `<a class="my-row" href="/report/${it.id}?k=${it.k}">${t ? `<img src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="192" height="192" loading="lazy">` : '<span></span>'}<div><b>${esc(it.name)}</b><small>${it.who ? esc(it.who) + '님 · ' : ''}${it.free ? (it.over ? '⏱️ 무료 열람이 끝났어요 · 구매하면 다시 볼 수 있어요' : `⏱️ 무료 전체 풀이 · ${esc(kstClock(it.until))}까지`) : `구매 ${esc(date)}`}${it.opened || it.over ? '' : ' · 아직 열람 전'}${it.test ? ' · 테스트 주문' : ''}</small></div><span>${it.over ? '구매하기 →' : it.opened ? '다시 보기 →' : '열람하기 →'}</span></a>`; };
  const list = !user ? login : `<section><h2>구매한 풀이 ${items.length}건</h2>${items.length ? `<div class="rlist my-list">${items.map(row).join('')}</div>`
    : '<div class="panel"><p>이 계정으로 구매한 풀이가 아직 없어요.</p><p style="margin-top:10px"><a class="btn" href="/t">사주 선생님 보러 가기</a></p></div>'}</section>
<section class="panel"><h2>목록에 없는 풀이가 있나요?</h2><p>로그인 없이 구매했던 풀이는 구매할 때 받은 재열람 링크로 열 수 있어요. 그 주문 화면에서 <b>내 풀이에 담기</b>를 누르면 이 목록에 모여요.</p>
<p style="margin-top:10px"><button class="btn ghost sm" type="button" data-logout style="width:auto">로그아웃</button></p></section>`;
  const body = `<p class="crumb"><a href="/">홈</a> › 내 풀이</p><section class="hero"><p class="eyebrow">내 풀이</p><h1>${user ? `${esc(user.name || '회원')}님의 풀이` : '구매한 풀이 다시 보기'}</h1>
<p class="lead">${user ? `구매한 풀이는 구매일로부터 ${KEEP_DAYS}일 동안 여기에서 다시 볼 수 있어요.` : '로그인하면 구매한 풀이를 한곳에서 다시 볼 수 있어요.'}</p></section>
${list}`;
  return pageOf({ title: `내 풀이 | ${BRAND}`, description: '구매한 사주 풀이를 다시 보는 화면입니다.', path: '/my', origin, active: '/my', body, robots: 'noindex, nofollow' });
}

export function renderReportMessage({ origin = SITE, title, text, cta = null }) {   // cta: { href, label } 를 주면 첫 버튼이 그것
  const body = `<section class="hero"><p class="eyebrow">사주 풀이</p><h1>${esc(title)}</h1><p class="lead">${esc(text)}</p>
<p style="margin-top:14px"><a class="btn" href="${esc(cta?.href || '/t')}">${esc(cta?.label || '사주 선생님 보러 가기')}</a></p><p style="margin-top:8px"><a class="btn ghost" href="/">홈으로</a></p></section>`;
  return page({ title: `${title} | ${BRAND}`, description: text, path: '/report', origin, active: '/t', body, robots: 'noindex, nofollow' });
}
export const mockPayPage = (order, plan, key) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>테스트 결제</title>
<body style="font-family:sans-serif;background:#f6efe1;display:grid;place-items:center;height:100vh;margin:0">
<form method="post" action="/report/${order.id}/mockpay?k=${key}" style="background:#fff;padding:28px;border-radius:16px;width:min(360px,90vw);text-align:center;box-shadow:0 8px 30px #0002">
<div style="font-size:12px;color:#675a4d;margin-bottom:8px">페이앱 키가 없어 표시되는 테스트 결제창</div>
<h2 style="margin:0 0 6px">${esc(plan.name)}</h2><div style="font-size:22px;font-weight:700;margin-bottom:20px">${won(order.price)}</div>
<button style="width:100%;height:48px;border:0;border-radius:10px;background:#2f6b4f;color:#fff;font-size:15px;font-weight:600">결제 완료(테스트)</button>
<a href="/report/${order.id}?k=${key}" style="display:block;margin-top:12px;font-size:13px;color:#675a4d">결제하지 않고 돌아가기</a></form>`;
