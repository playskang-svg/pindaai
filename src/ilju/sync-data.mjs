// 타고난 기질 데이터 동기화: content/ilju/*.json → src/ilju/data.gen.js (Worker 번들에 들어가는 파일)
//   실행: node src/ilju/sync-data.mjs          (배포 전·데이터가 바뀔 때마다)
//   - content/ilju/stems.json, characters.json 이 있고 형식이 맞으면 그것을 쓰고, 없거나 깨졌으면 _sample.json 으로 대체
//   - characters.json 이 일부만 채워져 있어도 됨 (빠진 일주는 화면에서 임시 기질로 채우고 noindex 처리)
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

// 케미 기질 id가 실제로 있는지 (임시 기질 id·한글·한자 표기도 화면에서 풀어 주지만, 오타는 여기서 알려 줌)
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
    if (!seenId.has(id)) { warn.push(`pages/${f}: 같은 id의 기질이 없어 건너뜀`); continue; }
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

// 유료 풀이 문장 블록(content/blocks/*.json) → src/pages/report-blocks.gen.js (Worker 에는 fs 가 없어 번들에 넣음)
//   한 덩어리 JSON 문자열로 넣고 풀이를 처음 만들 때만 JSON.parse 한다 (Worker 시작 시간을 늘리지 않게).
//   작성 중이라 깨진 파일은 건너뛰고 알려 준다. 조립에 안 쓰는 항목(basis·len 등 작성 메모)은 빼서 용량을 줄인다.
{
  const BDIR = path.join(ROOT, 'content', 'blocks'), bwarn = [], files = [];
  let names = [];
  try { names = (await fs.readdir(BDIR)).filter(n => n.endsWith('.json')).sort(); } catch (e) { if (e.code !== 'ENOENT') bwarn.push(e.message); }
  const seen = new Set();
  let teachers = null;   // 선생님 말투(여는 말·장 사이 한마디·닫는 말): content/blocks/teachers.json 을 원문 그대로 넘김 (모양은 report-lib.js 가 맞춤)
  for (const n of names) {
    try {
      const j = JSON.parse((await fs.readFile(path.join(BDIR, n), 'utf8')).replace(/^\uFEFF/, ''));
      if (/^teachers?\.json$/i.test(n)) teachers = j;
      const blocks = [];
      for (const b of j.blocks || []) {
        const ok = b && typeof b.key === 'string' && (Array.isArray(b.parts) ? b.parts.every(x => typeof x === 'string') && b.parts.length : typeof b.text === 'string' && b.text);
        if (!ok) { bwarn.push(`${n}: 형식이 맞지 않는 블록 건너뜀 (${b?.key ?? '?'})`); continue; }
        if (seen.has(b.key)) bwarn.push(`${n}: 키 중복 (${b.key}) — 뒤에 읽은 것이 쓰임`);
        seen.add(b.key);
        blocks.push(b.parts ? { key: b.key, voice: b.voice, parts: b.parts } : { key: b.key, voice: b.voice, text: b.text });
      }
      files.push({ file: n, blocks });
    } catch (e) { bwarn.push(`${n}: 읽지 못해 건너뜀 (${e.message.slice(0, 80)})`); }
  }
  const json = JSON.stringify(files), { createHash } = await import('node:crypto');
  const version = `${seen.size}-${createHash('sha1').update(json).digest('hex').slice(0, 8)}`;
  await fs.writeFile(path.join(ROOT, 'src', 'pages', 'report-blocks.gen.js'), '// 자동 생성 파일입니다. content/blocks/*.json 을 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요.\n'
    + `export default { generatedAt: ${JSON.stringify(new Date().toISOString())}, version: ${JSON.stringify(version)}, count: ${seen.size}, files: ${JSON.stringify(files.map(f => `${f.file}(${f.blocks.length})`))},\n  teachers: ${JSON.stringify(teachers)},\n  json: ${JSON.stringify(json)} };\n`);
  console.log(`[report] 선생님 말투(teachers.json): ${teachers ? '있음' : '없음 → 대체 문구 사용'}`);
  console.log(`[report] 문장 블록 ${seen.size}개 (${files.map(f => `${f.file} ${f.blocks.length}`).join(', ') || '파일 없음'}) → src/pages/report-blocks.gen.js (${(json.length / 1024).toFixed(0)}KB, 버전 ${version})`);
  if (bwarn.length) console.log('[report] 확인 필요:\n - ' + bwarn.join('\n - '));

// 토정비결 괘 글(content/tojeong/gwae/<코드>.json)과 띠별 글(content/tojeong/tti/<띠>.md) → src/pages/tojeong.gen.js (없는 괘는 화면에서 대체 문구)
{
  const tdir = path.join(ROOT, 'content', 'tojeong'), gwae = {}, tti = {}, twarn = [];
  const ls = async d => { try { return await fs.readdir(path.join(tdir, d)); } catch { return []; } };
  for (const f of (await ls('gwae')).filter(x => /^\d{3}\.json$/.test(x)).sort()) {
    try {
      const g = JSON.parse(await fs.readFile(path.join(tdir, 'gwae', f), 'utf8')), code = f.slice(0, 3);
      const months = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, String(g.months?.[i + 1] ?? '').trim()]));
      if (g.code && String(g.code) !== code) twarn.push(`${f}: code(${g.code})가 파일 이름과 다름`);
      if (!g.name || !g.summary || !g.total || Object.values(months).some(x => !x)) { twarn.push(`${f}: 이름·요약·총운·12개월 중 빠진 것이 있어 건너뜀`); continue; }
      gwae[code] = { name: String(g.name).trim(), summary: String(g.summary).trim(), total: String(g.total).trim(), months, good: (g.good || []).map(String), care: (g.care || []).map(String), keywords: (g.keywords || []).map(String) };
    } catch (e) { twarn.push(`${f}: 읽지 못함 (${e.message})`); }
  }
  for (const f of (await ls('tti')).filter(x => x.endsWith('.md'))) tti[f.replace(/\.md$/, '')] = await fs.readFile(path.join(tdir, 'tti', f), 'utf8');
  const tj = JSON.stringify({ gwae, tti }), { createHash: sha } = await import('node:crypto');
  const tver = `${Object.keys(gwae).length}-${sha('sha1').update(tj).digest('hex').slice(0, 8)}`;
  await fs.writeFile(path.join(ROOT, 'src', 'pages', 'tojeong.gen.js'), '// 자동 생성 파일입니다. content/tojeong 을 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요.\n'
    + `export default { version: ${JSON.stringify(tver)}, count: ${Object.keys(gwae).length}, json: ${JSON.stringify(tj)} };\n`);
  console.log(`[tojeong] 괘 글 ${Object.keys(gwae).length}/144, 띠별 글 ${Object.keys(tti).length}/12 → src/pages/tojeong.gen.js (${(tj.length / 1024).toFixed(0)}KB, 버전 ${tver})`);
  if (twarn.length) console.log('[tojeong] 확인 필요:\n - ' + twarn.join('\n - '));
}
}

// 검색용 제목·설명·본문(content/seo/teachers.json) → src/pages/seo.gen.js. 변경일·RSS 목록(seo-feed.gen.js)은 맨 끝에서 tools/build-seo.mjs 가 만든다
{
  let seo = {};
  try { const j = JSON.parse((await fs.readFile(path.join(ROOT, 'content', 'seo', 'teachers.json'), 'utf8')).replace(/^\uFEFF/, '')); delete j._note; seo = j; }
  catch (e) { console.log('[seo] content/seo/teachers.json 을 읽지 못함(검색용 본문 없이 진행): ' + e.message); }
  const sj = JSON.stringify(seo);
  await fs.writeFile(path.join(ROOT, 'src', 'pages', 'seo.gen.js'), '// 자동 생성 파일입니다. content/seo/teachers.json 을 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요.\n' + `export default { count: ${Object.keys(seo.pages || {}).length}, json: ${JSON.stringify(sj)} };\n`);
  const feed = path.join(ROOT, 'src', 'pages', 'seo-feed.gen.js');
  try { await fs.access(feed); } catch { await fs.writeFile(feed, '// 자동 생성 파일입니다(tools/build-seo.mjs).\nexport default { day: "", lastmod: {}, feed: [] };\n'); }
  console.log(`[seo] 검색용 본문 ${Object.keys(seo.pages || {}).length}쪽 → src/pages/seo.gen.js (${(sj.length / 1024).toFixed(0)}KB)`);
}

// 새 홈 화면을 정적 파일로도 떨굼 (not_found_handling 대체 화면용. 실제 "/" 는 Worker 가 그때그때 그려 줌)
if (!process.argv.includes('--no-home')) {
  try {
    const { renderHome } = await import(pathToFileURL(path.join(ROOT, 'src', 'pages', 'home.js')).href + '?t=' + Date.now());
    await fs.writeFile(path.join(ROOT, 'public', 'index.html'), renderHome({ origin: 'https://saju.pinda.kr', staticCopy: true }));
    console.log('[ilju] public/index.html (새 홈 정적 사본) 갱신');
  } catch (e) { console.log('[ilju] public/index.html 은 갱신하지 못함: ' + e.message); }
}

// 인물 라인업(content/personas/personas.json)과 신규 인물 말투(voice-blocks.json) → src/pages/personas.gen.js
{
  const pdir = path.join(ROOT, 'content', 'personas');
  const pj = JSON.parse(await fs.readFile(path.join(pdir, 'personas.json'), 'utf8'));
  const voice = {};
  try {
    for (const b of JSON.parse(await fs.readFile(path.join(pdir, 'voice-blocks.json'), 'utf8')).blocks || []) {
      const [, id, kind] = String(b.key || '').split('.'); if (!id || !b.text) continue;
      const v = (voice[id] ||= { story: '', open: [], between: [], close: [] });
      if (kind === 'story') v.story = b.text; else if (v[kind]) v[kind].push(b.text);
    }
  } catch (e) { console.log('[personas] voice-blocks.json 을 읽지 못함: ' + e.message); }
  let kid = 0; try { kid = (JSON.parse(await fs.readFile(path.join(ROOT, 'content', 'blocks', 'kid.json'), 'utf8')).blocks || []).length; } catch {}
  const out = JSON.stringify({ categories: pj.categories, kidReady: kid >= 158, voice, personas: pj.personas.map(({ look, ...p }) => p) });
  await fs.writeFile(path.join(ROOT, 'src', 'pages', 'personas.gen.js'), '// 자동 생성 파일입니다. content/personas 를 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요.\n' + `export default { count: ${pj.personas.length}, json: ${JSON.stringify(out)} };\n`);
  console.log(`[personas] 인물 ${pj.personas.length}명, 말투 ${Object.keys(voice).length}명, 자녀 블록 ${kid}/158 → src/pages/personas.gen.js (${(out.length / 1024).toFixed(0)}KB)`);
}

/* ---------- 결제 전환 카피(content/personas/cro.json · cro-common.json) → src/pages/cro.gen.js. 파일이 없으면 빈 값(화면은 기존 문구로 대체) ---------- */
{
  const read = async f => { try { return JSON.parse(await fs.readFile(path.join(ROOT, 'content', 'personas', f), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.log('[cro] ' + f + ' 을 읽지 못함: ' + e.message); return null; } };
  const cj = await read('cro.json'), cc = await read('cro-common.json');
  const rows = !cj ? [] : Array.isArray(cj) ? cj : Array.isArray(cj.personas) ? cj.personas : Object.entries(cj.personas || cj).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)).map(([id, v]) => ({ id, ...v }));
  const personas = Object.fromEntries(rows.filter(p => p && (p.id || p.personaId)).map(p => [p.id || p.personaId, p]));
  const out = JSON.stringify({ personas, common: cc || {} });
  await fs.writeFile(path.join(ROOT, 'src', 'pages', 'cro.gen.js'), '// 자동 생성 파일입니다. content/personas/cro.json · cro-common.json 을 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요.\n' + `export default { count: ${Object.keys(personas).length}, json: ${JSON.stringify(out)} };\n`);
  console.log(`[cro] 인물 카피 ${Object.keys(personas).length}명, 공통 카피 ${cc ? '있음' : '없음(기본 문구)'} → src/pages/cro.gen.js (${(out.length / 1024).toFixed(0)}KB)`);

/* ---------- 용어 사전(content/glossary.json) → public/js/glossary.gen.js. 사주 풀이·미리보기 본문에서 누르면 뜨는 쉬운 말 풀이(19차, 화면 동작은 public/js/pinda-read.js) ---------- */
{
  const gl = JSON.parse(await fs.readFile(path.join(ROOT, 'content', 'glossary.json'), 'utf8')).terms || [];
  const empty = gl.filter(g => !g.t || !g.easy || !g.like), dup = gl.map(g => g.t).filter((t, i, a) => a.indexOf(t) !== i);
  if (empty.length || dup.length) throw new Error(`[glossary] 빈 항목 ${empty.map(g => g.t || '?').join(', ') || '없음'} · 겹친 용어 ${dup.join(', ') || '없음'}`);
  for (const g of gl) for (const k of ['not', 'nb']) if (g[k]) new RegExp(g[k]);   // 정규식이 틀리면 여기서 멈춘다
  await fs.writeFile(path.join(ROOT, 'public', 'js', 'glossary.gen.js'), '/* 자동 생성 파일입니다. content/glossary.json 을 고친 뒤 `node src/ilju/sync-data.mjs` 를 실행하세요. */\nwindow.PINDA_GLOSS=' +
    JSON.stringify(gl.map(g => ({ t: g.t, h: g.h || '', aka: g.aka || [], easy: g.easy, like: g.like, in: g.in === 'basis' ? 'basis' : 'all', ...(g.not ? { not: g.not } : {}), ...(g.nb ? { nb: g.nb } : {}) }))) + ';\n');
  console.log(`[glossary] 쉬운 말 풀이 ${gl.length}개 → public/js/glossary.gen.js`);
}
}

// 맨 끝: 방금 만든 자료로 색인 대상 페이지를 실제로 그려 보고 변경일(lastmod)·RSS 목록·정적 홈 사본을 만든다.
// 위에서 이미 불러온 모듈은 옛 자료를 쥐고 있으므로 새 프로세스에서 돌린다
if (!process.argv.includes('--no-seo')) {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['--no-warnings', path.join(ROOT, 'tools', 'build-seo.mjs')], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(r.stdout || ''); if (r.status !== 0) console.log('[seo] 변경일·RSS 목록을 만들지 못함: ' + String(r.stderr || '').split('\n').slice(0, 3).join(' '));
}
