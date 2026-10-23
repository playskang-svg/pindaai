// OG 썸네일 생성: node tools/make-og.mjs <배경이미지 URL 또는 파일경로>
// 배경 위에 og-template.html 의 문구를 얹어 1200x630 PNG(og.png)로 저장합니다.
// Playwright 는 스크래치 폴더에 설치돼 있어 그 경로를 사용합니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const src = process.argv[2];
if (!src) { console.error('사용법: node tools/make-og.mjs <배경 이미지 URL|파일>'); process.exit(1); }

const require = createRequire(path.join(process.env.PLAYWRIGHT_DIR || 'C:/Users/sgk76/AppData/Local/Temp/claude/c--Window-DEV/5d1b7811-c45d-4c12-bb8b-81e77101844a/scratchpad', 'package.json'));
const { chromium } = require('playwright');

// 배경을 base64 로 인라인 (원격 URL 의존 제거)
let dataUrl;
if (/^https?:/.test(src)) {
  const r = await fetch(src); if (!r.ok) throw new Error('배경 다운로드 실패 ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.writeFileSync(path.join(here, 'og-bg.png'), buf);           // 원본 보관
  dataUrl = `data:${r.headers.get('content-type') || 'image/png'};base64,${buf.toString('base64')}`;
} else {
  const buf = fs.readFileSync(src);
  dataUrl = `data:image/${path.extname(src).slice(1) || 'png'};base64,${buf.toString('base64')}`;
}
const html = fs.readFileSync(path.join(here, 'og-template.html'), 'utf8').replaceAll('BG_SRC', dataUrl);
const tmp = path.join(here, 'og-render.html');
fs.writeFileSync(tmp, html);

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const out = path.join(root, 'og.png');
await page.screenshot({ path: out, type: 'png' });
await browser.close();
fs.unlinkSync(tmp);
console.log('saved', out, fs.statSync(out).size, 'bytes');
