/* 유입 집계 (2026-11-24): 어디서 들어와 어느 페이지에 먼저 닿았는지 날짜별로 센다.
   · 모든 화면의 /js/hit.js 가 브라우저 탭 세션마다 한 번 POST /api/hit 로 { r: document.referrer, s: utm_source, m: utm_medium, p: 첫 페이지 경로 } 를 보낸다.
   · 서버는 출처를 몇 가지 이름(naver·google·threads …)으로 묶어 traffic_daily(날짜, 출처, 첫 페이지, 수)에 1을 더한다.
   · IP·기기·쿠키는 남기지 않는다. 검색봇·미리보기 봇은 세지 않는다. 결과는 /admin 의 '유입' 표. */

const HOSTS = [   // [출처 이름, 레퍼러 호스트 정규식]
  ['naver', /(^|\.)naver\.(com|net)$|(^|\.)naver\.me$/], ['google', /(^|\.)google\.[a-z.]+$|(^|\.)googleapis\.com$/], ['daum', /(^|\.)(daum\.net|kakao\.com)$/],
  ['bing', /(^|\.)bing\.com$/], ['threads', /(^|\.)threads\.(net|com)$/], ['instagram', /(^|\.)instagram\.com$/], ['facebook', /(^|\.)facebook\.com$|(^|\.)fb\.me$/],
  ['x', /(^|\.)(x\.com|twitter\.com|t\.co)$/], ['youtube', /(^|\.)youtube\.com$|(^|\.)youtu\.be$/], ['kakaotalk', /(^|\.)kakaotalk\.com$|(^|\.)kakao\.co\.kr$/],
  ['pinda', /(^|\.)pinda\.kr$/],
];
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|kakaotalk-scrap|yeti|daumoa|headless|lighthouse|python|curl|wget/i;
const clean = (s, n) => String(s || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, n);

/** 출처 이름. utm_source 가 있으면 그것(share·site·threads …), 없으면 레퍼러 호스트, 둘 다 없으면 direct */
export function sourceOf({ r = '', s = '', host = '' } = {}) {
  const utm = clean(s, 24); if (utm) return utm;
  let h = ''; try { h = new URL(String(r)).hostname.toLowerCase(); } catch { return 'direct'; }
  if (!h) return 'direct';
  if (host && (h === host || h.endsWith('.' + host))) return 'internal';   // 사이트 안에서 새 탭으로 연 경우
  for (const [name, re] of HOSTS) if (re.test(h)) return name;
  return 'ref:' + h.replace(/^www\./, '').slice(0, 30);
}
/** 첫 페이지를 묶어 센다: 공유 카드·주문 같은 개별 주소는 한 줄로 */
export function pageOf(p = '') {
  const s = String(p || '/').split(/[?#]/)[0].slice(0, 80) || '/';
  if (/^\/(s|report|og)\//.test(s)) return s.replace(/^(\/[a-z]+)\/.*$/, '$1/*');
  return s.replace(/\/+$/, '') || '/';
}

/** POST /api/hit 처리. 봇·형식 오류는 조용히 무시 */
export async function recordHit(d1, body, { ua = '', host = '', now = Date.now() } = {}) {
  if (!d1 || BOT.test(ua) || !body || typeof body !== 'object') return false;
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
  const src = sourceOf({ r: body.r, s: body.s, host }), medium = clean(body.m, 24), page = pageOf(body.p);
  await d1.prepare(`INSERT INTO traffic_daily (day, src, medium, page, n) VALUES (?, ?, ?, ?, 1)
    ON CONFLICT (day, src, medium, page) DO UPDATE SET n = n + 1`).bind(day, src, medium, page).run();
  return true;
}

/** 관리자 표: 최근 days 일의 날짜×출처, 출처별 합계, 많이 들어온 첫 페이지 */
export async function trafficStats(d1, days = 14, now = Date.now()) {
  const from = new Date(now + 9 * 3600e3 - (days - 1) * 864e5).toISOString().slice(0, 10);
  const [byDay, bySrc, byPage] = await d1.batch([
    d1.prepare('SELECT day, src, SUM(n) n FROM traffic_daily WHERE day >= ? GROUP BY day, src ORDER BY day DESC').bind(from),
    d1.prepare('SELECT src, SUM(n) n FROM traffic_daily WHERE day >= ? GROUP BY src ORDER BY n DESC').bind(from),
    d1.prepare('SELECT page, src, SUM(n) n FROM traffic_daily WHERE day >= ? GROUP BY page, src ORDER BY n DESC LIMIT 40').bind(from),
  ]);
  return { from, days, byDay: byDay.results, bySrc: bySrc.results, byPage: byPage.results };
}
