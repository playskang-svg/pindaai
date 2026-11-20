// 주제별 심화 블록 만들기: tools/deep/<주제>.mjs 의 조각(A 절반·B 절반)을 짝지어 content/blocks/deep-<주제>.json 을 쓴다.
//   단일 섹션 블록 = parts[ (core+)A근거, A해석, B장면, B처방(+end) ]  core·end 는 섹션 공통 문장(앞·뒤에 붙음)  (A·B 는 deep.js 의 계산값 두 개)
//   분기 섹션 블록 = parts[ 분기 근거, 톤 해석, 톤 장면, 분기 처방 ]
// 실행: node tools/build-deep.mjs [주제…]   (조각이 모자라면 어디가 비었는지 알려 주고 그 주제는 쓰지 않는다)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEEP, FEAT, QUARTERS, TONES } from '../src/report/deep.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const want = process.argv.slice(2);
let bad = 0;
for (const [topic, d] of Object.entries(DEEP)) {
  if (want.length && !want.includes(topic)) continue;
  const file = path.join(ROOT, 'tools', 'deep', topic + '.mjs');
  if (!fs.existsSync(file)) { console.log(`[${topic}] 조각 파일 없음 — 건너뜀`); continue; }
  const frag = (await import(pathToFileURL(file).href)).default, blocks = [], miss = [];
  const pair = (x, n, where) => { if (!Array.isArray(x) || x.length !== 2 || x.some(s => typeof s !== 'string' || !s.trim())) { miss.push(where); return false; } return true; };
  for (const ch of d.chapters) {
    if (ch.quarter) {
      const Q = frag.Q || {};
      for (const q of QUARTERS) {
        if (!Q.b?.[q.no]) miss.push(`Q.b.${q.no}`); if (!Q.r?.[q.no]) miss.push(`Q.r.${q.no}`);
        for (const t of TONES) {
          const I = Q.i?.[t]?.[q.no], Sx = Q.s?.[t]?.[q.no];   // 톤 해석·장면은 분기마다 다른 글(같은 리포트에서 반복을 피하려고)
          if (!I) miss.push(`Q.i.${t}.${q.no}`); if (!Sx) miss.push(`Q.s.${t}.${q.no}`);
          if (Q.b?.[q.no] && Q.r?.[q.no] && I && Sx) blocks.push({ key: `dp.${topic}.q${q.no}.${t}`, voice: '중립', parts: [Q.b[q.no] + (Q.m?.[q.no] ? ' ' + Q.m[q.no] : ''), I + (Q.core ? ' ' + (Q.core[q.no] ?? Q.core) : ''), Sx + (Q.x?.[q.no] ? ' ' + Q.x[q.no] : ''), Q.r[q.no] + (Q.end ? ' ' + (Q.end[q.no] ?? Q.end) : '')] });
        }
      }
      continue;
    }
    for (const s of ch.sections) {
      const F = frag[s.id];
      if (!F) { miss.push(s.id); continue; }
      for (const a of FEAT[s.A].vals) for (const b of FEAT[s.B].vals) {
        const A = F.A?.[a], B = F.B?.[b], okA = pair(A, 0, `${s.id}.A.${a}`), okB = pair(B, 0, `${s.id}.B.${b}`);
        if (okA && okB) blocks.push({ key: `dp.${topic}.${s.id}.${a}.${b}`, voice: '중립', parts: [(F.core ? F.core + ' ' : '') + A[0], A[1], B[0], B[1] + (F.end ? ' ' + F.end : '') + (F.endx ? ' ' + F.endx : '')] });
      }
    }
  }
  const uniq = [...new Set(miss)];
  if (uniq.length) { bad++; console.log(`[${topic}] 빈 조각 ${uniq.length}개: ${uniq.slice(0, 12).join(', ')}${uniq.length > 12 ? ' …' : ''} — 쓰지 않음`); continue; }
  for (const b of blocks) b.len = b.parts.join('').length;
  const lens = blocks.map(b => b.len);
  const out = { chapter: 'deep-' + topic, title: `${d.name} 심화 장`, keyPattern: 'dp.' + topic + '.*', cls: 'main', voice: '중립', note: 'tools/deep/' + topic + '.mjs 와 tools/build-deep.mjs 로 만든 파일입니다. 고칠 때는 조각 파일을 고친 뒤 다시 만드세요.', blocks };
  fs.writeFileSync(path.join(ROOT, 'content', 'blocks', `deep-${topic}.json`), JSON.stringify(out, null, 1) + '\n');
  console.log(`[${topic}] 블록 ${blocks.length}개 · 길이 ${Math.min(...lens)}~${Math.max(...lens)}자(평균 ${Math.round(lens.reduce((a, b) => a + b, 0) / lens.length)})`);
}
process.exitCode = bad ? 1 : 0;
