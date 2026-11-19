// 한국천문연구원 기준표(kasi-table.js)로 음력 ↔ 양력, 24절기 시각을 읽는다. 순수 함수.
// 한국 음력은 동경 135도 기준이라 중국 음력(동경 120도, lunar-javascript)과 초하루·윤달이 가끔 다르다.
// 1900~2050년 대조 결과는 docs/revamp/ENGINE-VERIFY.md 참고.
import { LUNAR, LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, TERMS, TERM_FIRST_YEAR, TERM_LAST_YEAR } from './kasi-table.js';

const DAY = 86400000, MIN = 60000, BASE = Date.UTC(1900, 0, 1);
export const TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];
export { LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, TERM_FIRST_YEAR, TERM_LAST_YEAR };

const monthCache = new Map();
/** 음력 한 해의 달 목록: [{ month, leap, start(1900-01-01부터 일수), days }] . 표에 없는 해는 null */
export function lunarMonths(lunarYear) {
  if (monthCache.has(lunarYear)) return monthCache.get(lunarYear);
  const row = LUNAR[lunarYear];
  let list = null;
  if (row) {
    const [start, leap, n, bits] = row;
    list = []; let off = start;
    for (let i = 0; i < n; i++) {
      const isLeap = leap > 0 && i === leap;
      const days = (bits >> i) & 1 ? 30 : 29;
      list.push({ month: leap > 0 && i >= leap ? i : i + 1, leap: isLeap, start: off, days });
      off += days;
    }
  }
  monthCache.set(lunarYear, list);
  return list;
}
/** 그 음력 해의 윤달 번호(없으면 0). 표 밖이면 undefined */
export const leapMonthOf = lunarYear => LUNAR[lunarYear]?.[1];

/**
 * 음력 → 양력. 반환: {y, m, d}
 *   undefined = 기준표 범위 밖(다른 계산기로 넘길 것), null = 범위 안인데 없는 날짜(없는 윤달, 작은달의 30일)
 */
export function lunarToSolar(lunarYear, month, day, leap = false) {
  const list = lunarMonths(lunarYear);
  if (!list) return undefined;
  const hit = list.find(x => x.month === month && x.leap === !!leap);
  if (!hit) {   // 표가 한 해를 다 담고 있으면 없는 달, 마지막 해처럼 중간에 끊겼으면 끊긴 뒤의 달만 범위 밖
    const complete = list.length >= (LUNAR[lunarYear][1] ? 13 : 12);
    return complete || !(month >= 1 && month <= 12) || month <= list[list.length - 1].month ? null : undefined;
  }
  if (!Number.isInteger(day) || day < 1 || day > hit.days) return null;
  const t = new Date(BASE + (hit.start + day - 1) * DAY);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** 양력 → 음력. 반환: {year, month, day, leap, monthDays} 또는 undefined(기준표 범위 밖) */
export function solarToLunar(y, m, d) {
  const off = Math.round((Date.UTC(y, m - 1, d) - BASE) / DAY);
  for (const ly of [y, y - 1]) {
    const list = lunarMonths(ly);
    if (!list || off < list[0].start) continue;
    for (const x of list) if (off < x.start + x.days) return { year: ly, month: x.month, day: off - x.start + 1, leap: x.leap, monthDays: x.days };
    return undefined;   // 그 음력 해의 표가 끝난 뒤(2050년 섣달)
  }
  return undefined;
}

const termCache = new Map();
/** 그 양력 해의 24절기 시각(UTC ms, 분 단위) 24개. 소한(0)~동지(23). 표 밖이면 null */
export function kasiTermsUtc(year) {
  if (year < TERM_FIRST_YEAR || year > TERM_LAST_YEAR) return null;
  if (termCache.has(year)) return termCache.get(year);
  const base = Date.UTC(year, 0, 1) - 9 * 3600000, at = (year - TERM_FIRST_YEAR) * 96, out = [];
  for (let i = 0; i < 24; i++) out.push(base + parseInt(TERMS.slice(at + i * 4, at + i * 4 + 4), 36) * MIN);
  termCache.set(year, out);
  return out;
}
