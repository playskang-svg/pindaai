// 핀다 운세 패밀리(2026-12-07): 같은 회사가 운영하는 운세 사이트 다섯 곳을 서로 잇는 링크.
// 꼬리말 묶음·구조화 데이터(sameAs)·본문 속 연결 링크가 모두 이 목록을 쓴다. UTM 은 붙이지 않고,
// 클릭은 data-family 로 GA4 이벤트(family_click)만 남긴다(familyScript).
export const FAMILY = [
  { id: 'fortune', name: '운세핀다', url: 'https://fortune.pinda.kr/', note: '어디서 볼지 고르는 운세 모음' },
  { id: 'palja', name: '팔자핀다', url: 'https://palja.pinda.kr/', note: '사주×MBTI 무료 풀이·2027 신년운세' },
  { id: 'saju', name: '사주핀다AI', url: 'https://saju.pinda.kr/', note: 'AI 사주 선생님 1:1 상담·심화 풀이' },
  { id: 'insang', name: '인생핀다', url: 'https://insang.pinda.kr/', note: '만세력·대운표·오늘의 운세 앱' },
  { id: 'taro', name: '타로핀다', url: 'https://taro.pinda.kr/', note: '고민을 떠올리며 고르는 타로' },
];
export const SELF = 'saju';
export const familyUrls = () => FAMILY.map(f => f.url);

/** 다른 사이트로 가는 링크 하나(본문 속 연결용). place: 어디에 놓인 링크인지(GA 이벤트에 남김) */
export const famLink = (to, href, text, place) => `<a href="${href}" data-family="${to}" data-place="${place}" rel="noopener">${text}</a>`;

/** 꼬리말 위 "핀다 운세 패밀리" 묶음(자기 사이트는 뺀다) */
export const familyBlock = (place = 'footer') => `<nav class="fam" aria-label="핀다 운세 패밀리"><p class="fam-h">핀다 운세 패밀리</p><ul>${FAMILY.filter(f => f.id !== SELF)
  .map(f => `<li><a href="${f.url}" data-family="${f.id}" data-place="${place}" rel="noopener"><b>${f.name}</b><small>${f.note}</small></a></li>`).join('')}</ul></nav>`;

export const FAMILY_CSS = `.fam{margin:0 0 14px;text-align:left}.fam-h{font-weight:800;font-size:13px;margin:0 0 8px;opacity:.85}
.fam ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.fam a{display:block;padding:10px 12px;border:1px solid rgba(127,127,127,.28);border-radius:12px;text-decoration:none;color:inherit;margin:0}
.fam a:hover{border-color:rgba(127,127,127,.6)}.fam b{display:block;font-size:14px}.fam small{display:block;font-size:12px;opacity:.75;margin-top:2px;line-height:1.4}
@media(min-width:720px){.fam ul{grid-template-columns:repeat(4,minmax(0,1fr))}}
.xlink{margin:14px 0 0;padding:12px 14px;border-radius:12px;border:1px dashed rgba(127,127,127,.45);font-size:14.5px;line-height:1.6}`;

/** 패밀리 링크 클릭 집계(GA4 가 있을 때만) */
export const familyScript = () => `<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-family]');if(a&&typeof gtag==='function')gtag('event','family_click',{to:a.getAttribute('data-family'),from:'${SELF}',placement:a.getAttribute('data-place')||''})},true)</script>`;
