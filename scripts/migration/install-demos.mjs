import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {base,login} from '../admin.mjs';
import {call} from '../mcp.mjs';
assert.equal(base,'http://127.0.0.1:1337');
const admin=await login();
const dir='.local/migration/';
const films=JSON.parse(await readFile(dir+'films.json'));
const rows=await call('list_article',{status:'draft',filters:{slug:{$endsWith:'-lab'}},pageSize:50});
const jobs=rows.results.filter(a=>a.readerData?.kind==='lab'&&Object.hasOwn(films,a.slug));
assert.equal(jobs.length,Object.keys(films).length);
for(const article of jobs){
 const {slug,documentId,section,title,body}=article;
 const record=JSON.parse(await readFile(dir+slug+'/try.json'));
 assert(record.duration>8&&record.events.length>=3);
 if(article.demoVideo?.url){console.log('保留示范',slug);continue}
 const prev=films[slug];
 if(!prev.demoVideo){
    const form=new FormData();
    form.append('files',new Blob([await readFile(dir+slug+'/try.mp4')],{type:'video/mp4'}),slug+'-demo.mp4');
    const result=await admin('/upload','POST',form);
    assert(result[0].url.startsWith('/uploads/'));
    prev.demoVideo=result[0].id;
    await writeFile(dir+'films.json',JSON.stringify(films,null,2));
 }
 const {data:fresh}=await call('get_article',{status:'draft',documentId});
 assert.equal(fresh.updatedAt,article.updatedAt);
 const demoCues=record.events.map(({speech,delay})=>({text:speech,seconds:delay/1000}));
 const data={section,title,body,slug,demoVideo:prev.demoVideo,readerData:{...fresh.readerData,demoCues,demoDuration:record.duration}};
 await call('update_article',{documentId,data});
 const {data:saved}=await call('get_article',{status:'draft',documentId});
 assert.equal(saved.demoVideo.id,prev.demoVideo);
 assert.equal(saved.video.id,fresh.video.id);
 assert.equal(saved.readerData.steps.length,fresh.readerData.steps.length);
 console.log(slug,record.duration,saved.readerData.demoCues.length);
}

