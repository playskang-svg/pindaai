/* 포스터형 인물 상세(/t/<id>, /tojeong) + 입력 뒤 같은 화면 아래에 붙는 결과(요약 → 사주표 → 오행 → 1장 미리보기) + 결제 화면(판).
   문구(띠·큰 제목·월계관 배지·궁금증·목차·자주 묻는 질문·묶음)는 인물 자료(content/personas/personas.json)에서 온다.
   설계: docs/revamp/VIDEO2-FLOW.md, PERSONAS.md. 모양: public/css/dark.css, 동작: public/js/pinda-poster.js + pinda-report.js
   지키는 것: 가짜 정가·카운트다운 없음(묶음은 단품 합계를 근거로 실제 할인만), 근거 없는 권위 문구 없음, "AI로 만든 가상 인물" 표기. */
import { esc, SITE, AI_NOTE } from './layout.js';
import { EL_COLOR, ELEMENTS, josa } from '../ilju/data.js';
import { TOJEONG, teacherName, teacherPhoto, teacherPhotoS, teacherBg, packsOf, needsPartnerProduct, won } from './teachers.js';
import { pageOf, teacherSay, refundNotice, sellerInfo, pillarsTable, elementBars, testBanner, tVars, otherTeachers, sectionHtml } from './report-view.js';
import { KEEP_DAYS, tocTitles, characterOf } from './report-lib.js';
import { askQuota } from './report-ask.js';

// 태어난 시간: 시진으로 고른다. 값은 그 시진 한가운데 시각(엔진에는 HH:MM 으로 넘어감). 밤 11시 30분 이후는 따로 둔다
const SIJIN = [['00:30', '子시 · 자시 (00:00~01:29)'], ['02:30', '丑시 · 축시 (01:30~03:29)'], ['04:30', '寅시 · 인시 (03:30~05:29)'], ['06:30', '卯시 · 묘시 (05:30~07:29)'], ['08:30', '辰시 · 진시 (07:30~09:29)'], ['10:30', '巳시 · 사시 (09:30~11:29)'],
  ['12:30', '午시 · 오시 (11:30~13:29)'], ['14:30', '未시 · 미시 (13:30~15:29)'], ['16:30', '申시 · 신시 (15:30~17:29)'], ['18:30', '酉시 · 유시 (17:30~19:29)'], ['20:30', '戌시 · 술시 (19:30~21:29)'], ['22:30', '亥시 · 해시 (21:30~23:29)'], ['23:45', '子시 · 밤 자시 (23:30~23:59)']];
const fixJosa = s => String(s || '').replace(/(\S+?)은\(는\)/g, (m, w) => josa(w, '은', '는')).replace(/(\S+?)이\(가\)/g, (m, w) => josa(w, '이', '가'));
const personBlock = (px, { gender = true, time = true } = {}) => `<label class="f"><span>이름 <small>(선택)</small></span><input name="${px}name" maxlength="20" autocomplete="off" placeholder="이름을 입력해 주세요"></label>
${gender ? `<div><p class="pz-lab">성별 <small style="font-weight:500;color:#8ea1c6">대운 계산에 써요</small></p><div class="pz-tg"><label><input type="radio" name="${px}gender" value="남성"><span>남성</span></label><label><input type="radio" name="${px}gender" value="여성"><span>여성</span></label></div></div>` : ''}
<div><p class="pz-lab">생년월일 <span class="pz-cal"><label><input type="radio" name="${px}calendar" value="양력" checked>양력</label><label><input type="radio" name="${px}calendar" value="음력">음력</label><label><input type="radio" name="${px}calendar" value="음력(윤달)">윤달</label></span></p>
<label class="f"><input name="${px}date" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="예: 19900101" aria-label="생년월일 8자리" required></label></div>
${time ? `<label class="f"><span>태어난 시간</span><select name="${px}time" data-sijin><option value="">모름 (시간을 몰라도 볼 수 있어요)</option>${SIJIN.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>` : ''}`;

/* ---------- /t/<id> · /tojeong : 포스터형 상세 ---------- */
export function renderPosterPage({ origin = SITE, t, test = false, testKey = '', path = `/t/${t.id}`, extra = null }) {
  const p = t.persona || {}, name = teacherName(t), tj = t === TOJEONG, pair = needsPartnerProduct(t.id), quota = askQuota(t.id), packs = packsOf(t);
  const big = p.title || t.product, ribbon = p.ribbon || `${name}${josa(name, '이', '가').slice(name.length)} 풀어 주는`;
  const real = tocTitles(t.id), toc = real ? real.map(x => ({ title: x })) : p.toc || [], qs = p.questions || [], faq = p.faq || [];   // 목차는 실제 리포트의 장 제목(만들 수 없는 상품만 인물 자료의 목차)
  const title = extra?.title || `${big} | ${name}의 ${t.product} - 핀다AI`, description = extra?.description || `${fixJosa(p.concept || t.line)}`.slice(0, 150);
  const form = t.soon ? `<p class="hint" style="font-size:15px;color:#c9d5ee">이 리포트는 지금 글을 쓰고 있어요. 준비되면 이 자리에서 바로 볼 수 있어요.</p>`
    : `<form class="birth" data-report-form data-poster="1" data-plan="${esc(t.id)}"${tj ? ' data-year="2027"' : ''}${testKey ? ` data-test="${esc(testKey)}"` : ''} novalidate style="display:grid;gap:14px;margin:0">
${pair ? '<p class="pz-lab" style="color:var(--gold2);margin:0">내 정보</p>' : ''}${personBlock('a_', { gender: !tj, time: !tj })}
${pair ? `<p class="pz-lab" style="color:var(--gold2);margin:6px 0 0;padding-top:12px;border-top:1px dashed #33477a">상대 정보</p>${personBlock('b_')}` : ''}
<button class="pz-go" type="submit">${tj ? '내 2027 괘 뽑아 보기' : '무료로 내 사주 보기'}</button><p class="err" role="alert" hidden></p>
<p class="hint">${tj ? '토정비결은 음력 생일로 봅니다. 양력으로 넣으면 음력으로 바꿔 계산해요.' : '입력한 정보는 결제 전에는 저장하지 않아요. 로그인도 필요 없어요.'}</p></form>`;
  const body = `${testBanner(test)}<div class="pz" style="${tVars(t)}">
<section class="pz-hero" style="--pz-bg:url('${teacherBg(t)}')">
<p class="pz-ribbon">${esc(ribbon)}</p>
<h1 class="pz-title">${esc(big)}</h1>
<div class="pz-portrait"><img src="${teacherPhoto(t)}" alt="${esc(name)} (AI로 만든 가상 인물)" width="1024" height="1024" fetchpriority="high"></div>
<p class="pz-ai">${esc(name)} · AI로 만든 가상 인물이에요</p>
${p.badges?.length ? `<div class="pz-badges">${p.badges.slice(0, 2).map(b => `<div class="pz-badge"><b>${esc(b.title)}</b><ul>${(b.items || []).slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}
<p class="pz-lead">${tj ? '내 생일에 담긴 2027년의 괘를 열어 보세요' : `${esc(name)}에게 내 사주를 맡겨 보세요`}</p>
</section>
<section class="pz-form" id="start"><h2>${tj ? '내 생일 입력하기' : '내 사주정보 입력하기'}</h2>${form}</section>
<div data-report-result hidden></div>
${qs.length ? `<section><h2 class="pz-h">이런 게 궁금했다면</h2><ul class="pz-q">${qs.map(q => `<li>${esc(q)}</li>`).join('')}</ul></section>` : ''}
${toc.length ? `<section><h2 class="pz-h">${esc(name)}의 ${esc(t.product)} 목차<small>${real ? `모두 ${toc.length}장 · ` : ''}${tj ? '괘 이름과 총운 앞부분' : '1장 전체'}은 무료로 볼 수 있어요</small></h2><ol class="pz-toc">${toc.map((c, i) => `<li>${esc(c.title)}<small>${i === 0 ? '무료' : '🔒'}</small></li>`).join('')}</ol></section>` : ''}
<section><h2 class="pz-h">결제하면 받는 것</h2><ul class="pz-get"><li><b>전체 리포트${real ? ` ${toc.length}장` : ''}</b>책처럼 한 장씩 넘겨 봐요</li><li><b>다시 보기 ${KEEP_DAYS}일</b>링크로 언제든 · PDF 저장</li><li><b>자유 질문 ${quota}회</b>${esc(name)}(AI)에게 더 물어보기</li><li><b>${tj ? '열두 달 풀이' : '사주표와 그래프'}</b>${tj ? '음력 달마다 한 장면씩' : '오행·십신·대운을 그림으로'}</li></ul></section>
${faq.length ? `<section><h2 class="pz-h">자주 묻는 질문</h2>${faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(fixJosa(f.a))}</p></details>`).join('')}</section>` : ''}
${extra?.html || ''}
<section class="paper"><h2 style="margin:0 0 8px;font-size:18px">결제 전에 확인해 주세요</h2>${refundNotice()}${sellerInfo()}
<p class="note">${tj ? '토정비결은 태어난 해·달·날로 괘를 뽑아 한 해의 흐름을 살피는 전통 세시 풍속이에요. 토정대사는 토정비결을 풀어 주는 AI 선생님(가상 인물)이고 실존 인물 토정 이지함 본인이 아닙니다.' : '전통 명리를 바탕으로 한 해석이며 재미와 참고용입니다.'} ${esc(name)}의 사진은 AI로 만든 가상 인물이고 실제 사람이 아닙니다. 의료·법률·투자 조언이 아닙니다. ${AI_NOTE}</p></section>
${t.up?.length ? otherTeachers(t.up, '함께 보면 좋은 선생님') : ''}
</div>
<div class="pz-bar noprint" data-pz-bar><div><p><b>${esc(name)} · ${esc(t.product)}</b><span>${won(t.price)}</span></p><button type="button" data-pz-cta${t.soon ? ' disabled' : ''}>${t.soon ? '준비 중이에요' : tj ? '무료로 내 괘 보기' : '무료로 내 사주 보기'}</button></div></div>`;
  return pageOf({ title, description, path, origin, palette: t.self?.palette, body, ogImage: tj ? `${origin}/og/tojeong.jpg` : `${origin}${teacherPhoto(t).split('?')[0]}`, robots: test ? 'noindex, nofollow' : undefined, keywords: extra?.keywords,
    inlineHeadExtra: `\n<link rel="preload" as="image" href="${teacherPhoto(t)}" fetchpriority="high">` });
}

/* ---------- 입력 뒤 결과 조각 (POST /api/report/preview, poster:1) ---------- */
const el5 = el => `<div class="el5">${ELEMENTS.map((e, i) => `<div${el[e].pct ? '' : ' class="zero"'}><i style="background:${EL_COLOR[e]}">${'木火土金水'[i]}</i><b>${el[e].pct}%</b>${e} · ${esc(el[e].level)}</div>`).join('')}</div>`;
function summaryCard(t, person, pv) {
  const [y, m, d] = String(person.date).split('-'), age = new Date(Date.now() + 9 * 3600e3).getUTCFullYear() - +y, hour = pv.pillars?.hour?.gz?.[1];
  const who = person.name ? `${esc(person.name)}님` : '손님';
  return `<section class="paper pz-sum">${esc(person.calendar)} ${y}년 ${m}월 ${d}일${hour ? ` ${hour}시` : pv.pillars ? ' · 태어난 시간 모름' : ''}<br>${age}세${person.gender ? ' ' + esc(person.gender) : ''}<br><b>${who}의 ${esc(t.product)}</b>${pv.meta?.partner ? `<br>상대 ${esc(pv.meta.partner.name || '')} ${esc(pv.meta.partner.ilju)}일주` : ''}</section>`;
}
/** t: 인물, pv: previewOf 결과(사주 상품) 또는 토정 미리보기(pv.html 이 들어 있음), person: 입력한 본인 */
export function posterPreview({ t, plan, pv, person, canBuy, ready = true, test = false, mode = 'js', askOn = true }) {
  const name = teacherName(t), who = { char: pv.meta?.ilju ? characterOf(pv.meta.ilju) : null }, say = x => teacherSay(t, x, teacherPhotoS(t));
  const main = pv.html ? `${summaryCard(t, person, pv)}<div class="paper pz-page" style="margin-top:14px">${pv.html}</div>` : `${summaryCard(t, person, pv)}
<h2 class="pz-h">나의 사주팔자는?</h2><div class="paper">${pillarsTable(pv.pillars, pv.pillarsB ? '내 사주팔자' : '사주팔자 (사주 원국)')}${pv.pillarsB ? pillarsTable(pv.pillarsB, '상대 사주팔자') : ''}
<p class="note" style="margin:8px 0 0">일주 ${esc(pv.meta.ilju)} · 내 캐릭터 「${esc(pv.meta.character)}」${pv.meta.noHour ? ' · 태어난 시간을 몰라 시주를 빼고 풀이해요' : ''}${pv.meta.noGender && !pv.pillarsB ? ' · 성별을 고르지 않아 대운은 계산하지 않았어요' : ''}</p></div>
<h2 class="pz-h">나의 오행은?</h2><div class="paper">${el5(pv.elements)}${elementBars(pv.elements)}</div>
<h2 class="pz-h">${esc(name)}의 <b>${esc(t.cat)}</b> 미리보기<small>1장 전체를 무료로 보여 드려요</small></h2>
<div class="paper pz-page">${say(pv.open)}<section class="chap"><h2><i>1장</i>${esc(pv.first.title)} <small style="font-size:12px;color:var(--muted);font-weight:400">무료 공개 · 전체 ${pv.first.chars.toLocaleString('ko-KR')}자</small></h2>${pv.first.sections.map(s => sectionHtml(s, who)).join('')}
<p class="lock">✅ 1장은 여기까지 전체예요. 🔒 2장부터는 결제 후 열람할 수 있어요.</p></section></div>
${pv.locked.length ? `<div class="paper" style="margin-top:14px"><h3 style="margin:0 0 10px;font-size:17px">잠긴 장 ${pv.locked.length}개 (2장~${pv.locked.length + 1}장) · 본문 약 ${pv.lockedChars.toLocaleString('ko-KR')}자</h3>
<ol class="toc lock" start="2" style="counter-reset:t 1">${pv.locked.map(ch => `<li>${esc(ch.title)}<small>${ch.chars.toLocaleString('ko-KR')}자</small></li>`).join('')}</ol></div>` : ''}`;
  return `<div class="pz-res" data-poster-ready data-buy="${canBuy && ready ? 1 : 0}">${main}</div>${checkoutSheet({ t, plan, canBuy, ready, test, mode, askOn })}`;
}

/* ---------- 결제 화면(판): 상품 고르기 → 결제 금액 → 휴대폰 번호 → 동의 → 결제 ---------- */
function checkoutSheet({ t, plan, canBuy, ready, test, mode, askOn }) {
  const name = teacherName(t), packs = packsOf(t), base = needsPartnerProduct(t.id);
  const opt = (o, i) => { const off = (o.listSum || o.price) - o.price, q = askQuota(o.id), n = o.includes?.length || 1;
    return `<label class="ck-opt"><input type="radio" name="plan" value="${esc(o.id)}"${i === 0 ? ' checked' : ''} data-price="${o.price}" data-sum="${o.listSum || o.price}" data-partner="${!base && (o.includes || []).some(needsPartnerProduct) ? 1 : 0}">
<span class="t">${i === 1 ? '<i>BEST</i>' : ''}${esc(i === 0 ? `${name} · ${t.product}` : o.name)}</span>
<span class="d">${n > 1 ? `리포트 ${n}종 · 따로 사면 합계 ${won(o.listSum)}` : `리포트 1종${tocTitles(t.id) ? ` · 전체 ${tocTitles(t.id).length}장` : ''}`}${askOn ? ` · 선생님께 자유 질문 ${q}회` : ''}</span>
<span class="p">${won(o.price)}${off > 0 ? `<s>${won(o.listSum)}</s>` : ''}</span>${off > 0 ? `<em>${won(off)} 절약</em>` : ''}</label>`; };
  const inner = !canBuy ? '<p class="hint" style="font-size:15px;color:#c9d5ee;margin-top:20px">결제는 준비 중이에요. 열리면 이 자리에서 바로 결제하고 전체 리포트를 볼 수 있어요.</p>'
    : !ready ? '<p class="hint" style="font-size:15px;color:#c9d5ee;margin-top:20px">이 풀이의 전체 글은 준비 중이에요. 준비되면 바로 볼 수 있어요.</p>'
    : `<form class="birth" data-report-order data-mode="${esc(mode)}" novalidate style="display:block;margin:0">
<h3>구매 옵션 선택<small>묶음은 단품 합계에서 실제로 깎은 값이에요</small></h3>
${[{ id: plan.id, price: plan.price }, ...packs].map(opt).join('')}
<fieldset class="ck-partner" data-ck-partner hidden><legend>상대 정보 (궁합 리포트에 필요해요)</legend>${personBlockB()}</fieldset>
<h3>결제 금액</h3><dl class="ck-sum"><div><dt>상품 금액</dt><dd data-ck-sum>${won(plan.price)}</dd></div><div class="off"><dt>묶음 할인</dt><dd data-ck-off>-0원</dd></div><div class="tot"><dt>최종 결제 금액</dt><dd data-ck-total>${won(plan.price)}</dd></div></dl>
<h3>휴대폰 번호</h3><label class="f"><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" aria-label="휴대폰 번호"${test ? '' : ' required'}></label>
<p class="hint" style="margin:6px 0 0">결제 확인과, 다시 보기 링크를 잃어버렸을 때 본인 확인에만 써요.${test ? ' (테스트 모드에서는 비워도 돼요)' : ''}</p>
<h3>동의</h3>
<label class="chk agree"><input type="checkbox" name="agreeDigital"> <span>[필수] 리포트는 결제 후 바로 볼 수 있는 디지털 콘텐츠이며, <b>'리포트 열람하기'를 눌러 내용을 연 뒤에는 청약철회(환불)가 제한</b>된다는 점을 확인했습니다. 열람 전에는 전액 환불됩니다.</span></label>
<label class="chk agree"><input type="checkbox" name="agreeTerms"> <span>[필수] <a href="/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의합니다. (항목: 이름, 생년월일·태어난 시간, 성별, 휴대폰 번호 / 목적: 리포트 제공, 결제 확인·환불 처리, 본인 확인 / 보관: 리포트 재열람 기간 ${KEEP_DAYS}일, 결제 기록은 법령에 따라 5년)</span></label>
<button class="pz-go" type="submit" style="margin-top:14px" data-ck-pay>${test ? '🧪 테스트 주문 (결제 없이 열람)' : `<span data-ck-btn>${won(plan.price)}</span> 결제하기`}</button><p class="err" role="alert" hidden></p>
${mode === 'js' ? '<p class="hint" style="margin-top:8px">결제는 페이앱(PayApp) 결제창에서 진행돼요.</p>' : ''}
<div class="paper" style="margin-top:16px">${refundNotice()}${sellerInfo()}</div></form>`;
  return `<div class="ck" id="checkout" hidden role="dialog" aria-modal="true" aria-label="결제"><div class="ck-in"><div class="ck-top"><button type="button" class="ck-x" data-ck-close aria-label="닫기">←</button><h2>결제하기</h2></div>${inner}</div></div>`;
}
const personBlockB = () => personBlock('b_');
