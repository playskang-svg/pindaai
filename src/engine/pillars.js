// 사주 네 기둥 계산 (연주·월주는 절입 "순간" 기준, 일주·시주는 기준 시계 기준)
//
// 연주·월주: 한국천문연구원 24절기 시각(1920~2028, 분 단위)을 먼저 쓰고,
//            그 밖의 해는 lunar-javascript 절기표를 쓴다. lunar-javascript 의 절기 시각은 중국 표준시(UTC+8)라
//            반드시 UTC+8 시계로 바꿔 넣어야 한다(한국 시계를 그대로 넣으면 절입 직전 1시간이 틀린다).
// 일주: 율리우스 적일 기반 60갑자 (천문연 일진 1900~2050년 55,152일과 전부 일치)
// 시주: 일간 기준 오자둔(五子遁)
import lunarPkg from 'lunar-javascript';
import { kasiTermsUtc, TERM_NAMES } from './kasi-lunar.js';
import { resolveBirthTime, pillarClock } from './korea-time.js';

const { Solar } = lunarPkg;
const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const mod = (a, n) => ((a % n) + n) % n;
const gz60 = i => GAN[mod(i, 10)] + ZHI[mod(i, 12)];
const TERM_CN = { 小寒: '소한', 立春: '입춘', 惊蛰: '경칩', 清明: '청명', 立夏: '입하', 芒种: '망종', 小暑: '소서', 立秋: '입추', 白露: '백로', 寒露: '한로', 立冬: '입동', 大雪: '대설' };

/** 양력 날짜의 일주 번호(甲子=0) */
export const dayPillarIndex = (y, m, d) => mod(Math.floor(Date.UTC(y, m - 1, d) / DAY) + 2440588 + 49, 60);
export const dayPillar = (y, m, d) => gz60(dayPillarIndex(y, m, d));

/** 연주·월주: 사주 연도(입춘 기준)와 월 번호(寅월=1 … 丑월=12)로 간지를 만든다 */
function fromYearMonth(sajuYear, monthNo) {
  const yi = mod(sajuYear - 4, 60);
  const monthStem = mod((yi % 10 % 5) * 2 + 2 + (monthNo - 1), 10);
  return { year: gz60(yi), month: GAN[monthStem] + ZHI[mod(monthNo + 1, 12)] };
}

/**
 * 절대 시각(UTC ms)의 연주·월주.
 * 반환: { year, month, source: 'kasi' | 'lunar-javascript', prevJie: {name, utcMs}, nextJie: {name, utcMs} }
 * 비교는 분 단위: 출생 분 >= 절입 분이면 새 달.
 * forceFallback: 검증용. 천문연 표를 쓰지 않고 lunar-javascript 경로만 탄다.
 */
export function yearMonthPillars(utcMs, { forceFallback = false } = {}) {
  const t = Math.floor(utcMs / MIN) * MIN;
  const Y = new Date(t + 9 * HOUR).getUTCFullYear();
  const terms = forceFallback ? null : kasiTermsUtc(Y);
  if (terms) {
    let j = -2;   // 그해에 지난 마지막 절(節)의 번호. -2 = 아직 소한 전
    for (let i = 0; i < 24; i += 2) if (t >= terms[i]) j = i;
    const sajuYear = j >= 2 ? Y : Y - 1;
    const monthNo = j === -2 ? 11 : j === 0 ? 12 : j / 2;
    const prevT = j === -2 ? kasiTermsUtc(Y - 1)?.[22] : terms[j];
    const nextT = j === 22 ? kasiTermsUtc(Y + 1)?.[0] : terms[j + 2];
    return {
      ...fromYearMonth(sajuYear, monthNo), source: 'kasi',
      prevJie: prevT != null ? { name: TERM_NAMES[j === -2 ? 22 : j], utcMs: prevT } : null,
      nextJie: nextT != null ? { name: TERM_NAMES[j === 22 ? 0 : j + 2], utcMs: nextT } : null,
    };
  }
  const b = new Date(t + 8 * HOUR);   // lunar-javascript 는 중국 표준시 기준
  const lunar = Solar.fromYmdHms(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate(), b.getUTCHours(), b.getUTCMinutes(), 0).getLunar();
  const jie = q => { if (!q) return null; const s = q.getSolar(); return { name: TERM_CN[q.getName()] || q.getName(), utcMs: Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * HOUR }; };
  let prevJie = null, nextJie = null;
  try { prevJie = jie(lunar.getPrevJie(false)); nextJie = jie(lunar.getNextJie(false)); } catch { /* 절기 정보 없이 진행 */ }
  return { year: lunar.getYearInGanZhiExact(), month: lunar.getMonthInGanZhiExact(), source: 'lunar-javascript', prevJie, nextJie };
}

/** 시주: 시지 번호와 "시간(時干)을 세울 날"의 일간으로 */
export function hourPillar(hourBranch, stemDayIndex) {
  return GAN[mod((stemDayIndex % 10 % 5) * 2 + hourBranch, 10)] + ZHI[hourBranch];
}

/**
 * 절대 시각으로 네 기둥을 구한다(시각 해석이 이미 끝난 경우).
 * @param {number} utcMs
 * @param {{hasTime?:boolean, clockOffsetSec?:number, ziMode?:string, yajaHourStem?:string, dayDate?:{y,mo,d}}} o
 *   hasTime=false 이면 시주 없음. dayDate 를 주면 그 날짜로 일주를 세운다(시간 모름일 때 출생일 그대로).
 */
export function pillarsAtUtc(utcMs, o = {}) {
  const hasTime = o.hasTime !== false;
  const pc = pillarClock(utcMs, o);
  const ym = yearMonthPillars(utcMs);
  const dd = o.dayDate || (hasTime ? pc.dayDate : { y: pc.clock.y, mo: pc.clock.mo, d: pc.clock.d });
  const day = dayPillar(dd.y, dd.mo, dd.d);
  const hour = hasTime ? hourPillar(pc.hourBranch, dayPillarIndex(pc.hourStemDate.y, pc.hourStemDate.mo, pc.hourStemDate.d)) : null;
  const near = [ym.prevJie, ym.nextJie].filter(Boolean).map(j => ({ name: j.name, utcMs: j.utcMs, minutes: Math.round((Math.floor(utcMs / MIN) * MIN - j.utcMs) / MIN) }))
    .sort((a, b) => Math.abs(a.minutes) - Math.abs(b.minutes))[0] || null;
  return { year: ym.year, month: ym.month, day, hour, hasTime, termSource: ym.source, prevJie: ym.prevJie, nextJie: ym.nextJie, nearestJie: near, clock: pc.clock, lateZi: hasTime && pc.lateZi };
}

/**
 * 대운. 절입까지의 시간을 3일 = 1년(1일 = 4개월, 2시간 = 10일) 비율로 분 단위까지 환산한다.
 *   순행(양년생 남자·음년생 여자): 출생 → 다음 절입 / 역행: 직전 절입 → 출생
 * @param {number} utcMs 출생 순간
 * @param {'M'|'F'} gender
 * 반환: { forward, term, minutesToTerm, start:{years,months,days}(출생 후 대운이 시작될 때까지), startDate, daeunsu(날수÷3 반올림, 최소 1),
 *         list:[{ganzhi, startYear, age(세는 나이), fullAge(만 나이)}] } 또는 null(절기 정보를 구하지 못함)
 */
export function daeun(utcMs, gender, { count = 10 } = {}) {
  const ym = yearMonthPillars(utcMs);
  const forward = (gender === 'M') === (GAN.indexOf(ym.year[0]) % 2 === 0);
  const term = forward ? ym.nextJie : ym.prevJie;
  if (!term) return null;
  const t = Math.floor(utcMs / MIN) * MIN;
  const minutes = Math.floor(Math.abs(term.utcMs - t) / MIN);
  const start = { years: Math.floor(minutes / 4320), months: Math.floor((minutes % 4320) / 360), days: Math.floor((minutes % 360) / 12) };
  const b = new Date(t + 9 * HOUR), by = b.getUTCFullYear();   // 출생일(한국 표준시 달력)
  const m0 = b.getUTCMonth() + start.months, y1 = by + start.years + Math.floor(m0 / 12), m1 = m0 % 12;
  const d1 = Math.min(b.getUTCDate(), new Date(Date.UTC(y1, m1 + 1, 0)).getUTCDate());   // 달 끝을 넘지 않게
  const s = new Date(Date.UTC(y1, m1, d1 + start.days));
  let mi = 0; while (gz60(mi) !== ym.month) mi++;
  const list = [];
  for (let k = 1; k <= count; k++) {
    const startYear = s.getUTCFullYear() + (k - 1) * 10;
    list.push({ ganzhi: gz60(mi + (forward ? k : -k)), startYear, age: startYear - by + 1, fullAge: startYear - by });
  }
  return { forward, term, minutesToTerm: minutes, start, startDate: s.toISOString().slice(0, 10), daeunsu: Math.max(1, Math.round(minutes / 4320)), list, termSource: ym.source };
}

/**
 * 출생 입력(양력 벽시계 + 옵션) → 네 기둥과 근거.
 * birth, options 는 korea-time.js 의 resolveBirthTime 과 같다.
 * 반환 boundary:
 *   nearTerm   절입 시각과 2분 이내(천문연 시각이 분 단위라 단정할 수 없는 구간)
 *   uncertain  시간 모름 + 출생일에 절입이 있어 연주·월주가 둘 중 하나. alternatives 에 두 경우를 담는다
 */
export function fourPillars(birth, options = {}) {
  const rt = resolveBirthTime(birth, options);
  const p = pillarsAtUtc(rt.utcMs, { hasTime: rt.hasTime, clockOffsetSec: rt.clockOffsetSec, ziMode: rt.ziMode, yajaHourStem: options.yajaHourStem, dayDate: rt.hasTime ? undefined : rt.dayDate });
  const boundary = { nearTerm: false, uncertain: false, alternatives: null, term: p.nearestJie };
  const notes = [...rt.notes];
  if (rt.hasTime) {
    if (p.nearestJie && Math.abs(p.nearestJie.minutes) <= 2) { boundary.nearTerm = true; notes.push(`절입(${p.nearestJie.name}) 시각과 ${Math.abs(p.nearestJie.minutes)}분 차이. 연주·월주는 출생 시각 기록의 정확도에 달려 있음`); }
  } else {
    const start = rt.utcMs - 12 * HOUR, end = rt.utcMs + 12 * HOUR - MIN;   // 출생일 0시~23시 59분(당시 시계)
    const a = yearMonthPillars(start), b = yearMonthPillars(end);
    if (a.month !== b.month) {
      boundary.uncertain = true;
      boundary.alternatives = [{ when: '절입 전', year: a.year, month: a.month }, { when: '절입 후', year: b.year, month: b.month }];
      notes.push(`태어난 날에 절입(${b.prevJie?.name || ''})이 있어 시간에 따라 월주가 ${a.month} 또는 ${b.month}. 정오 기준으로 계산함`);
    }
    notes.push('태어난 시간을 몰라 시주를 세우지 않음');
  }
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, pillars: [p.year, p.month, p.day, ...(p.hour ? [p.hour] : [])], hasTime: rt.hasTime, termSource: p.termSource, prevJie: p.prevJie, nextJie: p.nextJie, boundary, time: rt, notes };
}
