// 주제별 '심화 장' 정의: 어느 장에 어떤 섹션이 들어가고, 섹션 블록 키를 어떤 계산값 두 개(A·B)로 고르는지.
// 블록은 content/blocks/deep-<주제>.json 에 있고 tools/build-deep.mjs 가 tools/deep/*.mjs 의 조각을 짝지어 만든다.
// 키 규칙: 단일 섹션 dp.<주제>.<섹션>.<A값>.<B값> / 분기 섹션 dp.<주제>.q<1~4>.<good|even|care>
// 이 파일은 assemble.js 와 도구가 함께 읽는다(순환 참조를 피하려고 assemble.js 를 가져오지 않는다).
import { EL, GROUPS } from './features.js';

const ST = ['신강', '중화', '신약'], LV = ['과다', '적정', '부족'];
const GYEOK_GROUP = { 정관: '관성', 편관: '관성', 정재: '재성', 편재: '재성', 식신: '식상', 상관: '식상', 정인: '인성', 편인: '인성', 건록: '비겁', 양인: '비겁' };
// 도화(복숭아꽃) 기운: 연지·일지 삼합의 왕지(子午卯酉)가 사주에 있는지
const DOHWA_OF = { 寅: '卯', 午: '卯', 戌: '卯', 申: '酉', 子: '酉', 辰: '酉', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
const branches = f => Object.values(f.pillars).filter(Boolean).map(p => p.ganzhi[1]);
export const hasDohwa = f => { const bs = branches(f), base = [f.pillars.year?.ganzhi[1], f.pillars.day?.ganzhi[1]].filter(Boolean); return base.some(b => bs.includes(DOHWA_OF[b])); };
const lvOf = g => f => f.groups[g].level;
const lvLabel = (g, name) => f => `${name || g} ${f.groups[g].pct}% ${f.groups[g].level}`;

/** 계산값 → 키 조각. get(f, g) 는 값, label(f, g) 은 리포트 '근거' 줄에 쓰는 말. g 는 궁합 상대의 특징. */
export const FEAT = {
  el: { vals: EL, get: f => f.dayStem.element, label: f => `일간 ${f.dayStem.hanja}(${f.dayStem.element})` },
  st: { vals: ST, get: f => f.strength.label, label: f => `강약 ${f.strength.label}(${f.strength.score})` },
  dom: { vals: GROUPS, get: f => f.dominant.group, label: f => `가장 큰 십신군 ${f.dominant.group}` },
  yin: { vals: ['양', '음'], get: f => (f.dayStem.yang ? '양' : '음'), label: f => `${f.dayStem.yang ? '양' : '음'}간(${f.dayStem.hanja})` },
  yel: { vals: EL, get: f => f.yongsin.eokbu.element, label: f => `억부 용신 ${f.yongsin.eokbu.element}` },
  sp: { vals: LV, get: f => f.spouse.level || '적정', label: f => (f.gender ? `배우자 별 ${f.spouse.group} ${f.spouse.pct}% ${f.spouse.level}` : '성별 정보 없음 → 인연의 별은 적정으로 봄') },
  dh: { vals: ['유', '무'], get: f => (hasDohwa(f) ? '유' : '무'), label: f => `도화 기운 ${hasDohwa(f) ? '있음' : '없음'}` },
  pal: { vals: ['tense', 'calm'], get: f => (f.spouse.palace === 'chung' || f.spouse.palace === 'hyeong' ? 'tense' : 'calm'), label: f => `일지(배우자 자리)와 원국의 관계: ${{ chung: '충', hyeong: '형', hap: '합', calm: '무난' }[f.spouse.palace]}` },
  sik: { vals: LV, get: lvOf('식상'), label: lvLabel('식상') },
  in: { vals: LV, get: lvOf('인성'), label: lvLabel('인성') },
  gwan: { vals: LV, get: lvOf('관성'), label: lvLabel('관성') },
  bi: { vals: LV, get: lvOf('비겁'), label: lvLabel('비겁') },
  jae: { vals: LV, get: lvOf('재성'), label: lvLabel('재성') },
  gy: { vals: GROUPS, get: f => GYEOK_GROUP[f.keys.gyeok] || f.dominant.group, label: f => `격국 ${f.gyeok.name}` },
  fam: { vals: ['md-chung', 'ym-chung', 'md-hap', 'ym-hap', 'calm'], get: f => f.family.rel, label: f => `연·월·일지 사이 ${{ 'md-chung': '월지와 일지의 충', 'ym-chung': '연지와 월지의 충', 'md-hap': '월지와 일지의 합', 'ym-hap': '연지와 월지의 합', calm: '무난한 관계' }[f.family.rel]}` },
  dae: { vals: ['fit', 'plain', 'none'], get: f => { const c = f.daeun?.list?.[f.daeun.currentIndex]; return !c ? 'none' : c.fit ? 'fit' : 'plain'; },
    label: f => { const c = f.daeun?.list?.[f.daeun.currentIndex]; return c ? `지금 대운 ${c.ko}(${c.ganzhi}) 천간 ${c.stemSipsin} · ${c.fitLevel}` : '대운 정보 없음(성별 없음 또는 첫 대운 전)'; } },
  sn: { vals: ['fit', 'neutral', 'unfit'], get: f => f.seun.fit, label: f => `2027 세운 천간 ${f.seun.stemSipsin} · ${f.seun.fitLevel}` },
  // 궁합 전용(첫째 사람 f, 둘째 사람 g)
  elr: { vals: ['same', 'gen', 'ctl'], get: (f, g, p) => p.elrel.type, label: (f, g, p) => `두 일간의 오행: ${{ same: '같은 오행', gen: '상생', ctl: '상극' }[p.elrel.type]}` },
  str2: { vals: ['strong', 'mix', 'soft'], get: (f, g) => (f.strength.label === '신강' && g.strength.label === '신강' ? 'strong' : f.strength.label === '신약' && g.strength.label === '신약' ? 'soft' : 'mix'), label: (f, g) => `강약 ${f.strength.label} · ${g.strength.label}` },
  brn: { vals: ['chung', 'hyeong', 'hap', 'plain'], get: (f, g, p) => { const b = p.branch.split('.')[0]; return b === 'chung' ? 'chung' : b === 'hyeong' ? 'hyeong' : b === 'yukhap' || b === 'samhap' ? 'hap' : 'plain'; }, label: (f, g, p) => `일지끼리 ${p.branchChars} (${p.branch.split('.')[0]})` },
  crs: { vals: ['hap', 'chung', 'calm'], get: (f, g, p) => (p.cross === 'hapMore' ? 'hap' : p.cross === 'chungMore' ? 'chung' : 'calm'), label: (f, g, p) => `두 원국 사이 합 ${p.crossCount.hap}곳 · 충·형 ${p.crossCount.chung}곳` },
  mny: { vals: ['rich', 'mid', 'light'], get: (f, g) => (f.wealth.level === '과다' || g.wealth.level === '과다' ? 'rich' : f.wealth.level === '부족' && g.wealth.level === '부족' ? 'light' : 'mid'), label: (f, g) => `재성 ${f.wealth.level} · ${g.wealth.level}` },
  yg: { vals: ['mutual', 'one', 'none'], get: (f, g, p) => p.yong, label: (f, g, p) => `용신 궁합 ${{ mutual: '서로', one: '한쪽', none: '없음' }[p.yong]}` },
  ghap: { vals: ['yes', 'no'], get: (f, g, p) => (p.ganHap ? 'yes' : 'no'), label: (f, g, p) => `일간끼리 천간합 ${p.ganHap ? '있음' : '없음'}` },
  y27p: { vals: ['both', 'one', 'none'], get: (f, g, p) => p.y27, label: (f, g, p) => `2027 세운이 용신·희신인 사람 ${{ both: '두 사람 모두', one: '한 사람', none: '없음' }[p.y27]}` },
};

// 섹션 정의: [주제.섹션, A, B, 제목]
const S = (id, a, b, title) => ({ id, A: a, B: b, title });
export const DEEP = {
  love: {
    name: '연애', chapters: [
      { id: 'love1', title: '끌리는 사람의 결과 연애가 시작되는 방식', teaser: '내가 편안해하는 사람의 분위기와, 마음이 열리는 속도·첫인상', sections: [S('attract', 'el', 'sp', '끌리는 사람의 결'), S('start', 'st', 'dh', '연애가 시작되는 방식')] },
      { id: 'love2', title: '부딪히는 순간과 말의 결', teaser: '다툼이 시작되는 지점과, 마음과 다르게 나가는 말버릇', sections: [S('conflict', 'dom', 'pal', '부딪히는 지점'), S('words', 'sik', 'in', '말의 결')] },
      { id: 'love3', title: '오래 가는 연애를 위한 처방', teaser: '관계를 오래 지키는 생활 처방과 작은 습관', sections: [S('keep', 'yel', 'yin', '오래 가는 연애를 위한 처방'), S('show', 'jae', 'gwan', '애정을 표현하는 방식')] },
      { id: 'love4', title: '2027 연애, 분기별 포인트', teaser: '봄·여름·가을·겨울 석 달씩, 연애의 흐름과 마음 쓸 날', quarter: true },
    ],
  },
  reunion: {
    name: '재회', chapters: [
      { id: 'rn1', title: '관계를 붙잡는 방식과 정리하는 방식', teaser: '헤어진 뒤 내가 매달리는 쪽인지 접는 쪽인지, 마음의 정리 습관', sections: [S('hold', 'dom', 'st', '관계를 붙잡는 방식'), S('letgo', 'el', 'yin', '관계를 정리하는 방식')] },
      { id: 'rn2', title: '연락 타이밍의 원칙과 혼자 있는 시간', teaser: '연락을 보낼지 말지 정하는 기준과, 기다리는 동안 마음 돌보기', sections: [S('contact', 'st', 'sik', '연락 타이밍의 원칙'), S('alone', 'yel', 'in', '혼자 있는 시간 쓰는 법')] },
      { id: 'rn3', title: '다시 이어 갈지 내려놓을지, 스스로 정하는 기준', teaser: '상대 마음을 맞히는 대신 내 쪽에서 세워 볼 결정의 기준', sections: [S('choice', 'sp', 'pal', '스스로 정하는 기준'), S('sight', 'gwan', 'bi', '주변의 시선과 내 편'), S('rule', 'bi', 'jae', '이어 간다면 정해 둘 약속')] },
      { id: 'rn4', title: '2027 재회·연락 흐름, 분기별 분위기', teaser: '석 달씩 나눠 보는 관계의 분위기와 연락을 이어 가기 무난한 날', quarter: true },
    ],
  },
  money: {
    name: '재물', chapters: [
      { id: 'mn1', title: '돈이 들어오는 길과 새는 길', teaser: '내가 돈을 만나는 길목과, 모르는 사이 빠져나가는 구멍', sections: [S('inflow', 'dom', 'jae', '돈이 들어오는 길'), S('leak', 'st', 'sik', '돈이 새는 길')] },
      { id: 'mn2', title: '돈 쓰는 습관과 지키는 구조', teaser: '지출 습관의 결과, 모은 돈을 지키는 나만의 구조', sections: [S('habit', 'el', 'yin', '돈 쓰는 습관'), S('guard', 'yel', 'jae', '돈을 지키는 구조'), S('rule', 'gwan', 'in', '가계 규칙과 돈 공부')] },
      { id: 'mn3', title: '2027 돈의 흐름, 분기별 점검', teaser: '석 달씩 나눠 보는 수입과 지출의 흐름, 큰 결정을 내리기 무난한 날', quarter: true },
    ],
  },
  career: {
    name: '일', chapters: [
      { id: 'cr1', title: '맞는 일터 환경과 일하는 리듬', teaser: '내가 힘을 내는 일터의 분위기, 몰입과 쉼의 리듬', sections: [S('env', 'el', 'gwan', '맞는 일터 환경'), S('rhythm', 'st', 'sik', '일하는 리듬')] },
      { id: 'cr2', title: '일터 사람들과의 거리, 옮길지 남을지의 순서', teaser: '동료·상사와의 결, 지금 대운과 2027년으로 보는 판단의 순서', sections: [S('people', 'dom', 'bi', '일터 사람들과의 거리'), S('decide', 'dae', 'sn', '옮길지 남을지의 순서'), S('grow', 'in', 'jae', '일에서 쌓는 역량')] },
      { id: 'cr3', title: '2027 일의 흐름, 분기별 포인트', teaser: '석 달씩 나눠 보는 일의 흐름과 중요한 면담을 잡기 무난한 날', quarter: true },
    ],
  },
  gunghap: {
    name: '궁합', pair: true, chapters: [
      { id: 'gh1', title: '말을 꺼내는 순서와 하루의 속도', teaser: '두 사람이 말을 주고받는 순서, 생활 속도가 어긋나는 지점', sections: [S('talk', 'elr', 'str2', '말을 꺼내는 순서'), S('pace', 'brn', 'crs', '하루의 속도')] },
      { id: 'gh2', title: '돈 이야기와 다툰 뒤의 회복', teaser: '살림과 돈에 대한 결, 다툼 뒤 서로에게 돌아오는 방법', sections: [S('money', 'mny', 'yg', '돈 이야기'), S('repair', 'str2', 'ghap', '다툰 뒤의 회복')] },
      { id: 'gh3', title: '함께 쓰는 처방', teaser: '2027년을 함께 건너기 위한 두 사람의 작은 약속', sections: [S('together', 'y27p', 'elr', '함께 쓰는 처방'), S('rest', 'brn', 'ghap', '함께 쉬는 방식')] },
      { id: 'gh4', title: '2027 두 사람, 분기별 분위기', teaser: '석 달씩 나눠 보는 두 사람의 분위기와 함께 이야기하기 무난한 날', quarter: true },
    ],
  },
  mind: {
    name: '관계·마음', chapters: [
      { id: 'mi1', title: '사람을 만난 뒤의 기운과 거리 두는 법', teaser: '만남 뒤에 기운이 차오르는지 빠지는지, 나에게 맞는 거리', sections: [S('energy', 'el', 'st', '만난 뒤의 기운'), S('boundary', 'dom', 'yin', '거리 두는 법'), S('friend', 'in', 'st', '친구·동료와의 대화 거리')] },
      { id: 'mi2', title: '가족 안의 내 자리와 삼키는 말', teaser: '가족 안에서 맡아 온 역할, 하고 싶은 말을 삼키는 습관', sections: [S('family', 'fam', 'in', '가족 안의 내 자리'), S('words', 'sik', 'gwan', '말을 삼키는 습관')] },
      { id: 'mi3', title: '마음이 지칠 때의 회복 리듬과 기댈 곳', teaser: '일상에서 쓰는 회복 습관, 도움을 청하는 나만의 방식', sections: [S('recover', 'yel', 'yin', '회복 리듬'), S('support', 'bi', 'st', '기댈 곳을 찾는 법'), S('daily', 'jae', 'yin', '일상 속 작은 습관')] },
    ],
  },
  study: {
    name: '진로', chapters: [
      { id: 'sd1', title: '집중이 오래 가는 리듬과 공부 방식', teaser: '몰입이 잘되는 시간대와 나에게 맞는 공부 방식', sections: [S('rhythm', 'el', 'st', '집중이 오래 가는 리듬'), S('method', 'dom', 'in', '나에게 맞는 공부 방식')] },
      { id: 'sd2', title: '정체기를 다루는 법과 진로의 결', teaser: '성적이 멈춘 듯한 때의 대처, 적성의 큰 줄기와 지금 대운', sections: [S('slump', 'st', 'yin', '정체기를 다루는 법'), S('path', 'gy', 'dae', '진로의 결')] },
      { id: 'sd3', title: '2027 준비 리듬', teaser: '정미년에 힘을 모을 시기와 쉬어 갈 시기', sections: [S('y27', 'sn', 'st', '2027 준비 리듬'), S('exam', 'gwan', 'sik', '마감과 평가 앞의 긴장')] },
    ],
  },
  kid: {
    name: '자녀', chapters: [
      { id: 'kd1', title: '아이의 마음 표현과 힘들 때의 신호', teaser: '아이가 마음을 꺼내는 방식, 힘들 때 보내는 작은 신호와 키워 줄 강점', sections: [S('feel', 'dom', 'yin', '마음을 표현하는 방식'), S('stress', 'el', 'st', '힘들 때의 신호'), S('grow', 'gy', 'sik', '키워 줄 강점'), S('friend', 'bi', 'st', '또래 관계')] },
      { id: 'kd2', title: '아이에게 말을 거는 법', teaser: '먼저 말을 걸 때의 순서, 훈육 뒤 회복하는 법과 하루 대화 루틴', sections: [S('open', 'dom', 'st', '먼저 말을 걸 때'), S('after', 'in', 'gwan', '훈육 뒤의 회복'), S('routine', 'el', 'yin', '하루 대화 루틴'), S('praise', 'sik', 'yin', '칭찬하는 법')] },
      { id: 'kd3', title: '아이의 공부 리듬과 진로의 결', teaser: '집중이 오래 가는 방식, 정체기를 넘기는 법, 진로의 큰 줄기', sections: [S('focus', 'el', 'st', '집중의 결'), S('method', 'dom', 'in', '맞는 공부 방식'), S('slump', 'st', 'yin', '정체기 넘기기'), S('future', 'gy', 'sn', '진로의 결'), S('habit', 'in', 'gwan', '공부 습관')] },
      { id: 'kd4', title: '2027 아이의 한 해, 분기별 포인트', teaser: '석 달씩 나눠 보는 아이의 컨디션과 아이와 긴 이야기를 나누기 무난한 날', quarter: true },
    ],
  },
};

export const QUARTERS = [
  { no: 1, name: '봄 석 달', br: '인·묘·진월' }, { no: 2, name: '여름 석 달', br: '사·오·미월' },
  { no: 3, name: '가을 석 달', br: '신·유·술월' }, { no: 4, name: '겨울 석 달', br: '해·자·축월' },
];
export const TONES = ['good', 'even', 'care'];
export const QUARTER_TAIL = {
  love: '마음을 전하거나 약속을 잡기에 무난한 날', reunion: '연락을 이어 가기에 무난한 날', money: '큰 지출을 정하기에 무난한 날',
  career: '중요한 면담이나 제안을 하기에 무난한 날', gunghap: '두 사람이 중요한 이야기를 나누기에 무난한 날', kid: '아이와 긴 이야기를 나누기에 무난한 날',
};

/** 섹션 한 개의 키 조각 [A값, B값]. 궁합은 g(상대)·p(pairFeatures) 가 필요하다 */
export const sectionVals = (sec, f, g, p) => [FEAT[sec.A].get(f, g, p), FEAT[sec.B].get(f, g, p)];

/** 분기 톤: 달별 점수 합. 궁합은 두 사람 합 */
export function quarterTone(f, q, g) {
  const sum = x => x.months.slice((q - 1) * 3, q * 3).reduce((s, m) => s + m.score, 0);
  const s = sum(f) + (g ? sum(g) : 0), cut = g ? 3 : 2;
  return s >= cut ? 'good' : s <= -cut ? 'care' : 'even';
}

/** 정의에서 만든 키 목록: [{ topic, id, title(섹션), pattern, keys }] — assemble.js 의 SPEC 에 쓴다 */
export function deepSpecs() {
  const out = [];
  for (const [topic, d] of Object.entries(DEEP)) {
    for (const ch of d.chapters) {
      if (ch.quarter) { for (const q of QUARTERS) out.push({ topic, ch: ch.id, id: 'q' + q.no, title: `${ch.title} (${q.name})`, pattern: `dp.${topic}.q${q.no}.<good|even|care>`, keys: TONES.map(t => `dp.${topic}.q${q.no}.${t}`) }); continue; }
      for (const s of ch.sections) out.push({ topic, ch: ch.id, id: s.id, title: s.title, pattern: `dp.${topic}.${s.id}.<${s.A}>.<${s.B}>`, keys: FEAT[s.A].vals.flatMap(a => FEAT[s.B].vals.map(b => `dp.${topic}.${s.id}.${a}.${b}`)) });
    }
  }
  return out;
}
