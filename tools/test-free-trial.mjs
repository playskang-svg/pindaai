// ⏱️ 120분 무료 전체 풀이(src/pages/free-trial.js) 점검:  node tools/test-free-trial.mjs
//   메모리 SQLite(schema.sql) + 실제 라우트(handleReport)로:
//   · 무료 풀이 주문: 결제 없이 바로 열림(0원, payType free, 120분 뒤 닫힘, AI 질문 1개, 보관 7일), 상품마다 한 번, 단품만, 로그인·약관 동의 필요
//   · 120분이 지나면 열람·질문·음성·주문 화면이 닫힘
//   · AI 질문은 무료 풀이를 합쳐 한 사람 1개
//   · 일반 결제 흐름은 그대로(결제창 값)
//   · 미리보기 끝에 '⏱️ 120분 무료 전체 풀이' 버튼, 풀이 화면에 PDF 저장 버튼 없음
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { TRIAL_MIN, TRIAL_BTN, trialOver, kstClock } from '../src/pages/free-trial.js';
import { handleReport } from '../src/pages/report-routes.js';
import { REPORT_PLANS } from '../src/pages/teachers.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const stmt = (q, a = []) => ({
  run: async () => { sql.prepare(q).run(...a); return {}; },
  first: async () => sql.prepare(q).get(...a) || null,
  all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), ...stmt(q) }), batch: async l => Promise.all(l.map(s => s.run())) };

let me = { id: 'u1', name: '홍길동' };
const site = (o = {}) => ({ payOn: true, payapp: { enabled: true, userId: 'pinda', linkKey: 'lk', linkVal: 'lv' }, biz: {}, providers: { kakao: true }, plans: REPORT_PLANS, testKey: '',
  isAdmin: async () => false, user: async () => me, ai: {}, tts: null, ...o });
const origin = 'https://saju.pinda.kr';
async function call(path, body, s = site(), method = 'POST') {
  const url = new URL(origin + path), req = new Request(url, method === 'GET' ? { method } : { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4' } });
  const res = await handleReport({ req, env: { DB }, ctx: null, url, origin, secret: 'test-secret-0123456789', site: s });
  const text = await res.text(); let j = null; try { j = JSON.parse(text); } catch {}
  return { status: res.status, j, text };
}
const person = { name: '홍길동', date: '1990-02-15', calendar: '양력', time: '14:30', gender: '남성' };
const order = id => { const r = sql.prepare('SELECT * FROM report_orders WHERE id = ?').get(id); return r && { ...r, data: JSON.parse(r.data || '{}') }; };
const realNow = Date.now, T0 = realNow(), at = t => { Date.now = () => t; };   // 서버는 new Date()(실제 시각)로 주문 시각을 정하므로 T0 은 지금
at(T0);
const trial = (plan, extra = {}) => call('/api/report/order', { plan, person, agreeTerms: true, trial: 1, ...extra });

/* 1) 무료 풀이 주문 */
const A = await trial('love');
{ assert.equal(A.status, 200, JSON.stringify(A.j)); assert.ok(A.j.trial && A.j.url.startsWith('/report/') && !A.j.pay);
  const o = order(A.j.id), love = REPORT_PLANS.find(p => p.id === 'love');
  assert.equal(o.state, 'paid'); assert.equal(o.price, 0); assert.equal(o.test, 0);
  assert.equal(o.data.payType, 'free'); assert.equal(o.data.listPrice, love.price); assert.equal(o.data.ask, 1); assert.equal(o.data.uid, 'u1');
  assert.ok(Math.abs(Date.parse(o.data.freeUntil) - T0 - TRIAL_MIN * 60e3) < 5000, '120분 뒤 닫힘');
  assert.ok(Math.abs(Date.parse(o.purge_at) - T0 - 7 * 864e5) < 5000, '보관 7일'); }
assert.equal((await trial('love')).j.error, 'trial_used', '같은 상품은 한 번');
assert.equal((await trial('money')).status, 200, '다른 상품은 따로 한 번');
assert.equal((await trial('allinone', { partner: { name: '김영희', date: '1992-05-01', calendar: '양력', time: '', gender: '여성' } })).status, 400, '묶음은 무료 풀이 없음');
assert.equal((await trial('tojeong')).status, 400, '토정비결은 무료 풀이 없음');
assert.equal((await call('/api/report/order', { plan: 'career', person, trial: 1 })).j.error, 'agree_required');
{ me = null; assert.equal((await trial('career')).status, 401); me = { id: 'u1', name: '홍길동' }; }
// 판매 스위치와 관계없이 연다(결제가 아니다)
assert.equal((await trial('career', {}), await call('/api/report/order', { plan: 'study', person, agreeTerms: true, trial: 1 }, site({ payOn: false }))).status, 200);

/* 2) 열람·질문: 시간 안에는 열리고, AI 질문은 한 사람 1개 */
{ const o1 = await call('/api/report/open', { id: A.j.id, k: A.j.k }); assert.equal(o1.status, 200, JSON.stringify(o1.j));
  const page = await call(`/report/${A.j.id}/1?k=${A.j.k}`, null, site(), 'GET');
  assert.equal(page.status, 200); assert.ok(page.text.includes('⏱️ 무료 전체 풀이 · ' + kstClock(order(A.j.id).data.freeUntil) + '까지'), '풀이 화면에 닫히는 시각'); assert.ok(!page.text.includes('PDF로 저장'), 'PDF 저장 버튼 없음');
  const hub = await call(`/report/${A.j.id}?k=${A.j.k}`, null, site(), 'GET'); assert.ok(hub.text.includes(`⏱️ ${TRIAL_MIN}분 무료 전체 풀이예요`));
  const B = (await trial('reunion')).j; await call('/api/report/open', { id: B.id, k: B.k });
  sql.prepare("INSERT INTO report_qa (order_id, n, idx, state, question, answer, created_at) VALUES (?, 1, 0, 'ok', '질문', '답', ?)").run(A.j.id, new Date(T0).toISOString());
  const r = await call('/api/report/ask', { id: B.id, k: B.k, no: 1, q: '올해 이직해도 될까요?' });
  assert.equal(r.status, 403); assert.equal(r.j.error, 'free_ask_used', '다른 무료 풀이에서 이미 물었으면 막는다');
  me = { id: 'u2', name: '김철수' }; const C = (await trial('reunion')).j; me = { id: 'u1', name: '홍길동' };
  await call('/api/report/open', { id: C.id, k: C.k });
  assert.notEqual((await call('/api/report/ask', { id: C.id, k: C.k, no: 1, q: '올해 이직해도 될까요?' })).j.error, 'free_ask_used', '다른 사람은 막히지 않는다'); }

/* 3) 120분 뒤: 닫힘 */
at(T0 + TRIAL_MIN * 60e3 + 10e3);
{ assert.ok(trialOver(order(A.j.id)));
  assert.equal((await call('/api/report/open', { id: A.j.id, k: A.j.k })).j.error, 'trial_over');
  assert.equal((await call('/api/report/ask', { id: A.j.id, k: A.j.k, no: 1, q: '질문' })).j.error, 'trial_over');
  const page = await call(`/report/${A.j.id}/1?k=${A.j.k}`, null, site(), 'GET'); assert.ok(page.text.includes('무료 열람 시간이 끝났어요') && !page.text.includes('class="report"'), '풀이가 닫힘');
  const hub = await call(`/report/${A.j.id}?k=${A.j.k}`, null, site(), 'GET'); assert.ok(hub.text.includes('무료 열람 시간이 끝났어요')); }
at(T0);

/* 4) 일반 결제 흐름은 그대로 */
{ const { status, j } = await call('/api/report/order', { plan: 'love', person, agreeDigital: true, agreeTerms: true });
  assert.equal(status, 200, JSON.stringify(j)); assert.ok(j.pay && !j.trial); const o = order(j.id); assert.equal(o.state, 'requested'); assert.ok(o.price > 0); }

/* 5) 미리보기 끝: 무료 전체 풀이 버튼(로그인하면 바로 여는 폼, 아니면 로그인 안내를 여는 버튼) */
{ const { j } = await call('/api/report/preview', { plan: 'love', person, poster: 1 });
  assert.ok(j.html.includes('data-trial="1"') && j.html.includes(TRIAL_BTN) && j.html.includes('구매하고 계속 보기'));
  me = null; const g = (await call('/api/report/preview', { plan: 'love', person, poster: 1 })).j.html; me = { id: 'u1', name: '홍길동' };
  assert.ok(g.includes(`data-ck-open>${TRIAL_BTN}</button>`) && !g.includes('data-trial="1"')); }
Date.now = realNow;
console.log(`[free-trial] 통과: 무료 풀이(0원·${TRIAL_MIN}분·질문 1개·보관 7일·상품마다 한 번·단품만), 시간 뒤 닫힘, 질문 한 사람 1개, 일반 결제 그대로, 미리보기 버튼·PDF 버튼 없음`);
