// 서명·쿠키·결제 통보 검사 점검:  node tools/test-pay-guard.mjs
// 타로핀다 최종 검토에서 찾은 4가지(깨진 쿠키 500, 바이트 수 다른 서명 RangeError, 중복 결제 알림 없음, 빈 연동 KEY 통과)가 사주에서도 막혔는지 본다.
import assert from 'node:assert';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { sameText, signToken, verifyToken, parseCookies, verifyFeedback } from '../src/safe.js';
import { keyOk, orderKey, newOrderId, reportStore } from '../src/pages/report-lib.js';
import { reportFeedback } from '../src/pages/report-routes.js';
import { notifyContent } from '../src/pages/notify.js';

// 1) 깨진 쿠키(부모 도메인 .pinda.kr 에서 넘어온 것)가 있어도 던지지 않고, 다른 쿠키는 그대로 읽는다
const ck = parseCookies('other=%E0%A4%A; pj_sess=a%2Eb; x=1');
assert.equal(ck.other, '%E0%A4%A');
assert.equal(ck.pj_sess, 'a.b');
assert.equal(ck.x, '1');
assert.deepEqual(parseCookies(''), {});
assert.deepEqual(parseCookies(null), {});

// 2) 글자 수는 같고 바이트 수가 다른 값도 거짓(던지지 않음)
assert.equal(sameText('abc', 'abc'), true);
assert.equal(sameText('abc', '가나다'), false);
assert.equal(sameText('', ''), true);
const t = signToken('s', { a: 1, exp: Date.now() + 60e3 });
assert.equal(verifyToken('s', t).a, 1);
const [p, s] = t.split('.');
assert.equal(verifyToken('s', `${p}.${'가'.repeat(s.length)}`), null);
assert.equal(verifyToken('s', `${p}.${s.slice(0, -1)}x`), null);
assert.equal(verifyToken('s', signToken('s', { exp: Date.now() - 1 })), null);
assert.equal(verifyToken('s', 'nodot'), null);
const id = newOrderId(), k = orderKey('sec', id);
assert.equal(keyOk('sec', id, k), true);
assert.equal(keyOk('sec', id, '가'.repeat(k.length)), false);
assert.equal(keyOk('sec', id, ''), false);

// 4) 연동 KEY·VALUE(또는 userid)가 비어 있으면 빈 값 통보도 거절
const order = { price: 9900 };
const f = { userid: 'u', linkkey: 'k', linkval: 'v', price: '9900' };
const P = { userId: 'u', linkKey: 'k', linkVal: 'v' };
assert.equal(verifyFeedback(P, f, order), null);
assert.equal(verifyFeedback({ userId: 'u', linkKey: '', linkVal: '' }, { ...f, linkkey: '', linkval: '' }, order), 'config');
assert.equal(verifyFeedback({ userId: 'u' }, { userid: 'u', price: '9900' }, order), 'config');
assert.equal(verifyFeedback({ ...P, userId: '' }, { ...f, userid: '' }, order), 'config');
assert.equal(verifyFeedback(P, { ...f, linkval: 'x' }, order), 'linkval');
assert.equal(verifyFeedback(P, { ...f, price: '100' }, order), 'price');
assert.equal(verifyFeedback(P, f, null), 'order');
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const PH = { ...P, apiKey: 'api' };
assert.equal(verifyFeedback(PH, { ...f, responsedate: 'd', hash: sha('u' + 'd' + 'api') }, order), null);
assert.equal(verifyFeedback(PH, { ...f, responsedate: 'd', hash: 'bad' }, order), 'hash');

// 3) 결제된 주문에 다른 결제번호의 결제 완료 통보 → extraPaid 기록 + 운영자 알림('duplicate')
const sql = new DatabaseSync(':memory:');
for (const m of ['20261119_report_orders.sql', '20261123_report_orders_uid.sql']) sql.exec(readFileSync(new URL('../migrations/' + m, import.meta.url), 'utf8'));
const d1 = { prepare: q => ({ bind: (...a) => ({
  run: async () => { sql.prepare(q).run(...a); return {}; },
  first: async () => sql.prepare(q).get(...a) || null,
  all: async () => ({ results: sql.prepare(q).all(...a) }) }) }) };
const store = reportStore(d1);
const oid = newOrderId();
await store.save({ id: oid, planId: 'x', state: 'ready', price: 9900, createdAt: new Date().toISOString(), people: [{ name: '홍길동' }], data: { planName: '시험' } });
const sent = [];
const feed = (mul, state = '4') => reportFeedback({ env: { DB: d1 }, secret: 'sec', verify: () => null, notify: (kind, o) => sent.push([kind, o.id]),
  f: { var1: oid, var2: '', pay_state: state, mul_no: mul, price: '9900' } });
assert.equal(await feed('m1'), 'SUCCESS');
assert.equal(await feed('m1'), 'SUCCESS');   // 같은 통보가 또 와도 알림은 한 번
assert.equal(await feed('m2'), 'SUCCESS');
assert.equal(await feed('m2'), 'SUCCESS');   // 같은 중복 결제번호가 또 와도 알림은 한 번
assert.deepEqual(sent, [['paid', oid], ['duplicate', oid]]);
const after = await store.get(oid);
assert.equal(after.state, 'paid');
assert.equal(after.mulNo, 'm1');
assert.deepEqual(after.data.extraPaid, ['m2']);
const mail = notifyContent({ kind: 'duplicate', label: '시험', amount: 9900, orderId: oid, mulNo: 'm2', payType: 1, name: '홍길동', totals: null });
assert.ok(mail.subject.includes('중복 결제'), mail.subject);
assert.ok(mail.text.includes('환불') && mail.text.includes('페이앱 결제번호: m2'), mail.text);
assert.ok(!notifyContent({ kind: 'paid', label: '시험', amount: 1, orderId: oid }).text.includes('결제번호:'));

console.log('pay-guard ok');
