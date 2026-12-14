// content/blog/*.md → public/blog/*.html 정적 생성 (+ 목록·카테고리·사이트맵·RSS)
// 실행: node tools/build-blog.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { ImageResponse, GoogleFont } from '@cf-wasm/og/node';
import { cardTree, cardText } from '../src/og-card.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'content', 'blog');
const OUT = path.join(ROOT, 'public', 'blog');
const SITE = 'https://saju.pinda.kr';
import { BRAND } from '../src/brand.js';
import { findTeacher, teacherName } from '../src/pages/teachers.js';   // 글 상단 유입 배너가 연결할 선생님(이름은 인물 자료에서)
import { josa } from '../src/ilju/data.js';   // 사이트 이름은 src/brand.js 한 곳에서 정한다
import { MENU_CSS, MENU_CSS_BLOG, GUARD_CSS, menuButton, menuPanel, menuScript, hookBar } from '../src/pages/menu.js';
import { famLink, familyBlock, familyScript, FAMILY_CSS } from '../src/family.js';   // 핀다 운세 패밀리(2026-12-07)   // 모바일 햄버거 메뉴·좌우 고정(17차)
const ADSENSE = process.env.ADSENSE_CLIENT || 'ca-pub-4030620718116834';   // 애드센스 게시자 ID (psaksg 계정)

/* ---------- 읽기 ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stripTags = (s) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

async function readPosts() {
  const files = (await fs.readdir(SRC)).filter((f) => f.endsWith('.md'));
  const posts = [];
  for (const f of files) {
    const raw = await fs.readFile(path.join(SRC, f), 'utf8');
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!m) { console.warn('frontmatter 없음:', f); continue; }
    const fm = {};
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
      if (kv) fm[kv[1]] = kv[2].trim().replace(/^["'](.*)["']$/, '$1');
    }
    const slug = f.replace(/\.md$/, '');
    posts.push({
      slug, title: fm.title || slug, description: fm.description || '', category: fm.category || '기타',
      keywords: (fm.keywords || '').split(',').map((s) => s.trim()).filter(Boolean),
      date: fm.date || '2026-01-01', sns: fm.sns || '', body: m[2].trim(),
      ask: fm.ask || '', rel: fm.rel || '', cta: fm.cta || '',
      // 2026-12-14: 글별 상단 CTA 상자를 직접 지정(없으면 기존 자동 CTA). 지정한 글만 바뀐다
      ctatitle: fm.ctatitle || '', ctatext: fm.ctatext || '', ctalabel: fm.ctalabel || '', ctalink: fm.ctalink || '', ctalinklabel: fm.ctalinklabel || '',
    });
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

/* ---------- 카테고리 ---------- */
const CATS = {
  '사주': { slug: 'saju', emoji: '🪧', hue: 38, desc: '일간·십신·대운까지, 명리학의 뼈대를 차근차근 짚어봅니다.' },
  '궁합': { slug: 'gunghap', emoji: '💞', hue: 335, desc: '두 사람의 기운이 만나는 자리. 궁합을 오해 없이 읽는 법.' },
  '타로': { slug: 'tarot', emoji: '🃏', hue: 270, desc: '카드 한 장에 담긴 상징을 제대로 읽어내는 안내서.' },
  '꿈해몽': { slug: 'dream', emoji: '🌙', hue: 215, desc: '전통 해몽과 현대 심리학으로 함께 보는 꿈의 의미.' },
  '별자리': { slug: 'astro', emoji: '✦', hue: 250, desc: '태양 별자리 너머, 출생 차트가 말해주는 것들.' },
  '개운': { slug: 'lucky', emoji: '🍀', hue: 160, desc: '색과 공간, 이름까지. 일상에서 기운을 다듬는 방법.' },
  '가족': { slug: 'family', emoji: '🏠', hue: 20, desc: '엄마, 아빠, 형제, 자녀. 가장 가까워서 가장 어려운 관계를 사주로 읽습니다.' },
  '건강운': { slug: 'health', emoji: '🌿', hue: 140, desc: '몸이 보내는 신호와 쉬어갈 때. 건강운을 생활의 리듬으로 읽습니다.' },
  '기타': { slug: 'etc', emoji: '✧', hue: 280, desc: '' },
};
const cat = (name) => CATS[name] || CATS['기타'];

/* ---------- 삽화: 글마다 다른 추상 일러스트를 SVG로 생성 ---------- */
function artwork(seedText, hue, w = 1200, h = 675) {
  const hash = crypto.createHash('sha256').update(seedText).digest();
  let i = 0;
  const rnd = () => hash[i++ % hash.length] / 255;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
  const id = 'g' + hash.toString('hex').slice(0, 6);
  const h2 = (hue + 40 + rnd() * 60) % 360;
  const parts = [];
  // 배경 그라데이션
  parts.push(`<defs><linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${hue} 42% 16%)"/><stop offset="1" stop-color="hsl(${h2} 38% 10%)"/></linearGradient>
    <radialGradient id="${id}glow"><stop offset="0" stop-color="hsl(${hue} 80% 70%)" stop-opacity=".55"/><stop offset="1" stop-color="hsl(${hue} 80% 70%)" stop-opacity="0"/></radialGradient></defs>`);
  parts.push(`<rect width="${w}" height="${h}" fill="url(#${id}bg)"/>`);
  // 번지는 빛 3~4개
  for (let k = 0; k < 3 + Math.floor(rnd() * 2); k++) {
    parts.push(`<circle cx="${(0.15 + rnd() * 0.7) * w}" cy="${(0.15 + rnd() * 0.7) * h}" r="${(0.18 + rnd() * 0.22) * h}" fill="url(#${id}glow)"/>`);
  }
  // 별
  for (let k = 0; k < 40; k++) {
    parts.push(`<circle cx="${rnd() * w}" cy="${rnd() * h}" r="${0.6 + rnd() * 1.8}" fill="#fff" opacity="${(0.2 + rnd() * 0.6).toFixed(2)}"/>`);
  }
  // 중심 도형: 그림마다 다른 모티프
  const motif = pick(['orbit', 'constellation', 'wave', 'moons', 'cards', 'petals', 'mountains']);
  const cx = w / 2, cy = h / 2;
  const line = `hsl(${hue} 70% 78%)`;
  if (motif === 'orbit') {
    for (let k = 0; k < 3; k++) {
      const r = (0.14 + k * 0.08) * h + rnd() * 20;
      parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${r * (1 + rnd() * 0.5)}" ry="${r}" fill="none" stroke="${line}" stroke-opacity=".5" stroke-width="1.5" transform="rotate(${rnd() * 60 - 30} ${cx} ${cy})"/>`);
    }
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${0.07 * h}" fill="hsl(${hue} 80% 72%)" opacity=".85"/>`);
  } else if (motif === 'constellation') {
    const pts = Array.from({ length: 6 + Math.floor(rnd() * 3) }, () => [cx + (rnd() - 0.5) * w * 0.55, cy + (rnd() - 0.5) * h * 0.55]);
    parts.push(`<polyline points="${pts.map((p) => p.map(Math.round).join(',')).join(' ')}" fill="none" stroke="${line}" stroke-opacity=".6" stroke-width="1.6"/>`);
    parts.push(pts.map((p) => `<circle cx="${Math.round(p[0])}" cy="${Math.round(p[1])}" r="${3 + rnd() * 4}" fill="hsl(${hue} 85% 78%)"/>`).join(''));
  } else if (motif === 'wave') {
    for (let k = 0; k < 5; k++) {
      const y = cy + (k - 2) * 26 + rnd() * 10;
      parts.push(`<path d="M0 ${y} C ${w * 0.3} ${y - 50 - rnd() * 40}, ${w * 0.7} ${y + 50 + rnd() * 40}, ${w} ${y}" fill="none" stroke="${line}" stroke-opacity="${(0.25 + k * 0.1).toFixed(2)}" stroke-width="1.6"/>`);
    }
  } else if (motif === 'moons') {
    // 달의 위상
    const n = 5, r = 0.075 * h, gap = w / (n + 1);
    for (let k = 0; k < n; k++) {
      const x = gap * (k + 1), p = k / (n - 1);
      parts.push(`<circle cx="${x}" cy="${cy}" r="${r}" fill="hsl(${hue} 70% 80%)" opacity=".2"/>`);
      parts.push(`<path d="M${x} ${cy - r} A ${r} ${r} 0 0 1 ${x} ${cy + r} A ${r * Math.abs(1 - 2 * p)} ${r} 0 0 ${p < 0.5 ? 1 : 0} ${x} ${cy - r} Z" fill="hsl(${hue} 85% 82%)" opacity=".9"/>`);
    }
  } else if (motif === 'cards') {
    // 펼쳐진 카드
    const n = 3 + Math.floor(rnd() * 2), cw = 0.13 * w, ch = 0.42 * h;
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * 13;
      parts.push(`<rect x="${cx - cw / 2}" y="${cy - ch / 2}" width="${cw}" height="${ch}" rx="${cw * 0.1}" fill="hsl(${hue} 40% 20%)" stroke="${line}" stroke-opacity=".65" stroke-width="1.6" transform="rotate(${a} ${cx} ${cy + ch / 2})"/>`);
    }
  } else if (motif === 'petals') {
    // 꽃잎
    const n = 6 + Math.floor(rnd() * 3), r = 0.2 * h;
    for (let k = 0; k < n; k++) {
      const a = (k * 360) / n;
      parts.push(`<ellipse cx="${cx}" cy="${cy - r * 0.6}" rx="${r * 0.22}" ry="${r * 0.6}" fill="hsl(${hue} 70% 72%)" opacity=".45" transform="rotate(${a} ${cx} ${cy})"/>`);
    }
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${r * 0.14}" fill="hsl(${(hue + 40) % 360} 85% 75%)"/>`);
  } else {
    // 능선
    for (let k = 0; k < 3; k++) {
      const base = h * (0.68 + k * 0.1), amp = h * (0.22 - k * 0.05);
      const pts = Array.from({ length: 9 }, (_, j) => `${(j * w) / 8} ${base - (j % 2 ? amp * (0.5 + rnd() * 0.6) : amp * rnd() * 0.3)}`);
      parts.push(`<path d="M0 ${h} L ${pts.join(' L ')} L ${w} ${h} Z" fill="hsl(${hue} ${35 - k * 8}% ${18 + k * 6}%)" opacity=".85"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">${parts.join('')}</svg>`;
}
// 삽화는 파일로 저장해 URL로 참조 (페이지 용량을 줄이고 브라우저가 캐시하도록)
/* ---------- SNS 공유 썸네일: 카드형 PNG (snsogg 스킬과 같은 디자인, src/og-card.mjs) ---------- */
// 파일 이름에 내용 해시를 넣어, 글이 바뀌면 새 주소가 되어 카톡·페북 캐시도 새로 받음
const OG_DIR = path.join(ROOT, 'public', 'og');
const ogQueue = new Map();
function ogImage({ title, excerpt, badge }) {
  const name = crypto.createHash('sha256').update(JSON.stringify([title, excerpt, badge, 'v4'])).digest('hex').slice(0, 12);   // 디자인 바꾸면 v 올림
  ogQueue.set(name, { layout: 'article', title, excerpt, badge });   // 썸네일엔 브랜드 표기 없음 (사용자 요청)
  return `${SITE}/og/${name}.png`;
}
async function renderOgQueue() {
  // 대화 공유 링크의 기본 썸네일 (서버 동적 생성이 꺼져 있을 때 worker.js가 /og/share-default-v2.png 로 씀). 디자인 바꾸면 v 올리고 worker.js도 같이
  ogQueue.set('share-default-v2', { layout: 'chat', badge: 'AI 운세 상담 결과', hook: '내 사주와 운의 흐름, 결론부터 시원하게 알려드릴게요', cta: '결과 보러 가기 →' });
  await fs.mkdir(OG_DIR, { recursive: true });
  const have = new Set(await fs.readdir(OG_DIR));
  let made = 0;
  for (const [name, o] of ogQueue) {
    if (have.has(`${name}.png`)) continue;   // 같은 내용이면 다시 안 그림
    const tree = cardTree(o), text = cardText(tree);
    const res = await ImageResponse.async(tree, { width: 1200, height: 630, emoji: 'twemoji',
      fonts: [new GoogleFont('Noto Sans KR', { weight: 400, text }), new GoogleFont('Noto Sans KR', { weight: 700, text })] });
    await fs.writeFile(path.join(OG_DIR, `${name}.png`), Buffer.from(await res.arrayBuffer()));
    made++;
  }
  for (const f of have) if (f.endsWith('.png') && !ogQueue.has(f.slice(0, -4))) await fs.rm(path.join(OG_DIR, f));   // 안 쓰는 옛 썸네일 정리
  console.log(`공유 썸네일: ${ogQueue.size}장 (새로 ${made}장)`);
}

const ART = path.join(OUT, 'art');
async function artFile(name, seedText, hue, w, h) {
  await fs.writeFile(path.join(ART, `${name}.svg`), artwork(seedText, hue, w, h));
  return `/blog/art/${name}.svg`;
}

/* ---------- 본문 가공: figure 자리에 삽화 채우고, 소제목에 id 부여 ---------- */
async function renderBody(post) {
  const figs = [...post.body.matchAll(/<figure data-img="([^"]*)"\s*>\s*<figcaption>([\s\S]*?)<\/figcaption>\s*<\/figure>/g)];
  const srcs = [];
  for (const [i, m] of figs.entries()) srcs.push(await artFile(`${post.slug}-${i + 1}`, post.slug + '#' + i + m[1], cat(post.category).hue, 1200, 675));
  let n = 0;
  let html = post.body.replace(/<figure data-img="([^"]*)"\s*>\s*<figcaption>([\s\S]*?)<\/figcaption>\s*<\/figure>/g, (_, prompt, caption) =>
    `<figure class="fig"><img src="${srcs[n++]}" alt="${esc(stripTags(caption))}" width="1200" height="675" loading="lazy" decoding="async">
      <figcaption>${caption}</figcaption></figure>`);
  // 남은 figure(프롬프트 형식이 다른 경우)도 캡션만 살림
  html = html.replace(/<figure[^>]*>/g, '<figure class="fig">');
  const toc = [];
  html = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => {
    const id = 'h' + (toc.length + 1);
    toc.push({ id, text: stripTags(t) });
    return `<h2 id="${id}">${t}</h2>`;
  });

  // 글이 길면 삽화 없는 섹션에도 자동으로 한 장씩 넣어 읽기 편하게 (FAQ 섹션은 제외)
  const MAX_FIGS = 6;
  let count = (html.match(/<figure/g) || []).length;
  const parts = html.split(/(?=<h2 id=)/);
  let auto = 0;
  for (let i = 0; i < parts.length && count < MAX_FIGS; i++) {
    const sec = parts[i];
    if (!/^<h2 id=/.test(sec) || /<figure/.test(sec)) continue;
    const heading = stripTags(sec.match(/<h2 id="[^"]*">([\s\S]*?)<\/h2>/)?.[1] || '');
    if (/자주 묻는 질문|FAQ/.test(heading)) continue;
    const text = stripTags(sec);
    if (text.length < 500) continue;
    const src = await artFile(`${post.slug}-s${++auto}`, `${post.slug}#sec${i}${heading}`, cat(post.category).hue, 1200, 675);
    const fig = `<figure class="fig"><img src="${src}" alt="${esc(heading)}" width="1200" height="675" loading="lazy" decoding="async">
      <figcaption>▲ ${esc(heading)}</figcaption></figure>`;
    // 섹션 첫 문단 뒤에 넣어 글 흐름을 끊지 않게
    const at = sec.indexOf('</p>');
    parts[i] = at < 0 ? sec + fig : sec.slice(0, at + 4) + fig + sec.slice(at + 4);
    count++;
  }
  return { html: parts.join(''), toc };
}

/* ---------- FAQ 구조화 데이터 (AI 검색·구글이 인용하기 좋게) ---------- */
function faqJsonLd(body) {
  const sec = body.split(/<h2[^>]*>\s*자주 묻는 질문\s*<\/h2>/)[1];
  if (!sec) return null;
  const qa = [...sec.matchAll(/<h3>([\s\S]*?)<\/h3>\s*((?:<p>[\s\S]*?<\/p>\s*)+)/g)].slice(0, 6)
    .map(([, q, a]) => ({ '@type': 'Question', name: stripTags(q), acceptedAnswer: { '@type': 'Answer', text: stripTags(a) } }));
  return qa.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa } : null;
}

/* ---------- 공통 레이아웃 ---------- */
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#FAFAFA;--surface:#fff;--sunken:#F4F4F5;--text:#18181b;--text2:#3f3f46;--muted:#63636b;--border:#e4e4e7;--border2:#d4d4d8;--brand:#8b4fa5;--brand2:#c4387f;--on-brand:#fff;--lg1:#4a5bc4;--lg2:#7a3fc0;--lg3:#b02a74;--lg4:#c2417f}
@media (prefers-color-scheme:dark){:root{--bg:#141217;--surface:#1d1a22;--sunken:#242029;--text:#f4f4f5;--text2:#d4d4d8;--muted:#a1a1aa;--border:#2e2a35;--border2:#3f3a48;--brand:#c79fda;--brand2:#ff8fb8;--on-brand:#1d1024;--lg1:#7a8be0;--lg2:#a066e0;--lg3:#e06aa8;--lg4:#ff8fb8}}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--text);font-family:Pretendard,-apple-system,BlinkMacSystemFont,system-ui,sans-serif;line-height:1.75;font-size:16px;-webkit-text-size-adjust:100%}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline}
img{max-width:100%;height:auto;display:block}
.wrap{max-width:760px;margin:0 auto;padding:0 18px}
header.site{position:sticky;top:0;z-index:30;background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--border)}
header.site .wrap{display:flex;align-items:center;gap:10px;height:58px;max-width:1040px;padding:0 14px}
@media (max-width:420px){.logo{font-size:18px}nav.site a{padding:7px 7px;font-size:13px}nav.site a.cta{padding:8px 11px}}
.logo{font-family:'Black Han Sans',sans-serif;font-size:21px;letter-spacing:.01em;white-space:nowrap;flex:none;
  background:linear-gradient(100deg,var(--lg1),var(--lg2) 35%,var(--lg3) 65%,var(--lg4) 85%,var(--lg1));background-size:200% auto;
  -webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 4s linear infinite}
@keyframes shine{to{background-position:200% center}}
nav.site{display:flex;gap:4px;margin-left:auto;align-items:center;overflow-x:auto;scrollbar-width:none}
nav.site::-webkit-scrollbar{display:none}
nav.site a{color:var(--text2);font-size:14px;font-weight:600;padding:7px 10px;border-radius:9px;white-space:nowrap}
nav.site a:hover{background:var(--sunken);text-decoration:none}
nav.site a.cta{background:linear-gradient(100deg,#8b4fa5,#c4387f);color:#fff;padding:8px 14px}
main{padding:28px 0 56px}
footer.site{padding-bottom:84px}  /* 우측 하단 고정 버튼이 마지막 줄을 가리지 않게 */
h1{font-size:clamp(25px,5.2vw,34px);line-height:1.32;letter-spacing:-.02em;margin-bottom:14px;word-break:keep-all}
h2{font-size:clamp(19px,3.4vw,23px);line-height:1.4;margin:40px 0 12px;letter-spacing:-.01em;word-break:keep-all;scroll-margin-top:72px}
h3{font-size:17px;margin:26px 0 8px;color:var(--text);word-break:keep-all}
p{margin:0 0 16px;color:var(--text2);word-break:keep-all}
ul,ol{margin:0 0 18px;padding-left:22px}li{margin-bottom:7px;color:var(--text2);word-break:keep-all}
blockquote{margin:0 0 18px;padding:14px 18px;border-left:3px solid var(--brand);background:var(--sunken);border-radius:0 12px 12px 0;color:var(--text2)}
table{width:100%;border-collapse:collapse;margin:0 0 20px;font-size:14.5px;display:block;overflow-x:auto;white-space:nowrap}
th,td{border:1px solid var(--border);padding:9px 12px;text-align:left;vertical-align:top}
th{background:var(--sunken);font-weight:700;color:var(--text)}td{color:var(--text2)}
@media (min-width:600px){table{display:table;white-space:normal}}
.fig{margin:0 0 22px}
.fig img{border-radius:14px;border:1px solid var(--border);width:100%}
.fig figcaption{margin-top:8px;font-size:13px;color:var(--muted);text-align:center}
.meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13.5px;color:var(--muted);margin-bottom:18px}
.badge{display:inline-flex;align-items:center;gap:5px;padding:4px 11px;border-radius:14px;background:var(--sunken);border:1px solid var(--border);font-weight:600;color:var(--text2);font-size:13px}
.lede{font-size:17px;color:var(--text2);background:var(--sunken);border:1px solid var(--border);border-radius:14px;padding:16px 18px;margin-bottom:24px}
.toc{border:1px solid var(--border);border-radius:14px;padding:14px 18px;margin-bottom:28px;background:var(--surface)}
.toc b{display:block;font-size:13px;color:var(--muted);margin-bottom:7px;font-weight:700}
.toc ol{margin:0;padding-left:19px}.toc li{margin-bottom:4px;font-size:14.5px}
.cta{margin:30px 0;padding:22px;border-radius:18px;background:linear-gradient(135deg,hsl(280 45% 22%),hsl(330 48% 24%));color:#fff;text-align:center}
.cta b{display:block;font-size:18px;margin-bottom:6px}
.cta p{color:#ffffffcc;font-size:14.5px;margin-bottom:14px}
.cta a{display:inline-block;background:#fff;color:#4a1d57;font-weight:800;padding:12px 26px;border-radius:26px;font-size:15px}
.cta a:hover{text-decoration:none;opacity:.92}
.topcta{display:flex;flex-wrap:wrap;gap:12px 16px;align-items:center;justify-content:space-between;margin:4px 0 24px;padding:16px 18px;border-radius:16px;background:linear-gradient(135deg,hsl(280 45% 22%),hsl(330 48% 24%));color:#fff}
.topcta div{flex:1 1 260px;min-width:0}
.topcta b{display:block;font-size:16.5px;line-height:1.45}
.topcta p{margin:4px 0 0;font-size:14px;line-height:1.55;color:#ffffffd9}
.topcta a{flex:none;display:inline-block;min-height:44px;padding:11px 20px;border-radius:999px;background:#fff;color:#4a1d57;font-weight:800;font-size:15px;line-height:22px;text-align:center}
.topcta a:hover{text-decoration:none;opacity:.92}
@media (max-width:560px){.topcta a{flex:1 1 100%}}
.botlink{margin:28px 0 0;font-size:14.5px;color:var(--muted)}
.botlink a{font-weight:700}
.share{margin:30px 0;padding-top:22px;border-top:1px solid var(--border)}
.share b{display:block;font-size:14px;margin-bottom:10px;color:var(--text2)}
.share div{display:flex;flex-wrap:wrap;gap:8px}
.share button,.share a{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 14px;border-radius:19px;border:1px solid var(--border2);
  background:var(--surface);color:var(--text2);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
.share button:hover,.share a:hover{border-color:var(--brand);color:var(--text);text-decoration:none}
.share .kakao{background:#FEE500;border-color:#FEE500;color:#191600}
.cards{display:grid;gap:14px;grid-template-columns:1fr}
@media (min-width:620px){.cards{grid-template-columns:1fr 1fr}}
.card{display:block;border:1px solid var(--border);border-radius:16px;overflow:hidden;background:var(--surface);transition:transform .15s,box-shadow .15s}
.card:hover{transform:translateY(-3px);box-shadow:0 10px 26px #0000001f;text-decoration:none}
.card img{aspect-ratio:1200/675;object-fit:cover}
.card .b{padding:13px 15px 16px}
.card h3{margin:0 0 6px;font-size:16px;line-height:1.45}
.card p{margin:0;font-size:13.5px;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card .c{font-size:12px;color:var(--brand);font-weight:700;margin-bottom:5px;display:block}
.cats{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:26px}
.cats a{padding:8px 15px;border-radius:19px;border:1px solid var(--border2);font-size:14px;font-weight:600;color:var(--text2);background:var(--surface)}
.cats a.on,.cats a:hover{background:var(--brand);border-color:var(--brand);color:var(--on-brand);text-decoration:none}
.hero{text-align:center;padding:10px 0 30px}
.hero p{font-size:16px;max-width:560px;margin:0 auto}
.rel{margin-top:40px}.rel h2{margin-top:0}
.disc{font-size:13px;color:var(--muted);background:var(--sunken);border-radius:12px;padding:13px 16px;margin-top:26px}
footer.site{border-top:1px solid var(--border);padding:26px 0 40px;font-size:13.5px;color:var(--muted);text-align:center}
footer.site a{color:var(--muted);margin:0 7px}
.adslot{margin:28px 0;min-height:1px}
.fab{position:fixed;right:16px;bottom:16px;z-index:40;display:inline-flex;align-items:center;gap:8px;height:50px;padding:0 20px;border-radius:25px;
  background:linear-gradient(100deg,#8b4fa5,#c4387f);color:#fff;font-weight:800;font-size:15px;box-shadow:0 8px 24px #d03d8c59}
.fab:hover{text-decoration:none;transform:translateY(-2px)}
@media (max-width:420px){.fab{right:12px;bottom:12px;height:46px;padding:0 17px;font-size:14px}}
${GUARD_CSS}${MENU_CSS}${MENU_CSS_BLOG}${FAMILY_CSS}`;

function layout({ title, desc, url, body, jsonld = [], image, keywords = [] }) {
  // 따로 지정한 썸네일이 없으면 페이지 제목·설명으로 카드형 썸네일을 만듦
  image = image || ogImage({ title: title.replace(new RegExp('\\s*[-|]\\s*' + BRAND + '.*$'), ''), excerpt: desc, badge: url.includes('/blog/') ? '블로그' : BRAND });
  const ads = ADSENSE ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}" crossorigin="anonymous"></script>` : '';
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
${keywords.length ? `<meta name="keywords" content="${esc(keywords.join(', '))}">` : ''}
<link rel="canonical" href="${url}">
<meta property="og:type" content="${url.includes('/blog/') && !url.endsWith('/blog/') ? 'article' : 'website'}">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
${image ? `<meta property="og:image" content="${image}">${image.endsWith('.png') ? '\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : ''}` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${image ? `<meta name="twitter:image" content="${image}">` : ''}
<link rel="icon" href="/icons/icon-192.png">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<link rel="alternate" type="application/rss+xml" title="${BRAND} 블로그" href="/blog/rss.xml">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&text=${encodeURIComponent(BRAND)}&display=swap">
<style>${CSS}</style>
${jsonld.filter(Boolean).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n')}
${ads}
</head>
<body>
<header class="site"><div class="wrap">
  <a href="/" class="logo" aria-label="${BRAND} 메인으로">${BRAND}</a>
  <nav class="site">
    <a href="/blog/">블로그</a>
    <a href="/guide">이용안내</a>
    <a href="/about">소개</a>
    <a href="/" class="cta">무료 운세 보기</a>
  </nav><!--smn:btn-->${menuButton()}<!--/smn:btn-->
</div></header>${hookBar()}
<main><div class="wrap">${body}</div></main>
<footer class="site"><div class="wrap">
  ${familyBlock('blog-footer')}
  <p style="margin-bottom:8px">${BRAND} · 사주 · 타로 · 점성술 · 자미두수 · 궁합을 한 곳에서</p>
  <p style="margin:0"><a href="/">운세 보기</a>·<a href="/blog/">블로그</a>·<a href="/guide">이용안내</a>·<a href="/about">소개</a>·<a href="/terms">이용약관</a>·<a href="/privacy">개인정보처리방침</a></p>
  <p style="margin:10px 0 0;font-size:12.5px">애드블스 · 문의 kakaoID newtr · © 2026 ${BRAND}</p>
</div></footer>${familyScript()}
<a class="fab" href="/">🔮 무료로 운세 보기</a>
<!--smn:panel-->${menuPanel(/\/blog(\/|$)/.test(url) ? '/blog/' : /\/guide$/.test(url) ? '/guide' : '')}${menuScript()}<!--/smn:panel-->
</body></html>`;
}

const shareBlock = (url, title, sns) => `<div class="share"><b>이 글이 도움이 됐다면 공유해 주세요</b><div>
  <button type="button" data-share-kakao class="kakao">💬 카카오톡</button>
  <a href="https://twitter.com/intent/tweet?text=${encodeURIComponent((sns || title) + '\n')}&url=${encodeURIComponent(url)}" target="_blank" rel="noopener">𝕏 트위터</a>
  <a href="https://www.threads.net/intent/post?text=${encodeURIComponent((sns || title) + '\n' + url)}" target="_blank" rel="noopener">@ 스레드</a>
  <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">f 페이스북</a>
  <button type="button" data-share-copy>🔗 링크 복사</button>
</div></div>
<script>
(function(){
  var url=${JSON.stringify(url)}, title=${JSON.stringify(title)}, text=${JSON.stringify(sns || title)};
  function toast(m){var d=document.createElement('div');d.textContent=m;
    d.style.cssText='position:fixed;left:50%;bottom:78px;transform:translateX(-50%);background:#27272aee;color:#fff;padding:11px 18px;border-radius:22px;font-size:14px;z-index:50;max-width:88vw;text-align:center';
    document.body.appendChild(d);setTimeout(function(){d.remove()},2600);}
  var k=document.querySelector('[data-share-kakao]');
  if(k)k.onclick=function(){
    if(navigator.share)return navigator.share({title:title,text:text,url:url}).catch(function(){});
    navigator.clipboard.writeText(text+'\\n'+url).then(function(){toast('링크를 복사했어요. 카카오톡에 붙여넣어 보내세요')},function(){prompt('복사해서 공유하세요',url)});
  };
  var c=document.querySelector('[data-share-copy]');
  if(c)c.onclick=function(){navigator.clipboard.writeText(url).then(function(){toast('링크를 복사했어요')},function(){prompt('복사해서 공유하세요',url)})};
})();
</script>`;

const ctaBlock = (text = '내 사주로 직접 물어보면 어떤 답이 나올까요?', sub = '생년월일만 넣으면 ' + BRAND + '가 바로 풀이해 드려요. 가입 없이 무료로 시작할 수 있어요.', href = '/', label = '🔮 무료로 운세 보기') =>
  `<div class="cta"><b>${esc(text)}</b><p>${esc(sub)}</p><a href="${esc(href)}">${esc(label)}</a></div>`;
/* 글 상단 유입 배너(2026-11-23): 제목·요약 바로 아래, 본문 앞. 글 주제에 맞는 선생님 상세로 보낸다.
   제목의 낱말로 먼저 고르고(연애·재회·재물·직업·공부·자녀·신년·토정), 없으면 분류로(궁합 → 궁합, 사주 → 평생, 가족 → 마음, 개운 → 2027), 그래도 없으면 무료인 오늘의 운세. */
const T_RULES = [[/재회|이별|헤어진|헤어지|전 애인|다시 만날/, 'reunion'], [/연애|사랑|짝사랑|썸|결혼|소개팅|이상형|도화/, 'love'], [/재물|금전|부자|돈 |돈이|돈을|재테크|횡재|사업/, 'money'],
  [/직업|직장|이직|취업|승진|적성|퇴사/, 'career'], [/공부|수험|합격|시험|진로/, 'study'], [/자녀|육아|우리 아이|아이의/, 'dodam'], [/토정비결/, 'tojeong'], [/신년|새해|2027/, 'y2027']];
const CAT_T = { 궁합: 'gunghap', 사주: 'lifetime', 가족: 'mind', 개운: 'y2027' };
const T_TOPIC = { love: '연애', reunion: '재회와 속마음', gunghap: '두 사람의 궁합', money: '재물운', career: '직업과 이직', lifetime: '평생 사주', y2027: '2027년 신년운세', mind: '가족과 사람 사이의 마음', study: '공부와 진로', dodam: '아이의 기질' };
const teacherFor = (p) => {
  const id = p.category === '궁합' ? 'gunghap' : (T_RULES.find(([re]) => re.test(p.title)) || [])[1] || CAT_T[p.category] || 'today';
  const t = findTeacher(id) && !findTeacher(id).soon ? findTeacher(id) : findTeacher('today'), name = teacherName(t);
  const href = (t.id === 'tojeong' ? '/tojeong' : '/t/' + t.id) + '?utm_source=blog&utm_campaign=' + encodeURIComponent(p.slug);
  const sub = t.id === 'today' ? josa(name, '이', '가') + ' 오늘 하루의 흐름을 내 사주로 짚어 드려요. 무료예요.'
    : t.id === 'tojeong' ? josa(name, '이', '가') + ' 2027년 내 괘를 뽑아 드려요. 괘 이름과 총운 앞부분은 무료예요.'
    : josa(name, '이', '가') + ' ' + josa(T_TOPIC[t.id] || t.cat, '을', '를') + ' 내 사주로 풀어 드려요. 사주팔자와 첫 풀이는 무료예요.';
  return { t, name, href, sub };
};
const topCta = (p) => {
  const x = teacherFor(p);
  // ctAtitle 을 직접 적은 글은 그 문구로 상단 상자를 그린다(나머지 글은 그대로 자동 문구)
  if (p.ctatitle) return `<aside class="topcta"><div><b>${esc(p.ctatitle)}</b><p>${esc(p.ctatext)}</p></div><a href="${esc(x.href + '&utm_medium=top')}">${esc(p.ctalabel || '무료로 내 사주 보기')}</a></aside>${p.ctalink ? `\n  <p class="botlink"><a href="${esc(p.ctalink)}">${esc(p.ctalinklabel || '무료로 보기 →')}</a></p>` : ''}`;
  return `<aside class="topcta"><div><b>내 사주로 직접 물어보면 어떤 답이 나올까요?</b><p>${esc(x.sub)}</p></div><a href="${esc(x.href + '&utm_medium=top')}">무료로 내 사주 보기</a></aside>`;
};
const bottomLink = (p) => { const x = teacherFor(p); return `<p class="botlink">이 글의 주제를 내 사주로 보고 싶다면 <a href="${esc(x.href + '&utm_medium=bottom')}">${esc(x.name)}에게 무료로 물어보기 →</a></p>`; };
/* 핀다 운세 패밀리 연결(2026-12-07): 글 주제에 맞는 다른 사이트 하나. 연애·속마음·타로 → 타로핀다, 신년·개운 → 팔자핀다 2027, 사주 입문·만세력 → 인생핀다 */
const famBlog = (p) => {
  const t = p.title + ' ' + p.category;
  if (p.category === '타로' || /연애|재회|짝사랑|썸|속마음|이별|헤어/.test(t)) return `<p class="xlink">🃏 지금 그 사람 생각이 계속 난다면, 그 마음을 떠올리며 카드 한 장을 골라 보세요. ${famLink('taro', 'https://taro.pinda.kr/', '타로핀다에서 무료로 카드 뽑기 →', 'blog')}</p>`;
  if (/신년|새해|2027|개운/.test(t)) return `<p class="xlink">📅 내 사주로 보는 2027년 월별 흐름은 ${famLink('palja', 'https://palja.pinda.kr/2027/', '팔자핀다 2027 신년운세에서 무료로 볼 수 있어요 →', 'blog')}</p>`;
  if (p.category === '사주 입문' || /만세력|대운|여덟 글자|팔자/.test(t)) return `<p class="xlink">📜 내 사주 여덟 글자와 대운표를 직접 보고 싶다면 ${famLink('insang', 'https://insang.pinda.kr/', '인생핀다 무료 만세력 열기 →', 'blog')}</p>`;
  if (p.category === '궁합') return `<p class="xlink">💑 MBTI까지 함께 보는 궁합 점수가 궁금하면 ${famLink('palja', 'https://palja.pinda.kr/gunghap/', '팔자핀다 무료 궁합 보기 →', 'blog')}</p>`;
  return '';
};
// 글에 ask가 있으면 앱으로 그 질문을 들고 감 (/?ask=...&rel=...). 결과는 대화 공유 링크로 상대에게 보낼 수 있음
const postCta = (p) => p.ask
  ? ctaBlock(p.rel ? '우리 둘, 실제로는 어떤 사이일까요?' : '내 사주로 직접 확인해 보세요',
      p.rel ? '두 사람 생년월일만 넣으면 ' + BRAND + '가 바로 풀이해요. 결과는 링크로 상대에게 보낼 수 있어요.' : '생년월일만 넣으면 ' + BRAND + '가 바로 풀이해요. 가입 없이 무료로 시작할 수 있어요.',
      '/?' + new URLSearchParams({ ask: p.ask, ...(p.rel ? { rel: p.rel } : {}) }), p.cta || '🔮 지금 바로 보기')
  : ctaBlock();

/* ---------- 페이지 생성 ---------- */
async function build() {
  const posts = await readPosts();
  await fs.mkdir(OUT, { recursive: true });
  await fs.rm(ART, { recursive: true, force: true });
  await fs.mkdir(ART, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);

  // 목록 카드용 썸네일 (글마다 고유한 추상 일러스트)
  for (const p of posts) p.thumb = await artFile(`${p.slug}-cover`, p.slug + '#cover' + p.title, cat(p.category).hue, 1200, 675);

  const cardOf = (p) => `<a class="card" href="/blog/${p.slug}">
    <img src="${p.thumb}" alt="${esc(p.title)}" width="1200" height="675" loading="lazy" decoding="async">
    <div class="b"><span class="c">${cat(p.category).emoji} ${esc(p.category)}</span>
    <h3>${esc(p.title)}</h3><p>${esc(p.description)}</p></div></a>`;

  // 개별 글
  for (const p of posts) {
    const url = `${SITE}/blog/${p.slug}`;
    const { html, toc } = await renderBody(p);
    const rel = posts.filter((x) => x.slug !== p.slug)
      .sort((a, b) => (b.category === p.category) - (a.category === p.category) || b.date.localeCompare(a.date)).slice(0, 4);
    const article = {
      '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.description,
      datePublished: p.date, dateModified: p.date, inLanguage: 'ko-KR',
      author: { '@type': 'Organization', name: BRAND, url: SITE },
      publisher: { '@type': 'Organization', name: '애드블스', url: SITE },
      mainEntityOfPage: url, articleSection: p.category, keywords: p.keywords.join(', '),
    };
    const crumbs = {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: SITE },
        { '@type': 'ListItem', position: 2, name: '블로그', item: `${SITE}/blog/` },
        { '@type': 'ListItem', position: 3, name: p.category, item: `${SITE}/blog/category/${cat(p.category).slug}` },
        { '@type': 'ListItem', position: 4, name: p.title, item: url },
      ],
    };
    const body = `
<article>
  <div class="meta"><a class="badge" href="/blog/category/${cat(p.category).slug}">${cat(p.category).emoji} ${esc(p.category)}</a>
    <time datetime="${p.date}">${p.date.replace(/-/g, '.')}</time></div>
  <h1>${esc(p.title)}</h1>
  <p class="lede">${esc(p.description)}</p>
  ${topCta(p)}
  ${toc.length > 2 ? `<nav class="toc"><b>이 글의 순서</b><ol>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ol></nav>` : ''}
  <div class="adslot"></div>
  ${html}
  ${bottomLink(p)}
  ${famBlog(p)}
  <div class="disc">이 글은 전통 이론과 일반적인 해석을 정리한 참고 자료입니다. 중요한 결정은 여러 정보를 함께 고려해 내리시기 바랍니다.</div>
  ${shareBlock(url, p.title, p.sns)}
</article>
<section class="rel"><h2>함께 읽으면 좋은 글</h2><div class="cards">${rel.map(cardOf).join('')}</div></section>`;
    await fs.writeFile(path.join(OUT, `${p.slug}.html`),
      layout({ title: `${p.title} - ${BRAND}`, desc: p.description, url, body, keywords: p.keywords, image: ogImage({ title: p.title, excerpt: p.description, badge: `${p.category}` }), jsonld: [article, crumbs, faqJsonLd(p.body)] }));
  }

  // 목록
  const usedCats = [...new Set(posts.map((p) => p.category))];
  const catNav = (active) => `<div class="cats"><a href="/blog/" class="${active ? '' : 'on'}">전체 ${posts.length}</a>${
    usedCats.map((c) => `<a href="/blog/category/${cat(c).slug}" class="${active === c ? 'on' : ''}">${cat(c).emoji} ${esc(c)} ${posts.filter((p) => p.category === c).length}</a>`).join('')}</div>`;

  const listJsonLd = {
    '@context': 'https://schema.org', '@type': 'Blog', name: `${BRAND} 블로그`, url: `${SITE}/blog/`,
    description: '사주·타로·점성술·꿈해몽·궁합을 이론과 사례로 깊이 있게 풀어내는 블로그',
    blogPost: posts.slice(0, 20).map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/blog/${p.slug}`, datePublished: p.date })),
  };
  await fs.writeFile(path.join(OUT, 'index.html'), layout({
    title: `블로그 - 사주·타로·꿈해몽·궁합 | ${BRAND}`,
    desc: '사주·타로·점성술·꿈해몽·궁합을 이론과 유래, 실제 사례로 깊이 있게 풀어냅니다. 어디서도 보기 힘든 운세 고급 해설을 무료로 읽어보세요. 주제별 글 모음에서 궁금한 글을 바로 찾을 수 있어요.',
    url: `${SITE}/blog/`, jsonld: [listJsonLd],
    body: `<div class="hero"><h1>운세를 제대로 읽는 법</h1>
      <p>사주·타로·점성술·꿈해몽·궁합을 이론과 유래, 실제 상담 사례로 깊이 있게 풀어냅니다.</p></div>
      ${catNav(null)}<div class="cards">${posts.map(cardOf).join('')}</div>
      ${ctaBlock('글을 읽었다면, 이제 내 운세를 볼 차례예요', '생년월일만 넣으면 ' + BRAND + '가 사주·타로·점성술을 종합해 바로 풀이해 드립니다.')}`,
  }));

  // 카테고리
  await fs.mkdir(path.join(OUT, 'category'), { recursive: true });
  for (const c of usedCats) {
    const list = posts.filter((p) => p.category === c);
    await fs.writeFile(path.join(OUT, 'category', `${cat(c).slug}.html`), layout({
      title: `${c} 글 모음 ${list.length}편: 읽기 쉬운 ${c} 해설 | ${BRAND} 블로그`,
      // 검색 설명 80~150자: 카테고리 소개 + 편수 + 최근 글 제목(카테고리마다 다른 글이 되게)
      desc: ((s) => (s.length > 150 ? s.slice(0, 149).replace(/\s+\S*$/, '') + '…' : s))(`${cat(c).desc || c + ' 관련 글 모음'} ${BRAND} 블로그의 ${c} 카테고리 글 ${list.length}편을 모았습니다. 최근 글: ${list.slice(0, 2).map((p) => p.title).join(' · ')}`),
      url: `${SITE}/blog/category/${cat(c).slug}`,
      body: `<div class="hero"><h1>${cat(c).emoji} ${esc(c)}</h1><p>${esc(cat(c).desc)}</p></div>
        ${catNav(c)}<div class="cards">${list.map(cardOf).join('')}</div>${ctaBlock()}`,
    }));
  }

  // 사이트맵 · RSS · robots
  // <lastmod> 는 실제로 바뀐 날: 고정 페이지는 tools/build-seo.mjs 가 본문 지문으로 추적한 날짜(src/pages/seo-feed.gen.js), 블로그 목록·카테고리는 가장 최근 글의 날짜
  let seoDay = {}; try { seoDay = (await import('../src/pages/seo-feed.gen.js')).default.lastmod || {}; } catch {}
  const newest = (list) => list.map((p) => p.date).sort().pop();
  const urls = [
    { loc: `${SITE}/`, pri: '1.0', freq: 'daily', last: seoDay['/'] },
    { loc: `${SITE}/blog/`, pri: '0.9', freq: 'daily', last: newest(posts) },
    { loc: `${SITE}/guide`, pri: '0.6', freq: 'monthly', last: seoDay['/guide'] },
    { loc: `${SITE}/about`, pri: '0.6', freq: 'monthly', last: seoDay['/about'] },
    { loc: `${SITE}/terms`, pri: '0.3', freq: 'yearly', last: seoDay['/terms'] },
    { loc: `${SITE}/privacy`, pri: '0.3', freq: 'yearly', last: seoDay['/privacy'] },
    ...usedCats.map((c) => ({ loc: `${SITE}/blog/category/${cat(c).slug}`, pri: '0.7', freq: 'weekly', last: newest(posts.filter((p) => p.category === c)) })),
    ...posts.map((p) => ({ loc: `${SITE}/blog/${p.slug}`, pri: '0.8', freq: 'monthly', last: p.date })),
  ];
  await fs.writeFile(path.join(ROOT, 'public', 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      urls.map((u) => `<url><loc>${u.loc}</loc><lastmod>${u.last || today}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.pri}</priority></url>`).join('\n')}\n</urlset>\n`);
  await fs.writeFile(path.join(ROOT, 'public', 'robots.txt'),
    `User-agent: *\nAllow: /\n\n# 네이버 검색 로봇(Yeti) 명시 허용\nUser-agent: Yeti\nAllow: /\n\n# AI 검색 크롤러 허용\nUser-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ChatGPT-User\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  const rssDate = (d) => new Date(d + 'T09:00:00+09:00').toUTCString();
  await fs.writeFile(path.join(OUT, 'rss.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>
<title>${BRAND} 블로그</title><link>${SITE}/blog/</link>
<description>사주·타로·점성술·꿈해몽·궁합 고급 해설</description><language>ko</language>
${posts.slice(0, 30).map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}/blog/${p.slug}</link>
<guid>${SITE}/blog/${p.slug}</guid><pubDate>${rssDate(p.date)}</pubDate>
<category>${esc(p.category)}</category><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>\n`);

  // 고정 페이지 (이용안내·소개·약관)
  // 이용안내(guide.html)·소개(about.html)는 public 에 있는 파일이 기준이다(서비스 개편 때 손으로 고친 판. 아래 글은 옛 판이라 그대로 쓰면 내용이 되돌아간다).
  // 그래서 기본 실행에서는 두 파일을 덮어쓰지 않는다. 아래 글을 지금 내용으로 맞춘 뒤에만 --fixed-pages 를 붙여 실행한다
  const KEEP_HAND_EDITED = !process.argv.includes('--fixed-pages');
  const pub = async (name, html) => { const f = path.join(ROOT, 'public', name); if (KEEP_HAND_EDITED && /^(guide|about)\.html$/.test(name) && await fs.access(f).then(() => true, () => false)) return; await fs.writeFile(f, html); };
  const topPosts = (n) => `<div class="cards">${posts.slice(0, n).map(cardOf).join('')}</div>`;

  await pub('guide.html', layout({
    title: `이용안내 - 무료 운세 보는 법 | ${BRAND}`,
    desc: BRAND + ' 이용안내. 무료 질문 횟수, 프로필 등록, 궁합 보는 법, 질문권 구매와 환불까지 처음 쓰는 분을 위해 정리했습니다.',
    url: `${SITE}/guide`,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'HowTo', name: BRAND + '로 무료 운세 보는 법', inLanguage: 'ko-KR',
      step: [
        { '@type': 'HowToStep', name: '질문 입력', text: '화면 아래 입력창에 궁금한 것을 자유롭게 적고 보내면 바로 풀이가 나옵니다. 가입하지 않아도 3회까지 무료입니다.' },
        { '@type': 'HowToStep', name: '프로필 등록', text: '로그인한 뒤 생년월일과 양력·음력, 태어난 시간, 성별을 한 번 저장해 두면 매번 다시 적지 않아도 됩니다.' },
        { '@type': 'HowToStep', name: '도구와 말투 선택', text: '사주·타로·점성술·자미두수 중 원하는 해석 도구를 고르고, 답변 말투도 네 가지 중에서 바꿀 수 있습니다.' },
        { '@type': 'HowToStep', name: '궁합 보기', text: '궁합은 상대의 생년월일만 있으면 볼 수 있습니다. 태어난 시간을 몰라도 괜찮습니다.' },
      ],
    }],
    body: `<h1>이용안내</h1>
<p class="lede">${BRAND}는 사주·타로·점성술·자미두수·궁합을 한 번에 물어볼 수 있는 AI 운세 상담 서비스입니다. 가입하지 않아도 바로 쓸 수 있고, 처음 3회는 무료입니다.</p>

<h2>1. 질문부터 해보세요</h2>
<p>복잡한 설정 없이 화면 아래 입력창에 궁금한 것을 그대로 적으면 됩니다. "올해 연애운 어때?", "이직해도 될까?"처럼 평소 말투로 물어보셔도 좋습니다. 무엇을 물어야 할지 모르겠다면 화면에 떠 있는 추천 질문 말풍선을 눌러보세요.</p>
<ul><li><b>비회원</b>: 3회까지 무료</li><li><b>로그인 회원</b>: 7회까지 무료</li><li>쿠폰이 있다면 추가로 더 쓸 수 있습니다</li></ul>

<h2>2. 프로필을 한 번만 등록해 두세요</h2>
<p>사주 풀이는 생년월일과 태어난 시간이 정확할수록 깊어집니다. 로그인한 뒤 프로필에 한 번만 저장해 두면 질문할 때마다 다시 적을 필요가 없습니다.</p>
<table><thead><tr><th>항목</th><th>설명</th></tr></thead><tbody>
<tr><td>생년월일</td><td>필수. 달력에서 고르면 됩니다.</td></tr>
<tr><td>양력 / 음력</td><td>양력, 음력, 음력(윤달) 중에서 선택합니다. 모르면 양력으로 두세요.</td></tr>
<tr><td>태어난 시간</td><td>선택. 알면 자미두수 명반과 시주까지 볼 수 있어 해석이 정밀해집니다.</td></tr>
<tr><td>성별</td><td>선택. 대운의 흐름을 보는 방향이 달라집니다.</td></tr>
</tbody></table>

<h2>3. 해석 도구와 말투를 고를 수 있어요</h2>
<p>입력창 아래 <b>도구</b> 버튼에서 사주·점성술·자미두수·타로·주역·베딕 중 원하는 것을 켜고 끌 수 있습니다. 여러 개를 함께 켜면 여러 관점을 종합해 답합니다. <b>말투</b> 버튼으로 차분한 말투, 친근한 말투, 직설적인 말투, 따뜻한 말투 중에서 고를 수도 있습니다.</p>

<h2>4. 궁합은 상대 생년월일만 있으면 됩니다</h2>
<p>"💞 우리 궁합" 말풍선을 누르거나 질문에 '궁합'이라고 쓰면 상대 정보를 입력하는 창이 열립니다. 이름(별명도 괜찮습니다), 관계, 생년월일만 넣으면 되고 <b>태어난 시간은 몰라도 괜찮습니다</b>. 한 번 입력하면 그 대화 안에서는 계속 같은 상대 기준으로 이어서 물어볼 수 있습니다.</p>

<h2>5. 결과를 친구에게 보낼 수 있어요</h2>
<p>대화 중 상단의 공유 버튼을 누르면 링크가 만들어집니다. 링크를 받은 사람은 <b>로그인하지 않아도</b> 그 대화만 볼 수 있습니다. 다른 대화나 개인 정보는 보이지 않습니다.</p>

<h2>6. 질문권 구매와 환불</h2>
<p>무료 횟수를 다 쓰면 질문권을 구매해 이어서 쓸 수 있습니다. 구매한 질문은 <b>구매일로부터 3개월</b> 동안 유효하며, 무료 횟수를 먼저 쓰고 그다음 구매분이 차감됩니다.</p>
<table><thead><tr><th>상품</th><th>가격</th><th>회당</th><th>유효기간</th></tr></thead><tbody>
<tr><td>질문 30회</td><td>3,900원</td><td>130원</td><td>3개월</td></tr>
<tr><td>질문 100회</td><td>9,900원</td><td>99원</td><td>3개월</td></tr>
<tr><td>질문 300회</td><td>24,900원</td><td>83원</td><td>3개월</td></tr>
</tbody></table>
<p>결제는 페이앱(PayApp)을 통해 이루어집니다. 사용하지 않은 질문권은 구매일로부터 7일 이내에 전액 환불받을 수 있고, 일부 사용한 경우 남은 횟수만큼 환불됩니다. 환불은 카카오톡 ID <b>newtr</b>로 문의해 주세요.</p>

<h2>7. 쿠폰 등록</h2>
<p>쿠폰번호를 받으셨다면 화면 오른쪽 위 <b>🎟️ 무료쿠폰 등록</b>에서 입력하세요. 쿠폰에 정해진 횟수만큼 질문이 바로 추가됩니다. 쿠폰 등록은 로그인 후에 가능합니다.</p>

<h2>자주 묻는 질문</h2>
<h3>가입하지 않아도 쓸 수 있나요?</h3>
<p>네. 가입 없이 3회까지 물어볼 수 있습니다. 로그인하면 7회로 늘어나고 대화 기록과 프로필이 저장됩니다.</p>
<h3>태어난 시간을 모르는데 괜찮나요?</h3>
<p>괜찮습니다. 생년월일만으로도 연주·월주·일주를 볼 수 있어 대부분의 해석이 가능합니다. 다만 시주와 자미두수 명반은 태어난 시간이 있어야 정확해집니다.</p>
<h3>어떤 AI가 답하나요?</h3>
<p>Anthropic의 Claude 모델을 사용합니다. 입력하신 질문과 프로필 정보는 답변 생성을 위해서만 전달되며, 자세한 내용은 <a href="/privacy">개인정보처리방침</a>에서 확인할 수 있습니다.</p>
<h3>해석이 정확한가요?</h3>
<p>${BRAND}의 풀이는 전통 명리·점성 이론에 기반한 해석이며 미래를 확정하는 예언이 아닙니다. 생각을 정리하고 다른 관점을 얻는 참고 자료로 활용해 주세요.</p>

${ctaBlock('이제 직접 물어볼 차례예요', '가입 없이 3회, 로그인하면 7회까지 무료입니다.')}`,
  }));

  await pub('about.html', layout({
    title: `소개 - ${BRAND}는 어떤 서비스인가요 | ${BRAND}`,
    desc: BRAND + '는 사주·타로·점성술·자미두수·궁합을 한 번에 물어볼 수 있는 AI 운세 상담 서비스입니다. 만든 이유와 운영 원칙, 한계를 솔직하게 밝힙니다.',
    url: `${SITE}/about`,
    jsonld: [{
      '@context': 'https://schema.org', '@type': 'AboutPage', inLanguage: 'ko-KR',
      mainEntity: { '@type': 'Organization', name: BRAND, url: SITE, description: 'AI 운세 상담 서비스', founder: { '@type': 'Organization', name: '애드블스' } },
    }],
    body: `<h1>${BRAND} 소개</h1>
<p class="lede">${BRAND}는 사주·타로·점성술·자미두수·궁합을 한 번에 물어볼 수 있는 AI 운세 상담 서비스입니다. 운명의 첫번째 검색창을 목표로 합니다.</p>

<h2>왜 만들었나요</h2>
<p>운세를 보고 싶을 때 선택지는 대개 둘 중 하나였습니다. 수만 원을 내고 상담소를 예약하거나, 생년월일을 넣으면 누구에게나 같은 말을 돌려주는 자동 사이트를 보는 것이었습니다. 앞은 부담스럽고 뒤는 공허합니다.</p>
<p>${BRAND}는 그 사이를 메우려고 만들었습니다. 내 생년월일과 지금의 고민을 함께 읽고, 되묻고, 이어서 대화할 수 있는 상담. 그러면서도 부담 없이 시작할 수 있는 상담을 목표로 합니다.</p>

<h2>어떻게 답하나요</h2>
<p>${BRAND}는 Anthropic의 Claude 모델을 사용합니다. 사주명리, 서양 점성술, 자미두수, 타로, 주역 등 전통 이론의 체계를 바탕으로 질문자의 정보와 질문 맥락을 함께 고려해 답합니다. 같은 생년월일이라도 무엇을 묻는지에 따라 다른 답이 나오는 이유입니다.</p>
<p>원하는 해석 도구를 직접 고를 수 있고, 여러 개를 함께 켜면 여러 관점을 종합합니다. 답변 말투도 차분한 쪽과 친근한 쪽 중에서 선택할 수 있습니다.</p>

<h2>블로그를 함께 운영합니다</h2>
<p>운세는 결과만 받아보는 것보다 원리를 알고 볼 때 훨씬 쓸모가 있습니다. <a href="/blog/">${BRAND} 블로그</a>에서는 십신과 대운을 읽는 법, 타로 카드의 상징, 꿈해몽의 전통과 심리학적 해석, 궁합의 오해까지 이론과 유래, 실제 사례를 곁들여 정리하고 있습니다. 모두 무료로 읽으실 수 있습니다.</p>
${topPosts(4)}

<h2>지키려는 원칙</h2>
<ul>
<li><b>겁주지 않습니다.</b> 불안을 자극해 결제를 유도하지 않습니다. 흉한 해석도 대처 방법과 함께 전합니다.</li>
<li><b>단정하지 않습니다.</b> 사주는 가능성과 경향을 읽는 도구이지 미래를 확정하는 예언이 아닙니다.</li>
<li><b>무료로 충분히 써볼 수 있게 합니다.</b> 가입 없이 3회, 로그인하면 7회까지 무료입니다.</li>
<li><b>개인정보를 최소한으로 다룹니다.</b> 대화 내용은 기본적으로 사용자 기기에 저장되며, 공유 버튼을 누른 대화만 서버에 저장됩니다.</li>
</ul>

<h2>분명히 해두고 싶은 것</h2>
<p>${BRAND}의 해석은 <b>참고용</b>입니다. 의료·법률·투자·진로에 관한 전문적 판단을 대신할 수 없습니다. 건강 문제는 의사와, 법적 문제는 변호사와 상의하세요. ${BRAND}는 생각을 정리하고 다른 각도에서 자신을 바라보는 데 도움을 주는 도구입니다.</p>

<h2>운영 정보</h2>
<table><tbody>
<tr><th>서비스명</th><td>${BRAND} (saju.pinda.kr)</td></tr>
<tr><th>운영</th><td>애드블스</td></tr>
<tr><th>문의</th><td>카카오톡 ID newtr</td></tr>
<tr><th>이메일</th><td>playskang@gmail.com</td></tr>
</tbody></table>

${ctaBlock()}`,
  }));

  await pub('terms.html', layout({
    title: `이용약관: 결제·환불·서비스 이용 조건 | ${BRAND}`,
    desc: BRAND + ' 서비스 이용약관입니다. 서비스 이용 조건, 사주 풀이·질문권의 결제와 환불, 이용자와 회사의 권리·의무를 안내합니다. 유료 풀이의 청약철회 기준도 여기에서 확인할 수 있어요.',
    url: `${SITE}/terms`,
    body: `<h1>이용약관</h1>
<p class="lede">시행일: 2026년 10월 24일</p>

<h2>제1조 (목적)</h2>
<p>이 약관은 애드블스(이하 "회사")가 제공하는 ${BRAND} 서비스(https://saju.pinda.kr, 이하 "서비스")의 이용 조건과 절차, 회사와 이용자의 권리·의무 및 책임 사항을 정하는 것을 목적으로 합니다.</p>

<h2>제2조 (정의)</h2>
<ul>
<li><b>서비스</b>: 회사가 제공하는 AI 기반 운세·사주 상담 서비스 및 관련 콘텐츠를 말합니다.</li>
<li><b>이용자</b>: 이 약관에 따라 서비스를 이용하는 회원 및 비회원을 말합니다.</li>
<li><b>회원</b>: 카카오·구글 계정 또는 아이디·비밀번호로 가입해 서비스를 이용하는 자를 말합니다.</li>
<li><b>질문권</b>: 무료 질문 횟수를 모두 사용한 회원이 구매해 추가로 질문할 수 있는 유료 이용권을 말합니다.</li>
<li><b>사주 풀이</b>: 이용자가 입력한 생년월일 등으로 계산한 사주를 바탕으로, 회사가 미리 작성한 글을 조합해 제공하는 유료 디지털 콘텐츠를 말합니다. 사주 풀이를 안내하는 "AI 사주 선생님"은 AI로 만든 선생님이며 실제 인물이 아닙니다.</li>
</ul>

<h2>제3조 (약관의 효력과 변경)</h2>
<p>이 약관은 서비스 화면에 게시함으로써 효력이 발생합니다. 회사는 필요한 경우 관련 법령을 위반하지 않는 범위에서 약관을 변경할 수 있으며, 변경 시 적용일과 변경 사유를 명시해 적용일 7일 전부터 서비스 화면에 공지합니다. 이용자에게 불리한 변경은 30일 전에 공지합니다.</p>

<h2>제4조 (서비스의 제공)</h2>
<p>회사는 다음 서비스를 제공합니다.</p>
<ul>
<li>AI 기반 사주·타로·점성술·자미두수·궁합 상담</li>
<li>AI 사주 선생님별 사주 풀이(유료 디지털 콘텐츠)와 무료 미리보기, 타고난 기질 카드·일주 도감·궁합 초대</li>
<li>상담 결과 공유 기능</li>
<li>운세 관련 정보 콘텐츠(블로그)</li>
<li>그 밖에 회사가 추가로 개발하거나 제휴를 통해 제공하는 서비스</li>
</ul>
<p>서비스는 연중무휴 24시간 제공함을 원칙으로 하되, 시스템 점검·교체, 설비 장애, 통신 두절, 천재지변 등 불가피한 사유가 있는 경우 일시 중단될 수 있습니다.</p>

<h2>제5조 (무료 이용과 질문권)</h2>
<p>비회원은 3회, 회원은 7회까지 무료로 질문할 수 있습니다. 무료 횟수는 회사의 정책에 따라 변경될 수 있으며, 변경 시 사전에 공지합니다.</p>
<p>무료 횟수를 모두 사용한 회원은 질문권을 구매해 이어서 이용할 수 있습니다. 구매한 질문권은 <b>구매일로부터 3개월</b> 동안 유효하며, 유효기간이 지난 잔여 횟수는 소멸합니다. 질문 차감은 무료 횟수와 쿠폰 횟수를 먼저 사용한 뒤 구매한 질문권에서 이루어지며, 구매분 중에서는 유효기간이 먼저 끝나는 것부터 차감됩니다.</p>
<p>질문권의 신규 판매는 중단했습니다. 이미 구매한 질문권은 유효기간까지 그대로 사용할 수 있습니다.</p>
<h2>제6조 (결제와 환불)</h2>
<p>사주 풀이와 질문권의 결제는 페이앱(PayApp)을 통한 신용카드, 계좌이체, 휴대폰 결제 등으로 이루어집니다.</p>
<p><b>사주 풀이(디지털 콘텐츠)</b>의 청약철회와 환불은 다음과 같이 처리합니다.</p>
<ul>
<li>회사는 결제 전에 이용자의 사주로 만든 무료 미리보기(사주팔자, 오행, 첫 번째 풀이 전체, 나머지 풀이의 제목)를 제공하고, 열람을 시작하면 청약철회가 제한된다는 사실을 결제 화면에 표시해 동의를 받습니다.</li>
<li>결제 후 '사주 풀이 열람하기'를 눌러 내용을 열기 전: 전액 환불</li>
<li>열람을 시작한 뒤: 「전자상거래 등에서의 소비자보호에 관한 법률」 제17조 제2항에 따라 청약철회가 제한됩니다. 다만 같은 법 제17조 제3항에 해당하는 경우는 예외입니다.</li>
<li>사주 풀이 구매는 로그인한 회원만 할 수 있습니다. 구매한 풀이는 구매일로부터 365일 동안 '내 풀이'(로그인) 또는 재열람 링크로 다시 볼 수 있습니다.</li>
<li>사주 풀이 구매자는 열람한 풀이 화면에서 결제 금액에 따라 주문 1건당 2~10회(상품 화면과 결제 화면에 표시)까지 AI 사주 선생님에게 추가로 질문할 수 있습니다. 답변은 AI가 사주 계산값과 풀이를 바탕으로 작성하는 참고용 내용이며, 재열람 기간 동안 풀이와 함께 다시 볼 수 있습니다.</li>
</ul>
<p><b>질문권</b>의 환불은 「전자상거래 등에서의 소비자보호에 관한 법률」에 따라 다음과 같이 처리합니다.</p>
<ul>
<li>질문권을 한 번도 사용하지 않은 경우: 구매일로부터 7일 이내 전액 환불</li>
<li>일부 사용한 경우: 사용한 횟수를 정가 기준으로 차감한 뒤 잔액 환불</li>
<li>회사의 귀책 사유로 서비스를 이용하지 못한 경우: 해당 기간에 상응하는 금액 환불</li>
</ul>
<p>환불 요청은 카카오톡 ID newtr 또는 playskang@gmail.com으로 접수하며, 접수일로부터 3영업일 이내에 처리합니다.</p>

<h2>제7조 (이용자의 의무)</h2>
<p>이용자는 다음 행위를 해서는 안 됩니다.</p>
<ul>
<li>타인의 정보를 도용하거나 허위 정보를 등록하는 행위</li>
<li>서비스를 자동화된 수단으로 과도하게 호출하거나 시스템에 부하를 주는 행위</li>
<li>서비스의 콘텐츠를 무단으로 복제·배포하거나 상업적으로 이용하는 행위</li>
<li>타인의 명예를 훼손하거나 불법적인 목적으로 서비스를 이용하는 행위</li>
<li>회사의 사전 동의 없이 서비스를 영리 목적으로 재판매하는 행위</li>
</ul>

<h2>제8조 (서비스 내용의 성격과 책임의 한계)</h2>
<p>서비스가 제공하는 모든 해석과 조언은 <b>전통 이론에 기반한 참고 정보</b>이며, 미래를 확정적으로 예측하거나 보증하지 않습니다. 서비스는 의료·법률·세무·투자 등 전문 자격을 요하는 조언을 제공하지 않으며, 이를 대체할 수 없습니다.</p>
<p>이용자가 서비스의 해석을 근거로 내린 결정과 그 결과에 대한 책임은 이용자 본인에게 있습니다. 회사는 천재지변, 불가항력, 이용자의 귀책 사유로 발생한 손해에 대해 책임을 지지 않습니다.</p>

<h2>제9조 (저작권)</h2>
<p>서비스에 게시된 블로그 글, 이미지, 디자인 등 회사가 제작한 콘텐츠의 저작권은 회사에 있습니다. 이용자는 개인적·비상업적 목적으로 열람하고 출처를 밝혀 공유할 수 있으나, 회사의 사전 동의 없이 복제·전송·배포·2차 저작물 작성을 할 수 없습니다.</p>
<p>AI가 생성한 상담 답변은 이용자가 자유롭게 활용할 수 있습니다.</p>

<h2>제10조 (회원 탈퇴와 이용 제한)</h2>
<p>회원은 언제든지 탈퇴를 요청할 수 있으며, 회사는 지체 없이 처리합니다. 회사는 이용자가 제7조의 의무를 위반한 경우 사전 통지 후 서비스 이용을 제한하거나 계약을 해지할 수 있습니다. 다만 긴급한 경우 사후에 통지할 수 있습니다.</p>

<h2>제11조 (개인정보 보호)</h2>
<p>회사는 이용자의 개인정보를 관련 법령에 따라 보호하며, 자세한 내용은 <a href="/privacy">개인정보처리방침</a>에서 정합니다.</p>

<h2>제12조 (분쟁 해결)</h2>
<p>서비스 이용과 관련해 분쟁이 발생한 경우 회사와 이용자는 성실히 협의해 해결합니다. 협의가 이루어지지 않을 경우 관할 법원은 민사소송법에 따릅니다. 이 약관은 대한민국 법령에 따라 해석됩니다.</p>

<h2>제13조 (사업자 정보)</h2>
<p>상호 애드블스 · 대표 박서희 · 사업자등록번호 479-93-02093 · 문의 카카오톡 ID newtr</p>

<h2>부칙</h2>
<p>이 약관은 2026년 10월 24일부터 시행합니다. 사주 풀이에 관한 조항(제2조, 제4조, 제6조, 제13조)은 2026년 11월 19일에 추가했으며 풀이 판매를 시작하는 날부터 적용합니다.</p>`,
  }));

  await renderOgQueue();
  console.log('고정 페이지: guide, about, terms');
  console.log(`글 ${posts.length}편, 카테고리 ${usedCats.length}개 생성`);
  console.log('카테고리:', usedCats.map((c) => `${c} ${posts.filter((p) => p.category === c).length}`).join(', '));
  return { posts, usedCats, catNav, ctaBlock, layout };
}

await build();
// 손으로 고친 정적 페이지(guide·about·privacy·ask)의 햄버거 메뉴·좌우 고정 규칙도 지금 내용으로 맞춘다(17차)
await import('./apply-menu.mjs');
