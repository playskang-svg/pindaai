// 유료 풀이용 특징 추출: 사주 계산값(네 기둥·대운·2027 달력) → 사주 풀이 블록 키
// 순수 함수만 둔다. 만세력 계산(기둥·대운·일진)은 여기서 하지 않고 chart.js 가 엔진을 호출해 넘겨준다.
// 규칙과 배점의 근거는 docs/revamp/REPORT.md 2장에 적어 두었다. 숫자를 바꾸면 그 문서도 같이 고친다.
import JOOHU from './data/joohu.json' with { type: 'json' };

export const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
export const GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해';
export const EL = ['목', '화', '토', '금', '수'], EL_H = '木火土金水';
export const GROUPS = ['비겁', '식상', '재성', '관성', '인성'];
export const SIPSIN = [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
export const SIPSIN_LIST = SIPSIN.flat();
export const POS_KO = { year: '연', month: '월', day: '일', hour: '시' };
const POS = ['year', 'month', 'day', 'hour'];
const BR_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const SEASON = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'];
const SEASON_DETAIL = ['한겨울', '늦겨울', '초봄', '봄 한가운데', '늦봄', '초여름', '한여름', '늦여름', '초가을', '가을 한가운데', '늦가을', '초겨울'];

// 지장간과 월률분야 일수(합 30). 마지막이 본기.
export const HIDDEN = {
  子: [['壬', 10], ['癸', 20]], 丑: [['癸', 9], ['辛', 3], ['己', 18]], 寅: [['戊', 7], ['丙', 7], ['甲', 16]], 卯: [['甲', 10], ['乙', 20]],
  辰: [['乙', 9], ['癸', 3], ['戊', 18]], 巳: [['戊', 7], ['庚', 7], ['丙', 16]], 午: [['丙', 10], ['己', 9], ['丁', 11]], 未: [['丁', 9], ['乙', 3], ['己', 18]],
  申: [['戊', 7], ['壬', 7], ['庚', 16]], 酉: [['庚', 10], ['辛', 20]], 戌: [['辛', 9], ['丁', 3], ['戊', 18]], 亥: [['戊', 7], ['甲', 7], ['壬', 16]],
};
// 자리 배점(합 100, 일간 제외). 시간 모름이면 시간·시지를 빼고 76점 만점을 100으로 환산한다.
export const POINTS = { stem: { year: 8, month: 12, hour: 12 }, branch: { year: 8, month: 30, day: 18, hour: 12 }, self: 12 };
// 판정 기준(%)
export const LIMITS = { over: 30, under: 10, strong: 47, weak: 34 };

const mod = (a, n) => ((a % n) + n) % n;
export const stemEl = g => GAN.indexOf(g) >> 1;
export const branchEl = z => BR_EL[ZHI.indexOf(z)];
export const isYang = g => GAN.indexOf(g) % 2 === 0;
export const mainStem = z => HIDDEN[z][HIDDEN[z].length - 1][0];
export const koGan = g => GAN_KO[GAN.indexOf(g)], koZhi = z => ZHI_KO[ZHI.indexOf(z)];
export const koGZ = gz => koGan(gz[0]) + koZhi(gz[1]);
/** 일간 기준 다른 천간의 십신 */
export function sipsinOf(day, other) {
  const rel = mod(stemEl(other) - stemEl(day), 5);   // 0 같음, 1 내가 생함, 2 내가 극함, 3 나를 극함, 4 나를 생함
  return SIPSIN[rel][isYang(day) === isYang(other) ? 0 : 1];
}
export const groupOf = s => GROUPS[SIPSIN.findIndex(p => p.includes(s))];
/** 일간 기준 십신군 → 오행 번호 */
export const groupEl = (day, group) => mod(stemEl(day) + GROUPS.indexOf(group), 5);

const UNSEONG = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
const JANGSAENG = { 甲: 11, 丙: 2, 戊: 2, 庚: 5, 壬: 8, 乙: 6, 丁: 9, 己: 9, 辛: 0, 癸: 3 };
/** 12운성 (양간 순행, 음간 역행. 화토동법) */
export const unseongOf = (g, z) => UNSEONG[mod((isYang(g) ? 1 : -1) * (ZHI.indexOf(z) - JANGSAENG[g]), 12)];

/* ---------- 합·충·형 ---------- */
const pk = (a, b) => [a, b].sort().join('');
const GAN_HAP = { 甲己: 2, 乙庚: 3, 丙辛: 4, 丁壬: 0, 戊癸: 1 };
const GAN_CHUNG = ['甲庚', '乙辛', '丙壬', '丁癸'];
const YUKHAP = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'].map(x => pk(x[0], x[1]));
const CHUNG = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'].map(x => pk(x[0], x[1]));
const HYEONG = ['寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未', '子卯'].map(x => pk(x[0], x[1]));
const JAHYEONG = '辰午酉亥';
const SAMHAP = [['申', '子', '辰', 4], ['亥', '卯', '未', 0], ['寅', '午', '戌', 1], ['巳', '酉', '丑', 3]];   // [생지, 왕지, 고지, 오행]
const BANGHAP = [['寅', '卯', '辰', 0], ['巳', '午', '未', 1], ['申', '酉', '戌', 3], ['亥', '子', '丑', 4]];
const ganHap = (a, b) => GAN_HAP[a + b] ?? GAN_HAP[b + a];
const ganChung = (a, b) => GAN_CHUNG.includes(a + b) || GAN_CHUNG.includes(b + a);

/** 두 글자쌍의 관계 목록. a, b: {pos, gan, zhi} */
function pairRelations(a, b) {
  const out = [];
  if (a.gan && b.gan) {
    const h = ganHap(a.gan, b.gan);
    if (h != null) out.push({ type: '천간합', el: EL[h], chars: a.gan + b.gan });
    if (ganChung(a.gan, b.gan)) out.push({ type: '천간충', chars: a.gan + b.gan });
  }
  if (a.zhi && b.zhi) {
    const k = pk(a.zhi, b.zhi), chars = a.zhi + b.zhi;
    if (YUKHAP.includes(k)) out.push({ type: '육합', chars });
    if (CHUNG.includes(k)) out.push({ type: '충', chars });
    if (HYEONG.includes(k)) out.push({ type: '형', chars });
    if (a.zhi === b.zhi && JAHYEONG.includes(a.zhi)) out.push({ type: '자형', chars });
    for (const [s, w, g, el] of SAMHAP) if (a.zhi !== b.zhi && [a.zhi, b.zhi].includes(w) && [s, g].some(x => [a.zhi, b.zhi].includes(x))) out.push({ type: '반합', el: EL[el], chars });
  }
  return out.map(r => ({ ...r, a: a.pos, b: b.pos }));
}
/** 원국 안의 합·충·형 (삼합·방합은 세 글자가 모두 있을 때) */
export function natalRelations(items) {
  const out = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) out.push(...pairRelations(items[i], items[j]));
  const zs = items.filter(x => x.zhi);
  for (const [table, type] of [[SAMHAP, '삼합'], [BANGHAP, '방합']]) for (const [p, c, q, el] of table) {
    const hit = [p, c, q].map(z => zs.find(x => x.zhi === z));
    if (hit.every(Boolean)) out.push({ type, el: EL[el], chars: p + c + q, members: hit.map(x => x.pos) });
  }
  return out;
}
/** 바깥 기둥(대운·세운·월운·일진)과 원국 사이의 관계 */
export function relationsWith(ext, items) {
  const out = [];
  for (const it of items) out.push(...pairRelations({ pos: ext.pos, gan: ext.gan, zhi: ext.zhi }, it));
  const zs = items.filter(x => x.zhi);
  for (const [p, c, q, el] of SAMHAP) if ([p, c, q].includes(ext.zhi)) {
    const rest = [p, c, q].filter(z => z !== ext.zhi).map(z => zs.find(x => x.zhi === z));
    if (rest.every(Boolean)) out.push({ type: '삼합', el: EL[el], chars: p + c + q, a: ext.pos, members: rest.map(x => x.pos) });
  }
  return out;
}
const relLabel = r => r.members ? `${r.a ? POS_KO[r.a] || r.a : ''}${r.a ? '·' : ''}${r.members.map(m => POS_KO[m] || m).join('·')} ${[...r.chars].map(c => ZHI.includes(c) ? koZhi(c) : koGan(c)).join('')} ${r.type}${r.el ? `(${r.el})` : ''}`
  : `${POS_KO[r.a] || r.a}·${POS_KO[r.b] || r.b} ${[...r.chars].map(c => ZHI.includes(c) ? koZhi(c) : koGan(c)).join('')} ${r.type}${r.el ? `(${r.el})` : ''}`;

/* ---------- 신살 ----------
 * 표준 규칙 하나로 고정한다(학파 차이는 docs/revamp/MYEONGRI-QA.md 2차 절).
 * - 역마·화개·도화: 연지와 일지를 기준 글자로 삼아, 그 글자가 속한 삼합의 대응 글자가 다른 기둥 지지에 있는지 본다.
 *   역마 = 삼합 첫 글자(생지)를 충하는 글자, 화개 = 삼합 고지, 도화 = 삼합 생지 다음 글자(목욕지, 子午卯酉).
 * - 천을귀인·문창귀인: 일간 기준. 해당 지지가 네 기둥(일지 포함) 어디에 있는지 본다.
 */
const SAMHAP_OF = z => SAMHAP.find(([s, w, g]) => [s, w, g].includes(z));
const SINSAL_BY_BRANCH = {
  yeokma: { name: '역마', of: ([s]) => ZHI[(ZHI.indexOf(s) + 6) % 12] },   // 申子辰→寅, 寅午戌→申, 巳酉丑→亥, 亥卯未→巳
  hwagae: { name: '화개', of: ([, , g]) => g },                            // 申子辰→辰, 寅午戌→戌, 巳酉丑→丑, 亥卯未→未
  dohwa: { name: '도화', of: ([s]) => ZHI[(ZHI.indexOf(s) + 1) % 12] },    // 申子辰→酉, 寅午戌→卯, 巳酉丑→午, 亥卯未→子
};
export const CHEONEUL = { 甲: '丑未', 戊: '丑未', 庚: '丑未', 乙: '子申', 己: '子申', 丙: '亥酉', 丁: '亥酉', 辛: '寅午', 壬: '巳卯', 癸: '巳卯' };
export const MUNCHANG = { 甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' };
export const SINSAL_KEYS = ['yeokma', 'hwagae', 'dohwa', 'cheoneul', 'munchang'];
export const SINSAL_NAME = { yeokma: '역마', hwagae: '화개', dohwa: '도화', cheoneul: '천을귀인', munchang: '문창귀인' };
/**
 * 신살. p: { year, month, day, hour|null } 한자 두 글자 간지.
 * 반환: { yeokma: { name, has, at:['day',...], branch:['寅'], by:['연지 子'] }, ... , list:[있는 것만] }
 * at 은 신살 글자가 놓인 기둥(year·month·day·hour), by 는 기준 글자.
 */
export function sinsalOf(p) {
  const pos = POS.filter(k => p[k]);
  const out = {};
  for (const [key, rule] of Object.entries(SINSAL_BY_BRANCH)) {
    const at = new Set(), br = new Set(), by = [];
    for (const base of ['year', 'day']) {
      if (!p[base]) continue;
      const target = rule.of(SAMHAP_OF(p[base][1]));
      const hit = pos.filter(k => k !== base && p[k][1] === target);
      if (hit.length) { hit.forEach(h => at.add(h)); br.add(target); by.push(`${POS_KO[base]}지 ${p[base][1]}`); }
    }
    out[key] = { key, name: rule.name, has: at.size > 0, at: pos.filter(k => at.has(k)), branch: [...br], by };
  }
  for (const [key, table] of [['cheoneul', CHEONEUL], ['munchang', MUNCHANG]]) {
    const want = table[p.day[0]], at = pos.filter(k => want.includes(p[k][1]));
    out[key] = { key, name: SINSAL_NAME[key], has: at.length > 0, at, branch: [...new Set(at.map(k => p[k][1]))], by: [`일간 ${p.day[0]}`] };
  }
  out.list = SINSAL_KEYS.filter(k => out[k].has);
  return out;
}
/** 신살 블록 키: sn.<신살>.has, 위치 요약 sn.<신살>.pos.<early|day|hour>(연·월 / 일 / 시), 하나도 없으면 sn.none */
export function sinsalKeys(s) {
  if (!s.list.length) return ['sn.none'];
  return s.list.flatMap(k => {
    const at = s[k].at, pos = [...new Set(at.map(a => (a === 'year' || a === 'month' ? 'early' : a)))];
    return [`sn.${k}.has`, ...pos.map(x => `sn.${k}.pos.${x}`)];
  });
}

/* ---------- 배점 ---------- */
function contributions(p) {
  const out = [];
  for (const pos of ['year', 'month', 'hour']) if (p[pos]) out.push({ pos, kind: '천간', stem: p[pos][0], pts: POINTS.stem[pos] });
  for (const pos of POS) if (p[pos]) {
    const hid = HIDDEN[p[pos][1]];
    hid.forEach(([g, days], i) => out.push({ pos, kind: i === hid.length - 1 ? '본기' : hid.length === 3 && i === 1 ? '중기' : '여기', stem: g, pts: POINTS.branch[pos] * days / 30 }));
  }
  return out;
}
const r1 = x => Math.round(x * 10) / 10;
const levelOf = pct => pct >= LIMITS.over ? '과다' : pct < LIMITS.under ? '부족' : '적정';

/* ---------- 격국(간이): 월지 지장간의 투출 ---------- */
function gyeokOf(day, p) {
  const mz = p.month[1], hid = HIDDEN[mz].map(x => x[0]);
  const shown = ['year', 'month', 'hour'].filter(k => p[k]).map(k => p[k][0]);
  const main = hid[hid.length - 1], order = hid.length === 3 ? [[main, '본기'], [hid[1], '중기'], [hid[0], '여기']] : [[main, '본기'], [hid[0], '여기']];
  const un = unseongOf(day, mz), mainSip = sipsinOf(day, main);
  const make = (key, name, by, stem) => ({ key, name, by, stem, monthBranch: mz, unseong: un });
  if (un === '건록') return make('건록', '건록격', '월지가 일간의 건록', main);
  if (un === '제왕' && groupOf(mainSip) === '비겁') return make('양인', isYang(day) ? '양인격' : '월겁격', isYang(day) ? '월지가 일간의 양인(제왕)' : '월지 본기가 겁재', main);
  const pick = order.find(([g]) => groupOf(sipsinOf(day, g)) !== '비겁' && shown.includes(g));
  if (pick) { const s = sipsinOf(day, pick[0]); return make(s, s + '격', `월지 ${pick[1]} ${pick[0]} 투출`, pick[0]); }
  if (groupOf(mainSip) === '비겁') return mainSip === '비견' ? make('건록', '건록격(비견)', '월지 본기가 비견, 다른 지장간 투출 없음', main)
    : make('양인', isYang(day) ? '양인격(겁재)' : '월겁격', '월지 본기가 겁재, 다른 지장간 투출 없음', main);
  return make(mainSip, mainSip + '격', `월지 본기 ${main}(투출 없음)`, main);
}

/* ---------- 용신 ---------- */
function eokbuOf(day, label, g) {
  const pick = (group, hee, reason, mode = '억부') => ({ mode, group, element: EL[groupEl(day, group)], heeGroup: hee, heeElement: EL[groupEl(day, hee)], reason });
  if (label === '신강') {
    if (g.인성.pct > g.비겁.pct) return pick('재성', '식상', '인성이 많아 강해진 사주라, 인성을 다스리는 재성을 쓰고 식상이 재성을 돕는다');
    if (g.관성.pct >= 5) return pick('관성', '재성', '비겁이 많아 강해진 사주라, 비겁을 다듬는 관성을 쓰고 재성이 관성을 돕는다');
    return pick('식상', '재성', '비겁이 많아 강한데 관성이 거의 없어, 기운을 흘려보내는 식상을 쓰고 재성이 뒤를 받친다');
  }
  if (label === '신약') {
    const top = ['식상', '재성', '관성'].sort((a, b) => g[b].pct - g[a].pct)[0];
    if (top === '재성') return pick('비겁', '인성', '재성이 많아 일간이 지친 사주라, 같은 편인 비겁으로 힘을 보태고 인성이 뒤를 받친다');
    if (top === '관성') return pick('인성', '비겁', '관성이 많아 눌린 사주라, 관성의 힘을 일간 쪽으로 돌려 주는 인성을 쓰고 비겁이 돕는다');
    return pick('인성', '비겁', '식상으로 기운이 많이 빠지는 사주라, 식상을 다스리고 일간을 살리는 인성을 쓰고 비겁이 돕는다');
  }
  const low = [...GROUPS].sort((a, b) => g[a].pct - g[b].pct)[0];
  const hee = GROUPS[mod(GROUPS.indexOf(low) - 1, 5)];   // 용신을 생하는 군
  return pick(low, hee, `강약이 한쪽으로 치우치지 않아, 가장 옅은 ${low}을 채우는 쪽으로 본다(참고용)`, '균형');
}
function joohuOf(day, p) {
  const mz = p.month[1], cell = JOOHU.table[day]?.[mz];
  if (!cell) return null;
  const shown = ['year', 'month', 'hour'].filter(k => p[k]).map(k => p[k][0]);
  const hidden = POS.filter(k => p[k]).flatMap(k => HIDDEN[p[k][1]].map(x => x[0]));
  const where = g => shown.includes(g) ? '천간' : hidden.includes(g) ? '지장간' : '없음';
  const use = [...cell.use], primary = use[0];
  return {
    use, primary, primaryElement: EL[stemEl(primary)], elements: [...new Set(use.map(g => EL[stemEl(g)]))],
    present: Object.fromEntries(use.map(g => [g, where(g)])), primaryPresent: where(primary),
    season: SEASON[ZHI.indexOf(mz)], seasonDetail: SEASON_DETAIL[ZHI.indexOf(mz)],
    gist: cell.gist, ref: `궁통보감 論${day}${EL_H[stemEl(day)]} · ${JOOHU.months[mz]}(${mz}월)`,
  };
}

/* ---------- 운의 용신 부합 ---------- */
function fitOf(el, y) {   // el: 오행 이름
  const yongEl = y.eokbu.element, heeEl = y.eokbu.heeElement, giEl = EL[mod(EL.indexOf(yongEl) + 3, 5)];
  const level = el === yongEl ? '용신' : el === heeEl ? '희신' : el === giEl ? '기신' : '중립';
  return { level, fit: level === '용신' || level === '희신', joohu: !!y.joohu && y.joohu.elements.includes(el) };
}
const FIT_SCORE = { 용신: 2, 희신: 1, 중립: 0, 기신: -2 };

/**
 * 사주 계산값 → 사주 풀이 특징.
 * @param {object} chart  chart.js 의 buildChart 결과
 *   { name, gender:'M'|'F'|null, birth:{y,mo,d,h,mi,hasTime}, pillars:{year,month,day,hour|null}(한자 2글자), daeun: 엔진 daeun() 결과|null, notes:[], boundary, lateZi }
 * @param {object} ctx    { today:{y,mo,d}, y2027: context2027() 결과 }
 */
export function extractFeatures(chart, ctx = {}) {
  const p = chart.pillars, day = p.day[0], dz = p.day[1], mz = p.month[1];
  const noHour = !p.hour;
  const items = POS.filter(k => p[k]).map(k => ({ pos: k, gan: p[k][0], zhi: p[k][1] }));
  const sip = g => sipsinOf(day, g);

  // 1) 배점 → 십신·십신군·오행 분포
  const cons = contributions(p), total = cons.reduce((s, c) => s + c.pts, 0);
  const tenRaw = Object.fromEntries(SIPSIN_LIST.map(s => [s, 0])), elRaw = [0, 0, 0, 0, 0];
  for (const c of cons) { tenRaw[sip(c.stem)] += c.pts; elRaw[stemEl(c.stem)] += c.pts; }
  const tenGods = Object.fromEntries(SIPSIN_LIST.map(s => [s, r1(tenRaw[s] / total * 100)]));
  const groups = Object.fromEntries(GROUPS.map((g, i) => { const pct = r1((tenRaw[SIPSIN[i][0]] + tenRaw[SIPSIN[i][1]]) / total * 100); return [g, { pct, level: levelOf(pct), element: EL[groupEl(day, g)] }]; }));
  elRaw[stemEl(day)] += POINTS.self;
  const elements = Object.fromEntries(EL.map((e, i) => { const pct = r1(elRaw[i] / (total + POINTS.self) * 100); return [e, { pct, level: levelOf(pct) }]; }));
  const count = Object.fromEntries(EL.map(e => [e, 0]));   // 글자 수(지장간 제외): 화면의 오행 개수와 같은 기준
  for (const it of items) { count[EL[stemEl(it.gan)]]++; count[EL[branchEl(it.zhi)]]++; }

  // 2) 신강·신약: 득령·득지·득세
  const helps = c => ['비겁', '인성'].includes(groupOf(sip(c.stem)));
  const part = f => { const xs = cons.filter(f); const max = xs.reduce((s, c) => s + c.pts, 0), got = xs.filter(helps).reduce((s, c) => s + c.pts, 0); return { score: r1(got / total * 100), max: r1(max / total * 100) }; };
  const ryeong = part(c => c.pos === 'month' && c.kind !== '천간');
  const ji = part(c => c.pos !== 'month' && c.kind !== '천간');
  const se = part(c => c.kind === '천간');
  const dayRoot = HIDDEN[dz].some(([g]) => stemEl(g) === stemEl(day));
  const score = r1(ryeong.score + ji.score + se.score);
  const label = score >= LIMITS.strong ? '신강' : score < LIMITS.weak ? '신약' : '중화';
  const strength = {
    score, label,
    deukryeong: { ok: helps({ stem: mainStem(mz) }), ...ryeong, why: `월지 ${mz} 본기 ${mainStem(mz)}(${sip(mainStem(mz))})` },
    deukji: { ok: helps({ stem: mainStem(dz) }) || dayRoot, ...ji, why: `일지 ${dz} 본기 ${mainStem(dz)}(${sip(mainStem(dz))})${dayRoot ? ', 일지에 뿌리 있음' : ', 일지에 뿌리 없음'}` },
    deukse: { ok: se.max > 0 && se.score >= se.max / 2, ...se, why: `천간 ${['year', 'month', 'hour'].filter(k => p[k]).map(k => `${p[k][0]}(${sip(p[k][0])})`).join('·')}` },
    limits: { strong: LIMITS.strong, weak: LIMITS.weak },
  };
  strength.basis = `강약 점수 ${score}/100 = 득령 ${ryeong.score}/${ryeong.max} + 득지 ${ji.score}/${ji.max} + 득세 ${se.score}/${se.max} → ${label} (기준: ${LIMITS.strong} 이상 신강, ${LIMITS.weak} 미만 신약)`;

  // 3) 용신: 억부 + 조후
  const eokbu = eokbuOf(day, label, groups), joohu = joohuOf(day, p);
  const agree = !joohu ? 'same' : joohu.primaryElement === eokbu.element ? 'same' : joohu.elements.includes(eokbu.element) || joohu.primaryElement === eokbu.heeElement ? 'partial' : 'differ';
  const yongsin = { eokbu, joohu, agree, elements: [...new Set([eokbu.element, ...(joohu && agree !== 'same' ? [joohu.primaryElement] : [])])] };

  // 4) 격국·주도 십신
  const gyeok = gyeokOf(day, p);
  const mainSipOfMonth = sip(mainStem(mz));
  const ranked = SIPSIN_LIST.map(s => ({ sipsin: s, pct: tenGods[s], group: groupOf(s) }))
    .sort((a, b) => b.pct - a.pct || (b.sipsin === mainSipOfMonth) - (a.sipsin === mainSipOfMonth) || SIPSIN_LIST.indexOf(a.sipsin) - SIPSIN_LIST.indexOf(b.sipsin));
  const dominant = ranked[0], second = ranked[1];

  // 5) 원국 합충형
  const relations = natalRelations(items).map(r => ({ ...r, label: relLabel(r) }));
  const dayRel = relations.filter(r => (r.a === 'day' || r.b === 'day' || r.members?.includes('day')) && r.type !== '천간합' && r.type !== '천간충');
  const palace = dayRel.some(r => r.type === '충') ? 'chung' : dayRel.some(r => r.type === '형' || r.type === '자형') ? 'hyeong' : dayRel.some(r => /합/.test(r.type)) ? 'hap' : 'calm';
  const between = (a, b) => relations.filter(r => !r.members && [r.a, r.b].includes(a) && [r.a, r.b].includes(b) && !/천간/.test(r.type));
  const md = between('month', 'day'), ym = between('year', 'month');
  const familyRel = md.some(r => r.type === '충') ? 'md-chung' : ym.some(r => r.type === '충') ? 'ym-chung' : md.some(r => /합/.test(r.type)) ? 'md-hap' : ym.some(r => /합/.test(r.type)) ? 'ym-hap' : 'calm';

  // 6) 나이
  const b = chart.birth, t = ctx.today || { y: 2027, mo: 1, d: 1 };
  const age = { full: t.y - b.y - (t.mo * 100 + t.d < b.mo * 100 + b.d ? 1 : 0), counting: t.y - b.y + 1 };

  // 7) 대운
  let daeun = null;
  if (chart.daeun?.list?.length) {
    const dl = chart.daeun.list.map((d, i, arr) => {
      const st = fitOf(EL[stemEl(d.ganzhi[0])], yongsin), bt = fitOf(EL[branchEl(d.ganzhi[1])], yongsin);
      return {
        index: i, ganzhi: d.ganzhi, ko: koGZ(d.ganzhi), startYear: d.startYear, endYear: d.startYear + 9, age: d.age, fullAge: d.fullAge,
        stemSipsin: sip(d.ganzhi[0]), branchSipsin: sip(mainStem(d.ganzhi[1])), stemElement: EL[stemEl(d.ganzhi[0])], branchElement: EL[branchEl(d.ganzhi[1])],
        fit: st.fit, fitLevel: st.level, branchFitLevel: bt.level, fitJoohu: st.joohu,
        relations: relationsWith({ pos: '대운', gan: d.ganzhi[0], zhi: d.ganzhi[1] }, items).map(r => ({ ...r, label: relLabel(r) })),
        current: d.startYear <= t.y && (i === arr.length - 1 || arr[i + 1].startYear > t.y),
      };
    });
    daeun = { direction: chart.daeun.forward ? '순행' : '역행', startAge: chart.daeun.daeunsu, start: chart.daeun.start, startDate: chart.daeun.startDate, list: dl, currentIndex: dl.findIndex(d => d.current) };
  }

  // 8) 2027 정미년 세운과 월운
  let seun = null, months = null;
  const y27 = ctx.y2027;
  if (y27) {
    const yg = y27.ganzhi, sf = fitOf(EL[stemEl(yg[0])], yongsin), bf = fitOf(EL[branchEl(yg[1])], yongsin);
    const rels = relationsWith({ pos: '세운', gan: yg[0], zhi: yg[1] }, items).map(r => ({ ...r, label: relLabel(r) }));
    seun = {
      year: 2027, ganzhi: yg, ko: koGZ(yg), stemSipsin: sip(yg[0]), branchSipsin: sip(mainStem(yg[1])), stemGroup: groupOf(sip(yg[0])),
      fit: sf.level === '기신' ? 'unfit' : sf.fit ? 'fit' : 'neutral', fitLevel: sf.level, branchFitLevel: bf.level, fitJoohu: sf.joohu, relations: rels,
    };
    const dayItem = [{ pos: 'day', gan: day, zhi: dz }];
    const yearZhi = p.year[1];
    months = y27.months.map(m => {
      const g = m.ganzhi, st = fitOf(EL[stemEl(g[0])], yongsin), bt = fitOf(EL[branchEl(g[1])], yongsin);
      const rel = relationsWith({ pos: '월운', gan: g[0], zhi: g[1] }, items).map(r => ({ ...r, label: relLabel(r) }));
      const dr = rel.filter(r => r.b === 'day' && !/천간/.test(r.type));
      const dayRelType = dr.some(r => r.type === '충') ? 'chung' : dr.some(r => r.type === '형' || r.type === '자형') ? 'hyeong' : dr.some(r => /합/.test(r.type)) ? 'hap' : null;
      const sc = FIT_SCORE[st.level] + FIT_SCORE[bt.level] / 2 + (dayRelType === 'hap' ? 1 : dayRelType === 'chung' ? -2 : dayRelType === 'hyeong' ? -1 : 0);
      // 길일: 그 달 일진 가운데 일간(나)에게 힘이 실리는 날
      const days = (y27.days || []).filter(d => d.date > m.start && d.date < m.end).map(d => {
        const ds = fitOf(EL[stemEl(d.ganzhi[0])], yongsin), r = pairRelations({ pos: 'd', gan: null, zhi: d.ganzhi[1] }, dayItem[0]);
        const k = pk(d.ganzhi[1], yearZhi);
        let s = FIT_SCORE[ds.level];
        if (r.some(x => x.type === '육합')) s += 2;
        if (r.some(x => x.type === '반합')) s += 1;
        if (r.some(x => x.type === '형' || x.type === '자형')) s -= 1;
        if (CHUNG.includes(k)) s -= 1;
        if (sipsinOf(day, d.ganzhi[0]) === '편관') s -= 1;
        return { date: d.date, ganzhi: d.ganzhi, ko: koGZ(d.ganzhi), score: s, clash: r.some(x => x.type === '충') };
      });
      const lucky = days.filter(d => !d.clash && d.score >= 2).sort((a, b2) => b2.score - a.score || (a.date < b2.date ? -1 : 1)).slice(0, 3).sort((a, b2) => a.date < b2.date ? -1 : 1);
      const rest = days.filter(d => d.clash).slice(0, 2);
      return {
        no: m.no, label: m.label, term: m.term, start: m.start, end: m.end, ganzhi: g, ko: koGZ(g), branchKo: koZhi(g[1]),
        stemSipsin: sip(g[0]), branchSipsin: sip(mainStem(g[1])), fitLevel: st.level, branchFitLevel: bt.level, dayRel: dayRelType, relations: rel,
        score: sc, tone: sc >= 2 ? 'good' : sc <= -2 ? 'care' : 'even', luckyDays: lucky, restDays: rest,
      };
    });
  }

  const info = k => p[k] && { ganzhi: p[k], ko: koGZ(p[k]), stemSipsin: k === 'day' ? '일간' : sip(p[k][0]), branchSipsin: sip(mainStem(p[k][1])), hidden: HIDDEN[p[k][1]].map(([g]) => ({ stem: g, ko: koGan(g), sipsin: sip(g) })), unseong: unseongOf(day, p[k][1]) };
  const spouseGroup = chart.gender === 'M' ? '재성' : chart.gender === 'F' ? '관성' : null;
  return {
    name: chart.name || '', gender: chart.gender || null, birth: b, age,
    pillars: { year: info('year'), month: info('month'), day: info('day'), hour: info('hour') || null },
    dayStem: { hanja: day, ko: koGan(day), element: EL[stemEl(day)], yang: isYang(day) }, dayBranch: { hanja: dz, ko: koZhi(dz), element: EL[branchEl(dz)] },
    monthBranch: { hanja: mz, ko: koZhi(mz), season: SEASON[ZHI.indexOf(mz)], seasonDetail: SEASON_DETAIL[ZHI.indexOf(mz)] },
    count, tenGods, groups, elements, strength, yongsin, gyeok, dominant, second, ranked, relations,
    spouse: { palace, group: spouseGroup, level: spouseGroup ? groups[spouseGroup].level : null, pct: spouseGroup ? groups[spouseGroup].pct : null, branchSipsin: sip(mainStem(dz)) },
    wealth: { level: groups.재성.level, pct: groups.재성.pct, siksang: groups.식상.pct >= LIMITS.under, siksangPct: groups.식상.pct },
    family: { year: sip(p.year[0]), month: sip(p.month[0]), rel: familyRel },
    daeun, seun, months, sinsal: sinsalOf(p),
    flags: { noHour, noGender: !chart.gender, lateZi: !!chart.lateZi, termUncertain: !!chart.boundary?.uncertain, nearTerm: !!chart.boundary?.nearTerm, joohuDiffers: agree === 'differ', joohuPartial: agree === 'partial' },
    notes: chart.notes || [],
    // 블록 키에 쓰는 한글 값
    keys: {
      ilju: koGZ(p.day), dayStem: koGan(day), dayBranch: koZhi(dz), monthBranch: koZhi(mz), strength: label, yongGroup: eokbu.group, yongElement: eokbu.element,
      joohuElement: joohu?.primaryElement || null, gyeok: gyeok.key, dominant: dominant.sipsin, second: second.sipsin,
    },
  };
}

export const _internal = { contributions, pairRelations, gyeokOf, eokbuOf, joohuOf, fitOf, relLabel, JOOHU };
