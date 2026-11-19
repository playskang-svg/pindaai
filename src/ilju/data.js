// 일주 60 캐릭터 데이터 로더
//  - 원본: content/ilju/stems.json · characters.json (없으면 _sample.json) → `node src/ilju/sync-data.mjs` → data.gen.js
//  - 데이터에 없는 일주는 "천간 호칭 × 지지 시간"으로 임시 캐릭터를 만들어 60개를 항상 채움 (임시는 provisional=true → noindex, 사이트맵 제외)
import gen from './data.gen.js';

export const STEMS_H = '甲乙丙丁戊己庚辛壬癸', BR_H = '子丑寅卯辰巳午未申酉戌亥';
export const STEMS_K = '갑을병정무기경신임계', BR_K = '자축인묘진사오미신유술해';
const ROM_S = ['gap', 'eul', 'byeong', 'jeong', 'mu', 'gi', 'gyeong', 'sin', 'im', 'gye'];
const ROM_B = ['ja', 'chuk', 'in', 'myo', 'jin', 'sa', 'o', 'mi', 'sin', 'yu', 'sul', 'hae'];
export const ELEMENTS = ['목', '화', '토', '금', '수'];
export const EL_HANJA = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
export const EL_COLOR = { 목: '#3f8f5f', 화: '#d9512c', 토: '#b98a3e', 금: '#7d8aa0', 수: '#1f5f8f' };
const BR_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];   // 지지 본기 오행 (목0 화1 토2 금3 수4)
const BR_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];   // 지지 본기 천간 (子癸 丑己 寅甲 卯乙 辰戊 巳丙 午丁 未己 申庚 酉辛 戌戊 亥壬)

// 지지 12: 동물·시간·배경 (임시 캐릭터와 그림 자리표시에 씀)
export const BRANCHES = [
  { animal: '쥐', emoji: '🐭', time: '자시(밤 11시~1시)', word: '한밤', sky: 'night' },
  { animal: '소', emoji: '🐮', time: '축시(새벽 1시~3시)', word: '첫새벽', sky: 'night' },
  { animal: '호랑이', emoji: '🐯', time: '인시(새벽 3시~5시)', word: '동틀 녘', sky: 'dawn' },
  { animal: '토끼', emoji: '🐰', time: '묘시(아침 5시~7시)', word: '이른 아침', sky: 'dawn' },
  { animal: '용', emoji: '🐲', time: '진시(아침 7시~9시)', word: '안개 걷힌 아침', sky: 'day' },
  { animal: '뱀', emoji: '🐍', time: '사시(오전 9시~11시)', word: '볕 드는 오전', sky: 'day' },
  { animal: '말', emoji: '🐴', time: '오시(낮 11시~1시)', word: '한낮', sky: 'day' },
  { animal: '양', emoji: '🐑', time: '미시(오후 1시~3시)', word: '나른한 오후', sky: 'day' },
  { animal: '원숭이', emoji: '🐵', time: '신시(오후 3시~5시)', word: '늦은 오후', sky: 'day' },
  { animal: '닭', emoji: '🐔', time: '유시(저녁 5시~7시)', word: '해 질 녘', sky: 'dusk' },
  { animal: '개', emoji: '🐶', time: '술시(저녁 7시~9시)', word: '초저녁', sky: 'dusk' },
  { animal: '돼지', emoji: '🐷', time: '해시(밤 9시~11시)', word: '깊은 밤', sky: 'night' },
];

// 천간 10 기본값 (stems.json 에 빠진 천간이 있어도 화면이 깨지지 않게)
const STEM_DEFAULT = [
  ['장승 도령', '목', '양', '#2f6b4f', '#e3efe2', '#c8553d', '큰 나무'], ['꽃 아씨', '목', '음', '#5c9a6b', '#eef5e6', '#e58aa0', '덩굴, 꽃'],
  ['햇살 도령', '화', '양', '#d9512c', '#fdeadb', '#f2b233', '태양'], ['등불 아씨', '화', '음', '#c2476a', '#fbe6ea', '#f0a23c', '촛불'],
  ['산 할배', '토', '양', '#9a6b3a', '#f3e7d3', '#5d7f5a', '산'], ['텃밭 할매', '토', '음', '#b98a3e', '#f7edd4', '#7a9a4e', '논밭'],
  ['작두 도령', '금', '양', '#4d5d6c', '#e9edf0', '#c9a24a', '쇠, 칼날'], ['은장도 아씨', '금', '음', '#7d8aa0', '#eef0f5', '#b0486a', '보석, 바늘'],
  ['뱃사공 도사', '수', '양', '#1f4e79', '#e1ecf5', '#e0a03a', '큰 강'], ['샘물 보살', '수', '음', '#3f7f99', '#e4f1f4', '#9b6fb0', '이슬, 샘'],
];
export const stems = [...STEMS_K].map((k, i) => {
  const s = (gen.stems || []).find(x => x.stem === k) || {};
  const d = STEM_DEFAULT[i];
  return { stem: k, hanja: STEMS_H[i], element: d[1], yinyang: d[2], title: d[0], motif: d[6], ...s, id: ROM_S[i],   // id = 그림 파일 이름(/img/stem/<id>.webp)
    palette: s.palette || { main: d[3], sub: d[4], accent: d[5] }, voice: { ending: '', tone: '', samples: [], ...(s.voice || {}) }, index: i };
});

// 일지 본기가 일간에게 어떤 십신인지 (임시 캐릭터 본문·근거 표기에 씀)
const SIPSIN = [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
export function branchSipsin(si, bi) {
  const o = BR_MAIN[bi], rel = (Math.floor(o / 2) - Math.floor(si / 2) + 5) % 5;
  return SIPSIN[rel][si % 2 === o % 2 ? 0 : 1];
}
const GROUP_NOTE = {
  비: ['내 힘으로 밀고 가는 뚝심', '자기 기준이 분명한 편', '경쟁 속에서 더 단단해지는 편', '혼자 다 떠안지 않기', '고집이 세 보일 수 있음', '양보할 것과 지킬 것 나누기'],
  식: ['표현하고 만들어 내는 재주', '아이디어를 실행으로 옮기는 편', '사람을 편하게 하는 말솜씨', '말이 앞서지 않게 한 번 정리하기', '일을 벌이기만 하지 않기', '쉬는 시간도 계획에 넣기'],
  재: ['현실 감각과 살림 솜씨', '기회를 알아보는 눈', '맡은 일을 실속 있게 챙기는 편', '욕심내는 범위 정해 두기', '일이 많아질 때 몸 살피기', '사람보다 결과만 보지 않기'],
  관: ['책임감과 절제력', '규칙 안에서 성과를 내는 편', '믿고 맡길 만한 꾸준함', '스스로를 너무 몰아붙이지 않기', '남의 평가에 흔들리지 않기', '긴장을 푸는 습관 만들기'],
  인: ['배우고 받아들이는 힘', '도움을 주는 사람을 만나는 편', '깊이 생각한 뒤 움직이는 신중함', '생각만 하다 때를 놓치지 않기', '기대는 습관 줄이기', '배운 것을 바로 써 보기'],
};
const groupOf = sip => ({ 비견: '비', 겁재: '비', 식신: '식', 상관: '식', 편재: '재', 정재: '재', 편관: '관', 정관: '관', 편인: '인', 정인: '인' }[sip]);

// 60갑자 순번 ↔ 천간·지지
export const pillarIndex = (si, bi) => (((6 * si - 5 * bi) % 60) + 60) % 60;
const slugOf = i => ROM_S[i % 10] + ROM_B[i % 12];
const HAP_S = [5, 6, 7, 8, 9, 0, 1, 2, 3, 4];            // 천간합: 갑기 을경 병신 정임 무계
const CHUNG_S = [6, 7, 8, 9, null, null, 0, 1, 2, 3];    // 천간충: 갑경 을신 병임 정계 (무·기는 없음)
const HAP_B = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];    // 지지 육합: 자축 인해 묘술 진유 사신 오미
const CHUNG_B = i => (i + 6) % 12;                       // 지지충: 자오 축미 인신 묘유 진술 사해

// 받침에 따라 조사 고르기: josa('용','과','와') → 용과
export const josa = (w, withBatchim, without) => w + (((w.charCodeAt(w.length - 1) - 0xAC00) % 28 + 28) % 28 ? withBatchim : without);

function provisional(i) {
  const si = i % 10, bi = i % 12, st = stems[si], br = BRANCHES[bi];
  const sip = branchSipsin(si, bi), g = GROUP_NOTE[groupOf(sip)];
  const ko = STEMS_K[si] + BR_K[bi], ganji = STEMS_H[si] + BR_H[bi];
  const best = pillarIndex(HAP_S[si], HAP_B[bi]), clash = pillarIndex(CHUNG_S[si] ?? si, CHUNG_B(bi));
  return {
    id: slugOf(i), ganji, ko, stem: STEMS_K[si], branch: BR_K[bi],
    name: `${br.word}의 ${st.title}`, nickname: `${josa(br.animal, '과', '와')} 함께 ${josa(br.word, '을', '를')} 지키는 ${st.title}`,
    animal: br.animal, time: br.time, scene: `${br.word}, ${st.motif}의 기운이 감도는 마을 어귀에 ${br.animal} 한 마리가 곁을 지킨다.`,
    props: [], palette: st.palette, voiceExtra: '',
    oneLiner: st.voice.samples?.[bi % Math.max(1, st.voice.samples.length)] || '오늘 할 일 하나만 정해 보세요.',
    strengths: g.slice(0, 3), cautions: g.slice(3, 6),
    chemistry: { best: [slugOf(best)], clash: [slugOf(clash)],
      why: `${STEMS_K[HAP_S[si]]}${BR_K[HAP_B[bi]]} 일주와는 천간합과 지지 육합이 함께 들고, ${BR_K[CHUNG_B(bi)]} 일주와는 ${BR_K[bi]}${BR_K[CHUNG_B(bi)]}충이 든다고 봐요.` },
    keywords: [`${ko}일주`, `${ko}일주 성격`, `${ko}일주 궁합`],
    basis: `일간 ${STEMS_H[si]}(${st.yinyang}${st.element})이 일지 ${BR_H[bi]}(${ELEMENTS[BR_EL[bi]]}) 위에 앉은 구조예요. 일지 본기는 일간에게 ${sip}에 해당해요.`,
    provisional: true,
  };
}

// 60개 채우기: 데이터에 있는 일주는 그대로, 없는 일주는 임시
const byGanji = new Map((gen.characters || []).map(c => [c.ganji, c]));
export const characters = Array.from({ length: 60 }, (_, i) => {
  const si = i % 10, bi = i % 12, ganji = STEMS_H[si] + BR_H[bi], real = byGanji.get(ganji), base = provisional(i);
  const c = real ? { ...base, ...real, provisional: false } : base;
  const st = stems[si];
  return { ...c, index: i, si, bi, palette: c.palette || st.palette, stemInfo: st, branchInfo: BRANCHES[bi],
    element: st.element, yinyang: st.yinyang, branchElement: ELEMENTS[BR_EL[bi]], sipsin: branchSipsin(si, bi),
    strengths: (c.strengths?.length ? c.strengths : base.strengths).slice(0, 5), cautions: (c.cautions?.length ? c.cautions : base.cautions).slice(0, 5),
    page: real ? gen.pages?.[real.id] || '' : '' };
});

// id·한글·한자·다른 로마자 표기 → 캐릭터
const alias = new Map();
characters.forEach((c, i) => {
  for (const k of [c.id, slugOf(i), c.ko, c.ganji, c.ko + '일주']) if (!alias.has(k)) alias.set(k, c);
});
[['gabo', '甲午'], ['gabin', '甲寅'], ['euryu', '乙酉']].forEach(([k, g]) => { const c = characters.find(x => x.ganji === g); if (c && !alias.has(k)) alias.set(k, c); });
export function findCharacter(key) {
  let k = String(key || '').trim();
  try { k = decodeURIComponent(k); } catch {}
  return alias.get(k) || alias.get(k.toLowerCase()) || null;
}
export const characterByGanji = ganji => characters.find(c => c.ganji === ganji) || null;
export const meta = { generatedAt: gen.generatedAt, source: gen.source, realCount: characters.filter(c => !c.provisional).length };

// 케미 캐릭터 목록(데이터의 id를 실제 캐릭터로) — 모르는 id는 버림
export function chemistryOf(c) {
  const pick = list => [...new Set((list || []).map(findCharacter).filter(x => x && x.id !== c.id))].slice(0, 3);
  return { best: pick(c.chemistry?.best), clash: pick(c.chemistry?.clash), why: c.chemistry?.why || '' };
}
// 같은 천간(호칭이 같은 6명), 60갑자 앞뒤 순서
export const siblings = c => characters.filter(x => x.si === c.si && x.id !== c.id);
export const neighbors = c => ({ prev: characters[(c.index + 59) % 60], next: characters[(c.index + 1) % 60] });
