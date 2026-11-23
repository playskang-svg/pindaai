// '캐릭터' → '타고난 기질' / '기질' / '가상 인물' (2026-11-23 사용자 지시: 게임처럼 가벼운 느낌을 전문적인 말로)
//   · 대표로 보여 주는 자리: "일주 캐릭터", "내 캐릭터" → "타고난 기질" ("내 일주 캐릭터" → "내 타고난 기질")
//   · "갑자일주 캐릭터"처럼 일주 이름 뒤 → "갑자일주 기질"
//   · AI 고지의 "가상 캐릭터" → "가상 인물"
//   · 그 밖의 "캐릭터" → "기질"
//   '캐릭터'는 받침이 없고 '기질'·'인물'은 받침이 있어 뒤의 조사를 맞춘다(가→이, 는→은, 를→을, 와→과, 예요→이에요 …).
//   검색 제목·블로그의 "○○일주 성격"은 건드리지 않는다(이 스크립트는 '캐릭터'만 바꾼다).
//
//   node tools/rename-character.mjs            바꾼다
//   node tools/rename-character.mjs --check    바꾸지 않고 남은 곳만 센다(남아 있으면 종료 코드 1)
//
// 생성 파일(*.gen.js, public/index.html)은 바꾼 뒤 node src/ilju/sync-data.mjs · node tools/build-seo.mjs 로 다시 만든다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), CHECK = process.argv.includes('--check');
const TARGETS = ['content', 'src', 'public', 'tools/test-report.mjs', 'tools/build-blog.mjs', 'tools/make-teacher-og.mjs'];
const SKIP = /\.gen\.js$|[\\/]public[\\/](img|video|audio|og|fonts)[\\/]/;
const M = '\u0001';   // 바꾼 자리 표시(조사 맞춘 뒤 지운다)
const PARTICLE = { 가: '이', 는: '은', 를: '을', 와: '과', 예요: '이에요', 였: '이었', 야: '이야', 라: '이라', 랑: '이랑', 나: '이나', 든: '이든', 지만: '이지만', 죠: '이죠', 여서: '이어서', 면: '이면', 다: '이다' };
export const toGijil = s => s
  .replace(/사주핀다 일주 도감의 캐릭터와 그림은 AI로 생성한 가상 캐릭터입니다/g, '사주핀다 일주 도감의 그림은 AI로 생성한 가상 인물입니다')
  .replace(/가상 캐릭터/g, '가상 인물' + M)
  .replace(/캐릭터 (\d+)명(으로)?/g, (m, n, ro) => `${n}가지 기질${ro ? '로' : ''}`).replace(/(\d+)명의 ([가-힣]+ )?캐릭터/g, (m, n, w) => `${n}가지 ${w || ''}기질` + M)
  .replace(/([가-힣]{2,}일주) 캐릭터/g, '$1 기질' + M)
  .replace(/아이 일주 캐릭터/g, '아이의 타고난 기질' + M)
  .replace(/(내 |나의 )?일주 캐릭터/g, (m, a) => (a ? a : '') + '타고난 기질' + M)
  .replace(/내 캐릭터/g, '내 타고난 기질' + M)
  .replace(/캐릭터/g, '기질' + M)
  .replace(new RegExp(`(기질|인물)${M}(예요|지만|여서|가|는|를|와|였|야|랑|나|든|죠|면|라(?=[는고서도며면])|다(?=[\\s.,!?"'」)<\\\\]|$))`, 'g'), (m, w, p) => w + PARTICLE[p])
  .split(M).join('')
  // 기계 치환 뒤 손질
  .replace(/이 물상을 옮긴 기질이 /g, '이 물상을 담은 기질 이름이 ').replace(/가상 인물랍니다/g, '가상 인물이랍니다')
  .replace(/가상의 기질/g, '가상의 인물').replace(/배역의 기질 설정/g, '배역 설정')
  .replace(/두 타고난 기질/g, '두 사람의 타고난 기질')
  .replace(/([가-힣}])타고난 기질/g, '$1일주 기질');   // "${c.ko}일주 캐릭터"처럼 일주 이름이 바로 붙은 곳

const files = [];
const add = p => { const abs = path.join(ROOT, p); if (!fs.existsSync(abs) || SKIP.test(abs)) return; if (fs.statSync(abs).isDirectory()) { for (const f of fs.readdirSync(abs)) add(path.join(p, f)); } else if (/\.(json|js|mjs|md|html|xml|txt)$/.test(abs)) files.push(p); };
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  TARGETS.forEach(add);
  let total = 0, changed = 0;
  for (const f of files) {
    const abs = path.join(ROOT, f), s = fs.readFileSync(abs, 'utf8'), n = (s.match(/캐릭터/g) || []).length;
    if (!n) continue;
    total += n; changed++;
    if (!CHECK) { const o = toGijil(s); if (/\.json$/.test(f)) JSON.parse(o); fs.writeFileSync(abs, o); }
    console.log(`  ${CHECK ? '남음' : '바꿈'} ${String(n).padStart(4)}곳  ${f}`);
  }
  console.log(`${CHECK ? "'캐릭터'가 남은 곳" : '바꾼 곳'}: ${total}곳 (파일 ${changed}개 / 살핀 파일 ${files.length}개)`);
  if (CHECK && total) process.exit(1);
}
