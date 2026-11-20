// 토정비결 작괘 엔진 검증
//   node tools/test-tojeong.mjs
// 1) 조견표: 독립 출처(tltb)의 간·지 수표로 60갑자 태세수·월건수·일진수를 따로 계산해 엔진과 대조 + 공개 조견표(chunun/om3000) 대조
// 2) 웹 공개 예시 10건 이상(출처 URL 표기)
// 3) 천문연 원자료(data/kasi, 있을 때)로 보는 해 음력월의 대소·일진·양력 날짜를 독립 대조
// 4) 예외 처리(윤달생, 생일 30일 ↔ 29일 달) / 입력 오류
// 5) 1900~2010년생 무작위 10,000건 오류 없음 + 144괘 분포
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tojeong, ganzhiNumbers, monthGanzhi, GAN, ZHI } from '../src/tojeong/calc.js';
import { CODES, isCode, describeCode, UPPER, MIDDLE, LOWER } from '../src/tojeong/codes.js';
import { lunarMonths, lunarToSolar, solarToLunar } from '../src/engine/kasi-lunar.js';
import { yearMonthPillars } from '../src/engine/pillars.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0, pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  FAIL', msg); } };
const eq = (a, b, msg) => ok(a === b, `${msg}: 기대 ${b}, 실제 ${a}`);
const section = s => console.log('\n## ' + s);

// ---------------------------------------------------------------- 1) 조견표
section('1. 조견표 60갑자');
// tltb.tistory.com/entry/작괘법 의 간·지 수표(간 수 / 지 수). 엔진의 합산 규칙(중천수·선천수)과 별개로 적은 표다.
const T = {
  taese:   { gan: [9, 8, 7, 6, 5, 9, 8, 7, 6, 5], zhi: [11, 13, 10, 10, 13, 9, 9, 13, 12, 12, 13, 11] },
  wolgeon: { gan: [9, 8, 7, 6, 5, 9, 8, 7, 6, 5], zhi: [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4] },
  iljin:   { gan: [9, 8, 7, 6, 5, 9, 8, 7, 6, 5], zhi: [9, 11, 8, 8, 11, 7, 7, 11, 10, 10, 11, 9] },
};
let n60 = 0;
for (let i = 0; i < 60; i++) {
  const gz = GAN[i % 10] + ZHI[i % 12], c = ganzhiNumbers(gz); n60++;
  for (const k of ['taese', 'wolgeon', 'iljin']) eq(c[k], T[k].gan[i % 10] + T[k].zhi[i % 12], `${gz} ${k}`);
}
eq(n60, 60, '60갑자 수');
// 공개 조견표(chunun.com/entry/토정비결-조견표, om3000 blog 222108628732) 앵커 [태세, 월건, 일진]
const ANCHOR = { 甲子: [20, 18, 18], 乙酉: [20, 14, 18], 丙辰: [20, 12, 18], 丙寅: [17, 14, 15], 丁卯: [16, 12, 14], 戊辰: [18, 10, 16], 己卯: [19, 15, 17], 庚午: [17, 17, 15], 辛巳: [16, 11, 14], 壬申: [18, 13, 16], 癸卯: [15, 11, 13], 癸亥: [16, 9, 14], 乙未: [21, 16, 19], 庚寅: [18, 15, 16] };
for (const [gz, [t, w, d]] of Object.entries(ANCHOR)) { const c = ganzhiNumbers(gz); eq(`${c.taese},${c.wolgeon},${c.iljin}`, `${t},${w},${d}`, `조견표 앵커 ${gz}`); }
// 공개 조견표의 알려진 오기 2곳(합산 규칙·tltb·sairang·molpass 3곳 일치로 규칙값 채택): 乙丑 태세수 표 20 ↔ 규칙 21, 표의 두 번째 '辛卯'는 辛酉의 오기(19,13,17)
eq(ganzhiNumbers('乙丑').taese, 21, '乙丑 태세수(표 오기 20, 규칙 21)');
{ const c = ganzhiNumbers('辛酉'); eq(`${c.taese},${c.wolgeon},${c.iljin}`, '19,13,17', '辛酉(표에 辛卯로 중복 표기된 행)'); }

// ---------------------------------------------------------------- 2) 공개 예시
section('2. 웹 공개 예시');
// [출처, 입력(음력 또는 양력), 보는 해, 기대 괘]
const EX = [
  ['chunun.com/entry/토정비결-볼때-상괘-중괘-하괘-계산하는-방법 (음1976-8-26, 2005)', { lunarYear: 1976, lunarMonth: 8, lunarDay: 26 }, 2005, '212'],
  ['m.blog.naver.com/om3000/222108628732 예① (음1979-7-15, 2010)', { lunarYear: 1979, lunarMonth: 7, lunarDay: 15 }, 2010, '232'],
  ['m.blog.naver.com/om3000/222108628732 예② (음1973-4-5, 2012)', { lunarYear: 1973, lunarMonth: 4, lunarDay: 5 }, 2012, '362'],
  ['daole.co.kr/theme/tojung (음1972-10-7, 2023)', { lunarYear: 1972, lunarMonth: 10, lunarDay: 7 }, 2023, '333'],
  ['tltb.tistory.com/entry/작괘법 (음1988-6-9, 2023)', { lunarYear: 1988, lunarMonth: 6, lunarDay: 9 }, 2023, '343'],
  ['jo4827.tistory.com/3510085 (음1980-8-29, 2015)', { lunarYear: 1980, lunarMonth: 8, lunarDay: 29 }, 2015, '122'],
  ['cynicalkim.com/saju/tojeong/how-to-see-tojeong (양1990-11-15, 2026)', { solarDate: '1990-11-15' }, 2026, '531'],
  ['m.blog.naver.com/om3000/223179495343 (음1988-5-14, 2024)', { lunarYear: 1988, lunarMonth: 5, lunarDay: 14 }, 2024, '351'],
  ['m.blog.naver.com/om3000/223566743203 (음1988-5-14, 2025)', { lunarYear: 1988, lunarMonth: 5, lunarDay: 14 }, 2025, '723'],
  ['github.com/molpass/mcp-tojeong 교정 예시 (음1975-7-25, 2024; 원 예시 861은 7월을 29일로 잘못 셈 → 대월 30일 적용 811)', { lunarYear: 1975, lunarMonth: 7, lunarDay: 25 }, 2024, '811'],
];
for (const [src, b, y, code] of EX) { const r = tojeong(b, y); eq(r.code, code, src); }
// 일부만 공개된 예시: myungmundang.net/tojong_main2popup.htm — 辛巳年(2001) 음5월 16일생은 중괘 6(30+18=48), 하괘 1(16+15=31)
{ const r = tojeong({ lunarYear: 2000, lunarMonth: 5, lunarDay: 16 }, 2001); eq(`${r.middle}${r.lower}`, '61', 'myungmundang 2001 음5/16 중·하괘'); eq(r.inputs.sums.middle, 48, 'myungmundang 중괘 합'); eq(r.inputs.sums.lower, 31, 'myungmundang 하괘 합'); }
// 근거 숫자가 공개 예시와 같은지(합·간지)도 한 건 확인: chunun 예시
{ const r = tojeong({ lunarYear: 1976, lunarMonth: 8, lunarDay: 26 }, 2005); const i = r.inputs;
  eq(i.age, 30, 'chunun 나이'); eq(i.taese.value, 20, 'chunun 태세수'); eq(i.wolgeon.ganzhi + i.monthDays, '乙酉29', 'chunun 월건·날수'); eq(i.wolgeon.value, 14, 'chunun 월건수'); eq(i.iljin.ganzhi, '丙辰', 'chunun 일진'); eq(i.iljin.value, 18, 'chunun 일진수'); }
console.log(`  공개 예시 ${EX.length}건 + 부분 1건`);
// 참고(제외한 값): cynicalkim 양1990-5-15/2026은 월건수 18(甲午, 절기월)을 써 551이라 하나, 월건을 음력 월 번호로 세는 다른 출처 전부와 어긋나 제외.
//  31weeks.com/112 는 보는 해가 아니라 출생일 간지를 써서 제외. 설명은 docs/revamp/TOJEONG.md.

// ---------------------------------------------------------------- 3) 천문연 원자료 독립 대조
section('3. 천문연 원자료 대조 (data/kasi/lunar)');
const rawDir = path.join(ROOT, 'data', 'kasi', 'lunar');
if (fs.existsSync(rawDir)) {
  const raw = new Map();   // `${lunY}-${lunM}-${lunD}-${leap}` → {solar:'YYYY-MM-DD', iljin, nday}
  for (let y = 1900; y <= 2050; y++) {
    const f = path.join(rawDir, `${y}.json`); if (!fs.existsSync(f)) continue;
    for (const [md, a] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')).days)) raw.set(`${a[0]}-${a[1]}-${a[2]}-${a[3]}`, { solar: `${y}-${md}`, iljin: a[4], nday: a[5] });
  }
  eq(raw.size, 55152, '원자료 일수');
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let n = 0;
  for (let k = 0; k < 3000; k++) {
    const ty = 1950 + Math.floor(rnd() * 100), bm = 1 + Math.floor(rnd() * 12), by = ty - Math.floor(rnd() * 80);
    const ml = lunarMonths(ty)?.find(x => x.month === bm && !x.leap); if (!ml) continue;
    const bd = 1 + Math.floor(rnd() * 30);
    if (lunarToSolar(by, bm, bd, false) === null || lunarToSolar(by, bm, bd, false) === undefined) continue;
    const r = tojeong({ lunarYear: by, lunarMonth: bm, lunarDay: bd }, ty);
    const used = Math.min(bd, ml.days), w = raw.get(`${ty}-${bm}-${used}-0`);
    ok(w && w.nday === r.inputs.monthDays, `대소 ${ty}-${bm}`); ok(w && w.iljin === r.inputs.iljin.ganzhi, `일진 ${ty}-${bm}-${used}: 원자료 ${w?.iljin} 엔진 ${r.inputs.iljin.ganzhi}`);
    const s = r.inputs.iljinSolar; ok(w && w.solar === `${s.y}-${String(s.m).padStart(2, '0')}-${String(s.d).padStart(2, '0')}`, `양력 ${ty}-${bm}-${used}`);
    n++;
  }
  console.log(`  무작위 ${n}건: 보는 해 음력월 대소·일진·양력 날짜가 원자료와 일치`);
} else console.log('  data/kasi 없음 → 건너뜀');

// ---------------------------------------------------------------- 4) 예외 처리
section('4. 예외 처리');
{ // 윤달생 = 같은 번호 평달과 같은 괘. 1987 윤6월 10일
  const a = tojeong({ lunarYear: 1987, lunarMonth: 6, lunarDay: 10, leap: true }, 2027), b = tojeong({ lunarYear: 1987, lunarMonth: 6, lunarDay: 10, leap: false }, 2027);
  eq(a.code, b.code, '윤6월생 = 평6월생'); ok(a.notes.some(s => s.includes('윤6월생')), '윤달 note');
  // 양력 입력: 1987-8-3? 윤6월 중 날짜(윤6월 10일)
  const sl = lunarToSolar(1987, 6, 10, true); const c = tojeong({ solarDate: `${sl.y}-${sl.m}-${sl.d}` }, 2027);
  eq(c.code, a.code, '양력 입력으로 윤달 판별'); eq(c.inputs.birth.leap, true, '양력→음력 윤달 플래그');
  // 보는 해에 같은 윤달이 있는 해(2025 윤6월): 평달 쪽을 쓴다
  const d = tojeong({ lunarYear: 1987, lunarMonth: 6, lunarDay: 10, leap: true }, 2025); eq(d.inputs.wolgeon.ganzhi, monthGanzhi(2025, 6), '2025 윤6월 있는 해도 평6월'); eq(d.inputs.monthDays, lunarMonths(2025).find(x => x.month === 6 && !x.leap).days, '평6월 날수');
}
{ // 생일 30일, 보는 해 그 달이 29일: 2005 음8월(29일). 1975 음8월은 30일까지 있음.
  eq(lunarMonths(2005).find(x => x.month === 8 && !x.leap).days, 29, '2005 음8월은 소월');
  let by30 = 1960; while (!lunarMonths(by30).find(x => x.month === 8 && !x.leap && x.days === 30)) by30++;   // 음8월이 30일까지 있는 출생 해
  ok(lunarToSolar(by30, 8, 30, false), by30 + ' 음8월 30일 존재');
  const r = tojeong({ lunarYear: by30, lunarMonth: 8, lunarDay: 30 }, 2005);
  eq(r.inputs.iljinDay, 29, '일진은 29일 것'); eq(r.inputs.birthDayUsed, 30, '하괘 생일수는 30'); eq(r.inputs.sums.lower, 30 + r.inputs.iljin.value, '하괘 합'); ok(r.notes.some(s => s.includes('29일')), '클램프 note');
  const t = tojeong({ lunarYear: by30, lunarMonth: 8, lunarDay: 30 }, 2006); // 2006 음8월은 30일이면 클램프 없음
  const dl = lunarMonths(2006).find(x => x.month === 8 && !x.leap).days; eq(t.inputs.iljinDay, Math.min(30, dl), '2006 음8월 일진 일');
}
for (const [label, fn] of [
  ['없는 윤달 입력', () => tojeong({ lunarYear: 1990, lunarMonth: 6, lunarDay: 1, leap: true }, 2027)],
  ['29일 달의 30일 입력', () => tojeong({ lunarYear: 2005, lunarMonth: 8, lunarDay: 30 }, 2027)],
  ['보는 해가 출생 해보다 앞', () => tojeong({ lunarYear: 2030, lunarMonth: 1, lunarDay: 1 }, 2027)],
  ['표 밖 보는 해', () => tojeong({ lunarYear: 1990, lunarMonth: 1, lunarDay: 1 }, 2051)],
  ['2050 음력 12월은 표 끝(천문연 제공 범위 밖)', () => tojeong({ lunarYear: 1990, lunarMonth: 12, lunarDay: 1 }, 2050)],
  ['양력 표 밖', () => tojeong({ solarDate: '1899-12-31' }, 2027)],
  ['월 13', () => tojeong({ lunarYear: 1990, lunarMonth: 13, lunarDay: 1 }, 2027)],
]) { let threw = false; try { fn(); } catch (e) { threw = e instanceof RangeError; } ok(threw, `${label} → RangeError`); }
{ eq(tojeong({ lunarYear: 1990, lunarMonth: 11, lunarDay: 1 }, 2050).code.length, 3, '2050 음력 11월까지는 계산됨'); }
{ const r = tojeong({ solarDate: { y: 1985, m: 2, d: 20 } }, 2027), s = tojeong({ solarDate: '1985-02-20' }, 2027); eq(r.code, s.code, 'solarDate 객체/문자열 동일'); }
// 월건: 음력 월 번호 방식(정월=寅). 연간 갑·기 → 정월 丙寅 … 
eq(monthGanzhi(2027, 1), '壬寅', '2027(丁未) 정월'); eq(monthGanzhi(2027, 12), '癸丑', '2027 12월'); eq(monthGanzhi(2011, 10), '己亥', '2011(辛卯) 10월 — chunun 예시'); eq(monthGanzhi(2005, 8), '乙酉', '2005 8월');
// 참고 통계: 음력 월 번호 월건 vs 절기 기준 월주(그 달 보름 정오). 달라지는 달이 있다는 사실 자체를 기록해 둔다.
{ let tot = 0, diff = 0; for (let y = 1920; y <= 2027; y++) for (const m of lunarMonths(y) ?? []) { if (m.leap) continue; const s = lunarToSolar(y, m.month, 15, false); if (!s) continue; const ym = yearMonthPillars(Date.UTC(s.y, s.m - 1, s.d, 3)); tot++; if (ym.month !== monthGanzhi(y, m.month)) diff++; }
  console.log(`  (참고) 보름 기준 절기월주와 음력월번호 월건이 다른 달: ${diff}/${tot} — 통용 출처는 음력월번호 방식 채택`); }

// ---------------------------------------------------------------- 5) 코드 목록
section('5. 코드 목록(codes.js)');
eq(CODES.length, 144, '코드 수'); eq(new Set(CODES).size, 144, '코드 유일'); eq(CODES[0], '111', '첫 코드'); eq(CODES[143], '863', '끝 코드'); ok(CODES.every(isCode), '모두 isCode');
eq(UPPER.length, 8, '상괘 8'); eq(MIDDLE.length, 6, '중괘 6'); eq(LOWER.length, 3, '하괘 3'); eq(describeCode('212').upper.name, '태(兌)', 'describeCode');
ok(!isCode('900') && !isCode('170') && !isCode('114') && !isCode('11'), '잘못된 코드 거부');

// ---------------------------------------------------------------- 6) 무작위 1만 건 + 분포
section('6. 1900~2010년생 무작위 10,000건');
let seed2 = 20271119; const rnd2 = () => (seed2 = (seed2 * 1664525 + 1013904223) % 4294967296) / 4294967296;
const startMs = Date.UTC(1900, 1 - 1, 31), endMs = Date.UTC(2010, 12 - 1, 31), DAY = 86400000;   // 음력 1900 정월 초하루(양력 1900-01-31)부터
const count = Object.create(null); for (const c of CODES) count[c] = 0;
const up = new Array(9).fill(0), mi = new Array(7).fill(0), lo = new Array(4).fill(0);
let errors = 0, leapN = 0, clampN = 0, day30 = 0, solarN = 0, lunarN = 0; const errSamples = [];
for (let k = 0; k < 10000; k++) {
  try {
    const target = 2025 + Math.floor(rnd2() * 25);   // 2025~2049 (2050년은 천문연 표가 양력 12월 31일에서 끊겨 음력 12월이 없음)
    let r, birth;
    if (k % 2 === 0) { // 양력 입력
      const d = new Date(startMs + Math.floor(rnd2() * ((endMs - startMs) / DAY + 1)) * DAY);
      birth = { solarDate: `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}` }; solarN++;
    } else { // 음력 입력(윤달·30일 포함, 존재하는 날짜만)
      let b; do { const ly = 1900 + Math.floor(rnd2() * 111), list = lunarMonths(ly), m = list[Math.floor(rnd2() * list.length)], day = 1 + Math.floor(rnd2() * m.days); b = { lunarYear: ly, lunarMonth: m.month, lunarDay: day, leap: m.leap }; } while (false);
      birth = b; lunarN++;
    }
    r = tojeong(birth, target);
    if (!isCode(r.code) || r.code !== `${r.upper}${r.middle}${r.lower}`) throw new Error('코드 형식 ' + r.code);
    if (r.inputs.sums.upper % 8 !== r.upper % 8 || r.inputs.sums.middle % 6 !== r.middle % 6 || r.inputs.sums.lower % 3 !== r.lower % 3) throw new Error('나머지 불일치');
    if (r.inputs.birth.leap) leapN++; if (r.notes.some(s => s.includes('→ 29일'))) clampN++; if (r.inputs.birthDayUsed === 30) day30++;
    count[r.code]++; up[r.upper]++; mi[r.middle]++; lo[r.lower]++;
  } catch (e) { errors++; if (errSamples.length < 5) errSamples.push(e.message); }
}
eq(errors, 0, `오류 건수 ${errSamples.join(' / ')}`);
console.log(`  양력 입력 ${solarN}건, 음력 입력 ${lunarN}건 / 윤달생 ${leapN}건, 생일 30일 ${day30}건(그중 보는 해 29일 달로 당김 ${clampN}건)`);
const vals = CODES.map(c => count[c]), tot = vals.reduce((a, b) => a + b, 0), exp = tot / 144;
const chi = vals.reduce((s, v) => s + (v - exp) ** 2 / exp, 0);
console.log(`  괘 종류 ${vals.filter(v => v > 0).length}/144, 괘당 평균 ${exp.toFixed(1)}, 최소 ${Math.min(...vals)}, 최대 ${Math.max(...vals)}, 카이제곱 ${chi.toFixed(1)} (균등하지 않은 것이 정상: 12개 월 × 월건수 × 대소 조합이 해마다 정해져 있어 중괘가 쏠린다)`);
console.log('  상괘 1~8:', up.slice(1).join(' '), '\n  중괘 1~6:', mi.slice(1).join(' '), '\n  하괘 1~3:', lo.slice(1).join(' '));
eq(vals.filter(v => v > 0).length, 144, '144괘 전부 출현');
eq(tot, 10000, '합계');

console.log(`\n통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);


