// 명식 계산 엔진: 사주(만세력)·자미두수 명반·점성술 출생차트·주역 괘를 코드로 정확히 계산해
// Claude에게 "계산 결과"로 넘깁니다. AI가 머릿속으로 만세력을 짚다가 틀리는 일을 막기 위함입니다.
//   사주: src/engine (천문연 절기 시각·음력 기준표, 한국 표준시·서머타임 보정) + lunar-javascript (대운, 기준표 밖 연도)
//   자미두수: src/engine/ziwei.js (한국 음력 기준으로 날짜를 풀고 별 배치는 iztro. 명반·14주성·사화·대한·유년)
//   점성술: astronomy-engine (행성 황경, 상승궁) — 출생지는 서울로 가정
import crypto from 'node:crypto';
import lunarPkg from 'lunar-javascript';
import * as A from 'astronomy-engine';

import { koreaWallToUtc } from './engine/korea-time.js';
import { lunarToSolar } from './engine/kasi-lunar.js';
import { pillarsAtUtc, yearMonthPillars, dayPillar } from './engine/pillars.js';
import { ziweiFromClock, daehanAt, yearlyOf, nominalAgeAt } from './engine/ziwei.js';

const { Solar, Lunar, LunarUtil } = lunarPkg;

/* ---------- 공통: 입력 → 표준시(UTC) ---------- */
// 한국 표준시·서머타임 이력은 engine/korea-time.js (1908~1911·1954~1961 UTC+8:30, 서머타임 1948~1951·1955~1960·1987~1988)
// 음력 → 양력은 한국천문연구원 기준표(engine/kasi-lunar.js, 1900~2050)를 먼저 쓰고 범위 밖만 lunar-javascript
function parsePerson(p) {
  if (!p?.date) return null;
  const m = String(p.date).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  let [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (y < 1900 || mo < 1 || mo > 12 || d < 1) return null;
  const cal = String(p.calendar || '양력');
  try {
    if (cal.startsWith('음력')) {   // 음력 → 양력
      const leap = cal.includes('윤'), k = lunarToSolar(y, mo, d, leap);
      if (k === null) return null;   // 기준표 범위 안인데 없는 날짜(없는 윤달, 작은달의 30일)
      if (k) [y, mo, d] = [k.y, k.m, k.d];
      else {   // 기준표 범위 밖: lunar-javascript (윤달은 음수 월)
        const s = Lunar.fromYmd(y, leap ? -mo : mo, d).getSolar();
        [y, mo, d] = [s.getYear(), s.getMonth(), s.getDay()];
      }
    } else if (d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
  } catch { return null; }
  const t = String(p.time || '').match(/(\d{1,2}):(\d{2})/);
  const hasTime = !!t && +t[1] < 24 && +t[2] < 60;
  const [h, mi] = hasTime ? [+t[1], +t[2]] : [12, 0];
  const w = koreaWallToUtc(y, mo, d, h, mi);   // 당시 법정시(표준시 변경·서머타임 반영) → UTC
  const utc = new Date(w.utcMs), dst = w.dstSec > 0;
  const gender = /여|女|f/i.test(p.gender || '') ? 'F' : /남|男|m/i.test(p.gender || '') ? 'M' : null;
  return { name: p.name || '', y, mo, d, h, mi, hasTime, utc, dst, gender, solarText: `양력 ${y}-${mo}-${d}${hasTime ? ` ${h}:${String(mi).padStart(2, '0')}` : ''}`,
    oldDstRisk: hasTime && y >= 1948 && y <= 1961 };
}
// UTC → 한국 표준시(UTC+9) 벽시계 값
const kstParts = utc => { const k = new Date(utc.getTime() + 9 * 3600e3); return [k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate(), k.getUTCHours(), k.getUTCMinutes()]; };

/* ---------- 사주 ---------- */
const KO = Object.fromEntries([...'甲갑乙을丙병丁정戊무己기庚경辛신壬임癸계子자丑축寅인卯묘辰진巳사午오未미申신酉유戌술亥해金금木목水수火화土토'.matchAll(/(.)(.)/g)].map(x => [x[1], x[2]]));
const ko = s => [...String(s)].map(ch => KO[ch] || ch).join('');
const gz = s => s ? `${ko(s)}(${s})` : '';
const SHISHEN = { 比肩: '비견', 劫财: '겁재', 食神: '식신', 伤官: '상관', 偏财: '편재', 正财: '정재', 七杀: '편관', 正官: '정관', 偏印: '편인', 正印: '정인', 日主: '일간' };
const ss = x => SHISHEN[x] || x;
const ELEM = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水', 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };

// 지지 관계 (원국 안, 운과 원국 사이)
const pairKey = (a, b) => [a, b].sort().join('');
const ZHI_REL = {
  충: ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'],
  육합: ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'],
  파: ['子酉', '丑辰', '寅亥', '卯午', '巳申', '未戌'],
  해: ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'],
  형: ['寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未', '子卯'],
};
const SELF_XING = ['辰', '午', '酉', '亥'];
const SANHE = [['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金']];
const GAN_HE = { 甲己: '土', 乙庚: '金', 丙辛: '水', 丁壬: '木', 戊癸: '火' };
const ganHe = (a, b) => GAN_HE[a + b] || GAN_HE[b + a];

function relations(items) {   // items: [{label, gan, zhi}]
  const out = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.gan && b.gan && ganHe(a.gan, b.gan)) out.push(`${a.label}${ko(a.gan)}·${b.label}${ko(b.gan)} 천간합(${ko(ganHe(a.gan, b.gan))})`);
    if (!a.zhi || !b.zhi) continue;
    const k = pairKey(a.zhi, b.zhi);
    for (const [name, list] of Object.entries(ZHI_REL)) if (list.some(x => pairKey(x[0], x[1]) === k)) out.push(`${a.label}${ko(a.zhi)}·${b.label}${ko(b.zhi)} ${name}`);
    if (a.zhi === b.zhi && SELF_XING.includes(a.zhi)) out.push(`${a.label}${ko(a.zhi)}·${b.label}${ko(b.zhi)} 자형`);
  }
  const zhis = items.filter(x => x.zhi);
  for (const [p, c, q, el] of SANHE) {
    const has = z => zhis.filter(x => x.zhi === z).map(x => x.label + ko(z));
    const [hp, hc, hq] = [has(p), has(c), has(q)];
    if (hp.length && hc.length && hq.length) out.push(`${[hp[0], hc[0], hq[0]].join('·')} 삼합(${ko(el)}국)`);
    else if (hc.length && (hp.length || hq.length)) out.push(`${[hp[0] || hq[0], hc[0]].join('·')} 반합(${ko(el)})`);
  }
  return out;
}

// 네 기둥. 연주·월주는 절입 "순간"(천문연 절기 시각, 범위 밖은 lunar-javascript를 중국 표준시로 환산)으로,
// 일주·시주는 한국 표준시(UTC+9) 시계로 세운다. 23시대는 야자시(일주 당일, 시주는 자시).
// lunar-javascript 의 EightChar 와 같은 이름의 메서드를 가진 객체를 돌려준다.
function birthPillars(pp) {
  const fp = pillarsAtUtc(pp.utc.getTime(), { hasTime: pp.hasTime, dayDate: pp.hasTime ? undefined : { y: pp.y, mo: pp.mo, d: pp.d } });
  const dayGan = fp.day[0];
  const bj = new Date(pp.utc.getTime() + 8 * 3600e3);   // 대운 계산용: lunar-javascript 절기표는 중국 표준시(UTC+8) 기준
  const lj = Solar.fromYmdHms(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate(), bj.getUTCHours(), bj.getUTCMinutes(), 0).getLunar().getEightChar();
  const e = { getDayGan: () => dayGan, getYun: g => lj.getYun(g), meta: fp };
  for (const [k, v] of Object.entries({ Year: fp.year, Month: fp.month, Day: fp.day, Time: fp.hour })) {
    if (!v) continue;
    const hide = LunarUtil.ZHI_HIDE_GAN[v[1]];
    e['get' + k] = () => v;
    e[`get${k}ShiShenGan`] = () => k === 'Day' ? '日主' : shishenOf(dayGan, v[0]);
    e[`get${k}HideGan`] = () => hide;
    e[`get${k}ShiShenZhi`] = () => hide.map(g => shishenOf(dayGan, g));
  }
  return e;
}

function saju(pp, now) {
  const [, , , h] = kstParts(pp.utc);
  const e = birthPillars(pp);
  const cols = [['연주', e.getYear(), e.getYearShiShenGan(), e.getYearShiShenZhi(), e.getYearHideGan()],
    ['월주', e.getMonth(), e.getMonthShiShenGan(), e.getMonthShiShenZhi(), e.getMonthHideGan()],
    ['일주', e.getDay(), e.getDayShiShenGan(), e.getDayShiShenZhi(), e.getDayHideGan()]];
  if (pp.hasTime) cols.push(['시주', e.getTime(), e.getTimeShiShenGan(), e.getTimeShiShenZhi(), e.getTimeHideGan()]);
  const L = [];
  L.push(`[사주 원국 — 만세력 계산값] ${pp.name ? pp.name + ', ' : ''}${pp.solarText}${pp.dst ? ' (당시 서머타임 적용 → 표준시로 1시간 보정해 계산)' : ''}`);
  L.push(cols.map(c => `${c[0]} ${gz(c[1])}`).join(' / ') + (pp.hasTime ? '' : ' / 시주 없음(태어난 시간 모름)'));
  L.push(`일간: ${gz(e.getDayGan())} — ${ko(ELEM[e.getDayGan()])}`);
  L.push('십성: ' + cols.map(c => `${c[0]} 천간 ${c[0] === '일주' ? '일간' : ss(c[2])}, 지지 ${ko(c[1][1])}(지장간 ${c[4].map(g => ko(g) + ':' + ss(c[3][c[4].indexOf(g)])).join(' ')})`).join(' | '));
  const chars = cols.flatMap(c => [c[1][0], c[1][1]]);
  const cnt = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  chars.forEach(ch => cnt[ELEM[ch]]++);
  L.push(`오행 개수(천간·지지 ${chars.length}글자, 지장간 제외): ` + Object.entries(cnt).map(([k, v]) => `${ko(k)} ${v}`).join(', '));
  const rel = relations(cols.map(c => ({ label: c[0].slice(0, 1), gan: c[1][0], zhi: c[1][1] })));
  L.push('원국 안의 합·충·형·파·해: ' + (rel.length ? rel.join(', ') : '없음'));

  if (pp.hasTime) {   // 진태양시(서울 경도 약 127° → 표준시보다 약 32분 늦음)로 시주가 달라지는지
    const alt = new Date(pp.utc.getTime() - 32 * 60e3), [ay, am, ad, ah, ami] = kstParts(alt);
    const e2 = Solar.fromYmdHms(ay, am, ad, ah, ami, 0).getLunar().getEightChar();
    if (e2.getTime() !== e.getTime() || e2.getDay() !== e.getDay()) L.push(`참고: 진태양시(약 -32분)로 보정하면 ${e2.getDay() !== e.getDay() ? `일주 ${gz(e2.getDay())}, ` : ''}시주가 ${gz(e2.getTime())}로 바뀜. 시주 경계라 시주 해석은 단정하지 말 것.`);
    if (h === 23) L.push('참고: 23시대 출생(야자시). 일주를 당일로 볼지 다음 날로 볼지 학파마다 다름 — 여기서는 당일 일주를 썼음.');
  }

  // 대운·세운 (지금 시각의 연·월 간지도 절입 순간 기준. 서버 시간대와 무관)
  const { year: yearGz, month: monthGz } = yearMonthPillars(now.getTime());
  if (pp.gender) {
    const yun = e.getYun(pp.gender === 'M' ? 1 : 0);
    const list = yun.getDaYun().filter(x => x.getGanZhi());
    const curYear = kstParts(now)[0];
    const cur = list.filter(x => x.getStartYear() <= curYear).pop();
    L.push(`대운: ${yun.isForward() ? '순행' : '역행'}, 대운수 ${list[0]?.getStartAge()}세 시작. ` + list.slice(0, 9).map(x => `${x.getStartAge()}세(${x.getStartYear()}~) ${gz(x.getGanZhi())}`).join(', '));
    if (cur) {
      L.push(`지금 대운: ${gz(cur.getGanZhi())} (${cur.getStartYear()}~${cur.getEndYear()}) — 천간 십성 ${ss(shishenOf(e.getDayGan(), cur.getGanZhi()[0]))}`);
      const r = relations([...cols.map(c => ({ label: c[0].slice(0, 1), gan: c[1][0], zhi: c[1][1] })), { label: '대운', gan: cur.getGanZhi()[0], zhi: cur.getGanZhi()[1] }]).filter(x => x.includes('대운'));
      if (r.length) L.push('대운과 원국: ' + r.join(', '));
    }
  } else L.push('대운: 성별을 몰라 계산하지 않음(대운 방향은 성별로 정해짐).');
  L.push(`올해 세운: ${gz(yearGz)} — 천간 십성 ${ss(shishenOf(e.getDayGan(), yearGz[0]))} / 이번 달 월운: ${gz(monthGz)}`);
  const ry = relations([...cols.map(c => ({ label: c[0].slice(0, 1), gan: c[1][0], zhi: c[1][1] })), { label: '세운', gan: yearGz[0], zhi: yearGz[1] }]).filter(x => x.includes('세운'));
  if (ry.length) L.push('세운과 원국: ' + ry.join(', '));
  return L.join('\n');
}
// 일간 기준 다른 천간의 십성
const GANS = '甲乙丙丁戊己庚辛壬癸';
function shishenOf(day, other) {
  const a = GANS.indexOf(day), b = GANS.indexOf(other);
  const ea = Math.floor(a / 2), eb = Math.floor(b / 2), same = a % 2 === b % 2;   // 오행: 목0 화1 토2 금3 수4
  const rel = (eb - ea + 5) % 5;   // 0 같음, 1 내가 생함, 2 내가 극함, 3 나를 극함, 4 나를 생함
  return [['比肩', '劫财'], ['食神', '伤官'], ['偏财', '正财'], ['七杀', '正官'], ['偏印', '正印']][rel][same ? 0 : 1];
}

// 상담에서 사용하는 계산값. 날짜 경계는 서버 위치와 관계없이 한국 시간 기준.
export function calculateSajuReading(profile, now) {
  const person = parsePerson(profile);
  if (!person) return null;
  const [year, month, day, hour, minute] = kstParts(now);
  const today = year * 10000 + month * 100 + day;
  if (person.y * 10000 + person.mo * 100 + person.d > today) return null;
  const birth = birthPillars(person);
  const current = yearMonthPillars(now.getTime());   // 올해·이번 달 간지: 절입 순간 기준
  const pillars = [birth.getYear(), birth.getMonth(), birth.getDay()];
  if (person.hasTime) pillars.push(birth.getTime());
  const periods = {
    day: dayPillar(year, month, day),
    month: current.month,
    year: current.year,
  };
  return {
    pillars: pillars.map(gz),
    hasTime: person.hasTime,
    dayPillar: birth.getDay(),
    element: ko(ELEM[birth.getDayGan()]),
    period: Object.fromEntries(Object.entries(periods).map(([key, pillar]) => [
      key, { pillar: gz(pillar), relation: ss(shishenOf(birth.getDayGan(), pillar[0])) },
    ])),
  };
}

export function compareDayPillars(mine, other) {
  return relations([
    { label: '내 ', gan: mine[0], zhi: mine[1] },
    { label: '상대 ', gan: other[0], zhi: other[1] },
  ]);
}

/* ---------- 자미두수 ---------- */
// 명반은 engine/ziwei.js 가 세운다: 한국 음력(천문연) 기준, 연간은 음력 설 기준, 윤달은 15일 기준, 23시대는 다음 날 자시.
function ziwei(pp, now) {
  if (!pp.hasTime) return '[자미두수] 태어난 시간을 몰라 명반을 세우지 않음. 시간 없이 명궁·주성을 단정하지 말 것.';
  if (!pp.gender) return '[자미두수] 성별을 몰라 명반을 세우지 않음(대한 방향이 성별로 정해짐).';
  const [y, mo, d, h, mi] = kstParts(pp.utc);
  const z = ziweiFromClock({ y, mo, d, h, mi }, pp.gender);
  if (!z.ok) return '[자미두수] 명반을 세우지 못함. 명궁·주성을 단정하지 말 것.';
  const star = s => s.ko + (s.bright ? `(${s.bright})` : '') + (s.hua ? `·화${s.hua}` : '');
  const at = name => { const p = z.palaces.find(x => x.name === name); return `${p.label}(${p.ko})`; };
  const muta = m => ['록', '권', '과', '기'].map(k => `${m[k].star} 화${k}`).join(', ');
  const L = [`[자미두수 명반 — 계산값, 한국 음력 기준] ${z.lunar.text}, ${z.hour.ko}, 오행국 ${z.fiveElements.ko}, 명주 ${z.mingZhu.ko}, 신주 ${z.shenZhu.ko}, 신궁 ${ko(z.shen.branch)}궁`];
  for (const p of z.palaces) {
    const major = p.major.map(star).join(', ') || '주성 없음(공궁)';
    const minor = p.minor.map(s => s.ko + (s.hua ? `·화${s.hua}` : '')).join(', ');
    L.push(`${p.label}(${p.ko}${p.isShen ? ', 신궁' : ''}) ${major}${minor ? ' / 보좌·살성 ' + minor : ''} / 대한 ${p.daehan.from}~${p.daehan.to}세`);
  }
  try {
    const cur = daehanAt(z, now), yr = yearlyOf(z, nominalAgeAt(z, now).lunarYear);
    if (cur?.palace) L.push(`지금 대한(한국 나이 ${cur.age}세): ${at(cur.palace)}, 대한 천간 ${ko(cur.ganzhi[0])} → 대한 사화 ${muta(cur.hua)}`);
    else if (cur?.before) L.push(`지금(한국 나이 ${cur.age}세)은 첫 대한(${z.daehan.startAge}세)이 시작되기 전.`);
    L.push(`올해 유년: ${at(yr.ming.palace)}, 유년 천간 ${ko(yr.ganzhi[0])} → 유년 사화 ${muta(yr.hua)}`);
  } catch {}
  const why = z.notes.filter(n => /윤|23시대|기준표/.test(n));
  if (why.length) L.push('참고: ' + why.join(' / '));
  return L.join('\n');
}

/* ---------- 점성술 ---------- */
const SIGNS = ['양자리', '황소자리', '쌍둥이자리', '게자리', '사자자리', '처녀자리', '천칭자리', '전갈자리', '궁수자리', '염소자리', '물병자리', '물고기자리'];
const BODIES = [['Sun', '태양'], ['Moon', '달'], ['Mercury', '수성'], ['Venus', '금성'], ['Mars', '화성'], ['Jupiter', '목성'], ['Saturn', '토성'], ['Uranus', '천왕성'], ['Neptune', '해왕성'], ['Pluto', '명왕성']];
const SEOUL = { lat: 37.5665, lon: 126.978 };
const norm = x => ((x % 360) + 360) % 360;
const signOf = lon => `${SIGNS[Math.floor(norm(lon) / 30)]} ${Math.floor(norm(lon) % 30)}°`;
const elon = (body, date) => A.Ecliptic(A.GeoVector(body, A.MakeTime(date), true)).elon;
const ASPECTS = [[0, '합', 8], [60, '섹스타일', 5], [90, '스퀘어', 7], [120, '트라인', 7], [180, '대립', 8]];
function ascMc(date) {
  const t = A.MakeTime(date);
  const ramc = norm(A.SiderealTime(t) * 15 + SEOUL.lon) * Math.PI / 180;
  const eps = (23.4392911 - 0.0130042 * t.tt / 36525) * Math.PI / 180, phi = SEOUL.lat * Math.PI / 180;
  const asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * 180 / Math.PI;
  const mc = Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * 180 / Math.PI;
  return { asc: norm(asc), mc: norm(mc) };
}
function astrology(pp) {
  const date = pp.utc, L = [`[점성술 출생차트 — astronomy-engine 계산값, 회귀황도] ${pp.solarText}, 출생지 서울로 가정`];
  const pos = BODIES.map(([b, n]) => {
    const lon = elon(b, date);
    const retro = b !== 'Sun' && b !== 'Moon' && norm(elon(b, new Date(date.getTime() + 864e5)) - lon + 180) - 180 < 0;
    return { n, lon, retro };
  });
  let ascSign = null;
  if (pp.hasTime) {
    const { asc, mc } = ascMc(date);
    ascSign = Math.floor(asc / 30);
    L.push(`상승궁(ASC) ${signOf(asc)}, MC ${signOf(mc)} — 하우스는 홀사인(상승궁 별자리 = 1하우스)`);
  }
  L.push(pos.map(p => `${p.n} ${signOf(p.lon)}${p.retro ? '(역행)' : ''}${ascSign !== null ? ` ${(Math.floor(p.lon / 30) - ascSign + 12) % 12 + 1}하우스` : ''}`).join(', '));
  if (!pp.hasTime) {
    const m0 = elon('Moon', new Date(date.getTime() - 12 * 3600e3)), m1 = elon('Moon', new Date(date.getTime() + 12 * 3600e3));
    L.push(`태어난 시간 모름: 행성은 정오 기준. 달은 그날 ${signOf(m0)}~${signOf(m1)} 사이라 ${SIGNS[Math.floor(m0 / 30)] === SIGNS[Math.floor(m1 / 30)] ? '별자리는 확정' : '별자리가 확정되지 않음'}. 상승궁·하우스는 알 수 없음.`);
  }
  const asp = [];
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
    if (!pp.hasTime && (pos[i].n === '달' || pos[j].n === '달')) continue;
    const dlt = Math.abs(norm(pos[i].lon - pos[j].lon + 180) - 180);
    for (const [ang, name, orb] of ASPECTS) if (Math.abs(dlt - ang) <= orb) asp.push(`${pos[i].n}-${pos[j].n} ${name}(오브 ${Math.abs(dlt - ang).toFixed(1)}°)`);
  }
  L.push('주요 각(aspect): ' + (asp.join(', ') || '없음'));
  return L.join('\n');
}

/* ---------- 주역: 세 동전법으로 괘 뽑기 ---------- */
// 괘 번호(문왕 순서) 표: [상괘][하괘], 괘 순서 건·태·리·진·손·감·간·곤
const TRI = [['건', '천', '111'], ['태', '택', '110'], ['리', '화', '101'], ['진', '뢰', '100'], ['손', '풍', '011'], ['감', '수', '010'], ['간', '산', '001'], ['곤', '지', '000']];
const KW = [
  [1, 10, 13, 25, 44, 6, 33, 12], [43, 58, 49, 17, 28, 47, 31, 45], [14, 38, 30, 21, 50, 64, 56, 35], [34, 54, 55, 51, 32, 40, 62, 16],
  [9, 61, 37, 42, 57, 59, 53, 20], [5, 60, 63, 3, 48, 29, 39, 8], [26, 41, 22, 27, 18, 4, 52, 23], [11, 19, 36, 24, 46, 7, 15, 2]];
const GUA = ',건,곤,둔,몽,수,송,사,비,소축,리,태,비,동인,대유,겸,예,수,고,림,관,서합,비,박,복,무망,대축,이,대과,감,리,함,항,돈,대장,진,명이,가인,규,건,해,손,익,쾌,구,췌,승,곤,정,혁,정,진,간,점,귀매,풍,려,손,태,환,절,중부,소과,기제,미제'.split(',');
function hexagram(lines) {   // lines: 아래→위 6개, 1=양 0=음
  const lo = TRI.findIndex(t => t[2] === lines.slice(0, 3).join('')), up = TRI.findIndex(t => t[2] === lines.slice(3).join(''));
  const n = KW[up][lo];
  const full = (up === lo ? `중${TRI[up][1]}${GUA[n]}` : `${TRI[up][1]}${TRI[lo][1]}${GUA[n]}`).replace(/^뢰/, '뇌');   // 두음법칙: 뇌지예, 뇌천대장
  return { n, name: full, upper: `${TRI[up][0]}(${TRI[up][1]})`, lower: `${TRI[lo][0]}(${TRI[lo][1]})` };
}
// 같은 질문을 다시 보내도 같은 괘가 나오도록 질문·날짜로 시드를 만듭니다
function iching(seed) {
  const bytes = crypto.createHash('sha256').update(seed).digest();
  const vals = Array.from({ length: 6 }, (_, i) => [0, 1, 2].reduce((s, k) => s + ((bytes[i * 3 + k] & 1) ? 3 : 2), 0));   // 6 노음, 7 소양, 8 소음, 9 노양
  const base = vals.map(v => (v === 7 || v === 9 ? 1 : 0)), moved = vals.map(v => (v === 9 ? 0 : v === 6 ? 1 : v === 7 ? 1 : 0));
  const changing = vals.map((v, i) => (v === 6 || v === 9 ? i + 1 : 0)).filter(Boolean);
  const b = hexagram(base), m = hexagram(moved);
  const lineTxt = vals.map((v, i) => `${i + 1}효 ${v === 9 ? '노양(변)' : v === 6 ? '노음(변)' : v === 7 ? '양' : '음'}`).join(', ');
  return `[주역 — 서버에서 세 동전법으로 뽑은 괘] 본괘 제${b.n}괘 ${b.name} (상괘 ${b.upper}, 하괘 ${b.lower}). 아래에서부터 ${lineTxt}. ` +
    (changing.length ? `변효 ${changing.join('·')}효 → 지괘 제${m.n}괘 ${m.name}.` : '변효 없음 → 본괘의 괘사로 풀이.');
}

/* ---------- 프롬프트용 묶음 ---------- */
export function buildCharts({ tools = [], profile, partner, question = '', now = new Date() }) {
  const out = [];
  const me = parsePerson(profile), you = parsePerson(partner);
  const people = [[me, '사용자'], [you, '궁합 상대']].filter(x => x[0]);
  for (const [pp, who] of people) {
    const parts = [];
    try { if (tools.includes('사주')) parts.push(saju(pp, now)); } catch (e) { console.error('[charts] saju', e); }
    try { if (tools.includes('자미두수')) parts.push(ziwei(pp, now)); } catch (e) { console.error('[charts] ziwei', e); }
    try { if (tools.includes('점성술')) parts.push(astrology(pp)); } catch (e) { console.error('[charts] astro', e); }
    if (pp.oldDstRisk) parts.push('주의: 1948~1961년 출생은 당시 서머타임·표준시 변경 때문에 실제 태어난 시각이 1시간 안팎 다를 수 있음. 시주·명궁·상승궁은 단정하지 말 것.');
    if (parts.length) out.push(`■ ${who}${pp.name ? ' ' + pp.name : ''}\n` + parts.join('\n'));
  }
  if (tools.includes('주역') && question) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now);
    out.push(iching(`${question}|${profile?.date || ''}|${day}`));
  }
  return out.join('\n\n');
}

// 개발용 자체 점검(배포 코드에서는 호출하지 않음)
export const _test = { hexagram, ascMc, parsePerson, shishenOf, KW };
