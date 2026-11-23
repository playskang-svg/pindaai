// 사주 풀이용 명식 어댑터. 만세력 계산은 src/engine 함수를 "호출만" 한다(여기서 직접 계산하지 않음).
// 엔진의 함수 이름이나 반환 모양이 바뀌면 이 파일만 고치면 된다.
import { fourPillars, daeun, dayPillar, yearMonthPillars } from '../engine/pillars.js';
import { lunarToSolar, kasiTermsUtc, TERM_NAMES } from '../engine/kasi-lunar.js';

const HOUR = 3600000, DAY = 86400000;
const kstDate = ms => new Date(ms + 9 * HOUR).toISOString().slice(0, 10);

/** 화면 입력 { name, date:'YYYY-MM-DD', calendar:'양력'|'음력'|'음력(윤달)', time:'HH:MM'|'', gender } → 엔진 입력 */
export function parseBirth(input) {
  const m = String(input?.date || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  let [y, mo, d] = [+m[1], +m[2], +m[3]];
  const cal = String(input.calendar || '양력');
  if (cal.startsWith('음력')) {
    const k = lunarToSolar(y, mo, d, cal.includes('윤'));
    if (!k) return null;   // 없는 날짜이거나 기준표(1900~2050) 밖
    [y, mo, d] = [k.y, k.m, k.d];
  } else if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
  const t = String(input.time || '').match(/^(\d{1,2}):(\d{2})$/);
  const hasTime = !!t && +t[1] < 24 && +t[2] < 60;
  const g = String(input.gender || '');
  return { y, mo, d, h: hasTime ? +t[1] : undefined, mi: hasTime ? +t[2] : undefined, hasTime, gender: /^(여|f)/i.test(g) ? 'F' : /^(남|m)/i.test(g) ? 'M' : null };
}

/**
 * 입력 → 사주 풀이 엔진이 쓰는 명식.
 * options 는 엔진 fourPillars 의 옵션(진태양시 solarTime, 자시 ziMode 등)을 그대로 넘긴다.
 */
export function buildChart(input, options = {}) {
  const b = parseBirth(input);
  if (!b) return null;
  const fp = fourPillars({ y: b.y, mo: b.mo, d: b.d, h: b.h, mi: b.mi, hasTime: b.hasTime }, options);
  let du = null;
  if (b.gender) { try { du = daeun(fp.time.utcMs, b.gender, { count: 10 }); } catch { du = null; } }
  return {
    name: String(input.name || '').trim().slice(0, 20), gender: b.gender,
    birth: { y: b.y, mo: b.mo, d: b.d, h: b.hasTime ? b.h : null, mi: b.hasTime ? b.mi : null, hasTime: b.hasTime },
    pillars: { year: fp.year, month: fp.month, day: fp.day, hour: fp.hour || null },
    daeun: du, notes: fp.notes || [], boundary: fp.boundary || null, lateZi: !!fp.time?.lateZi, termSource: fp.termSource,
  };
}

/** 2027 정미년(입춘 2027 ~ 입춘 2028 직전)의 월운 12개와 일진 */
let cache2027 = null;
export function context2027() {
  if (cache2027) return cache2027;
  const a = kasiTermsUtc(2027), b = kasiTermsUtc(2028);
  if (!a || !b) return null;
  const starts = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].map(i => ({ ms: a[i], term: TERM_NAMES[i] })).concat([{ ms: b[0], term: TERM_NAMES[0] }]);
  const endMs = b[2];
  const months = starts.map((s, i) => {
    const next = i < 11 ? starts[i + 1].ms : endMs, ym = yearMonthPillars(s.ms + 60000);
    const sd = kstDate(s.ms), ed = kstDate(next);
    return { no: i + 1, ganzhi: ym.month, term: s.term, start: sd, end: ed, label: `${+sd.slice(5, 7)}월 ${+sd.slice(8)}일~${+ed.slice(5, 7)}월 ${+ed.slice(8)}일` };
  });
  const days = [];
  for (let t = Date.parse(months[0].start + 'T00:00:00Z'); t <= Date.parse(months[11].end + 'T00:00:00Z'); t += DAY) {
    const x = new Date(t);
    days.push({ date: x.toISOString().slice(0, 10), ganzhi: dayPillar(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()) });
  }
  cache2027 = { year: 2027, ganzhi: yearMonthPillars(a[2] + 60000).year, months, days };
  return cache2027;
}

/** 오늘(한국 날짜) */
export function todayKst(now = new Date()) {
  const k = new Date(now.getTime() + 9 * HOUR);
  return { y: k.getUTCFullYear(), mo: k.getUTCMonth() + 1, d: k.getUTCDate() };
}
