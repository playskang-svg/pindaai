// 홈 첫 화면 '등장 영상' 자체 검증   실행: node tools/test-hero-mv.mjs
//   · 훅 띠의 '오늘 일주': 서버(src/pages/hero.js dayNow) = 만세력 엔진(src/engine/pillars.js) = 브라우저(public/js/hero-mv.js dayIdx), 한국 시간 자정 경계 포함
//   · 문구(cro-common.json homeHero.movie·hook): 인물 id·영상·그림 파일, 두 줄·길이, 금지어
//   · 홈 HTML: h1 하나, 영상·첫 인물 마지막 클로즈업 그림·첫 문구·버튼, 브라우저용 자료, 훅 띠 날짜 자료. 정적 사본은 고정 훅 띠
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), imp = p => import(pathToFileURL(path.join(ROOT, p)).href);
const { dayNow } = await imp('src/pages/hero.js');
const { pillarsAtUtc } = await imp('src/engine/pillars.js');
const { homeHero } = await imp('src/pages/cro.js');
const { renderHome } = await imp('src/pages/home.js');

// 브라우저 파일을 화면 없이 불러 날짜 함수만 꺼낸다([data-mv]·훅 띠가 없으면 화면 쪽은 돌지 않는다)
const win = {}, noop = () => {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/js/hero-mv.js'), 'utf8'), {
  window: win, document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, documentElement: { classList: { add: noop, remove: noop, contains: () => false } } },
});
const P = win.PindaMv, M = homeHero().movie, H = homeHero().hook;
assert.ok(P && P.dayIdx && M && H, '브라우저 함수와 문구(homeHero.movie·hook)가 있어야 한다');

const MIN = 60000, KST = 9 * 3600e3, kst = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - KST;

/* 1) 알려진 값과 자정 경계 */
assert.deepEqual(dayNow(kst(2026, 12, 1, 10, 22)), { di: 45, han: '己酉', nm: '기유' });
assert.equal(dayNow(kst(2026, 12, 1, 23, 59)).di, 45); assert.equal(dayNow(kst(2026, 12, 2, 0, 0)).di, 46, '일주는 한국 시간 0시에 바뀐다');
assert.equal(P.dayIdx(kst(2026, 12, 1, 23, 59)), 45); assert.equal(P.dayIdx(kst(2026, 12, 2, 0, 0)), 46);
assert.equal(P.dayIdx(kst(2026, 12, 2, 0, 0) - 1), 45, '자정 1ms 전');

/* 2) 서버 = 엔진 = 브라우저. 2024-01-01 ~ 2029-01-01 을 53분 간격으로 */
let n = 0;
for (let t = kst(2024, 1, 1); t < kst(2029, 1, 1); t += 53 * MIN) {
  const s = dayNow(t);
  assert.equal(s.han, pillarsAtUtc(t).day, '서버 일주 ≠ 엔진 @' + new Date(t).toISOString());
  assert.equal(P.dayIdx(t), s.di, '브라우저 ≠ 서버 @' + new Date(t).toISOString());
  n++;
}
/* 3) 한글만 쓰면 다른 말로 읽히는 두 일주는 한자를 붙인다 */
{ const at = han => { for (let t = kst(2026, 12, 1, 12); ; t += 864e5) { const d = dayNow(t); if (d.han === han) return d; } };
  assert.equal(at('丙申').nm, '병신(丙申)'); assert.equal(at('壬申').nm, '임신(壬申)'); assert.equal(at('癸卯').nm, '계묘'); }

/* 4) 문구·파일 */
const BAN = /리포트|캐릭터|가상 인물|AI로 만든|AI로 생성|재미와 참고|마감|한정|오늘만|선착순|반드시|무조건|100%|그대|하십시오|하시지요/;
assert.ok(M.h1 && M.cta && M.href.startsWith('/'), 'h1·버튼·주소');
assert.ok(M.cast.length >= 1 && new Set(M.cast.map(c => c.id)).size === M.cast.length, '인물 id 중복');
for (const c of M.cast) {
  assert.match(c.id, /^[a-z0-9-]+$/, '인물 id 는 영문 소문자·숫자·- 만: ' + c.id);
  for (const f of [`public/video/hero-${c.id}.mp4`, `public/img/hero-${c.id}-0.webp`, `public/img/hero-${c.id}-1.webp`]) assert.ok(fs.statSync(path.join(ROOT, f)).size > 1000, '파일이 없음: ' + f);
  assert.ok(fs.statSync(path.join(ROOT, `public/video/hero-${c.id}.mp4`)).size < 1.5e6, '영상이 1.5MB 를 넘음: ' + c.id);
  assert.ok(c.lines.length >= 1);
  for (const l of c.lines) {
    const parts = l.split('|'); assert.equal(parts.length, 2, c.id + ': 두 줄이어야 한다 → ' + l);
    parts.forEach(p => assert.ok([...p].length <= 12, c.id + ': 한 줄이 길다(360px 한 줄) → ' + p));
    assert.ok(!BAN.test(l), c.id + ': 금지어 → ' + l);
  }
}
for (const t of [M.h1, M.cta, H.t, H.any, H.cta]) assert.ok(t && !BAN.test(t), '금지어·빈 문구: ' + t);
assert.ok(H.t.includes('{{dKo}}') && H.t.includes('{{best}}'), '훅 띠 빈칸');

/* 5) 홈 HTML: 스크립트 없이도 완성된 화면(첫 인물 마지막 클로즈업 + 첫 문구 + 버튼) */
{ const html = renderHome({ origin: 'https://saju.pinda.kr', now: new Date(kst(2026, 12, 1, 10, 22)) }), c0 = M.cast[0], q0 = c0.lines[0].split('|');
  assert.equal((html.match(/<h1\b/g) || []).length, 1); assert.ok(html.includes(`<h1 class="mv-h1">${M.h1}</h1>`));
  assert.ok(html.includes('<section class="hero mv" data-mv') && html.includes('class="mv-v"') && html.includes(`poster="/img/hero-${c0.id}-1.webp"`), '영상·마지막 클로즈업 그림');
  assert.ok(html.includes(`<p class="mv-q" data-mv-q><span>${q0[0]}</span><span>${q0[1]}</span></p>`), '첫 문구');
  assert.ok(html.includes(`<a class="mv-cta" href="${M.href}">${M.cta}</a>`) && html.includes('/js/hero-mv.js?v=') && html.includes("classList.add('mvx')"));
  assert.ok(!/hero-fx\.js|hero-now|data-nw|AI로 (만든|생성한)/.test(html), '옛 히어로 스크립트나 AI 그림 표기가 남음');
  assert.ok(html.includes('<a class="mv-day" href="/today?utm_source=site&amp;utm_medium=hero" data-di="45" data-any="띠별 오늘의 운세">오늘은 기유일 · 띠별 오늘의 운세 <b>→</b></a>'), '첫 화면 오늘의 일진·운세 알약');
  const data = JSON.parse(html.match(/<script type="application\/json" data-mv-data>([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(data.cast, M.cast.map(x => ({ id: x.id, lines: x.lines })));
  assert.ok(/class="hookbar"><a href="\/today\?[^"]*" data-di="45" data-any="[^"]+">기유일 오늘, 기운 좋은 띠는 [^<]+ <b>/.test(html), '홈 훅 띠(날짜 자료 포함)'); }
{ const st = renderHome({ origin: 'https://saju.pinda.kr', now: new Date(kst(2026, 12, 1, 10, 22)), staticCopy: true }), hb = st.match(/<p class="hookbar">[\s\S]*?<\/p>/)[0];
  assert.ok(st.includes('data-mv-data') && !/기운 좋은 띠는|data-di/.test(hb), '정적 사본의 훅 띠는 고정 문구'); }
console.log(`[hero-mv] 통과: 오늘 일주 ${n}개 시각(서버=엔진=브라우저), 인물 ${M.cast.length}명·문구 ${M.cast.reduce((a, c) => a + c.lines.length, 0)}줄, 홈 HTML·정적 사본`);
