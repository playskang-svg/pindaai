// '내 일주 캐릭터 카드' 조각 HTML + API 응답용 데이터 (화면 표시는 서버가 만든 HTML 을 그대로 넣고, 이미지 저장은 data 로 canvas 에 그림)
import { EL_COLOR } from '../ilju/data.js';
import { esc, paletteStyle, artSrc, thumbSrc, DISCLAIMER, artImg } from './layout.js';

export const publicChar = c => ({ id: c.id, ko: c.ko, ganji: c.ganji, name: c.name, nickname: c.nickname, oneLiner: c.oneLiner, animal: c.animal,
  palette: c.palette, img: artSrc(c), thumb: thumbSrc(c), url: `/ilju/${c.id}` });

export function cardData(r) {   // r: readBirth() 결과
  return { char: publicChar(r.char), pillars: r.pillars, elements: r.elements, total: r.total, elementNote: r.elementNote, notes: r.notes, hasTime: r.hasTime, gender: r.gender };
}

export function myCardHtml(r) {
  const c = r.char, max = Math.max(1, ...r.elements.map(e => e.n));
  return `<article class="mycard" style="${paletteStyle(c.palette)}">
<div class="art"><img ${artImg(c, null, '(max-width: 700px) 54vw, 420px')} alt="${esc(c.name)} (${c.ko}일주 캐릭터 그림)" width="1024" height="1024" decoding="async"></div>
<div class="body"><p class="ganji">나의 일주 캐릭터 · ${c.ko}일주 ${c.ganji}</p><h3>${esc(c.name)}</h3><p class="nick">${esc(c.nickname)}</p>
<blockquote class="quote">“${esc(c.oneLiner)}”</blockquote>
<div class="pillars" aria-label="사주 기둥">${r.pillars.map(p => `<div${p.label === '일주' ? ' class="me"' : ''}>${p.label}<b>${p.hanja}</b>${p.ko}</div>`).join('')}${r.hasTime ? '' : '<div>시주<b>?</b>모름</div>'}</div>
<div class="bars" aria-label="오행 분포">${r.elements.map(e => `<div class="bar"><span style="color:${EL_COLOR[e.el]}">${e.el}</span><i><b style="width:${Math.round(e.n / max * 100)}%;background:${EL_COLOR[e.el]}"></b></i><span>${e.n}</span></div>`).join('')}</div>
<p class="note">오행 분포(천간·지지 ${r.total}글자 기준): ${esc(r.elementNote)}</p>
${r.notes.map(n => `<p class="note">※ ${esc(n)}</p>`).join('')}
<p class="note">AI로 생성한 가상 캐릭터예요. ${DISCLAIMER}</p></div>
<div class="actions"><div class="row two"><button class="btn sm" type="button" data-act="save">🖼 이미지 저장</button><button class="btn sm alt" type="button" data-act="share">📤 공유하기</button></div>
<button class="btn sm ghost" type="button" data-act="invite">💌 궁합 초대 보내기</button>
<a class="btn sm ghost" href="/ilju/${c.id}">📖 ${c.ko}일주 도감 자세히 보기</a>
<button class="chip" type="button" data-act="forget" style="justify-self:center;cursor:pointer">입력 정보 지우기</button></div></article>`;
}
