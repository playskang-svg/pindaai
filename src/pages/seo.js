/* 검색 최적화(네이버·구글) 공통 조각. 설명: docs/revamp/SITE-NOTES.md "14차"
   · 제목·설명·검색용 본문: content/seo/teachers.json → seo.gen.js (node src/ilju/sync-data.mjs)
   · 변경일(lastmod)·RSS 목록: tools/build-seo.mjs 가 색인 대상 페이지를 실제로 그려 보고 만든다 → seo-feed.gen.js
   · 공유 그림: public/og/t/<id>.jpg, public/og/home.jpg (1200×630 JPG, node tools/make-teacher-og.mjs)
   지키는 것: 평점·후기 같은 가짜 구조화 데이터를 넣지 않는다. FAQ 는 화면에 실제로 보이는 것만 넣는다. */
import GEN from './seo.gen.js';
import FEED from './seo-feed.gen.js';
import { BRAND, BRAND_EN } from '../brand.js';
import { josa } from '../ilju/data.js';
import { esc } from './layout.js';
import { teacherName, teacherByPersona } from './teachers.js';

const DATA = (() => { try { return JSON.parse(GEN.json || '{}'); } catch { return {}; } })(), PAGES = DATA.pages || {};
export const OG_T_V = 1;   // public/og/t/*.jpg·og/home.jpg 를 다시 만들면 올림(공유 미리보기가 새 그림으로 바뀌게)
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

/** 인물 상세(/t/<id>, /tojeong)의 검색용 제목·설명·본문. 자료가 없으면 null(화면은 기존 문구를 쓴다) */
export function seoOf(t) {
  const s = t && PAGES[t.id];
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
  logo: { '@type': 'ImageObject', url: origin + '/icons/icon-512.png', width: 512, height: 512 }, sameAs: [INSTAGRAM] });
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
  serviceLd({ origin, url, name, type: '사주 리포트 묶음', description, price })] }]; };
/** 목록(/t): CollectionPage + BreadcrumbList + ItemList(선생님 페이지) */
export const listLd = ({ origin, title, description, image, items }) => { const url = origin + '/t'; return [{ '@context': 'https://schema.org', '@graph': [
  { ...pageLd({ origin, url, path: '/t', title, description, image }), '@type': 'CollectionPage', mainEntity: { '@id': url + '#list' } }, crumbLd(origin, url, [['홈', '/'], ['사주 선생님', '/t']]),
  { '@type': 'ItemList', '@id': url + '#list', numberOfItems: items.length, itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: origin + x.path })) }] }]; };
