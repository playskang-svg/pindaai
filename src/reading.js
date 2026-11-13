import { calculateSajuReading, compareDayPillars } from './charts.js';

const PERIOD_LABEL = { day: '오늘', month: '이번 달', year: '올해' };
const THEMES = [
  [/연애|재회|그 사람|썸|결혼|연락|인간관계|관계운/, '관계운', '연락 빈도나 기대가 어긋났다면 상대의 마음을 추측하기보다 서로 편한 방식부터 물어보세요.'],
  [/돈|재물|금전|복권|로또|투자|수입|지출/, '재물운', '예상 수입과 이미 확정된 지출을 따로 적어 보세요. 손실을 감당할 범위를 먼저 정하면 선택이 쉬워져요.'],
  [/시험|합격|면접|공부|학업/, '시험·면접운', '틀린 문제나 답하기 어려웠던 질문 한 가지를 골라 다시 풀어 보세요.'],
  [/이직|직장|직업|취업|일자리|사업|직업운/, '일·이직운', '지금 자리와 다음 선택지를 보수·시간·성장 기회 세 항목으로 비교해 보세요.'],
];
const RELATION_NOTES = {
  비견: '내 기준을 세우고 혼자 할 일과 함께할 일을 나눠보기 좋은 흐름으로 봐요.',
  겁재: '경쟁하거나 양보해야 할 일이 생길 때 먼저 경계와 역할을 정하는 흐름으로 봐요.',
  식신: '익숙한 기술을 반복하고 결과물로 남기는 흐름으로 봐요.',
  상관: '답답한 방식을 바꾸거나 의견을 표현하는 흐름으로 봐요. 말하기 전에 한 번 정리해 보세요.',
  편재: '여러 선택지나 새로운 사람에게 시선이 가는 흐름으로 봐요. 약속의 조건을 확인해 보세요.',
  정재: '예산, 일정, 약속처럼 손에 잡히는 것을 관리하는 흐름으로 봐요.',
  편관: '부담이 큰 일을 작은 단계로 나눠 감당하는 흐름으로 봐요.',
  정관: '절차를 지키고 맡은 일을 끝까지 챙기는 흐름으로 봐요.',
  편인: '익숙한 설명에 질문을 던지고 다른 방법을 살피는 흐름으로 봐요.',
  정인: '자료를 다시 읽거나 조언을 받아 준비를 다지는 흐름으로 봐요.',
};
const FOLLOWUPS = ['오늘의 운세를 봐줘', '이번 달 재물운을 봐줘', '올해 이직운을 봐줘'];
const REFERENCE = '전통 명리의 계산과 정해진 해석 규칙을 적용한 참고용 풀이예요.';
const cleanPerson = value => value && typeof value === 'object' ? Object.fromEntries(
  ['date', 'calendar', 'time'].map(key => [key, typeof value[key] === 'string' ? value[key].slice(0, 30) : '']),
) : null;

function birthInQuestion(question) {
  const match = question.match(/(?<!\d)(\d{4})\s*(?:년\s*|[-./])\s*(\d{1,2})\s*(?:월\s*|[-./])\s*(\d{1,2})(?!\d)\s*일?/);
  if (!match) return null;
  const calendar = question.slice(Math.max(0, match.index - 18), match.index);
  const clock = question.slice(match.index + match[0].length).match(/^\s*(오전|오후)?\s*(\d{1,2})(?::(\d{2})|\s*시(?:\s*(\d{1,2})\s*분)?)/);
  const clockHour = Number(clock?.[2]);
  const hour = clock?.[1] ? (clockHour % 12) + (clock[1] === '오후' ? 12 : 0) : clockHour;
  const time = clock && (!clock[1] || (clockHour >= 1 && clockHour <= 12))
    ? `${hour}:${(clock[3] || clock[4] || '0').padStart(2, '0')}` : '';
  return {
    date: match.slice(1).join('-'),
    calendar: /음력/.test(calendar) ? (/윤/.test(calendar) ? '음력(윤달)' : '음력') : '양력',
    time,
  };
}

function compatibility(mine, other) {
  const relations = compareDayPillars(mine.dayPillar, other.dayPillar);
  let advice = '서로 편한 연락 빈도와 갈등이 생겼을 때 쉬어갈 시간을 먼저 맞춰 보세요.';
  if (relations.some(relation => /충|형|파|해/.test(relation))) {
    advice = '전통 명리에서는 이런 조합을 서로 속도나 기준이 다를 수 있는 관계로 읽어요. 의견이 엇갈릴 때 각자 필요한 것을 한 문장으로 말해 보세요.';
  } else if (relations.some(relation => /합/.test(relation))) {
    advice = '전통 명리에서 합은 호흡을 맞추기 쉬운 면을 살필 때 참고해요. 실제로 두 사람이 편했던 상황을 하나 떠올려 공통점을 찾아보세요.';
  }
  return {
    reply: [
      '**일주로 보는 궁합**',
      `• 내 일주 ${mine.pillars[2]} · 상대 일주 ${other.pillars[2]}`,
      `• 일주 사이의 관계 ${relations.length ? relations.join(', ') : '이 기준에서 두드러지는 합·충 등이 없어요.'}`,
      advice,
      `생년월일에서 구한 두 사람의 일주를 비교했어요. ${REFERENCE}`,
    ].join('\n\n'),
    followups: FOLLOWUPS,
  };
}

export function readFortune({ profile, partner, question, now = new Date() }) {
  const isCompatibility = /궁합/.test(question);
  const theme = THEMES.find(([pattern]) => pattern.test(question));
  const supportedTopic = theme || /사주|운세|만세력|오행|일주/.test(question);
  const unsupportedPeriod = /내일|다음\s*(주|달|해)|이번\s*주|내년|지난\s*(주|달|해)|몇\s*월|언제|행운의\s*(날|색|숫자)/.test(question);
  if (!isCompatibility && (!supportedTopic || unsupportedPeriod || /꿈\s*해몽|타로|점성술|자미두수|주역|베딕/.test(question))) {
    return { error: 'unsupported_reading' };
  }
  const birth = birthInQuestion(question) || profile;
  if (!birth?.date) return { error: 'birth_required' };
  const mine = calculateSajuReading(birth, now);
  if (!mine) return { error: 'invalid_birth' };
  if (isCompatibility) {
    const other = partner?.date && calculateSajuReading(partner, now);
    if (!other) return { error: partner?.date ? 'invalid_partner_birth' : 'partner_birth_required' };
    return compatibility(mine, other);
  }

  const period = /오늘/.test(question) ? 'day' : /올해|금년/.test(question) ? 'year' : 'month';
  const { pillar, relation } = mine.period[period];
  const [, title, action] = theme || [null, '사주 운세', '이번에 집중할 일 하나를 골라 마무리할 기준을 적어 보세요.'];
  const labels = ['연주', '월주', '일주', '시주'];
  const chart = mine.pillars.map((value, index) => `${labels[index]} ${value}`).join(' · ');
  return {
    reply: [
      `**${PERIOD_LABEL[period]} ${title}**`,
      `**${relation}** · ${RELATION_NOTES[relation]}`,
      action,
      `**만세력 근거**\n• ${chart}\n• 일간 오행 ${mine.element} · ${PERIOD_LABEL[period]} 간지 ${pillar}\n${mine.hasTime ? '' : '• 태어난 시간을 몰라 시주는 생략했어요.\n'}${REFERENCE}`,
    ].join('\n\n'),
    followups: FOLLOWUPS.filter(text => text !== question),
  };
}

export function consultation(body, savedProfile) {
  const message = Array.isArray(body?.messages) && body.messages.at(-1);
  const question = typeof message?.content === 'string' && message.content.trim();
  if (message?.role !== 'user' || !question || question.length > 2000) {
    return { status: 400, data: { error: 'invalid_question' } };
  }
  const profile = cleanPerson(body.profile);
  const previousBirth = () => body.messages.slice(-20, -1).reverse()
    .filter(item => item?.role === 'user' && typeof item.content === 'string')
    .map(item => birthInQuestion(item.content.slice(0, 2000))).find(Boolean);
  const data = readFortune({
    question,
    profile: profile?.date ? profile : cleanPerson(savedProfile) || previousBirth(),
    partner: cleanPerson(body.partner),
  });
  return { status: data.error ? 422 : 200, data };
}
