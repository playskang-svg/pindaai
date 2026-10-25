// SNS 공유 썸네일(OG 이미지, 1200×630) 카드 디자인 — 대화 공유(/s/…)와 블로그 빌드가 함께 씀
// 실제 상담 화면을 캡처한 것처럼: 질문 말풍선 + 답변 앞부분(아래로 흐려짐) + "이어서 보기"
// 렌더링은 @cf-wasm/og(satori)가 함: 서버는 workerd, 블로그 빌드는 node 진입점
// 범용 버전(다른 사이트·SNS용)은 C:\Window_DEV\.claude\skills\snsogg\ 스킬에 있음

const h = (type, style, ...children) => ({ type, props: { style, children: children.flat().filter(c => c !== null && c !== false && c !== undefined) } });

// 마크다운 강조·이모지 소제목 정리 후 글자 수로 자르기 (satori는 줄 수 제한이 약해 직접 자름)
export const cleanText = s => String(s || '').replace(/\*\*|__/g, '').replace(/<[^>]*>/g, '').replace(/[#>`]/g, '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s);

// 답변에서 "읽고 싶어지는" 앞부분: 📌 소제목 줄은 빼고 본문 문장만
// 공유 썸네일은 SNS 미리보기로 널리 퍼지므로 생년월일·태어난 시각이 든 문장은 뺌
const PRIVATE = /(?:19|20)\d{2}\s*년|\d{4}[-./]\d{1,2}[-./]\d{1,2}|양력|음력|\d{1,2}\s*시\s*\d{0,2}\s*분|오전\s*\d|오후\s*\d/;
export function teaser(answer, n = 120) {
  const lines = String(answer || '').split(/\n+/).map(x => x.trim()).filter(x => x && !/^📌/.test(x) && !/^※/.test(x));
  const sentences = cleanText(lines.join(' ')).split(/(?<=[.!?요다])\s+/).filter(s => !PRIVATE.test(s));
  return cut(sentences.join(' '), n);
}

const THEME = {
  bg: 'linear-gradient(135deg, #1b1035 0%, #2e1654 55%, #4d1a45 100%)',
  brand: '#f5b8ff', accent: '#c084fc', user: 'linear-gradient(135deg, #a855f7, #db2777)',
  bubble: 'rgba(255,255,255,0.09)', border: 'rgba(255,255,255,0.16)', text: '#f4f0fa', sub: '#c9bfdc',
};

const header = (badge, t) => h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  h('div', { display: 'flex', alignItems: 'center', fontSize: 40, fontWeight: 700, color: t.brand, letterSpacing: -1 }, '핀다AI'),
  badge ? h('div', { display: 'flex', padding: '10px 22px', borderRadius: 999, border: `2px solid ${t.accent}`, color: t.text, fontSize: 24, fontWeight: 700 }, badge) : null);

const footer = (left, t) => h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  h('div', { display: 'flex', fontSize: 24, color: t.sub }, left),
  h('div', { display: 'flex', padding: '14px 28px', borderRadius: 999, background: t.user, color: '#fff', fontSize: 26, fontWeight: 700 }, '이어서 보기 →'));

// 흐려지며 끊기는 답변 말풍선
const fadeBubble = (label, body, t, height) => h('div', {
  display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden', width: '100%', height,
  padding: '26px 32px', borderRadius: 28, borderTopLeftRadius: 8, background: t.bubble, border: `2px solid ${t.border}`,
},
  label ? h('div', { display: 'flex', fontSize: 22, color: t.accent, fontWeight: 700, marginBottom: 10 }, label) : null,
  h('div', { display: 'flex', fontSize: 30, lineHeight: 1.6, color: t.text }, body),
  h('div', { display: 'flex', position: 'absolute', left: 0, right: 0, bottom: 0, height: 110, backgroundImage: 'linear-gradient(to bottom, rgba(42,22,74,0), rgba(42,22,74,0.97))' }));

/**
 * @param {object} o
 *  layout: 'chat'(질문+답변) | 'article'(제목+본문 발췌)
 *  badge: 오른쪽 위 배지 (예: "사주·자미두수 상담 결과")
 *  question / answer: chat용,  title / excerpt: article용
 *  footerText: 왼쪽 아래 문구
 */
// 글마다 배경 색감을 조금씩 다르게 (같은 글은 항상 같은 색)
const PALETTES = [
  'linear-gradient(135deg, #1b1035 0%, #2e1654 55%, #4d1a45 100%)',
  'linear-gradient(135deg, #10163a 0%, #24185a 55%, #45205e 100%)',
  'linear-gradient(135deg, #1d0f2e 0%, #3a1450 50%, #5a1a3c 100%)',
  'linear-gradient(135deg, #0f1a33 0%, #1f2357 50%, #3d1f5c 100%)',
];
const hashStr = s => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

export function cardTree(o) {
  const t = { ...THEME, bg: PALETTES[hashStr(o.question || o.title || '') % PALETTES.length], ...(o.theme || {}) };
  const root = (...kids) => h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 1200, height: 630, padding: '44px 56px', background: t.bg, color: t.text, fontFamily: 'Noto Sans KR', wordBreak: 'keep-all' }, ...kids);
  if (o.layout === 'article') {
    return root(
      header(o.badge, t),
      h('div', { display: 'flex', fontSize: 52, fontWeight: 700, lineHeight: 1.3, color: '#fff', letterSpacing: -1 }, cut(cleanText(o.title), 44)),
      fadeBubble(null, cut(cleanText(o.excerpt), 105), t, 190),
      footer(o.footerText || 'pinda.kr 블로그', t));
  }
  return root(
    header(o.badge, t),
    h('div', { display: 'flex', justifyContent: 'flex-end', width: '100%' },
      h('div', { display: 'flex', maxWidth: 900, padding: '20px 30px', borderRadius: 28, borderBottomRightRadius: 8, background: t.user, color: '#fff', fontSize: 34, fontWeight: 700, lineHeight: 1.4 }, cut(cleanText(o.question), 48))),
    fadeBubble(o.label || '핀다AI의 풀이', teaser(o.answer, 112), t, 230),
    footer(o.footerText || 'pinda.kr · 나도 무료로 물어보기', t));
}

// 폰트 서브셋용: 카드에 실제로 들어가는 글자 모음
export function cardText(tree) {
  let s = '';
  const walk = n => { if (typeof n === 'string' || typeof n === 'number') s += n; else if (n?.props?.children) [].concat(n.props.children).forEach(walk); };
  walk(tree);
  return [...new Set(s + '…→·')].join('');
}
