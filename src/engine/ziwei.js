// 자미두수 명반 엔진 (순수 함수. Cloudflare Workers·Node 공용)
//
// 별 배치는 iztro(2.6.x)에 맡기고, iztro 가 스스로 하던 "날짜 해석"은 전부 여기서 한다.
//   1) 출생 시각 → 기준 시계: korea-time.js (표준시 변경·서머타임 보정, 기본 UTC+9 시계)
//   2) 양력 → 음력: 한국천문연구원 기준표(kasi-lunar.js, 1900~2050). iztro 는 중국 음력(동경 120도)을 써서
//      초하루가 하루 다른 달과 윤달 자리가 다른 해(2012·2017)에 한국 음력과 어긋난다.
//   3) 연간·연지: 음력 정월 초하루 기준(입춘 아님). 자미두수는 절기를 쓰지 않는다.
//   4) 윤달: 15일까지는 그 달, 16일부터 다음 달(가장 널리 쓰는 방식. 옵션으로 바꿀 수 있음)
//   5) 23시대(야자시): 다음 날 자시로 본다(주류 방식. 옵션으로 당일 자시)
//   → 이렇게 구한 (연간지, 월, 일, 시)를 iztro 에 "윤달 아닌 음력 날짜"로 넣는다. 그 날짜가 중국 음력에 없으면
//     (한국 음력에만 있는 30일 등) 간지가 같은 다른 해(±60년)의 같은 월·일로 대신 넣는다. 본명반은
//     연간지·월·일·시·성별로만 정해지므로 결과가 같다. 대한·유년은 iztro 의 운한 함수 대신 여기서 직접 계산한다.
// 관례의 출처와 검증은 docs/revamp/ZIWEI.md.
import { astro } from 'iztro';
import { solarToLunar, lunarToSolar } from './kasi-lunar.js';
import { resolveBirthTime } from './korea-time.js';

const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const STEMS_KO = '갑을병정무기경신임계', BRANCHES_KO = '자축인묘진사오미신유술해';
const DAY = 86400000, HOUR = 3600000;
const mod = (a, n) => ((a % n) + n) % n;
const pad = n => String(n).padStart(2, '0');

/** 한자 간지 → 한글 (戊子 → 무자) */
export const koGanzhi = gz => [...String(gz)].map(c => STEMS_KO[STEMS.indexOf(c)] || BRANCHES_KO[BRANCHES.indexOf(c)] || c).join('');

/** iztro 에 넘기는 설정(전역 설정과 무관하게 명반마다 고정) */
export const ZIWEI_CONFIG = Object.freeze({ yearDivide: 'normal', horoscopeDivide: 'normal', ageDivide: 'normal', dayDivide: 'forward', algorithm: 'default' });

/* ---------- 이름 매핑표: iztro(zh-CN) → 한국식 한글·한자(정자) ---------- */
// [iztro 이름, 키, 한글, 한자, 분류, 주요 잡요 여부]
const STAR_ROWS = [
  // 14주성: 자미계 6
  ['紫微', 'ziwei', '자미', '紫微', '주성'], ['天机', 'tianji', '천기', '天機', '주성'], ['太阳', 'taiyang', '태양', '太陽', '주성'],
  ['武曲', 'wuqu', '무곡', '武曲', '주성'], ['天同', 'tiantong', '천동', '天同', '주성'], ['廉贞', 'lianzhen', '염정', '廉貞', '주성'],
  // 14주성: 천부계 8
  ['天府', 'tianfu', '천부', '天府', '주성'], ['太阴', 'taiyin', '태음', '太陰', '주성'], ['贪狼', 'tanlang', '탐랑', '貪狼', '주성'], ['巨门', 'jumen', '거문', '巨門', '주성'],
  ['天相', 'tianxiang', '천상', '天相', '주성'], ['天梁', 'tianliang', '천량', '天梁', '주성'], ['七杀', 'qisha', '칠살', '七殺', '주성'], ['破军', 'pojun', '파군', '破軍', '주성'],
  // 보좌성: 육길성
  ['左辅', 'zuofu', '좌보', '左輔', '길성'], ['右弼', 'youbi', '우필', '右弼', '길성'], ['文昌', 'wenchang', '문창', '文昌', '길성'],
  ['文曲', 'wenqu', '문곡', '文曲', '길성'], ['天魁', 'tiankui', '천괴', '天魁', '길성'], ['天钺', 'tianyue', '천월', '天鉞', '길성'],
  // 녹마
  ['禄存', 'lucun', '녹존', '祿存', '녹마'], ['天马', 'tianma', '천마', '天馬', '녹마'],
  // 육살성
  ['擎羊', 'qingyang', '경양', '擎羊', '살성'], ['陀罗', 'tuoluo', '타라', '陀羅', '살성'], ['火星', 'huoxing', '화성', '火星', '살성'],
  ['铃星', 'lingxing', '영성', '鈴星', '살성'], ['地空', 'dikong', '지공', '地空', '살성'], ['地劫', 'dijie', '지겁', '地劫', '살성'],
  // 잡요 (끝의 1 = 사주 풀이에서 먼저 보는 주요 잡요: 도화·형·고독·공망·곡허·용봉·해신)
  ['红鸾', 'hongluan', '홍란', '紅鸞', '잡요', 1], ['天喜', 'tianxi', '천희', '天喜', '잡요', 1], ['天姚', 'tianyao', '천요', '天姚', '잡요', 1], ['咸池', 'xianchi', '함지', '咸池', '잡요', 1],
  ['天刑', 'tianxing', '천형', '天刑', '잡요', 1], ['孤辰', 'guchen', '고진', '孤辰', '잡요', 1], ['寡宿', 'guasu', '과숙', '寡宿', '잡요', 1], ['华盖', 'huagai', '화개', '華蓋', '잡요', 1],
  ['天空', 'tiankong', '천공', '天空', '잡요', 1], ['旬空', 'xunkong', '순공', '旬空', '잡요', 1], ['截路', 'jielu', '절로', '截路', '잡요', 1], ['空亡', 'kongwang', '공망', '空亡', '잡요', 1],
  ['天哭', 'tianku', '천곡', '天哭', '잡요', 1], ['天虚', 'tianxu', '천허', '天虛', '잡요', 1], ['龙池', 'longchi', '용지', '龍池', '잡요', 1], ['凤阁', 'fengge', '봉각', '鳳閣', '잡요', 1],
  ['解神', 'jieshen', '해신', '解神', '잡요', 1],
  ['年解', 'nianjie', '연해', '年解', '잡요'], ['天巫', 'tianwu', '천무', '天巫', '잡요'], ['天月', 'tianyueAdj', '천월(天月)', '天月', '잡요'], ['阴煞', 'yinsha', '음살', '陰煞', '잡요'],
  ['三台', 'santai', '삼태', '三台', '잡요'], ['八座', 'bazuo', '팔좌', '八座', '잡요'], ['恩光', 'enguang', '은광', '恩光', '잡요'], ['天贵', 'tiangui', '천귀', '天貴', '잡요'],
  ['台辅', 'taifu', '태보', '台輔', '잡요'], ['封诰', 'fenggao', '봉고', '封誥', '잡요'], ['天官', 'tianguan', '천관', '天官', '잡요'], ['天福', 'tianfuAdj', '천복', '天福', '잡요'],
  ['天厨', 'tianchu', '천주', '天廚', '잡요'], ['天才', 'tiancai', '천재', '天才', '잡요'], ['天寿', 'tianshou', '천수', '天壽', '잡요'], ['天德', 'tiande', '천덕', '天德', '잡요'],
  ['月德', 'yuede', '월덕', '月德', '잡요'], ['蜚廉', 'feilian', '비렴', '蜚廉', '잡요'], ['破碎', 'posui', '파쇄', '破碎', '잡요'], ['天伤', 'tianshang', '천상(天傷)', '天傷', '잡요'],
  ['天使', 'tianshi', '천사', '天使', '잡요'],
  // 기본 설정에서는 나오지 않지만 iztro 가 가진 이름(다른 유파 설정용)
  ['龙德', 'longde', '용덕', '龍德', '잡요'], ['劫杀', 'jiesha', '겁살', '劫殺', '잡요'], ['大耗', 'dahao', '대모', '大耗', '잡요'], ['月解', 'yuejie', '월해', '月解', '잡요'],
  ['截空', 'jiekong', '절공', '截空', '잡요'], ['旬中', 'xunzhong', '순중', '旬中', '잡요'],
];
/** 별 매핑표 [{ cn, key, ko, hanja, group, notable }] */
export const STARS = STAR_ROWS.map(([cn, key, ko, hanja, group, notable]) => Object.freeze({ cn, key, ko, hanja, group, notable: !!notable }));
const STAR_BY_CN = new Map(STARS.map(s => [s.cn, s]));
/** 14주성 한글 이름(자미계 6 + 천부계 8) */
export const MAIN_STARS = STARS.filter(s => s.group === '주성').map(s => s.ko);
export const ZIWEI_SERIES = MAIN_STARS.slice(0, 6), TIANFU_SERIES = MAIN_STARS.slice(6);

// 12궁: [iztro 이름, 한글 키, 한자]. 명궁에서 시계 반대 방향 순서
const PALACE_ROWS = [['命宫', '명궁', '命宮'], ['兄弟', '형제', '兄弟'], ['夫妻', '부처', '夫妻'], ['子女', '자녀', '子女'], ['财帛', '재백', '財帛'], ['疾厄', '질액', '疾厄'],
  ['迁移', '천이', '遷移'], ['仆役', '노복', '奴僕'], ['官禄', '관록', '官祿'], ['田宅', '전택', '田宅'], ['福德', '복덕', '福德'], ['父母', '부모', '父母']];
/** 12궁 이름(명·형·부·자·재·질·천·노·관·전·복·부) */
export const PALACES = PALACE_ROWS.map(([cn, ko, hanja]) => Object.freeze({ cn, ko, hanja, label: ko === '명궁' ? '명궁' : ko + '궁' }));
const PALACE_BY_CN = new Map(PALACES.map(p => [p.cn, p]));
export const PALACE_NAMES = PALACES.map(p => p.ko);

/** 밝기(묘왕득리평불함) */
export const BRIGHTNESS = Object.freeze({ 庙: '묘', 旺: '왕', 得: '득', 利: '리', 平: '평', 不: '불', 陷: '함' });
export const BRIGHTNESS_HANJA = Object.freeze({ 묘: '廟', 왕: '旺', 득: '得', 리: '利', 평: '平', 불: '不', 함: '陷' });
/** 사화 */
export const HUA_TYPES = ['록', '권', '과', '기'];
const HUA_BY_CN = { 禄: '록', 权: '권', 科: '과', 忌: '기' };
export const HUA_HANJA = Object.freeze({ 록: '化祿', 권: '化權', 과: '化科', 기: '化忌' });
/** 십간 사화: 천간 → [화록, 화권, 화과, 화기] (iztro 기본표와 같음. 庚·壬·戊는 유파에 따라 다른 표가 있다) */
export const HUA_BY_STEM = Object.freeze({
  甲: ['염정', '파군', '무곡', '태양'], 乙: ['천기', '천량', '자미', '태음'], 丙: ['천동', '천기', '문창', '염정'], 丁: ['태음', '천동', '천기', '거문'], 戊: ['탐랑', '태음', '우필', '천기'],
  己: ['무곡', '탐랑', '천량', '문곡'], 庚: ['태양', '무곡', '태음', '천동'], 辛: ['거문', '태양', '문곡', '문창'], 壬: ['천량', '자미', '좌보', '무곡'], 癸: ['파군', '거문', '태음', '탐랑'],
});
/** 오행국 */
const FIVE = { 水二局: ['수이국', '水二局', '수', 2], 木三局: ['목삼국', '木三局', '목', 3], 金四局: ['금사국', '金四局', '금', 4], 土五局: ['토오국', '土五局', '토', 5], 火六局: ['화육국', '火六局', '화', 6] };

/* ---------- iztro 호출 ---------- */
const GENDER_CN = { M: '男', F: '女' };
const make = (type, dateStr, timeIndex, genderCn) => astro.withOptions({ type, dateStr, timeIndex, gender: genderCn, isLeapMonth: false, fixLeap: true, language: 'zh-CN', config: ZIWEI_CONFIG });

/** (연간지, 월, 일, 시)에 해당하는 명반을 만든다. 그 음력 날짜가 중국 음력에 없으면 간지가 같은 다른 해로 대신한다 */
function chartFor(lunarYear, yearGz, month, day, timeIndex, genderCn) {
  for (const shift of [0, -60, 60, -120, 120, -180, 180, -240, 240]) {
    const y = lunarYear + shift;
    let c;
    try { c = make('lunar', `${y}-${month}-${day}`, timeIndex, genderCn); } catch { continue; }
    const l = c.rawDates.lunarDate;
    if (l.lunarMonth === month && l.lunarDay === day && !l.isLeap && c.rawDates.chineseDate.yearly.join('') === yearGz) return { chart: c, proxyYear: shift ? y : null };
  }
  throw new Error(`ziwei: ${yearGz}년 ${month}월 ${day}일에 해당하는 계산용 날짜를 찾지 못함`);
}

const starOut = s => {
  const e = STAR_BY_CN.get(s.name);
  return { key: e ? e.key : s.name, ko: e ? e.ko : s.name, hanja: e ? e.hanja : s.name, group: e ? e.group : '미분류', bright: BRIGHTNESS[s.brightness] || null, hua: HUA_BY_CN[s.mutagen] || null };
};

/** 천간 하나의 사화가 본명반의 어느 궁에 떨어지는지: { 록: { star, palace, branch }, 권, 과, 기 } */
export function huaOf(chart, stem) {
  const names = HUA_BY_STEM[stem];
  if (!names) return null;
  const out = {};
  HUA_TYPES.forEach((type, i) => {
    const p = chart.palaces.find(x => x.major.some(s => s.ko === names[i]) || x.minor.some(s => s.ko === names[i]));
    out[type] = { star: names[i], palace: p ? p.name : null, branch: p ? p.branch : null };
  });
  return out;
}

/**
 * 기준 시계의 날짜·시 → 자미두수 명반.
 * @param {{y:number, mo:number, d:number, h:number}} clock  일·시를 읽을 시계의 양력 날짜와 시(0~23). 서머타임 등은 이미 걷어낸 값
 * @param {'M'|'F'|null} gender  없으면 대한을 계산하지 않는다(대한 방향이 성별로 정해짐)
 * @param {object} o
 *   ziMode    'next'(기본): 23시대는 다음 날 자시 / 'same': 당일 자시
 *   leapMode  'split'(기본): 윤달 15일까지 그 달, 16일부터 다음 달 / 'same': 윤달 전체를 그 달로 / 'next': 윤달 전체를 다음 달로
 *   calendar  'kasi'(기본): 한국천문연구원 음력, 범위 밖만 중국 음력 / 'chinese': 항상 중국 음력(iztro 원래 동작 비교용)
 * @returns {object} { ok:true, ... } 또는 { ok:false, reason:'no_time' }
 */
export function ziweiFromClock(clock, gender = null, o = {}) {
  const { ziMode = 'next', leapMode = 'split', calendar = 'kasi' } = o;
  if (!clock || !Number.isInteger(clock.h) || clock.h < 0 || clock.h > 23) return { ok: false, reason: 'no_time' };
  const g = gender === 'M' || gender === 'F' ? gender : null;
  const notes = [];
  // 1. 자시 처리
  const lateZi = clock.h === 23;
  let dayMs = Date.UTC(clock.y, clock.mo - 1, clock.d);
  if (lateZi && ziMode !== 'same') { dayMs += DAY; notes.push('23시대 출생: 다음 날 자시로 계산(자미두수 관례)'); }
  else if (lateZi) notes.push('23시대 출생: 당일 자시로 계산(옵션)');
  const t = new Date(dayMs), sy = t.getUTCFullYear(), sm = t.getUTCMonth() + 1, sd = t.getUTCDate();
  const hour = Math.floor((clock.h + 1) / 2) % 12;   // 子=0 … 亥=11
  // 2. 양력 → 음력
  let lunar = calendar === 'kasi' ? solarToLunar(sy, sm, sd) : undefined, calendarSource = 'kasi';
  if (lunar) lunar = { year: lunar.year, month: lunar.month, day: lunar.day, leap: !!lunar.leap };
  else {
    const l = make('solar', `${sy}-${sm}-${sd}`, hour, '男').rawDates.lunarDate;
    lunar = { year: l.lunarYear, month: l.lunarMonth, day: l.lunarDay, leap: !!l.isLeap };
    calendarSource = 'chinese';
    if (calendar === 'kasi') notes.push('한국천문연구원 음력 기준표(1900~2050) 밖의 날짜라 중국 음력으로 계산');
  }
  // 3. 연간지(음력 정월 초하루 기준)
  const yi = mod(lunar.year - 4, 60), yearGz = STEMS[yi % 10] + BRANCHES[yi % 12];
  // 4. 윤달
  let month = lunar.month;
  if (lunar.leap) {
    const toNext = leapMode === 'next' || (leapMode !== 'same' && lunar.day > 15);
    if (toNext) month = month % 12 + 1;
    notes.push(`윤${lunar.month}월 ${lunar.day}일 출생: ${month}월로 계산(${leapMode === 'split' ? '윤달 15일까지는 그 달, 16일부터 다음 달' : leapMode === 'same' ? '윤달 전체를 그 달로' : '윤달 전체를 다음 달로'})`);
  }
  // 5. 별 배치
  const { chart: c, proxyYear } = chartFor(lunar.year, yearGz, month, lunar.day, hour, GENDER_CN[g || 'M']);
  const five = FIVE[c.fiveElementsClass];
  const palaces = c.palaces.map((p, i) => {
    const pn = PALACE_BY_CN.get(p.name), gz = p.heavenlyStem + p.earthlyBranch;
    const adj = p.adjectiveStars.map(s => ({ ...starOut(s), notable: !!STAR_BY_CN.get(s.name)?.notable }));
    return {
      index: i, name: pn ? pn.ko : p.name, label: pn ? pn.label : p.name, hanja: pn ? pn.hanja : p.name,
      stem: p.heavenlyStem, branch: p.earthlyBranch, ganzhi: gz, ko: koGanzhi(gz), isMing: p.name === '命宫', isShen: !!p.isBodyPalace,
      major: p.majorStars.map(starOut), minor: p.minorStars.map(starOut),
      adj: adj.filter(s => s.notable).map(({ notable, ...s }) => s), adjOther: adj.filter(s => !s.notable).map(({ notable, ...s }) => s),
      hua: [], empty: p.majorStars.length === 0, borrowed: [],
      daehan: g ? { from: p.decadal.range[0], to: p.decadal.range[1] } : null,
    };
  });
  for (const p of palaces) {
    for (const s of [...p.major, ...p.minor]) if (s.hua) p.hua.push({ type: s.hua, star: s.ko });
    if (p.empty) p.borrowed = palaces[(p.index + 6) % 12].major.map(s => ({ key: s.key, ko: s.ko, hanja: s.hanja, bright: s.bright }));   // 공궁은 대궁의 주성을 빌려 읽는다(借星)
  }
  const ming = palaces.find(p => p.isMing), shen = palaces.find(p => p.isShen);
  const zhu = name => { const e = STAR_BY_CN.get(name); return e ? { key: e.key, ko: e.ko, hanja: e.hanja } : { key: name, ko: name, hanja: name }; };
  const out = {
    ok: true,
    solar: { y: sy, mo: sm, d: sd }, clock: { y: clock.y, mo: clock.mo, d: clock.d, h: clock.h, mi: clock.mi ?? null }, lateZi,
    hour: { index: hour, branch: BRANCHES[hour], ko: BRANCHES_KO[hour] + '시' },
    lunar: { ...lunar, source: calendarSource, text: `음력 ${lunar.year}년 ${lunar.leap ? '윤' : ''}${lunar.month}월 ${lunar.day}일` },
    year: { ganzhi: yearGz, ko: koGanzhi(yearGz), stem: yearGz[0], branch: yearGz[1], yang: yi % 2 === 0 },
    monthUsed: month, dayUsed: lunar.day, gender: g,
    rules: { year: '음력 정월 초하루', leap: leapMode, zi: ziMode === 'same' ? 'same' : 'next', calendar: calendarSource, proxyYear },
    ming: { branch: ming.branch, stem: ming.stem, ganzhi: ming.ganzhi, ko: ming.ko },
    shen: { branch: shen.branch, palace: shen.name, ganzhi: shen.ganzhi, ko: shen.ko },
    fiveElements: { ko: five[0], hanja: five[1], element: five[2], number: five[3] },
    mingZhu: zhu(c.soul), shenZhu: zhu(c.body),
    palaces, hua: null, daehan: null, notes,
  };
  out.hua = huaOf(out, yearGz[0]);
  if (g) {
    const forward = (g === 'M') === out.year.yang;
    const list = palaces.slice().sort((a, b) => a.daehan.from - b.daehan.from).map(p => ({
      from: p.daehan.from, to: p.daehan.to, palace: p.name, branch: p.branch, ganzhi: p.ganzhi, ko: p.ko,
      startYear: lunar.year + p.daehan.from - 1, endYear: lunar.year + p.daehan.to - 1,
    }));
    out.daehan = { direction: forward ? '순행' : '역행', forward, startAge: five[3], list };
  } else notes.push('성별 정보 없음: 대한을 계산하지 않음(방향이 성별로 정해짐)');
  if (proxyYear) notes.push('이 음력 날짜는 중국 음력에 없어 간지가 같은 다른 해의 같은 월·일로 별을 배치함(결과는 같음)');
  return out;
}

/** 어느 시점의 세는 나이(虛歲). 해는 음력 정월 초하루(한국 음력)에 바뀐다. 기준표 밖의 시점은 양력 연도로 근사 */
export function nominalAgeAt(chart, when = new Date()) {
  const k = new Date((when instanceof Date ? when.getTime() : +when) + 9 * HOUR);
  const y = k.getUTCFullYear(), l = solarToLunar(y, k.getUTCMonth() + 1, k.getUTCDate());
  const lunarYear = l ? l.year : y;
  return { lunarYear, age: lunarYear - chart.lunar.year + 1 };
}

/** 어느 시점의 대한. 반환: { from, to, palace, branch, ganzhi, age, lunarYear, hua } / 첫 대한 전이면 { before:true, age } / 성별 없으면 null */
export function daehanAt(chart, when = new Date()) {
  if (!chart?.daehan) return null;
  const { age, lunarYear } = nominalAgeAt(chart, when);
  const hit = chart.daehan.list.find(x => age >= x.from && age <= x.to);
  if (!hit) return { before: age < chart.daehan.list[0].from, palace: null, age, lunarYear };
  return { ...hit, age, lunarYear, hua: huaOf(chart, hit.ganzhi[0]) };
}

/** 어느 음력 해의 유년: 유년 명궁(그해 지지의 궁)과 유년 사화(그해 천간)가 본명반 어느 궁에 드는지 */
export function yearlyOf(chart, lunarYear) {
  const i = mod(lunarYear - 4, 60), gz = STEMS[i % 10] + BRANCHES[i % 12];
  const p = chart.palaces.find(x => x.branch === gz[1]);
  const s = lunarToSolar(lunarYear, 1, 1);
  return {
    year: lunarYear, ganzhi: gz, ko: koGanzhi(gz), age: lunarYear - chart.lunar.year + 1,
    ming: { palace: p.name, branch: p.branch, ganzhi: p.ganzhi, ko: p.ko },
    hua: huaOf(chart, gz[0]),
    startSolar: s ? `${s.y}-${pad(s.m)}-${pad(s.d)}` : null,   // 그 음력 해의 정월 초하루(한국 음력)
  };
}

/**
 * 출생 입력 → 자미두수 명반 (+ 지금 대한, 지정한 해의 유년).
 * @param {{y:number, mo:number, d:number, h?:number, mi?:number, hasTime?:boolean}} birth  양력 날짜와 당시 시계 시각
 * @param {object} options
 *   gender 'M'|'F'|null, now(Date, 지금 대한의 기준 시점), targetYear(유년을 볼 음력 해, 기본 2027)
 *   ziMode, leapMode, calendar  → ziweiFromClock 참고
 *   zone, dstMinutes, frame, solarTime, longitude, fold  → korea-time.js resolveBirthTime 참고(해외 출생·진태양시)
 */
export function buildZiwei(birth, options = {}) {
  const hasTime = birth?.hasTime !== false && Number.isInteger(birth?.h);
  if (!hasTime) return { ok: false, reason: 'no_time' };
  const { zone, dstMinutes, frame, solarTime, longitude, fold } = options;
  const rt = resolveBirthTime(birth, { zone, dstMinutes, frame, solarTime, longitude, fold });
  const chart = ziweiFromClock(rt.clock, options.gender ?? null, options);
  if (!chart.ok) return chart;
  chart.time = { utcMs: rt.utcMs, clockLabel: rt.clockLabel, shiftMinutes: rt.shiftMinutes, dstSec: rt.dstSec };
  chart.notes = [...rt.notes.filter(n => !/야자시|자시를 나누지/.test(n)), ...chart.notes];
  chart.current = daehanAt(chart, options.now ?? new Date());
  chart.yearly = yearlyOf(chart, options.targetYear ?? 2027);
  return chart;
}
