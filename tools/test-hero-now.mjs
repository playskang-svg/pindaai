// 홈 첫 화면 "지금 이 순간의 만세력" 자체 검증   실행: node tools/test-hero-now.mjs
//   · 브라우저 계산(public/js/hero-now.js) = 서버 계산(src/pages/hero.js skyNow) = 만세력 엔진(src/engine/pillars.js)
//   · 묵은 HTML(절입을 넘긴 캐시·정적 홈 사본)에서도 브라우저가 연주·월주를 맞게 넘기는지
//   · 문구 풀(cro-common.json homeHero.now): 빈칸·조건·금지어, 서버가 쓰는 첫 문구와 브라우저가 채운 문구가 같은지
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), imp = p => import(pathToFileURL(path.join(ROOT, p)).href);
const { skyNow, pillarInfo, leadLine } = await imp('src/pages/hero.js');
const { pillarsAtUtc, dayPillar } = await imp('src/engine/pillars.js');
const { characters } = await imp('src/ilju/data.js');
const { homeHero, fillCopy, IPCHUN_2027 } = await imp('src/pages/cro.js');
const { renderHome } = await imp('src/pages/home.js');

// 브라우저 파일을 화면 없이 불러 순수 함수만 꺼낸다(document.querySelector 가 null 이면 화면 쪽은 돌지 않는다)
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/js/hero-now.js'), 'utf8'), { window: win, document: { querySelector: () => null } });
const P = win.PindaNow, N = homeHero().now, IP = Date.parse(IPCHUN_2027 + 'T00:00:00Z');
assert.ok(P && N, '브라우저 함수와 문구(homeHero.now)가 있어야 한다');

const MIN = 60000, KST = 9 * 3600e3, kst = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - KST;
const client = (t, snap = skyNow(t)) => P.sky(t, [snap.year, snap.month], snap.jie, IP);

/* 1) 알려진 값: 2026-12-01 10:22 (엔진으로 확인한 값) */
{ const s = skyNow(kst(2026, 12, 1, 10, 22)); assert.deepEqual([s.year, s.month, s.day, s.hour], ['丙午', '己亥', '己酉', '己巳']); }

/* 2) 서버 = 엔진 = 브라우저. 2026-11-10 ~ 2028-02-03 을 37분 간격으로 */
let n = 0;
for (let t = kst(2026, 11, 10); t < kst(2028, 2, 3); t += 37 * MIN) {
  const s = skyNow(t), e = pillarsAtUtc(t), c = client(t, skyNow(t - 20 * 864e5));
  assert.deepEqual([s.year, s.month, s.day], [e.year, e.month, e.day], '서버 연·월·일주 ≠ 엔진 @' + new Date(t).toISOString());
  // 시주: 그 시진(:30 경계)의 한가운데 시각을 엔진에 넣은 값과 같아야 한다(태어난 시간 표 SIJIN 의 대표 시각과 같은 방식)
  const mins = s.h * 60 + s.mi, mid = t - (mins * MIN) + (Math.floor((mins + 30) / 120) * 120 + 30) * MIN;
  assert.equal(s.hour, pillarsAtUtc(mid).hour, '서버 시주 ≠ 엔진 @' + new Date(t).toISOString());
  assert.deepEqual([c.y, c.m, c.d, c.h, c.di, c.hb], [s.year, s.month, s.day, s.hour, s.di, s.hb], '브라우저 ≠ 서버 @' + new Date(t).toISOString());
  n++;
}
/* 3) 묵은 HTML: 70일 전에 받은 화면(절입 두세 번 지남)이어도 브라우저가 연주·월주를 맞게 넘긴다 */
for (let t = kst(2026, 12, 1); t < kst(2027, 6, 1); t += 613 * MIN) {
  const s = skyNow(t), c = client(t, skyNow(t - 70 * 864e5));
  assert.deepEqual([c.y, c.m, c.d, c.h], [s.year, s.month, s.day, s.hour], '묵은 화면에서 틀림 @' + new Date(t).toISOString());
}
/* 4) 절입·자정·시진 경계 바로 앞뒤 */
{ const j = skyNow(kst(2026, 12, 1)).jie[0]; assert.equal(j[1], '대설');
  assert.equal(client(j[0] - MIN, skyNow(kst(2026, 12, 1))).m, '己亥'); assert.equal(client(j[0], skyNow(kst(2026, 12, 1))).m, '庚子');
  const a = client(kst(2026, 12, 1, 23, 29)), b = client(kst(2026, 12, 1, 23, 30)), c = client(kst(2026, 12, 2, 0, 0));
  assert.equal(a.h[1], '亥'); assert.equal(b.h[1], '子'); assert.equal(b.d, a.d, '23:30 은 아직 같은 날(야자시)'); assert.equal(b.h, c.h, '야자시와 조자시는 같은 시주'); assert.notEqual(c.d, a.d);
  assert.equal(client(kst(2026, 12, 1, 11, 29)).left, 60); assert.equal(client(kst(2026, 12, 1, 11, 30)).left, 7200); }

/* 5) 내 일주: 양력 생일 → 엔진과 같은 일주, 없는 날짜·미래는 거절 */
{ const now = kst(2026, 12, 1, 12);
  assert.equal(P.birth('19940517', now).han, dayPillar(1994, 5, 17)); assert.equal(P.birth('1994-05-17', now).han, '癸卯');
  for (const [y, m, d] of [[1950, 1, 1], [1988, 2, 29], [2000, 12, 31], [2026, 12, 1]]) assert.equal(P.birth(`${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`, now).han, dayPillar(y, m, d));
  assert.equal(P.birth('1994051', now), null); assert.ok(P.birth('19940230', now).bad); assert.ok(P.birth('20261202', now).bad); assert.ok(P.birth('18991231', now).bad);
  assert.equal(P.rel(P.birth('19940517', now).i, skyNow(now).di), 3, '癸(수) 일간에게 己(토) 날은 나를 다스리는 기운'); }

/* 6) 기질 이름은 60갑자 순서여야 한다(names[일주 번호]) */
characters.forEach((c, i) => assert.equal(c.ganji, '甲乙丙丁戊己庚辛壬癸'[i % 10] + '子丑寅卯辰巳午未申酉戌亥'[i % 12], '도감 순서가 60갑자 순서가 아님: ' + i));
for (let i = 0; i < 60; i++) { const p = characters[i].ganji, a = pillarInfo(p), b = P.info(p); assert.deepEqual([a.ko, a.nm, a.e, a.ze, a.col, a.ani], [b.ko, b.nm, b.e, b.ze, b.col, b.ani], '서버·브라우저 간지 정보가 다름: ' + p); }
assert.equal(P.info('丙申').nm, '병신(丙申)'); assert.equal(P.info('壬申').nm, '임신(壬申)'); assert.equal(P.info('癸卯').nm, '계묘');   // 한글만 쓰면 다른 말로 읽히는 두 일주는 한자를 붙인다

/* 7) 문구 풀 */
const BAN = /리포트|캐릭터|가상 인물|재미와 참고|마감|한정|오늘만|선착순|그대|하십시오|하시지요/;
const sNow = client(kst(2026, 12, 1, 10, 22)), me = P.birth('19940517', kst(2026, 12, 1)), V = P.vars(sNow, me, '이름');
assert.equal(sNow.jd, 6, '대설(12-07)까지 6일'); assert.equal(sNow.ip, 65, '입춘(2027-02-04)까지 65일'); assert.equal(sNow.jn, '대설');
const ids = new Set();
for (const x of N.pool) {
  assert.ok(x.id && !ids.has(x.id), '문구 id 중복: ' + x.id); ids.add(x.id);
  assert.ok(['sky', 'moment', 'ever'].includes(x.tier), x.id + ': tier');
  assert.ok(x.t.split('|').length === 2, x.id + ': 두 줄이어야 한다');
  assert.ok(!BAN.test(x.t), x.id + ': 금지어');
  for (const k of Object.keys(x.if || {})) assert.ok(['h', 'wd', 'dom', 'jd', 'ip'].includes(k), x.id + ': 모르는 조건 ' + k);
  const out = P.fill(x.t, V); assert.ok(!/\{\{|undefined|NaN/.test(out), x.id + ': 채우지 못한 빈칸 → ' + out);
  for (const m of x.t.matchAll(/\{\{(\w+)\}\}/g)) assert.ok(m[1] in V, x.id + ': 모르는 빈칸 ' + m[1]);
}
for (const t of [...N.done, ...N.back, N.mine, N.same, ...N.rel, ...N.say, ...N.coach, ...N.err, ...N.cta, ...N.alt, N.hook, N.hookAny, N.trust]) { assert.ok(!BAN.test(t), '금지어: ' + t); for (const m of t.matchAll(/\{\{(\w+)\}\}/g)) assert.ok(m[1] in V || ['y', 'm', 'n', 'best'].includes(m[1]), '모르는 빈칸 ' + m[1] + ' ← ' + t); }
assert.equal(N.rel.length, 5); assert.ok(N.done.length && N.back.length);
// 서버가 쓰는 첫 문구: 조건·시각 값이 없는 하늘 문구만, 브라우저가 채운 글과 글자까지 같아야 한다(첫 방문에 글자가 바뀌어 보이지 않게)
for (const id of N.lead) { const x = N.pool.find(p => p.id === id); assert.ok(x && x.tier === 'sky' && !x.if && !x.live, 'lead 문구 조건: ' + id); }
for (let t = kst(2026, 12, 1); t < kst(2027, 3, 1); t += 311 * MIN) {
  const s = skyNow(t), l = leadLine(s, N, fillCopy); assert.ok(N.lead.includes(l.id));
  assert.equal(l.text, P.fill(N.pool.find(p => p.id === l.id).t, P.vars(client(t))), '서버 첫 문구 ≠ 브라우저 @' + new Date(t).toISOString());
}
// 뽑기: 조건에 맞는 것만, 묶음마다 하나, 최근에 본 것은 (남는 게 있으면) 피한다
for (let t = kst(2026, 12, 1), k = 0; t < kst(2026, 12, 15); t += 97 * MIN, k++) {
  const s = client(t), d = P.deal(N.pool, s, k, []);
  assert.ok(d.length >= 2 && d.length <= 3 && new Set(d).size === d.length);
  d.forEach(id => assert.ok(P.ok(N.pool.find(p => p.id === id).if, s), '조건에 안 맞는 문구가 뽑힘: ' + id + ' @' + new Date(t).toISOString()));
  assert.equal(new Set(d.map(id => N.pool.find(p => p.id === id).tier)).size, d.length, '한 방문에 같은 묶음이 두 번');
  const again = P.deal(N.pool, s, k, d); d.forEach(id => { const tier = N.pool.find(p => p.id === id).tier, alt = N.pool.filter(p => p.tier === tier && P.ok(p.if, s) && !d.includes(p.id)); if (alt.length) assert.ok(!again.includes(id), '방금 본 문구가 다시 뽑힘: ' + id); });
}
{ const s = client(kst(2026, 12, 2, 15, 0)), seenSky = N.pool.filter(p => p.tier === 'sky' && P.ok(p.if, s)).map(p => p.id), d = P.deal(N.pool, s, 0, seenSky);
  assert.notEqual(N.pool.find(p => p.id === d[0]).tier, 'sky', '본 문구뿐인 묶음이 맨 앞에 섬'); assert.equal(N.pool.find(p => p.id === d[d.length - 1]).tier, 'sky'); }
assert.ok(P.ok({ h: [22, 4] }, { c: { h: 23 } }) && P.ok({ h: [22, 4] }, { c: { h: 2 } }) && !P.ok({ h: [22, 4] }, { c: { h: 12 } }), '자정을 넘는 시간 조건');

/* 8) 홈 HTML: 스크립트 없이도 완성된 화면(고정 h1·네 기둥·버튼), 브라우저용 자료는 JSON 으로 읽힌다 */
{ const html = renderHome({ origin: 'https://saju.pinda.kr', now: new Date(kst(2026, 12, 1, 10, 22)) });
  assert.equal((html.match(/<h1\b/g) || []).length, 1); assert.ok(html.includes('<h1 class="nw-h1">AI 사주 풀이 · 무료 사주팔자</h1>'));
  assert.equal((html.match(/class="nw-p"/g) || []).length, 4); assert.ok(html.includes('기유일') && html.includes('기사시') && html.includes('기해월') && html.includes('병오년'));
  assert.ok(html.includes('href="/t/lifetime#start"') && html.includes('/js/hero-now.js?v='));
  assert.ok(/class="hookbar"><a href="\/today\?[^"]*">기유일 오늘, 기운 좋은 띠는 [^<]+ <b>/.test(html), '홈 훅 띠');
  const data = JSON.parse(html.match(/<script type="application\/json" data-nw-data>([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.names.length, 60); assert.equal(data.jie.length, 3); assert.equal(data.di, 45); assert.ok(data.hookAny); assert.deepEqual(data.ym, ['丙午', '己亥']); assert.equal(data.ipchun, IP); assert.ok(!/\{\{n\}\}/.test(data.alt[0])); }

{ const st = renderHome({ origin: 'https://saju.pinda.kr', now: new Date(kst(2026, 12, 1, 10, 22)), staticCopy: true });
  assert.ok(st.includes('data-nw-data') && !/기운 좋은 띠는/.test(st.match(/<p class="hookbar">[\s\S]*?<\/p>/)[0]), '정적 사본의 훅 띠는 고정 문구');
  assert.equal(skyNow(kst(2028, 12, 10)).jie.length, 3, '천문연 표 끝에서도 다음 절입 3개'); }
console.log(`[hero-now] 통과: 시각 ${n}개(서버=엔진=브라우저), 문구 ${N.pool.length}줄, 묵은 화면·경계·내 일주·홈 HTML`);
