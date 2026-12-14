/* 오늘의 운세: 띠별 공개 화면(/today, /today/<띠>), 내 오늘의 운세 아래 질문권(3회 2,900원) 구매 칸, 질문 화면, 질문 답변(Claude).
   - 띠별 풀이는 src/ddi.js 가 날마다 계산한다(AI 비용 없음).
   - 질문권은 주문(report_orders, planId 'tqa') 한 건에 질문 3회. 다 쓰면 같은 질문 줄기(thread)에 주문을 하나 더 만들어 3회씩 늘린다.
     줄기의 문답은 첫 주문 id 로 report_qa 에 쌓여서 앞 대화를 이어서 답한다. */
import { BRAND } from '../brand.js';
import { esc, DISCLAIMER } from './layout.js';
import { pageOf, askSection, qaItemHtml, sellerInfo, PAY_NOTE, AGREE_ITEMS } from './report-view.js';
import { ddiFortune, DDI, kstDate, yearLines } from '../ddi.js';
import { TODAY, TQA, stemOf, teacherName, won } from './teachers.js';
import { TODAY_CSS } from './today-css.js';
import { featuresOf } from '../report/index.js';
import { readBirth } from '../ilju/calc.js';
import { readFortune } from '../reading.js';
import { famLink } from '../family.js';   // 핀다 운세 패밀리 연결(2026-12-07)
const taroLink = place => `<p class="xlink">🃏 오늘 마음에 걸리는 고민이 하나 있다면, 그 고민을 떠올리며 카드 한 장만 뽑아 보세요. ${famLink('taro', 'https://taro.pinda.kr/', '타로핀다에서 오늘 고민 카드 뽑기 →', place)}</p>`;
import { calculateSajuReading, compareDayPillars } from '../charts.js';
import { dayPillar } from '../engine/pillars.js';
import { cleanQuestion, askStore, askQuota, chartText, ruleLines, buildMessages, callWithFallback, tidyAnswer } from './report-ask.js';

export const TODAY_ASK_CONTEXT = 6;   // 앞선 문답을 이만큼까지 이어서 보낸다(풀이 화면의 질문은 3개)
const star = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const AREAS = [['💰 돈', 'money'], ['💞 사람', 'love'], ['💼 일', 'work']];
const ctaLinks = () => `<div class="ddi-cta"><a class="btn" href="/t/today">내 사주로 오늘의 운세 보기 (무료)</a><a class="btn ghost" href="/t">사주 풀이 보러 가기</a></div>`;
const yearsText = d => d.years.slice(-6).map(y => String(y).slice(2)).join(' · ');   // 띠 카드에는 최근 여섯 해만(전체는 상세 화면)
// 12띠 전체 이미지(public/js/pinda-share.js 가 canvas 로 그린다): 공유하기(이미지 파일, 안 되면 링크) · 이미지 저장
const ddiImg = (day, items, md, best, origin) => `<section class="panel ddi-img" data-ddi-img data-ddi="${esc(JSON.stringify({ title: `${md} ${day.week}요일`, day: `${day.ko}일(${day.pillar})`, best: best.map(x => x.name),
  items: items.map(x => ({ e: x.emoji, n: x.name, s: x.score, l: x.label, h: x.head, t: x.tip })), share: `${md} ${day.week}요일 띠별 오늘의 운세`, url: `${origin || 'https://saju.pinda.kr'}/today`, file: `saju-pinda-ddi-${day.y}${String(day.m).padStart(2, '0')}${String(day.d).padStart(2, '0')}.png` }))}"><h2>12띠 운세를 한 장으로</h2>
<p>링크로 보내면 받는 사람이 오늘 날짜의 운세를 바로 열어요. 이미지는 한 장(12띠) 또는 두 띠씩 6장으로 받을 수 있어요.</p>
<div class="ddi-cta"><button class="btn" type="button" data-ddi-act="link">🔗 링크로 공유하기</button><button class="btn ghost" type="button" data-ddi-act="save">📥 이미지 저장(한 장)</button><button class="btn ghost" type="button" data-ddi-act="split">🗂 6장으로 나눠 받기</button></div><p class="shr-s" role="status" aria-live="polite"></p></section>`;
const ymd = day => `${day.y}${String(day.m).padStart(2, '0')}${String(day.d).padStart(2, '0')}`;
/** 오늘의 운세 공유 썸네일(1200×630) 노드 트리: 날짜와 제목. id 가 있으면 그 띠(별점·한 줄), 없으면 12띠 전체(기운 좋은 띠). 렌더는 routes.js(renderPng) */
export function todayOgTree(now, id = '') {
  const { day, items } = ddiFortune(now), x = id ? items.find(d => d.id === id) : null;
  if (id && !x) return null;
  const h = (style, ...c) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: c.flat().filter(v => v !== null && v !== undefined && v !== false) } });
  const max = Math.max(...items.map(d => d.score)), best = items.filter(d => d.score === max).slice(0, 3).map(d => d.name).join('·');
  return h({ width: 1200, height: 630, flexDirection: 'column', justifyContent: 'space-between', padding: '56px 72px', fontFamily: 'Noto Sans KR', color: '#eef3ff', backgroundImage: 'linear-gradient(160deg, #1b2d63 0%, #0e1a40 60%, #0a132e 100%)' },
    h({ alignItems: 'center', fontSize: 32, fontWeight: 700, color: '#e3c57c' }, h({ width: 26, height: 26, borderRadius: 13, background: '#b8402d', marginRight: 12 }), '사주핀다AI · 띠별 오늘의 운세'),
    h({ flexDirection: 'column' },
      h({ fontSize: 50, fontWeight: 700, color: '#f6e7bd' }, `${day.m}월 ${day.d}일 ${day.week}요일`),
      h({ fontSize: x ? 96 : 104, fontWeight: 700, letterSpacing: -3, marginTop: 6 }, x ? `${x.name} 오늘의 운세` : '12띠 오늘의 운세'),
      h({ fontSize: 36, color: '#b9c7e4', marginTop: 14 }, x ? `${'★'.repeat(x.score)}${'☆'.repeat(5 - x.score)} ${x.label} · ${x.head}` : `오늘 일진 ${day.ko}일(${day.pillar}) · 기운 좋은 띠 ${best}`)),
    h({ fontSize: 30, fontWeight: 700, color: '#e3c57c' }, x ? `saju.pinda.kr/today/${x.id}` : 'saju.pinda.kr/today'));
}
const rank = (items, hi) => [...items].sort((a, b) => (hi ? b.score - a.score : a.score - b.score) || a.i - b.i);

/* ---------- /today : 12띠 한눈에 ---------- */
export function renderDdiPage({ origin, now = new Date() }) {
  const { day, items } = ddiFortune(now), md = `${day.m}월 ${day.d}일`;
  const max = Math.max(...items.map(x => x.score)), min = Math.min(...items.map(x => x.score));
  const best = rank(items, true).filter(x => x.score === max).slice(0, 3), care = min <= 2 ? rank(items, false).filter(x => x.score === min).slice(0, 3) : [];
  const names = l => l.map(x => `<b>${esc(x.name)}</b>`).join(', ');
  const body = `<p class="crumb"><a href="/">홈</a> › 띠별 오늘의 운세</p>
<section class="hero"><p class="eyebrow">무료 · 매일 0시에 바뀌어요</p><h1>${md} ${day.week}요일 띠별 오늘의 운세</h1>
<p class="lead">오늘 일진은 <b>${esc(day.ko)}일(${esc(day.pillar)})</b>이에요. 오늘의 일진과 내 띠가 어떻게 만나는지(합·충 등)로 돈, 사람, 일의 흐름을 읽었어요.</p></section>
<section class="panel ddi-top"><p>오늘 기운이 가장 좋은 띠는 ${names(best)}.</p><p>${care.length ? `조심할 띠는 ${names(care)}. 서두르지 말고 한 번 더 확인하세요.` : '오늘은 크게 조심할 띠가 없어요. 대신 모든 띠가 평소 리듬을 지키는 쪽이 좋아요.'}</p></section>
<div class="ddi-g">${items.map(x => `<a class="ddi-c" href="/today/${x.id}"><span class="em" aria-hidden="true">${x.emoji}</span><b>${esc(x.name)}</b><span class="st" aria-label="${x.score}점">${star(x.score)} <span class="lb">${x.label}</span></span><p>${esc(x.head)}</p><small>${yearsText(x)}년생</small></a>`).join('')}</div>
${ddiImg(day, items, md, best, origin)}
${taroLink('today')}
<section class="panel"><h2>내 사주로 오늘의 운세를 보고 싶다면</h2><p>띠는 태어난 해만 보지만, 사주는 태어난 해·달·날·시를 모두 봐요. 같은 띠여도 오늘의 운세는 사람마다 달라요. 로그인하고 생년월일을 넣으면 내 사주에 맞춘 오늘의 운세를 무료로 열어 드려요.</p>${ctaLinks()}</section>
<section class="panel"><h2>띠별 운세, 이렇게 읽었어요</h2><p>오늘의 일진(일간·일지)을 만세력으로 계산하고, 일지가 12띠의 지지와 합·충·형·해·파 중 무엇으로 만나는지, 오늘의 오행이 띠의 오행과 생극 관계인지를 봤어요. 각 풀이 아래에 그 근거를 적어 두었어요. 띠는 입춘(2월 4일 무렵)을 기준으로 바뀌어서, 1월~2월 초에 태어났다면 앞선 해의 띠일 수 있어요.</p><p class="hint" style="margin-top:8px">${DISCLAIMER}</p></section>`;
  return pageOf({ origin, path: '/today', active: '/today', inlineHeadExtra: TODAY_CSS, ogImage: `${origin || 'https://saju.pinda.kr'}/og/today/${ymd(day)}.png`,
    title: `${md} 띠별 오늘의 운세 (${day.week}요일) | ${BRAND}`,
    description: `${md} 쥐띠부터 돼지띠까지 12띠 오늘의 운세. 오늘 일진 ${day.ko}일과 내 띠가 만나는 합·충으로 돈·사람·일의 흐름을 무료로 확인하세요.`,
    keywords: ['오늘의 운세', '띠별 운세', '오늘의 띠별 운세', `${md} 운세`, ...DDI.map(d => `${d.name} 오늘의 운세`)], body });
}

/* ---------- /today/<띠> ---------- */
export function renderDdiDetail({ origin, id, now = new Date() }) {
  const { day, items } = ddiFortune(now), x = items.find(d => d.id === id);
  if (!x) return null;
  const md = `${day.m}월 ${day.d}일`, prev = items[(x.i + 11) % 12], next = items[(x.i + 1) % 12];
  const body = `<p class="crumb"><a href="/">홈</a> › <a href="/today">띠별 오늘의 운세</a> › ${esc(x.name)}</p>
<section class="hero ddi-d"><p class="eyebrow">${md} ${day.week}요일 · 오늘 일진 ${esc(day.ko)}일(${esc(day.pillar)})</p><div class="em" aria-hidden="true">${x.emoji}</div><h1>${esc(x.name)} 오늘의 운세</h1>
<p class="st" aria-label="${x.score}점">${star(x.score)} <span class="lb">${x.label}</span></p><p class="lead">${esc(x.head)}</p></section>
<div class="ddi-area">${AREAS.map(([t, k]) => `<div><b>${t}</b><p>${esc(x[k])}</p></div>`).join('')}<div><b>✨ 오늘의 한마디</b><p>${esc(x.tip)}</p></div></div>
<p class="basis"><b>근거</b> ${esc(x.evidence)}</p>
<section class="panel"><h2>${esc(x.name)} 년생별 오늘의 운세</h2><ul class="ddi-yl">${yearLines(x, day).map(r => `<li><b>${r.y}년생</b> <small>${esc(r.ko)}(${r.ganji}) · 만 ${r.age}세</small><p>${esc(r.text)}</p></li>`).join('')}</ul><p class="hint" style="margin-top:8px">같은 띠여도 태어난 해의 천간이 달라 오늘 일진과 만나는 결이 달라요. 입춘(2월 4일 무렵) 전에 태어났다면 앞선 해의 띠로 봐요.</p></section>
<section class="panel ddi-img" data-ddi-img data-ddi="${esc(JSON.stringify({ share: `${md} ${x.name} 오늘의 운세`, url: `${origin || 'https://saju.pinda.kr'}/today/${x.id}` }))}"><h2>${esc(x.name)} 운세 공유하기</h2><div class="ddi-cta"><button class="btn" type="button" data-ddi-act="link">🔗 링크로 공유하기</button></div><p class="shr-s" role="status" aria-live="polite"></p></section>
<section class="panel"><h2>내 사주로 보면 어떨까요?</h2><p>같은 ${esc(x.name)}여도 태어난 달·날·시에 따라 오늘의 운세는 달라져요. 생년월일을 넣으면 내 사주에 맞춘 오늘의 운세를 무료로 보여 드려요.</p>${ctaLinks()}</section>
${taroLink('today-ddi')}
<nav class="ddi-nav" aria-label="다른 띠"><a href="/today/${prev.id}">← ${esc(prev.name)}</a><a href="/today">12띠 전체</a><a href="/today/${next.id}">${esc(next.name)} →</a></nav>
<p class="hint">${DISCLAIMER}</p>`;
  return pageOf({ origin, path: `/today/${x.id}`, active: '/today', inlineHeadExtra: TODAY_CSS, ogImage: `${origin || 'https://saju.pinda.kr'}/og/today/${ymd(day)}-${x.id}.png`,
    title: `${x.name} 오늘의 운세 ${md} (${day.week}요일) | ${BRAND}`,
    description: `${md} ${x.name} 오늘의 운세 ${x.label}. ${x.head} 돈·사람·일 흐름과 근거를 무료로 확인하세요.`,
    keywords: [`${x.name} 오늘의 운세`, `${x.name} 운세`, `${md} ${x.name} 운세`, '띠별 오늘의 운세'], body });
}

/* ---------- 질문권 구매 칸 ---------- */
// thread/tk 가 있으면 이미 가진 질문 줄기에 3회를 더하는 주문, 없으면 지금 연 오늘의 운세 사람으로 처음 사는 주문
export function tqaForm({ mode = 'js', test = false, testKey = '', thread = '', tk = '', label }) {
  return `<form class="birth" data-tqa-order data-mode="${mode}" data-thread="${esc(thread)}" data-tk="${esc(tk)}" data-test="${esc(test ? testKey : '')}" novalidate>
<div class="sum"><b>${esc(TQA.name)}</b><span>${thread ? '지금 대화에 이어서 · 앞 질문을 기억해요' : '내 사주를 바탕으로 답해요'}</span><strong>${won(TQA.price)}</strong></div>
<label class="chk agree"><input type="checkbox" name="agreeDigital"> <span>[필수] 질문권은 결제 후 바로 쓰는 디지털 콘텐츠이며, <b>질문을 보내 답을 받은 뒤에는 청약철회(환불)가 제한</b>된다는 점을 확인했습니다. 질문을 보내기 전에는 전액 환불되고, 답이 오지 않은 질문은 횟수에서 빠지지 않습니다.</span></label>
<label class="chk agree"><input type="checkbox" name="agreeTerms"> <span>[필수] <a href="/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의합니다. ${AGREE_ITEMS}</span></label>
<button class="btn" type="submit">${test ? '🧪 테스트 주문 (결제 없이 열기)' : esc(label || `질문 ${TQA.ask}회 받기 · ${won(TQA.price)}`)}</button><p class="err" role="alert" hidden></p>${mode === 'js' ? `<p class="hint">${PAY_NOTE}</p>` : ''}</form>`;
}

/** 내 오늘의 운세 결과 아래: 질문권 처음 구매 안내. 질문에 답할 AI 가 꺼져 있거나 판매가 닫혀 있으면 아무것도 보이지 않는다 */
export function tqaCta({ canBuy, askOn, mode, test, testKey }) {
  if (!canBuy || !askOn) return '';
  return `<section class="panel tqa" id="tqa"><h2>더 궁금한 게 있나요?</h2><p class="big">질문 ${TQA.ask}회 · ${won(TQA.price)}</p>
<ul><li>내 사주 계산값과 오늘의 운세를 바탕으로 ${esc(teacherName(TODAY))}(AI)가 답해요</li><li>이어서 물어도 앞 대화를 기억해요</li><li>${TQA.ask}회를 다 쓰면 ${TQA.ask}회씩 더 받을 수 있어요</li></ul>
<button class="btn" type="button" data-buy-open aria-expanded="false" aria-controls="tqa-box">질문하기</button><div id="tqa-box" data-buy-box hidden style="margin-top:14px">${tqaForm({ mode, test, testKey })}</div>
<p class="hint" style="margin-top:10px">사주 전체를 깊이 보고 싶다면 <a href="/t">사주 풀이 보러 가기</a></p></section>`;
}

/* ---------- 질문 화면 (/report/<질문권 주문>) ---------- */
export function renderTodayAskPage({ origin, id, k, ask, more, name = '', purchase = null }) {
  const tn = teacherName(TODAY);
  // 오늘의 운세 질문권도 실제 결제 상품이다: 서버가 결제를 확인한 주문이면 GA4 purchase 값을 함께 내려보낸다(화면 스크립트가 한 번만 보낸다)
  const ga = purchase ? `<i hidden data-ga-purchase="${esc(JSON.stringify(purchase))}" data-id="${id}" data-k="${esc(k)}"></i>` : '';
  const body = `${ga}<p class="crumb"><a href="/">홈</a> › <a href="/today">오늘의 운세</a> › 질문</p>
<section class="hero"><p class="eyebrow">내 사주 질문</p><h1>${esc(tn)}에게 더 물어보기</h1>
<p class="lead">${name ? esc(name) + '님의 ' : ''}사주 계산값과 오늘의 운세, 앞서 나눈 대화를 바탕으로 답해요. 돈·사람·일·시기, 무엇이든 구체적으로 물어보세요.</p></section>
${askSection(TODAY, { ...ask, id, k, no: 1, unit: '이 질문권으로', chips: ['오늘 중요한 약속이 있는데 괜찮을까요?', '이번 달 돈 흐름은 어떤가요?', '요즘 사람 관계가 힘든데 이유가 뭘까요?', '지금 일을 계속해도 될까요?'], lead: `궁금한 점을 물어보세요. ${tn}(AI)의 답은 내 사주 계산값과 지금까지의 대화를 바탕으로 해요.`, done: `질문 ${ask.quota}개를 모두 사용했어요. 위 문답은 그대로 다시 볼 수 있고, 아래에서 ${TQA.ask}회를 더 받을 수 있어요.` })}
<section class="panel tqa-more"><h2>질문이 더 필요하세요?</h2><p>${TQA.ask}회씩 더 받을 수 있어요. 지금까지의 대화를 이어서 답해요.</p>${more}</section>
<section class="panel"><h2>사주 전체를 깊이 보고 싶다면</h2><p>일생의 큰 흐름, 2027년, 연애·재물·직업까지 선생님별 사주 풀이로 차근차근 볼 수 있어요.</p><div class="ddi-cta"><a class="btn" href="/t">사주 풀이 보러 가기</a><a class="btn ghost" href="/t/today">오늘의 운세 다시 보기</a></div></section>
<section class="panel"><div class="refund"><b>환불 안내</b><ul><li>질문을 보내기 전에는 전액 환불됩니다.</li><li><b>질문을 보내 답을 받은 뒤에는 전자상거래법 제17조 제2항에 따라 청약철회가 제한</b>됩니다. 같은 법 제17조 제3항에 해당하는 경우는 예외입니다.</li><li>답이 오지 않은 질문은 횟수에서 빠지지 않습니다.</li></ul></div>${sellerInfo()}</section>`;
  return pageOf({ origin, path: `/report/${id}`, active: '/today', inlineHeadExtra: TODAY_CSS, robots: 'noindex, nofollow',
    title: `${tn}에게 더 물어보기 | ${BRAND}`, description: '내 사주 계산값을 바탕으로 궁금한 점을 물어보세요.', body });
}

/* ---------- 질문 답변: Claude 에게 넘기는 안내문 ---------- */
const stripMd = s => String(s || '').replace(/\*\*/g, '').replace(/\n{2,}/g, '\n').trim();
const EXPERT = [
  '[전문가 답변 원칙] (명리 상담가처럼 답한다)',
  '1. 질문이 어느 영역인지 먼저 가린다: 돈·재물=재성, 직장·평판=관성, 표현·재능·자녀=식상, 공부·문서·귀인=인성, 동료·경쟁·나 자신=비겁. 그 영역의 십신이 원국에 있는지(강약), 지금 운에서 어떻게 들어오는지를 근거로 삼는다.',
  '2. 답의 순서: 원국의 구조(일간의 강약·용신·격국) → 지금의 운(대운·올해 세운·이번 달 월운·오늘 일진)이 용신을 돕는지 해치는지 → 구체적인 시기(달 단위)와 행동. 용신·희신이 들어오는 때는 도움, 기신이 들어오는 때는 부담이라고 분명하게 구분해 말한다. 좋으면 좋다, 나쁘면 나쁘다고 말하되 겁주지 않고 피해 갈 방법을 함께 준다.',
  '3. 앞선 문답이 있으면 이어서 답한다. 앞에서 한 말을 되풀이하지 않고, 앞 답과 어긋나지 않게 하며, "그럼", "그때", "그 사람" 같은 말은 앞 문답을 기준으로 알아듣는다. 새 질문이 앞 질문과 이어지면 "아까 말한 ~"처럼 연결해서 시작한다.',
  '4. 명리 용어는 쓰되 처음 나올 때 한 구절로 풀어 준다(예: 편관은 압박과 책임이 들어오는 자리). 한자 간지는 처음 말할 때만 괄호로 덧붙인다.',
  '5. 오늘 운세와 관련된 질문은 위 "오늘" 칸의 일진 관계를 근거로 삼는다. 내일·다음 주처럼 계산값에 없는 날의 일진은 지어내지 않고, 월운 표와 대운·세운 범위 안에서만 시기를 말한다. 범위를 넘는 시기를 물으면 그렇게 알린다.',
];
export function buildTodaySystem({ person, now = new Date() }) {
  const f = featuresOf(person, { now }), r = readBirth(person), sr = calculateSajuReading(person, now);
  if (!f || !r || r.error || !sr) return null;
  const k = kstDate(now), dp = dayPillar(k.y, k.m, k.d), rel = compareDayPillars(sr.dayPillar, dp);
  const fortune = readFortune({ profile: { date: person.date, calendar: person.calendar, time: person.time }, question: '오늘의 운세를 봐줘', now });
  const st = stemOf(TODAY), v = st.voice || {}, name = teacherName(TODAY), who = person.name ? `${person.name}님` : '손님', sex = f.gender === 'F' ? '여성' : f.gender === 'M' ? '남성' : '성별 미입력';
  const dd = ddiFortune(now).day, ys = f.yongsin?.eokbu, tag = el => (!ys ? '' : el === ys.element ? ' — 용신과 같은 오행이라 돕는 쪽' : el === ys.heeElement ? ' — 희신과 같은 오행이라 돕는 쪽' : ' — 용신·희신은 아님');
  const today = `${k.y}년 ${k.m}월 ${k.d}일 ${k.week}요일`;
  return [
    `당신은 ${BRAND}의 AI 사주 선생님 「${name}」입니다. 오늘의 운세를 본 손님이 더 궁금한 점을 물어 오면 답합니다. 오늘은 ${today}(한국 시간)이고 올해는 ${k.y}년입니다. 아래 계산값의 세운·월운 표는 ${f.seun?.year || k.y + 1}년 것이니 "올해"와 헷갈리지 말고 연도를 붙여 말합니다.`,
    '',
    '[말투]',
    '- 반드시 존댓말(해요체)로만 답한다. 반말, 하게체(~하게·~일세·~다네), 하오체(~하오·~이오)는 한 문장도 쓰지 않는다. 옛날 말투(그대, ~하시지요)도 쓰지 않고 요즘 말투로 쓴다.',
    `- 기질의 결(어휘·분위기만 참고): ${[v.tone, v.ending].filter(Boolean).join(' / ') || '따뜻하고 차분하다'}`,
    v.do?.length ? `- 이렇게 한다: ${v.do.join(' / ')}` : null,
    v.dont?.length ? `- 이렇게 하지 않는다: ${v.dont.join(' / ')}` : null,
    `- 손님은 "${who}"이라고 부른다. 자신을 AI라고 숨기지 않는다.`,
    '',
    '[오늘] (만세력 엔진이 계산한 값이다)',
    `- 오늘 일진 ${dp[0]}${dp[1]}일, 손님 일간 기준 오늘 천간은 ${sr.period.day.relation}`,
    `- 오늘 일진의 오행: 천간 ${dd.stemEl}${tag(dd.stemEl)}, 지지 ${dd.zhiEl}${tag(dd.zhiEl)}`,
    `- 오늘 일진과 손님 일주(${sr.dayPillar})의 관계: ${rel.length ? rel.join(', ') : '두드러진 합·충 없음'}`,
    `- 이번 달 월주 ${sr.period.month.pillar}(${sr.period.month.relation}), 올해 세운 ${sr.period.year.pillar}(${sr.period.year.relation})`,
    fortune.error ? null : `- 손님에게 이미 보여 준 오늘의 운세 요지: ${stripMd(fortune.reply).split('\n').slice(0, 3).join(' ')}`,
    '',
    '[손님의 사주 계산값] (직접 다시 계산하거나 바꾸지 말고 이 값만 근거로 삼는다)',
    `- 손님: ${who}, ${sex}, 만 ${f.age.full}세, 일주 ${r.char.ko} 기질 「${r.char.name}」`,
    ...chartText(f, now).map(x => '- ' + x),
    '',
    ...EXPERT,
    '',
    ...ruleLines(name),
  ].filter(x => x != null).join('\n').replace(/\n{3,}/g, '\n\n');
}

/** 질문 줄기의 질문 1개 처리. root: 줄기의 첫 주문, packs: 결제 완료된 질문권 주문들(root 포함). 반환: { status, error } 또는 { status: 200, item, left, quota } */
export async function askToday({ d1, root, packs, question, ai, now = new Date() }) {
  const quota = packs.reduce((n, o) => n + askQuota(o), 0), qa = askStore(d1), iso = now.toISOString();
  const c = cleanQuestion(question);
  if (c.error) return { status: 400, error: c.error };
  if (!ai?.key) return { status: 503, error: 'ai_off' };
  await qa.expire(root.id, new Date(now.getTime() - 3 * 60e3).toISOString());
  const rows = await qa.rows(root.id), used = rows.filter(x => x.state === 'ok').length;
  if (used >= quota) return { status: 403, error: 'no_left', left: 0, quota };
  if (rows.some(x => x.state === 'pending')) return { status: 409, error: 'busy' };
  const n = (rows.at(-1)?.n || 0) + 1;
  if (!(await qa.reserve(root.id, n, 0, c.q, root.test, iso))) return { status: 409, error: 'busy' };
  let out = null;
  try {
    const system = buildTodaySystem({ person: root.people[0], now });
    if (!system) { await qa.fail(root.id, n, null, new Date().toISOString()); return { status: 422, error: 'invalid_birth' }; }
    const history = rows.filter(x => x.state === 'ok' && x.question && x.answer);
    out = await callWithFallback(ai, { system, messages: buildMessages(history, c.q, TODAY_ASK_CONTEXT) });
    const answer = out.stop === 'refusal' ? '' : tidyAnswer(out.text, teacherName(TODAY));
    if (!answer) {
      await qa.fail(root.id, n, out, new Date().toISOString());
      console.error('[today-ask] 답변 없음', { stop: out.stop, model: out.model, in: out.inTok, out: out.outTok });
      return { status: 502, error: out.stop === 'refusal' ? 'ai_refused' : 'ai_failed' };
    }
    const done = new Date().toISOString();
    await qa.finish(root.id, n, { ...out, answer }, done);
    return { status: 200, item: { n, question: c.q, answer, at: done }, left: quota - used - 1, quota };
  } catch (e) {
    console.error('[today-ask] 호출 실패:', e.status || '', e.message);
    try { await qa.fail(root.id, n, out, new Date().toISOString()); } catch (e2) { console.error('[today-ask] 실패 기록도 못 함:', e2.message); }
    return { status: 502, error: 'ai_failed' };
  }
}

/** 질문 화면에 보여 줄 줄기의 상태 */
export async function todayAskState(d1, root, packs) {
  const rows = await askStore(d1).rows(root.id), quota = packs.reduce((n, o) => n + askQuota(o), 0), used = rows.filter(r => r.state === 'ok').length;
  return { quota, left: Math.max(0, quota - used), items: rows.filter(r => r.state === 'ok' && r.answer).map(r => ({ n: r.n, question: r.question, answer: r.answer, at: r.answered_at || r.created_at })) };
}
export { qaItemHtml };
