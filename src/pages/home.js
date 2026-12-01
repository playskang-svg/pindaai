// 홈(/): 첫 화면은 AI 사주 선생님 고르기(연애·재회·궁합·재물·직업·평생·2027·관계·진로), 아래에 무료 내 타고난 기질 카드·일주 도감·궁합 초대
import { BRAND, BRAND_EN } from '../brand.js';
import { characters, stems } from '../ilju/data.js';
import { page, esc, birthForm, SITE, DISCLAIMER, AI_NOTE } from './layout.js';
import { charCard } from './ilju.js';
import { TEACHERS, SELLERS, TODAY, PACKAGE, TOJEONG, PERSONA_CATS, teacherCard, teacherName, teacherPhotoS, won } from './teachers.js';
import { HERO_HEAD, HERO_NOW_HEAD, heroSky, heroVideo, heroTitle, heroOrbit, heroNow, skyNow, pillarInfo } from './hero.js';   // 히어로 v2: 진입 연출·선생님 회전목마(docs/revamp/HERO-FX.md)
import { croOf, seasonBanner, categoryIntro, homeHero, fillCopy, IPCHUN_2027 } from './cro.js';
import { ddiFortune } from '../ddi.js';
import { seoTitle, orgLd, ogHome } from './seo.js';   // 검색용 제목·조직 정보(Organization)·공유 그림   // 결제 전환 카피(docs/revamp/CRO.md): 없으면 기존 문구

export const HOME_FAQ = [
  ['AI 사주 선생님은 누구인가요?', '주제마다 다른 AI 선생님이에요. 실제 인물이 아니고 상담 경력이나 이력도 없습니다. 사주 풀이는 만세력으로 계산한 내 사주에 맞춰 미리 써 둔 글을 엮어 만들고, 장마다 어떤 글자와 점수를 근거로 풀이했는지 함께 보여 드려요.'],
  ['무료로 어디까지 볼 수 있나요?', '선생님 페이지에서 이름과 생년월일을 넣으면 로그인 없이 내 사주팔자와 오행, 첫 풀이 전체, 나머지 풀이의 제목을 볼 수 있어요. 내 타고난 기질 카드와 일주 도감도 무료이고, 일광도령의 오늘의 운세는 로그인하면 무료예요.'],
  ['태어난 시간을 몰라도 볼 수 있나요?', '네. 시간을 모르면 시주를 빼고 연·월·일 세 기둥으로 풀이해요. 타고난 기질은 태어난 날짜로 정해집니다. 다만 밤 11시 이후에 태어났다면 보는 방법에 따라 일주가 달라질 수 있어요.'],
  ['입력한 생년월일은 저장되나요?', '무료 미리보기와 기질 카드는 계산에만 쓰고 서버에 저장하지 않아요. 편의를 위해 이 브라우저에만 기억해 두며 언제든 지울 수 있어요. 사주 풀이를 구매하면 다시 볼 수 있도록 재열람 기간 동안만 보관합니다.'],
  ['궁합 초대는 어떻게 하나요?', '내 타고난 기질 카드에서 "궁합 초대" 버튼을 누르면 초대 링크가 만들어져요. 링크를 받은 사람이 생년월일을 넣으면 두 기질의 케미 카드를 함께 볼 수 있어요. 초대 링크에는 내 일주와 별명만 담기고 생년월일은 담기지 않아요.'],
  ['예전에 쓰던 사주 질문 기능은 어디에 있나요?', '사주 질문하기(/ask)에서 그대로 쓸 수 있어요. 가지고 계신 질문권과 대화 기록도 그대로예요.'],
];

export function renderHome(opts = {}) {
  const origin = opts.origin || SITE;
  const title = seoTitle('home') || BRAND + ' - AI 사주 선생님: 연애·재회·궁합·재물·직업·평생·2027 신년운세';   // 핵심 키워드를 앞에(content/seo/teachers.json)
  const description = '고민에 맞는 AI 사주 선생님을 골라 보세요. 이름과 생년월일만 넣으면 사주팔자와 오행을 무료로 미리 볼 수 있어요. 내 타고난 기질 카드, 60갑자 일주 도감, 궁합 초대도 무료입니다.';
  const featured = stems.map(st => characters.find(c => c.si === st.index && !c.provisional) || characters.find(c => c.si === st.index));
  // 카드 한 줄: 그 인물이 겨냥하는 간절함을 읽는 사람 말로 옮긴 큰 제목(카피의 hero.title). 카피가 없으면 기존 주제
  const hh = homeHero(), card = t => teacherCard(t, String(croOf(t).hero?.title || '').replace(/\s*\n\s*/g, ' '));
  const intros = PERSONA_CATS.map((c, i) => [c, categoryIntro(c), i]).filter(x => x[1].desc);
  // 히어로 v2: 제목은 한 글자씩, 그 아래 선생님 사진 회전목마(주제별 대표 선생님 + 토정대사)
  const ht = heroTitle(hh.title || '어떤 고민으로 오셨나요? 선생님을 골라 보세요');
  const orbit = heroOrbit([...TEACHERS, TOJEONG].map(t => ({ href: t === TOJEONG ? '/tojeong' : '/t/' + t.id, img: teacherPhotoS(t), name: teacherName(t), cat: t.cat })));
  // 첫 화면 '지금 이 순간의 만세력'(2026-12-01): 요청 시각의 네 기둥과 그날 문구. 카피(homeHero.now)가 없으면 아래 예전 히어로를 그대로 쓴다
  const N = hh.now && ['pool', 'lead', 'done', 'back', 'say', 'coach', 'err', 'rel', 'cta', 'alt'].every(k => Array.isArray(hh.now[k]) && hh.now[k].length) ? hh.now : null, now = opts.now || new Date(), sky = N ? skyNow(now.getTime()) : null;
  // 훅 띠(홈만): 띠별 오늘의 운세에서 점수가 가장 높은 띠. 동점이면 둘까지 적고 '등'을 붙인다. 정적 사본(opts.staticCopy)에는 고정 문구를 둔다
  const best = N ? (it => { const mx = Math.max(...it.map(x => x.score)), b = it.filter(x => x.score === mx); return b.slice(0, 2).map(x => x.name).join('·') + (b.length > 2 ? ' 등' : ''); })(ddiFortune(now).items) : '';
  const hookText = N ? fillCopy(N.hook, { dKo: pillarInfo(sky.day).nm, best }) : '';
  const hook = hookText && !opts.staticCopy ? { href: '/today?utm_source=site&amp;utm_medium=hookbar', html: `${esc(hookText)} <b>${esc(N.hookCta)}</b>` } : null;
  const hero = N ? `<section class="hero hv hv-home nw" data-hero data-nw aria-label="지금 이 순간의 만세력">${heroSky(heroVideo())}${heroNow({ sky, copy: N, fill: fillCopy, names: characters.map(c => [c.name, c.id]), n: SELLERS.length + (TODAY ? 1 : 0), trust: N.trust || hh.trustLine, ipchun: IPCHUN_2027 })}</section>`
    : `<section class="hero hv hv-home" data-hero style="${ht.vars}">${heroSky(heroVideo())}<p class="eyebrow">${esc(hh.ribbon || 'AI 사주 선생님')}</p>
<h1 data-hv-title>${ht.html}</h1>
${orbit}
<p class="lead">${esc(hh.subtitle || '주제마다 다른 AI 사주 선생님이 내 사주를 근거와 함께 풀어 드려요. 사주팔자와 오행 미리보기는 로그인 없이 무료예요.')}</p>${hh.primary ? `
<p class="hero-cta"><a class="btn" href="/t/lifetime#start">${esc(hh.primary)}</a>${hh.secondary ? `<a class="btn ghost" href="/t">${esc(hh.secondary)}</a>` : ''}</p>` : ''}${hh.trustLine ? `
<p class="hero-trust">${esc(hh.trustLine)}</p>` : ''}
<div class="cats">${[...TEACHERS, TOJEONG].map(t => `<a href="${t === TOJEONG ? '/tojeong' : '/t/' + t.id}">${esc(t.cat)}</a>`).join('')}</div></section>`;
  const body = `${hero}
${seasonBanner()}
<section><h2>선생님 고르기</h2><div class="tgrid">${[...TEACHERS, TOJEONG].map(card).join('')}</div>${intros.length ? `
<ul class="cat-list">${intros.map(([c, x, i]) => `<li><a href="/t#c${i + 1}"><b>${esc(x.title || c)}</b><span>${esc(x.desc)}</span></a></li>`).join('')}</ul>` : ''}
<p class="note" style="margin-top:10px">선생님은 모두 AI 사주 선생님이에요. <a href="/t">선생님 전체 보기</a> · <a href="/t/${PACKAGE.id}">${esc(PACKAGE.name)}</a></p></section>

<section class="panel"><h2>무료로 먼저 만나 보기</h2><div class="tgrid">${teacherCard(TODAY)}</div>
<p class="note" style="margin-top:8px">일광도령의 오늘의 운세와 내 타고난 기질은 로그인하면 무료예요.</p></section>

<section class="panel" id="me"><h2>무료 · 내 타고난 기질 카드</h2>
<p>태어난 날이 정해 준 60가지 설화 기질 가운데 나는 누구일까요? 가입 없이 바로 카드로 받아 보세요.</p>
${birthForm({ auto: true, idp: 'h' })}</section>

<section><h2>도감에서 만나는 기질</h2>
<p>천간 10가지가 호칭과 말투를, 지지 12가지가 시간과 동물을 정해 60명이 모두 달라요.</p>
<div class="grid">${featured.map(c => charCard(c)).join('')}</div>
<p style="margin-top:12px"><a class="btn ghost" href="/ilju">일주 도감 60명 전체 보기</a></p></section>

<section class="panel"><h2>두 기질의 케미, 궁합 초대</h2>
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
    orgLd(origin),   // Organization: 이름·주소·로고·인스타그램
    { '@type': 'WebSite', '@id': origin + '/#website', name: BRAND_EN, alternateName: [BRAND, '사주핀다', '핀다AI', '핀다 사주'], url: origin + '/', description: 'AI 사주 선생님과 60갑자 타고난 기질, 만세력 기반 사주·궁합', inLanguage: 'ko-KR', publisher: { '@id': origin + '/#organization' } },
    { '@type': 'WebApplication', name: BRAND + ' 사주팔자·타고난 기질 카드', url: origin + '/', applicationCategory: 'LifestyleApplication', operatingSystem: 'All', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } },
    { '@type': 'FAQPage', mainEntity: HOME_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] }];
  return page({ title, description, path: '/', origin, active: '/', body, ld, ads: true, inlineHead: N ? HERO_NOW_HEAD : HERO_HEAD, hook, ogImage: ogHome(origin),
    keywords: [BRAND, 'AI 사주', '사주 선생님', '연애운', '재회운', '궁합', '재물운', '직업운', '평생 사주', '2027 신년운세', '타고난 기질', '무료 사주팔자'] });
}
