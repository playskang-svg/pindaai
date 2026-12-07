// 일주 도감: /ilju (60 목록), /ilju/<id> (기질 상세). 검색엔진이 바로 읽는 완성 HTML.
import { BRAND, BRAND_EN } from '../brand.js';
import { characters, stems, chemistryOf, siblings, neighbors, meta, STEMS_H, BR_H, josa } from '../ilju/data.js';
import { page, esc, birthForm, breadcrumbLd, paletteStyle, artSrc, thumbSrc, stemSrc, SITE, DISCLAIMER, artImg, artSet, art640, ART_SIZES } from './layout.js';
import { renderMd, splitPage } from './md.js';
import { teacherLinks } from './teachers.js';
import { famLink } from '../family.js';   // 팔자핀다 같은 일주 페이지로 잇기(2026-12-07)

const PUBLISHED = '2026-11-19';
const modified = () => (meta.generatedAt || PUBLISHED).slice(0, 10);
const ORG = origin => ({ '@type': 'Organization', name: BRAND, url: origin + '/about' });
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);
const no = c => String(c.index + 1).padStart(2, '0');
const pt = (w, a, b) => josa(String(w), a, b).slice(String(w).length);   // 받침에 맞는 조사만
// 목차 칩에 쓸 짧은 이름: "갑술일주 성격, 마른 땅에 선 거목" → "성격", "갑술일주 여자는 단단하고…" → "여자"
function tocLabel(text, ko) {
  const t = text.replace(new RegExp('^' + ko + '\\s*일주\\s*'), '').split(/[,:]/)[0].trim() || text;
  return t.length <= 9 ? t : t.split(/\s+/)[0].replace(/(는|은|의|이|가)$/, '') || t;
}
export const OG_VERSION = 4;   // OG 카드 디자인이 바뀌면 올림 (SNS·엣지 캐시를 새로 받게)
// 블로그 관련 글 (일간 오행에 맞는 글 + 일주 궁합 글)
const BLOG_BY_EL = { 목: ['saju-ilgan-wood', '갑목·을목 일간 성격'], 화: ['saju-ilgan-fire-earth', '병화·정화·무토·기토 일간 성격'], 토: ['saju-ilgan-fire-earth', '병화·정화·무토·기토 일간 성격'],
  금: ['saju-ilgan-metal-water', '경금·신금·임수·계수 일간 성격'], 수: ['saju-ilgan-metal-water', '경금·신금·임수·계수 일간 성격'] };

// 목록용 기질 카드: 작은 그림(384px, 화면에 보일 때만 불러옴) + 이름
export const charCard = (c, tag = '', opts) => `<a class="ch" href="/ilju/${c.id}" style="${paletteStyle(c.palette)}"><img class="th" src="${thumbSrc(c, opts)}" alt="${esc(c.name)} (${c.ko}일주 기질)" width="384" height="384" loading="lazy" decoding="async">${tag ? `<em>${esc(tag)}</em>` : ''}
<span class="tx"><b>${esc(c.name)}</b><small>${c.ko}일주 · ${esc(c.animal)}<i>${c.ganji}</i></small></span></a>`;
const stemAvatar = st => `<img class="avatar" src="${stemSrc(st)}" alt="${esc(st.title)} (${st.stem}${st.element} 기질)" width="192" height="192" loading="lazy" decoding="async">`;

/* ---------- /ilju ---------- */
export function renderIljuIndex(opts = {}) {
  const origin = opts.origin || SITE, url = origin + '/ilju';
  const title = '일주 도감: 60갑자 일주 60가지 기질 | ' + BRAND;
  const description = '갑자일주부터 계해일주까지 60갑자 일주를 60가지 설화풍 기질로 풀었어요. 생년월일만 넣으면 내 타고난 기질과 성격, 잘 맞는 일주를 무료로 확인할 수 있어요.';
  const groups = stems.map(st => {
    const list = characters.filter(c => c.si === st.index);
    return `<section id="${STEMS_H[st.index]}" style="${paletteStyle(st.palette)}"><div class="stemhead">${stemAvatar(st)}<div><h2>${st.stem}(${st.hanja}) 일간 · ${esc(st.title)}</h2>
<p><small>${st.yinyang}${st.element} · ${esc(st.motif || '')}${st.voice.tone ? ` · 말투는 ${esc(st.voice.tone)}` : ''}</small></p></div></div>
<div class="grid">${list.map(c => charCard(c, c.provisional ? '준비 중' : '', opts)).join('')}</div></section>`;
  }).join('\n');
  const body = `<p class="crumb"><a href="/">홈</a> › 일주 도감</p>
<section class="hero"><p class="eyebrow">사주핀다 일주 도감</p><h1>일주 도감: 60갑자 60가지 기질</h1>
<p class="lead">태어난 날의 간지를 일주라고 해요. 일주는 모두 60가지이고, 사주핀다 도감은 일주마다 다른 설화풍 기질 한 명씩을 붙였어요. 천간 10가지가 호칭과 말투를, 지지 12가지가 시간과 동물·배경을 정해요.</p></section>
<section class="panel" id="me"><h2>내 타고난 기질 확인</h2><p>생년월일을 넣으면 60명 중 내 타고난 기질을 바로 찾아 드려요.</p>${birthForm({ idp: 'l', compact: true })}</section>
<nav class="tabs" aria-label="천간별 바로가기">${stems.map(st => `<a href="#${st.hanja}">${st.stem} ${esc(st.title)}</a>`).join('')}</nav>
${groups}
<section class="panel"><h2>일주 도감 보는 법</h2>
<p>일주(日柱)는 사주 네 기둥 가운데 태어난 날의 기둥이에요. 윗글자(일간)는 나 자신을, 아랫글자(일지)는 내가 딛고 선 자리를 뜻한다고 봐요. 그래서 일주만으로도 타고난 기질의 큰 줄기를 살필 수 있어요.</p>
<p>같은 일주라도 태어난 해·달·시간에 따라 풀이가 달라져요. 도감의 기질은 일주의 대표적인 성향을 알기 쉽게 그린 것이니 가볍게 참고해 주세요. ${DISCLAIMER}</p>
<p><a href="/blog/gunghap-ilju">일주로 보는 궁합 글 읽기</a> · <a href="/blog/saju-rare-ilju">희귀한 일주 이야기</a> · <a href="/gunghap">궁합 초대 보내기</a> · <a href="/t">AI 사주 선생님 만나기</a></p></section>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description, url, inLanguage: 'ko-KR', dateModified: modified(), isPartOf: { '@type': 'WebSite', name: BRAND_EN, url: origin + '/' },
      mainEntity: { '@type': 'ItemList', numberOfItems: characters.length, itemListElement: characters.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: `${c.ko}일주 ${c.name}`, url: `${origin}/ilju/${c.id}` })) } },
    breadcrumbLd(origin, [['홈', '/'], ['일주 도감', '/ilju']]),
  ];
  return page({ title, description, path: '/ilju', origin, active: '/ilju', body, ld, ads: true,
    keywords: ['일주 도감', '60갑자 일주', '타고난 기질', '내 일주 확인', '일주 성격', '일주 궁합'] });
}

/* ---------- /ilju/<id> ---------- */
// 본문(md)에 "자주 묻는 질문"이 있으면 그 질문을 앞에 두고, 데이터로 만드는 기본 질문 가운데 겹치지 않는 것만 덧붙인다
export function iljuFaq(c, written = []) {
  const chem = chemistryOf(c);
  const bestNames = chem.best.map(x => `${x.ko}일주(${x.name})`).join(', ');
  const base = [
    [`${c.ko}일주는 어떤 성격인가요?`, `전통 명리에서 ${c.ko}일주(${c.ganji})는 일간 ${c.stem}(${c.yinyang}${c.element})이 일지 ${c.branch}(${c.branchElement}) 위에 앉은 일주예요. 사주핀다 일주 도감에서는 ${c.strengths.join(', ')} 같은 면을 강점으로 풀이해요. 같은 일주라도 태어난 해·달·시간에 따라 달라질 수 있어요.`],
    [`${c.ko}일주가 살피면 좋은 점은 무엇인가요?`, `${c.cautions.join(', ')} 같은 점을 살피면 좋다고 봐요. 단점이라기보다 강점이 지나칠 때 나타나는 모습으로 이해하면 돼요.`],
    ...(bestNames ? [[`${c.ko}일주와 잘 맞는 일주는 무엇인가요?`, `${bestNames}와 호흡이 잘 맞는 편으로 봐요. ${chem.why} 궁합은 일주 하나로 정해지지 않으니 참고로만 봐 주세요.`]] : []),
    [`내 일주가 ${c.ko}인지 어떻게 확인하나요?`, '이 페이지 위쪽 입력창에 생년월일을 넣으면 만세력으로 일주를 계산해 기질 카드를 보여드려요. 태어난 시간을 몰라도 일주는 확인할 수 있어요. 다만 밤 11시 이후에 태어났다면 보는 방법에 따라 일주가 달라질 수 있어요.'],
  ];
  if (!written.length) return base;
  const seen = new Set(written.map(([q]) => q.replace(/\s/g, '')));
  return [...written, ...base.slice(2).filter(([q]) => !seen.has(q.replace(/\s/g, '')))];   // 성격·살필 점은 본문이 이미 자세히 다룸
}

export function renderIljuDetail(c, opts = {}) {
  const origin = opts.origin || SITE, url = `${origin}/ilju/${c.id}`;
  const st = c.stemInfo, chem = chemistryOf(c), sib = siblings(c), nb = neighbors(c);
  const doc = c.page ? splitPage(c.page) : { body: '', intro: '', faqs: [] };   // 작성된 도감 본문 (content/ilju/pages/<id>.md)
  const faq = iljuFaq(c, doc.faqs);
  const toc = [];
  const prose = doc.body ? renderMd(doc.body, { toc }) : '';
  const t0 = `${c.ko}일주(${c.ganji}) 성격·연애·궁합 | ${c.name}`, title = [...t0].length + 13 <= 48 ? `${t0} - 사주핀다 일주 도감` : `${t0} - 사주핀다 도감`;   // 검색 제목은 48자 이내(기질 이름이 길면 짧은 꼬리)
  const desc0 = doc.intro.length > 40 ? cut(doc.intro, 150)
    : cut(`${c.ko}일주(${c.ganji})는 ${c.nickname}. 강점은 ${c.strengths.slice(0, 2).join(', ')}. 잘 맞는 일주와 살필 점, 내 타고난 기질 확인까지 한 번에 보세요.`, 150);
  // 검색 설명은 80~150자: 소개 글이 짧은 일주는 무엇을 볼 수 있는지 한 줄을 덧붙인다
  const description = [...desc0].length >= 80 ? desc0 : cut(`${desc0} ${c.ko}일주(${c.ganji})의 성격과 연애, 잘 맞는 일주까지 도감에서 한 번에 보세요.`, 150);
  const ogImage = `${origin}/og/ilju/${c.id}.jpg?v=${OG_VERSION}`;   // 그림 합성 카드(정적 파일). 파일이 없으면 Worker 가 글자 카드를 대신 내보냄
  const art = artSrc(c, opts);
  const says = [...(st.voice.samples || [])].slice(0, 3);
  const defaultBody = `<p>${c.ko}일주(${c.ganji})는 일간 ${c.stem}(${STEMS_H[c.si]}, ${c.yinyang}${c.element})이 일지 ${c.branch}(${BR_H[c.bi]}, ${c.branchElement}) 위에 앉은 일주예요. 사주핀다 일주 도감은 이 기운을 「${esc(c.name)}」${pt(c.name, '이라는', '라는')} 기질로 그렸어요. ${esc(st.title)}${pt(st.title, '은', '는')} ${esc(st.motif || st.element)}의 기운을 닮았고, ${esc(c.branchInfo.time)}의 ${esc(c.animal)}${pt(c.animal, '이', '가')} 곁을 지켜요.</p>
<p>${esc(c.name)}의 가장 큰 강점은 ${esc(c.strengths[0])}${pt(c.strengths[0], '이에요', '예요')}. ${c.strengths.length > 1 ? `여기에 ${esc(c.strengths.slice(1).join(', '))}도 함께 갖춘 편으로 봐요.` : ''} 반대로 ${esc(c.cautions[0])} 같은 점은 미리 살펴 두면 좋아요.</p>`;
  const body = `<p class="crumb"><a href="/">홈</a> › <a href="/ilju">일주 도감</a> › ${c.ko}일주</p>
<section class="hero char">
<figure class="portrait"><img ${artImg(c, opts)} alt="${esc(c.name)} (${c.ko}일주 기질 그림)" width="1024" height="1024" fetchpriority="high" decoding="async"></figure>
<div class="in"><p class="eyebrow">일주 도감 No.${no(c)} · ${c.ganji} · ${c.yinyang}${c.element} × ${c.branchElement}</p>
<h1>${c.ko}일주, ${esc(c.name)}</h1>
<p class="lead">${esc(c.nickname)}</p>
<ul class="chips"><li>일간 ${c.stem}(${STEMS_H[c.si]}) ${c.yinyang}${c.element}</li><li>일지 ${c.branch}(${BR_H[c.bi]}) ${esc(c.animal)}</li><li>${esc(c.time)}</li>${c.season ? `<li>${esc(c.season)}</li>` : ''}<li>일지 십신 ${c.sipsin}</li></ul>
<blockquote class="quote" style="margin:14px 0 0">“${esc(c.oneLiner)}”</blockquote></div></section>

<section class="panel" id="me"><h2>내 일주도 ${c.ko}일까요? 내 타고난 기질 확인</h2>${birthForm({ idp: 'd', compact: true })}</section>

<section><h2>${esc(c.name)}${pt(c.name, '은', '는')} 어떤 기질인가요</h2>
<p>${esc(c.scene)}</p>
${toc.length > 2 ? `<nav class="tabs" aria-label="본문 목차">${toc.map(t => `<a href="#${t.id}">${esc(tocLabel(t.text, c.ko))}</a>`).join('')}</nav>` : ''}
${prose ? `<div class="prose">${prose}</div>` : defaultBody}
${says.length ? `<h3 style="margin:18px 0 8px">${esc(st.title)}의 한마디</h3><div class="says">${stemAvatar(st)}<div>${says.map(s => `<p class="say">${esc(s)}</p>`).join('')}</div></div>` : ''}
${c.voiceExtra ? `<p><small>말버릇: ${esc(c.voiceExtra)}</small></p>` : ''}
${c.props?.length ? `<ul class="chips" aria-label="소품">${c.props.map(x => `<li>🎒 ${esc(x)}</li>`).join('')}</ul>` : ''}</section>

<section><h2>${c.ko}일주의 강점과 살필 점</h2><div class="two-col">
<div><h3 style="margin-bottom:8px">강점</h3><ul class="list good">${c.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
<div><h3 style="margin-bottom:8px">살필 점</h3><ul class="list care">${c.cautions.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div></section>

<section><h2>왜 이런 기질인가요: 명리 근거</h2><p class="basis">${esc(c.basis)}</p>
<p class="xlink">🧠 같은 ${c.ko}일주라도 MBTI에 따라 느낌이 꽤 달라요. ${famLink('palja', `https://palja.pinda.kr/ilju/${c.id}/`, `팔자핀다에서 ${c.ko}일주를 MBTI로 다시 읽기 →`, 'ilju')}</p></section>

<section><h2>${c.ko}일주와 케미가 좋은 기질</h2>
${chem.best.length ? `<h3 style="margin-bottom:8px">호흡이 잘 맞는 기질</h3><div class="grid">${chem.best.map(x => charCard(x, '찰떡', opts)).join('')}</div>` : ''}
${chem.clash.length ? `<h3 style="margin:16px 0 8px">서로 맞춰 가면 좋은 기질</h3><div class="grid">${chem.clash.map(x => charCard(x, '조율', opts)).join('')}</div>` : ''}
${chem.why ? `<p class="basis" style="margin-top:12px">근거: ${esc(chem.why)}</p>` : ''}
<p style="margin-top:12px"><a class="btn alt" href="/gunghap">💌 궁합 초대 보내고 두 기질 케미 보기</a></p></section>

<section>${teacherLinks(['lifetime', 'love', 'money', 'career'], `${c.ko}일주, 내 사주 전체로 더 깊이 보고 싶다면`)}</section>

<section class="faq"><h2>${c.ko}일주 자주 묻는 질문</h2>
${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}</section>

<section><h2>같은 ${esc(st.title)} 기질</h2><div class="grid">${sib.map(x => charCard(x, '', opts)).join('')}</div>
<p style="margin-top:12px"><a href="/blog/${BLOG_BY_EL[c.element][0]}">${BLOG_BY_EL[c.element][1]} 글 읽기</a> · <a href="/blog/gunghap-ilju">일주로 보는 궁합</a> · <a href="/blog/saju-sipsin-guide">십신 쉽게 이해하기</a></p></section>

<nav class="pager" aria-label="60갑자 순서"><a href="/ilju/${nb.prev.id}"><small>← 이전 일주</small>${nb.prev.ko}일주 ${esc(nb.prev.name)}</a><a href="/ilju/${nb.next.id}"><small>다음 일주 →</small>${nb.next.ko}일주 ${esc(nb.next.name)}</a></nav>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: cut(`${c.ko}일주(${c.ganji}) ${c.name}: 성격·강점·궁합`, 100), description, image: [ogImage, `${origin}/img/ilju/${c.id}.webp`],
      datePublished: PUBLISHED, dateModified: modified(), inLanguage: 'ko-KR', author: ORG(origin),
      publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: origin + '/icons/icon-512.png' } },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url }, keywords: (c.keywords || []).join(', ') },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    breadcrumbLd(origin, [['홈', '/'], ['일주 도감', '/ilju'], [`${c.ko}일주`, `/ilju/${c.id}`]]),
  ];
  return page({ title, description, path: `/ilju/${c.id}`, origin, ogImage, ogType: 'article', keywords: c.keywords, palette: c.palette, active: '/ilju', body, ld, ads: !c.provisional,
    inlineHead: opts.inlineArt ? '' : `\n<link rel="preload" as="image" href="${art640(c)}" imagesrcset="${artSet(c)}" imagesizes="${ART_SIZES}" fetchpriority="high">`,
    robots: c.provisional ? 'noindex, follow' : undefined });   // 임시 기질(데이터 미작성)는 색인하지 않음
}
