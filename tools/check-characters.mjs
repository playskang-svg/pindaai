// 60 일주 캐릭터 데이터 검사: node tools/check-characters.mjs
// content/ilju/stems.json (10), content/ilju/characters.json (60) 의 형식·개수·중복·명리 일관성을 확인한다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLE = "Korean minhwa-inspired soft illustration, warm hanji paper texture, friendly character, no text";
const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const load = (rel) => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); }
  catch (e) { err(`${rel}: JSON 읽기 실패 (${e.message})`); return null; }
};

const STEM = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const STEM_H = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const STEM_ID = ["gap", "eul", "byeong", "jeong", "mu", "gi", "gyeong", "sin", "im", "gye"];
const STEM_EL = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];
const BR = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const BR_H = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BR_ID = ["ja", "chuk", "in", "myo", "jin", "sa", "o", "mi", "sin", "yu", "sul", "hae"];
const ANIMAL = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
const TIME_HEAD = ["자시", "축시", "인시", "묘시", "진시", "사시", "오시", "미시", "신시", "유시", "술시", "해시"];
const COMBINE = { 갑: "기", 기: "갑", 을: "경", 경: "을", 병: "신", 신: "병", 정: "임", 임: "정", 무: "계", 계: "무" };
const YUKHAP = { 자: "축", 축: "자", 인: "해", 해: "인", 묘: "술", 술: "묘", 진: "유", 유: "진", 사: "신", 신: "사", 오: "미", 미: "오" };
const CHUNG = { 자: "오", 오: "자", 축: "미", 미: "축", 인: "신", 신: "인", 묘: "유", 유: "묘", 진: "술", 술: "진", 사: "해", 해: "사" };
const SAMHAP = [["신", "자", "진"], ["해", "묘", "미"], ["인", "오", "술"], ["사", "유", "축"]];
const STAGES = ["장생", "목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절", "태", "양"];
const STAGE_START = { 갑: [11, 1], 병: [2, 1], 무: [2, 1], 경: [5, 1], 임: [8, 1], 을: [6, -1], 정: [9, -1], 기: [9, -1], 신: [0, -1], 계: [3, -1] };
const stageOf = (s, b) => { const [st, d] = STAGE_START[s]; return STAGES[(((BR.indexOf(b) - st) * d) % 12 + 12) % 12]; };
const HEX = /^#[0-9A-Fa-f]{6}$/;
const BANNED = ["무당", "신당", "굿판", "귀신", "저주", "부적", "신내림", "작두 타", "신령", "대박", "망한다", "반드시", "무조건", "100%", "적중"];
const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const len = (s) => [...s].length;
const dup = (label, list) => {
  const seen = new Map();
  list.forEach(([owner, v]) => { const k = String(v).trim(); if (seen.has(k)) err(`${label} 중복: "${k}" (${seen.get(k)}, ${owner})`); else seen.set(k, owner); });
};

// ---------- stems.json ----------
const stems = load("content/ilju/stems.json");
if (Array.isArray(stems)) {
  if (stems.length !== 10) err(`stems.json: 10개여야 하는데 ${stems.length}개`);
  stems.forEach((s, i) => {
    const t = `stems[${i}] ${s.stem ?? "?"}`;
    if (s.stem !== STEM[i]) err(`${t}: 순서/글자 오류 (기대 ${STEM[i]})`);
    if (s.hanja !== STEM_H[i]) err(`${t}: hanja 오류`);
    if (s.element !== STEM_EL[i]) err(`${t}: element 오류`);
    if (s.yinyang !== (i % 2 === 0 ? "양" : "음")) err(`${t}: yinyang 오류`);
    if (!isStr(s.title)) err(`${t}: title 없음`);
    if (!isStr(s.motif)) err(`${t}: motif 없음`);
    const v = s.voice ?? {};
    if (!isStr(v.ending) || !isStr(v.tone)) err(`${t}: voice.ending/tone 없음`);
    if (!Array.isArray(v.do) || v.do.length < 3) err(`${t}: voice.do 3개 이상 필요`);
    if (!Array.isArray(v.dont) || v.dont.length < 3) err(`${t}: voice.dont 3개 이상 필요`);
    if (!Array.isArray(v.samples) || v.samples.length !== 3) err(`${t}: voice.samples 3문장 필요`);
    for (const k of ["main", "sub", "accent"]) if (!HEX.test(s.palette?.[k] ?? "")) err(`${t}: palette.${k} hex 오류`);
    (v.samples ?? []).forEach((x) => BANNED.forEach((w) => { if (x.includes(w)) err(`${t}: 샘플에 금지어 "${w}"`); }));
  });
  dup("천간 호칭(title)", stems.map((s) => [s.stem, s.title]));
  dup("천간 어미(ending)", stems.map((s) => [s.stem, s.voice?.ending]));
  dup("천간 샘플 문장", stems.flatMap((s) => (s.voice?.samples ?? []).map((x) => [s.stem, x])));
  dup("천간 대표색(main)", stems.map((s) => [s.stem, s.palette?.main]));
}

// ---------- characters.json ----------
const chars = load("content/ilju/characters.json");
if (Array.isArray(chars)) {
  if (chars.length !== 60) err(`characters.json: 60개여야 하는데 ${chars.length}개`);
  const ids = new Set(chars.map((c) => c.id));
  const byId = Object.fromEntries(chars.map((c) => [c.id, c]));
  const titleOf = Object.fromEntries((stems ?? []).map((s) => [s.stem, s.title]));
  chars.forEach((c, i) => {
    const si = i % 10, bi = i % 12; const t = `characters[${i}] ${c.ko ?? "?"}`;
    if (c.ko !== STEM[si] + BR[bi]) err(`${t}: 60갑자 순서 오류 (기대 ${STEM[si] + BR[bi]})`);
    if (c.ganji !== STEM_H[si] + BR_H[bi]) err(`${t}: ganji 오류`);
    if (c.stem !== STEM[si] || c.branch !== BR[bi]) err(`${t}: stem/branch 오류`);
    if (c.id !== STEM_ID[si] + BR_ID[bi]) err(`${t}: id 오류 (기대 ${STEM_ID[si] + BR_ID[bi]})`);
    if (!/^[a-z]+$/.test(c.id ?? "")) err(`${t}: id는 영문 소문자만`);
    if (c.animal !== ANIMAL[bi]) err(`${t}: animal 오류 (기대 ${ANIMAL[bi]})`);
    if (!isStr(c.time) || !c.time.startsWith(TIME_HEAD[bi])) err(`${t}: time 오류 (기대 ${TIME_HEAD[bi]}…)`);
    for (const k of ["name", "nickname", "scene", "voiceExtra", "oneLiner", "imagePrompt", "basis"]) if (!isStr(c[k])) err(`${t}: ${k} 없음`);
    if (titleOf[c.stem] && isStr(c.name) && !c.name.endsWith(titleOf[c.stem])) err(`${t}: name이 호칭 "${titleOf[c.stem]}"으로 끝나지 않음`);
    if (isStr(c.oneLiner) && len(c.oneLiner) > 40) err(`${t}: oneLiner ${len(c.oneLiner)}자 (40자 이내)`);
    if (!Array.isArray(c.props) || c.props.length < 2 || !c.props.every(isStr)) err(`${t}: props 2개 이상 필요`);
    if (!Array.isArray(c.strengths) || c.strengths.length !== 3) err(`${t}: strengths 3개 필요`);
    if (!Array.isArray(c.cautions) || c.cautions.length !== 3) err(`${t}: cautions 3개 필요`);
    for (const k of ["main", "sub", "accent"]) if (!HEX.test(c.palette?.[k] ?? "")) err(`${t}: palette.${k} hex 오류`);
    // 케미: 형식 + 명리 규칙
    const ch = c.chemistry ?? {};
    for (const k of ["best", "clash"]) {
      if (!Array.isArray(ch[k]) || ch[k].length !== 2) { err(`${t}: chemistry.${k} 2개 필요`); continue; }
      ch[k].forEach((x) => { if (!ids.has(x)) err(`${t}: chemistry.${k}의 "${x}"가 60개 안에 없음`); if (x === c.id) err(`${t}: chemistry.${k}에 자기 자신`); });
    }
    if (!isStr(ch.why)) err(`${t}: chemistry.why 없음`);
    else {
      // 근거 문장의 합·충 이름이 표준 표기(갑기·자축·자오 순)와 맞는지
      const sp = (a, b) => (STEM.indexOf(a) < STEM.indexOf(b) ? a + b : b + a);
      const bp = (a, b) => (BR.indexOf(a) < BR.indexOf(b) ? a + b : b + a);
      for (const need of [`${sp(c.stem, COMBINE[c.stem])}합(천간합)`, `${bp(c.branch, YUKHAP[c.branch])}합(육합)`, `${bp(c.branch, CHUNG[c.branch])}충`]) if (!ch.why.includes(need)) err(`${t}: chemistry.why에 "${need}" 표기 없음`);
      if (/[가-힣]가 (신자진|해묘미|인오술|사유축) 삼합/.test(ch.why) && /[진술축]가 (신자진|해묘미|인오술|사유축) 삼합/.test(ch.why)) err(`${t}: chemistry.why 조사 오류`);
    }
    if (isStr(c.basis) && !new RegExp(`^${c.ko}\\(${c.ganji}\\)[은는] 일간 ${c.stem}[목화토금수]\\(`).test(c.basis)) err(`${t}: basis 첫 문장 형식 오류`);
    const b0 = byId[ch.best?.[0]], b1 = byId[ch.best?.[1]];
    if (b0 && !(COMBINE[c.stem] === b0.stem && YUKHAP[c.branch] === b0.branch)) err(`${t}: best[0] ${b0.ko}가 천간합+육합이 아님`);
    if (b1 && !SAMHAP.some((g) => g.includes(c.branch) && g.includes(b1.branch) && c.branch !== b1.branch && [c.branch, b1.branch].includes(g[1]))) err(`${t}: best[1] ${b1.ko}가 왕지를 낀 삼합 반합이 아님`);
    (ch.clash ?? []).forEach((x) => { const o = byId[x]; if (o && CHUNG[c.branch] !== o.branch) err(`${t}: clash ${o.ko}가 지지 충이 아님`); });
    // 근거 문장에 12운성이 표와 맞게 들어 있는지
    const st = stageOf(STEM[si], BR[bi]);
    if (isStr(c.basis) && !c.basis.includes(`12운성은 ${st}(`)) err(`${t}: basis의 12운성이 표(${st})와 다름`);
    // 검색어
    const kw = c.keywords ?? [];
    for (const suf of ["", " 여자", " 남자", " 연애", " 궁합", " 직업", " 2027"]) if (!kw.includes(`${c.ko}일주${suf}`)) err(`${t}: keywords에 "${c.ko}일주${suf}" 없음`);
    if (new Set(kw).size !== kw.length) err(`${t}: keywords 안에 중복`);
    // 이미지 프롬프트: 고정 문구로 시작, 영문만
    if (isStr(c.imagePrompt)) {
      if (!c.imagePrompt.startsWith(STYLE)) err(`${t}: imagePrompt가 화풍 고정 문구로 시작하지 않음`);
      if (/[^\x20-\x7E]/.test(c.imagePrompt)) err(`${t}: imagePrompt에 영문 외 글자`);
      if (/shaman|shrine ritual|ghost|blood|horror/i.test(c.imagePrompt.replace(/No shamanic or shrine imagery/g, ""))) err(`${t}: imagePrompt에 금지 이미지 단어`);
    }
    // 금지어 (basis의 명리 용어는 제외)
    const text = [c.name, c.nickname, c.scene, c.voiceExtra, c.oneLiner, ...(c.props ?? []), ...(c.strengths ?? []), ...(c.cautions ?? [])].join(" | ");
    BANNED.forEach((w) => { if (text.includes(w)) err(`${t}: 금지어 "${w}"`); });
  });
  dup("id", chars.map((c) => [c.ko, c.id]));
  dup("이름(name)", chars.map((c) => [c.ko, c.name]));
  dup("이름 수식어", chars.map((c) => [c.ko, String(c.name).replace(titleOf[c.stem] ?? "", "").trim()]));
  dup("별명(nickname)", chars.map((c) => [c.ko, c.nickname]));
  dup("장면(scene)", chars.map((c) => [c.ko, c.scene]));
  dup("말버릇(voiceExtra)", chars.map((c) => [c.ko, c.voiceExtra]));
  dup("한 줄 처방(oneLiner)", chars.map((c) => [c.ko, c.oneLiner]));
  dup("소품(props)", chars.flatMap((c) => (c.props ?? []).map((p) => [c.ko, p])));
  dup("강점(strengths)", chars.flatMap((c) => (c.strengths ?? []).map((p) => [c.ko, p])));
  dup("주의점(cautions)", chars.flatMap((c) => (c.cautions ?? []).map((p) => [c.ko, p])));
  dup("색 조합(palette)", chars.map((c) => [c.ko, JSON.stringify(c.palette)]));
  dup("imagePrompt", chars.map((c) => [c.ko, c.imagePrompt]));
  // 케미 대칭성 참고 (천지덕합은 서로 가리켜야 한다)
  chars.forEach((c) => { const o = byId[c.chemistry?.best?.[0]]; if (o && o.chemistry?.best?.[0] !== c.id) warns.push(`${c.ko} ↔ ${o.ko}: best[0]이 서로를 가리키지 않음`); });
}

console.log(`stems: ${Array.isArray(stems) ? stems.length : "읽기 실패"}개 / characters: ${Array.isArray(chars) ? chars.length : "읽기 실패"}개`);
warns.forEach((w) => console.log("경고:", w));
if (errors.length) { errors.forEach((e) => console.error("오류:", e)); console.error(`\n실패: 오류 ${errors.length}건`); process.exit(1); }
console.log(`통과: 오류 0건, 경고 ${warns.length}건 (JSON 유효, 10/60개, id·이름·별명·장면·소품·말버릇·한 줄 처방·강점·주의점·색·프롬프트 중복 없음, 케미·12운성 규칙 일치)`);
