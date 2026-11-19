// 기준 사주 정답표 테스트
//   node tools/test-golden.mjs          → tests/golden-saju.json 의 정답과 엔진(src/engine, src/charts.js) 결과 비교
//   node tools/test-golden.mjs --build  → 천문연 원자료(data/kasi)에서 정답표를 다시 만든다
// 정답은 엔진 코드를 쓰지 않고 만든다: 천문연 절입 시각·일진 원자료 + 아래 표(월건·시두법) + 사람이 지정한 당시 법정시 오프셋.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GOLDEN = path.join(ROOT, 'tests', 'golden-saju.json');
const MIN = 60000, DAY = 86400000;
const pad = n => String(n).padStart(2, '0');

if (process.argv.includes('--build')) {
  const KASI = path.join(ROOT, 'data', 'kasi');
  const terms = JSON.parse(fs.readFileSync(path.join(KASI, 'terms.json'), 'utf8')).years;
  const yearCache = {};
  const days = y => yearCache[y] ||= JSON.parse(fs.readFileSync(path.join(KASI, 'lunar', `${y}.json`), 'utf8')).days;
  const iljin = ms => { const t = new Date(ms); return days(t.getUTCFullYear())[`${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`][4]; };
  const termUtc = t => Date.parse(`${t.date}T${t.kst}:00Z`) - 540 * MIN;
  const T = (y, name) => termUtc(terms[y].find(t => t.name === name));
  const fmt = (ms, off) => { const s = new Date(ms + off * MIN).toISOString(); return [s.slice(0, 10), s.slice(11, 16)]; };
  const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const JIE = { 소한: '丑', 입춘: '寅', 경칩: '卯', 청명: '辰', 입하: '巳', 망종: '午', 소서: '未', 입추: '申', 백로: '酉', 한로: '戌', 입동: '亥', 대설: '子' };
  const TIGER = { 甲: '丙', 己: '丙', 乙: '戊', 庚: '戊', 丙: '庚', 辛: '庚', 丁: '壬', 壬: '壬', 戊: '甲', 癸: '甲' };   // 월건: 연간 → 寅월의 천간
  const RAT = { 甲: '甲', 己: '甲', 乙: '丙', 庚: '丙', 丙: '戊', 辛: '戊', 丁: '庚', 壬: '庚', 戊: '壬', 癸: '壬' };     // 시두법: 일간 → 子시의 천간
  const HOURS = '子丑丑寅寅卯卯辰辰巳巳午午未未申申酉酉戌戌亥亥子';   // 0시~23시의 시지
  const yearMonth = utc => {
    const u = Math.floor(utc / MIN) * MIN, Y = new Date(u + 540 * MIN).getUTCFullYear();
    let last = null;
    for (const t of terms[Y]) if (JIE[t.name] && u >= termUtc(t)) last = t;
    const sajuYear = last && last.name !== '소한' ? Y : Y - 1;
    const yg = GAN[(sajuYear - 4) % 10] + ZHI[(sajuYear - 4) % 12];
    const branch = last ? JIE[last.name] : '子';
    const steps = (ZHI.indexOf(branch) - 2 + 12) % 12;
    return { year: yg, month: GAN[(GAN.indexOf(TIGER[yg[0]]) + steps) % 10] + branch, last: last || { name: '대설(전년)', date: `${Y - 1}-12`, kst: '' }, next: terms[Y].find(t => JIE[t.name] && termUtc(t) > u) };
  };
  // 대운: 순행(양년생 남·음년생 여)은 다음 절입까지, 역행은 직전 절입부터. 3일 = 1년(4320분 = 1년, 360분 = 1개월, 12분 = 1일)
  const SIXTY = Array.from({ length: 60 }, (_, i) => GAN[i % 10] + ZHI[i % 12]);
  const daeunOf = (utc, gender, ym) => {
    const u = Math.floor(utc / MIN) * MIN, Y = new Date(u + 540 * MIN).getUTCFullYear();
    const all = [Y - 1, Y, Y + 1].flatMap(y => (terms[y] || []).filter(t => JIE[t.name]).map(t => ({ ...t, utc: termUtc(t) })));
    const forward = (gender === 'M') === '甲丙戊庚壬'.includes(ym.year[0]);
    const term = forward ? all.find(t => t.utc > u) : all.filter(t => t.utc <= u).pop();
    const minutes = Math.abs(term.utc - u) / MIN;
    return { forward, term: `${term.name} ${term.date} ${term.kst}`, minutes, years: Math.floor(minutes / 4320), months: Math.floor((minutes % 4320) / 360), days: Math.floor((minutes % 360) / 12), daeunsu: Math.max(1, Math.round(minutes / 4320)), first: SIXTY[(SIXTY.indexOf(ym.month) + (forward ? 1 : 59)) % 60] };
  };
  const lunarFind = (ly, lm, ld, leap) => { for (const y of [ly, ly + 1]) for (const [md, v] of Object.entries(days(y))) if (v[0] === ly && v[1] === lm && v[2] === ld && v[3] === +leap) return `${y}-${md}`; throw new Error('음력 날짜 없음'); };

  const cases = [];
  // spec: { cat, title, term:[연,절기,분] | date+time, lunar, off(당시 시계의 UTC 오프셋 분), offWhy, opt(엔진 옵션), clock(일·시주 기준 시계 오프셋 초), clockWhy }
  const add = spec => {
    const off = spec.off ?? 540, opt = spec.opt || {};
    let utc, date, time, input, solarDate;
    if (spec.term) { utc = T(spec.term[0], spec.term[1]) + spec.term[2] * MIN; [date, time] = fmt(utc, off); solarDate = date; input = { calendar: '양력', date, time }; }
    else {
      solarDate = spec.lunar ? lunarFind(...spec.lunar) : spec.date;
      date = solarDate; time = spec.time ?? null;
      input = spec.lunar ? { calendar: spec.lunar[3] ? '음력(윤달)' : '음력', date: `${spec.lunar[0]}-${pad(spec.lunar[1])}-${pad(spec.lunar[2])}`, time } : { calendar: '양력', date, time };
      utc = Date.parse(`${date}T${time || '12:00'}:00Z`) - off * MIN;
    }
    const hasTime = !!time;
    const clockSec = spec.clock ?? 32400;
    const c = new Date(Math.floor((utc + clockSec * 1000) / MIN) * MIN), h = c.getUTCHours();
    const cDay = Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate());
    const ym = yearMonth(utc);
    const unified = opt.ziMode === 'unified';
    const dayMs = hasTime ? cDay + (h === 23 && unified ? DAY : 0) : Date.parse(solarDate + 'T00:00:00Z');
    const day = iljin(dayMs);
    let hour = null, hourWhy = '시간 모름 → 시주 없음';
    if (hasTime) {
      const stemDay = iljin(cDay + (h === 23 ? DAY : 0));
      const b = HOURS[h];
      hour = GAN[(GAN.indexOf(RAT[stemDay[0]]) + ZHI.indexOf(b)) % 10] + b;
      hourWhy = `기준 시계 ${pad(h)}:${pad(c.getUTCMinutes())} → ${b}시. ${h === 23 ? (unified ? '자시 통합: 23시부터 다음 날 일주' : '야자시: 일주는 당일, 시간(時干)은 다음 날 일간') + ` ${stemDay[0]} 기준` : `일간 ${day[0]}`} → ${hour}`;
    }
    const expect = { solarDate, utc: new Date(utc).toISOString().slice(0, 16) + 'Z', year: ym.year, month: ym.month, day, hour };
    if (!hasTime) {   // 출생일 안에 절입이 있으면 연·월주가 갈린다
      const a = yearMonth(utc - 12 * 60 * MIN), b = yearMonth(utc + 12 * 60 * MIN - MIN);
      expect.uncertain = a.month !== b.month;
      if (expect.uncertain) expect.alternatives = [[a.year, a.month], [b.year, b.month]];
    }
    if (hasTime) expect.daeun = { M: daeunOf(utc, 'M', ym), F: daeunOf(utc, 'F', ym) };
    const dz = g => { const x = expect.daeun[g]; return `대운(${g === 'M' ? '남' : '여'}): ${x.forward ? '순행, 다음 절입' : '역행, 직전 절입'} ${x.term} 까지 ${x.minutes}분 → ${x.years}년 ${x.months}개월 ${x.days}일 뒤 시작, 대운수 ${x.daeunsu}, 첫 대운 ${x.first}`; };
    const [ld, lt] = fmt(utc, 540);
    const basis = [
      spec.lunar ? `음력 ${input.date}${spec.lunar[3] ? '(윤달)' : ''} = 양력 ${solarDate} (천문연 음양력 정보)` : null,
      `당시 시계 ${date} ${time || '시간 모름(정오로 계산)'}, 오프셋 UTC${off >= 0 ? '+' : '-'}${Math.floor(Math.abs(off) / 60)}:${pad(Math.abs(off) % 60)} (${spec.offWhy || '한국 표준시'}) → UTC ${expect.utc} = 한국 표준시(UTC+9) ${ld} ${lt}`,
      `직전 절입: ${ym.last.name} ${ym.last.date} ${ym.last.kst}${ym.next ? `, 다음 절입: ${ym.next.name} ${ym.next.date} ${ym.next.kst}` : ''} (천문연 24절기, UTC+9) → 연주 ${ym.year}, 월주 ${ym.month}`,
      `일주: ${spec.clockWhy || '한국 표준시(UTC+9) 시계'} 기준 ${new Date(dayMs).toISOString().slice(0, 10)} 의 천문연 일진 ${day}`,
      hourWhy,
      hasTime ? dz('M') : null, hasTime ? dz('F') : null,
      spec.note || null,
    ].filter(Boolean);
    cases.push({ id: `G${pad(cases.length + 1)}`, category: spec.cat, title: spec.title, input, options: opt, legalOffsetMinutes: off, expect, basis });
  };
  const KDT = { off: 600, offWhy: '서머타임 시행 중, UTC+9 + 1시간' };
  const K830 = { off: 510, offWhy: '1954-03-21~1961-08-09 표준시 UTC+8:30' };
  const K930 = { off: 570, offWhy: 'UTC+8:30 표준시 + 서머타임 1시간' };

  // A. 절기 경계
  add({ cat: '절기 경계', title: '2024 입춘 1분 전', term: [2024, '입춘', -1] });
  add({ cat: '절기 경계', title: '2024 입춘 정각(같은 분)', term: [2024, '입춘', 0], note: '출생 분 >= 절입 분이면 새 달·새 해로 본다' });
  add({ cat: '절기 경계', title: '2024 입춘 42분 전 (고치기 전 엔진이 甲辰년으로 틀리던 구간)', term: [2024, '입춘', -42] });
  add({ cat: '절기 경계', title: '2000 입춘 30분 전', term: [2000, '입춘', -30] });
  add({ cat: '절기 경계', title: '1984 입춘 1분 후 (甲子년 시작)', term: [1984, '입춘', 1] });
  add({ cat: '절기 경계', title: '1995 경칩 5분 전', term: [1995, '경칩', -5] });
  add({ cat: '절기 경계', title: '2021 소한 10분 후 (연주는 그대로, 월주만 丑)', term: [2021, '소한', 10] });
  add({ cat: '절기 경계', title: '1979 대설 20분 전', term: [1979, '대설', -20] });
  add({ cat: '절기 경계 + 서머타임', title: '1988 입추 20분 전 (서머타임 시계)', term: [1988, '입추', -20], ...KDT });
  add({ cat: '절기 경계 + 1954~61 + 서머타임', title: '1957 망종 15분 후 (UTC+9:30 시계)', term: [1957, '망종', 15], ...K930 });
  // B. 자정 전후
  add({ cat: '자정 전후', title: '23:30 야자시(기본)', date: '1990-03-15', time: '23:30' });
  add({ cat: '자정 전후', title: '23:30 자시 통합 옵션', date: '1990-03-15', time: '23:30', opt: { ziMode: 'unified' } });
  add({ cat: '자정 전후', title: '00:30 조자시', date: '1990-03-16', time: '00:30' });
  add({ cat: '자정 전후', title: '2000-01-01 00:00', date: '2000-01-01', time: '00:00' });
  add({ cat: '자정 전후', title: '1999-12-31 23:59', date: '1999-12-31', time: '23:59' });
  // C. 윤달·음력 생일
  add({ cat: '윤달 음력 생일', title: '음력 2012 윤3월 15일 (중국력은 윤4월)', lunar: [2012, 3, 15, true], time: '10:00' });
  add({ cat: '윤달 음력 생일', title: '음력 2017 윤5월 10일 (중국력은 윤6월)', lunar: [2017, 5, 10, true], time: '15:40' });
  add({ cat: '윤달 음력 생일', title: '음력 1984 윤10월 5일', lunar: [1984, 10, 5, true], time: '06:10' });
  add({ cat: '음력 생일', title: '음력 1997 1월 1일 (중국력과 초하루가 하루 다름)', lunar: [1997, 1, 1, false], time: '09:00' });
  add({ cat: '음력 생일', title: '음력 1988 1월 1일 (중국력과 초하루가 하루 다름)', lunar: [1988, 1, 1, false], time: '12:00' });
  add({ cat: '윤달 음력 생일 + 시간 모름', title: '음력 2020 윤4월 8일, 시간 모름', lunar: [2020, 4, 8, true] });
  // D. 서머타임
  add({ cat: '서머타임', title: '1988-07-15 00:30 → 표준시로 전날 23:30 (일주가 전날, 야자시)', date: '1988-07-15', time: '00:30', ...KDT });
  add({ cat: '서머타임', title: '1987-05-10 03:10 (서머타임 시작 직후)', date: '1987-05-10', time: '03:10', ...KDT });
  add({ cat: '서머타임', title: '1949-07-01 13:20 (1948~1951 서머타임)', date: '1949-07-01', time: '13:20', ...KDT });
  add({ cat: '서머타임 + 1954~61', title: '1960-08-15 01:15 (UTC+9:30 시계 → UTC+9 로 00:45)', date: '1960-08-15', time: '01:15', ...K930 });
  // E. 1954~1961 표준시
  add({ cat: '1954~61', title: '1955-01-10 23:50 (UTC+8:30) → UTC+9 시계로는 다음 날 00:20', date: '1955-01-10', time: '23:50', ...K830 });
  add({ cat: '1954~61', title: '같은 출생, 당시 법정 표준시 기준 옵션 → 1월 10일 야자시', date: '1955-01-10', time: '23:50', ...K830, opt: { frame: 'legal' }, clock: 30600, clockWhy: '당시 법정 표준시(UTC+8:30) 시계' });
  add({ cat: '1954~61', title: '1961-08-09 12:00 (UTC+8:30 마지막 날)', date: '1961-08-09', time: '12:00', ...K830 });
  add({ cat: '1954~61', title: '1954-03-21 12:00 (UTC+8:30 첫날)', date: '1954-03-21', time: '12:00', ...K830 });
  // F. 시간 모름
  add({ cat: '시간 모름 + 절기 경계일', title: '2024-02-04 시간 모름 (입춘 당일)', date: '2024-02-04', note: '정오 기준으로는 입춘 전. 연·월주가 시간에 따라 갈리므로 uncertain=true 와 두 경우를 함께 내야 한다' });
  add({ cat: '시간 모름', title: '1992-10-10 시간 모름', date: '1992-10-10' });
  // G. 진태양시·해외
  add({ cat: '진태양시 옵션', title: '2000-06-15 13:20 서울, 경도 보정 → 12:47 (未시 → 午시)', date: '2000-06-15', time: '13:20', opt: { solarTime: 'mean' }, clock: 30475, clockWhy: '서울 평균태양시(경도 126.978도 × 4분 = UTC+8:27:55)' });
  add({ cat: '진태양시 옵션', title: '1975-11-20 01:20 서울, 경도 보정 → 00:47 (丑시 → 子시)', date: '1975-11-20', time: '01:20', opt: { solarTime: 'mean' }, clock: 30475, clockWhy: '서울 평균태양시(UTC+8:27:55)' });
  add({ cat: '해외 출생', title: '뉴욕 1990-07-04 08:00 (미 동부 서머타임)', date: '1990-07-04', time: '08:00', off: -240, offWhy: 'America/New_York 서머타임 UTC-4', opt: { zone: 'America/New_York' }, clock: -18000, clockWhy: '현지 표준시(UTC-5) 시계' });

  fs.mkdirSync(path.dirname(GOLDEN), { recursive: true });
  fs.writeFileSync(GOLDEN, JSON.stringify({
    about: '기준 사주 정답표. 정답은 한국천문연구원 24절기 시각·일진·음양력 원자료와 korea-time.js 주석의 표준시·서머타임 이력으로 산출(엔진 코드와 별도 경로). 다시 만들기: node tools/test-golden.mjs --build',
    rules: ['연주는 입춘, 월주는 12절의 절입 순간(분 단위) 기준', '일주·시주는 기본으로 한국 표준시(UTC+9) 시계 기준. 서머타임·UTC+8:30 시계는 먼저 UTC+9로 환산', '23시대는 기본 야자시(일주 당일, 시주 천간은 다음 날 일간 기준)', '시간 모름은 정오로 계산하고 시주를 세우지 않음'],
    cases,
  }, null, 1));
  console.log(`tests/golden-saju.json 생성: ${cases.length}건`);
}

/* ---------- 테스트 ---------- */
const { fourPillars, daeun } = await import('../src/engine/pillars.js');
const { lunarToSolar } = await import('../src/engine/kasi-lunar.js');
const { calculateSajuReading } = await import('../src/charts.js');
const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
let pass = 0, fail = 0;
const bad = (c, what, got, want) => { fail++; console.log(`실패 ${c.id} ${c.title}: ${what}\n   나온 값 ${JSON.stringify(got)} / 정답 ${JSON.stringify(want)}`); };
for (const c of golden.cases) {
  const before = fail;
  let [y, mo, d] = c.input.date.split('-').map(Number);
  if (c.input.calendar.startsWith('음력')) {
    const s = lunarToSolar(y, mo, d, c.input.calendar.includes('윤'));
    const got = s ? `${s.y}-${pad(s.m)}-${pad(s.d)}` : String(s);
    if (got !== c.expect.solarDate) bad(c, '음력 → 양력', got, c.expect.solarDate);
    if (s) [y, mo, d] = [s.y, s.m, s.d];
  }
  const t = c.input.time ? c.input.time.split(':').map(Number) : null;
  const r = fourPillars({ y, mo, d, h: t?.[0], mi: t?.[1], hasTime: !!t }, c.options);
  const got = { year: r.year, month: r.month, day: r.day, hour: r.hour }, want = { year: c.expect.year, month: c.expect.month, day: c.expect.day, hour: c.expect.hour };
  if (JSON.stringify(got) !== JSON.stringify(want)) bad(c, '네 기둥', got, want);
  const utc = new Date(r.time.utcMs).toISOString().slice(0, 16) + 'Z';
  if (utc !== c.expect.utc) bad(c, 'UTC 환산', utc, c.expect.utc);
  if (c.expect.uncertain !== undefined) {
    if (r.boundary.uncertain !== c.expect.uncertain) bad(c, '절기 경계일 표시', r.boundary.uncertain, c.expect.uncertain);
    if (c.expect.alternatives) { const alt = r.boundary.alternatives?.map(a => [a.year, a.month]); if (JSON.stringify(alt) !== JSON.stringify(c.expect.alternatives)) bad(c, '두 경우', alt, c.expect.alternatives); }
  }
  for (const g of c.expect.daeun ? ['M', 'F'] : []) {
    const x = daeun(r.time.utcMs, g), w = c.expect.daeun[g];
    const gotD = { forward: x.forward, minutes: x.minutesToTerm, years: x.start.years, months: x.start.months, days: x.start.days, daeunsu: x.daeunsu, first: x.list[0].ganzhi };
    const wantD = { forward: w.forward, minutes: w.minutes, years: w.years, months: w.months, days: w.days, daeunsu: w.daeunsu, first: w.first };
    if (JSON.stringify(gotD) !== JSON.stringify(wantD)) bad(c, `대운(${g})`, gotD, wantD);
  }
  if (!Object.keys(c.options).length) {   // 기본 옵션 사례는 서비스 코드(charts.js) 경로도 확인
    const s = calculateSajuReading({ date: c.input.date, calendar: c.input.calendar, time: c.input.time || '' }, new Date('2026-11-19T03:00:00Z'));
    const p = s?.pillars.map(x => x.match(/\((..)\)/)[1]);
    const w = [want.year, want.month, want.day, ...(want.hour ? [want.hour] : [])];
    if (JSON.stringify(p) !== JSON.stringify(w)) bad(c, 'charts.js calculateSajuReading', p, w);
  }
  if (fail === before) pass++;
}
console.log(`기준 사주 ${golden.cases.length}건: 통과 ${pass}, 실패 ${golden.cases.length - pass}`);
process.exit(fail ? 1 : 0);
