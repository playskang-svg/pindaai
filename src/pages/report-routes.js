// AI 사주 선생님·유료 리포트 라우트. worker.js 의 handleRevamp 가 부르고, 해당 없는 주소면 null.
//   화면: /t  /t/<선생님>  /t/today(햇살 도령 무료)  /t/allinone  /report/add(한 사람 추가)  /report/<주문>  /report/<주문>/<번호>
//   API : POST /api/report/preview · /api/report/order · /api/report/open · /api/teacher/today,  GET /api/report/status
//   결제 통보(/api/pay/feedback)는 worker.js 가 받아 reportFeedback() 으로 넘긴다.
// 판매 스위치: 선생님 페이지와 무료 미리보기는 늘 열려 있고, 결제는 PAYMENT_ENABLED 가 "true" 일 때만 된다.
//   꺼져 있을 때는 테스트 모드(관리자 로그인 또는 ?test=<REPORT_TEST_KEY>)로만 결제 없이 전 흐름을 확인한다.
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { readBirth } from '../ilju/calc.js';
import { readFortune } from '../reading.js';
import { TEACHERS, TODAY, PACKAGE, ADDON, TOJEONG, findTeacher, teacherName, teacherVideo } from './teachers.js';
import { tojeongPage, tojeongPreviewHtml, tojeongYearHtml, renderTojeongReport, renderTojeongLanding, tojeongPosterExtra } from './tojeong.js';   // 토정비결(토정대사)
import { TJ_YEAR, TJ_YEARS } from './tojeong-lib.js';
import { renderPosterPage, posterPreview } from './poster.js';   // 포스터형 인물 상세 + 입력 뒤 결과 + 결제 판
import { askQuota } from './report-ask.js';
import { reportStore, cleanPerson, cleanPhone, reportsOf, buildReport, previewOf, newOrderId, orderKey, keyOk, ORDER_ID, needsPartner, keepUntil, teacherLines } from './report-lib.js';
import { renderTeacherList, renderTeacherPage, renderPackagePage, renderAddonPage, renderTodayPage, todayFragment, previewFragment, renderHub, renderReport, renderReportMessage, mockPayPage, qaItemHtml } from './report-view.js';
import { myCardHtml, cardData } from './card.js';
import { esc } from './layout.js';
import { fill } from '../report/index.js';
import { askTeacher, askState, askStore } from './report-ask.js';   // 결제자 자유 질문(선생님께 더 물어보기)

const hdr = cache => ({ 'content-type': 'text/html; charset=utf-8', 'cache-control': cache });
const html = (body, status = 200) => new Response(body, { status, headers: { ...hdr('no-store'), 'x-robots-tag': 'noindex' } });
const pub = body => new Response(body, { headers: hdr('public, max-age=300') });   // 선생님 소개 페이지(색인 대상)
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const moved = (to, status = 302) => new Response(null, { status, headers: { location: to, 'cache-control': 'no-store' } });
const msg = (origin, title, text, status = 200) => html(renderReportMessage({ origin, title, text }), status);

const hits = new Map();
function limited(ip, max = 60) {
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 600e3);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
async function body(req) {
  const raw = await req.text();
  if (raw.length > 4000) return null;
  try { const o = JSON.parse(raw || '{}'); return o && typeof o === 'object' ? o : null; } catch { return null; }
}

// 주문 입력 → 사람 목록. 실패하면 { error }
async function peopleOf(store, secret, plan, b) {
  const a = cleanPerson(b.person);
  if (!a) return { error: 'invalid_birth' };
  if (plan.id === ADDON.id) {
    if (!ORDER_ID.test(String(b.parent || '')) || !keyOk(secret, b.parent, b.pk)) return { error: 'invalid_parent' };
    const parent = await store.get(b.parent);
    if (!parent || parent.state !== 'paid' || parent.planId === ADDON.id || !parent.people) return { error: 'invalid_parent' };
    return { people: [a], parent };
  }
  if (!needsPartner(plan.id)) return { people: [a], parent: null };
  const p = cleanPerson(b.partner);
  return p ? { people: [a, p], parent: null } : { error: 'invalid_partner_birth' };
}
const labelOf = r => r.b ? `${r.a.name || '나'} × ${r.b?.name || '상대'}` : `${r.a.name ? r.a.name + '님' : '내 사주'}`;
const rich = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(x => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');

/** 페이앱 결제 통보 가운데 리포트 주문(var1 이 R…)을 처리. 리포트 주문이 아니면 null */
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
export const payParams = (site, origin, order, key) => ({
  userid: site.payapp.userId, shopname: '핀다AI', goodname: `핀다AI ${order.data.planName}`, price: String(order.price), recvphone: order.data.phone || '',   // 결제 화면에서 받은 휴대폰 번호(문자는 보내지 않음: smsuse=n)
  feedbackurl: `${origin}/api/pay/feedback`, returnurl: `${origin}/report/${order.id}?k=${key}`, var1: order.id, var2: key,
  smsuse: 'n', redirectpay: '1', skip_cstpage: 'y', checkretry: 'y',
});
export async function reportFeedback({ env, f, verify, secret }) {
  if (!ORDER_ID.test(String(f.var1 || ''))) return null;
  const store = reportStore(env.DB), order = await store.get(f.var1);
  const bad = verify(f, order) || (order.data?.js && !keyOk(secret, order.id, f.var2) ? 'sign' : null);
  if (bad) { console.error('[report] feedback 검증 실패:', bad, f.mul_no); return 'FAIL'; }
  const state = String(f.pay_state), now = new Date().toISOString(), mul = String(f.mul_no || '');
  // JS 방식은 결제창을 열 때마다 페이앱 결제번호(mul_no)가 새로 생긴다. 구매자 휴대폰 번호(recvphone)는 통보에 들어 있어도 저장하지 않는다.
  const other = !!(order.mulNo && mul && String(order.mulNo) !== mul);
  if (state === '1' && (order.state === 'paid' || order.state === 'canceled')) return 'FAIL';   // 이미 끝난 주문에 새 결제요청 → 거절(첫 통보에 SUCCESS 를 못 받으면 페이앱이 결제를 진행하지 않음 = 중복 결제 방지)
  if (order.state === 'paid' && other) {   // 결제된 주문과 다른 결제번호의 통보: 주문 상태는 그대로 둔다
    if (state === '4') { order.data.extraPaid = [...new Set([...(order.data.extraPaid || []), mul])]; await store.save(order); console.error('[report] 중복 결제 확인 필요:', order.id, mul); }
    return 'SUCCESS';
  }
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
  return 'SUCCESS';
}

export async function handleReport({ req, env, ctx, url, origin, secret, site }) {
  const p = url.pathname, m = req.method;
  if (!/^\/(t|report|tojeong)(\/|$)/.test(p) && !p.startsWith('/api/report/') && p !== '/api/teacher/today') return null;
  const plans = site.plans;
  const keyGiven = v => { const k = String(site.testKey || ''), g = String(v || ''); return k.length >= 8 && g.length === k.length && crypto.timingSafeEqual(Buffer.from(g), Buffer.from(k)); };
  const testOf = async v => keyGiven(v) || !!(await site.isAdmin());
  const store = env.DB ? reportStore(env.DB) : null;

  /* ----- API ----- */
  if (p === '/api/teacher/today') {   // 햇살 도령 무료: 로그인한 사람에게 오늘의 운세 + 내 일주 캐릭터
    if (m !== 'POST') return json(404, { error: 'not_found' });
    if (limited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: 'too_many' });
    const user = await site.user();
    if (!user) return json(401, { error: 'login_required' });
    const b = await body(req), r = b && readBirth(b.person || b);
    if (!r || r.error) return json(422, { error: 'invalid_birth' });
    const birth = cleanPerson(b.person || b);
    const fortune = readFortune({ profile: { date: birth.date, calendar: birth.calendar, time: birth.time }, question: '오늘의 운세를 봐줘' });
    const tl = teacherLines(TODAY), vars = { name: user.name || '', charName: r.char.name, ilju: r.char.ko, teacher: teacherName(TODAY), product: TODAY.product };
    return json(200, { ok: true, card: cardData(r), html: todayFragment({ open: fill(tl.open[0], vars), close: fill(tl.close[0], vars),
      fortune: fortune.error ? '<p>오늘의 운세를 계산하지 못했어요. 생년월일을 다시 확인해 주세요.</p>' : rich(fortune.reply), cardHtml: myCardHtml(r) }) });
  }
  if (p.startsWith('/api/report/')) {
    if (m === 'GET' && p === '/api/report/status') {
      const id = url.searchParams.get('id') || '';
      if (!ORDER_ID.test(id) || !keyOk(secret, id, url.searchParams.get('k'))) return json(404, { error: 'not_found' });
      const o = await store.get(id);
      return o ? json(200, { state: o.state, opened: !!o.openedAt }) : json(404, { error: 'not_found' });
    }
    if (m !== 'POST') return json(404, { error: 'not_found' });
    if (limited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: 'too_many' });
    const b = await body(req);
    if (!b) return json(400, { error: 'bad_request' });

    if (p === '/api/report/open') {
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const o = await store.get(b.id);
      if (!o || o.state !== 'paid' || !o.people) return json(409, { error: 'not_paid' });
      const parent = o.parentId ? await store.get(o.parentId) : null, now = new Date(o.openedAt || Date.now());
      const list = reportsOf(o, parent);
      if (!o.openedAt) {   // 처음 여는 순간 리포트를 만들어 저장해 둔다 (다시 열 때 같은 내용)
        const reps = list.map(r => buildReport(r, now));
        if (!reps.length || reps.some(r => r.error)) return json(422, { error: 'build_failed' });
        await Promise.all(reps.map((rep, i) => store.cachePut(o.id, i, rep)));
        o.openedAt = now.toISOString(); await store.save(o);
      }
      return json(200, { ok: true, url: `/report/${o.id}${list.length === 1 ? '/1' : ''}?k=${b.k}` });
    }

    if (p === '/api/report/ask') {   // 결제자 자유 질문: 결제를 마치고 열람한 주문만, 주문 1건당 3개(올인원 5개)
      if (!ORDER_ID.test(String(b.id || '')) || !keyOk(secret, b.id, b.k)) return json(404, { error: 'not_found' });
      const o = await store.get(b.id), no = Number(b.no) || 1;
      if (!o || o.state !== 'paid' || !o.people || !o.openedAt) return json(409, { error: 'not_open' });
      const parent = o.parentId ? await store.get(o.parentId) : null, list = reportsOf(o, parent);
      if (!Number.isInteger(no) || !list[no - 1]) return json(409, { error: 'not_open' });
      let rep = await store.cacheGet(o.id, no - 1);
      if (!rep) rep = buildReport(list[no - 1], new Date(o.openedAt));
      if (!rep || rep.error) return json(409, { error: 'not_open' });
      let res;
      try { res = await askTeacher({ d1: env.DB, order: o, list, rep, no, question: b.q, ai: site.ai }); }
      catch (e) { console.error('[ask] 처리 실패:', e.message); return json(503, { error: 'ai_off' }); }   // report_qa 표가 아직 없을 때 등
      if (res.status !== 200) return json(res.status, { error: res.error, left: res.left });
      const st = await askState(env.DB, o, no - 1);
      return json(200, { ok: true, left: res.left, quota: res.quota, html: qaItemHtml(findTeacher(rep.product), res.item, st?.items.length || 1) });
    }

    const plan = plans.find(x => x.id === b.plan);
    if (!plan) return json(400, { error: 'unknown_plan' });
    const test = await testOf(b.test), canBuy = site.payOn || test;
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

    if (p === '/api/report/preview' && b.poster && reps.length === 1 && !who.parent) {   // 포스터형 상세: 요약 → 사주표 → 오행 → 1장 미리보기 + 결제 판
      const pv0 = previewOf(reps[0]), pv = pv0.tojeong ? { ...pv0, html: tojeongPreviewHtml(pv0) } : pv0;
      return json(200, { ok: true, poster: 1, html: posterPreview({ t: findTeacher(plan.id), plan, pv, person: who.people[0], canBuy, ready, test, mode: test ? 'test' : site.payapp.enabled ? 'js' : 'mock', askOn: !!site.ai?.key }) });
    }
    if (p === '/api/report/preview') {   // 무료 미리보기는 판매 스위치와 관계없이 열려 있음 (결제 칸만 달라짐)
      return json(200, { ok: true, html: previewFragment({ plan, previews: reps.map(previewOf).map(pv => (pv.tojeong ? { ...pv, html: tojeongPreviewHtml(pv) } : pv)), canBuy: canBuy && ready, test, parent: !!who.parent, mode: test ? 'test' : site.payapp.enabled ? 'js' : 'mock', askOn: !!site.ai?.key }) });
    }
    if (p === '/api/report/order') {
      if (!canBuy) return json(403, { error: 'not_on_sale' });
      if (!ready) return json(409, { error: 'not_ready' });
      if (!b.agreeDigital || !b.agreeTerms) return json(400, { error: 'agree_required' });
      const phone = cleanPhone(b.phone);   // 결제 확인·본인 확인용. 주문에 저장하고 보관 기간이 지나면 함께 지운다. 페이앱에는 recvphone 으로 넘긴다
      if (!phone && !test) return json(400, { error: 'phone_required' });
      order.data.agreedAt = iso; if (phone) order.data.phone = phone;
      const key = orderKey(secret, order.id), link = `${origin}/report/${order.id}?k=${key}`;
      if (ctx) ctx.waitUntil(Promise.all([store.purge(iso).catch(e => console.error('[report] purge', e)), askStore(env.DB).purge(iso).catch(e => console.error('[ask] purge', e.message))]));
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
    }
    return json(404, { error: 'not_found' });
  }

  /* ----- 화면 ----- */
  if (m !== 'GET' && m !== 'HEAD' && !(m === 'POST' && /\/mockpay$/.test(p))) return null;
  const tk = url.searchParams.get('test'), testKey = keyGiven(tk) ? tk : '';

  if (p === '/t/' || p === '/report' || p === '/report/' || p === '/report/preview') return moved('/t' + (testKey ? '?test=' + encodeURIComponent(testKey) : ''), p === '/t/' ? 301 : 302);
  if (p === '/t') { const test = testKey || await site.isAdmin(); return test ? html(renderTeacherList({ origin, test: true })) : pub(renderTeacherList({ origin })); }
  if (p === '/tojeong' || p.startsWith('/tojeong/')) {   // 토정비결: 2027 무료 보기, 년도별, 띠별, 144괘 상세
    const test = !!testKey || await site.isAdmin();
    if (p === '/tojeong') return (test ? html : pub)(renderPosterPage({ origin, t: TOJEONG, test, testKey, path: '/tojeong', extra: tojeongPosterExtra() }));   // 토정대사 포스터형 상세
    const r = tojeongPage(p, { origin, test, testKey });
    if (r.redirect) return moved(r.redirect, 301);
    if (r.notFound) return msg(origin, '페이지를 찾을 수 없어요', '주소를 다시 확인해 주세요.', 404);
    return (test || !r.index ? html : pub)(r.body);
  }
  const tm = p.match(/^\/t\/([^/]{1,40})\/?$/);
  if (tm) {
    const test = !!testKey || await site.isAdmin();
    if (tm[1] === PACKAGE.id) return (test ? html : pub)(renderPackagePage({ origin, test, testKey }));
    const t = findTeacher(tm[1]);
    if (!t) return msg(origin, '선생님을 찾을 수 없어요', '주소가 바뀌었거나 잘못 입력됐을 수 있어요.', 404);
    if (p !== `/t/${t.id}`) return moved(`/t/${t.id}`, 301);   // 천간 글자·호칭·끝 슬래시 → 대표 주소
    if (t.id === TOJEONG.id) return moved('/tojeong', 301);
    if (t.free) return html(renderTodayPage({ origin, user: await site.user(), providers: site.providers, video: await hasVideo(env, url, t) }));
    return (test ? html : pub)(renderPosterPage({ origin, t, test, testKey }));   // 포스터형 상세(기존 9명 + 신규 인물)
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

  if (om[2] === 'mockpay') {   // 개발용 테스트 결제창 (결제가 켜져 있고 페이앱 키가 없을 때만)
    if (!order.data.mock || !site.payOn || site.payapp.enabled) return msg(origin, '페이지를 찾을 수 없어요', '주소를 다시 확인해 주세요.', 404);
    if (m === 'POST' && order.state !== 'paid') { const iso = new Date().toISOString(); Object.assign(order, { state: 'paid', paidAt: iso }); order.data.payType = 'mock'; order.purgeAt = keepUntil(order, iso); await store.save(order); }
    return m === 'POST' ? moved(hub) : html(mockPayPage(order, plan, k));
  }
  const parent = order.parentId ? await store.get(order.parentId) : null;
  const list = order.people ? reportsOf(order, parent) : [];

  if (om[2]) {   // 리포트 한 편
    const n = +om[2];
    if (order.state !== 'paid' || !order.people || !order.openedAt || !list[n - 1]) return moved(hub);
    let rep = order.test && url.searchParams.has('refresh') ? null : await store.cacheGet(id, n - 1);
    if (!rep) {   // 저장해 둔 결과가 없으면(또는 테스트 주문의 새로 만들기) 처음 연 시각 기준으로 다시 만든다
      rep = buildReport(list[n - 1], new Date(order.openedAt));
      if (rep.error) return msg(origin, '리포트를 만들지 못했어요', '문의 주시면 바로 확인해 드릴게요.', 500);
      await store.cachePut(id, n - 1, rep);
    }
    const ask = await askState(env.DB, order, n - 1);   // 선생님께 더 물어보기: 지금까지의 문답과 남은 횟수 (표가 없으면 null → 칸을 숨김)
    return html((rep.product === TOJEONG.id ? renderTojeongReport : renderReport)({ origin, rep, back: hub, test: order.test, ask: ask && { ...ask, id, k, no: n, on: !!site.ai?.key }, video: await hasVideo(env, url, findTeacher(rep.product)) }));
  }

  // 주문 화면(결제 확인 → 열람하기 → 리포트 목록·재열람 링크)
  const items = order.state === 'paid' && order.openedAt ? list.map(r => ({ product: r.product, label: labelOf(r) })) : [];
  const kids = order.planId === ADDON.id ? [] : (await store.children(id)).map(c => ({ id: c.id, k: orderKey(secret, c.id), name: c.people?.[0]?.name }));
  const addon = order.state === 'paid' && order.openedAt && order.planId !== ADDON.id && (site.payOn || order.test) ? ADDON : null;
  const pay = ['requested', 'pending'].includes(order.state) && order.data.js && site.payOn && site.payapp.enabled ? payParams(site, origin, order, k) : null;   // 결제창을 (다시) 열 때 쓸 값
  return html(renderHub({ origin, order, plan, key: k, list: items, children: kids, addon, pay, testKey: order.test ? String(site.testKey || '') : '',
    parentLink: parent ? `/report/${parent.id}?k=${orderKey(secret, parent.id)}` : '' }));
}
export { TEACHERS };
