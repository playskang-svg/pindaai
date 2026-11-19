// 도감 본문(content/ilju/pages/<id>.md)용 작은 마크다운 변환기: 제목·문단·목록·인용·굵게·링크만 지원 (HTML 은 모두 글자로 처리)
import { esc } from './layout.js';

const inline = s => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');

export function renderMd(md) {
  const out = [];
  let para = [], list = null;
  const flush = () => {
    if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; }
    if (list) { out.push(`<${list.t}>` + list.items.map(x => '<li>' + inline(x) + '</li>').join('') + `</${list.t}>`); list = null; }
  };
  const item = (t, text) => { if (para.length || (list && list.t !== t)) flush(); list ||= { t, items: [] }; list.items.push(text); };
  for (const raw of String(md || '').replace(/^\uFEFF?---[\s\S]*?\n---\s*/, '').split(/\r?\n/)) {
    const l = raw.trim();
    let m;
    if (!l) flush();
    else if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { flush(); const lv = Math.min(4, Math.max(2, m[1].length)); out.push(`<h${lv}>${inline(m[2])}</h${lv}>`); }   // 페이지 h1 은 하나만 → 본문 # 은 h2 로
    else if ((m = l.match(/^[-*]\s+(.*)$/))) item('ul', m[1]);
    else if ((m = l.match(/^\d+[.)]\s+(.*)$/))) item('ol', m[1]);
    else if ((m = l.match(/^>\s?(.*)$/))) { flush(); out.push('<blockquote>' + inline(m[1]) + '</blockquote>'); }
    else { if (list) flush(); para.push(l); }
  }
  flush();
  return out.join('\n');
}
