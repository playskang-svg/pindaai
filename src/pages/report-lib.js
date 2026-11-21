// 유료 리포트: 사이트 쪽 공통 로직 (선생님별 장 구성, 블록 라이브러리, 선생님 말투, 미리보기·본문 생성, 주문 저장소, 재열람 토큰)
// 리포트 조립은 src/report 엔진(makeReport, featuresOf)을 호출만 한다. 운영 중 AI 호출 없음.
// 선생님별 리포트는 엔진이 만든 평생·2027·궁합 리포트에서 TEACHERS.md 표의 장만 골라 엮는다(장 구성은 teachers.js 의 compose).
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { makeReport, featuresOf, createLibrary, fill, splitSentences } from '../report/index.js';
import { characters, stems } from '../ilju/data.js';
import { cleanBirth } from '../ilju/calc.js';
import { TEACHERS, NEW_TEACHERS, PACKAGE, TOJEONG, findTeacher, stemOf, teacherName, planIncludes, needsPartnerProduct, personaVoice } from './teachers.js';
import { buildTojeongReport, tojeongPreview } from './tojeong-lib.js';   // 토정비결(토정대사)은 사주 엔진이 아니라 괘(src/tojeong)로 만든다
import BLOCKS from './report-blocks.gen.js';
import { chapterCopy, mapKeyOf } from './cro.js';   // 장 제목은 카피(cro.json tocTeasers)의 제목이 있으면 그것을 쓴다(상세 화면 목차와 리포트가 같은 제목)

/* ---------- 블록 라이브러리 (번들에 넣은 JSON 을 처음 쓸 때 한 번만 풀어 둠) ---------- */
let lib = null;
export const library = () => (lib ||= createLibrary({ files: JSON.parse(BLOCKS.json), characters, stems }));
export const LIB_VERSION = BLOCKS.version, LIB_COUNT = BLOCKS.count;
export const KEEP_DAYS = 365;        // 결제한 주문: 재열람 기간(이 뒤에는 생년월일과 생성 결과를 지움)
export const KEEP_UNPAID_DAYS = 7;   // 결제하지 않은 주문의 입력 정보
export const KEEP_TEST_DAYS = 30;    // 테스트 주문
export const characterOf = ko => characters.find(c => c.ko === ko) || null;

/* ---------- 선생님 말투: 여는 말·장 사이 한마디·닫는 말 ---------- */
// content/blocks/teachers.json 이 있으면 그것을, 없거나 그 선생님 것이 빠져 있으면 아래 대체 문구를 쓴다.
// 받아 주는 모양 (어느 것이든):
//   1) { "teachers": [ { "id":"love" | "stem":"을" | "name":"지리산 연화보살", "open":"…"|[…], "between":{ "ch03":"…", "default":[…] }|[…], "close":"…"|[…] } ] }
//   2) { "을": { open, between, close }, "love": {…} }   (천간 글자·선생님 id·호칭을 키로)
//   3) 블록 모양 { "blocks": [ { "key":"teacher.<id|천간>.open" | ".close" | ".between.ch03" | ".between.1", "text":"…" } ] }
//   빈칸: {{name}} {{charName}} {{ilju}} {{teacher}} {{product}}
const FALLBACK = {
  갑: ['{{name}}님, 월악산 장송도사요. 공부와 진로의 줄기를 순서대로 곧게 짚겠소.', ['다음 장이오. 이어서 보시오.', '여기까지 왔으면 절반은 온 것이오.', '한 줄만 적어 두고 넘어가시오.'], '여기까지요. 오늘 할 일 하나만 곧게 세우시오.'],
  을: ['{{name}}님, 어서 와요. 지리산 연화보살이에요. 사랑 이야기는 급할 것 없으니 천천히 같이 살펴봐요.', ['여기까지 잘 따라왔어요. 다음 이야기로 넘어가 볼게요.', '한숨 돌리고 이어서 볼게요.', '마음에 걸리는 대목은 표시해 두고 가요.'], '오늘 이야기는 여기까지예요. 마음에 남는 한 줄만 챙겨 가도 충분해요.'],
  병: ['{{name}}님, 일월산 일광도령이야! 오늘 하루가 어떻게 흘러갈지 환하게 보자고!', ['좋아, 다음으로 가 보자고!'], '오늘도 한 걸음만 가 보자고! 더 깊은 이야기는 아래 선생님들이 기다리고 있어.'],
  정: ['{{name}}님, 무등산 연등보살이랍니다. 마음 한쪽을 조용히 비춰 볼 테니 편히 읽어 주세요.', ['다음 장으로 불빛을 옮겨 볼게요.', '조금만 더 가까이서 비춰 볼게요.', '여기서 잠깐 숨을 고르고 갈게요.'], '불빛은 여기까지 비춰 드렸답니다. 어느 쪽으로 정하든 그 선택을 응원한답니다.'],
  무: ['허허, {{name}}님 왔는가. 계룡산 백운도인일세. 긴 이야기니 서두르지 말고 읽어 보게나.', ['허허, 다음 고개로 넘어가 보세.', '숨 한번 돌리고 이어서 보게나.', '여기까지 오느라 애썼네. 조금 더 가 보세.'], '허허, 긴 글 읽느라 애썼네. 급할 것 없으니 마음에 닿는 대목부터 천천히 해 보게나.'],
  기: ['{{name}}님 오셨구먼. 모악산 금곡보살이야. 돈 이야기는 결국 살림 이야기니 찬찬히 살펴보는 게야.', ['자, 다음 고랑으로 넘어가는 게야.', '물 한 모금 마시고 이어서 보는 게야.', '여기까지 봤으면 반은 본 게야.'], '밭은 하루아침에 일구는 게 아니야. 오늘 본 것 가운데 하나만 먼저 해 보는 게야.'],
  경: ['{{name}}님, 계룡산 백검도사요. 군말 없이 순서대로 정리하겠소.', ['다음 장이오.', '이어서 보겠소.', '요점만 더 짚겠소.'], '정리는 여기까지요. 정할 것은 하나만 정하시오. 끝.'],
  신: ['{{name}}님, 속리산 은월보살입니다. 두 분의 사주를 나란히 놓고 차례로 짚어 드리겠습니다.', ['다음 대목으로 넘어가시지요.', '이어서 살펴보시지요.', '한 가지만 더 짚어 드리지요.'], '여기까지 짚어 드렸습니다. 맞고 틀림을 가리기보다 서로 다른 점을 아는 데 쓰시지요.'],
  임: ['{{name}}님, 칠갑산 청파도사라네. 정미년 한 해의 물길을 차례로 건너가 보세.', ['다음 나루로 노를 저어 가세.', '물살이 바뀌는 대목이라네. 이어서 보세.', '잠깐 노를 쉬었다 가도 되는 법이지.'], '물길 안내는 여기까지라네. 물때를 보고 움직이면 되는 법이지.'],
  계: ['{{name}}님, 오대산 청수보살이에요. 지금 마음 그대로 괜찮아요. 천천히 같이 볼게요.', ['다음 이야기로 조용히 넘어가 볼게요.', '여기서 잠깐 쉬었다 가도 괜찮아요.', '조금만 더 같이 들여다볼게요.'], '여기까지 읽느라 애쓰셨어요. 오늘은 물 한 모금 마시고 쉬어도 괜찮아요.'],
};
const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]).map(x => (typeof x === 'string' ? x : x?.text)).filter(x => typeof x === 'string' && x.trim());
const chKey = k => { const m = String(k).match(/(\d{1,2})$/); return /^(y27|y2027|gunghap|gh)/i.test(k) ? String(k).toLowerCase().replace('y2027', 'y27').replace(/^gh.*/, 'gunghap') : m ? 'ch' + +m[1] : 'any'; };
const linesCache = new Map();
export function teacherLines(t) {
  if (linesCache.has(t.id)) return linesCache.get(t.id);
  const st = stemOf(t), pn = t.persona?.name || '', names = [t.id, t.stem, st.id, st.title, st.title.replace(/\s/g, ''), ...(pn ? [pn, pn.replace(/\s/g, ''), t.persona.id] : [])];
  const out = { open: [], close: [], map: {}, any: [], written: false };
  const add = (k, v) => { const key = chKey(k); (key === 'any' ? out.any : (out.map[key] ||= [])).push(...arr(v)); };
  const raw = BLOCKS.teachers, hit = e => e && typeof e === 'object' && names.some(n => [e.id, e.stem, e.teacher, e.name, e.title].includes(n));
  const entry = !raw ? null : Array.isArray(raw) ? raw.find(hit) : Array.isArray(raw.teachers) ? raw.teachers.find(hit)
    : (raw.teachers && typeof raw.teachers === 'object' ? names.map(n => raw.teachers[n]).find(Boolean) : null) || names.map(n => raw[n]).find(x => x && typeof x === 'object' && !Array.isArray(x)) || null;
  if (entry) {
    out.open = arr(entry.open ?? entry.opening); out.close = arr(entry.close ?? entry.closing);
    const bt = entry.between ?? entry.bridges ?? entry.quips;
    if (Array.isArray(bt) || typeof bt === 'string') out.any.push(...arr(bt)); else if (bt && typeof bt === 'object') for (const [k, v] of Object.entries(bt)) add(k, v);
  }
  for (const k of library().keys()) {   // 블록 모양: teacher.<이름>.open …
    const m = k.match(/^(?:teacher|t)\.([^.]+)\.(.+)$/);
    if (!m || !names.includes(m[1])) continue;
    const text = library().get(k).text;
    if (m[2] === 'open') out.open.push(text); else if (m[2] === 'close') out.close.push(text); else add(m[2], text);
  }
  out.written = !!(out.open.length || out.close.length || out.any.length || Object.keys(out.map).length);
  const fb = FALLBACK[t.stem];
  if (!out.open.length) out.open = [fb[0]];
  if (!out.close.length) out.close = [fb[2]];
  if (!out.any.length) out.any = fb[1];
  linesCache.set(t.id, out);
  return out;
}

/* ---------- 입력 정리 ---------- */
export function cleanPerson(p) {   // 이름(선택, 20자) + 생년월일·달력·시간·성별. 잘못된 생일이면 null
  const b = cleanBirth(p);
  if (!b) return null;
  const name = String(p.name || '').replace(/[<>"'&\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  return { name, date: b.date, calendar: b.calendar, time: b.time, gender: b.gender };
}

/* ---------- 주문에 들어 있는 리포트 목록 ---------- */
export const planProducts = planId => planIncludes(planId) || (planId === TOJEONG.id || TEACHERS.some(t => t.id === planId) || NEW_TEACHERS.some(t => t.id === planId) ? [planId] : []);   // 묶음(올인원·2종·3종)은 든 리포트 목록
// 휴대폰 번호: 결제 화면에서 받아 주문에 저장한다(결제 확인, 다시 보기 링크를 잃었을 때 본인 확인). 보관 기간이 지나면 함께 지운다
export const cleanPhone = p => { const d = String(p || '').replace(/\D/g, ''); return /^01[016789]\d{7,8}$/.test(d) ? d : ''; };
export const needsPartner = planId => planProducts(planId).some(needsPartnerProduct);
// order.people: 일반 주문 [본인, (궁합 상대)], 추가 주문 [추가한 사람]. 추가 주문은 원래 주문(parent)의 리포트를 그 사람 기준으로 한 번 더(궁합은 구매자 × 추가한 사람)
export const isKidProduct = id => NEW_TEACHERS.some(t => t.id === id && t.base === 'child');
export const isKidPlan = planId => planProducts(planId).some(isKidProduct);
/** 부모 정보(자녀 상품, 선택): 생년월일을 넣었으면 사람 한 명, 이름만 넣었으면 { name }, 비었으면 null, 생년월일이 틀리면 { error } */
export function cleanParent(p) {
  if (!p || typeof p !== 'object') return null;
  const name = String(p.name || '').replace(/[<>"'&\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  if (String(p.date || '').trim()) return cleanPerson(p) || { error: 'invalid_partner_birth' };
  return name ? { name, date: '' } : null;
}
// 두 번째 사람: 궁합 계열은 상대(생년월일 필수), 자녀 상품은 부모(선택, 이름만 있을 수도 있음)
const secondOf = (product, P) => (needsPartnerProduct(product) ? (P[1]?.date ? P[1] : null) : isKidProduct(product) ? P[1] || null : null);
export function reportsOf(order, parent) {
  const P = order.people || [];
  if (order.data?.add) return order.data.add.map(product => ({ product, a: P[0], b: secondOf(product, P) }));   // 추가 구매(결제 뒤 업셀): 새로 산 리포트만
  if (order.planId !== 'addon') return planProducts(order.planId).map(product => ({ product, a: P[0], b: secondOf(product, P) }));
  const buyer = parent?.people?.[0];
  return planProducts(parent?.planId).map(product => needsPartnerProduct(product) ? { product, a: buyer, b: P[0] } : { product, a: P[0], b: isKidProduct(product) ? parent?.people?.[1] || null : null }).filter(r => r.a);
}

/* ---------- 리포트 생성 ---------- */
const AREA_TITLE = { love: '2027년 관계의 흐름', money: '2027년 돈의 흐름', work: '2027년 일의 흐름' };
const isQuip = key => /^(quip\.|fbquip\.|gh\.word\.)/.test(key || '');
const vizOf = f => f && ({
  elements: f.elements, groups: f.groups,
  strength: { score: f.strength.score, label: f.strength.label, limits: f.strength.limits, parts: ['deukryeong', 'deukji', 'deukse'].map(k => ({ ok: f.strength[k].ok, score: f.strength[k].score, max: f.strength[k].max })) },
  pillars: Object.fromEntries(Object.entries(f.pillars).map(([k, v]) => [k, v && { gz: v.ganzhi, ko: v.ko, ss: v.stemSipsin, bs: v.branchSipsin, un: v.unseong, hid: (v.hidden || []).map(h => h.ko + ' ' + h.sipsin) }])),
  daeun: f.daeun ? { dir: f.daeun.direction, start: f.daeun.startAge } : null,
  months: (f.months || []).map(m => ({ no: m.no, ko: m.ko, gz: m.ganzhi, label: m.label, tone: m.tone, lucky: m.luckyDays.map(d => d.date), rest: m.restDays.map(d => d.date) })),
});

/** 선생님 리포트 한 편을 만들어 화면·저장용으로 간추린다. r: { product(선생님 id), a(본인), b(궁합 상대) }. 실패하면 { error } */
/* 신규 인물 리포트: 인물 자료의 product.chapters(ch1 · y27.5 · gh.3 …)를 엔진이 만든 평생·2027·궁합 리포트의 장으로 엮는다.
   장 제목은 인물의 toc 로 덮어쓰고 본문은 중립 블록 그대로다. 분야별 2027(y27.5)은 상품 주제에 맞는 한 분야만 넣는다(기존 선생님과 같은 규칙).
   덕유산 동행도사(관계 궁합)은 연애 표현이 든 대목을 뺀다. 자녀(kid.*)·토정 쉬운 말판(tj.*)은 본문이 없어 만들지 않는다(not_ready). */
const croTitles = (t, chapters) => { const cc = chapterCopy(t); if (cc.size) for (const ch of chapters) { const x = cc.get(mapKeyOf(ch.src)); if (x?.title) ch.title = x.title; } };
// 인물 자료의 장 가운데 같은 블록을 두 번 쓰게 되는 것 바로잡기: 내장산 양지도사 6장(ch12)은 4장(y27.2)과 같은 글이라 2027 리포트 3장(원국과 정미년의 합·충)으로 바꾼다
const CHAPTER_REMAP = { yangji: { ch12: 'y27.3' } };
const AREA_OF = { love: 'love', reunion: 'love', relation: 'love', wealth: 'money', career: 'work', study: 'work' };
const ROMANCE = /연인|연애|애정|사랑|결혼|배우자|부부|스킨십|데이트|이성|썸|설레|고백|애인/;
function buildPersonaReport(t, r, now) {
  if (t.base === 'child') return buildKidReport(t, r, now);
  const toks = t.chapters.map(x => CHAPTER_REMAP[t.id]?.[x] || x), has = p => toks.some(x => x.startsWith(p));
  if (t.soon || toks.some(x => /^(kid|tj)\./.test(x))) return { error: 'not_ready' };
  const run = (kind, partner) => makeReport(kind, r.a, library(), { partner, now });
  const L = has('ch') ? run('lifetime') : null, Y = has('y27') ? run('y2027') : null, G = has('gh.') ? run('gunghap', r.b) : null, D = has('dp.') ? run('deep', r.b) : null;   // D: 주제별 심화 장(deep-*.json)
  const bad = [L, Y, G, D].find(x => x?.error);
  if (bad) return { error: bad.error };
  const titleOf = {};
  for (const e of t.persona.toc || []) { const k = String(e.map).split('+')[0]; if (!(k in titleOf)) titleOf[k] = e.title; }
  const sec = s => ({ b: s.basis, t: s.text, v: s.voice, q: isQuip(s.key) ? 1 : 0, fb: s.fallback ? 1 : 0 });
  const chapters = [], area = AREA_OF[t.base], plain = t.id === 'donghaeng', usedKeys = new Set();
  for (const tok of toks) {
    let ch = null, src = tok, only = null;
    if (/^ch\d+$/.test(tok)) ch = L.chapters.find(c => c.no === +tok.slice(2));
    else if (/^y27\.\d+$/.test(tok)) {
      const n = +tok.slice(4); ch = Y.chapters.find(c => c.no === n); src = 'y' + n;
      if (ch && n === 5 && area) { const a = Y.chapters.flatMap(c => c.sections).filter(s => s.key.startsWith(`y27.area.${area}.`)); if (a.length) { only = a; src = 'y27'; } }
    } else if (/^dp\./.test(tok)) ch = D.chapters.find(c => c.id === tok);
    else if (/^gh\.\d+$/.test(tok)) { const n = +tok.slice(3); ch = G.chapters.find(c => c.no === n); src = 'g' + n; if (ch && plain) only = ch.sections.filter(s => !ROMANCE.test(s.text)); }
    const sections = ch ? (only || ch.sections).filter(s => !usedKeys.has(s.key) && usedKeys.add(s.key)).map(sec) : [];   // 앞 장에 나온 블록은 다시 넣지 않는다(다 빠지면 그 장은 없앤다)
    if (sections.length) chapters.push({ src, title: titleOf[tok] || ch.title, sections });
  }
  if (!chapters.length) return { error: 'not_ready' };
  croTitles(t, chapters);
  chapters.forEach((ch, i) => { ch.no = i + 1; ch.chars = ch.sections.reduce((n, s) => n + s.t.length, 0); });
  const m = (L || Y || G || D).meta, fa = featuresOf(r.a, { now }), fb = r.b ? featuresOf(r.b, { now }) : null;
  const pv = personaVoice(t.id) || { open: [], between: [], close: [] }, seed = (m.ilju || '가').charCodeAt(0);
  const vars = { name: m.name || '손님', charName: m.character, ilju: m.ilju, teacher: teacherName(t), product: t.product };
  const pick = (pool, i) => (pool?.length ? fill(pool[(seed + i) % pool.length], vars) : ''), between = {};
  chapters.forEach((ch, i) => { if (i) { const x = pick(pv.between, i); if (x) between[ch.no] = x; } });
  return {
    v: 2, product: t.id, title: t.product, teacher: t.id, lib: LIB_VERSION, at: now.toISOString(), chapters,
    voice: { open: pick(pv.open, 0), close: pick(pv.close, 1), between, written: true },
    meta: { name: m.name, ilju: m.ilju, character: m.character, chars: chapters.reduce((n, c) => n + c.chars, 0), sections: chapters.reduce((n, c) => n + c.sections.length, 0),
      noHour: m.noHour, noGender: m.noGender, daeun: L?.meta.daeunTimeline || null, partner: G?.meta.partner || null, fallback: chapters.reduce((n, c) => n + c.sections.filter(s => s.fb).length, 0) },
    viz: vizOf(fa), vizB: vizOf(fb),
  };
}

/* ---------- 자녀 상품(팔공산 도담보살·청량산 해솔선생·주왕산 온새미보살): 아이 사주로 만들고 부모가 읽는다 (docs/revamp/PERSONAS.md 4절·7절) ----------
   ch1·ch3·ch4·ch5 는 평생 리포트의 장을 쓰되, 어른 전제가 든 블록은 자녀용 대체 블록(kid.<원본 키>)이 있으면 그것으로 바꾼다(엔진에 넘기는 글 창고만 바꿔 끼움).
   나머지 장은 아이 계산값으로 kid.* 블록을 고른다. 부모 생년월일이 없으면 결 맞추기 장을, 성별이 없거나 대운 전이면 대운 장을 뺀다. */
let kidLib = null;
const kidLibrary = () => (kidLib ||= (l => ({ ...l, get: k => (/^ch[345]\./.test(k) && l.get('kid.' + k)) || l.get(k) }))(library()));
function buildKidReport(t, r, now) {
  if (t.soon) return { error: 'not_ready' };
  if (!String(r.a?.name || '').trim()) return { error: 'name_required' };
  const L = makeReport('lifetime', r.a, kidLibrary(), { now });
  if (L.error) return { error: L.error };
  const D = t.chapters.some(x => x.startsWith('dp.')) ? makeReport('deep', r.a, kidLibrary(), { now }) : null;   // 아이 계산값으로 만든 심화 장
  if (D?.error) return { error: D.error };
  const f = featuresOf(r.a, { now }), fp = r.b?.date ? featuresOf(r.b, { now }) : null, lib = library(), k = f.keys;
  const cur = f.daeun?.list?.find(d => d.current) || null, vars = { name: f.name, daeunYear: cur?.startYear, daeunEndYear: cur?.endYear };
  const blk = (key, basis = '', extra = null) => { const b = lib.get(key); return b ? { b: basis, t: fill(b.text, vars), v: '중립', q: 0, fb: 0, ...extra } : null; };
  const el = Object.entries(f.elements).map(([e, v]) => ({ e, ...v }));
  const over = el.filter(x => x.level === '과다').sort((a, b) => b.pct - a.pct)[0], under = el.filter(x => x.level === '부족').sort((a, b) => a.pct - b.pct)[0];
  const energy = over || under ? [over, under].filter(Boolean) : [el.slice().sort((a, b) => b.pct - a.pct)[0]];   // 가장 넘치는 오행과 가장 옅은 오행(둘 다 없으면 가장 많은 오행)
  const ds = `${f.dayStem.ko}(${f.dayStem.hanja})`;
  const make = {
    'kid.open': () => [blk(`kid.open.${k.dayStem}`, `아이 일간 ${ds} · 일주 ${k.ilju}`), f.flags?.noHour && blk('kid.note.nohour'), f.age?.full <= 3 && blk('kid.note.young'), f.flags?.noGender && blk('kid.note.nogender')],
    'kid.temper': () => [blk(`kid.temper.${k.dominant}`, `주도 십신 ${k.dominant} ${f.dominant.pct}% (십신 점수 1위)`)],
    'kid.energy': () => energy.map(x => blk(`kid.energy.${x.e}.${x.level}`, `오행 ${x.e} ${x.pct}% · ${x.level}`)),
    'kid.study': () => [blk(`kid.study.${k.dayStem}`, `아이 일간 ${ds}`)],
    'kid.season': () => [blk(`kid.season.${k.monthBranch}`, `월지 ${f.monthBranch.ko}(${f.monthBranch.hanja}) · ${f.monthBranch.seasonDetail || f.monthBranch.season}`)],
    'kid.talk': () => [blk(`kid.talk.${k.dominant}`, `주도 십신 ${k.dominant}`)],
    'kid.talkavoid': () => [blk(`kid.talkavoid.${f.dominant.group}`, `십신군 ${f.dominant.group} ${f.groups[f.dominant.group]?.pct}%`)],
    'kid.career': () => [blk(`kid.career.${k.gyeok}`, `격국 ${f.gyeok?.name || k.gyeok}${f.gyeok?.by ? ` (${f.gyeok.by})` : ''}`)],
    'kid.careerstyle': () => [blk(`kid.careerstyle.${k.dayStem}`, `아이 일간 ${ds}`)],
    'kid.pair': () => (fp ? [blk(`kid.pair.${fp.dayStem.element}.${f.dayStem.element}`, `부모 일간 ${fp.dayStem.ko}(${fp.dayStem.element}) · 아이 일간 ${f.dayStem.ko}(${f.dayStem.element})`)] : []),
    'kid.daeun': () => (cur ? [blk(`kid.daeun.${cur.stemSipsin}`, `지금 대운 ${cur.ko}(${cur.startYear}~${cur.endYear}년) · 천간 십신 ${cur.stemSipsin}`)] : []),
    'kid.y27': () => [blk(`kid.y27.${k.dayStem}`, `2027 정미년 · 아이 일간 ${ds}`), f.seun?.fit && blk(`kid.y27fit.${f.seun.fit}`, `2027 세운 ${f.seun.fitLevel}`)],
    'kid.letter': () => [blk(`kid.letter.${k.dayStem}`, '', { v: k.dayStem, k: 'letter' })],   // 아이 캐릭터 말투로 쓴 편지(인용 상자로 보여 준다)
    'kid.tip': () => [blk(`kid.tip.${k.yongElement}`, `아이를 돕는 기운 ${k.yongElement}`)],
  };
  const titleOf = {};
  for (const e of t.persona.toc || []) { const key = String(e.map).split('+')[0]; if (!(key in titleOf)) titleOf[key] = e.title; }
  const sec = s => ({ b: s.basis, t: s.text, v: s.voice, q: isQuip(s.key) ? 1 : 0, fb: s.fallback ? 1 : 0 }), chapters = [];
  for (const tok of t.chapters) {
    const ch = /^ch\d+$/.test(tok) ? L.chapters.find(c => c.no === +tok.slice(2)) : /^dp\./.test(tok) ? D?.chapters.find(c => c.id === tok) : null;
    const sections = (ch ? ch.sections.map(sec) : make[tok] ? make[tok]() : []).filter(Boolean);
    if (sections.length) chapters.push({ src: tok, title: titleOf[tok] || ch?.title || tok, sections });
  }
  if (chapters.length < 3) return { error: 'not_ready' };
  croTitles(t, chapters);
  chapters.forEach((ch, i) => { ch.no = i + 1; ch.chars = ch.sections.reduce((n, s) => n + s.t.length, 0); });
  const m = L.meta, pv = personaVoice(t.id) || { open: [], between: [], close: [] }, seed = (m.ilju || '가').charCodeAt(0);
  const vv = { name: m.name, charName: m.character, ilju: m.ilju, teacher: teacherName(t), product: t.product };   // 말투 문구의 {{name}} 은 아이 이름("○○ 부모님, …")
  const pick = (pool, i) => (pool?.length ? fill(pool[(seed + i) % pool.length], vv) : ''), between = {};
  chapters.forEach((ch, i) => { if (i) { const x = pick(pv.between, i); if (x) between[ch.no] = x; } });
  return {
    v: 2, product: t.id, title: t.product, teacher: t.id, lib: LIB_VERSION, at: now.toISOString(), chapters, kid: 1,
    voice: { open: pick(pv.open, 0), close: pick(pv.close, 1), between, written: true },
    meta: { name: m.name, ilju: m.ilju, character: m.character, chars: chapters.reduce((n, c) => n + c.chars, 0), sections: chapters.reduce((n, c) => n + c.sections.length, 0),
      noHour: m.noHour, noGender: m.noGender, daeun: null, partner: null, parent: r.b?.name || '', fallback: chapters.reduce((n, c) => n + c.sections.filter(s => s.fb).length, 0) },
    viz: vizOf(f), vizB: null,
  };
}

export function buildReport(r, now = new Date()) {
  if (r.product === TOJEONG.id) return buildTojeongReport(r, now);
  const nt = NEW_TEACHERS.find(x => x.id === r.product);
  if (nt) return buildPersonaReport(nt, r, now);
  const t = TEACHERS.find(x => x.id === r.product);
  if (!t) return { error: 'unknown_product' };
  const kinds = new Set(t.compose.map(c => c[0]));
  const run = (kind, partner) => makeReport(kind, r.a, library(), { partner, now });
  const L = kinds.has('L') ? run('lifetime') : null, Y = kinds.has('Y') || kinds.has('A') ? run('y2027') : null, G = kinds.has('G') ? run('gunghap', r.b) : null, D = kinds.has('D') ? run('deep', r.b) : null;
  const bad = [L, Y, G, D].find(x => x?.error);
  if (bad) return { error: bad.error };
  const sec = s => ({ b: s.basis, t: s.text, v: s.voice, q: isQuip(s.key) ? 1 : 0, fb: s.fallback ? 1 : 0 });
  const chapters = [], push = (src, title, sections) => { if (sections.length) chapters.push({ src, title, sections: sections.map(sec) }); };
  for (const [kind, ...args] of t.compose) {
    if (kind === 'L') for (const n of args) { const ch = L.chapters.find(c => c.no === n); if (ch) push('ch' + n, ch.title, ch.sections); }
    else if (kind === 'Y') for (const ch of Y.chapters) push('y' + ch.no, ch.title, ch.sections);
    else if (kind === 'G') for (const ch of G.chapters) { if (!args.length || args.includes(ch.no)) push('g' + ch.no, ch.title, ch.sections); }
    else if (kind === 'D') for (const id of args) { const ch = D.chapters.find(c => c.id === 'dp.' + id); if (ch) push('dp.' + id, ch.title, ch.sections); }   // 주제별 심화 장
    else if (kind === 'A') push('y27', AREA_TITLE[args[0]], Y.chapters.flatMap(c => c.sections).filter(s => s.key.startsWith(`y27.area.${args[0]}.`)));
  }
  croTitles(t, chapters);
  chapters.forEach((ch, i) => { ch.no = i + 1; ch.chars = ch.sections.reduce((n, s) => n + s.t.length, 0); });
  const m = (L || Y || G || D).meta, fa = featuresOf(r.a, { now }), fb = r.b ? featuresOf(r.b, { now }) : null;
  // 선생님 말투: 여는 말, 장 사이 한마디(2장부터 장 앞에 한 줄), 닫는 말. 만든 순간 정해 저장해 두므로 다시 열어도 같다
  const tl = teacherLines(t), vars = { name: m.name, charName: m.character, ilju: m.ilju, teacher: teacherName(t), product: t.product }, used = new Set();
  const pick = (pool, seed) => { const free = pool.filter(x => !used.has(x)); const p = free.length ? free : pool; const x = p[seed % p.length]; used.add(x); return x; };
  const between = {};
  chapters.forEach((ch, i) => { if (i) { const key = ch.src.startsWith('ch') ? ch.src : ch.src.startsWith('g') ? 'gunghap' : ch.src.startsWith('dp.') ? 'any' : 'y27'; const line = pick(tl.map[key]?.length ? tl.map[key] : tl.any, i + m.ilju.charCodeAt(0)); if (line) between[ch.no] = fill(line, vars); } });
  return {
    v: 2, product: t.id, title: t.product, teacher: t.stem, lib: LIB_VERSION, at: now.toISOString(), chapters,
    voice: { open: fill(tl.open[0], vars), close: fill(tl.close[0], vars), between, written: tl.written },
    meta: { name: m.name, ilju: m.ilju, character: m.character, chars: chapters.reduce((n, c) => n + c.chars, 0), sections: chapters.reduce((n, c) => n + c.sections.length, 0),
      noHour: m.noHour, noGender: m.noGender, daeun: L?.meta.daeunTimeline || null, partner: G?.meta.partner || null, fallback: chapters.reduce((n, c) => n + c.sections.filter(s => s.fb).length, 0) },
    viz: vizOf(fa), vizB: vizOf(fb),
  };
}

/** 결제 전 무료 미리보기(시험 사용 제공): 사주팔자·오행 + 1장 전체. 2장부터는 장 제목과 분량만 (본문은 내보내지 않음) */
export function previewOf(rep) {
  if (rep.product === TOJEONG.id) return tojeongPreview(rep);
  const first = rep.chapters[0], rest = rep.chapters.slice(1);
  // 2장 예고: 실제 2장 첫 문단의 첫 두 문장만 내보낸다(그 뒤 본문은 내보내지 않음)
  const ps = rest[0]?.sections.find(s => !s.q && s.t) || rest[0]?.sections[0], peek = ps ? { no: 2, title: rest[0].title, lines: splitSentences(String(ps.t).split(/\n{2,}/)[0]).slice(0, 2) } : null;
  return {
    product: rep.product, title: rep.title, teacher: rep.teacher, open: rep.voice.open, peek, kid: rep.kid ? 1 : 0, srcs: rep.chapters.map(c => c.src),
    meta: { name: rep.meta.name, ilju: rep.meta.ilju, character: rep.meta.character, partner: rep.meta.partner, noHour: rep.meta.noHour, noGender: rep.meta.noGender },
    chars: rep.meta.chars, chapters: rep.chapters.length, first: { no: first.no, title: first.title, chars: first.chars, sections: first.sections },
    locked: rest.map((ch, i) => ({ no: i + 2, title: ch.title, chars: ch.chars })), lockedChars: rest.reduce((n, ch) => n + ch.chars, 0),
    pillars: rep.viz.pillars, pillarsB: rep.vizB?.pillars || null, elements: rep.viz.elements,
  };
}

// 선생님 상세페이지용: 가상 인물로 만든 리포트의 목차와 샘플 1장 (블록이 아직 없어 대체 문장만 있는 장은 샘플로 쓰지 않음)
export const SAMPLE = { a: { name: '홍길동', date: '1990-02-15', calendar: '양력', time: '07:30', gender: '남성' }, b: { name: '김영희', date: '1992-06-06', calendar: '양력', time: '', gender: '여성' } };
const sampleCache = new Map();
export function sampleOf(productId) {
  if (sampleCache.has(productId)) return sampleCache.get(productId);
  const rep = buildReport({ product: productId, a: SAMPLE.a, b: productId === 'gunghap' ? SAMPLE.b : null }, new Date('2026-11-19T03:00:00Z'));
  const out = rep.error ? null : { toc: rep.chapters.map(ch => ({ no: ch.no, title: ch.title })), chapter: rep.chapters.find(ch => ch.sections.every(s => !s.fb)) || null, meta: rep.meta };
  sampleCache.set(productId, out);
  return out;
}
export { findTeacher };

/* ---------- 재열람 링크 토큰: 주문번호에 서명 (로그인 없이 링크만으로 다시 봄) ---------- */
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const newOrderId = () => 'R' + Array.from(crypto.randomBytes(21), x => ABC[x % ABC.length]).join('');
export const orderKey = (secret, id) => crypto.createHmac('sha256', String(secret || 'pinda-dev-only')).update('report-order:' + id).digest('base64url').slice(0, 16);
export function keyOk(secret, id, k) {
  const good = orderKey(secret, id), got = String(k || '');
  return got.length === good.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(good));
}
export const ORDER_ID = /^R[A-Za-z0-9]{21}$/;

/* ---------- 저장소 (D1: report_orders, report_cache) ---------- */
const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const toOrder = r => r && ({ id: r.id, planId: r.plan_id, state: r.state, price: r.price, mulNo: r.mul_no, parentId: r.parent_id, test: !!r.test,
  createdAt: r.created_at, paidAt: r.paid_at, openedAt: r.opened_at, purgeAt: r.purge_at, people: parse(r.people, null), data: parse(r.data, {}) });
const addDays = (iso, n) => new Date(new Date(iso).getTime() + n * 864e5).toISOString();
export const reportStore = d1 => ({
  get: async id => toOrder(await d1.prepare('SELECT * FROM report_orders WHERE id = ?').bind(id).first()),
  children: async id => (await d1.prepare("SELECT * FROM report_orders WHERE parent_id = ? AND state = 'paid' ORDER BY created_at").bind(id).all()).results.map(toOrder),
  save: o => d1.prepare(`INSERT INTO report_orders (id, plan_id, state, price, mul_no, parent_id, test, created_at, paid_at, opened_at, purge_at, people, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET state = excluded.state, mul_no = excluded.mul_no, paid_at = excluded.paid_at, opened_at = excluded.opened_at, purge_at = excluded.purge_at, people = excluded.people, data = excluded.data`)
    .bind(o.id, o.planId, o.state, o.price, o.mulNo || null, o.parentId || null, o.test ? 1 : 0, o.createdAt, o.paidAt || null, o.openedAt || null, o.purgeAt || null,
      o.people ? JSON.stringify(o.people) : null, JSON.stringify(o.data || {})).run(),
  // 결제 완료(테스트 제외) 건수: 상품·추가 구매 구성별. "리포트를 본 분 N명" 표시에 쓴다(cro.js, 30건 이상일 때만)
  paidCounts: async () => (await d1.prepare("SELECT plan_id, json_extract(data, '$.add') AS added, COUNT(*) AS n FROM report_orders WHERE state = 'paid' AND test = 0 AND plan_id != 'addon' GROUP BY plan_id, added").all()).results,
  cacheGet: async (id, idx) => parse((await d1.prepare('SELECT body FROM report_cache WHERE order_id = ? AND idx = ?').bind(id, idx).first())?.body, null),
  cachePut: (id, idx, rep) => d1.prepare('INSERT OR REPLACE INTO report_cache (order_id, idx, product, lib, created_at, body) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, idx, rep.product, rep.lib, rep.at, JSON.stringify(rep)).run(),
  // 보관 기간이 지난 주문의 생년월일·이름과 생성 결과를 지움 (주문·결제 기록 자체는 남김)
  purge: now => d1.batch([
    d1.prepare('DELETE FROM report_cache WHERE order_id IN (SELECT id FROM report_orders WHERE purge_at IS NOT NULL AND purge_at < ?)').bind(now),
    d1.prepare("UPDATE report_orders SET people = NULL, data = json_remove(data, '$.phone') WHERE purge_at IS NOT NULL AND purge_at < ? AND people IS NOT NULL").bind(now),
  ]),
});
export const keepUntil = (o, now) => addDays(now, o.test ? KEEP_TEST_DAYS : o.state === 'paid' ? KEEP_DAYS : KEEP_UNPAID_DAYS);

const tocCache = new Map();
/** 그 상품 리포트의 실제 장 제목들(예시 인물로 한 번 만들어 본 것). 상세 화면의 목차·장 수는 이것을 쓴다. 만들 수 없는 상품(토정비결·준비 중)은 null */
/** 상세 화면 목차용: 장 제목과 예시 인물 기준 분량(자). 만들 수 없는 상품은 null */
export function tocInfo(productId) {
  if (!tocInfoCache.has(productId)) {
    let out = null;
    try { const rep = buildReport({ product: productId, a: SAMPLE.a, b: SAMPLE.b }, new Date('2026-11-01T03:00:00Z')); if (!rep.error && !rep.tj) out = rep.chapters.map(c => ({ title: c.title, chars: c.chars, src: c.src })); } catch {}
    tocInfoCache.set(productId, out);
  }
  return tocInfoCache.get(productId);
}
const tocInfoCache = new Map();
/** 점검용: 카피를 바꿔 끼운 뒤 목차 캐시를 비운다 */
export const _resetToc = () => { tocCache.clear(); tocInfoCache.clear(); };
export function tocTitles(productId) {
  if (!tocCache.has(productId)) {
    let out = null;
    try { const rep = buildReport({ product: productId, a: SAMPLE.a, b: SAMPLE.b }, new Date('2026-11-01T03:00:00Z')); if (!rep.error && !rep.tj) out = rep.chapters.map(c => c.title); } catch {}
    tocCache.set(productId, out);
  }
  return tocCache.get(productId);
}
