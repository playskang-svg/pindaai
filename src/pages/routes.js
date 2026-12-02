// 개편 1차 라우트 묶음. worker.js 는 이 함수 하나만 부르고, 해당 없는 주소면 null 을 돌려받아 기존 처리로 넘어간다.
//   화면: /  /ilju  /ilju/<id>  /gunghap  /g/<token>  (/welcome 은 옮겨 간 채팅 화면 /ask 로)
//   API : POST /api/ilju/card  /api/gunghap/invite  /api/gunghap/match   (생년월일은 계산에만 쓰고 저장·기록하지 않음)
//   기타: /img/ilju/<id>.webp(그림 없으면 팔레트 SVG)  /img/thumb/(ilju|stem)/<id>.webp(작은 그림, 없으면 원본)
//         /og/ilju/<id>.png(그림 합성 카드)  /sitemap.xml(도감 주소 추가·실제 변경일)  /rss.xml(최근 갱신순 50개)  /blog/<글>(하단 도감 링크)
import { BRAND } from '../brand.js';
import { characters, findCharacter, meta } from '../ilju/data.js';
import { readBirth, chemistry, makeInvite, readInvite, cleanNick } from '../ilju/calc.js';
import { iljuArtSvg } from '../ilju/art.js';
import { iljuOgTree } from '../ilju/og.js';
import { renderHome } from './home.js';
import { renderIljuIndex, renderIljuDetail } from './ilju.js';
import { renderGunghap, renderInvite, renderPair, renderInviteInvalid, pairCard } from './gunghap.js';
import { myCardHtml, cardData, publicChar } from './card.js';
import { page, esc, setSite } from './layout.js';
import { handleReport } from './report-routes.js';
import { tojeongPaths } from './tojeong.js';   // 토정비결 주소(사이트맵용)
import { DDI } from '../ddi.js';
import { todayOgTree } from './today.js';
import { TEACHERS, NEW_TEACHERS, TODAY, PACKAGE, REPORT_PLANS, teacherLinks, teacherByPersona, teacherName, personaId } from './teachers.js';
import { lastmodOf, lastmodMap, feedItems } from './seo.js';   // 실제 변경일·RSS 목록(tools/build-seo.mjs 가 만든다)
import { handleShare, setShareEnv } from './share.js';   // 결과 공유(18차): /s/<11자>, /api/share/card, /api/share/hit, /og/s/<11자>.jpg

const HTML = { 'content-type': 'text/html; charset=utf-8' };
const html = (body, status = 200, cache = 'public, max-age=300') => new Response(body, { status, headers: { ...HTML, 'cache-control': cache } });
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const moved = (to, status = 301) => new Response(null, { status, headers: { location: to } });

// 카드 API 남용 방지: IP당 10분에 60회 (Worker 인스턴스 단위의 대략적인 제한)
const hits = new Map();
function limited(ip) {
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 600e3);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > 60;
}
async function body(req) {
  const raw = await req.text();
  if (raw.length > 2000) return null;
  try { const o = JSON.parse(raw || '{}'); return o && typeof o === 'object' ? o : null; } catch { return null; }
}

function notFound(origin, what = '페이지') {
  return html(page({ title: `${what}를 찾을 수 없어요 | ${BRAND}`, description: '주소를 다시 확인해 주세요.', path: '/ilju', origin, robots: 'noindex, follow', active: '/ilju',
    body: `<section class="hero"><p class="eyebrow">사주핀다 일주 도감</p><h1>${esc(what)}를 찾을 수 없어요</h1><p class="lead">주소가 바뀌었거나 잘못 입력됐을 수 있어요.</p>
<p style="margin-top:14px"><a class="btn" href="/ilju">일주 도감 60명 보기</a></p><p style="margin-top:8px"><a class="btn ghost" href="/">내 타고난 기질 카드 보기</a></p></section>` }), 404, 'no-store');
}

/* ---------- 블로그 글 하단 → 관련 일주·도감 링크 (글 파일은 건드리지 않고 내보낼 때만 덧붙임) ---------- */
const hash = s => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const BLOG_STEMS = { 'saju-ilgan-wood': [0, 1], 'saju-ilgan-fire-earth': [2, 3, 4, 5], 'saju-ilgan-metal-water': [6, 7, 8, 9] };
const BLOG_GANJI = { 'saju-goegang-baekho': ['庚辰', '庚戌', '壬辰', '戊戌', '甲辰', '乙未', '丙戌', '丁丑', '戊辰', '壬戌', '癸丑'] };
export function blogLinks(slug, n = 4) {
  const real = characters.filter(c => !c.provisional);
  if (!real.length) return [];
  let pool = BLOG_STEMS[slug] ? real.filter(c => BLOG_STEMS[slug].includes(c.si)) : BLOG_GANJI[slug] ? real.filter(c => BLOG_GANJI[slug].includes(c.ganji)) : [];
  if (pool.length < 2) pool = real;
  const start = hash(slug) % pool.length, step = Math.max(1, Math.floor(pool.length / n));   // 글마다 다른 기질로 고르게 연결
  return [...new Set(Array.from({ length: Math.min(n, pool.length) }, (_, i) => pool[(start + i * step) % pool.length]))];
}
export function blogBlock(slug) {
  const links = blogLinks(slug), gung = /gunghap|lover|some-|reunion|marriage|spouse|friend|family/.test(slug);
  const pill = 'display:inline-block;padding:7px 12px;border-radius:999px;border:1px solid #e3d5bb;background:#fff;color:#2b2420;text-decoration:none;font-size:14px;font-weight:600';
  const btn = 'display:inline-block;padding:11px 18px;border-radius:12px;background:#b8402d;color:#fff;text-decoration:none;font-weight:700;font-size:15px';
  return `<aside class="pinda-ilju" style="margin:28px 0;padding:18px;border:1px solid #e3d5bb;border-radius:16px;background:#fffaf0;color:#2b2420">
<h2 style="margin:0 0 6px;font-size:19px">내 타고난 기질은 누구일까요?</h2>
<p style="margin:0 0 12px;font-size:15px;color:#5b4d41">생년월일만 넣으면 60갑자 타고난 기질 가운데 내 타고난 기질 카드를 무료로 보여드려요.</p>
${links.length ? `<p style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px">${links.map(c => `<a href="/ilju/${c.id}" style="${pill};display:inline-flex;align-items:center;gap:7px;padding:4px 13px 4px 4px"><img src="/img/thumb/ilju/${c.id}.webp" alt="" width="36" height="36" loading="lazy" decoding="async" style="width:36px;height:36px;border-radius:50%;object-fit:cover;margin:0;display:block">${c.ko}일주 · ${esc(c.name)}</a>`).join('')}</p>` : ''}
<p style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0"><a href="/" style="${btn}">내 타고난 기질 카드 보기</a><a href="/ilju" style="${pill}">일주 도감 60명 보기</a>${gung ? `<a href="/gunghap" style="${pill}">💌 궁합 초대 보내기</a>` : ''}</p>
</aside>`;
}

/* ---------- 사이트맵: 정적 sitemap.xml(블로그 빌드가 만듦)에 선생님·토정비결·도감 주소를 덧붙임 ----------
   <lastmod> 는 그 페이지 본문이 실제로 바뀐 날(tools/build-seo.mjs 가 본문 지문으로 추적). 선생님·도감 페이지에는 대표 그림을 그림 사이트맵 태그로 함께 적는다 */
export function sitemapExtra(origin) {
  const day = (meta.generatedAt || new Date().toISOString()).slice(0, 10);
  const u = (p, freq, pri, img = '') => `<url><loc>${origin}${p}</loc><lastmod>${lastmodOf(p) || day}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority>${img ? `<image:image><image:loc>${origin}${img}</image:loc></image:image>` : ''}</url>`;
  const photo = t => (t.persona || t.self ? `/img/p/${personaId(t)}.webp` : '');
  const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), daily = p => `<url><loc>${origin}${p}</loc><lastmod>${kst}</lastmod><changefreq>daily</changefreq><priority>${p === '/today' ? '0.9' : '0.7'}</priority></url>`;   // 띠별 오늘의 운세는 날마다 바뀐다
  return [daily('/today'), ...DDI.map(d => daily(`/today/${d.id}`)), u('/t', 'weekly', '0.9'), ...[...TEACHERS, ...NEW_TEACHERS.filter(t => !t.soon), TODAY, PACKAGE].map(t => u(`/t/${t.id}`, 'weekly', '0.8', photo(t))), u('/ilju', 'weekly', '0.9'), u('/gunghap', 'monthly', '0.7'),
    ...tojeongPaths().map(x => u(x, 'weekly', x === '/tojeong' ? '0.9' : x.startsWith('/tojeong/gwae/') ? '0.6' : '0.7', x === '/tojeong' ? '/img/p/tojeong.webp' : '')),   // 토정비결: 괘 상세는 글이 있는 괘만
    ...characters.filter(c => !c.provisional).map(c => u(`/ilju/${c.id}`, 'monthly', '0.8', `/img/ilju/${c.id}.webp`))].join('\n') + '\n';   // 임시 기질 페이지는 넣지 않음
}
/** 정적 사이트맵 + 덧붙임. 정적 쪽 고정 페이지(/·/guide 등)에 적힌 빌드 날짜는 실제 변경일로 바꾸고, 그림 사이트맵 이름공간을 단다 */
export function sitemapXml(xml, origin) {
  const known = lastmodMap();
  let out = xml.replace(/<url><loc>([^<]+)<\/loc><lastmod>[^<]*<\/lastmod>/g, (m, loc) => { const p = loc.replace(/^https?:\/\/[^/]+/, '') || '/'; return known[p] ? `<url><loc>${loc}</loc><lastmod>${known[p]}</lastmod>` : m; });
  if (!out.includes('xmlns:image=')) out = out.replace('<urlset ', '<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" ');
  return out.replace('</urlset>', sitemapExtra(origin) + '</urlset>');
}

/* ---------- RSS(/rss.xml): 최근 갱신순 50개. 선생님·토정비결(연도·띠)·도감·홈 + 블로그 글(정적 /blog/rss.xml 에서 읽음) ----------
   네이버 서치어드바이저에 RSS 로 제출해 새 문서·바뀐 문서를 알린다. 날짜는 사이트맵과 같은 실제 변경일 */
const xesc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const rssDate = d => new Date(d + 'T09:00:00+09:00').toUTCString();
export function siteRss(origin, blogXml = '', max = 50) {
  const own = feedItems().map(x => ({ d: x.d, xml: `<item><title>${xesc(x.title)}</title><link>${origin}${x.p}</link>\n<guid isPermaLink="true">${origin}${x.p}</guid><pubDate>${rssDate(x.d)}</pubDate>\n<description>${xesc(x.desc)}</description></item>` }));
  const blog = [...String(blogXml).matchAll(/<item>[\s\S]*?<\/item>/g)].map(m => { const t = Date.parse((m[0].match(/<pubDate>([^<]*)<\/pubDate>/) || [])[1] || ''); return Number.isFinite(t) ? { d: new Date(t + 9 * 3600e3).toISOString().slice(0, 10), xml: m[0] } : null; }).filter(Boolean);
  const items = [...own, ...blog].map((x, i) => ({ ...x, i })).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.i - b.i)).slice(0, max);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${xesc(BRAND)} 새 글</title><link>${origin}/</link><atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml"/>
<description>AI 사주 선생님, 2027 토정비결, 60갑자 일주 도감, 블로그의 새 글과 바뀐 글</description><language>ko</language>${items[0] ? `<lastBuildDate>${rssDate(items[0].d)}</lastBuildDate>` : ''}
${items.map(x => x.xml).join('\n')}
</channel></rss>\n`;
}

// 정적 그림 파일이 있으면 그 응답을, 없으면(SPA 대체 화면이 오면) null
async function assetImage(env, url, path) {
  if (!env.ASSETS) return null;
  const r = await env.ASSETS.fetch(new Request(new URL(path, url)));
  return r.ok && (r.headers.get('content-type') || '').startsWith('image/') ? r : null;
}
// 그림은 하루 동안 브라우저에 두게 함 (정적 파일 기본값은 매번 재확인이라, Worker 를 거치면 매번 통째로 다시 받게 됨)
const cachedImage = r => new Response(r.body, { headers: { 'content-type': r.headers.get('content-type'), 'cache-control': 'public, max-age=86400' } });
const placeholder = c => new Response(iljuArtSvg(c), { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });

// site: worker.js 가 넘겨 주는 결제·회원 정보(판매 스위치, 판매자 정보, 상품, 페이앱 요청 함수 등). 없으면(점검용) 결제가 꺼진 기본값
const NO_SITE = { payOn: false, payapp: { enabled: false }, biz: {}, providers: {}, plans: REPORT_PLANS, testKey: '', isAdmin: async () => false, user: async () => null };
export async function handleRevamp({ req, env, ctx, url, origin, secret, renderPng, site = NO_SITE }) {
  const p = url.pathname, m = req.method;
  setSite(site);
  setShareEnv({ secret, kakao: env.KAKAO_JS_KEY });   // 결과 공유(18차): 서명 열쇠, 카카오 JavaScript 키(없으면 카카오톡 버튼을 그리지 않음)
  if (p.startsWith('/s/') || p.startsWith('/api/share/') || p.startsWith('/og/s/')) { const sh = await handleShare({ req, env, ctx, url, origin }); if (sh) return sh; }
  const rp = await handleReport({ req, env, ctx, url, origin, secret, site });   // /t, /report, /api/report/*, /api/teacher/today
  if (rp) return rp;
  const get = m === 'GET' || m === 'HEAD';

  /* ----- API ----- */
  if (m === 'POST' && (p === '/api/ilju/card' || p === '/api/gunghap/invite' || p === '/api/gunghap/match')) {
    if (limited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: 'too_many' });
    const b = await body(req);
    if (!b) return json(400, { error: 'invalid_birth' });
    if (p === '/api/gunghap/invite' && b.ilju) {   // 이미 카드를 받은 사람: 일주 id 만 보내 초대 링크를 만듦 (생년월일을 다시 보내지 않음)
      const c = findCharacter(String(b.ilju).slice(0, 30));
      if (!c) return json(400, { error: 'invalid_birth' });
      const token = makeInvite(secret, c, String(b.gender || ''), b.nick);
      return json(200, { ok: true, invite: { token, url: `${origin}/g/${token}` } });
    }
    const inv = p === '/api/gunghap/match' ? readInvite(secret, b.token) : null;
    if (p === '/api/gunghap/match' && !inv) return json(400, { error: 'invalid_invite' });
    const r = readBirth(b);
    if (r.error) return json(422, { error: r.error });
    // 카드 아래에 관련 AI 사주 선생님을 연결 (내 카드 → 평생·연애·재물·2027, 궁합 초대 결과 → 궁합·연애·재회)
    const links = p === '/api/ilju/card' ? teacherLinks(['lifetime', 'love', 'money', 'y2027']) : inv ? teacherLinks(['gunghap', 'love', 'reunion'], '두 사람 이야기를 더 깊이 보고 싶다면') : '';
    const out = { ok: true, card: cardData(r), html: myCardHtml(r) + links };
    if (p !== '/api/ilju/card') {
      const token = makeInvite(secret, r.char, r.gender, b.nick);
      out.invite = { token, url: `${origin}/g/${token}` };
      if (inv) {
        const chem = chemistry(inv.char, r.char);
        out.pair = { title: chem.title, text: chem.text, tip: chem.tip, basis: chem.basis, html: pairCard(inv.char, r.char, chem, { a: inv.nick, b: cleanNick(b.nick) }),
          url: `${origin}/g/${b.token}?with=${token}`, a: { ...publicChar(inv.char), nick: inv.nick }, b: { ...publicChar(r.char), nick: cleanNick(b.nick) } };
      }
    }
    return json(200, out);
  }
  if (!get) return null;

  /* ----- 화면 ----- */
  if (p === '/') {
    // 옛 홈(채팅)으로 들어오던 주소: 블로그의 /?ask=질문, 결제 복귀(/?pay=return) → 옮겨 간 /ask 로
    if (url.searchParams.has('ask') || url.searchParams.has('pay') || url.searchParams.has('rel')) return moved('/ask' + url.search, 302);
    return html(renderHome({ origin }));
  }
  if (p === '/welcome' && env.ASSETS) return env.ASSETS.fetch(new Request(new URL('/ask', url), req));   // 로그인 화면은 채팅 화면(/ask) 안에 있음
  if (p === '/ilju/') return moved('/ilju');
  if (p === '/ilju') return html(renderIljuIndex({ origin }));
  const il = p.match(/^\/ilju\/([^/]{1,40})\/?$/);
  if (il) {
    const c = findCharacter(il[1]);
    if (!c) return notFound(origin, '타고난 기질');
    if (p !== `/ilju/${c.id}`) return moved(`/ilju/${c.id}`);   // 한글·한자·다른 표기로 들어오면 대표 주소로
    return html(renderIljuDetail(c, { origin }));
  }
  if (p === '/gunghap/') return moved('/gunghap');
  if (p === '/gunghap') return html(renderGunghap({ origin }));
  const g = p.match(/^\/g\/([A-Za-z0-9_~.-]{6,90})$/);
  if (g) {
    const a = readInvite(secret, g[1]);
    if (!a) return html(renderInviteInvalid({ origin }), 404, 'no-store');
    const w = url.searchParams.get('with');
    if (w) {
      const b = readInvite(secret, w);
      if (b) return html(renderPair(a, b, chemistry(a.char, b.char), { origin }), 200, 'no-store');
    }
    return html(renderInvite(a, g[1], { origin }), 200, 'no-store');
  }

  /* ----- 그림·OG ----- */
  const im = p.match(/^\/img\/ilju\/([a-z0-9-]{3,25})\.(webp|svg)$/);
  if (im) {
    const c = findCharacter(im[1]);
    if (!c) return new Response('Not found', { status: 404 });
    // 실사(public/img/ilju-photo/<id>.webp)가 있으면 그것을 먼저, 없으면 기존 민화 그림
    const real = im[2] === 'webp' ? await assetImage(env, url, `/img/ilju-photo/${im[1]}.webp`).catch(() => null) || await assetImage(env, url, p).catch(() => null) : null;
    return real ? cachedImage(real) : placeholder(c);   // 자리표시는 그림이 올라오면 바로 바뀌게 짧게
  }
  // 작은 그림(목록·케미 카드·천간 얼굴): public/img/thumb/… 에 있으면 그것, 없으면 원본 그림, 그것도 없으면 자리표시
  // 인물 사진·포스터 배경: /img/p/<인물 id>.webp, /img/p-bg/<인물 id>.webp
  // 실사 사진(기존 11명 public/img/teacher-photo, 신규 public/img/persona-photo)이 있으면 그것, 없으면 기존 선생님 그림이나 자리표시. 배경은 없으면 404(화면은 CSS 그라데이션)
  const pp = p.match(/^\/img\/(p|p-bg|p-640)\/([a-z0-9-]{2,25})\.webp$/);
  if (pp) {
    const id = pp[2], t = teacherByPersona(id);
    if (!t) return new Response('Not found', { status: 404 });
    const soft = r => new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') || 'image/webp', 'cache-control': 'public, max-age=600' } });   // 대신 보여 주는 그림은 10분만 기억(사진이 올라오면 곧 바뀌게)
    if (pp[1] === 'p-bg') { for (const x of [id, t.id]) { const bg = await assetImage(env, url, `/img/poster-bg/${x}.webp`).catch(() => null); if (bg) return cachedImage(bg); } return new Response(null, { status: 404, headers: { 'cache-control': 'public, max-age=600' } }); }
    const small = pp[1] === 'p-640' ? [`/img/teacher-photo-640/${id}.webp`, `/img/persona-photo-640/${id}.webp`, `/img/teacher-photo-640/${t.id}.webp`] : [];   // 작은 사진을 먼저, 없으면 큰 사진
    for (const x of [...small, `/img/teacher-photo/${id}.webp`, `/img/persona-photo/${id}.webp`, `/img/teacher-photo/${t.id}.webp`]) { const ph = await assetImage(env, url, x).catch(() => null); if (ph) return cachedImage(ph); }
    const old = t.isNew ? null : await assetImage(env, url, id === 'tojeong' ? '/img/teacher/tojeong.webp' : `/img/stem/${id}.webp`).catch(() => null);
    if (old) return soft(old);
    const nm = teacherName(t);
    return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 800"><defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#2a4486"/><stop offset="1" stop-color="#0b1530"/></radialGradient></defs><rect width="640" height="800" fill="url(#g)"/><circle cx="320" cy="300" r="150" fill="none" stroke="#d9b66a" stroke-width="6"/><text x="320" y="352" text-anchor="middle" font-family="serif" font-size="150" fill="#f6e7bd">${esc(nm.replace(/\s/g, '')[0])}</text><text x="320" y="560" text-anchor="middle" font-family="sans-serif" font-size="44" fill="#f6e7bd">${esc(nm)}</text><text x="320" y="620" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#9db0d3">사진 준비 중</text></svg>`,
      { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=600' } });
  }
  const a640 = p.match(/^\/img\/ilju-640\/([a-z0-9-]{2,25})\.webp$/);   // 640 파생 그림(상세·표지·카드의 srcset): 없으면 원본, 그것도 없으면 자리표시
  if (a640) {
    const real = await assetImage(env, url, `/img/ilju-photo-640/${a640[1]}.webp`).catch(() => null) || await assetImage(env, url, `/img/ilju-photo/${a640[1]}.webp`).catch(() => null)
      || await assetImage(env, url, p).catch(() => null) || await assetImage(env, url, `/img/ilju/${a640[1]}.webp`).catch(() => null);
    if (real) return cachedImage(real);
    const c = findCharacter(a640[1]);
    return c ? placeholder(c) : new Response('Not found', { status: 404 });
  }
  const th = p.match(/^\/img\/thumb\/(ilju|stem)\/([a-z0-9-]{2,25})\.webp$/);
  if (th) {
    const photo = th[1] === 'ilju' ? (await assetImage(env, url, `/img/thumb/ilju-photo/${th[2]}.webp`).catch(() => null) || await assetImage(env, url, `/img/ilju-photo-640/${th[2]}.webp`).catch(() => null)) : null;   // 실사 작은 그림(없으면 640 실사)
    const real = photo || await assetImage(env, url, p).catch(() => null) || await assetImage(env, url, `/img/${th[1]}/${th[2]}.webp`).catch(() => null);
    if (real) return cachedImage(real);
    const c = th[1] === 'ilju' && findCharacter(th[2]);
    return c ? placeholder(c) : new Response('Not found', { status: 404 });
  }
  // 오늘의 운세 공유 썸네일: 날짜·제목(today.js todayOgTree). 못 그리면 기본 홈 카드로
  const ogd = p.match(/^\/og\/today\/(\d{4})(\d{2})(\d{2})(?:-([a-z]{2,8}))?\.png$/);
  if (ogd) {
    const t = Date.UTC(+ogd[1], +ogd[2] - 1, +ogd[3], 3), tree = Math.abs(t - Date.now()) < 400 * 864e5 ? todayOgTree(new Date(t), ogd[4] || '') : null;
    if (!tree) return new Response('Not found', { status: 404 });
    try {
      const cache = globalThis.caches?.default, hit = cache && await cache.match(req);
      if (hit) return hit;
      const res = new Response(await renderPng(tree, ctx), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=2592000' } });
      if (cache && ctx) ctx.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch (e) { console.error('[og today]', e); return moved(`${url.origin}/og/home.jpg`, 302); }
  }
  // 기질별 OG 카드: 그림을 합성해 미리 만들어 둔 파일(public/og/ilju/<id>.jpg)이 있으면 그것을, 없으면 글자 카드를 즉석에서 그림
  // (Worker 의 그림 엔진은 webp 를 그리지 못해 즉석 합성은 하지 않음 — docs/revamp/SITE-NOTES.md 5절)
  const og = p.match(/^\/og\/ilju\/([a-z0-9-]{3,25})\.(?:png|jpg)$/);
  if (og) {
    const c = findCharacter(og[1]);
    if (!c) return new Response('Not found', { status: 404 });
    try {
      const real = await assetImage(env, url, `/og/ilju/${c.id}.jpg`) || await assetImage(env, url, `/og/ilju/${c.id}.png`);
      if (real) return cachedImage(real);
      const cache = globalThis.caches?.default, hit = cache && await cache.match(req);
      if (hit) return hit;
      const res = new Response(await renderPng(iljuOgTree(c), ctx), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' } });
      if (cache && ctx) ctx.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch (e) { console.error('[og ilju]', e); return moved(`${url.origin}/og.png`, 302); }
  }

  /* ----- 사이트맵·블로그 내부 링크 ----- */
  if (p === '/sitemap.xml' && env.ASSETS) {
    const r = await env.ASSETS.fetch(req);
    const xml = await r.text();
    if (!r.ok || !xml.includes('</urlset>')) return new Response(xml, r);
    return new Response(sitemapXml(xml, origin), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  if (p === '/rss.xml') {
    let blog = '';
    try { const r = env.ASSETS && await env.ASSETS.fetch(new Request(new URL('/blog/rss.xml', url))); if (r && r.ok && /xml/.test(r.headers.get('content-type') || '')) blog = await r.text(); } catch {}
    return new Response(siteRss(origin, blog), { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  const bl = p.match(/^\/blog\/([a-z0-9-]+)\/?$/);
  if (bl && bl[1] !== 'index' && env.ASSETS && typeof HTMLRewriter !== 'undefined') {
    const r = await env.ASSETS.fetch(req);
    if (r.status !== 200 || !(r.headers.get('content-type') || '').includes('text/html')) return r;
    let done = false;
    return new HTMLRewriter().on('article', { element(e) { if (!done) { done = true; e.after(blogBlock(bl[1]), { html: true }); } } }).transform(r);
  }
  return null;
}
