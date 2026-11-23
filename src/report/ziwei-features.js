// 자미두수 명반 → 사주 풀이 블록 키 (순수 함수). 명반 계산은 src/engine/ziwei.js 가 하고 여기서는 읽기만 한다.
// 키 목록과 개수는 ziweiKeyCatalog() 로 뽑는다(docs/revamp/ZIWEI.md 6장에 같은 표).
//
// 키 규칙
//   zw.ming.<조합>            명궁 주성 조합. 단성 14 + 쌍성 24 = 38  (예: zw.ming.무곡천부)
//   zw.star.<궁>.<대표 주성>   주요 6궁(명궁·부처·재백·관록·천이·복덕) × 14주성 = 84  (예: zw.star.재백.염정)
//                             쌍성이면 자미계 별(자미·천기·태양·무곡·천동·염정)이 대표. 공궁이면 대궁의 주성을 빌려 대표를 정한다
//   zw.borrow                 주요 6궁 가운데 공궁이 있을 때 붙이는 차성(借星) 안내 1
//   zw.hua.ming.<록|권|과|기|none>  명궁에 든 생년 사화 5
//   zw.y27.ming.<궁>          2027 유년 명궁(未궁)이 본명 어느 궁인지 12
//   zw.y27.hua.<록|권|과|기>.<궁>  2027(丁) 유년 사화가 드는 본명 궁 4 × 12 = 48
//   zw.daehan.<궁> / zw.daehan.before / zw.daehan.nogender   현재 대한 궁 12 + 2
import { buildZiwei, daehanAt, yearlyOf, MAIN_STARS, PALACE_NAMES, HUA_TYPES } from '../engine/ziwei.js';
import { parseBirth } from './chart.js';

/** 사주 풀이에서 풀이하는 주요 6궁 */
export const ZW_KEY_PALACES = ['명궁', '부처', '재백', '관록', '천이', '복덕'];
/** 한 궁에 함께 앉을 수 있는 주성 쌍 24가지(자미계 + 천부계) */
export const ZW_PAIRS = ['자미천부', '자미탐랑', '자미천상', '자미칠살', '자미파군', '천기태음', '천기거문', '천기천량', '태양태음', '태양거문', '태양천량',
  '무곡천부', '무곡탐랑', '무곡천상', '무곡칠살', '무곡파군', '천동태음', '천동거문', '천동천량', '염정천부', '염정탐랑', '염정천상', '염정칠살', '염정파군'];
/** 주성 조합 38가지(단성 14 + 쌍성 24) */
export const ZW_COMBOS = [...MAIN_STARS, ...ZW_PAIRS];

const order = name => MAIN_STARS.indexOf(name);
/** 주성 이름 목록 → { combo, lead }. 14주성 순서(자미계 먼저)로 정렬해 붙인다 */
export function comboOf(names) {
  const s = names.filter(n => order(n) >= 0).sort((a, b) => order(a) - order(b));
  return s.length ? { combo: s.join(''), lead: s[0] } : { combo: null, lead: null };
}

function palaceFeature(chart, name) {
  const p = chart.palaces.find(x => x.name === name);
  const stars = p.empty ? p.borrowed : p.major;
  const { combo, lead } = comboOf(stars.map(s => s.ko));
  return {
    palace: name, label: p.label, branch: p.branch, ganzhi: p.ganzhi, ko: p.ko, empty: p.empty, borrowed: p.empty,
    stars: stars.map(s => ({ ko: s.ko, hanja: s.hanja, bright: s.bright || null, hua: s.hua || null })),
    minor: p.minor.map(s => s.ko), hua: p.hua, lead, combo, key: lead ? `zw.star.${name}.${lead}` : null,
    basis: `${p.label} ${p.ganzhi}(${p.ko}) · ${p.empty ? '주성 없음(공궁) → 대궁의 ' : '주성 '}${stars.map(s => s.ko + (s.bright ? `(${s.bright})` : '') + (s.hua ? ` 화${s.hua}` : '')).join('·') || '없음'}`,
  };
}

/**
 * 명반 → 사주 풀이 특징과 블록 키.
 * @param {object} chart  buildZiwei / ziweiFromClock 결과
 * @param {{now?:Date, targetYear?:number}} o  now 를 주면 그 시점의 대한, 없으면 chart.current(명반을 만들 때의 시점)
 */
export function ziweiFeatures(chart, o = {}) {
  if (!chart?.ok) return { available: false, reason: chart?.reason || 'invalid', keys: null, all: [] };
  const targetYear = o.targetYear ?? 2027, tag = 'y' + String(targetYear).slice(-2);
  const palaces = Object.fromEntries(ZW_KEY_PALACES.map(n => [n, palaceFeature(chart, n)]));
  const ming = palaces.명궁, mingPalace = chart.palaces.find(p => p.isMing);
  const mingHua = HUA_TYPES.filter(t => mingPalace.hua.some(h => h.type === t));
  const yearly = chart.yearly?.year === targetYear ? chart.yearly : yearlyOf(chart, targetYear);
  const cur = o.now ? daehanAt(chart, o.now) : chart.current !== undefined ? chart.current : daehanAt(chart, new Date());
  const borrow = ZW_KEY_PALACES.filter(n => palaces[n].borrowed);
  const keys = {
    ming: `zw.ming.${ming.combo}`,
    stars: ZW_KEY_PALACES.map(n => palaces[n].key),
    borrow: borrow.length ? 'zw.borrow' : null,
    mingHua: mingHua.length ? mingHua.map(t => `zw.hua.ming.${t}`) : ['zw.hua.ming.none'],
    yearMing: `zw.${tag}.ming.${yearly.ming.palace}`,
    yearHua: HUA_TYPES.map(t => `zw.${tag}.hua.${t}.${yearly.hua[t].palace}`),
    daehan: cur === null ? 'zw.daehan.nogender' : cur.palace ? `zw.daehan.${cur.palace}` : cur.before ? 'zw.daehan.before' : null,
  };
  const shen = chart.palaces.find(p => p.isShen);
  return {
    available: true,
    ming: { ...ming, mingHua },
    shen: { palace: chart.shen.palace, branch: chart.shen.branch, sameAsMing: shen.isMing },
    fiveElements: chart.fiveElements, mingZhu: chart.mingZhu.ko, shenZhu: chart.shenZhu.ko,
    palaces, natalHua: chart.hua,
    yearly: { year: yearly.year, ganzhi: yearly.ganzhi, ko: yearly.ko, ming: yearly.ming.palace, hua: Object.fromEntries(HUA_TYPES.map(t => [t, yearly.hua[t]])), startSolar: yearly.startSolar },
    daehan: cur && cur.palace ? { palace: cur.palace, from: cur.from, to: cur.to, ganzhi: cur.ganzhi, age: cur.age, startYear: cur.startYear, endYear: cur.endYear } : cur ? { palace: null, before: !!cur.before, age: cur.age } : null,
    keys,
    all: [keys.ming, ...keys.stars, keys.borrow, ...keys.mingHua, keys.yearMing, ...keys.yearHua, keys.daehan].filter(Boolean),
    basis: {
      ming: `${ming.basis} · ${chart.fiveElements.ko}${shen.isMing ? ' · 명궁과 신궁이 같은 궁' : ` · 신궁 ${shen.label}`}`,
      borrow: borrow.length ? `${borrow.map(n => palaces[n].label).join('·')}은 주성이 없어 맞은편 궁의 주성을 빌려 읽음` : null,
      mingHua: mingPalace.hua.length ? `명궁의 생년 사화: ${mingPalace.hua.map(h => `${h.star} 화${h.type}`).join(', ')} (${chart.year.ganzhi}년생)` : `명궁에 든 생년 사화 없음 (${chart.year.ganzhi}년생)`,
      yearMing: `${yearly.year} ${yearly.ganzhi}(${yearly.ko})년 유년 명궁 = ${yearly.ganzhi[1]}궁 = 본명 ${yearly.ming.palace === '명궁' ? '명궁' : yearly.ming.palace + '궁'}`,
      yearHua: HUA_TYPES.map(t => `${yearly.hua[t].star} 화${t} → ${yearly.hua[t].palace === '명궁' ? '명궁' : yearly.hua[t].palace + '궁'}`).join(' · '),
      daehan: cur === null ? '성별 정보 없음 → 대한을 계산하지 않음' : cur.palace ? `세는 나이 ${cur.age}세 · 대한 ${cur.from}~${cur.to}세 ${cur.palace === '명궁' ? '명궁' : cur.palace + '궁'}(${cur.ganzhi})` : `세는 나이 ${cur.age}세 · 첫 대한(${chart.daehan.startAge}세) 전`,
    },
    vars: {
      zwMing: ming.stars.map(s => s.ko).join('·'), zwMingLead: ming.lead, zwMingBranch: mingPalace.ko[1], zwJu: chart.fiveElements.ko,
      zwShen: shen.label, zwDaehan: cur?.palace ? (cur.palace === '명궁' ? '명궁' : cur.palace + '궁') : '', zwDaehanAge: cur?.palace ? `${cur.from}~${cur.to}세` : '',
      zwYearMing: yearly.ming.palace === '명궁' ? '명궁' : yearly.ming.palace + '궁',
    },
    notes: chart.notes,
  };
}

/** 화면 입력 { date, calendar, time, gender } → 특징. 생일이 잘못됐으면 null, 시간 모름이면 available:false */
export function ziweiFeaturesOf(input, { now = new Date(), targetYear = 2027, options = {} } = {}) {
  const b = parseBirth(input);
  if (!b) return null;
  const chart = buildZiwei({ y: b.y, mo: b.mo, d: b.d, h: b.h, mi: b.mi, hasTime: b.hasTime }, { ...options, gender: b.gender, now, targetYear });
  return ziweiFeatures(chart, { targetYear });
}

/** 블록 작성자가 채워야 할 키 전체. { groups:[{ id, what, count, keys }], total } */
export function ziweiKeyCatalog(targetYear = 2027) {
  const tag = 'y' + String(targetYear).slice(-2);
  const groups = [
    { id: 'ming', what: '명궁 주성 조합 (단성 14 + 쌍성 24)', keys: ZW_COMBOS.map(c => `zw.ming.${c}`) },
    { id: 'star', what: '주요 6궁(명궁·부처·재백·관록·천이·복덕) × 대표 주성 14', keys: ZW_KEY_PALACES.flatMap(p => MAIN_STARS.map(s => `zw.star.${p}.${s}`)) },
    { id: 'borrow', what: '공궁 차성 안내', keys: ['zw.borrow'] },
    { id: 'mingHua', what: '명궁에 든 생년 사화', keys: [...HUA_TYPES.map(t => `zw.hua.ming.${t}`), 'zw.hua.ming.none'] },
    { id: 'yearMing', what: `${targetYear} 유년 명궁이 놓이는 본명 궁`, keys: PALACE_NAMES.map(p => `zw.${tag}.ming.${p}`) },
    { id: 'yearHua', what: `${targetYear} 유년 사화(록·권·과·기)가 드는 본명 궁`, keys: HUA_TYPES.flatMap(t => PALACE_NAMES.map(p => `zw.${tag}.hua.${t}.${p}`)) },
    { id: 'daehan', what: '현재 대한이 놓인 본명 궁 (+ 첫 대한 전, 성별 없음)', keys: [...PALACE_NAMES.map(p => `zw.daehan.${p}`), 'zw.daehan.before', 'zw.daehan.nogender'] },
  ].map(g => ({ ...g, count: g.keys.length }));
  return { groups, total: groups.reduce((n, g) => n + g.count, 0) };
}
