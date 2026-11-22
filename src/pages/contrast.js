// 글자 대비(WCAG 2.1) 계산과, 바탕에 맞춰 읽히는 색으로 고치기 (18차, docs/revamp/SITE-NOTES.md)
// 기준: 본문 4.5:1, 큰 글자(24px 이상 또는 18.66px 이상 굵은 글자) 3:1.
// 캐릭터·선생님 팔레트와 오행 색은 원래 그림용 색이라 종이(밝은 바탕) 위 글자나 흰 글자의 바탕으로 쓰면 흐릴 수 있다.
// 화면에 내보낼 때 이 파일의 함수로 '읽히는 값'으로 바꿔 쓴다(색상은 그대로, 밝기만 조정).
const rgb = h => { h = String(h).replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const memo = new Map();
/** 색 c 를 바탕 bg 와의 대비가 min 이상이 되도록 조정(밝은 바탕이면 어둡게, 어두운 바탕이면 밝게). 이미 충분하면 그대로 */
export function readable(c, bg = '#f1e7d1', min = 4.6) {
  const k = c + '|' + bg + '|' + min; if (memo.has(k)) return memo.get(k);
  let out = c;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c)) && ratio(c, bg) < min) {
    const a = rgb(c), t = lum(bg) > 0.4 ? [0, 0, 0] : [255, 255, 255];
    for (let i = 1; i <= 50; i++) { out = hex(a.map((v, j) => v + (t[j] - v) * i / 50)); if (ratio(out, bg) >= min) break; }
  }
  memo.set(k, out); return out;
}
/** 종이 위 작은 글자, 또는 흰 글자의 바탕으로 쓸 색: 가장 짙은 종이(연출 카드의 #e8d9bd)에서도 4.6:1 이상 → 흰 글자를 얹어도 6:1 이상 */
export const ink = c => readable(c, '#e8d9bd', 4.6);
/** 종이 위 큰 글자(사주 기둥의 한자 등): 연출용 카드의 짙은 종이(#e3d5b5)에서도 3.2:1 이상 */
export const inkBig = c => readable(c, '#e3d5b5', 3.2);
/** 짙은 남색 바탕 위 글자로 쓸 색 */
export const onDark = c => readable(c, '#1f3160', 4.6);
