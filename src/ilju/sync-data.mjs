// 일주 캐릭터 데이터 동기화: content/ilju/*.json → src/ilju/data.gen.js (Worker 번들에 들어가는 파일)
//   실행: node src/ilju/sync-data.mjs          (배포 전·데이터가 바뀔 때마다)
//   - content/ilju/stems.json, characters.json 이 있고 형식이 맞으면 그것을 쓰고, 없거나 깨졌으면 _sample.json 으로 대체
//   - characters.json 이 일부만 채워져 있어도 됨 (빠진 일주는 화면에서 임시 캐릭터로 채우고 noindex 처리)
//   - content/ilju/pages/<id>.md 가 있으면 도감 본문으로 같이 묶음
//   - 끝으로 새 홈 화면을 public/index.html 로도 떨굼 (없는 주소로 들어왔을 때 보이는 대체 화면)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'content', 'ilju');
const OUT = path.join(ROOT, 'src', 'ilju', 'data.gen.js');
const STEMS = '갑을병정무기경신임계', STEMS_H = '甲乙丙丁戊己庚辛壬癸', BR_H = '子丑寅卯辰巳午未申酉戌亥';
const HEX = /^#[0-9a-fA-F]{6}$/;
const warn = [];

async function readJson(name) {
  try { return JSON.parse((await fs.readFile(path.join(DIR, name), 'utf8')).replace(/^\uFEFF/, '')); }
  catch (e) { if (e.code !== 'ENOENT') warn.push(`${name}: 읽지 못함 (${e.message.slice(0, 80)})`); return null; }
}
const validGanji = g => typeof g === 'string' && g.length === 2 && STEMS_H.includes(g[0]) && BR_H.includes(g[1]) && STEMS_H.indexOf(g[0]) % 2 === BR_H.indexOf(g[1]) % 2;
const validPalette = p => p && HEX.test(p.main || '') && HEX.test(p.sub || '') && HEX.test(p.accent || '');
function validStem(s) { return s && STEMS.includes(s.stem) && s.stem.length === 1 && typeof s.title === 'string' && s.title && validPalette(s.palette); }
function checkChar(c, i) {
  if (!c || typeof c !== 'object') return `#${i}: 객체 아님`;
  if (!/^[a-z][a-z0-9-]{2,24}$/.test(c.id || '')) return `#${i}: id 형식 오류 (${c.id})`;
  if (!validGanji(c.ganji)) return `${c.id}: ganji 오류 (${c.ganji})`;
  if (typeof c.name !== 'string' || !c.name.trim()) return `${c.id}: name 없음`;
  return null;
}

const sample = await readJson('_sample.json') || { stems: [], characters: [] };
const realStems = await readJson('stems.json'), realChars = await readJson('characters.json');

// 천간 10: 실제 파일에서 형식이 맞는 것만 쓰고, 빠진 천간은 샘플로 채움
const stemMap = new Map((sample.stems || []).filter(validStem).map(s => [s.stem, { ...s, _from: '_sample.json' }]));
let stemReal = 0;
for (const s of Array.isArray(realStems) ? realStems : realStems?.stems || []) {
  if (validStem(s)) { stemMap.set(s.stem, { ...s, _from: 'stems.json' }); stemReal++; } else warn.push(`stems.json: 형식이 맞지 않는 항목 건너뜀 (${s?.stem ?? '?'})`);
}
const stems = [...STEMS].map(k => stemMap.get(k)).filter(Boolean);
if (stems.length < 10) warn.push(`천간 데이터가 ${stems.length}/10개뿐입니다 (나머지는 화면 기본값 사용).`);

// 일주 60: 실제 파일의 유효 항목 우선, 하나도 없으면 샘플
const list = Array.isArray(realChars) ? realChars : realChars?.characters;
const seenId = new Set(), seenGanji = new Set(), seenName = new Set(), chars = [];
function take(arr, from) {
  arr.forEach((c, i) => {
    const bad = checkChar(c, i);
    if (bad) return warn.push(`${from}: ${bad}`);
    if (seenId.has(c.id) || seenGanji.has(c.ganji)) return warn.push(`${from}: 중복 건너뜀 (${c.id} ${c.ganji})`);
    if (seenName.has(c.name)) warn.push(`${from}: 이름 중복 (${c.name})`);
    if (c.palette && !validPalette(c.palette)) { warn.push(`${from}: ${c.id} palette 형식 오류 → 천간 팔레트 사용`); c = { ...c, palette: undefined }; }
    if (String(c.oneLiner || '').length > 40) warn.push(`${from}: ${c.id} oneLiner ${String(c.oneLiner).length}자 (40자 이내 권장)`);
    seenId.add(c.id); seenGanji.add(c.ganji); seenName.add(c.name);
    chars.push({ ...c, _from: from });
  });
}
if (Array.isArray(list) && list.length) take(list, 'characters.json');
const realCount = chars.length;
if (!realCount) take(sample.characters || [], '_sample.json');

// 케미 캐릭터 id가 실제로 있는지 (임시 캐릭터 id·한글·한자 표기도 화면에서 풀어 주지만, 오타는 여기서 알려 줌)
const ROM_S = ['gap', 'eul', 'byeong', 'jeong', 'mu', 'gi', 'gyeong', 'sin', 'im', 'gye'], ROM_B = ['ja', 'chuk', 'in', 'myo', 'jin', 'sa', 'o', 'mi', 'sin', 'yu', 'sul', 'hae'];
const known = new Set([...seenId]);
for (let i = 0; i < 60; i++) known.add(ROM_S[i % 10] + ROM_B[i % 12]);
['gabo', 'gabin', 'euryu'].forEach(x => known.add(x));
for (const c of chars) for (const k of ['best', 'clash']) for (const id of c.chemistry?.[k] || []) {
  if (!known.has(id) && !validGanji(id) && !/^[가-힣]{2}$/.test(id)) warn.push(`${c._from}: ${c.id} chemistry.${k} 에 모르는 id (${id})`);
}

// 도감 본문 (content/ilju/pages/<id>.md)
const pages = {};
try {
  for (const f of await fs.readdir(path.join(DIR, 'pages'))) {
    if (!f.endsWith('.md')) continue;
    const id = f.slice(0, -3);
    if (!seenId.has(id)) { warn.push(`pages/${f}: 같은 id의 캐릭터가 없어 건너뜀`); continue; }
    pages[id] = (await fs.readFile(path.join(DIR, 'pages', f), 'utf8')).replace(/^\uFEFF/, '').trim();
  }
} catch (e) { if (e.code !== 'ENOENT') warn.push('pages: ' + e.message); }

const data = {
  generatedAt: new Date().toISOString(),
  source: { stems: stemReal ? `stems.json(${stemReal})` : '_sample.json', characters: realCount ? `characters.json(${realCount})` : '_sample.json', pages: Object.keys(pages).length },
  stems, characters: chars, pages,
};
await fs.writeFile(OUT, '// 자동 생성 파일입니다. 직접 고치지 말고 content/ilju/*.json 을 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요.\n'
  + 'export default ' + JSON.stringify(data, null, 1) + ';\n');
console.log(`[ilju] 천간 ${stems.length}/10 (${data.source.stems}), 일주 ${chars.length}/60 (${data.source.characters}), 본문 ${data.source.pages}편 → src/ilju/data.gen.js`);
if (warn.length) console.log('[ilju] 확인 필요:\n - ' + warn.join('\n - '));

// 새 홈 화면을 정적 파일로도 떨굼 (not_found_handling 대체 화면용. 실제 "/" 는 Worker 가 그때그때 그려 줌)
if (!process.argv.includes('--no-home')) {
  try {
    const { renderHome } = await import(pathToFileURL(path.join(ROOT, 'src', 'pages', 'home.js')).href + '?t=' + Date.now());
    await fs.writeFile(path.join(ROOT, 'public', 'index.html'), renderHome({ origin: 'https://saju.pinda.kr' }));
    console.log('[ilju] public/index.html (새 홈 정적 사본) 갱신');
  } catch (e) { console.log('[ilju] public/index.html 은 갱신하지 못함: ' + e.message); }
}
