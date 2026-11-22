// 명리 정답표 + 블록·도감 본문 명리 주장 대조기
//
// 쓰임
//   import { FACTS... } from './myeongri-facts.mjs'       (정답표만 가져다 쓰기)
//   node tools/myeongri-facts.mjs                          (정답표 자체 검사 + 엔진 표와 일치 확인)
//   node tools/myeongri-facts.mjs --scan [--out=파일]      (content/blocks, content/ilju/pages 본문 주장 대조 → 불일치 후보 출력)
//   node tools/myeongri-facts.mjs --reports=20             (무작위 리포트 N건을 조립해 본문과 근거 계산값 대조)
//
// 표의 기준(통용표 하나로 고정)
//   - 지장간: 연해자평·삼명통회 계열 '월률분야(月律分野)' 통용표. 여기→중기→본기 순, 일수 합 30.
//     子 壬10 癸20 / 丑 癸9 辛3 己18 / 寅 戊7 丙7 甲16 / 卯 甲10 乙20 / 辰 乙9 癸3 戊18 / 巳 戊7 庚7 丙16
//     午 丙10 己9 丁11 / 未 丁9 乙3 己18 / 申 戊7 壬7 庚16 / 酉 庚10 辛20 / 戌 辛9 丁3 戊18 / 亥 戊7 甲7 壬16
//     src/report/features.js HIDDEN 과 같은 표다(아래 selfCheck 에서 대조).
//   - 십신: 일간 기준 생극 + 음양 동이. 지지의 십신은 본기 기준.
//   - 12운성: 양간 순행·음간 역행, 화토동법(戊=丙, 己=丁). 장생지 甲亥 丙寅 戊寅 庚巳 壬申 / 乙午 丁酉 己酉 辛子 癸卯.
//     characters.json basis·features.js unseongOf 와 같은 표.
//   - 지지 음양: 자리 순서(子 양, 丑 음 …). 체용(子午巳亥 음양 뒤집기) 논쟁은 MYEONGRI-QA.md '학파 차이'에 적었다.
//   - 합충형파해원진: 아래 표. 午未 육합의 화한 오행(화/토/불변)은 학파 차이라 오행을 단정하지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ======================= 1. 정답표 ======================= */
export const EL = ['목', '화', '토', '금', '수'];
export const EL_NOUN = { 목: '나무', 화: '불', 토: '흙', 금: '쇠', 수: '물' };
export const STEMS = '갑을병정무기경신임계'.split('').map((ko, i) => ({ ko, hanja: '甲乙丙丁戊己庚辛壬癸'[i], el: EL[i >> 1], yang: i % 2 === 0, name: ko + EL[i >> 1] }));
const BR_EL = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
const HIDDEN_RAW = {
  자: [['임', 10], ['계', 20]], 축: [['계', 9], ['신', 3], ['기', 18]], 인: [['무', 7], ['병', 7], ['갑', 16]], 묘: [['갑', 10], ['을', 20]],
  진: [['을', 9], ['계', 3], ['무', 18]], 사: [['무', 7], ['경', 7], ['병', 16]], 오: [['병', 10], ['기', 9], ['정', 11]], 미: [['정', 9], ['을', 3], ['기', 18]],
  신: [['무', 7], ['임', 7], ['경', 16]], 유: [['경', 10], ['신', 20]], 술: [['신', 9], ['정', 3], ['무', 18]], 해: [['무', 7], ['갑', 7], ['임', 16]],
};
export const BRANCHES = '자축인묘진사오미신유술해'.split('').map((ko, i) => {
  const h = HIDDEN_RAW[ko];
  return { ko, hanja: '子丑寅卯辰巳午未申酉戌亥'[i], el: BR_EL[i], yang: i % 2 === 0, name: ko + BR_EL[i],
    hidden: h.map(x => x[0]), days: h.map(x => x[1]), yeogi: h[0][0], junggi: h.length === 3 ? h[1][0] : null, bongi: h.at(-1)[0] };
});
export const S = Object.fromEntries(STEMS.flatMap(s => [[s.ko, s], [s.hanja, s]]));
export const B = Object.fromEntries(BRANCHES.flatMap(b => [[b.ko, b], [b.hanja, b]]));
const mod = (a, n) => ((a % n) + n) % n;
const elIdx = e => EL.indexOf(e);

export const SIPSIN = [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
export const SIPSIN_LIST = SIPSIN.flat();
export const GROUP_OF = Object.fromEntries(SIPSIN.flatMap((p, i) => p.map(s => [s, ['비겁', '식상', '재성', '관성', '인성'][i]])));
/** 십신 정의: [오행 관계, 음양 같음?] */
export const SIPSIN_DEF = { 비견: ['같은 오행', true], 겁재: ['같은 오행', false], 식신: ['내가 생함', true], 상관: ['내가 생함', false], 편재: ['내가 극함', true], 정재: ['내가 극함', false], 편관: ['나를 극함', true], 정관: ['나를 극함', false], 편인: ['나를 생함', true], 정인: ['나를 생함', false] };
/** 천간 대 천간 십신 */
export function sipsin(day, other) {
  const d = S[day], o = S[other];
  return SIPSIN[mod(elIdx(o.el) - elIdx(d.el), 5)][d.yang === o.yang ? 0 : 1];
}
/** 지지 십신(본기 기준) */
export const branchSipsin = (day, br) => sipsin(day, B[br].bongi);
/** 10x10, 10x12 표 */
export const SIPSIN_TABLE = Object.fromEntries(STEMS.map(d => [d.ko, Object.fromEntries(STEMS.map(o => [o.ko, sipsin(d.ko, o.ko)]))]));
export const BRANCH_SIPSIN_TABLE = Object.fromEntries(STEMS.map(d => [d.ko, Object.fromEntries(BRANCHES.map(b => [b.ko, branchSipsin(d.ko, b.ko)]))]));

export const UNSEONG = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
const JANGSAENG = { 갑: '해', 병: '인', 무: '인', 경: '사', 임: '신', 을: '오', 정: '유', 기: '유', 신: '자', 계: '묘' };
const ZI = '자축인묘진사오미신유술해';
export function unseong(stem, br) {
  const g = S[stem].ko, z = B[br].ko;
  return UNSEONG[mod((S[g].yang ? 1 : -1) * (ZI.indexOf(z) - ZI.indexOf(JANGSAENG[g])), 12)];
}
export const UNSEONG_TABLE = Object.fromEntries(STEMS.map(d => [d.ko, Object.fromEntries(BRANCHES.map(b => [b.ko, unseong(d.ko, b.ko)]))]));

/* 관계표 (한글 한 글자 키, 순서 무관) */
const pk = (a, b) => [a, b].sort().join('');
export const GAN_HAP = { [pk('갑', '기')]: '토', [pk('을', '경')]: '금', [pk('병', '신')]: '수', [pk('정', '임')]: '목', [pk('무', '계')]: '화' };
export const GAN_CHUNG = [pk('갑', '경'), pk('을', '신'), pk('병', '임'), pk('정', '계')];
export const YUKHAP = { [pk('자', '축')]: '토', [pk('인', '해')]: '목', [pk('묘', '술')]: '화', [pk('진', '유')]: '금', [pk('사', '신')]: '수', [pk('오', '미')]: '화·토(학파 차이)' };
export const SAMHAP = [['신', '자', '진', '수'], ['해', '묘', '미', '목'], ['인', '오', '술', '화'], ['사', '유', '축', '금']];
export const BANGHAP = [['인', '묘', '진', '목'], ['사', '오', '미', '화'], ['신', '유', '술', '금'], ['해', '자', '축', '수']];
export const CHUNG = ['자오', '축미', '인신', '묘유', '진술', '사해'].map(x => pk(x[0], x[1]));
export const HYEONG = { [pk('인', '사')]: '인사신 삼형', [pk('사', '신')]: '인사신 삼형', [pk('인', '신')]: '인사신 삼형', [pk('축', '술')]: '축술미 삼형', [pk('술', '미')]: '축술미 삼형', [pk('축', '미')]: '축술미 삼형', [pk('자', '묘')]: '자묘 상형' };
export const JAHYEONG = ['진', '오', '유', '해'];
export const PA = ['자유', '축진', '인해', '묘오', '사신', '미술'].map(x => pk(x[0], x[1]));
export const HAE = ['자미', '축오', '인사', '묘진', '신해', '유술'].map(x => pk(x[0], x[1]));
export const WONJIN = ['자미', '축오', '인유', '묘신', '진해', '사술'].map(x => pk(x[0], x[1]));

/** 두 지지 사이 관계 목록 */
export function branchRelations(a, b) {
  a = B[a].ko; b = B[b].ko; const k = pk(a, b), out = [];
  if (a === b) { if (JAHYEONG.includes(a)) out.push('자형'); return out; }
  if (YUKHAP[k]) out.push('육합');
  for (const [s, w, g] of SAMHAP) if ([s, w, g].includes(a) && [s, w, g].includes(b)) out.push([a, b].includes(w) ? '반합' : '반합(생지·고지, 왕지 없음)');
  for (const t of BANGHAP) if (t.includes(a) && t.includes(b)) out.push('방합(일부)');
  if (CHUNG.includes(k)) out.push('충');
  if (HYEONG[k]) out.push('형');
  if (PA.includes(k)) out.push('파');
  if (HAE.includes(k)) out.push('해');
  if (WONJIN.includes(k)) out.push('원진');
  return out;
}
export function stemRelations(a, b) {
  a = S[a].ko; b = S[b].ko; const k = pk(a, b), out = [];
  if (GAN_HAP[k]) out.push('합');
  if (GAN_CHUNG.includes(k)) out.push('충');
  return out;
}

/* 2027 정미 세운 */
export const SEUN_2027 = Object.fromEntries(STEMS.map(d => [d.ko, {
  stem: sipsin(d.ko, '정'), branchBongi: sipsin(d.ko, '기'), hidden: B.미.hidden.map(h => `${h} ${sipsin(d.ko, h)}`), unseong: unseong(d.ko, '미'),
  stemRel: stemRelations(d.ko, '정'),
}]));
export const DAYBRANCH_VS_MI = Object.fromEntries(BRANCHES.map(b => [b.ko, b.ko === '미' ? ['같은 글자(복음)'] : branchRelations(b.ko, '미')]));

/* 신살 (표준 규칙 하나. 학파 차이는 MYEONGRI-QA.md 2차) */
// 삼합 그룹별 대응 글자 — 기준: 연지·일지
export const SINSAL_SAMHAP = {
  신자진: { 역마: '인', 화개: '진', 도화: '유' }, 인오술: { 역마: '신', 화개: '술', 도화: '묘' },
  사유축: { 역마: '해', 화개: '축', 도화: '오' }, 해묘미: { 역마: '사', 화개: '미', 도화: '자' },
};
// 일간 기준
export const CHEONEUL_TABLE = { 갑: '축미', 무: '축미', 경: '축미', 을: '자신', 기: '자신', 병: '해유', 정: '해유', 신: '인오', 임: '사묘', 계: '사묘' };
export const MUNCHANG_TABLE = { 갑: '사', 을: '오', 병: '신', 정: '유', 무: '신', 기: '유', 경: '해', 신: '자', 임: '인', 계: '묘' };
export const sinsalTarget = (name, base) => {
  if (name === '천을귀인') return CHEONEUL_TABLE[S[base].ko].split('');
  if (name === '문창귀인') return [MUNCHANG_TABLE[S[base].ko]];
  const g = Object.keys(SINSAL_SAMHAP).find(k => k.includes(B[base].ko)); return [SINSAL_SAMHAP[g][name]];
};

export const ILJU60 = Array.from({ length: 60 }, (_, i) => STEMS[i % 10].ko + BRANCHES[i % 12].ko);
const ROMA = { 갑: 'gap', 을: 'eul', 병: 'byeong', 정: 'jeong', 무: 'mu', 기: 'gi', 경: 'gyeong', 신: 'sin', 임: 'im', 계: 'gye' };

/* ======================= 2. 자체 검사(엔진 표와 대조) ======================= */
export async function selfCheck() {
  const F = await import('../src/report/features.js');
  const errs = [];
  for (const b of BRANCHES) {
    const eng = F.HIDDEN[b.hanja].map(([g, d]) => S[g].ko + d).join(' '), mine = b.hidden.map((h, i) => h + b.days[i]).join(' ');
    if (eng !== mine) errs.push(`지장간 ${b.ko}: 엔진 ${eng} / 정답표 ${mine}`);
  }
  for (const d of STEMS) for (const o of STEMS) if (F.sipsinOf(d.hanja, o.hanja) !== sipsin(d.ko, o.ko)) errs.push(`십신 ${d.ko}-${o.ko}`);
  for (const d of STEMS) for (const b of BRANCHES) if (F.unseongOf(d.hanja, b.hanja) !== unseong(d.ko, b.ko)) errs.push(`12운성 ${d.ko}${b.ko}: 엔진 ${F.unseongOf(d.hanja, b.hanja)} / 정답표 ${unseong(d.ko, b.ko)}`);
  // 신살: 엔진 sinsalOf 와 대조(연지·일지 기준 글자 12 x 대상 12, 일간 10 x 지지 12)
  if (F.sinsalOf) {
    const H = z => B[z].hanja, G = s => S[s].hanja;
    for (const base of BRANCHES) for (const tgt of BRANCHES) {
      const p = { year: '甲' + base.hanja, month: '甲' + tgt.hanja, day: '乙' + base.hanja, hour: null };   // 일지도 같은 글자로 두어 기준 글자를 하나로
      const r = F.sinsalOf(p);
      for (const [key, nm] of [['yeokma', '역마'], ['hwagae', '화개'], ['dohwa', '도화']]) {
        const want = sinsalTarget(nm, base.ko)[0] === tgt.ko;
        if (want !== r[key].at.includes('month')) errs.push(`신살 ${nm} 연지 ${base.ko} 월지 ${tgt.ko}: 엔진 ${r[key].at.includes('month')} / 정답 ${want}`);
      }
    }
    for (const d of STEMS) for (const z of BRANCHES) {
      const r = F.sinsalOf({ year: '甲子', month: '甲子', day: d.hanja + z.hanja, hour: null });
      for (const [key, nm] of [['cheoneul', '천을귀인'], ['munchang', '문창귀인']]) {
        const want = sinsalTarget(nm, d.ko).includes(z.ko);
        if (want !== r[key].at.includes('day')) errs.push(`신살 ${nm} ${d.ko}${z.ko}: 엔진 ${r[key].at.includes('day')} / 정답 ${want}`);
      }
    }
  } else errs.push('features.js 에 sinsalOf 없음');
  // characters.json basis 의 12운성 표기와 대조
  try {
    const chars = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ilju/characters.json'), 'utf8'));
    const list = Array.isArray(chars) ? chars : chars.characters || Object.values(chars);
    for (const c of list) {
      const id = c.ilju || c.name || c.id; const txt = JSON.stringify(c);
      const m = txt.match(/12운성[^"]{0,6}?(장생|목욕|관대|건록|제왕|쇠|병|사|묘|절|태|양)/);
      const il = ILJU60.find(x => txt.includes(`"${x}"`) || txt.includes(`${x}일주`) || id === x);
      if (m && il && m[1] !== unseong(il[0], il[1])) errs.push(`characters.json ${il}: 12운성 ${m[1]} / 정답 ${unseong(il[0], il[1])}`);
    }
  } catch (e) { errs.push('characters.json 읽기 실패: ' + e.message); }
  return errs;
}

/* ======================= 3. 본문 주장 추출·대조 ======================= */
const STEM_NAMES = STEMS.map(s => s.name);                      // 갑목 … 계수
const BR_NAMES = BRANCHES.map(b => b.name);                     // 자수 … 해수 (신금은 辛·申 겹침)
const NAME_RE = `(?:${[...new Set([...STEM_NAMES, ...BR_NAMES])].join('|')})`;
const HANJA_STEM = '甲乙丙丁戊己庚辛壬癸', HANJA_BR = '子丑寅卯辰巳午未申酉戌亥';
const SIP_RE = SIPSIN_LIST.join('|');
const P = '(?:\\([^)]{1,6}\\))?';                               // (甲木) 같은 괄호
const JOSA = '(?:은|는|이|가|도|을|를|의|과|와|만|에|에게|으로|로)?';

/** 이름 → 후보 글자들 [{kind:'stem'|'br', ko}] */
function resolve(name) {
  const out = [];
  if (STEM_NAMES.includes(name)) out.push({ kind: 'stem', ko: name[0] });
  if (BR_NAMES.includes(name)) out.push({ kind: 'br', ko: name[0] });
  if (name.length === 1 && HANJA_STEM.includes(name)) out.push({ kind: 'stem', ko: S[name].ko });
  if (name.length === 1 && HANJA_BR.includes(name)) out.push({ kind: 'br', ko: B[name].ko });
  if (name.length === 1 && ZI.includes(name)) out.push({ kind: 'br', ko: name });
  if (name.length === 1 && '갑을병정무기경신임계'.includes(name)) out.push({ kind: 'stem', ko: name });
  return out;
}
const sipOfCand = (day, c) => c.kind === 'stem' ? sipsin(day, c.ko) : branchSipsin(day, c.ko);

/** 블록 키 → 문맥(일간·일지·월지) */
export function contextOf(key) {
  let m;
  if ((m = key.match(/^ch(?:1|6|12|15)\.(?:ilju|year|letter)\.([갑을병정무기경신임계])([자축인묘진사오미신유술해])$/))) return { day: m[1], dayBr: m[2] };
  if ((m = key.match(/^ch(?:2|13)\.(?:joohu|month)\.([갑을병정무기경신임계])\.([자축인묘진사오미신유술해])$/))) return { day: m[1], monthBr: m[2] };
  if ((m = key.match(/^(?:ch4\.strength|ch8\.style|y27\.\w+)\.([갑을병정무기경신임계])(?:\.|$)/))) return { day: m[1] };
  if ((m = key.match(/^ilju\.([갑을병정무기경신임계])([자축인묘진사오미신유술해])$/))) return { day: m[1], dayBr: m[2] };
  // 2차: 궁합·자녀·심화
  if ((m = key.match(/^gh\.pair\.([갑을병정무기경신임계])\.([갑을병정무기경신임계])$/))) return { pair: [m[1], m[2]] };
  if ((m = key.match(/^gh\.word\.([갑을병정무기경신임계])\./))) return { day: m[1] };
  if ((m = key.match(/^gh\.branch\.(chung|yukhap|hyeong|samhap|same|none)\.?(.*)$/))) return { brRel: m[1], brChars: m[2] };
  if ((m = key.match(/^gh\.role\.(.+)$/))) return { role: m[1] };
  if ((m = key.match(/^(?:gh\.talk|kid\.pair)\.([목화토금수])\.([목화토금수])$/))) return { elPair: [m[1], m[2]], ordered: key.startsWith('kid') };
  if ((m = key.match(/^gh\.elrel\.(same|gen|ctl)$/))) return { elrel: m[1] };
  if ((m = key.match(/^kid\.(?:open|study|careerstyle|letter|y27)\.([갑을병정무기경신임계])$/))) return { day: m[1] };
  if ((m = key.match(/^kid\.season\.([자축인묘진사오미신유술해])$/))) return { monthBr: m[1] };
  if ((m = key.match(/^kid\.ch4\.strength\.([갑을병정무기경신임계])\./))) return { day: m[1] };
  if ((m = key.match(/^(?:kid\.)?(?:temper|talk|daeun|ch5\.dominant|ch5\.second)\.(비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인)$/)) || (m = key.match(/^kid\.(?:temper|talk|daeun)\.(.+)$/))) return { sip: m[1] };
  return {};
}

export function splitSent(t) { return String(t).split(/(?<=[.?!。])\s+|\n+/).map(s => s.trim()).filter(Boolean); }

/** 문장 하나에서 주장 추출 → [{type, claim, ok, expect}] */
export function claimsOf(sent, ctx) {
  const out = [], push = (type, claim, ok, expect) => out.push({ type, claim, ok, expect });
  const day = (sent.match(new RegExp(`(${STEM_NAMES.join('|')})${P}(?:에게|에겐|에게는|기준으로|입장에서)`)) || [])[1]?.[0] || ctx.day;

  // A. 이름 + 십신  (예: 임수는 편인, 未 본기 己 정재, 천간 丁은 상관)
  if (day) {
    const consumed = new Set();
    for (const m of sent.matchAll(new RegExp(`(${SIP_RE})(?:인|이자|이고|에 해당하는)?\\s(${NAME_RE}|[${HANJA_STEM}${HANJA_BR}])(?![가-힣]*\\s?속)`, 'g'))) {
      const cands = resolve(m[2]); if (!cands.length) continue;
      consumed.add(m.index + m[0].length - m[2].length);
      const exp = [...new Set(cands.map(c => sipOfCand(day, c)))];
      push('십신', `${m[1]} ${m[2]} (일간 ${day})`, exp.includes(m[1]), exp.join('/'));
    }
    const re = new RegExp(`(${NAME_RE}|[${HANJA_STEM}${HANJA_BR}])${P}${JOSA}\\s?(?:[^.,·、]{0,4}?)\\s?(${SIP_RE})(?![가-힣]{0,1}격)`, 'g');
    for (const m of sent.matchAll(re)) {
      const between = m[0].slice(m[1].length);
      if (consumed.has(m.index)) continue;
      if (new RegExp(`${NAME_RE}|[${HANJA_STEM}${HANJA_BR}]|속|본기|여기|중기`).test(between)) continue;
      if (/에게|에겐/.test(between) || /^(?:이|가)?\s?(?:되|들어|만나|오|와)/.test(between)) {/* 계속 판단 */}
      const cands = resolve(m[1]); if (!cands.length) continue;
      const exp = [...new Set(cands.map(c => sipOfCand(day, c)))];
      // '갑목에게 무토는' 같은 기준 표현 자체는 건너뜀
      if (cands.some(c => c.kind === 'stem' && c.ko === day) && /에게/.test(between)) continue;
      push('십신', `${m[1]}…${m[2]} (일간 ${day})`, exp.includes(m[2]), exp.join('/'));
    }
  }
  // A2. 십신 → 오행 비유 (상관은 … 불이고)
  if (ctx.day) for (const m of sent.matchAll(new RegExp(`(${SIP_RE})(?:은|는|인)\\s(?:[^.,]{0,14}?)(?<![가-힣])(나무|불|흙|땅|쇠|물)(?=이|이고|이며|이라|입니다|이오|예요|,|\\.|\\s|$)`, 'g'))) {
    const e = { 나무: '목', 불: '화', 흙: '토', 땅: '토', 쇠: '금', 물: '수' }[m[2]];
    const want = EL[mod(elIdx(S[ctx.day].el) + SIPSIN.findIndex(p => p.includes(m[1])), 5)];
    push('십신오행', `${m[1]}=${m[2]} (일간 ${ctx.day})`, want === e, want);
  }
  // B. 본기·여기·중기  (예: 축의 본기는 기토, 본기 己, 계수가 본기로)
  for (const m of sent.matchAll(/(본기|여기|중기)/g)) {
    if (m[1] === '여기' && /^여기에|여기에 (들어|있어|놓여|더해)|여기에\s[^.]{0,6}(이|가)\s/.test(sent.slice(m.index)) && !/여기에 (해당|놓여 기운)/.test(sent.slice(m.index))) continue;
    if (m[1] === '여기' && !/여기\s?(?:로|는|에|인|이|가|의)?\s?(?:[갑을병정무기경신임계][목화토금수]|[甲乙丙丁戊己庚辛壬癸])|(?:[갑을병정무기경신임계][목화토금수]|[甲乙丙丁戊己庚辛壬癸])[^.]{0,6}여기/.test(sent)) continue; // '여기'(here)와 구분
    const before = sent.slice(Math.max(0, m.index - 30), m.index), after = sent.slice(m.index, m.index + 24);
    const brM = [...before.matchAll(new RegExp(`(${BR_NAMES.join('|')}|[${HANJA_BR}]|(?<![가-힣])[자축인묘진사오미신유술해](?=의|\\s?속|\\(|\\s?안))`, 'g'))].pop();
    const br = brM && brM[1] !== '신금' ? resolve(brM[1]).find(c => c.kind === 'br')?.ko : /월지|월 지장간|월의 지장간|월령/.test(sent) ? ctx.monthBr : (ctx.dayBr || ctx.monthBr);
    if (!br) continue;
    const want = { 본기: B[br].bongi, 여기: B[br].yeogi, 중기: B[br].junggi }[m[1]];
    const stemAfter = after.match(new RegExp(`^${m[1]}${P}(?:는|은|가|이|인|로|으로|에|에는)?\\s?(?:[^.,]{0,4}?)(${STEM_NAMES.join('|')}|[${HANJA_STEM}])`));
    const stemBefore = before.match(new RegExp(`(${STEM_NAMES.join('|')}|[${HANJA_STEM}])${P}(?:가|이|는|은)?\\s?(?:[^.,]{0,3})$`));
    const hit = stemAfter?.[1] || stemBefore?.[1];
    if (/아닌|아니라/.test(sent.slice(m.index, m.index + 8))) continue;
    if (!hit) {
      const elN = before.match(/(나무|불|흙|쇠|물)(?:\([^)]*\))?(?:이|가)?\s?$/) || after.match(new RegExp(`^${m[1]}(?:는|은|가|이)?\\s?(나무|불|흙|쇠|물)`));
      if (elN && want) { const e = { 나무: '목', 불: '화', 흙: '토', 쇠: '금', 물: '수' }[elN[1]]; push(m[1] + '오행', `${br} ${m[1]}=${elN[1]}`, S[want].el === e, `${br}의 ${m[1]} ${want}(${S[want].el})`); }
      const sp = after.match(new RegExp(`^${m[1]}(?:는|은|가|이)?\\s?(${SIP_RE})`));
      if (sp && want && ctx.day) push(m[1] + '십신', `${br} ${m[1]} ${sp[1]}`, sipsin(ctx.day, want) === sp[1], sipsin(ctx.day, want));
      continue;
    }
    const got = resolve(hit).find(c => c.kind === 'stem')?.ko;
    if (got) push(m[1], `${br} ${m[1]} ${hit}`, got === want, `${br}의 ${m[1]} ${want ?? '없음'}`);
  }
  // C. 지장간 나열  (예: 인의 지장간은 무, 병, 갑 / 자 속에는 임수와 계수)
  for (const m of sent.matchAll(new RegExp(`(?<![가-힣])([자축인묘진사오미신유술해]|${BR_NAMES.join('|')}|[${HANJA_BR}])${P}(?:의 지장간은|의 지장간에는|\\s?속에는|\\s?속에|\\s?안에는|\\s?안에)\\s?([^.]{2,40})`, 'g'))) {
    const br = resolve(m[1]).find(c => c.kind === 'br')?.ko; if (!br) continue;
    const tail = m[2].split(/있|들어|는데|,|이에요|예요|입니다|이오|이라/)[0].replace(new RegExp(`(${STEM_NAMES.join('|')})(?:에게|에겐|입장)[^ ]*`, 'g'), '');
    const neg = tail.match(/^(물|불|나무|쇠|흙|금|수|목|화|토)(?:이|가|은|는)?\s?(?:없|하나도 없|들어 있지 않)/);
    if (neg) { const e = { 물: '수', 불: '화', 나무: '목', 쇠: '금', 흙: '토' }[neg[1]] || neg[1]; const has = B[br].hidden.some(h => S[h].el === e); push('지장간 부재', `${br} 속에 ${neg[1]} 없음`, !has, `${br} 지장간 ${B[br].hidden.join('·')}`); continue; }
    const names = [...tail.matchAll(new RegExp(`(${STEM_NAMES.join('|')})|(?<![가-힣])([갑을병정무기경신임계])(?=[,·와과\\s]|$|이에요|예요|입니다|이오|가|이 )|([${HANJA_STEM}])`, 'g'))].map(x => x[1]?.[0] || x[2] || S[x[3]].ko);
    if (!names.length) continue;
    const bad = names.filter(n => !B[br].hidden.includes(n));
    push('지장간', `${br} 속 ${names.join('·')}`, !bad.length, `${br} 지장간 ${B[br].hidden.join('·')}`);
  }
  // D. 12운성
  for (const m of sent.matchAll(/(?:12운성|십이운성)[^.]{0,14}?(장생|목욕|관대|건록|제왕|쇠|병|사|묘|절|태|양)(?=[이으에,.)\s'’”」의자궁지]|$)/g)) {
    const loc = ctx.dayBr || ctx.monthBr; if (!ctx.day || !loc) { push('12운성(문맥없음)', m[0], null, ''); continue; }
    const want = unseong(ctx.day, loc);
    push('12운성', `${ctx.day}${loc} ${m[1]}`, m[1] === want, want);
  }
  // E. 지지 관계  (자와 오는 충, 자오충, 일지 자와 未 육해·원진)
  const BRX = `(?:${BR_NAMES.join('|')}|[${HANJA_BR}]|(?<![가-힣])[자축인묘진사오미신유술해](?=[와과\\s·(]|가|는|의))`;
  const relRe = new RegExp(`(${BRX})${P}(?:와|과|·|-)\\s?(${BRX})${P}(?:가|는|이|은|의|는 서로|가 서로)?\\s?(?:[^.,]{0,8}?)(육합|삼합|반합|방합|합|충|형|파|육해|원진)(?=$|[\\s.,·)(]|이|은|는|을|과|와|도|으로|에|관계|살)`, 'g');
  for (const m of sent.matchAll(relRe)) {
    if (sent[m.index - 1] === '·' || /^[^\s]{0,4}·/.test(sent.slice(m.index + m[1].length + 1).replace(/^\([^)]*\)/, '').replace(/^[^·]*?\)/, '')) && /[^·]·[^·]+·/.test(sent.slice(Math.max(0, m.index - 8), m.index + m[0].length))) continue;   // 세 글자 나열(신·자·진, 진·오·유·해) 속 두 글자
    const a = resolve(m[1]).find(c => c.kind === 'br')?.ko, b = resolve(m[2]).find(c => c.kind === 'br')?.ko; if (!a || !b) continue;
    const rel = branchRelations(a, b), w = m[3];
    if (/없|아니|않|걸리지/.test(sent.slice(m.index + m[0].length, m.index + m[0].length + 22))) { const strong = rel.filter(r => !/방합\(일부\)|생지·고지/.test(r)); push('지지관계(부정)', `${a}${b} ${w} 없음`, !strong.some(r => w === '합' ? /합/.test(r) : r.startsWith(w)) && !(w === '합' && /충/.test(sent) && strong.includes('충')), rel.join('·') || '관계 없음'); continue; }
    const ok = w === '합' ? rel.some(r => /합/.test(r)) : w === '육해' ? rel.includes('해') : rel.some(r => r.startsWith(w));
    push('지지관계', `${a}${b} ${w}`, ok, rel.join('·') || '관계 없음');
  }
  for (const m of sent.matchAll(/(?<![가-힣])([자축인묘진사오미신유술해]{2,3})(육합|삼합|방합|반합|충|형|파|원진|합)(?![가-힣]{2})/g)) {
    const cs = [...m[1]]; if (cs.length === 2) { const rel = branchRelations(cs[0], cs[1]); const w = m[2]; const ok = w === '합' ? rel.some(r => /합/.test(r)) : rel.some(r => r.startsWith(w)); push('지지관계', m[0], ok, rel.join('·') || '관계 없음'); }
    else if (m[2] === '형') { const ok = ['인사신', '축술미'].includes(m[1]); push('지지관계', m[0], ok, '인사신·축술미 삼형'); } else { const t = [...SAMHAP, ...BANGHAP].find(x => cs.every(c => x.includes(c))); push('지지관계', m[0], !!t, t ? t.join('') : '삼합·방합 아님'); }
  }
  // F. 천간 합·충  (갑기합, 갑목과 기토는 합)
  const STX = `(?:${STEM_NAMES.join('|')}|[${HANJA_STEM}])`;
  for (const m of sent.matchAll(new RegExp(`(${STX})${P}(?:와|과|·)\\s?(${STX})${P}(?:가|는|이|은|의)?\\s?(?:[^.,]{0,6}?)(천간합|합|충)(?=$|[\\s.,·)(]|이|은|는|을|과|와|도|으로|에|관계)`, 'g'))) {
    const a = resolve(m[1]).find(c => c.kind === 'stem')?.ko, b = resolve(m[2]).find(c => c.kind === 'stem')?.ko; if (!a || !b) continue;
    const rel = stemRelations(a, b), w = m[3].replace('천간', '');
    push('천간관계', `${a}${b} ${w}`, rel.includes(w), rel.join('·') || '관계 없음');
  }
  for (const m of sent.matchAll(/(?<![가-힣])([갑을병정무기경신임계]{2})(합|충)(?![가-힣])/g)) {
    const rel = stemRelations(m[1][0], m[1][1]); push('천간관계', m[0], rel.includes(m[2]), rel.join('·') || '관계 없음');
  }
  // G. 음양+오행 수식  (병화는 … 양화)
  for (const m of sent.matchAll(new RegExp(`(${STEM_NAMES.join('|')})${P}[^.]{0,16}?(?<![가-힣])(양|음)(목|화|토|금|수)(?![가-힣]{0,1}[가-힣]{2})`, 'g'))) {
    const s = S[m[1][0]]; if (m[3] !== s.el) continue;
    push('음양', `${m[1]} ${m[2]}${m[3]}`, (m[2] === '양') === s.yang, s.yang ? '양' : '음');
  }
  // D2. '갑목은 미토에서 묘', '병화는 미에서 쇠의 자리'
  for (const m of sent.matchAll(new RegExp(`(${STEM_NAMES.join('|')})(?:은|는|이|가)?\\s?(?:[^.,]{0,4}?)(?<![가-힣])([자축인묘진사오미신유술해])(?:[수토목화금])?(?:\\([^)]*\\))?에서\\s?(?:[^.,]{0,4}?)(장생|목욕|관대|건록|제왕|쇠|병|사|묘|절|태|양)(?=[의이으로라자,.\\s]|$)`, 'g'))) {
    const want = unseong(m[1][0], m[2]); push('12운성', `${m[1]} ${m[2]} ${m[3]}`, want === m[3], want);
  }
  // I. 한글-한자 병기  (갑신(甲申), 축토(丑土))
  for (const m of sent.matchAll(/([가-힣]{2})\(([\u4e00-\u9fff]{2})\)/g)) {
    const [k, h] = [m[1], m[2]]; let want = null;
    if (ILJU60.includes(k)) want = S[k[0]].hanja + B[k[1]].hanja;
    else if (S[k[0]] && S[k[0]].name === k && '甲乙丙丁戊己庚辛壬癸'.includes(h[0])) want = S[k[0]].hanja + '木火土金水'[EL.indexOf(k[1])];
    else if (B[k[0]] && B[k[0]].name === k && '子丑寅卯辰巳午未申酉戌亥'.includes(h[0])) want = B[k[0]].hanja + '木火土金水'[EL.indexOf(k[1])];
    if (want) push('한자병기', `${k}(${h})`, want === h, want);
  }
  // H. 이름-오행 짝 오류  (축수, 계토 같은 틀린 조합)
  for (const m of sent.matchAll(/(?<![가-힣])([갑을병정무기경신임계자축인묘진사오미유술해])(목|화|토|금|수)(?=은|는|이|가|을|를|의|와|과|에|도|로|\(|,|\s|$)/g)) {
    const c = m[1], e = m[2];
    const okStem = S[c] && S[c].el === e, okBr = B[c] && B[c].el === e;
    if (/^(자금|유수|정수|사수|기수|신수|미수|오목|해수면)/.test(m[0])) continue;
    if (!okStem && !okBr) push('이름오행', m[0], false, [S[c]?.name, B[c]?.name].filter(Boolean).join('/'));
  }
  out.push(...claims2(sent, ctx));
  return out;
}

/* 2차 검사: 오행 생극·십신 정의·궁합 키 */
export const SAENG = { 목: '화', 화: '토', 토: '금', 금: '수', 수: '목' }, GEUK = { 목: '토', 토: '수', 수: '화', 화: '금', 금: '목' };
const ELW = { 나무: '목', 불: '화', 흙: '토', 쇠: '금', 물: '수', 목: '목', 화: '화', 토: '토', 금: '금', 수: '수', 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };
const elOf = w => ELW[w] || (S[w[0]] && S[w[0]].name === w ? S[w[0]].el : B[w[0]] && B[w[0]].name === w ? B[w[0]].el : null);
export const elRelation = (a, b) => a === b ? '같음' : SAENG[a] === b ? '생' : GEUK[a] === b ? '극' : SAENG[b] === a ? '피생' : '피극';
function claims2(sent, ctx) {
  const out = [], push = (type, claim, ok, expect) => out.push({ type, claim, ok, expect });
  // 목생화·금극목
  for (const m of sent.matchAll(/(?<![가-힣])([목화토금수木火土金水])(생|극)([목화토금수木火土金水])(?![가-힣])/g)) {
    const a = ELW[m[1]], b = ELW[m[3]]; const r = elRelation(a, b);
    push('생극', m[0], (m[2] === '생' ? '생' : '극') === r, `${a}→${b} ${r}`);
  }
  // X가 Y를 생하다/다스리다
  const EW = `(나무|불|흙|쇠|물|목|화|토|금|수|${STEM_NAMES.join('|')})(?:\\([^)]{1,3}\\))?`;
  for (const m of sent.matchAll(new RegExp(`(?<![가-힣])${EW}(?:이|가|은|는)\\s(?:[^.,]{0,6}?\\s)?${EW}(?:을|를)\\s?(생하|생해|생한|낳|극하|극해|극한|다스리|다스려|누르|눌러|녹이|녹여)`, 'g'))) {
    const a = elOf(m[1]), b = elOf(m[2]); if (!a || !b) continue;
    const want = /생|낳/.test(m[3]) ? '생' : '극'; const r = elRelation(a, b);
    push('생극', `${m[1]}→${m[2]} ${m[3]}`, r === want, `${a}→${b} ${r}`);
  }
  // 상생·상극 (오행 쌍 문맥)
  if (ctx.elPair && /상생|상극/.test(sent) && !/상생과 상극|상극과 상생|상생이나 상극|상생이든/.test(sent)) {
    const [a, b] = ctx.elPair, r = elRelation(a, b); const said = /상생/.test(sent) ? '생' : '극';
    push('생극(쌍)', `${a}·${b} ${said === '생' ? '상생' : '상극'}`, r === '같음' ? false : (said === '생') === /생/.test(r), `${a}→${b} ${r}`);
  }
  // 십신 정의 (편관은 일간을 극하는 같은 음양 …)
  for (const m of sent.matchAll(new RegExp(`(${SIP_RE})(?:은|는|이란|이라는|이)?\\s(?:[^.]{0,20}?)(일간|나|내|자신)(?:을|를|이|가)?\\s?(극하|다스리|낳|생하|돕|같은 오행)[^.]{0,14}?(같은 음양|음양이 같은|음양이 다른|다른 음양)?`, 'g'))) {
    const sip = m[1], obj = m[2], verb = m[3], yy = m[4];
    const meObj = /을|를/.test(sent.slice(m.index, m.index + m[0].length).match(new RegExp(`${obj}(을|를|이|가)?`))?.[1] || '');
    let grp = null;
    if (verb === '같은 오행') grp = '비겁';
    else if (/극하|다스리/.test(verb)) grp = meObj ? '관성' : '재성';
    else if (/낳|생하/.test(verb)) grp = meObj ? '인성' : '식상';
    if (!grp) continue;
    const okG = GROUP_OF[sip] === grp, okY = !yy || (/같/.test(yy) === SIPSIN_DEF[sip][1]);
    push('십신정의', `${sip}=${obj}${meObj ? '를' : '가'} ${verb} ${yy || ''}`, okG && okY, `${sip}: ${SIPSIN_DEF[sip][0]}, 음양 ${SIPSIN_DEF[sip][1] ? '같음' : '다름'}`);
  }
  // 궁합 역할: {{giver}}님이 {{receiver}}님을 다스리는/낳는 (같은|다른) 음양
  if (ctx.role) {
    const m = sent.match(/\{\{(giver|receiver)\}\}님(?:이|은|의 일간이)\s\{\{(giver|receiver)\}\}님(?:을|의 일간을)\s(?:[^.]{0,6}?)(다스리|극하|낳|생하|북돋|기르|돕)[^.]{0,12}?(같은 음양|다른 음양|음양이 다른|음양이 같은)?/);
    if (m && m[1] !== m[2]) {
      const giverActs = m[1] === 'giver';
      const grp = /다스리|극하/.test(m[3]) ? (giverActs ? '관성' : '재성') : (giverActs ? '인성' : '식상');
      const okY = !m[4] || (/같/.test(m[4]) === SIPSIN_DEF[ctx.role][1]);
      push('궁합역할', `${ctx.role}: ${m[0]}`, GROUP_OF[ctx.role] === grp && okY, `${ctx.role}=${GROUP_OF[ctx.role]}, 음양 ${SIPSIN_DEF[ctx.role][1] ? '같음' : '다름'}`);
    }
  }
  // 궁합 일간 쌍: 천간합·충 주장
  if (ctx.pair) {
    const [a, b] = ctx.pair, rel = stemRelations(a, b);
    if (/천간합|[갑을병정무기경신임계]{2}합/.test(sent) && !/없|아니|않/.test(sent)) push('궁합천간', `${a}${b} 합 주장`, rel.includes('합'), rel.join('·') || '관계 없음');
    if (/천간충|[갑을병정무기경신임계]{2}충/.test(sent) && !/없|아니|않/.test(sent)) push('궁합천간', `${a}${b} 충 주장`, rel.includes('충'), rel.join('·') || '관계 없음');
    if (/서로(?:가 서로)?의 (비견|겁재)/.test(sent)) { const w = sent.match(/서로(?:가 서로)?의 (비견|겁재)/)[1]; push('궁합십신', `${a}${b} 서로 ${w}`, sipsin(a, b) === w && sipsin(b, a) === w, `${sipsin(a, b)}/${sipsin(b, a)}`); }
  }
  // 일지 쌍 블록: 관계명 대조
  if (ctx.brRel && ctx.brChars && /^[자축인묘진사오미신유술해]{2,3}$/.test(ctx.brChars)) {
    const word = { chung: '충', yukhap: '육합', hyeong: '형', samhap: null }[ctx.brRel];
    if (word && ctx.brChars.length === 2) { const rel = branchRelations(ctx.brChars[0], ctx.brChars[1]); push('궁합일지', `${ctx.brChars} ${word}`, rel.some(r => r.startsWith(word)), rel.join('·')); }
  }
  return out;
}

/** 블록 라이브러리 + 도감 본문 전체 */
export function loadTexts({ skipFiles = ['gunghap.json', 'kid.json', 'teachers.json'], onlyFiles = null, pages = true } = {}) {
  const items = [];
  const dir = path.join(ROOT, 'content/blocks');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && (onlyFiles ? onlyFiles.test(f) : !skipFiles.includes(f) && !/^deep-|^sinsal/.test(f)))) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const b of j.blocks || []) items.push({ file: f, key: b.key, basis: b.basis || '', parts: b.parts || [b.text || ''] });
  }
  if (!pages) return items;
  const pdir = path.join(ROOT, 'content/ilju/pages');
  for (const f of fs.readdirSync(pdir).filter(f => f.endsWith('.md'))) {
    const id = f.replace('.md', ''); const il = ILJU60.find(x => ROMA[x[0]] + { 자: 'ja', 축: 'chuk', 인: 'in', 묘: 'myo', 진: 'jin', 사: 'sa', 오: 'o', 미: 'mi', 신: 'sin', 유: 'yu', 술: 'sul', 해: 'hae' }[x[1]] === id);
    items.push({ file: 'ilju/' + f, key: il ? 'ilju.' + il : 'ilju.?' + id, basis: '', parts: [fs.readFileSync(path.join(pdir, f), 'utf8')] });
  }
  return items;
}

export function scan(items) {
  let sentences = 0, claims = 0; const bad = [], unknown = [], byType = {};
  for (const it of items) {
    const ctx = contextOf(it.key);
    const texts = [['basis', it.basis], ...it.parts.map((p, i) => [`p${i + 1}`, p])];
    for (const [where, t] of texts) for (const s of splitSent(t)) {
      sentences++;
      for (const c of claimsOf(s, ctx)) {
        claims++; byType[c.type] = byType[c.type] || { n: 0, bad: 0 }; byType[c.type].n++;
        if (c.ok === false) { byType[c.type].bad++; bad.push({ key: it.key, file: it.file, where, sent: s, ...c }); }
        else if (c.ok === null) unknown.push({ key: it.key, where, sent: s, ...c });
      }
    }
  }
  return { sentences, claims, bad, unknown, byType };
}

/* ======================= 4. CLI ======================= */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
  if (process.argv.includes('--scan')) {
    const r = scan(process.argv.includes('--second') ? loadTexts({ onlyFiles: /^(gunghap|kid|deep-.*|sinsal)\.json$/, pages: false }) : loadTexts());
    const lines = [`문장 ${r.sentences} · 추출 주장 ${r.claims} · 불일치 후보 ${r.bad.length}`, JSON.stringify(r.byType), ''];
    for (const b of r.bad) lines.push(`[${b.type}] ${b.key} ${b.where} | ${b.claim} | 정답 ${b.expect}\n    ${b.sent}`);
    if (process.argv.includes('--unknown')) for (const b of r.unknown) lines.push(`[?${b.type}] ${b.key} ${b.where} | ${b.claim}\n    ${b.sent}`);
    const out = arg('out'); if (out) fs.writeFileSync(out, lines.join('\n')); else console.log(lines.join('\n'));
    if (out) console.log(lines.slice(0, 2).join('\n'));
  } else {
    const errs = await selfCheck();
    console.log(errs.length ? errs.join('\n') : '정답표 = 엔진 표(지장간·십신·12운성·신살) 일치, characters.json 12운성 일치');
    console.log('2027 정미 일간별:', JSON.stringify(SEUN_2027));
    console.log('일지-未:', JSON.stringify(DAYBRANCH_VS_MI));
  }
}
