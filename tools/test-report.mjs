// 유료 풀이 자동 검사: 무작위 생일 1,000건으로 풀이를 만들어
//   누락 키, 빈칸 미치환, 금지어, 반복 문장, 장별 분량을 집계하고 docs/revamp/REPORT.md 끝(TEST 표시 사이)에 적는다.
// 실행: node tools/test-report.mjs            (REPORT.md 갱신)
//       node tools/test-report.mjs --no-write (화면에만 출력)   --n=200 (건수)   --seed=7
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { featuresOf, assembleLifetime, assemble2027, assembleGunghap, requiredKeys, SPEC, splitSentences, normSentence, LIMITS } from '../src/report/index.js';
import { loadLibrary } from '../src/report/load.node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const N = +(arg('n') || 1000), SEED = +(arg('seed') || 20261119), WRITE = !process.argv.includes('--no-write');
const NOW = new Date('2026-11-19T03:00:00Z');   // 나이 계산 기준일 고정(결과 재현용)

/* ---------- 금지어 ---------- */
export const FORBIDDEN = [
  // '임신'은 일주·일진 이름 임신(壬申)과 글자가 같아, 뒤에 오는 말로 가려낸다
  ['임신·출산 단정', /임신(을|하|했|한|할|이 (되|잘|어렵)| 가능| 시기| 소식| 계획| 운)|태몽|출산 (시기|운|예정)|유산(을|이|했|한|할)|난임|불임|아이가 생|자식이 없/],
  ['질병 단정', /질병|질환|암에 걸|병에 걸|병이 (나|생기|들)|수술|완치|단명|요절/],
  ['투자·수익 단정', /투자|수익률|주식|코인|로또|복권|대박|떼돈|일확천금|돈벼락/],
  ['합격 단정', /합격|낙방|당선/],
  ['단정·과장', /반드시|무조건|틀림없|100%|백 퍼센트|확실히|절대로|절대 /],
  ['공포', /(?<![가-힣])죽(는|을|음|게)|사망|저주|재앙|액운|삼재|흉(하|한|운)|파산|(?<![가-힣])망(하|한|할)|큰일 난|불행|팔자가 세|(?<![가-힣])과부|홀아비|이혼(한|할|합|하)|사별|살이 끼|귀신/],
  ['무속', /부적|굿판|(?<![가-힣])굿을|신내림|신령|(?<![가-힣])점사|조상님|무당|(?<![가-힣])신당|작두를 타|작두 타/],
  ['가짜 권위', /적중|족집게|\d+년 경력|만 명이|용하다/],
];
const forbiddenIn = text => FORBIDDEN.flatMap(([label, re]) => { const m = String(text).match(re); return m ? [`${label}: ${m[0]}`] : []; });
const ALLOWED_VARS = new Set(('name partner ilju iljuHanja dayStem dayStemHanja dayElement dayBranch dayBranchHanja monthBranch monthBranchHanja season seasonDetail yearPillar monthPillar hourPillar age charName title animal unseong strength score yongsin yongGroup heesin heeGroup joohu joohuKo joohuElement joohuGist gyeok dominant second seunSipsin seunBranchSipsin daeunYear daeunEndYear daeunAge daeunGanji daeunSipsin daeunFit daeunDir daeunStart group groupPct groupLevel groupElement element elementPct elementLevel spouseGroup spouseLevel famSipsin famPos joohuWhere seunFit mGanji mBranch mLabel mTerm mSipsin mBranchSipsin mFit relLabel relType area bestMonths charA charB iljuA iljuB stemA stemB elA elB titleA titleB giver receiver role topic hapCount chungCount').split(' '));
const ZW_VARS = new Set('mainStar borrowStar sahwaStar gung daehanAge'.split(' '));   // 자미두수 블록(zw.*)만 쓰는 빈칸. src/pages/report-lib.js 의 ziweiParts 가 채운다(docs/revamp/ZIWEI-CONTENT.md 의 빈칸 6종 = name + 이 5개)
// 자미두수 블록 가운데 한 풀이에 하나만 나오는 묶음(별·궁·오행국 중 하나를 고르는 자리). 사주 쪽 SPEC 의 '같은 패턴'과 같은 뜻으로 본다. 함께 나올 수 있는 zw.sahwa.* 는 넣지 않는다
const zwFamily = k => (String(k).match(/^zw\.(?:char|ming\.with|ming|guk|shin|gung\.[^.]+|daehan|y27\.ming|letter)(?=\.)/) || [''])[0];
const CLS_RANGE = { main: [500, 900], month: [350, 600], sub: [250, 450], quip: [60, 140] };
// 6장 연애와 배우자는 테스터 피드백('연인 부분이 얕다', 2026-12-01)으로 두 배쯤 깊게 써서 따로 잡는다
const RANGE_OF = key => (/^ch6./.test(key) ? { main: [900, 1300], sub: [450, 700] } : {});

/* ---------- 무작위 입력(시드 고정) ---------- */
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pad = n => String(n).padStart(2, '0');
const NAMES = ['민지', '서준', '하은', '도윤', '지우', '예린', '현우', '수아', '태경', '보람', '준', '가을', '한결', '소율', '은호', '영숙', '정희', '상철', '미경', '성민'];
function randomInput() {
  const y = ri(1940, 2020), mo = ri(1, 12), r = rnd();
  const calendar = r < 0.85 ? '양력' : r < 0.97 ? '음력' : '음력(윤달)';
  const d = ri(1, calendar === '양력' ? new Date(Date.UTC(y, mo, 0)).getUTCDate() : 30);
  const g = rnd();
  return { name: rnd() < 0.85 ? NAMES[ri(0, NAMES.length - 1)] : '', date: `${y}-${pad(mo)}-${pad(d)}`, calendar, time: rnd() < 0.8 ? `${pad(ri(0, 23))}:${pad(ri(0, 59))}` : '', gender: g < 0.45 ? '남성' : g < 0.9 ? '여성' : '' };
}

/* ---------- 집계 ---------- */
const lib = loadLibrary(ROOT);
const required = new Set(requiredKeys());
const clsOf = new Map(SPEC.flatMap(s => s.keys.map(k => [k, s.cls])));
const stat = () => ({ n: 0, missing: new Map(), unknown: new Set(), requested: new Set(), unfilledReports: 0, unfilledVars: new Map(), rawBraces: 0, forbidden: new Map(), dedup: new Map(), dedupWritten: new Map(), finalRepeats: 0, finalRepeatSamples: [], chapters: new Map(), chars: [], sections: 0, fallbackSections: 0, noBlock: 0 });
const S = { lifetime: stat(), y2027: stat(), gunghap: stat() };
const dist = { strength: {}, agree: {}, gyeok: {}, dominant: {}, groupLevel: { 과다: 0, 적정: 0, 부족: 0 }, elementLevel: { 과다: 0, 적정: 0, 부족: 0 }, noHour: 0, noGender: 0, lateZi: 0, term: 0, scoreSum: 0 };
const bump = (m, k, n = 1) => m instanceof Map ? m.set(k, (m.get(k) || 0) + n) : (m[k] = (m[k] || 0) + n);

function check(product, r) {
  const s = S[product]; s.n++;
  for (const k of r.meta.requested) { s.requested.add(k); if (!required.has(k)) s.unknown.add(k); }
  for (const k of r.meta.missing) bump(s.missing, k);
  if (r.meta.unfilled.length) { s.unfilledReports++; r.meta.unfilled.forEach(v => bump(s.unfilledVars, v)); }
  s.noBlock += r.meta.noBlock.length;
  for (const rp of r.meta.repeats) { const k = `${rp.key} ↔ ${rp.first}`; bump(s.dedup, k); if (lib.has(rp.key) && (lib.has(rp.first) || rp.first === 'conn')) bump(s.dedupWritten, k); }
  const seen = new Map(); let total = 0;
  for (const ch of r.chapters) {
    const c = s.chapters.get(ch.no) || { title: ch.title, min: Infinity, max: 0, sum: 0, n: 0, sections: 0, fallback: 0, empty: 0 };
    c.min = Math.min(c.min, ch.chars); c.max = Math.max(c.max, ch.chars); c.sum += ch.chars; c.n++; c.sections += ch.sections.length; if (!ch.sections.length) c.empty++;
    for (const sec of ch.sections) {
      s.sections++; if (sec.fallback) { s.fallbackSections++; c.fallback++; }
      const whole = sec.basis + '\n' + sec.text;
      if (/\{\{|\}\}/.test(whole)) s.rawBraces++;
      for (const f of forbiddenIn(whole)) bump(s.forbidden, `${f} (${sec.block})`);
      for (const sent of splitSentences(sec.text)) {
        const n = normSentence(sent);
        if (n.length < 12) continue;
        if (seen.has(n)) { s.finalRepeats++; if (s.finalRepeatSamples.length < 5) s.finalRepeatSamples.push(`${sec.key}: ${sent}`); } else seen.set(n, sec.key);
      }
    }
    s.chapters.set(ch.no, c); total += ch.chars;
  }
  s.chars.push(total);
}

const feats = [];
let invalid = 0;
while (feats.length < N) {
  const input = randomInput(), f = featuresOf(input, { now: NOW });
  if (!f) { invalid++; continue; }
  feats.push(f);
  bump(dist.strength, f.strength.label); bump(dist.agree, f.yongsin.agree); bump(dist.gyeok, f.gyeok.key); bump(dist.dominant, f.dominant.sipsin);
  Object.values(f.groups).forEach(g => dist.groupLevel[g.level]++); Object.values(f.elements).forEach(g => dist.elementLevel[g.level]++);
  dist.noHour += f.flags.noHour; dist.noGender += f.flags.noGender; dist.lateZi += f.flags.lateZi; dist.term += f.flags.termUncertain || f.flags.nearTerm; dist.scoreSum += f.strength.score;
  check('lifetime', assembleLifetime(f, lib));
  check('y2027', assemble2027(f, lib));
}
for (let i = 0; i + 1 < feats.length; i += 2) check('gunghap', assembleGunghap(feats[i], feats[i + 1], lib));

/* ---------- 블록 파일 정적 검사 ---------- */
const patternOf = new Map(SPEC.flatMap((s, i) => s.keys.map(k => [k, i])));   // 같은 패턴의 블록은 한 풀이에 함께 나오지 않는다(예: 일주 60개 중 하나)
const lint = { total: 0, byFile: {}, forbidden: [], badVars: [], badParts: [], badLen: [], voice: [], crossRepeat: [], samePattern: 0, duplicates: lib.duplicates };
const sentOwner = new Map();
for (const key of lib.keys()) {
  const b = lib.get(key); lint.total++; bump(lint.byFile, b.file);
  for (const f of forbiddenIn(b.text)) lint.forbidden.push(`${key} → ${f}`);
  for (const m of b.text.matchAll(/\{\{\s*([A-Za-z0-9_]+)/g)) if (!ALLOWED_VARS.has(m[1]) && !(key.startsWith('zw.') && ZW_VARS.has(m[1]))) lint.badVars.push(`${key}: {{${m[1]}}}`);
  const cls = clsOf.get(key), len = b.text.replace(/\n/g, '').length;
  if (cls === 'main' && (!b.parts || b.parts.length !== 4)) lint.badParts.push(key);
  const rg = RANGE_OF(key)[cls] || CLS_RANGE[cls];
  if (rg && (len < rg[0] || len > rg[1])) lint.badLen.push(`${key}: ${len}자 (${cls} ${rg.join('~')})`);
  if (required.has(key) && '갑을병정무기경신임계'.includes(b.voice)) {
    if (b.voice !== '병' && /!/.test(b.text)) lint.voice.push(`${key}: 느낌표(일광도령만 씀)`);
    for (const par of b.text.split(/\n{2,}/)) {
      if (b.voice === '무' && (par.match(/허허/g) || []).length > 1) lint.voice.push(`${key}: 한 문단에 '허허' 두 번 이상`);
      if (b.voice === '경' && (par.match(/(?:끝|이상입니다)\./g) || []).length > 1) lint.voice.push(`${key}: 한 문단에 마무리 말('이상입니다.') 두 번 이상`);
      if (b.voice === '병' && (par.match(/!/g) || []).length > 2) lint.voice.push(`${key}: 한 문단에 느낌표 3개 이상`);
    }
  }
  if (!/^(conn|fb|fbquip)\./.test(key)) for (const sent of splitSentences(b.text)) {
    const n = normSentence(sent);
    if (n.length < 12) continue;
    const o = sentOwner.get(n);
    if (o && o !== key) { if ((patternOf.get(o) === patternOf.get(key) && patternOf.has(key)) || (zwFamily(key) && zwFamily(o) === zwFamily(key))) lint.samePattern++; else lint.crossRepeat.push(`${o} = ${key}: ${sent}`); } else sentOwner.set(n, key);
  }
}

/* ---------- 출력 ---------- */
const written = [...required].filter(k => lib.has(k));
const pctTxt = (a, b) => b ? `${(a / b * 100).toFixed(1)}%` : '-';
const top = (m, n = 8) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / (a.length || 1));
const L = [];
L.push(`실행: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · 시드 ${SEED} · 유효 생일 ${N}건(무효 입력 ${invalid}건 제외) · 평생 ${S.lifetime.n}건, 2027 ${S.y2027.n}건, 궁합 ${S.gunghap.n}쌍`);
L.push(`입력 구성: 시간 모름 ${dist.noHour}건 · 성별 없음 ${dist.noGender}건 · 23시대 출생 ${dist.lateZi}건 · 절입 경계 ${dist.term}건 · 음력 입력 포함(약 15%)`);
L.push('');
L.push('### 1) 블록 보유 현황');
L.push('| 구분 | 필요 | 작성 | 비율 |', '|---|---:|---:|---:|');
for (const p of ['lifetime', 'y2027', 'gunghap', 'common']) { const req = requiredKeys(p); L.push(`| ${{ lifetime: '평생 풀이', y2027: '2027 풀이(고유분)', gunghap: '궁합 풀이', common: '공통(안내·연결)' }[p]} | ${req.length} | ${req.filter(k => lib.has(k)).length} | ${pctTxt(req.filter(k => lib.has(k)).length, req.length)} |`); }
L.push(`| 합계 | ${required.size} | ${written.length} | ${pctTxt(written.length, required.size)} |`);
L.push('', `블록 파일: ${Object.entries(lint.byFile).map(([f, n]) => `${f} ${n}개`).join(', ')} (fb·fbquip 대체 블록 포함 총 ${lint.total}개)`);
L.push('');
L.push('### 2) 사주 풀이 생성 결과');
L.push('| 항목 | 평생 | 2027 | 궁합 |', '|---|---:|---:|---:|');
const row = (name, f) => L.push(`| ${name} | ${f(S.lifetime)} | ${f(S.y2027)} | ${f(S.gunghap)} |`);
row('생성 건수', s => s.n);
row('요청된 키 종류(중복 제거)', s => s.requested.size);
row('그중 SPEC 에 없는 키(규칙 오류)', s => s.unknown.size);
row('그중 블록이 없는 키(누락)', s => s.missing.size);
row('대체 블록으로 채운 섹션 비율', s => pctTxt(s.fallbackSections, s.sections));
row('대체 블록조차 없던 섹션', s => s.noBlock);
row('빈칸 미치환 풀이', s => s.unfilledReports);
row('본문에 {{ }} 가 남은 섹션', s => s.rawBraces);
row('금지어 검출(섹션)', s => [...s.forbidden.values()].reduce((a, b) => a + b, 0));
row('조립 중 걸러 낸 반복 문장(전체)', s => [...s.dedup.values()].reduce((a, b) => a + b, 0));
row('그중 작성 완료 블록끼리의 반복', s => [...s.dedupWritten.values()].reduce((a, b) => a + b, 0));
row('최종 본문에 남은 반복 문장', s => s.finalRepeats);
row('사주 풀이 평균 글자 수', s => avg(s.chars));
row('사주 풀이 최소~최대 글자 수', s => `${Math.min(...s.chars)}~${Math.max(...s.chars)}`);
L.push('');
for (const p of ['lifetime', 'y2027', 'gunghap']) {
  const s = S[p];
  if (s.unknown.size) L.push(`- ${p} SPEC 밖 키: ${[...s.unknown].slice(0, 10).join(', ')}`);
  if (s.unfilledVars.size) L.push(`- ${p} 미치환 빈칸: ${top(s.unfilledVars).map(([k, n]) => `${k}(${n})`).join(', ')}`);
  if (s.forbidden.size) L.push(`- ${p} 금지어: ${top(s.forbidden).map(([k, n]) => `${k} ${n}회`).join(' / ')}`);
  if (s.dedupWritten.size) L.push(`- ${p} 작성 블록끼리 반복: ${top(s.dedupWritten, 5).map(([k, n]) => `${k} ${n}회`).join(' / ')}`);
  if (s.finalRepeatSamples.length) L.push(`- ${p} 남은 반복 예: ${s.finalRepeatSamples.join(' / ')}`);
}
L.push('', '### 3) 장별 분량(평생 풀이)');
L.push('| 장 | 제목 | 섹션 평균 | 글자 최소 | 평균 | 최대 | 대체 블록 섹션 |', '|---:|---|---:|---:|---:|---:|---:|');
for (const [no, c] of [...S.lifetime.chapters].sort((a, b) => a[0] - b[0])) L.push(`| ${no} | ${c.title} | ${(c.sections / c.n).toFixed(1)} | ${c.min} | ${Math.round(c.sum / c.n)} | ${c.max} | ${pctTxt(c.fallback, c.sections)} |`);
L.push('', '2027 풀이 장별 평균 글자: ' + [...S.y2027.chapters].sort((a, b) => a[0] - b[0]).map(([no, c]) => `${no}장 ${Math.round(c.sum / c.n)}`).join(' · '));
L.push('궁합 풀이 장별 평균 글자: ' + [...S.gunghap.chapters].sort((a, b) => a[0] - b[0]).map(([no, c]) => `${no}장 ${Math.round(c.sum / c.n)}`).join(' · '));
L.push('', `읽는 법: 1장과 15장은 블록이 모두 있어 실제 분량이다. 나머지 장은 대체 블록(짧은 중립 문장)으로 채운 분량이라 블록 작성이 끝나면 장마다 500~2,500자로 늘어난다(목표: 평생 풀이 2만 5천~3만 5천 자).`);
L.push('', '### 4) 블록 파일 정적 검사');
L.push(`- 키 중복 ${lint.duplicates.length}건 · 금지어 ${lint.forbidden.length}건 · 허용 목록 밖 빈칸 ${lint.badVars.length}건 · main 블록 4단 아님 ${lint.badParts.length}건 · 분량 기준 밖 ${lint.badLen.length}건 · 말투 규칙 위반 ${lint.voice.length}건 · 한 풀이에 함께 나올 수 있는 블록 사이의 같은 문장 ${lint.crossRepeat.length}건 (함께 나오지 않는 같은 패턴 안의 같은 문장 ${lint.samePattern}건은 허용)`);
  L.push(`- 분량은 빈칸 표기({{name}} 등)를 포함한 원문 기준이다. 이름이 짧으면 화면에 나오는 글자 수는 20~60자 줄어든다.`);
for (const [name, list] of [['금지어', lint.forbidden], ['빈칸', lint.badVars], ['4단', lint.badParts], ['분량', lint.badLen], ['말투', lint.voice], ['블록 간 같은 문장', lint.crossRepeat]]) if (list.length) L.push(`  - ${name}: ${list.slice(0, 8).join(' / ')}${list.length > 8 ? ` 외 ${list.length - 8}건` : ''}`);
L.push('', '### 5) 계산 규칙의 분포(판정 기준 점검용)');
const d = (o, order) => (order || Object.keys(o).sort((a, b) => o[b] - o[a])).map(k => `${k} ${pctTxt(o[k] || 0, N)}`).join(' · ');
L.push(`- 강약(기준 ${LIMITS.strong} 이상 신강, ${LIMITS.weak} 미만 신약): ${d(dist.strength, ['신강', '중화', '신약'])} · 평균 점수 ${(dist.scoreSum / N).toFixed(1)}`);
L.push(`- 십신군 수준(기준 ${LIMITS.over}% 이상 과다, ${LIMITS.under}% 미만 부족, 5군 × ${N}건): ${['과다', '적정', '부족'].map(k => `${k} ${pctTxt(dist.groupLevel[k], N * 5)}`).join(' · ')}`);
L.push(`- 오행 수준(일간 포함): ${['과다', '적정', '부족'].map(k => `${k} ${pctTxt(dist.elementLevel[k], N * 5)}`).join(' · ')}`);
L.push(`- 억부·조후 용신: 같음 ${pctTxt(dist.agree.same || 0, N)} · 일부 겹침 ${pctTxt(dist.agree.partial || 0, N)} · 다름(둘 다 안내) ${pctTxt(dist.agree.differ || 0, N)}`);
L.push(`- 격국: ${d(dist.gyeok)}`);
L.push(`- 주도 십신: ${d(dist.dominant)}`);
const fail = S.lifetime.unknown.size + S.y2027.unknown.size + S.gunghap.unknown.size + S.lifetime.rawBraces + S.y2027.rawBraces + S.gunghap.rawBraces + S.lifetime.unfilledReports + S.y2027.unfilledReports + S.gunghap.unfilledReports
  + S.lifetime.finalRepeats + S.y2027.finalRepeats + S.gunghap.finalRepeats + S.lifetime.noBlock + S.y2027.noBlock + S.gunghap.noBlock + lint.forbidden.length + lint.badVars.length + lint.duplicates.length + lint.crossRepeat.length + lint.badParts.length + lint.badLen.length + lint.voice.length
  + [...S.lifetime.dedupWritten.values(), ...S.y2027.dedupWritten.values(), ...S.gunghap.dedupWritten.values()].reduce((a, b) => a + b, 0)
  + [...S.lifetime.forbidden.values(), ...S.y2027.forbidden.values(), ...S.gunghap.forbidden.values()].reduce((a, b) => a + b, 0);
L.push('', `판정: ${fail === 0 ? '통과' : '확인 필요 ' + fail + '건'} (규칙 오류·미치환·금지어·남은 반복·블록 없음 기준. 누락 키는 블록을 아직 쓰지 않은 것이라 판정에서 뺌)`);

const out = L.join('\n');
console.log(out);
if (WRITE) {
  const file = path.join(ROOT, 'docs', 'revamp', 'REPORT.md'), A = '<!-- TEST:START -->', B = '<!-- TEST:END -->';
  if (!fs.existsSync(file)) console.log('\n(REPORT.md 가 없어 기록하지 않음)');
  else {
    let t = fs.readFileSync(file, 'utf8');
    const body = `${A}\n${out}\n${B}`;
    t = t.includes(A) && t.includes(B) ? t.slice(0, t.indexOf(A)) + body + t.slice(t.indexOf(B) + B.length) : t.replace(/\s*$/, '\n\n') + body + '\n';
    fs.writeFileSync(file, t);
    console.log('\nREPORT.md 에 기록함');
  }
}
process.exitCode = fail ? 1 : 0;
