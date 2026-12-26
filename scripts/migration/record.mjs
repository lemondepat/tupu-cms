// Only record our local exercise widget. No product tab, microphone, analytics or production API.
import { chromium } from '@playwright/test';
import { readFileSync as read,writeFileSync as write,mkdirSync,existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
const run=promisify(execFile), root='.local/migration',baseURL='http://127.0.0.1:1337';
const ff=process.env.FFMPEG||'.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg';
const key=read(root+'/打开本地审稿.html','utf8').match(/#local-review=([0-9a-f.]+)/)[1];
const jobs=Object.keys(JSON.parse(read(root+'/films.json'))).filter(slug=>!process.env.ONLY||process.env.ONLY===slug);
const br=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
const style=`
body{overflow:hidden!important;}
#practice{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;margin:0;padding:0 42px 58px;background:#e7e9ec}
#practice>section{margin:0!important;width:100%;max-width:1196px;box-shadow:0 12px 36px #13161b14}
#cap{position:fixed;bottom:0;left:0;right:0;text-align:center;line-height:66px;background:#16181d;color:white;font-size:26px;letter-spacing:.3px;font-weight:540;z-index:100002}
#pointer{position:fixed;z-index:100003;pointer-events:none;filter:drop-shadow(0px 2px 2px #171b2280);width:32px;height:38px;left:620px;top:380px;transition:top .43s ease,left .43s ease}
#pointer.ring:before{position:absolute;content:'';border-radius:50%;width:60px;height:60px;left:-30px;top:-30px;animation:showpointer .8s ease-out forwards;border:4px solid #4e82de;background:#559bfb66}
@keyframes showpointer{from{transform:scale(.25);opacity:1}to{transform:scale(1.35);opacity:0}}`;
async function record(slug){
 const dest=root+'/'+slug;
 if(existsSync(dest+'/try.mp4')&&!process.env.ONLY)return;
 mkdirSync(dest,{recursive:true});
 const ctx=await br.newContext({baseURL,viewport:{width:1280,height:720},recordVideo:{dir:dest,size:{width:1280,height:720}},serviceWorkers:'block',colorScheme:'light',locale:'zh-CN'});
 const events=[];
 try{
 const p=await ctx.newPage(),zero=Date.now();
 const vid=p.video();
 p.setDefaultTimeout(10000);
 await p.routeWebSocket('**/*',s=>s.close());
 await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(baseURL+'/')?r.continue():r.abort());
 await p.addInitScript(k=>{sessionStorage.setItem('tupu.cms.local-review',k)},key);
 await p.goto('/academy/'+slug);
 await p.waitForSelector('#practice>section');
 await p.addStyleTag({content:style});
 await p.evaluate(()=>{
  document.querySelectorAll('video').forEach(v=>v.muted=true);
  const cap=document.createElement('div'),ptr=document.createElement('div');
  cap.id='cap';cap.textContent='动手示范　·　仅操作本地练习';ptr.id='pointer';
  ptr.innerHTML='<svg viewBox="0 0 32 38"><path fill="#15191f" stroke="white" stroke-linejoin="round" stroke-width="2.5" d="M2 2 L28 20 L17 21 L23 33 L17 36 L11 23 L3 30 Z"/></svg>';
  document.body.append(cap,ptr);
  const panel=document.querySelector('#practice>section');
  const adjust=()=>{const scale=Math.min(1,614/panel.offsetHeight);panel.style.transform='scale('+scale+')';panel.style.transformOrigin='top center';panel.style.position='absolute';panel.style.top=(650-panel.offsetHeight*scale)/2+'px'};
  new ResizeObserver(adjust).observe(panel);adjust();
 });
 await p.waitForTimeout(500);
 const start=Date.now();
 await p.waitForTimeout(850);
 const {play}=await import('./'+slug.split('-')[0]+'-actions.mjs');
 async function step(loc,speech){
   const name=dest+'/try-'+events.length+'.aiff';
   const tts=run('say',['-v','Tingting','-r','238','-o',name,speech]);
   const target=loc||p.locator('#practice :focus').first();
   const box=await target.count()?await target.boundingBox():null;
   await p.evaluate(([rect,text])=>{
    const ptr=document.querySelector('#pointer');
    ptr.classList.remove('ring');
    document.querySelector('#cap').textContent=text;
    if(rect){
      ptr.style.left=rect.x+Math.min(rect.width*.65,rect.width-6)+'px';
      ptr.style.top=rect.y+rect.height*.58+'px';
    }
   },[box,speech]);
   const at=Date.now(); await p.waitForTimeout(520);
   if(loc)await loc.click();
   if(box)await p.evaluate(()=>document.querySelector('#pointer').classList.add('ring'));
   await tts;
   const dur=Number(/estimated duration: ([\d.]+)/.exec((await run('afinfo',[name])).stdout)[1]);
   events.push({name,speech,delay:at-start,dur});
   await p.waitForTimeout(Math.max(250, dur*1000+470-(Date.now()-at)));
 }
 await play(p,slug,step);
 await p.waitForTimeout(550);
 await p.screenshot({path:dest+'/try.jpg',quality:90});
 const duration=(Date.now()-start)/1000;
 await ctx.close();
 const raw=await vid.path();
 const total=Number((await run(ff,['-hide_banner','-i',raw,'-an','-f','null','-'])).stderr.match(/Duration: (\d+):(\d+):([0-9.]+)/)?.slice(1).reduce((t,v)=>t*60+Number(v),0));
 const cut=Math.max(0,total-duration);
 assert(cut<15&&duration>9);
 const filters=events.map((e,i)=>'['+(i+1)+':a]adelay='+e.delay+':all=1[a'+i+']').join(';')+';'+events.map((e,i)=>'[a'+i+']').join('')+'amix=inputs='+events.length+':normalize=0,apad[sound]';
 await run(ff,['-loglevel','error','-y','-ss',String(cut),'-i',raw,...events.flatMap(e=>['-i',e.name]),'-filter_complex',filters,'-map','0:v','-map','[sound]','-threads','2','-t',String(duration),'-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-b:a','112k','-movflags','+faststart',dest+'/try.mp4']);
 write(dest+'/try.json',JSON.stringify({duration,events:events.map(({name,...s})=>s)},null,2));
 console.log(slug,duration,events.length,Math.round(cut*100)/100);
 }finally{await ctx.close()}
}
let failed=false;
try{await Promise.all(Array.from({length:4},async()=>{while(jobs.length){const s=jobs.shift();try{await record(s)}catch(e){failed=true;console.error(s,e.message.slice(0,380))}}}))}
finally{await br.close()}
if(failed)process.exitCode=1;

