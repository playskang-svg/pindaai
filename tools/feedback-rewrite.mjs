// 블록 다시 쓰기 대기 목록 만들기(19차): 장별 의견(👍/👎) 집계에서 👎 비율이 높은 블록을 골라 docs/revamp/FEEDBACK-QUEUE.md 로 뽑는다.
// 다시 쓰는 일은 이 목록을 보고 사람(또는 글 담당 에이전트)이 한다. 이 도구는 읽기만 한다(D1 에 쓰지 않음).
//
//   node tools/feedback-rewrite.mjs                 운영(원격) D1 에서 집계 → docs/revamp/FEEDBACK-QUEUE.md
//   node tools/feedback-rewrite.mjs --local         로컬 D1(.wrangler/state)로 시험
//   옵션: --min 20(노출이 이 값 이상인 블록만)  --top 30(상위 몇 개)  --test(테스트 주문 의견으로 집계)  --out <파일>  --dry(파일을 쓰지 않고 화면에만)
//
// 집계 기준은 /admin 의 '블록 피드백' 표와 같다(src/pages/feedback.js blockStats): 👎 비율 = 👎 ÷ 노출, 노출 = 그 블록이 들어간 리포트가 열람된 횟수.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const LOCAL = !!arg('local'), TEST = arg('test') ? 1 : 0, MIN = Math.max(1, +(arg('min') || 20)), TOP = Math.max(1, +(arg('top') || 30)), DRY = !!arg('dry');
const OUT = path.resolve(ROOT, typeof arg('out') === 'string' ? arg('out') : 'docs/revamp/FEEDBACK-QUEUE.md');
const REASONS = { generic: '너무 일반적', mismatch: '내 상황과 다름', hard: '어려운 말', long: '너무 길어요' };

function d1(sql) {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'd1', 'execute', 'pindaai', LOCAL ? '--local' : '--remote', '--json', '--command', sql],
    { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  const j = JSON.parse(out.slice(out.indexOf('[')));
  return (Array.isArray(j) ? j[0] : j).results || [];
}
let shown, votes, reasons, notes, total;
try {
  shown = d1(`SELECT block, shown FROM report_block_stats WHERE test = ${TEST}`);
  votes = d1(`SELECT j.value AS block, SUM(CASE WHEN fb.vote = 1 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN fb.vote = -1 THEN 1 ELSE 0 END) AS down FROM report_feedback fb, json_each(fb.blocks) j WHERE fb.test = ${TEST} GROUP BY j.value`);
  reasons = d1(`SELECT j.value AS block, r.value AS reason, COUNT(*) AS n FROM report_feedback fb, json_each(fb.blocks) j, json_each(fb.reasons) r WHERE fb.test = ${TEST} AND fb.vote = -1 GROUP BY j.value, r.value`);
  notes = d1(`SELECT product, chapter, blocks, reasons, note, updated_at FROM report_feedback WHERE test = ${TEST} AND vote = -1 AND note <> '' ORDER BY updated_at DESC LIMIT 200`);
  total = d1(`SELECT COUNT(*) AS n, SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END) AS down FROM report_feedback WHERE test = ${TEST}`)[0] || {};
} catch (e) {
  console.error('[feedback] D1 에서 집계를 읽지 못했어요.', LOCAL ? '(로컬)' : '(원격: wrangler 로그인과 migrations/20261123_report_feedback.sql 실행 여부를 확인하세요)');
  console.error(String(e.stderr || e.message).split('\n').filter(Boolean).slice(-3).join('\n')); process.exit(1);
}

// 블록 원고: 키 → { 파일, 글 }
const lib = new Map(), dir = path.join(ROOT, 'content', 'blocks');
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) {
  let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
  for (const b of (Array.isArray(j) ? j : j.blocks || Object.values(j).find(Array.isArray) || [])) if (b?.key) lib.set(b.key, { file: 'content/blocks/' + f, text: Array.isArray(b.parts) ? b.parts.join('\n\n') : String(b.text || ''), basis: b.basis || '' });
}
const map = new Map(), row = k => { if (!map.has(k)) map.set(k, { block: k, shown: 0, up: 0, down: 0, reasons: {}, notes: [] }); return map.get(k); };
for (const r of shown) row(r.block).shown = r.shown;
for (const r of votes) { const x = row(r.block); x.up = r.up || 0; x.down = r.down || 0; }
for (const r of reasons) row(r.block).reasons[r.reason] = r.n;
for (const n of notes) { let bs = []; try { bs = JSON.parse(n.blocks || '[]'); } catch {} for (const k of bs) if (map.has(k) && map.get(k).notes.length < 5) map.get(k).notes.push(n.note); }
const rows = [...map.values()].map(x => { const s = Math.max(x.shown, x.up + x.down); return { ...x, shown: s, rate: s ? x.down / s : 0 }; });
const queue = rows.filter(x => x.shown >= MIN && x.down > 0).sort((a, b) => b.rate - a.rate || b.down - a.down || b.shown - a.shown).slice(0, TOP);

const pct = v => (v * 100).toFixed(1) + '%', cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const why = x => Object.entries(x.reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${REASONS[k] || k} ${n}`).join(', ') || '-';
const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const md = [
  '# 블록 다시 쓰기 대기 목록 (장별 의견 집계)', '',
  `- 만든 때: ${now} (한국 시간) · 자료: ${LOCAL ? '로컬 D1' : '운영 D1'}${TEST ? ' · 테스트 주문 의견' : ''}`,
  `- 받은 의견 ${total.n || 0}건 (👍 ${total.up || 0} · 👎 ${total.down || 0}) · 집계된 블록 ${rows.length}개 · 노출 ${MIN} 이상 블록 ${rows.filter(x => x.shown >= MIN).length}개`,
  `- 고른 기준: 노출 ${MIN} 이상이고 👎 가 1건 이상인 블록을 👎 비율(👎 ÷ 노출) 높은 순으로 ${TOP}개까지`,
  '- 이 파일은 `node tools/feedback-rewrite.mjs` 가 만든다. 손으로 고치지 말고, 블록을 다시 쓴 뒤 도구를 다시 돌린다.',
  '- 다시 쓸 때: 계산 근거(basis)와 네 문단 구조(근거 → 해석 → 장면 → 처방)는 유지하고, 사유에 맞춰 고친다. "너무 일반적"·"내 상황과 다름"은 장면과 처방을 더 구체적으로, "어려운 말"은 용어를 풀어서, "너무 길어요"는 문장을 줄인다.', '',
  queue.length ? '| 순위 | 블록 키 | 원고 파일 | 노출 | 👍 | 👎 | 👎 비율 | 사유 | 첫머리 |' : '_아직 기준을 넘는 블록이 없습니다._',
  ...(queue.length ? ['|---:|---|---|---:|---:|---:|---:|---|---|'] : []),
  ...queue.map((x, i) => { const b = lib.get(x.block); return `| ${i + 1} | \`${cell(x.block)}\` | ${b ? b.file : '(원고에서 못 찾음)'} | ${x.shown} | ${x.up} | ${x.down} | ${pct(x.rate)} | ${cell(why(x))} | ${cell((b?.text || '').slice(0, 44))}${b && b.text.length > 44 ? '…' : ''} |`; }),
  '',
  ...queue.flatMap((x, i) => { const b = lib.get(x.block); return [`## ${i + 1}. \`${x.block}\``, '', `- 노출 ${x.shown} · 👍 ${x.up} · 👎 ${x.down} · 👎 비율 ${pct(x.rate)} · 사유: ${why(x)}`, b ? `- 원고: \`${b.file}\`${b.basis ? ` · 근거 틀: ${b.basis}` : ''}` : '- 원고에서 이 키를 찾지 못했습니다(코드에서 만든 문장이거나 지워진 블록).',
    ...(x.notes.length ? ['- 손님 한마디(이 블록이 들어간 장에 남긴 것):', ...x.notes.map(n => `  - ${n}`)] : []), '', ...(b ? ['```', b.text, '```', ''] : [])]; }),
].join('\n');

console.log(`[feedback] 의견 ${total.n || 0}건 · 블록 ${rows.length}개 · 대기 목록 ${queue.length}개 (노출 ${MIN} 이상, 상위 ${TOP})`);
if (DRY) console.log(md); else { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, md + '\n'); console.log('→ ' + path.relative(ROOT, OUT)); }
