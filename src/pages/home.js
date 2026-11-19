// 새 홈(/): 생년월일 → 로그인 없이 '내 일주 캐릭터 카드' → 이미지 저장·공유 → 궁합 초대
import { characters, stems } from '../ilju/data.js';
import { page, esc, birthForm, SITE, DISCLAIMER, AI_NOTE } from './layout.js';
import { charCard } from './ilju.js';

export const HOME_FAQ = [
  ['일주 캐릭터가 무엇인가요?', '태어난 날의 간지를 일주라고 하고, 일주는 모두 60가지예요. 핀다 일주 도감은 60가지 일주를 60명의 설화풍 캐릭터로 풀었어요. 생년월일을 넣으면 그중 내 일주에 해당하는 캐릭터를 보여드려요. 캐릭터와 그림은 AI로 생성한 가상 캐릭터예요.'],
  ['태어난 시간을 몰라도 볼 수 있나요?', '네. 일주는 태어난 날짜로 정해져서 시간을 몰라도 캐릭터를 확인할 수 있어요. 다만 밤 11시 이후에 태어났다면 보는 방법에 따라 일주가 달라질 수 있어요.'],
  ['입력한 생년월일은 저장되나요?', '서버에는 저장하지 않고 계산에만 써요. 다시 방문했을 때 편하도록 이 브라우저에만 기억해 두며, 카드 아래 "입력 정보 지우기"로 언제든 지울 수 있어요.'],
  ['궁합 초대는 어떻게 하나요?', '내 캐릭터 카드에서 "궁합 초대" 버튼을 누르면 초대 링크가 만들어져요. 링크를 받은 사람이 생년월일을 넣으면 두 캐릭터의 케미 카드를 함께 볼 수 있어요. 초대 링크에는 내 일주와 별명만 담기고 생년월일은 담기지 않아요.'],
  ['예전에 쓰던 사주 질문 기능은 어디에 있나요?', '사주 질문하기(/ask)에서 그대로 쓸 수 있어요. 가지고 계신 질문권과 대화 기록도 그대로예요.'],
];

export function renderHome(opts = {}) {
  const origin = opts.origin || SITE;
  const title = '핀다AI - 생년월일로 보는 내 일주 캐릭터 카드·무료 사주·궁합';
  const description = '생년월일만 넣으면 로그인 없이 내 일주 캐릭터 카드가 바로 나와요. 60갑자 일주 캐릭터 60명, 오행 분포, 한 줄 처방, 친구·연인과 보는 궁합 초대까지 무료로 확인하세요.';
  const featured = stems.map(st => characters.find(c => c.si === st.index && !c.provisional) || characters.find(c => c.si === st.index));
  const body = `<section class="hero"><p class="eyebrow">핀다 일주 도감 · 60갑자 캐릭터</p>
<h1>생년월일만 넣으면 나오는 내 일주 캐릭터</h1>
<p class="lead">태어난 날이 정해 준 60명의 설화 캐릭터 가운데 나는 누구일까요? 가입 없이 바로 카드로 받아 보세요.</p>
${birthForm({ auto: true, idp: 'h' })}</section>

<section><h2>이렇게 써 보세요</h2><ol class="steps">
<li><b>생년월일 입력</b><br><small>양력·음력 모두 되고, 태어난 시간은 몰라도 돼요.</small></li>
<li><b>내 캐릭터 카드 확인</b><br><small>캐릭터 이름과 별명, 한 줄 처방, 오행 분포를 보여드려요.</small></li>
<li><b>이미지로 저장하고 공유</b><br><small>인스타 스토리 크기(9:16) 카드로 저장할 수 있어요.</small></li>
<li><b>궁합 초대 보내기</b><br><small>친구·연인이 생일을 넣으면 두 캐릭터의 케미 카드가 나와요.</small></li></ol></section>

<section><h2>도감에서 만나는 캐릭터</h2>
<p>천간 10가지가 호칭과 말투를, 지지 12가지가 시간과 동물을 정해 60명이 모두 달라요.</p>
<div class="grid">${featured.map(c => charCard(c)).join('')}</div>
<p style="margin-top:12px"><a class="btn ghost" href="/ilju">일주 도감 60명 전체 보기</a></p></section>

<section class="panel"><h2>두 캐릭터의 케미, 궁합 초대</h2>
<p>초대 링크를 보내면 상대가 자기 생년월일을 넣고, 두 일주 사이의 천간합·지지합·충을 근거로 한 케미 카드를 함께 받아요. 링크에는 내 일주와 별명만 담겨요.</p>
<a class="btn alt" href="/gunghap">💌 궁합 초대 링크 만들기</a></section>

<section class="panel"><h2>사주 질문하기</h2>
<p>오늘의 운세, 이번 달 연애운·재물운처럼 궁금한 것을 물어보던 기존 기능은 그대로 있어요. 가지고 계신 질문권과 대화 기록도 그대로 쓸 수 있어요.</p>
<a class="btn ghost" href="/ask">사주 질문하러 가기</a>
<p class="hint" style="margin-top:10px"><a href="/blog/">블로그에서 사주·궁합 글 읽기</a></p></section>

<section class="faq"><h2>자주 묻는 질문</h2>
${HOME_FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}</section>
<p class="note">${DISCLAIMER} ${AI_NOTE}</p>`;
  const ld = [{ '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', '@id': origin + '/#website', name: 'PindaAI', alternateName: ['핀다AI', '사주핀다', '핀다 사주'], url: origin + '/', description: '60갑자 일주 캐릭터 카드와 만세력 기반 무료 사주·궁합', inLanguage: 'ko-KR' },
    { '@type': 'WebApplication', name: '핀다AI 일주 캐릭터 카드', url: origin + '/', applicationCategory: 'LifestyleApplication', operatingSystem: 'All', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } },
    { '@type': 'FAQPage', mainEntity: HOME_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] }];
  return page({ title, description, path: '/', origin, active: '/', body, ld, ads: true,
    keywords: ['핀다AI', 'PindaAI', '일주 캐릭터', '내 일주 확인', '무료 사주', '일주 궁합', '60갑자', '만세력', '오행 분포', '궁합 초대'] });
}
