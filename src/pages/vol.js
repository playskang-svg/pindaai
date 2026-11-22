/* 분량 표현 빼기 (15차, docs/revamp/SITE-NOTES.md)
   화면과 검색용 글에는 "○장"(장 수·장 번호), "○자"(글자 수), "1장 전체" 같은 분량 표시를 쓰지 않는다. 무엇을 알 수 있는지(가치)로 말한다.
   예외는 리포트 본문 안의 장 번호(제 N장, 목차 번호)뿐이다.
   카피 자료(content/personas/cro.json · cro-common.json · personas.json)는 다른 담당의 글이라 고치지 않고, 읽어 올 때 이 규칙으로 바꿔 쓴다.
   규칙으로 바꾸지 못한 표현이 남았는지는 volLeft() 로 본다(점검 스크립트가 화면 전체를 훑는다). */
const PARTICLE = { 을: '를', 은: '는', 이: '가', 과: '와', 으로: '로' };
const one = '(^|[^\\d~·])';   // 앞이 숫자가 아닌 자리(11장의 "1장"을 건드리지 않게)
const N = '(?:[3-9]|\\d{2,})';   // 전체 장 수로 쓰인 수(3 이상). 1장·2장은 '첫 풀이'·'다음 풀이'로 따로 바꾼다
const re = (src, flags = '') => new RegExp(src.replace(/N장/g, N + '장'), flags);
const RULES = [
  /* 특정 문구 */
  [/평생 \d+장에 대운 연표와 2027 분야별 장이 더해져 분량이 늘어난 정독판/g, '평생 사주 풀이에 대운 연표와 2027 분야별 풀이를 더한 정독판'],
  [/나머지 장의 제목과 분량/g, '나머지 풀이의 제목'], [/나머지 장의 제목/g, '나머지 풀이의 제목'],
  [/리포트 첫 장에/g, '리포트 첫머리에'],
  [/(^|· )1장 무료(?= ·|$)/g, '$1사주팔자·오행·첫 풀이 무료'],                     // 짧은 표시(신뢰 블록 제목·홈 신뢰 줄)는 무료 범위를 그대로 적는다
  [/\s?\([^()]*\d+장[^()]*\)/g, ''],                                   // "궁합 리포트(12장)" → "궁합 리포트"
  /* 무료 범위: 1장 → 첫 풀이 */
  [/(\S+) \d+장 가운데 1장을/g, '$1의 첫 풀이를'],
  [/리포트 1장 전체/g, '첫 풀이'],
  [new RegExp(one + '1장 전체', 'g'), '$1첫 풀이'],
  [new RegExp(one + '1장 무료로 보기', 'g'), '$1첫 풀이 무료로 보기'],
  [new RegExp(one + '1장 무료로', 'g'), '$1첫 풀이에서 무료로'],                     // "○○가 1장 무료로 먼저 보여 드려요"
  [new RegExp(one + '1장(을|은|과|으로|이(?=[\\s,.!?]|$))?', 'g'), (m, a, p) => `${a}첫 풀이${p ? PARTICLE[p] : ''}`],
  /* 전체 장 수 */
  [re('\\s?N장 모두', 'g'), ' 모두'],
  [re('^N장이면 '), ''], [re('^N장으로 '), ''],
  [re('(까지|[를을]|,) N장(?:으로|에) ', 'g'), '$1 '],                    // "대운까지 15장으로 정리" → "대운까지 정리"
  [re('(사주|리포트|연대기|풀이) N장에 ', 'g'), '$1에 '],                 // "평생 사주 15장에 대운 연표를 더한" → "평생 사주에 …"
  [re('의 N장 ', 'g'), '의 '],                                          // "○○의 10장 신년 리포트" → "○○의 신년 리포트"
  [re('^N장 '), ''],                                                    // "15장 정독" → "정독"
  [re('[,·]? ?N장$'), ''],                                              // "…평생 사주 15장" → "…평생 사주"
  /* 장 번호로 가리키던 말 */
  [/^(?:이 리포트 )?\d+(?:\s?[~·]\s?\d+)*장(?:과 \d+장)?에 /, '이 리포트에 '],   // "7장과 8장에 2027 … 들어 있어요" → "이 리포트에 …"
  [/^이어서 \d+장:\s*/, ''],
  [new RegExp(one + '2장 "([^"]+)"에서', 'g'), '$1다음 풀이 "$2"에서'],
  [new RegExp(one + '2장의 ', 'g'), '$1다음 풀이의 '],
  [new RegExp(one + '2장 ([가-힣][가-힣 ]{1,14}?)에서', 'g'), '$1다음 풀이의 $2에서'],
  [new RegExp(one + '2장(에서|으로|은|부터)', 'g'), (m, a, p) => `${a}다음 풀이${p === '으로' ? '로' : p === '은' ? '는' : p}`],
];
const LEFT = /\d+(?:\s?[~·]\s?\d+)*\s?장(?![면점소르기군관난치식])|\d[\d,]*\s?(?:만\s?)?자(?=[^가-힣리]|$)/;
/** 분량 표현이 남아 있으면 그 부분을, 없으면 '' */
export const volLeft = s => (String(s ?? '').match(LEFT) || [''])[0];
/** 글에서 분량 표현을 뺀다. drop: 규칙으로 못 바꾼 표현이 남은 문장은 통째로 뺀다(예고 문구처럼 없어도 되는 글에 쓴다) */
export function novol(text, { drop = false } = {}) {
  if (typeof text !== 'string' || !text) return text;
  let s = text;
  for (const [re, to] of RULES) s = s.replace(re, to);
  s = s.replace(/ {2,}/g, ' ').replace(/^ /, '');
  if (drop && volLeft(s)) {
    const tail = /…$/.test(s.trim()) ? '…' : '';
    s = s.split(/(?<=[.?!…])\s+/).filter(x => !volLeft(x)).join(' ').trim();
    if (s && tail && !/[.?!…]$/.test(s)) s += tail;
  }
  return s;
}
/** 자료 전체(객체·배열)의 글을 novol 로 바꾼 사본. dropKeys 에 든 항목 아래의 글은 drop 방식으로, keepKeys 에 든 항목은 손대지 않는다 */
export function deepNovol(v, { dropKeys = [], keepKeys = [] } = {}, drop = false) {
  if (typeof v === 'string') return novol(v, { drop });
  if (Array.isArray(v)) return v.map(x => deepNovol(x, { dropKeys, keepKeys }, drop));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keepKeys.includes(k) ? x : deepNovol(x, { dropKeys, keepKeys }, drop || dropKeys.includes(k))]));
  return v;
}
