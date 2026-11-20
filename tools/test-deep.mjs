// 주제별 심화 장 검사 + 상품별 분량 표: 무작위 생일으로 22개 상품 리포트를 만들어
//   본문 글자 수(상품별 평균·최소·최대), 장 수, 금지어, 남은 {{ }}, 같은 문장 반복, 빠진 블록, 목표 분량 달성 여부를 집계한다.
// 실행: node tools/test-deep.mjs            (docs/revamp/REPORT.md 끝 DEEP 표시 사이에 기록)
//       node tools/test-deep.mjs --no-write (화면에만)   --n=200 (사람 수)   --seed=11
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReport } from '../src/pages/report-lib.js';
import { SELLERS } from '../src/pages/teachers.js';
import { splitSentences, normSentence } from '../src/report/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const N = +(arg('n') || 200), SEED = +(arg('seed') || 11), WRITE = !process.argv.includes('--no-write');
const NOW = new Date('2026-11-19T03:00:00Z');
const FORBIDDEN = [
  ['임신·출산 단정', /임신(을|하|했|한|할|이 (되|잘|어렵)| 가능| 시기| 소식| 계획| 운)|태몽|출산 (시기|운|예정)|유산(을|이|했|한|할)|난임|불임|아이가 생|자식이 없/],
  ['질병 단정', /질병|질환|암에 걸|병에 걸|병이 (나|생기|들)|수술|완치|단명|요절/], ['투자·수익 단정', /투자|수익률|주식|코인|로또|복권|대박|떼돈|일확천금|돈벼락/],
  ['합격 단정', /합격|낙방|당선/], ['단정·과장', /반드시|무조건|틀림없|100%|백 퍼센트|확실히|절대로|절대 /],
  ['공포', /(?<![가-힣])죽(는|을|음|게)|사망|저주|재앙|액운|삼재|흉(하|한|운)|파산|(?<![가-힣])망(하|한|할)|큰일 난|불행|팔자가 세|(?<![가-힣])과부|홀아비|이혼(한|할|합|하)|사별|살이 끼|귀신/],
  ['무속', /부적|굿판|(?<![가-힣])굿을|신내림|신령|(?<![가-힣])점사|조상님|무당|(?<![가-힣])신당|작두를 타|작두 타/], ['가짜 권위', /적중|족집게|\d+년 경력|만 명이|용하다/],
];
const TARGET = { 49000: 16000, 39800: 12000, 29800: 9000 };
// 심화 장을 넣기 전 값(2026-11-19 실측, 사람 80명·평균): [장 수, 평균 본문 자수]
const BASE = { love: [7, 5962], reunion: [6, 5189], gunghap: [12, 6526], money: [8, 7488], career: [8, 7290], lifetime: [15, 19388], y2027: [10, 12266], mind: [6, 5416], study: [6, 5944], dongbaek: [9, 8748], wolha: [10, 6310], donghaeng: [7.7, 4563], yeonwol: [7, 10769], geumban: [7, 10307], cheongun: [8, 7290], eunha: [17, 21126], seolmaji: [8, 10890], yangji: [8, 11836], dodam: [10, 5534], haesol: [8, 4278], onsaemi: [15, 9624], tojeong: [15, 3646] };

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pad = n => String(n).padStart(2, '0');
const person = () => {
  const y = ri(1945, 2019), mo = ri(1, 12), g = rnd();
  return { name: rnd() < 0.85 ? '민지' : '', date: `${y}-${pad(mo)}-${pad(ri(1, 28))}`, calendar: '양력', time: rnd() < 0.8 ? `${pad(ri(0, 23))}:${pad(ri(0, 59))}` : '', gender: g < 0.45 ? '남성' : g < 0.9 ? '여성' : '' };
};
const people = Array.from({ length: N }, person);
const kidPeople = people.map(p => ({ ...p, name: p.name || '하늘', gender: p.gender || '남성' }));   // 자녀 상품은 이름이 필요하다

const rows = [], issues = { forbidden: new Map(), braces: 0, repeats: 0, errors: 0, fallback: 0 };
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
for (const t of SELLERS) {
  const chars = [], chs = [];
  for (let i = 0; i + 1 < N; i += 2) {
    const kid = t.base === 'child';
    const rep = buildReport({ product: t.id, a: (kid ? kidPeople : people)[i], b: people[i + 1] }, NOW);
    if (rep.error) { issues.errors++; continue; }
    chars.push(rep.meta.chars); chs.push(rep.chapters.length);
    const seen = new Map(); let deepCh = 0;
    for (const ch of rep.chapters) for (const s of ch.sections) {
      const isDeep = /^dp\./.test(ch.src); if (isDeep) { deepCh++; issues.fallback += s.fb || 0; }
      const whole = (s.b || '') + '\n' + s.t;
      if (isDeep && /\{\{|\}\}/.test(whole)) issues.braces++;
      if (isDeep) for (const [label, re] of FORBIDDEN) { const m = whole.match(re); if (m) bump(issues.forbidden, `${t.id}: ${label} ${m[0]}`); }
      for (const sent of splitSentences(s.t)) { const n = normSentence(sent); if (n.length < 12) continue; if (seen.has(n) && isDeep) issues.repeats++; else if (!seen.has(n)) seen.set(n, 1); }
    }
  }
  const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / (a.length || 1));
  const tg0 = TARGET[t.price]; rows.push({ id: t.id, below: tg0 ? chars.filter(c => c < tg0).length : 0, name: t.self?.title || t.stem, product: t.product, price: t.price, n: chars.length, ch: +(avg(chs.map(x => x * 10)) / 10).toFixed(1), avg: avg(chars), min: Math.min(...chars), max: Math.max(...chars) });
}
const L = [];
const won = n => n.toLocaleString('ko-KR');
L.push(`실행: 사람 ${N}명(상품마다 ${Math.floor(N / 2)}건) · 시드 ${SEED} · 기준일 2026-11-19`);
L.push('', '| 가격 | 상품(인물) | 장 수(전→후) | 평균 본문(전→후) | 최소~최대(후) | 목표 | 목표 미만 건수 | 판정 |', '|---:|---|---:|---:|---:|---:|---:|---|');
let ok = true;
for (const r of [...rows].sort((a, b) => b.price - a.price || a.id.localeCompare(b.id))) {
  const b = BASE[r.id], tg = TARGET[r.price], pass = !tg || r.avg >= tg;
  if (!pass) ok = false;
  L.push(`| ${won(r.price)} | ${r.product}(${r.name}) | ${b ? b[0] : '-'} → ${r.ch} | ${b ? won(b[1]) : '-'} → ${won(r.avg)} | ${won(r.min)}~${won(r.max)} | ${tg ? won(tg) : '유지'} | ${tg ? `${r.below}/${r.n}` : '-'} | ${tg ? (pass ? '달성' : '미달') : '유지'} |`);
}
L.push('', `검사: 만들기 실패 ${issues.errors}건 · 대체 블록 사용 ${issues.fallback}회 · 본문에 {{ }} 남음 ${issues.braces}곳 · 금지어 ${[...issues.forbidden.values()].reduce((a, b) => a + b, 0)}곳 · 한 리포트 안의 같은 문장 반복 ${issues.repeats}곳`);
if (issues.forbidden.size) L.push('- 금지어: ' + [...issues.forbidden.entries()].slice(0, 8).map(([k, v]) => `${k}(${v})`).join(' / '));
const fail = issues.errors + issues.fallback + issues.braces + [...issues.forbidden.values()].reduce((a, b) => a + b, 0) + issues.repeats + (ok ? 0 : 1);
L.push(`판정: ${fail === 0 ? '통과' : '확인 필요 ' + fail + '건'}`);
const out = L.join('\n');
console.log(out);
if (WRITE) {
  const file = path.join(ROOT, 'docs', 'revamp', 'REPORT.md'), A = '<!-- DEEP:START -->', B = '<!-- DEEP:END -->';
  let t = fs.readFileSync(file, 'utf8');
  const body = `${A}\n${out}\n${B}`;
  t = t.includes(A) && t.includes(B) ? t.slice(0, t.indexOf(A)) + body + t.slice(t.indexOf(B) + B.length) : t.replace(/\s*$/, '\n\n') + body + '\n';
  fs.writeFileSync(file, t);
  console.log('\nREPORT.md 에 기록함');
}
process.exitCode = fail ? 1 : 0;

