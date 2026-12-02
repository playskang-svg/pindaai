/* ⏱️ 120분 무료 전체 풀이 (2026-12-01 사용자 지시: "무료이벤트보다는 120분 무료 전체풀이 하고 다운로드 기능은 없애",
   "ai 질문은 1개로 제한", 버튼은 "(시간제한은 초시계 이모지로 표현) 무료 전체 풀이")
   · 상세 미리보기 끝에서 '⏱️ 120분 무료 전체 풀이'를 누르면 그 단품 풀이가 결제 없이 열리고 120분 뒤 닫힌다(report-routes.js trial).
     로그인한 사람이 한 번(상품 상관없이). 묶음·가족 추가·토정비결·오늘의 운세 질문권은 무료 풀이가 없다. 결제 흐름은 그대로다
   · 무료 풀이의 AI 질문은 1개, 그리고 한 사람이 여러 무료 풀이에서 합쳐 1개(report-routes.js freeAsked)
   · 풀이 PDF 저장(인쇄) 버튼은 없앴다
   주문: state 'paid', price 0, data.payType 'free', data.freeUntil(ISO), data.listPrice, data.ask 1, 보관 7일.
   판매 수·결제 알림 누적에서는 뺀다(report-lib.js paidCounts, notify.js todayTotals). 확인: node tools/test-free-trial.mjs */
export const TRIAL_MIN = 120;
export const TRIAL_ASK = 1;
export const TRIAL_KEEP_DAYS = 7;
export const TRIAL_BTN = '⏱️ 120분 무료 전체 풀이';
export const TRIAL_DONE = '무료 풀이의 AI 질문은 한 분께 1번이에요. 이미 다른 풀이에서 받으셨어요.';
/** 무료 풀이이고 열람 시간이 지났는가 */
export const trialOver = (o, t = Date.now()) => o?.data?.payType === 'free' && !!o.data.freeUntil && t >= Date.parse(o.data.freeUntil);
/** ISO 시각 → 한국 시간 "12월 1일 21:40" */
export const kstClock = iso => { const d = new Date(Date.parse(iso) + 9 * 3600e3); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
