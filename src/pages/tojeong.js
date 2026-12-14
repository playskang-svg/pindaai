/* 토정비결(토정대사) 화면: /tojeong(2027 무료 보기) · /t/tojeong(선생님 페이지) · /tojeong/<년도> · /tojeong/2027/<띠> · /tojeong/gwae/<코드> · 유료 풀이.
   자료와 조립은 tojeong-lib.js, 주문·결제·열람·추가 질문은 풀이 공통 흐름(report-routes.js)을 그대로 쓴다. 설계: docs/revamp/TOJEONG.md */
import { BRAND } from '../brand.js';
import { esc, SITE } from './layout.js';
import { TOJEONG as T, teacherImg, teacherThumb, teacherPhoto, teacherPhotoS, won } from './teachers.js';
import { teacherSay, teacherMedia, refundNotice, sellerInfo, askSection, askFab, pageOf, paras, testBanner, tVars, otherTeachers, bookPage, bookBar, endSection } from './report-view.js';
import { TJ_YEAR, TJ_YEARS, CODES, isCode, UPPER, TTI, yearsOfTti, yearInfo, upperOf, codesOfUpper, gwaeOf, headOf, writtenCodes, ttiMd, castTojeong } from './tojeong-lib.js';
import { renderMd } from './md.js';
import { askQuota } from './report-ask.js';
import { shareBar } from './share.js';
import { famLink } from '../family.js';   // 핀다 운세 패밀리 연결(2026-12-07)
const tjFamily = () => `<p class="xlink">📅 토정비결로 한 해 큰 흐름을 봤다면, 달마다 어떻게 움직일지도 궁금하지요. ${famLink('palja', 'https://palja.pinda.kr/2027/', '팔자핀다 2027 신년운세에서 월별 흐름 보기 →', 'tojeong')}<br>📜 내 사주 여덟 글자와 대운표가 궁금하면 ${famLink('insang', 'https://insang.pinda.kr/', '인생핀다 무료 만세력 열기 →', 'tojeong')}</p>`;   // 결과 공유 버튼(18차)

const NOTE = '토정비결은 태어난 해·달·날로 괘를 뽑아 한 해의 흐름을 살피는 전통 세시 풍속입니다. 한 해의 운을 미리 읽어 좋은 달은 더 살리고, 조심할 달은 피해 갈 수 있도록 돕습니다. 의료·법률·투자 조언이 아닙니다. 토정대사는 토정비결의 지혜를 풀어 주는 AI 선생님이고 실존 인물 토정 이지함 본인이 아닙니다.';
const OG = origin => `${origin}/og/tojeong.jpg`;
const CSS = `<style>.tjhero{display:grid;gap:16px;align-items:center}.tjhero img{width:100%;height:auto;border-radius:18px;border:1px solid var(--line)}@media(min-width:760px){.tjhero{grid-template-columns:1.1fr 1fr}}
.tjbox{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:14px 0}.tjbox .code{font:700 26px var(--serif);color:var(--t-main,#8A6A3B);margin-right:8px}
.tjparts{display:grid;gap:8px;margin:10px 0 0;padding:0;list-style:none}.tjparts li{background:#fff;border:1px solid var(--line);border-radius:12px;padding:9px 12px;font-size:14px}.tjparts li b{margin-right:6px}
.tjgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin:10px 0}.tjgrid a,.tjgrid span{display:block;text-align:center;border:1px solid var(--line);border-radius:10px;padding:7px 4px;font-size:14px;background:#fff;text-decoration:none;color:inherit}.tjgrid span{color:var(--muted);background:transparent}.tjgrid small{display:block;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tjwrap{overflow:auto;background:#fff;border:1px solid var(--line);border-radius:14px;margin:10px 0}.tjt{width:100%;border-collapse:collapse;font-size:14px;white-space:nowrap}.tjt th,.tjt td{border-bottom:1px solid var(--line);padding:7px 10px;text-align:left}.tjt th{font-size:12px;color:var(--muted)}.tjt tr:last-child td{border-bottom:0}
.tjmonths{display:grid;gap:10px}@media(min-width:760px){.tjmonths{grid-template-columns:1fr 1fr}}.tjmonths .sec{margin:0;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px}.tjmonths h3{margin:0 0 6px;font-size:16px;color:var(--t-main,#8A6A3B)}
.tjlist{margin:6px 0 12px;padding-left:20px}.tjlist li{margin:4px 0}.tjletter{background:#fffdf6;border:1px solid var(--line);border-radius:16px;padding:18px;font-family:var(--serif)}
.tjlock{list-style:none;padding:0;margin:8px 0 0;display:grid;gap:6px}.tjlock li{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:9px 12px;font-weight:600}.tjlock small{font-weight:500;color:var(--muted);margin-left:6px}.tjlock li:after{content:"🔒";float:right}
.tj-after{text-align:left}.tjhero .tvid video{aspect-ratio:3/2}
html:not(.rfx) .tj{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:14px 0;text-align:center}html:not(.rfx) .tj-pae-row{display:flex;justify-content:center;gap:10px;margin:10px 0}html:not(.rfx) .tj-pae{display:grid;gap:2px;border:1px solid var(--line);border-radius:10px;background:#fff;padding:8px 16px;font-size:13px}html:not(.rfx) .tj-pae b{font:700 24px var(--serif)}html:not(.rfx) .tj-name{font-size:20px;margin:4px 0}
@media print{.tjmonths{grid-template-columns:1fr 1fr}}</style>`;
/* 괘 상자: 연출 규격(docs/revamp/PREMIUM-FX.md 4절). 스크립트가 없어도 패 3개와 글이 그대로 보인다. 괘는 서버가 계산한 값이고 연출은 보여 주는 방식만 바꾼다 */
const tjBox = (x, { who = '당신', label = '', after = '' } = {}) => `<section class="tj" data-fx-tojeong>
<p class="tj-eyebrow">${x.year} 토정비결 · ${yearInfo(x.year).ko}년${label ? ' · ' + label : ''}</p><h2>토정대사가 뽑은 ${who}의 괘</h2>
<div class="tj-pae-row"><div class="tj-pae" data-n="${x.upper}"><span>상괘</span><b>${x.upper}</b></div><div class="tj-pae" data-n="${x.middle}"><span>중괘</span><b>${x.middle}</b></div><div class="tj-pae" data-n="${x.lower}"><span>하괘</span><b>${x.lower}</b></div></div>
<p class="tj-code">괘 번호 <b>${x.code}</b></p><h3 class="tj-name">${esc(x.name)}</h3><p class="tj-sum">${esc(x.summary)}</p>
<div class="tj-after">${partsList(gwaeOf(x.code).parts)}${after}</div></section>`;
const W = () => new Set(writtenCodes());
const partsList = d => `<ul class="tjparts"><li><b>상괘 ${d.upper.n}</b>${esc(d.upper.name)} · ${esc(d.upper.image)}. ${esc(d.upper.memo)}</li><li><b>중괘 ${d.middle.n}</b>${esc(d.middle.name)}. ${esc(d.middle.memo)}</li><li><b>하괘 ${d.lower.n}</b>${esc(d.lower.name)}. ${esc(d.lower.memo)}</li></ul>`;
const gwaeGrid = (codes, w = W()) => `<div class="tjgrid">${codes.map(c => (w.has(c) ? `<a href="/tojeong/gwae/${c}"><b>${c}</b><small>${esc(gwaeOf(c).name)}</small></a>` : `<span>${c}<small>준비 중</small></span>`)).join('')}</div>`;
const yearNav = cur => `<div class="cats">${TJ_YEARS.map(y => `<a href="/tojeong/${y}"${y === cur ? ' aria-current="page"' : ''}>${y}년 토정비결</a>`).join('')}</div>`;
const ttiNav = cur => `<div class="cats">${TTI.map(t => `<a href="/tojeong/${TJ_YEAR}/${t.slug}"${t.slug === cur ? ' aria-current="page"' : ''}>${t.ko}띠</a>`).join('')}</div>`;
const more = () => `<section><h2>년도별 토정비결</h2>${yearNav()}</section><section><h2>${TJ_YEAR}년 띠별 토정비결</h2>${ttiNav()}</section>`;
const tjForm = ({ year = TJ_YEAR, testKey = '', cta = `${year} 토정비결 무료로 보기` } = {}) => `<form class="birth" data-report-form data-plan="${T.id}" data-plan-name="${year} 토정비결" data-plan-price="${Number(year) === TJ_YEAR ? Number(T.price) || 0 : 0}" data-year="${year}"${testKey ? ` data-test="${esc(testKey)}"` : ''} novalidate>
<label class="f"><span>이름 <small>(선택 · 풀이에서 불러 드려요)</small></span><input name="a_name" maxlength="20" autocomplete="off" placeholder="예: 민지"></label>
<label class="f"><span>생년월일 <small>(8자리 숫자)</small></span><input name="a_date" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="예: 19900215" required></label>
<fieldset class="seg"><legend>달력</legend><div>${[['양력', '양력', 1], ['음력', '음력'], ['음력(윤달)', '음력 윤달']].map(([v, t, on]) => `<label><input type="radio" name="a_calendar" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
<button class="btn" type="submit">${esc(cta)}</button><p class="err" role="alert" hidden></p>
<p class="hint">토정비결은 음력 생일로 봅니다. 양력으로 넣으면 음력으로 바꿔 계산해요. 태어난 시간은 쓰지 않아요.</p></form><div data-report-result hidden></div>`;

/* ---------- 무료 보기 조각: 괘 이름·요약·총운 앞부분 (pv: tojeong-lib 의 tojeongPreview 모양) ---------- */
// 잠긴 내용 옆에는 글자 수 대신 거기서 무엇을 알 수 있는지 한 줄을 적는다(15차). [제목 앞머리, 한 줄]
// 근거: 괘 글 144편 모두 총운 뒷부분에 '처방'이 있고, 좋은 일·조심할 일은 두 가지씩이다
const TJ_LOCK = [['총운 나머지', '한 해의 흐름과 토정대사가 일러 주는 올해의 처방'], ['열두 달', '음력 달마다 그 달의 분위기와 챙길 일, 조심할 일'], ['좋은 일과 조심할 일', '올해 기대해도 좋은 일 두 가지와 살펴 갈 일 두 가지'], ['토정대사의 편지', '한 해를 건너는 마음가짐을 담은 편지']];
export function tojeongPreviewHtml(pv, { free = false, login = false } = {}) {   // login: 로그인 전 부분 미리보기(자세한 풀이는 로그인, 전체 열람은 결제)
  const x = pv.tojeong, d = gwaeOf(x.code).parts, who = pv.meta?.name ? `${esc(pv.meta.name)}님` : '당신', notes = (x.notes || []).filter(n => !/^양력/.test(n));
  return `${CSS}<section style="${tVars(T)}">${teacherSay(T, pv.open)}
${tjBox(x, { who, label: '무료 보기', after: `<p class="note" style="margin:10px 0 0">${x.year}년 세는 나이 ${x.age}세 · 음력 생일 ${x.lunar.y}년 ${x.lunar.leap ? '윤' : ''}${x.lunar.m}월 ${x.lunar.d}일 기준${notes.length ? ' · ' + notes.map(esc).join(' · ') : ''}</p>` })}
<section class="chap"><h2><i>총운</i>${x.fallback ? '괘의 구성' : '앞부분 <small style="font-size:12px;color:var(--muted);font-weight:400">무료 공개</small>'}</h2><div class="sec">${paras(x.head)}</div>
<p class="lock">${x.fallback ? '이 괘의 자세한 풀이는 준비 중이에요. 준비되면 이 자리에서 바로 볼 수 있어요.' : login ? `${x.year}년 풀이는 여기까지 무료로 보여 드려요. 🔒 이어지는 풀이는 로그인하면 미리 볼 수 있고, 전체 열람은 결제 후예요.` : free ? `${x.year}년 풀이는 여기까지 무료로 보여 드려요.` : '🔒 총운의 나머지와 열두 달 풀이는 결제 후 열람할 수 있어요.'}</p></section>
${x.locked?.length ? `<h3 style="margin:0 0 6px">${login ? '로그인하면 이어서 보는 풀이' : '결제하면 이어서 보는 풀이'}</h3><ul class="tjlock">${x.locked.map(l => { const q = TJ_LOCK.find(([k]) => l.title.startsWith(k))?.[1]; return `<li><b>${esc(l.title)}</b>${q ? `<small>${q}</small>` : ''}</li>`; }).join('')}</ul>` : ''}
${shareBar('tojeong', { name: pv.meta?.name, code: x.code, year: x.year })}</section>`;
}
/** 2027년이 아닌 해(년도별 페이지)의 무료 보기. 유료 상품은 2027년만 있어 결제 칸 대신 안내를 붙인다 */
export function tojeongYearHtml(person, year) {
  const c = castTojeong(person, year);
  if (c.error) return null;
  const g = gwaeOf(c.code), name = person.name || '';
  return tojeongPreviewHtml({ open: `${name ? name + '님' : '당신'}, 어서 오세요. ${year}년 당신의 괘는 「${g.name}」입니다.`, meta: { name }, tojeong: { ...c, name: g.name, summary: g.summary, fallback: g.fallback, head: g.fallback ? g.total : headOf(g.total), locked: [] } }, { free: true })
    + `<section class="panel"><h2>${TJ_YEAR}년 토정비결은 열두 달까지</h2><p>${TJ_YEAR}년 토정비결에서는 총운 전체와 열두 달 풀이, 좋은 일과 조심할 일, 토정대사의 편지까지 볼 수 있어요.</p><a class="btn" href="/tojeong">${TJ_YEAR} 토정비결 보러 가기</a></section>`;
}

/* ---------- 유료 풀이 화면 (/report/<주문>/1) ---------- */
export function renderTojeongReport({ origin = SITE, rep, back = '', test = false, ask = null, end = null }) {
  const x = rep.tj, plain = `${rep.meta.name ? rep.meta.name + '님의 ' : ''}${rep.title}`, title = esc(plain), li = v => `<li>${esc(v)}</li>`, say = v => teacherSay(T, v, teacherPhotoS(T));
  const ch = src => rep.chapters.find(c => c.src === src), months = rep.chapters.filter(c => /^tj-m\d+$/.test(c.src)), letter = ch('tj-letter');
  const body = `${CSS}${testBanner(test)}<div class="bk" data-book style="${tVars(T)}"><header class="bk-head noprint"><p data-bk-no>표지</p><h2 data-bk-title>${title}</h2></header>
<article class="report" data-fx-title="${x.year} 토정비결 완독">
${bookPage('표지', plain, `<header class="cover"><img src="${teacherPhoto(T)}" alt="토정대사" width="1024" height="1024">
<p class="eyebrow">토정대사 · 토정비결 AI 선생님</p><h1>${title}</h1><p class="nick" style="margin:8px 0 0">${x.code}괘 「${esc(x.name)}」<br>${x.year}년 세는 나이 ${x.age}세 · 음력 생일 ${x.lunar.leap ? '윤' : ''}${x.lunar.m}월 ${x.lunar.d}일 기준 · 작성 ${esc(rep.at.slice(0, 10))}</p></header>
${say(rep.voice.open)}
${tjBox(x, { who: rep.meta.name ? esc(rep.meta.name) + '님' : '당신', after: x.keywords?.length ? `<p class="note" style="margin:10px 0 0">열쇳말: ${x.keywords.map(esc).join(' · ')}</p>` : '' })}`)}
${bookPage('총운', `${x.year}년 한 해의 흐름`, `<section class="chap" id="c1"><h2><i>총운</i>${x.year}년 한 해의 흐름</h2><div class="sec">${paras(ch('tj-total').sections[0].t)}</div></section>`)}
${months.length ? bookPage('월별', '열두 달 풀이', `<section class="chap" id="c2"><h2><i>월별</i>열두 달 풀이 <small style="font-size:12px;color:var(--muted);font-weight:400">음력 달 기준</small></h2><div class="tjmonths">${months.map(m => `<div class="sec"><h3>${esc(m.title)}</h3>${paras(m.sections[0].t)}</div>`).join('')}</div></section>`) : ''}
${x.good?.length || x.care?.length ? bookPage('정리', '좋은 일과 조심할 일', `<section class="chap" id="c3"><h2><i>정리</i>좋은 일과 조심할 일</h2><div class="sec"><b>좋은 일</b><ul class="tjlist">${x.good.map(li).join('')}</ul><b>조심할 일</b><ul class="tjlist">${x.care.map(li).join('')}</ul></div></section>`) : ''}
${bookPage('편지', '토정대사의 편지', `${letter ? `<section class="chap" id="c4"><h2><i>편지</i>토정대사의 편지</h2><div class="tjletter">${paras(letter.sections[0].t)}</div></section>` : ''}${say(rep.voice.close)}
${shareBar('tojeong', { name: rep.meta.name, code: x.code, year: x.year })}
<p class="note">${NOTE} © ${BRAND} saju.pinda.kr</p>`)}
</article>
${bookBar()}</div>
${askFab(T, ask)}<div class="bk-after"><div class="acts noprint">${back ? `<a class="btn ghost" href="${esc(back)}">주문 화면으로</a>` : '<a class="btn ghost" href="/tojeong">토정비결</a>'}</div>
${askSection(T, ask)}
${end ? endSection(T, end) : `<div class="noprint" style="margin-top:26px">${otherTeachers(T.up, '사주로 더 깊이 보고 싶다면')}</div>`}</div>`;
  return pageOf({ title: `${title} | ${BRAND}`, description: rep.title, path: '/report', origin, palette: T.self.palette, body, robots: 'noindex, nofollow' });
}

/* ---------- /tojeong (2027 무료 보기) · /t/tojeong (선생님 페이지) ---------- */
const FAQ = [
  ['토정비결 괘는 어떻게 뽑나요?', '음력 생년월일과 보는 해의 간지로 상괘(1~8), 중괘(1~6), 하괘(1~3)를 구합니다. 세 숫자를 이은 것이 괘 번호이고 모두 144가지예요. 상괘는 세는 나이와 그 해의 태세수, 중괘는 그 해 음력 생월의 날수와 월건수, 하괘는 음력 생일과 그날의 일진수로 정합니다.'],
  ['양력 생일만 알아도 볼 수 있나요?', '네. 양력으로 넣으면 한국천문연구원 음양력 자료를 기준으로 음력 날짜로 바꿔서 계산합니다. 윤달에 태어났다면 "음력 윤달"을 골라 주세요. 윤달은 같은 번호의 평달로 봅니다.'],
  ['태어난 시간이 필요한가요?', '아니요. 토정비결은 태어난 해·달·날만 씁니다. 태어난 시간까지 넣어 보는 풀이는 사주 선생님들의 풀이에서 볼 수 있어요.'],
  ['무료와 유료는 무엇이 다른가요?', `무료로는 내 괘의 이름과 한 줄 요약, 총운의 앞부분을 봅니다. 유료 풀이는 총운 전체, 음력 열두 달의 월별 풀이, 좋은 일과 조심할 일, 토정대사의 편지가 들어 있고, 읽은 뒤 토정대사(AI)에게 질문 3개를 더 물어볼 수 있어요.`],
  ['토정비결과 사주는 어떻게 다른가요?', '사주는 태어난 해·달·날·시의 여덟 글자로 타고난 기질과 큰 흐름을 봅니다. 토정비결은 해마다 새로 괘를 뽑아 그 한 해의 열두 달 흐름을 보는 세시 풍속이에요. 그래서 같은 사람도 해가 바뀌면 괘가 달라집니다.'],
];
export function renderTojeongLanding({ origin = SITE, test = false, testKey = '', teacher = false, video = false }) {
  const yi = yearInfo(TJ_YEAR), w = W(), path = teacher ? '/t/tojeong' : '/tojeong';
  const title = teacher ? `토정대사: ${TJ_YEAR} 토정비결 AI 선생님 | ${BRAND}` : `${TJ_YEAR} 토정비결 무료 보기: ${yi.ko}년 내 괘와 총운 | ${BRAND}`;
  const description = teacher ? `토정비결 전담 AI 선생님 토정대사가 ${TJ_YEAR}년 ${yi.ko}년의 괘를 뽑아 총운과 열두 달을 풀어 드려요. 괘 이름과 총운 앞부분은 로그인하면 무료입니다.`
    : `생년월일만 넣으면 ${TJ_YEAR}년 ${yi.ko}년 토정비결 괘와 총운 앞부분을 로그인하면 무료로 볼 수 있어요. 음력 기준으로 144괘 가운데 내 괘를 뽑아 드립니다.`;
  const body = `${CSS}<p class="crumb"><a href="/">홈</a> › ${teacher ? '<a href="/t">사주 선생님</a> › 토정대사' : '토정비결'}</p>${testBanner(test)}
<section class="hero tjhero" style="${tVars(T)}"><div><p class="eyebrow">${teacher ? '토정비결 AI 선생님' : `${TJ_YEAR}년 ${yi.ko}년(${yi.ganzhi}年) ${yi.tti.ko}띠 해`}</p>
<h1>${teacher ? `토정대사 · ${TJ_YEAR} 토정비결` : `${TJ_YEAR} 토정비결 무료 보기`}</h1>
<p class="lead">${teacher ? '삿갓 쓴 노선비 토정대사가 당신의 괘를 뽑아 한 해의 흐름을 열두 달로 풀어 드립니다. 괘 이름과 총운 앞부분은 무료입니다.' : `생년월일만 넣으면 ${TJ_YEAR}년 내 토정비결 괘와 총운 앞부분을 바로 볼 수 있어요. 로그인도 결제도 필요 없어요.`}</p></div>
${teacherMedia(T, { video, src: T.self.hero, alt: '토정대사: 삿갓을 쓰고 붓과 책을 든 토정비결 AI 선생님', w: 1536, h: 1024, hi: true })}</section>
${teacherSay(T, T.line)}
<section class="panel" id="start"><h2>내 ${TJ_YEAR} 토정비결 보기</h2><p>이름과 생년월일을 넣으면 괘 이름과 한 줄 요약, 총운 앞부분을 보여 드려요. 입력한 생년월일은 결제 전에는 저장하지 않아요.</p>${tjForm({ testKey })}</section>
<section><h2>무료로 보는 것과 유료로 더 보는 것</h2><ol class="steps"><li><b>무료</b><br><small>내 괘 번호와 이름, 한 줄 요약, 괘의 구성(상괘·중괘·하괘), 총운 앞부분</small></li>
<li><b>${TJ_YEAR} 토정비결 전체</b><br><small>총운 전체, 음력 열두 달 월별 풀이, 좋은 일과 조심할 일, 토정대사의 편지. 웹에서 다시 보기와 PDF 저장</small></li>
<li><b>토정대사에게 더 물어보기</b><br><small>구매한 뒤 풀이 화면에서 질문 ${askQuota(T.id)}개까지. AI가 내 괘 풀이를 바탕으로 답해요.</small></li></ol></section>
<section><h2>토정비결 괘는 이렇게 뽑아요</h2><p>토정비결은 음력 생년월일과 보는 해의 간지로 세 숫자를 구해 144괘 가운데 하나를 뽑습니다. ${TJ_YEAR}년은 ${yi.ko}년이라 태세수는 ${yi.taese}입니다.</p>
<ul class="tjparts"><li><b>상괘 1~8</b>(${TJ_YEAR}년 세는 나이 + 태세수) ÷ 8의 나머지. ${UPPER.map(u => u.name.split('(')[0]).join('·')} 여덟 괘 가운데 하나</li><li><b>중괘 1~6</b>(${TJ_YEAR}년 음력 생월의 날수 29 또는 30 + 그 달의 월건수) ÷ 6의 나머지</li><li><b>하괘 1~3</b>(음력 생일 + ${TJ_YEAR}년 그 날의 일진수) ÷ 3의 나머지</li></ul>
<p class="note">나머지가 0이면 각각 8, 6, 3으로 봅니다. 윤달 생일은 같은 번호의 평달로 계산합니다.</p></section>
<section><h2>144괘 찾아보기</h2><p>풀이가 올라온 괘부터 볼 수 있어요. 지금 ${w.size}괘가 준비됐고 나머지는 차례로 채우고 있어요.</p>${gwaeGrid(CODES.filter(c => w.has(c)), w)}</section>
${more()}${tjFamily()}
<section><h2>자주 묻는 질문</h2>${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="panel"><h2>결제 전에 확인해 주세요</h2>${refundNotice()}${sellerInfo()}<p class="note">${NOTE}</p></section>
${otherTeachers(T.up, '사주로 더 깊이 보고 싶다면')}`;
  return pageOf({ title, description, path, origin, palette: T.self.palette, body, ogImage: OG(origin), robots: test ? 'noindex, nofollow' : undefined, keywords: [`${TJ_YEAR} 토정비결`, '토정비결 무료', `${yi.ko}년 토정비결`, '토정비결 보는 법', '144괘'] });
}

/** 포스터형 /tojeong 에 붙이는 것: 검색용 제목·설명, 그리고 화면 아래 내부 링크(144괘·년도별·띠별) */
export function tojeongPosterExtra() {
  const yi = yearInfo(TJ_YEAR), w = W();
  return { title: `${TJ_YEAR} 토정비결 무료 보기: ${yi.ko}년 내 괘와 총운 | ${BRAND}`,
    description: `생년월일만 넣으면 ${TJ_YEAR}년 ${yi.ko}년 토정비결 괘와 총운 앞부분을 로그인하면 무료로 볼 수 있어요. 음력 기준으로 144괘 가운데 내 괘를 뽑아 드립니다.`,
    keywords: [`${TJ_YEAR} 토정비결`, '토정비결 무료', `${yi.ko}년 토정비결`, '토정비결 보는 법', '144괘'],
    html: `${CSS}<div class="pz-links"><section><h2>144괘 찾아보기</h2>${gwaeGrid(CODES.filter(c => w.has(c)), w)}</section>${more()}${tjFamily()}</div>` };
}

/* ---------- /tojeong/<년도> ---------- */
export function renderTojeongYear({ origin = SITE, year, test = false, testKey = '' }) {
  const yi = yearInfo(year), rows = [];
  for (let b = year - 18; b >= year - 78; b--) { const u = upperOf(b, year), up = UPPER[u.upper - 1], t = yearInfo(b); rows.push(`<tr><td>${b}년 (${t.ko}년)</td><td>${t.tti.ko}띠</td><td>${u.age}세</td><td>${u.upper} · ${esc(up.name)} ${esc(up.image)}</td></tr>`); }
  const body = `${CSS}<p class="crumb"><a href="/">홈</a> › <a href="/tojeong">토정비결</a> › ${year}년</p>${testBanner(test)}
<section class="hero" style="${tVars(T)}"><p class="eyebrow">${yi.ganzhi}年 · ${yi.tti.ko}띠 해</p><h1>${year}년 ${yi.ko}년 토정비결</h1>
<p class="lead">${year}년은 ${yi.ko}년, ${yi.tti.ko}띠 해입니다. 생년월일을 넣으면 ${year}년 내 토정비결 괘와 총운 앞부분을 무료로 볼 수 있어요.${year === TJ_YEAR ? ' 열두 달 풀이까지 담은 전체 풀이도 준비돼 있어요.' : ''}</p></section>
<section class="panel" id="start"><h2>내 ${year}년 괘 보기</h2>${tjForm({ year, testKey, cta: `${year} 토정비결 무료로 보기` })}</section>
<section><h2>${year}년의 간지와 수</h2><p>토정비결은 보는 해의 간지에서 수를 뽑습니다. ${year}년 ${yi.ko}년의 태세수는 <b>${yi.taese}</b>이고, 음력 달마다의 월건은 아래와 같아요.</p>
<div class="tjwrap"><table class="tjt"><tr><th>음력 달</th>${yi.months.map(m => `<th>${m.no}월</th>`).join('')}</tr><tr><td>월건</td>${yi.months.map(m => `<td>${m.ganzhi} ${m.ko}</td>`).join('')}</tr><tr><td>월건수</td>${yi.months.map(m => `<td>${m.wolgeon}</td>`).join('')}</tr></table></div></section>
<section><h2>태어난 해로 보는 ${year}년 상괘</h2><p>상괘는 음력으로 태어난 해와 보는 해만으로 정해집니다. 중괘와 하괘는 생월과 생일에 따라 갈려요. 음력 설 전에 태어났다면 앞의 해로 봅니다.</p>
<div class="tjwrap" style="max-height:420px"><table class="tjt"><tr><th>태어난 해(음력)</th><th>띠</th><th>${year}년 세는 나이</th><th>상괘</th></tr>${rows.join('')}</table></div></section>
<section><h2>년도별 토정비결</h2>${yearNav(year)}</section><section><h2>${TJ_YEAR}년 띠별 토정비결</h2>${ttiNav()}</section>
${tjFamily()}<p class="note">${NOTE}</p>`;
  return pageOf({ title: `${year}년 토정비결: ${yi.ko}년 내 괘 무료로 보기 | ${BRAND}`, description: `${year}년 ${yi.ko}년 토정비결을 무료로 보세요. 생년월일을 넣으면 내 괘 이름과 총운 앞부분을 바로 볼 수 있고, 태어난 해별 상괘 표와 ${year}년 월건표, 띠별 토정비결도 함께 확인할 수 있어요.`, path: `/tojeong/${year}`, origin, palette: T.self.palette, body, ogImage: OG(origin), robots: test ? 'noindex, nofollow' : undefined });
}

/* ---------- /tojeong/2027/<띠> : 띠별 안내 (고유 글 content/tojeong/tti/<띠>.md 가 있으면 함께 보여 줌) ---------- */
export function renderTojeongTti({ origin = SITE, tti, test = false, testKey = '' }) {
  const year = TJ_YEAR, yi = yearInfo(year), w = W(), md = ttiMd(tti);
  const list = yearsOfTti(tti).filter(b => b <= year - 7).map(b => ({ b, ...upperOf(b, year) })).reverse();
  const body = `${CSS}<p class="crumb"><a href="/">홈</a> › <a href="/tojeong">토정비결</a> › <a href="/tojeong/${year}">${year}년</a> › ${tti.ko}띠</p>${testBanner(test)}
<section class="hero" style="${tVars(T)}"><p class="eyebrow">${year}년 ${yi.ko}년 · ${tti.ko}띠(${tti.zhi}年生)</p><h1>${year}년 ${tti.ko}띠 토정비결</h1>
<p class="lead">${tti.ko}띠라도 태어난 해와 달, 날에 따라 괘가 달라집니다. 같은 해에 태어난 ${tti.ko}띠는 ${year}년 상괘가 같고, 생월과 생일에 따라 18가지 괘로 나뉘어요. 생년월일을 넣으면 내 괘를 바로 뽑아 드려요.</p></section>
<section class="panel" id="start"><h2>${tti.ko}띠 내 괘 보기</h2>${tjForm({ year, testKey })}</section>
${md ? `<section class="md">${renderMd(md)}</section>` : ''}
<section><h2>${tti.ko}띠 태어난 해별 ${year}년 상괘</h2><p>띠는 음력 설을 기준으로 봅니다. 양력 1~2월에 태어났다면 음력으로는 앞의 해(앞 띠)일 수 있으니 생년월일을 넣어 확인해 보세요.</p>
<div class="tjwrap"><table class="tjt"><tr><th>태어난 해(음력)</th><th>${year}년 세는 나이</th><th>상괘</th><th>상괘의 기운</th></tr>${list.map(r => { const up = UPPER[r.upper - 1]; return `<tr><td>${r.b}년 (${yearInfo(r.b).ko}년)</td><td>${r.age}세</td><td>${r.upper} · ${esc(up.name)} ${esc(up.image)}</td><td>${esc(up.memo.split('. ').slice(1).join('. '))}</td></tr>`; }).join('')}</table></div></section>
${list.slice(0, 6).map(r => `<section><h2>${r.b}년생 ${tti.ko}띠가 받을 수 있는 괘 (상괘 ${r.upper})</h2>${gwaeGrid(codesOfUpper(r.upper), w)}</section>`).join('')}
<section><h2>다른 띠 보기</h2>${ttiNav(tti.slug)}</section><section><h2>년도별 토정비결</h2>${yearNav()}</section>
${tjFamily()}<p class="note">${NOTE}</p>`;
  return pageOf({ title: `${year}년 ${tti.ko}띠 토정비결: 태어난 해별 괘 무료 보기 | ${BRAND}`, description: `${year}년 ${yi.ko}년 ${tti.ko}띠 토정비결. ${list.slice(0, 5).map(r => r.b).join('·')}년생 ${tti.ko}띠의 상괘와 받을 수 있는 괘를 확인하고, 생년월일로 내 괘를 무료로 뽑아 보세요.`, path: `/tojeong/${year}/${tti.slug}`, origin, palette: T.self.palette, body, ogImage: OG(origin), robots: test ? 'noindex, nofollow' : undefined });
}

/* ---------- /tojeong/gwae/<코드> : 144괘 상세 (글이 있는 괘만 색인) ---------- */
export function renderTojeongGwae({ origin = SITE, code, test = false, testKey = '' }) {
  const g = gwaeOf(code), d = g.parts, year = TJ_YEAR, ages = [], i = CODES.indexOf(code), w = W();
  for (let b = year - 18; b >= year - 78 && ages.length < 8; b--) if (upperOf(b, year).upper === d.upper.n) ages.push(b);
  const near = [CODES[i - 1], CODES[i + 1]].filter(Boolean);
  const body = `${CSS}<p class="crumb"><a href="/">홈</a> › <a href="/tojeong">토정비결</a> › 144괘 › ${code}</p>${testBanner(test)}
<section class="hero" style="${tVars(T)}"><p class="eyebrow">토정비결 144괘 · ${code}괘</p><h1>토정비결 ${code}괘: ${esc(g.name)}</h1><p class="lead">${esc(g.summary)}</p></section>
<div class="tjbox" style="${tVars(T)}"><h2 style="margin:0 0 6px;font-size:18px">${code}괘의 구성</h2>${partsList(d)}${g.keywords.length ? `<p class="note" style="margin:10px 0 0">열쇳말: ${g.keywords.map(esc).join(' · ')}</p>` : ''}</div>
<section class="chap paper" style="${tVars(T)}"><h2><i>총운</i>${g.fallback ? '풀이 준비 중' : '앞부분'}</h2>${teacherSay(T, g.fallback ? '이 괘의 풀이는 지금 붓을 들어 쓰고 있습니다. 조금만 기다려 주세요.' : '이 괘를 받은 분께 제가 먼저 일러 드리는 말입니다.')}<div class="sec">${paras(g.fallback ? g.total : headOf(g.total))}</div>
${g.fallback ? '' : '<p class="lock">총운의 나머지와 열두 달 풀이는 내 괘가 이 괘일 때 2027 토정비결에서 볼 수 있어요.</p>'}</section>
<section><h2>${year}년에 ${code}괘가 나올 수 있는 사람</h2><p>상괘가 ${d.upper.n}(${esc(d.upper.name)})인 사람, 곧 음력으로 ${ages.join('·')}년에 태어난 사람 가운데 생월과 생일이 맞으면 ${year}년에 이 괘를 받습니다. 내 괘가 무엇인지는 생년월일을 넣으면 바로 알 수 있어요.</p></section>
<section class="panel" id="start"><h2>내 ${year}년 괘 확인하기</h2>${tjForm({ testKey })}</section>
<section><h2>같은 상괘(${d.upper.n} · ${esc(d.upper.name)})의 괘</h2>${gwaeGrid(codesOfUpper(d.upper.n), w)}${near.length ? `<p class="note">이웃한 괘: ${near.map(c => (w.has(c) ? `<a href="/tojeong/gwae/${c}">${c}괘</a>` : `${c}괘`)).join(' · ')}</p>` : ''}</section>
${more()}${tjFamily()}<p class="note">${NOTE}</p>`;
  return pageOf({ title: `토정비결 ${code}괘 ${g.name}: 풀이와 뜻 | ${BRAND}`, description: `토정비결 ${code}괘 「${g.name}」. ${g.summary} 상괘 ${d.upper.name}, 중괘 ${d.middle.name}, 하괘 ${d.lower.name}의 구성과 총운 앞부분을 볼 수 있어요.`.slice(0, 160), path: `/tojeong/gwae/${code}`, origin, palette: T.self.palette, body, ogImage: OG(origin),
    robots: test || g.fallback ? 'noindex, follow' : undefined });
}

/* ---------- 주소 → 화면 ---------- */
/** 반환: { body, index } | { redirect } | { notFound } | null(토정비결 주소가 아님) */
export function tojeongPage(p, { origin, test = false, testKey = '', video = false }) {
  if (p !== '/tojeong' && !p.startsWith('/tojeong/')) return null;
  const o = { origin, test, testKey }, clean = p.replace(/\/+$/, '');
  if (clean !== p) return { redirect: clean || '/tojeong' };
  if (p === '/tojeong') return { body: renderTojeongLanding({ ...o, video }), index: true };
  let m = p.match(/^\/tojeong\/(\d{4})$/);
  if (m) return TJ_YEARS.includes(+m[1]) ? { body: renderTojeongYear({ ...o, year: +m[1] }), index: true } : { notFound: true };
  m = p.match(/^\/tojeong\/(\d{4})\/([a-z]{2,10})$/);
  if (m) { const tti = TTI.find(t => t.slug === m[2]); return +m[1] === TJ_YEAR && tti ? { body: renderTojeongTti({ ...o, tti }), index: true } : { notFound: true }; }
  m = p.match(/^\/tojeong\/gwae\/(\d{3})$/);
  if (m) return isCode(m[1]) ? { body: renderTojeongGwae({ ...o, code: m[1] }), index: W().has(m[1]) } : { notFound: true };
  return { notFound: true };
}
/** 사이트맵에 넣을 주소 (괘 상세는 글이 있는 것만) */
export const tojeongPaths = () => ['/tojeong', ...TJ_YEARS.map(y => `/tojeong/${y}`), ...TTI.map(t => `/tojeong/${TJ_YEAR}/${t.slug}`), ...writtenCodes().map(c => `/tojeong/gwae/${c}`)];
