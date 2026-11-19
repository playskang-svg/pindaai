// 한국 출생시각 보정 모듈 단위 테스트: node tools/test-korea-time.mjs
import * as A from 'astronomy-engine';
import { koreaOffsetAt, koreaWallToUtc, resolveBirthTime, pillarClock, equationOfTimeMinutes, solarClockOffsetSec, hourBranchIndex, KOREA_DST_PERIODS, BRANCHES } from '../src/engine/korea-time.js';

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : (fail++, console.log(`실패: ${name}\n   나온 값 ${JSON.stringify(got)}\n   기대 값 ${JSON.stringify(want)}`));
};
const iso = ms => new Date(ms).toISOString().slice(0, 16) + 'Z';
const w2u = (...a) => { const r = koreaWallToUtc(...a); return [iso(r.utcMs), r.offsetSec / 60, r.dstSec / 60, r.ambiguous, r.gap]; };

/* 1. 내장 시간대 자료(ICU, Asia/Seoul)와 전 구간 대조 */
{
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const icu = ms => { const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms) / 1000; };
  let n = 0, bad = 0, first = null, known = 0;
  // 알려진 차이: tz database 는 1954년 변경을 3월 21일 0시로, 대통령령 제876호 조문은 0시 30분으로 적는다. 모듈은 조문을 따른다
  const K0 = Date.UTC(1954, 2, 20, 15, 0), K1 = Date.UTC(1954, 2, 20, 15, 30);
  const scan = (from, to, stepMin) => { for (let t = Date.UTC(from, 0, 1); t < Date.UTC(to + 1, 0, 1); t += stepMin * 60000) { n++; const a = koreaOffsetAt(t).offsetSec, b = icu(t); if (a === b) continue; if (t >= K0 && t < K1 && a === 32400 && b === 30600) known++; else { bad++; first ||= `${iso(t)} 모듈 ${a} / ICU ${b}`; } } };
  scan(1900, 1944, 180); scan(1945, 1962, 30); scan(1963, 1985, 180); scan(1986, 1989, 30); scan(1990, 2030, 360);
  eq(`ICU Asia/Seoul 과 오프셋 대조 ${n}개 시점 (첫 불일치: ${first})`, bad, 0);
  eq('1954-03-20 15:00~15:30 UTC 만 tz database 와 다름(대통령령 조문 우선)', known, 1);
  console.log(`  ICU 대조 ${n}개 시점, 불일치 ${bad}, 알려진 차이(1954년 30분 구간) ${known} (ICU tz ${process.versions.tz})`);
}

/* 2. 표준시 변경 */
eq('1908-03-31 12:00 지방평균시', koreaOffsetAt(Date.UTC(1908, 2, 31, 3)).offsetSec, 30472);
eq('1910-06-01 12:00 UTC+8:30', w2u(1910, 6, 1, 12, 0), ['1910-06-01T03:30Z', 510, 0, false, false]);
eq('1930-06-01 12:00 UTC+9', w2u(1930, 6, 1, 12, 0), ['1930-06-01T03:00Z', 540, 0, false, false]);
eq('1954-03-20 23:29 UTC+9', w2u(1954, 3, 20, 23, 29), ['1954-03-20T14:29Z', 540, 0, false, false]);
eq('1954-03-20 23:45 UTC+9', w2u(1954, 3, 20, 23, 45), ['1954-03-20T14:45Z', 540, 0, false, false]);
eq('1954-03-21 00:10 두 번 지나간 시각(앞, UTC+9)', w2u(1954, 3, 21, 0, 10), ['1954-03-20T15:10Z', 540, 0, true, false]);
eq('1954-03-21 00:10 두 번 지나간 시각(뒤, UTC+8:30)', w2u(1954, 3, 21, 0, 10, { fold: 'second' }), ['1954-03-20T15:40Z', 510, 0, true, false]);
eq('1954-03-21 00:40 UTC+8:30', w2u(1954, 3, 21, 0, 40), ['1954-03-20T16:10Z', 510, 0, false, false]);
eq('1958-01-10 10:00 UTC+8:30', w2u(1958, 1, 10, 10, 0), ['1958-01-10T01:30Z', 510, 0, false, false]);
eq('1961-08-09 23:59 UTC+8:30', w2u(1961, 8, 9, 23, 59), ['1961-08-09T15:29Z', 510, 0, false, false]);
eq('1961-08-10 00:10 없던 시각', w2u(1961, 8, 10, 0, 10), ['1961-08-09T15:40Z', 540, 0, false, true]);
eq('1961-08-10 00:30 UTC+9', w2u(1961, 8, 10, 0, 30), ['1961-08-09T15:30Z', 540, 0, false, false]);

/* 3. 서머타임 시작·종료 (출처 [A] Rule ROK) */
eq('1948-05-31 23:59 서머타임 전', w2u(1948, 5, 31, 23, 59), ['1948-05-31T14:59Z', 540, 0, false, false]);
eq('1948-06-01 00:30 없던 시각', w2u(1948, 6, 1, 0, 30), ['1948-05-31T15:30Z', 600, 60, false, true]);
eq('1948-06-01 01:00 서머타임', w2u(1948, 6, 1, 1, 0), ['1948-05-31T15:00Z', 600, 60, false, false]);
eq('1948-09-12 22:59 서머타임', w2u(1948, 9, 12, 22, 59), ['1948-09-12T12:59Z', 600, 60, false, false]);
eq('1948-09-12 23:30 겹침(앞=서머타임)', w2u(1948, 9, 12, 23, 30), ['1948-09-12T13:30Z', 600, 60, true, false]);
eq('1948-09-13 00:00 표준시', w2u(1948, 9, 13, 0, 0), ['1948-09-12T15:00Z', 540, 0, false, false]);
eq('1949-04-03 01:00 시작', w2u(1949, 4, 3, 1, 0), ['1949-04-02T15:00Z', 600, 60, false, false]);
eq('1949-09-10 22:00 서머타임 마지막 날', w2u(1949, 9, 10, 22, 0)[2], 60);
eq('1949-09-11 00:00 종료 후', w2u(1949, 9, 11, 0, 0)[2], 0);
eq('1950-03-31 12:00 전', w2u(1950, 3, 31, 12, 0)[2], 0);
eq('1950-04-01 12:00 시작일', w2u(1950, 4, 1, 12, 0)[2], 60);
eq('1950-09-09 12:00', w2u(1950, 9, 9, 12, 0)[2], 60);
eq('1950-09-10 12:00', w2u(1950, 9, 10, 12, 0)[2], 0);
eq('1951-05-05 12:00', w2u(1951, 5, 5, 12, 0)[2], 0);
eq('1951-05-06 12:00', w2u(1951, 5, 6, 12, 0)[2], 60);
eq('1951-09-08 12:00', w2u(1951, 9, 8, 12, 0)[2], 60);
eq('1951-09-09 12:00', w2u(1951, 9, 9, 12, 0)[2], 0);
eq('1952~1954 서머타임 없음', [w2u(1952, 7, 1, 12, 0)[2], w2u(1953, 7, 1, 12, 0)[2], w2u(1954, 7, 1, 12, 0)[2]], [0, 0, 0]);
eq('1955-05-04 12:00', w2u(1955, 5, 4, 12, 0), ['1955-05-04T03:30Z', 510, 0, false, false]);
eq('1955-05-05 12:00 서머타임(UTC+9:30)', w2u(1955, 5, 5, 12, 0), ['1955-05-05T02:30Z', 570, 60, false, false]);
eq('1955-09-08 12:00', w2u(1955, 9, 8, 12, 0)[2], 60);
eq('1955-09-09 12:00', w2u(1955, 9, 9, 12, 0)[2], 0);
eq('1956-05-19/20, 09-29/30', [w2u(1956, 5, 19, 12, 0)[2], w2u(1956, 5, 20, 12, 0)[2], w2u(1956, 9, 29, 12, 0)[2], w2u(1956, 9, 30, 12, 0)[2]], [0, 60, 60, 0]);
eq('1957-05-04/05, 09-21/22', [w2u(1957, 5, 4, 12, 0)[2], w2u(1957, 5, 5, 12, 0)[2], w2u(1957, 9, 21, 12, 0)[2], w2u(1957, 9, 22, 12, 0)[2]], [0, 60, 60, 0]);
eq('1958-05-03/04, 09-20/21', [w2u(1958, 5, 3, 12, 0)[2], w2u(1958, 5, 4, 12, 0)[2], w2u(1958, 9, 20, 12, 0)[2], w2u(1958, 9, 21, 12, 0)[2]], [0, 60, 60, 0]);
eq('1959-05-02/03, 09-19/20', [w2u(1959, 5, 2, 12, 0)[2], w2u(1959, 5, 3, 12, 0)[2], w2u(1959, 9, 19, 12, 0)[2], w2u(1959, 9, 20, 12, 0)[2]], [0, 60, 60, 0]);
eq('1960-04-30/05-01, 09-17/18', [w2u(1960, 4, 30, 12, 0)[2], w2u(1960, 5, 1, 12, 0)[2], w2u(1960, 9, 17, 12, 0)[2], w2u(1960, 9, 18, 12, 0)[2]], [0, 60, 60, 0]);
eq('1960-09-17 23:30 겹침(앞 UTC+9:30, 뒤 UTC+8:30)', [w2u(1960, 9, 17, 23, 30), w2u(1960, 9, 17, 23, 30, { fold: 'second' })], [['1960-09-17T14:00Z', 570, 60, true, false], ['1960-09-17T15:00Z', 510, 0, true, false]]);
eq('1961 서머타임 없음', w2u(1961, 7, 1, 12, 0)[2], 0);
eq('1986 서머타임 없음', w2u(1986, 7, 1, 12, 0)[2], 0);
eq('1987-05-10 01:59', w2u(1987, 5, 10, 1, 59), ['1987-05-09T16:59Z', 540, 0, false, false]);
eq('1987-05-10 02:30 없던 시각', w2u(1987, 5, 10, 2, 30), ['1987-05-09T17:30Z', 600, 60, false, true]);
eq('1987-05-10 03:00', w2u(1987, 5, 10, 3, 0), ['1987-05-09T17:00Z', 600, 60, false, false]);
eq('1987-10-11 01:59 서머타임', w2u(1987, 10, 11, 1, 59), ['1987-10-10T15:59Z', 600, 60, false, false]);
eq('1987-10-11 02:30 겹침', [w2u(1987, 10, 11, 2, 30), w2u(1987, 10, 11, 2, 30, { fold: 'second' })], [['1987-10-10T16:30Z', 600, 60, true, false], ['1987-10-10T17:30Z', 540, 0, true, false]]);
eq('1987-10-11 03:00 표준시', w2u(1987, 10, 11, 3, 0), ['1987-10-10T18:00Z', 540, 0, false, false]);
eq('1988-05-08 01:59 / 03:00', [w2u(1988, 5, 8, 1, 59)[2], w2u(1988, 5, 8, 3, 0)[2]], [0, 60]);
eq('1988-10-09 01:30 / 03:00', [w2u(1988, 10, 9, 1, 30)[2], w2u(1988, 10, 9, 3, 0)[2]], [60, 0]);
eq('1989 서머타임 없음', w2u(1989, 7, 1, 12, 0)[2], 0);
// 요일 규칙 검산: 1957~1960 시작은 5월 첫 일요일, 끝은 토요일 24시(표에는 다음 날 0시=일요일). 1987~1988 은 일요일
for (const p of KOREA_DST_PERIODS) {
  const y = p.start[0], dow = a => new Date(Date.UTC(a[0], a[1] - 1, a[2])).getUTCDay();
  if (y >= 1957) eq(`${y} 서머타임 시작·종료 요일(일요일)`, [dow(p.start), dow(p.end)], [0, 0]);
  eq(`${y} 서머타임 길이는 정수 시간`, (p.endUtc - p.startUtc) % 3600000, 0);
}
eq('서머타임 기간 수', KOREA_DST_PERIODS.length, 12);

/* 4. 기준 시계와 자시 */
const rb = (b, o) => { const r = resolveBirthTime(b, o); return [`${r.clock.y}-${r.clock.mo}-${r.clock.d} ${r.clock.h}:${String(r.clock.mi).padStart(2, '0')}`, r.hourBranch == null ? null : BRANCHES[r.hourBranch], `${r.dayDate.y}-${r.dayDate.mo}-${r.dayDate.d}`, r.shiftMinutes]; };
eq('평시 1990-05-05 14:30', rb({ y: 1990, mo: 5, d: 5, h: 14, mi: 30 }), ['1990-5-5 14:30', '未', '1990-5-5', 0]);
eq('서머타임 1988-07-01 14:30 → 13:30', rb({ y: 1988, mo: 7, d: 1, h: 14, mi: 30 }), ['1988-7-1 13:30', '未', '1988-7-1', -60]);
eq('서머타임 1988-07-15 00:30 → 전날 23:30(야자시)', rb({ y: 1988, mo: 7, d: 15, h: 0, mi: 30 }), ['1988-7-14 23:30', '子', '1988-7-14', -60]);
eq('1957-07-01 12:00 (UTC+9:30) → UTC+9 시계 11:30', rb({ y: 1957, mo: 7, d: 1, h: 12, mi: 0 }), ['1957-7-1 11:30', '午', '1957-7-1', -30]);
eq('1957-07-01 12:00 법정 표준시 기준 → 11:00', rb({ y: 1957, mo: 7, d: 1, h: 12, mi: 0 }, { frame: 'legal' }), ['1957-7-1 11:00', '午', '1957-7-1', -60]);
eq('1958-01-10 10:00 (UTC+8:30) → UTC+9 시계 10:30', rb({ y: 1958, mo: 1, d: 10, h: 10, mi: 0 }), ['1958-1-10 10:30', '巳', '1958-1-10', 30]);
eq('1958-01-10 10:00 법정 표준시 기준', rb({ y: 1958, mo: 1, d: 10, h: 10, mi: 0 }, { frame: 'legal' }), ['1958-1-10 10:00', '巳', '1958-1-10', 0]);
eq('1955-01-10 23:50 (UTC+8:30) → UTC+9 시계로 다음 날 00:20', rb({ y: 1955, mo: 1, d: 10, h: 23, mi: 50 }), ['1955-1-11 0:20', '子', '1955-1-11', 30]);
eq('진태양시(경도 보정) 서울 2000-01-01 12:00 → 11:27', rb({ y: 2000, mo: 1, d: 1, h: 12, mi: 0 }, { solarTime: 'mean' }), ['2000-1-1 11:27', '午', '2000-1-1', -32]);
eq('진태양시 경도 127.5 → 정확히 -30분', rb({ y: 2000, mo: 1, d: 1, h: 13, mi: 20 }, { solarTime: 'mean', longitude: 127.5 }), ['2000-1-1 12:50', '午', '2000-1-1', -30]);
eq('진태양시 부산(129.075) 13:20 → 12:56', rb({ y: 2000, mo: 6, d: 15, h: 13, mi: 20 }, { solarTime: 'mean', longitude: 129.075 }), ['2000-6-15 12:56', '午', '2000-6-15', -24]);
eq('야자시(기본): 23:30 은 당일 일주', rb({ y: 1990, mo: 3, d: 15, h: 23, mi: 30 }), ['1990-3-15 23:30', '子', '1990-3-15', 0]);
eq('자시 통합: 23:30 은 다음 날 일주', rb({ y: 1990, mo: 3, d: 15, h: 23, mi: 30 }, { ziMode: 'unified' }), ['1990-3-15 23:30', '子', '1990-3-16', 0]);
eq('조자시 00:30', rb({ y: 1990, mo: 3, d: 16, h: 0, mi: 30 }), ['1990-3-16 0:30', '子', '1990-3-16', 0]);
eq('월말 23:30 자시 통합 → 다음 달 1일', rb({ y: 1999, mo: 12, d: 31, h: 23, mi: 30 }, { ziMode: 'unified' })[2], '2000-1-1');
{
  const a = pillarClock(Date.UTC(1990, 2, 15, 14, 30)), b = pillarClock(Date.UTC(1990, 2, 15, 14, 30), { yajaHourStem: 'same' });
  eq('야자시 시간(時干) 기준일: 기본은 다음 날', [a.hourStemDate.d, b.hourStemDate.d, a.dayDate.d], [16, 15, 15]);
}
eq('시지 경계', [0, 1, 2, 3, 11, 12, 13, 22, 23].map(h => BRANCHES[hourBranchIndex(h)]).join(''), '子丑丑寅午午未亥子');
{
  const r = resolveBirthTime({ y: 1992, mo: 10, d: 10, hasTime: false });
  eq('시간 모름: 시주 없음, 정오로 계산', [r.hasTime, r.hourBranch, r.wall.h, iso(r.utcMs), r.dayDate], [false, null, null, '1992-10-10T03:00Z', { y: 1992, mo: 10, d: 10 }]);
}

/* 5. 해외 출생 */
{
  const ny = resolveBirthTime({ y: 1990, mo: 7, d: 4, h: 8, mi: 0 }, { zone: 'America/New_York' });
  eq('뉴욕 1990-07-04 08:00 (서머타임) → UTC 12:00, 현지 표준시 07:00', [iso(ny.utcMs), ny.offsetSec / 60, ny.dstSec / 60, ny.clock.h, BRANCHES[ny.hourBranch]], ['1990-07-04T12:00Z', -240, 60, 7, '辰']);
  const fx = resolveBirthTime({ y: 1990, mo: 7, d: 4, h: 8, mi: 0 }, { zone: -240, dstMinutes: 60 });
  eq('같은 출생을 UTC 오프셋(분)으로 입력', [iso(fx.utcMs), fx.clock.h, fx.dstSec / 60], ['1990-07-04T12:00Z', 7, 60]);
  const la = resolveBirthTime({ y: 1985, mo: 1, d: 20, h: 22, mi: 15 }, { zone: 'America/Los_Angeles' });
  eq('LA 1985-01-20 22:15 (표준시)', [iso(la.utcMs), la.dstSec, la.clock.h, `${la.dayDate.mo}-${la.dayDate.d}`], ['1985-01-21T06:15Z', 0, 22, '1-20']);
  const ld = resolveBirthTime({ y: 2001, mo: 12, d: 1, h: 9, mi: 0 }, { zone: 'Europe/London', solarTime: 'mean', longitude: -0.1276 });
  eq('런던 진태양시(경도 -0.1276) 09:00 → 08:59', [ld.clock.h, ld.clock.mi], [8, 59]);
  const tk = resolveBirthTime({ y: 1949, mo: 7, d: 1, h: 12, mi: 0 }, { zone: 'Asia/Tokyo' });
  eq('도쿄 1949-07-01 12:00 (일본 서머타임) → 표준시 11:00', [iso(tk.utcMs), tk.dstSec / 60, tk.clock.h], ['1949-07-01T02:00Z', 60, 11]);
  const nolon = resolveBirthTime({ y: 1990, mo: 7, d: 4, h: 8, mi: 0 }, { zone: -240, dstMinutes: 60, solarTime: 'mean' });
  eq('해외 + 경도 없음: 진태양시 미적용, 안내 문구', [nolon.clock.h, nolon.notes.some(x => x.includes('경도가 없어'))], [7, true]);
}

/* 6. 균시차: astronomy-engine 의 태양 시간각과 비교 */
{
  let worst = 0;
  for (let y = 1900; y <= 2040; y += 7) for (let m = 0; m < 12; m++) {
    const t = Date.UTC(y, m, 11, 3, 0);
    const ha = A.HourAngle(A.Body.Sun, new Date(t), new A.Observer(0, 0, 0));   // 그리니치에서의 태양 시간각(시간)
    let ref = (ha + 12 - 3) * 60; ref = ((ref + 720) % 1440 + 1440) % 1440 - 720;
    worst = Math.max(worst, Math.abs(ref - equationOfTimeMinutes(t)));
  }
  eq(`균시차 오차 0.5분 이내 (최대 ${worst.toFixed(2)}분)`, worst < 0.5, true);
  eq('균시차 부호: 11월 초 약 +16분, 2월 중순 약 -14분', [Math.round(equationOfTimeMinutes(Date.UTC(2020, 10, 3))), Math.round(equationOfTimeMinutes(Date.UTC(2020, 1, 11)))], [16, -14]);
  eq('서울 평균태양시 오프셋 8:27:55', solarClockOffsetSec(126.978, 0, 'mean'), 30475);
}

console.log(`korea-time 테스트: 통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);
