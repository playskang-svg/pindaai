// 캐릭터별 OG 이미지(1200×630) 노드 트리. 렌더링은 기존 공유 카드와 같이 @cf-wasm/og(ImageResponse) 가 하고,
// 글자 서브셋은 og-card.mjs 의 cardText() 를 그대로 쓴다. 톤만 밝은 한지·민화 쪽(캐릭터 팔레트)으로 바꿈.
import { mix } from './art.js';

const h = (type, style, ...children) => ({ type, props: { style, children: children.flat().filter(c => c !== null && c !== false && c !== undefined) } });
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function iljuOgTree(c) {
  const p = c.palette, ink = '#2b2420';
  return h('div', { display: 'flex', width: 1200, height: 630, fontFamily: 'Noto Sans KR', color: ink, wordBreak: 'keep-all',
    backgroundImage: `linear-gradient(135deg, ${mix(p.sub, '#fffaf0', 0.2)} 0%, #fffaf0 60%, ${mix(p.sub, '#f6efe1', 0.5)} 100%)` },
    h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 740, height: 630, padding: '52px 0 48px 64px' },
      h('div', { display: 'flex', alignItems: 'center' },
        h('div', { display: 'flex', width: 30, height: 30, borderRadius: 15, background: '#b8402d', marginRight: 12 }),
        h('div', { display: 'flex', fontSize: 30, fontWeight: 700, color: p.main }, '핀다 일주 도감')),
      h('div', { display: 'flex', flexDirection: 'column' },
        h('div', { display: 'flex', fontSize: 40, fontWeight: 700, color: p.main, marginBottom: 6 }, `${c.ko}일주 ${c.ganji}`),
        h('div', { display: 'flex', flexWrap: 'wrap', fontSize: c.name.length > 13 ? 68 : 78, fontWeight: 700, lineHeight: 1.18, letterSpacing: -2.5 },
          cut(c.name, 20).split(' ').map(w => h('div', { display: 'flex', marginRight: 18 }, w))),   // 단어 단위로 놓아 띄어쓰기에서만 줄바꿈 (긴 이름은 두 줄)
        h('div', { display: 'flex', fontSize: 32, color: '#5b4d41', marginTop: 16, lineHeight: 1.35 }, cut(c.nickname, 34))),
      h('div', { display: 'flex', alignItems: 'center' },
        h('div', { display: 'flex', padding: '14px 32px', borderRadius: 999, background: p.main, color: '#fffaf0', fontSize: 32, fontWeight: 700 }, '내 일주 캐릭터 확인 →'))),
    h('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 460, height: 630 },
      h('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 380, height: 380, borderRadius: 190, background: '#fffaf0', border: `6px solid ${p.accent}` },
        h('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: 330, height: 330, borderRadius: 165, background: p.main, color: '#fffaf0' },
          h('div', { display: 'flex', fontSize: 132, fontWeight: 700, letterSpacing: -4 }, c.ganji),
          h('div', { display: 'flex', fontSize: 30, fontWeight: 700, marginTop: -6 }, `${c.animal} · ${c.element}`)))));
}
