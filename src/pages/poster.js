/* 포스터형 인물 상세(/t/<id>, /tojeong) + 입력 뒤 같은 화면 아래에 붙는 결과(요약 → 사주표 → 오행 → 1장 미리보기) + 결제 화면(판).
   문구(띠·큰 제목·월계관 배지·궁금증·목차·자주 묻는 질문·묶음)는 인물 자료(content/personas/personas.json)에서 온다.
   설계: docs/revamp/VIDEO2-FLOW.md, PERSONAS.md. 모양: public/css/dark.css, 동작: public/js/pinda-poster.js + pinda-report.js
   지키는 것: 가짜 정가·카운트다운 없음(묶음은 단품 합계를 근거로 실제 할인만), 근거 없는 권위 문구 없음, "AI 사주 선생님" 표기. */
import { BRAND } from '../brand.js';
import { esc, SITE } from './layout.js';
import { EL_COLOR, ELEMENTS, josa } from '../ilju/data.js';
import { TOJEONG, teacherName, teacherPhoto, teacherPhotoS, teacherBg, packsOf, needsPartnerProduct, personaVoice, personaId, won } from './teachers.js';
import { posterCopy, fillName, beforeIpchun, trustBlock, soldLine, payCopy, croOf } from './cro.js';   // 결제 전환 카피·기능(docs/revamp/CRO.md)
import { HERO_HEAD, heroSky, heroTitle, heroFree, heroStage } from './hero.js';   // 히어로 v2: 진입 연출·무료 칩·사진 무대(docs/revamp/HERO-FX.md)
import { ziweiBoard } from './fun.js';   // 자미두수 명반 그림(자미선인 미리보기)
import { pageOf, teacherSay, refundNotice, sellerInfo, pillarsTable, elementBars, testBanner, tVars, otherTeachers, sectionHtml, chapterBody, missionCard, charChips, loginGate, AGREE_ITEMS, PAY_NOTE } from './report-view.js';
import { KEEP_DAYS, tocTitles, tocInfo, characterOf } from './report-lib.js';
import { shareBar } from './share.js';   // 결과 공유 버튼(18차)
import { askQuota } from './report-ask.js';
import { TRIAL_BTN, TRIAL_MIN } from './free-trial.js';   // ⏱️ 120분 무료 전체 풀이
import { seoOf, seoSection, teacherLd, ogT } from './seo.js';   // 검색용 제목·설명·본문·구조화 데이터·공유 그림(docs/revamp/SITE-NOTES.md 14차)

// 태어난 시간: 시진으로 고른다. 값은 그 시진 한가운데 시각(엔진에는 HH:MM 으로 넘어감). 밤 11시 30분 이후는 따로 둔다
const SIJIN = [['00:30', '子시 · 자시 (00:00~01:29)'], ['02:30', '丑시 · 축시 (01:30~03:29)'], ['04:30', '寅시 · 인시 (03:30~05:29)'], ['06:30', '卯시 · 묘시 (05:30~07:29)'], ['08:30', '辰시 · 진시 (07:30~09:29)'], ['10:30', '巳시 · 사시 (09:30~11:29)'],
  ['12:30', '午시 · 오시 (11:30~13:29)'], ['14:30', '未시 · 미시 (13:30~15:29)'], ['16:30', '申시 · 신시 (15:30~17:29)'], ['18:30', '酉시 · 유시 (17:30~19:29)'], ['20:30', '戌시 · 술시 (19:30~21:29)'], ['22:30', '亥시 · 해시 (21:30~23:29)'], ['23:45', '子시 · 밤 자시 (23:30~23:59)']];
const fixJosa = s => String(s || '').replace(/(\S+?)은\(는\)/g, (m, w) => josa(w, '은', '는')).replace(/(\S+?)이\(가\)/g, (m, w) => josa(w, '이', '가'));
const personBlock = (px, { gender = true, time = true, nameLabel = '이름', nameReq = false, optional = false } = {}) => `<label class="f"><span>${nameLabel} <small>(${nameReq ? '필수' : '선택'})</small></span><input name="${px}name" maxlength="20" autocomplete="off" placeholder="${nameReq ? '아이 이름을 입력해 주세요' : '이름을 입력해 주세요'}"${nameReq ? ' required' : ''}></label>
${gender ? `<div><p class="pz-lab">성별 <small style="font-weight:500;color:#8ea1c6">대운 계산에 써요</small></p><div class="pz-tg"><label><input type="radio" name="${px}gender" value="남성"><span>${nameReq ? '남자아이' : '남성'}</span></label><label><input type="radio" name="${px}gender" value="여성"><span>${nameReq ? '여자아이' : '여성'}</span></label></div></div>` : ''}
<div><p class="pz-lab">생년월일${optional ? ' <small style="font-weight:500;color:#8ea1c6">(선택)</small>' : ''} <span class="pz-cal"><label><input type="radio" name="${px}calendar" value="양력" checked>양력</label><label><input type="radio" name="${px}calendar" value="음력">음력</label><label><input type="radio" name="${px}calendar" value="음력(윤달)">윤달</label></span></p>
<label class="f"><input name="${px}date" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="예: ${optional ? '19880520' : nameReq ? '20180315' : '19900101'}" aria-label="생년월일 8자리"${optional ? '' : ' required'}></label></div>
${time ? `<label class="f"><span>태어난 시간</span><select name="${px}time" data-sijin><option value="">모름 (시간을 몰라도 볼 수 있어요)</option>${SIJIN.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>` : ''}`;

/* ---------- /t/<id> · /tojeong : 포스터형 상세 ----------
   문구는 결제 전환 카피(cro.json: hero·story·curious·tocTeasers·cta·seasonal)가 있으면 그것을, 없으면 인물 자료의 기존 문구를 쓴다(docs/revamp/CRO.md).
   sold: 인물별 실제 결제 건수(30건 이상일 때만 한 줄로 보여 준다). 자녀 상품은 아이 정보(이름 필수) + 부모 정보(선택)를 받는다. */
const br = x => esc(x).replace(/\n/g, '<br>'), one = x => String(x || '').replace(/\s*\n\s*/g, ' ');
const seasonStrip = (t, cp) => {
  if (!beforeIpchun()) return '';
  const own = t === TOJEONG || t.id === 'y2027' || /신년|토정/.test(t.cat || '');
  return own ? `<p class="sz-strip">🗓 사주의 새해는 입춘(2027년 2월 4일)부터예요. 그 전에 한 해 흐름을 미리 봐 두세요.</p>`
    : `<p class="sz-strip">2027 정미년 · 입춘(2월 4일) 전에 한 해 계획: <a href="/t/y2027">신년 풀이</a> · <a href="/tojeong">토정비결</a></p>`;   // 인물별 시즌 문구(cp.seasonal)는 목차 아래에 둔다
};
export function renderPosterPage({ origin = SITE, t, test = false, testKey = '', path = `/t/${t.id}`, extra = null, sold = null }) {
  const p = t.persona || {}, name = teacherName(t), tj = t === TOJEONG, kid = t.base === 'child', pair = needsPartnerProduct(t.id), quota = askQuota(t.id);
  const reu = t.id === 'reunion';   // 2026-12-14: /t/reunion 첫 화면은 무료 결과 CTA 하나 + 2027 토정비결 보조 링크 (docs/20일-500만원-실행 첨부 02)
  const info = t.soon ? null : tocInfo(t.id), real = !!info;   // 목차는 실제로 만들어지는 풀이 기준(만들 수 없는 상품만 카피·인물 자료의 목차). 글자 수·장 수는 화면에 내보내지 않는다(15차)
  const cp = posterCopy(t, { voice: personaVoice(t.id), chapters: info });
  const big = cp.title || p.title || t.product, ribbon = cp.ribbon || p.ribbon || `${name}${josa(name, '이', '가').slice(name.length)} 풀어 주는`;
  const toc = info ? info.map(c => ({ title: c.title, teaser: cp.teaserOf(c.src, c.title) })) : cp.tocFallback.length ? cp.tocFallback : (p.toc || []).map(x => ({ title: x.title })), faq = p.faq || [];
  // 검색용 제목(핵심 키워드를 앞에, 40자 안팎)과 설명(80~150자)은 content/seo/teachers.json 에서. 없으면 기존 방식(큰 제목 | 이름의 상품)
  const seo = seoOf(t), faqShown = faq.map(f => ({ q: f.q, a: fixJosa(f.a) }));   // 화면에 그리는 FAQ 그대로를 구조화 데이터에도 쓴다
  const title = extra?.title || seo?.title || `${one(big)} | ${name}의 ${t.product} - ${BRAND}`, description = extra?.description || seo?.desc || one(fixJosa(cp.subtitle || p.concept || t.line)).slice(0, 150);
  const go = tj ? '내 2027 괘 뽑아 보기' : kid ? '무료로 아이 사주 보기' : '무료로 내 사주 보기';   // 첫 행동은 늘 무료 보기
  const lab = (x, top = false) => `<p class="pz-lab" style="color:var(--gold2);margin:${top ? '6px 0 0;padding-top:12px;border-top:1px dashed #33477a' : '0'}">${x}</p>`;
  const form = t.soon ? `<p class="hint" style="font-size:15px;color:#c9d5ee">이 풀이는 지금 글을 쓰고 있어요. 준비되면 이 자리에서 바로 볼 수 있어요.</p>`
    : `<form class="birth" data-report-form data-poster="1" data-plan="${esc(t.id)}" data-plan-name="${esc(t.product)}" data-plan-price="${Number(t.price) || 0}"${tj ? ' data-year="2027"' : ''}${kid ? ' data-kid="1" data-b-optional="1"' : ''}${testKey ? ` data-test="${esc(testKey)}"` : ''} novalidate style="display:grid;gap:14px;margin:0">
${kid ? lab('아이 정보') : pair ? lab('내 정보') : ''}${personBlock('a_', { gender: !tj, time: !tj, ...(kid ? { nameLabel: '아이 이름', nameReq: true } : {}) })}
${kid ? `${lab('부모님 정보 (선택)', true)}<p class="hint" style="margin:-8px 0 0">부모 생년월일을 넣으면 '부모와 아이의 결 맞추기' 풀이가 함께 들어가요.</p>${personBlock('b_', { gender: false, time: false, nameLabel: '부모 이름', optional: true })}` : pair ? `${lab('상대 정보', true)}${personBlock('b_')}` : ''}
<button class="pz-go" type="submit">${esc(go)}</button><p class="err" role="alert" hidden></p>
<p class="hint">${tj ? '토정비결은 음력 생일로 봅니다. 양력으로 넣으면 음력으로 바꿔 계산해요.' : (t.base === 'ziwei' ? '자미두수는 태어난 시간이 있어야 명반을 그릴 수 있어요. 태어난 시간을 꼭 넣어 주세요. ' : '') + '입력한 정보는 결제 전에는 저장하지 않아요(로그인한 뒤 \'내 계정에 저장\'을 고른 경우만 계정에 저장). 사주팔자·오행·첫 문단까지는 로그인 없이 무료, 이어지는 자세한 해석은 로그인하면 볼 수 있어요.'}</p></form>`;
  const story = cp.story.length ? `<section class="pz-story"><p class="pz-story-e">${esc(name)}의 이야기</p>${cp.story.map(x => `<p>${esc(x)}</p>`).join('')}<small>${esc(cp.storyCaption || `이야기 속 장면은 AI 선생님 ${name}의 연출이에요.`)}</small></section>`
    : cp.storyFallback ? `<section class="pz-story plain"><p class="pz-story-e">${esc(name)}의 이야기</p><p>${esc(fixJosa(cp.storyFallback))}</p></section>` : '';
  const soldText = soldLine(t, sold);
  // 히어로 v2: 제목은 한 글자씩(강조 구절은 카피의 hero.em, 없으면 물음표 줄), 무료 칩은 실제로 결제 없이 보여 주는 것만(준비 중 상품은 빼 둔다)
  const ht = heroTitle(big, croOf(t).hero?.em || ''), free = t.soon ? '' : heroFree(tj ? ['내 괘 이름', '한 줄 요약', '총운 앞부분'] : [kid ? '아이 사주팔자' : '사주팔자', '오행 분포', '첫 풀이']);   // 분량(1장 전체) 대신 무엇을 보는지로 적는다
  // /t/reunion 전용: 첫 화면 주 버튼(실제 <a href>, 같은 화면의 무료 입력 폼으로) · 2027 보조 링크 · 글 끝 CTA. 다른 선생님 화면은 그대로 둔다
  const tojLink = '<a href="/tojeong/2027">2027년 내 흐름이 궁금하면: 토정비결 무료로 보기 →</a>';
  const heroCta = `<div class="pz-cta-top"><a class="pz-go" href="#start">내 사주로 재회운 무료로 보기</a><p class="hint">생년월일만 넣으면 바로 나와요. 결제 없이 무료예요.</p></div>`;
  const reuNext = `<p class="pz-next">${tojLink}</p>`;
  const reuEnd = `<p class="pz-next">${tojLink}</p><div class="pz-cta-top"><a class="pz-go" href="#start">내 사주로 재회운 무료로 보기</a><p class="hint">생년월일만 넣으면 바로 나와요. 결제 없이 무료예요.</p></div>`;
  const body = `${testBanner(test)}<div class="pz" style="${tVars(t)}">${reu ? '' : seasonStrip(t, cp)}
<section class="pz-hero hv" data-hero="${esc(personaId(t))}" data-hero-name="${esc(name)}" style="--pz-bg:url('${teacherBg(t)}');${ht.vars}">
${heroSky()}<p class="pz-ribbon">${esc(ribbon)}</p>
<h1 class="pz-title" data-hv-title>${ht.html}</h1>${cp.subtitle ? `
<p class="pz-sub">${esc(cp.subtitle)}</p>` : ''}
${reu ? heroCta : ''}
${free}${heroStage(`<div class="pz-portrait"><img src="${teacherPhoto(t)}" alt="${esc(name)}" width="1024" height="1024" fetchpriority="high"></div>`)}
<p class="pz-ai">${esc(name)} · AI 사주 선생님이에요</p>${soldText ? `
<p class="pz-sold">${esc(soldText)} <small>결제 완료 기준</small></p>` : ''}
${p.badges?.length ? `<div class="pz-badges">${p.badges.slice(0, 2).map(b => `<div class="pz-badge"><b>${esc(b.title)}</b><ul>${(b.items || []).slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}
<p class="pz-lead">${tj ? '내 생일에 담긴 2027년의 괘를 열어 보세요' : kid ? `${esc(name)}에게 아이 사주를 맡겨 보세요` : `${esc(name)}에게 내 사주를 맡겨 보세요`}</p>
</section>
${reu ? reuNext : ''}
${story}
${reu ? '<p class="pz-next">여기까지는 일반적인 이야기예요. 내 사주로 보면 재회운과 2027년 흐름이 같이 나와요. <a href="#start">내 사주로 재회운 무료로 보기</a> · <a href="/tojeong/2027">2027년 내 흐름: 토정비결 무료로 보기 →</a></p>' : ''}
<section class="pz-form" id="start"><h2>${tj ? '내 생일 입력하기' : kid ? '아이 사주정보 입력하기' : '내 사주정보 입력하기'}</h2>${form}</section>
<div data-report-result hidden></div>
${cp.curious.length ? `<section><h2 class="pz-h">이런 게 궁금하지 않으세요?</h2><ul class="pz-q">${cp.curious.map(q => { const at = real && q.ch ? toc[q.ch - 1]?.title : ''; return `<li>${esc(q.q)}${at ? `<small>'${esc(at)}'에서 풀어 드려요</small>` : ''}</li>`; }).join('')}</ul></section>` : ''}
${toc.length ? `<section><h2 class="pz-h">${esc(name)}의 ${esc(t.product)} 목차<small>${tj ? '괘 이름과 총운 앞부분은' : '첫 풀이는'} 무료로 볼 수 있어요</small></h2><ol class="pz-toc">${toc.map((c, i) => `<li><span>${esc(c.title)}${c.teaser ? `<em>${esc(c.teaser)}</em>` : ''}</span><small>${i === 0 ? '무료' : '🔒'}</small></li>`).join('')}</ol>${cp.seasonal && beforeIpchun() ? `<p class="pz-season">🗓 ${esc(cp.seasonal)}</p>` : ''}</section>` : ''}
<section><h2 class="pz-h">결제하면 받는 것</h2><ul class="pz-get"><li><b>전체 풀이</b>책장을 넘기듯 이어서 읽어요</li><li><b>다시 보기 ${KEEP_DAYS}일</b>내 풀이에서 언제든 · PDF 저장</li><li><b>자유 질문 ${quota}회</b>${esc(name)}(AI)에게 더 물어보기</li><li><b>${tj ? '열두 달 풀이' : kid ? '부모님용 풀이' : '사주표와 그래프'}</b>${tj ? '음력 달마다 한 장면씩' : kid ? '아이를 이름으로 부르며 풀어요' : '오행·십신·대운을 그림으로'}</li></ul></section>
${faqShown.length ? `<section><h2 class="pz-h">자주 묻는 질문</h2>${faqShown.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>` : ''}
${reu ? reuEnd : ''}
${seoSection(t)}
${extra?.html || ''}
<section class="paper"><h2 style="margin:0 0 8px;font-size:18px">결제 전에 확인해 주세요</h2>${refundNotice()}${sellerInfo()}
<p class="note">${tj ? '토정비결은 태어난 해·달·날로 괘를 뽑아 한 해의 흐름을 살피는 전통 세시 풍속이에요. 토정대사는 토정비결을 풀어 주는 AI 선생님이고 실존 인물 토정 이지함 본인이 아닙니다.' : '전통 명리학을 바탕으로 한 해석입니다. 운의 흐름을 미리 읽어 좋은 기운은 더 살리고, 나쁜 기운은 피해 갈 수 있도록 돕습니다.'}${tj ? '' : ' 선생님은 AI 사주 선생님이고 실제 사람이 아닙니다.'} 의료·법률·투자 조언이 아닙니다.${kid ? ' 아이의 건강·성적·진학을 판정하지 않으며 의료·교육 상담이 아닙니다. 아이의 이름과 생년월일은 보호자(법정대리인)가 직접 입력해 주세요.' : ''}</p></section>
${t.up?.length ? otherTeachers(t.up, '함께 보면 좋은 선생님') : ''}
</div>
<div class="pz-bar noprint" data-pz-bar data-cta-after="${esc(cp.ctaBar && cp.ctaBar.length <= 20 ? cp.ctaBar : '남은 풀이 열기')}"><div><p><b>${esc(name)}</b>${p.career ? `<small>${esc(p.career)}</small>` : ''}</p><button type="button" data-pz-cta${t.soon ? ' disabled' : ''}>${t.soon ? '준비 중이에요' : esc(tj ? '무료로 내 괘 보기' : go)}</button></div></div>`;
  return pageOf({ title, description, path, origin, palette: t.self?.palette, body, ogImage: ogT(origin, t.id), robots: test ? 'noindex, nofollow' : t.soon ? 'noindex, follow' : undefined, keywords: extra?.keywords,
    ld: teacherLd({ origin, t, path, title, description, faq: faqShown, image: ogT(origin, t.id), crumbs: tj ? [['홈', '/'], ['토정비결', '/tojeong']] : null }),
    inlineHeadExtra: `\n<link rel="preload" as="image" href="${teacherPhoto(t)}" fetchpriority="high">${HERO_HEAD}` });
}

/* ---------- 입력 뒤 결과 조각 (POST /api/report/preview, poster:1) ---------- */
const el5 = el => `<div class="el5">${ELEMENTS.map((e, i) => `<div${el[e].pct ? '' : ' class="zero"'}><i style="background:${EL_COLOR[e]}">${'木火土金水'[i]}</i><b>${el[e].pct}%</b>${e} · ${esc(el[e].level)}</div>`).join('')}</div>`;
function summaryCard(t, person, pv) {
  const [y, m, d] = String(person.date).split('-'), age = new Date(Date.now() + 9 * 3600e3).getUTCFullYear() - +y, hour = pv.pillars?.hour?.gz?.[1];
  const who = person.name ? `${esc(person.name)}님` : '손님';
  // 결과 맨 위의 사진은 이 상품의 선생님(손님의 타고난 기질 그림은 1장 안의 작은 표시로만 나온다)
  return `<section class="paper pz-sum"><img class="pz-sum-t" src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="640" height="800" decoding="async"><span class="pz-sum-n">${esc(teacherName(t))} · AI 사주 선생님</span>${esc(person.calendar)} ${y}년 ${m}월 ${d}일${hour ? ` ${hour}시` : pv.pillars ? ' · 태어난 시간 모름' : ''}<br>${age}세${person.gender ? ' ' + esc(person.gender) : ''}<br><b>${who}의 ${esc(t.product)}</b>${pv.meta?.partner ? `<br>상대 ${esc(pv.meta.partner.name || '')} ${esc(pv.meta.partner.ilju)}일주` : ''}</section>`;
}
/** t: 인물, pv: previewOf 결과(사주 상품) 또는 토정 미리보기(pv.html 이 들어 있음), person: 입력한 본인 */
export function posterPreview({ t, plan, pv, person, canBuy, ready = true, test = false, mode = 'js', askOn = true, logged = true, providers = {}, back = '' }) {
  const name = teacherName(t), who = { char: pv.meta?.ilju ? characterOf(pv.meta.ilju) : null, kid: !!pv.kid, name: person.name, partner: pv.meta?.partner ? { char: characterOf(pv.meta.partner.ilju), name: pv.meta.partner.name } : null, teacher: t }, say = x => teacherSay(t, x, teacherPhotoS(t)), my = pv.kid ? '아이' : '나';
  // 미리보기 끝 예고(클리프행어): 실제 2장 첫 두 문장만 보여 주고, 그 아래는 글자가 없는 흐린 줄(본문을 내려보내지 않음) + 이어서 보기
  const cp = posterCopy(t, { chapters: (pv.srcs || []).map(src => ({ src })), price: plan.price }), nm = person.name || '';
  // ⏱️ 120분 무료 전체 풀이(free-trial.js): 단품 미리보기 끝에서 결제 없이 연다. 로그인 전이면 구매 판(로그인 안내)을 연다
  const trial = ready && !test && !pv.tojeong && !pv.html;
  const trialBox = !logged ? `<button type="button" class="pz-go" data-ck-open>${TRIAL_BTN}</button>`
    : `<form class="birth" data-report-order data-trial="1" novalidate style="display:block;margin:0"><input type="checkbox" name="agreeDigital" checked hidden>
<label class="chk agree" style="text-align:left"><input type="checkbox" name="agreeTerms"> <span>[필수] <a href="/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의합니다.</span></label>
<button class="pz-go" type="submit">${TRIAL_BTN}</button><p class="err" role="alert" hidden></p></form>`;
  const cliff = pv.peek?.lines?.length && pv.locked?.length ? `<div class="paper cliff"><p class="cl-e">이어서 · ${esc(pv.peek.title)}</p>
<p class="cl-t">${pv.peek.lines.map(esc).join(' ')}</p>
<div class="cl-blur" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
<p class="cl-h">${esc(fillName(cp.cliff[0] || `${nm ? (pv.kid ? '{{name}}의' : '{{name}}님') + ' 사주로' : '이 사주로'} 엮은 풀이가 이 뒤로 이어져요.`, nm))}</p>${cp.cliff[1] ? `
<p class="cl-s">${esc(fillName(cp.cliff[1], nm))}</p>` : ''}
${trial ? trialBox : ''}<button type="button" class="pz-go"${trial ? ' style="margin-top:10px;background:none;border:1px solid rgba(217,182,106,.6);color:#f6e7bd;box-shadow:none"' : ''} data-ck-open>${canBuy && ready ? (trial ? '구매하고 계속 보기' : '이어서 보기') : '전체 보기 안내'}</button>
<p class="cl-n">${trial ? `무료 전체 풀이는 ${TRIAL_MIN}분 동안 열리고 다운로드는 안 돼요. 계속 보려면 구매해 주세요.` : '이어지는 풀이는 결제 후 열람할 수 있어요. 결제해도 열람 전에는 전액 환불돼요.'}</p></div>` : '';
  const main = pv.html ? `${summaryCard(t, person, pv)}<div class="paper pz-page" style="margin-top:14px">${pv.html}</div>` : `${summaryCard(t, person, pv)}
<h2 class="pz-h">${my}의 사주팔자는?</h2><div class="paper">${pillarsTable(pv.pillars, pv.pillarsB ? '내 사주팔자' : '사주팔자 (사주 원국)')}${pv.pillarsB ? pillarsTable(pv.pillarsB, '상대 사주팔자') : ''}
<p class="note" style="margin:8px 0 0">일주 ${esc(pv.meta.ilju)} · ${pv.kid ? '아이' : '내'} 기질 「${esc(pv.meta.character)}」${pv.meta.noHour ? ' · 태어난 시간을 몰라 시주를 빼고 풀이해요' : ''}${pv.meta.noGender && !pv.pillarsB ? ' · 성별을 고르지 않아 대운은 계산하지 않았어요' : ''}</p></div>
<h2 class="pz-h">${my}의 오행은?</h2><div class="paper">${el5(pv.elements)}${elementBars(pv.elements)}</div>
<h2 class="pz-h">${esc(name)}의 <b>${esc(t.cat)}</b> 미리보기<small>첫 풀이를 무료로 보여 드려요</small></h2>
<div class="paper pz-page">${say(pv.open)}<section class="chap"><h2><i>1장</i>${esc(pv.first.title)} <small style="font-size:12px;color:var(--muted);font-weight:400">무료 공개</small></h2>${charChips(who)}${pv.ziwei ? ziweiBoard(pv.ziwei) : ''}${chapterBody({ src: (pv.srcs || [])[0], title: pv.first.title, sections: pv.first.sections }, who)}${missionCard({ title: pv.first.title, sections: pv.first.sections })}
<p class="lock">✅ 첫 풀이는 여기까지 전체예요. ${trial ? `⏱️ 이어지는 풀이는 ${TRIAL_MIN}분 동안 무료로 볼 수 있어요.` : '🔒 이어지는 풀이는 결제 후 열람할 수 있어요.'}</p></section></div>
${cliff}
${pv.locked.length ? `<div class="paper" style="margin-top:14px"><h3 style="margin:0 0 10px;font-size:17px">${trial ? '이어서 보는 풀이' : '결제하면 이어서 보는 풀이'}</h3>
<ol class="toc lock" start="${pv.locked[0]?.no || 2}" style="counter-reset:t ${(pv.locked[0]?.no || 2) - 1}">${pv.locked.map((ch, i) => { const q = cp.teaserOf((pv.srcs || [])[(ch.no || i + 2) - 1], ch.title); return `<li><b>${esc(ch.title)}</b>${q ? `<small>${esc(q)}</small>` : ''}</li>`; }).join('')}</ol></div>` : ''}
${who.char ? shareBar('preview', { teacher: t, name: pv.kid ? '' : person.name, ilju: who.char.id, elements: pv.elements }) : ''}`;   // 글자 수 대신 그 풀이가 답하는 내용 한 줄(카피의 tocTeasers)
  return `<div class="pz-res" data-poster-ready data-buy="${canBuy && ready ? 1 : 0}">${main}</div>${checkoutSheet({ t, plan, canBuy, ready, test, mode, askOn, payText: cp.ctaPay, know: cp.curious.slice(0, 3).map(x => x.q), logged, providers, back })}`;
}

/* ---------- 결제 화면(판): (로그인) → 상품 고르기 → 결제 금액 → 동의 → 구매하기 ----------
   금액은 이 판 안(상품 줄·결제 금액 내역)에서만 보여 준다. 구매는 로그인한 사람만 할 수 있어서, 로그인 전에는 판을 열면 로그인 안내가 먼저 나온다(금액 없음).
   휴대폰 번호는 받지 않는다. 주문은 회원 계정에 이어져 '내 풀이'에서 다시 볼 수 있다(19차) */
function checkoutSheet({ t, plan, canBuy, ready, test, mode, askOn, payText = '', know = [], logged = true, providers = {}, back = '' }) {
  const name = teacherName(t), packs = packsOf(t), base = needsPartnerProduct(t.id), pc = payCopy();
  const single = payText || `${String(t.product || '').replace(/\s*풀이$/, '')} 풀이 구매하기`;   // 결제 버튼: "○○ 풀이 구매하기"(묶음을 고르면 "<묶음 이름> 구매하기")
  const opt = (o, i) => { const off = (o.listSum || o.price) - o.price, q = askQuota(o.id), n = o.includes?.length || 1;
    return `<label class="ck-opt"><input type="radio" name="plan" value="${esc(o.id)}"${i === 0 ? ' checked' : ''} data-price="${o.price}" data-sum="${o.listSum || o.price}" data-partner="${!base && (o.includes || []).some(needsPartnerProduct) ? 1 : 0}" data-pack="${n > 1 ? 1 : 0}" data-buy="${esc(i === 0 ? single : `사주 풀이 ${n}종 묶음 구매하기`)}">
<span class="t">${i === 1 ? '<i>BEST</i>' : ''}${esc(i === 0 ? `${name} · ${t.product}` : o.name)}</span>
<span class="d">${n > 1 ? `사주 풀이 ${n}종 · 따로 사면 합계 ${won(o.listSum)}` : '사주 풀이 1종'}${askOn ? ` · 선생님께 자유 질문 ${q}회` : ''}</span>
<span class="p">${won(o.price)}${off > 0 ? `<s>${won(o.listSum)}</s>` : ''}</span>${off > 0 ? `<em>${won(off)} 절약</em>` : ''}</label>`; };
  const inner = !canBuy ? '<p class="hint" style="font-size:15px;color:#c9d5ee;margin-top:20px">결제는 준비 중이에요. 열리면 이 자리에서 바로 결제하고 전체 풀이를 볼 수 있어요.</p>'
    : !ready ? '<p class="hint" style="font-size:15px;color:#c9d5ee;margin-top:20px">이 풀이의 전체 글은 준비 중이에요. 준비되면 바로 볼 수 있어요.</p>'
    : !logged ? loginGate({ providers, back, title: `${name}의 ${t.product}` })
    : `<form class="birth" data-report-order data-mode="${esc(mode)}" novalidate style="display:block;margin:0">
${know.length ? `<h3>이 풀이에서 알 수 있는 것</h3><ul class="ck-know">${know.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
<h3>구매 옵션 선택<small>묶음은 단품 합계에서 실제로 깎은 값이에요</small></h3>
${[{ id: plan.id, price: plan.price }, ...packs].map(opt).join('')}
<fieldset class="ck-partner" data-ck-partner hidden><legend>상대 정보 (궁합 풀이에 필요해요)</legend>${personBlockB()}</fieldset>
<h3>결제 금액</h3><dl class="ck-sum"><div><dt>상품 금액</dt><dd data-ck-sum>${won(plan.price)}</dd></div><div class="off"><dt>묶음 할인</dt><dd data-ck-off>-0원</dd></div><div class="tot"><dt>최종 결제 금액</dt><dd data-ck-total>${won(plan.price)}</dd></div></dl>
<h3>안심하고 결제하세요</h3>${trustBlock()}
<h3>동의</h3>
<label class="chk agree"><input type="checkbox" name="agreeDigital"> <span>[필수] 사주 풀이는 결제 후 바로 볼 수 있는 디지털 콘텐츠이며, <b>'사주 풀이 열람하기'를 눌러 내용을 연 뒤에는 청약철회(환불)가 제한</b>된다는 점을 확인했습니다. 열람 전에는 전액 환불됩니다.</span></label>
<label class="chk agree"><input type="checkbox" name="agreeTerms"> <span>[필수] <a href="/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의합니다. ${AGREE_ITEMS}</span></label>
<button class="pz-go" type="submit" style="margin-top:14px" data-ck-pay>${test ? '🧪 테스트 주문 (결제 없이 열람)' : esc(single)}</button><p class="err" role="alert" hidden></p>${pc.reassure ? `
<p class="hint" style="margin-top:8px">${esc(pc.reassure)}</p>` : ''}
${mode === 'js' ? `<p class="hint" style="margin-top:8px">${PAY_NOTE}</p>` : ''}
<div class="paper" style="margin-top:16px">${refundNotice()}${sellerInfo()}</div></form>`;
  return `<div class="ck" id="checkout" hidden role="dialog" aria-modal="true" aria-label="${logged ? '구매하기' : '로그인'}"><div class="ck-in"><div class="ck-top"><button type="button" class="ck-x" data-ck-close aria-label="닫기">←</button><h2>${logged || !canBuy || !ready ? '구매하기' : '로그인하고 구매하기'}</h2></div>${inner}</div></div>`;
}
const personBlockB = () => personBlock('b_');
