// 만세력 엔진 검증: 한국천문연구원(KASI) 기준표(data/kasi) 대 엔진 계산
//   node tools/verify-engine.mjs               → 대조 결과를 콘솔과 data/kasi/verify-result.json 에 출력
//   node tools/verify-engine.mjs --build-table → src/engine/kasi-table.js (Workers용 압축 기준표) 생성
// data/kasi 는 .gitignore(data/) 대상이라 저장소에 없다. 없으면 먼저 수집해야 한다(docs/revamp/ENGINE-VERIFY.md 1장).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lunarPkg from 'lunar-javascript';
import * as A from 'astronomy-engine';

const { Solar, Lunar } = lunarPkg;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KASI = path.join(ROOT, 'data', 'kasi');
const args = new Set(process.argv.slice(2));

const TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];
const TERM_CN = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', 'DONG_ZHI'];
const TERM_LON = TERM_NAMES.map((_, i) => (285 + 15 * i) % 360);
const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
const pad = (n, w = 2) => String(n).padStart(w, '0');
const H = 3600e3, MIN = 60e3, DAY = 864e5;

if (!fs.existsSync(path.join(KASI, 'terms.json'))) {
  console.error('data/kasi 기준표가 없습니다. ENGINE-VERIFY.md 1장의 수집 절차를 먼저 실행하세요.');
  process.exit(2);
}
const terms = JSON.parse(fs.readFileSync(path.join(KASI, 'terms.json'), 'utf8'));
const lunarYears = fs.readdirSync(path.join(KASI, 'lunar')).filter(f => /^\d{4}\.json$/.test(f)).map(f => +f.slice(0, 4)).sort((a, b) => a - b);
const loadYear = y => JSON.parse(fs.readFileSync(path.join(KASI, 'lunar', `${y}.json`), 'utf8')).days;

/* ---------- 압축 기준표 만들기 ---------- */
function buildTable() {
  // 음력: 음력 연도별 [정월 초하루의 양력 날짜(1900-01-01부터 일수), 윤달(0=없음), 달 수, 큰달 비트(순서대로, 1=30일)]
  const months = [];   // {ly, lm, leap, start(일수), nday}
  for (const y of lunarYears) {
    const days = loadYear(y);
    for (const [md, v] of Object.entries(days)) {
      if (v[2] !== 1) continue;
      const off = Math.round((Date.UTC(y, +md.slice(0, 2) - 1, +md.slice(3)) - Date.UTC(1900, 0, 1)) / DAY);
      months.push({ ly: v[0], lm: v[1], leap: v[3], start: off, nday: v[5] });
    }
  }
  months.sort((a, b) => a.start - b.start);
  for (let i = 1; i < months.length; i++) {
    if (months[i - 1].start + months[i - 1].nday !== months[i].start) throw new Error(`음력 달 이음새 불일치 ${JSON.stringify(months[i - 1])} → ${JSON.stringify(months[i])}`);
  }
  const byYear = new Map();
  for (const m of months) { if (!byYear.has(m.ly)) byYear.set(m.ly, []); byYear.get(m.ly).push(m); }
  const LUNAR = {};
  for (const [ly, list] of byYear) {
    if (list[0].lm !== 1 || list[0].leap) continue;   // 정월부터 없는 해(1899년 끝자락)는 제외
    let bits = 0, leap = 0;
    list.forEach((m, i) => { if (m.nday === 30) bits |= 1 << i; if (m.leap) leap = m.lm; });
    LUNAR[ly] = [list[0].start, leap, list.length, bits];
  }
  // 절기: 연도별 24개, 그해 1월 1일 00:00(UTC+9)부터의 분을 36진수 4자리로
  let TERMS = ''; const [ty0, ty1] = terms.providedYears;
  for (let y = ty0; y <= ty1; y++) {
    const list = terms.years[y];
    if (!list || list.length !== 24) throw new Error(`절기 수 이상 ${y}`);
    list.forEach((t, i) => {
      if (t.name !== TERM_NAMES[i]) throw new Error(`절기 순서 이상 ${y} ${t.name}`);
      const min = Math.round((Date.UTC(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8), +t.kst.slice(0, 2), +t.kst.slice(3)) - Date.UTC(y, 0, 1)) / MIN);
      TERMS += min.toString(36).padStart(4, '0');
    });
  }
  const ly = Object.keys(LUNAR).map(Number);
  const out = `// 자동 생성 파일: node tools/verify-engine.mjs --build-table (직접 고치지 말 것)
// 출처: 한국천문연구원 음양력 정보·특일 정보 API(공공데이터포털), 수집 ${terms.fetchedAt.slice(0, 10)}
// LUNAR[음력연도] = [정월 초하루 양력(1900-01-01부터 일수), 윤달 번호(0=없음), 표에 든 달 수, 큰달 비트(i번째 달이 30일이면 1)]
//   마지막 해(${Math.max(...ly)})는 천문연 제공 범위(양력 2050-12-31)까지만이라 달 수가 12보다 적다.
// TERMS = 연도별 24절기(소한~동지) 시각. 그해 1월 1일 00:00(UTC+9)부터의 분, 36진수 4자리 × 24 × 연수
export const LUNAR_FIRST_YEAR = ${Math.min(...ly)};
export const LUNAR_LAST_YEAR = ${Math.max(...ly)};
export const LUNAR = ${JSON.stringify(LUNAR)};
export const TERM_FIRST_YEAR = ${ty0};
export const TERM_LAST_YEAR = ${ty1};
export const TERMS = '${TERMS}';
`;
  fs.mkdirSync(path.join(ROOT, 'src', 'engine'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'src', 'engine', 'kasi-table.js'), out);
  console.log(`src/engine/kasi-table.js 생성: 음력 ${Math.min(...ly)}~${Math.max(...ly)}년 ${ly.length}개 해, 절기 ${ty0}~${ty1}년, ${out.length}바이트`);
}
if (args.has('--build-table')) { buildTable(); process.exit(0); }

/* ---------- (a) 일주 대 일진 ---------- */
const jdn = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY) + 2440588;
const dayGzFormula = (y, m, d) => { const i = (jdn(y, m, d) + 49) % 60; return GAN[i % 10] + ZHI[i % 12]; };
const result = { generatedAt: new Date().toISOString() };
{
  let n = 0; const badLib = [], badFormula = [];
  for (const y of lunarYears) for (const [md, v] of Object.entries(loadYear(y))) {
    const m = +md.slice(0, 2), d = +md.slice(3); n++;
    const lib = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar().getDayInGanZhi();
    if (lib !== v[4]) badLib.push(`${y}-${md} 엔진 ${lib} / 천문연 ${v[4]}`);
    if (dayGzFormula(y, m, d) !== v[4]) badFormula.push(`${y}-${md}`);
  }
  result.dayPillar = { range: `${lunarYears[0]}-01-01~${lunarYears.at(-1)}-12-31`, days: n, mismatchLunarJavascript: badLib.length, mismatchFormula: badFormula.length, samples: badLib.slice(0, 20) };
  console.log(`(a) 일주 대 일진: ${n}일 대조, lunar-javascript 불일치 ${badLib.length}건, 자체 공식(JDN+49) 불일치 ${badFormula.length}건`);
}

/* ---------- (b) 절입 시각 ---------- */
const stat = arr => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b), abs = arr.map(Math.abs).sort((a, b) => a - b), q = (v, p) => v[Math.min(v.length - 1, Math.floor(v.length * p))];
  return { n: arr.length, mean: +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2), min: +s[0].toFixed(2), max: +s.at(-1).toFixed(2), absMedian: +q(abs, 0.5).toFixed(2), absP95: +q(abs, 0.95).toFixed(2), absMax: +abs.at(-1).toFixed(2), over1min: abs.filter(x => x > 1).length, over2min: abs.filter(x => x > 2).length };
};
const kasiUtc = t => Date.UTC(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8), +t.kst.slice(0, 2), +t.kst.slice(3)) - 9 * H;   // kst 를 UTC+9 로 가정(아래에서 시대별 평균으로 확인)
const ljTermUtc = (y, i) => {   // lunar-javascript 절기 시각(중국 표준시 UTC+8) → UTC
  const s = Lunar.fromSolar(Solar.fromYmd(y, 7, 1)).getJieQiTable()[TERM_CN[i]];
  return Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * H;
};
const aeTermUtc = (y, i, near) => A.SearchSunLongitude(TERM_LON[i], new Date(near - 5 * DAY), 10).date.getTime();
const legacyMonthYear = utc => {   // 고치기 전 엔진: 한국 벽시계(UTC+9)를 그대로 lunar-javascript 에 넣음
  const k = new Date(utc + 9 * H);
  const e = Solar.fromYmdHms(k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate(), k.getUTCHours(), k.getUTCMinutes(), 0).getLunar().getEightChar();
  return [e.getYear(), e.getMonth()];
};
const eras = { '1920~1947': [1920, 1947], '1948~1953': [1948, 1953], '1954~1961(UTC+8:30기)': [1954, 1961], '1962~1986': [1962, 1986], '1987~1988(서머타임)': [1987, 1988], '1989~2028': [1989, 2028] };
const eraOf = y => Object.keys(eras).find(k => y >= eras[k][0] && y <= eras[k][1]);
let newEngine = null;
try { newEngine = await import('../src/engine/pillars.js'); } catch { /* 새 엔진이 아직 없으면 건너뜀 */ }
{
  const dAE = [], dLJ = [], perEraAE = {}, big = [], dateDiff = [];
  let jieN = 0, legacyWrong = 0, newWrong = 0, fallbackWrong = 0, fallbackMinuteDiff = 0; const legacySamples = [], newSamples = [];
  const [y0, y1] = terms.providedYears;
  for (let y = y0; y <= y1; y++) terms.years[y].forEach((t, i) => {
    if (t.name !== TERM_NAMES[i]) throw new Error(`절기 순서 ${y} ${t.name}`);
    const k = kasiUtc(t), ae = aeTermUtc(y, i, k), lj = ljTermUtc(y, i);
    const da = (ae - k) / MIN, dl = (lj - k) / MIN;
    dAE.push(da); dLJ.push(dl); (perEraAE[eraOf(y)] ||= []).push(da);
    if (Math.abs(da) > 2 || Math.abs(dl) > 2) big.push(`${y} ${t.name} 천문연 ${t.date} ${t.kst} / astronomy-engine ${da.toFixed(1)}분 / lunar-javascript ${dl.toFixed(1)}분`);
    const ljKstDate = new Date(lj + 9 * H).toISOString().slice(0, 10);
    if (ljKstDate !== t.date) dateDiff.push(`${y} ${t.name} 천문연 ${t.date} ${t.kst} / lunar-javascript(KST 환산) ${new Date(lj + 9 * H).toISOString().slice(0, 16)}`);
    if (i % 2 === 0) {   // 절(節): 월주가 바뀌는 12개. 절입 30분 전·후 출생의 연·월주가 맞는지
      jieN++;
      const before = legacyMonthYear(k - 6 * H), after = legacyMonthYear(k + 6 * H);   // 6시간 전·후는 어느 쪽 엔진이든 확실한 구간
      for (const [dt, exp] of [[-30, before], [30, after]]) {
        const got = legacyMonthYear(k + dt * MIN);
        if (got.join() !== exp.join()) { legacyWrong++; if (legacySamples.length < 6) legacySamples.push(`${t.date} ${t.name} ${t.kst} 의 ${dt > 0 ? '+' : ''}${dt}분: 엔진 ${got.join(' ')} / 정답 ${exp.join(' ')}`); }
        if (newEngine) {
          const g2 = newEngine.yearMonthPillars(k + dt * MIN);
          if (`${g2.year},${g2.month}` !== exp.join()) { newWrong++; if (newSamples.length < 6) newSamples.push(`${t.date} ${t.name} ${dt}분: ${g2.year} ${g2.month} / 정답 ${exp.join(' ')}`); }
          const g3 = newEngine.yearMonthPillars(k + dt * MIN, { forceFallback: true });   // 기준표 밖 연도에서 쓰는 경로
          if (`${g3.year},${g3.month}` !== exp.join()) fallbackWrong++;
        }
      }
      if (newEngine) for (const dt of [-1, 0]) {   // 절입 1분 전·절입 분: 천문연 표 경로와 lunar-javascript 경로가 갈리는 횟수(반올림 차이)
        const a = newEngine.yearMonthPillars(k + dt * MIN), b = newEngine.yearMonthPillars(k + dt * MIN, { forceFallback: true });
        if (a.month !== b.month) fallbackMinuteDiff++;
      }
    }
  });
  result.terms = {
    range: `${y0}~${y1}`, count: dAE.length,
    astronomyEngineMinusKasi_min: stat(dAE), lunarJavascriptMinusKasi_min: stat(dLJ),
    astronomyEngineByEra_min: Object.fromEntries(Object.entries(perEraAE).map(([k, v]) => [k, stat(v)])),
    over2min: big, kstDateDiffers: dateDiff,
    boundaryTest: { jie: jieN, cases: jieN * 2, legacyWrong, legacySamples, newEngineWrong: newEngine ? newWrong : '새 엔진 없음', newSamples, fallbackPathWrong: newEngine ? fallbackWrong : null, fallbackVsKasiAtTermMinute: newEngine ? { cases: jieN * 2, differ: fallbackMinuteDiff } : null },
  };
  console.log(`(b) 절기 ${dAE.length}건(${y0}~${y1}). 천문연 대비 분 차이`);
  console.log('    astronomy-engine :', JSON.stringify(result.terms.astronomyEngineMinusKasi_min));
  console.log('    lunar-javascript :', JSON.stringify(result.terms.lunarJavascriptMinusKasi_min));
  for (const [k, v] of Object.entries(result.terms.astronomyEngineByEra_min)) console.log(`    시대별 ${k}: 평균 ${v.mean}분, 최대 ${v.absMax}분 (n=${v.n})`);
  console.log(`    2분 넘는 차이 ${big.length}건, 날짜가 달라지는 절기 ${dateDiff.length}건`);
  console.log(`    절입 ±30분 출생 ${jieN * 2}건: 고치기 전 엔진 오답 ${legacyWrong}건, 새 엔진 오답 ${newEngine ? newWrong : '-'}건, 기준표 밖 경로(lunar-javascript, UTC+8 환산) 오답 ${newEngine ? fallbackWrong : '-'}건`);
  if (newEngine) console.log(`    절입 1분 전·절입 분 ${jieN * 2}건: 두 경로의 월주가 갈리는 것 ${fallbackMinuteDiff}건 (천문연 시각이 분 단위로 반올림된 데서 오는 차이)`);
}

/* ---------- (c) 음력 ↔ 양력 ---------- */
let kasiLunar = null;
try { kasiLunar = await import('../src/engine/kasi-lunar.js'); } catch { /* 없으면 건너뜀 */ }
{
  let n = 0, s2lBad = 0, l2sBad = 0, newS2l = 0, newL2s = 0; const s2lMonths = new Map(), l2sSamples = [], leapDiff = new Set();
  for (const y of lunarYears) for (const [md, v] of Object.entries(loadYear(y))) {
    const m = +md.slice(0, 2), d = +md.slice(3); n++;
    const [ly, lm, ld, leap] = v;
    const L = Solar.fromYmd(y, m, d).getLunar();
    if (L.getYear() !== ly || L.getMonth() !== (leap ? -lm : lm) || L.getDay() !== ld) {
      s2lBad++;
      const key = `${ly}-${leap ? '윤' : ''}${lm}`;
      if (!s2lMonths.has(key)) s2lMonths.set(key, { first: `${y}-${md}`, kasi: `${ly}-${leap ? '윤' : ''}${lm}-${ld}`, engine: `${L.getYear()}-${L.getMonth() < 0 ? '윤' : ''}${Math.abs(L.getMonth())}-${L.getDay()}`, days: 0 });
      s2lMonths.get(key).days++;
      if ((L.getMonth() < 0) !== !!leap) leapDiff.add(ly);
    }
    let back = null;
    try { const s = Lunar.fromYmd(ly, leap ? -lm : lm, ld).getSolar(); back = `${s.getYear()}-${pad(s.getMonth())}-${pad(s.getDay())}`; } catch (e) { back = '오류: ' + String(e.message || e).slice(0, 40); }
    if (back !== `${y}-${md}`) { l2sBad++; if (l2sSamples.length < 15) l2sSamples.push(`음력 ${ly}-${leap ? '윤' : ''}${lm}-${ld}: 천문연 ${y}-${md} / 엔진 ${back}`); }
    if (kasiLunar) {
      const a = kasiLunar.solarToLunar(y, m, d);
      if (y * 100 + m >= 190002 && (!a || a.year !== ly || a.month !== lm || a.day !== ld || +a.leap !== leap)) newS2l++;
      const b = kasiLunar.lunarToSolar(ly, lm, ld, !!leap);
      if (ly >= 1900 && (!b || b.y !== y || b.m !== m || b.d !== d)) newL2s++;
    }
  }
  result.lunar = {
    days: n, solarToLunarMismatchDays: s2lBad, lunarToSolarMismatchDays: l2sBad,
    mismatchLunarMonths: [...s2lMonths].map(([k, v]) => ({ lunarMonth: k, ...v })), leapMonthDiffersYears: [...leapDiff], lunarToSolarSamples: l2sSamples,
    kasiTable: kasiLunar ? { solarToLunarMismatch: newS2l, lunarToSolarMismatch: newL2s } : '표 모듈 없음',
  };
  console.log(`(c) 음력 변환 ${n}일: lunar-javascript 양→음 불일치 ${s2lBad}일(음력 달 ${s2lMonths.size}개), 음→양 불일치 ${l2sBad}일, 초하루가 하루 다른 달 ${[...s2lMonths.values()].filter(v => v.days === 1).length}개, 윤달 자리가 다른 해 ${[...leapDiff].join('·') || '없음'}`);
  if (kasiLunar) console.log(`    천문연 압축표(src/engine/kasi-lunar.js): 양→음 불일치 ${newS2l}, 음→양 불일치 ${newL2s}`);
}
/* ---------- (d) 무작위 교차 계산: 새 엔진 대 lunar-javascript 대 astronomy-engine ---------- */
if (newEngine) {
  const N = args.has('--quick') ? 10000 : 100000;
  let seed = 20261119; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const t0 = Date.UTC(1900, 0, 1), t1 = Date.UTC(2100, 11, 31);
  let ymLJ = 0, ymAE = 0, dayBad = 0, hourBad = 0, inKasi = 0; const far = [];
  for (let i = 0; i < N; i++) {
    const u = Math.floor((t0 + rnd() * (t1 - t0)) / MIN) * MIN;
    const p = newEngine.pillarsAtUtc(u);
    if (p.termSource === 'kasi') inKasi++;
    const near = p.nearestJie ? Math.abs(p.nearestJie.minutes) : 1e9;
    const b = new Date(u + 8 * H), k = new Date(u + 9 * H);   // lunar-javascript: 연·월은 UTC+8 시계, 일·시는 UTC+9 시계로 넣는다
    const L = Solar.fromYmdHms(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate(), b.getUTCHours(), b.getUTCMinutes(), 0).getLunar();
    const E = Solar.fromYmdHms(k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate(), k.getUTCHours(), k.getUTCMinutes(), 0).getLunar().getEightChar();
    if (L.getYearInGanZhiExact() !== p.year || L.getMonthInGanZhiExact() !== p.month) { ymLJ++; if (near > 1) far.push(`lunar-javascript ${new Date(u).toISOString()} 절입과 ${near}분`); }
    if (E.getDay() !== p.day) dayBad++;
    if (E.getTime() !== p.hour) hourBad++;
    const lon = A.SunPosition(new Date(u)).elon;   // astronomy-engine: 태양 황경으로 월(寅월=1)과 사주 연도
    const mNo = Math.floor(((lon - 315 + 360) % 360) / 30) + 1;
    const sy = k.getUTCMonth() + 1 <= 2 && mNo >= 11 ? k.getUTCFullYear() - 1 : k.getUTCFullYear();
    const yi = ((sy - 4) % 60 + 60) % 60;
    const yg = GAN[yi % 10] + ZHI[yi % 12], mg = GAN[((yi % 10 % 5) * 2 + 2 + mNo - 1) % 10] + ZHI[(mNo + 1) % 12];
    if (yg !== p.year || mg !== p.month) { ymAE++; if (near > 2) far.push(`astronomy-engine ${new Date(u).toISOString()} 절입과 ${near}분`); }
  }
  result.randomCross = { samples: N, range: '1900-01-01~2100-12-31', usedKasiTerms: inKasi, yearMonthDiffLunarJavascript: ymLJ, yearMonthDiffAstronomyEngine: ymAE, dayPillarDiff: dayBad, hourPillarDiff: hourBad, diffsNotNearTerm: far };
  console.log(`(d) 무작위 ${N}건(1900~2100, 천문연 절기표 사용 ${inKasi}건): 연·월주 불일치 lunar-javascript ${ymLJ}건 / astronomy-engine ${ymAE}건, 일주 불일치 ${dayBad}건, 시주 불일치 ${hourBad}건, 절입 2분 밖에서 난 불일치 ${far.length}건`);

  /* ---------- (e) 대운 시작: 새 엔진(분 단위) 대 lunar-javascript ---------- */
  const M = args.has('--quick') ? 3000 : 20000;
  let dirBad = 0, firstBad = 0, year2 = 0, year1 = 0; const dayHist = {};
  for (let i = 0; i < M; i++) {
    const u = Math.floor((Date.UTC(1921, 0, 1) + rnd() * (Date.UTC(2027, 11, 31) - Date.UTC(1921, 0, 1))) / MIN) * MIN, g = rnd() < 0.5 ? 'M' : 'F';
    const d = newEngine.daeun(u, g);
    const b = new Date(u + 8 * H);
    const e = Solar.fromYmdHms(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate(), b.getUTCHours(), b.getUTCMinutes(), 0).getLunar().getEightChar();
    const y2 = e.getYun(g === 'M' ? 1 : 0, 2), y1 = e.getYun(g === 'M' ? 1 : 0, 1);
    if (y2.isForward() !== d.forward) dirBad++;
    if (y2.getDaYun()[1].getGanZhi() !== d.list[0].ganzhi) firstBad++;
    const s2 = y2.getStartSolar(), diff = Math.round((Date.UTC(s2.getYear(), s2.getMonth() - 1, s2.getDay()) - Date.parse(d.startDate)) / DAY);
    dayHist[diff] = (dayHist[diff] || 0) + 1;
    if (s2.getYear() !== +d.startDate.slice(0, 4)) year2++;
    if (y1.getStartSolar().getYear() !== +d.startDate.slice(0, 4)) year1++;
  }
  result.daeun = { samples: M, directionDiff: dirBad, firstGanzhiDiff: firstBad, startDateDiffDays_vsMinuteMethod: dayHist, startYearDiff_vsMinuteMethod: year2, startYearDiff_vsShichenMethod: year1 };
  console.log(`(e) 대운 ${M}건: 순역 불일치 ${dirBad}, 첫 대운 간지 불일치 ${firstBad}, 시작일 차이(일) 분포 ${JSON.stringify(dayHist)} (lunar-javascript 분 단위 방식 대비)`);
  console.log(`    대운 시작 연도가 다른 것: 분 단위 방식 대비 ${year2}건, 시진(2시간) 단위 방식(지금 charts.js 가 쓰는 것) 대비 ${year1}건`);
}
fs.writeFileSync(path.join(KASI, 'verify-result.json'), JSON.stringify(result, null, 1));
console.log('상세: data/kasi/verify-result.json');
