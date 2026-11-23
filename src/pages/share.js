/* 결과 공유 (18차, docs/revamp/SITE-NOTES.md)
   결과 화면(무료 미리보기·내 타고난 기질 카드·궁합 케미·토정비결·오늘의 운세·유료 풀이)마다 공유 버튼을 달고, 공유 링크는 개인정보가 없는 공개 화면 /s/<11자>로 연다.
   · 저장하는 것: 일주(기질 id)·오행 비율·선생님(상품) id·가린 이름(첫 글자 + ○○, 없으면 '친구')·괘 번호·오늘의 운세 한 줄. 생년월일·이름 원문·사주 풀이 본문·재열람 링크는 저장하지도 공유하지도 않는다.
   · 공유할 내용은 서버가 결과를 만들 때 서명해 둔다(shareBar 의 data-share-token). 서명이 맞는 것만 저장하므로 남이 임의의 글을 우리 주소에 올릴 수 없다.
   · 기존 /s/<10자>(상담 대화 공유, worker.js)는 그대로다. 결과 카드는 11자 id 로 구분한다.
   · 화면 동작(카카오톡·기본 공유창·링크 복사·이미지 저장 9:16과 1:1): public/js/pinda-share.js
   · D1: share_cards(카드, 조회 수·CTA 수), share_stats(날짜·종류·경로별 공유 버튼 누름 수). migrations/20261122_share_cards.sql */
import crypto from 'node:crypto';
import { BRAND } from '../brand.js';
import { page, esc, thumbSrc, AI_NOTE, DISCLAIMER, SITE, SHARE_JS } from './layout.js';
import { findCharacter, ELEMENTS, EL_COLOR } from '../ilju/data.js';
import { chemistry } from '../ilju/calc.js';
import { findTeacher, teacherName, teacherPhotoS, TODAY, TOJEONG } from './teachers.js';
import { gwaeOf } from './tojeong-lib.js';

export { SHARE_JS };   // 화면 동작 스크립트 주소(버전은 layout.js 의 SHARE_V)
const KINDS = { preview: '무료 미리보기', card: '내 타고난 기질', pair: '궁합 케미', tojeong: '토정비결', today: '오늘의 운세', report: '사주 풀이' };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const ID_RE = /^[A-Za-z0-9]{11}$/;
let ENV = { secret: '', kakao: '' };
/** 요청마다 한 번: 서명 열쇠와 카카오 JavaScript 키(없으면 카카오톡 버튼을 그리지 않는다) */
export const setShareEnv = e => { ENV = { secret: e?.secret || '', kakao: e?.kakao || '' }; };
const sign = body => crypto.createHmac('sha256', String(ENV.secret || 'pinda-dev-only')).update('share-card:' + body).digest('base64url').slice(0, 16);
/** 이름은 첫 글자만 남긴다. 없으면 '친구' */
export const maskName = n => { const s = String(n || '').replace(/[<>"'&\\\u0000-\u001f\s○]/g, ''); return s ? [...s][0] + '○○' : '친구'; };
const pcts = el => (el && !Array.isArray(el) ? ELEMENTS.map(e => Math.round(el[e]?.pct ?? 0)) : Array.isArray(el) ? (() => { const tot = el.reduce((n, x) => n + (x.n || 0), 0) || 1; return ELEMENTS.map(e => Math.round(((el.find(x => x.el === e)?.n || 0) / tot) * 100)); })() : null);

/** 공유할 요약(서명 대상). kind 별로 필요한 것만 담는다 */
export function sharePayload(kind, { teacher = null, name = '', ilju = '', elements = null, partnerIlju = '', partnerName = '', code = '', year = 0, chapter = '' } = {}) {
  const c = ilju ? findCharacter(ilju) : null, c2 = partnerIlju ? findCharacter(partnerIlju) : null;
  const p = { v: 1, k: kind, t: teacher?.id || '', w: maskName(name) };
  if (chapter) p.h = String(chapter).replace(/[<>\u0000-\u001f]/g, '').slice(0, 40);   // 장 공유: 장 번호·제목만(본문은 담지 않는다)
  if (c) p.c = c.id;
  const e = pcts(elements); if (e && e.some(Boolean)) p.e = e;
  if (c2) { p.c2 = c2.id; p.w2 = maskName(partnerName); }
  if (code) { p.g = String(code).slice(0, 3); p.y = +year || 0; }
  return p;
}
export const shareToken = p => { const b = Buffer.from(JSON.stringify(p)).toString('base64url'); return b + '.' + sign(b); };
export function readShareToken(token) {
  const [b, s] = String(token || '').split('.');
  if (!b || !s || b.length > 1200 || sign(b) !== s) return null;
  try { const p = JSON.parse(Buffer.from(b, 'base64url').toString('utf8')); return p && p.v === 1 && KINDS[p.k] ? p : null; } catch { return null; }
}
/** 같은 요약은 같은 주소(여러 번 눌러도 한 줄만 쌓인다) */
export const shareId = p => Array.from(crypto.createHash('sha256').update('share-card-id:' + JSON.stringify(p)).digest().subarray(0, 11), x => ABC[x % ABC.length]).join('');

/** 요약 → 화면·카드 그림에 쓸 값(이름·사진·글은 저장하지 않고 id 로 다시 찾는다) */
export function shareView(p) {
  const t = p.k === 'tojeong' ? TOJEONG : p.k === 'today' ? TODAY : p.t ? findTeacher(p.t) : null, c = p.c ? findCharacter(p.c) : null, c2 = p.c2 ? findCharacter(p.c2) : null;
  const who = p.w || '친구', nim = who === '친구' ? '친구' : who + '님';
  const ch = x => (x ? { id: x.id, name: x.name, ko: x.ko, ganji: x.ganji, img: thumbSrc(x), line: x.oneLiner, pal: x.palette } : null);
  const base = { k: p.k, kind: KINDS[p.k], who, brand: BRAND, site: 'saju.pinda.kr', teacher: t ? { name: teacherName(t), photo: teacherPhotoS(t), product: t.product } : null, char: ch(c), char2: ch(c2), els: p.e ? ELEMENTS.map((el, i) => ({ el, pct: p.e[i] || 0, color: EL_COLOR[el] })) : null };
  const utm = `utm_source=share&utm_medium=${p.k}&utm_campaign=result`;
  if (p.k === 'pair' && c && c2) { const chem = chemistry(c, c2); return { ...base, who2: p.w2 || '친구', head: '두 기질의 케미', title: chem.title, line: chem.tip || chem.text, sub: `${c.ko}일주 × ${c2.ko}일주`, cta: { href: `/gunghap?${utm}`, label: '우리 케미도 무료로 보기' }, og: `/og/ilju/${c.id}.jpg` }; }
  if (p.k === 'tojeong') { const g = p.g ? gwaeOf(p.g) : null; return { ...base, head: `${nim}의 ${p.y || 2027} 토정비결`, title: g?.name ? `「${g.name}」` : '올해의 괘', line: g?.summary || '', sub: p.g ? `${p.g}괘` : '', cta: { href: `/tojeong?${utm}`, label: '나도 무료로 괘 뽑아 보기' }, og: '/og/t/tojeong.jpg' }; }
  if (p.k === 'today') return { ...base, head: `${nim}의 오늘의 운세`, title: c ? `「${c.name}」` : '오늘의 운세', line: c?.oneLiner || '', sub: c ? `${c.ko}일주 ${c.ganji}` : '', cta: { href: `/t/today?${utm}`, label: '나도 오늘의 운세 무료로 보기' }, og: '/og/t/today.jpg' };
  if (p.k === 'card' || !t) return { ...base, head: `${nim}의 타고난 기질`, title: c ? `「${c.name}」` : '타고난 기질', line: c?.oneLiner || '', sub: c ? `${c.ko}일주 ${c.ganji}` : '', cta: { href: `/?${utm}#me`, label: '나도 내 타고난 기질 무료로 보기' }, og: c ? `/og/ilju/${c.id}.jpg` : '/og/home.jpg' };
  if (p.h) return { ...base, head: `${nim}의 ${t.product}`, title: `「${p.h}」`, line: c?.oneLiner || '', sub: c ? `${c.name} · ${c.ko}일주 ${c.ganji}` : '', cta: { href: `/t/${t.id}?${utm}`, label: '나도 무료로 보기' }, og: `/og/t/${t.id}.jpg` };
  return { ...base, head: `${nim}의 ${t.product}${p.k === 'preview' ? ' 미리보기' : ''}`, title: c ? `「${c.name}」` : t.product, line: c?.oneLiner || '', sub: c ? `${c.ko}일주 ${c.ganji}` : '', cta: { href: `/t/${t.id}?${utm}`, label: '나도 무료로 보기' }, og: `/og/t/${t.id}.jpg` };
}

/** 결과 아래에 붙는 공유 버튼. opts: sharePayload 와 같은 값 */
export function shareBar(kind, opts = {}) {
  const p = sharePayload(kind, opts), v = shareView(p);
  const card = { k: v.k, kind: v.kind, head: v.head, title: v.title, sub: v.sub, line: v.line, who: v.who, who2: v.who2 || '', brand: v.brand, site: v.site, tName: v.teacher?.name || '', tPhoto: v.teacher?.photo || '', cImg: v.char?.img || '', cPal: v.char?.pal || null, c2Img: v.char2?.img || '', c2Name: v.char2?.name || '', cName: v.char?.name || '', els: v.els || [], cta: v.cta.label };
  const btn = (act, label, icon) => `<button type="button" class="shr-b" data-shr="${act}"><i aria-hidden="true">${icon}</i>${label}</button>`;
  return `<section class="shr noprint" data-share data-share-token="${esc(shareToken(p))}" data-share-card="${esc(JSON.stringify(card))}"${ENV.kakao ? ` data-kakao="${esc(ENV.kakao)}"` : ''} aria-label="결과 공유">
<h3>${p.h ? '이 장 공유하기' : '결과 공유하기'}</h3><p class="shr-n">${p.h ? '장 제목과 요약 카드만 공유돼요. 본문은 공유되지 않아요.' : p.k === 'report' ? '표지와 요약 카드만 공유돼요. 사주 풀이 본문과 다시 보기 링크는 공유되지 않아요.' : '생년월일과 이름은 공유되지 않아요. 요약 카드만 보여요.'}</p>
<div class="shr-row">${ENV.kakao ? btn('kakao', '카카오톡', '💬') : ''}${btn('native', '공유하기', '📤')}${btn('copy', '링크 복사', '🔗')}</div>
${p.h ? '' : `<div class="shr-row two">${btn('story', '이미지 저장 (스토리 9:16)', '📥')}${btn('square', '이미지 저장 (정사각 1:1)', '📥')}</div>`}<p class="shr-s" role="status" aria-live="polite"></p></section>`;
}

/* ---------- /s/<id> 공개 화면 ---------- */
const elBars = els => `<ul class="shc-el" aria-label="오행 비율">${els.map(e => `<li style="--c:${e.color}"><b>${e.el}</b><span><i style="width:${Math.max(3, e.pct)}%"></i></span><em>${e.pct}%</em></li>`).join('')}</ul>`;
const face = (c, alt) => `<img class="shc-art" src="${c.img}" alt="${esc(alt)}" width="384" height="384" decoding="async">`;
export function renderSharePage({ origin = SITE, id, payload, hasImage = false }) {
  const v = shareView(payload), img = hasImage ? `${origin}/og/s/${id}.jpg` : `${origin}${v.og}`;
  const title = `${v.head} ${v.title} | ${BRAND}`.replace(/\s+/g, ' '), description = `${v.line ? v.line + ' ' : ''}${v.cta.label.replace(/^(나도|우리 케미도) /, '')}: 생년월일만 넣으면 바로 볼 수 있어요.`.slice(0, 150);
  const body = `<article class="shc" data-share-page>
<p class="shc-k">${esc(v.brand)} · ${esc(v.kind)}</p>
${v.teacher ? `<p class="shc-t"><img src="${v.teacher.photo}" alt="${esc(v.teacher.name)} (AI로 만든 가상 인물)" width="640" height="800" decoding="async"><span><b>${esc(v.teacher.name)}</b>AI 사주 선생님</span></p>` : ''}
<h1>${esc(v.head)}</h1>
${v.char2 ? `<div class="shc-pair">${face(v.char, `${v.char.name} (${v.char.ko}일주 기질)`)}<i aria-hidden="true">×</i>${face(v.char2, `${v.char2.name} (${v.char2.ko}일주 기질)`)}</div><p class="shc-names">${esc(v.who)} · ${esc(v.char.name)}<br>${esc(v.who2)} · ${esc(v.char2.name)}</p>` : v.char ? face(v.char, `${v.char.name} (${v.char.ko}일주 기질)`) : ''}
<p class="shc-title">${esc(v.title)}</p>${v.sub ? `<p class="shc-sub">${esc(v.sub)}</p>` : ''}
${v.els ? elBars(v.els) : ''}
${v.line ? `<blockquote class="shc-q">${esc(v.line)}</blockquote>` : ''}
<a class="pz-go shc-go" href="/s/${id}/go" rel="nofollow">${esc(v.cta.label)}</a>
<p class="shc-n">생년월일만 넣으면 로그인 없이 바로 볼 수 있어요. 이 화면에는 공유한 사람의 생년월일과 이름이 담겨 있지 않아요.</p>
<p class="shc-n">${DISCLAIMER} ${AI_NOTE}</p></article>`;
  return page({ title, description, path: `/s/${id}`, origin, ogImage: img, robots: 'noindex, follow', active: '', body, scripts: false });
}

/* ---------- 주소 처리: POST /api/share/card · POST /api/share/hit · GET /s/<id> · GET /s/<id>/go ---------- */
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
const bump = (db, kind, channel) => db.prepare('INSERT INTO share_stats (day, kind, channel, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, kind, channel) DO UPDATE SET n = n + 1').bind(today(), kind, channel).run();
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|kakaotalk-scrap|yeti|preview|whatsapp|telegram|discord|twitter/i;
const hits = new Map();
const limited = ip => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 60000); a.push(now); hits.set(ip, a); if (hits.size > 5000) hits.clear(); return a.length > 40; };
export async function handleShare({ req, env, ctx, url, origin }) {
  const p = url.pathname, m = req.method, db = env.DB;
  if (m === 'POST' && (p === '/api/share/card' || p === '/api/share/hit')) {
    if (limited(req.headers.get('cf-connecting-ip') || '')) return json(429, { error: 'too_many' });
    let b; try { const raw = await req.text(); if (raw.length > 9e5) return json(413, { error: 'too_large' }); b = JSON.parse(raw); } catch { return json(400, { error: 'bad_request' }); }
    const pay = readShareToken(b?.token);
    if (!pay) return json(400, { error: 'invalid_share' });
    const ch = ['kakao', 'native', 'copy', 'story', 'square'].includes(b.channel) ? b.channel : 'etc';
    if (p === '/api/share/hit') { ctx?.waitUntil?.(bump(db, pay.k, ch).catch(() => {})); return json(200, { ok: true }); }
    const id = shareId(pay);
    try {
    await db.prepare('INSERT OR IGNORE INTO share_cards (id, kind, teacher, data, views, cta, created_at) VALUES (?, ?, ?, ?, 0, 0, ?)').bind(id, pay.k, pay.t || null, JSON.stringify(pay), new Date().toISOString()).run();
    // 브라우저가 그려 보낸 요약 카드(1200×630 JPEG)를 미리보기 그림으로. 이미 있으면 바꾸지 않는다
    const im = typeof b.image === 'string' && b.image.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (im && im[1].length < 8e5) { const head = Buffer.from(im[1].slice(0, 8), 'base64'); if (head[0] === 0xff && head[1] === 0xd8) await db.prepare('INSERT OR IGNORE INTO share_images (id, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(id, 'image/jpeg', im[1], new Date().toISOString()).run().catch(e => console.error('[share card image]', e)); }
    } catch (e) { console.error('[share card]', e); return json(503, { error: 'share_unavailable' }); }   // 저장 표가 없거나 D1 오류: 화면에는 "잠시 뒤 다시" 안내가 나온다
    ctx?.waitUntil?.(bump(db, pay.k, ch).catch(() => {}));
    return json(200, { ok: true, id, url: `${origin}/s/${id}` });
  }
  const og = p.match(/^\/og\/s\/([A-Za-z0-9]{11})\.jpg$/);
  if (og && m === 'GET') {   // 올려 둔 요약 카드 그림(1200×630). 없으면 기본 그림으로
    const hit = await caches.default.match(req).catch(() => null); if (hit) return hit;
    const row = await db.prepare('SELECT mime, data FROM share_images WHERE id = ?').bind(og[1]).first().catch(() => null);
    if (!row) return new Response(null, { status: 302, headers: { location: `${origin}/og/home.jpg` } });
    const res = new Response(Buffer.from(row.data, 'base64'), { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
    ctx?.waitUntil?.(caches.default.put(req, res.clone()).catch(() => {})); return res;
  }
  const sp = p.match(/^\/s\/([A-Za-z0-9]{11})(\/go)?$/);
  if (!sp || (m !== 'GET' && m !== 'HEAD')) return null;
  const row = await db.prepare('SELECT data FROM share_cards WHERE id = ?').bind(sp[1]).first().catch(() => null);
  let pay = null; try { pay = row ? JSON.parse(row.data) : null; } catch {}
  if (!pay || !KINDS[pay.k]) return new Response(page({ title: `공유 화면을 찾을 수 없어요 | ${BRAND}`, description: '공유 화면을 찾을 수 없어요.', path: p, origin, robots: 'noindex, nofollow', active: '', scripts: false,
    body: '<section class="shc"><h1>공유 화면을 찾을 수 없어요</h1><p class="shc-n">주소가 잘못됐거나 지워진 공유 화면이에요.</p><a class="shc-go" href="/t?utm_source=share">AI 사주 선생님 만나러 가기</a></section>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  const human = !BOT.test(req.headers.get('user-agent') || '');
  if (sp[2]) {   // CTA: 누른 수를 세고 같은 선생님 화면으로
    if (human && m === 'GET') ctx?.waitUntil?.(Promise.all([db.prepare('UPDATE share_cards SET cta = cta + 1 WHERE id = ?').bind(sp[1]).run(), bump(db, pay.k, 'cta')]).catch(() => {}));
    return new Response(null, { status: 302, headers: { location: origin + shareView(pay).cta.href, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }
  if (human && m === 'GET') ctx?.waitUntil?.(Promise.all([db.prepare('UPDATE share_cards SET views = views + 1 WHERE id = ?').bind(sp[1]).run(), bump(db, pay.k, 'view')]).catch(() => {}));
  const img = await db.prepare('SELECT 1 FROM share_images WHERE id = ?').bind(sp[1]).first().catch(() => null);
  return new Response(renderSharePage({ origin, id: sp[1], payload: pay, hasImage: !!img }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
