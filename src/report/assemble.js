// 사주 풀이 조립기: 특징(features) → 장별 블록 키 결정 → content/blocks 에서 찾아 빈칸 채움 → {chapters, meta}
// 운영 중 AI 호출 없음. 블록이 없으면 fallback 블록(fb.*)을 쓰고 meta.missing 에 남긴다.
// 장 구성과 키 규칙은 docs/revamp/REPORT.md 와 아래 SPEC 이 같은 내용이다(SPEC 이 기준).
import { GAN_KO, ZHI_KO, EL, GROUPS, SIPSIN_LIST, POS_KO, koGan, koZhi, koGZ } from './features.js';
import { pairFeatures } from './pair.js';
import { DEEP, FEAT, QUARTERS, QUARTER_TAIL, deepSpecs, sectionVals, quarterTone } from './deep.js';

export const PRODUCTS = {
  lifetime: { id: 'lifetime', name: '평생 사주 풀이', price: 39800, chapters: 15 },
  y2027: { id: 'y2027', name: '2027 정미년 신년 풀이', price: 29800, chapters: 10 },
  gunghap: { id: 'gunghap', name: '궁합 풀이', price: 39800, chapters: 12 },
  allinone: { id: 'allinone', name: '올인원 패키지', price: 69800, includes: ['lifetime', 'y2027', 'gunghap'], listSum: 109400 },
  addon: { id: 'addon', name: '가족·연인 추가 1인', price: 19800 },
};

/* ---------- 키 목록(SPEC): 필요한 블록 전체 ---------- */
const STEMS = [...GAN_KO], BRANCHES = [...ZHI_KO];
export const ILJU60 = Array.from({ length: 60 }, (_, i) => STEMS[i % 10] + BRANCHES[i % 12]);
const MONTH_BR = [...'인묘진사오미신유술해자축'];
const LV = ['과다', '적정', '부족'], ST = ['신강', '중화', '신약'], PS = ['year', 'month', 'day', 'hour'];
const GYEOK = ['정관', '편관', '정재', '편재', '식신', '상관', '정인', '편인', '건록', '양인'];
const x = (prefix, ...lists) => lists.reduce((acc, l) => acc.flatMap(a => l.map(v => `${a}.${v}`)), [prefix]);
const pairs = list => list.flatMap((a, i) => list.slice(i).map(b => `${a}.${b}`));
const QUIP_CH = [3, 5, 7, 9, 10, 11, 14];
// cls: main 500~900자 / month 350~600자 / sub 250~450자 / quip 60~140자 / note·conn 자유
export const SPEC = [
  { product: 'lifetime', ch: 1, title: '나의 기질과 일주', pattern: 'ch1.ilju.<일주60>', cls: 'main', voice: '일간', keys: x('ch1.ilju', ILJU60) },
  { product: 'lifetime', ch: 2, title: '타고난 계절과 기운(조후)', pattern: 'ch2.joohu.<일간10>.<월지12>', cls: 'main', voice: '중립', keys: x('ch2.joohu', STEMS, MONTH_BR) },
  { product: 'lifetime', ch: 2, pattern: 'ch2.has.<천간|지장간|없음>', cls: 'sub', voice: '중립', keys: x('ch2.has', ['천간', '지장간', '없음']) },
  { product: 'lifetime', ch: 3, title: '오행 균형(십신군 분포)', pattern: 'ch3.group.<십신군5>.<과다|적정|부족>', cls: 'main', voice: '중립', keys: x('ch3.group', GROUPS, LV) },
  { product: 'lifetime', ch: 3, pattern: 'ch3.balanced', cls: 'sub', voice: '중립', keys: ['ch3.balanced'] },
  { product: 'lifetime', ch: 4, title: '신강신약과 나를 돕는 기운', pattern: 'ch4.strength.<일간10>.<신강|중화|신약>', cls: 'main', voice: '중립', keys: x('ch4.strength', STEMS, ST) },
  { product: 'lifetime', ch: 4, pattern: 'ch4.yongsin.<강약>.<용신 십신군>', cls: 'main', voice: '중립', keys: [...x('ch4.yongsin.신강', ['재성', '관성', '식상']), ...x('ch4.yongsin.신약', ['인성', '비겁']), ...x('ch4.yongsin.중화', GROUPS)] },
  { product: 'lifetime', ch: 4, pattern: 'ch4.agree.<same|partial|differ>', cls: 'sub', voice: '중립', keys: x('ch4.agree', ['same', 'partial', 'differ']) },
  { product: 'lifetime', ch: 5, title: '성격의 강점과 보완점', pattern: 'ch5.dominant.<십신10>', cls: 'main', voice: '중립', keys: x('ch5.dominant', SIPSIN_LIST) },
  { product: 'lifetime', ch: 5, pattern: 'ch5.second.<십신10>', cls: 'sub', voice: '중립', keys: x('ch5.second', SIPSIN_LIST) },
  { product: 'lifetime', ch: 6, title: '연애와 배우자', pattern: 'ch6.ilju.<일주60>', cls: 'main', voice: '중립', keys: x('ch6.ilju', ILJU60) },
  { product: 'lifetime', ch: 6, pattern: 'ch6.star.<M|F>.<과다|적정|부족> + ch6.star.X', cls: 'sub', voice: '중립', keys: [...x('ch6.star', ['M', 'F'], LV), 'ch6.star.X'] },
  { product: 'lifetime', ch: 6, pattern: 'ch6.palace.<chung|hyeong|hap|calm>', cls: 'sub', voice: '중립', keys: x('ch6.palace', ['chung', 'hyeong', 'hap', 'calm']) },
  { product: 'lifetime', ch: 7, title: '재물 그릇', pattern: 'ch7.wealth.<재성 과다|적정|부족>.<강약3>.<식상 유|무>', cls: 'main', voice: '중립', keys: x('ch7.wealth', LV, ST, ['유', '무']) },
  { product: 'lifetime', ch: 8, title: '직업과 적성', pattern: 'ch8.gyeok.<격10>', cls: 'main', voice: '중립', keys: x('ch8.gyeok', GYEOK) },
  { product: 'lifetime', ch: 8, pattern: 'ch8.style.<일간10>', cls: 'sub', voice: '중립', keys: x('ch8.style', STEMS) },
  { product: 'lifetime', ch: 9, title: '가족과 인간관계', pattern: 'ch9.year.<연간 십신10>', cls: 'sub', voice: '중립', keys: x('ch9.year', SIPSIN_LIST) },
  { product: 'lifetime', ch: 9, pattern: 'ch9.month.<월간 십신10>', cls: 'main', voice: '중립', keys: x('ch9.month', SIPSIN_LIST) },
  { product: 'lifetime', ch: 9, pattern: 'ch9.rel.<md-chung|ym-chung|md-hap|ym-hap|calm>', cls: 'sub', voice: '중립', keys: x('ch9.rel', ['md-chung', 'ym-chung', 'md-hap', 'ym-hap', 'calm']) },
  { product: 'lifetime', ch: 10, title: '생활 리듬과 컨디션', pattern: 'ch10.element.<오행5>.<과다|적정|부족>', cls: 'main', voice: '중립', keys: x('ch10.element', EL, LV) },
  { product: 'lifetime', ch: 11, title: '대운 흐름', pattern: 'ch11.dir.<순행|역행> + ch11.nogender', cls: 'sub', voice: '중립', keys: ['ch11.dir.순행', 'ch11.dir.역행', 'ch11.nogender'] },
  { product: 'lifetime', ch: 11, pattern: 'ch11.daeun.<대운 천간 십신10>.<fit|unfit>', cls: 'main', voice: '중립', keys: x('ch11.daeun', SIPSIN_LIST, ['fit', 'unfit']) },
  { product: 'lifetime', ch: 12, title: '2027 정미년', pattern: 'ch12.year.<일주60>', cls: 'main', voice: '중립', keys: x('ch12.year', ILJU60) },
  { product: 'lifetime', ch: 12, pattern: 'ch12.fit.<fit|neutral|unfit>', cls: 'sub', voice: '중립', keys: x('ch12.fit', ['fit', 'neutral', 'unfit']) },
  { product: 'lifetime', ch: 13, title: '2027 월별 흐름과 길일', pattern: 'ch13.month.<일간10>.<월지12>', cls: 'month', voice: '중립', keys: x('ch13.month', STEMS, MONTH_BR) },
  { product: 'lifetime', ch: 14, title: '행운 처방', pattern: 'ch14.yongsin.<오행5>', cls: 'main', voice: '중립', keys: x('ch14.yongsin', EL) },
  { product: 'lifetime', ch: 14, pattern: 'ch14.second.<오행5>', cls: 'sub', voice: '중립', keys: x('ch14.second', EL) },
  { product: 'lifetime', ch: 15, title: '기질의 편지', pattern: 'ch15.letter.<일주60>', cls: 'main', voice: '일간', keys: x('ch15.letter', ILJU60) },
  { product: 'lifetime', ch: 0, title: '기질 한마디', pattern: 'quip.ch<3|5|7|9|10|11|14>.<일간10>.<1~3>', cls: 'quip', voice: '일간', keys: QUIP_CH.flatMap(c => x(`quip.ch${c}`, STEMS, ['1', '2', '3'])) },

  { product: 'y2027', ch: 1, title: '정미년, 나에게 어떤 해인가', pattern: 'y27.open.<일간10>', cls: 'main', voice: '중립', keys: x('y27.open', STEMS) },
  { product: 'y2027', ch: 2, title: '내 일주와 정미년', pattern: '(공유) ch12.year.<일주60> + ch12.fit.*', cls: 'main', voice: '중립', keys: [] },
  { product: 'y2027', ch: 3, title: '원국과 정미년의 합·충', pattern: 'y27.rel.<chung|yukhap>.<연|월|일|시> + samhap·banhap·hyeong·ganhap·ganchung·none', cls: 'sub', voice: '중립', keys: [...x('y27.rel.chung', PS), ...x('y27.rel.yukhap', PS), ...x('y27.rel', ['samhap', 'banhap', 'hyeong', 'ganhap', 'ganchung', 'none'])] },
  { product: 'y2027', ch: 4, title: '대운과 세운이 겹치는 자리', pattern: 'y27.daeun.<fit|unfit>.<fit|neutral|unfit> + y27.daeun.none', cls: 'main', voice: '중립', keys: [...x('y27.daeun', ['fit', 'unfit'], ['fit', 'neutral', 'unfit']), 'y27.daeun.none'] },
  { product: 'y2027', ch: 5, title: '분야별 2027(일·돈·관계·생활 리듬)', pattern: 'y27.area.<work|money|love|rhythm>.<일간10>', cls: 'sub', voice: '중립', keys: x('y27.area', ['work', 'money', 'love', 'rhythm'], STEMS) },
  { product: 'y2027', ch: 6, title: '봄 석 달(인·묘·진월)', pattern: '(공유) ch13.month.<일간10>.<월지12>', cls: 'month', voice: '중립', keys: [] },
  { product: 'y2027', ch: 7, title: '여름 석 달(사·오·미월)', pattern: '(공유) ch13.month', cls: 'month', voice: '중립', keys: [] },
  { product: 'y2027', ch: 8, title: '가을 석 달(신·유·술월)', pattern: '(공유) ch13.month + y27.mrel.<chung|hap|hyeong>', cls: 'sub', voice: '중립', keys: x('y27.mrel', ['chung', 'hap', 'hyeong']) },
  { product: 'y2027', ch: 9, title: '겨울 석 달(해·자·축월)', pattern: '(공유) ch13.month', cls: 'month', voice: '중립', keys: [] },
  { product: 'y2027', ch: 10, title: '길일 달력 쓰는 법과 새해 편지', pattern: 'y27.days.guide + y27.days.<오행5> + y27.letter.<일간10>', cls: 'main', voice: '중립·일간', keys: ['y27.days.guide', ...x('y27.days', EL), ...x('y27.letter', STEMS)] },

  { product: 'gunghap', ch: 1, title: '두 기질의 만남', pattern: 'gh.pair.<일간A>.<일간B> (순서 없는 55쌍)', cls: 'main', voice: '중립', keys: pairs(STEMS).map(k => 'gh.pair.' + k) },
  { product: 'gunghap', ch: 2, title: '일간 오행의 생극', pattern: 'gh.elrel.<same|gen|ctl>', cls: 'main', voice: '중립', keys: x('gh.elrel', ['same', 'gen', 'ctl']) },
  { product: 'gunghap', ch: 3, title: '일지(배우자 자리)끼리', pattern: 'gh.branch.<chung.6|yukhap.6|hyeong.3|samhap.4|same|none>', cls: 'main', voice: '중립', keys: [...x('gh.branch.chung', ['자오', '축미', '인신', '묘유', '진술', '사해']), ...x('gh.branch.yukhap', ['자축', '인해', '묘술', '진유', '사신', '오미']), ...x('gh.branch.hyeong', ['인사신', '축술미', '자묘']), ...x('gh.branch.samhap', ['수', '목', '화', '금']), 'gh.branch.same', 'gh.branch.none'] },
  { product: 'gunghap', ch: 4, title: '두 원국 전체의 합과 충', pattern: 'gh.cross.<hapMore|chungMore|balanced|quiet>', cls: 'sub', voice: '중립', keys: x('gh.cross', ['hapMore', 'chungMore', 'balanced', 'quiet']) },
  { product: 'gunghap', ch: 5, title: '서로에게 나는 어떤 사람인가(십신)', pattern: 'gh.role.<십신10>', cls: 'main', voice: '중립', keys: x('gh.role', SIPSIN_LIST) },
  { product: 'gunghap', ch: 6, title: '오행 보완', pattern: 'gh.fill.<오행5> + gh.fill.none', cls: 'sub', voice: '중립', keys: [...x('gh.fill', EL), 'gh.fill.none'] },
  { product: 'gunghap', ch: 7, title: '용신 궁합', pattern: 'gh.yong.<mutual|one|none>', cls: 'sub', voice: '중립', keys: x('gh.yong', ['mutual', 'one', 'none']) },
  { product: 'gunghap', ch: 8, title: '말이 통하는 방식', pattern: 'gh.talk.<오행A>.<오행B> (순서 없는 15쌍)', cls: 'main', voice: '중립', keys: pairs(EL).map(k => 'gh.talk.' + k) },
  { product: 'gunghap', ch: 9, title: '부딪히는 지점과 푸는 법', pattern: 'gh.conflict.<강약A>.<강약B> (6쌍)', cls: 'main', voice: '중립', keys: pairs(ST).map(k => 'gh.conflict.' + k) },
  { product: 'gunghap', ch: 10, title: '돈과 살림', pattern: 'gh.money.<재성A>.<재성B> (6쌍)', cls: 'main', voice: '중립', keys: pairs(LV).map(k => 'gh.money.' + k) },
  { product: 'gunghap', ch: 11, title: '2027년의 두 사람', pattern: 'gh.y27.<both|one|none>', cls: 'sub', voice: '중립', keys: x('gh.y27', ['both', 'one', 'none']) },
  { product: 'gunghap', ch: 12, title: '함께 쓰는 처방과 두 기질의 한마디', pattern: 'gh.tip.<hap|chung|gen|same|ctl> + gh.word.<일간10>.<a|b>', cls: 'main·quip', voice: '중립·일간', keys: [...x('gh.tip', ['hap', 'chung', 'gen', 'same', 'ctl']), ...x('gh.word', STEMS, ['a', 'b'])] },
];
SPEC.push(
  { product: 'common', ch: 0, title: '공통', pattern: 'note.<nohour|yaja|term>', cls: 'note', voice: '중립', keys: x('note', ['nohour', 'yaja', 'term']) },
  { product: 'common', ch: 0, pattern: 'conn.neutral.<1~24>', cls: 'conn', voice: '중립', keys: x('conn.neutral', Array.from({ length: 24 }, (_, i) => i + 1)) },
  { product: 'common', ch: 0, pattern: 'conn.<일간10>.<1~4>', cls: 'conn', voice: '중립', keys: x('conn', STEMS, [1, 2, 3, 4]) },
);
// 주제별 심화 장(deep): 키는 deep.js 의 정의에서 만든다. 섹션마다 main 500~900자
SPEC.push(...deepSpecs().map(s => ({ product: 'deep', ch: 0, title: s.title, pattern: s.pattern, cls: 'main', voice: '중립', keys: s.keys })));
export const requiredKeys = product => SPEC.filter(s => !product || s.product === product).flatMap(s => s.keys);

/* ---------- 블록 라이브러리 ---------- */
/**
 * @param {object} o { files:[content/blocks/*.json 을 읽은 객체], characters:[content/ilju/characters.json], stems:[content/ilju/stems.json] }
 * 블록 파일 형식: { chapter, title, blocks:[{ key, voice, basis, parts:[근거, 해석, 장면, 처방] 또는 text, len }] }
 *   parts 가 있으면 빈 줄로 이어 text 로 쓴다(4단 구성을 파일 모양으로 강제). sub·quip·note·conn 은 text 한 덩어리.
 */
export function createLibrary({ files = [], characters = [], stems = [] } = {}) {
  const map = new Map(), dup = [];
  for (const f of files) for (const raw of f.blocks || []) {
    const b = { ...raw, text: raw.parts ? raw.parts.join('\n\n') : raw.text, file: f.file };
    if (map.has(b.key)) dup.push(b.key);
    map.set(b.key, b);
  }
  const conn = {};
  for (const [k, b] of map) { const m = k.match(/^conn\.([^.]+)\./); if (m) (conn[m[1]] ||= []).push(b); }
  return {
    get: k => map.get(k), has: k => map.has(k), size: map.size, keys: () => [...map.keys()], duplicates: dup, connectors: conn,
    character: ko => characters.find(c => c.ko === ko) || null, stem: ko => stems.find(s => s.stem === ko) || null,
  };
}

/* ---------- 빈칸 채우기 ---------- */
// 마지막 글자의 종성 번호(0 = 받침 없음, 8 = ㄹ). 숫자·영문은 읽는 소리로 어림한다
const jong = w => { const s = String(w), c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780LMNR]$/i.test(s) ? (/[178L]$/i.test(s) ? 8 : 1) : 0; };
const NIM_JOSA = { 은: '는', 이: '가', 을: '를', 과: '와' };
/** {{key}} 와 {{key|은/는}}(받침에 따라 조사 선택)을 채운다. 없는 키는 지우고 unfilled 에 적는다. */
export function fill(text, vars, unfilled = []) {
  let t = String(text);
  // 이름이 없으면 '당신'으로 부른다(2026-11-25 요즘 말투): "우리 {{name}}", "{{name}}님은" → "당신", "당신은" (당신은 받침이 있어 '님'과 조사가 같다)
  if (!vars.name) t = t.replace(/우리 (?=\{\{name)/g, '').replace(/\{\{name\}\}님(?:(은|이|을|과)(?=[\s,.!?]|$))?/g, (_, j) => '당신' + (j || ''));
  return t.replace(/\{\{\s*([A-Za-z0-9_]+)\s*(?:\|\s*([^}/]*)\/([^}]*))?\}\}/g, (_, k, j1, j2) => {
    const v = k === 'name' && !vars.name ? '당신' : vars[k];
    if (v == null || v === '') { unfilled.push(k); return ''; }
    if (j1 == null) return String(v);
    const jg = jong(v);
    return String(v) + (j1 === '으로' ? (jg === 0 || jg === 8 ? '로' : '으로') : jg ? j1 : j2);
  });
}

/* ---------- 문장 반복 검사 ---------- */
export const splitSentences = t => String(t).split(/(?<=[.!?…]["'”’)]?)\s+|\n+/).map(s => s.trim()).filter(Boolean);
export const normSentence = s => s.replace(/[\s"'“”‘’.,!?…·()〈〉:;~-]/g, '');
const REPEAT_MIN = 12;   // 이보다 짧은 문장(끝., 허허. 같은 말버릇)은 반복으로 보지 않는다

function seedRandom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

class Composer {
  constructor(lib, vars, seed) {
    this.lib = lib; this.vars = vars; this.rand = seedRandom(seed); this.seen = new Map(); this.usedConn = new Set(); this.usedKeys = new Set();
    this.meta = { requested: [], missing: [], fallbackUsed: [], unfilled: [], repeats: [], noBlock: [] };
  }
  // 문장 반복 금지: 앞에 나온 문장과 같은 문장은 빼고 기록한다
  dedupe(text, key) {
    const paras = String(text).split(/\n{2,}/).map(par => splitSentences(par).filter(s => {
      const n = normSentence(s);
      if (n.length < REPEAT_MIN) return true;
      if (this.seen.has(n)) { this.meta.repeats.push({ key, first: this.seen.get(n), sentence: s }); return false; }
      this.seen.set(n, key); return true;
    }).join(' ')).filter(Boolean);
    return paras.join('\n\n');
  }
  connector(voice) {
    const pool = (this.lib.connectors[voice] || this.lib.connectors.neutral || []).filter(b => !this.usedConn.has(b.key));
    if (!pool.length) return '';
    const b = pool[Math.floor(this.rand() * pool.length)];
    this.usedConn.add(b.key);
    return fill(b.text, this.vars, this.meta.unfilled);
  }
  /** 섹션 하나. o: { key, fb, basis, vars, connect, tail, once } */
  section(o) {
    this.meta.requested.push(o.key);
    let block = this.lib.get(o.key), fallback = false;
    if (!block) {
      this.meta.missing.push(o.key);
      if (o.once && this.usedKeys.has(o.fb)) return null;   // 같은 fallback 을 한 풀이에 두 번 쓰지 않는 섹션
      block = this.lib.get(o.fb) || this.lib.get('fb.generic'); fallback = true;
      if (!block) { this.meta.noBlock.push(o.key); return null; }
      this.meta.fallbackUsed.push(block.key);
    }
    this.usedKeys.add(block.key);
    const vars = { ...this.vars, ...(o.vars || {}) };
    let text = fill(block.text, vars, this.meta.unfilled);
    if (o.tail) text += '\n\n' + o.tail;
    text = this.dedupe(text, o.key);
    if (!text) return null;
    if (o.connect) { const c = this.connector(block.voice && block.voice !== '중립' ? block.voice : 'neutral'); if (c) text = this.dedupe(c, 'conn') + ' ' + text; }
    return { basis: fill(o.basis || '', vars, this.meta.unfilled), text, key: o.key, block: block.key, fallback, voice: block.voice || '중립' };
  }
}

/* ---------- 공통 값 ---------- */
const pct = v => `${v}%`;
const md = date => `${+date.slice(5, 7)}월 ${+date.slice(8)}일`;
const PRESENT = { 천간: '천간에 드러나 있음', 지장간: '지지 속(지장간)에 있음', 없음: '원국에 보이지 않음' };
const FITWORD = { 용신: '용신', 희신: '희신(용신을 돕는 기운)', 중립: '중립', 기신: '기신(용신과 맞서는 기운)' };

function baseVars(f, lib, partnerName) {
  const ch = lib.character(f.keys.ilju), st = lib.stem(f.keys.dayStem), y = f.yongsin;
  return {
    name: f.name, partner: partnerName || '', ilju: f.keys.ilju, iljuHanja: f.pillars.day.ganzhi,
    dayStem: f.dayStem.ko, dayStemHanja: f.dayStem.hanja, dayElement: f.dayStem.element, dayBranch: f.dayBranch.ko, dayBranchHanja: f.dayBranch.hanja,
    monthBranch: f.monthBranch.ko, monthBranchHanja: f.monthBranch.hanja, season: f.monthBranch.season, seasonDetail: f.monthBranch.seasonDetail,
    yearPillar: f.pillars.year.ko, monthPillar: f.pillars.month.ko, hourPillar: f.pillars.hour?.ko || '',
    age: f.age.full, charName: ch?.name || `${f.keys.ilju} 기질`, title: st?.title || '', animal: ch?.animal || '', unseong: f.pillars.day.unseong,
    strength: f.strength.label, score: f.strength.score, yongsin: y.eokbu.element, yongGroup: y.eokbu.group, heesin: y.eokbu.heeElement, heeGroup: y.eokbu.heeGroup,
    joohu: y.joohu?.primary || '', joohuKo: y.joohu ? koGan(y.joohu.primary) : '', joohuElement: y.joohu?.primaryElement || '', joohuGist: y.joohu?.gist || '',
    gyeok: f.gyeok.name, dominant: f.dominant.sipsin, second: f.second.sipsin,
    seunSipsin: f.seun?.stemSipsin || '', seunBranchSipsin: f.seun?.branchSipsin || '',
    daeunYear: '', daeunAge: '', daeunGanji: '',
  };
}
const groupLine = f => GROUPS.map(g => `${g} ${pct(f.groups[g].pct)}`).join(' · ');
const elLine = f => EL.map(e => `${e} ${pct(f.elements[e].pct)}`).join(' · ');
const relText = rels => rels.length ? rels.map(r => r.label).join(', ') : '두드러진 합·충·형 없음';
const hiddenText = p => p.hidden.map(h => `${h.stem} ${h.sipsin}`).join('·');

function notesSections(c, f) {
  const out = [];
  if (f.flags.noHour) out.push(c.section({ key: 'note.nohour', fb: 'fb.generic', basis: '태어난 시간 모름 → 시주 제외(연·월·일 6글자, 76점 만점을 100점으로 환산)' }));
  if (f.flags.lateZi) out.push(c.section({ key: 'note.yaja', fb: 'fb.generic', basis: '23시대 출생(야자시): 일주는 당일, 시주는 자시로 계산' }));
  if (f.flags.termUncertain || f.flags.nearTerm) out.push(c.section({ key: 'note.term', fb: 'fb.generic', basis: '절입일 출생: 월주가 달라질 수 있는 경계' }));
  return out;
}
function quip(c, f, ch) {
  const n = 1 + Math.floor(c.rand() * 3);
  return c.section({ key: `quip.ch${ch}.${f.keys.dayStem}.${n}`, fb: `fbquip.${f.keys.dayStem}`, once: true, basis: '{{charName}}의 한마디' });
}
function monthSection(c, f, m) {
  const lucky = m.luckyDays.length ? `${m.label} 사이에 힘이 실리는 날은 ${m.luckyDays.map(d => `${md(d.date)}(${d.ko})`).join(', ')}이에요.` : `${m.label} 사이에는 따로 꼽을 날이 뚜렷하지 않아, 평소 리듬을 지키는 쪽이 좋아요.`;
  const rest = m.restDays.length ? ` 일지와 부딪히는 ${m.restDays.map(d => `${md(d.date)}(${d.ko})`).join(', ')}에는 큰 약속을 겹치지 않는 편이 나아요.` : '';
  return c.section({
    key: `ch13.month.${f.keys.dayStem}.${m.branchKo}`, fb: 'fb.ch13.month',
    basis: `${m.ko}(${m.ganzhi})월 · ${m.term} ${m.label} · 천간 ${m.stemSipsin}(${FITWORD[m.fitLevel]}) · 지지 ${m.branchSipsin} · 일지와 ${m.dayRel === 'chung' ? '충' : m.dayRel === 'hap' ? '합' : m.dayRel === 'hyeong' ? '형' : '무난'}`,
    vars: { mGanji: m.ko, mBranch: m.branchKo, mLabel: m.label, mTerm: m.term, mSipsin: m.stemSipsin, mBranchSipsin: m.branchSipsin, mFit: FITWORD[m.fitLevel] }, tail: lucky + rest,
  });
}
function finish(product, f, c, chapters, extra = {}) {
  chapters.forEach(ch => { ch.sections = ch.sections.filter(Boolean); ch.chars = ch.sections.reduce((s, x) => s + x.text.length, 0); });
  const uniq = a => [...new Set(a)];
  return {
    product: product.id, chapters,
    meta: {
      productName: product.name, price: product.price, name: f.name, ilju: f.keys.ilju, character: c.vars.charName,
      pillars: Object.fromEntries(Object.entries(f.pillars).map(([k, v]) => [k, v ? v.ganzhi : null])), noHour: f.flags.noHour, noGender: f.flags.noGender,
      chars: chapters.reduce((s, ch) => s + ch.chars, 0), sections: chapters.reduce((s, ch) => s + ch.sections.length, 0),
      requested: uniq(c.meta.requested), missing: uniq(c.meta.missing), fallbackUsed: uniq(c.meta.fallbackUsed), noBlock: c.meta.noBlock,
      unfilled: uniq(c.meta.unfilled), repeats: c.meta.repeats, ...extra,
    },
  };
}

/* ---------- 평생 사주 풀이 15장 ---------- */
export function assembleLifetime(f, lib) {
  const c = new Composer(lib, baseVars(f, lib), 'life|' + Object.values(f.pillars).map(p => p?.ganzhi || '--').join('') + (f.gender || 'X'));
  const k = f.keys, y = f.yongsin, P = f.pillars, T = n => SPEC.find(s => s.product === 'lifetime' && s.ch === n).title;
  const chapters = [];
  const add = (no, sections) => chapters.push({ no, id: 'ch' + no, title: T(no), sections });

  add(1, [
    c.section({ key: `ch1.ilju.${k.ilju}`, fb: 'fb.ch1', basis: `일주 ${P.day.ganzhi}(${k.ilju}) · 일간 ${f.dayStem.hanja}(${f.dayStem.yang ? '양' : '음'}${f.dayStem.element}) · 일지 ${f.dayBranch.hanja}(지장간 ${hiddenText(P.day)}) · 12운성 ${P.day.unseong}` }),
    ...notesSections(c, f),
  ]);

  const j = y.joohu;
  add(2, [
    c.section({ key: `ch2.joohu.${k.dayStem}.${k.monthBranch}`, fb: 'fb.ch2', basis: `${f.monthBranch.hanja}월(${f.monthBranch.seasonDetail}) 출생 · 일간 ${f.dayStem.hanja} · 조후 용신 ${j.use.join('·')} · ${j.ref}: ${j.gist}` }),
    c.section({ key: `ch2.has.${j.primaryPresent}`, fb: 'fb.ch2.has', connect: true, basis: `조후 1순위 ${j.primary}(${j.primaryElement}): ${PRESENT[j.primaryPresent]}`, vars: { joohuWhere: PRESENT[j.primaryPresent] } }),
  ]);

  const over = GROUPS.filter(g => f.groups[g].level === '과다').sort((a, b) => f.groups[b].pct - f.groups[a].pct);
  const under = GROUPS.filter(g => f.groups[g].level === '부족').sort((a, b) => f.groups[a].pct - f.groups[b].pct);
  const top = [...GROUPS].sort((a, b) => f.groups[b].pct - f.groups[a].pct)[0];
  const picks3 = over.length + under.length ? [...over.slice(0, 2), ...under.slice(0, 2)].slice(0, 3) : [top];
  add(3, [
    ...(over.length + under.length ? [] : [c.section({ key: 'ch3.balanced', fb: 'fb.ch3.balanced', basis: `십신군 분포(일간 제외): ${groupLine(f)} → 과다·부족 없음` })]),
    ...picks3.map((g, i) => c.section({ key: `ch3.group.${g}.${f.groups[g].level}`, fb: 'fb.ch3', connect: i > 0 || !(over.length + under.length), basis: `십신군 분포(일간 제외): ${groupLine(f)} → ${g}(${f.groups[g].element}) ${pct(f.groups[g].pct)} ${f.groups[g].level} · 기준 30% 이상 과다, 10% 미만 부족`, vars: { group: g, groupPct: f.groups[g].pct, groupLevel: f.groups[g].level, groupElement: f.groups[g].element } })),
    quip(c, f, 3),
  ]);

  const s = f.strength;
  add(4, [
    c.section({ key: `ch4.strength.${k.dayStem}.${s.label}`, fb: 'fb.ch4', basis: `${s.basis} · 득령 ${s.deukryeong.ok ? '○' : '×'}(${s.deukryeong.why}) · 득지 ${s.deukji.ok ? '○' : '×'}(${s.deukji.why}) · 득세 ${s.deukse.ok ? '○' : '×'}(${s.deukse.why})` }),
    c.section({ key: `ch4.yongsin.${s.label}.${y.eokbu.group}`, fb: 'fb.ch4.yongsin', connect: true, basis: `억부 용신 ${y.eokbu.group}(${y.eokbu.element}) · 희신 ${y.eokbu.heeGroup}(${y.eokbu.heeElement}) — ${y.eokbu.reason}` }),
    c.section({ key: `ch4.agree.${y.agree}`, fb: 'fb.ch4.agree', connect: true, basis: `조후 용신 ${j.primary}(${j.primaryElement}) / 억부 용신 ${y.eokbu.element} → ${y.agree === 'same' ? '두 관점이 같음' : y.agree === 'partial' ? '두 관점이 일부 겹침' : '두 관점이 다름(둘 다 안내)'}` }),
  ]);

  add(5, [
    c.section({ key: `ch5.dominant.${k.dominant}`, fb: 'fb.ch5', basis: `십신 점수 1위 ${f.dominant.sipsin} ${pct(f.dominant.pct)} · 2위 ${f.second.sipsin} ${pct(f.second.pct)} (천간·지지 본기·지장간 배점 합산)` }),
    c.section({ key: `ch5.second.${k.second}`, fb: 'fb.ch5.second', connect: true, basis: `두 번째로 강한 십신 ${f.second.sipsin} ${pct(f.second.pct)}` }),
    quip(c, f, 5),
  ]);

  const sp = f.spouse, starKey = f.gender ? `ch6.star.${f.gender}.${sp.level}` : 'ch6.star.X';
  const dayRels = f.relations.filter(r => r.a === 'day' || r.b === 'day' || r.members?.includes('day'));
  add(6, [
    c.section({ key: `ch6.ilju.${k.ilju}`, fb: 'fb.ch6', basis: `배우자 자리(일지) ${f.dayBranch.hanja} · 본기 ${P.day.hidden.at(-1).stem}(${sp.branchSipsin}) · 12운성 ${P.day.unseong}` }),
    c.section({ key: starKey, fb: 'fb.ch6.star', connect: true, basis: f.gender ? `배우자 별: ${sp.group}(${f.groups[sp.group].element}) ${pct(sp.pct)} ${sp.level}` : '성별 정보 없음 → 재성·관성을 함께 봄', vars: { spouseGroup: sp.group || '재성·관성', spouseLevel: sp.level || '' } }),
    c.section({ key: `ch6.palace.${sp.palace}`, fb: 'fb.ch6.palace', connect: true, basis: `일지와 원국의 관계: ${relText(dayRels)}` }),
  ]);

  const w = f.wealth;
  add(7, [
    c.section({ key: `ch7.wealth.${w.level}.${s.label}.${w.siksang ? '유' : '무'}`, fb: 'fb.ch7', basis: `재성(${f.groups.재성.element}) ${pct(w.pct)} ${w.level} · 강약 ${s.label}(${s.score}) · 식상 ${pct(w.siksangPct)}(${w.siksang ? '있음' : '옅음'})` }),
    quip(c, f, 7),
  ]);

  add(8, [
    c.section({ key: `ch8.gyeok.${k.gyeok}`, fb: 'fb.ch8', basis: `격국(간이): ${f.gyeok.name} — ${f.gyeok.by} · 월지 ${f.monthBranch.hanja}(지장간 ${hiddenText(P.month)})` }),
    c.section({ key: `ch8.style.${k.dayStem}`, fb: 'fb.ch8.style', connect: true, basis: `일간 ${f.dayStem.hanja}(${f.dayStem.element}) · {{title}}` }),
  ]);

  add(9, [
    c.section({ key: `ch9.month.${f.family.month}`, fb: 'fb.ch9', basis: `월간 ${P.month.ganzhi[0]} = ${f.family.month} (부모·형제·일터의 자리)`, vars: { famSipsin: f.family.month, famPos: '월간' } }),
    c.section({ key: `ch9.year.${f.family.year}`, fb: 'fb.ch9', connect: true, basis: `연간 ${P.year.ganzhi[0]} = ${f.family.year} (집안의 분위기·어린 시절의 자리)`, vars: { famSipsin: f.family.year, famPos: '연간' } }),
    c.section({ key: `ch9.rel.${f.family.rel}`, fb: 'fb.ch9.rel', connect: true, basis: `연지·월지·일지 사이: ${relText(f.relations.filter(r => !/천간/.test(r.type) && !r.members && [r.a, r.b].every(q => q !== 'hour')))}` }),
    quip(c, f, 9),
  ]);

  const eo = EL.filter(e => f.elements[e].level === '과다').sort((a, b) => f.elements[b].pct - f.elements[a].pct)[0];
  const eu = EL.filter(e => f.elements[e].level === '부족').sort((a, b) => f.elements[a].pct - f.elements[b].pct)[0];
  const picks10 = eo || eu ? [eo, eu].filter(Boolean) : [f.dayStem.element];
  add(10, [
    ...picks10.map((e, i) => c.section({ key: `ch10.element.${e}.${f.elements[e].level}`, fb: 'fb.ch10', connect: i > 0, basis: `오행 분포(일간 포함): ${elLine(f)} → ${e} ${pct(f.elements[e].pct)} ${f.elements[e].level}`, vars: { element: e, elementPct: f.elements[e].pct, elementLevel: f.elements[e].level } })),
    quip(c, f, 10),
  ]);

  const d = f.daeun, timeline = d ? d.list.map(v => ({ age: v.age, fullAge: v.fullAge, startYear: v.startYear, endYear: v.endYear, ganzhi: v.ganzhi, ko: v.ko, sipsin: v.stemSipsin, fit: v.fit, fitLevel: v.fitLevel, current: v.current })) : [];
  if (d) {
    const from = Math.max(0, d.currentIndex), show = d.list.slice(from, from + 3);
    add(11, [
      c.section({ key: `ch11.dir.${d.direction}`, fb: 'fb.ch11.dir', basis: `대운 ${d.direction} · ${d.startAge}세 시작(절입까지의 날수 ÷ 3) · 연간 ${P.year.ganzhi[0]}(${'甲丙戊庚壬'.includes(P.year.ganzhi[0]) ? '양' : '음'}) · ${f.gender === 'M' ? '남성' : '여성'}`, vars: { daeunDir: d.direction, daeunStart: d.startAge } }),
      ...show.map(v => c.section({ key: `ch11.daeun.${v.stemSipsin}.${v.fit ? 'fit' : 'unfit'}`, fb: 'fb.ch11', connect: true, basis: `${v.age}세~(${v.startYear}~${v.endYear}) ${v.ko}(${v.ganzhi}) 대운${v.current ? ' · 지금' : ''} · 천간 ${v.stemSipsin}(${v.stemElement}) = 억부 용신 기준 ${FITWORD[v.fitLevel]} · 지지 ${v.branchSipsin}`, vars: { daeunYear: v.startYear, daeunEndYear: v.endYear, daeunAge: v.age, daeunGanji: v.ko, daeunSipsin: v.stemSipsin, daeunFit: FITWORD[v.fitLevel] } })),
      quip(c, f, 11),
    ]);
  } else add(11, [c.section({ key: 'ch11.nogender', fb: 'fb.ch11.nogender', basis: '성별 정보 없음 → 대운 방향(순행·역행)을 정할 수 없어 대운을 계산하지 않음' })]);

  const se = f.seun;
  add(12, [
    c.section({ key: `ch12.year.${k.ilju}`, fb: 'fb.ch12', basis: `2027 丁未(정미)년 · 천간 丁 = ${se.stemSipsin} · 지지 未(본기 己) = ${se.branchSipsin} · 원국과의 관계: ${relText(se.relations)}` }),
    c.section({ key: `ch12.fit.${se.fit}`, fb: 'fb.ch12.fit', connect: true, basis: `세운 천간 丁(화) = 억부 용신(${y.eokbu.element}) 기준 ${FITWORD[se.fitLevel]}${se.fitJoohu ? ' · 조후 용신과 같은 오행' : ''}`, vars: { seunFit: FITWORD[se.fitLevel] } }),
  ]);

  add(13, f.months.map(m => monthSection(c, f, m)));

  add(14, [
    c.section({ key: `ch14.yongsin.${y.eokbu.element}`, fb: 'fb.ch14', basis: `억부 용신 ${y.eokbu.group}(${y.eokbu.element}) · 희신 ${y.eokbu.heeElement}` }),
    ...(y.agree !== 'same' ? [c.section({ key: `ch14.second.${j.primaryElement}`, fb: 'fb.ch14.second', connect: true, basis: `조후 용신 ${j.primary}(${j.primaryElement}) — 계절 기준의 두 번째 관점` })] : []),
    quip(c, f, 14),
  ]);

  add(15, [c.section({ key: `ch15.letter.${k.ilju}`, fb: 'fb.ch15', basis: `일주 ${P.day.ganzhi}(${k.ilju}) · {{charName}}` })]);

  return finish(PRODUCTS.lifetime, f, c, chapters, { daeunTimeline: timeline, yongsin: { eokbu: y.eokbu.element, joohu: j.primaryElement, agree: y.agree } });
}

/* ---------- 2027 정미년 신년 풀이 ---------- */
export function assemble2027(f, lib) {
  const c = new Composer(lib, baseVars(f, lib), 'y27|' + Object.values(f.pillars).map(p => p?.ganzhi || '--').join('') + (f.gender || 'X'));
  const k = f.keys, y = f.yongsin, se = f.seun, T = n => SPEC.find(s => s.product === 'y2027' && s.ch === n).title;
  const chapters = [], add = (no, sections) => chapters.push({ no, id: 'y27-' + no, title: T(no), sections });

  add(1, [c.section({ key: `y27.open.${k.dayStem}`, fb: 'fb.y27.open', basis: `2027 丁未년 · 일간 ${f.dayStem.hanja} 기준 丁 = ${se.stemSipsin}, 未(본기 己) = ${se.branchSipsin}` })]);
  add(2, [
    c.section({ key: `ch12.year.${k.ilju}`, fb: 'fb.ch12', basis: `일주 ${f.pillars.day.ganzhi}와 丁未 · 원국과의 관계: ${relText(se.relations)}` }),
    c.section({ key: `ch12.fit.${se.fit}`, fb: 'fb.ch12.fit', connect: true, basis: `세운 천간 丁(화) = 억부 용신(${y.eokbu.element}) 기준 ${FITWORD[se.fitLevel]}`, vars: { seunFit: FITWORD[se.fitLevel] } }),
  ]);

  const relKeys = [];
  for (const r of se.relations) {
    if (r.type === '충') relKeys.push([`y27.rel.chung.${r.b}`, r]); else if (r.type === '육합') relKeys.push([`y27.rel.yukhap.${r.b}`, r]);
    else if (r.type === '삼합') relKeys.push(['y27.rel.samhap', r]); else if (r.type === '반합') relKeys.push(['y27.rel.banhap', r]);
    else if (r.type === '형') relKeys.push(['y27.rel.hyeong', r]); else if (r.type === '천간합') relKeys.push(['y27.rel.ganhap', r]); else if (r.type === '천간충') relKeys.push(['y27.rel.ganchung', r]);
  }
  const order = ['chung', 'samhap', 'yukhap', 'ganhap', 'hyeong', 'banhap', 'ganchung'];
  const uniqRel = [...new Map(relKeys.map(v => [v[0], v])).values()].sort((a, b) => order.findIndex(o => a[0].includes(o)) - order.findIndex(o => b[0].includes(o))).slice(0, 3);
  add(3, uniqRel.length ? uniqRel.map(([key, r], i) => c.section({ key, fb: 'fb.y27.rel', connect: i > 0, basis: r.label, vars: { relLabel: r.label, relType: r.type } }))
    : [c.section({ key: 'y27.rel.none', fb: 'fb.y27.rel', basis: '丁未와 원국 사이에 두드러진 합·충·형 없음', vars: { relLabel: '두드러진 합·충·형 없음', relType: '무난' } })]);

  const cur = f.daeun?.list[f.daeun.currentIndex];
  add(4, [cur ? c.section({ key: `y27.daeun.${cur.fit ? 'fit' : 'unfit'}.${se.fit}`, fb: 'fb.y27.daeun', basis: `지금 대운 ${cur.ko}(${cur.ganzhi}) ${cur.startYear}~${cur.endYear} · 천간 ${cur.stemSipsin} ${FITWORD[cur.fitLevel]} / 세운 丁 ${FITWORD[se.fitLevel]}`, vars: { daeunYear: cur.startYear, daeunAge: cur.age, daeunGanji: cur.ko, daeunSipsin: cur.stemSipsin } })
    : c.section({ key: 'y27.daeun.none', fb: 'fb.y27.daeun', basis: f.daeun ? '아직 첫 대운이 시작되기 전' : '성별 정보 없음 → 대운을 계산하지 않음' })]);
  add(5, ['work', 'money', 'love', 'rhythm'].map((a, i) => c.section({ key: `y27.area.${a}.${k.dayStem}`, fb: 'fb.y27.area', basis: `${{ work: '일', money: '돈', love: '관계', rhythm: '생활 리듬' }[a]} · 丁(${se.stemSipsin})·未(${se.branchSipsin})의 해`, vars: { area: { work: '일', money: '돈', love: '관계', rhythm: '생활 리듬' }[a] } })));

  const usedRel = new Set();
  const season = ms => ms.flatMap(m => {
    const out = [monthSection(c, f, m)];
    if (m.dayRel && !usedRel.has(m.dayRel)) { usedRel.add(m.dayRel); out.push(c.section({ key: `y27.mrel.${m.dayRel}`, fb: 'fb.y27.mrel', basis: `${m.ko}월 지지 ${m.ganzhi[1]} ↔ 일지 ${f.dayBranch.hanja}`, vars: { mGanji: m.ko, mLabel: m.label } })); }
    return out;
  });
  [6, 7, 8, 9].forEach((no, i) => add(no, season(f.months.slice(i * 3, i * 3 + 3))));
  const best = [...f.months].sort((a, b) => b.score - a.score).slice(0, 3).map(m => `${m.ko}월(${m.label})`).join(', ');
  add(10, [
    c.section({ key: 'y27.days.guide', fb: 'fb.y27.days', basis: `길일 기준: 일진 천간이 용신(${y.eokbu.element})·희신(${y.eokbu.heeElement})이거나 일지 ${f.dayBranch.hanja}와 합하는 날, 일지와 충하는 날은 제외`, vars: { bestMonths: best } }),
    c.section({ key: `y27.days.${y.eokbu.element}`, fb: 'fb.y27.days', connect: true, basis: `용신 ${y.eokbu.element} · 흐름이 좋은 달: ${best}`, vars: { bestMonths: best } }),
    c.section({ key: `y27.letter.${k.dayStem}`, fb: 'fb.ch15', basis: '{{charName}}의 새해 편지' }),
  ]);
  const calendar = f.months.map(m => ({ no: m.no, ganzhi: m.ganzhi, ko: m.ko, label: m.label, tone: m.tone, lucky: m.luckyDays.map(d => d.date), rest: m.restDays.map(d => d.date) }));
  return finish(PRODUCTS.y2027, f, c, chapters, { calendar });
}

/* ---------- 궁합 풀이 ---------- */
export function assembleGunghap(fa, fb, lib) {
  const pf = pairFeatures(fa, fb), A = fa.name || '첫째 분', B = fb.name || '둘째 분';
  const va = baseVars(fa, lib, B), vb = baseVars(fb, lib, A);
  const vars = { ...va, name: A, partner: B, charA: va.charName, charB: vb.charName, iljuA: fa.keys.ilju, iljuB: fb.keys.ilju, stemA: fa.keys.dayStem, stemB: fb.keys.dayStem, elA: fa.dayStem.element, elB: fb.dayStem.element, titleA: va.title, titleB: vb.title };
  const c = new Composer(lib, vars, 'gh|' + fa.pillars.day.ganzhi + fb.pillars.day.ganzhi + fa.pillars.month.ganzhi + fb.pillars.month.ganzhi);
  const T = n => SPEC.find(s => s.product === 'gunghap' && s.ch === n).title, chapters = [], add = (no, sections) => chapters.push({ no, id: 'gh-' + no, title: T(no), sections });
  const who = g => g === 'A' ? A : B, other = g => g === 'A' ? B : A;

  add(1, [c.section({ key: `gh.pair.${pf.pairKey}`, fb: 'fb.gh.pair', basis: `${A} 일주 ${fa.pillars.day.ganzhi}(${va.charName}) · ${B} 일주 ${fb.pillars.day.ganzhi}(${vb.charName})` })]);
  add(2, [c.section({ key: `gh.elrel.${pf.elrel.type}`, fb: 'fb.gh.generic', basis: `일간 오행 ${fa.dayStem.element}(${fa.dayStem.hanja}) · ${fb.dayStem.element}(${fb.dayStem.hanja}): ${pf.elrel.type === 'same' ? '같은 오행(비화)' : pf.elrel.type === 'gen' ? `${who(pf.elrel.giver)} 쪽이 ${other(pf.elrel.giver)} 쪽을 생함` : `${who(pf.elrel.giver)} 쪽이 ${other(pf.elrel.giver)} 쪽을 극함`}`, vars: { giver: pf.elrel.giver ? who(pf.elrel.giver) : A, receiver: pf.elrel.giver ? other(pf.elrel.giver) : B, topic: '일간 오행의 생극' } })]);
  add(3, [c.section({ key: `gh.branch.${pf.branch}`, fb: 'fb.gh.generic', basis: `일지 ${fa.dayBranch.hanja}·${fb.dayBranch.hanja} (${pf.branchChars})`, vars: { topic: '일지끼리의 관계' } })]);
  add(4, [c.section({ key: `gh.cross.${pf.cross}`, fb: 'fb.gh.generic', basis: `두 원국의 글자 사이: 합 ${pf.crossCount.hap}곳 · 충·형 ${pf.crossCount.chung}곳`, vars: { topic: '두 원국 전체의 합과 충', hapCount: pf.crossCount.hap, chungCount: pf.crossCount.chung } })]);
  add(5, [
    c.section({ key: `gh.role.${pf.roleAtoB}`, fb: 'fb.gh.role', basis: `${B}의 일간 ${fb.dayStem.hanja}에게 ${A}의 일간 ${fa.dayStem.hanja} = ${pf.roleAtoB}`, vars: { giver: A, receiver: B, role: pf.roleAtoB } }),
    ...(pf.roleBtoA !== pf.roleAtoB ? [c.section({ key: `gh.role.${pf.roleBtoA}`, fb: 'fb.gh.role', connect: true, basis: `${A}의 일간 ${fa.dayStem.hanja}에게 ${B}의 일간 ${fb.dayStem.hanja} = ${pf.roleBtoA}`, vars: { giver: B, receiver: A, role: pf.roleBtoA } })] : []),
  ]);
  const fillSecs = [...pf.fillAfromB.slice(0, 1).map(e => [e, B, A]), ...pf.fillBfromA.slice(0, 1).map(e => [e, A, B])];
  add(6, fillSecs.length ? fillSecs.map(([e, g, r], i) => c.section({ key: `gh.fill.${e}`, fb: 'fb.gh.generic', connect: i > 0, basis: `${r}에게 옅은 ${e} 기운을 ${g} 쪽이 넉넉히 가짐`, vars: { giver: g, receiver: r, element: e, topic: '오행 보완' } }))
    : [c.section({ key: 'gh.fill.none', fb: 'fb.gh.generic', basis: '한쪽에 옅은 오행을 다른 쪽이 뚜렷이 채워 주는 조합은 아님', vars: { topic: '오행 보완' } })]);
  add(7, [c.section({ key: `gh.yong.${pf.yong}`, fb: 'fb.gh.generic', basis: `${A}의 용신 ${fa.yongsin.eokbu.element} ↔ ${B}의 일간 ${fb.dayStem.element} / ${B}의 용신 ${fb.yongsin.eokbu.element} ↔ ${A}의 일간 ${fa.dayStem.element}`, vars: { giver: pf.yongA ? B : A, receiver: pf.yongA ? A : B, topic: '용신 궁합' } })]);
  add(8, [c.section({ key: `gh.talk.${pf.talk}`, fb: 'fb.gh.generic', basis: `일간 오행 ${fa.dayStem.element} · ${fb.dayStem.element}`, vars: { topic: '말이 통하는 방식' } })]);
  add(9, [c.section({ key: `gh.conflict.${pf.conflict}`, fb: 'fb.gh.generic', basis: `${A} ${fa.strength.label}(${fa.strength.score}) · ${B} ${fb.strength.label}(${fb.strength.score})`, vars: { topic: '부딪히는 지점' } })]);
  add(10, [c.section({ key: `gh.money.${pf.money}`, fb: 'fb.gh.generic', basis: `재성: ${A} ${pct(fa.wealth.pct)} ${fa.wealth.level} · ${B} ${pct(fb.wealth.pct)} ${fb.wealth.level}`, vars: { topic: '돈과 살림' } })]);
  add(11, [c.section({ key: `gh.y27.${pf.y27}`, fb: 'fb.gh.generic', basis: `2027 丁未: ${A} ${FITWORD[fa.seun.fitLevel]} · ${B} ${FITWORD[fb.seun.fitLevel]}`, vars: { topic: '2027년의 두 사람' } })]);
  const same = fa.keys.dayStem === fb.keys.dayStem;
  add(12, [
    c.section({ key: `gh.tip.${pf.tip}`, fb: 'fb.gh.generic', basis: pf.ganHap ? '일간끼리 천간합' : pf.branch.startsWith('chung') ? '일지끼리 충' : '일간 오행 관계 기준', vars: { topic: '함께 쓰는 처방' } }),
    c.section({ key: `gh.word.${fa.keys.dayStem}.a`, fb: `fbquip.${fa.keys.dayStem}`, once: true, basis: `${va.charName}의 한마디` }),
    c.section({ key: `gh.word.${fb.keys.dayStem}.${same ? 'b' : 'a'}`, fb: `fbquip.${fb.keys.dayStem}`, once: true, basis: `${vb.charName}의 한마디`, vars: { name: B, partner: A, charName: vb.charName } }),
  ]);
  return finish(PRODUCTS.gunghap, fa, c, chapters, { partner: { name: fb.name, ilju: fb.keys.ilju, character: vb.charName }, pair: { key: pf.pairKey, branch: pf.branch, cross: pf.cross } });
}

export { koGZ, koZhi };

/* ---------- 주제별 심화 장 ---------- */
// 상품에 따라 필요한 장만 report-lib.js 가 골라 쓴다(장 id 는 'dp.' + deep.js 의 장 id). 궁합 장(gh1~4)은 상대 특징(partner)이 있어야 만든다.
export function assembleDeep(f, lib, partner = null) {
  const c = new Composer(lib, baseVars(f, lib, partner?.name), 'deep|' + Object.values(f.pillars).map(p => p?.ganzhi || '--').join('') + (f.gender || 'X'));
  const chapters = [], pf = partner ? pairFeatures(f, partner) : null;
  const mname = m => `${m.ko}월(${m.label})`;
  for (const [topic, d] of Object.entries(DEEP)) {
    if (d.pair && !partner) continue;
    for (const ch of d.chapters) {
      let sections;
      if (ch.quarter) {
        sections = QUARTERS.map(q => {
          const tone = quarterTone(f, q.no, d.pair ? partner : null), idx = [0, 1, 2].map(i => (q.no - 1) * 3 + i);
          const score = i => f.months[i].score + (d.pair ? partner.months[i].score : 0), cut = d.pair ? 3 : 2;
          const good = idx.filter(i => (d.pair ? score(i) >= cut : f.months[i].tone === 'good')).map(i => mname(f.months[i]));
          const care = idx.filter(i => (d.pair ? score(i) <= -cut : f.months[i].tone === 'care')).map(i => mname(f.months[i]));
          const days = d.pair ? [] : idx.flatMap(i => f.months[i].luckyDays).slice(0, 2);
          const tail = `${q.name}(${q.br}) 가운데 ${good.length ? `흐름이 편한 달은 ${good.join(', ')}${care.length ? '이고' : '이에요'}` : `유독 흐름이 앞서는 달은 따로 없${care.length ? '고' : '어요'}`}${care.length ? `, 속도를 늦추는 편이 나은 달은 ${care.join(', ')}이에요` : ''}.`
            + (days.length ? ` 참고로 ${QUARTER_TAIL[topic]}은 ${days.map(x => `${md(x.date)}(${x.ko})`).join(', ')}이에요. 일진으로 계산한 날짜이고, 꼭 그날이어야 한다는 뜻은 아니에요.` : '');
          const lbl = idx.map(i => f.months[i].tone).join('·');
          return c.section({ key: `dp.${topic}.q${q.no}.${tone}`, fb: 'fb.generic', tail, basis: `${q.name}(${q.br}) 월운 점수 합 → ${{ good: '힘이 실리는 흐름', even: '평탄한 흐름', care: '속도를 조절할 흐름' }[tone]}${d.pair ? ' (두 사람 점수 합)' : ''} · 달별 ${lbl}` });
        });
      } else {
        sections = ch.sections.map(s => {
          const [a, b] = sectionVals(s, f, partner, pf);
          return c.section({ key: `dp.${topic}.${s.id}.${a}.${b}`, fb: 'fb.generic', basis: `${FEAT[s.A].label(f, partner, pf)} · ${FEAT[s.B].label(f, partner, pf)}` });
        });
      }
      chapters.push({ no: chapters.length + 1, id: 'dp.' + ch.id, title: ch.title, sections });
    }
  }
  return finish({ id: 'deep', name: '주제별 심화 장', price: 0 }, f, c, chapters);
}
