// 읽는 재미 요소(19차, docs/revamp/SITE-NOTES.md): 장마다 작은 스탯 · 장 끝 의견 버튼 · 자미두수 명반 틀
// 글은 새로 짓지 않는다. 스탯은 그 사람 계산값(십신군 비중)을 그대로 그리고, 명반은 엔진이 내려준 값만 그린다.
import { esc } from './layout.js';
import { EL_COLOR } from '../ilju/data.js';
import { FB_REASONS, FB_NOTE_MAX } from './feedback.js';

const SIP2G = { 비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성' };
const G_ICON = { 비겁: '🤝', 식상: '🎨', 재성: '💰', 관성: '🛡', 인성: '📚' };
export const statLv = pct => Math.min(5, Math.floor((+pct || 0) / 10) + 1);   // 사주 풀이 위쪽 십신군 그림(FX)의 Lv 과 같은 셈
/** 이 장의 근거 줄에 나온 십신(군)을 앞에서부터 세 개까지 골라 작은 스탯으로. 지장간 나열(괄호 안)은 세지 않는다. 없으면 '' */
export function miniStats(ch, viz, kid = false) {
  if (!viz?.groups) return '';
  const text = (ch.sections || []).filter(s => !s.q).map(s => String(s.b || '')).join(' · ').replace(/[（(][^)）]*지장간[^)）]*[)）]/g, ' ');
  const hit = []; let m; const re = /비겁|식상|재성|관성|인성|비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인/g;
  while ((m = re.exec(text))) { const g = SIP2G[m[0]] || m[0]; if (viz.groups[g] && !hit.includes(g)) hit.push(g); }
  if (!hit.length) return '';
  return `<div class="mst" role="group" aria-label="이 풀이와 이어진 ${kid ? '아이의' : '내'} 기운"><b>이 풀이에 나온 ${kid ? '아이' : '내'} 스탯</b>${hit.slice(0, 3).map(g => { const v = viz.groups[g], lv = statLv(v.pct);
    return `<span class="mst-i"><em><i aria-hidden="true">${G_ICON[g] || ''}</i>${g}</em><span class="mst-p" aria-hidden="true">${`<u style="background:${EL_COLOR[v.element] || '#8a7a5c'}"></u>`.repeat(lv)}${'<u class="off"></u>'.repeat(5 - lv)}</span><small>Lv.${lv} · ${v.pct}% ${esc(v.level)}</small></span>`; }).join('')}</div>`;
}

/** 장 끝 의견 버튼. state: { v: 1|-1, reasons: [] } (이미 누른 것). 결제해 열람한 풀이에만 붙인다 */
export function fbBar(chNo, state = null) {
  const v = state?.v || 0, rs = state?.reasons || [];
  return `<div class="fbk noprint" data-fb="${chNo}"${v ? ` data-fb-done="${v}"` : ''}><p>이 풀이, 내 얘기 같았나요?</p>
<div class="fbk-b"><button type="button" data-fb-v="1" aria-pressed="${v === 1}">👍 내 얘기 같아요</button><button type="button" data-fb-v="-1" aria-pressed="${v === -1}">👎 아니에요</button></div>
<div class="fbk-why"${v === -1 ? '' : ' hidden'}><p>어떤 점이 아쉬웠나요? <small>(여러 개 고를 수 있어요)</small></p>
<div class="fbk-c">${Object.entries(FB_REASONS).map(([k, t]) => `<button type="button" data-fb-r="${k}" aria-pressed="${rs.includes(k)}">${esc(t)}</button>`).join('')}</div>
<label class="fbk-n"><span>한마디 <small>(선택 · ${FB_NOTE_MAX}자까지 · 이름·연락처는 적지 말아 주세요)</small></span><input type="text" maxlength="${FB_NOTE_MAX}" data-fb-note autocomplete="off" placeholder="예: 직장 얘기가 더 있으면 좋겠어요"></label>
<button type="button" class="fbk-send" data-fb-send>의견 보내기</button></div>
<p class="fbk-s" role="status" aria-live="polite">${v === 1 ? '고마워요. 다음 풀이를 다듬는 데 쓸게요.' : v === -1 ? '알려 주셔서 고마워요. 사유를 고르면 더 잘 고칠 수 있어요.' : ''}</p></div>`;
}

/* ---------- 자미두수 명반(12궁 원형 판) 틀. 엔진(src/engine/ziwei.js · src/report/ziwei-features.js)이 값을 내려주면 그린다 ----------
   받는 모양(없는 값은 그 자리만 비운다):
   { title?: '자미두수 명반', owner?: '민지님', note?: '안내 한 줄',
     palaces: [ 12개 { name: '명궁', branch?: '寅', stars?: ['자미','천부'], minor?: ['문창'], tag?: '명궁'|'신궁'|'', desc?: '이 궁의 쉬운 설명', read?: '이 사람 풀이 한두 문장' } ] }
   차례는 엔진이 준 순서 그대로 시계 방향(맨 위가 첫째). 누르면 아래 설명 칸(또는 쉬운 말 풀이 시트)에 궁 설명이 뜬다. */
export function ziweiBoard(z) {
  const ps = Array.isArray(z?.palaces) ? z.palaces.slice(0, 12) : [];
  if (ps.length !== 12) return '';
  const cell = (p, i) => { const stars = (p.stars || []).slice(0, 2), more = (p.stars || []).length - stars.length + (p.minor || []).length;
    return `<button type="button" class="zw-c${p.tag ? ' on' : ''}${i ? '' : ' sel'}" style="left:${(50 + 40 * Math.sin(i * Math.PI / 6)).toFixed(2)}%;top:${(50 - 40 * Math.cos(i * Math.PI / 6)).toFixed(2)}%" aria-pressed="${i ? 'false' : 'true'}" data-zw="${i}" aria-controls="zw-out" aria-label="${esc(p.name)}${p.branch ? ' ' + esc(p.branch) : ''}${stars.length ? ' · ' + esc(stars.join(', ')) : ''}"><b>${esc(p.name)}</b>${p.branch ? `<i>${esc(p.branch)}</i>` : ''}<small>${stars.length ? esc(stars.join('·')) : '빈 궁'}${more > 0 ? ` +${more}` : ''}</small>${p.tag ? `<em>${esc(p.tag)}</em>` : ''}</button>`; };
  const info = (p, i) => `<div class="zw-d" data-zw-d="${i}"${i ? ' hidden' : ''}><h4>${esc(p.name)}${p.branch ? ` <small>${esc(p.branch)}</small>` : ''}${p.tag ? ` <em>${esc(p.tag)}</em>` : ''}</h4>${(p.stars || []).length || (p.minor || []).length ? `<p class="zw-s">${[...(p.stars || []), ...(p.minor || [])].map(s => `<span>${esc(s)}</span>`).join('')}</p>` : '<p class="zw-s"><span>주성 없음(빈 궁)</span></p>'}${p.desc ? `<p>${esc(p.desc)}</p>` : ''}${p.read ? `<p class="zw-r">${esc(p.read)}</p>` : ''}</div>`;
  return `<section class="zw" data-zw-board><h3>${esc(z.title || '자미두수 명반')}</h3>${z.note ? `<p class="note">${esc(z.note)}</p>` : ''}
<div class="zw-ring" role="group" aria-label="열두 궁. 궁을 누르면 아래에 설명이 나와요">${ps.map(cell).join('')}<div class="zw-mid" aria-hidden="true"><b>命盤</b><small>${esc(z.owner || '')}</small><i>궁을 눌러 보세요</i></div></div>
<div class="zw-out" id="zw-out" aria-live="polite">${ps.map(info).join('')}</div></section>`;
}
