// 결제 알림 메일: 결제 완료 · 추가 구매 · 환불(취소)이 생기면 운영자 메일(NOTIFY_TO)로 한 통 보낸다.
//   보내는 길: Cloudflare 의 send_email 바인딩(NOTIFY_MAIL). 발신 NOTIFY_FROM(noreply@pinda.kr: Email Routing 을 켠 pinda.kr 의 주소),
//             받는 주소는 Cloudflare Email Routing 에 "목적지 주소"로 등록하고 확인 링크를 눌러 둔 주소여야 한다.
//   지키는 것: ① 메일을 못 보내도 결제 처리는 그대로 끝난다(여기 함수들은 예외를 밖으로 던지지 않고, 부르는 쪽은 waitUntil 로 뒤에서 돌린다)
//             ② 손님 정보는 이름 첫 글자만 넣는다. 휴대폰 번호·생년월일·재열람 링크는 넣지 않는다
//             ③ 테스트 주문은 보내지 않는다
//   기록: D1 notify_log 표(없으면 콘솔 로그만). 관리자 화면의 "알림 메일 시험 보내기"로 한 통 보내 볼 수 있다.
import { BRAND } from '../brand.js';
import { ADDON, SELLERS, PACKAGE, planIncludes, findTeacher, teacherName, shortProduct, won } from './teachers.js';

export const PAY_TYPES = { 1: '신용카드', 2: '휴대전화', 4: '대면결제', 6: '계좌이체', 7: '가상계좌', 15: '카카오페이', 16: '네이버페이', 17: '등록결제', 21: '스마일페이', 22: '위챗페이', 23: '애플페이', 24: '내통장결제', 25: '토스페이', 26: '나나결제', test: '테스트', mock: '개발용 가짜 결제' };
export const payLabel = v => PAY_TYPES[v] || (v ? `기타(${String(v).slice(0, 12)})` : '확인 안 됨');
const KIND = { paid: ['결제', '결제 완료'], add: ['추가 구매', '추가 구매 결제 완료'], refund: ['환불', '결제 취소(환불)'], partial: ['부분 취소', '부분 취소'],
  duplicate: ['중복 결제 확인', '중복 결제 확인 필요: 이미 결제된 주문에 결제가 한 번 더 들어왔어요. 페이앱에서 아래 결제번호를 환불해 주세요'] };
const kstParts = iso => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString();
export const kstStamp = iso => kstParts(iso).slice(0, 16).replace('T', ' ');
/** 한국 시각 "오늘"의 시작과 끝(UTC ISO) */
export function kstDay(now = new Date()) { const d = kstParts(now).slice(0, 10), a = new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3); return { day: d, from: a.toISOString(), to: new Date(a.getTime() + 864e5).toISOString() }; }
/** 손님 이름은 첫 글자만 */
export const initialOf = name => { const s = [...String(name || '').trim()]; return s.length ? s[0] + '○○' : '이름 없음'; };
const mask = e => String(e || '').replace(/^(.{3}).*(@.*)$/, '$1***$2');

/* ---------- 상품 이름: "연화보살 연애운" · 묶음은 "연화보살 연애운 + 은월보살 궁합 + …" ---------- */
const one = id => { const t = SELLERS.find(x => x.id === id) || findTeacher(id); return t ? `${teacherName(t)} ${shortProduct(t.id)}` : String(id); };
export function productLabel(order, parent = null) {
  if (!order) return '';
  if (order.data?.add?.length) return order.data.add.map(one).join(' + ');                                   // 결제 뒤 추가 구매: 새로 받는 풀이
  if (order.planId === ADDON.id) return `${ADDON.name}${parent ? ` (${productLabel(parent)})` : ''}`;      // 가족·연인 추가
  if (order.planId === PACKAGE.id) return `${PACKAGE.name} (${PACKAGE.includes.map(one).join(' + ')})`;
  const inc = planIncludes(order.planId);
  return inc ? inc.map(one).join(' + ') : one(order.planId);
}

/* ---------- 오늘 누적(한국 시각 오늘, 결제 완료, 테스트 제외, 사주 풀이 주문 기준) ---------- */
export async function todayTotals(d1, now = new Date()) {
  const { from, to } = kstDay(now);
  try {
    const r = await d1.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(price), 0) AS sum FROM report_orders WHERE state = 'paid' AND test = 0 AND COALESCE(json_extract(data, '$.payType'), '') != 'free' AND paid_at >= ? AND paid_at < ?").bind(from, to).first();
    return { n: Number(r?.n || 0), sum: Number(r?.sum || 0) };
  } catch { return null; }
}

/* ---------- 메일 글 ---------- */
/** info: { kind: 'paid'|'add'|'refund'|'partial', label, amount, orderId, payType, name, at, totals:{n,sum}|null, origin } */
export function notifyContent(info) {
  const [short, long] = KIND[info.kind] || KIND.paid, t = info.totals;
  const subject = `[${BRAND}] ${short} ${won(info.amount)} · ${info.label}`.replace(/[\r\n]+/g, ' ').slice(0, 180);
  const text = [`[${BRAND}] ${long}`, '',
    `시각: ${kstStamp(info.at || new Date())} (KST)`,
    `상품: ${info.label}`,
    `금액: ${won(info.amount)}${info.kind === 'refund' ? ' (환불)' : info.kind === 'partial' ? ' (부분 취소)' : ''}`,
    `주문번호: ${info.orderId}`,
    ...(info.mulNo ? [`페이앱 결제번호: ${String(info.mulNo).slice(0, 40)}`] : []),
    `결제수단: ${payLabel(info.payType)}`,
    `손님: ${initialOf(info.name)} (이름 첫 글자만 표시)`,
    t ? `오늘 누적: ${t.n}건 · ${won(t.sum)} (한국 시각 오늘, 결제 완료 기준, 테스트 주문 제외${info.kind === 'refund' ? ', 이 환불 반영 뒤' : ''})` : '오늘 누적: 집계하지 못했어요(관리자 화면에서 확인해 주세요)',
    '', `관리자 화면: ${info.origin || 'https://saju.pinda.kr'}/admin`,
    '이 메일에는 손님의 휴대폰 번호와 생년월일을 넣지 않습니다.'].join('\n');
  return { subject, text };
}

/* ---------- 보내기 ---------- */
const HINT = {
  no_binding: 'send_email 바인딩(NOTIFY_MAIL)이 없어요. wrangler.toml 의 [[send_email]] 과 배포를 확인해 주세요.',
  no_address: '받는 주소(NOTIFY_TO)나 보내는 주소(NOTIFY_FROM)가 비어 있어요.',
  E_RECIPIENT_NOT_ALLOWED: '받는 주소가 아직 확인되지 않았어요. Cloudflare 가 보낸 확인 메일의 링크를 눌러 주세요(대시보드 → pinda.kr → Email → Email Routing → Destination addresses).',
  E_RECIPIENT_PLAN_RESTRICTED: '받는 주소가 아직 확인되지 않았어요. Cloudflare 가 보낸 확인 메일의 링크를 눌러 주세요(대시보드 → pinda.kr → Email → Email Routing → Destination addresses).',
  E_SENDER_DOMAIN_NOT_AVAILABLE: '보내는 도메인(pinda.kr)의 메일 설정이 필요해요. 대시보드 → pinda.kr → Email 에서 Email Routing 이 켜져 있는지 확인해 주세요.',
  E_SENDER_DOMAIN_NOT_CONFIGURED: '보내는 도메인(pinda.kr)의 메일 설정이 필요해요. 대시보드 → pinda.kr → Email 에서 Email Routing 이 켜져 있는지 확인해 주세요.',
  E_EMAIL_SENDING_NOT_READY: '메일 설정이 아직 준비 중이에요. 몇 분 뒤 다시 눌러 주세요.',
};
const rawMime = (from, to, subject, text) => {   // 옛 방식(EmailMessage)용 원문. 제목·본문은 UTF-8 base64
  const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const body = (b64(text).match(/.{1,76}/g) || []).join('\r\n');
  return [`From: =?UTF-8?B?${b64(BRAND + ' 알림')}?= <${from}>`, `To: <${to}>`, `Subject: =?UTF-8?B?${b64(subject)}?=`, `Message-ID: <${crypto.randomUUID()}@${from.split('@')[1]}>`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', body, ''].join('\r\n');
};
/** 바인딩으로 한 통 보낸다. 먼저 새 방식(글자 그대로 넘김), 그 방식을 모르는 실행 환경이면 옛 방식(EmailMessage)으로 한 번 더 */
async function viaBinding(binding, { from, to, subject, text }) {
  try { const r = await binding.send({ from: { email: from, name: BRAND + ' 알림' }, to, subject, text }); return r?.messageId || ''; }
  catch (e) {
    if (e?.code || !(e instanceof TypeError)) throw e;   // 메일 서비스가 돌려준 오류는 그대로(다시 보내지 않는다)
    const { EmailMessage } = await import('cloudflare:email');
    await binding.send(new EmailMessage(from, to, rawMime(from, to, subject, text)));
    return '';
  }
}
/** 한 통 보내고 결과를 돌려준다. 예외를 던지지 않는다. o: { kind, orderId, mailer(점검용 대체 발송기) } → { ok, to, id?, code?, error?, hint? } */
export async function sendNotify(env, { subject, text }, o = {}) {
  const to = String(env?.NOTIFY_TO || '').trim(), from = String(env?.NOTIFY_FROM || '').trim(), out = { ok: false, to: mask(to) };
  try {
    if (!to || !from) Object.assign(out, { code: 'no_address' });
    else if (!o.mailer && !env.NOTIFY_MAIL) Object.assign(out, { code: 'no_binding' });
    else { out.id = await (o.mailer ? o.mailer({ from, to, subject, text }) : viaBinding(env.NOTIFY_MAIL, { from, to, subject, text })) || ''; out.ok = true; }
  } catch (e) { Object.assign(out, { code: String(e?.code || e?.name || 'error').slice(0, 60), error: String(e?.message || e).slice(0, 300) }); }
  if (!out.ok) out.hint = HINT[out.code] || '';
  const line = `[notify] ${out.ok ? '보냄' : '실패'} ${o.kind || '-'} ${o.orderId || '-'} → ${out.to}${out.ok ? '' : ` (${out.code}${out.error ? ': ' + out.error : ''})`}`;
  out.ok ? console.log(line) : console.error(line);
  try {   // 발송 기록(표가 아직 없으면 콘솔 로그만 남는다)
    if (env?.DB) await env.DB.prepare('INSERT INTO notify_log (at, kind, order_id, subject, ok, error) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(new Date().toISOString(), String(o.kind || ''), String(o.orderId || ''), subject.slice(0, 200), out.ok ? 1 : 0, out.ok ? null : `${out.code}${out.error ? ': ' + out.error : ''}`.slice(0, 300)).run();
  } catch {}
  return out;
}
export async function recentNotify(d1, n = 8) { try { return (await d1.prepare('SELECT at, kind, order_id, subject, ok, error FROM notify_log ORDER BY id DESC LIMIT ?').bind(n).all()).results; } catch { return null; } }

/** 주문 하나의 알림을 만들어 보낸다(결제 통보 처리 뒤에 waitUntil 로 부른다). 테스트 주문은 보내지 않는다. 예외를 던지지 않는다.
    o: { kind, order(사주 풀이 주문), parent(추가 구매·가족 추가의 원래 주문, 없으면 찾아 본다), payType, amount, origin, store, mailer } */
export async function notifyReportOrder(env, o) {
  try {
    const order = o.order;
    if (!order || order.test) return { ok: false, skipped: 'test' };
    let parent = o.parent || null;
    if (!parent && order.parentId && env?.DB) {   // 가족 추가·추가 구매: 원래 주문의 상품 이름을 같이 적는다
      try { const r = await env.DB.prepare('SELECT plan_id, data FROM report_orders WHERE id = ?').bind(order.parentId).first(); if (r) parent = { planId: r.plan_id, data: JSON.parse(r.data || '{}') }; } catch {}
    }
    const info = { kind: o.kind, label: productLabel(order, parent), amount: Number(o.amount ?? order.price) || 0, orderId: order.id, payType: o.payType ?? order.data?.payType, name: order.people?.[0]?.name || order.data?.buyerName || '',
      mulNo: o.mulNo, at: new Date(), totals: await todayTotals(env.DB), origin: o.origin };
    return await sendNotify(env, notifyContent(info), { kind: o.kind, orderId: order.id, mailer: o.mailer });
  } catch (e) { console.error('[notify] 알림을 만들지 못함:', e?.message); return { ok: false, code: 'build_failed', error: String(e?.message || e).slice(0, 200) }; }
}
/** 사주 풀이가 아닌 주문(예전 질문권 등)의 알림. o: { kind, label, amount, orderId, payType, name, origin } */
export async function notifyPlainOrder(env, o) {
  try { return await sendNotify(env, notifyContent({ ...o, at: new Date(), totals: await todayTotals(env.DB) }), { kind: o.kind, orderId: o.orderId, mailer: o.mailer }); }
  catch (e) { console.error('[notify] 알림을 만들지 못함:', e?.message); return { ok: false, code: 'build_failed' }; }
}
/** 관리자 화면의 "알림 메일 시험 보내기": 실제로 한 통 보내고 결과와 최근 발송 기록을 돌려준다 */
export async function adminNotifyTest(env, origin, mailer) {
  const totals = await todayTotals(env.DB);
  const msg = notifyContent({ kind: 'paid', label: '시험 메일 (실제 결제 아님)', amount: 0, orderId: 'TEST-' + Date.now().toString(36).toUpperCase(), payType: 'test', name: '시험', at: new Date(), totals, origin });
  msg.subject = '[' + BRAND + '] 알림 메일 시험'; msg.text = msg.text.replace('[' + BRAND + '] 결제 완료', '[' + BRAND + '] 알림 메일 시험 (실제 결제가 아니에요)');
  const res = await sendNotify(env, msg, { kind: 'test', orderId: 'ADMIN-TEST', mailer });
  return { ...res, from: String(env?.NOTIFY_FROM || ''), totals, recent: await recentNotify(env.DB) };
}
