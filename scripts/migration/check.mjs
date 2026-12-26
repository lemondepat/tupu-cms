import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const root='.local/migration/',baseURL='http://127.0.0.1:1337';
const launcher=pathToFileURL(root+'打开本地审稿.html').href;
const key=(await readFile(root+'打开本地审稿.html','utf8')).match(/#local-review=([0-9a-f.]+)/)[1];
for(const token of ['',key.slice(0,12)+'.'+'0'.repeat(64)])assert.equal((await fetch(baseURL+'/local-review/catalog',{headers:{'X-Local-Review':token}})).status,404);
const res=await fetch(baseURL+'/local-review/catalog',{headers:{'X-Local-Review':key}});
assert.equal(res.status,200);
assert.match(res.headers.get('cache-control'),/no-store/);
const {data}=await res.json();
const labs=data.filter(a=>a.readerData?.kind==='lab');
const pub=await (await fetch(baseURL+'/reader-api/articles?status=draft')).json();
assert(pub.data.every(a=>a.publishedAt&&!a.reviewDate));
assert(data.every(a=>!a.bodyText.includes('](/')),'请修复正文中未识别的链接');
console.log('预览、公开、实训课',data.length,pub.data.length,labs.length);
const b=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
const errs=[];
async function open(width,height,colorScheme='light'){
 const p=await b.newPage({baseURL,viewport:{width,height},serviceWorkers:'block',locale:'zh-CN',colorScheme,reducedMotion:'reduce'});
 p.setDefaultTimeout(9000);
 p.on('pageerror',e=>errs.push(e.message.slice(0,150)));
 p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+new URL(r.url()).pathname)});
 await p.routeWebSocket('**/*',s=>s.close());
 await p.route('**/*',r=>{
   const url=r.request().url();
   if(r.request().method()==='GET'&&(url.startsWith(baseURL+'/')||url===launcher))return r.continue();
   errs.push('禁止非本机请求');return r.abort();
 });
 await p.goto(launcher,{waitUntil:'commit'});
 await p.locator('.lab-card').first().waitFor();
 assert.equal(await p.locator('.lab-card').count(),labs.length);
 assert(!p.url().includes('local-review'));
 await p.screenshot({path:root+'shelf-'+width+'.jpg'});
 return p;
}
const fit=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),new URL(p.url()).pathname+' 溢出');
try{
 const p=await open(1440,940);
 let steps=0;
 for(const a of labs){
   let url='/academy/'+a.slug;
   await p.goto(url);
   await p.locator('.lab-page .lab-options button').first().waitFor();
   assert.equal(await p.locator('#practice section').count(),1,a.slug);
   await p.waitForFunction(()=>{const m=document.querySelector('video');return m?.readyState>=1&&m.textTracks.length===1});
   const dur=await p.locator('video').evaluate(v=>{v.textTracks[0].mode='hidden';return v.duration});
   assert(Math.abs(dur-a.readerData.duration)<0.45,a.slug+' 时长 '+dur);
   await p.waitForFunction(()=>document.querySelector('video')?.textTracks[0]?.cues?.length>2);
   await p.locator('.lab-chapters button').nth(1).click();
   await p.waitForFunction(()=>document.querySelector('video')?.currentTime>1&&!document.querySelector('video').paused);
   await p.locator('video').evaluate(v=>v.pause());
   await fit(p);
   if(a.slug.includes('rerun')||a.slug.includes('budget'))await p.screenshot({path:root+a.slug+'.jpg',fullPage:true});
   await p.locator('.lab-head button').click();
   for(const [i,s] of a.readerData.steps.entries()){
     const opts=p.locator('.lab-options button');
     await opts.nth((s.answer+1)%3).click();
     assert.equal(await p.locator('.again').count(),1);
     await opts.nth(s.answer).click();
     assert.equal(await p.locator('.correct').count(),1);
     if(i+1<a.readerData.steps.length)await p.locator('.lab-continue').click();
     steps++;
   }
   await p.locator('.lab-passed').waitFor();
   await p.reload();await p.locator('.lab-passed').waitFor();
   await p.locator('.lab-demo-head button').click();
   await p.waitForFunction(()=>document.querySelector('.lab-demo video')?.readyState>=2);
   assert.equal(await p.locator('.lab-demo-cues button').count(),a.readerData.demoCues.length);
   await p.locator('.lab-demo-cues button').nth(1).click();
   await p.waitForFunction(()=>document.querySelector('.lab-demo video')?.currentTime>1);
   await p.locator('.lab-demo-head button').click();
   const {play}=await import('./'+a.slug.split('-')[0]+'-actions.mjs');
   await play(p,a.slug,async (loc)=>{ if(loc)await loc.click() });
   await p.waitForFunction(()=>[...document.querySelectorAll('#practice img')].every(i=>i.complete&&i.naturalWidth>0));
   await fit(p);
   console.log(a.slug,dur, '通过');
 }
 console.log(steps,'章');
 for(const [url,sel] of [['/help?q=邀请码','.library-results details'],['/faq?q=白屏','.library-results details'],['/academy','section.catalog'],['/paths','a[href^="/paths/"]'],['/blog','main h1'],['/changelog','#v0\\.1\\.23'],['/cases/sample-whatsnew-3d-parts-recolor','.showcase'],['/prompts/dusk-coffee','.showcase'],['/academy/course-basics-image-i2i','main h1'],['/help/market-rerun','main h1'],['/blog/notes-speaker-scene','main h1'],['/help?topic=find-templates','.library-results .library-answer']]){
   console.log(url);await p.goto(url);await p.locator(sel).first().waitFor();await fit(p);
   if(url.includes('help?q'))await p.screenshot({path:root+'help.jpg'});
 }
 const m=await open(390,844,'dark');
 await fit(m);
 for(const a of labs){
    await m.goto('/academy/'+a.slug);
    await m.locator('.lab-options button').first().waitFor();
    await fit(m);
    if(a.slug==='entry-signup-lab')await m.screenshot({path:root+'phone.jpg',fullPage:true});
 }
 await p.locator('.review-line button').click();
 await p.waitForURL(baseURL+'/academy');
 await p.locator('section.catalog').waitFor();
 assert.equal(await p.locator('.review-line').count(),0);
 assert.equal(await p.locator('.lab-promo').count(),0);
 assert.deepEqual(errs,[]);
 console.log('通过，未发生非本机请求。');
} catch(e){console.log(errs);throw e}finally{await b.close()}

