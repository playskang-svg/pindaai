// '리포트' → '사주 풀이' (2026-11-23 사용자 지시). 앞에 꾸미는 말이 있으면 '풀이'만("재물운 리포트" → "재물운 풀이", "내 리포트" → "내 풀이"),
// 홀로 쓰이면 '사주 풀이'("리포트는 …" → "사주 풀이는 …"). '리포트'와 '풀이' 모두 받침이 없어 뒤에 붙는 조사는 그대로 맞다.
// 여러 번 돌려도 같은 결과(이미 바뀐 곳은 '리포트'가 없다). 다른 담당이 옛 글을 다시 써 넣으면 한 번 더 돌리면 된다.
//
//   node tools/rename-report.mjs            바꾼다
//   node tools/rename-report.mjs --check    바꾸지 않고 남은 곳만 센다(남아 있으면 종료 코드 1)
//
// 생성 파일(*.gen.js, public/index.html)은 바꾼 뒤 node src/ilju/sync-data.mjs · node tools/build-seo.mjs 로 다시 만든다.
// src/pages/vol.js 는 글을 고치는 정규식이라 손으로 맞췄다(대상에서 뺀다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), CHECK = process.argv.includes('--check');
const TARGETS = ['content', 'src', 'public', 'tools/test-report.mjs', 'tools/build-blog.mjs', 'tools/make-teacher-og.mjs'];
const SKIP = /\.gen\.js$|[\\/]vol\.js$|[\\/]public[\\/](img|video|audio|og|fonts)[\\/]/;
export const toPuri = s => s
  .split('\\s*리포트').join('\\s*풀이')                          // 상품명 끝을 떼는 정규식(/\s*리포트$/ 등)
  .replace(/([가-힣A-Za-z0-9·]+) 리포트/g, '$1 풀이')
  .replace(/리포트/g, '사주 풀이');

const files = [];
const add = p => { const abs = path.join(ROOT, p); if (!fs.existsSync(abs) || SKIP.test(abs)) return; if (fs.statSync(abs).isDirectory()) { for (const f of fs.readdirSync(abs)) add(path.join(p, f)); } else if (/\.(json|js|mjs|md|html|xml|txt)$/.test(abs)) files.push(p); };
TARGETS.forEach(add);
let total = 0, changed = 0;
for (const f of files) {
  const abs = path.join(ROOT, f), s = fs.readFileSync(abs, 'utf8'), n = (s.match(/리포트/g) || []).length;
  if (!n) continue;
  total += n; changed++;
  if (!CHECK) { const o = toPuri(s); if (/\.json$/.test(f)) JSON.parse(o); fs.writeFileSync(abs, o); }
  console.log(`  ${CHECK ? '남음' : '바꿈'} ${String(n).padStart(4)}곳  ${f}`);
}
console.log(`${CHECK ? "'리포트'가 남은 곳" : '바꾼 곳'}: ${total}곳 (파일 ${changed}개 / 살핀 파일 ${files.length}개)`);
if (CHECK && total) process.exit(1);
