// 반말 검사(19차): 독자에게 보이는 글에서 문장 끝이 반말(해체·해라체·하게체·하오체)로 끝나는 곳을 찾는다. 고치지는 않는다(읽기 전용).
//
//   node tools/check-honorific.mjs                      기본 대상(콘텐츠 블록·인물 자료·화면 코드의 문구)
//   node tools/check-honorific.mjs content/blocks/ch01.json src/pages/report-lib.js     고른 파일·폴더만
//   node tools/check-honorific.mjs --content            content/ 아래 손님에게 보이는 모든 글(블록·인물·일주·토정·도감·블로그) 전수. 말투 문서 기준(존댓말만)이라 하게체·하오체·해체·'~란다'·'~리라'·'~자고' 등을 모두 잡고, 문장 중간의 '~이오,'·'~하네,'도 잡는다. 0건이어야 통과
//   옵션: --all(애매한 한 글자 어미까지)  --plain("~한다" 식 평서 '다' 포함)  --max 20(파일마다 보여 줄 줄 수)  --strict(확실한 반말이 있으면 종료 코드 1)  --json
//
// 판정: 문장의 마지막 어절을 본다. '요·니다·니까·십시오·세요·셔요·소서' 로 끝나면 존댓말로 보고 넘어간다.
//   확실(high): 이야·거야·했어·있어·같아·잖아·거든·구나·할게·볼래·하자꾸나·단다·하게·일세·다네·하오·이오·하시오·있소·구려·느냐 …
//   애매(low, --all): 해·돼·봐·줘·지·네·군·자·니?·까? 처럼 명사와 헷갈릴 수 있는 한 글자 어미
//   평서(plain, --plain): "~한다·~이다·~있다" (설명글·주석에서는 문제없지만 선생님 대사라면 반말)
// 형태소 분석이 아니라 어미 모양만 보는 도구라 놓치거나 잘못 잡는 것이 있다. 결과는 사람이 한 번 읽고 고친다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), flag = n => args.includes('--' + n), val = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const CONTENT = flag('content'), ALL = flag('all'), PLAIN = flag('plain'), STRICT = flag('strict'), JSON_OUT = flag('json'), MAX = +val('max', 12);
const targets = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--max');
const DEFAULTS = ['content/blocks', 'content/personas', 'content/tojeong', 'content/ilju', 'content/glossary.json', 'src/pages', 'src/tojeong', 'public/js', 'public/ask.html', 'public/guide.html', 'public/about.html'];
const SKIP_FILE = /\.gen\.js$|node_modules|[\\/]\.|report-fx\.js$|og-card\.mjs$/;
const SKIP_KEY0 = /^(key|id|src|map|file|voice|cls|rule|when|to|img|href|url|path|keyPattern|format|_doc|note|basis|h|not|nb|in|tone)$/;   // 글이 아닌 값·규칙 설명
// --content: 말투 규칙 설명·이미지 지시문처럼 손님에게 안 보이는 칸을 더 건너뛰고, 도감의 basis 는 본다(블록 파일의 basis 는 근거 메모라 건너뜀)
const SKIP_KEY_C = /^(key|id|src|map|file|voice|cls|rule|rules|when|to|img|href|url|path|keyPattern|format|_doc|_note|note|notes|h|not|nb|in|tone|ending|do|dont|look|imageBase|imagePrompt|scene|props|motif|keywords|writingRules|placement|ddayRule|cliffhangerNote|keyRules|hanja|ganji|palette|chapter|title_|updated|version)$/;
let SKIP_KEY = CONTENT ? SKIP_KEY_C : SKIP_KEY0;
const PLAIN_KEY = /^(why|basis|voiceExtra|oneLiner)$/;   // --content: 도감 캐릭터 설명칸은 '~한다' 식 평서도 반말로 본다

const jong = ch => { const c = ch.charCodeAt(0) - 0xac00; return c < 0 || c > 11171 ? -1 : c % 28; };
const OK = /(요|니다|니까|십시오|세요|셔요|소서|시길|바랍니다)$/;
const HIGH = [
  [/(이야|거야|니야|었어|았어|였어|했어|됐어|겠어|있어|없어|같아|좋아|싶어|많아|괜찮아|몰라|알아|잖아|거든|더라|던데|는데|은데)$/, '해체'],
  [/(구나|로구나|자꾸나|려무나|거라|어라|아라|보렴|하렴|으렴|두렴|단다|란다|느냐|으냐|더냐)$/, '해라체'],
  [/(하게|보게|주게|두게|쉬게|묻게|가게나|게나|일세|걸세|다네|라네|하네|이네|있네|없네|같네|보세|하세|가세|주세|두세|구먼|는가|던가)$/, '하게체'],
  [/(하오|이오|보오|가오|주오|두오|마오|쓰오|되오|시오|으오|리오|있소|없소|않소|했소|겠소|같소|았소|었소|였소|구려)$/, '하오체'],
];
const LOW = [[/[가-힣](해|돼|봐|줘|지|네|군|자|마)$/, '해체?'], [/[가-힣](니|냐|까|나|지)\?$/, '반말 물음?']];
const CONTENT_HIGH = [
  [/(리라|으리라|니라|느니라|도다|로다|노라|려무나|거라|어라|아라|으렴|렴|꾸나|자꾸나|주마|줌세|함세|옴세|봄세|구먼|구려|구나|외다|이외다|다오|이라네|라네|다네|란다|단다|이란다)$/, '하라체·하게체'],
  [/(자고|라니까|다니까|잖아|거든|냐고|라고|다고|이야|거야|게야|이지|있지|없지|하지|않지|겠지|았지|었지|했지|보지|알지|같지|그렇지)$/, '해체'],
  [/(시오|이오|하오|가오|보오|주오|되오|두오|마오|쓰오|으오|리오|키오|지오|있소|없소|않소|했소|겠소|같소|았소|었소|였소|렸소|섰소|왔소|셨소|좋소|쉽소|맞소|적소|아니오)$/, '하오체'],
  [/(일세|걸세|닐세|이네|하네|있네|없네|겠네|되네|했네|랐네|왔네|셨네|좋네|낫네|가네|오네|적네|같네|보이네|하게나|두게나|보게나|말게나|하세|보세|가세|두세|주세|말게|보게|두게|하게|쉬게|시게|쓰게|오게|가게나)$/, '하게체'],
  [/(었니|았니|했니|겠니|하니|이니|볼까|할까|일까|갈까|줄래|할래|볼래|할게|줄게|볼게|해줘|봐줘)$/, '해체 물음·약속'],
];
const MID = [/(?:이오|하오|있소|없소|않소|겠소|했소|었소|았소|였소|시오)(?=[,\s]|나[\s,]|만[\s,])/, /(?:일세|걸세|하네|있네|없네|겠네|했네)(?=[,\s]|만[\s,])/, /(?:이라네|다네|란다|단다)(?=[,\s])/, /(?:하게나|두게나|보게나)(?=[,\s])/];
function judge(sentence, plainOn = PLAIN) {
  const s = sentence.replace(/[\s"'”’」』)\]】>~…·:;,-]+$/g, ''), q = /\?$/.test(s), body = s.replace(/[.!?。]+$/g, ''), last = body.split(/\s+/).pop() || '';
  if (!/[가-힣]$/.test(last) || [...last].length < 2 || OK.test(last)) return null;
  for (const [re, kind] of HIGH) if (re.test(last)) return { level: 'high', kind, end: last.match(re)[0] };
  if (CONTENT) for (const [re, kind] of CONTENT_HIGH) if (re.test(last) && !/(합니까|입니까|습니까)$/.test(last)) return { level: 'high', kind, end: last.match(re)[0] };
  if (CONTENT && /까$/.test(last) && jong(last[last.length - 2]) === 8 && q) return { level: 'high', kind: '반말 물음', end: last.slice(-2) };
  const a = last[last.length - 2], b = last[last.length - 1];
  if (b === '게' && jong(a) === 8) return { level: 'high', kind: '해체', end: a + b };           // 할게·볼게·줄게
  if (b === '래' && jong(a) === 8) return { level: 'high', kind: '해체', end: a + b };           // 할래·볼래
  if (b === '세' && jong(a) === 8) return { level: 'high', kind: '하게체', end: a + b };         // 걸세·일세
  if (b === '가' && jong(a) === 4 && q) return { level: 'high', kind: '하게체', end: a + b };    // 인가?·한가?
  if (b === '까' && jong(a) === 8 && ALL) return { level: 'low', kind: '반말 물음?', end: a + b };   // 할까?·일까? (제목에서는 흔함)
  if (b === '다' && (jong(a) === 4 || '있없같았었였겠싶좋많이니'.includes(a) || /(하다|된다|한다)$/.test(last))) return plainOn ? { level: 'plain', kind: "평서 '다'", end: a + b } : null;
  if (ALL) for (const [re, kind] of LOW) if (re.test(q ? last + '?' : last)) return { level: 'low', kind, end: last.slice(-2) };
  return null;
}
const sentences = t => String(t).replace(/\{\{[^}]*\}\}/g, '○○').replace(/<[^>]+>/g, ' ').split(/(?<=[.!?。…])\s+|\n+/).map(x => x.trim()).filter(x => /[가-힣]/.test(x) && x.length >= 4);

function* textsOf(file) {
  const ext = path.extname(file).toLowerCase(), raw = fs.readFileSync(file, 'utf8');
  if (ext === '.json') { let j; try { j = JSON.parse(raw); } catch { return; }
    const walk = function* (v, p, k) { if (typeof v === 'string') { if (!SKIP_KEY.test(k || '') && !(CONTENT && k === 'basis' && /[\\/]blocks[\\/]|voice-blocks/.test(file))) yield [p, v, CONTENT && PLAIN_KEY.test(k || '') && /characters\.json$/.test(file)]; } else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* walk(v[i], `${p}[${v[i]?.key || v[i]?.id || i}]`, k); else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) yield* walk(x, p ? `${p}.${kk}` : kk, kk); };
    yield* walk(j, '', ''); return; }
  if (ext === '.md' || ext === '.txt') { const lines = raw.split(/\r?\n/); for (let i = 0; i < lines.length; i++) if (!/^\s*(```|\||<!--|#)/.test(lines[i])) yield [`${i + 1}행`, lines[i].replace(/^[\s>*-]+/, '')]; return; }
  if (ext === '.html') { const body = raw.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' '); for (const m of body.matchAll(/>([^<]*[가-힣][^<]*)</g)) yield ['본문', m[1]]; return; }
  if (/\.m?js$/.test(ext)) {   // 주석을 빼고 따옴표 안의 한글 문구만
    const code = raw.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1'), lines = code.split('\n');
    for (let i = 0; i < lines.length; i++) for (const m of lines[i].matchAll(/'((?:[^'\\\n]|\\.)*[가-힣](?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*[가-힣](?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*[가-힣](?:[^`\\]|\\.)*)`|>([^<>`'"{}]*[가-힣][^<>`'"{}]*)</g)) {
      const t = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').replace(/\$\{[^}]*\}/g, '○○').replace(/\\n/g, '\n'); if (/[가-힣].*\s.*[가-힣]/.test(t)) yield [`${i + 1}행`, t]; }
  }
}
const files = [];
const add = p => { const abs = path.resolve(ROOT, p); if (!fs.existsSync(abs) || SKIP_FILE.test(abs)) return; const st = fs.statSync(abs);
  if (st.isDirectory()) for (const f of fs.readdirSync(abs)) add(path.join(p, f)); else if (/\.(json|md|txt|html|js|mjs)$/.test(abs)) files.push(abs); };
(targets.length ? targets : CONTENT ? ['content'] : DEFAULTS).forEach(add);

const out = []; let high = 0, low = 0, plain = 0;
for (const f of files) { const hits = [];
  for (const [where, text, plainOn] of textsOf(f)) { if (CONTENT) for (const re of MID) { const m = String(text).match(re); if (m) { hits.push({ where, level: 'high', kind: '문장 중간 반말', end: m[0], text: String(text).slice(Math.max(0, m.index - 30), m.index + 30) }); high++; } }
  for (const s of sentences(text)) { const j = judge(s, plainOn || PLAIN); if (!j) continue; hits.push({ where, ...j, text: s.length > 90 ? '…' + s.slice(-88) : s }); if (j.level === 'high' || (CONTENT && j.level === 'plain')) high++; else if (j.level === 'low') low++; else plain++; } }
  if (hits.length) out.push({ file: path.relative(ROOT, f).replace(/\\/g, '/'), hits }); }
if (JSON_OUT) console.log(JSON.stringify({ files: files.length, high, low, plain, out }, null, 1));
else {
  for (const o of out.sort((a, b) => b.hits.length - a.hits.length)) { const h = o.hits.filter(x => x.level === 'high').length;
    console.log(`\n${o.file}  — ${o.hits.length}건${h ? ` (확실 ${h})` : ''}`);
    for (const x of o.hits.slice(0, MAX)) console.log(`  [${x.kind} ‘${x.end}’] ${x.where}: ${x.text}`);
    if (o.hits.length > MAX) console.log(`  … 외 ${o.hits.length - MAX}건 (--max 로 더 보기)`); }
  console.log(`\n살핀 파일 ${files.length}개 · 반말로 보이는 문장 끝: 확실 ${high}건${ALL ? ` · 애매 ${low}건` : ''}${PLAIN ? ` · 평서 '다' ${plain}건` : ''} (파일 ${out.length}개)`);
}
if (STRICT && high) process.exit(1);

