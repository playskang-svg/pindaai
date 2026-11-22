// 가격 문구 다듬기(19차, docs/revamp/SITE-NOTES.md): 금액은 결제 판(구매하기를 누른 뒤) 안에서만 보여 준다.
// 카피 원문(content/personas/cro.json·cro-common.json)은 고치지 않고, 화면에 낼 때 금액이 든 구절을 뺀다.
const WON = String.raw`\d{1,3}(?:,\d{3})+\s?원`;
const has = s => new RegExp(WON).test(s);
export const hasPrice = s => has(String(s ?? ''));
export function noprice(text) {
  let s = String(text ?? '');
  if (!has(s)) return s;
  s = s.replace(new RegExp(String.raw`\s*[·:]\s*${WON}`, 'g'), '')        // "한 사람 더 추가하기 · 19,800원" → "한 사람 더 추가하기"
    .replace(new RegExp(String.raw`${WON}에\s+`, 'g'), '');                 // "한 사람을 19,800원에 같은 리포트로" → "한 사람을 같은 리포트로"
  if (has(s)) {
    const ss = s.split(/(?<=[.!?])\s+/), keep = ss.filter(x => !has(x));
    // 금액을 적은 문장이 따로 있으면 그 문장을 뺀다("…따로 읽어요. 같은 리포트로 한 아이 더, 19,800원이에요." → "…따로 읽어요.")
    s = keep.length ? keep.join(' ') : s.replace(new RegExp(String.raw`,\s*${WON}(?:이에요|예요|입니다)(?=[.!]|$)`, 'g'), '');   // 한 문장뿐이면 금액 구절만 뺀다
    if (has(s)) s = '';
  }
  return s.replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').trim();
}
