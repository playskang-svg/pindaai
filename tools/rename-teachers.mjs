// 선생님 표시 이름에서 산 이름 빼기(2026-11-23 사용자 지시): "지리산 연화보살" → "연화보살". 토정대사는 그대로.
// 여러 번 돌려도 같은 결과가 나온다(이미 바뀐 곳은 건드리지 않음). 다른 담당이 콘텐츠 파일을 다시 써서 옛 이름이 돌아오면 한 번 더 돌리면 된다.
//
//   node tools/rename-teachers.mjs            바꾼다
//   node tools/rename-teachers.mjs --check    바꾸지 않고 남은 곳만 센다(남아 있으면 종료 코드 1)
//
// 바꾸는 것: "<산> <이름>" 과 붙여 쓴 "<산><이름>". 이름의 마지막 글자가 그대로라 뒤에 붙는 조사(이/가·은/는·이에요/예요)는 바뀌지 않는다.
// 바꾸지 않는 것: 산을 장면의 배경으로 말한 문장("지리산 자락에서…")은 그대로 둔다. 끝에 그런 곳을 따로 보여 준다(사람이 읽고 정한다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), CHECK = process.argv.includes('--check');
export const RENAMES = [   // [산, 이름, 인물 id]
  ['지리산', '연화보살', 'eul'], ['한라산', '동백선녀', 'dongbaek'], ['오대산', '청수보살', 'gye'], ['속리산', '은월보살', 'sin'], ['마니산', '월하선녀', 'wolha'], ['덕유산', '동행도사', 'donghaeng'],
  ['무등산', '연등보살', 'jeong'], ['소백산', '연월거사', 'yeonwol'], ['모악산', '금곡보살', 'gi'], ['태백산', '금반도사', 'geumban'], ['계룡산', '백검도사', 'gyeong'], ['월악산', '장송도사', 'gap'],
  ['북한산', '청운도사', 'cheongun'], ['계룡산', '백운도인', 'mu'], ['가야산', '은하선인', 'eunha'], ['일월산', '일광도령', 'byeong'], ['칠갑산', '청파도사', 'im'], ['삼각산', '설봉도인', 'seolmaji'],
  ['내장산', '양지도사', 'yangji'], ['팔공산', '도담보살', 'dodam'], ['청량산', '해솔선생', 'haesol'], ['주왕산', '온새미보살', 'onsaemi'], ['백두산', '자미선인', 'jami'],
];
// 대상: 독자에게 보이는 글과 그 글을 만드는 코드·자료. 생성 파일(*.gen.js, public/index.html, public/blog)은 원본을 바꾼 뒤 sync·build 로 다시 만든다
const TARGETS = ['content/personas', 'content/blocks', 'content/seo', 'content/glossary.json', 'src/pages', 'src/worker.js', 'public/js', 'public/ask.html', 'public/guide.html', 'public/about.html', 'public/privacy.html',
  'tools/test-report.mjs', 'tools/build-blog.mjs', 'tools/make-teacher-og.mjs', 'docs/revamp/PERSONAS.md', 'docs/revamp/TEACHERS.md', 'docs/revamp/VOICES.md', 'docs/revamp/CRO.md'];
const SKIP = /\.gen\.js$|report-fx\.js$/;
const files = [];
const add = p => { const abs = path.join(ROOT, p); if (!fs.existsSync(abs) || SKIP.test(abs)) return; if (fs.statSync(abs).isDirectory()) { for (const f of fs.readdirSync(abs)) add(path.join(p, f)); } else if (/\.(json|js|mjs|md|html)$/.test(abs)) files.push(p.replace(/\\/g, '/')); };
TARGETS.forEach(add);

let changed = 0, total = 0; const left = [];
const MT = [...new Set(RENAMES.map(r => r[0]))], mtRe = new RegExp(`(${MT.join('|')})`, 'g');
for (const f of files) {
  const abs = path.join(ROOT, f); let s = fs.readFileSync(abs, 'utf8'), n = 0;
  for (const [mt, nm] of RENAMES) for (const old of [`${mt} ${nm}`, `${mt}${nm}`]) { const k = s.split(old).length - 1; if (k) { n += k; if (!CHECK) s = s.split(old).join(nm); } }
  if (n) { total += n; changed++; if (!CHECK) fs.writeFileSync(abs, s); console.log(`  ${CHECK ? '남음' : '바꿈'} ${String(n).padStart(4)}곳  ${f}`); }
  if (/^(content|src\/pages|public)/.test(f)) for (const line of s.split('\n')) { let m; mtRe.lastIndex = 0; while ((m = mtRe.exec(line))) { if (/^\s*(\/\/|\*)/.test(line)) break; left.push(`${f}: …${line.slice(Math.max(0, m.index - 36), m.index + 44).replace(/\s+/g, ' ')}…`); break; } }
}
console.log(`${CHECK ? '옛 이름이 남은 곳' : '바꾼 곳'}: ${total}곳 (파일 ${changed}개 / 살핀 파일 ${files.length}개)`);
if (left.length) { console.log(`\n산 이름이 따로 남은 줄 ${left.length}곳(장면 묘사면 그대로 두고, 이름·띠 문구면 고친다):`); for (const x of left.slice(0, 60)) console.log('  ' + x); if (left.length > 60) console.log(`  … 외 ${left.length - 60}곳`); }
if (CHECK && total) process.exit(1);
