// 궁합 리포트용: 두 사람의 특징(features) → 궁합 블록 키. 순수 함수.
import { GAN, ZHI, EL, stemEl, sipsinOf, koGan, koZhi, _internal } from './features.js';

const { pairRelations } = _internal;
const mod = (a, n) => ((a % n) + n) % n;
const ST_ORDER = ['신강', '중화', '신약'], LV_ORDER = ['과다', '적정', '부족'];
const YUKHAP_KEY = { 子丑: '자축', 寅亥: '인해', 卯戌: '묘술', 辰酉: '진유', 巳申: '사신', 午未: '오미' };
const CHUNG_KEY = { 子午: '자오', 丑未: '축미', 寅申: '인신', 卯酉: '묘유', 辰戌: '진술', 巳亥: '사해' };
const SAM = { 수: '申子辰', 목: '亥卯未', 화: '寅午戌', 금: '巳酉丑' };
const HY = [['寅巳申', '인사신'], ['丑戌未', '축술미'], ['子卯', '자묘']];
const sortedKey = (map, a, b) => map[a + b] || map[b + a];

export function pairFeatures(fa, fb) {
  const a = fa.dayStem.hanja, b = fb.dayStem.hanja, az = fa.dayBranch.hanja, bz = fb.dayBranch.hanja;
  const [s1, s2] = [a, b].sort((x, y) => GAN.indexOf(x) - GAN.indexOf(y));
  const d = mod(stemEl(b) - stemEl(a), 5);
  const elrel = d === 0 ? { type: 'same' } : d === 1 ? { type: 'gen', giver: 'A' } : d === 4 ? { type: 'gen', giver: 'B' } : d === 2 ? { type: 'ctl', giver: 'A' } : { type: 'ctl', giver: 'B' };

  // 일지끼리
  const br = pairRelations({ pos: 'A', gan: null, zhi: az }, { pos: 'B', gan: null, zhi: bz });
  let branch;
  if (br.some(r => r.type === '충')) branch = 'chung.' + sortedKey(CHUNG_KEY, az, bz);
  else if (br.some(r => r.type === '육합')) branch = 'yukhap.' + sortedKey(YUKHAP_KEY, az, bz);
  else if (br.some(r => r.type === '형')) branch = 'hyeong.' + HY.find(([set]) => set.includes(az) && set.includes(bz))[1];
  else if (az === bz) branch = 'same';
  else { const sam = Object.entries(SAM).find(([, set]) => set.includes(az) && set.includes(bz)); branch = sam ? 'samhap.' + sam[0] : 'none'; }

  // 두 원국 전체의 교차 합·충
  const pa = Object.entries(fa.pillars).filter(([, v]) => v).map(([k, v]) => ({ pos: 'A' + k, gan: v.ganzhi[0], zhi: v.ganzhi[1] }));
  const pb = Object.entries(fb.pillars).filter(([, v]) => v).map(([k, v]) => ({ pos: 'B' + k, gan: v.ganzhi[0], zhi: v.ganzhi[1] }));
  const all = pa.flatMap(x => pb.flatMap(y => pairRelations(x, y)));
  const hap = all.filter(r => /합/.test(r.type)).length, chung = all.filter(r => /충|형/.test(r.type)).length;
  const cross = hap + chung <= 1 ? 'quiet' : hap >= chung + 2 ? 'hapMore' : chung >= hap + 2 ? 'chungMore' : 'balanced';

  const fills = (lack, give) => EL.filter(e => lack.elements[e].level === '부족' && give.elements[e].pct >= 20);
  const yongA = fa.yongsin.eokbu.element === fb.dayStem.element, yongB = fb.yongsin.eokbu.element === fa.dayStem.element;
  const [e1, e2] = [fa.dayStem.element, fb.dayStem.element].sort((x, y) => EL.indexOf(x) - EL.indexOf(y));
  const [t1, t2] = [fa.strength.label, fb.strength.label].sort((x, y) => ST_ORDER.indexOf(x) - ST_ORDER.indexOf(y));
  const [m1, m2] = [fa.wealth.level, fb.wealth.level].sort((x, y) => LV_ORDER.indexOf(x) - LV_ORDER.indexOf(y));
  const fitN = [fa, fb].filter(f => f.seun?.fit === 'fit').length;
  const ganHap = pairRelations({ pos: 'A', gan: a, zhi: null }, { pos: 'B', gan: b, zhi: null }).some(r => r.type === '천간합');
  const tip = ganHap ? 'hap' : branch.startsWith('chung') ? 'chung' : elrel.type;

  return {
    pairKey: `${koGan(s1)}.${koGan(s2)}`, elrel, branch, branchChars: `${koZhi(az)}·${koZhi(bz)}`, cross, crossCount: { hap, chung }, crossList: all,
    roleAtoB: sipsinOf(b, a), roleBtoA: sipsinOf(a, b),   // A가 B에게 어떤 십신인가 / B가 A에게
    fillAfromB: fills(fa, fb), fillBfromA: fills(fb, fa),
    yong: yongA && yongB ? 'mutual' : yongA || yongB ? 'one' : 'none', yongA, yongB,
    talk: `${e1}.${e2}`, conflict: `${t1}.${t2}`, money: `${m1}.${m2}`, y27: fitN === 2 ? 'both' : fitN === 1 ? 'one' : 'none', ganHap, tip,
  };
}
export const _zhi = ZHI;
