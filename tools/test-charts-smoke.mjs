// 서비스 경로 점검(배포 전): node tools/test-charts-smoke.mjs
// src/charts.js 의 공개 함수(buildCharts, calculateSajuReading, compareDayPillars)와 src/reading.js 가
// 오류 없이 예전과 같은 모양의 결과를 내는지 본다. 네트워크·data/kasi 필요 없음.
import lunarPkg from 'lunar-javascript';
import { buildCharts, calculateSajuReading, compareDayPillars, _test } from '../src/charts.js';
import { readFortune, consultation } from '../src/reading.js';

const { Solar } = lunarPkg;
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : (fail++, console.log(`실패: ${name} ${detail}`)); };
const errors = [];
const origError = console.error;
console.error = (...a) => { errors.push(a.map(x => x?.stack || String(x)).join(' ')); };

const SHISHEN = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
const GZ = /^[가-힣]{2}\([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]\)$/;
const now = new Date('2026-11-19T05:00:00Z');

/* 1. calculateSajuReading 결과 모양 */
{
  const r = calculateSajuReading({ date: '1990-05-05', calendar: '양력', time: '14:30' }, now);
  ok('네 기둥 4개, 형식 "갑자(甲子)"', r && r.pillars.length === 4 && r.pillars.every(x => GZ.test(x)), JSON.stringify(r?.pillars));
  // 1990-05-05 는 입하(5월 6일) 전이라 辰월. 일진은 2000-01-01 戊午에서 3,528일 앞 = 庚午, 庚일 14시대는 癸未시
  ok('1990-05-05 14:30 = 庚午 庚辰 庚午 癸未', r.pillars.map(x => x.slice(3, 5)).join(' ') === '庚午 庚辰 庚午 癸未', r.pillars.join(' '));
  ok('hasTime, dayPillar, element', r.hasTime === true && r.dayPillar === '庚午' && r.element === '금');
  ok('period 3종', ['day', 'month', 'year'].every(k => GZ.test(r.period[k].pillar) && SHISHEN.includes(r.period[k].relation)), JSON.stringify(r.period));
  // 지금 시각의 간지: lunar-javascript 를 중국 표준시로 환산한 값과 같아야 한다
  const b = new Date(now.getTime() + 8 * 3600e3), L = Solar.fromYmdHms(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate(), b.getUTCHours(), b.getUTCMinutes(), 0).getLunar();
  ok('올해·이번 달·오늘 간지', r.period.year.pillar.slice(3, 5) === L.getYearInGanZhiExact() && r.period.month.pillar.slice(3, 5) === L.getMonthInGanZhiExact() && r.period.day.pillar.slice(3, 5) === L.getDayInGanZhi(), JSON.stringify(r.period));
  const n = calculateSajuReading({ date: '1992-10-10', calendar: '양력', time: '' }, now);
  ok('시간 모름: 기둥 3개', n.pillars.length === 3 && n.hasTime === false);
  ok('잘못된 날짜 → null', calculateSajuReading({ date: '1990-02-30', calendar: '양력' }, now) === null && calculateSajuReading({ date: '1890-01-01' }, now) === null && calculateSajuReading({ date: 'abc' }, now) === null && calculateSajuReading(null, now) === null);
  ok('미래 날짜 → null', calculateSajuReading({ date: '2030-01-01', calendar: '양력' }, now) === null);
  ok('음력 윤달', calculateSajuReading({ date: '2012-03-15', calendar: '음력(윤달)', time: '10:00' }, now)?.pillars.length === 4);
  ok('없는 윤달 → null', calculateSajuReading({ date: '2012-04-15', calendar: '음력(윤달)', time: '10:00' }, now) === null);
  ok('1900년 출생', calculateSajuReading({ date: '1900-03-01', calendar: '양력', time: '09:00' }, now)?.pillars.length === 4);
  ok('1900년 음력 출생', calculateSajuReading({ date: '1900-01-01', calendar: '음력', time: '09:00' }, now)?.pillars.length === 4);
  ok('시각 형식 오류는 시간 모름으로', calculateSajuReading({ date: '1990-05-05', time: '25:10' }, now)?.hasTime === false);
  const far = calculateSajuReading({ date: '1990-05-05', calendar: '양력', time: '14:30' }, new Date('2035-03-01T03:00:00Z'));   // 천문연 절기표(2028년까지) 밖의 "지금"
  ok('2035년 시점(절기표 밖)도 계산', far && GZ.test(far.period.month.pillar) && far.period.year.pillar.slice(3, 5) === '乙卯', JSON.stringify(far?.period));
  const born2040 = calculateSajuReading({ date: '2040-06-01', calendar: '양력', time: '08:00' }, new Date('2045-01-01T00:00:00Z'));   // 절기표 밖 출생
  ok('2040년 출생(절기표 밖)', born2040?.pillars.length === 4 && born2040.pillars[0].slice(3, 5) === '庚申', JSON.stringify(born2040?.pillars));
}

/* 2. buildCharts: 여러 입력으로 오류 없이 문장이 나오는지 */
{
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  let made = 0, withDaeun = 0, bad = 0;
  for (let i = 0; i < 400; i++) {
    const y = 1900 + Math.floor(rnd() * 126), lunar = rnd() < 0.25, hasTime = rnd() < 0.85;
    const profile = { name: '검사', date: `${y}-${1 + Math.floor(rnd() * 12)}-${1 + Math.floor(rnd() * 28)}`, calendar: lunar ? '음력' : '양력', time: hasTime ? `${Math.floor(rnd() * 24)}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}` : '', gender: ['남', '여', ''][Math.floor(rnd() * 3)] };
    const partner = rnd() < 0.3 ? { date: `${1950 + Math.floor(rnd() * 60)}-${1 + Math.floor(rnd() * 12)}-${1 + Math.floor(rnd() * 28)}`, calendar: '양력', time: '08:15', gender: '여' } : null;
    const out = buildCharts({ tools: ['사주', '자미두수', '점성술', '주역'], profile, partner, question: '올해 재물운', now });
    if (!_test.parsePerson(profile)) continue;
    made++;
    if (!out.includes('[사주 원국') || !/연주 [가-힣]{2}\(..\) \/ 월주 [가-힣]{2}\(..\) \/ 일주 [가-힣]{2}\(..\)/.test(out) || !out.includes('십성: ') || !out.includes('올해 세운: ')) { bad++; if (bad < 3) console.log(JSON.stringify(profile), '\n', out.slice(0, 400)); }
    if (/대운: (순행|역행), 대운수 \d+세 시작/.test(out)) withDaeun++;
  }
  ok(`buildCharts ${made}건 모두 사주 블록 포함`, made > 300 && bad === 0, `bad=${bad}`);
  ok('성별 있는 경우 대운 줄 출력', withDaeun > 100, String(withDaeun));
  const one = buildCharts({ tools: ['사주'], profile: { name: '홍길동', date: '1988-07-15', calendar: '양력', time: '00:30', gender: '남' }, now });
  ok('서머타임 안내 문구', one.includes('서머타임 적용'), one.slice(0, 200));
  ok('서머타임 보정으로 전날 일주(1988-07-14 야자시)', one.includes('23시대 출생(야자시)'), one);
  ok('buildCharts 내부 오류 없음(console.error 0건)', errors.length === 0, errors.slice(0, 2).join('\n'));
}

/* 3. compareDayPillars, reading.js */
{
  ok('일주 관계', compareDayPillars('甲子', '己丑').some(x => x.includes('천간합')) && compareDayPillars('甲子', '庚午').some(x => x.includes('충')));
  const profile = { date: '1990-05-05', calendar: '양력', time: '14:30' };
  const a = readFortune({ profile, question: '오늘의 운세를 봐줘', now });
  ok('readFortune 오늘', typeof a.reply === 'string' && a.reply.includes('만세력 근거') && a.reply.includes('연주 '), JSON.stringify(a).slice(0, 200));
  const b = readFortune({ profile, partner: { date: '1991-08-20', calendar: '음력', time: '' }, question: '궁합 봐줘', now });
  ok('readFortune 궁합(음력 상대)', typeof b.reply === 'string' && b.reply.includes('일주로 보는 궁합'), JSON.stringify(b).slice(0, 200));
  const c = readFortune({ question: '1988년 7월 15일 0시 30분생 올해 이직운을 봐줘', now });
  ok('질문 속 생년월일', typeof c.reply === 'string' && c.reply.includes('시주 '), JSON.stringify(c).slice(0, 200));
  ok('오류 응답 유지', readFortune({ question: '오늘의 운세', now }).error === 'birth_required' && readFortune({ profile: { date: '1990-02-31' }, question: '오늘의 운세', now }).error === 'invalid_birth');
  const d = consultation({ messages: [{ role: 'user', content: '이번 달 재물운을 봐줘' }], profile }, null);
  ok('consultation 200', d.status === 200 && typeof d.data.reply === 'string', JSON.stringify(d).slice(0, 200));
}

console.error = origError;
console.log(`charts 서비스 경로 점검: 통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);
