// 서명·쿠키·결제 통보 검사 (worker.js 에서 꺼낸 순수 함수. node 로 점검: tools/test-pay-guard.mjs)
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';

// 비밀값 비교. 글자 수가 같아도 바이트 수가 다르면(예: '가') timingSafeEqual 이 RangeError 를 던지므로 바이트 길이를 먼저 본다
export function sameText(a, b) {
  const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const hmac = (secret, s) => crypto.createHmac('sha256', secret).update(s).digest('base64url');
export const signToken = (secret, obj) => { const p = Buffer.from(JSON.stringify(obj)).toString('base64url'); return `${p}.${hmac(secret, p)}`; };
export function verifyToken(secret, token) {
  if (!token || !token.includes('.')) return null;
  const [p, s] = token.split('.');
  if (!sameText(s, hmac(secret, p))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url')); return o.exp && o.exp < Date.now() ? null : o; } catch { return null; }
}

// 부모 도메인(.pinda.kr)의 다른 쿠키가 깨져 있어도(예: %E0%A4%A) 요청이 죽지 않게, 풀 수 없는 값은 그대로 둔다
const decode = v => { try { return decodeURIComponent(v); } catch { return v; } };
export const parseCookies = header => Object.fromEntries(String(header || '').split(';').filter(Boolean).map(x => {
  const i = x.indexOf('='); return [x.slice(0, i).trim(), decode(x.slice(i + 1).trim())];
}));

// 페이앱 feedbackurl 검증: userid, 연동 KEY/VALUE, (결제 KEY가 있으면) hash, 금액. P = config 의 PAYAPP
// 연동 값이 비어 있으면 빈 값끼리 같아져 위조 통보가 통과하므로 아예 거절한다
export function verifyFeedback(P, f, order) {
  if (!P.userId || !P.linkKey || !P.linkVal) return 'config';
  if (f.userid !== P.userId) return 'userid';
  if (f.linkkey !== P.linkKey) return 'linkkey';
  if (f.linkval !== P.linkVal) return 'linkval';
  if (P.apiKey && f.hash && String(f.hash).toLowerCase() !== crypto.createHash('sha256').update(f.userid + f.responsedate + P.apiKey).digest('hex')) return 'hash';
  if (!order) return 'order';
  if (Number(f.price) !== order.price) return 'price';
  return null;
}
