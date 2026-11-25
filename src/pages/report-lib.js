// 유료 풀이: 사이트 쪽 공통 로직 (선생님별 장 구성, 블록 라이브러리, 선생님 말투, 미리보기·본문 생성, 주문 저장소, 재열람 토큰)
// 사주 풀이 조립은 src/report 엔진(makeReport, featuresOf)을 호출만 한다. 운영 중 AI 호출 없음.
// 선생님별 풀이는 엔진이 만든 평생·2027·궁합 풀이에서 TEACHERS.md 표의 장만 골라 엮는다(장 구성은 teachers.js 의 compose).
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { makeReport, featuresOf, createLibrary, fill, splitSentences, parseBirth } from '../report/index.js';
import { ziweiFeaturesOf } from '../report/ziwei-features.js';   // 자미두수 풀이 키·근거(엔진, 호출만)
import { honestChapter } from '../report/honest.js';              // 솔직한 총평(좋은 점·나쁜 점·풀리는 때·조심할 때·해법)
import { buildZiwei } from '../engine/ziwei.js';                   // 명반 12궁(명반 그림용)
import { characters, stems } from '../ilju/data.js';
import { cleanBirth } from '../ilju/calc.js';
import { TEACHERS, NEW_TEACHERS, PACKAGE, TOJEONG, findTeacher, stemOf, teacherName, planIncludes, needsPartnerProduct, personaVoice } from './teachers.js';
import { buildTojeongReport, tojeongPreview } from './tojeong-lib.js';   // 토정비결(토정대사)은 사주 엔진이 아니라 괘(src/tojeong)로 만든다
import BLOCKS from './report-blocks.gen.js';
import { chapterCopy, mapKeyOf } from './cro.js';   // 장 제목은 카피(cro.json tocTeasers)의 제목이 있으면 그것을 쓴다(상세 화면 목차와 풀이가 같은 제목)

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
//   1) { "teachers": [ { "id":"love" | "stem":"을" | "name":"연화보살", "open":"…"|[…], "between":{ "ch03":"…", "default":[…] }|[…], "close":"…"|[…] } ] }
//   2) { "을": { open, between, close }, "love": {…} }   (천간 글자·선생님 id·호칭을 키로)
//   3) 블록 모양 { "blocks": [ { "key":"teacher.<id|천간>.open" | ".close" | ".between.ch03" | ".between.1", "text":"…" } ] }
//   빈칸: {{name}} {{charName}} {{ilju}} {{teacher}} {{product}}
const FALLBACK = {
  갑: ['{{name}}님, 장송도사입니다. 공부와 진로의 줄기를 순서대로 곧게 짚어 드리겠습니다.', ['다음 장입니다. 이어서 보시지요.', '여기까지 오셨으면 절반은 온 것입니다.', '한 줄만 적어 두고 넘어가시지요.'], '여기까지입니다. 오늘 할 일 하나만 곧게 세워 보십시오.'],
  을: ['{{name}}님, 어서 와요. 연화보살이에요. 사랑 이야기는 급할 것 없으니 천천히 같이 살펴봐요.', ['여기까지 잘 따라왔어요. 다음 이야기로 넘어가 볼게요.', '한숨 돌리고 이어서 볼게요.', '마음에 걸리는 대목은 표시해 두고 가요.'], '오늘 이야기는 여기까지예요. 마음에 남는 한 줄만 챙겨 가도 충분해요.'],
  병: ['{{name}}님, 일광도령이에요! 오늘 하루가 어떻게 흘러갈지 환하게 같이 봐요!', ['좋아요, 다음으로 가 볼게요!'], '오늘도 한 걸음만 가 봐요! 더 깊은 이야기는 아래 선생님들이 기다리고 있어요.'],
  정: ['{{name}}님, 연등보살이랍니다. 마음 한쪽을 조용히 비춰 볼 테니 편히 읽어 주세요.', ['다음 장으로 불빛을 옮겨 볼게요.', '조금만 더 가까이서 비춰 볼게요.', '여기서 잠깐 숨을 고르고 갈게요.'], '불빛은 여기까지 비춰 드렸답니다. 어느 쪽으로 정하든 그 선택을 응원한답니다.'],
  무: ['허허, {{name}}님 오셨군요. 백운도인입니다. 긴 이야기니 서두르지 말고 읽어 보시지요.', ['허허, 다음 고개로 넘어가 보시지요.', '숨 한번 돌리고 이어서 보시지요.', '여기까지 오시느라 애쓰셨습니다. 조금만 더 가 보시지요.'], '허허, 긴 글 읽으시느라 애쓰셨습니다. 급할 것 없으니 마음에 닿는 대목부터 천천히 해 보시지요.'],
  기: ['{{name}}님 오셨군요. 금곡보살이에요. 돈 이야기는 결국 살림 이야기니 찬찬히 같이 살펴봐요.', ['자, 다음 고랑으로 넘어가요.', '물 한 모금 마시고 이어서 봐요.', '여기까지 봤으면 반은 본 거예요.'], '밭은 하루아침에 일구는 게 아니에요. 오늘 본 것 가운데 하나만 먼저 해 봐요.'],
  경: ['{{name}}님, 백검도사입니다. 군말 없이 순서대로 정리하겠습니다.', ['다음 장입니다.', '이어서 보겠습니다.', '요점만 더 짚겠습니다.'], '정리는 여기까지입니다. 정할 것은 하나만 정하십시오.'],
  신: ['{{name}}님, 은월보살입니다. 두 분의 사주를 나란히 놓고 차례로 짚어 드리겠습니다.', ['다음 대목으로 넘어가시지요.', '이어서 살펴보시지요.', '한 가지만 더 짚어 드리지요.'], '여기까지 짚어 드렸습니다. 맞고 틀림을 가리기보다 서로 다른 점을 아는 데 쓰시지요.'],
  임: ['{{name}}님, 청파도사입니다. 정미년 한 해의 물길을 차례로 건너가 보시지요.', ['다음 나루로 노를 저어 가겠습니다.', '물살이 바뀌는 대목입니다. 이어서 보시지요.', '잠깐 노를 쉬었다 가셔도 됩니다.'], '물길 안내는 여기까지입니다. 물때를 보고 움직이시면 됩니다.'],
  계: ['{{name}}님, 청수보살이에요. 지금 마음 그대로 괜찮아요. 천천히 같이 볼게요.', ['다음 이야기로 조용히 넘어가 볼게요.', '여기서 잠깐 쉬었다 가도 괜찮아요.', '조금만 더 같이 들여다볼게요.'], '여기까지 읽느라 애쓰셨어요. 오늘은 물 한 모금 마시고 쉬어도 괜찮아요.'],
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

/* ---------- 주문에 들어 있는 풀이 목록 ---------- */
export const planProducts = planId => planIncludes(planId) || (planId === TOJEONG.id || TEACHERS.some(t => t.id === planId) || NEW_TEACHERS.some(t => t.id === planId) ? [planId] : []);   // 묶음(올인원·2종·3종)은 든 풀이 목록
// 휴대폰 번호 다듬기: 19차부터 풀이 주문에서는 번호를 받지 않는다(예전 주문의 값 정리용으로만 남겨 둠)
export const cleanPhone = p => { const d = String(p || '').replace(/\D/g, ''); return /^01[016789]\d{7,8}$/.test(d) ? d : ''; };
export const needsPartner = planId => planProducts(planId).some(needsPartnerProduct);
// order.people: 일반 주문 [본인, (궁합 상대)], 추가 주문 [추가한 사람]. 추가 주문은 원래 주문(parent)의 풀이를 그 사람 기준으로 한 번 더(궁합은 구매자 × 추가한 사람)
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
  if (order.data?.add) return order.data.add.map(product => ({ product, a: P[0], b: secondOf(product, P) }));   // 추가 구매(결제 뒤 업셀): 새로 산 풀이만
  if (order.planId !== 'addon') return planProducts(order.planId).map(product => ({ product, a: P[0], b: secondOf(product, P) }));
  const buyer = parent?.people?.[0];
  return planProducts(parent?.planId).map(product => needsPartnerProduct(product) ? { product, a: buyer, b: P[0] } : { product, a: P[0], b: isKidProduct(product) ? parent?.people?.[1] || null : null }).filter(r => r.a);
}

/* ---------- 사주 풀이 생성 ---------- */
const AREA_TITLE = { love: '2027년 관계의 흐름', money: '2027년 돈의 흐름', work: '2027년 일의 흐름' };
const isQuip = key => /^(quip\.|fbquip\.|gh\.word\.)/.test(key || '');
const vizOf = f => f && ({
  elements: f.elements, groups: f.groups,
  strength: { score: f.strength.score, label: f.strength.label, limits: f.strength.limits, parts: ['deukryeong', 'deukji', 'deukse'].map(k => ({ ok: f.strength[k].ok, score: f.strength[k].score, max: f.strength[k].max })) },
  pillars: Object.fromEntries(Object.entries(f.pillars).map(([k, v]) => [k, v && { gz: v.ganzhi, ko: v.ko, ss: v.stemSipsin, bs: v.branchSipsin, un: v.unseong, hid: (v.hidden || []).map(h => h.ko + ' ' + h.sipsin) }])),
  daeun: f.daeun ? { dir: f.daeun.direction, start: f.daeun.startAge } : null,
  months: (f.months || []).map(m => ({ no: m.no, ko: m.ko, gz: m.ganzhi, label: m.label, tone: m.tone, lucky: m.luckyDays.map(d => d.date), rest: m.restDays.map(d => d.date) })),
});

/** 선생님 풀이 한 편을 만들어 화면·저장용으로 간추린다. r: { product(선생님 id), a(본인), b(궁합 상대) }. 실패하면 { error } */
/* 신규 인물 풀이: 인물 자료의 product.chapters(ch1 · y27.5 · gh.3 …)를 엔진이 만든 평생·2027·궁합 풀이의 장으로 엮는다.
   장 제목은 인물의 toc 로 덮어쓰고 본문은 중립 블록 그대로다. 분야별 2027(y27.5)은 상품 주제에 맞는 한 분야만 넣는다(기존 선생님과 같은 규칙).
   동행도사(관계 궁합)은 연애 표현이 든 대목을 뺀다. 자녀(kid.*)·토정 쉬운 말판(tj.*)은 본문이 없어 만들지 않는다(not_ready). */
const croTitles = (t, chapters) => { const cc = chapterCopy(t); if (cc.size) for (const ch of chapters) { const x = cc.get(mapKeyOf(ch.src)); if (x?.title) ch.title = x.title; } };
// 인물 자료의 장 가운데 같은 블록을 두 번 쓰게 되는 것 바로잡기: 양지도사 6장(ch12)은 4장(y27.2)과 같은 글이라 2027 풀이 3장(원국과 정미년의 합·충)으로 바꾼다
const CHAPTER_REMAP = { yangji: { ch12: 'y27.3' } };
const AREA_OF = { love: 'love', reunion: 'love', relation: 'love', wealth: 'money', career: 'work', study: 'work' };
const ROMANCE = /연인|연애|애정|사랑|결혼|배우자|부부|스킨십|데이트|이성|썸|설레|고백|애인/;
/* ---------- 자미두수: 자미선인의 명반 풀이(zw.1~zw.12)와 평생 풀이의 '자미두수로 한 번 더 보기' (docs/revamp/ZIWEI.md · ZIWEI-CONTENT.md) ----------
   계산은 엔진이 한다(src/engine/ziwei.js, src/report/ziwei-features.js: 호출만). 기본값 그대로: 시진 경계는 정시(30분 보정 끔), 23시대 출생은 다음 날 자시.
   태어난 시간이 없으면 명반을 그릴 수 없다 → 자미선인 풀이는 time_required, 평생 풀이는 그 장만 빠진다.
   엔진 키 → 블록 키. 블록(content/blocks/ziwei.json)은 엔진 문서보다 먼저 써서 이름이 조금 다르다. 파일은 고치지 않고 여기서 잇는다:
     zw.ming.<단성>           → zw.ming.<별>                    zw.ming.<쌍성>     → zw.ming.<대표 별> + zw.ming.with.<곁별> (빈칸 mainStar)
     zw.star.<궁>.<대표 별>   → zw.gung.<궁>.<별>               주성이 없는 궁     → zw.ming.공궁 · zw.gung.<궁>.공궁 (빈칸 borrowStar = 맞은편 궁의 별)
     zw.hua.ming.<록권과기>   → zw.sahwa.ming.<…> (sahwaStar)   zw.hua.ming.none   → 여기서 쓰는 안내 문단
     zw.y27.hua.<…>.<궁>      → zw.sahwa.y27.<…> (sahwaStar·gung, 화록과 화기 두 가지만)
     zw.daehan.<궁> · zw.y27.ming.<궁> 은 같은 이름.   zw.daehan.before·nogender 는 여기서 쓰는 안내 문단
     엔진 키가 없는 블록: zw.char.<명궁 대표 별> · zw.guk.<오행국의 오행> · zw.shin.<신궁이 놓인 궁> · zw.letter.<명궁 대표 별> */
const ZW_INFO = { 명궁: '나 자신, 타고난 성격과 삶의 중심을 보는 자리예요.', 형제: '형제자매와 가까운 동료, 곁에서 함께 걷는 사람을 보는 자리예요.', 부처: '배우자와 연인, 가장 가까운 한 사람과의 결을 보는 자리예요.',
  자녀: '자녀와 아랫사람, 내가 기르고 돌보는 것을 보는 자리예요.', 재백: '돈을 벌고 쓰는 방식, 재물을 다루는 태도를 보는 자리예요.', 질액: '몸의 리듬과 쉬어 가야 할 때를 살피는 자리예요(의료 조언은 아니에요).',
  천이: '집 밖에서의 나, 이동과 낯선 곳에서의 모습을 보는 자리예요.', 노복: '친구와 동료, 넓은 인간관계를 보는 자리예요(교우궁이라고도 해요).', 관록: '일과 직업, 사회에서 맡는 역할을 보는 자리예요.',
  전택: '집과 살림, 머무는 공간을 보는 자리예요.', 복덕: '마음의 여유와 즐거움, 쉬는 방식을 보는 자리예요.', 부모: '부모와 윗사람, 나를 받쳐 주는 울타리를 보는 자리예요.' };
const zwBat = w => ((String(w).charCodeAt(String(w).length - 1) - 0xAC00) % 28 + 28) % 28;
// 빈칸(별·궁 이름) 뒤의 조사를 받침에 맞춘다: "{{mainStar}}와 함께" → "태양과 함께"
const zwFill = (text, vars) => fill(String(text).replace(/\{\{(mainStar|borrowStar|sahwaStar|gung)\}\}(으로|로|와|과|은|는|이|가|을|를)(?=[\s,.])/g, (m, k, j) => { const w = String(vars[k] ?? ''); if (!w) return m; const b = zwBat(w);
  return w + (/로$/.test(j) ? (b && b !== 8 ? '으로' : '로') : /[와과]/.test(j) ? (b ? '과' : '와') : /[은는]/.test(j) ? (b ? '은' : '는') : /[이가]/.test(j) ? (b ? '이' : '가') : (b ? '을' : '를')); }), vars);
const zwGung = p => (p === '명궁' ? '명궁' : p + '궁');
/** 그 사람의 자미두수: { S: 장 번호 → 섹션들, board: 명반 그림 자료 }. 태어난 시간이 없거나 계산하지 못하면 null */
function ziweiParts(person, now) {
  let z = null, chart = null;
  try { z = ziweiFeaturesOf(person, { now }); const b = parseBirth(person); chart = b ? buildZiwei({ y: b.y, mo: b.mo, d: b.d, h: b.h, mi: b.mi, hasTime: b.hasTime }, { gender: b.gender, now, targetYear: 2027 }) : null; } catch { return null; }
  if (!z?.available || !chart?.ok) return null;
  const lib = library(), name = String(person?.name || '').trim(), P = z.palaces, M = z.ming, lead = M.lead, sub = M.stars.map(s => s.ko).filter(k => k !== lead), nat = z.natalHua || {};
  const blk = (key, basis, vars = {}) => { const b = lib.get(key); return b ? { b: basis || '', t: zwFill(b.text, { name, ...vars }), v: '중립', q: 0, fb: 0, k: key } : null; };
  const own = (key, basis, t) => ({ b: basis || '', t: fill(t, { name }), v: '중립', q: 0, fb: 0, k: key });   // 블록이 없는 경우의 안내 문단
  const palace = p => { const x = P[p]; if (!x) return null; const stars = x.stars.map(s => s.ko).join('·');
    return x.empty ? blk(p === '명궁' ? 'zw.ming.공궁' : `zw.gung.${p}.공궁`, x.basis, { borrowStar: stars || '맞은편 궁의 별' }) : blk(p === '명궁' ? `zw.ming.${x.lead}` : `zw.gung.${p}.${x.lead}`, x.basis); };
  const S = {};
  S[1] = [blk(`zw.char.${lead}`, z.basis.ming)];
  S[2] = [palace('명궁'), !M.empty && sub.length ? blk(`zw.ming.with.${sub[0]}`, `명궁 쌍성 ${lead}·${sub[0]}`, { mainStar: lead }) : null];
  S[3] = [blk(`zw.guk.${z.fiveElements.element}`, `오행국 ${z.fiveElements.ko}(${z.fiveElements.hanja})`), blk(`zw.shin.${z.shen.palace}`, `신궁 ${zwGung(z.shen.palace)}${z.shen.sameAsMing ? '(명궁과 같은 자리)' : ''}`)];
  ['부처', '재백', '관록', '천이', '복덕'].forEach((p, i) => { S[4 + i] = [palace(p)]; });
  const HUA = ['록', '권', '과', '기'], mine = HUA.filter(k => (z.keys.mingHua || []).includes(`zw.hua.ming.${k}`));
  const where = HUA.filter(k => nat[k]).map(k => `화${k}${zwBat('화' + k) ? '은' : '는'} ${zwGung(nat[k].palace)}의 ${nat[k].star}에`).join(', ');
  S[9] = mine.length ? mine.map(k => blk(`zw.sahwa.ming.${k}`, z.basis.mingHua, { sahwaStar: nat[k]?.star || '' }))
    : [own('zw.hua.ming.none', z.basis.mingHua, `{{name}}님의 명궁에는 태어난 해의 사화(四化)가 들지 않았습니다. 사화는 별의 기운이 화록·화권·화과·화기 네 가지 모양으로 바뀐 것이고, 명궁에 없다고 해서 모자란 것은 아닙니다.${where ? `\n\n네 사화는 다른 궁에 놓여 있습니다. ${where} 있습니다. 화록과 화권이 놓인 궁은 힘이 실리는 주제로, 화기가 놓인 궁은 공들여 살필 주제로 읽습니다.` : ''}`)];
  const dk = z.keys.daehan || '';
  S[10] = [dk === 'zw.daehan.nogender' ? own(dk, z.basis.daehan, '성별을 넣지 않으셔서 지금 10년(대한)은 계산하지 않았습니다. 대한은 성별에 따라 흐르는 방향이 정해집니다. 성별을 넣고 다시 보시면 지금 10년이 어느 궁에 머무는지 함께 풀어 드립니다.')
    : dk === 'zw.daehan.before' ? own(dk, z.basis.daehan, '아직 첫 대한이 시작되기 전입니다. 첫 대한이 시작되면 그 10년이 머무는 궁의 주제가 삶의 무대가 됩니다.')
    : blk(dk, z.basis.daehan, { daehanAge: z.daehan ? `${z.daehan.from}~${z.daehan.to}` : '' })];
  S[11] = [blk(z.keys.yearMing, z.basis.yearMing), ...['록', '기'].map(k => { const y = z.yearly?.hua?.[k]; return y ? blk(`zw.sahwa.y27.${k}`, `2027 유년 화${k} ${y.star} → ${zwGung(y.palace)}`, { sahwaStar: y.star, gung: zwGung(y.palace) }) : null; })];
  S[12] = [blk(`zw.letter.${lead}`, '')];
  for (const k of Object.keys(S)) S[k] = S[k].filter(Boolean);
  // 명반 그림: 명궁을 맨 위에 두고 지지 차례(시계 방향)로 열두 궁
  const i0 = Math.max(0, chart.palaces.findIndex(p => p.isMing)), late = (z.notes || []).some(n => /23시/.test(n));
  const board = { owner: name ? name + '님' : '', note: late ? '23시대에 태어나셨어요. 자미두수는 다음 날 자시로 봅니다(사주팔자는 태어난 날 그대로 봐요).' : '',
    palaces: chart.palaces.map((x, i) => chart.palaces[(i0 + i) % 12]).map(p => ({ name: p.label || zwGung(p.name), branch: p.branch, stars: p.major.map(s => s.ko), minor: p.minor.map(s => s.ko).slice(0, 4),
      tag: p.isMing && p.isShen ? '명궁·신궁' : p.isMing ? '명궁' : p.isShen ? '신궁' : '', desc: ZW_INFO[p.name] || '',
      read: [p.empty ? `주성이 없는 빈 궁이라 맞은편 궁의 별${(p.borrowed || []).length ? '(' + p.borrowed.map(s => s.ko).join('·') + ')' : ''}을 빌려 읽어요.` : `별의 밝기: ${p.major.map(s => s.ko + (s.bright ? '(' + s.bright + ')' : '')).join('·')}`,
        (p.hua || []).length ? `태어난 해의 사화: ${p.hua.map(h => '화' + h.type + '(' + h.star + ')').join('·')}` : '', p.daehan && chart.daehan ? `이 궁에 머무는 10년(대한): ${p.daehan.from}~${p.daehan.to}세` : ''].filter(Boolean).join(' · ') })) };
  return { S, board, z, late };
}
const ZW_VOICE = { open: ['{{name}}님, 어서 오십시오. {{teacher}}입니다. 태어난 순간의 별자리 지도를 펼쳐 열두 궁을 차례로 짚어 드리겠습니다.'], between: ['다음 궁으로 별자리를 옮겨 보겠습니다.', '여기서 잠깐 숨을 고르고 이어서 보시지요.', '한 칸 더 넘어가 보겠습니다.'],
  close: ['별의 지도는 여기까지 펼쳐 드렸습니다. 별은 길을 비출 뿐이고 걷는 분은 {{name}}님이니, 이 풀이는 참고로 삼아 주십시오.'] };
function buildZiweiReport(t, r, now) {
  if (t.soon) return { error: 'not_ready' };
  if (!r.a?.time) return { error: 'time_required' };
  const zw = ziweiParts(r.a, now); if (!zw) return { error: 'time_required' };
  const f = featuresOf(r.a, { now }), titleOf = {};
  for (const e of t.persona.toc || []) { const k = String(e.map).split('+')[0]; if (!(k in titleOf)) titleOf[k] = e.title; }
  const chapters = [];
  for (const tok of t.chapters) { const n = +String(tok).slice(3), sections = zw.S[n] || []; if (sections.length) chapters.push({ src: tok, title: titleOf[tok] || `자미두수 ${n}`, sections }); }
  if (chapters.length < 6) return { error: 'not_ready' };
  croTitles(t, chapters);
  chapters.forEach((ch, i) => { ch.no = i + 1; ch.chars = ch.sections.reduce((n, s) => n + s.t.length, 0); });
  const ilju = f.keys.ilju, ch = characterOf(ilju), pv = personaVoice(t.id) || ZW_VOICE, seed = (ilju || '가').charCodeAt(0);
  const vars = { name: f.name || '', charName: ch?.name || '', ilju, teacher: teacherName(t), product: t.product };
  const pick = (pool, i) => (pool?.length ? fill(pool[(seed + i) % pool.length], vars) : ''), between = {};
  chapters.forEach((c, i) => { if (i) { const x = pick(pv.between, i); if (x) between[c.no] = x; } });
  return { v: 2, product: t.id, title: t.product, teacher: t.id, lib: LIB_VERSION, at: now.toISOString(), chapters, free: 2, ziwei: zw.board,
    voice: { open: pick(pv.open, 0), close: pick(pv.close, 1), between, written: true },
    meta: { name: f.name || '', ilju, character: ch?.name || '', chars: chapters.reduce((n, c) => n + c.chars, 0), sections: chapters.reduce((n, c) => n + c.sections.length, 0), noHour: false, noGender: !!f.flags?.noGender, daeun: null, partner: null, fallback: 0 },
    viz: vizOf(f), vizB: null };
}

/* ---------- 신살(기운의 결) 블록 넣기 (19차). 글은 content/blocks/sinsal.json, 판정은 엔진(src/report/features.js sinsalOf: 역마·화개·도화는 연지·일지 기준, 천을귀인·문창귀인은 일간 기준) ----------
   평생 계열: 5장(성격의 강점과 보완점) 끝에 있는 신살 최대 2개, 하나도 없으면 '모두 없음' 1개.
   주제별: 그 주제와 이어진 신살 가운데 있는 것만 최대 2개(없으면 넣지 않음). 성격·적성을 다루는 장 끝에 붙인다. 무료로 여는 1장은 건드리지 않는다.
   두 사람 풀이(궁합)는 사람마다 1개씩, '있음' 블록만. 연애 표현이 든 블록이라 동료·친구용(산막 동행)에는 넣지 않는다. */
const SINSAL_FOR = { 평생: null, 연애: ['dohwa', 'cheoneul'], 궁합: ['dohwa', 'cheoneul'], 재회: ['dohwa', 'cheoneul'], 직업: ['yeokma', 'munchang', 'hwagae'], 진로: ['yeokma', 'munchang', 'hwagae'],
  재물: ['yeokma', 'cheoneul'], 자녀: ['munchang', 'hwagae'], 2027: ['yeokma'], '2027 신년': ['yeokma'] };
const SINSAL_AT = ['ch5', 'ch8', 'kid.temper', 'ch6', 'ch3', 'ch4', 'g5', 'g3', 'y2', 'y5'];
const SN_POS = { year: '연지', month: '월지', day: '일지', hour: '시지' }, SN_ZONE = { early: '연주·월주', day: '일지', hour: '시지' };
function addSinsal(t, chapters, r, now) {
  const want = SINSAL_FOR[t.cat];
  if (want === undefined || t.id === 'donghaeng') return;
  const pair = needsPartnerProduct(t.id), at = pair ? ['g5', 'g3'] : SINSAL_AT;   // 두 사람 풀이는 '서로에게 나는 어떤 사람' 장 끝에
  const src = at.find(s => chapters.some((c, i) => i > 0 && c.src === s)), ch = src && chapters.find((c, i) => i > 0 && c.src === src);
  if (!ch) return;
  const lib = library();
  const mk = (key, basis, name) => { const b = lib.get(key); return b ? { b: basis, t: fill(b.text, { name }), v: '중립', q: 0, fb: 0, k: key } : null; };
  const of = (person, max, noName) => {
    let f = null; try { f = featuresOf(person, { now }); } catch { return []; }
    const s = f?.sinsal; if (!s?.list) return [];
    const list = (want ? want.filter(k => s[k]?.has) : s.list).slice(0, max), name = f.name || noName;
    if (!list.length) return want ? [] : [mk('sn.none', '다섯 신살(역마·화개·도화·천을귀인·문창귀인) 모두 없음', name)];
    return list.flatMap(k => { const x = s[k], zone = [...new Set(x.at.map(a => (a === 'year' || a === 'month' ? 'early' : a)))][0];
      return [mk(`sn.${k}.has`, `${x.name} 있음 · ${x.by.join('·')} 기준 · ${x.at.map(a => SN_POS[a]).join('·')}${x.branch.length === 1 ? ' ' + x.branch[0] : ''}`, name),
        !pair && zone ? mk(`sn.${k}.pos.${zone}`, `${x.name} 글자가 ${SN_ZONE[zone]}에 있음`, name) : null]; });
  };
  ch.sections.push(...[...of(r.a, pair ? 1 : 2, ''), ...(pair && r.b ? of(r.b, 1, '상대') : [])].filter(Boolean));
}

/* ---------- 솔직한 총평(2026-11-25 사용자 지시): 한 사람 사주 풀이의 2장 자리(1장 무료 미리보기 바로 뒤)에 넣는다 ----------
   두 사람 풀이(궁합·동행), 자녀, 자미두수, 토정비결에는 넣지 않는다. 글은 src/report/honest.js 가 계산값으로 만든다. */
const HONEST_TOPIC = { love: 'love', reunion: 'love', money: 'money', career: 'work', study: 'work', y2027: 'year' };
function addHonest(t, chapters, r, now) {
  if (needsPartnerProduct(t.id) || chapters.length < 2) return;
  let f = null; try { f = featuresOf(r.a, { now }); } catch { return; }
  if (!f) return;
  const area = AREA_OF[t.base], topic = HONEST_TOPIC[t.id] || (area === 'love' ? 'love' : area === 'money' ? 'money' : area === 'work' ? 'work' : /2027/.test(t.cat || '') ? 'year' : 'life');
  const ch = honestChapter(f, { topic, now });
  if (ch.sections.length) chapters.splice(1, 0, { src: ch.src, title: ch.title, sections: ch.sections });
}

function buildPersonaReport(t, r, now) {
  if (t.base === 'ziwei') return buildZiweiReport(t, r, now);
  if (t.base === 'child') return buildKidReport(t, r, now);
  const toks = t.chapters.map(x => CHAPTER_REMAP[t.id]?.[x] || x), has = p => toks.some(x => x.startsWith(p));
  if (t.soon || toks.some(x => /^(kid|tj)\./.test(x))) return { error: 'not_ready' };
  const run = (kind, partner) => makeReport(kind, r.a, library(), { partner, now });
  const L = has('ch') ? run('lifetime') : null, Y = has('y27') ? run('y2027') : null, G = has('gh.') ? run('gunghap', r.b) : null, D = has('dp.') ? run('deep', r.b) : null;   // D: 주제별 심화 장(deep-*.json)
  const bad = [L, Y, G, D].find(x => x?.error);
  if (bad) return { error: bad.error };
  const titleOf = {};
  for (const e of t.persona.toc || []) { const k = String(e.map).split('+')[0]; if (!(k in titleOf)) titleOf[k] = e.title; }
  const sec = s => ({ b: s.basis, t: s.text, v: s.voice, q: isQuip(s.key) ? 1 : 0, fb: s.fallback ? 1 : 0, k: s.key });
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
  addSinsal(t, chapters, r, now);
  croTitles(t, chapters);
  addHonest(t, chapters, r, now);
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

/* ---------- 자녀 상품(도담보살·해솔선생·온새미보살): 아이 사주로 만들고 부모가 읽는다 (docs/revamp/PERSONAS.md 4절·7절) ----------
   ch1·ch3·ch4·ch5 는 평생 풀이의 장을 쓰되, 어른 전제가 든 블록은 자녀용 대체 블록(kid.<원본 키>)이 있으면 그것으로 바꾼다(엔진에 넘기는 글 창고만 바꿔 끼움).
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
    'kid.letter': () => [blk(`kid.letter.${k.dayStem}`, '', { v: k.dayStem, k: 'letter' })],   // 아이 기질 말투로 쓴 편지(인용 상자로 보여 준다)
    'kid.tip': () => [blk(`kid.tip.${k.yongElement}`, `아이를 돕는 기운 ${k.yongElement}`)],
  };
  const titleOf = {};
  for (const e of t.persona.toc || []) { const key = String(e.map).split('+')[0]; if (!(key in titleOf)) titleOf[key] = e.title; }
  const sec = s => ({ b: s.basis, t: s.text, v: s.voice, q: isQuip(s.key) ? 1 : 0, fb: s.fallback ? 1 : 0, k: s.key }), chapters = [];
  for (const tok of t.chapters) {
    const ch = /^ch\d+$/.test(tok) ? L.chapters.find(c => c.no === +tok.slice(2)) : /^dp\./.test(tok) ? D?.chapters.find(c => c.id === tok) : null;
    const sections = (ch ? ch.sections.map(sec) : make[tok] ? make[tok]() : []).filter(Boolean);
    if (sections.length) chapters.push({ src: tok, title: titleOf[tok] || ch?.title || tok, sections });
  }
  if (chapters.length < 3) return { error: 'not_ready' };
  addSinsal(t, chapters, r, now);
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
  const sec = s => ({ b: s.basis, t: s.text, v: s.voice, q: isQuip(s.key) ? 1 : 0, fb: s.fallback ? 1 : 0, k: s.key });
  const chapters = [], push = (src, title, sections) => { if (sections.length) chapters.push({ src, title, sections: sections.map(sec) }); };
  for (const [kind, ...args] of t.compose) {
    if (kind === 'L') for (const n of args) { const ch = L.chapters.find(c => c.no === n); if (ch) push('ch' + n, ch.title, ch.sections); }
    else if (kind === 'Y') for (const ch of Y.chapters) push('y' + ch.no, ch.title, ch.sections);
    else if (kind === 'G') for (const ch of G.chapters) { if (!args.length || args.includes(ch.no)) push('g' + ch.no, ch.title, ch.sections); }
    else if (kind === 'D') for (const id of args) { const ch = D.chapters.find(c => c.id === 'dp.' + id); if (ch) push('dp.' + id, ch.title, ch.sections); }   // 주제별 심화 장
    else if (kind === 'A') push('y27', AREA_TITLE[args[0]], Y.chapters.flatMap(c => c.sections).filter(s => s.key.startsWith(`y27.area.${args[0]}.`)));
  }
  addSinsal(t, chapters, r, now);
  // 평생 풀이: 태어난 시간이 있으면 맨 끝에 '자미두수로 한 번 더 보기'(명반 그림 + 별 기질 한 줄 + 명궁 풀이)를 덧붙인다. 시간이 없으면 넣지 않는다. 상세 화면의 목차에는 세지 않는다(opt)
  const zwx = t.id === 'lifetime' && r.a?.time ? ziweiParts(r.a, now) : null;
  if (zwx && zwx.S[2]?.length) chapters.push({ src: 'zw.x', title: '자미두수로 한 번 더 보기', opt: 1, sections: [...zwx.S[1], ...zwx.S[2]] });
  croTitles(t, chapters);
  addHonest(t, chapters, r, now);
  chapters.forEach((ch, i) => { ch.no = i + 1; ch.chars = ch.sections.reduce((n, s) => n + s.t.length, 0); });
  const m = (L || Y || G || D).meta, fa = featuresOf(r.a, { now }), fb = r.b ? featuresOf(r.b, { now }) : null;
  // 선생님 말투: 여는 말, 장 사이 한마디(2장부터 장 앞에 한 줄), 닫는 말. 만든 순간 정해 저장해 두므로 다시 열어도 같다
  const tl = teacherLines(t), vars = { name: m.name, charName: m.character, ilju: m.ilju, teacher: teacherName(t), product: t.product }, used = new Set();
  const pick = (pool, seed) => { const free = pool.filter(x => !used.has(x)); const p = free.length ? free : pool; const x = p[seed % p.length]; used.add(x); return x; };
  const between = {};
  chapters.forEach((ch, i) => { if (i) { const key = ch.src.startsWith('ch') ? ch.src : ch.src.startsWith('g') ? 'gunghap' : ch.src.startsWith('dp.') || ch.src === 'honest' ? 'any' : 'y27'; const line = pick(tl.map[key]?.length ? tl.map[key] : tl.any, i + m.ilju.charCodeAt(0)); if (line) between[ch.no] = fill(line, vars); } });
  return {
    v: 2, product: t.id, title: t.product, teacher: t.stem, lib: LIB_VERSION, at: now.toISOString(), chapters,
    voice: { open: fill(tl.open[0], vars), close: fill(tl.close[0], vars), between, written: tl.written },
    meta: { name: m.name, ilju: m.ilju, character: m.character, chars: chapters.reduce((n, c) => n + c.chars, 0), sections: chapters.reduce((n, c) => n + c.sections.length, 0),
      noHour: m.noHour, noGender: m.noGender, daeun: L?.meta.daeunTimeline || null, partner: G?.meta.partner || null, fallback: chapters.reduce((n, c) => n + c.sections.filter(s => s.fb).length, 0) },
    viz: vizOf(fa), vizB: vizOf(fb), ...(zwx && chapters.some(c => c.src === 'zw.x') ? { ziwei: zwx.board } : {}),
  };
}

/** 결제 전 무료 미리보기(시험 사용 제공): 사주팔자·오행 + 1장 전체. 2장부터는 장 제목과 분량만 (본문은 내보내지 않음) */
export function previewOf(rep) {
  if (rep.product === TOJEONG.id) return tojeongPreview(rep);
  const nFree = Math.max(1, Math.min(rep.free || 1, rep.chapters.length - 1)), frees = rep.chapters.slice(0, nFree), first = frees[0], rest = rep.chapters.slice(nFree);   // rep.free: 무료로 여는 장 수(기본 1, 자미선인 2)
  // 2장 예고: 실제 2장 첫 문단의 첫 두 문장만 내보낸다(그 뒤 본문은 내보내지 않음)
  const ps = rest[0]?.sections.find(s => !s.q && s.t) || rest[0]?.sections[0], peek = ps ? { no: nFree + 1, title: rest[0].title, lines: splitSentences(String(ps.t).split(/\n{2,}/)[0]).slice(0, 2) } : null;
  return {
    product: rep.product, title: rep.title, teacher: rep.teacher, open: rep.voice.open, peek, kid: rep.kid ? 1 : 0, srcs: rep.chapters.map(c => c.src),
    meta: { name: rep.meta.name, ilju: rep.meta.ilju, character: rep.meta.character, partner: rep.meta.partner, noHour: rep.meta.noHour, noGender: rep.meta.noGender },
    chars: rep.meta.chars, chapters: rep.chapters.length, first: { no: first.no, title: first.title, chars: frees.reduce((n, c) => n + c.chars, 0), sections: frees.flatMap(c => c.sections) }, ziwei: rep.ziwei && rep.chapters[0].src === 'zw.1' ? rep.ziwei : null,
    locked: rest.map((ch, i) => ({ no: i + nFree + 1, title: ch.title, chars: ch.chars })), lockedChars: rest.reduce((n, ch) => n + ch.chars, 0),
    pillars: rep.viz.pillars, pillarsB: rep.vizB?.pillars || null, elements: rep.viz.elements,
  };
}

// 선생님 상세페이지용: 예시 인물로 만든 풀이의 목차와 샘플 1장 (블록이 아직 없어 대체 문장만 있는 장은 샘플로 쓰지 않음)
export const SAMPLE = { a: { name: '홍길동', date: '1990-02-15', calendar: '양력', time: '07:30', gender: '남성' }, b: { name: '김영희', date: '1992-06-06', calendar: '양력', time: '', gender: '여성' } };
const sampleCache = new Map();
export function sampleOf(productId) {
  if (sampleCache.has(productId)) return sampleCache.get(productId);
  const rep = buildReport({ product: productId, a: SAMPLE.a, b: productId === 'gunghap' ? SAMPLE.b : null }, new Date('2026-11-19T03:00:00Z'));
  const out = rep.error ? null : { toc: rep.chapters.filter(ch => !ch.opt).map(ch => ({ no: ch.no, title: ch.title })), chapter: rep.chapters.find(ch => ch.sections.every(s => !s.fb)) || null, meta: rep.meta };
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
  // 내 풀이(19차): 로그인한 사람의 결제 완료 주문. 주문의 data.uid 에 회원 id 를 적어 둔다(표 구조는 그대로, 색인은 migrations/20261123_report_orders_uid.sql)
  byUser: async uid => (await d1.prepare("SELECT * FROM report_orders WHERE json_extract(data, '$.uid') = ? AND state = 'paid' ORDER BY created_at DESC LIMIT 100").bind(String(uid)).all()).results.map(toOrder),
  save: o => d1.prepare(`INSERT INTO report_orders (id, plan_id, state, price, mul_no, parent_id, test, created_at, paid_at, opened_at, purge_at, people, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET state = excluded.state, mul_no = excluded.mul_no, paid_at = excluded.paid_at, opened_at = excluded.opened_at, purge_at = excluded.purge_at, people = excluded.people, data = excluded.data`)
    .bind(o.id, o.planId, o.state, o.price, o.mulNo || null, o.parentId || null, o.test ? 1 : 0, o.createdAt, o.paidAt || null, o.openedAt || null, o.purgeAt || null,
      o.people ? JSON.stringify(o.people) : null, JSON.stringify(o.data || {})).run(),
  // 결제 완료(테스트 제외) 건수: 상품·추가 구매 구성별. "사주 풀이를 본 분 N명" 표시에 쓴다(cro.js, 30건 이상일 때만)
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
/** 그 상품 풀이의 실제 장 제목들(예시 인물로 한 번 만들어 본 것). 상세 화면의 목차·장 수는 이것을 쓴다. 만들 수 없는 상품(토정비결·준비 중)은 null */
/** 상세 화면 목차용: 장 제목과 예시 인물 기준 분량(자). 만들 수 없는 상품은 null */
export function tocInfo(productId) {
  if (!tocInfoCache.has(productId)) {
    let out = null;
    try { const rep = buildReport({ product: productId, a: SAMPLE.a, b: SAMPLE.b }, new Date('2026-11-01T03:00:00Z')); if (!rep.error && !rep.tj) out = rep.chapters.filter(c => !c.opt).map(c => ({ title: c.title, chars: c.chars, src: c.src })); } catch {}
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
    try { const rep = buildReport({ product: productId, a: SAMPLE.a, b: SAMPLE.b }, new Date('2026-11-01T03:00:00Z')); if (!rep.error && !rep.tj) out = rep.chapters.filter(c => !c.opt).map(c => c.title); } catch {}
    tocCache.set(productId, out);
  }
  return tocCache.get(productId);
}
