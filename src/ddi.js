/* 띠별 오늘의 운세 (공개·무료·AI 비용 없음)
   오늘의 일진(일주)을 만세력 엔진으로 구하고, 그 일지(日支)가 12띠 각각의 지지와 맺는 관계(충·육합·삼합·형·해·파)와
   일간 오행이 띠 오행과 맺는 생극 관계로 하루 풀이를 고른다. 같은 날은 누구에게나 같은 글이고, 날이 바뀌면(한국 시간 0시) 바뀐다.
   검증: node tools/test-ddi.mjs */
import { dayPillar } from './engine/pillars.js';

const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
const GAN_KO = '갑을병정무기경신임계', ZHI_KO = '자축인묘진사오미신유술해';
const G_EL = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
const Z_EL = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
const EL_ORDER = ['목', '화', '토', '금', '수'];   // 상생 순서: 목→화→토→금→수→목

export const DDI = [
  { id: 'rat', name: '쥐띠', emoji: '🐭' }, { id: 'ox', name: '소띠', emoji: '🐮' }, { id: 'tiger', name: '호랑이띠', emoji: '🐯' }, { id: 'rabbit', name: '토끼띠', emoji: '🐰' },
  { id: 'dragon', name: '용띠', emoji: '🐲' }, { id: 'snake', name: '뱀띠', emoji: '🐍' }, { id: 'horse', name: '말띠', emoji: '🐴' }, { id: 'sheep', name: '양띠', emoji: '🐑' },
  { id: 'monkey', name: '원숭이띠', emoji: '🐵' }, { id: 'rooster', name: '닭띠', emoji: '🐔' }, { id: 'dog', name: '개띠', emoji: '🐶' }, { id: 'pig', name: '돼지띠', emoji: '🐷' },
].map((d, i) => ({ ...d, i, zhi: ZHI[i], zhiKo: ZHI_KO[i], el: Z_EL[i] }));
export const ddiById = id => DDI.find(d => d.id === id) || null;
/** 태어난 해 → 띠(입춘 전 출생은 전해 띠이므로 1~2월 초 출생은 따로 확인) */
export const ddiOfYear = y => DDI[((Number(y) - 4) % 12 + 12) % 12];
/** 그 띠의 출생연도 목록(1948~2031) */
export const yearsOf = d => { const out = []; for (let y = 1948; y <= 2031; y++) if (ddiOfYear(y).i === d.i) out.push(y); return out; };

const mod = (a, n) => ((a % n) + n) % n;
const PAIRS = a => a.map(s => [ZHI.indexOf(s[0]), ZHI.indexOf(s[1])]);
const HYUNG = PAIRS(['子卯', '寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未']);   // 무례·지세·무은의 형(자형 辰午酉亥는 같은 글자라 따로 보지 않음)
const PA = PAIRS(['子酉', '丑辰', '寅亥', '卯午', '巳申', '未戌']);
const hasPair = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** 오늘 일지(d)와 띠 지지(b)의 관계 목록. 앞에 올수록 크게 본다 */
export function branchRelations(d, b) {
  const r = [];
  if (d === b) r.push('본일');
  if (mod(d - b, 12) === 6) r.push('충');
  if (mod(d + b, 12) === 1) r.push('육합');
  if (d !== b && mod(d - b, 4) === 0) r.push('삼합');
  if (hasPair(HYUNG, d, b)) r.push('형');
  if (mod(d + b, 12) === 7) r.push('해');
  if (hasPair(PA, d, b)) r.push('파');
  return r;
}
const RANK = ['충', '육합', '삼합', '형', '해', '파', '본일'];
/** 일간 오행(s)이 띠 오행(e)과 맺는 관계: 생(오늘이 나를 도움) 설(내 기운이 오늘로 빠짐) 극(오늘이 나를 누름) 재(내가 오늘을 이끎) 비(같은 기운) */
export function elementRelation(s, e) {
  const d = mod(EL_ORDER.indexOf(e) - EL_ORDER.indexOf(s), 5);   // 0 같음, 1 오늘이 생함(→띠), 2 오늘이 극함, 3 띠가 극함, 4 띠가 생함
  return ['비', '생', '극', '재', '설'][d];
}

// 관계별 글: [총평, 돈, 사람, 일, 한마디]
const TEXT = {
  충: ['오늘은 부딪히는 날이에요. 서두를수록 어긋나요.', '큰 결제와 계약은 하루 미루세요. 충동구매와 계산 착오가 나기 쉬워요.', '말이 세게 나가요. 서운한 이야기는 오늘 꺼내지 말고 내일로 넘기세요.', '일정이 갑자기 바뀌거나 일이 뒤집힐 수 있어요. 예비 시간을 넉넉히 잡으세요.', '움직임이 많은 날이라 이동·운전은 천천히, 중요한 약속은 한 번 더 확인하세요.'],
  육합: ['사람과 일이 착 붙는 날이에요. 부탁하기 좋아요.', '협상과 거래가 부드럽게 풀려요. 미뤄 둔 정산·견적 요청은 오늘 하세요.', '마음이 통하는 날이에요. 먼저 연락하면 반응이 좋아요.', '협업과 미팅 운이 좋아요. 혼자 끙끙대던 일은 도움을 청해 보세요.', '오늘은 사람을 만나는 쪽이 이득이에요.'],
  삼합: ['기운이 모이는 날이에요. 함께 움직이면 힘이 커져요.', '여럿이 나눠 하는 일에서 수확이 있어요. 혼자 큰돈을 거는 건 보류하세요.', '모임이나 소개 자리에서 인연이 붙기 좋아요.', '팀으로 하는 일이 잘 풀려요. 역할 분담만 분명히 하세요.', '단체 약속은 잡아도 좋은 날이에요.'],
  형: ['마음이 꼬이기 쉬운 날이에요. 작은 일이 자꾸 신경 쓰여요.', '작은 실수로 손해 보기 쉬워요. 송금 전 금액과 계좌를 두 번 확인하세요.', '사소한 말투 때문에 감정이 상할 수 있어요. 농담도 조심하세요.', '서류와 규정 같은 세부에서 지적받을 수 있어요. 제출 전에 한 번 더 보세요.', '예민해지는 날이니 일정을 빡빡하게 잡지 마세요.'],
  해: ['도우려던 일이 엇나가기 쉬운 날이에요.', '믿고 맡긴 일에서 어긋남이 생길 수 있어요. 구두 약속은 글로 남기세요.', '오해가 생기기 쉬워요. 속마음은 짧고 분명하게 말하세요.', '남의 일을 떠안으면 내 일이 밀려요. 오늘은 내 몫에 집중하세요.', '기대를 조금 낮추면 편한 날이에요.'],
  파: ['계획이 한두 군데 흐트러지는 날이에요.', '예상 밖 지출이 생길 수 있어요. 예비비를 남겨 두세요.', '약속이 바뀌거나 취소되기 쉬워요. 대안을 하나 준비해 두세요.', '진행하던 일의 순서가 바뀌어요. 완벽보다 마무리를 목표로 하세요.', '새로 벌이기보다 하던 일을 정리하기 좋은 날이에요.'],
  본일: ['내 띠의 날이라 기운이 강하게 들어와요. 내 페이스를 지키면 좋아요.', '판단이 평소보다 강해요. 고집이 지출로 번지지 않게 한 번 멈춰 보세요.', '감정이 크게 드러나요. 솔직하되 상대의 속도를 살피세요.', '주도권을 잡기 좋아요. 미뤄 둔 결정을 내려 보세요.', '같은 기운이 겹치는 날이라 과해지지 않게 균형을 잡으세요.'],
  생: ['도움이 들어오는 무난히 좋은 날이에요.', '작은 이득이 생겨요. 기대하지 않은 환급이나 선물을 받을 수 있어요.', '배려받는 느낌이 드는 날이에요. 고마움을 말로 표현해 보세요.', '윗사람이나 동료의 도움을 받아요. 막힌 일은 물어보세요.', '받은 도움은 오늘 안에 한마디로 갚아 두세요.'],
  극: ['어깨가 무거운 날이에요. 해야 할 일이 한꺼번에 몰려요.', '필수 지출 위주로 쓰세요. 오늘은 기분으로 사지 않는 게 좋아요.', '여유가 없어서 연락이 뜸해질 수 있어요. 미리 한마디 해 두세요.', '마감과 압박이 와요. 우선순위 세 가지만 정하고 나머지는 내려놓으세요.', '무리하지 말고 저녁엔 일찍 쉬세요.'],
  비: ['평소 리듬 그대로 가는 날이에요. 크게 좋지도 나쁘지도 않아요.', '돈 흐름은 평소와 같아요. 계획한 만큼만 쓰세요.', '관계도 평소대로예요. 새로운 시도보다 익숙한 사람과 편하게 보내세요.', '하던 일을 이어 가기 좋아요. 새 일을 벌이기엔 힘이 약해요.', '루틴을 지키는 사람이 이기는 날이에요.'],
  설: ['내 에너지를 쓰는 날이에요. 베푸는 쪽에 서게 돼요.', '모임이나 선물처럼 쓰는 일이 늘어요. 쓰는 한도를 먼저 정하세요.', '내가 챙기는 쪽이 되기 쉬워요. 받을 것도 한 번은 요청하세요.', '일은 많이 하는데 티가 덜 나요. 한 일은 직접 보고하세요.', '저녁에는 기운을 채우는 시간을 따로 두세요.'],
  재: ['내가 끌고 가는 날이에요. 움직인 만큼 얻어요.', '움직인 만큼 들어오는 날이에요. 미뤄 둔 영업과 요청을 해 보세요.', '적극적으로 다가가면 통해요. 망설이던 연락은 오늘이 좋아요.', '성과를 내기 좋은 날이에요. 눈에 띄는 일을 먼저 잡으세요.', '기회가 보이면 오늘 안에 첫걸음을 떼세요.'],
};
const LABEL = ['', '주의', '조심', '무난', '좋음', '최고'];
const ADJ = { 충: -2, 육합: 2, 삼합: 1, 형: -1, 해: -1, 파: -1, 본일: 0, 생: 1, 극: -1, 비: 0, 설: 0, 재: 1 };

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
/** 한국 시간의 오늘 { y, m, d, week } */
export function kstDate(now = new Date()) { const k = new Date(now.getTime() + 9 * 3600e3); return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(), week: WEEK[k.getUTCDay()] }; }

/** 오늘의 일진과 12띠 풀이 */
export function ddiFortune(now = new Date()) {
  const t = kstDate(now), pil = dayPillar(t.y, t.m, t.d), gi = GAN.indexOf(pil[0]), zi = ZHI.indexOf(pil[1]), stemEl = G_EL[gi];
  const day = { ...t, pillar: pil, ko: GAN_KO[gi] + ZHI_KO[zi], gan: pil[0], zhi: pil[1], stemEl, zhiEl: Z_EL[zi], ddi: DDI[zi] };
  const items = DDI.map(d => {
    const rels = branchRelations(zi, d.i).sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b)), el = elementRelation(stemEl, d.el);
    const main = rels[0] || el;   // 지지끼리 두드러진 관계가 없으면 오행 관계로 읽는다
    const score = Math.max(1, Math.min(5, 3 + rels.reduce((n, r) => n + ADJ[r], 0) + (rels.length ? 0 : ADJ[el]) + (rels.length ? Math.round(ADJ[el] / 2) : 0)));
    const [head, money, love, work, tip] = TEXT[main];
    const evidence = `오늘 일진 ${day.ko}(${day.pillar}) · ${d.name}(${d.zhi})와 ${rels.length ? rels.join('·') + (rels.includes('본일') ? ' 날' : ' 관계') : '두드러진 합충 없음'} · 오늘 일간 ${stemEl} 기운이 ${d.el} 기운과 ${{ 비: '같은 오행', 생: '상생(오늘이 도움)', 설: '내 기운이 오늘로 흘러나감', 극: '오늘이 나를 누름', 재: '내가 오늘을 이끎' }[el]}`;
    return { ...d, rels, el2: el, main, score, label: LABEL[score], head, money, love, work, tip, evidence, years: yearsOf(d) };
  });
  return { day, items };
}
