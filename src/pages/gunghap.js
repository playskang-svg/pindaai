// 궁합 초대: /gunghap (초대 링크 만들기), /g/<token> (초대받은 사람), /g/<token>?with=<token> (두 기질 케미 결과)
// 초대 링크에는 초대자의 일주·성별·별명만 서명해 담는다. 생년월일은 서버·링크 어디에도 남기지 않는다.
import { BRAND } from '../brand.js';
import { page, esc, birthForm, paletteStyle, artSrc, thumbSrc, SITE, DISCLAIMER, artImg } from './layout.js';
import { charCard, OG_VERSION } from './ilju.js';
import { teacherLinks } from './teachers.js';
import { shareBar } from './share.js';   // 결과 공유 버튼(18차)

const who = (p, fallback) => p.nick ? `${esc(p.nick)}님` : fallback;
const medal = c => `<div style="${paletteStyle(c.palette)}"><a href="/ilju/${c.id}"><img class="avatar" src="${thumbSrc(c)}" alt="${esc(c.name)} (${c.ko}일주 기질)" width="192" height="192" decoding="async"></a>
<b style="font-family:var(--serif)">${esc(c.name)}</b><br><small>${c.ko}일주 ${c.ganji}</small></div>`;

// 두 기질 케미 카드 (서버 렌더용. 브라우저에서 그릴 때는 /js/pinda-card.js 가 같은 모양으로 그림)
export const pairCard = (a, b, chem, names = {}) => `<article class="mycard" data-pair style="${paletteStyle(a.palette)}"><div class="body" style="padding-top:18px">
<p class="ganji">두 기질의 케미</p><h3>${esc(chem.title)}</h3>
<div class="pair" style="margin:14px 0">${medal(a)}<span class="x">×</span>${medal(b)}</div>
<p>${esc(chem.text)}</p><blockquote class="quote">${esc(chem.tip)}</blockquote>
<p class="basis">근거: ${esc(chem.basis)}</p>
<p class="note" style="margin-top:10px">일주(태어난 날)만 비교한 결과예요. ${DISCLAIMER}</p>
${shareBar('pair', { ilju: a.id, partnerIlju: b.id, name: names.a, partnerName: names.b })}</div></article>`;

export function renderGunghap(opts = {}) {
  const origin = opts.origin || SITE;
  const title = '궁합 초대: 두 사람의 타고난 기질의 케미 카드 | ' + BRAND;
  const description = '초대 링크를 보내면 상대가 생년월일을 넣고 두 사람의 타고난 기질의 케미 카드를 함께 받아요. 천간합·지지합·충을 근거로 보여드리고, 링크에는 생년월일이 담기지 않아요.';
  const body = `<p class="crumb"><a href="/">홈</a> › 궁합 초대</p>
<section class="hero" style="--c-main:#b8402d;--c-sub:#fbe9e2;--c-accent:#2f6b4f"><p class="eyebrow">궁합 초대</p><h1>두 기질의 케미, 궁합 초대 보내기</h1>
<p class="lead">내 생년월일로 초대 링크를 만들어 친구·연인에게 보내 보세요. 상대가 생일을 넣으면 두 사람의 타고난 기질의 케미 카드가 나오고, 상대도 자기 기질 카드를 받아요.</p>
${birthForm({ cta: '💌 초대 링크 만들기', endpoint: '/api/gunghap/invite', nick: true, idp: 'g' })}</section>
<section><h2>궁합 초대는 이렇게 진행돼요</h2><ol class="steps">
<li><b>초대 링크 만들기</b><br><small>링크에는 내 일주와 별명만 담겨요. 생년월일은 담기지 않아요.</small></li>
<li><b>카톡·인스타로 보내기</b><br><small>받은 사람은 가입 없이 생년월일만 넣으면 돼요.</small></li>
<li><b>두 기질 케미 카드 확인</b><br><small>두 일주 사이의 천간합·지지합·충을 근거 한 줄로 보여드려요.</small></li></ol></section>
<section class="panel"><h2>일주 궁합, 어디까지 볼 수 있나요</h2>
<p>여기서는 두 사람의 일주(태어난 날의 간지)만 비교해요. 전통 명리에서 합은 호흡을 맞추기 쉬운 면으로, 충은 속도와 기준이 다른 면으로 읽어요. 좋고 나쁨을 가르는 점수가 아니라 서로를 이해하는 실마리로 봐 주세요.</p>
<p><a href="/blog/gunghap-ilju">일주로 보는 궁합 글 읽기</a> · <a href="/ilju">일주 도감 보기</a></p></section>
${teacherLinks(['gunghap', 'love'], '두 사람의 사주 전체를 비교하고 싶다면')}`;
  return page({ title, description, path: '/gunghap', origin, active: '/gunghap', body,
    keywords: ['궁합 초대', '일주 궁합', '무료 궁합', '커플 궁합', '친구 궁합', '천간합', '지지합'],
    ld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: origin + '/gunghap', inLanguage: 'ko-KR' }] });
}

// 초대받은 사람 화면
export function renderInvite(inv, token, opts = {}) {
  const origin = opts.origin || SITE, c = inv.char;
  const name = who(inv, '친구');
  const title = `${inv.nick ? inv.nick + '님이' : '친구가'} 궁합 초대를 보냈어요 | ${BRAND}`;
  const description = `${c.ko}일주 「${c.name}」와 나의 케미는? 생년월일만 넣으면 두 기질의 케미 카드와 내 타고난 기질 카드를 바로 받아요.`;
  const body = `<section class="hero"><p class="eyebrow">💌 궁합 초대가 도착했어요</p>
<h1>${name}의 기질은 「${esc(c.name)}」</h1>
<p class="lead">${c.ko}일주 · ${esc(c.nickname)}</p>
<figure class="figure" style="max-width:340px;margin:14px auto 0"><img ${artImg(c, opts, '(max-width: 700px) 54vw, 340px')} alt="${esc(c.name)} (${c.ko}일주 기질 그림)" width="1024" height="1024" decoding="async"><figcaption>AI로 생성한 가상 인물입니다</figcaption></figure></section>
<section class="panel"><h2>내 생년월일을 넣고 케미 카드 받기</h2>
<p>두 기질의 케미와 내 타고난 기질 카드를 함께 보여드려요. ${name}에게 내 생년월일은 전달되지 않아요.</p>
${birthForm({ cta: '두 기질 케미 보기', endpoint: '/api/gunghap/match', token, nick: true, idp: 'i' })}</section>
<p class="hint"><a href="/ilju/${c.id}">${c.ko}일주 ${esc(c.name)} 도감 보기</a> · <a href="/">초대 없이 내 타고난 기질만 보기</a></p>`;
  return page({ title, description, path: `/g/${token}`, origin, palette: c.palette, active: '/gunghap', body, robots: 'noindex, nofollow',
    ogImage: `${origin}/og/ilju/${c.id}.jpg?v=${OG_VERSION}` });
}

// 두 사람 결과 화면 (초대한 사람에게 결과를 돌려보낼 때 쓰는 주소)
export function renderPair(a, b, chem, opts = {}) {
  const origin = opts.origin || SITE;
  const title = `${a.char.ko}일주 × ${b.char.ko}일주 케미: ${chem.title} | ${BRAND}`;
  const description = `「${a.char.name}」와 「${b.char.name}」의 케미 카드. ${chem.text}`;
  const body = `<section class="hero"><p class="eyebrow">두 기질의 케미 카드</p>
<h1>${who(a, a.char.ko + '일주')} × ${who(b, b.char.ko + '일주')}</h1><p class="lead">${esc(a.char.name)} · ${esc(b.char.name)}</p></section>
${pairCard(a.char, b.char, chem, { a: a.nick, b: b.nick })}
${teacherLinks(['gunghap', 'love', 'reunion'], '두 사람 이야기를 더 깊이 보고 싶다면')}
<section style="margin-top:22px"><h2>두 기질 도감</h2><div class="grid">${charCard(a.char)}${charCard(b.char)}</div></section>
<section class="panel"><h2>나도 내 타고난 기질 카드 받기</h2>${birthForm({ idp: 'p' })}</section>`;
  return page({ title, description, path: '/g/', origin, palette: a.char.palette, active: '/gunghap', body, robots: 'noindex, nofollow' });
}

export function renderInviteInvalid(opts = {}) {
  const body = `<section class="hero"><p class="eyebrow">궁합 초대</p><h1>초대 링크를 확인할 수 없어요</h1>
<p class="lead">링크가 잘렸거나 잘못 복사됐을 수 있어요. 보낸 분께 링크를 다시 받아 보거나, 아래에서 내 타고난 기질부터 확인해 보세요.</p>
<p style="margin-top:14px"><a class="btn" href="/">내 타고난 기질 카드 보기</a></p><p style="margin-top:8px"><a class="btn ghost" href="/gunghap">궁합 초대 링크 만들기</a></p></section>`;
  return page({ title: '초대 링크를 확인할 수 없어요 | ' + BRAND, description: '궁합 초대 링크를 다시 확인해 주세요.', path: '/gunghap', origin: opts.origin || SITE, active: '/gunghap', body, robots: 'noindex, nofollow' });
}
