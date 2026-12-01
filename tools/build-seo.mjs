// 검색용 변경일(lastmod)과 RSS 목록 만들기 → src/pages/seo-feed.gen.js  (설명: docs/revamp/SITE-NOTES.md "14차")
//   실행: node tools/build-seo.mjs     (보통은 node src/ilju/sync-data.mjs 가 맨 끝에 불러 준다)
//   · 색인 대상 페이지를 실제로 그려서 본문 글자(<main>)의 지문을 뜬다. 지문이 지난번과 다르면 그 페이지의 변경일을 오늘로 바꾼다.
//     지문과 날짜는 content/seo/lastmod.json 에 남긴다(저장소에 함께 올린다). 처음 보는 페이지는 그 글 파일의 마지막 커밋 날짜로 시작한다.
//   · sitemap.xml 의 <lastmod> 와 /rss.xml(최근 갱신순 50개)이 이 날짜를 쓴다. 틀(메뉴·바닥글)이나 <head> 만 바뀐 것은 변경으로 치지 않는다.
//   · 덤으로 정적 홈 사본(public/index.html)을 방금 만든 자료로 다시 그린다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), imp = p => import(pathToFileURL(path.join(ROOT, p)).href);
const STATE = path.join(ROOT, 'content', 'seo', 'lastmod.json'), OUT = path.join(ROOT, 'src', 'pages', 'seo-feed.gen.js');
if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, '// 자동 생성 파일입니다(tools/build-seo.mjs).\nexport default { day: "", lastmod: {}, feed: [] };\n');
const T = await imp('src/pages/teachers.js'), D = await imp('src/ilju/data.js'), TJ = await imp('src/pages/tojeong.js');
const { handleRevamp } = await imp('src/pages/routes.js'), { renderHome } = await imp('src/pages/home.js');

const origin = 'https://saju.pinda.kr', today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
const assets = { fetch: async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }) };
const stmt = () => ({ bind: () => stmt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
const site = { payOn: true, payapp: { enabled: false }, biz: {}, providers: {}, plans: T.REPORT_PLANS, testKey: '', isAdmin: async () => false, user: async () => null };
let ipN = 0;
const render = async p => { const req = new Request(origin + p, { headers: { 'cf-connecting-ip': '10.5.' + (++ipN >> 8) + '.' + (ipN & 255) } }); const r = await handleRevamp({ req, env: { DB: { prepare: () => stmt(), batch: async () => [] }, ASSETS: assets }, ctx: null, url: new URL(req.url), origin, secret: 'seo', renderPng: async () => { throw new Error('x'); }, site }); return r && r.status === 200 ? r.text() : ''; };
const dec = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const pick = (h, re) => dec((h.match(re) || [])[1] || '');
// 본문 지문: <main> 의 글자만. 날마다 달라질 수 있는 것(분량 어림값)은 뺀다
const fingerprint = h => { const m = (h.match(/<main\b[\s\S]*?<\/main>/) || [h])[0].replace(/<section[^>]*\bdata-nw\b[\s\S]*?<\/section>/, ' ').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/약 [\d,]+자/g, '').replace(/\s+/g, ' ').trim(); return crypto.createHash('sha1').update(m).digest('hex').slice(0, 12); };

/* ----- 처음 보는 페이지의 시작 날짜: 그 글 파일의 마지막 커밋 날짜(아직 커밋 안 한 글이면 오늘) ----- */
const gitDates = (() => { const m = new Map(); try { const r = spawnSync('git', ['-c', 'core.quotepath=off', 'log', '--format=@%cs', '--name-only'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }); let d = ''; for (const line of String(r.stdout || '').split('\n')) { if (line.startsWith('@')) d = line.slice(1).trim(); else if (line.trim() && !m.has(line.trim())) m.set(line.trim(), d); } } catch {} return m; })();
const dirty = (() => { const s = new Set(); try { const r = spawnSync('git', ['-c', 'core.quotepath=off', 'status', '--porcelain', '--untracked-files=all', '--', 'content'], { cwd: ROOT, encoding: 'utf8' }); for (const line of String(r.stdout || '').split('\n')) if (line.length > 3) s.add(line.slice(3).trim()); } catch {} return s; })();
const seed = files => { const has = files.filter(f => fs.existsSync(path.join(ROOT, f))); if (has.some(f => f.startsWith('content/') && dirty.has(f))) return today; const ds = has.map(f => gitDates.get(f)).filter(Boolean).sort(); return ds.length ? ds[ds.length - 1] : today; };

/* ----- 색인 대상 페이지 ----- */
const P = 'content/personas/', teacherSrc = [P + 'personas.json', P + 'cro.json', 'content/seo/teachers.json'];
const pages = [   // [주소, 시작 날짜를 볼 파일들, RSS 에 넣을지]
  ['/', [P + 'cro-common.json', 'src/pages/home.js'], 1], ['/t', [P + 'personas.json'], 1],
  ...[...T.SELLERS.filter(t => !t.soon), T.TODAY].map(t => [t === T.TOJEONG ? '/tojeong' : '/t/' + t.id, teacherSrc, 1]),
  ['/t/' + T.PACKAGE.id, ['src/pages/teachers.js'], 1], ['/ilju', ['content/ilju/characters.json'], 1], ['/gunghap', ['src/pages/gunghap.js'], 1],
  ...TJ.tojeongPaths().filter(p => p !== '/tojeong').map(p => { const m = p.match(/^\/tojeong\/(\d{4})\/([a-z]+)$/), g = p.match(/^\/tojeong\/gwae\/(\d{3})$/);
    return [p, g ? [`content/tojeong/gwae/${g[1]}.json`] : m && fs.existsSync(path.join(ROOT, `content/tojeong/tti/${m[2]}.md`)) ? [`content/tojeong/tti/${m[2]}.md`] : ['src/pages/tojeong.js'], g ? 0 : 1]; }),
  ...D.characters.filter(c => !c.provisional).map(c => ['/ilju/' + c.id, fs.existsSync(path.join(ROOT, `content/ilju/pages/${c.id}.md`)) ? [`content/ilju/pages/${c.id}.md`] : ['content/ilju/characters.json'], 1]),
];
const statics = [['/guide', 'public/guide.html'], ['/about', 'public/about.html'], ['/terms', 'public/terms.html'], ['/privacy', 'public/privacy.html'], ['/ask', 'public/ask.html']];   // 정적 파일로 나가는 고정 페이지(변경일만)

let state = {}; try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
const next = {}, lastmod = {}, feed = [], changed = [], fresh = [], failed = [];
const stamp = (p, h, files) => { const prev = state[p]; let d; if (!prev) { d = seed(files); fresh.push(p); } else if (prev.h !== h) { d = today; changed.push(p); } else d = prev.d; next[p] = { h, d }; lastmod[p] = d; return d; };
for (const [p, files, inFeed] of pages) {
  let h = ''; try { h = await render(p); } catch (e) { failed.push(`${p} (${e.message.slice(0, 60)})`); }
  if (!h) { if (!failed.some(x => x.startsWith(p + ' '))) failed.push(p); if (state[p]) { next[p] = state[p]; lastmod[p] = state[p].d; } continue; }   // 못 그린 페이지는 지난 날짜를 그대로 둔다
  const d = stamp(p, fingerprint(h), files);
  if (inFeed && !/noindex/.test(pick(h, /<meta name="robots" content="([^"]*)"/))) feed.push({ p, title: pick(h, /<title>([\s\S]*?)<\/title>/), desc: pick(h, /<meta name="description" content="([^"]*)"/), d });
}
for (const [p, file] of statics) { const f = path.join(ROOT, file); if (fs.existsSync(f)) stamp(p, fingerprint(fs.readFileSync(f, 'utf8').replace(/<body[^>]*>/, '<main>').replace(/<\/body>/, '</main>')), [file]); }
feed.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));   // 최근 갱신순(같은 날짜는 위 목록 순서: 선생님 → 토정비결 → 도감)

fs.mkdirSync(path.dirname(STATE), { recursive: true });
fs.writeFileSync(STATE, JSON.stringify(Object.fromEntries(Object.keys(next).sort().map(k => [k, next[k]])), null, 0).replace(/\},"/g, '},\n"') + '\n');
fs.writeFileSync(OUT, '// 자동 생성 파일입니다. 고치지 말고 `node src/ilju/sync-data.mjs`(또는 node tools/build-seo.mjs)를 실행하세요.\n'
  + `export default { day: ${JSON.stringify(today)}, count: ${Object.keys(lastmod).length},\n  lastmod: ${JSON.stringify(lastmod)},\n  feed: ${JSON.stringify(feed)} };\n`);
try { fs.writeFileSync(path.join(ROOT, 'public', 'index.html'), renderHome({ origin, staticCopy: true })); } catch (e) { console.log('[seo] public/index.html 은 갱신하지 못함: ' + e.message); }
console.log(`[seo] 변경일 ${Object.keys(lastmod).length}쪽 (새로 등록 ${fresh.length}, 본문이 바뀌어 오늘로 ${changed.length}${changed.length ? ': ' + changed.slice(0, 6).join(' ') + (changed.length > 6 ? ' …' : '') : ''}) · RSS 후보 ${feed.length}쪽 → src/pages/seo-feed.gen.js, content/seo/lastmod.json`);
if (failed.length) console.log('[seo] 그리지 못한 페이지(지난 날짜 유지): ' + failed.slice(0, 8).join(', '));
