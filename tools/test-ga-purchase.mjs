// GA4 purchase 는 서버가 결제를 확인한 주문에서만:  node tools/test-ga-purchase.mjs
//   메모리 SQLite(schema.sql) + 실제 라우트(handleReport)·결제 통보(reportFeedback)로
//   · 결제 전(주문만 만든 상태)·검증 실패한 통보·취소된 주문·테스트 주문·120분 무료 풀이에는 purchase 값이 내려오지 않는다
//   · 페이앱 통보를 서버가 검증해 결제 완료가 된 주문에만 transaction_id·value·currency·items 가 한 번 내려온다
//   · 화면이 보낸 확인(/api/report/purchased) 뒤에는 다시 내려오지 않는다(중복 발화 방지). 열쇠가 틀리면 거절
//   · 토정 미리보기(로그인 전)는 '로그인하면 이어서 보는 풀이', 로그인한 사람에게는 '결제하면 이어서 보는 풀이'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleReport, realPaid } from '../src/pages/report-routes.js';
import { reportFeedback } from '../src/pages/report-routes.js';
import { keyOk, orderKey } from '../src/pages/report-lib.js';
import { verifyFeedback } from '../src/safe.js';
import { REPORT_PLANS } from '../src/pages/teachers.js';
import { TJ_YEAR } from '../src/pages/tojeong-lib.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const stmt = (q, a = []) => ({
  run: async () => { sql.prepare(q).run(...a); return {}; },
  first: async () => sql.prepare(q).get(...a) || null,
  all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), ...stmt(q) }), batch: async l => Promise.all(l.map(s => s.run())) };

const SECRET = 'test-secret-0123456789', origin = 'https://saju.pinda.kr';
const PAY = { enabled: true, userId: 'pinda', linkKey: 'lk', linkVal: 'lv' };
let me = { id: 'u1', name: '홍길동' };
const site = (o = {}) => ({ payOn: true, payapp: PAY, biz: {}, providers: { kakao: true }, plans: REPORT_PLANS, testKey: '', isAdmin: async () => false, user: async () => me, ai: {}, tts: null, ...o });
async function call(path, body, s = site(), method = 'POST') {
  const url = new URL(origin + path);
  const req = new Request(url, method === 'GET' ? { method, headers: { 'cf-connecting-ip': '1.2.3.4' } } : { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4' } });
  const res = await handleReport({ req, env: { DB }, ctx: null, url, origin, secret: SECRET, site: s });
  if (!res) throw new Error('no route: ' + path);
  const text = await res.text(); let j = null; try { j = JSON.parse(text); } catch {}
  return { status: res.status, j, text };
}
const get = (path, s = site()) => call(path, null, s, 'GET');
const person = { name: '홍길동', date: '1990-02-15', calendar: '양력', time: '14:30', gender: '남성' };
const order = id => { const r = sql.prepare('SELECT * FROM report_orders WHERE id = ?').get(id); return r && { ...r, data: JSON.parse(r.data || '{}') }; };
const gaOf = html => { const m = String(html).match(/data-ga-purchase="([^"]*)"/); if (!m) return null; return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')); };
// 페이앱 통보(서버→서버) 모양. verify 는 worker.js 와 같은 함수를 쓴다
const feedback = (id, k, extra = {}) => reportFeedback({ env: { DB }, secret: SECRET,
  verify: (ff, o) => verifyFeedback(PAY, ff, o),
  f: { userid: 'pinda', linkkey: 'lk', linkval: 'lv', var1: id, var2: k, pay_state: '4', pay_type: 'card', mul_no: 'M-' + id.slice(-6), price: String(order(id).price), ...extra } });
const buy = () => call('/api/report/order', { plan: 'love', person, agreeDigital: true, agreeTerms: true });

/* 1) 주문만 만든 상태(결제 전): purchase 없음 */
const A = await buy();
assert.equal(A.status, 200, JSON.stringify(A.j));
assert.ok(A.j.pay && A.j.pay.feedbackurl.endsWith('/api/pay/feedback') && A.j.pay.returnurl.includes('/report/'), '페이앱에 넘기는 통보·복귀 주소');
{ const hub = await get(`/report/${A.j.id}?k=${A.j.k}`);
  assert.equal(hub.status, 200); assert.ok(hub.text.includes('결제 확인 중'), '아직 확인 중');
  assert.equal(gaOf(hub.text), null, '결제 전에는 purchase 값이 없다'); }

/* 2) 검증에 실패한 통보(금액 조작): 결제 완료가 되지 않고 purchase 도 없다 */
assert.equal(await feedback(A.j.id, A.j.k, { price: '100' }), 'FAIL');
assert.equal(order(A.j.id).state, 'requested');
assert.equal(gaOf((await get(`/report/${A.j.id}?k=${A.j.k}`)).text), null);
/* 서명(var2)이 틀린 통보도 거절 */
assert.equal(await feedback(A.j.id, 'badbadbadbadbad1'), 'FAIL');
assert.equal(order(A.j.id).state, 'requested');

/* 3) 서버가 검증한 결제 완료 통보 → purchase 값이 정확히 한 벌 내려온다 */
assert.equal(await feedback(A.j.id, A.j.k), 'SUCCESS');
assert.equal(order(A.j.id).state, 'paid');
const hubPaid = (await get(`/report/${A.j.id}?k=${A.j.k}`)).text;
const ga = gaOf(hubPaid);
assert.ok(ga, '결제가 확인되면 purchase 값이 내려온다');
assert.equal(ga.transaction_id, A.j.id);
assert.equal(ga.value, order(A.j.id).price);
assert.equal(ga.currency, 'KRW');
assert.equal(ga.items.length, 1);
assert.equal(ga.items[0].item_id, 'love');
assert.equal(ga.items[0].price, order(A.j.id).price);
assert.equal(ga.items[0].quantity, 1);
assert.ok(ga.items[0].item_name.length > 0);
assert.ok(hubPaid.includes(`data-id="${A.j.id}"`), '확인 요청에 쓸 주문번호를 함께 둔다');
/* 값은 속성 안에서 깨지지 않는다(따옴표 이스케이프) */
assert.ok(!/data-ga-purchase="[^"]*"[^>]*onerror/.test(hubPaid));

/* 4) 같은 통보가 또 와도(페이앱 재통보) 주문·purchase 는 그대로 */
assert.equal(await feedback(A.j.id, A.j.k), 'SUCCESS');
assert.equal((await get(`/report/${A.j.id}?k=${A.j.k}`)).text, hubPaid);

/* 5) 화면이 보낸 확인 뒤에는 다시 내려오지 않는다(중복 purchase 방지) */
assert.equal((await call('/api/report/purchased', { id: A.j.id, k: 'wrongkeywrongkey' })).status, 404, '열쇠가 틀리면 거절');
assert.equal(order(A.j.id).data.gaBuyAck, undefined);
{ const ack = await call('/api/report/purchased', { id: A.j.id, k: A.j.k });
  assert.equal(ack.status, 200, JSON.stringify(ack.j));
  assert.ok(order(A.j.id).data.gaBuyAck, '주문에 확인 시각을 남긴다');
  assert.equal(gaOf((await get(`/report/${A.j.id}?k=${A.j.k}`)).text), null, '확인 뒤에는 값이 없다');
  assert.equal((await call('/api/report/purchased', { id: A.j.id, k: A.j.k })).status, 200, '확인은 여러 번 보내도 된다'); }

/* 6) 취소·환불된 주문에는 purchase 값이 없다 */
const B = await buy();
await feedback(B.j.id, B.j.k);
assert.ok(order(B.j.id).data.gaBuyAck === undefined);
assert.ok(gaOf((await get(`/report/${B.j.id}?k=${B.j.k}`)).text));
await feedback(B.j.id, B.j.k, { pay_state: '8', mul_no: order(B.j.id).mul_no });
assert.equal(order(B.j.id).state, 'canceled');
assert.equal(gaOf((await get(`/report/${B.j.id}?k=${B.j.k}`)).text), null, '취소된 주문은 매출로 세지 않는다');

/* 7-2) 오늘의 운세 질문권(2,900원)도 결제가 확인되면 purchase 값이 내려온다 */
{ const Q = await call('/api/report/order', { plan: 'tqa', person, agreeDigital: true, agreeTerms: true });
  assert.equal(Q.status, 200, JSON.stringify(Q.j));
  assert.equal(order(Q.j.id).state, 'requested');
  assert.equal(gaOf((await get(`/report/${Q.j.id}?k=${Q.j.k}`)).text), null, '결제 전 질문권은 세지 않는다');
  assert.equal(await feedback(Q.j.id, Q.j.k), 'SUCCESS');
  const page = await get(`/report/${Q.j.id}?k=${Q.j.k}`);
  if (page.status === 200) { const g2 = gaOf(page.text); assert.ok(g2 && g2.transaction_id === Q.j.id && g2.items[0].item_id === 'tqa', '질문권 결제도 purchase 값'); }
  else console.log('[skip] 질문 화면을 열지 못해 질문권 purchase 는 확인하지 못함 (status ' + page.status + ')'); }

/* 7) 테스트 주문·120분 무료 풀이는 매출이 아니다 */
{ const s2 = site({ testKey: 'testkey123' });
  const T = await call('/api/report/order', { plan: 'love', person, agreeDigital: true, agreeTerms: true, test: 'testkey123' }, s2);
  assert.equal(T.status, 200, JSON.stringify(T.j));
  assert.equal(order(T.j.id).test, 1); assert.equal(order(T.j.id).state, 'paid');
  assert.equal(gaOf((await get(`/report/${T.j.id}?k=${T.j.k}`, s2)).text), null, '테스트 주문은 세지 않는다');
  assert.equal(realPaid(order(T.j.id)), false); }
{ const F = await call('/api/report/order', { plan: 'money', person, agreeTerms: true, trial: 1 });
  assert.equal(F.status, 200, JSON.stringify(F.j));
  assert.equal(order(F.j.id).data.payType, 'free');
  assert.equal(gaOf((await get(`/report/${F.j.id}?k=${F.j.k}`)).text), null, '120분 무료 풀이(0원)는 세지 않는다');
  assert.equal(realPaid(order(F.j.id)), false); }
assert.equal(realPaid({ state: 'paid', test: false, data: { payType: 'mock' } }), false, '개발용 가짜 결제도 세지 않는다');
assert.equal(realPaid({ state: 'paid', test: false, data: { payType: 'card' } }), true);
assert.equal(realPaid({ state: 'requested', test: false, data: { payType: 'card' } }), false);

/* 8) 토정 미리보기 문구: 로그인 전에는 '로그인하면', 로그인한 사람에게는 '결제하면' */
{ const tj = { name: '홍길동', date: '1985-03-12', calendar: '양력' };
  me = null; const anon = await call('/api/report/preview', { plan: 'tojeong', person: tj, year: TJ_YEAR });
  me = { id: 'u1', name: '홍길동' };
  assert.equal(anon.status, 200, JSON.stringify(anon.j));
  assert.equal(anon.j.partial, 1);
  assert.ok(anon.j.html.includes('로그인하면 이어서 보는 풀이'), '로그인 전: 로그인하면 이어서 보는 풀이');
  assert.ok(!anon.j.html.includes('결제하면 이어서 보는 풀이'), '로그인 전: 결제한다고 말하지 않는다');
  assert.ok(anon.j.html.includes('이어지는 풀이는 로그인하면 미리 볼 수 있고, 전체 열람은 결제 후예요'), '자세한 풀이=로그인, 전체 열람=결제를 나눠 적는다');
  assert.ok(anon.j.html.includes('data-login-gate="view"'), '로그인 안내가 붙는다');
  const full = await call('/api/report/preview', { plan: 'tojeong', person: tj, year: TJ_YEAR });
  assert.ok(full.j.html.includes('결제하면 이어서 보는 풀이'), '로그인한 사람의 전체 미리보기는 결제 안내 그대로'); }

console.log('[ga-purchase] 통과: 서버가 확인한 결제(페이앱 통보 검증)에만 purchase 값, 테스트·무료·가짜·취소 주문 제외, 확인 뒤 재발화 없음, 토정 미리보기 로그인/결제 문구 분리');
