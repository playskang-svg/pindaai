// 한국 출생시각 보정 (순수 함수, 외부 의존 없음. Cloudflare Workers·Node 공용)
//
// 하는 일
//   1) 출생 당시 벽시계 시각 → 절대 시각(UTC). 표준시 변경 이력과 서머타임을 반영한다.
//   2) 일주·시주를 읽을 "기준 시계"를 정한다: 한국 표준시(UTC+9) / 당시 법정 표준시 / 진태양시(경도 보정).
//   3) 야자시·조자시 처리 방식에 따라 일주가 넘어가는 시점을 정한다.
//   4) 해외 출생: UTC 오프셋(분) 또는 IANA 시간대 이름을 받아 같은 절차로 처리한다.
//
// 출처 (2026-11-19 확인)
//   [A] IANA Time Zone Database 2026f, 파일 asia, "Zone Asia/Seoul" 과 "Rule ROK"
//       https://github.com/eggert/tz/blob/main/asia  (https://www.iana.org/time-zones)
//       Zone Asia/Seoul  8:27:52 LMT ~1908-04-01 / 8:30 ~1912-01-01 / 9:00 ~1954-03-21 / 8:30 ~1961-08-10 / 9:00
//       Rule ROK 1948 Jun 1 0:00 +1:00 ~ Sep 12 24:00 | 1949 Apr 3 0:00 ~ Sep Sat>=7 24:00 | 1950 Apr 1 0:00 ~ Sep Sat>=7 24:00
//                1951 May 6 0:00 ~ Sep Sat>=7 24:00 | 1955 May 5 0:00 ~ Sep 8 24:00 | 1956 May 20 0:00 ~ Sep 29 24:00
//                1957~1960 May Sun>=1 0:00 ~ Sep Sat>=17 24:00 | 1987~1988 May Sun>=8 2:00 ~ Oct Sun>=8 3:00
//   [B] [A]가 인용한 1차 근거
//       표준시: 관보 제3994호 칙령 제5호(1908), 조선총독부 관보 제367호 고시 제338호(1912),
//               대통령령 제876호 표준자오선변경에관한건(1954-03-17) 조문 "단기4287년 3월 21일 오전영시30분부터 동경127도30분을 표준자오선으로 한다"
//                 (위키문헌 조문, 국가기록원 이달의 기록 2011년 3월 "1954년 3월 21일 오전 0시 30분부터")
//               법률 제676호 표준자오선변경에관한법률(1961-08-07) 조문 "단기 4294년 8월 10일부터 동경 135도의 자오선을 표준자오선으로 하고
//                 동일의 영시를 영시30분으로 한다"
//       ※ [A]는 1954년 변경을 3월 21일 0시(UTC+9)로 적었지만 대통령령 조문은 0시 30분이다. 이 모듈은 조문을 따른다.
//         두 자료가 다른 구간은 1954-03-20 15:00~15:30 UTC 의 30분뿐이다.
//       서머타임 종료 고시(국가기록원 관보 열람, theme.archives.go.kr archiveEventId 0027977557·0027978341·0027979690·0027981189·0027982974·0028044104):
//               1955-09-08, 1956-09-29, 1957-09-21 24시, 1958-09-20 24시, 1959-09-19 24시, 1960-09-17 24시
//       1987~1988: 표준시에관한법률(법률 제3919호, 1986-12-31), 일광절약시간제실시에관한규정(대통령령 제12136호, 1987-04-07)
//                  "매년 5월 둘째 일요일 오전2시를 오전3시로…", 폐지 대통령령 제12703호(1989-05-08)
//   [C] 검산: Node/브라우저 내장 ICU 시간대 자료(Intl, timeZone "Asia/Seoul")와 1900~2030년 644,276개 시점을 대조
//       (tools/test-korea-time.mjs, 1945~1962·1986~1989년은 30분 간격). 서머타임 시작·종료 시각은 [A] 표기를
//       요일 규칙에서 날짜로 풀어 아래 표에 적었다.
//   [D] 교차 확인: 한국어 위키백과 "한국 표준시" 문서의 "대한민국의 일광 절약 시간제 실시 시기" 12개 구간
//       (1948.06.01 00:00~09.13 00:00 … 1988.05.08 02:00~10.09 03:00)이 아래 KOREA_DST_PERIODS 와 전부 같다.
//       같은 문서: 1912-01-01 0시 → 0시 30분, 1954-03-21 0시 30분 → 0시, 1961-08-10 0시 → 0시 30분 (아래 표와 같음).
//       https://ko.wikipedia.org/wiki/한국_표준시
//   한계: 1955·1956년 종료 고시는 날짜만 있고 시각이 없어 [A]가 24:00으로 둔 것이다. 1948~1951년은 신문 기사 기반이다.
//         1954~1961년에 항공·해운·기상 분야는 UTC+9를 계속 썼다는 기록이 있다([A] 주석). 병원 기록은 법정시로 본다.

const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const wall = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);

/** 서울 경도(진태양시 기본값). 동경 126°58′41″ */
export const SEOUL_LONGITUDE = 126.978;

/** 한국 표준시 이력. fromWall = 새 표준시가 시작된 순간을 "직전 시계"로 읽은 값 */
export const KOREA_STANDARD_PERIODS = [
  { fromWall: null, offsetSec: 30472, label: '서울 지방평균시 (UTC+8:27:52)' },
  { fromWall: [1908, 4, 1, 0, 0], offsetSec: 30600, label: 'UTC+8:30 (동경 127.5도)' },
  { fromWall: [1912, 1, 1, 0, 0], offsetSec: 32400, label: 'UTC+9 (동경 135도)' },
  { fromWall: [1954, 3, 21, 0, 30], offsetSec: 30600, label: 'UTC+8:30 (동경 127.5도)' },   // 0시 30분 → 0시 (대통령령 제876호)
  { fromWall: [1961, 8, 10, 0, 0], offsetSec: 32400, label: 'UTC+9 (동경 135도)' },
];
{ // 시작 순간을 UTC로 풀어 둔다 (직전 구간의 오프셋으로 환산)
  let prev = null;
  for (const p of KOREA_STANDARD_PERIODS) { p.fromUtc = p.fromWall ? wall(...p.fromWall) - prev.offsetSec * 1000 : -Infinity; prev = p; }
}

/** 한국 서머타임(일광절약시간). start = 시작 순간의 표준시 벽시계, end = 끝나는 순간의 서머타임 벽시계. 모두 +1시간 */
export const KOREA_DST_PERIODS = [
  { start: [1948, 6, 1, 0, 0], end: [1948, 9, 13, 0, 0] },    // 9월 12일 24:00
  { start: [1949, 4, 3, 0, 0], end: [1949, 9, 11, 0, 0] },    // 9월 둘째 토요일(10일) 24:00
  { start: [1950, 4, 1, 0, 0], end: [1950, 9, 10, 0, 0] },    // 9일 24:00
  { start: [1951, 5, 6, 0, 0], end: [1951, 9, 9, 0, 0] },     // 8일 24:00
  { start: [1955, 5, 5, 0, 0], end: [1955, 9, 9, 0, 0] },     // 8일 24:00 (표준시 UTC+8:30 → 서머타임 UTC+9:30)
  { start: [1956, 5, 20, 0, 0], end: [1956, 9, 30, 0, 0] },   // 29일 24:00
  { start: [1957, 5, 5, 0, 0], end: [1957, 9, 22, 0, 0] },    // 21일 24:00
  { start: [1958, 5, 4, 0, 0], end: [1958, 9, 21, 0, 0] },    // 20일 24:00
  { start: [1959, 5, 3, 0, 0], end: [1959, 9, 20, 0, 0] },    // 19일 24:00
  { start: [1960, 5, 1, 0, 0], end: [1960, 9, 18, 0, 0] },    // 17일 24:00
  { start: [1987, 5, 10, 2, 0], end: [1987, 10, 11, 3, 0] },  // 02:00 → 03:00, 끝은 03:00 → 02:00
  { start: [1988, 5, 8, 2, 0], end: [1988, 10, 9, 3, 0] },
];
const stdAt = utcMs => { let cur = KOREA_STANDARD_PERIODS[0]; for (const p of KOREA_STANDARD_PERIODS) if (utcMs >= p.fromUtc) cur = p; return cur; };
for (const p of KOREA_DST_PERIODS) {
  const std = stdAt(wall(...p.start) - 9 * HOUR).offsetSec;
  p.stdOffsetSec = std;
  p.startUtc = wall(...p.start) - std * 1000;
  p.endUtc = wall(...p.end) - (std + 3600) * 1000;
}

/** 어느 순간(UTC ms)의 한국 법정시: 전체 오프셋, 표준시 오프셋, 서머타임(초) */
export function koreaOffsetAt(utcMs) {
  const std = stdAt(utcMs);
  const dst = KOREA_DST_PERIODS.some(p => utcMs >= p.startUtc && utcMs < p.endUtc) ? 3600 : 0;
  return { offsetSec: std.offsetSec + dst, stdOffsetSec: std.offsetSec, dstSec: dst, label: std.label + (dst ? ' + 서머타임 1시간' : '') };
}

const KOREA_OFFSETS = [30472, 30600, 32400, 34200, 36000];   // 한국에서 쓰인 모든 오프셋(초)

/**
 * 한국 벽시계 시각 → UTC.
 * - 겹치는 시각(서머타임이 끝난 직후 1시간, 1954-03-21 00:00~00:29): fold 'first'(기본, 앞선 순간) 또는 'second'
 * - 없는 시각(서머타임 시작 직후 1시간 등): 바뀌기 전 오프셋으로 읽고 gap=true
 */
export function koreaWallToUtc(y, mo, d, h = 12, mi = 0, { fold = 'first' } = {}) {
  const w = wall(y, mo, d, h, mi);
  const hits = KOREA_OFFSETS.map(o => w - o * 1000).filter((u, i) => koreaOffsetAt(u).offsetSec === KOREA_OFFSETS[i]).sort((a, b) => a - b);
  let utcMs, gap = false;
  if (hits.length) utcMs = fold === 'second' ? hits[hits.length - 1] : hits[0];
  else { gap = true; utcMs = w - koreaOffsetAt(w - 13 * HOUR).offsetSec * 1000; }
  return { utcMs, ...koreaOffsetAt(utcMs), ambiguous: hits.length > 1, gap };
}

/* ---------- 해외 출생: IANA 시간대 (Intl 내장 자료 사용) ---------- */
const fmtCache = new Map();
function zoneOffsetSec(timeZone, utcMs) {
  let f = fmtCache.get(timeZone);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short' }); fmtCache.set(timeZone, f); }
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map(x => [x.type, x.value]));
  const year = p.era === 'BC' ? 1 - +p.year : +p.year;
  return Math.round((Date.UTC(year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(utcMs / 1000) * 1000) / 1000);
}
function zoneWallToUtc(timeZone, y, mo, d, h, mi, fold) {
  const w = wall(y, mo, d, h, mi);
  const cands = [...new Set([-DAY, 0, DAY].map(s => zoneOffsetSec(timeZone, w + s)))];
  const hits = cands.map(o => w - o * 1000).filter((u, i) => zoneOffsetSec(timeZone, u) === cands[i]).sort((a, b) => a - b);
  let utcMs, gap = false;
  if (hits.length) utcMs = fold === 'second' ? hits[hits.length - 1] : hits[0];
  else { gap = true; utcMs = w - zoneOffsetSec(timeZone, w - DAY) * 1000; }
  const offsetSec = zoneOffsetSec(timeZone, utcMs);
  const yr = new Date(utcMs).getUTCFullYear();
  const stdOffsetSec = Math.min(zoneOffsetSec(timeZone, Date.UTC(yr, 0, 15)), zoneOffsetSec(timeZone, Date.UTC(yr, 6, 15)), offsetSec);   // 그해 겨울·여름 중 작은 값 = 표준시
  return { utcMs, offsetSec, stdOffsetSec, dstSec: offsetSec - stdOffsetSec, label: timeZone, ambiguous: hits.length > 1, gap };
}

/* ---------- 진태양시 ---------- */
/** 균시차(분). 진태양시 - 평균태양시. Meeus 『Astronomical Algorithms』 28장 근사식(오차 수 초) */
export function equationOfTimeMinutes(utcMs) {
  const T = (utcMs / DAY + 2440587.5 - 2451545) / 36525, rad = Math.PI / 180;
  const L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) * rad;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * rad;
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const y = Math.tan((23.439291 - 0.0130042 * T) * rad / 2) ** 2;
  const E = y * Math.sin(2 * L0) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L0) - 0.5 * y * y * Math.sin(4 * L0) - 1.25 * e * e * Math.sin(2 * M);
  return E / rad * 4;
}
/** 진태양시 시계의 UTC 대비 오프셋(초). mode 'mean' = 경도 보정만(경도 1도 = 4분), 'apparent' = 경도 + 균시차 */
export function solarClockOffsetSec(longitude, utcMs, mode = 'mean') {
  return Math.round(longitude * 240 + (mode === 'apparent' ? equationOfTimeMinutes(utcMs) * 60 : 0));
}

/* ---------- 시지·자시 ---------- */
export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
/** 기준 시계의 시(0~23) → 시지 번호(子=0). 23시와 0시는 모두 子 */
export const hourBranchIndex = h => Math.floor((h + 1) / 2) % 12;
const parts = ms => { const t = new Date(ms); return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes() }; };

/**
 * 절대 시각 → 일주·시주를 읽을 기준 시계 값.
 * @param {number} utcMs
 * @param {object} o
 *   clockOffsetSec  기준 시계의 UTC 오프셋(초). 기본 32400(UTC+9)
 *   ziMode          'yaja'(기본): 23시대는 야자시. 일주는 당일, 시주의 천간은 다음 날 일간 기준(조자시와 같은 간지)
 *                   'unified': 23시부터 다음 날 일주로 넘김(자시를 나누지 않음)
 *   yajaHourStem    'next'(기본) | 'same': 야자시 시주의 천간을 다음 날/당일 일간 중 어느 쪽으로 세울지
 */
export function pillarClock(utcMs, { clockOffsetSec = 32400, ziMode = 'yaja', yajaHourStem = 'next' } = {}) {
  const c = parts(Math.floor((utcMs + clockOffsetSec * 1000) / MIN) * MIN);
  const lateZi = c.h === 23, earlyZi = c.h === 0;
  const next = parts(wall(c.y, c.mo, c.d) + DAY);
  const dayDate = lateZi && ziMode === 'unified' ? next : { y: c.y, mo: c.mo, d: c.d };
  const hourStemDate = lateZi && (ziMode === 'unified' || yajaHourStem === 'next') ? next : { y: c.y, mo: c.mo, d: c.d };
  return { clock: c, clockOffsetSec, lateZi, earlyZi, hourBranch: hourBranchIndex(c.h), dayDate: { y: dayDate.y, mo: dayDate.mo, d: dayDate.d }, hourStemDate: { y: hourStemDate.y, mo: hourStemDate.mo, d: hourStemDate.d }, ziMode };
}

/**
 * 출생 입력(양력 벽시계) → 계산에 쓸 시각 일체.
 * @param {{y:number, mo:number, d:number, h?:number, mi?:number, hasTime?:boolean}} birth  양력 날짜와 당시 시계 시각
 * @param {object} options
 *   zone       'Asia/Seoul'(기본, 위 이력표 사용) | IANA 시간대 이름(해외 출생) | 숫자(UTC 오프셋 분, 서머타임 포함한 당시 시계 기준)
 *   dstMinutes zone 이 숫자일 때 그 안에 든 서머타임 분(기본 0)
 *   frame      'auto'(기본): 한국은 UTC+9 고정 시계, 해외는 현지 표준시(서머타임 제거) / 'legal': 당시 법정 표준시(1954~1961 한국은 UTC+8:30)
 *   solarTime  'off'(기본) | 'mean'(경도 보정) | 'apparent'(경도 + 균시차). 켜면 frame 대신 진태양시 시계를 쓴다
 *   longitude  출생지 경도(동경 +). 한국 기본 126.978(서울). 해외는 반드시 넣어야 진태양시가 적용된다
 *   ziMode, yajaHourStem  pillarClock 참고
 *   fold       겹치는 시각 처리 'first' | 'second'
 * 시간 모름(hasTime=false): 정오로 계산하고 시주 없음(hourBranch=null)
 */
export function resolveBirthTime(birth, options = {}) {
  const { zone = 'Asia/Seoul', dstMinutes = 0, frame = 'auto', solarTime = 'off', ziMode = 'yaja', yajaHourStem = 'next', fold = 'first' } = options;
  const hasTime = birth.hasTime !== false && Number.isInteger(birth.h);
  const h = hasTime ? birth.h : 12, mi = hasTime ? (birth.mi || 0) : 0;
  const korea = zone === 'Asia/Seoul' || zone === 'korea' || zone == null;
  const notes = [];
  let r;
  if (korea) r = koreaWallToUtc(birth.y, birth.mo, birth.d, h, mi, { fold });
  else if (typeof zone === 'number') {
    r = { utcMs: wall(birth.y, birth.mo, birth.d, h, mi) - zone * MIN, offsetSec: zone * 60, stdOffsetSec: (zone - dstMinutes) * 60, dstSec: dstMinutes * 60, label: `UTC${zone >= 0 ? '+' : '-'}${Math.floor(Math.abs(zone) / 60)}:${String(Math.abs(zone) % 60).padStart(2, '0')}`, ambiguous: false, gap: false };
  } else r = zoneWallToUtc(zone, birth.y, birth.mo, birth.d, h, mi, fold);

  if (r.dstSec) notes.push(`출생 당시 서머타임 시행 중(${r.label}). 시계 시각에서 ${r.dstSec / 60}분을 빼 표준시로 환산함`);
  if (korea && r.stdOffsetSec === 30600) notes.push('출생 당시 한국 표준시는 UTC+8:30(동경 127.5도)');
  if (korea && r.stdOffsetSec === 30472) notes.push('1908-04-01 이전: 서울 지방평균시(UTC+8:27:52)로 읽음');
  if (r.ambiguous) notes.push(`시계가 뒤로 돌아가 두 번 지나간 시각. ${fold === 'second' ? '뒤' : '앞'} 순간으로 계산함`);
  if (r.gap) notes.push('시계가 건너뛴, 실제로는 없던 시각. 바뀌기 전 시계로 읽어 계산함');

  const lon = options.longitude ?? (korea ? SEOUL_LONGITUDE : null);
  let clockOffsetSec, clockLabel;
  if (solarTime !== 'off' && lon != null) {
    clockOffsetSec = solarClockOffsetSec(lon, r.utcMs, solarTime);
    clockLabel = solarTime === 'apparent' ? `진태양시(경도 ${lon}도 + 균시차)` : `평균태양시(경도 ${lon}도 보정)`;
  } else {
    if (solarTime !== 'off') notes.push('경도가 없어 진태양시 보정을 적용하지 않음');
    clockOffsetSec = korea && frame !== 'legal' ? 32400 : r.stdOffsetSec;
    clockLabel = korea && frame !== 'legal' ? '한국 표준시(UTC+9)' : '당시 현지 표준시';
  }
  const pc = pillarClock(r.utcMs, { clockOffsetSec, ziMode, yajaHourStem });
  if (hasTime && pc.lateZi) notes.push(ziMode === 'unified' ? '23시대 출생: 자시를 나누지 않는 방식이라 다음 날 일주로 계산함' : '23시대 출생(야자시): 일주는 당일, 시주는 자시로 계산함');
  return {
    hasTime, wall: { y: birth.y, mo: birth.mo, d: birth.d, h: hasTime ? h : null, mi: hasTime ? mi : null },
    utcMs: r.utcMs, offsetSec: r.offsetSec, stdOffsetSec: r.stdOffsetSec, dstSec: r.dstSec, zoneLabel: r.label, ambiguous: r.ambiguous, gap: r.gap,
    clock: pc.clock, clockOffsetSec, clockLabel, shiftMinutes: Math.round((clockOffsetSec - r.offsetSec) / 60),
    dayDate: hasTime ? pc.dayDate : { y: birth.y, mo: birth.mo, d: birth.d }, hourStemDate: hasTime ? pc.hourStemDate : null,
    hourBranch: hasTime ? pc.hourBranch : null, lateZi: hasTime && pc.lateZi, earlyZi: hasTime && pc.earlyZi, ziMode, notes,
  };
}
