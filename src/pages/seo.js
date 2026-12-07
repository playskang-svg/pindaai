/* 검색 최적화(네이버·구글) 공통 조각. 설명: docs/revamp/SITE-NOTES.md "14차"
   · 제목·설명·검색용 본문: content/seo/teachers.json → seo.gen.js (node src/ilju/sync-data.mjs)
   · 변경일(lastmod)·RSS 목록: tools/build-seo.mjs 가 색인 대상 페이지를 실제로 그려 보고 만든다 → seo-feed.gen.js
   · 공유 그림: public/og/t/<id>.jpg, public/og/home.jpg (1200×630 JPG, node tools/make-teacher-og.mjs)
   지키는 것: 평점·후기 같은 가짜 구조화 데이터를 넣지 않는다. FAQ 는 화면에 실제로 보이는 것만 넣는다. */
import GEN from './seo.gen.js';
import FEED from './seo-feed.gen.js';
import { BRAND, BRAND_EN } from '../brand.js';
import { FAMILY, SELF } from '../family.js';
import { josa } from '../ilju/data.js';
import { esc } from './layout.js';
import { teacherName, teacherByPersona } from './teachers.js';

const DATA = (() => { try { return JSON.parse(GEN.json || '{}'); } catch { return {}; } })(), PAGES = DATA.pages || {};
export const OG_T_V = 6;   // public/og/t/*.jpg·og/home.jpg 를 다시 만들면 올림(공유 미리보기가 새 그림으로 바뀌게)
export const INSTAGRAM = 'https://www.instagram.com/saju.pinda.kr/';
export const ROBOTS_INDEX = 'index, follow, max-image-preview:large, max-snippet:-1';

const fixJosa = s => String(s || '').replace(/(\S+?)은\(는\)/g, (m, w) => josa(w, '은', '는')).replace(/(\S+?)이\(가\)/g, (m, w) => josa(w, '이', '가'));
// 자리표시를 채운다. 못 채운 자리가 남으면 그 글은 쓰지 않는다('')
const fill = (s, t, vars = {}) => {
  const out = String(s || '').replace(/\{\{name\}\}/g, t ? teacherName(t) : '{{?}}').replace(/\{\{product\}\}/g, t?.product || '{{?}}')
    .replace(/\{\{t:([a-z0-9-]+)\}\}/g, (m, id) => { const o = teacherByPersona(id); return o ? teacherName(o) : '{{?}}'; }).replace(/\{\{(\w+)\}\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : '{{?}}'));
  return out.includes('{{') ? '' : fixJosa(out);
};
const withBrand = s => (s ? `${s} - ${BRAND}` : '');

// 원본은 content/seo/teachers.json. 아래는 그 파일에서 항목이 빠졌을 때만 쓰는 대비책이라, 원본 문구를 고치면 여기도 같이 맞춘다
const SEO_FALLBACK = { jami: {"title":"자미두수 명반 풀이 | 열두 궁 별자리로 보는 나","desc":"생년월일시로 자미두수 명반을 그리고 명궁 주성 14개, 부처·재백·관록·천이·복덕 궁, 사화, 대한, 2027 유년을 쉬운 말로 풀어 주는 풀이예요. 명반 그림과 명궁 풀이는 무료로 볼 수 있어요.","h2":"자미두수 명반 보는 법","body":["자미두수는 태어난 해·달·날·시를 열두 칸의 명반에 올려놓고, 그 위에 14개의 큰 별(주성)을 앉혀 읽는 동양의 별자리 풀이예요. 열두 칸에는 명궁(나 자신), 형제, 부처(배우자·가까운 관계), 자녀, 재백(돈), 질액(생활 리듬), 천이(밖·이동), 노복(친구·동료), 관록(일), 전택(집과 터전), 복덕(마음), 부모(윗사람·배움)라는 이름이 붙어 있습니다. 그래서 삶의 영역마다 어떤 별이 앉았는지 따로 살펴볼 수 있어요.","보는 순서는 대체로 이래요. 먼저 명궁에 어떤 주성이 앉았는지 보고 타고난 성향을 읽습니다. 다음으로 부처·재백·관록·천이·복덕처럼 마음이 쓰이는 궁의 별을 차례로 봐요. 오행국은 명반이 움직이는 속도와 대한(10년 단위 흐름)이 시작되는 나이를 알려 주고, 사화(화록·화권·화과·화기)는 별의 기운이 어디로 모이고 어디에 숙제가 남는지 보여 줍니다. 마지막으로 지금 지나는 10년과 새해의 유년이 명반의 어느 궁에 겹치는지 보면 올해 마음이 쏠리는 주제를 읽을 수 있어요.","사주가 태어난 계절과 기운의 균형을 큰 그림으로 본다면, 자미두수는 같은 생년월일시를 영역별 지도로 펼쳐 보는 방식이라 서로 견주어 읽는 재미가 있어요. 태어난 시간이 명반의 칸을 정하므로 시간을 꼭 넣어야 합니다. 풀이는 미래를 단정하는 예언과 거리가 멀고, 나의 성향과 지금의 주제를 이해하고 준비하는 읽을거리예요. {{name}}의 풀이는 명반 그림 위에 별마다 쉬운 말과 별 기질 비유를 붙여 풀어 드립니다."]} };
/** 인물 상세(/t/<id>, /tojeong)의 검색용 제목·설명·본문. 자료가 없으면 null(화면은 기존 문구를 쓴다) */
export function seoOf(t) {
  const s = t && (PAGES[t.id] || SEO_FALLBACK[t.id]);   // 자료 파일에서 항목이 빠져도(여러 담당이 같은 파일을 고칠 때) 제목·설명은 지킨다
  if (!s) return null;
  return { title: withBrand(fill(s.title, t)), desc: fill(s.desc, t), h2: fill(s.h2, t), body: (s.body || []).map(x => fill(x, t)).filter(Boolean) };
}
/** 홈·목록·묶음의 검색용 제목 (key: home | list | allinone) */
export const seoTitle = (key, vars = {}) => withBrand(fill(DATA[key]?.title, null, vars));
/** 상세 하단의 검색용 본문 섹션(기본 노출). 본문이 없으면 '' */
export function seoSection(t) {
  const s = seoOf(t);
  return s && s.h2 && s.body.length ? `<section class="pz-seo"><h2>${esc(s.h2)}</h2>${s.body.map(p => `<p>${esc(p)}</p>`).join('')}</section>` : '';
}

/* ---------- 공유 그림 ---------- */
export const ogT = (origin, id) => `${origin}/og/t/${id}.jpg?v=${OG_T_V}`;
export const ogHome = origin => `${origin}/og/home.jpg?v=${OG_T_V}`;

/* ---------- 변경일·RSS 목록 ---------- */
export const lastmodOf = p => FEED.lastmod?.[p] || FEED.day || '';
export const lastmodMap = () => FEED.lastmod || {};
export const feedItems = () => FEED.feed || [];

/* ---------- 구조화 데이터 ---------- */
export const orgLd = origin => ({ '@type': 'Organization', '@id': origin + '/#organization', name: BRAND, alternateName: BRAND_EN, url: origin + '/',
  logo: { '@type': 'ImageObject', url: origin + '/icons/icon-512.png', width: 512, height: 512 }, sameAs: [INSTAGRAM, ...FAMILY.filter(f => f.id !== SELF).map(f => f.url)] });
const siteRef = origin => ({ '@type': 'WebSite', '@id': origin + '/#website', name: BRAND_EN, url: origin + '/' });
const crumbLd = (origin, url, items) => ({ '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + p })) });
const pageLd = ({ origin, url, path, title, description, image, about }) => { const mod = lastmodOf(path); return { '@type': 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: 'ko-KR', isPartOf: siteRef(origin),
  ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: image, width: 1200, height: 630 } } : {}), ...(mod ? { dateModified: mod } : {}), breadcrumb: { '@id': url + '#breadcrumb' }, ...(about ? { mainEntity: { '@id': about } } : {}) }; };
const serviceLd = ({ origin, url, name, type, description, price, soon = false }) => ({ '@type': 'Service', '@id': url + '#service', name, serviceType: type, description, url, areaServed: { '@type': 'Country', name: 'KR' },
  provider: { '@id': origin + '/#organization' }, offers: { '@type': 'Offer', price: String(price || 0), priceCurrency: 'KRW', url, availability: soon ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock' } });

/** 인물 상세: WebPage + BreadcrumbList + Service(이름·가격·KRW) + FAQPage(화면에 보이는 것만). 평점·후기는 넣지 않는다.
    faq: [{ q, a }] (화면에 그린 글 그대로), crumbs: [[이름, 경로], …] */
export function teacherLd({ origin, t, path, title, description, faq = [], image, crumbs }) {
  const url = origin + path, name = teacherName(t);
  return [{ '@context': 'https://schema.org', '@graph': [
    pageLd({ origin, url, path, title, description, image, about: url + '#service' }),
    crumbLd(origin, url, crumbs || [['홈', '/'], ['사주 선생님', '/t'], [name, path]]),
    orgLd(origin),
    serviceLd({ origin, url, name: `${name}의 ${t.product}`, type: `${t.cat} 사주 풀이`, description, price: t.price, soon: !!t.soon }),
    ...(faq.length ? [{ '@type': 'FAQPage', '@id': url + '#faq', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
  ] }];
}
/** 묶음 상품: WebPage + BreadcrumbList + Service */
export const packageLd = ({ origin, path, title, description, image, name, price }) => { const url = origin + path; return [{ '@context': 'https://schema.org', '@graph': [
  pageLd({ origin, url, path, title, description, image, about: url + '#service' }), crumbLd(origin, url, [['홈', '/'], ['사주 선생님', '/t'], [name, path]]), orgLd(origin),
  serviceLd({ origin, url, name, type: '사주 풀이 묶음', description, price })] }]; };
/** 목록(/t): CollectionPage + BreadcrumbList + ItemList(선생님 페이지) */
export const listLd = ({ origin, title, description, image, items }) => { const url = origin + '/t'; return [{ '@context': 'https://schema.org', '@graph': [
  { ...pageLd({ origin, url, path: '/t', title, description, image }), '@type': 'CollectionPage', mainEntity: { '@id': url + '#list' } }, crumbLd(origin, url, [['홈', '/'], ['사주 선생님', '/t']]),
  { '@type': 'ItemList', '@id': url + '#list', numberOfItems: items.length, itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: origin + x.path })) }] }]; };
