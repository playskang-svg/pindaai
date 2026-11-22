// 자미두수 엔진 테스트: node tools/test-ziwei.mjs   (--quick 이면 무작위 표본을 줄인다)
//   A. 공개된 명반 예시 8건 대조(출처는 각 사례의 src)
//   B. 고전 안성 규칙을 이 파일에서 따로 구현해 무작위 출생과 대조(엔진·iztro 와 독립)
//   C. 한국 음력과 중국 음력이 다른 날 출생(2012 윤3월, 2017 윤5월, 초하루가 다른 달, 한국력에만 있는 30일)
//   D. 두 달력이 같은 날은 iztro 원래 결과·운한과 같은지
//   E. 옵션(야자시, 윤달, 성별 없음, 시간 모름, 기준표 밖, 서머타임)
//   F. 이름 매핑표·주성 조합 38종·공궁의 대궁   G. 리포트 키
// 네트워크와 data/kasi 는 필요 없다. iztro 가 명반 하나에 약 30ms 걸려 전체 1~2분.
import { astro } from 'iztro';
import { buildZiwei, ziweiFromClock, daehanAt, yearlyOf, nominalAgeAt, STARS, MAIN_STARS, PALACE_NAMES, HUA_BY_STEM, HUA_TYPES, ZIWEI_CONFIG } from '../src/engine/ziwei.js';
import { solarToLunar, lunarToSolar } from '../src/engine/kasi-lunar.js';
import { ziweiFeatures, ziweiFeaturesOf, ziweiKeyCatalog, ZW_COMBOS, ZW_KEY_PALACES, comboOf } from '../src/report/ziwei-features.js';

const QUICK = process.argv.includes('--quick');
const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
const mod = (a, n) => ((a % n) + n) % n;
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : (fail++, console.log(`실패: ${name}\n   나온 값 ${JSON.stringify(got)}\n   기대 값 ${JSON.stringify(want)}`)); return ok; };
const ok = (name, cond, detail = '') => { cond ? pass++ : (fail++, console.log(`실패: ${name} ${detail}`)); return !!cond; };
const at = (c, branch) => c.palaces.find(p => p.branch === branch);
const P = (c, name) => c.palaces.find(p => p.name === name);
const set = a => [...a].sort();
const posOf = c => { const m = {}; for (const p of c.palaces) for (const s of [...p.major, ...p.minor, ...p.adj, ...p.adjOther]) m[s.ko] = p.branch; return m; };
const allCharts = [];   // F·G 에서 다시 쓴다
const mk = (clock, gender, o) => { const c = ziweiFromClock(clock, gender, o); if (c.ok) allCharts.push(c); return c; };
const fromLunar = (ly, lm, ld, leap, h, gender, o) => { const s = lunarToSolar(ly, lm, ld, leap); return mk({ y: s.y, mo: s.m, d: s.d, h }, gender, o); };
const NOW = new Date('2026-11-22T03:00:00Z');

/* ================= A. 공개 예시 ================= */
console.log('A. 공개된 명반 예시');
{ // A1. 수작업 작성 예제 (다음 카페 "산문과 운문학" 자미두수 명반작성법, 2017-03-03) https://m.cafe.daum.net/1poetry/77UL/857
  const c = fromLunar(1985, 1, 2, false, 4, 'M');
  eq('A1 음력·연간지', [c.lunar.text, c.year.ganzhi, c.hour.ko], ['음력 1985년 1월 2일', '乙丑', '인시']);
  eq('A1 명궁·신궁·오행국', [c.ming.ganzhi, c.shen.branch, c.shen.palace, c.fiveElements.ko], ['戊子', '辰', '관록', '화육국']);
  eq('A1 12궁 천간', ZHI.split('').map(z => at(c, z).stem).join(''), '戊己戊己庚辛壬癸甲乙丙丁');
  eq('A1 12궁 이름', Object.fromEntries(c.palaces.map(p => [p.branch, p.name])), { 寅: '복덕', 卯: '전택', 辰: '관록', 巳: '노복', 午: '천이', 未: '질액', 申: '재백', 酉: '자녀', 戌: '부처', 亥: '형제', 子: '명궁', 丑: '부모' });
  eq('A1 14주성', Object.fromEntries(c.palaces.map(p => [p.branch, set(p.major.map(s => s.ko))])),
    { 寅: ['무곡', '천상'], 卯: ['천량', '태양'], 辰: ['칠살'], 巳: ['천기'], 午: ['자미'], 未: [], 申: ['파군'], 酉: [], 戌: ['염정', '천부'], 亥: ['태음'], 子: ['탐랑'], 丑: ['거문', '천동'] });
  const pos = posOf(c);
  eq('A1 보좌·살성 14', Object.fromEntries(['좌보', '우필', '천괴', '천월', '문창', '문곡', '녹존', '천마', '경양', '타라', '화성', '영성', '지공', '지겁'].map(k => [k, pos[k]])),
    { 좌보: '辰', 우필: '戌', 천괴: '子', 천월: '申', 문창: '申', 문곡: '午', 녹존: '卯', 천마: '亥', 경양: '辰', 타라: '寅', 화성: '巳', 영성: '子', 지공: '酉', 지겁: '丑' });
  eq('A1 생년 사화(乙: 기·량·자·월)', HUA_TYPES.map(t => `${c.hua[t].star}@${c.hua[t].palace}`), ['천기@노복', '천량@전택', '자미@천이', '태음@형제']);
  eq('A1 대한(음남 역행, 화육국 6세 시작)', [c.daehan.direction, ...c.daehan.list.slice(0, 9).map(x => `${x.from}~${x.to} ${x.palace}`)],
    ['역행', '6~15 명궁', '16~25 형제', '26~35 부처', '36~45 자녀', '46~55 재백', '56~65 질액', '66~75 천이', '76~85 노복', '86~95 관록']);
}
{ // A2. 소울문 블로그 예시 명반(1994-03-08 사시 여성, 2026-10-22) https://m.blog.naver.com/waglos/224449673554
  const c = mk({ y: 1994, mo: 3, d: 8, h: 10 }, 'F');
  eq('A2 명궁 계유·천부·문곡, 금사국', [c.ming.ganzhi, P(c, '명궁').major.map(s => s.ko), P(c, '명궁').minor.map(s => s.ko).includes('문곡'), c.fiveElements.ko], ['癸酉', ['천부'], true, '금사국']);
  eq('A2 신궁=부처궁(자미·파군, 천월, 파군 화권)', [c.shen.palace, set(P(c, '부처').major.map(s => s.ko)), P(c, '부처').minor.map(s => s.ko).includes('천월'), P(c, '부처').hua], ['부처', ['자미', '파군'], true, [{ type: '권', star: '파군' }]]);
  eq('A2 재백궁 기사 공궁 → 복덕궁 염정·탐랑을 빌림, 문창', [P(c, '재백').ganzhi, P(c, '재백').empty, set(P(c, '재백').borrowed.map(s => s.ko)), P(c, '재백').minor.map(s => s.ko)], ['己巳', true, ['염정', '탐랑'], ['문창']]);
  eq('A2 형제궁 임신 공궁 → 노복궁 천동·천량, 천마·영성', [P(c, '형제').ganzhi, P(c, '형제').empty, set(P(c, '형제').borrowed.map(s => s.ko)), set(P(c, '형제').minor.map(s => s.ko))], ['壬申', true, ['천동', '천량'], ['영성', '천마']]);
  eq('A2 생년 사화(甲)', HUA_TYPES.map(t => `${c.hua[t].star}@${c.hua[t].palace}`), ['염정@복덕', '파군@부처', '무곡@천이', '태양@질액']);
  eq('A2 명주·신주', [c.mingZhu.ko, c.shenZhu.ko], ['문곡', '문창']);
}
{ // A3. GuanXiang(ba-zi.ai) 예시 명반(1990-06-15 12:00 남성, Asia/Taipei 현지 시각) https://www.ba-zi.ai/ko/blog/how-to-read-zi-wei-dou-shu-chart
  const c = buildZiwei({ y: 1990, mo: 6, d: 15, h: 12, mi: 0 }, { gender: 'M', zone: 'Asia/Taipei', now: NOW }); allCharts.push(c);
  const want = {   // 지지: [궁, 천간, 주성(이름:밝기[:사화]), 보좌·살성, 사이트에 적힌 잡요, 대한 시작]
    寅: ['복덕', '戊', ['탐랑:평'], [], ['천주', '비렴'], 26], 卯: ['전택', '己', ['거문:묘', '천기:왕'], [], ['천희', '함지', '천덕'], 36],
    辰: ['관록', '庚', ['천상:득', '자미:득'], ['문창'], ['봉각', '과숙', '연해'], 46], 巳: ['노복', '辛', ['천량:함'], ['지겁', '지공'], ['천요', '천무', '파쇄', '천상(天傷)'], 56],
    午: ['천이', '壬', ['칠살:왕'], ['우필'], ['삼태', '천재', '천수', '천복', '음살'], 66], 未: ['질액', '癸', [], ['화성', '천월', '타라'], ['천귀', '천월(天月)', '천공', '천사'], 76],
    申: ['재백', '甲', ['염정:묘'], ['녹존', '천마', '좌보'], ['팔좌', '봉고', '고진'], 86], 酉: ['자녀', '乙', [], ['영성', '경양'], ['홍란'], 96],
    戌: ['부처', '丙', ['파군:왕'], ['문곡'], ['용지', '화개'], 106], 亥: ['형제', '丁', ['천동:묘:기'], [], ['천관', '월덕'], 116],
    子: ['명궁', '戊', ['천부:묘', '무곡:왕:권'], [], ['해신', '태보', '천곡', '천허'], 6], 丑: ['부모', '己', ['태양:불:록', '태음:묘:과'], ['천괴'], ['은광', '천형'], 16],
  };
  eq('A3 음력·오행국·명주·신주·신궁', [c.lunar.text, c.fiveElements.ko, c.mingZhu.ko, c.shenZhu.ko, c.shen.palace], ['음력 1990년 5월 23일', '화육국', '탐랑', '화성', '명궁']);
  for (const [z, [name, stem, major, minor, adj, from]] of Object.entries(want)) {
    const p = at(c, z);
    eq(`A3 ${z}궁 ${name}`, [p.name, p.stem, set(p.major.map(s => [s.ko, s.bright, s.hua].filter(Boolean).join(':'))), set(p.minor.map(s => s.ko)), p.daehan.from], [name, stem, set(major), set(minor), from]);
    const have = [...p.adj, ...p.adjOther].map(s => s.ko);
    ok(`A3 ${z}궁 잡요`, adj.every(a => have.includes(a)), `사이트 ${adj.join(' ')} / 엔진 ${have.join(' ')}`);
  }
  eq('A3 현재 대한(2026-11): 36~45세 전택궁', [c.current.from, c.current.to, c.current.palace, c.current.age], [36, 45, '전택', 37]);
}
{ // A4. kaucim.ai 예시 명반(1990-07-15 14:30 남성, 한국 음력 윤5월 23일 미시) https://www.kaucim.ai/ko/ziwei
  const c = buildZiwei({ y: 1990, mo: 7, d: 15, h: 14, mi: 30 }, { gender: 'M', now: NOW }); allCharts.push(c);
  eq('A4 음력 윤5월 23일 → 6월로 계산, 미시', [c.lunar.text, c.monthUsed, c.hour.ko], ['음력 1990년 윤5월 23일', 6, '미시']);
  eq('A4 12궁 간지·주성·사화', Object.fromEntries(c.palaces.map(p => [p.name, [p.ganzhi, ...set(p.major.map(s => s.ko + (s.hua ? `(화${s.hua})` : '')))]])), {
    복덕: ['戊寅', '탐랑'], 전택: ['己卯', '거문', '천기'], 관록: ['庚辰', '자미', '천상'], 노복: ['辛巳', '천량'], 천이: ['壬午', '칠살'], 질액: ['癸未'], 재백: ['甲申', '염정'], 자녀: ['乙酉'],
    부처: ['丙戌', '파군'], 형제: ['丁亥', '천동(화기)'], 명궁: ['戊子', '무곡(화권)', '천부'], 부모: ['己丑', '태양(화록)', '태음(화과)'] });
  eq('A4 오행국·명주·신주', [c.fiveElements.ko, c.mingZhu.ko, c.shenZhu.ko], ['화육국', '탐랑', '화성']);
}
{ // A5. iztro 공식 문서 예제 astro.bySolar('2000-8-16', 2, '女') https://docs.iztro.com/quick-start
  const c = mk({ y: 2000, mo: 8, d: 16, h: 4 }, 'F');
  eq('A5 음력·연간지·명궁 午·신궁 戌·木三局·命主 破军·身主 文昌', [c.lunar.text, c.year.ganzhi, c.ming.branch, c.shen.branch, c.fiveElements.hanja, c.mingZhu.ko, c.shenZhu.ko], ['음력 2000년 7월 17일', '庚辰', '午', '戌', '木三局', '파군', '문창']);
  eq('A5 재백궁 戊寅 武曲(得)·天相(庙)·天马', [P(c, '재백').ganzhi, set(P(c, '재백').major.map(s => `${s.ko}:${s.bright}`)), P(c, '재백').minor.map(s => s.ko)], ['戊寅', ['무곡:득', '천상:묘'], ['천마']]);
}
{ // A6. 한국명리학회 카페 "자미두수 기본명반" 예1 (辛亥년 음력 7월 1일 巳시, 2005-06-02) https://m.cafe.daum.net/sajuhost/CH0/18
  const c = fromLunar(1971, 7, 1, false, 10, null);
  const pos = posOf(c);
  eq('A6 명궁 卯·신궁 丑·목삼국·자미 辰', [c.year.ganzhi, c.ming.branch, c.shen.branch, c.fiveElements.ko, pos.자미], ['辛亥', '卯', '丑', '목삼국', '辰']);
  eq('A6 좌보 戌·우필 辰·삼태 戌·팔좌 辰·화성 寅·영성 卯', [pos.좌보, pos.우필, pos.삼태, pos.팔좌, pos.화성, pos.영성], ['戌', '辰', '戌', '辰', '寅', '卯']);
  ok('A6 절로공망 巳궁', pos.절로 === '巳' || pos.공망 === '巳', `절로 ${pos.절로} 공망 ${pos.공망}`);
  eq('A6 순공 卯궁', pos.순공, '卯');
}
{ // A7. 플러스자미두수 "기본 명반 작성하기" 예제(양력 1962-06-08 15:16 남, 2024-02-23) http://jami.sajuplus.net/?acmode=b_s&cstyle=4&curjong=jami002001&no=68499
  // 이 출처는 15:16 을 미시로 본다(시진 경계를 30분 늦춘 한국식 보정 = 경도 보정). 엔진에서는 solarTime:'mean' 옵션이 같은 보정이고, 기본값(보정 없음)으로는 신시다
  const c = buildZiwei({ y: 1962, mo: 6, d: 8, h: 15, mi: 16 }, { gender: 'M', now: NOW, solarTime: 'mean' }); allCharts.push(c);
  eq('A7 음력 1962-5-7 임인년 미시, 인궁 천간 壬, 명궁 亥, 신궁 丑', [c.lunar.text, c.year.ganzhi, c.hour.ko, at(c, '寅').stem, c.ming.branch, c.shen.branch], ['음력 1962년 5월 7일', '壬寅', '미시', '壬', '亥', '丑']);
  // 같은 예제의 뒤 글 "명반작성(3) 보좌성·사화 배치"(2024-02-25): 천량 미궁 화록, 자미 인궁 화권, 좌보 신궁 화과, 무곡 술궁 화기, 녹존 해궁 http://jami.sajuplus.net/?acmode=b_s&cstyle=4&curjong=jami002001&no=68521
  eq('A7 사화(壬)와 녹존 위치', [HUA_TYPES.map(t => `${c.hua[t].star}@${c.hua[t].branch}`), posOf(c).녹존], [['천량@未', '자미@寅', '좌보@申', '무곡@戌'], '亥']);
  const d = buildZiwei({ y: 1962, mo: 6, d: 8, h: 15, mi: 16 }, { gender: 'M', now: NOW }); allCharts.push(d);
  eq('A7 기본값(시진 보정 없음)으로는 15:16 이 신시 → 명궁 戌', [d.hour.ko, d.ming.branch], ['신시', '戌']);
}
{ // A8. 네이버 블로그 "자미두수 명반배치법 기초1" 예제(음력 2010년 경인년 7월 사시 남, 2024-04-06) https://blog.naver.com/PostView.naver?blogId=okooi2768&logNo=223405907966
  const c = fromLunar(2010, 7, 10, false, 10, 'M');
  eq('A8 명궁 卯, 신궁 丑, 인궁 천간 戊', [c.year.ganzhi, c.ming.branch, c.shen.branch, at(c, '寅').stem], ['庚寅', '卯', '丑', '戊']);
}

/* ================= B. 고전 규칙 독립 구현 ================= */
// 규칙 출처: A1·A6 의 명반 작성법 글(명궁·신궁, 월두법, 납음 오행국표, 자미 공식, 14주성 순서, 보좌·살성 표, 십간 사화표, 대한)
const NAYIN = [[4, 2, 6, 4, 2, 6], [2, 6, 5, 2, 6, 5], [6, 5, 3, 6, 5, 3], [5, 3, 4, 5, 3, 4], [3, 4, 2, 3, 4, 2]];   // 명궁 천간(갑을·병정·무기·경신·임계) × 지지(자축·인묘·진사·오미·신유·술해) → 국수
function classic({ yearGz, month, day, hour, gender }) {
  const ys = GAN.indexOf(yearGz[0]), yb = ZHI.indexOf(yearGz[1]), B = i => ZHI[mod(i, 12)];
  const ming = mod(2 + (month - 1) - hour, 12), shen = mod(2 + (month - 1) + hour, 12);
  const yinStem = [2, 4, 6, 8, 0][ys % 5];   // 월두법: 갑기 丙寅, 을경 戊寅, 병신 庚寅, 정임 壬寅, 무계 甲寅
  const stems = {}; for (let b = 0; b < 12; b++) stems[ZHI[b]] = GAN[mod(yinStem + mod(b - 2, 12), 10)];
  const ju = NAYIN[GAN.indexOf(stems[ZHI[ming]]) >> 1][ming >> 1];
  let k = 0; while ((day + k) % ju) k++;
  const zw = mod(2 + (day + k) / ju - 1 + (k % 2 ? -k : k), 12), tf = mod(4 - zw, 12);
  const lu = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0][ys];
  const [kui, yue] = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [6, 2], [3, 5], [3, 5]][ys];
  const tri = yb % 4;   // 0 申子辰, 1 巳酉丑, 2 寅午戌, 3 亥卯未
  const pos = {
    자미: B(zw), 천기: B(zw - 1), 태양: B(zw - 3), 무곡: B(zw - 4), 천동: B(zw - 5), 염정: B(zw - 8),
    천부: B(tf), 태음: B(tf + 1), 탐랑: B(tf + 2), 거문: B(tf + 3), 천상: B(tf + 4), 천량: B(tf + 5), 칠살: B(tf + 6), 파군: B(tf + 10),
    좌보: B(4 + month - 1), 우필: B(10 - (month - 1)), 문창: B(10 - hour), 문곡: B(4 + hour), 천괴: B(kui), 천월: B(yue),
    녹존: B(lu), 경양: B(lu + 1), 타라: B(lu - 1), 천마: B([2, 11, 8, 5][tri]),
    화성: B([2, 3, 1, 9][tri] + hour), 영성: B([10, 10, 3, 10][tri] + hour), 지겁: B(11 + hour), 지공: B(11 - hour),
  };
  const hua = HUA_TYPES.map((t, i) => `${t}:${HUA_BY_STEM[yearGz[0]][i]}@${pos[HUA_BY_STEM[yearGz[0]][i]]}`);
  const dir = gender ? ((gender === 'M') === (ys % 2 === 0) ? 1 : -1) : 0, daehan = {};
  if (dir) for (let i = 0; i < 12; i++) daehan[B(ming + dir * i)] = ju + 10 * i;
  return { ming: ZHI[ming], shen: ZHI[shen], stems, ju, pos, hua, daehan };
}
// 엔진이 써야 할 입력을 천문연 음력에서 직접 뽑는다(엔진 내부 값을 쓰지 않음)
function expectInput(clock, o = {}) {
  let ms = Date.UTC(clock.y, clock.mo - 1, clock.d);
  if (clock.h === 23 && o.ziMode !== 'same') ms += 864e5;
  const t = new Date(ms), l = solarToLunar(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  if (!l) return null;
  const yi = mod(l.year - 4, 60);
  const next = l.leap && (o.leapMode === 'next' || (o.leapMode !== 'same' && l.day > 15));
  return { lunar: l, yearGz: GAN[yi % 10] + ZHI[yi % 12], month: next ? l.month % 12 + 1 : l.month, day: l.day, hour: Math.floor((clock.h + 1) / 2) % 12 };
}
function sameAsClassic(tag, c, clock, gender, o) {
  const x = expectInput(clock, o), k = classic({ ...x, gender }), pos = posOf(c);
  const got = {
    year: c.year.ganzhi, ming: c.ming.branch, shen: c.shen.branch, stems: Object.fromEntries(c.palaces.map(p => [p.branch, p.stem])), ju: c.fiveElements.number,
    pos: Object.fromEntries(Object.keys(k.pos).map(n => [n, pos[n]])), hua: HUA_TYPES.map(t => `${t}:${c.hua[t].star}@${c.hua[t].branch}`),
    marks: set(c.palaces.flatMap(p => p.hua.map(h => `${h.type}:${h.star}@${p.branch}`))), daehan: gender ? Object.fromEntries(c.palaces.map(p => [p.branch, p.daehan.from])) : {},
  };
  const want = { year: x.yearGz, ming: k.ming, shen: k.shen, stems: Object.fromEntries(c.palaces.map(p => [p.branch, k.stems[p.branch]])), ju: k.ju, pos: k.pos, hua: k.hua, marks: set(k.hua), daehan: Object.fromEntries(c.palaces.map(p => [p.branch, k.daehan[p.branch]]).filter(e => e[1] !== undefined)) };
  return eq(tag, got, want);
}
let seed = 20261122; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const randClock = (y0 = 1900, y1 = 2050) => { const t = new Date(Date.UTC(y0, 1, 1) + Math.floor(rnd() * (Date.UTC(y1, 10, 1) - Date.UTC(y0, 1, 1)))); return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: Math.floor(rnd() * 24) }; };
{
  const N = QUICK ? 150 : 800; let good = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const clock = randClock(), gender = ['M', 'F', null][Math.floor(rnd() * 3)];
    const o = i % 10 === 0 ? { leapMode: ['same', 'next'][i % 20 ? 0 : 1] } : i % 7 === 0 ? { ziMode: 'same' } : {};
    if (sameAsClassic(`B 무작위 ${JSON.stringify(clock)} ${gender} ${JSON.stringify(o)}`, mk(clock, gender, o), clock, gender, o)) good++;
  }
  console.log(`B. 고전 규칙 독립 구현과 무작위 ${N}건 대조(명궁·신궁·궁간·오행국·14주성·보좌살성 14·사화·대한): 일치 ${good} (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
}

/* ================= C. 한국 음력 ≠ 중국 음력 ================= */
const chineseOf = (clock, gender) => astro.withOptions({ type: 'solar', dateStr: `${clock.y}-${clock.mo}-${clock.d}`, timeIndex: Math.floor((clock.h + 1) / 2) % 12, gender: gender === 'F' ? '女' : '男', fixLeap: true, language: 'zh-CN', config: ZIWEI_CONFIG });
const cnMajors = z => Object.fromEntries(z.palaces.map(p => [p.earthlyBranch, set(p.majorStars.map(s => s.name))]));
const STAR_CN = Object.fromEntries(STARS.map(s => [s.ko, s.cn]));
const koMajorsAsCn = c => Object.fromEntries(c.palaces.map(p => [p.branch, set(p.major.map(s => STAR_CN[s.ko]))]));
{
  console.log('C. 한국 음력과 중국 음력이 다른 날');
  const cases = [   // [양력, 시, 한국 음력(천문연), 엔진이 쓸 월, 중국 음력, iztro 원래 결과와 달라야 하는가]
    ['2012-05-01', 10, [2012, 3, 11, true], 3, [2012, 4, 11, false], true],    // 한국 윤3월 11일 → 3월 / 중국 4월
    ['2012-05-10', 10, [2012, 3, 20, true], 4, [2012, 4, 20, false], false],   // 한국 윤3월 20일 → 4월 / 중국 4월 (우연히 같음)
    ['2012-06-10', 10, [2012, 4, 21, false], 4, [2012, 4, 21, true], true],    // 한국 4월 / 중국 윤4월 21일 → 5월
    ['2017-07-01', 8, [2017, 5, 8, true], 5, [2017, 6, 8, false], true],       // 한국 윤5월 8일 → 5월 / 중국 6월
    ['2017-08-10', 8, [2017, 6, 19, false], 6, [2017, 6, 19, true], true],     // 한국 6월 / 중국 윤6월 19일 → 7월
    ['1997-02-07', 9, [1996, 12, 30, false], 12, [1997, 1, 1, false], true],   // 한국 섣달 그믐(丙子년) / 중국 설날(丁丑년)
    ['1997-02-20', 9, [1997, 1, 13, false], 1, [1997, 1, 14, false], true],    // 초하루가 하루 다른 달
    ['1988-02-17', 12, [1987, 12, 30, false], 12, [1988, 1, 1, false], true],
    ['2027-02-06', 6, [2026, 12, 30, false], 12, [2027, 1, 1, false], true],
    ['2020-03-10', 15, [2020, 2, 16, false], 2, [2020, 2, 17, false], true],
  ];
  let differ = 0;
  for (const [date, h, kl, month, cl, mustDiffer] of cases) {
    const [y, mo, d] = date.split('-').map(Number), clock = { y, mo, d, h };
    const c = mk(clock, 'M'), z = chineseOf(clock, 'M'), zl = z.rawDates.lunarDate;
    eq(`C ${date} 한국 음력(천문연)`, [c.lunar.year, c.lunar.month, c.lunar.day, c.lunar.leap, c.monthUsed, c.lunar.source], [...kl, month, 'kasi']);
    eq(`C ${date} 중국 음력(iztro 원래 입력)`, [zl.lunarYear, zl.lunarMonth, zl.lunarDay, !!zl.isLeap], cl);
    sameAsClassic(`C ${date} 한국 음력 기준 명반 = 고전 규칙`, c, clock, 'M', {});
    const same = JSON.stringify(koMajorsAsCn(c)) === JSON.stringify(cnMajors(z)) && c.ming.branch === z.earthlyBranchOfSoulPalace && c.year.ganzhi === z.rawDates.chineseDate.yearly.join('');
    if (!same) differ++;
    ok(`C ${date} iztro 원래 결과와 ${mustDiffer ? '달라야' : '같아야'} 함`, same !== mustDiffer, `명궁 ${c.ming.branch}/${z.earthlyBranchOfSoulPalace} 연간지 ${c.year.ganzhi}/${z.rawDates.chineseDate.yearly.join('')}`);
    const cc = mk(clock, 'M', { calendar: 'chinese' });
    eq(`C ${date} calendar:'chinese' 옵션은 iztro 원래 결과`, [koMajorsAsCn(cc), cc.ming.branch, cc.lunar.source], [cnMajors(z), z.earthlyBranchOfSoulPalace, 'chinese']);
  }
  console.log(`   ${cases.length}건 중 iztro 원래 결과(중국 음력)와 명궁·주성·연간지가 달라지는 것 ${differ}건`);
  eq('C 1997-02-07: 한국 음력 丙子년 12월 30일은 중국 음력에 없어 다른 해로 대신 배치', [mk({ y: 1997, mo: 2, d: 7, h: 9 }, 'M').rules.proxyYear !== null, mk({ y: 1997, mo: 2, d: 20, h: 9 }, 'M').rules.proxyYear], [true, null]);
  // 한국 음력 30일 전수: 중국 음력에 없는 날이어도 명반이 서고 고전 규칙과 같은지
  let n30 = 0, proxied = 0, bad = 0; const t0 = Date.now(), step = QUICK ? 9 : 1; let idx = 0;
  for (let t = Date.UTC(1900, 1, 1); t <= Date.UTC(2050, 10, 30); t += 864e5) {
    const dt = new Date(t), l = solarToLunar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    if (!l || l.day !== 30 || idx++ % step) continue;
    const clock = { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate(), h: 10 }, g = n30 % 2 ? 'F' : 'M';
    n30++;
    let c; try { c = mk(clock, g); } catch (e) { bad++; console.log('   오류', JSON.stringify(clock), e.message); continue; }
    if (c.rules.proxyYear) proxied++;
    if (!sameAsClassic(`C 음력 30일 ${JSON.stringify(clock)}`, c, clock, g, {})) bad++;
  }
  ok('C 한국 음력 30일 출생 전수', bad === 0, `오류 ${bad}`);
  // 다른 해로 대신 배치해도 되는 근거: 본명반은 (연간지, 월, 일, 시, 성별)로만 정해진다. 60년 떨어진 같은 음력 월·일의 명반이 잡요·12신까지 같은지
  const lunarChart = (y, m, d, ti, g) => astro.withOptions({ type: 'lunar', dateStr: `${y}-${m}-${d}`, timeIndex: ti, gender: g, isLeapMonth: false, fixLeap: true, language: 'zh-CN', config: ZIWEI_CONFIG });
  const natal = z => JSON.stringify([z.fiveElementsClass, z.soul, z.body, z.palaces.map(p => [p.name, p.heavenlyStem + p.earthlyBranch, !!p.isBodyPalace, set(p.majorStars.map(s => [s.name, s.brightness, s.mutagen].join('/'))), set(p.minorStars.map(s => [s.name, s.brightness, s.mutagen].join('/'))), set(p.adjectiveStars.map(s => s.name)), p.changsheng12, p.boshi12, p.jiangqian12, p.suiqian12, p.decadal.range])]);
  let inv = 0, invGood = 0;
  while (inv < (QUICK ? 10 : 40)) {
    const y = 1900 + Math.floor(rnd() * 90), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 29), ti = Math.floor(rnd() * 12), g = rnd() < 0.5 ? '男' : '女';
    let a, b; try { a = lunarChart(y, m, d, ti, g); b = lunarChart(y + 60, m, d, ti, g); } catch { continue; }
    if ([a, b].some(z => z.rawDates.lunarDate.lunarMonth !== m || z.rawDates.lunarDate.lunarDay !== d || z.rawDates.lunarDate.isLeap)) continue;
    inv++; if (natal(a) === natal(b)) invGood++;
  }
  eq('C 본명반은 연간지·월·일·시·성별로만 정해진다(60년 떨어진 같은 음력 날짜의 명반이 잡요·12신·대한까지 같음)', invGood, inv);
  console.log(`   한국 음력 30일 ${n30}일(1900~2050${QUICK ? ', 9분의 1 표본' : ''}) 전부 계산됨. 그중 중국 음력에 없는 날 ${proxied}일은 간지가 같은 다른 해로 배치 (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
}

/* ================= D. 달력이 같은 날은 iztro 원래 결과와 같다 ================= */
{
  const N = QUICK ? 60 : 250; let n = 0, good = 0, hz = 0, hzGood = 0, skipped = 0;
  const flat = (name, bright, hua) => [STAR_CN[name] || name, bright || '', hua || ''].join('/');
  const BR = { 묘: '庙', 왕: '旺', 득: '得', 리: '利', 평: '平', 불: '不', 함: '陷' }, HU = { 록: '禄', 권: '权', 과: '科', 기: '忌' };
  while (n < N) {
    const clock = randClock(1901, 2040); if (clock.h === 23) continue;
    const gender = rnd() < 0.5 ? 'M' : 'F', z = chineseOf(clock, gender), zl = z.rawDates.lunarDate, kl = solarToLunar(clock.y, clock.mo, clock.d);
    if (!kl || kl.year !== zl.lunarYear || kl.month !== zl.lunarMonth || kl.day !== zl.lunarDay || !!kl.leap !== !!zl.isLeap) { skipped++; continue; }
    n++;
    const c = mk(clock, gender);
    const a = c.palaces.map(p => [p.branch, p.stem, p.name, set(p.major.map(s => flat(s.ko, BR[s.bright], HU[s.hua]))), set(p.minor.map(s => flat(s.ko, BR[s.bright], HU[s.hua]))), set([...p.adj, ...p.adjOther].map(s => STAR_CN[s.ko])), p.daehan.from, p.daehan.to, p.isShen]);
    const PN = { 命宫: '명궁', 兄弟: '형제', 夫妻: '부처', 子女: '자녀', 财帛: '재백', 疾厄: '질액', 迁移: '천이', 仆役: '노복', 官禄: '관록', 田宅: '전택', 福德: '복덕', 父母: '부모' };
    const b = z.palaces.map(p => [p.earthlyBranch, p.heavenlyStem, PN[p.name], set(p.majorStars.map(s => [s.name, s.brightness || '', s.mutagen || ''].join('/'))), set(p.minorStars.map(s => [s.name, s.brightness || '', s.mutagen || ''].join('/'))), set(p.adjectiveStars.map(s => s.name)), p.decadal.range[0], p.decadal.range[1], !!p.isBodyPalace]);
    if (eq(`D 본명반 ${JSON.stringify(clock)} ${gender}`, [a, c.fiveElements.hanja, STAR_CN[c.mingZhu.ko], STAR_CN[c.shenZhu.ko]], [b, z.fiveElementsClass, z.soul, z.body])) good++;
    // 운한: 출생 뒤 임의의 해 7월 1일(음력 설·입춘과 먼 날)로 iztro horoscope 와 비교
    const year = clock.y + 8 + Math.floor(rnd() * 70); if (year > 2049) continue;
    const when = new Date(year, 6, 1, 12, 0, 0), h = z.horoscope(when);
    const whenKst = new Date(Date.UTC(year, 6, 1, 3)), cur = daehanAt(c, whenKst), yr = yearlyOf(c, nominalAgeAt(c, whenKst).lunarYear);
    hz++;
    const got = [cur.age, cur.palace, cur.ganzhi, HUA_TYPES.map(t => STAR_CN[cur.hua[t].star]), yr.ming.palace, yr.ganzhi, HUA_TYPES.map(t => STAR_CN[yr.hua[t].star])];
    const want = [h.age.nominalAge, PN[z.palaces[h.decadal.index].name], h.decadal.heavenlyStem + h.decadal.earthlyBranch, h.decadal.mutagen, PN[z.palaces[h.yearly.index].name], h.yearly.heavenlyStem + h.yearly.earthlyBranch, h.yearly.mutagen];
    if (eq(`D 운한 ${JSON.stringify(clock)} ${gender} ${year}`, got, want)) hzGood++;
  }
  console.log(`D. 두 달력이 같은 날 ${N}건: 본명반(주성·보좌·잡요·밝기·사화·대한 범위)이 iztro 원래 결과와 일치 ${good}, 대한·유년(세는 나이·궁·간지·사화) iztro 운한과 일치 ${hzGood}/${hz} (무작위 중 달력이 달라 건너뛴 날 ${skipped})`);
}

/* ================= E. 옵션 ================= */
console.log('E. 옵션·경계');
{
  const a = mk({ y: 1990, mo: 3, d: 15, h: 23 }, 'M'), b = mk({ y: 1990, mo: 3, d: 15, h: 23 }, 'M', { ziMode: 'same' }), n = mk({ y: 1990, mo: 3, d: 16, h: 0 }, 'M');
  eq('E 23시대 기본: 다음 날 자시(= 다음 날 0시와 같은 명반)', [a.solar, a.hour.ko, a.lateZi, JSON.stringify(a.palaces)], [{ y: 1990, mo: 3, d: 16 }, '자시', true, JSON.stringify(n.palaces)]);
  eq('E 23시대 ziMode same: 당일 자시', [b.solar, b.hour.ko, b.lunar.day], [{ y: 1990, mo: 3, d: 15 }, '자시', a.lunar.day - 1]);
  let t = Date.UTC(1990, 2, 1), l; do { t += 864e5; const d = new Date(t); l = solarToLunar(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); } while (l.day !== l.monthDays);
  const d = new Date(t), e = mk({ y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: 23 }, 'F');
  eq(`E 음력 그믐(${l.month}월 ${l.day}일) 23시대 → 다음 달 1일 자시`, [e.lunar.month, e.lunar.day, e.monthUsed], [l.month % 12 + 1, 1, l.month % 12 + 1]);
  eq('E 윤달 옵션(2012 윤3월 20일): split 4월, same 3월, next 4월', ['split', 'same', 'next'].map(m => mk({ y: 2012, mo: 5, d: 10, h: 10 }, 'M', { leapMode: m }).monthUsed), [4, 3, 4]);
  eq('E 윤달 옵션(2012 윤3월 11일): split 3월, same 3월, next 4월', ['split', 'same', 'next'].map(m => mk({ y: 2012, mo: 5, d: 1, h: 10 }, 'M', { leapMode: m }).monthUsed), [3, 3, 4]);
  const m = mk({ y: 1985, mo: 7, d: 7, h: 9 }, 'M'), f = mk({ y: 1985, mo: 7, d: 7, h: 9 }, 'F'), u = mk({ y: 1985, mo: 7, d: 7, h: 9 }, null);
  const stars = c => JSON.stringify(c.palaces.map(p => [p.name, p.major, p.minor, p.adj, p.adjOther, p.hua]));
  eq('E 성별에 따라 별 배치는 같고 대한 방향만 반대', [stars(m) === stars(f), stars(m) === stars(u), m.daehan.direction, f.daehan.direction], [true, true, '역행', '순행']);
  eq('E 성별 없음: 대한 없음, 안내', [u.daehan, u.palaces[0].daehan, daehanAt(u, NOW), u.notes.some(x => x.includes('성별'))], [null, null, null, true]);
  eq('E 시간 모름', [buildZiwei({ y: 1990, mo: 5, d: 5, hasTime: false }, { gender: 'M' }), ziweiFromClock({ y: 1990, mo: 5, d: 5 }, 'M')], [{ ok: false, reason: 'no_time' }, { ok: false, reason: 'no_time' }]);
  const old = mk({ y: 1900, mo: 1, d: 15, h: 9 }, 'M');
  eq('E 기준표 밖(1900-01-15): 중국 음력으로 계산하고 안내', [old.ok, old.lunar.source, old.lunar.year, old.notes.some(x => x.includes('기준표'))], [true, 'chinese', 1899, true]);
  const dst = buildZiwei({ y: 1988, mo: 7, d: 15, h: 0, mi: 30 }, { gender: 'F', now: NOW }); allCharts.push(dst);
  eq('E 서머타임 1988-07-15 00:30 → 표준시 7월 14일 23:30 → 다음 날(15일) 자시', [dst.clock.d, dst.clock.h, dst.solar.d, dst.hour.ko, dst.time.shiftMinutes], [14, 23, 15, '자시', -60]);
  const solar = buildZiwei({ y: 2000, mo: 6, d: 15, h: 13, mi: 20 }, { gender: 'M', solarTime: 'mean', now: NOW }); allCharts.push(solar);
  eq('E 진태양시 옵션: 13:20 → 12:47 오시', [solar.clock.h, solar.hour.ko], [12, '오시']);
  // 23시대: 월말·윤달이 아니면 iztro 원래 방식(timeIndex 12 = 만자시를 다음 날로)과 같은 명반이어야 한다
  let n23 = 0, same23 = 0;
  while (n23 < (QUICK ? 10 : 40)) {
    const clock = { ...randClock(1901, 2040), h: 23 };
    const kl = solarToLunar(clock.y, clock.mo, clock.d), zl = chineseOf({ ...clock, h: 10 }, 'M').rawDates.lunarDate;
    if (!kl || kl.leap || zl.isLeap || kl.day >= 29 || kl.year !== zl.lunarYear || kl.month !== zl.lunarMonth || kl.day !== zl.lunarDay) continue;
    n23++;
    const z = astro.withOptions({ type: 'solar', dateStr: `${clock.y}-${clock.mo}-${clock.d}`, timeIndex: 12, gender: '男', fixLeap: true, language: 'zh-CN', config: ZIWEI_CONFIG }), c23 = mk(clock, 'M');
    const rest = JSON.stringify(c23.palaces.map(p => set([...p.minor, ...p.adj, ...p.adjOther].map(s => STAR_CN[s.ko])))) === JSON.stringify(z.palaces.map(p => set([...p.minorStars, ...p.adjectiveStars].map(s => s.name))));
    if (rest && JSON.stringify(koMajorsAsCn(c23)) === JSON.stringify(cnMajors(z)) && c23.ming.branch === z.earthlyBranchOfSoulPalace) same23++;
  }
  eq('E 23시대(월말·윤달 아님)는 iztro 원래 방식과 같은 명반', same23, n23);
  // 유년
  const c = buildZiwei({ y: 1990, mo: 6, d: 15, h: 12, mi: 0 }, { gender: 'M', now: NOW });
  eq('E 2027 유년(丁未): 유년 명궁 未궁 = 질액궁, 사화 태음록·천동권·천기과·거문기', [c.yearly.ganzhi, c.yearly.ming.palace, c.yearly.age, c.yearly.startSolar, HUA_TYPES.map(t => `${c.yearly.hua[t].star}@${c.yearly.hua[t].palace}`)],
    ['丁未', '질액', 38, '2027-02-07', ['태음@부모', '천동@형제', '천기@전택', '거문@전택']]);
  eq('E 세는 나이는 음력 설(한국 음력)에 바뀐다: 2027-02-06 은 37세, 02-07 은 38세', [nominalAgeAt(c, new Date('2027-02-06T03:00:00Z')).age, nominalAgeAt(c, new Date('2027-02-07T03:00:00Z')).age], [37, 38]);
  const kid = buildZiwei({ y: 2026, mo: 5, d: 5, h: 10, mi: 0 }, { gender: 'F', now: NOW });
  eq('E 첫 대한 전', [kid.current.palace, kid.current.before, kid.current.age < kid.daehan.startAge], [null, true, true]);
}

/* ================= F. 매핑표·조합 ================= */
{
  const unmapped = new Set(), combos = new Set(), names = new Set(); let emptyBad = 0;
  for (const c of allCharts) for (const p of c.palaces) {
    names.add(p.name);
    for (const s of [...p.major, ...p.minor, ...p.adj, ...p.adjOther]) if (s.group === '미분류') unmapped.add(s.ko);
    if (p.major.length) combos.add(comboOf(p.major.map(s => s.ko)).combo); else if (!p.borrowed.length) emptyBad++;
    if (p.major.length > 2) emptyBad++;
  }
  eq('F 매핑되지 않은 별 이름 없음', [...unmapped], []);
  eq('F 궁 이름 12개', set(names), set(PALACE_NAMES));
  eq('F 주성 조합은 단성 14 + 쌍성 24 = 38가지뿐', set(combos), set(ZW_COMBOS));
  eq('F 공궁의 맞은편 궁에는 항상 주성이 있다, 한 궁의 주성은 2개 이하', emptyBad, 0);
  eq('F 매핑표: 14주성·보좌살성 14·잡요', [STARS.filter(s => s.group === '주성').length, STARS.filter(s => ['길성', '녹마', '살성'].includes(s.group)).length, STARS.filter(s => s.group === '잡요').length, new Set(STARS.map(s => s.key)).size === STARS.length, new Set(STARS.map(s => s.ko)).size === STARS.length], [14, 14, 44, true, true]);
  eq('F 14주성 이름', MAIN_STARS.join(' '), '자미 천기 태양 무곡 천동 염정 천부 태음 탐랑 거문 천상 천량 칠살 파군');
  console.log(`F. 매핑표: 명반 ${allCharts.length}개에서 나온 별 이름 전부 매핑됨, 주성 조합 ${combos.size}종`);
}

/* ================= G. 리포트 키 ================= */
{
  const cat = ziweiKeyCatalog(), all = new Set(cat.groups.flatMap(g => g.keys));
  eq('G 키 개수', [cat.total, all.size, Object.fromEntries(cat.groups.map(g => [g.id, g.count]))], [202, 202, { ming: 38, star: 84, borrow: 1, mingHua: 5, yearMing: 12, yearHua: 48, daehan: 14 }]);
  let outside = 0; const used = new Set();
  for (const c of allCharts) { const f = ziweiFeatures(c, { now: NOW }); for (const k of f.all) { used.add(k); if (!all.has(k)) { outside++; if (outside < 4) console.log('   목록 밖 키', k); } } if (f.all.length < 13) outside++; }
  eq('G 만들어진 키는 전부 목록 안', outside, 0);
  const f = ziweiFeaturesOf({ date: '1990-06-15', calendar: '양력', time: '12:00', gender: '남' }, { now: NOW });
  eq('G 예시(1990-06-15 12:00 남)', f.keys, { ming: 'zw.ming.무곡천부', stars: ['zw.star.명궁.무곡', 'zw.star.부처.파군', 'zw.star.재백.염정', 'zw.star.관록.자미', 'zw.star.천이.칠살', 'zw.star.복덕.탐랑'], borrow: null,
    mingHua: ['zw.hua.ming.권'], yearMing: 'zw.y27.ming.질액', yearHua: ['zw.y27.hua.록.부모', 'zw.y27.hua.권.형제', 'zw.y27.hua.과.전택', 'zw.y27.hua.기.전택'], daehan: 'zw.daehan.전택' });
  const g = ziweiFeaturesOf({ date: '1994-03-08', calendar: '양력', time: '10:00', gender: '여' }, { now: NOW });
  eq('G 공궁(재백)은 대궁 주성으로 대표 키 + 차성 안내', [g.keys.ming, g.keys.stars[2], g.palaces.재백.borrowed, g.keys.borrow, g.keys.mingHua], ['zw.ming.천부', 'zw.star.재백.염정', true, 'zw.borrow', ['zw.hua.ming.none']]);
  const l = ziweiFeaturesOf({ date: '2012-03-11', calendar: '음력(윤달)', time: '10:00', gender: '남' }, { now: NOW }), s = ziweiFeaturesOf({ date: '2012-05-01', calendar: '양력', time: '10:00', gender: '남' }, { now: NOW });
  eq('G 음력(윤달) 입력 = 같은 날 양력 입력', l.all, s.all);
  eq('G 시간 모름·잘못된 생일·성별 없음', [ziweiFeaturesOf({ date: '1990-06-15', time: '' }).available, ziweiFeaturesOf({ date: '1990-02-31', time: '10:00' }), ziweiFeaturesOf({ date: '1990-06-15', time: '12:00' }, { now: NOW }).keys.daehan], [false, null, 'zw.daehan.nogender']);
  console.log(`G. 리포트 키 ${cat.total}개(${cat.groups.map(g => `${g.id} ${g.count}`).join(', ')}), 명반 ${allCharts.length}개에서 실제로 나온 키 ${used.size}종`);
}

/* ================= H. 서비스 경로(src/charts.js) ================= */
{
  const { buildCharts } = await import('../src/charts.js');
  const errors = []; const origError = console.error; console.error = (...a) => errors.push(a.map(String).join(' '));
  const t1 = buildCharts({ tools: ['자미두수'], profile: { name: '검사', date: '1990-07-15', calendar: '양력', time: '14:30', gender: '남' }, now: NOW });
  ok('H 머리줄: 한국 음력 윤5월 23일 미시 화육국', t1.includes('[자미두수 명반 — 계산값, 한국 음력 기준] 음력 1990년 윤5월 23일, 미시, 오행국 화육국, 명주 탐랑, 신주 화성, 신궁 '), t1.split('\n')[1]);
  ok('H 명궁 줄', t1.includes('명궁(무자') && /명궁\(무자[^)]*\) (무곡\(왕\)·화권, 천부\(묘\)|천부\(묘\), 무곡\(왕\)·화권) \/ 대한 6~15세/.test(t1), t1.split('\n').find(x => x.startsWith('명궁')));
  ok('H 지금 대한·올해 유년·윤달 안내', t1.includes('지금 대한(한국 나이 37세): 전택궁(기묘), 대한 천간 기 → 대한 사화 무곡 화록, 탐랑 화권, 천량 화과, 문곡 화기') && t1.includes('올해 유년: 천이궁(임오), 유년 천간 병 → 유년 사화 천동 화록, 천기 화권, 문창 화과, 염정 화기') && t1.includes('참고: 윤5월 23일 출생: 6월로 계산'), t1.split('\n').slice(-3).join(' | '));
  eq('H 시간 모름·성별 없음은 명반을 세우지 않음', [buildCharts({ tools: ['자미두수'], profile: { date: '1990-07-15', time: '', gender: '남' }, now: NOW }).includes('시간을 몰라'), buildCharts({ tools: ['자미두수'], profile: { date: '1990-07-15', time: '10:00' }, now: NOW }).includes('성별을 몰라')], [true, true]);
  const N = QUICK ? 40 : 150; let good = 0;
  for (let i = 0; i < N; i++) {
    const c = randClock(1900, 2025), lunar = rnd() < 0.2;
    const profile = { date: lunar ? `${c.y}-${1 + Math.floor(rnd() * 12)}-${1 + Math.floor(rnd() * 29)}` : `${c.y}-${c.mo}-${c.d}`, calendar: lunar ? '음력' : '양력', time: `${c.h}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}`, gender: rnd() < 0.5 ? '남' : '여' };
    const out = buildCharts({ tools: ['자미두수'], profile, now: NOW }), lines = out.split('\n');
    if (lines.filter(x => / \/ 대한 \d+~\d+세$/.test(x)).length === 12 && out.includes('[자미두수 명반') && out.includes('올해 유년: ') && !out.includes('undefined')) good++; else if (good === i) console.log('   ', JSON.stringify(profile), '\n', out.slice(0, 500));
  }
  console.error = origError;
  eq(`H buildCharts(자미두수) 무작위 ${N}건: 12궁·유년 줄이 모두 나오고 오류 없음`, [good, errors.length], [N, 0]);
  console.log(`H. src/charts.js 자미두수 문장: 예시 대조, 무작위 ${N}건 정상`);
}

/* ================= I. 영향 범위(--impact): 한국 음력으로 바꾸면 명반이 달라지는 출생일 ================= */
if (process.argv.includes('--impact')) {
  const { default: lunarPkg } = await import('lunar-javascript');   // 중국 음력(iztro 가 쓰는 것과 같은 계열)
  let days = 0, inputDiff = 0, pairs = 0, layoutDiff = 0, starDiff = 0; const byReason = { '연간지': 0, '월': 0, '일': 0 };
  for (let t = Date.UTC(1900, 1, 1); t <= Date.UTC(2050, 10, 30); t += 864e5) {
    const dt = new Date(t), clock = { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate(), h: 10 };
    const k = expectInput(clock); if (!k) continue;
    const L = lunarPkg.Solar.fromYmd(clock.y, clock.mo, clock.d).getLunar(), lm = Math.abs(L.getMonth()), leap = L.getMonth() < 0, yi = mod(L.getYear() - 4, 60);
    const c = { yearGz: GAN[yi % 10] + ZHI[yi % 12], month: leap && L.getDay() > 15 ? lm % 12 + 1 : lm, day: L.getDay() };
    days++;
    if (k.yearGz === c.yearGz && k.month === c.month && k.day === c.day) continue;
    inputDiff++;
    if (k.yearGz !== c.yearGz) byReason['연간지']++; else if (k.month !== c.month) byReason['월']++; else byReason['일']++;
    for (let hour = 0; hour < 12; hour++) {
      const a = classic({ ...k, hour, gender: null }), b = classic({ ...c, hour, gender: null });
      pairs++;
      const main = x => JSON.stringify([x.ming, x.ju, MAIN_STARS.map(s => x.pos[s]), x.hua]);
      if (main(a) !== main(b)) layoutDiff++;
      if (JSON.stringify([a.ming, a.shen, a.ju, a.pos, a.hua]) !== JSON.stringify([b.ming, b.shen, b.ju, b.pos, b.hua])) starDiff++;
    }
  }
  console.log(`I. 영향 범위: 양력 1900-02-01~2050-11-30 ${days}일 중 명반 입력(연간지·월·일)이 중국 음력과 다른 날 ${inputDiff}일(${(inputDiff / days * 100).toFixed(2)}%) — 연간지가 다른 날 ${byReason['연간지']}, 월이 다른 날 ${byReason['월']}, 일만 다른 날 ${byReason['일']}`);
  console.log(`   그 날들의 12시진 ${pairs}건 중 명궁·오행국·14주성·사화가 달라지는 것 ${layoutDiff}건(${(layoutDiff / pairs * 100).toFixed(1)}%), 보좌·살성까지 포함하면 ${starDiff}건(${(starDiff / pairs * 100).toFixed(1)}%). 나머지는 일계 잡요(삼태·팔좌·은광·천귀)만 다름`);
}

console.log(`자미두수 테스트: 통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);
