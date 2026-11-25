const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const PW=path.join(process.env.APPDATA,'npm','node_modules','@playwright','cli','node_modules','playwright-core');
const CHROME=path.join(process.env.LOCALAPPDATA,'ms-playwright','chromium-1243','chrome-win64','chrome.exe');
const BASE='C:/Window_DEV/PindaAI/';
const OUT=BASE+'assets-src/video/reels/final/';
const TMP=OUT+'_tmp/';
fs.mkdirSync(TMP,{recursive:true});
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const css=`*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:"Malgun Gothic",sans-serif;font-weight:700;word-break:keep-all}
.hook{position:absolute;left:60px;right:60px;top:110px;text-align:center;font-size:80px;line-height:1.3;color:#fff;background:rgba(6,10,32,.78);border:3px solid #ffd978;border-radius:28px;padding:34px 28px;text-shadow:0 3px 10px #000}
.hook b{color:#ffd978}
.chip{position:absolute;left:80px;right:80px;top:120px;text-align:center;font-size:62px;line-height:1.3;color:#ffd978;background:rgba(6,10,32,.8);border-radius:999px;padding:24px 30px;text-shadow:0 2px 8px #000}
.sub{position:absolute;left:50px;right:50px;bottom:300px;text-align:center;font-size:58px;line-height:1.38;color:#fff;background:rgba(0,0,0,.66);border-radius:20px;padding:22px 26px;text-shadow:0 2px 6px #000}
.end{position:absolute;inset:0;background:#0a1030 center/cover}
.endv{position:absolute;inset:0;background:rgba(6,10,32,.62)}
.endt{position:absolute;left:70px;right:70px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:48px;color:#fff}
.endt h1{font-size:84px;line-height:1.35;text-shadow:0 3px 12px #000}.endt h1 b{color:#ffd978}
.endt h2{font-size:56px;color:#ffe9b3}.endt p{font-size:40px;color:#e8ecff;font-weight:500;line-height:1.6}`;
const page=(inner,bg)=>`<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${inner}</body></html>`;
(async()=>{
 const rj=JSON.parse(fs.readFileSync(BASE+'docs/revamp/sns/reels.json','utf8'));
 const {chromium}=require(PW);
 const b=await chromium.launch({headless:true,executablePath:CHROME,args:['--allow-file-access-from-files']});
 const p=await b.newPage({viewport:{width:1080,height:1920}});
 const shot=async(html,file)=>{fs.writeFileSync(TMP+'x.html',html,'utf8');await p.goto('file:///'+TMP+'x.html');await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:file,omitBackground:true});};
 const only=process.argv[2];
 for(const r of rj.reels){
  if(only&&!r.id.includes(only))continue;
  const segs=r.speech.segments.map(s=>({...s}));
  if(r.id==='reel-08-tojeong') segs[3].text='내 한 해의 운은 생년월일로 열려요.';
  const src=BASE+`assets-src/video/reels/${r.id}.mp4`;
  const D=parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',src]).toString());
  const tot=segs.reduce((a,s)=>a+s.text.replace(/\s/g,'').length,0);
  let t=0.15; const span=D-0.45; const times=segs.map(s=>{const l=s.text.replace(/\s/g,'').length/tot*span;const o={a:t,b:t+l};t+=l;return o;});
  times[3].b=D;
  const ov=[]; // {png,a,b}
  await shot(page(`<div class="hook">${esc(r.compose.hookSubtitle.text)}</div>`),TMP+r.id+'_hook.png'); ov.push([TMP+r.id+'_hook.png',0,2.6]);
  [1,2].forEach((k,i)=>{}); 
  for(let k=0;k<4;k++){ await shot(page(`<div class="sub">${esc(segs[k].text)}</div>`),TMP+`${r.id}_s${k}.png`); ov.push([TMP+`${r.id}_s${k}.png`,times[k].a,times[k].b]); }
  const c1=r.compose.sceneCaptions[0].text,c2=r.compose.sceneCaptions[1].text;
  await shot(page(`<div class="chip">${esc(c1)}</div>`),TMP+r.id+'_c1.png'); ov.push([TMP+r.id+'_c1.png',times[1].a,times[1].b]);
  await shot(page(`<div class="chip">${esc(c2)}</div>`),TMP+r.id+'_c2.png'); ov.push([TMP+r.id+'_c2.png',times[2].a,times[2].b]);
  const e=r.compose.endCard;
  const bg='file:///'+BASE+'public/img/'+e.bg.replace('poster-bg/','poster-bg/');
  await shot(page(`<div class="end" style="background-image:url('${bg}')"></div><div class="endv"></div><div class="endt"><h1>무료로 <b>내 사주팔자</b>부터<br>보세요</h1><h2>프로필 링크 · 사주핀다AI</h2><p>${esc(e.small)}<br>전통 명리학으로 미리 보는 내 운의 흐름</p></div>`),TMP+r.id+'_end.png');
  const inputs=['-i',src,...ov.flatMap(o=>['-i',o[0]]),'-loop','1','-t','3','-i',TMP+r.id+'_end.png','-f','lavfi','-t','3','-i','anullsrc=r=44100:cl=stereo'];
  let f='[0:v]scale=1080:1920:flags=lanczos,setsar=1,fps=30[v0];';
  let last='v0';
  ov.forEach((o,i)=>{f+=`[${last}][${i+1}:v]overlay=0:0:enable='between(t,${o[1].toFixed(2)},${o[2].toFixed(2)})'[v${i+1}];`;last='v'+(i+1);});
  const ei=ov.length+1, ai=ov.length+2;
  f+=`[${ei}:v]scale=1080:1920,setsar=1,fps=30,format=yuv420p[ev];[${last}]format=yuv420p[mv];[0:a]aresample=44100,aformat=channel_layouts=stereo[ma];[${ai}:a]aformat=channel_layouts=stereo[ea];[mv][ma][ev][ea]concat=n=2:v=1:a=1[v][a]`;
  execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error',...inputs,'-filter_complex',f,'-map','[v]','-map','[a]','-c:v','libx264','-preset','medium','-crf','20','-c:a','aac','-b:a','128k','-movflags','+faststart',OUT+r.id+'.mp4'],{stdio:'inherit'});
  // 중간 프레임 3장
  for(const [n,ts] of [['a',1.2],['b',7],['c',D+1.2]]) execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error','-ss',String(ts),'-i',OUT+r.id+'.mp4','-frames:v','1','-vf','scale=540:960',TMP+`${r.id}_f${n}.png`]);
  console.log('ok',r.id,D.toFixed(1));
 }
 await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});