// 결제 전환(CRO) 화면 기능: 카피 읽기, 계산값 규칙·빈칸, 무료 미끼 배너, 결제 뒤 추가 구매 제안, 신년 배너, 신뢰 블록, 실제 구매 수
// 원리와 금지 사항은 docs/revamp/CRO.md. 카피는 content/personas/cro.json(인물별) · cro-common.json(공통) → (sync-data) → cro.gen.js 로 들어온다.
//   인물: desire · target · hero{ribbon,title,subtitle} · story[] · curious[{q,ch}] · tocTeasers[{no,map,title,teaser}] · cliffhanger[2] · secondChapter · cta{bar,pay} · upsellAfter[{personaId,when,why,whyDefault}] · seasonal
//   공통: rules(규칙 이름과 뜻) · homeHero(+seasonalBanner) · categories · freeBait{banners,fallback} · payment{trust,buttons,reassure} · reportEnd · familyAdd · storyCaption
// 카피의 규칙(when)은 이름만 쓰고, 계산식은 아래 RULES 에 코드로 둔다(카피 파일의 expr 글자는 설명이고 실행하지 않는다).
// 카피가 없거나 실제 풀이와 어긋나면(장 수·가격·2장 위치) 사실만 적은 기본 문구로 대체한다. 가짜 인원수·가짜 마감·가짜 후기·공포·단정 금지.
import GEN from './cro.gen.js';
import { esc } from './layout.js';
import { fill } from '../report/index.js';
import { josa } from '../ilju/data.js';
import { deepNovol, volLeft } from './vol.js';   // 분량 표현(○장·○자·1장 전체) 빼기(15차)
import { noprice } from './noprice.js';   // 금액은 결제 판에서만(19차)
import { SELLERS, TODAY, PACKS, PACKAGE, ADDON, findTeacher, teacherByPersona, teacherName, teacherPhotoS, personaId, planIncludes, planPrice, won } from './teachers.js';

const DATA = (() => { try { return JSON.parse(GEN.json) || {}; } catch { return {}; } })();
// 카피는 읽어 올 때 분량 표현을 뺀 글로 바꿔 쓴다(vol.js): "12장으로 짚어 드립니다" → "짚어 드립니다", "1장 무료" → "첫 풀이 무료", "7장과 8장에 2027…" → "이 풀이에 2027…".
// 예고 문구(cliffhanger)는 규칙으로 못 바꾼 문장을 통째로 뺀다. 원문(RAW)은 장 차례를 옮기는 계산(chapterMapper)과 '그 장이 실제로 있는지' 확인에만 쓴다
const KEEP = ['map', 'secondChapter', 'when', 'personaId', 'to', 'id', 'group', 'em'];   // 글이 아닌 값(장 키·규칙 이름·인물 id)은 그대로
const prep = d => ({ raw: d?.personas || {}, p: deepNovol(d?.personas || {}, { dropKeys: ['cliffhanger'], keepKeys: KEEP }), c: deepNovol(d?.common || {}, { keepKeys: KEEP }) });
let { raw: RAW, p: P, c: C } = prep(DATA);
/** 점검용: 카피를 바꿔 끼워 화면이 카피를 제대로 쓰는지 본다(운영 코드는 부르지 않는다) */
export const _setCro = d => { ({ raw: RAW, p: P, c: C } = prep(d)); };
const rawOf = t => (t && (RAW[personaId(t)] || RAW[t.id])) || {};
export const croCount = () => Object.keys(P).length;
/** 그 인물의 카피(없으면 빈 객체). 기존 선생님은 인물 id(love → eul)로 찾는다 */
export const croOf = t => (t && (P[personaId(t)] || P[t.id])) || {};
const list = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
const kst = (now = new Date()) => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const fixJosa = s => String(s || '').replace(/(\S+?)은\(는\)/g, (m, w) => josa(w, '은', '는')).replace(/(\S+?)이\(가\)/g, (m, w) => josa(w, '이', '가'));

/* ---------- 신년 시즌: 사주에서 새해는 입춘부터. 실제 날짜라서 그날이 지나면 문구를 바꾸거나 내린다 ---------- */
export const IPCHUN_2027 = '2027-02-04';
export const beforeIpchun = (now = new Date()) => kst(now) < IPCHUN_2027;
const daysToIpchun = (now = new Date()) => Math.round((Date.parse(IPCHUN_2027 + 'T00:00:00Z') - Date.parse(kst(now) + 'T00:00:00Z')) / 864e5);

/* ---------- 계산값 규칙(카피의 when) ---------- */
// 도화 판정은 엔진과 같다(19차, src/report/features.js sinsalOf): 연지·일지가 속한 삼합의 도화 글자(子·午·卯·酉)가 다른 기둥 지지에 있을 때. 사주 풀이의 신살 블록과 같은 결과가 나온다
const DOHWA_POS = { year: '연지', month: '월지', day: '일지', hour: '시지' };
const dohwaOf = f => { const d = f.sinsal?.dohwa; return d?.has ? d.at.map(a => ({ pos: DOHWA_POS[a], hanja: f.pillars[a]?.ganzhi?.[1], ko: f.pillars[a]?.ko?.[1] })).filter(x => x.hanja) : []; };
const nextDaeun = f => { const l = f.daeun?.list, i = l ? (Number.isInteger(f.daeun.currentIndex) ? f.daeun.currentIndex : l.findIndex(d => d.current)) : -1; return i >= 0 ? l[i + 1] || null : null; };
export const RULES = {
  always: () => true,
  dohwa: f => dohwaOf(f).length > 0,                                   // 연지·일지 기준 삼합 도화 글자가 다른 기둥에 있음(엔진 sinsalOf 와 같음)
  wealthOver: f => f.groups.재성.level === '과다', wealthUnder: f => f.groups.재성.level === '부족',
  gwanOver: f => f.groups.관성.level === '과다', gwanUnder: f => f.groups.관성.level === '부족',
  spouseStarUnder: f => f.spouse?.level === '부족',                      // 성별이 없으면 level 이 비어 거짓
  palaceChung: f => f.spouse?.palace === 'chung', palaceHap: f => f.spouse?.palace === 'hap',
  seunUnfit: f => f.seun?.fit === 'unfit', seunGood: f => ['용신', '희신'].includes(f.seun?.fitLevel),
  daeunSoon: (f, x) => { const n = nextDaeun(f), d = n ? n.startYear - x.year : -1; return d >= 0 && d <= 2; },   // 다음 대운이 올해~2년 안에 시작
  age30plus: f => f.age?.full >= 30,
  hasChild: (f, x) => x.hasChild === true,                               // 입력에서 "자녀가 있어요"를 고른 경우만(추측하지 않음)
  childSchoolAge: f => f.age?.full >= 8 && f.age?.full <= 18,
};
/** 규칙 이름이 그 사람에게 맞는가. f 가 없거나 모르는 규칙이면 거짓(always 만 참) */
export function ruleOk(name, f, x = {}) {
  if (!name || name === 'always') return true;
  const r = RULES[name];
  if (!r || !f) return false;
  try { return !!r(f, { year: +kst(x.now).slice(0, 4), hasChild: x.hasChild }); } catch { return false; }
}
/** 카피 빈칸 값(cro-common.json placeholders). 계산값은 그 사람의 실제 값만 넣는다 */
export function varsOf(f, extra = {}) {
  const v = { name: extra.name ?? f?.name ?? '', addonPrice: won(ADDON.price).replace('원', ''), ...extra };
  const d = daysToIpchun(extra.now); if (d > 0) v.daysToIpchun = d;
  if (!f) return v;
  const dh = dohwaOf(f), nx = nextDaeun(f), same = dh.length > 1 && dh.every(x => x.hanja === dh[0].hanja);
  return { ...v, age: f.age?.full, dayBranchKo: f.dayBranch?.ko, wealthPct: f.groups.재성.pct, gwanPct: f.groups.관성.pct, yongsin: f.yongsin?.eokbu?.element, seunFitLevel: f.seun?.fitLevel,
    nextDaeunKo: nx?.ko, nextDaeunYear: nx?.startYear, nextDaeunAge: nx?.age, dohwaPos: dh.length ? (same ? dh.map(x => x.pos).join('와 ') : dh[0].pos) : '', dohwaBranch: dh[0]?.hanja, dohwaBranchKo: dh[0]?.ko };
}
/** 빈칸 채우기. 채우지 못한 빈칸이 하나라도 있으면 빈 글을 돌려준다(반쯤 빈 문장을 내보내지 않는다) */
export function fillCopy(text, vars) {
  const miss = [], out = fixJosa(fill(String(text || ''), vars || {}, miss));
  return miss.some(k => k !== 'name') || out.includes('{{') ? '' : out;
}
export const fillName = (text, name) => fillCopy(text, { name: name || '' });

/* ---------- 상세페이지 문구 ---------- */
/** 사주 풀이 장의 출처(src) → 카피의 map 표기. ch3 → ch3 · y5 → y27.5 · y27(분야별 한 분야) → y27.5 · g3 → gh.3 · 자녀 kid.* 는 그대로 */
export const mapKeyOf = src => (/^y\d+$/.test(src) && src !== 'y27' ? 'y27.' + src.slice(1) : src === 'y27' ? 'y27.5' : /^g\d+$/.test(src) ? 'gh.' + src.slice(1) : String(src || ''));
/** 카피의 장별 제목·예고: map → { no, title, teaser } (같은 map 이 두 번이면 첫 번째) */
export function chapterCopy(t) {
  const m = new Map();
  for (const x of list(croOf(t).tocTeasers)) if (x?.map && !m.has(x.map)) m.set(x.map, { no: x.no, title: x.title || '', teaser: x.teaser || '' });
  return m;
}
/* 15차부터 화면에는 장 번호·장 수를 내보내지 않는다(vol.js). 아래 계산은 (1) 질문 카드가 가리키는 장의 제목을 찾고 (2) 카피가 가리킨 장이 그 사람 풀이에 실제로 있는지 확인하는 데만 쓴다.
   카피(cro.json)에 적힌 장 번호와 장 수는 심화 장(dp.*)을 끼워 넣기 전 차례다(예: 연애 7장 → 지금 11장, "5장과 6장에 2027" → 지금 7장과 8장).
   글을 고치지 않고 여기서 지금 차례로 옮긴다: 옛 번호 → 그 장의 키 → 실제 풀이(keys, 없으면 인물 자료 차례)에서 몇 번째인지.
   "N장 모두 보기 / N장으로 정리" 처럼 전체 장 수를 말하는 곳은 실제 장 수로 바꾼다. 가리킨 장이 실제 풀이에 없으면 그 문구는 쓰지 않는다('') */
const isDeep = k => /^dp\./.test(k);
// 목차에서 제목 바로 아래에 놓는 한 줄 소개: 제목과 같으면 빼고, "제목: …" 꼴이면 제목 부분을 뗀다
const lineUnder = (teaser, title) => { const s = String(teaser || '').trim(), h = String(title || '').trim(); if (!h || !s.startsWith(h)) return s; const rest = s.slice(h.length); return !rest ? '' : /^\s*[:：]/.test(rest) ? rest.replace(/^\s*[:：]\s*/, '') : s; };
export function chapterMapper(t, keys = null, c = rawOf(t)) {   // c: 카피 원문(분량 표현을 빼기 전). 화면용 카피에는 장 수가 없어 옛 차례인지 가릴 수 없다
  const now = list(t?.persona?.product?.chapters), old = now.filter(k => !isDeep(k)), real = keys && keys.length ? keys : now;
  // 카피가 옛 차례로 적혔는지는 카피가 말하는 전체 장 수로 가린다: 결제 문구(없으면 부제)의 "N장"이 심화 장을 뺀 수와 같으면 옛 차례. 담당자가 새 번호로 고쳐 적으면(N = 지금 장 수) 옮기지 않는다
  const said = +((String((typeof c?.cta === 'object' && c.cta?.pay) || '').match(/(\d+)장/) || String(c?.hero?.subtitle || '').match(/(\d+)장으로/) || [])[1] || 0);
  return { shifted: old.length !== now.length && said === old.length, oldTotal: old.length, total: real.length, at: n => { const k = old[n - 1]; return k ? real.indexOf(k) + 1 : 0; } };
}
export function renumber(text, M) {
  if (!text || !M?.shifted) return text || '';
  let bad = false;
  const out = String(text).replace(/(\d+)(?=((?:\s*[~·]\s*\d+)*)\s*장(으로| 모두|짜리|이면| 가운데| 정독| 분량)?)/g, (m, num, more, count) => {
    if (!more && count && +num === M.oldTotal) return String(M.total);
    const p = M.at(+num); if (!p) bad = true; return String(p || num);
  });
  return bad ? '' : out;
}
/** 상세 화면용 카피. chapters: 실제 풀이의 장 [{ src, title, chars }] (없으면 카피의 목차를 그대로 쓴다: 토정비결) */
export function posterCopy(t, { voice = null, chapters = null, price = t?.price } = {}) {
  const c = croOf(t), p = t.persona || {}, h = c.hero || {}, cc = chapterCopy(t), toc = list(c.tocTeasers);
  const keys = chapters ? chapters.map(ch => mapKeyOf(ch.src)) : null;
  // 질문 카드의 장 번호: 카피의 번호(no) → map → 실제 풀이에서 그 장이 몇 번째인지. 실제 풀이에 없는 장이면 번호를 붙이지 않는다
  const rc = rawOf(t), M = chapterMapper(t, keys, rc), live = raw => !raw || renumber(String(raw), M) !== '';   // 원문이 가리킨 장이 실제 풀이에 있을 때만 그 문구를 쓴다
  const chOf = n => { if (!n) return 0; if (M.shifted) return M.at(n); if (!keys) return n <= Math.max(toc.length, 15) ? n : 0; const map = toc.find(x => x.no === n)?.map; return map ? keys.indexOf(map) + 1 : 0; };   // 심화 장이 낀 인물은 카피 번호가 옛 차례라 M 으로 옮긴다
  const curious = list(c.curious).map(x => (typeof x === 'string' ? { q: x, ch: 0 } : { q: x.q || '', ch: chOf(+x.ch || 0) })).filter(x => x.q);
  const story = list(c.story).flatMap(x => String(x).split(/\n+/)).map(x => x.trim()).filter(Boolean);
  // 결제 버튼: "○○원 결제하고 <내용>" — 내용은 카피의 하단 바 문구("내 돈 그릇 끝까지 보기"), 없으면 결제 문구의 뒷부분, 그것도 마땅치 않으면 "남은 풀이 열기". 장 수는 넣지 않는다
  const bar = (typeof c.cta === 'object' ? c.cta?.bar : c.cta) || '', tail = String((typeof c.cta === 'object' && c.cta?.pay) || '').replace(/^.*?결제하고\s*/, '');
  const what = [bar, tail].find(x => x && [...x].length <= 22 && !volLeft(x) && !/^(전체|모두) ?(보기|열기)$/.test(x) && !/로그인|무료/.test(x)) || '남은 풀이 열기';
  return {
    ribbon: h.ribbon || '', title: h.title || '', subtitle: h.subtitle || '', desire: c.desire || '', target: c.target || '',
    story, storyFallback: !story.length && voice?.story ? voice.story : '', storyCaption: story.length ? fixJosa(String(C.storyCaption || '').replace(/\{\{personaName\}\}/g, teacherName(t))) : '',
    curious: curious.length ? curious : (p.questions || []).map(q => ({ q, ch: 0 })),
    teaserOf: (src, title = '') => lineUnder(cc.get(mapKeyOf(src))?.teaser, title), tocFallback: toc.map(x => ({ title: x.title, teaser: lineUnder(x.teaser, x.title) })),
    cliff: keys && c.secondChapter && keys[1] === c.secondChapter ? list(c.cliffhanger).map((x, i) => (typeof x === 'string' && live(list(rc.cliffhanger)[i]) ? x : '')).filter(Boolean).slice(0, 2) : [],   // 예고 문구는 실제 두 번째 풀이가 카피가 가리킨 장일 때만
    ctaBar: bar, ctaAfter: what, ctaPay: `${String(t.product || '').replace(/\s*풀이$/, '')} 풀이 구매하기`, seasonal: typeof c.seasonal === 'string' && live(rc.seasonal) ? c.seasonal : '',
  };
}

/* ---------- 홈·목록: 히어로, 신년 배너, 카테고리 소개 ---------- */
// 띠 문구의 "선생님 N명"은 지금 실제 인원(유료 인물 + 무료 일광도령)으로 맞춘다
export const homeHero = () => { const h = C.homeHero || {}; return { ribbon: String(h.ribbon || '').replace(/(AI 사주 선생님) \d+명/, `$1 ${SELLERS.length + (TODAY ? 1 : 0)}명`), title: h.title || '', subtitle: h.subtitle || '', primary: h.cta?.primary || '', secondary: h.cta?.secondary || '', trustLine: h.trustLine || '', aiNote: h.aiNote || '', now: h.now || null }; };
export function categoryIntro(cat) { const v = list(C.categories).find(x => x && x.cat === cat); return v ? { title: v.title || '', desc: v.desc || '' } : { title: '', desc: '' }; }
const hrefOf = id => { const t = teacherByPersona(id) || findTeacher(id); return t && !t.soon ? (t.id === 'tojeong' ? '/tojeong' : '/t/' + t.id) : ''; };
/** 신년 배너: 입춘 전(한 해 계획) / 입춘 뒤~4월 말(이번 달 흐름) 두 가지를 같이 내보내고, 보는 날짜에 맞는 것만 보이게 한다. 남은 날수는 실제 날짜 계산 */
export function seasonBanner({ skip = [] } = {}) {
  const sb = C.homeHero?.seasonalBanner || {}, b = sb.beforeIpchun || {}, a = sb.afterIpchun || null;
  const links = v => list(v).map(x => (typeof x === 'string' ? { personaId: x } : x)).map(x => ({ href: hrefOf(x.personaId), id: (teacherByPersona(x.personaId) || {}).id, label: x.label || (teacherByPersona(x.personaId) ? teacherName(teacherByPersona(x.personaId)) : ''), line: x.line || '' })).filter(x => x.href && !skip.includes(x.id));
  const lb = links(b.links).length ? links(b.links) : [{ href: '/t/y2027', id: 'y2027', label: '2027 신년 풀이', line: '' }, { href: '/tojeong', id: 'tojeong', label: '2027 토정비결', line: '' }].filter(x => !skip.includes(x.id));
  if (!lb.length) return '';
  const box = (o, ls, from, until, dday) => `<aside class="season" data-from="${from}" data-until="${until}"${from ? ' hidden' : ''}><p class="sz-e">${esc(o.ribbon || '2027 정미년(丁未年) 신년 운세')}${dday ? ` <b data-dday="${esc(dday)}" hidden></b>` : ''}</p>
<p class="sz-t">${esc(o.title || '새해가 오기 전에, 한 해의 큰 흐름 먼저 보기').replace(/\n/g, '<br>')}</p>
<p class="sz-d">${esc(o.text || '사주에서 새해는 입춘(2027년 2월 4일)에 시작해요. 그 전에 힘이 실리는 달과 쉬어 갈 달을 미리 봐 두세요.')}</p>
<p class="sz-l">${ls.map(x => `<a href="${x.href}">${esc(x.label)}${x.line ? `<small>${esc(x.line)}</small>` : ''}</a>`).join('')}</p></aside>`;
  const la = a ? links(a.links) : [];
  return `<div class="season-w">${box(b, lb, '', IPCHUN_2027, b.dday || '')}${a && la.length ? box(a, la, a.showFrom || IPCHUN_2027, a.showUntil ? nextDay(a.showUntil) : '2027-05-01', '') : ''}</div>
<script>(function(){var w=document.currentScript.previousElementSibling,t=new Date(Date.now()+324e5).toISOString().slice(0,10);[].forEach.call(w.querySelectorAll('.season'),function(e){var f=e.getAttribute('data-from'),u=e.getAttribute('data-until');e.hidden=!((!f||t>=f)&&(!u||t<u));var d=e.querySelector('[data-dday]');if(d){var n=Math.round((Date.parse(u+'T00:00:00Z')-Date.parse(t+'T00:00:00Z'))/864e5);if(n>0){d.textContent=d.getAttribute('data-dday').replace('{{daysToIpchun}}',n);d.hidden=false}}})})()</script>`;
}
const nextDay = d => new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);

/* ---------- 결제 화면: 신뢰 블록과 버튼 문구 ---------- */
const TRUST = [['계산 근거', '한국천문연구원 기준표의 절기 시각과 음력으로 만든 만세력으로 네 기둥을 계산해요. 장마다 어떤 글자와 점수를 근거로 풀었는지 같이 보여 드려요.'],
  ['사주팔자·오행·첫 풀이 무료', '결제 전에 사주팔자와 오행, 첫 번째 풀이 전체, 나머지 풀이의 제목을 먼저 보여 드려요.'],
  ['열람 전 환불', "결제한 뒤에도 '사주 풀이 열람하기'를 누르기 전이면 전액 환불돼요."],
  ['판매자 정보', '상호·대표·사업자등록번호·문의처와 환불 안내 전문은 이 화면 아래에 있어요.']];
export function trustBlock() {
  const rows = list(C.payment?.trust).map(x => [x?.label || x?.title || '', x?.text || '']).filter(x => x[0]);
  return `<ul class="trust">${(rows.length ? rows : TRUST).slice(0, 6).map(([a, b]) => `<li><b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}</li>`).join('')}</ul>`;
}
/** 결제 버튼 문구 틀({{price}} 자리에 금액 숫자). 단품은 posterCopy 의 ctaPay(금액 + 내용 중심 문구)를 먼저 쓴다 */
export const payCopy = () => ({ single: C.payment?.buttons?.single || '{{price}}원 결제하기', bundle: C.payment?.buttons?.bundle || '묶음 {{price}}원 결제하기', reassure: C.payment?.reassure || '', badge: C.payment?.bundle?.badge || 'BEST' });

/* ---------- 무료 미끼(일광도령) 배너: 그 사람 계산값이 규칙에 맞을 때만, 근거와 함께. 결과 사이 세 자리에 최대 3개 ---------- */
// 배너가 보낼 인물(카피의 to.rule 은 글로 적혀 있어 여기서 코드로 옮긴다. 없는 것은 to.default)
const BAIT_TO = { dohwa: f => (f.age?.full < 30 ? 'eul' : 'dongbaek'), gwanUnder: f => (f.age?.full < 28 ? 'gap' : 'cheongun'), daeunSoon: f => (f.age?.full >= 40 ? 'eunha' : 'cheongun') };
const BAIT_DEFAULT = { banners: [], fallback: [{ to: 'mu', title: '내 사주 전체가 궁금하다면', text: '방금 계산한 사주팔자로 평생 사주의 첫 풀이를 무료로 먼저 볼 수 있어요.', button: '평생 사주 첫 풀이 무료로 보기' },
  { to: 'eul', title: '연애가 늘 비슷하게 흘러간다면', text: '배우자 자리(일지)의 글자로 내가 편안해하는 사람의 모습을 짚어 드려요.', button: '연애 풀이 첫 풀이 무료로 보기' }] };
export function baitBanners(f, { name = '', hasChild = false, now = new Date(), n = 3 } = {}) {
  const src = C.freeBait?.banners ? C.freeBait : BAIT_DEFAULT, vars = varsOf(f, { name, now }), early = beforeIpchun(now), today = kst(now);
  const out = [], people = new Set(), groups = new Set();
  const push = (b, toId, basis) => {
    const t = teacherByPersona(toId) || findTeacher(toId);
    if (!t || t.free || t.soon || people.has(t.id) || out.length >= n) return;
    const title = fillCopy(b.title, vars), text = fillCopy(b.text, vars);
    if (!title || !text) return;
    people.add(t.id); out.push({ t, title, text, basis: basis ? fillCopy(basis, vars) : '', button: b.button || `${teacherName(t)}의 ${t.cat} 첫 풀이 무료로 보기` });
  };
  if (f) for (const b of list(src.banners).slice().sort((x, y) => (early && x.group === 'y2027' ? 0 : x.priority || 9) - (early && y.group === 'y2027' ? 0 : y.priority || 9))) {
    if (out.length >= n) break;
    if ((b.group && groups.has(b.group)) || !ruleOk(b.when, f, { hasChild, now })) continue;
    const before = out.length; push(b, BAIT_TO[b.id] ? BAIT_TO[b.id](f) : b.to?.default, b.basis);
    if (out.length > before && b.group) groups.add(b.group);
  }
  for (const b of list(src.fallback)) { if (out.length >= n) break; if (b.showUntil && today > b.showUntil) continue; push(b, b.to, ''); }   // 모자라면 기본 배너로 채운다(근거 줄 없음)
  return out;
}
export const baitHtml = b => `<a class="bait" href="${b.t.id === 'tojeong' ? '/tojeong' : '/t/' + b.t.id}"><img src="${teacherPhotoS(b.t)}" alt="${esc(teacherName(b.t))} (AI로 만든 이미지)" width="96" height="96" loading="lazy" decoding="async">
<span><b>${esc(b.title)}</b><em>${esc(b.text)}</em>${b.basis ? `<small>${esc(b.basis)}</small>` : ''}<i>${esc(b.button)} →</i></span></a>`;

/* ---------- 결제 뒤 추가 구매(업셀): 추천 인물 2명 + 실제 묶음가로 올려 사는 길 ---------- */
/** 추천 2명: 카피(upsellAfter)의 순서대로. 규칙(when)이 그 사람에게 맞으면 why(계산값을 넣은 문구), 아니면 whyDefault. 없으면 인물 자료의 연결 인물 */
export function upsellFor(t, f, owned = [], name = '', x = {}) {
  const vars = varsOf(f, { name, now: x.now }), seen = new Set(owned), out = [];
  const add = (u, why, hit) => { if (!u || u.free || u.soon || seen.has(u.id) || out.length >= 2) return; seen.add(u.id); out.push({ t: u, why: why || fillCopy(u.persona?.title || u.line, vars), hit: !!hit }); };
  for (const u of list(croOf(t).upsellAfter)) {
    if (!u?.personaId) continue;
    const hit = !!u.when && u.when !== 'always' && ruleOk(u.when, f, x), why = (hit || u.when === 'always') && fillCopy(u.why, vars);
    add(teacherByPersona(u.personaId) || findTeacher(u.personaId), why || fillCopy(u.whyDefault || u.why, vars), hit && !!why);
  }
  for (const id of t?.up || []) add(findTeacher(id), '', false);
  return out;
}
/** 추가 구매 값 계산. planId: 단품 또는 묶음. owned: 이미 가진 풀이 id 들, paid: 그 풀이들에 실제로 낸 돈.
    단품은 제값. 묶음은 가진 풀이를 모두 포함할 때만 "묶음가 − 이미 낸 돈"(차액)이고, 따로 사는 값보다 쌀 때만 내놓는다. 안 되면 null */
export function upgradeQuote(planId, owned, paid) {
  const inc = planIncludes(planId) || (SELLERS.some(t => t.id === planId) ? [planId] : null);
  if (!inc) return null;
  const add = inc.filter(id => !owned.includes(id));
  if (!add.length || add.some(id => { const t = SELLERS.find(x => x.id === id); return !t || t.soon; })) return null;
  const sum = add.reduce((n, id) => n + planPrice(id), 0);
  if (inc.length === 1) return { planId, add, price: sum, listSum: sum, saving: 0, pack: 0 };
  if (!owned.every(id => inc.includes(id))) return null;
  const packPrice = planPrice(planId), price = packPrice - paid;
  return price > 0 && price < sum ? { planId, add, price, listSum: sum, saving: sum - price, pack: packPrice, paid } : null;
}
/** 화면에 내놓을 선택지: 추천 인물이 든 묶음 가운데 차액이 맞는 것(추천을 많이 덮는 것, 싼 것 먼저) 최대 2개 + 추천 인물 단품 */
export function upgradeOptions(picks, owned, paid) {
  const ids = picks.map(p => p.t.id), singles = ids.map(id => upgradeQuote(id, owned, paid)).filter(Boolean), hit = q => q.add.filter(id => ids.includes(id)).length;
  const packs = [PACKAGE, ...PACKS].map(p => upgradeQuote(p.id, owned, paid)).filter(q => q && hit(q)).sort((a, b) => hit(b) - hit(a) || a.price - b.price).slice(0, 2);
  return [...packs, ...singles];
}
export const quoteLabel = q => q.add.map(id => { const t = SELLERS.find(x => x.id === id); return `${teacherName(t)} · ${t.product}`; }).join(' + ');

/* ---------- 실제 구매 수: 결제 완료(테스트 제외) 건수를 인물별로 세고, 30건 이상일 때만 보여 준다 ---------- */
export const SOLD_MIN = 30;
let soldMemo = { at: 0, map: {} };
export async function soldCounts(store, productsOf) {
  if (!store?.paidCounts) return {};
  if (Date.now() - soldMemo.at < 600e3) return soldMemo.map;
  try {
    const map = {};
    for (const r of await store.paidCounts()) {
      let ids = []; try { ids = r.added ? JSON.parse(r.added) : productsOf(r.plan_id); } catch { ids = []; }
      for (const id of ids || []) map[id] = (map[id] || 0) + Number(r.n || 0);
    }
    soldMemo = { at: Date.now(), map };
  } catch { soldMemo = { at: Date.now() - 540e3, map: soldMemo.map }; }   // 실패하면 1분 뒤 다시
  return soldMemo.map;
}
export const soldLine = (t, counts) => { const n = counts?.[t.id] || 0; return n >= SOLD_MIN ? `${teacherName(t)} 사주 풀이를 본 분 ${n.toLocaleString('ko-KR')}명` : ''; };
export const _resetSold = () => { soldMemo = { at: 0, map: {} }; };

/* ---------- 사주 풀이 끝: 닫는 한 줄, 다른 선생님 추천, 가족·자녀 추가 권유 ---------- */
/** kind: 'child'(자녀 상품) | 'gunghap' | 'y2027' | 'tojeong' | ''. saving: 묶음으로 올릴 때 실제로 덜 내는 금액(없으면 0) */
export function endCopy({ name = '', kind = '', saving = 0, hit = false } = {}) {
  const r = C.reportEnd || {}, a = C.familyAdd || {}, v = { name, saving: saving ? saving.toLocaleString('ko-KR') : '', addonPrice: won(ADDON.price).replace('원', '') };
  // "계산값으로 골랐다"는 제목·안내는 추천 가운데 그 사람 계산값 규칙이 실제로 맞은 것이 있을 때만 쓴다
  return { closing: fillCopy(r.closing, v), recTitle: (hit && fillCopy(r.recommendTitle, v)) || '이어서 보면 좋은 풀이', recText: (hit && fillCopy(r.recommendLead, v)) || '방금 읽은 이야기와 이어지는 주제예요. 첫 풀이는 무료로 먼저 볼 수 있어요.',
    bundle: saving ? fillCopy(r.bundleAfterPay?.text, v) || `묶음으로 올리면 따로 살 때보다 ${v.saving}원 적게 결제돼요. 기한은 없어요.` : '',
    addTitle: a.title || (kind === 'child' ? '다른 아이도 같은 풀이로' : '가족·연인의 사주도 같은 풀이로'),
    addText: noprice(fillCopy(a.variants?.[kind] || a.text, v)) || (kind === 'child' ? '형제자매 한 명을 추가하면 같은 풀이를 그 아이 기준으로 한 번 더 만들어 드려요.' : '한 사람을 추가하면 구매한 풀이를 그 사람 기준으로 한 번 더 만들어 드려요.'),
    addCta: noprice(a.button || '') || '한 사람 추가하기', kidTitle: '아이의 기질이 궁금하다면', kidText: '아이 생년월일로 타고난 기질과 통하는 말투를 부모님께 풀어 드려요. 첫 풀이는 무료예요.' };
}
export const recCard = r => `<a class="rec" href="${r.t.id === 'tojeong' ? '/tojeong' : '/t/' + r.t.id}"><img src="${teacherPhotoS(r.t)}" alt="${esc(teacherName(r.t))} (AI로 만든 이미지)" width="96" height="96" loading="lazy" decoding="async">
<span><em>${esc(r.t.cat)} · ${esc(teacherName(r.t))}${r.hit ? ' · 내 계산값 기준' : ''}</em><b>${esc(noprice(r.why))}</b><i>첫 풀이 무료 →</i></span></a>`;   // 금액은 결제 판에서만(19차)
