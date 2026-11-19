// 도감 본문(content/ilju/pages/<id>.md)용 작은 마크다운 변환기: 제목·문단·목록·인용·굵게·링크만 지원 (HTML 은 모두 글자로 처리)
import { esc } from './layout.js';

const inline = s => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
const strip = md => String(md || '').replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '');

// opts.toc 에 배열을 주면 ## 제목마다 id 를 붙이고 [{id, text}] 를 채워 준다 (목차용)
export function renderMd(md, opts = {}) {
  const out = [];
  let para = [], list = null, n = 0;
  const flush = () => {
    if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; }
    if (list) { out.push(`<${list.t}>` + list.items.map(x => '<li>' + inline(x) + '</li>').join('') + `</${list.t}>`); list = null; }
  };
  const item = (t, text) => { if (para.length || (list && list.t !== t)) flush(); list ||= { t, items: [] }; list.items.push(text); };
  for (const raw of strip(md).split(/\r?\n/)) {
    const l = raw.trim();
    let m;
    if (!l) flush();
    else if ((m = l.match(/^(#{1,4})\s+(.*)$/))) {   // 페이지 h1 은 하나만 → 본문 # 은 h2 로
      flush();
      const lv = Math.min(4, Math.max(2, m[1].length));
      let id = '';
      if (lv === 2 && opts.toc) { id = `s${++n}`; opts.toc.push({ id, text: m[2].replace(/\*\*/g, '') }); }
      out.push(`<h${lv}${id ? ` id="${id}"` : ''}>${inline(m[2])}</h${lv}>`);
    }
    else if ((m = l.match(/^[-*]\s+(.*)$/))) item('ul', m[1]);
    else if ((m = l.match(/^\d+[.)]\s+(.*)$/))) item('ol', m[1]);
    else if ((m = l.match(/^>\s?(.*)$/))) { flush(); out.push('<blockquote>' + inline(m[1]) + '</blockquote>'); }
    else if (/^(-{3,}|\*{3,})$/.test(l)) flush();   // 구분선은 문단 나눔으로만
    else { if (list) flush(); para.push(l); }
  }
  flush();
  return out.join('\n');
}

// 본문을 화면 구성에 맞게 나눔: 첫 문단(검색 설명용), "자주 묻는 질문" 묶음(FAQ 영역·구조화 데이터로 옮김), 나머지 본문
//   FAQ 형식: "## 자주 묻는 질문" 아래에  **질문**(줄바꿈)답  이 빈 줄로 구분되어 있음
export function splitPage(md) {
  const text = strip(md).replace(/\r\n/g, '\n').trim();
  if (!text) return { body: '', intro: '', faqs: [] };
  const parts = text.split(/\n(?=##\s)/);
  const faqs = [], keep = [];
  for (const part of parts) {
    if (!/^##\s*(자주 묻는 질문|FAQ)/i.test(part)) { keep.push(part); continue; }
    const rest = [];
    for (const block of part.replace(/^##[^\n]*\n?/, '').split(/\n\s*\n/)) {
      const m = block.trim().match(/^\*\*(.+?)\*\*\s*\n?([\s\S]*)$/);
      const a = m && m[2].replace(/\s*\n\s*/g, ' ').replace(/\*\*/g, '').trim();
      if (m && a) faqs.push([m[1].trim(), a]); else if (block.trim()) rest.push(block.trim());
    }
    if (rest.length) keep.push('## 더 알아두면 좋은 점\n\n' + rest.join('\n\n'));   // 질문·답 형식이 아닌 글은 버리지 않고 본문에 남김
  }
  const first = keep[0] && !/^##\s/.test(keep[0]) ? keep[0] : '';
  const intro = first.split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, ' ').replace(/\*\*|^>\s*/g, '').trim();
  return { body: keep.join('\n\n'), intro, faqs };
}
