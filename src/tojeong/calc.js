// 토정비결 작괘(作卦) 계산 엔진. 순수 함수. 근거·예외 처리: docs/revamp/TOJEONG.md '계산 근거' 절.
//
//   상괘 = (세는 나이 + 태세수) % 8      (0 → 8)
//   중괘 = (보는 해 음력 생월의 날수 29|30 + 월건수) % 6   (0 → 6)
//   하괘 = (음력 생일 + 일진수) % 3      (0 → 3)
//   태세수·월건수·일진수는 "보는 해(당년)"의 해·달·날 간지에서 구한다(출생 간지가 아님).
//
// 음력 변환·대소·일진은 src/engine(천문연 기준표)을 호출만 한다.
import { solarToLunar, lunarToSolar, lunarMonths, LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR } from '../engine/kasi-lunar.js';
import { dayPillar } from '../engine/pillars.js';

export const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
export const GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해';
const mod = (a, n) => ((a % n) + n) % n;

// 선천수(先天數): 천간 甲己9 乙庚8 丙辛7 丁壬6 戊癸5 / 지지 子午9 丑未8 寅申7 卯酉6 辰戌5 巳亥4
const SUN_GAN = [9, 8, 7, 6, 5, 9, 8, 7, 6, 5];
const SUN_ZHI = [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4];
// 중천수(中天數): 甲己·辰戌丑未 11 / 乙庚·申酉 10 / 丙辛·亥子 9 / 丁壬·寅卯 8 / 戊癸·巳午 7 (천간·지지 공통)
const JUNG_GAN = [11, 10, 9, 8, 7, 11, 10, 9, 8, 7];
const JUNG_ZHI = [9, 11, 8, 8, 11, 7, 7, 11, 10, 10, 11, 9].map((_, i) => ({ 子: 9, 丑: 11, 寅: 8, 卯: 8, 辰: 11, 巳: 7, 午: 7, 未: 11, 申: 10, 酉: 10, 戌: 11, 亥: 9 })[ZHI[i]]);

/** 간지 문자열 '乙酉' → {ganzhi, ko:'을유', gan, zhi, taese, wolgeon, iljin} (세 수 포함) */
export function ganzhiNumbers(gz) {
  const g = GAN.indexOf(gz[0]), z = ZHI.indexOf(gz[1]);
  if (g < 0 || z < 0) throw new Error('간지 형식 오류: ' + gz);
  return {
    ganzhi: gz, ko: GAN_KO[g] + ZHI_KO[z],
    taese: JUNG_GAN[g] + JUNG_ZHI[z],      // 태세수 = 중천수(천간) + 중천수(지지)
    wolgeon: SUN_GAN[g] + SUN_ZHI[z],      // 월건수 = 선천수(천간) + 선천수(지지)
    iljin: SUN_GAN[g] + JUNG_ZHI[z],       // 일진수 = 선천수(천간) + 중천수(지지)
  };
}
/** 그 해(음력 연도 라벨)의 연간지 */
export const yearGanzhi = y => GAN[mod(y - 4, 10)] + ZHI[mod(y - 4, 12)];
/** 그 해 음력 n월(평달)의 월간지: 정월=寅월, 월간은 오호둔(연간 갑·기→丙寅, 을·경→戊寅, 병·신→庚寅, 정·임→壬寅, 무·계→甲寅) */
export function monthGanzhi(year, n) {
  const ys = mod(year - 4, 10);
  return GAN[mod((ys % 5) * 2 + 2 + (n - 1), 10)] + ZHI[mod(n + 1, 12)];
}

const wrap = (sum, n) => sum % n === 0 ? n : sum % n;   // 나머지 0이면 n

function normSolar(s) {
  if (typeof s === 'string') { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim()); if (!m) throw new Error('solarDate 형식은 YYYY-MM-DD'); return { y: +m[1], m: +m[2], d: +m[3] }; }
  return { y: s.y ?? s.year, m: s.m ?? s.month, d: s.d ?? s.day };
}

/**
 * 토정비결 작괘.
 * @param {{lunarYear?:number, lunarMonth?:number, lunarDay?:number, leap?:boolean, solarDate?:string|{y,m,d}}} birth
 *        solarDate 가 있으면 천문연 기준표로 음력으로 바꿔 쓴다(lunar* 는 무시).
 * @param {number} targetYear 보는 해(음력 연도 라벨 = 그 해의 간지 해, 예: 2027 → 丁未)
 * @returns {{code:string, upper:number, middle:number, lower:number, inputs:object, notes:string[]}}
 */
export function tojeong(birth, targetYear) {
  const notes = [];
  if (!Number.isInteger(targetYear) || targetYear < LUNAR_FIRST_YEAR || targetYear > LUNAR_LAST_YEAR) throw new RangeError(`보는 해는 ${LUNAR_FIRST_YEAR}~${LUNAR_LAST_YEAR} 정수`);
  let { lunarYear, lunarMonth, lunarDay, leap } = birth || {};
  let solar = null;
  if (birth?.solarDate != null) {
    solar = normSolar(birth.solarDate);
    const l = solarToLunar(solar.y, solar.m, solar.d);
    if (!l) throw new RangeError(`양력 ${solar.y}-${solar.m}-${solar.d} 는 천문연 기준표(1900~2050) 밖`);
    ({ year: lunarYear, month: lunarMonth, day: lunarDay, leap } = l);
    notes.push(`양력 ${solar.y}-${solar.m}-${solar.d} → 음력 ${lunarYear}-${lunarMonth}-${lunarDay}${leap ? '(윤달)' : ''} (천문연 기준표)`);
  }
  leap = !!leap;
  for (const [k, v, lo, hi] of [['lunarYear', lunarYear, 1, 9999], ['lunarMonth', lunarMonth, 1, 12], ['lunarDay', lunarDay, 1, 30]])
    if (!Number.isInteger(v) || v < lo || v > hi) throw new RangeError(`${k} 값 오류: ${v}`);
  if (lunarToSolar(lunarYear, lunarMonth, lunarDay, leap) === null) throw new RangeError(`존재하지 않는 음력 날짜: ${lunarYear}-${lunarMonth}-${lunarDay}${leap ? ' 윤달' : ''}`);

  const age = targetYear - lunarYear + 1;
  if (age < 1) throw new RangeError('보는 해가 음력 출생 해보다 앞섭니다');

  // 예외 1: 윤달생은 같은 번호의 평달로 본다(통례). 보는 해에 윤달이 껴 있어도 평달 쪽을 쓴다.
  if (leap) notes.push(`윤${lunarMonth}월생 → 평${lunarMonth}월로 계산(통례)`);

  const list = lunarMonths(targetYear);
  const mo = list?.find(x => x.month === lunarMonth && !x.leap);
  if (!mo) throw new RangeError(`${targetYear}년 음력 ${lunarMonth}월이 천문연 기준표에 없음(표 끝 범위)`);
  const monthDays = mo.days;   // 보는 해 그 음력 월의 실제 대소(30/29)

  // 예외 2: 생일이 30일인데 보는 해 그 달이 29일(소월)이면 29일(그믐)로 당겨 일진을 잡는다. 하괘의 생일수는 원래 생일(30)을 쓴다.
  let iljinDay = lunarDay;
  if (lunarDay > monthDays) { iljinDay = monthDays; notes.push(`${targetYear}년 음력 ${lunarMonth}월은 ${monthDays}일까지라 ${lunarDay}일 → ${iljinDay}일의 일진으로 계산`); }
  const sd = lunarToSolar(targetYear, lunarMonth, iljinDay, false);
  if (!sd) throw new RangeError(`${targetYear}-${lunarMonth}-${iljinDay} 음력→양력 변환 실패`);

  const taese = ganzhiNumbers(yearGanzhi(targetYear));
  const wolgeon = ganzhiNumbers(monthGanzhi(targetYear, lunarMonth));
  const iljin = ganzhiNumbers(dayPillar(sd.y, sd.m, sd.d));   // 천문연 일진과 일치하는 엔진 값

  const sU = age + taese.taese, sM = monthDays + wolgeon.wolgeon, sL = lunarDay + iljin.iljin;
  const upper = wrap(sU, 8), middle = wrap(sM, 6), lower = wrap(sL, 3);
  return {
    code: `${upper}${middle}${lower}`, upper, middle, lower,
    inputs: {
      targetYear, age,
      birth: { lunarYear, lunarMonth, lunarDay, leap, solar },
      taese: { ganzhi: taese.ganzhi, ko: taese.ko, value: taese.taese },
      monthDays, wolgeon: { ganzhi: wolgeon.ganzhi, ko: wolgeon.ko, value: wolgeon.wolgeon },
      birthDayUsed: lunarDay, iljinDay, iljinSolar: sd,
      iljin: { ganzhi: iljin.ganzhi, ko: iljin.ko, value: iljin.iljin },
      sums: { upper: sU, middle: sM, lower: sL },
    },
    notes,
  };
}
