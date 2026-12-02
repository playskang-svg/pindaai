// 띠별 오늘의 운세(/today)·내 오늘의 운세 "짜잔" 연출·질문권 화면의 모양. today.js 와 report-view.js(renderTodayPage)가 같이 쓴다.
// 년생별 목록(.ddi-yl)
export const TODAY_CSS = `<style>
.ddi-g{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:14px 0}@media(min-width:640px){.ddi-g{grid-template-columns:repeat(3,1fr)}}@media(min-width:960px){.ddi-g{grid-template-columns:repeat(4,1fr)}}
.ddi-c{display:flex;flex-direction:column;gap:5px;padding:14px;background:var(--paper);border:1px solid var(--line);border-radius:16px;text-decoration:none;color:var(--ink)}
.ddi-c .em{font-size:30px;line-height:1}.ddi-c b{font-size:17px}.ddi-c .st{color:var(--acc,var(--c-accent));letter-spacing:1px;font-size:14px}.ddi-c .lb{font-size:12.5px;font-weight:700;color:var(--muted)}
.ddi-c p{margin:0;font-size:14px;line-height:1.55}.ddi-c small{color:var(--muted);font-size:12.5px;line-height:1.5}
.ddi-top{display:grid;gap:8px;margin:14px 0}.ddi-top p{margin:0}.ddi-top b{color:var(--c-main)}
.ddi-d .em{font-size:56px;line-height:1;margin:0 0 6px}.ddi-d .st{font-size:22px;letter-spacing:2px;color:var(--acc,var(--c-accent));margin:4px 0}
.ddi-area{display:grid;gap:10px;margin:14px 0}.ddi-area>div{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.ddi-area b{display:block;font-size:14px;color:var(--c-main);margin-bottom:2px}.ddi-area p{margin:0;font-size:15.5px;line-height:1.65}
.ddi-nav{display:flex;justify-content:space-between;gap:10px;margin:14px 0}.ddi-nav a{flex:1;text-align:center;padding:12px 8px;border:1px solid var(--line);border-radius:12px;text-decoration:none;font-weight:700}
.ddi-years{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;padding:0;list-style:none}.ddi-years li{padding:3px 10px;border:1px solid var(--line);border-radius:999px;font-size:13px;color:var(--muted)}
.ddi-cta{display:grid;gap:10px;margin:16px 0}@media(min-width:560px){.ddi-cta{grid-template-columns:1fr 1fr}}
.tqa{margin-top:18px}.tqa .big{font-size:22px;font-weight:800;color:var(--c-main)}.tqa ul{margin:8px 0 12px;padding-left:18px}.tqa li{margin:3px 0;font-size:15px}
.tqa-more{margin-top:14px}
.reveal{animation:tz-pop .9s cubic-bezier(.2,.9,.3,1.2) both}.reveal>*{animation:tz-up .7s ease both}.reveal>*:nth-child(2){animation-delay:.18s}.reveal>*:nth-child(3){animation-delay:.34s}.reveal>*:nth-child(4){animation-delay:.5s}
@keyframes tz-pop{0%{opacity:0;transform:scale(.94)}60%{opacity:1;transform:scale(1.015)}100%{transform:scale(1)}}@keyframes tz-up{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.reveal,.reveal>*{animation:none}}
</style>`;
