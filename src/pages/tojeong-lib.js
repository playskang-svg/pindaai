/* 토정비결(토정대사) 자료·조립: 괘 뽑기(src/tojeong 엔진 호출만 함) + 괘 글(content/tojeong → sync 로 묶은 tojeong.gen.js) + 사주 풀이 한 편.
   화면은 tojeong.js, 설계는 docs/revamp/TOJEONG.md. 괘 글이 아직 없는 괘는 괘 구성 설명으로 만든 대체 문구를 쓰고 유료 판매는 막는다. */
import { tojeong, yearGanzhi, monthGanzhi, ganzhiNumbers } from '../tojeong/calc.js';
import { CODES, describeCode, isCode, UPPER } from '../tojeong/codes.js';
import DATA from './tojeong.gen.js';

export const TJ_YEAR = 2027;                 // 유료 상품이 보는 해
export const TJ_YEARS = [2026, 2027, 2028];  // 년도별 페이지
export const TJ_VERSION = DATA.version;
export { CODES, isCode, UPPER, describeCode, yearGanzhi, monthGanzhi, ganzhiNumbers };
let db = null;
const data = () => (db ||= JSON.parse(DATA.json));   // { gwae: { '111': {...} }, tti: { rat: '마크다운' } }
export const writtenCodes = () => CODES.filter(c => data().gwae[c]);
export const ttiMd = t => data().tti[t.slug] || data().tti[t.ko] || data().tti[t.ko + '띠'] || '';

/* ---------- 띠 (음력 설 기준 출생 해) ---------- */
export const TTI = [['rat', '쥐', '자'], ['ox', '소', '축'], ['tiger', '호랑이', '인'], ['rabbit', '토끼', '묘'], ['dragon', '용', '진'], ['snake', '뱀', '사'], ['horse', '말', '오'], ['sheep', '양', '미'], ['monkey', '원숭이', '신'], ['rooster', '닭', '유'], ['dog', '개', '술'], ['pig', '돼지', '해']]
  .map(([slug, ko, zhi], i) => ({ slug, ko, zhi, i }));
export const ttiOfYear = y => TTI[(((y - 4) % 12) + 12) % 12];
export const yearsOfTti = (t, from = 1936, to = 2020) => { const out = []; for (let y = from; y <= to; y++) if (ttiOfYear(y) === t) out.push(y); return out; };
const ko = gz => ganzhiNumbers(gz).ko;
export const yearInfo = y => { const gz = yearGanzhi(y), n = ganzhiNumbers(gz); return { year: y, ganzhi: gz, ko: n.ko, taese: n.taese, tti: ttiOfYear(y), months: Array.from({ length: 12 }, (_, i) => { const m = ganzhiNumbers(monthGanzhi(y, i + 1)); return { no: i + 1, ganzhi: m.ganzhi, ko: m.ko, wolgeon: m.wolgeon }; }) }; };
/** 상괘는 음력 출생 해와 보는 해만으로 정해진다: (세는 나이 + 태세수) % 8, 0이면 8 */
export const upperOf = (birthYear, year) => { const age = year - birthYear + 1; return { age, upper: (age + ganzhiNumbers(yearGanzhi(year)).taese) % 8 || 8 }; };
export const codesOfUpper = u => CODES.filter(c => c[0] === String(u));

/* ---------- 괘 뽑기 ---------- */
export function castTojeong(person, year = TJ_YEAR) {
  try {
    const [y, m, d] = String(person?.date || '').split('-').map(Number);
    const birth = person.calendar === '양력' ? { solarDate: person.date } : { lunarYear: y, lunarMonth: m, lunarDay: d, leap: person.calendar === '음력(윤달)' };
    const r = tojeong(birth, year), b = r.inputs.birth;
    return { year, code: r.code, upper: r.upper, middle: r.middle, lower: r.lower, age: r.inputs.age, lunar: { y: b.lunarYear, m: b.lunarMonth, d: b.lunarDay, leap: !!b.leap }, taese: r.inputs.taese.ko, notes: r.notes || [] };
  } catch (e) { return { error: 'invalid_birth', message: String(e?.message || e) }; }
}

/* ---------- 괘 글 (없으면 괘 구성으로 만든 대체 문구) ---------- */
const end = s => { const x = String(s || '').trim(); return !x || /[.!?]$/.test(x) ? x : x + '.'; };   // 문장 끝 마침표 보정
export function gwaeOf(code) {
  const parts = describeCode(code), g = data().gwae[code];
  if (g) return { code, parts, fallback: false, name: g.name, summary: g.summary, total: g.total, months: g.months, good: g.good || [], care: g.care || [], keywords: g.keywords || [] };
  return { code, parts, fallback: true, name: `${parts.upper.image}의 기운을 받은 ${code}괘`, months: null, good: [], care: [], keywords: [],
    summary: `상괘 ${parts.upper.name}(${parts.upper.image}) · 중괘 ${parts.middle.name} · 하괘 ${parts.lower.name}의 괘.`,
    total: `그대의 괘는 ${code}괘입니다. 위에 적은 상괘·중괘·하괘의 뜻을 먼저 살펴 두십시오.\n\n이 괘의 자세한 풀이는 지금 붓을 들어 쓰고 있습니다. 머지않아 이 자리에 채워 두겠습니다.` };
}
/** 무료로 보여 주는 총운 앞부분: 문장 단위로 전체의 40%쯤(최소 220자) */
export function headOf(total, ratio = 0.4, min = 220) {
  const flat = String(total || '').replace(/\s*\n+\s*/g, ' '), want = Math.max(min, flat.length * ratio);
  let out = '';
  for (const s of flat.split(/(?<=[.!?])\s+/)) { if (out.length >= want) break; out += (out ? ' ' : '') + s; }
  return out;
}
const hello = name => (name ? `${name} 그대` : '그대');
const letter = (name, g, year) => [`${hello(name)}에게.`,
  `${year}년 그대의 괘는 「${g.name}」입니다. ${end(g.summary)}`,
  [g.good[0] ? `반길 일을 하나 꼽자면, ${end(g.good[0])}` : '', g.care[0] ? `마음에 새겨 둘 일도 하나 적어 둡니다. ${end(g.care[0])}` : ''].filter(Boolean).join(' '),
  '좋은 달에는 한 걸음 더 내딛고, 조심할 달에는 한 박자 쉬어 가십시오. 괘는 길을 일러 줄 뿐이요 걷는 이는 그대이니, 서두르지 말고 그대의 걸음으로 가십시오. 이 풀이는 참고로 삼고, 큰일은 형편을 두루 살펴 정하십시오.',
  `${year}년 새해를 앞두고, 토정대사 씀.`].filter(Boolean).join('\n\n');

/** 토정비결 풀이 한 편 (report-lib 의 buildReport 와 같은 모양 + tj). r: { a: 본인 } */
export function buildTojeongReport(r, now = new Date(), year = TJ_YEAR) {
  const c = castTojeong(r.a, year);
  if (c.error) return { error: c.error };
  const g = gwaeOf(c.code), name = r.a.name || '', sec = t => [{ b: '', t, v: null, q: 0, fb: g.fallback ? 1 : 0 }];
  const chapters = [{ src: 'tj-total', title: `${year}년 총운`, sections: sec(g.total) }];
  if (g.months) for (let m = 1; m <= 12; m++) chapters.push({ src: 'tj-m' + m, title: `음력 ${m}월`, sections: sec(g.months[m] || g.months[String(m)] || '') });
  if (g.good.length || g.care.length) chapters.push({ src: 'tj-gc', title: '좋은 일과 조심할 일', sections: sec([...g.good.map(x => '좋은 일: ' + x), ...g.care.map(x => '조심할 일: ' + x)].join('\n\n')) });
  if (!g.fallback) chapters.push({ src: 'tj-letter', title: '토정대사의 편지', sections: sec(letter(name, g, year)) });
  chapters.forEach((ch, i) => { ch.no = i + 1; ch.chars = ch.sections.reduce((n, s) => n + s.t.length, 0); });
  return { v: 2, product: 'tojeong', title: `${year} 토정비결`, teacher: '토정', lib: TJ_VERSION, at: now.toISOString(), chapters,
    voice: { open: `${hello(name)}, 어서 오십시오. ${year}년 그대의 괘는 「${g.name}」입니다. 한 해의 흐름을 차례로 짚어 드리겠습니다.`, close: '괘는 길을 일러 줄 뿐, 걷는 이는 그대입니다. 좋은 달엔 나아가고 조심할 달엔 쉬어 가십시오.', between: {}, written: !g.fallback },
    meta: { name, ilju: '', character: '', chars: chapters.reduce((n, ch) => n + ch.chars, 0), sections: chapters.length, noHour: true, noGender: true, daeun: null, partner: null, fallback: g.fallback ? chapters.length : 0 },
    viz: null, vizB: null,
    tj: { year, code: c.code, upper: c.upper, middle: c.middle, lower: c.lower, age: c.age, lunar: c.lunar, taese: c.taese, notes: c.notes, name: g.name, summary: g.summary, good: g.good, care: g.care, keywords: g.keywords, fallback: g.fallback } };
}
/** 결제 전 무료 보기: 괘 이름·요약·총운 앞부분. 나머지는 제목과 분량만 */
export function tojeongPreview(rep) {
  const total = rep.chapters[0].sections[0].t, head = rep.tj.fallback ? total : headOf(total), months = rep.chapters.filter(c => /^tj-m\d/.test(c.src));
  return { product: rep.product, title: rep.title, teacher: rep.teacher, open: rep.voice.open, meta: { name: rep.meta.name }, chars: rep.meta.chars, chapters: rep.chapters.length,
    tojeong: { ...rep.tj, head, totalChars: total.length, locked: rep.tj.fallback ? [] : [
      { title: '총운 나머지', chars: total.length - head.length }, { title: '열두 달 월별 풀이 (음력 1월~12월)', chars: months.reduce((n, c) => n + c.chars, 0) },
      { title: '좋은 일과 조심할 일', chars: rep.chapters.find(c => c.src === 'tj-gc')?.chars || 0 }, { title: '토정대사의 편지', chars: rep.chapters.find(c => c.src === 'tj-letter')?.chars || 0 }] } };
}
