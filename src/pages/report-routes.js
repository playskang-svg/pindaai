// AI 사주 선생님·유료 풀이 라우트. worker.js 의 handleRevamp 가 부르고, 해당 없는 주소면 null.
//   화면: /t  /t/<선생님>  /t/today(일광도령 무료)  /t/allinone  /report/add(한 사람 추가)  /report/<주문>  /report/<주문>/<번호>
//   API : POST /api/report/preview · /api/report/order · /api/report/open · /api/teacher/today,  GET /api/report/status
//   결제 통보(/api/pay/feedback)는 worker.js 가 받아 reportFeedback() 으로 넘긴다.
// 판매 스위치: 선생님 페이지와 무료 미리보기는 늘 열려 있고, 결제는 PAYMENT_ENABLED 가 "true" 일 때만 된다.
//   꺼져 있을 때는 테스트 모드(관리자 로그인 또는 ?test=<REPORT_TEST_KEY>)로만 결제 없이 전 흐름을 확인한다.
import { BRAND } from '../brand.js';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { readBirth } from '../ilju/calc.js';
import { sameText } from '../safe.js';
import { readFortune } from '../reading.js';
import { TEACHERS, TODAY, PACKAGE, ADDON, TQA, TOJEONG, findTeacher, teacherName, teacherVideo, needsPartnerProduct, personaId } from './teachers.js';
import { speak, inReport } from './report-tts.js';   // 풀이 음성 듣기(MonoGPT TTS)
import { tojeongPage, tojeongPreviewHtml, tojeongYearHtml, renderTojeongReport, renderTojeongLanding, tojeongPosterExtra } from './tojeong.js';   // 토정비결(토정대사)
import { TJ_YEAR, TJ_YEARS } from './tojeong-lib.js';
import { renderPosterPage, posterPreview } from './poster.js';   // 포스터형 인물 상세 + 입력 뒤 결과 + 결제 판
import { askQuota, askQuotaByPrice } from './report-ask.js';
import { TRIAL_MIN, TRIAL_ASK, TRIAL_KEEP_DAYS, TRIAL_DONE, trialOver } from './free-trial.js';   // ⏱️ 120분 무료 전체 풀이
import { upsellFor, upgradeQuote, upgradeOptions, baitBanners, baitHtml, soldCounts } from './cro.js';   // 결제 전환 기능(docs/revamp/CRO.md)
import { reportStore, cleanPerson, cleanParent, reportsOf, planProducts, isKidProduct, isKidPlan, buildReport, previewOf, newOrderId, orderKey, keyOk, ORDER_ID, needsPartner, keepUntil, teacherLines } from './report-lib.js';
import { renderTeacherList, renderTeacherPage, renderPackagePage, renderAddonPage, renderTodayPage, todayFragment, previewFragment, anonPreviewFragment, renderHub, renderReport, renderReportMessage, mockPayPage, qaItemHtml, renderMyPage, loginGate } from './report-view.js';
import { myCardHtml, cardData } from './card.js';
import { esc } from './layout.js';
import { fill, featuresOf } from '../report/index.js';
import { shareBar } from './share.js';
import { feedbackStore, fbHash, calcSummary, cleanReasons, cleanNote, blockKeysOf } from './feedback.js';   // 장별 의견(19차)   // 결과 공유 버튼(18차)
import { askTeacher, askState, askStore } from './report-ask.js';
import { renderDdiPage, renderDdiDetail, renderTodayAskPage, tqaCta, tqaForm, askToday, todayAskState } from './today.js';   // 띠별 오늘의 운세 + 오늘의 운세 질문권(3회 2,900원)   // 결제자 자유 질문(선생님께 더 물어보기)

const hdr = cache => ({ 'content-type': 'text/html; charset=utf-8', 'cache-control': cache });
const html = (body, status = 200) => new Response(body, { status, headers: { ...hdr('no-store'), 'x-robots-tag': 'noindex' } });
const pub = body => new Response(body, { headers: hdr('public, max-age=300') });   // 선생님 소개 페이지(색인 대상)
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const moved = (to, status = 302) => new Response(null, { status, headers: { location: to, 'cache-control': 'no-store' } });
const msg = (origin, title, text, status = 200, cta = null) => html(renderReportMessage({ origin, title, text, cta }), status);

const hits = new Map();
function limited(ip, max = 60) {
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 600e3);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
/** 비로그인 미리보기 남용 방지(2026-12-14): 같은 IP의 일방향 해시를 D1에 세어 10분에 max번 넘으면 막는다. D1을 못 쓰면 메모리 제한으로 넘긴다 */
async function anonPreviewLimited(env, secret, ip, max = 12) {
  const fallback = () => limited('anon-preview:' + ip, max);
  try {
    if (!env || !env.DB) return fallback();
    const h = fbHash(secret, 'preview:' + (ip || 'unknown')), now = Date.now(), since = now - 600e3;
    await env.DB.prepare('INSERT INTO preview_hits (h, at) VALUES (?, ?)').bind(h, now).run();
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM preview_hits WHERE h = ? AND at > ?').bind(h, since).first();
    if (Math.random() < 0.05) env.DB.prepare('DELETE FROM preview_hits WHERE at < ?').bind(now - 36e5).run().catch(() => {});   // 가끔 오래된 기록 정리
    return Number(row?.n || 0) > max;
  } catch (e) { return fallback(); }
}
async function body(req) {
  const raw = await req.text();
  if (raw.length > 4000) return null;
  try { const o = JSON.parse(raw || '{}'); return o && typeof o === 'object' ? o : null; } catch { return null; }
}

const needsTime = planId => planProducts(planId).some(id => findTeacher(id)?.base === 'ziwei');
// 주문 입력 → 사람 목록. 실패하면 { error }
async function peopleOf(store, secret, plan, b) {
  const a = cleanPerson(b.person);
  if (!a) return { error: 'invalid_birth' };
  if (plan.id === ADDON.id) {
    if (!ORDER_ID.test(String(b.parent || '')) || !keyOk(secret, b.parent, b.pk)) return { error: 'invalid_parent' };
    const parent = await store.get(b.parent);
    if (!parent || parent.state !== 'paid' || parent.planId === ADDON.id || !parent.people) return { error: 'invalid_parent' };
    if (!a.time && needsTime(parent.planId)) return { error: 'time_required' };
    return { people: [a], parent };
  }
  if (!a.time && needsTime(plan.id)) return { error: 'time_required' };   // 자미두수는 태어난 시간이 있어야 명반을 그린다(결제 전에 막는다)
  if (isKidPlan(plan.id)) {   // 자녀 상품: 아이 이름은 필수(글에서 아이를 이름으로 부른다), 부모 정보는 선택(생년월일을 넣으면 결 맞추기 장이 들어감)
    if (!a.name) return { error: 'name_required' };
    const par = cleanParent(b.partner);
    if (par?.error || (par?.date && !feat(par))) return { error: 'invalid_partner_birth' };   // 부모 생년월일을 넣었다면 실제 있는 날짜여야 한다
    return { people: par ? [a, par] : [a], parent: null };
  }
  if (!needsPartner(plan.id)) return { people: [a], parent: null };
  const p = cleanPerson(b.partner);
  return p ? { people: [a, p], parent: null } : { error: 'invalid_partner_birth' };
}
const labelOf = r => isKidProduct(r.product) ? `${r.a.name || '아이'}${r.b?.name ? ` (부모 ${r.b.name})` : ''}` : r.b ? `${r.a.name || '나'} × ${r.b?.name || '상대'}` : `${r.a.name ? r.a.name + '님' : '내 사주'}`;
// 결제 뒤 추가 구매의 바탕: 원래 주문(결제·열람을 마친 일반 주문) + 그 뒤에 추가로 산 것들. owned: 이미 가진 풀이, paid: 거기에 실제로 낸 돈
async function upsellBase(store, id) {
  const base = await store.get(id);
  if (!base || base.state !== 'paid' || !base.people || !base.openedAt || base.planId === ADDON.id || base.data?.add) return null;
  const ups = (await store.children(id)).filter(c => c.data?.add);
  return { base, owned: [...new Set([...planProducts(base.planId), ...ups.flatMap(c => c.data.add)])], paid: base.price + ups.reduce((n, c) => n + c.price, 0) };
}
// 무료 풀이: 이 사람이 다른 무료 풀이에서 이미 AI 질문을 했는지(답이 왔거나 쓰는 중). 무료 풀이의 질문은 한 사람 1개(free-trial.js)
const freeAsked = async (d1, uid, except) => !!uid && !!(await d1.prepare("SELECT 1 FROM report_qa q JOIN report_orders o ON o.id = q.order_id WHERE json_extract(o.data, '$.uid') = ? AND json_extract(o.data, '$.payType') = 'free' AND q.state IN ('ok', 'pending') AND q.order_id != ? LIMIT 1").bind(String(uid), String(except)).first());
const tqaPacks = async (store, root) => [root, ...(await store.children(root.id)).filter(c => c.planId === TQA.id)].filter(o => o.state === 'paid');   // 질문 줄기: 첫 주문 + 추가로 산 주문
const feat = person => { try { return person?.date ? featuresOf(person) : null; } catch { return null; } };
const rich = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(x => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');

/** 페이앱 결제 통보 가운데 풀이 주문(var1 이 R…)을 처리. 사주 풀이 주문이 아니면 null */
// 결제창은 페이앱 JS 방식으로 브라우저가 열기 때문에(금액·상품명이 브라우저를 거침), 통보를 받을 때 주문의 금액과 서명(var2)을 서버 값과 다시 대조한다.
// 맞지 않으면 FAIL → 페이앱은 첫 통보(pay_state=1)에 SUCCESS 를 못 받으면 결제를 진행하지 않는다.
// 선생님 영상(public/video/teacher/<id>.mp4)이 올라와 있는지: 정적 파일에 물어보고 10분 동안 기억한다. 없는 파일은 홈 화면(text/html)이 대신 오므로 content-type 으로 가린다
const videoSeen = new Map();
const SITE_VIDEO = false;   // 사이트에서는 선생님 영상을 쓰지 않는다(영상은 SNS 용, 파일은 그대로 둠). 다시 쓰려면 true
async function hasVideo(env, url, t) {
  if (!SITE_VIDEO || !t || !env.ASSETS) return false;
  const path = teacherVideo(t), c = videoSeen.get(path), now = Date.now();
  if (c && now - c.at < 600e3) return c.ok;
  let ok = false;
  try { const r = await env.ASSETS.fetch(new Request(new URL(path, url), { method: 'HEAD' })); ok = r.ok && /^video\//.test(r.headers.get('content-type') || ''); } catch {}
  videoSeen.set(path, { ok, at: now });
  return ok;
}
/* GA4 purchase 를 셀 수 있는 주문인가(2026-12-14): 페이앱 통보를 서버가 검증(reportFeedback: userid·연동 KEY/VALUE·hash·금액·서명)해 state='paid' 가 된 주문만.
   테스트 주문·120분 무료 풀이(0원)·개발용 가짜 결제는 매출이 아니므로 세지 않는다. */
export const realPaid = o => !!o && o.state === 'paid' && !o.test && !['test', 'mock', 'free'].includes(String(o.data?.payType || ''));
export const payParams = (site, origin, order, key) => ({
  userid: site.payapp.userId, shopname: BRAND, goodname: `${BRAND} ${order.data.planName}`, price: String(order.price), recvphone: '',   // 휴대폰 번호는 우리 화면에서 받지 않는다(19차). 필요하면 구매자가 페이앱 결제창에서 직접 넣는다
  feedbackurl: `${origin}/api/pay/feedback`, returnurl: `${origin}/report/${order.id}?k=${key}`, var1: order.id, var2: key,
  smsuse: 'n', redirectpay: '1', skip_cstpage: 'y', checkretry: 'y',
});
export async function reportFeedback({ env, f, verify, secret, notify = null }) {
  if (!ORDER_ID.test(String(f.var1 || ''))) return null;
  const store = reportStore(env.DB), order = await store.get(f.var1);
  const bad = verify(f, order) || (order.data?.js && !keyOk(secret, order.id, f.var2) ? 'sign' : null);
  if (bad) { console.error('[report] feedback 검증 실패:', bad, f.mul_no); return 'FAIL'; }
  const state = String(f.pay_state), now = new Date().toISOString(), mul = String(f.mul_no || '');
  // JS 방식은 결제창을 열 때마다 페이앱 결제번호(mul_no)가 새로 생긴다. 구매자 휴대폰 번호(recvphone)는 통보에 들어 있어도 저장하지 않는다.
  const other = !!(order.mulNo && mul && String(order.mulNo) !== mul);
  if (state === '1' && (order.state === 'paid' || order.state === 'canceled')) return 'FAIL';   // 이미 끝난 주문에 새 결제요청 → 거절(첫 통보에 SUCCESS 를 못 받으면 페이앱이 결제를 진행하지 않음 = 중복 결제 방지)
  if (order.state === 'paid' && other) {   // 결제된 주문과 다른 결제번호의 통보: 주문 상태는 그대로 둔다
    if (state === '4' && !(order.data.extraPaid || []).includes(mul)) {   // 같은 통보가 여러 번 와도 기록·알림은 한 번
      order.data.extraPaid = [...(order.data.extraPaid || []), mul]; await store.save(order); console.error('[report] 중복 결제 확인 필요:', order.id, mul);
      if (notify && !order.test) { try { notify('duplicate', order, f); } catch (e) { console.error('[notify]', e?.message); } }   // 운영자가 페이앱에서 환불하도록 알림 메일
    }
    return 'SUCCESS';
  }
  const was = order.state, wasPartial = !!order.data.partialCancel;   // 알림은 상태가 바뀐 순간에만 한 번(같은 통보가 여러 번 와도 다시 보내지 않는다)
  Object.assign(order.data, { payType: f.pay_type, lastState: state, lastFeedbackAt: now });
  if (state === '4') { if (order.state !== 'paid') { order.state = 'paid'; order.paidAt = now; order.purgeAt = keepUntil(order, now); } order.mulNo = mul || order.mulNo; }
  else if (['8', '9', '16', '31', '32', '64'].includes(state)) {
    // JS 방식에서 결제 전 요청이 취소·만료된 것은 주문을 닫지 않는다(결제창을 다시 열 수 있게). 결제된 건의 취소만 주문 취소로 처리
    if (order.state === 'paid' || !order.data.js) { order.state = 'canceled'; order.data.canceledAt = now; order.data.cancelMemo = f.cancelmemo || ''; }
  }
  else if (['70', '71'].includes(state)) order.data.partialCancel = true;
  else if (state === '10' && order.state !== 'paid') { order.state = 'pending'; order.mulNo = mul || order.mulNo; }   // 가상계좌 입금 대기
  else if (!order.mulNo) order.mulNo = mul || null;
  await store.save(order);
  const kind = order.state === 'paid' && was !== 'paid' ? (order.data?.add || order.planId === ADDON.id ? 'add' : 'paid') : order.state === 'canceled' && was === 'paid' ? 'refund' : order.data.partialCancel && !wasPartial ? 'partial' : '';
  if (kind && notify && !order.test) { try { notify(kind, order, f); } catch (e) { console.error('[notify]', e?.message); } }   // 운영자 알림 메일(notify.js). 실패해도 결제 처리와 무관
  return 'SUCCESS';
}

export async function handleReport({ req, env, ctx, url, origin, secret, site }) {
  const p = url.pathname, m = req.method;
  if (!/^\/(t|report|tojeong|my|today)(\/|$)/.test(p) && !p.startsWith('/api/report/') && p !== '/api/teacher/today') return null;
  const plans = site.plans;
  const keyGiven = v => String(site.testKey || '').length >= 8 && sameText(v, site.testKey);
  const testOf = async v => keyGiven(v) || !!(await site.isAdmin());
  const store = env.DB ? reportStore(env.DB) : null;

  /* ----- API ----- */
  if (p === '/api/teacher/today') {   // 일광도령 무료: 로그인한 사람에게 오늘의 운세 + 내 타고난 기질
    if (m !== 'POST') return json(404, { error: 'not_found' });
    if (limited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: 'too_many' });
    const user = await site.user();
    if (!user) return json(401, { error: 'login_required' });
    const b = await body(req), r = b && readBirth(b.person || b);
    if (!r || r.error) return json(422, { error: 'invalid_birth' });
    const birth = cleanPerson(b.person || b);
    const fortune = readFortune({ profile: { date: birth.date, calendar: birth.calendar, time: birth.time }, question: '오늘의 운세를 봐줘' });
    const tl = teacherLines(TODAY), vars = { name: user.name || '', charName: r.char.name, ilju: r.char.ko, teacher: teacherName(TODAY), product: TODAY.product };
    const test = await testOf(b.test), cta = tqaCta({ canBuy: site.payOn || test, askOn: !!site.ai?.key, mode: test ? 'test' : site.payapp.enabled ? 'js' : 'mock', test });
    const banners = baitBanners(feat(birth), { name: user.name || '', hasChild: b.hasChild === true }).map(baitHtml);   // 무료 미끼: 그 사람 계산값이 조건에 맞는 유료 풀이만, 근거와 함께
    return json(200, { ok: true, card: cardData(r), html: todayFragment({ banners, open: fill(tl.open[0], vars), close: fill(tl.close[0], vars),
      fortune: fortune.error ? '<p>오늘의 운세를 계산하지 못했어요. 생년월일을 다시 확인해 주세요.</p>' : rich(fortune.reply), cardHtml: myCardHtml(r), cta, share: shareBar('today', { ilju: r.char.id, elements: r.elements, name: user.name || '' }) }) });
  }
  if (p.startsWith('/api/report/')) {
    if (m === 'GET' && p === '/api/report/status') {
      const id = url.searchParams.get('id') || '';
      if (!ORDER_ID.test(id) || !keyOk(secret, id, url.searchParams.get('k'))) return json(404, { error: 'not_found' });
      const o = await store.get(id);
      return o ? json(200, { state: o.state, opened: !!o.openedAt }) : json(404, { error: 'not_found' });
    }
    if (m === 'POST' && p === '/api/report/tts') {   // 풀이 음성 듣기: 결제하고 열람한 주문의 풀이 글만, 그 선생님 목소리로(문단마다 요청이 많아 한도를 따로 둔다)
      if (!site.tts?.key && !site.tts?.el) return json(503, { error: 'tts_off' });
      if (limited('tts:' + (req.headers.get('cf-connecting-ip') || ''), 600)) return json(429, { error: 'too_many' });
      const b = await body(req), no = Number(b?.no) || 1, text = String(b?.t || '');
      if (!b || !ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      if (!text.trim() || text.length > 400) return json(400, { error: 'bad_request' });
      const o = await store.get(b.id);
      if (!o || o.state !== 'paid' || !o.people || !o.openedAt) return json(409, { error: 'not_open' });
      if (trialOver(o)) return json(403, { error: 'trial_over' });
      const parent = o.parentId ? await store.get(o.parentId) : null, list = reportsOf(o, parent);
      if (!Number.isInteger(no) || !list[no - 1]) return json(409, { error: 'not_open' });
      const rep = await store.cacheGet(o.id, no - 1) || buildReport(list[no - 1], new Date(o.openedAt));
      if (!rep || rep.error) return json(409, { error: 'not_open' });
      if (!inReport(rep, text)) return json(403, { error: 'not_in_report' });
      const t = findTeacher(rep.product), res = await speak({ key: site.tts.key, base: site.tts.base, el: site.tts.el, teacherId: t ? personaId(t) : '', text, ctx }).catch(e => (console.error('[tts]', e.message), null));
      return res || json(502, { error: 'tts_failed' });
    }
    if (m !== 'POST') return json(404, { error: 'not_found' });
    if (limited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: 'too_many' });
    const b = await body(req);
    if (!b) return json(400, { error: 'bad_request' });

    if (p === '/api/report/purchased') {   // GA4 purchase 를 화면이 실제로 보낸 뒤 남기는 확인(같은 주문이 두 번 세어지지 않게). 결제를 서버가 확인한 주문만
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const o = await store.get(b.id);
      if (!o || !realPaid(o)) return json(409, { error: 'not_paid' });
      if (!o.data.gaBuyAck) { o.data.gaBuyAck = new Date().toISOString(); await store.save(o); }
      return json(200, { ok: true });
    }

    if (p === '/api/report/open') {
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const o = await store.get(b.id);
      if (!o || o.state !== 'paid' || !o.people) return json(409, { error: 'not_paid' });
      if (trialOver(o)) return json(403, { error: 'trial_over' });
      const parent = o.parentId ? await store.get(o.parentId) : null, now = new Date(o.openedAt || Date.now());
      const list = reportsOf(o, parent);
      if (!o.openedAt) {   // 처음 여는 순간 풀이를 만들어 저장해 둔다 (다시 열 때 같은 내용)
        const reps = list.map(r => buildReport(r, now));
        if (!reps.length || reps.some(r => r.error)) return json(422, { error: 'build_failed' });
        await Promise.all(reps.map((rep, i) => store.cachePut(o.id, i, rep)));
        o.openedAt = now.toISOString(); await store.save(o);
        // 블록 노출 수(장별 의견 집계의 분모). 표가 아직 없어도 열람은 그대로 된다
        const shown = feedbackStore(env.DB).shown([...new Set(reps.flatMap(blockKeysOf))], o.test ? 1 : 0).catch(e => console.error('[feedback] 노출 수 기록 실패:', e.message));
        if (ctx?.waitUntil) ctx.waitUntil(shown); else await shown;
      }
      return json(200, { ok: true, url: `/report/${o.id}${list.length === 1 ? '/1' : ''}?k=${b.k}` });
    }

    if (p === '/api/report/feedback') {   // 장 끝 의견(👍/👎): 결제하고 열람한 주문만. 주문번호는 일방향 변환값으로만 남긴다
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const o = await store.get(b.id), no = Number(b.no) || 1, chNo = Number(b.ch), vote = Number(b.vote) === 1 ? 1 : Number(b.vote) === -1 ? -1 : 0;
      if (!o || o.state !== 'paid' || !o.people || !o.openedAt) return json(409, { error: 'not_open' });
      if (!vote || !Number.isInteger(chNo)) return json(400, { error: 'bad_request' });
      const parent = o.parentId ? await store.get(o.parentId) : null, list = reportsOf(o, parent);
      if (!Number.isInteger(no) || !list[no - 1]) return json(409, { error: 'not_open' });
      let rep = await store.cacheGet(o.id, no - 1);
      if (!rep || !blockKeysOf(rep).length) rep = buildReport(list[no - 1], new Date(o.openedAt));   // 예전에 저장한 풀이에는 블록 키가 없다 → 같은 시각 기준으로 다시 엮어 키를 얻는다
      const ch = rep && !rep.error ? rep.chapters.find(c => c.no === chNo) : null;
      if (!ch || rep.product === TOJEONG.id) return json(400, { error: 'bad_request' });
      try {
        await feedbackStore(env.DB).vote({ hash: fbHash(secret, o.id), product: rep.product, chapter: chNo, src: ch.src || '', blocks: [...new Set(ch.sections.map(s => s.k).filter(Boolean))],
          calc: calcSummary(feat(list[no - 1].a)?.keys), vote, reasons: cleanReasons(b.reasons), note: cleanNote(b.note), test: o.test ? 1 : 0 });
      } catch (e) { console.error('[feedback] 저장 실패:', e.message); return json(503, { error: 'feedback_off' }); }   // report_feedback 표가 아직 없을 때 등
      return json(200, { ok: true });
    }

    if (p === '/api/report/claim') {   // 로그인 전에 구매한 주문을 내 계정에 잇는다(재열람 링크를 가진 사람만). 이미 다른 계정에 이어진 주문은 바꾸지 않는다
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const me = await site.user(); if (!me) return json(401, { error: 'login_required' });
      const o = await store.get(b.id);
      if (!o || o.state !== 'paid') return json(409, { error: 'not_paid' });
      if (o.data.uid && o.data.uid !== me.id) return json(409, { error: 'claimed' });
      if (!o.data.uid) { o.data.uid = me.id; await store.save(o); }
      return json(200, { ok: true });
    }

    if (p === '/api/report/ask') {   // 결제자 자유 질문: 결제를 마치고 열람한 주문만, 주문 1건당 3개(올인원 5개)
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const o = await store.get(b.id), no = Number(b.no) || 1;
      if (o && o.planId === TQA.id) {   // 오늘의 운세 질문권: 같은 줄기(첫 주문)의 문답에 쌓고, 앞 대화를 이어서 답한다
        const root = o.state === 'paid' ? (o.parentId ? await store.get(o.parentId) : o) : null;
        if (!root || !root.people) return json(409, { error: 'not_open' });
        let res;
        try { res = await askToday({ d1: env.DB, root, packs: await tqaPacks(store, root), question: b.q, ai: site.ai }); }
        catch (e) { console.error('[today-ask] 처리 실패:', e.message); return json(503, { error: 'ai_off' }); }
        if (res.status !== 200) return json(res.status, { error: res.error, left: res.left });
        return json(200, { ok: true, left: res.left, quota: res.quota, html: qaItemHtml(TODAY, res.item, res.item.n) });
      }
      if (!o || o.state !== 'paid' || !o.people || !o.openedAt) return json(409, { error: 'not_open' });
      const parent = o.parentId ? await store.get(o.parentId) : null, list = reportsOf(o, parent);
      if (!Number.isInteger(no) || !list[no - 1]) return json(409, { error: 'not_open' });
      let rep = await store.cacheGet(o.id, no - 1);
      if (!rep) rep = buildReport(list[no - 1], new Date(o.openedAt));
      if (!rep || rep.error) return json(409, { error: 'not_open' });
      if (trialOver(o)) return json(403, { error: 'trial_over' });
      if (o.data?.payType === 'free' && await freeAsked(env.DB, o.data.uid, o.id)) return json(403, { error: 'free_ask_used', left: 0 });
      let res;
      try { res = await askTeacher({ d1: env.DB, order: o, list, rep, no, question: b.q, ai: site.ai }); }
      catch (e) { console.error('[ask] 처리 실패:', e.message); return json(503, { error: 'ai_off' }); }   // report_qa 표가 아직 없을 때 등
      if (res.status !== 200) return json(res.status, { error: res.error, left: res.left });
      const st = await askState(env.DB, o, no - 1);
      return json(200, { ok: true, left: res.left, quota: res.quota, html: qaItemHtml(findTeacher(rep.product), res.item, st?.items.length || 1) });
    }

    // 주문 저장 → 테스트는 바로 결제 완료, 아니면 결제창에 넘길 값(또는 개발용 가짜 결제창)
    const place = async (order, test, iso) => {
      const key = orderKey(secret, order.id), link = `${origin}/report/${order.id}?k=${key}`;
      if (ctx) ctx.waitUntil(Promise.all([store.purge(iso).catch(e => console.error('[report] purge', e)), askStore(env.DB).purge(iso).catch(e => console.error('[ask] purge', e.message)), feedbackStore(env.DB).purge(iso).catch(() => {})]));
      if (test) {   // 테스트 모드: 결제 없이 결제 완료 상태로
        Object.assign(order, { state: 'paid', paidAt: iso }); order.data.payType = 'test'; order.purgeAt = keepUntil(order, iso);
        await store.save(order);
        return json(200, { ok: true, test: true, id: order.id, k: key, url: `/report/${order.id}?k=${key}` });
      }
      order.purgeAt = keepUntil(order, iso);
      if (site.payapp.enabled) {   // 페이앱 JS 방식: 주문은 서버가 만들고(가격은 서버 값), 결제창에 넘길 값도 서버가 정해 내려준다
        order.data.js = 1;
        await store.save(order);
        return json(200, { ok: true, id: order.id, k: key, url: `/report/${order.id}?k=${key}`, pay: payParams(site, origin, order, key) });
      }
      order.data.mock = true; order.data.payurl = `/report/${order.id}/mockpay?k=${key}`;   // 결제는 켜졌는데 페이앱 키가 없을 때(개발용)
      await store.save(order);
      return json(200, { ok: true, id: order.id, k: key, payurl: order.data.payurl });
    };

    if (b.from) {   // 결제 뒤 추가 구매(업셀): 사람은 원래 주문 그대로, 값은 서버가 다시 계산한다(단품은 제값, 묶음은 묶음가 − 이미 낸 돈)
      if (p !== '/api/report/order' || !ORDER_ID.test(String(b.from)) || !keyOk(secret, b.from, b.fk)) return json(404, { error: 'not_found' });
      const up = await upsellBase(store, b.from);
      if (!up) return json(409, { error: 'invalid_parent' });
      const { base } = up, q = upgradeQuote(String(b.plan || ''), up.owned, up.paid), plan = plans.find(x => x.id === b.plan), test = !!base.test;
      if (!q || !plan) return json(400, { error: 'unknown_plan' });
      if (!test && !site.payOn) return json(403, { error: 'not_on_sale' });
      if (!b.agreeDigital || !b.agreeTerms) return json(400, { error: 'agree_required' });
      const people = [base.people[0]];
      if (q.add.some(needsPartnerProduct)) {   // 궁합 계열을 더할 때: 원래 주문에 상대가 있으면 그 사람, 없으면 새로 받는다
        const partner = planProducts(base.planId).some(needsPartnerProduct) && base.people[1]?.date ? base.people[1] : cleanPerson(b.partner);
        if (!partner) return json(422, { error: 'invalid_partner_birth' });
        people[1] = partner;
      } else if (q.add.some(isKidProduct) && isKidPlan(base.planId) && base.people[1]) people[1] = base.people[1];
      const buyer = await site.user();   // 구매는 로그인한 사람만(19차). 테스트 주문은 예외
      if (!buyer && !test) return json(401, { error: 'login_required' });
      const now = new Date(), iso = now.toISOString();
      const order = { id: newOrderId(), planId: plan.id, state: 'requested', price: q.price, test, createdAt: iso, people, parentId: base.id,
        data: { planName: `${q.add.map(id => findTeacher(id)?.product || id).join(' + ')} (추가 구매)`, add: q.add, from: base.id, pack: q.pack || 0, ask: askQuotaByPrice(q.price), agreedAt: iso, ...(buyer ? { uid: buyer.id } : {}) } };
      const reps = reportsOf(order, base).map(r => buildReport(r, now)), bad = reps.find(r => r.error);
      if (!reps.length || bad) return json(422, { error: bad?.error || 'build_failed' });
      if (reps.some(r => r.tj?.fallback)) return json(409, { error: 'not_ready' });
      return place(order, test, iso);
    }

    const plan = plans.find(x => x.id === b.plan);
    if (!plan) return json(400, { error: 'unknown_plan' });
    if (plan.id === TQA.id) {   // 오늘의 운세 질문권: 풀이 조립 없이 사람 한 명 + 질문 3회. thread 가 있으면 이미 가진 질문 줄기에 3회를 더한다
      if (p !== '/api/report/order') return json(404, { error: 'not_found' });
      let test = await testOf(b.test);
      const buyer = await site.user();
      if (!test && !site.payOn) return json(403, { error: 'not_on_sale' });
      if (!b.agreeDigital || !b.agreeTerms) return json(400, { error: 'agree_required' });
      if (!buyer && !test) return json(401, { error: 'login_required' });
      let people, parentId = null;
      if (b.thread) {
        const root = ORDER_ID.test(String(b.thread)) && keyOk(secret, b.thread, b.tk) ? await store.get(b.thread) : null;
        if (!root || root.state !== 'paid' || root.planId !== TQA.id || root.parentId || !root.people) return json(409, { error: 'invalid_parent' });
        people = root.people; parentId = root.id; test = !!root.test;
      } else {
        const a = cleanPerson(b.person);
        if (!a || !feat(a)) return json(422, { error: 'invalid_birth' });
        people = [a];
      }
      const iso = new Date().toISOString();
      const order = { id: newOrderId(), planId: TQA.id, state: 'requested', price: plan.price, test, createdAt: iso, people, parentId,
        data: { planName: plan.name, ask: TQA.ask, agreedAt: iso, ...(buyer ? { uid: buyer.id } : {}) } };
      return place(order, test, iso);
    }
    const test = await testOf(b.test), canBuy = site.payOn || test;
    const buyer = await site.user(), logged = !!buyer || test;   // 구매는 로그인한 사람만(19차). 미리보기는 누구나
    const back = (() => { try { const r = new URL(req.headers.get('referer') || '', origin); return r.pathname.startsWith('/') && !r.pathname.startsWith('//') ? r.pathname + r.search : '/t'; } catch { return '/t'; } })();   // 로그인 뒤 돌아올 화면
    if (plan.id === TOJEONG.id && p === '/api/report/preview' && b.year && +b.year !== TJ_YEAR) {   // 년도별 토정비결(2026·2028)은 무료 보기만 (유료 상품은 2027년)
      const a = cleanPerson(b.person), h = a && TJ_YEARS.includes(+b.year) ? tojeongYearHtml(a, +b.year) : null;
      return h ? json(200, { ok: true, html: h }) : json(422, { error: 'invalid_birth' });
    }
    const who = await peopleOf(store, secret, plan, b);
    if (who.error) return json(422, { error: who.error });
    const now = new Date(), iso = now.toISOString();
    const order = { id: newOrderId(), planId: plan.id, state: 'requested', price: plan.price, test, createdAt: iso, people: who.people, parentId: who.parent?.id || null, data: { planName: plan.name, ask: askQuota(plan.id) } };   // ask: 이 주문의 자유 질문 횟수(결제 금액 기준, report-ask.js)
    const reps = reportsOf(order, who.parent).map(r => buildReport(r, now));
    if (!reps.length) return json(422, { error: 'invalid_parent' });
    const failed = reps.find(r => r.error);
    if (failed) return json(422, { error: failed.error });
    const ready = !reps.some(r => r.tj?.fallback);   // 토정비결: 괘 글이 아직 없는 괘는 무료 보기만 되고 판매하지 않는다

    if (p === '/api/report/preview' && !logged) {   // 비로그인 부분 미리보기(2026-12-14 대표님 결정): 사주팔자·오행·첫 문단 한 줄만, 자세한 풀이와 결제는 로그인
      if (await anonPreviewLimited(env, secret, req.headers.get('cf-connecting-ip') || '', 12)) return json(429, { error: 'too_many' });   // 같은 IP 10분에 12번까지(정상 사용자는 걸리지 않음)
      const pvs = reps.map(previewOf).map(pv => pv.tojeong
        ? { ...pv, html: tojeongPreviewHtml({ ...pv, tojeong: { ...pv.tojeong, head: Array.isArray(pv.tojeong.head) ? pv.tojeong.head.slice(0, 1) : pv.tojeong.head } }, { free: true, login: true }) }
        : pv);
      return json(200, { ok: true, partial: 1, html: anonPreviewFragment({ plan, previews: pvs, providers: site.providers, back }) });
    }

    if (p === '/api/report/preview' && b.poster && reps.length === 1 && !who.parent) {   // 포스터형 상세: 요약 → 사주표 → 오행 → 1장 미리보기 + 결제 판
      const pv0 = previewOf(reps[0]), pv = pv0.tojeong ? { ...pv0, html: tojeongPreviewHtml(pv0) } : pv0;
      return json(200, { ok: true, poster: 1, html: posterPreview({ t: findTeacher(plan.id), plan, pv, person: who.people[0], canBuy, ready, test, mode: test ? 'test' : site.payapp.enabled ? 'js' : 'mock', askOn: !!site.ai?.key, logged, providers: site.providers, back }) });
    }
    if (p === '/api/report/preview') {   // 무료 미리보기는 판매 스위치와 관계없이 열려 있음 (결제 칸만 달라짐)
      return json(200, { ok: true, html: previewFragment({ plan, previews: reps.map(previewOf).map(pv => (pv.tojeong ? { ...pv, html: tojeongPreviewHtml(pv) } : pv)), canBuy: canBuy && ready, test, parent: !!who.parent, mode: test ? 'test' : site.payapp.enabled ? 'js' : 'mock', askOn: !!site.ai?.key, logged, providers: site.providers, back }) });
    }
    if (p === '/api/report/order' && b.trial) {   // ⏱️ 120분 무료 전체 풀이(free-trial.js): 단품만, 로그인한 사람이 한 번
      if (who.parent || plan.id === TOJEONG.id || plan.id === ADDON.id || planProducts(plan.id).length !== 1) return json(400, { error: 'unknown_plan' });
      if (!ready) return json(409, { error: 'not_ready' });
      if (!b.agreeTerms) return json(400, { error: 'agree_required' });
      if (!buyer) return json(401, { error: 'login_required' });
      if ((await store.byUser(buyer.id)).some(o => o.data?.payType === 'free')) return json(409, { error: 'trial_used' });   // 한 사람 한 번(2026-12-01 사용자: 상품마다가 아니라 한 번만)
      if (limited('trial:' + (req.headers.get('cf-connecting-ip') || ''), 30)) return json(429, { error: 'too_many' });
      Object.assign(order, { state: 'paid', paidAt: iso, price: 0, test: false, purgeAt: new Date(now.getTime() + TRIAL_KEEP_DAYS * 864e5).toISOString() });
      Object.assign(order.data, { payType: 'free', listPrice: plan.price, ask: TRIAL_ASK, freeUntil: new Date(now.getTime() + TRIAL_MIN * 60e3).toISOString(), agreedAt: iso, uid: buyer.id });
      await store.save(order);
      const key = orderKey(secret, order.id);
      return json(200, { ok: true, trial: true, id: order.id, k: key, url: `/report/${order.id}?k=${key}` });
    }
    if (p === '/api/report/order') {
      if (!canBuy) return json(403, { error: 'not_on_sale' });
      if (!ready) return json(409, { error: 'not_ready' });
      if (!b.agreeDigital || !b.agreeTerms) return json(400, { error: 'agree_required' });
      if (!logged) return json(401, { error: 'login_required' });
      order.data.agreedAt = iso; if (buyer) order.data.uid = buyer.id;   // 주문을 회원 계정에 잇는다(내 풀이). 휴대폰 번호는 받지도 저장하지도 않는다
      return place(order, test, iso);
    }
    return json(404, { error: 'not_found' });
  }

  /* ----- 화면 ----- */
  if (m !== 'GET' && m !== 'HEAD' && !(m === 'POST' && /\/mockpay$/.test(p))) return null;
  const tk = url.searchParams.get('test'), testKey = keyGiven(tk) ? tk : '';

  if (p === '/my' || p === '/my/') {   // 내 풀이(19차): 로그인한 사람의 구매 풀이 목록. 재열람 링크 없이도 다시 볼 수 있다
    if (p !== '/my') return moved('/my', 301);
    const me = await site.user();
    const rows = me && store ? await store.byUser(me.id).catch(e => { console.error('[my]', e.message); return []; }) : [];
    const byId = new Map(rows.map(o => [o.id, o]));
    const items = await Promise.all(rows.map(async o => { const parent = o.parentId ? byId.get(o.parentId) || await store.get(o.parentId).catch(() => null) : null; let list = []; try { list = o.people ? reportsOf(o, parent) : []; } catch { list = []; }
      return { id: o.id, k: orderKey(secret, o.id), name: o.data?.add ? o.data.planName : plans.find(x => x.id === o.planId)?.name || '사주 풀이', who: o.people?.[0]?.name || '', paidAt: o.paidAt || o.createdAt, opened: !!o.openedAt, gone: !o.people, test: !!o.test, products: list.map(r => r.product), free: o.data?.payType === 'free', until: o.data?.freeUntil || '', over: trialOver(o) }; }));
    return html(renderMyPage({ origin, user: me, providers: site.providers, items }));
  }
  if (p === '/t/' || p === '/report' || p === '/report/' || p === '/report/preview') return moved('/t' + (testKey ? '?test=' + encodeURIComponent(testKey) : ''), p === '/t/' ? 301 : 302);
  const sold = () => soldCounts(store, planProducts);   // 인물별 실제 결제 건수(10분 기억). 30건 이상인 인물에만 보인다
  if (p === '/t') { const test = testKey || await site.isAdmin(); return test ? html(renderTeacherList({ origin, test: true, sold: await sold() })) : pub(renderTeacherList({ origin, sold: await sold() })); }
  if (p === '/tojeong' || p.startsWith('/tojeong/')) {   // 토정비결: 2027 무료 보기, 년도별, 띠별, 144괘 상세
    const test = !!testKey || await site.isAdmin();
    if (p === '/tojeong') return (test ? html : pub)(renderPosterPage({ origin, t: TOJEONG, test, testKey, path: '/tojeong', extra: tojeongPosterExtra(), sold: await sold() }));   // 토정대사 포스터형 상세
    const r = tojeongPage(p, { origin, test, testKey });
    if (r.redirect) return moved(r.redirect, 301);
    if (r.notFound) return msg(origin, '페이지를 찾을 수 없어요', '주소를 다시 확인해 주세요.', 404);
    return (test || !r.index ? html : pub)(r.body);
  }
  if (p === '/today' || p.startsWith('/today/')) {   // 띠별 오늘의 운세(공개). 한국 시간 0시에 바뀐다
    if (p === '/today/') return moved('/today', 301);
    const now = new Date(), page = p === '/today' ? renderDdiPage({ origin, now }) : renderDdiDetail({ origin, id: decodeURIComponent(p.slice(7)), now });
    return page ? pub(page) : msg(origin, '페이지를 찾을 수 없어요', '주소를 다시 확인해 주세요.', 404);
  }
  const tm = p.match(/^\/t\/([^/]{1,120})\/?$/);   // 한글 이름 주소(/t/연화보살)는 인코딩하면 60자를 넘는다
  if (tm) {
    const test = !!testKey || await site.isAdmin();
    if (tm[1] === PACKAGE.id) return (test ? html : pub)(renderPackagePage({ origin, test, testKey }));
    if (/^(hanyang|한양\s*서생)$/.test(decodeURIComponent(tm[1]))) return moved('/tojeong', 301);   // 한양 서생은 없앴다(토정비결은 토정대사 한 명). 옛 주소는 토정비결로
    const t = findTeacher(tm[1]);
    if (!t) return msg(origin, '선생님을 찾을 수 없어요', '주소가 바뀌었거나 잘못 입력됐을 수 있어요.', 404);
    if (p !== `/t/${t.id}`) return moved(`/t/${t.id}`, 301);   // 천간 글자·호칭·끝 슬래시 → 대표 주소
    if (t.id === TOJEONG.id) return moved('/tojeong', 301);
    if (t.free) return html(renderTodayPage({ origin, user: await site.user(), providers: site.providers, video: await hasVideo(env, url, t) }));
    return (test ? html : pub)(renderPosterPage({ origin, t, test, testKey, sold: await sold() }));   // 포스터형 상세(기존 9명 + 신규 인물)
  }
  if (p === '/report/add') {
    const pid = url.searchParams.get('parent') || '', pk = url.searchParams.get('pk') || '';
    const po = ORDER_ID.test(pid) && keyOk(secret, pid, pk) && store ? await store.get(pid) : null;
    if (!po || po.state !== 'paid' || po.planId === ADDON.id) return moved('/t');
    return html(renderAddonPage({ origin, parent: { id: pid, k: pk }, parentPlan: plans.find(x => x.id === po.planId), test: po.test, testKey }));
  }

  const om = p.match(/^\/report\/(R[A-Za-z0-9]{21})(?:\/(\d{1,2}|mockpay))?$/);
  if (!om) return msg(origin, '페이지를 찾을 수 없어요', '주소를 다시 확인해 주세요.', 404);
  const id = om[1], k = url.searchParams.get('k') || '';
  const order = keyOk(secret, id, k) && store ? await store.get(id) : null;
  if (!order) return msg(origin, '주문을 찾을 수 없어요', '링크가 잘렸거나 잘못 복사됐을 수 있어요. 구매할 때 받은 재열람 링크를 다시 확인해 주세요.', 404);
  const plan = plans.find(x => x.id === order.planId), hub = `/report/${id}?k=${k}`;
  if (trialOver(order)) { const tt = findTeacher(order.planId); return msg(origin, '⏱️ 무료 열람 시간이 끝났어요', `${TRIAL_MIN}분 무료 전체 풀이가 끝났어요. 계속 보려면 구매해 주세요. 입력한 생년월일은 그대로 이어져요.`, 200, tt ? { href: `/t/${tt.id}#start`, label: '구매하고 계속 보기' } : null); }

  if (om[2] === 'mockpay') {   // 개발용 테스트 결제창 (결제가 켜져 있고 페이앱 키가 없을 때만)
    if (!order.data.mock || !site.payOn || site.payapp.enabled) return msg(origin, '페이지를 찾을 수 없어요', '주소를 다시 확인해 주세요.', 404);
    if (m === 'POST' && order.state !== 'paid') { const iso = new Date().toISOString(); Object.assign(order, { state: 'paid', paidAt: iso }); order.data.payType = 'mock'; order.purgeAt = keepUntil(order, iso); await store.save(order); }
    return m === 'POST' ? moved(hub) : html(mockPayPage(order, plan, k));
  }
  if (order.planId === TQA.id && order.state === 'paid' && !om[2]) {   // 오늘의 운세 질문권: 열람 단계 없이 바로 질문 화면
    const root = order.parentId ? await store.get(order.parentId) : order;
    if (!root?.people) return msg(origin, '재열람 기간이 지났어요', '보관 기간이 지나 질문과 답변, 입력 정보를 삭제했어요. 주문·결제 기록만 남아 있어요.');
    const packs = await tqaPacks(store, root), st = await todayAskState(env.DB, root, packs).catch(e => { console.error('[today-ask] 문답을 읽지 못함:', e.message); return null; });
    if (!st) return msg(origin, '질문 화면을 열지 못했어요', '잠시 뒤 다시 열어 주세요. 계속 안 되면 화면 아래 판매자 정보의 연락처로 알려 주세요.', 503);
    const canBuy = site.payOn || order.test, mode = order.test ? 'test' : site.payapp.enabled ? 'js' : 'mock';
    const more = canBuy ? tqaForm({ mode, test: !!order.test, thread: root.id, tk: orderKey(secret, root.id), label: `질문 ${TQA.ask}회 더 받기 · ${TQA.price.toLocaleString('ko-KR')}원` }) : '<p class="hint">질문 구매는 준비 중이에요.</p>';
    const purchase = realPaid(order) && !order.data?.gaBuyAck ? { transaction_id: order.id, value: order.price, currency: 'KRW',
      items: [{ item_id: order.planId, item_name: String(order.data?.planName || plan?.name || '사주 풀이'), price: order.price, quantity: 1 }] } : null;   // 질문권도 실제 결제 상품이다
    return html(renderTodayAskPage({ origin, id, k, ask: { ...st, on: !!site.ai?.key }, more, name: root.people[0].name, purchase }));
  }
  const parent = order.parentId ? await store.get(order.parentId) : null;
  const list = order.people ? reportsOf(order, parent) : [];

  if (om[2]) {   // 사주 풀이 한 편
    const n = +om[2];
    if (order.state !== 'paid' || !order.people || !order.openedAt || !list[n - 1]) return moved(hub);
    let rep = order.test && url.searchParams.has('refresh') ? null : await store.cacheGet(id, n - 1);
    if (!rep) {   // 저장해 둔 결과가 없으면(또는 테스트 주문의 새로 만들기) 처음 연 시각 기준으로 다시 만든다
      rep = buildReport(list[n - 1], new Date(order.openedAt));
      if (rep.error) return msg(origin, '사주 풀이를 만들지 못했어요', '문의 주시면 바로 확인해 드릴게요.', 500);
      await store.cachePut(id, n - 1, rep);
    }
    // 사주 풀이 끝: 이어서 볼 선생님 2명(그 사람 계산값으로 이유를 고름) + 가족·자녀 추가 권유
    const tRep = findTeacher(rep.product), baseOrder = order.data?.add ? parent : order.planId === ADDON.id ? null : order;
    const end = { rec: tRep ? upsellFor(tRep, feat(list[n - 1].a), [...planProducts(order.planId), ...(order.data?.add || []), ...planProducts(parent?.planId || '')], list[n - 1].a?.name) : [],
      more: baseOrder && (site.payOn || order.test) ? `/report/${baseOrder.id}?k=${orderKey(secret, baseOrder.id)}#more` : '',
      addon: baseOrder && (site.payOn || order.test) ? `/report/add?parent=${baseOrder.id}&pk=${orderKey(secret, baseOrder.id)}${order.test && site.testKey ? '&test=' + encodeURIComponent(String(site.testKey)) : ''}` : '', kid: !!rep.kid,
      name: list[n - 1].a?.name || '', kind: rep.kid ? 'child' : rep.product === TOJEONG.id ? 'tojeong' : needsPartnerProduct(rep.product) ? 'gunghap' : /신년/.test(tRep?.cat || '') || rep.product === 'y2027' ? 'y2027' : '' };
    const fbv = rep.product === TOJEONG.id ? null : await feedbackStore(env.DB).mine(fbHash(secret, id), rep.product).catch(() => null);   // 표가 없으면 null → 의견 버튼을 숨김
    const ask = await askState(env.DB, order, n - 1);
    if (ask && order.data?.payType === 'free' && ask.left > 0 && await freeAsked(env.DB, order.data.uid, order.id).catch(() => false)) Object.assign(ask, { left: 0, done: TRIAL_DONE });   // 선생님께 더 물어보기: 지금까지의 문답과 남은 횟수 (표가 없으면 null → 칸을 숨김)
    return html((rep.product === TOJEONG.id ? renderTojeongReport : renderReport)({ origin, rep, back: hub, test: order.test, trialUntil: order.data?.payType === 'free' ? order.data.freeUntil : '', end, ask: ask && { ...ask, id, k, no: n, on: !!site.ai?.key }, tts: site.tts?.key || site.tts?.el ? { id, k, no: n } : null, fb: fbv && { votes: fbv }, video: await hasVideo(env, url, findTeacher(rep.product)) }));
  }

  // 주문 화면(결제 확인 → 열람하기 → 사주 풀이 목록·재열람 링크)
  const items = order.state === 'paid' && order.openedAt ? list.map(r => ({ product: r.product, label: labelOf(r) })) : [];
  const kidsAll = order.planId === ADDON.id ? [] : await store.children(id);
  const kids = kidsAll.map(c => ({ id: c.id, k: orderKey(secret, c.id), name: c.people?.[0]?.name, add: c.data?.add ? c.data.planName : '' }));
  const sellable = order.state === 'paid' && order.openedAt && order.people && order.planId !== ADDON.id && !order.data?.add && (site.payOn || order.test);
  const addon = sellable ? ADDON : null;
  // 함께 보면 좋은 풀이(추가 구매): 추천 2명 + 실제 묶음가로 올려 사는 길(차액). 값은 주문할 때 서버가 다시 계산한다
  let ups = null;
  if (sellable && list[0]) {
    const mine = kidsAll.filter(c => c.data?.add), owned = [...new Set([...planProducts(order.planId), ...mine.flatMap(c => c.data.add)])], paid = order.price + mine.reduce((n, c) => n + c.price, 0);
    const t0 = findTeacher(list[0].product), picks = t0 ? upsellFor(t0, feat(order.people[0]), owned, order.people[0].name) : [], options = upgradeOptions(picks, owned, paid);
    if (picks.length && options.length) ups = { picks, options, paid, hasPartner: planProducts(order.planId).some(needsPartnerProduct) && !!order.people[1]?.date, mode: order.test ? 'test' : site.payapp.enabled ? 'js' : 'mock' };
  }
  const pay = ['requested', 'pending'].includes(order.state) && order.data.js && site.payOn && site.payapp.enabled ? payParams(site, origin, order, k) : null;   // 결제창을 (다시) 열 때 쓸 값
  // 결제 완료 화면에서만 purchase 값(transaction_id·value·currency·items)을 화면에 넘긴다. 화면은 이 값을 한 번만 보내고 /api/report/purchased 로 확인을 남긴다
  const purchase = realPaid(order) && !order.data?.gaBuyAck ? { transaction_id: order.id, value: order.price, currency: 'KRW',
    items: [{ item_id: order.planId, item_name: String(order.data?.planName || plan?.name || '사주 풀이'), price: order.price, quantity: 1 }] } : null;
  const viewer = await site.user();   // 로그인한 사람: 추가 구매를 바로 할 수 있고, 계정에 이어지지 않은 주문은 '내 풀이에 담기'를 보여 준다
  return html(renderHub({ origin, viewer: viewer ? { name: viewer.name || '', mine: order.data?.uid === viewer.id } : null, providers: site.providers, order, plan: order.data?.add ? { ...plan, name: order.data.planName } : plan, key: k, list: items, children: kids, addon, pay, ups, purchase, testKey: order.test ? String(site.testKey || '') : '',
    parentLink: parent ? `/report/${parent.id}?k=${orderKey(secret, parent.id)}` : '' }));
}
export { TEACHERS };
