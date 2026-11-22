// 일주 캐릭터 OG 카드(public/og/ilju/<id>.jpg, 1200×630)를 다시 만든다. 실사 그림(public/img/ilju-photo/<id>.webp)이 다 생긴 뒤에 실행한다.
// 그림이 없는 캐릭터는 건너뛴다(--fallback 을 주면 기존 민화 그림 public/img/ilju/<id>.webp 로 만든다). 기존 파일은 --force 가 있을 때만 덮어쓴다.
// 실행: node tools/make-ilju-og.mjs [--force] [--fallback] [id …]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'public', 'og', 'ilju');
const args = process.argv.slice(2), force = args.includes('--force'), fallback = args.includes('--fallback'), only = args.filter(a => !a.startsWith('--'));
const { characters } = await import(pathToFileURL(path.join(ROOT, 'src', 'ilju', 'data.js')).href);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const exists = f => fs.access(f).then(() => true, () => false);
await fs.mkdir(OUT, { recursive: true });
let made = 0, skipped = 0, missing = [];
for (const c of characters.filter(x => !only.length || only.includes(x.id))) {
  const photo = path.join(ROOT, 'public', 'img', 'ilju-photo', c.id + '.webp'), old = path.join(ROOT, 'public', 'img', 'ilju', c.id + '.webp'), out = path.join(OUT, c.id + '.jpg');
  const src = await exists(photo) ? photo : fallback && await exists(old) ? old : null;
  if (!src) { missing.push(c.id); continue; }
  if (!force && await exists(out)) { skipped++; continue; }
  // 왼쪽에 그림(630×630), 오른쪽 남색 바탕에 글자. 글꼴은 시스템의 한글 글꼴(맑은 고딕 등)을 쓴다
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="570" height="630"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16254a"/><stop offset="1" stop-color="#0b1530"/></linearGradient></defs>
<rect width="570" height="630" fill="url(#g)"/><rect x="34" y="34" width="502" height="562" fill="none" stroke="#d9b66a" stroke-opacity=".55" stroke-width="2" rx="18"/>
<text x="64" y="150" font-family="Malgun Gothic, sans-serif" font-size="30" fill="#d9b66a">사주핀다 일주 도감 · ${esc(c.ganji || '')}</text>
<text x="64" y="250" font-family="Malgun Gothic, sans-serif" font-size="72" font-weight="700" fill="#ffffff">${esc(c.ko)}일주</text>
<text x="64" y="330" font-family="Malgun Gothic, sans-serif" font-size="${[...c.name].length > 11 ? 34 : 40}" font-weight="700" fill="#f6e7bd">${esc(c.name)}</text>
<text x="64" y="520" font-family="Malgun Gothic, sans-serif" font-size="26" fill="#9db0d3">성격 · 연애 · 궁합 · 올해 흐름</text>
<text x="64" y="562" font-family="Malgun Gothic, sans-serif" font-size="24" fill="#6f83ad">saju.pinda.kr</text></svg>`);
  const art = await sharp(src).resize(630, 630, { fit: 'cover', position: 'top' }).toBuffer();
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#0b1530' } }).composite([{ input: art, left: 0, top: 0 }, { input: text, left: 630, top: 0 }]).jpeg({ quality: 84, mozjpeg: true }).toFile(out);
  made++;
}
console.log(`[og] 만든 것 ${made}, 그대로 둔 것 ${skipped}, 그림이 없어 건너뛴 것 ${missing.length}${missing.length ? ' (' + missing.slice(0, 8).join(', ') + (missing.length > 8 ? ' …' : '') + ')' : ''}`);
if (made) console.log('[og] src/pages/ilju.js 의 OG_VERSION 을 올려야 공유 미리보기가 새 그림으로 바뀝니다.');
