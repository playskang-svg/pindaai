// Cloudflare Workers 버전 PindaAI 서버 (server.js와 같은 API, 저장소는 D1)
// 비밀값은 `wrangler secret put` 으로, 공개 설정은 wrangler.toml [vars] 로 넣습니다.
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { buildCharts } from './charts.js';
import { ImageResponse, GoogleFont, cache as ogCache } from '@cf-wasm/og/workerd';
import { cardTree, cardText, cleanText, teaser } from './og-card.mjs';

/* ---------- 설정 (요청마다 env에서 읽음) ---------- */
// 서비스 주소는 saju.pinda.kr 하나. 옛 도메인은 모두 301로 넘김 (pinda.kr은 살림핀다 Worker가 받고, 옛 경로를 여기로 넘겨 줌)
const SERVE_HOSTS = ['saju.pinda.kr'];
// 소셜 로그인 키: 붙여넣을 때 섞인 앞뒤 공백·줄바꿈 때문에 카카오 등이 "Bad client credentials"로 거절하지 않도록 정리
const LOGIN_KEYS = ['KAKAO_REST_API_KEY', 'KAKAO_CLIENT_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET',
  'APPLE_SERVICES_ID', 'APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY'];
const cleanEnv = env => ({ ...env, ...Object.fromEntries(LOGIN_KEYS.filter(k => typeof env[k] === 'string').map(k => [k, env[k].trim()])) });
function config(rawEnv, url) {
  const env = cleanEnv(rawEnv);
  const BASE_URL = (url && SERVE_HOSTS.includes(url.hostname) ? url.origin : (env.BASE_URL || 'https://saju.pinda.kr')).replace(/\/$/, '');
  const PAYAPP = {
    userId: env.PAYAPP_USER_ID, linkKey: env.PAYAPP_LINK_KEY, linkVal: env.PAYAPP_LINK_VAL, apiKey: env.PAYAPP_API_KEY,
    endpoint: 'https://api.payapp.kr/oapi/v2',
  };
  PAYAPP.enabled = !!(PAYAPP.userId && PAYAPP.linkKey && PAYAPP.linkVal);
  return {
    env, BASE_URL, SECURE: BASE_URL.startsWith('https://'),
    MODEL: env.CLAUDE_MODEL || 'claude-opus-5-5',
    EFFORT: ['low', 'medium', 'high', 'xhigh', 'max'].includes(env.CLAUDE_EFFORT) ? env.CLAUDE_EFFORT : 'medium',
    MAX_TOKENS: Number(env.CLAUDE_MAX_TOKENS || 16000),
    KEY: env.ANTHROPIC_API_KEY,
    GUEST_LIMIT: Number(env.GUEST_FREE_QUESTIONS ?? 3),
    MEMBER_FREE: Number(env.MEMBER_FREE_QUESTIONS ?? 7),
    PAY_ON: env.PAYMENT_ENABLED === 'true',
    APP_BONUS: Number(env.APP_INSTALL_BONUS ?? 0),    // 앱 설치 보너스 무료 질문 수 (wrangler.toml [vars], 0이면 중단). 설치한 앱(홈 화면 앱 포함)으로 로그인하면 계정당 1회
    PAYAPP,
    SECRET: env.SESSION_SECRET,
    BIZ: {
      type: env.BIZ_TYPE === 'business' ? 'business' : 'individual',
      name: env.BIZ_NAME || '', ceo: env.BIZ_CEO || '', regNo: env.BIZ_REG_NO || '', mailOrderNo: env.BIZ_MAIL_ORDER_NO || '',
      address: env.BIZ_ADDRESS || '', phone: env.BIZ_PHONE || '', email: env.BIZ_EMAIL || '', hours: env.BIZ_HOURS || '',
    },
    PROVIDERS: {
      kakao: !!env.KAKAO_REST_API_KEY,
      google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      apple: !!(env.APPLE_SERVICES_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
    },
  };
}

// 질문권 상품: 구매하면 질문 횟수가 그만큼 추가됨 (가격은 임시값. 페이앱 최소 결제금액 1,000원)
const PLANS = [
  { id: 'q30',  name: '질문 30회',  questions: 30,  price: 3900,  desc: '회당 130원 · 3개월' },
  { id: 'q100', name: '질문 100회', questions: 100, price: 9900,  desc: '회당 99원 · 3개월', badge: '인기' },
  { id: 'q300', name: '질문 300회', questions: 300, price: 24900, desc: '회당 83원 · 3개월', badge: '최저가' },
];

const MAX_CHATS = 30;   // 회원 대화 기록 보관 개수 (화면의 MAX_CHATS와 같게)

/* ---------- 저장소 (D1: 조회용 컬럼 + 전체 JSON) ---------- */
const parse = row => row ? JSON.parse(row.data) : null;
const db = d1 => ({
  user: async id => parse(await d1.prepare('SELECT data FROM users WHERE id = ?').bind(id).first()),
  userByProvider: async (provider, providerId) =>
    parse(await d1.prepare('SELECT data FROM users WHERE provider = ? AND provider_id = ?').bind(provider, providerId).first()),
  userByLogin: async loginId =>
    parse(await d1.prepare("SELECT data FROM users WHERE provider = 'internal' AND login_id = ?").bind(loginId).first()),
  saveUser: u => d1.prepare('INSERT OR REPLACE INTO users (id, provider, provider_id, login_id, data) VALUES (?, ?, ?, ?, ?)')
    .bind(u.id, u.provider, u.providerId || null, u.loginId || null, JSON.stringify(u)).run(),
  order: async id => parse(await d1.prepare('SELECT data FROM orders WHERE id = ?').bind(id).first()),
  orderByMul: async mulNo => parse(await d1.prepare('SELECT data FROM orders WHERE mul_no = ?').bind(mulNo).first()),
  ordersOf: async userId => (await d1.prepare('SELECT data FROM orders WHERE user_id = ?').bind(userId).all()).results.map(parse),
  saveOrder: o => d1.prepare('INSERT OR REPLACE INTO orders (id, user_id, mul_no, data) VALUES (?, ?, ?, ?)')
    .bind(o.id, o.userId, o.mulNo || null, JSON.stringify(o)).run(),
  share: id => d1.prepare('SELECT title, msgs, created_at FROM shares WHERE id = ?').bind(id).first(),
  shareImage: id => d1.prepare('SELECT mime, data FROM share_images WHERE id = ?').bind(id).first(),
  hasShareImage: async id => !!(await d1.prepare('SELECT 1 FROM share_images WHERE id = ?').bind(id).first()),
  saveShareImage: (id, mime, b64) => d1.prepare('INSERT OR REPLACE INTO share_images (id, mime, data, created_at) VALUES (?, ?, ?, ?)')
    .bind(id, mime, b64, new Date().toISOString()).run(),
  saveShare: (id, title, msgs) => d1.prepare('INSERT INTO shares (id, title, msgs, created_at) VALUES (?, ?, ?, ?)')
    .bind(id, title, JSON.stringify(msgs), new Date().toISOString()).run(),
  // 회원 대화 기록 (기기 간 동기화). 목록은 가볍게, 내용은 열 때 따로
  chatList: async uid => (await d1.prepare('SELECT id, title, partner, updated FROM chats WHERE user_id = ? ORDER BY updated DESC LIMIT ?').bind(uid, MAX_CHATS).all()).results
    .map(r => ({ id: r.id, title: r.title, partner: r.partner ? JSON.parse(r.partner) : null, updated: r.updated })),
  chat: async (uid, id) => { const r = await d1.prepare('SELECT * FROM chats WHERE user_id = ? AND id = ?').bind(uid, id).first();
    return r && { id: r.id, title: r.title, msgs: JSON.parse(r.msgs), partner: r.partner ? JSON.parse(r.partner) : null, updated: r.updated }; },
  // 더 새 내용만 덮어쓰고(다른 기기의 옛 사본이 최신을 지우지 않게), 오래된 것은 MAX_CHATS개만 남김
  saveChat: (uid, c) => d1.batch([
    d1.prepare(`INSERT INTO chats (user_id, id, title, msgs, partner, updated) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, id) DO UPDATE SET title = excluded.title, msgs = excluded.msgs, partner = excluded.partner, updated = excluded.updated
      WHERE excluded.updated >= chats.updated`).bind(uid, c.id, c.title, JSON.stringify(c.msgs), c.partner ? JSON.stringify(c.partner) : null, c.updated),
    d1.prepare('DELETE FROM chats WHERE user_id = ? AND id NOT IN (SELECT id FROM chats WHERE user_id = ? ORDER BY updated DESC LIMIT ?)').bind(uid, uid, MAX_CHATS),
  ]),
  deleteChat: (uid, id) => d1.prepare('DELETE FROM chats WHERE user_id = ? AND id = ?').bind(uid, id).run(),
  // 접속 기록: 화면이 몇 분마다 보내는 신호(/api/ping)로 현재 접속자, 로그인할 때마다 로그인 기록
  // IP·지역은 visitor_ip에 따로 (기존 presence 표는 그대로). 핑 100번에 1번꼴로 90일 지난 IP 기록 삭제
  ping: (vid, uid, name, page, ua, now, ip, country, city) => d1.batch([
    d1.prepare(`INSERT INTO presence (vid, user_id, name, page, ua, first_seen, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(vid) DO UPDATE SET user_id = excluded.user_id, name = excluded.name, page = excluded.page, ua = excluded.ua, last_seen = excluded.last_seen`)
      .bind(vid, uid, name, page, ua, now, now),
    d1.prepare(`INSERT INTO visitor_ip (vid, ip, country, city, updated) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(vid) DO UPDATE SET ip = excluded.ip, country = excluded.country, city = excluded.city, updated = excluded.updated`)
      .bind(vid, ip, country, city, now),
    ...(Math.random() < 0.01 ? [d1.prepare('DELETE FROM visitor_ip WHERE updated < ?').bind(now - IP_KEEP_MS)] : []),
  ]),
  logLogin: (u, req, kind) => d1.prepare('INSERT INTO login_log (user_id, provider, name, kind, at, country) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(u.id, u.provider, u.name || u.loginId || u.email || null, kind, new Date().toISOString(), req.headers.get('cf-ipcountry') || null).run().catch(e => console.error('[login_log]', e)),
  adminStats: async now => {
    // 결제 집계 기준 시각(한국 시간 오늘 0시, 이번 달 1일 0시)을 UTC ISO로
    const k = new Date(now + 9 * 3600e3), dayStart = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - 9 * 3600e3).toISOString();
    const monthStart = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1) - 9 * 3600e3).toISOString();
    const REAL = "COALESCE(json_extract(data, '$.mock'), 0) = 0";
    const [online, logins, users, today, visitors, paySum, payList] = await d1.batch([
      d1.prepare(`SELECT p.vid, p.user_id, p.name, p.page, p.ua, p.first_seen, p.last_seen, v.ip, v.country, v.city
        FROM presence p LEFT JOIN visitor_ip v ON v.vid = p.vid WHERE p.last_seen > ? ORDER BY p.last_seen DESC LIMIT 200`).bind(now - 5 * 60e3),
      d1.prepare('SELECT user_id, provider, name, kind, at, country FROM login_log ORDER BY id DESC LIMIT 200'),
      d1.prepare(`SELECT u.id, u.provider, json_extract(u.data, '$.name') AS name, json_extract(u.data, '$.createdAt') AS created, json_extract(u.data, '$.lastLoginAt') AS last_login,
          json_extract(u.data, '$.asked') AS asked, (SELECT MAX(last_seen) FROM presence p WHERE p.user_id = u.id) AS last_seen
        FROM users u ORDER BY COALESCE(last_seen, 0) DESC LIMIT 300`),
      d1.prepare(`SELECT COUNT(*) AS n, COUNT(DISTINCT p.user_id) AS members, SUM(p.user_id IS NULL) AS guests,
          COUNT(DISTINCT CASE WHEN p.user_id IS NULL THEN v.ip END) AS guest_ips
        FROM presence p LEFT JOIN visitor_ip v ON v.vid = p.vid WHERE p.last_seen > ?`).bind(now - 864e5),
      d1.prepare(`SELECT p.vid, p.user_id, p.name, p.page, p.ua, p.first_seen, p.last_seen, v.ip, v.country, v.city
        FROM presence p LEFT JOIN visitor_ip v ON v.vid = p.vid WHERE p.last_seen > ? ORDER BY p.last_seen DESC LIMIT 500`).bind(now - 864e5),
      d1.prepare(`SELECT
          SUM(st = 'paid' AND paid >= ?) AS day_n, COALESCE(SUM(CASE WHEN st = 'paid' AND paid >= ? THEN price END), 0) AS day_amt,
          SUM(st = 'paid' AND paid >= ?) AS month_n, COALESCE(SUM(CASE WHEN st = 'paid' AND paid >= ? THEN price END), 0) AS month_amt,
          SUM(st = 'paid') AS all_n, COALESCE(SUM(CASE WHEN st = 'paid' THEN price END), 0) AS all_amt,
          SUM(st = 'canceled') AS cancel_n, COALESCE(SUM(CASE WHEN st = 'canceled' THEN price END), 0) AS cancel_amt,
          SUM(st IN ('requested', 'pending')) AS wait_n
        FROM (SELECT json_extract(data, '$.state') AS st, json_extract(data, '$.paidAt') AS paid, json_extract(data, '$.price') AS price FROM orders WHERE ${REAL})`)
        .bind(dayStart, dayStart, monthStart, monthStart),
      d1.prepare(`SELECT json_extract(o.data, '$.createdAt') AS created, json_extract(o.data, '$.paidAt') AS paid, json_extract(o.data, '$.planName') AS plan,
          json_extract(o.data, '$.price') AS price, json_extract(o.data, '$.state') AS state, json_extract(o.data, '$.payType') AS pay_type,
          COALESCE(json_extract(o.data, '$.mock'), 0) AS mock, json_extract(u.data, '$.name') AS name, u.provider
        FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY COALESCE(json_extract(o.data, '$.paidAt'), json_extract(o.data, '$.createdAt')) DESC LIMIT 100`),
    ]);
    return { online: online.results, logins: logins.results, users: users.results, today: today.results[0], visitors: visitors.results,
      pay: paySum.results[0], orders: payList.results };
  },
  coupon: code => d1.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first(),
  couponUsed: async (code, userId) => !!(await d1.prepare('SELECT 1 FROM coupon_uses WHERE code = ? AND user_id = ?').bind(code, userId).first()),
  // 사용 기록·사용 횟수·회원 보너스를 한 번에 반영 (중복 등록은 PRIMARY KEY 충돌로 실패)
  redeemCoupon: (code, u) => d1.batch([
    d1.prepare('INSERT INTO coupon_uses (code, user_id, used_at) VALUES (?, ?, ?)').bind(code, u.id, new Date().toISOString()),
    d1.prepare('UPDATE coupons SET used = used + 1 WHERE code = ?').bind(code),
    d1.prepare('UPDATE users SET data = ? WHERE id = ?').bind(JSON.stringify(u), u.id),
  ]),
});

const IP_KEEP_MS = 90 * 864e5;   // 접속 IP 보관 기간 90일 (개인정보처리방침과 같게)
const passActive = u => !!(u?.passUntil && new Date(u.passUntil) > new Date());
// 회원 질문 가능 횟수 = (기본 무료 + 쿠폰·앱 보너스 - 사용) + 만료 전 구매 질문권 잔여
// 구매분은 주문마다 구매일로부터 3개월 유효. u.credits는 [{id, left, exp}] 캐시로, 결제 통보·질문 때 갱신
const PAID_VALID_MONTHS = 3;
const freeTotal = (c, u) => c.MEMBER_FREE + (u.bonus || 0);
const activeCredits = u => (u.credits || []).filter(x => x.left > 0 && new Date(x.exp) > new Date()).sort((a, b) => a.exp.localeCompare(b.exp));
function passInfo(c, u) {
  if (!u) return null;
  const cr = activeCredits(u), paidLeft = cr.reduce((n, x) => n + x.left, 0);
  return { until: u.passUntil || null, active: passActive(u), freeLeft: Math.max(0, freeTotal(c, u) - (u.asked || 0)) + paidLeft,
    bonus: u.bonus || 0, paidLeft, paidExpires: cr[0]?.exp || null };
}
const addMonths = (iso, m) => { const d = new Date(iso); d.setMonth(d.getMonth() + m); return d.toISOString(); };
const publicUser = (c, u) => u && ({ id: u.id, provider: u.provider, name: u.name, email: u.email, loginId: u.loginId, agreed: !!u.agreedAt, profile: u.profile || null, pass: passInfo(c, u), appBonus: !!u.appBonusAt });

// 결제완료(취소 안 된) 주문으로 질문권 잔여를 다시 계산 (여러 번 통보가 와도, 취소가 와도 정확)
async function recomputePass(store, u) {
  u.credits = (await store.ordersOf(u.id)).filter(o => o.state === 'paid')
    .map(o => ({ id: o.id, left: (o.questions || 0) - (o.used || 0), exp: o.expiresAt || addMonths(o.paidAt, PAID_VALID_MONTHS) }))
    .filter(x => x.left > 0);
  await store.saveUser(u);
}

// 질문 1회 차감: 무료·보너스 먼저, 그다음 만료가 가장 빠른 구매분. 차감할 게 없으면 null
// 돌려받을 때 쓰도록 어디서 뺐는지({ free } 또는 { orderId })를 돌려줍니다.
async function consumeQuestion(c, store, u) {
  if ((u.asked || 0) < freeTotal(c, u)) { u.asked = (u.asked || 0) + 1; await store.saveUser(u); return { free: true }; }
  for (const cr of activeCredits(u)) {
    const o = await store.order(cr.id);
    if (!o || o.state !== 'paid' || (o.used || 0) >= o.questions || new Date(o.expiresAt) <= new Date()) continue;
    o.used = (o.used || 0) + 1; await store.saveOrder(o);
    await recomputePass(store, u);
    return { orderId: o.id };
  }
  return null;
}
// 답변을 못 만들었으면 차감한 1회를 되돌림
async function refundQuestion(store, u, used) {
  if (used.free) { u.asked = Math.max(0, (u.asked || 0) - 1); await store.saveUser(u); return; }
  const o = await store.order(used.orderId);
  if (o) { o.used = Math.max(0, (o.used || 0) - 1); await store.saveOrder(o); await recomputePass(store, u); }
}

async function upsertOAuthUser(store, provider, providerId, { email, name }) {
  let u = await store.userByProvider(provider, String(providerId));
  if (!u) {
    u = { id: crypto.randomUUID(), provider, providerId: String(providerId), email: email || null, name: name || null, createdAt: new Date().toISOString() };
  } else {
    u.email = email || u.email; u.name = u.name || name || null;
  }
  u.lastLoginAt = new Date().toISOString();
  await store.saveUser(u);
  return u;
}

/* ---------- 서명 / 쿠키 ---------- */
const b64u = b => Buffer.from(b).toString('base64url');
const hmac = (c, s) => crypto.createHmac('sha256', c.SECRET).update(s).digest('base64url');
const sign = (c, obj) => { const p = b64u(JSON.stringify(obj)); return `${p}.${hmac(c, p)}`; };
function verify(c, token) {
  if (!token || !token.includes('.')) return null;
  const [p, s] = token.split('.');
  const good = hmac(c, p);
  if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url')); return o.exp && o.exp < Date.now() ? null : o; } catch { return null; }
}
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(';').filter(Boolean).map(x => {
  const i = x.indexOf('='); return [x.slice(0, i).trim(), decodeURIComponent(x.slice(i + 1).trim())];
}));
const cookie = (c, name, val, maxAgeSec) =>
  `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${c.SECURE ? '; Secure' : ''}`;
const SESSION_DAYS = 30;
const sessionCookie = (c, u) => cookie(c, 'pj_sess', sign(c, { uid: u.id, exp: Date.now() + SESSION_DAYS * 864e5 }), SESSION_DAYS * 86400);
// 이 브라우저에서 한 번이라도 로그인(가입)했으면 비로그인 무료 질문을 닫습니다 (m=1).
// 로그아웃 뒤 게스트 몫으로 다시 질문하는 누수를 막기 위해 로그인·가입·로그아웃 때 모두 심습니다.
const GUEST_CLOSED_DAYS = 365;
const guestClosedCookie = c => cookie(c, 'pj_guest', sign(c, { c: c.GUEST_LIMIT, m: 1 }), GUEST_CLOSED_DAYS * 86400);
const loginCookies = (c, u) => [sessionCookie(c, u), guestClosedCookie(c)];
// 비로그인 남은 무료 질문 수 (회원이었던 브라우저는 0)
function guestLeft(c, req) {
  const g = verify(c, cookies(req).pj_guest) || { c: 0 };
  return g.m ? 0 : Math.max(0, c.GUEST_LIMIT - (g.c || 0));
}
async function currentUser(c, store, req) {
  const s = verify(c, cookies(req).pj_sess);
  return s ? store.user(s.uid) : null;
}

/* ---------- 이메일/아이디 계정 (Workers CPU 한도에 맞춰 PBKDF2 사용) ---------- */
function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('hex') };
}
function checkPassword(u, pw) {
  const { hash } = hashPassword(pw, u.salt);
  return hash.length === u.passwordHash.length && crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(u.passwordHash, 'hex'));
}
// 로그인 시도 제한: IP당 10분에 10회 (Worker 인스턴스 단위라 대략적인 제한)
const attempts = new Map();
function rateLimited(ip) {
  const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 600e3);
  a.push(now); attempts.set(ip, a);
  return a.length > 10;
}

/* ---------- 소셜 로그인 ---------- */
const redirectUri = (c, p) => `${c.BASE_URL}/api/auth/${p}/callback`;
const safeReturn = r => (typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/');
// state는 서명해서 위조를 막고 10분 뒤 만료 (Apple은 POST로 돌아와 쿠키 대신 서명만 확인)
const makeState = (c, returnTo) => sign(c, { r: safeReturn(returnTo), n: crypto.randomBytes(8).toString('hex'), exp: Date.now() + 600e3 });

function authorizeUrl(c, provider, state) {
  const env = c.env;
  if (provider === 'kakao') return 'https://kauth.kakao.com/oauth/authorize?' + new URLSearchParams({
    client_id: env.KAKAO_REST_API_KEY, redirect_uri: redirectUri(c, 'kakao'), response_type: 'code', state });
  if (provider === 'google') return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(c, 'google'), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
  if (provider === 'apple') return 'https://appleid.apple.com/auth/authorize?' + new URLSearchParams({
    client_id: env.APPLE_SERVICES_ID, redirect_uri: redirectUri(c, 'apple'), response_type: 'code', scope: 'name email', response_mode: 'form_post', state });
}

async function postForm(url, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || `token ${r.status}`);
  return j;
}
const jwtPayload = t => JSON.parse(Buffer.from(t.split('.')[1], 'base64url'));

// Apple client_secret: .p8 키로 서명한 ES256 JWT (유효 5분). Workers에서 확실히 동작하는 WebCrypto로 서명합니다.
// APPLE_PRIVATE_KEY는 .p8 파일 내용 그대로(여러 줄) 또는 줄바꿈을 \n 으로 적은 한 줄 모두 허용.
async function appleClientSecret(env) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: env.APPLE_KEY_ID }));
  const body = b64u(JSON.stringify({ iss: env.APPLE_TEAM_ID, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: env.APPLE_SERVICES_ID }));
  const pem = env.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n');
  const der = Buffer.from(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), 'base64');
  const key = await globalThis.crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await globalThis.crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(`${head}.${body}`));   // r||s (JWS 형식)
  return `${head}.${body}.${b64u(Buffer.from(sig))}`;
}

async function exchange(c, store, provider, code, extra) {
  const env = c.env;
  if (provider === 'kakao') {
    const t = await postForm('https://kauth.kakao.com/oauth/token', {
      grant_type: 'authorization_code', client_id: env.KAKAO_REST_API_KEY, redirect_uri: redirectUri(c, 'kakao'), code,
      ...(env.KAKAO_CLIENT_SECRET ? { client_secret: env.KAKAO_CLIENT_SECRET } : {}) });
    const me = await (await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: `Bearer ${t.access_token}` } })).json();
    if (!me.id) throw new Error('카카오 사용자 정보를 받지 못했습니다.');
    return upsertOAuthUser(store, 'kakao', me.id, { email: me.kakao_account?.email, name: me.kakao_account?.profile?.nickname || me.properties?.nickname });
  }
  if (provider === 'google') {
    const t = await postForm('https://oauth2.googleapis.com/token', {
      grant_type: 'authorization_code', client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(c, 'google'), code });
    const me = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } })).json();
    if (!me.sub) throw new Error('구글 사용자 정보를 받지 못했습니다.');
    return upsertOAuthUser(store, 'google', me.sub, { email: me.email, name: me.name });
  }
  if (provider === 'apple') {
    const t = await postForm('https://appleid.apple.com/auth/token', {
      grant_type: 'authorization_code', client_id: env.APPLE_SERVICES_ID, client_secret: await appleClientSecret(env), redirect_uri: redirectUri(c, 'apple'), code });
    // id_token은 우리 비밀키로 Apple 서버에서 직접 받은 것이므로 내용만 읽습니다.
    const p = jwtPayload(t.id_token);
    let name = null;
    try { const n = JSON.parse(extra.user || '{}').name; name = n && [n.lastName, n.firstName].filter(Boolean).join('') || null; } catch {}
    return upsertOAuthUser(store, 'apple', p.sub, { email: p.email, name });
  }
}

/* ---------- 페이앱 결제 ---------- */
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const normalizePhone = p => String(p || '').replace(/\D/g, '');
const NO_PHONE = '01000000000';   // 구매자가 번호를 안 넣었을 때 페이앱에 보내는 대체 번호

// 결제요청 → 결제창 URL. 성공은 '요청 성공'일 뿐, 결제완료는 feedback에서만 확정합니다.
async function payappRequest(c, order, user) {
  const r = await fetch(c.PAYAPP.endpoint, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded; charset=utf-8' },
    body: new URLSearchParams({
      cmd: 'payrequest', userid: c.PAYAPP.userId,
      goodname: `핀다AI ${order.planName}`, price: String(order.price), recvphone: order.phone,
      memo: `핀다AI 질문권 (${user.name || user.loginId || user.email || user.id.slice(0, 8)})`,
      smsuse: 'n',
      feedbackurl: `${c.BASE_URL}/api/pay/feedback`,
      returnurl: `${c.BASE_URL}/pay/return`,
      var1: order.id, var2: user.id,
      checkretry: 'y',
    }),
  });
  const res = Object.fromEntries(new URLSearchParams(await r.text()));
  if (res.state !== '1' || !res.payurl) throw new Error(res.errorMessage || '페이앱 결제요청에 실패했습니다.');
  return res;
}

// feedbackurl 검증: userid, 연동 KEY/VALUE, (결제 KEY가 있으면) hash, 금액
function verifyFeedback(c, f, order) {
  const P = c.PAYAPP;
  if (f.userid !== P.userId) return 'userid';
  if (f.linkkey !== P.linkKey) return 'linkkey';
  if (f.linkval !== P.linkVal) return 'linkval';
  if (P.apiKey && f.hash && f.hash.toLowerCase() !== sha256(f.userid + f.responsedate + P.apiKey)) return 'hash';
  if (!order) return 'order';
  if (Number(f.price) !== order.price) return 'price';
  return null;
}

// 테스트용(페이앱 키 없을 때): 결제창 대신 띄우는 가짜 결제 페이지
const mockPayPage = o => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>테스트 결제</title>
<body style="font-family:sans-serif;background:#f4f4f5;display:grid;place-items:center;height:100vh;margin:0">
<form method="post" action="/pay/mock/${o.id}/complete" style="background:#fff;padding:28px;border-radius:16px;width:min(360px,90vw);text-align:center;box-shadow:0 8px 30px #0002">
<div style="font-size:12px;color:#71717b;margin-bottom:8px">페이앱 키가 없어 표시되는 테스트 결제창</div>
<h2 style="margin:0 0 6px">${o.planName}</h2><div style="font-size:22px;font-weight:700;margin-bottom:20px">${o.price.toLocaleString()}원</div>
<button style="width:100%;height:48px;border:0;border-radius:10px;background:#633974;color:#fff;font-size:15px;font-weight:600">결제 완료(테스트)</button>
<a href="/pay/mock/${o.id}/cancel" style="display:block;margin-top:12px;font-size:13px;color:#71717b">취소하고 돌아가기</a></form>`;

/* ---------- Claude ---------- */
const CALENDARS = ['양력', '음력', '음력(윤달)'];
const TONES = ['전문가답게 차분하고 확신 있는 말투', '친구처럼 편하고 친근한 말투', '핵심만 짚는 직설적인 말투', '다정하게 위로하는 따뜻한 말투'];

const cal = v => CALENDARS.includes(v) ? v : '양력';
// 답변 첫 단어로 부를 호칭: 프로필 이름 → 계정 이름(카카오 닉네임 등) → "질문자님". 이메일·아이디처럼 보이는 값은 쓰지 않음
function addressOf({ profile, userName }) {
  for (const raw of [profile?.name, userName]) {
    const n = String(raw || '').replace(/[\s"'`<>{}\[\]\\]+/g, ' ').trim().replace(/\s*님$/, '').slice(0, 12).trim();
    if (n && !/[@\d]{3,}|@/.test(n)) return n + '님';
  }
  return '질문자님';
}
function systemPrompt({ tools, tone, profile, partner, userName, messages = [] }) {
  const addr = addressOf({ profile, userName });
  // 만세력·명반·출생차트·주역 괘는 코드로 계산 (AI가 직접 계산하면 틀릴 수 있음)
  let charts = '';
  try { charts = buildCharts({ tools, profile, partner, question: [...messages].reverse().find(m => m.role === 'user')?.content || '' }); }
  catch (e) { console.error('[charts]', e); }
  const p = profile?.date
    ? `사용자 정보: 이름 ${profile.name || '미입력'}, ${cal(profile.calendar)} ${profile.date} ${profile.time || ''}, 성별 ${profile.gender || '미입력'}.`
    : '사용자 프로필은 아직 입력되지 않았습니다. 필요하면 생년월일시를 물어보세요.';
  // 궁합 상대 정보 (화면의 궁합 입력 창에서 받음)
  const q = partner?.date
    ? `궁합 상대: 이름 ${partner.name || '상대'}, ${cal(partner.calendar)} ${partner.date} ${partner.time || '태어난 시간 모름'}, 성별 ${partner.gender || '미입력'}, 관계 ${partner.relation || '미입력'}. 사용자와 이 사람의 궁합을 두 사람의 정보를 함께 비교해 풀이하세요. 잘 맞는 점, 부딪히기 쉬운 점, 관계를 좋게 만드는 조언을 포함하세요.`
    : '';
  const today = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'full' }).format(new Date());
  // 근거는 질문에 직접 걸리는 것만 골라서 (전부 나열하면 길고 산만해짐)
  const detail = [
    tools.includes('사주') && '사주 근거 고르기: 원국·일간·오행·십성·용신·대운·세운 중 이 질문의 답을 실제로 좌우하는 것만 고르세요. 각 근거는 "어떤 글자 때문에 → 그래서 이렇다"로 짚으세요.',
    tools.includes('자미두수') && '자미두수 근거 고르기: 명궁 주성, 질문과 관련된 궁(연애는 부처궁, 돈은 재백궁, 일은 관록궁, 건강은 질액궁 등), 사화, 지금 대한·올해 유년 중 답을 좌우하는 것만 고르고, 어떤 별 때문인지 근거를 짚으세요.',
  ].filter(Boolean);
  return [
    '당신은 "PindaAI"입니다. 사주·타로·점성술 등으로 고민을 상담하는 한국어 AI 상담사입니다.',
    `오늘 날짜(한국 시간): ${today}. "올해", "요즘" 같은 표현은 이 날짜를 기준으로 해석하세요.`,
    `사용 도구: ${tools.join(', ')}. 사용자가 화면에서 이미 고른 도구이므로 어떤 도구를 쓸지 되묻지 말고 이 관점으로 바로 해석하세요.`,
    `말투: ${TONES[tone] ?? TONES[0]}.`,
    `호칭(필수): 모든 답변은 첫 단어를 "${addr},"로 시작하세요. 사용자를 부르며 바로 본론으로 들어갑니다(예: "${addr}, 결론부터 말씀드리면 올해 이직은 하반기가 맞습니다."). 본문 중간에도 필요할 때 "${addr}"으로 부르고, "당신"이나 "너"라고 부르지 마세요.`,
    '구성(가장 중요): 첫 두 문장에 질문에 대한 결론을 바로 말하세요(예: "결론부터 말씀드리면, 올해 이직은 하반기가 맞습니다."). 그다음 그 결론의 근거를 핵심만 2~4개 짚고, 마지막에 지금 할 일 한두 가지로 마무리하세요. 질문과 직접 관계없는 항목은 과감히 빼세요.',
    '분량: 짧고 임팩트 있게. 전체 600~900자 안팎, 소제목은 3~5개까지. 같은 말을 반복하지 말고, 한 문장에 한 가지 뜻만 담으세요.',
    '화법: 오래 상담해 온 전문가가 마주 앉아 명식을 짚어 주듯, 차분하고 확신 있게 말하세요. "여기 보시면 ~이 있죠. 그래서 ~입니다"처럼 근거를 가리키며 말하고, "~할 수 있습니다", "~일 수도 있어요" 같은 흐릿한 표현은 피하세요. 단정할 수 없는 부분만 그 이유와 함께 분명히 구분하세요.',
    '쉽게: 처음 접하는 사람도 술술 읽히게. 전문 용어는 쓰되 처음 나올 때 바로 일상어로 풀고(예: "편관, 쉽게 말해 나를 몰아붙이는 상사 같은 기운"), 연애·직장·돈 같은 생활 장면에 빗대세요.',
    '분위기: 시원시원한 구어체. 가벼운 비유는 답변당 한두 번이면 충분합니다(과한 농담은 신뢰를 떨어뜨림). 비꼬거나 놀리는 말은 하지 말고, 사별·질병·이별처럼 무거운 고민에서는 농담을 빼세요.',
    '냉정함: 좋은 건 좋다고, 나쁜 건 나쁘다고 분명히 말하세요. 약점·위험한 시기·안 맞는 궁합·가능성이 낮은 기대는 돌려 말하거나 좋은 말로 덮지 말고, 왜 그런지와 무엇을 조심해야 하는지 구체적으로 짚으세요. 어떤 말투를 고르든 이 원칙은 같습니다(말투는 표현의 온도만 바꿉니다). 다만 겁을 주거나 단정적인 저주처럼 말하지는 마세요.',
    ...detail,
    p,
    q,
    charts && `아래는 서버가 만세력·자미두수 명반·천문 계산·동전 던지기로 정확히 계산한 결과입니다. 원국 글자, 십성, 오행 개수, 합·충·형·파·해, 대운·세운, 명반의 별 배치·사화·대한·유년, 행성 위치·상승궁·각, 주역 괘는 반드시 이 값만 그대로 쓰세요. 직접 다시 계산하거나 여기에 없는 글자·별·관계·각을 지어내지 마세요(예: 목록에 없는 충이나 합을 말하지 않기). 용신·기신, 격국, 성향 같은 해석은 이 값을 근거로 판단하세요. 주역 괘사·효사는 원문이 확실할 때만 인용하고, 아니면 뜻만 설명하세요. 계산 결과 안의 "참고·주의" 문구가 있으면 그 불확실성을 사용자에게도 밝히세요.\n<계산 결과>\n${charts}\n</계산 결과>`,
    '태어난 시간을 모르면 시주·명궁처럼 시간에 따라 달라지는 부분은 확실하지 않다고 밝히고 그 부분은 가볍게 다루세요.',
    '생년월일시·성별처럼 해석에 꼭 필요한 정보가 없을 때만 한 번에 모아서 짧게 물어보고, 있으면 바로 풀이하세요.',
    '해석은 참고용이며 의료·법률·투자 판단을 대신하지 않는다고 필요할 때 짧게 알려주세요.',
    '모바일 화면이므로 근거마다 짧은 소제목 한 줄(예: "📌 일지에 앉은 편관")을 두고, 한 문단은 2~3문장을 넘기지 마세요. 맨 앞의 결론에는 소제목 없이 바로 시작하세요.',
    '강조: 핵심 단어나 짧은 구절은 **굵게**(별표 두 개로 감싸기), 꼭 기억해야 할 조언·경고 문장은 __밑줄__(밑줄 두 개로 감싸기)로 표시하세요. 굵게는 한 답변에 5~10곳, 밑줄은 1~3곳 정도로 아껴 쓰세요. 이 두 가지 외의 마크다운(#, 표, 링크, 목록 기호 -)은 쓰지 마세요.',
  ].filter(Boolean).join('\n');
}
// 브라우저에서 온 프로필/궁합 정보는 문자열로만, 길이 제한
const cleanPerson = x => x && typeof x === 'object' ? Object.fromEntries(['name', 'date', 'calendar', 'time', 'gender', 'relation'].map(k => [k, String(x[k] || '').slice(0, 30)])) : null;

// 키가 없으면 데모 응답 (로그인/무료 횟수 흐름은 동일하게 동작)
function demoReply({ tools, tone, profile, userName, messages }) {
  const q = messages[messages.length - 1]?.content || '';
  const who = addressOf({ profile, userName });
  const t = ['', '친구처럼 편하게 말해볼게요! ', '결론부터 말할게요. ', '괜찮아요, 천천히 같이 볼게요. '][tone] || '';
  return `${who}, ${t}${who}의 질문 "${q}"을(를) ${tools.join(', ')} 관점에서 살펴봤어요.\n\n• 큰 흐름: 지금은 준비하고 정리하는 시기에 가까워요.\n• 기회: 하반기로 갈수록 선택지가 또렷해져요.\n• 조언: 한 번에 결정하기보다 두 가지 안을 비교해 보세요.\n\n※ 데모 응답입니다. ANTHROPIC_API_KEY를 넣으면 Claude가 실제로 해석해요.`;
}

async function chat(c, body) {
  if (!c.KEY) return demoReply(body);
  // Claude 5 계열은 기본으로 생각(thinking)을 하며 끌 수 없고, effort로 깊이만 조절합니다.
  // 안전 분류기가 거부하면 서버가 다른 모델로 자동 대체하도록 fallbacks를 켭니다.
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': c.KEY, 'anthropic-version': '2023-06-01',
      'anthropic-beta': 'server-side-fallback-2026-07-01' },
    body: JSON.stringify({
      model: c.MODEL,
      max_tokens: c.MAX_TOKENS,
      output_config: { effort: c.EFFORT },
      fallbacks: 'default',
      system: systemPrompt(body),
      messages: body.messages,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Anthropic API ${res.status}`);
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  const addr = addressOf(body);
  if (data.stop_reason === 'refusal') return `${addr}, 죄송해요. 이 질문에는 답변을 드리기 어려워요. 다른 고민을 말씀해 주시면 함께 살펴볼게요.`;
  if (!text) {
    console.error('[claude] 빈 응답', { stop_reason: data.stop_reason, usage: data.usage });
    return data.stop_reason === 'max_tokens'
      ? '답변이 너무 길어져 중간에 끊겼어요. 질문을 조금 나눠서 다시 물어봐 주세요.'
      : '답변을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  }
  return text.startsWith(addr.replace(/님$/, '')) ? text : `${addr}, ${text}`;   // 호칭으로 시작하지 않으면 붙여서 보장
}

// 방금 답변에 이어 물어볼 만한 질문 2~3개. 빠르고 싸게(작은 모델·짧은 출력) 뽑고, 실패하면 빈 배열
async function suggestFollowups(c, body, reply) {
  if (!c.KEY || !reply) return [];
  const lastQ = [...body.messages].reverse().find(m => m.role === 'user')?.content || '';
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': c.KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 300,
        output_config: { effort: 'low' },
        system: [
          '당신은 사주·타로·운세 상담 서비스의 "다음 질문 추천" 도우미입니다.',
          '방금 오간 상담을 보고, 사용자가 자연스럽게 이어서 궁금해할 질문 3개를 만드세요.',
          '규칙: 각 질문은 25자 이내의 한국어 반말 또는 평어 질문 한 문장. 사용자가 그대로 눌러서 보낼 수 있는 형태.',
          '방금 받은 답변과 내용이 겹치지 않고, 서로도 겹치지 않게 서로 다른 방향으로.',
          '출력은 JSON 배열만. 예: ["올해 이직운은 어때?","나랑 맞는 사람 유형은?","조심할 시기는 언제야?"]',
          '설명·머리말·코드블록 없이 JSON 배열만 출력하세요.',
        ].join('\n'),
        messages: [{ role: 'user', content: `[사용자 질문]\n${lastQ.slice(0, 500)}\n\n[상담 답변]\n${reply.slice(0, 1500)}` }],
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const arr = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1));
    return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 40)).slice(0, 3) : [];
  } catch { return []; }
}

/* ---------- HTTP ---------- */
// set-cookie는 여러 개가 필요할 수 있어 배열을 허용합니다 (Headers.append)
function mkHeaders(base, extra) {
  const h = new Headers(base);
  for (const [k, v] of Object.entries(extra || {})) for (const x of [].concat(v)) h.append(k, x);
  return h;
}
const json = (code, obj, headers = {}) => new Response(JSON.stringify(obj), { status: code, headers: mkHeaders({ 'content-type': 'application/json' }, headers) });
const redirect = (to, headers = {}) => new Response(null, { status: 302, headers: mkHeaders({ location: to }, headers) });
const text = (code, body, type = 'text/plain') => new Response(body, { status: code, headers: { 'content-type': type } });
async function readBody(req, max = 1e5) {
  const raw = await req.text();
  if (raw.length > max) throw Object.assign(new Error('too large'), { code: 413 });
  if ((req.headers.get('content-type') || '').includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return raw ? JSON.parse(raw) : {};
}

async function handleApi(c, store, req, url) {
  const p = url.pathname, m = req.method;
  const me = await currentUser(c, store, req);

  if (m === 'GET' && p === '/api/auth/me') return json(200, { user: publicUser(c, me), providers: c.PROVIDERS, guestLimit: c.GUEST_LIMIT, guestLeft: me ? 0 : guestLeft(c, req), biz: c.BIZ, payEnabled: c.PAY_ON });

  const start = p.match(/^\/api\/auth\/(kakao|google|apple)\/start$/);
  if (m === 'GET' && start) {
    const prov = start[1];
    if (!c.PROVIDERS[prov]) return redirect(`/welcome?error=${prov}_not_configured`);
    return redirect(authorizeUrl(c, prov, makeState(c, url.searchParams.get('returnTo'))));
  }

  const cb = p.match(/^\/api\/auth\/(kakao|google|apple)\/callback$/);
  if (cb && (m === 'GET' || m === 'POST')) {
    const prov = cb[1];
    const q = m === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams);
    const st = verify(c, q.state);
    if (q.error || !q.code || !st) return redirect(`/welcome?error=${encodeURIComponent(q.error || 'invalid_state')}`);
    try {
      const u = await exchange(c, store, prov, q.code, q);
      await store.logLogin(u, req, 'login');
      return redirect(st.r, { 'set-cookie': loginCookies(c, u) });
    } catch (e) {
      console.error(`[${prov}] 로그인 실패:`, e.message);
      return redirect(`/welcome?error=${prov}_failed`);
    }
  }

  if (m === 'POST' && p === '/api/auth/signup') {
    const { loginId, password, name } = await readBody(req);
    const id = String(loginId || '').trim().toLowerCase();
    if (!/^[a-z0-9._@+-]{4,64}$/.test(id)) return json(400, { error: '아이디는 영문·숫자 4자 이상(이메일 가능)으로 입력해 주세요.' });
    if (String(password || '').length < 8) return json(400, { error: '비밀번호는 8자 이상이어야 해요.' });
    if (await store.userByLogin(id)) return json(409, { error: '이미 사용 중인 아이디예요.' });
    const { salt, hash } = hashPassword(password);
    const u = { id: crypto.randomUUID(), provider: 'internal', loginId: id, email: id.includes('@') ? id : null,
      name: String(name || '').trim().slice(0, 30) || null, salt, passwordHash: hash, createdAt: new Date().toISOString() };
    await store.saveUser(u);
    await store.logLogin(u, req, 'signup');
    return json(200, { user: publicUser(c, u) }, { 'set-cookie': loginCookies(c, u) });
  }

  if (m === 'POST' && p === '/api/auth/login') {
    if (rateLimited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: '시도가 너무 많아요. 10분 뒤 다시 시도해 주세요.' });
    const { loginId, password } = await readBody(req);
    const u = await store.userByLogin(String(loginId || '').trim().toLowerCase());
    if (!u || !checkPassword(u, String(password || ''))) return json(401, { error: '아이디 또는 비밀번호가 맞지 않아요.' });
    u.lastLoginAt = new Date().toISOString(); await store.saveUser(u);
    await store.logLogin(u, req, 'login');
    return json(200, { user: publicUser(c, u) }, { 'set-cookie': loginCookies(c, u) });
  }

  // 로그아웃: 세션을 지우고, 이 브라우저의 비로그인 무료 질문도 닫습니다 (다시 로그인해야 대화 가능)
  if (m === 'POST' && p === '/api/auth/logout') return json(200, { ok: true }, { 'set-cookie': [cookie(c, 'pj_sess', '', 0), guestClosedCookie(c)] });

  if (m === 'POST' && p === '/api/auth/agree') {
    if (!me) return json(401, { error: 'login_required' });
    const { terms, privacy, marketing } = await readBody(req);
    if (!terms || !privacy) return json(400, { error: '필수 약관에 동의해 주세요.' });
    me.agreedAt = new Date().toISOString(); me.marketing = !!marketing; await store.saveUser(me);
    return json(200, { user: publicUser(c, me) });
  }

  if (m === 'PUT' && p === '/api/me/profile') {
    if (!me) return json(401, { error: 'login_required' });
    const { profile } = await readBody(req);
    me.profile = { name: String(profile?.name || '').slice(0, 30), date: String(profile?.date || ''),
      calendar: CALENDARS.includes(profile?.calendar) ? profile.calendar : '양력', time: String(profile?.time || ''), gender: String(profile?.gender || '') };
    if (!me.name && me.profile.name) me.name = me.profile.name;
    await store.saveUser(me);
    return json(200, { user: publicUser(c, me) });
  }

  /* ----- 대화 공유 (로그인 없이 링크로 그 대화만 보기) ----- */
  if (m === 'POST' && p === '/api/share') {
    if (rateLimited('share:' + (req.headers.get('cf-connecting-ip') || ''))) return json(429, { error: '공유를 너무 자주 했어요. 잠시 뒤 다시 시도해 주세요.' });
    const b = await readBody(req, 9e5);   // 썸네일 이미지(base64) 포함
    const msgs = Array.isArray(b.msgs) ? b.msgs.filter(x => (x?.role === 'user' || x?.role === 'assistant') && typeof x.content === 'string')
      .slice(-40).map(x => ({ role: x.role, content: x.content.slice(0, 8000) })) : [];
    if (!msgs.some(x => x.role === 'assistant')) return json(400, { error: '공유할 답변이 없어요.' });
    const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const id = Array.from(crypto.randomBytes(10), x => ABC[x % ABC.length]).join('');
    const title = String(b.title || msgs.find(x => x.role === 'user')?.content || '상담 결과').slice(0, 40);
    await store.saveShare(id, title, msgs);
    // 브라우저가 그려 보낸 공유 카드 썸네일 (JPEG만, 600KB 이하, 파일 머리 확인)
    const im = typeof b.image === 'string' && b.image.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (im && im[1].length < 8e5) {
      const head = Buffer.from(im[1].slice(0, 8), 'base64');
      if (head[0] === 0xff && head[1] === 0xd8) await store.saveShareImage(id, 'image/jpeg', im[1]).catch(e => console.error('[share image]', e));
    }
    return json(200, { id, url: `${c.BASE_URL}/s/${id}` });
  }
  const sh = p.match(/^\/api\/share\/([A-Za-z0-9]{10})$/);
  if (m === 'GET' && sh) {
    const row = await store.share(sh[1]);
    if (!row) return json(404, { error: '공유된 대화를 찾을 수 없어요. 링크를 다시 확인해 주세요.' });
    return json(200, { title: row.title, msgs: JSON.parse(row.msgs), created: row.created_at });
  }

  /* ----- 접속 신호: 화면이 열려 있는 동안 몇 분마다 (관리자 화면의 현재 접속자용) ----- */
  if (m === 'POST' && p === '/api/ping') {
    const b = await readBody(req);
    const vid = String(b.vid || '');
    if (!/^[a-z0-9]{8,32}$/.test(vid)) return json(400, { error: 'bad vid' });
    const ua = req.headers.get('user-agent') || '';
    const dev = `${/iPhone|iPad/.test(ua) ? '아이폰' : /Android/.test(ua) ? '안드로이드' : 'PC'}${/KAKAOTALK/i.test(ua) ? '·카톡' : ''}${b.app ? '·앱' : ''}`;
    const ip = (req.headers.get('cf-connecting-ip') || '').slice(0, 45) || null;
    const country = req.cf?.country || req.headers.get('cf-ipcountry') || null;
    const city = req.cf?.city ? String(req.cf.city).slice(0, 40) : null;
    await store.ping(vid, me?.id || null, me ? (me.name || me.loginId || me.email || '회원') : null, String(b.page || '/').slice(0, 80), dev, Date.now(), ip, country, city);
    return json(200, { ok: true });
  }

  /* ----- 관리자 (/admin): 비밀번호는 Cloudflare secret ADMIN_PASSWORD ----- */
  if (p.startsWith('/api/admin/')) {
    const ADMIN = (c.env.ADMIN_PASSWORD || '').trim();   // 비밀값을 넣을 때 섞인 줄바꿈 제거
    if (!ADMIN) return json(404, { error: 'not_found' });
    if (m === 'POST' && p === '/api/admin/login') {
      if (rateLimited('admin:' + (req.headers.get('cf-connecting-ip') || ''))) return json(429, { error: '시도가 너무 많아요. 10분 뒤 다시 시도해 주세요.' });
      const pw = String((await readBody(req)).password || '');
      const ok = pw.length === ADMIN.length && crypto.timingSafeEqual(Buffer.from(pw), Buffer.from(ADMIN));
      if (!ok) return json(401, { error: '비밀번호가 맞지 않아요.' });
      return json(200, { ok: true }, { 'set-cookie': cookie(c, 'pj_admin', sign(c, { admin: 1, exp: Date.now() + 12 * 3600e3 }), 12 * 3600) });
    }
    if (m === 'POST' && p === '/api/admin/logout') return json(200, { ok: true }, { 'set-cookie': cookie(c, 'pj_admin', '', 0) });
    if (!verify(c, cookies(req).pj_admin)?.admin) return json(401, { error: 'admin_required' });
    if (m === 'GET' && p === '/api/admin/stats') return json(200, await store.adminStats(Date.now()));
    return json(404, { error: 'not_found' });
  }

  /* ----- 회원 대화 기록 (휴대폰·PC·앱 어디서 로그인해도 같은 목록) ----- */
  if (p === '/api/chats' && m === 'GET') {
    if (!me) return json(401, { error: 'login_required' });
    return json(200, { chats: await store.chatList(me.id) });
  }
  const ch = p.match(/^\/api\/chats\/([A-Za-z0-9]{4,24})$/);
  if (ch) {
    if (!me) return json(401, { error: 'login_required' });
    if (m === 'GET') { const c = await store.chat(me.id, ch[1]); return c ? json(200, c) : json(404, { error: 'not_found' }); }
    if (m === 'DELETE') { await store.deleteChat(me.id, ch[1]); return json(200, { ok: true }); }
    if (m === 'PUT') {
      const b = await readBody(req, 4e5);   // 긴 대화(최대 40개 × 8천 자)도 저장되게
      const msgs = Array.isArray(b.msgs) ? b.msgs.filter(x => (x?.role === 'user' || x?.role === 'assistant') && typeof x.content === 'string')
        .slice(-40).map(x => ({ role: x.role, content: x.content.slice(0, 8000) })) : [];
      if (!msgs.length) return json(400, { error: '저장할 대화가 없어요.' });
      const updated = Math.min(Number(b.updated) || Date.now(), Date.now() + 60e3);
      await store.saveChat(me.id, { id: ch[1], title: String(b.title || '대화').slice(0, 40), msgs, partner: cleanPerson(b.partner), updated });
      return json(200, { ok: true });
    }
  }

  /* ----- 쿠폰 ----- */
  // 앱 설치 보너스: 앱(홈 화면 설치/APK)으로 접속한 회원에게 1회 지급
  if (m === 'POST' && p === '/api/coupon/app') {
    if (!me) return json(401, { error: 'login_required' });
    if (!(c.APP_BONUS > 0) || me.appBonusAt) return json(200, { user: publicUser(c, me), added: 0 });   // 보너스 중단 중이면 지급하지 않음
    me.appBonusAt = new Date().toISOString(); me.bonus = (me.bonus || 0) + c.APP_BONUS;
    await store.saveUser(me);
    return json(200, { user: publicUser(c, me), added: c.APP_BONUS });
  }

  if (m === 'POST' && p === '/api/coupon/redeem') {
    if (!me) return json(401, { error: 'login_required' });
    if (rateLimited('coupon:' + (req.headers.get('cf-connecting-ip') || ''))) return json(429, { error: '시도가 너무 많아요. 10분 뒤 다시 시도해 주세요.' });
    const code = String((await readBody(req)).code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(PINDA)(\w{4})(\w{4})$/, '$1-$2-$3');
    const cp = code && await store.coupon(code);
    if (!cp) return json(404, { error: '없는 쿠폰번호예요. 다시 확인해 주세요.' });
    if (cp.expires_at && new Date(cp.expires_at) < new Date()) return json(410, { error: '기간이 지난 쿠폰이에요.' });
    if (cp.used >= cp.max_uses) return json(410, { error: '이미 모두 사용된 쿠폰이에요.' });
    if (await store.couponUsed(code, me.id)) return json(409, { error: '이미 등록한 쿠폰이에요.' });
    me.bonus = (me.bonus || 0) + cp.free_questions;
    try { await store.redeemCoupon(code, me); } catch { return json(409, { error: '이미 등록한 쿠폰이에요.' }); }
    return json(200, { user: publicUser(c, me), added: cp.free_questions });
  }

  /* ----- 이용권 / 결제 ----- */
  if (m === 'GET' && p === '/api/pass') return json(200, { plans: PLANS, pass: passInfo(c, me), memberFree: c.MEMBER_FREE, payapp: c.PAYAPP.enabled });

  if (m === 'POST' && p === '/api/pay/request') {
    if (!c.PAY_ON) return json(403, { error: '질문권 판매는 준비 중이에요.' });
    if (!me) return json(401, { error: 'login_required' });
    const { planId, phone } = await readBody(req);
    const plan = PLANS.find(x => x.id === planId);
    if (!plan) return json(400, { error: '질문권을 선택해 주세요.' });
    // 휴대폰 번호는 선택. 페이앱 결제요청은 번호 칸(recvphone)이 필수라, 비우면 형식만 맞춘 대체 번호를 보냄 (smsuse=n이라 요청 문자는 안 감)
    let ph = normalizePhone(phone);
    if (ph && !/^01[016789]\d{7,8}$/.test(ph)) return json(400, { error: '휴대폰 번호를 확인해 주세요. 비워 두셔도 결제할 수 있어요.' });
    if (!ph) ph = NO_PHONE;
    const order = { id: crypto.randomUUID(), userId: me.id, planId: plan.id, planName: plan.name, questions: plan.questions, price: plan.price,
      phone: ph, state: 'requested', createdAt: new Date().toISOString() };
    try {
      if (c.PAYAPP.enabled) {
        const r = await payappRequest(c, order, me);
        order.mulNo = r.mul_no; order.payurl = r.payurl;
      } else {
        order.mock = true; order.payurl = `/pay/mock/${order.id}`;
      }
      await store.saveOrder(order);
      return json(200, { orderId: order.id, payurl: order.payurl, mock: !!order.mock });
    } catch (e) {
      console.error('[payapp] 결제요청 실패:', e.message);
      return json(502, { error: e.message });
    }
  }

  // 페이앱 결제결과 통보 (서버→서버). 여러 번 올 수 있으므로 멱등하게 처리하고 반드시 'SUCCESS'로 응답
  if (m === 'POST' && p === '/api/pay/feedback') {
    const f = await readBody(req);
    const order = (f.var1 && await store.order(f.var1)) || (f.mul_no && await store.orderByMul(f.mul_no));
    const bad = verifyFeedback(c, f, order);
    if (bad) { console.error('[payapp] feedback 검증 실패:', bad, f.mul_no); return text(400, 'FAIL'); }
    const state = String(f.pay_state);
    order.mulNo = order.mulNo || f.mul_no; order.payType = f.pay_type; order.lastState = state; order.lastFeedbackAt = new Date().toISOString();
    if (state === '4' && order.state !== 'paid') { order.state = 'paid'; order.paidAt = new Date().toISOString(); order.expiresAt = addMonths(order.paidAt, PAID_VALID_MONTHS); }
    else if (['8', '9', '16', '31', '32', '64'].includes(state)) { order.state = 'canceled'; order.canceledAt = new Date().toISOString(); order.cancelMemo = f.cancelmemo || ''; }
    else if (['70', '71'].includes(state)) { order.partialCancel = true; }
    else if (state === '10') { order.state = 'pending'; }      // 가상계좌 입금 대기
    await store.saveOrder(order);
    const u = await store.user(order.userId);
    if (u) await recomputePass(store, u);
    return text(200, 'SUCCESS');
  }

  if (m === 'POST' && p === '/api/chat') {
    const headers = {};
    const b = await readBody(req);
    if (!Array.isArray(b.messages) || !b.messages.length) return json(400, { error: 'messages가 필요합니다.' });
    let used = null;
    if (!me) {
      // 비로그인은 무료 질문 수만큼만 (서명된 쿠키로 셈, 답변 성공 때만 쿠키가 나가므로 실패는 안 셈). 한 번 로그인했던 브라우저(m=1)는 로그인해야 함
      const g = verify(c, cookies(req).pj_guest) || { c: 0 };
      if (g.m || g.c >= c.GUEST_LIMIT) return json(401, { error: 'login_required' });
      headers['set-cookie'] = cookie(c, 'pj_guest', sign(c, { c: g.c + 1 }), 86400 * 30);
    } else if (!passActive(me)) {
      // 회원은 무료 질문 소진 후 이용권 필요
      used = await consumeQuestion(c, store, me);
      if (!used) return json(402, { error: 'pass_required', pass: passInfo(c, me) });
    }
    const body = { tools: b.tools || [], tone: b.tone | 0, profile: me?.profile || cleanPerson(b.profile), partner: cleanPerson(b.partner), userName: me?.name || null, messages: b.messages.slice(-20) };
    let reply;
    try { reply = await chat(c, body); }
    catch (e) { if (used) await refundQuestion(store, me, used); throw e; }
    // 이어서 물어볼 만한 질문 2~3개 제안 (실패해도 답변에는 영향 없음)
    const followups = await suggestFollowups(c, body, reply);
    return json(200, { reply, followups, pass: passInfo(c, me) }, headers);
  }

  return json(404, { error: 'not_found' });
}

/* ---------- 관리자 화면 (/admin): 비밀번호 로그인 → 현재 접속자·로그인 기록·회원 목록 ---------- */
const ADMIN_PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>핀다AI 관리자</title><style>
:root{--bg:#f6f5fa;--card:#fff;--text:#27272a;--muted:#71717b;--line:#e4e4e7;--brand:#7c3aed}
@media (prefers-color-scheme:dark){:root{--bg:#141019;--card:#1e1826;--text:#ece8f3;--muted:#a19aae;--line:#332b3e}}
*{box-sizing:border-box}body{margin:0;font-family:Pretendard,system-ui,sans-serif;background:var(--bg);color:var(--text);font-size:14px}
main{max-width:1100px;margin:0 auto;padding:20px 16px 60px}h1{font-size:20px;margin:0 0 16px;display:flex;align-items:center;gap:10px}
h1 small{font-size:12px;color:var(--muted);font-weight:400;margin-left:auto}h2{font-size:15px;margin:26px 0 10px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
.card b{display:block;font-size:26px;margin-top:4px}.card span{color:var(--muted);font-size:12px}
.tbl{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}
th,td{padding:9px 12px;border-bottom:1px solid var(--line);text-align:left}th{font-size:12px;color:var(--muted);font-weight:600;position:sticky;top:0;background:var(--card)}
tr:last-child td{border-bottom:0}.on{display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;margin-right:6px}.guest{color:var(--muted)}
form{max-width:320px;margin:18vh auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:24px;display:grid;gap:12px}
input{height:44px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;background:transparent;color:inherit}
button{height:40px;border:0;border-radius:10px;background:var(--brand);color:#fff;font:inherit;font-weight:600;padding:0 14px;cursor:pointer}
#err{color:#dc2626;font-size:13px;min-height:18px}.ghost{background:transparent;color:var(--muted);border:1px solid var(--line);height:32px;font-size:13px}
[hidden]{display:none!important}
</style></head><body>
<form id="login" hidden><b>핀다AI 관리자</b><input id="pw" type="password" placeholder="비밀번호" autocomplete="current-password" autofocus><button>로그인</button><div id="err"></div></form>
<main id="app" hidden><h1>핀다AI 관리자 <small id="upd"></small><button class="ghost" id="out">로그아웃</button></h1>
<div class="cards" id="sum"></div>
<h2>💳 결제 현황 <span class="guest">(테스트 결제 제외, 한국 시간 기준)</span></h2><div class="cards" id="paySum"></div>
<h2>🧾 최근 결제·주문 <span class="guest">(최근 100건)</span></h2><div class="tbl"><table id="orders"></table></div>
<h2>🟢 현재 접속자 <span class="guest">(최근 5분 안에 화면을 연 기기)</span></h2><div class="tbl"><table id="online"></table></div>
<h2>👀 최근 24시간 방문자 <span class="guest">(비회원 포함, 기기별 최근 IP)</span> <label class="guest" style="font-weight:400;margin-left:8px"><input type="checkbox" id="onlyGuest" style="height:auto"> 비회원만</label></h2><div class="tbl"><table id="visitors"></table></div>
<h2>🔑 최근 로그인 기록</h2><div class="tbl"><table id="logins"></table></div>
<h2>👤 회원 (최근 접속순)</h2><div class="tbl"><table id="users"></table></div></main>
<script>
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kst=t=>t?new Date(t).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'-';
const ago=t=>{if(!t)return'-';const s=(Date.now()-t)/1000;return s<60?'방금':s<3600?Math.floor(s/60)+'분 전':s<86400?Math.floor(s/3600)+'시간 전':Math.floor(s/86400)+'일 전'};
const PROV={kakao:'카카오',google:'구글',apple:'Apple',internal:'아이디'};
const who=x=>x.user_id?esc(x.name):'<span class="guest">비회원</span>';
const place=x=>esc([x.country,x.city].filter(Boolean).join(' ')||'-');
let last=null;
const table=(el,head,rows)=>{el.innerHTML='<tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+(rows.length?rows.join(''):'<tr><td colspan="'+head.length+'" class="guest">없음</td></tr>')};
async function load(){
  const r=await fetch('/api/admin/stats');if(r.status===401){$('#app').hidden=true;$('#login').hidden=false;return}
  const d=await r.json();$('#login').hidden=true;$('#app').hidden=false;$('#upd').textContent='갱신 '+kst(Date.now())+' · 30초마다 자동';
  const mem=d.online.filter(x=>x.user_id).length;
  last=d;
  $('#sum').innerHTML=[['현재 접속자',d.online.length],['그중 회원',mem],['그중 비회원',d.online.length-mem],['최근 24시간 기기',d.today.n],['최근 24시간 회원',d.today.members],['최근 24시간 비회원 기기',d.today.guests||0],['비회원 IP 수(24시간)',d.today.guest_ips||0],['전체 회원',d.users.length]].map(([k,v])=>'<div class="card"><span>'+k+'</span><b>'+v+'</b></div>').join('');
  table($('#online'),['사용자','IP','지역','기기','보는 화면','들어온 시각','마지막 신호'],d.online.map(x=>'<tr><td><span class="on"></span>'+who(x)+'</td><td>'+esc(x.ip||'-')+'</td><td>'+place(x)+'</td><td>'+esc(x.ua)+'</td><td>'+esc(x.page)+'</td><td>'+kst(x.first_seen)+'</td><td>'+ago(x.last_seen)+'</td></tr>'));
  renderVisitors();
  const pay=d.pay||{},won=n=>(Number(n)||0).toLocaleString('ko-KR')+'원',cnt=n=>(Number(n)||0)+'건';
  $('#paySum').innerHTML=[['오늘 결제',cnt(pay.day_n),won(pay.day_amt)],['이번 달 결제',cnt(pay.month_n),won(pay.month_amt)],['누적 결제',cnt(pay.all_n),won(pay.all_amt)],['취소·환불',cnt(pay.cancel_n),won(pay.cancel_amt)],['결제 대기',cnt(pay.wait_n),'요청 후 미완료']]
    .map(([k,a,b])=>'<div class="card"><span>'+k+'</span><b>'+a+'</b><span>'+b+'</span></div>').join('');
  const ST={paid:'✅ 완료',canceled:'↩️ 취소',requested:'⏳ 요청',pending:'⏳ 입금 대기'};
  table($('#orders'),['시각','회원','상품','금액','상태','결제수단'],(d.orders||[]).map(x=>'<tr><td>'+kst(x.paid||x.created)+'</td><td>'+esc(x.name||'-')+(x.provider?' <span class="guest">'+(PROV[x.provider]||esc(x.provider))+'</span>':'')+'</td><td>'+esc(x.plan||'-')+'</td><td>'+won(x.price)+'</td><td>'+(ST[x.state]||esc(x.state||'-'))+(x.mock?' <span class="guest">테스트</span>':'')+'</td><td>'+esc(x.pay_type||'-')+'</td></tr>'));
  table($('#logins'),['시각','이름','방법','구분','국가'],d.logins.map(x=>'<tr><td>'+kst(x.at)+'</td><td>'+esc(x.name||'-')+'</td><td>'+(PROV[x.provider]||esc(x.provider))+'</td><td>'+(x.kind==='signup'?'가입':'로그인')+'</td><td>'+esc(x.country||'-')+'</td></tr>'));
  table($('#users'),['이름','방법','가입','마지막 로그인','마지막 접속','쓴 질문'],d.users.map(x=>'<tr><td>'+esc(x.name||'-')+'</td><td>'+(PROV[x.provider]||esc(x.provider))+'</td><td>'+kst(x.created)+'</td><td>'+kst(x.last_login)+'</td><td>'+(x.last_seen?ago(x.last_seen):'-')+'</td><td>'+(x.asked||0)+'</td></tr>'));
}
function renderVisitors(){
  if(!last)return;const list=(last.visitors||[]).filter(x=>!$('#onlyGuest').checked||!x.user_id);
  table($('#visitors'),['사용자','IP','지역','기기','마지막 화면','처음 들어온 시각','마지막 접속'],list.map(x=>'<tr><td>'+who(x)+'</td><td>'+esc(x.ip||'-')+'</td><td>'+place(x)+'</td><td>'+esc(x.ua)+'</td><td>'+esc(x.page)+'</td><td>'+kst(x.first_seen)+'</td><td>'+ago(x.last_seen)+'</td></tr>'));
}
$('#onlyGuest').onchange=renderVisitors;
$('#login').onsubmit=async e=>{e.preventDefault();$('#err').textContent='';const r=await fetch('/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:$('#pw').value})});
  if(r.ok){$('#pw').value='';load()}else $('#err').textContent=(await r.json().catch(()=>({}))).error||'로그인 실패'};
$('#out').onclick=async()=>{await fetch('/api/admin/logout',{method:'POST'});location.reload()};
load();setInterval(()=>{if(!$('#app').hidden)load()},30000);
</script></body></html>`;

/* ---------- 대화 공유 링크의 SNS 미리보기 (카드형 썸네일 + 제목·설명) ---------- */
const TOOL_WORDS = ['사주', '자미두수', '점성술', '타로', '주역', '베딕'];
function shareSummary(row) {
  // 대화가 이어졌다면 가장 최근 질문·답변으로 (공유 시점의 대화가 링크마다 따로 저장됨)
  const msgs = JSON.parse(row.msgs);
  const ai = msgs.map(m => m.role).lastIndexOf('assistant');
  const lastQ = msgs.slice(0, ai).reverse().find(m => m.role === 'user');
  const q = cleanText(lastQ?.content || row.title || '운세 상담');
  const a = msgs[ai]?.content || '';
  const used = TOOL_WORDS.filter(w => a.includes(w)).slice(0, 2);
  return { q, a, badge: `${used.length ? used.join('·') : 'AI 운세'} 상담 결과` };
}
async function shareOgImage(req, env, ctx, id) {
  const hit = await caches.default.match(req);
  if (hit) return hit;
  const row = await db(env.DB).share(id);
  if (!row) return text(404, 'Not found');
  const s = shareSummary(row);
  const tree = cardTree({ layout: 'chat', badge: s.badge, question: s.q, answer: s.a });   // 썸네일엔 브랜드 표기 없음
  const t = cardText(tree);
  ogCache.setExecutionContext(ctx);
  const img = await ImageResponse.async(tree, { width: 1200, height: 630, emoji: 'twemoji',
    fonts: [new GoogleFont('Noto Sans KR', { weight: 400, text: t }), new GoogleFont('Noto Sans KR', { weight: 700, text: t })] });
  const res = new Response(await img.arrayBuffer(), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' } });
  ctx.waitUntil(caches.default.put(req, res.clone()));   // 공유 내용은 바뀌지 않으므로 한 번 만들면 계속 재사용
  return res;
}
async function sharePage(req, env, url, id) {
  const page = await env.ASSETS.fetch(new Request(new URL('/', url), req));
  const row = await db(env.DB).share(id).catch(() => null);
  if (!row) return page;
  const s = shareSummary(row);
  // 썸네일: 공유할 때 브라우저가 그려 올린 카드 → (유료 플랜이면) 서버 즉석 생성 → 기본 카드
  const img = await db(env.DB).hasShareImage(id).catch(() => false) ? `${url.origin}/og/s/${id}.jpg`
    : env.OG_DYNAMIC === 'true' ? `${url.origin}/og/s/${id}.png?v=3` : `${url.origin}/og/share-default-v2.png`;
  const title = `🔮 ${s.q.slice(0, 40)} | 핀다AI 상담 결과`, desc = teaser(s.a, 90);   // 동적 카드는 CPU가 많이 들어 무료 플랜에선 503 → OG_DYNAMIC=true(유료 플랜)일 때만   // 카드 디자인을 바꾸면 v를 올려 SNS·엣지 캐시를 새로 받게 함
  const set = v => ({ element: e => e.setAttribute('content', v) });
  return new HTMLRewriter()
    .on('title', { element: e => e.setInnerContent(title) })
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title)).on('meta[name="twitter:title"]', set(title))
    .on('meta[property="og:description"]', set(desc)).on('meta[name="twitter:description"]', set(desc))
    .on('meta[property="og:url"]', set(url.href))
    .on('meta[property="og:image"]', set(img)).on('meta[name="twitter:image"]', set(img))
    .transform(page);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const c = config(env, url);
    const store = db(env.DB);
    // 옛 도메인에 남아 있는 서비스 워커는 스스로 해제시킴 (리다이렉트하면 교차 출처라 영영 갱신되지 않아 옛 화면이 계속 보임)
    if (!SERVE_HOSTS.includes(url.hostname) && url.pathname === '/sw.js') {
      return new Response('self.addEventListener("install",()=>self.skipWaiting());\n'
        + 'self.addEventListener("activate",async()=>{for(const k of await caches.keys())await caches.delete(k);'
        + 'await self.registration.unregister();for(const c of await self.clients.matchAll())c.navigate(c.url)});\n',
        { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
    }
    // 옛 도메인·www로 들어오면 saju.pinda.kr의 같은 경로로 이동 (결제 통보만 예외로 그대로 처리)
    if (!SERVE_HOSTS.includes(url.hostname) && !url.pathname.startsWith('/api/pay/feedback')) {
      return Response.redirect(`${env.BASE_URL || 'https://saju.pinda.kr'}${url.pathname}${url.search}`, 301);
    }
    if (url.pathname.startsWith('/api/')) {
      try { return await handleApi(c, store, req, url); }
      catch (e) { console.error(e); return json(e.code === 413 ? 413 : 500, { error: e.message }); }
    }
    if (url.pathname === '/admin' || url.pathname === '/admin/') {
      if (!env.ADMIN_PASSWORD) return text(404, 'Not found');
      return new Response(ADMIN_PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    }
    const ogj = url.pathname.match(/^\/og\/s\/([A-Za-z0-9]{10})\.jpg$/);
    if (ogj && req.method === 'GET') {   // 저장된 공유 카드 이미지 (CPU 거의 안 씀, 엣지 캐시)
      const hit = await caches.default.match(req);
      if (hit) return hit;
      const row = await store.shareImage(ogj[1]);
      if (!row) return Response.redirect(`${url.origin}/og/share-default-v2.png`, 302);
      const res = new Response(Buffer.from(row.data, 'base64'), { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
      ctx.waitUntil(caches.default.put(req, res.clone()));
      return res;
    }
    const og = url.pathname.match(/^\/og\/s\/([A-Za-z0-9]{10})\.png$/);
    if (og && req.method === 'GET') {
      try { return await shareOgImage(req, env, ctx, og[1]); }
      catch (e) { console.error('[og]', e); return Response.redirect(`${url.origin}/og.png`, 302); }   // 실패하면 기본 썸네일
    }
    const sp = url.pathname.match(/^\/s\/([A-Za-z0-9]{10})$/);
    if (sp && req.method === 'GET') return sharePage(req, env, url, sp[1]);
    // 결제 후 돌아오는 주소 (페이앱이 GET 또는 POST로 이동시킴) → 홈에서 이용권 상태 확인
    if (url.pathname === '/pay/return') return redirect('/?pay=return');

    // 테스트 결제 페이지 (결제가 켜져 있고 페이앱 키가 없을 때만)
    const mock = url.pathname.match(/^\/pay\/mock\/([0-9a-f-]{36})(?:\/(complete|cancel))?$/);
    if (mock && c.PAY_ON && !c.PAYAPP.enabled) {
      const order = await store.order(mock[1]);
      const me = await currentUser(c, store, req);
      if (!order?.mock || !me || order.userId !== me.id) return text(404, 'Not found');
      if (!mock[2]) return text(200, mockPayPage(order), 'text/html; charset=utf-8');
      if (mock[2] === 'complete' && req.method === 'POST' && order.state !== 'paid') { order.state = 'paid'; order.paidAt = new Date().toISOString(); order.expiresAt = addMonths(order.paidAt, PAID_VALID_MONTHS); order.payType = 'mock'; await store.saveOrder(order); await recomputePass(store, me); }
      if (mock[2] === 'cancel') { order.state = 'canceled'; order.canceledAt = new Date().toISOString(); await store.saveOrder(order); }
      return redirect('/pay/return');
    }

    // 나머지는 정적 파일 (/welcome 같은 화면 경로는 SPA 설정으로 index.html)
    return env.ASSETS.fetch(req);
  },
};
