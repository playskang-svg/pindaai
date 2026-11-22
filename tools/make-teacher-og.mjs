// 공유 미리보기 카드(1200×630 JPG) 만들기: 선생님 상세·토정비결·오늘의 운세·목록·묶음·홈
//   public/og/t/<주소 id>.jpg (예: /t/money → money.jpg, /tojeong → tojeong.jpg, 목록 /t → index.jpg, 묶음 → allinone.jpg), 홈은 public/og/home.jpg
//   모양: 짙은 남색 바탕, 왼쪽에 주제·큰 제목·선생님 이름·사이트 이름, 오른쪽에 실사 사진(AI로 만든 가상 인물이라고 적는다)
//   카카오톡·네이버·페이스북 미리보기는 webp 를 못 읽는 곳이 있어 JPG 로 만든다. 글꼴은 시스템의 한글 글꼴(맑은 고딕)을 쓴다.
//   실행: node tools/make-teacher-og.mjs [--force] [id …]   (이름·제목·사진이 바뀌면 --force 로 다시 만들고 src/pages/seo.js 의 OG_T_V 를 올린다)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), imp = p => import(pathToFileURL(path.join(ROOT, p)).href);
const OUT = path.join(ROOT, 'public', 'og', 't'), W = 1200, H = 630;
const args = process.argv.slice(2), force = args.includes('--force'), only = args.filter(a => !a.startsWith('--'));
const T = await imp('src/pages/teachers.js'), C = await imp('src/pages/cro.js'), { BRAND } = await imp('src/brand.js');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const exists = f => fs.access(f).then(() => true, () => false);
const FONT = `font-family="Malgun Gothic, Apple SD Gothic Neo, Noto Sans KR, sans-serif"`;
const photoOf = async pid => { for (const d of ['teacher-photo', 'persona-photo']) { const f = path.join(ROOT, 'public', 'img', d, pid + '.webp'); if (await exists(f)) return f; } return null; };

// 글자 폭 어림(한글 1, 영문·숫자 0.56, 공백 0.3, 문장부호 0.38): 글자 크기와 줄바꿈을 정한다
const width = s => [...s].reduce((n, ch) => n + (/[가-힣ㄱ-ㅎ一-龥]/.test(ch) ? 1 : ch === ' ' ? 0.3 : /[A-Za-z0-9]/.test(ch) ? 0.56 : 0.38), 0);
// 긴 줄은 띄어쓰기 자리에서 나눈다. 한 글자만 다음 줄로 떨어지지 않게, 두 줄의 길이가 가장 비슷해지는 자리를 고른다(그래도 길면 한 번 더)
const wrap = (line, max) => {
  if (width(line) <= max) return [line];
  const ws = line.split(' '); if (ws.length < 2) return [line];
  let best = 1, score = Infinity;
  for (let i = 1; i < ws.length; i++) { const s = Math.max(width(ws.slice(0, i).join(' ')), width(ws.slice(i).join(' '))); if (s < score) { score = s; best = i; } }
  return [...wrap(ws.slice(0, best).join(' '), max), ...wrap(ws.slice(best).join(' '), max)];
};
function titleLines(text) {
  const src = String(text).split('\n').map(x => x.trim()).filter(Boolean);
  let hi = src.findIndex(l => /[?？]$/.test(l)); if (hi < 0) hi = src.length - 1;   // 금색으로 칠할 줄(물음표로 끝나는 줄, 없으면 마지막 줄)
  const lines = src.flatMap((l, i) => wrap(l, 13).map(x => ({ text: x, gold: i === hi })));
  const size = Math.max(42, Math.min(68, Math.floor(590 / Math.max(...lines.map(l => width(l.text))))));
  return { lines, size };
}
const bgSvg = () => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#081027"/><stop offset=".55" stop-color="#13224c"/><stop offset="1" stop-color="#0b1530"/></linearGradient>
<radialGradient id="r" cx="78%" cy="42%" r="55%"><stop offset="0" stop-color="#3a59b0" stop-opacity=".55"/><stop offset="1" stop-color="#3a59b0" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#r)"/>
${Array.from({ length: 46 }, (_, i) => { const x = (i * 197 + 61) % 660 + 20, y = (i * 113 + 37) % 590 + 20, r = 0.8 + (i % 4) * 0.35; return `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe8ff" opacity="${(0.25 + (i % 5) * 0.11).toFixed(2)}"/>`; }).join('')}
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="22" fill="none" stroke="#d9b66a" stroke-opacity=".45" stroke-width="2"/></svg>`);
const textSvg = ({ eyebrow, title, name, sub }) => {
  const { lines, size } = titleLines(title), lh = Math.round(size * 1.26), top = 150 + (lines.length <= 2 ? 22 : 0);
  const after = top + lines.length * lh;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="${H}">
<text x="64" y="96" ${FONT} font-size="29" font-weight="700" fill="#e3c57c">${esc(eyebrow)}</text><rect x="64" y="114" width="64" height="3" fill="#d9b66a"/>
${lines.map((l, i) => `<text x="62" y="${top + size * 0.82 + i * lh}" ${FONT} font-size="${size}" font-weight="700" fill="${l.gold ? '#ffd978' : '#ffffff'}">${esc(l.text)}</text>`).join('\n')}
${name ? `<text x="64" y="${after + 44}" ${FONT} font-size="33" font-weight="700" fill="#f6e7bd">${esc(name)}</text>` : ''}
${sub ? `<text x="64" y="${after + (name ? 88 : 44)}" ${FONT} font-size="24" fill="#b9c7e4">${esc(sub)}</text>` : ''}
<text x="64" y="${H - 66}" ${FONT} font-size="26" font-weight="700" fill="#c9d5ee">${esc(BRAND)} · saju.pinda.kr</text>
<text x="64" y="${H - 36}" ${FONT} font-size="19" fill="#7f93bd">사진은 AI로 만든 가상 인물이에요</text></svg>`);
};
// 둥근 모서리 사진 조각
const tile = async (file, w, h, r = 24) => sharp(file).resize(w, h, { fit: 'cover', position: 'top' })
  .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" fill="#fff"/></svg>`), blend: 'dest-in' }]).png().toBuffer();
const frame = (w, h, r = 24) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w + 8}" height="${h + 8}"><rect x="4" y="4" width="${w}" height="${h}" rx="${r}" fill="none" stroke="#d9b66a" stroke-width="3"/></svg>`);
// 오른쪽 사진 영역: 1장(크게) · 3장(세로 띠 셋) · 4장(2×2)
async function photoLayers(files) {
  const X = 690, Y = 38, PW = 460, PH = 554, out = [];
  const put = async (f, x, y, w, h, r) => { out.push({ input: await tile(f, w, h, r), left: x, top: y }, { input: frame(w, h, r), left: x - 4, top: y - 4 }); };
  if (files.length === 1) await put(files[0], X, Y, PW, PH, 28);
  else if (files.length === 3) { const w = Math.floor((PW - 24) / 3); for (let i = 0; i < 3; i++) await put(files[i], X + i * (w + 12), Y, w, PH, 20); }
  else { const w = Math.floor((PW - 14) / 2), h = Math.floor((PH - 14) / 2); for (let i = 0; i < 4; i++) await put(files[i], X + (i % 2) * (w + 14), Y + Math.floor(i / 2) * (h + 14), w, h, 20); }
  return out;
}
async function make(out, card, pids) {
  if (!force && await exists(out)) return 'skip';
  const files = []; for (const pid of pids) { const f = await photoOf(pid); if (!f) return 'nophoto:' + pid; files.push(f); }
  await fs.mkdir(path.dirname(out), { recursive: true });
  await sharp(bgSvg()).composite([{ input: textSvg(card), left: 0, top: 0 }, ...await photoLayers(files)]).jpeg({ quality: 86, mozjpeg: true }).toFile(out);
  return 'made';
}

const one = s => String(s || '').trim();
const jobs = [];
for (const t of [...T.SELLERS.filter(t => !t.soon), T.TODAY]) {
  const title = one(C.croOf(t).hero?.title || t.persona?.title || t.product);
  jobs.push([t.id, path.join(OUT, t.id + '.jpg'), { eyebrow: t === T.TOJEONG ? '2027 토정비결' : t.free ? '무료 · 오늘의 운세' : t.product, title, name: T.teacherName(t), sub: t.free ? '내 일주 캐릭터도 함께' : `${t.cat} · AI 사주 선생님` }, [T.personaId(t)]]);
}
const n = T.SELLERS.filter(t => !t.soon).length + 1, home = C.homeHero();
jobs.push(['index', path.join(OUT, 'index.jpg'), { eyebrow: `AI 사주 선생님 ${n}명`, title: '어떤 고민으로\n오셨나요?', name: '', sub: '연애 · 궁합 · 재회 · 재물 · 직업 · 평생 · 2027 · 토정비결' }, ['sin', 'gyeong', 'dongbaek', 'tojeong']]);
jobs.push([T.PACKAGE.id, path.join(OUT, T.PACKAGE.id + '.jpg'), { eyebrow: T.PACKAGE.name, title: '평생 사주 · 신년운세 · 궁합\n세 리포트를 한 번에', name: '', sub: '세 선생님의 리포트 묶음' }, T.PACKAGE.includes.map(id => T.personaId(T.findTeacher(id)))]);
jobs.push(['home', path.join(ROOT, 'public', 'og', 'home.jpg'), { eyebrow: 'AI 사주 선생님 · 무료 사주팔자', title: one(home.title) || '어떤 고민으로 오셨나요?\n선생님을 골라 보세요', name: '', sub: '연애운 · 궁합 · 재물운 · 직업운 · 2027 신년운세' }, ['eul', 'gi', 'mu', 'im']]);

const res = { made: [], skip: [], bad: [] };
for (const [id, out, card, pids] of jobs) {
  if (only.length && !only.includes(id)) continue;
  const r = await make(out, card, pids);
  (r === 'made' ? res.made : r === 'skip' ? res.skip : res.bad).push(r === 'made' || r === 'skip' ? id : `${id}(${r})`);
}
console.log(`[og] 만든 것 ${res.made.length}${res.made.length ? ' (' + res.made.join(', ') + ')' : ''}, 그대로 둔 것 ${res.skip.length}, 사진이 없어 못 만든 것 ${res.bad.length}${res.bad.length ? ' (' + res.bad.join(', ') + ')' : ''}`);
if (res.made.length) console.log('[og] 이미 공유된 주소의 미리보기까지 새 그림으로 바꾸려면 src/pages/seo.js 의 OG_T_V 를 올리세요.');
