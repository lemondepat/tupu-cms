import { chromium } from '@playwright/test';
import { readFileSync as read, writeFileSync as write, mkdirSync as mkdir, existsSync } from 'node:fs';
import { execFile, execFileSync as sync } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { login, base } from '../admin.mjs';
const run=promisify(execFile);
const ff=process.env.FFMPEG||'.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg';
const root='.local/migration',file=root+'/films.json';
const load=f=>JSON.parse(read(f,'utf8'));
const records=existsSync(file)?load(file):{};
const install=process.argv.includes('--install');
assert.equal(base,'http://127.0.0.1:1337');
const admin=install?await login():undefined;
const art=['lesson09-graded.jpg','lamp-warm.png','speaker-reading.jpg','lesson07-render.jpg','dusk.png','dusk.png','bloom-invite.jpg','citrus-proof.jpg','lesson01-i2i.jpg','latte-after.jpg','speaker-dinner.jpg','lamp-smoke.png'];
const script=read('scripts/migration/slides.html','utf8').replace('<span id="logo"></span>',read('public/tupu-logo.svg','utf8'));
const br=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
const all=['company','market','entry'].flatMap((key,j)=>load('scripts/migration/'+key+'.json').courses.map((c,i)=>({...c,art:art[i+j*4]})));
function stamp(sec){return new Date(Math.round(sec*1000)).toISOString().slice(11,23)}
function captions(text,from,to){
 const groups=text.match(/.{1,25}(?:[，。；？！、]|$)|.{1,24}/gu)||[text];
 let t=from;
 return groups.map((g,i)=>{
   const start=t;
   t=i===groups.length-1?to:t+(to-from)*g.length/text.length;
   return stamp(start)+' --> '+stamp(t)+'\n'+g+'\n\n';
 }).join('')
}
async function upload(path,name,type){
 const form=new FormData();
 form.append('files',new Blob([read(path)],{type}),name);
 const result=await admin('/upload','POST',form);
 const row=result[0]||result.data?.[0];
 assert(row?.id&&row?.url?.startsWith('/uploads/'),'检查本地媒体上传');
 return row.id;
}
async function film(p,c){
 const {steps,slug}=c;
 const digest=createHash('sha256').update(JSON.stringify(c)+script).digest('hex');
 const dest=root+'/'+slug;
 const existing=records[slug];
 if(existing?.digest===digest && (existing.video||!install))return;
 mkdir(dest,{recursive:true});
 const img='data:image/'+(c.art.endsWith('png')?'png':'jpeg')+';base64,'+read('public/learn/media/'+c.art).toString('base64');
 await p.setContent(script);
 async function shot(i,mode,name){
  await p.evaluate(args=>window.draw(...args),[c,i,mode,img]);
  await p.screenshot({path:dest+'/'+name+'.jpg',quality:92,animations:'disabled'});
 }
 if(existing?.digest!==digest||!existsSync(dest+'/film.mp4')){
   await shot(0,'cover','cover');
   const audio=[],images=[],chapters=[];let t=0,subs='WEBVTT\n\n';
   for (let i=0;i<steps.length;i++){
     const s=steps[i],name='step-'+i;
     const voice=s.body+' '+s.feedback;
     const proc=run('say',['-v','Tingting','-r','235','-o',dest+'/'+name+'.aiff',voice]);
     for(let mode=0;mode<3;mode++)await shot(i,mode,name+'-'+mode);
     await proc;
     const dur=Number(/estimated duration: ([\d.]+)/.exec(sync('afinfo',[dest+'/'+name+'.aiff'],{encoding:'utf8'}))[1]);
     assert(dur>2&&dur<75);
     const at=dur*s.body.length/(s.body.length+s.feedback.length);
     chapters.push({title:s.title,seconds:Math.round(t*1000)/1000,step:i+1});
     subs+=captions(s.body,t,t+at)+captions(s.feedback,t+at,t+dur);
     t+=dur;
     audio.push("file '"+name+".aiff'");
     const timings=[at*.45,at*.55,dur-at];
     images.push(...timings.map((d,k)=>"file '"+name+"-"+k+".jpg'\nduration "+d.toFixed(6)));
   }
   images.push("file 'step-"+(steps.length-1)+"-2.jpg'");
   write(dest+'/visuals.txt',images.join('\n')+'\n'); write(dest+'/sound.txt',audio.join('\n')+'\n');
   await run(ff,['-loglevel','error','-y','-f','concat','-safe','0','-i',dest+'/visuals.txt','-f','concat','-safe','0','-i',dest+'/sound.txt','-vf','fps=12,format=yuv420p','-c:v','libx264','-preset','veryfast','-threads','3','-crf','17','-c:a','aac','-ar','44100','-b:a','112k','-movflags','+faststart','-shortest',dest+'/film.mp4']);
   await run(ff,['-loglevel','error','-i',dest+'/film.mp4','-f','null','-']);
   const recorded=createHash('sha256').update(JSON.stringify(steps)).digest('hex');
   records[slug]={digest,recorded,chapters,duration:Math.round(t*100)/100,subtitles:subs};
   write(file,JSON.stringify(records,null,2));
 }
 if (install){
   const r=records[slug];
   r.cover??=await upload(dest+'/cover.jpg',slug+'.jpg','image/jpeg');
   write(file,JSON.stringify(records,null,2));
   r.video??=await upload(dest+'/film.mp4',slug+'.mp4','video/mp4');
   write(file,JSON.stringify(records,null,2));
 }
 console.log(slug,records[slug].duration,'秒',install?'已导入本机媒体库':'完成');
}
try{
 const queue=all.filter(c=>!process.env.ONLY||c.slug===process.env.ONLY);
 await Promise.all([1,2].map(async()=>{
 const p=await br.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 await p.route('**/*',r=>r.abort());
 while(queue.length)await film(p,queue.shift());
 }));
}finally{await br.close()}

