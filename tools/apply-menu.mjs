// 손으로 고친 정적 페이지(guide·about·privacy·ask)에 모바일 햄버거 메뉴와 좌우 고정 규칙을 끼운다 (17차)
//   node tools/apply-menu.mjs          → public/guide.html, about.html, privacy.html, ask.html 의 표시(<!--smn:이름-->…<!--/smn:이름-->) 사이를 지금 내용으로 바꿈
// 메뉴 항목·모양의 기준은 src/pages/menu.js 한 곳이다. 그 파일을 고치면 이 스크립트를 다시 돌린다(tools/build-blog.mjs 가 끝에 함께 돌린다).
// 여러 번 돌려도 결과가 같다. 표시가 없는 파일에는 처음 한 번 자리를 잡아 넣는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MENU_CSS, MENU_CSS_BLOG, GUARD_CSS, menuButton, menuPanel, menuList, menuScript } from '../src/pages/menu.js';
import { familyBlock, familyScript, FAMILY_CSS } from '../src/family.js';   // 핀다 운세 패밀리 꼬리말(2026-12-07)

const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const mark = (name, body) => `<!--smn:${name}-->${body}<!--/smn:${name}-->`;
const reOf = name => new RegExp(`<!--smn:${name}-->[\\s\\S]*?<!--/smn:${name}-->`);
/** 표시가 있으면 그 사이를 바꾸고, 없으면 place(html, 블록)으로 자리를 잡는다 */
function put(html, name, body, place) {
  const block = mark(name, body);
  if (reOf(name).test(html)) return html.replace(reOf(name), () => block);
  const out = place(html, block);
  if (out === html) throw new Error(`넣을 자리를 찾지 못함: ${name}`);
  return out;
}
const before = needle => (html, block) => { const i = html.lastIndexOf(needle); return i < 0 ? html : html.slice(0, i) + block + '\n' + html.slice(i); };
const style = css => `<style>${css}</style>`;

/* privacy: 상단에 "← 돌아가기"만 있는 단순한 페이지. 그 줄 오른쪽에 ☰ 버튼을 둔다 */
const CSS_PLAIN = `${GUARD_CSS}${MENU_CSS}
.smn-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px}.smn-row .back{margin-bottom:0}.smn-row .smn-btn{color:var(--text)}
table{overscroll-behavior-x:contain}
`;
/* ask: 대화 화면. 원래 있던 왼쪽 서랍(#drawer)을 1023px 이하에서는 사이트 공통 메뉴 판(오른쪽에서 나옴, 남색·금색)으로 쓴다. 1024px 이상은 왼쪽에 늘 보이는 기존 서랍 그대로.
   입력 칸 글자 크기는 16px(아이폰은 16px 미만 입력 칸을 누르면 화면을 확대해 그 뒤로 화면이 좌우로 움직인다) */
const CSS_ASK = `${GUARD_CSS}${MENU_CSS}
#menuBtn{width:44px;height:44px;margin-right:-6px;flex:none}
.drawer .smn-head{display:none}.drawer nav{display:block}.drawer .smn-list{margin:4px 0}
@media (max-width:480px){header .pill.blog{display:none}}
@media (max-width:1023px){
.scrim{background:rgba(3,7,20,.68);touch-action:none}
.drawer{left:auto;right:0;width:min(86%,340px);transform:translate3d(103%,0,0);transition:transform .28s cubic-bezier(.22,.8,.24,1);gap:4px;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
padding:max(8px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(22px,env(safe-area-inset-bottom)) 16px;background:linear-gradient(180deg,#101d44,#0a132e 70%);border-left:1px solid rgba(217,182,106,.4);box-shadow:-20px 0 44px rgba(0,0,0,.5);color:#e9eefb;
--text:#eef3ff;--text2:#dfe8fb;--muted:#9db0d3;--disabled:#7f92bb;--sunken:rgba(255,255,255,.08);--surface:#0f1c42;--border:#2f4273;--border-strong:#3a4f86;--brand:#d9b66a;--brand-emph:#f3e3b5;--brand-soft:rgba(217,182,106,.16);--input:rgba(255,255,255,.06)}
.drawer.on{transform:none}
.drawer .smn-head{display:flex;flex:none}.drawer>h3{display:none}
.drawer .it,.drawer a.it{flex:none;display:flex;align-items:center;min-height:46px;padding:8px 10px;font-weight:600}
.drawer .hist{color:#d9b66a;margin-top:10px}
#hist{flex:none;overflow:visible}#account{flex:none}
}
@media (min-width:600px) and (max-width:1023px){.drawer{width:340px}}
@media (min-width:1024px){
.drawer{overflow-y:auto;--smn-ink:var(--text);--smn-ink2:var(--text2);--smn-sub:var(--muted);--smn-line:var(--border-strong);--smn-line2:var(--border);--smn-chip:var(--sunken);--smn-gold:var(--brand);--smn-gold2:var(--brand-emph);--smn-on:var(--brand-soft)}
.drawer .smn-cats,.drawer .smn-a small{display:none}
.drawer .smn-a{min-height:42px;padding:6px 12px;font-size:15px;font-weight:600}.drawer .smn-two{padding:6px 0 8px}.drawer .smn-two a{min-height:40px;font-size:13.5px}
#hist{min-height:72px}
}
@media (prefers-reduced-motion:reduce){.drawer{transition:none}}
`;
/* ask 서랍의 접근성: aria-expanded, ESC, 포커스 가두기, 뒤로가기로 닫기. 여닫는 일 자체는 ask 의 기존 코드(open/closeAll)가 한다 */
const JS_ASK = `(function(){var D=document,W=window,dr=D.getElementById('drawer'),btn=D.getElementById('menuBtn'),scrim=D.getElementById('scrim'),x=D.getElementById('drawerX');if(!dr||!btn||!scrim)return;
var wide=W.matchMedia?W.matchMedia('(min-width:1024px)'):{matches:false},open=false,pushed=false,last=null,viaPop=false,go=null;
function shut(){if(dr.classList.contains('on'))scrim.click()}
function items(){return [].slice.call(dr.querySelectorAll('a[href],button:not([disabled])')).filter(function(e){return e.getClientRects().length>0})}
function sync(){var on=dr.classList.contains('on')&&!wide.matches;if(on===open)return;open=on;btn.setAttribute('aria-expanded',on?'true':'false');btn.setAttribute('aria-label',on?'메뉴 닫기':'메뉴 열기');
if(on){last=D.activeElement;dr.scrollTop=0;try{history.pushState({smn:1},'');pushed=true}catch(e){pushed=false}setTimeout(function(){if(x&&open)x.focus()},40)}
else{var st=null;try{st=W.history.state}catch(e){}var need=pushed&&!viaPop&&st&&st.smn===1,to=go;pushed=false;go=null;
if(need){var done=false,fin=function(){if(done)return;done=true;W.removeEventListener('popstate',fin);if(to)W.location.href=to};W.addEventListener('popstate',fin);try{history.back()}catch(e){fin()}setTimeout(fin,400)}else if(to)W.location.href=to;
if(!to&&!D.querySelector('.sheet.on,.modal.on')&&last&&last.focus)last.focus()}}
new MutationObserver(sync).observe(dr,{attributes:true,attributeFilter:['class']});
if(x)x.addEventListener('click',shut);
dr.addEventListener('click',function(e){var a=e.target.closest?e.target.closest('.smn-list a[href]'):null;if(!a||!open||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;e.preventDefault();go=(a.pathname===W.location.pathname&&!a.hash)?null:a.href;shut();sync()});
D.addEventListener('keydown',function(e){if(!open)return;if(e.key==='Escape'||e.key==='Esc'){e.preventDefault();shut();sync();return}if(e.key!=='Tab')return;var f=items();if(!f.length)return;var a=f[0],z=f[f.length-1],c=D.activeElement;
if(!dr.contains(c)){e.preventDefault();a.focus()}else if(e.shiftKey&&c===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&c===z){e.preventDefault();a.focus()}});
W.addEventListener('popstate',function(){if(open){viaPop=true;shut();sync();viaPop=false}},true);
if(wide.addEventListener)wide.addEventListener('change',sync);})();`;

const jobs = [
  ...['guide.html', 'about.html'].map(file => [file, html => {
    const active = file === 'guide.html' ? '/guide' : '';
    if (!/\.smn-panel\{/.test(html.replace(reOf('css'), ''))) html = put(html, 'css', style(`${GUARD_CSS}${MENU_CSS}${MENU_CSS_BLOG}`), before('</head>'));
    html = put(html, 'btn', menuButton(), (h, b) => h.replace(/(<header class="site">[\s\S]*?<\/nav>)/, (m, a) => a + b));
    html = put(html, 'famcss', style(FAMILY_CSS), before('</head>'));
    html = put(html, 'fam', familyBlock('footer') + familyScript(), (h, b) => h.replace('<footer class="site"><div class="wrap">', m => m + b));
    return put(html, 'panel', menuPanel(active) + menuScript(), before('</body>'));
  }]),
  ['privacy.html', html => {
    html = put(html, 'css', style(CSS_PLAIN), before('</head>'));
    html = put(html, 'btn', menuButton(), (h, b) => h.replace(/<a class="back" href="\/">([^<]*)<\/a>/, (m, t) => `<div class="smn-row"><a class="back" href="/">${t}</a>${b}</div>`));
    html = put(html, 'famcss', style(FAMILY_CSS + '.fam{max-width:760px;margin:24px auto;padding:0 16px}'), before('</head>'));
    html = put(html, 'fam', familyBlock('footer') + familyScript(), before('</body>'));
    return put(html, 'panel', menuPanel('') + menuScript(), before('</body>'));
  }],
  ['ask.html', html => {
    html = put(html, 'css', style(CSS_ASK), before('</head>'));
    html = put(html, 'list', `<nav aria-label="전체 메뉴">${menuList('/ask')}</nav>`, (h, b) => h.replace(/(\n[ \t]*)(<div class="hist">최근 대화<\/div>)/, (m, sp, x) => sp + b + sp + x));
    return put(html, 'ask', `<script>${JS_ASK}</script>`, before('</body>'));
  }],
];
let changed = 0;
for (const [file, fn] of jobs) {
  const f = path.join(PUB, file);
  if (!fs.existsSync(f)) { console.log(`[menu] ${file} 없음, 건너뜀`); continue; }
  const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n');
  let out = fn(raw.replace(/\r\n/g, '\n'));
  if (crlf) out = out.replace(/\n/g, '\r\n');
  if (out !== raw) { fs.writeFileSync(f, out); changed++; }
  console.log(`[menu] ${file} ${out !== raw ? '갱신' : '그대로'}`);
}
console.log(`[menu] 정적 페이지 ${jobs.length}개 가운데 ${changed}개 갱신`);
