// 생년월일 → 일주 캐릭터 카드, 두 일주의 케미, 궁합 초대 토큰
// 만세력 계산은 src/charts.js 의 함수만 호출한다 (여기서 직접 계산하지 않음).
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { calculateSajuReading, compareDayPillars } from '../charts.js';
import { characters, characterByGanji, findCharacter, STEMS_H, BR_H, STEMS_K, BR_K, ELEMENTS, josa } from './data.js';

const CALENDARS = ['양력', '음력', '음력(윤달)'];
const PILLAR = /[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/;
const ST_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], BR_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const LABELS = ['연주', '월주', '일주', '시주'];
const koOf = g => STEMS_K[STEMS_H.indexOf(g[0])] + BR_K[BR_H.indexOf(g[1])];

// 화면 입력값 정리: 날짜는 YYYY-MM-DD 또는 숫자 8자리, 시간은 HH:MM (모르면 빈 값)
export function cleanBirth(b) {
  if (!b || typeof b !== 'object') return null;
  const digits = String(b.date || '').replace(/\D/g, '');
  if (digits.length !== 8) return null;
  const date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  const t = String(b.time || '').match(/^(\d{1,2}):(\d{2})$/);
  const time = t && +t[1] < 24 && +t[2] < 60 ? `${t[1].padStart(2, '0')}:${t[2]}` : '';
  const gender = /^(여|f)/i.test(b.gender || '') ? '여성' : /^(남|m)/i.test(b.gender || '') ? '남성' : '';
  return { date, calendar: CALENDARS.includes(b.calendar) ? b.calendar : '양력', time, gender };
}

// charts.js 결과에서 기둥 한자를 뽑음 (출력 형식이 조금 바뀌어도 한자 두 글자만 찾으면 되게)
const pillarOf = x => (String(typeof x === 'string' ? x : JSON.stringify(x ?? '')).match(PILLAR) || [])[0] || null;

export function readBirth(input, now = new Date()) {
  const birth = cleanBirth(input);
  if (!birth) return { error: 'invalid_birth' };
  let r;
  try { r = calculateSajuReading(birth, now); } catch (e) { console.error('[ilju] calc', e); return { error: 'calc_failed' }; }
  if (!r) return { error: 'invalid_birth' };
  const pillars = (r.pillars || []).map(pillarOf).filter(Boolean);
  const day = pillarOf(r.dayPillar) || pillars[2];
  const char = day && characterByGanji(day);
  if (!char) return { error: 'calc_failed' };
  const count = [0, 0, 0, 0, 0];
  for (const p of pillars) { count[ST_EL[STEMS_H.indexOf(p[0])]]++; count[BR_EL[BR_H.indexOf(p[1])]]++; }
  const total = pillars.length * 2, max = Math.max(...count);
  const strong = ELEMENTS.filter((_, i) => count[i] === max), none = ELEMENTS.filter((_, i) => count[i] === 0);
  const hour = birth.time ? +birth.time.slice(0, 2) : null;
  return {
    char, hasTime: !!r.hasTime && !!birth.time, gender: birth.gender,
    pillars: pillars.map((p, i) => ({ label: LABELS[i], ko: koOf(p), hanja: p })),
    elements: ELEMENTS.map((el, i) => ({ el, n: count[i] })), total,
    elementNote: `${strong.join('·')} 기운이 가장 많${none.length ? `고, ${josa(none.join('·'), '은', '는')} 원국 글자 겉에 드러나 있지 않아요` : '아요'}.`,
    notes: [
      !birth.time ? '태어난 시간을 몰라 연·월·일 세 기둥(6글자)으로 봤어요. 일주 캐릭터는 시간 없이도 정해져요.' : null,
      hour === 23 || hour === 0 ? '밤 11시~새벽 1시 사이에 태어났다면 일주를 당일로 볼지 다음 날로 볼지 보는 방법에 따라 달라질 수 있어요.' : null,
      !birth.time ? '단, 밤 11시 이후에 태어났다면 일주가 달라질 수 있으니 시간을 알게 되면 다시 확인해 보세요.' : null,
    ].filter(Boolean),
  };
}

/* ---------- 두 일주의 케미 (천간합·지지합·충 근거 한 줄) ---------- */
const GEN = ['상생(서로 살려 주는 관계)', '상극(서로 다듬는 관계)'];
export function chemistry(a, b) {   // a, b: 캐릭터
  let rel = [];
  try { rel = compareDayPillars(a.ganji, b.ganji) || []; } catch (e) { console.error('[ilju] compare', e); }
  // charts.js 표기("내 갑·상대 기 천간합(토)")를 화면용으로 다듬음
  const lines = rel.map(x => String(x).replace(/내 /g, `${a.ko}의 `).replace(/상대 /g, `${b.ko}의 `));
  const has = re => rel.some(x => re.test(x));
  const hap = has(/천간합|육합|삼합|반합/), chung = has(/충/), minor = has(/형|파|해/);
  const ea = ST_EL[a.si], eb = ST_EL[b.si], d = (eb - ea + 5) % 5;
  const elLine = d === 0 ? `일간 오행이 ${josa(a.element, '으로', '로')} 같아요(비화)`
    : `일간 오행 ${a.element}(${a.stem})·${b.element}(${b.stem}): ${d === 1 || d === 4 ? GEN[0] : GEN[1]}`;
  let type, title, text, tip;
  if (hap && chung) [type, title, text, tip] = ['mix', '밀고 당기는 케미', '끌림과 부딪힘이 함께 있는 조합으로 봐요. 가까워지는 속도가 빠른 만큼 생각이 엇갈리는 순간도 또렷해요.', '좋았던 순간과 서운했던 순간을 하나씩만 솔직하게 말해 보세요.'];
  else if (hap) [type, title, text, tip] = ['hap', '찰떡 케미', '전통 명리에서 합은 호흡을 맞추기 쉬운 면으로 읽어요. 함께 있을 때 말이 잘 이어지는 조합으로 봐요.', '둘이 편했던 상황을 하나 떠올려 공통점을 찾아보세요.'];
  else if (chung) [type, title, text, tip] = ['chung', '불꽃 케미', '충은 속도와 기준이 서로 다른 면으로 읽어요. 자극을 주고받으며 서로를 움직이게 하는 조합으로 봐요.', '의견이 엇갈릴 때 각자 필요한 것을 한 문장으로 말해 보세요.'];
  else if (minor) [type, title, text, tip] = ['minor', '티키타카 케미', '사소한 습관 차이가 눈에 띌 수 있는 조합으로 봐요. 맞춰 가는 재미가 있는 사이예요.', '연락 빈도처럼 작은 약속 하나를 먼저 정해 보세요.'];
  else if (d === 0) [type, title, text, tip] = ['same', '닮은꼴 케미', '일간의 오행이 같아 닮은 점이 많은 조합으로 봐요. 편하지만 같은 곳에서 함께 막힐 수 있어요.', '서로 다른 역할을 하나씩 나눠 맡아 보세요.'];
  else if (d === 1 || d === 4) [type, title, text, tip] = ['gen', '든든한 케미', '한쪽이 다른 쪽을 북돋는 상생 관계로 봐요. 주는 쪽과 받는 쪽이 한쪽으로 굳지 않게 살피면 좋아요.', '이번엔 평소 받던 사람이 먼저 챙겨 보세요.'];
  else [type, title, text, tip] = ['ctl', '성장 케미', '서로를 다듬어 주는 상극 관계로 봐요. 잔소리가 아니라 부탁으로 말하면 든든한 조합이에요.', '고쳐 달라는 말 대신 고마웠던 일 하나를 먼저 말해 보세요.'];
  const basis = (lines.length ? lines.join(', ') : '두 일주 사이에 두드러지는 합·충은 없어요') + ` · ${elLine}`;
  return { type, title, text, tip, basis, relations: lines };
}

/* ---------- 궁합 초대 토큰: 초대자의 일주·성별·별명만 담아 서명 (생년월일은 어디에도 저장하지 않음) ---------- */
// 형식: <일주번호 2자리(36진수)><성별 f|m|x>[~<별명 base64url>].<서명 10자>
const sig = (secret, body) => crypto.createHmac('sha256', String(secret || 'pinda-dev-only')).update('ilju-invite:' + body).digest('base64url').slice(0, 10);
export const cleanNick = s => String(s || '').replace(/[<>"'&\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10);
export function makeInvite(secret, char, gender, nick) {
  const g = gender === '여성' ? 'f' : gender === '남성' ? 'm' : 'x', n = cleanNick(nick);
  const body = char.index.toString(36).padStart(2, '0') + g + (n ? '~' + Buffer.from(n).toString('base64url') : '');
  return `${body}.${sig(secret, body)}`;
}
export function readInvite(secret, token) {
  const m = String(token || '').match(/^([0-9a-z]{2})([fmx])(?:~([A-Za-z0-9_-]{1,60}))?\.([A-Za-z0-9_-]{10})$/);
  if (!m) return null;
  const body = token.slice(0, token.lastIndexOf('.')), good = sig(secret, body);
  if (m[4].length !== good.length || !crypto.timingSafeEqual(Buffer.from(m[4]), Buffer.from(good))) return null;
  const char = characters[parseInt(m[1], 36)];
  if (!char) return null;
  let nick = '';
  try { nick = cleanNick(m[3] ? Buffer.from(m[3], 'base64url').toString('utf8') : ''); } catch {}
  return { char, gender: m[2] === 'f' ? '여성' : m[2] === 'm' ? '남성' : '', nick };
}
export { findCharacter };
