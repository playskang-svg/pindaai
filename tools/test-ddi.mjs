// src/ddi.js 띠별 운세 점검:  node tools/test-ddi.mjs
import assert from 'node:assert';
import { branchRelations, elementRelation, ddiFortune, ddiOfYear, yearsOf, DDI } from '../src/ddi.js';
import { renderDdiPage } from '../src/pages/today.js';
// /today 12띠 이미지 칸: 그림에 쓸 자료(12띠·날짜·파일 이름)가 들어 있다
{ const h = renderDdiPage({ origin: 'https://saju.pinda.kr', now: new Date('2026-12-01T03:00:00Z') }), m = h.match(/data-ddi="([^"]+)"/);
  assert.ok(m && h.includes('data-ddi-act="link"') && h.includes('data-ddi-act="save"') && h.includes('data-ddi-act="split"') && !h.includes('data-ddi-act="share"') && h.includes('/og/today/20261201.png') && h.includes('pinda-share.js'), '12띠 이미지 칸');
  const c = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  assert.equal(c.items.length, 12); assert.ok(c.share && c.items.every(x => x.t)); assert.equal(c.day, '기유일(己酉)'); assert.equal(c.file, 'saju-pinda-ddi-20261201.png'); assert.ok(c.items.every(x => x.e && x.n && x.s >= 1 && x.s <= 5 && x.l && x.h)); }
const rel = (a, b) => branchRelations('子丑寅卯辰巳午未申酉戌亥'.indexOf(a), '子丑寅卯辰巳午未申酉戌亥'.indexOf(b));
assert.deepEqual(rel('子', '午'), ['충']);
assert.deepEqual(rel('子', '丑'), ['육합']);
assert.ok(rel('子', '辰').includes('삼합') && rel('子', '申').includes('삼합'));
assert.ok(rel('子', '卯').includes('형'));
assert.ok(rel('子', '未').includes('해'));
assert.ok(rel('子', '酉').includes('파'));
assert.deepEqual(rel('子', '子'), ['본일']);
assert.ok(rel('寅', '亥').includes('육합') && rel('寅', '亥').includes('파'));
assert.equal(elementRelation('목', '화'), '생');
assert.equal(elementRelation('목', '토'), '극');
assert.equal(elementRelation('목', '금'), '재');
assert.equal(elementRelation('목', '수'), '설');
assert.equal(elementRelation('목', '목'), '비');
assert.equal(ddiOfYear(1984).name, '쥐띠');
assert.equal(ddiOfYear(2026).name, '말띠');
assert.ok(yearsOf(DDI[0]).includes(1996) && yearsOf(DDI[0]).includes(2008));
// 2000-01-01(양력)은 戊午일 (60갑자 기준값)
const f = ddiFortune(new Date('1999-12-31T16:00:00Z'));
assert.equal(f.day.pillar, '戊午');
assert.equal(f.items.length, 12);
assert.equal(f.items.find(x => x.name === '쥐띠').main, '충');          // 午일 ↔ 子
assert.equal(f.items.find(x => x.name === '양띠').main, '육합');        // 午-未
assert.equal(f.items.find(x => x.name === '말띠').main, '본일');
assert.ok(f.items.every(x => x.score >= 1 && x.score <= 5 && x.head && x.money && x.love && x.work && x.tip && x.evidence));
// 한국 시간 0시에 바뀐다: 15:00Z(=KST 24:00)는 다음 날
assert.notEqual(ddiFortune(new Date('2026-11-26T14:59:00Z')).day.pillar, ddiFortune(new Date('2026-11-26T15:00:00Z')).day.pillar);
// 60일 동안 모든 띠의 풀이가 비지 않고 별점이 고루 나온다
const seen = new Set();
for (let i = 0; i < 60; i++) for (const x of ddiFortune(new Date(Date.UTC(2026, 10, 26) + i * 864e5)).items) seen.add(x.score);
assert.ok([1, 2, 3, 4, 5].every(s => seen.has(s)), '별점 1~5가 모두 나와야 함: ' + [...seen]);
console.log('ddi ok', [...seen].sort().join(','));
