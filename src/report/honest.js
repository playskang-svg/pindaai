// 솔직한 총평(2026-11-25 사용자 지시): 두루뭉술하지 않게. 좋으면 좋다, 나쁘면 나쁘다, 언제 무엇을 조심할지,
// 사람·돈 문제가 언제 풀리는지 명리 근거(강약·용신·대운·세운·월운)로 짚고 피해 갈 해법을 같이 준다. 요즘 말투(해요체).
// 글은 미리 써 둔 블록이 아니라 이 파일의 문장틀 + 엔진 계산값으로 만든다(같은 사주면 같은 글).
import { GAN, ZHI, EL, stemEl, branchEl, mainStem, sipsinOf, groupOf, relationsWith, koGZ, _internal } from './features.js';

const { fitOf } = _internal;
const FIT = { 용신: 2, 희신: 1, 중립: 0, 기신: -2 };
const POS = ['year', 'month', 'day', 'hour'];

const GOOD = {
  비견: '자기 기준이 뚜렷하고 버티는 힘이 강해요. 남에게 휘둘리지 않고 끝까지 가는 사람이에요.',
  겁재: '승부욕과 추진력이 좋아요. 경쟁이 붙을수록 성과가 나는 타입이에요.',
  식신: '손재주와 말재주가 좋고 꾸준히 결과물을 만들어요. 먹고사는 문제를 스스로 해결하는 힘이 있어요.',
  상관: '머리 회전이 빠르고 표현력이 뛰어나요. 남들이 못 보는 문제를 먼저 짚어요.',
  편재: '사람과 돈의 흐름을 읽는 감각이 좋아요. 기회를 잡는 속도가 빨라요.',
  정재: '꼼꼼하고 성실해서 돈이 새지 않게 관리해요. 시간이 갈수록 신용이 쌓이는 사람이에요.',
  편관: '위기에 강하고 결단이 빨라요. 책임이 큰 자리일수록 실력이 나와요.',
  정관: '원칙을 지키고 신뢰를 얻어요. 조직 안에서 인정받기 좋은 구조예요.',
  편인: '직관과 아이디어가 남달라요. 남들이 안 하는 분야에서 빛나요.',
  정인: '배우는 힘과 이해력이 좋아요. 주변의 도움과 인복이 따르는 편이에요.',
};
const BAD = {
  비겁: { 과다: '고집이 세서 남의 말을 잘 안 들어요. 동업, 보증, 돈 빌려주기에서 손해 보기 쉬워요.', 부족: '혼자 버티는 힘이 약해 쉽게 지쳐요. 부탁을 거절하지 못해 손해를 보는 일이 잦아요.' },
  식상: { 과다: '말이 앞서고 일을 벌이기만 하고 마무리가 약해요. 윗사람과 부딪히기 쉬워요.', 부족: '속마음을 잘 표현하지 않아 오해를 사요. 실력에 비해 결과물이 덜 드러나요.' },
  재성: { 과다: '욕심이 앞서 무리하게 벌이다 지쳐요. 돈은 들어와도 몸과 마음이 먼저 상하기 쉬워요.', 부족: '돈 관리와 현실 감각이 약한 편이에요. 들어온 돈이 어디로 갔는지 모르는 일이 생겨요.' },
  관성: { 과다: '스트레스와 압박을 많이 받는 구조예요. 남의 눈치를 보다가 내 몫을 놓치기 쉬워요.', 부족: '규칙과 마감에 약해요. 책임질 일을 미루면 들어온 기회가 날아가요.' },
  인성: { 과다: '생각만 많고 실행이 늦어요. 남에게 기대는 습관이 생기기 쉬워요.', 부족: '쉬는 법을 몰라 번아웃이 오기 쉬워요. 도와줄 사람이 적다고 느끼기 쉬워요.' },
};
const FIX = {
  목: '새로 배우고 시작하는 일에 힘을 쓰세요. 아침 시간을 쓰고, 걷기와 숲 산책이 기운을 올려 줘요. 사람을 키우고 가르치는 역할도 잘 맞아요.',
  화: '나를 드러내고 알리는 일에 힘을 쓰세요. 사람을 자주 만나고, 땀 나는 운동으로 기운을 올리세요. 어둡고 닫힌 공간보다 밝은 곳이 맞아요.',
  토: '루틴과 기록이 운을 지켜 줘요. 저축처럼 차곡차곡 쌓는 자산이 맞고, 약속을 지키는 사람으로 인정받을수록 일이 풀려요.',
  금: '정리하고 끊는 게 답이에요. 기준을 세우고, 불필요한 관계와 지출을 줄이세요. 중요한 약속과 계약은 꼭 문서로 남기세요.',
  수: '공부와 정보 수집이 운을 열어 줘요. 잠을 충분히 자고, 혼자 생각하는 시간을 따로 두세요. 고집보다 흐름을 타는 쪽이 이겨요.',
};
const STRENGTH = {
  신강: s => `기운이 센 사주예요(강약 점수 ${s}). 밀어붙이는 힘은 충분해서, 그 힘을 어디에 쓰느냐가 관건이에요.`,
  신약: s => `기운이 약한 사주예요(강약 점수 ${s}). 혼자 다 하려 하면 무너지기 쉬워서, 사람과 환경의 도움을 받는 게 이기는 길이에요.`,
  중화: s => `기운이 한쪽으로 치우치지 않은 균형형이에요(강약 점수 ${s}). 큰 기복은 적지만, 운이 올 때 확실히 잡아야 차이가 나요.`,
};

/** 앞으로 n해의 세운. 해는 입춘에 바뀌므로 '○○년(입춘부터)' 기준 */
function years(f, from, n) {
  const items = POS.filter(k => f.pillars[k]).map(k => ({ pos: k, gan: f.pillars[k].ganzhi[0], zhi: f.pillars[k].ganzhi[1] }));
  const day = f.dayStem.hanja, out = [];
  for (let y = from; y < from + n; y++) {
    const g = GAN[(y - 4) % 10], z = ZHI[(y - 4) % 12];
    const st = fitOf(EL[stemEl(g)], f.yongsin), bt = fitOf(EL[branchEl(z)], f.yongsin);
    const dr = relationsWith({ pos: '세운', gan: g, zhi: z }, items).filter(r => r.b === 'day' && !/천간/.test(r.type));
    const rel = dr.some(r => r.type === '충') ? 'chung' : dr.some(r => r.type === '형' || r.type === '자형') ? 'hyeong' : dr.some(r => /합/.test(r.type)) ? 'hap' : null;
    const score = FIT[st.level] + FIT[bt.level] / 2 + (rel === 'hap' ? 1 : rel === 'chung' ? -2 : rel === 'hyeong' ? -1 : 0);
    out.push({ y, ko: koGZ(g + z), stem: st.level, branch: bt.level, rel, score, groups: [groupOf(sipsinOf(day, g)), groupOf(sipsinOf(day, mainStem(z)))] });
  }
  return out;
}
const yl = x => `${x.y}년(${x.ko}년)`;
const why = x => `천간 ${x.stem}·지지 ${x.branch}${x.rel === 'hap' ? '·일지와 합' : x.rel === 'chung' ? '·일지와 충' : x.rel === 'hyeong' ? '·일지와 형' : ''}`;

/**
 * f: extractFeatures 결과. topic: love|money|work|year|life. now: 기준 시각.
 * 반환: { src:'honest', title, sections:[{ b, t, v, q, fb, k }] }
 */
export function honestChapter(f, { topic = 'life', now = new Date() } = {}) {
  const who = f.name ? `${f.name}님` : '당신', sec = [], add = (k, b, t) => sec.push({ b, t, v: '중립', q: 0, fb: 0, k: 'honest.' + k });
  const yb = f.yongsin.eokbu, st = f.strength, thisYear = now.getUTCFullYear();

  // 1) 한 줄 결론
  add('core', `강약 점수 ${st.score} · ${st.label} · 용신 ${yb.element}(${yb.group}) · 희신 ${yb.heeElement}(${yb.heeGroup})`,
    `결론부터 말할게요. ${who} 사주는 ${STRENGTH[st.label](st.score)}\n\n${who}을 돕는 기운은 ${yb.element}(${yb.group})이고, 그다음이 ${yb.heeElement}(${yb.heeGroup})예요. 이 두 기운이 들어오는 해와 달에는 일이 풀리고, 반대 기운이 들어오면 힘이 들어요.`);

  // 2) 좋은 점
  const good = [GOOD[f.dominant.sipsin], f.second && f.second.group !== f.dominant.group ? GOOD[f.second.sipsin] : ''].filter(Boolean);
  if (f.sinsal?.cheoneul?.has) good.push('천을귀인이 있어서 막힐 때 도와주는 사람이 나타나는 운이에요.');
  add('good', `주도 십신 ${f.dominant.sipsin} ${f.dominant.pct}%${f.second ? ` · 2위 ${f.second.sipsin} ${f.second.pct}%` : ''}${f.sinsal?.cheoneul?.has ? ' · 천을귀인 있음' : ''}`,
    `좋은 점부터요. ${good.join('\n\n')}`);

  // 3) 나쁜 점
  const levels = Object.entries(f.groups).filter(([, g]) => g.level !== '적정').sort((a, b) => Math.abs(b[1].pct - 20) - Math.abs(a[1].pct - 20)).slice(0, 2);
  const bad = levels.map(([g, v]) => BAD[g][v.level]);
  if (f.spouse.palace === 'chung') bad.push('배우자 자리(일지)가 충을 맞고 있어요. 가까운 관계에서 부딪힘이 잦고, 이사나 이직 같은 변동도 많은 편이에요.');
  else if (f.spouse.palace === 'hyeong') bad.push('배우자 자리(일지)에 형이 걸려 있어요. 가까운 사람과 신경전이 생기기 쉬워요.');
  if (!bad.length) bad.push('오행이 크게 넘치거나 비는 곳은 없어요. 대신 뚜렷한 무기도 약해서, 운이 들어올 때 한 분야에 집중하지 않으면 평범하게 흘러가기 쉬워요.');
  add('bad', levels.length ? levels.map(([g, v]) => `${g} ${v.pct}% ${v.level}`).join(' · ') + (f.spouse.palace === 'chung' || f.spouse.palace === 'hyeong' ? ` · 일지 ${f.spouse.palace === 'chung' ? '충' : '형'}` : '') : '십신군 모두 적정',
    `이제 약한 점이에요. 듣기 불편해도 알고 있어야 피할 수 있어요.\n\n${bad.join('\n\n')}`);

  // 4) 지금 대운
  const dl = f.daeun?.list || [], ci = f.daeun?.currentIndex ?? -1, cur = dl[ci], next = dl[ci + 1];
  if (cur) {
    const lv = FIT[cur.fitLevel] + FIT[cur.branchFitLevel] / 2;
    const now1 = lv >= 1.5 ? '나를 돕는 운이에요. 미뤄 둔 일을 밀어붙여도 되는 시기예요.' : lv <= -1 ? '나와 잘 맞지 않는 운이라 힘이 많이 들어요. 크게 벌리지 말고 실력과 돈을 쌓아 두는 시기예요.' : '좋고 나쁨이 섞인 무난한 운이에요. 큰 행운도 큰 위기도 아니라서, 꾸준함이 결과를 만들어요.';
    let t = `지금 대운은 ${cur.startYear}~${cur.endYear}년 ${cur.ko} 대운이에요. ${now1}`;
    if (next) {
      const nl = FIT[next.fitLevel] + FIT[next.branchFitLevel] / 2;
      t += nl > lv ? `\n\n${next.startYear}년부터 ${next.ko} 대운으로 바뀌면서 흐름이 좋아져요. 큰 결정은 그때를 목표로 준비하세요.`
        : nl < lv ? `\n\n${next.startYear}년부터 ${next.ko} 대운으로 바뀌면 힘이 더 드는 시기가 와요. 그 전에 기반을 다져 두세요.`
        : `\n\n${next.startYear}년에 ${next.ko} 대운으로 바뀌어도 흐름은 비슷해요. 지금 방식을 꾸준히 이어 가면 돼요.`;
    }
    add('daeun', `대운 ${cur.ko}(${cur.startYear}~${cur.endYear}) 천간 ${cur.fitLevel}·지지 ${cur.branchFitLevel}${next ? ` → 다음 ${next.ko}(${next.startYear}~) 천간 ${next.fitLevel}·지지 ${next.branchFitLevel}` : ''}`, t);
  }

  // 5) 언제 풀리나: 돈·사람(연애 주제면 인연)
  const ys = years(f, thisYear, 10), first = p => ys.find(p);
  const money = first(x => x.score >= 1.5 && x.groups.some(g => g === '재성' || g === '식상')) || first(x => x.score >= 2);
  const people = first(x => x.score >= 1 && (x.rel === 'hap' || x.groups.some(g => g === yb.group || g === yb.heeGroup)));
  const spouseG = f.spouse.group, love = spouseG && first(x => x.score >= 0.5 && (x.rel === 'hap' || x.groups.includes(spouseG)));
  const lines = [], basis = [];
  const moneyT = money ? `돈 문제는 ${yl(money)}에 풀리기 시작해요. 이 해에는 ${money.groups.includes('재성') ? '재물 기운' : '일해서 버는 기운'}이 나를 돕는 쪽으로 들어와요. 그 전까지는 새 투자보다 빚 정리와 지출 줄이기가 먼저예요.`
    : '앞으로 10년 안에 돈이 저절로 크게 풀리는 해는 뚜렷하지 않아요. 한 번에 크게 버는 길보다 월급, 저축, 실력처럼 꾸준히 쌓는 길이 맞는 사주예요.';
  const peopleT = people ? `사람 문제는 ${yl(people)}에 풀려요. ${people.rel === 'hap' ? '내 자리(일지)와 합이 들어와서 사이가 가까워지고 화해가 쉬워지는 해예요.' : '나를 돕는 기운이 들어와서 좋은 사람을 만나고 도움받기 쉬운 해예요.'} 서운한 관계가 있다면 이 해에 먼저 연락하세요.`
    : '앞으로 10년 안에 사람 운이 크게 트이는 해는 뚜렷하지 않아요. 넓게 사귀기보다 지금 곁에 있는 몇 사람을 깊게 챙기는 쪽이 맞아요.';
  if (money) basis.push(`돈 ${money.y} ${why(money)}`); if (people) basis.push(`사람 ${people.y} ${why(people)}`);
  if (topic === 'love') {
    const loveT = love ? `인연 문제는 ${yl(love)}이 열쇠예요. ${love.rel === 'hap' ? '배우자 자리와 합이 들어오는 해라 만남이나 관계 진전이 생기기 쉬워요.' : '배우자를 뜻하는 기운이 들어오는 해라 인연이 움직여요.'} 이 해에는 소개, 모임처럼 사람 만나는 자리를 일부러 늘리세요.`
      : '앞으로 10년 안에 인연이 저절로 오는 해는 뚜렷하지 않아요. 기다리기보다 내가 먼저 움직여야 만나는 사주예요.';
    if (love) basis.push(`인연 ${love.y} ${why(love)}`);
    lines.push(loveT, peopleT, moneyT);
  } else if (topic === 'money') lines.push(moneyT, peopleT);
  else lines.push(peopleT, moneyT);
  add('when', basis.join(' · ') || `${thisYear}~${thisYear + 9}년 세운`, lines.join('\n\n'));

  // 6) 조심할 때
  const care = ys.filter(x => x.score <= -1.5 || x.rel === 'chung').slice(0, 4);
  const kind = x => (x.rel === 'chung' ? 'chung' : x.rel === 'hyeong' ? 'hyeong' : 'gi'), careT = [];
  const CARE = {   // 같은 종류의 해는 한 문단으로 묶는다
    chung: ys2 => `${ys2}에는 내 자리(일지)와 충이 들어와요. 이사, 이직, 이별처럼 크게 흔들리는 일이 생기기 쉬워요. 큰 계약과 이사는 서두르지 말고, 건강검진과 운전도 조심하세요.`,
    hyeong: ys2 => `${ys2}에는 형이 걸려요. 말다툼, 법적 문제, 서류 실수를 조심하세요.`,
    gi: ys2 => `${ys2}에는 나와 맞지 않는 기운이 들어와요. 확장보다 지키기가 답이에요. 투자, 보증, 동업은 피하고 고정 지출부터 줄이세요.`,
  };
  for (const k of ['chung', 'hyeong', 'gi']) { const g = care.filter(x => kind(x) === k); if (g.length) careT.push(CARE[k](g.map(yl).join(', '))); }
  if (!careT.length) careT.push('앞으로 10년 안에 크게 흔들리는 해는 뚜렷하지 않아요. 대신 방심하면 작은 손해가 쌓이니, 매년 지출과 건강을 한 번씩 점검하세요.');
  add('care', care.length ? care.map(x => `${x.y} ${why(x)}`).join(' · ') : `${thisYear}~${thisYear + 9}년 세운 기신·충 없음`, `조심할 때는 이래요.\n\n${careT.join('\n\n')}`);

  // 7) 2027년 달별
  const ms = f.months || [];
  if (ms.length) {
    const goodM = ms.filter(m => m.tone === 'good').slice(0, 3), careM = ms.filter(m => m.tone === 'care').slice(0, 3), ml = m => `${m.label}(${m.ko}월)`;
    const t = [goodM.length ? `2027년에 밀어붙일 달은 ${goodM.map(ml).join(', ')}이에요. 중요한 약속, 면접, 고백, 계약은 이때 잡으세요.` : '2027년에 특별히 앞서는 달은 없어요. 달보다 준비 상태가 결과를 정하는 해예요.',
      careM.length ? `조심할 달은 ${careM.map(ml).join(', ')}이에요. 이때는 새 일을 벌이지 말고, 말과 돈을 아끼세요.` : '크게 조심할 달은 없어요.'].join('\n\n');
    add('months', `2027 월운 good ${goodM.map(m => m.ko).join('·') || '없음'} / care ${careM.map(m => m.ko).join('·') || '없음'}`, t);
  }

  // 8) 피해 가는 법
  add('fix', `용신 ${yb.element} · 희신 ${yb.heeElement}`, `나쁜 운을 피하고 좋은 운을 키우는 방법이에요.\n\n${FIX[yb.element]}\n\n${yb.heeElement !== yb.element ? `보조로는 ${yb.heeElement} 기운을 챙기세요. ${FIX[yb.heeElement].split('. ')[0]}.` : ''}`.trim());

  return { src: 'honest', title: '솔직한 총평: 좋은 점·나쁜 점·풀리는 때', sections: sec };
}
