// 일주 캐릭터 그림(public/img/ilju/<id>.webp, 1024², 장당 약 400KB)의 640px 파생을 만든다 → public/img/ilju-640/<id>.webp (webp q82)
// 상세 페이지·리포트 표지·캐릭터 카드가 srcset 으로 이 파일을 먼저 쓴다(layout.js 의 artSet). 원본은 건드리지 않는다.
// 실행: node tools/make-ilju-640.mjs [--force]   (원본이 더 새것이거나 파생이 없을 때만 다시 만듦)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'public', 'img', 'ilju'), OUT = path.join(ROOT, 'public', 'img', 'ilju-640');
const SIZE = 640, QUALITY = 82, force = process.argv.includes('--force');
await fs.mkdir(OUT, { recursive: true });
let made = 0, kept = 0, inBytes = 0, outBytes = 0;
for (const f of (await fs.readdir(SRC)).filter(x => x.endsWith('.webp')).sort()) {
  const src = path.join(SRC, f), out = path.join(OUT, f), s = await fs.stat(src), o = await fs.stat(out).catch(() => null);
  if (o && !force && o.mtimeMs >= s.mtimeMs) kept++;
  else { await sharp(src).resize(SIZE, SIZE, { fit: 'cover' }).webp({ quality: QUALITY, effort: 5 }).toFile(out); made++; }
  inBytes += s.size; outBytes += (await fs.stat(out)).size;
}
const n = made + kept;
console.log(`[ilju-640] 만든 것 ${made}, 그대로 둔 것 ${kept} · 원본 평균 ${(inBytes / n / 1024).toFixed(0)}KB → 640 평균 ${(outBytes / n / 1024).toFixed(0)}KB (합계 ${(outBytes / 1048576).toFixed(1)}MB)`);
