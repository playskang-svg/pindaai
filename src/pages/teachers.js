// AI 사주 선생님 목록 (docs/revamp/TEACHERS.md). 천간 10 기질의 그림·말투를 선생님으로 쓴다.
// 선생님은 모두 "AI 사주 선생님"이다. 경력·적중 건수·이용자 수 같은 문구는 쓰지 않는다.
import { stems } from '../ilju/data.js';
import PGEN from './personas.gen.js';
import { deepNovol } from './vol.js';
import { esc, paletteStyle, stemSrc, IMG_V } from './layout.js';

// compose: 사주 풀이 장 구성. L=평생 풀이의 장 번호, Y=2027 풀이 전체, A=2027 분야별 장에서 한 분야만, G=궁합 풀이(장 번호를 주면 그 장만), D=주제별 심화 장(content/blocks/deep-*.json, src/report/deep.js 의 장 id)
export const TEACHERS = [
  { id: 'love', stem: '을', cat: '연애', topic: '연애·인연', product: '연애운 풀이', price: 39800,
    line: '솔로 탈출부터 썸, 지금 연애의 흐름까지. 내 사주가 사랑을 맺는 방식을 살펴봐요.',
    forWhom: ['좋은 사람을 만나고 싶은데 인연이 잘 닿지 않는다고 느낄 때', '썸이 늘 비슷한 지점에서 멈추는 이유가 궁금할 때', '지금 만나는 사람과의 흐름을 차분히 살펴보고 싶을 때'],
    compose: [['L', 1, 3, 6], ['D', 'love1', 'love2'], ['L', 5, 12], ['A', 'love'], ['D', 'love3', 'love4'], ['L', 15]], up: ['gunghap', 'reunion'] },
  { id: 'reunion', stem: '정', cat: '재회', topic: '재회·그 사람 속마음', product: '재회·속마음 풀이', price: 39800,
    line: '다시 연락할지, 마음을 정리할지. 내 사주가 관계를 맺고 놓는 방식을 조용히 비춰 봐요.',
    forWhom: ['헤어진 사람이 자꾸 생각나 마음이 정리되지 않을 때', '그 사람과 왜 엇갈렸는지 내 쪽의 이유를 알고 싶을 때', '다시 연락해도 될지, 2027년 관계의 흐름을 참고하고 싶을 때'],
    caution: '상대의 마음을 단정하지 않아요. 내 사주를 근거로 관계의 흐름을 살펴, 스스로 정하는 데 참고가 되게 풀어 드려요.',
    compose: [['L', 1, 6], ['D', 'rn1', 'rn2'], ['L', 9, 5, 12], ['A', 'love'], ['D', 'rn3', 'rn4']], up: ['love', 'gunghap'] },
  { id: 'gunghap', stem: '신', cat: '궁합', topic: '궁합 (두 사람)', product: '궁합 풀이', price: 39800, partner: true,
    line: '두 사람의 사주를 나란히 놓고 합과 충, 말이 통하는 방식을 예리하게 짚어 드려요.',
    forWhom: ['연인·배우자와 왜 같은 문제로 부딪히는지 알고 싶을 때', '결혼을 앞두고 서로의 다른 점을 미리 살펴보고 싶을 때', '썸 타는 상대와 잘 맞는 부분, 맞춰 가야 할 부분이 궁금할 때'],
    caution: '좋고 나쁨을 가르는 점수가 아니에요. 서로를 이해하는 실마리로 봐 주세요.',
    compose: [['G', 1, 2, 3, 4], ['D', 'gh1'], ['G', 5, 6, 7], ['D', 'gh2'], ['G', 8, 9, 10, 11], ['D', 'gh4', 'gh3'], ['G', 12]], up: ['love', 'y2027'] },
  { id: 'money', stem: '기', cat: '재물', topic: '재물·살림·돈 그릇', product: '재물운 풀이', price: 39800,
    line: '돈을 버는 방식과 지키는 방식, 내 재물 그릇을 살림하듯 꼼꼼히 살펴봐요.',
    forWhom: ['버는 만큼 모이지 않는 이유가 궁금할 때', '나에게 맞는 돈 관리 방식을 알고 싶을 때', '2027년 돈의 흐름을 미리 참고하고 싶을 때'],
    caution: '투자 수익이나 큰돈이 들어올 때를 점치지 않아요. 돈을 다루는 내 방식을 살펴봅니다.',
    compose: [['L', 1, 3, 4, 7], ['D', 'mn1', 'mn2'], ['L', 11, 12], ['A', 'money'], ['D', 'mn3'], ['L', 14]], up: ['career', 'y2027'] },
  { id: 'career', stem: '경', cat: '직업', topic: '직업·이직·결단', product: '직업·이직 풀이', price: 39800,
    line: '이직할지 버틸지. 내 사주가 일하는 방식과 지금 대운의 흐름을 단칼에 정리해 드려요.',
    forWhom: ['이직·퇴사를 고민하지만 결정을 못 내리고 있을 때', '나에게 맞는 일의 방식과 자리를 알고 싶을 때', '지금 대운과 2027년 일의 흐름을 참고하고 싶을 때'],
    compose: [['L', 1, 4, 5, 8], ['D', 'cr1', 'cr2'], ['L', 11, 12], ['A', 'work'], ['D', 'cr3'], ['L', 14]], up: ['money', 'study'] },
  { id: 'lifetime', stem: '무', cat: '평생', topic: '평생 사주·대운', product: '평생 사주 풀이', price: 39800,
    line: '타고난 기운부터 대운의 큰 흐름까지, 평생 사주를 열다섯 장으로 느긋하게 풀어 드려요.',
    forWhom: ['내 사주 전체를 한 번 제대로 정리해 보고 싶을 때', '10년 단위 대운의 흐름이 궁금할 때', '성격·연애·재물·직업을 한 번에 보고 싶을 때'],
    compose: [['L', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]], up: ['y2027', 'money'] },
  { id: 'y2027', stem: '임', cat: '2027', topic: '2027 정미년 신년운세', product: '2027 신년 풀이', price: 29800,
    line: '2027 정미년 한 해의 물길을 월별 흐름과 실제 길일 날짜로 안내해 드려요.',
    forWhom: ['새해 계획을 세우기 전에 한 해의 흐름을 보고 싶을 때', '중요한 일정을 잡을 날을 고르고 싶을 때', '어느 달에 힘을 쓰고 어느 달에 쉬어 갈지 알고 싶을 때'],
    compose: [['Y']], up: ['lifetime', 'money'] },
  { id: 'mind', stem: '계', cat: '관계', topic: '마음·가족·인간관계', product: '관계·마음 풀이', price: 29800,
    line: '마음이 지칠 때, 가족과 사람 사이의 내 자리와 생활 리듬을 차분히 살펴봐요.',
    forWhom: ['가족이나 가까운 사람과의 관계가 버겁게 느껴질 때', '사람들 사이에서 유독 쉽게 지치는 이유가 궁금할 때', '나를 돌보는 생활 리듬을 찾고 싶을 때'],
    caution: '의료·심리 상담을 대신하지 않아요. 생활 리듬은 일반적인 생활 습관 안내예요.',
    compose: [['L', 1, 3, 9], ['D', 'mi1', 'mi2'], ['L', 10, 5], ['D', 'mi3'], ['L', 14]], up: ['love', 'lifetime'] },
  { id: 'study', stem: '갑', cat: '진로', topic: '공부·진로 리듬', product: '진로 풀이', price: 29800,
    line: '공부와 진로, 나에게 맞는 리듬과 일하는 방식을 곧게 짚어 드려요.',
    forWhom: ['어떤 방식으로 공부해야 오래 가는지 알고 싶을 때', '진로를 정하기 전에 내 적성의 큰 줄기를 보고 싶을 때', '준비 기간의 리듬을 어떻게 잡을지 고민될 때'],
    caution: '합격 여부를 점치지 않아요. 나에게 맞는 공부·일의 방식을 살펴봅니다.',
    compose: [['L', 1, 5, 8], ['D', 'sd1', 'sd2'], ['L', 4, 11], ['D', 'sd3'], ['L', 14]], up: ['career', 'y2027'] },
];
// 무료 미끼: 일광도령 (로그인 후 오늘의 운세 + 내 타고난 기질)
export const TODAY = { id: 'today', stem: '병', cat: '무료', topic: '오늘의 운세·내 타고난 기질', product: '오늘의 운세', price: 0, free: true,
  line: '오늘의 운세와 내 타고난 기질을 무료로 환하게 알려 드려요.', up: ['lifetime', 'love', 'money'] };
// 토정대사: 토정비결 전담 선생님. 천간 선생님과 달리 일간 기질이 아니라서 그림·색·말투를 self 에 따로 둔다 (docs/revamp/TOJEONG.md)
export const TOJEONG = { id: 'tojeong', cat: '토정비결', topic: '2027 토정비결·열두 달 운세', product: '2027 토정비결', price: 19800, up: ['y2027', 'lifetime'],
  line: '태어난 해·달·날로 괘를 뽑아 2027년 한 해의 흐름을 열두 달로 풀어 드립니다.',
  self: { id: 'tojeong', stem: '토정', title: '토정대사', img: '/img/teacher/tojeong.webp', hero: '/img/teacher/tojeong-hero.webp', thumb: '/img/thumb/teacher/tojeong.webp', palette: { main: '#8A6A3B', sub: '#F6EEDD', accent: '#B5462F' },
    voice: { ending: '~합니다 / ~하십시오 / ~이지요(존댓말)', tone: '점잖고 담백한 노선비의 존댓말. "다만 ~이니" 하고 짚어 준 뒤 처방으로 맺는다',
      samples: ['서두르지 마세요. 물이 차면 배는 절로 뜨는 법입니다.', '다만 말이 앞서면 일이 그르치니, 이 달은 귀를 먼저 열어 두세요.'],
      do: ['괘의 모양을 먼저 일러 주고 흐름을 짚는다', '달(月)과 철에 빗대어 말한다', '할 수 있는 처방 한두 가지로 맺는다'], dont: ['길흉을 단정하거나 겁을 주지 않는다', '실존 인물 토정 이지함 본인이라고 말하지 않는다', '반말·하게체·하오체를 쓰지 않는다(옛 선비의 결은 어휘로만)'] } } };
export const PACKAGE = { id: 'allinone', name: '올인원 패키지', price: 69800, includes: ['lifetime', 'y2027', 'gunghap'], listSum: 109400 };
export const ADDON = { id: 'addon', name: '가족·연인 추가 1인', price: 19800 };
// 오늘의 운세 질문권: 3회 2,900원(2026-11-26 결정). 다 쓰면 같은 질문 줄기에 3회씩 더 산다(src/pages/today.js)
export const TQA = { id: 'tqa', name: '오늘의 운세 질문 3회', price: 2900, ask: 3 };
/* ---------- 인물 라인업 (content/personas/personas.json → personas.gen.js, docs/revamp/PERSONAS.md) ----------
   기존 선생님 11명(천간 10 + 토정대사)은 지금 상품·주소(/t/love 등)를 그대로 쓰고 문구(띠·제목·배지·궁금증·목차·묶음)만 인물 자료에서 가져온다.
   신규 13명은 인물 id 가 곧 상품 id·주소(/t/dongbaek 등)이고, 장 구성은 product.chapters(ch1 · y27.5 · gh.3 …)를 report-lib.js 가 엔진 장으로 엮는다. */
// 없앤 인물: 한양 서생(토정비결 쉬운 말판). 토정비결은 토정대사 한 명만 둔다(2026-11-20 결정). 인물 자료에 남아 있어도 목록·묶음·추천·사이트맵에서 빠진다. 옛 주소 /t/hanyang 은 /tojeong 으로 보낸다
export const REMOVED_PERSONAS = new Set(['hanyang']);
// 인물 자료의 글(배지·자주 묻는 질문·소개)도 분량 표현(○장·1장 전체)을 뺀 글로 읽는다(vol.js, 15차). 말투(voice)는 풀이 본문에 쓰이므로 그대로 둔다
const PDATA = (d => ({ ...d, personas: deepNovol(d.personas.filter(p => !REMOVED_PERSONAS.has(p.id)), { keepKeys: ['voice'] }) }))(JSON.parse(PGEN.json)), P_BY = Object.fromEntries(PDATA.personas.map(p => [p.id, p]));
export const PERSONA_CATS = PDATA.categories;
const STEM_ID = { 갑: 'gap', 을: 'eul', 병: 'byeong', 정: 'jeong', 무: 'mu', 기: 'gi', 경: 'gyeong', 신: 'sin', 임: 'im', 계: 'gye' };
for (const t of [...TEACHERS, TODAY]) t.persona = P_BY[STEM_ID[t.stem]] || null;
TOJEONG.persona = P_BY.tojeong || null;
const CAT_PAL = { 연애: ['#b9566f', '#fbe9ec', '#e58fa5'], 궁합: ['#8c4a6e', '#f6e6ef', '#c8553d'], 재회: ['#a0522d', '#fbeee0', '#d9824b'], 재물: ['#7a6a2b', '#f4efd9', '#b98a3e'], 직업: ['#3b5f8a', '#e4edf7', '#5b86b8'],
  평생: ['#5a5146', '#efe9df', '#8a7a66'], '2027 신년': ['#1f5f8f', '#e1eef7', '#3a8bc0'], 토정비결: ['#8A6A3B', '#F6EEDD', '#B5462F'], 자녀: ['#3f8f5f', '#e6f3ea', '#6fb58a'] };
// 본문이 아직 없어 팔지 않는 상품: 자녀 3종(content/blocks/kid.json 이 생길 때까지), 토정비결 쉬운 말판(한양 서생: 괘 글의 쉬운 말판이 따로 없음)
// 자녀 풀이 조립(report-lib.js 의 buildKidReport)이 들어와 판매를 연다. 글(kid.json)이 모자라면(kidReady 아님) 다시 준비 중으로 보인다
const KID_COMPOSER = true;
// 준비 중인 인물(19차): 사주 풀이 조립이 연결될 때까지 목록·사이트맵·추천·상품에서 빼고, /t/<id> 는 준비 중 화면만 보여 준다. 연결이 끝나면 여기서 id 를 지운다
const NOT_READY = new Set();   // (2026-11-23) jami(자미두수 명반 풀이)는 장 조립을 연결해 판매를 열었다
const cleanDesc = d => String(d).replace(/\s*\([^)]*\)/g, '').replace(/\s*\+.*$/, '').trim();   // "궁합 풀이(12장) + …" → "궁합 풀이"
const ALL_NEW = PDATA.personas.filter(p => !p.existing).map(p => { const c = CAT_PAL[p.category] || CAT_PAL.평생; return { id: p.id, persona: p, isNew: true, cat: p.category, topic: cleanDesc(p.product.desc), product: cleanDesc(p.product.desc), price: p.price, line: p.concept,
  base: p.product.base, chapters: p.product.chapters, soon: p.product.base === 'child' ? !(PDATA.kidReady && KID_COMPOSER) : NOT_READY.has(p.id), up: [],
  self: { id: p.id, stem: p.id, title: p.name, img: `/img/p/${p.id}.webp`, thumb: `/img/p/${p.id}.webp`, palette: { main: c[0], sub: c[1], accent: c[2] }, voice: { ending: '', tone: p.voice?.rule || '', samples: p.voice?.samples || [], do: [], dont: [] } } }; });
export const NEW_TEACHERS = ALL_NEW.filter(t => !NOT_READY.has(t.id)), SOON_TEACHERS = ALL_NEW.filter(t => NOT_READY.has(t.id));   // SOON_TEACHERS: 주소로 찾을 수만 있다(findTeacher)
/** 인물의 말투 블록(신규 인물: voice-blocks.json). { story, open[], between[], close[] } */
export const personaVoice = id => PDATA.voice[id] || null;
export const stemOf = t => t.self || stems.find(s => s.stem === t.stem);
// 선생님 표시 이름은 인물 자료(content/personas/personas.json 의 name, 이름표는 docs/revamp/NAMES.md)에서 온다.
// 천간 호칭(stems.json 의 title: "꽃 아씨" 등)은 도감 타고난 기질 이름(「…의 꽃 아씨」)에만 쓰고, 선생님 이름으로는 쓰지 않는다
export const teacherName = t => t?.persona?.name || stemOf(t).title;
export const SELLERS = [...TEACHERS, ...NEW_TEACHERS, TOJEONG];   // 유료 단품을 가진 인물 전부(23명)
export const personaId = t => t.persona?.id || t.id;               // 인물 id (기존 선생님은 천간 id: love → eul)
const T_BY_PID = Object.fromEntries([...SELLERS, TODAY].map(t => [personaId(t), t]));
export const teacherByPersona = id => T_BY_PID[id] || null;
for (const t of NEW_TEACHERS) t.up = [...new Set((t.persona.packages || []).flatMap(k => k.members).filter(m => m !== t.id).map(m => T_BY_PID[m]?.id).filter(Boolean))].slice(0, 2);
/** 카테고리별 인물 목록(무료 일광도령 포함): [[카테고리, [인물…]], …] */
export const byCategory = () => PERSONA_CATS.map(c => [c, PDATA.personas.filter(p => p.category === c).map(p => T_BY_PID[p.id]).filter(Boolean)]);
/** 상대(두 번째 사람)의 생년월일이 필요한 상품: 궁합 계열 */
export const needsPartnerProduct = id => id === 'gunghap' || NEW_TEACHERS.some(t => t.id === id && t.chapters.some(c => c.startsWith('gh.')));

/* ---------- 묶음 상품: 인물 자료의 packages. 값은 단품 합계에서 실제로 깎은 금액이고 화면에는 합계(listSum)를 근거로 보여 준다. 가짜 정가는 없다 ----------
   구성원이 모두 판매 중이고, 적힌 합계가 실제 단품 합과 같을 때만 상품으로 만든다. 구성이 올인원(평생 + 2027 + 궁합)과 같으면 올인원을 그대로 쓴다. */
export const shortProduct = id => { const t = SELLERS.find(x => x.id === id); return t === TOJEONG ? '토정비결' : t.product.replace(/\s*풀이.*$/, ''); };
const setKey = x => [...x].sort().join('-');
function packPlan(k) {
  const ts = (k.members || []).map(m => T_BY_PID[m]);
  if (ts.length < 2 || ts.some(t => !t || t.soon || t.free)) return null;
  const includes = ts.map(t => t.id), listSum = ts.reduce((n, t) => n + t.price, 0);
  if (setKey(includes) === setKey(PACKAGE.includes)) return { id: PACKAGE.id, name: PACKAGE.name, price: PACKAGE.price, includes: PACKAGE.includes, listSum: PACKAGE.listSum };
  if (listSum !== k.listSum || !(k.price < listSum)) return null;
  return { id: 'pk-' + setKey(includes), name: `${ts.map(teacherName).join(' + ')} 묶음`, price: k.price, includes, listSum };
}
/** 그 인물의 결제 화면에 보여 줄 묶음(보통 2개) */
export const packsOf = t => (t.persona?.packages || []).map(packPlan).filter(Boolean);
export const PACKS = (() => { const m = new Map(); for (const t of SELLERS) for (const p of packsOf(t)) if (p.id !== PACKAGE.id && !m.has(p.id)) m.set(p.id, p); return [...m.values()]; })();
/** 묶음 상품에 든 풀이 목록 (묶음이 아니면 null) */
export const planIncludes = id => (id === PACKAGE.id ? PACKAGE.includes : PACKS.find(p => p.id === id)?.includes || null);
// worker.js 의 PLANS 에 그대로 들어가는 판매 상품 (kind:'report')
export const REPORT_PLANS = [
  ...TEACHERS.map(t => ({ id: t.id, kind: 'report', name: t.product, price: t.price, teacher: t.stem })),
  { id: PACKAGE.id, kind: 'report', name: PACKAGE.name, price: PACKAGE.price, includes: PACKAGE.includes, listSum: PACKAGE.listSum },
  { id: ADDON.id, kind: 'report', name: ADDON.name, price: ADDON.price },
  { id: TQA.id, kind: 'report', name: TQA.name, price: TQA.price },
  { id: TOJEONG.id, kind: 'report', name: TOJEONG.product, price: TOJEONG.price },
  ...NEW_TEACHERS.map(t => ({ id: t.id, kind: 'report', name: `${teacherName(t)}의 ${t.product}`, price: t.price, soon: t.soon || undefined })),
  ...PACKS.map(p => ({ id: p.id, kind: 'report', name: p.name, price: p.price, includes: p.includes, listSum: p.listSum })),
];
export const planPrice = id => REPORT_PLANS.find(p => p.id === id)?.price || 0;
export const CATEGORIES = [...TEACHERS, TOJEONG].map(t => [t.cat, t.id]);

const ALL = [...TEACHERS, TODAY, TOJEONG, ...NEW_TEACHERS, ...SOON_TEACHERS];
export const teacherImg = t => (t.self ? `${t.self.img}?v=${IMG_V}` : `/img/stem/${stemOf(t).id}.webp?v=${IMG_V}`);
// 실사 인물 사진·포스터 배경: Worker 가 /img/p/<인물 id>.webp 에서 사진(teacher-photo·persona-photo)을 찾아 주고, 없으면 기존 그림이나 자리표시로 대신한다(routes.js)
export const teacherPhoto = t => `/img/p/${personaId(t)}.webp?v=${IMG_V}`;
export const teacherPhotoS = t => `/img/p-640/${personaId(t)}.webp?v=${IMG_V}`;   // 목록 카드·말풍선 얼굴용 640 사진(없으면 큰 사진)
export const teacherBg = t => `/img/p-bg/${personaId(t)}.webp?v=${IMG_V}`;
export const teacherVideo = t => `/video/teacher/${personaId(t)}.mp4`;   // 지금은 사이트에서 쓰지 않는다(영상은 SNS 용, report-routes.js 의 SITE_VIDEO)
export const teacherThumb = t => (t.self ? `${t.self.thumb}?v=${IMG_V}` : stemSrc(stemOf(t)));
// 주소의 id, 천간 로마자(eul), 천간 글자(을), 호칭(연화보살) 어느 것으로도 찾음
const OLD_MT = /^(지리산|한라산|오대산|속리산|마니산|덕유산|무등산|소백산|모악산|태백산|계룡산|월악산|북한산|가야산|일월산|칠갑산|삼각산|내장산|팔공산|청량산|주왕산|백두산)(?=[가-힣]{3})/;   // 2026-11-21~22 에 이름 앞에 붙이던 산 이름(docs/revamp/NAMES.md)
export function findTeacher(key) {
  let k = String(key || '').trim();
  try { k = decodeURIComponent(k); } catch {}
  const flat = x => String(x || '').replace(/\s/g, '').replace(OLD_MT, '');   // 산 이름을 붙이던 때의 주소(/t/<산이름><이름>)도 같은 선생님으로   // 새 이름(연화보살)·옛 호칭(꽃 아씨) 어느 쪽 주소로 와도 찾는다
  return ALL.find(t => t.id === k.toLowerCase()) || ALL.find(t => { const s = stemOf(t); return s.id === k.toLowerCase() || s.stem === k || flat(s.title) === flat(k) || (t.persona && (t.persona.id === k.toLowerCase() || flat(t.persona.name) === flat(k))); }) || null;
}
export const won = n => Number(n).toLocaleString('ko-KR') + '원';

/** 선생님 카드 (홈·목록·업셀·도감 연결에 공통) */
/** 카드 아래 한 줄: 금액 대신 무료로 볼 수 있는 것(금액은 결제 판에서만, 19차) */
export const freeTag = t => (t.free ? '무료' : t.soon ? '준비 중' : t.id === 'tojeong' ? '내 괘 무료로 보기' : '첫 풀이 무료');
export const teacherCard = (t, line = '') => `<a class="tc" href="/t/${t.id}" style="${paletteStyle(stemOf(t).palette)}"><img src="${teacherPhotoS(t)}" alt="${esc(teacherName(t))}" width="192" height="192" loading="lazy" decoding="async">
<span class="tx"><em>${esc(t.cat)}</em><b>${esc(teacherName(t))}</b><small>${esc(line || t.topic)}</small><i>${freeTag(t)}</i></span></a>`;
/** "관련 선생님" 묶음 (기질 카드·도감·궁합 초대 결과 아래) */
export const teacherLinks = (ids, title = '더 깊이 보고 싶다면, AI 사주 선생님') => `<div class="tlinks"><h3>${esc(title)}</h3><div class="tgrid">${ids.map(findTeacher).filter(Boolean).map(t => teacherCard(t)).join('')}</div>
<p class="note">선생님은 AI 사주 선생님이에요. 무료 미리보기로 사주팔자와 오행을 먼저 볼 수 있어요.</p></div>`;
