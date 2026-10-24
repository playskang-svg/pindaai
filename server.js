// 실행: .env.example을 .env로 복사해 키를 넣고 → node server.js  →  http://localhost:3000
// API 키와 로그인 비밀값은 이 서버에만 두고 브라우저로 내보내지 않습니다. Node 18+ 필요(내장 fetch).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// .env 읽기 (이미 설정된 환경변수가 우선)
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2').replace(/\\n/g, '\n');
  }
} catch {}

const env = process.env;
const PORT = env.PORT || 3000;
const BASE_URL = (env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const SECURE = BASE_URL.startsWith('https://');
const MODEL = env.CLAUDE_MODEL || 'claude-opus-5-5';
const EFFORT = ['low', 'medium', 'high', 'xhigh', 'max'].includes(env.CLAUDE_EFFORT) ? env.CLAUDE_EFFORT : 'medium'; // 생각 깊이 (비용·속도와 비례)
const MAX_TOKENS = Number(env.CLAUDE_MAX_TOKENS || 16000);   // 생각(thinking) 토큰까지 포함되는 상한 — 낮게 잡으면 답변이 비어서 옴
const KEY = env.ANTHROPIC_API_KEY;
const GUEST_LIMIT = Number(env.GUEST_FREE_QUESTIONS ?? 3);
const MEMBER_FREE = Number(env.MEMBER_FREE_QUESTIONS ?? 7);   // 로그인 회원 무료 질문 수 (이후 이용권 필요)
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

// 이용권 상품 (가격은 임시값 — 원하는 금액으로 바꾸세요. 페이앱 최소 결제금액 1,000원)
const PLANS = [
  { id: 'day1',  name: '1일 이용권',  days: 1,  price: 2900,  desc: '오늘 하루 무제한 질문' },
  { id: 'day30', name: '30일 이용권', days: 30, price: 9900,  desc: '한 달 동안 무제한', badge: '인기' },
  { id: 'day90', name: '90일 이용권', days: 90, price: 24900, desc: '석 달 동안 무제한', badge: '16% 할인' },
];

// 페이앱 (developers: https://www.payapp.kr/dev_center/dev_center01.html)
const PAYAPP = {
  userId: env.PAYAPP_USER_ID, linkKey: env.PAYAPP_LINK_KEY, linkVal: env.PAYAPP_LINK_VAL, apiKey: env.PAYAPP_API_KEY,
  endpoint: 'https://api.payapp.kr/oapi/v2',
};
PAYAPP.enabled = !!(PAYAPP.userId && PAYAPP.linkKey && PAYAPP.linkVal);
// 결제 기능 스위치: .env에 PAYMENT_ENABLED=true일 때만 이용권 판매 (꺼져 있으면 결제요청·테스트 결제창 모두 차단)
const PAY_ON = env.PAYMENT_ENABLED === 'true';

// 사업자 정보 (전자상거래법상 유료 서비스 화면에 표시 의무) — .env의 BIZ_* 값
const BIZ = {
  type: env.BIZ_TYPE === 'business' ? 'business' : 'individual',
  name: env.BIZ_NAME || '', ceo: env.BIZ_CEO || '', regNo: env.BIZ_REG_NO || '', mailOrderNo: env.BIZ_MAIL_ORDER_NO || '',
  address: env.BIZ_ADDRESS || '', phone: env.BIZ_PHONE || '', email: env.BIZ_EMAIL || '', hours: env.BIZ_HOURS || '',
};

// 세션 서명 키: 환경변수가 없으면 data/secret에 한 번 만들어 재사용
const SECRET = env.SESSION_SECRET || (() => {
  const f = path.join(DATA_DIR, 'secret');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'));
  return fs.readFileSync(f, 'utf8').trim();
})();

const PROVIDERS = {
  kakao: !!env.KAKAO_REST_API_KEY,
  google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  apple: !!(env.APPLE_SERVICES_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
};

/* ---------- 저장소 ---------- */
let users = fs.existsSync(USERS_FILE) ? JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')) : [];
const saveUsers = () => fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
let orders = fs.existsSync(ORDERS_FILE) ? JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8')) : [];
const saveOrders = () => fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));

const passActive = u => !!(u?.passUntil && new Date(u.passUntil) > new Date());
const passInfo = u => u ? { until: u.passUntil || null, active: passActive(u), freeLeft: Math.max(0, MEMBER_FREE - (u.asked || 0)) } : null;
const publicUser = u => u && ({ id: u.id, provider: u.provider, name: u.name, email: u.email, loginId: u.loginId, agreed: !!u.agreedAt, profile: u.profile || null, pass: passInfo(u) });

// 결제완료(취소 안 된) 주문들을 결제 순서대로 쌓아 이용권 만료일을 다시 계산 (취소 통보가 와도 정확히 반영)
function recomputePass(u) {
  let until = 0;
  for (const o of orders.filter(o => o.userId === u.id && o.state === 'paid').sort((a, b) => a.paidAt.localeCompare(b.paidAt))) {
    const start = Math.max(until, Date.parse(o.paidAt));
    until = start + o.days * 864e5;
  }
  u.passUntil = until ? new Date(until).toISOString() : null;
  saveUsers();
}

function upsertOAuthUser(provider, providerId, { email, name }) {
  let u = users.find(x => x.provider === provider && x.providerId === String(providerId));
  if (!u) {
    u = { id: crypto.randomUUID(), provider, providerId: String(providerId), email: email || null, name: name || null, createdAt: new Date().toISOString() };
    users.push(u);
  } else {
    u.email = email || u.email; u.name = u.name || name || null;
  }
  u.lastLoginAt = new Date().toISOString();
  saveUsers();
  return u;
}

/* ---------- 서명 / 쿠키 ---------- */
const b64u = b => Buffer.from(b).toString('base64url');
const hmac = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const sign = obj => { const p = b64u(JSON.stringify(obj)); return `${p}.${hmac(p)}`; };
function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [p, s] = token.split('.');
  const good = hmac(p);
  if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url')); return o.exp && o.exp < Date.now() ? null : o; } catch { return null; }
}
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map(c => {
  const i = c.indexOf('='); return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1).trim())];
}));
const cookie = (name, val, maxAgeSec) =>
  `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${SECURE ? '; Secure' : ''}`;
const SESSION_DAYS = 30;
const sessionCookie = u => cookie('pj_sess', sign({ uid: u.id, exp: Date.now() + SESSION_DAYS * 864e5 }), SESSION_DAYS * 86400);
// 이 브라우저에서 한 번이라도 로그인(가입)했으면 비로그인 무료 질문을 닫습니다 (m=1).
// 로그아웃 뒤 게스트 몫으로 다시 질문하는 누수를 막기 위해 로그인·가입·로그아웃 때 모두 심습니다.
const GUEST_CLOSED_DAYS = 365;
const guestClosedCookie = () => cookie('pj_guest', sign({ c: GUEST_LIMIT, m: 1 }), GUEST_CLOSED_DAYS * 86400);
const loginCookies = u => [sessionCookie(u), guestClosedCookie()];
// 비로그인 남은 무료 질문 수 (회원이었던 브라우저는 0)
function guestLeft(req) {
  const g = verify(cookies(req).pj_guest) || { c: 0 };
  return g.m ? 0 : Math.max(0, GUEST_LIMIT - (g.c || 0));
}
function currentUser(req) {
  const s = verify(cookies(req).pj_sess);
  return s && users.find(u => u.id === s.uid) || null;
}

/* ---------- 이메일/아이디 계정 ---------- */
function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') };
}
function checkPassword(u, pw) {
  const { hash } = hashPassword(pw, u.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(u.passwordHash, 'hex'));
}
// 로그인 시도 제한: IP당 10분에 10회
const attempts = new Map();
function rateLimited(ip) {
  const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 600e3);
  a.push(now); attempts.set(ip, a);
  return a.length > 10;
}

/* ---------- 소셜 로그인 ---------- */
const redirectUri = p => `${BASE_URL}/api/auth/${p}/callback`;
const safeReturn = r => (typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/');
// state는 서명해서 위조를 막고 10분 뒤 만료 (Apple은 POST로 돌아와 쿠키 대신 서명만 확인)
const makeState = returnTo => sign({ r: safeReturn(returnTo), n: crypto.randomBytes(8).toString('hex'), exp: Date.now() + 600e3 });

function authorizeUrl(provider, state) {
  if (provider === 'kakao') return 'https://kauth.kakao.com/oauth/authorize?' + new URLSearchParams({
    client_id: env.KAKAO_REST_API_KEY, redirect_uri: redirectUri('kakao'), response_type: 'code', state });
  if (provider === 'google') return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri('google'), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
  if (provider === 'apple') return 'https://appleid.apple.com/auth/authorize?' + new URLSearchParams({
    client_id: env.APPLE_SERVICES_ID, redirect_uri: redirectUri('apple'), response_type: 'code', scope: 'name email', response_mode: 'form_post', state });
}

async function postForm(url, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || `token ${r.status}`);
  return j;
}
const jwtPayload = t => JSON.parse(Buffer.from(t.split('.')[1], 'base64url'));

function appleClientSecret() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: env.APPLE_KEY_ID }));
  const body = b64u(JSON.stringify({ iss: env.APPLE_TEAM_ID, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: env.APPLE_SERVICES_ID }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: env.APPLE_PRIVATE_KEY, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64u(sig)}`;
}

async function exchange(provider, code, extra) {
  if (provider === 'kakao') {
    const t = await postForm('https://kauth.kakao.com/oauth/token', {
      grant_type: 'authorization_code', client_id: env.KAKAO_REST_API_KEY, redirect_uri: redirectUri('kakao'), code,
      ...(env.KAKAO_CLIENT_SECRET ? { client_secret: env.KAKAO_CLIENT_SECRET } : {}) });
    const me = await (await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: `Bearer ${t.access_token}` } })).json();
    if (!me.id) throw new Error('카카오 사용자 정보를 받지 못했습니다.');
    return upsertOAuthUser('kakao', me.id, { email: me.kakao_account?.email, name: me.kakao_account?.profile?.nickname || me.properties?.nickname });
  }
  if (provider === 'google') {
    const t = await postForm('https://oauth2.googleapis.com/token', {
      grant_type: 'authorization_code', client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri('google'), code });
    const me = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } })).json();
    if (!me.sub) throw new Error('구글 사용자 정보를 받지 못했습니다.');
    return upsertOAuthUser('google', me.sub, { email: me.email, name: me.name });
  }
  if (provider === 'apple') {
    const t = await postForm('https://appleid.apple.com/auth/token', {
      grant_type: 'authorization_code', client_id: env.APPLE_SERVICES_ID, client_secret: appleClientSecret(), redirect_uri: redirectUri('apple'), code });
    // id_token은 우리 비밀키로 Apple 서버에서 직접 받은 것이므로 내용만 읽습니다.
    const p = jwtPayload(t.id_token);
    let name = null;
    try { const n = JSON.parse(extra.user || '{}').name; name = n && [n.lastName, n.firstName].filter(Boolean).join('') || null; } catch {}
    return upsertOAuthUser('apple', p.sub, { email: p.email, name });
  }
}

/* ---------- 페이앱 결제 ---------- */
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const normalizePhone = p => String(p || '').replace(/\D/g, '');

// 결제요청 → 결제창 URL. 성공은 '요청 성공'일 뿐, 결제완료는 feedback에서만 확정합니다.
async function payappRequest(order, user) {
  const r = await fetch(PAYAPP.endpoint, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded; charset=utf-8' },
    body: new URLSearchParams({
      cmd: 'payrequest', userid: PAYAPP.userId,
      goodname: `PindaAI ${order.planName}`, price: String(order.price), recvphone: order.phone,
      memo: `PindaAI 이용권 (${user.name || user.loginId || user.email || user.id.slice(0, 8)})`,
      smsuse: 'n',                       // 결제창을 바로 띄우므로 SMS 발송 안 함
      feedbackurl: `${BASE_URL}/api/pay/feedback`,
      returnurl: `${BASE_URL}/pay/return`,
      var1: order.id, var2: user.id,
      checkretry: 'y',
    }),
  });
  const res = Object.fromEntries(new URLSearchParams(await r.text()));
  if (res.state !== '1' || !res.payurl) throw new Error(res.errorMessage || '페이앱 결제요청에 실패했습니다.');
  return res;
}

// feedbackurl 검증: userid, 연동 KEY/VALUE, (결제 KEY가 있으면) hash, 금액
function verifyFeedback(f, order) {
  if (f.userid !== PAYAPP.userId) return 'userid';
  if (f.linkkey !== PAYAPP.linkKey) return 'linkkey';
  if (f.linkval !== PAYAPP.linkVal) return 'linkval';
  if (PAYAPP.apiKey && f.hash && f.hash.toLowerCase() !== sha256(f.userid + f.responsedate + PAYAPP.apiKey)) return 'hash';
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
const TONES = ['차분하고 또렷한 말투', '친구처럼 편하고 친근한 말투', '핵심만 짚는 직설적인 말투', '다정하게 위로하는 따뜻한 말투'];

function systemPrompt({ tools, tone, profile }) {
  const p = profile?.date
    ? `사용자 정보: 이름 ${profile.name || '미입력'}, 양력 ${profile.date} ${profile.time || ''}, 성별 ${profile.gender || '미입력'}.`
    : '사용자 프로필은 아직 입력되지 않았습니다. 필요하면 생년월일시를 물어보세요.';
  const today = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'full' }).format(new Date());
  return [
    '당신은 "PindaAI"입니다. 사주·타로·점성술 등으로 고민을 상담하는 한국어 AI 상담사입니다.',
    `오늘 날짜(한국 시간): ${today}. "올해", "요즘" 같은 표현은 이 날짜를 기준으로 해석하세요.`,
    `사용 도구: ${tools.join(', ')}. 사용자가 화면에서 이미 고른 도구이므로 어떤 도구를 쓸지 되묻지 말고 이 관점으로 바로 해석하세요.`,
    `말투: ${TONES[tone] ?? TONES[0]}.`,
    p,
    '생년월일시·성별처럼 해석에 꼭 필요한 정보가 없을 때만 한 번에 모아서 짧게 물어보고, 있으면 바로 풀이하세요.',
    '해석은 참고용이며 의료·법률·투자 판단을 대신하지 않는다고 필요할 때 짧게 알려주세요.',
    '모바일 화면이므로 3~5개의 짧은 문단 또는 불릿으로 답하세요. 마크다운 기호(**, #)는 쓰지 마세요.',
  ].join('\n');
}

// 키가 없으면 데모 응답 (로그인/무료 횟수 흐름은 동일하게 동작)
function demoReply({ tools, tone, profile, messages }) {
  const q = messages[messages.length - 1]?.content || '';
  const who = profile?.name ? profile.name + '님' : '질문자님';
  const t = ['', '친구처럼 편하게 말해볼게요! ', '결론부터 말할게요. ', '괜찮아요, 천천히 같이 볼게요. '][tone] || '';
  return `${t}${who}의 질문 "${q}"을(를) ${tools.join(', ')} 관점에서 살펴봤어요.\n\n• 큰 흐름: 지금은 준비하고 정리하는 시기에 가까워요.\n• 기회: 하반기로 갈수록 선택지가 또렷해져요.\n• 조언: 한 번에 결정하기보다 두 가지 안을 비교해 보세요.\n\n※ 데모 응답입니다. .env에 ANTHROPIC_API_KEY를 넣으면 Claude가 실제로 해석해요.`;
}

async function chat(body) {
  if (!KEY) return demoReply(body);
  // Claude 5 계열은 기본으로 생각(thinking)을 하며 끌 수 없고, effort로 깊이만 조절합니다.
  // 안전 분류기가 거부하면 서버가 다른 모델로 자동 대체하도록 fallbacks를 켭니다.
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01',
      'anthropic-beta': 'server-side-fallback-2026-07-01' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      output_config: { effort: EFFORT },
      fallbacks: 'default',
      system: systemPrompt(body),
      messages: body.messages,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Anthropic API ${res.status}`);
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  if (data.stop_reason === 'refusal') return '죄송해요, 이 질문에는 답변을 드리기 어려워요. 다른 고민을 말씀해 주시면 함께 살펴볼게요.';
  if (!text) {
    console.error('[claude] 빈 응답', { stop_reason: data.stop_reason, usage: data.usage });
    return data.stop_reason === 'max_tokens'
      ? '답변이 너무 길어져 중간에 끊겼어요. 질문을 조금 나눠서 다시 물어봐 주세요.'
      : '답변을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  }
  return text;
}

/* ---------- HTTP ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const json = (res, code, obj, headers = {}) => res.writeHead(code, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(obj));
const redirect = (res, to, headers = {}) => res.writeHead(302, { location: to, ...headers }).end();
async function readBody(req) {
  let raw = '';
  for await (const c of req) { raw += c; if (raw.length > 1e5) throw Object.assign(new Error('too large'), { code: 413 }); }
  if ((req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return raw ? JSON.parse(raw) : {};
}

async function handleApi(req, res, url) {
  const p = url.pathname, m = req.method;
  const me = currentUser(req);

  if (m === 'GET' && p === '/api/auth/me') return json(res, 200, { user: publicUser(me), providers: PROVIDERS, guestLimit: GUEST_LIMIT, guestLeft: me ? 0 : guestLeft(req), biz: BIZ, payEnabled: PAY_ON });

  const start = p.match(/^\/api\/auth\/(kakao|google|apple)\/start$/);
  if (m === 'GET' && start) {
    const prov = start[1];
    if (!PROVIDERS[prov]) return redirect(res, `/welcome?error=${prov}_not_configured`);
    return redirect(res, authorizeUrl(prov, makeState(url.searchParams.get('returnTo'))));
  }

  const cb = p.match(/^\/api\/auth\/(kakao|google|apple)\/callback$/);
  if (cb && (m === 'GET' || m === 'POST')) {
    const prov = cb[1];
    const q = m === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams);
    const st = verify(q.state);
    if (q.error || !q.code || !st) return redirect(res, `/welcome?error=${encodeURIComponent(q.error || 'invalid_state')}`);
    try {
      const u = await exchange(prov, q.code, q);
      return redirect(res, st.r, { 'set-cookie': loginCookies(u) });
    } catch (e) {
      console.error(`[${prov}] 로그인 실패:`, e.message);
      return redirect(res, `/welcome?error=${prov}_failed`);
    }
  }

  if (m === 'POST' && p === '/api/auth/signup') {
    const { loginId, password, name } = await readBody(req);
    const id = String(loginId || '').trim().toLowerCase();
    if (!/^[a-z0-9._@+-]{4,64}$/.test(id)) return json(res, 400, { error: '아이디는 영문·숫자 4자 이상(이메일 가능)으로 입력해 주세요.' });
    if (String(password || '').length < 8) return json(res, 400, { error: '비밀번호는 8자 이상이어야 해요.' });
    if (users.some(u => u.provider === 'internal' && u.loginId === id)) return json(res, 409, { error: '이미 사용 중인 아이디예요.' });
    const { salt, hash } = hashPassword(password);
    const u = { id: crypto.randomUUID(), provider: 'internal', loginId: id, email: id.includes('@') ? id : null,
      name: String(name || '').trim().slice(0, 30) || null, salt, passwordHash: hash, createdAt: new Date().toISOString() };
    users.push(u); saveUsers();
    return json(res, 200, { user: publicUser(u) }, { 'set-cookie': loginCookies(u) });
  }

  if (m === 'POST' && p === '/api/auth/login') {
    if (rateLimited(req.socket.remoteAddress)) return json(res, 429, { error: '시도가 너무 많아요. 10분 뒤 다시 시도해 주세요.' });
    const { loginId, password } = await readBody(req);
    const u = users.find(x => x.provider === 'internal' && x.loginId === String(loginId || '').trim().toLowerCase());
    if (!u || !checkPassword(u, String(password || ''))) return json(res, 401, { error: '아이디 또는 비밀번호가 맞지 않아요.' });
    u.lastLoginAt = new Date().toISOString(); saveUsers();
    return json(res, 200, { user: publicUser(u) }, { 'set-cookie': loginCookies(u) });
  }

  // 로그아웃: 세션을 지우고, 이 브라우저의 비로그인 무료 질문도 닫습니다 (다시 로그인해야 대화 가능)
  if (m === 'POST' && p === '/api/auth/logout') return json(res, 200, { ok: true }, { 'set-cookie': [cookie('pj_sess', '', 0), guestClosedCookie()] });

  if (m === 'POST' && p === '/api/auth/agree') {
    if (!me) return json(res, 401, { error: 'login_required' });
    const { terms, privacy, marketing } = await readBody(req);
    if (!terms || !privacy) return json(res, 400, { error: '필수 약관에 동의해 주세요.' });
    me.agreedAt = new Date().toISOString(); me.marketing = !!marketing; saveUsers();
    return json(res, 200, { user: publicUser(me) });
  }

  if (m === 'PUT' && p === '/api/me/profile') {
    if (!me) return json(res, 401, { error: 'login_required' });
    const { profile } = await readBody(req);
    me.profile = { name: String(profile?.name || '').slice(0, 30), date: String(profile?.date || ''),
      calendar: ['양력', '음력', '음력(윤달)'].includes(profile?.calendar) ? profile.calendar : '양력', time: String(profile?.time || ''), gender: String(profile?.gender || '') };   // worker.js와 동일하게 양력/음력 보관
    if (!me.name && me.profile.name) me.name = me.profile.name;
    saveUsers();
    return json(res, 200, { user: publicUser(me) });
  }

  /* ----- 이용권 / 결제 ----- */
  if (m === 'GET' && p === '/api/pass') return json(res, 200, { plans: PLANS, pass: passInfo(me), memberFree: MEMBER_FREE, payapp: PAYAPP.enabled });

  if (m === 'POST' && p === '/api/pay/request') {
    if (!PAY_ON) return json(res, 403, { error: '이용권 판매는 준비 중이에요.' });
    if (!me) return json(res, 401, { error: 'login_required' });
    const { planId, phone } = await readBody(req);
    const plan = PLANS.find(x => x.id === planId);
    if (!plan) return json(res, 400, { error: '이용권을 선택해 주세요.' });
    const ph = normalizePhone(phone);
    if (!/^01[016789]\d{7,8}$/.test(ph)) return json(res, 400, { error: '휴대폰 번호를 정확히 입력해 주세요. (결제 안내 수신용)' });
    const order = { id: crypto.randomUUID(), userId: me.id, planId: plan.id, planName: plan.name, days: plan.days, price: plan.price,
      phone: ph, state: 'requested', createdAt: new Date().toISOString() };
    try {
      if (PAYAPP.enabled) {
        const r = await payappRequest(order, me);
        order.mulNo = r.mul_no; order.payurl = r.payurl;
      } else {
        order.mock = true; order.payurl = `/pay/mock/${order.id}`;
      }
      orders.push(order); saveOrders();
      return json(res, 200, { orderId: order.id, payurl: order.payurl, mock: !!order.mock });
    } catch (e) {
      console.error('[payapp] 결제요청 실패:', e.message);
      return json(res, 502, { error: e.message });
    }
  }

  // 페이앱 결제결과 통보 (서버→서버). 여러 번 올 수 있으므로 멱등하게 처리하고 반드시 'SUCCESS'로 응답
  if (m === 'POST' && p === '/api/pay/feedback') {
    const f = await readBody(req);
    const order = orders.find(o => o.id === f.var1) || orders.find(o => o.mulNo && o.mulNo === f.mul_no);
    const bad = verifyFeedback(f, order);
    if (bad) { console.error('[payapp] feedback 검증 실패:', bad, f.mul_no); return res.writeHead(400, { 'content-type': 'text/plain' }).end('FAIL'); }
    const state = String(f.pay_state);
    const u = users.find(x => x.id === order.userId);
    order.mulNo = order.mulNo || f.mul_no; order.payType = f.pay_type; order.lastState = state; order.lastFeedbackAt = new Date().toISOString();
    if (state === '4' && order.state !== 'paid') { order.state = 'paid'; order.paidAt = new Date().toISOString(); }
    else if (['8', '9', '16', '31', '32', '64'].includes(state)) { order.state = 'canceled'; order.canceledAt = new Date().toISOString(); order.cancelMemo = f.cancelmemo || ''; }
    else if (['70', '71'].includes(state)) { order.partialCancel = true; }
    else if (state === '10') { order.state = 'pending'; }      // 가상계좌 입금 대기
    saveOrders();
    if (u) recomputePass(u);
    return res.writeHead(200, { 'content-type': 'text/plain' }).end('SUCCESS');
  }

  if (m === 'POST' && p === '/api/chat') {
    const headers = {};
    const b = await readBody(req);
    if (!Array.isArray(b.messages) || !b.messages.length) return json(res, 400, { error: 'messages가 필요합니다.' });
    if (!me) {
      // 비로그인은 무료 질문 수만큼만 (서명된 쿠키로 셈). 한 번 로그인했던 브라우저(m=1)는 로그인해야 함
      const g = verify(cookies(req).pj_guest) || { c: 0 };
      if (g.m || g.c >= GUEST_LIMIT) return json(res, 401, { error: 'login_required' });
      headers['set-cookie'] = cookie('pj_guest', sign({ c: g.c + 1 }), 86400 * 30);
    } else if (!passActive(me)) {
      // 회원은 무료 질문 소진 후 이용권 필요
      if ((me.asked || 0) >= MEMBER_FREE) return json(res, 402, { error: 'pass_required', pass: passInfo(me) });
      me.asked = (me.asked || 0) + 1; saveUsers();
    }
    const reply = await chat({ tools: b.tools || [], tone: b.tone | 0, profile: me?.profile || b.profile, messages: b.messages.slice(-20) });
    return json(res, 200, { reply, pass: passInfo(me) }, headers);
  }

  return json(res, 404, { error: 'not_found' });
}

const CANON_HOST = new URL(BASE_URL).host;
http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE_URL);
  // 옛 도메인/다른 호스트로 들어오면 공식 주소로 이동 (localhost 직접 접속은 제외)
  const host = (req.headers.host || '').toLowerCase();
  if (host && host !== CANON_HOST && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && !url.pathname.startsWith('/api/pay/feedback')) {
    return redirect(res, BASE_URL + req.url, { 'cache-control': 'no-store' });
  }
  if (url.pathname.startsWith('/api/')) {
    try { await handleApi(req, res, url); }
    catch (e) { if (!res.headersSent) json(res, e.code === 413 ? 413 : 500, { error: e.message }); }
    return;
  }
  // 결제 후 돌아오는 주소 (페이앱이 GET 또는 POST로 이동시킴) → 홈에서 이용권 상태 확인
  if (url.pathname === '/pay/return') return redirect(res, '/?pay=return');

  // 테스트 결제 페이지 (페이앱 키가 없을 때만)
  const mock = url.pathname.match(/^\/pay\/mock\/([0-9a-f-]{36})(?:\/(complete|cancel))?$/);
  if (mock && PAY_ON && !PAYAPP.enabled) {
    const order = orders.find(o => o.id === mock[1] && o.mock);
    const me = currentUser(req);
    if (!order || !me || order.userId !== me.id) return res.writeHead(404).end('Not found');
    if (!mock[2]) return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(mockPayPage(order));
    if (mock[2] === 'complete' && req.method === 'POST' && order.state !== 'paid') { order.state = 'paid'; order.paidAt = new Date().toISOString(); order.payType = 'mock'; saveOrders(); recomputePass(me); }
    if (mock[2] === 'cancel') { order.state = 'canceled'; order.canceledAt = new Date().toISOString(); saveOrders(); }
    return redirect(res, '/pay/return');
  }

  // /welcome 같은 화면 경로는 index.html로
  const file = url.pathname === '/' || url.pathname === '/welcome' ? '/index.html' : url.pathname;
  const PUBLIC = path.join(__dirname, 'public');
  const full = path.join(PUBLIC, path.normalize(decodeURIComponent(file)));
  if (!full.startsWith(PUBLIC) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'content-type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
}).listen(PORT, () => {
  console.log(`${BASE_URL}  (model: ${MODEL}, effort: ${EFFORT}, max_tokens: ${MAX_TOKENS}, claude key: ${KEY ? 'set' : 'MISSING'})`);
  console.log(`로그인: kakao=${PROVIDERS.kakao} google=${PROVIDERS.google} apple=${PROVIDERS.apple} 이메일/아이디=true`);
  console.log(`결제: ${PAY_ON ? '켜짐' : '꺼짐 (PAYMENT_ENABLED=true로 켜기)'} · 페이앱 ${PAYAPP.enabled ? '연동됨 (feedback: ' + BASE_URL + '/api/pay/feedback)' : '키 없음 → 테스트 결제창 사용'}`);
});
