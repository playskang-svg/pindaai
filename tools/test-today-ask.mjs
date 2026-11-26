// 오늘의 운세 질문권(src/pages/today.js) 점검:  node tools/test-today-ask.mjs
// 가짜 Claude 응답 + 메모리 SQLite 로 질문 3회·추가 3회·앞 대화 이어 답하기·실패 시 횟수 보존을 확인한다.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { buildTodaySystem, askToday, todayAskState } from '../src/pages/today.js';
import { askQuota } from '../src/pages/report-ask.js';
import { TQA } from '../src/pages/teachers.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../migrations/20261119_report_qa.sql', import.meta.url), 'utf8'));
const d1 = { prepare: q => ({ bind: (...a) => ({
  run: async () => { sql.prepare(q).run(...a); return {}; },
  first: async () => sql.prepare(q).get(...a) || null,
  all: async () => ({ results: sql.prepare(q).all(...a) }) }) }) };

const person = { name: '홍길동', date: '1990-02-15', calendar: '양력', time: '14:30', gender: '남' };
const now = new Date('2026-11-26T03:00:00Z');   // 한국 시간 2026-11-26 12:00 목요일, 일진 甲辰

// 1) 안내문: 오늘 일진·사주 계산값·전문가 원칙·안전 규칙이 모두 들어간다
const sys = buildTodaySystem({ person, now });
for (const w of ['2026년 11월 26일 목요일', '오늘 일진 甲辰일', '손님의 사주 계산값', '강약 점수', '용신', '전문가 답변 원칙', '앞선 문답이 있으면 이어서', '[반드시 지킬 규칙]', '홍길동님']) assert.ok(sys.includes(w), '안내문에 없음: ' + w);
assert.ok(!sys.includes('1990-02-15'), '생년월일 원문은 안내문에 넣지 않는다');
assert.equal(buildTodaySystem({ person: { date: '2020-02-30', calendar: '양력' }, now }), null);

// 2) 질문 흐름
const calls = [];
const ai = { key: 'k', model: 'm', fetch: async (url, init) => { const b = JSON.parse(init.body); calls.push(b); return { ok: true, json: async () => ({ content: [{ type: 'text', text: `답변 ${calls.length}. 근거를 말씀드렸어요. 참고로 선택은 본인의 몫이에요.` }], stop_reason: 'end_turn', model: 'm', usage: { input_tokens: 100, output_tokens: 50 } }) }; } };
const root = { id: 'R_root', test: false, people: [person], planId: 'tqa', data: { ask: TQA.ask }, state: 'paid' };
assert.equal(askQuota(root), 3);
let packs = [root];
let r;
for (let i = 1; i <= 3; i++) { r = await askToday({ d1, root, packs, question: `질문 ${i}번입니다`, ai, now }); assert.equal(r.status, 200, JSON.stringify(r)); assert.equal(r.left, 3 - i); assert.equal(r.item.n, i); }
assert.equal(calls[0].messages.length, 1);
assert.equal(calls[1].messages.length, 3);   // 질문1 + 답1 + 질문2
assert.equal(calls[2].messages.length, 5);   // 앞 문답 2개를 이어서 보냄
assert.ok(calls[2].messages[0].content.includes('질문 1번'));
assert.ok(calls[2].system.includes('전문가 답변 원칙'));
r = await askToday({ d1, root, packs, question: '네 번째 질문', ai, now }); assert.equal(r.status, 403); assert.equal(r.error, 'no_left');

// 3) 3회 더: 같은 줄기에 이어서(앞 문답을 기억)
const more = { ...root, id: 'R_more', parentId: root.id };
packs = [root, more];
let st = await todayAskState(d1, root, packs); assert.equal(st.quota, 6); assert.equal(st.left, 3); assert.equal(st.items.length, 3);
r = await askToday({ d1, root, packs, question: '추가 질문이에요', ai, now }); assert.equal(r.status, 200); assert.equal(r.item.n, 4); assert.equal(r.left, 2);
assert.equal(calls.at(-1).messages.length, 7);   // 앞 문답 3개(최근 6개까지 이어 보냄)

// 4) 실패하면 횟수가 줄지 않는다
const bad = { ...ai, fetch: async () => ({ ok: false, status: 500, json: async () => ({ error: { message: 'boom' } }) }) };
r = await askToday({ d1, root, packs, question: '실패할 질문', ai: bad, now }); assert.equal(r.status, 502);
st = await todayAskState(d1, root, packs); assert.equal(st.left, 2);
// 5) 잘못된 질문·AI 꺼짐
assert.equal((await askToday({ d1, root, packs, question: ' ', ai, now })).error, 'empty');
assert.equal((await askToday({ d1, root, packs, question: 'x'.repeat(301), ai, now })).error, 'too_long');
assert.equal((await askToday({ d1, root, packs, question: '질문입니다', ai: {}, now })).error, 'ai_off');
console.log('today-ask ok');
