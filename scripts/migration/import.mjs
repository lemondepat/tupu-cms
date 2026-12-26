// Local Strapi only. Idempotent: populate missing fields and new drafts, never replace edited text.
import { inventory } from './inventory.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { call } from '../mcp.mjs';
import { base } from '../admin.mjs';
assert.equal(base,'http://127.0.0.1:1337');
const read=async file=>JSON.parse(await readFile(file,'utf8'));
const dry= !process.argv.includes('--apply');
const out='.local/migration/';
await mkdir(out,{recursive:true,mode:0o700});
const live=async status=>{
 const list=[];
 for(let page=1;;page++){
   const {results,pagination}=await call('list_article',{page,status,pageSize:50});
   list.push(...results);
   if(page>=pagination.pageCount)return list;
 }
};
const pre=await live('draft'), initial=await live('published');
const bySlug=new Map(pre.map(a=>[a.slug,a]));
const x=await inventory();
const docs=[];
const aliasTerms=(slug,words='')=>['client-preview','review-scope'].includes(slug)&&!words.includes('展示链接')
 ?(words+' 客户端展示链接 展示链接 分享链接 客户演示').trim():words;
const oldLamp='一盏台灯的两版配色，怎样只换灯罩？';
const lampTitle='暖白和烟灰，如何交付两张同角度的台灯对比图？';
for(const section of ['help','faq'])for(const row of x[section]){
  const {id:slug,title,group,body,steps,tip,keywords,lessonId,lessonStep,relatedId}=row;
  const link=lessonId?'/academy/course-'+lessonId:null;
  docs.push({section,slug,title,scenario:group,summary:body,
    body:[body,steps?.map((s,i)=>(i+1)+'. '+s).join('\n'),tip && '> '+tip,link&&'[打开对应课程]('+link+')'].filter(Boolean).join('\n\n'),
    readerData:{kind:'support',group,keywords:aliasTerms(slug,keywords),lessonId,lessonStep,relatedId}});
}
for(const l of x.lessons){
 const doc=pre.find(d=>d.section==='academy'&&d.practicePath===l.path);
 assert(doc,'没有对应课程草稿 '+l.id);
 const {id,steps,group,seriesId,durationLabel,cover}=l;
 const chapters=await read('public/learn/recordings/'+id+'.json');
 docs.push({slug:doc.slug,section:'academy',chapters,
    readerData:{kind:'lesson',id,group,seriesId,durationLabel,cover,steps}});
}
for(const slug of ['first-canvas','asset-library','canvas-recovery','client-review','dusk-product-series']){
 assert(bySlug.has(slug),slug);
 docs.push({section:'academy',slug,readerData:{kind:'feature',id:slug}});
}
for(const p of x.paths){
 const {slug,title,summary,...fields}=p;
 docs.push({section:'academy',slug:'path-'+slug,title,summary,scenario:'学习路径',
   body:['## 路线',...p.lessons.map(({id,goal},i)=>(i+1)+'. '+goal+' [打开课程](/academy/course-'+id+')'),'## 交付练习',p.task,...p.checks.map(c=>'- '+c)].join('\n\n'),
   readerData:{kind:'path',id:slug,order:x.paths.indexOf(p),...fields}});
}
for (const section of ['cases','prompts']) for(const p of x[section]){
 const {title,summary,plan,course,step,cover,before,scene,prompt}=p;
 // Prompt and case pages may share a legacy pathname suffix. Keep CMS UIDs globally unique.
 const slug=section==='prompts'?'prompt-'+p.slug:p.slug;
 docs.push({section,slug,title:section==='cases'&&title===oldLamp?lampTitle:title,summary,scenario:scene,prompt,
    body:[section==='cases'&&plan?plan.hint:p.slug==='dusk-coffee'&&section==='cases'?'## 复刻这张商品图\n\n新建图片节点，选择 Tupu Image 2.5 Flare，设置 1K 和精细。把提示词中的品牌名换成自己的，再检查瓶盖椭圆、标签拼写和底部阴影。细小文字请在交付前重新排版。':summary,plan?.review&&'## 交付前核对\n\n'+plan.review,
      course?.lesson&&'[进入配套课程](/academy/course-'+course.id+')'].filter(Boolean).join('\n\n'),
    ...(course?.lesson?{practicePath:course.lesson.path,practiceTitle:course.title}:{}),
    readerData:{kind:'piece',id:p.slug,type:p.kind,lessonId:course?.id,step,cover,before}});
}
for(const note of x.journal){
 const {title,summary,slug,topic,prompt,lessonId,before,beforeCaption,caption,cover,assignment}=note;
 docs.push({section:'blog',slug,title,summary,scenario:topic,prompt,
   body:note.sections.map(s=>'## '+(s.cue==null?'':s.cue+' 秒 · ')+s.title+'\n\n'+s.text).join('\n\n'),
   readerData:{kind:'journal',video:note.video,lessonId,before,beforeCaption,caption,cover,assignment}});
}
for(const {version,date,notes} of x.releases){
 docs.push({section:'updates',slug:'release-'+version.replaceAll('.','-'),title:version,summary:notes[0].replaceAll('**',''),
   body:notes.map(s=>'- '+s).join('\n'),scenario:'历史版本',readerData:{kind:'release',version,date}});
}
if(process.argv.includes('--complete')){
 const media=await read(out+'films.json');
 for(const name of ['entry','company','market','overview']){
   const bundle=await read('scripts/migration/'+name+'.json');
   for(const {group,keywords,...row} of bundle.articles){
     docs.push({...row,scenario:group,readerData:{kind:['help','faq'].includes(row.section)?'support':'editorial',group,keywords}});
   }
   for(const {slug,title,summary,steps,group} of bundle.courses){
     const m=media[slug];
     assert(m&&m.chapters.length===steps.length,slug);
     for (const s of steps) assert(s.options.length===3&&Number.isInteger(s.answer)&&s.options[s.answer]&&s.feedback&&s.items.length>1,slug);
     docs.push({slug,section:'academy',title,summary,difficulty:'beginner',scenario:group,
        body:steps.map(s=>'## '+s.title+'\n\n'+s.body+'\n\n'+s.feedback).join('\n\n'),
        chapters:m.chapters,video:m.video,cover:m.cover,
        readerData:{kind:'lab',group,steps,recorded:m.recorded,duration:m.duration,subtitles:m.subtitles}});
   }
 }
}
const planned=JSON.parse(JSON.stringify(docs));
assert.equal(new Set(planned.map(i=>i.slug)).size,planned.length,'同名 slug');
const audit=[];
for (const d of planned){
 const saved=bySlug.get(d.slug);
 let data=d;
 if(saved){
   assert.equal(saved.section,d.section,d.slug);
   data={};
   if(saved.readerData==null)data.readerData=d.readerData;
   if(saved.readerData?.kind==='path' && saved.readerData.order==null)data.readerData={...saved.readerData,order:d.readerData.order};
   if(saved.readerData?.kind==='journal' && !saved.readerData.video && d.readerData.video)data.readerData={...saved.readerData,video:d.readerData.video};
   if(saved.slug==='dusk-coffee'&&saved.body===saved.summary)data.body=d.body;
   if(saved.slug==='find-templates'&&saved.body.includes('先点卡片预览，再决定是否导入。'))data.body=saved.body.replace('先点卡片预览，再决定是否导入。','先点卡片预览节点关系和布局。能否导入以预览页提供的操作为准。');
   if (saved.slug==='sample-whatsnew-3d-parts-recolor'&&saved.title===oldLamp) data.title=lampTitle;
   if (['client-preview','review-scope'].includes(saved.slug) && saved.readerData?.kind==='support' &&
      !saved.readerData.keywords?.includes('展示链接')) data.readerData={...saved.readerData,keywords:aliasTerms(saved.slug,saved.readerData.keywords)};
   if(!saved.chapters?.length && d.chapters)data.chapters=d.chapters;
   if(d.slug==='switch-company' && !saved.readerData && saved.body.startsWith('点击右上角的头像，在工作区列表中选择要进入的公司。'))
     Object.assign(data,{summary:d.summary,body:d.body,title:d.title});
 }else {
   assert(d.title&&d.body&&d.summary&&d.summary.length<=500&&d.scenario.length<=80,d.slug)
 }
 const action=!Object.keys(data).length?'kept':saved?'updated':'created';
 if (!dry&&action!=='kept'){
   try{
     if(saved) {
       const current=(await call('get_article',{documentId:saved.documentId,status:'draft'})).data;
       assert.equal(current.updatedAt,saved.updatedAt,'文章有新修改，请重新核对');
       data={title:saved.title,slug:saved.slug,section:saved.section,body:saved.body,...data};
     }
     const result=await call(saved?'update_article':'create_article',{...(saved?{documentId:saved.documentId}:{}),data});
     const documentId=result.data?.documentId||result.documentId;
     assert(documentId,d.slug);
   }catch(e){ console.error('写入失败',d.slug,String(e).slice(0,230)); throw Error(d.slug); }
 }
 audit.push({slug:d.slug,section:d.section,kind:d.readerData.kind,action});
}
const counts=key=>Object.fromEntries([...new Set(audit.map(i=>i[key]))].map(v=>[v,audit.filter(i=>i[key]===v).length]));
console.log(dry?'检查完成':'写入完成',counts('action'),counts('kind'));
if(!dry){
 const post=await live('draft');
 const verify=new Map(post.map(i=>[i.slug,i]));
 for(const d of planned){
   const r=verify.get(d.slug);
   assert.equal(r?.readerData?.kind,d.readerData.kind,d.slug);
   if(!bySlug.has(d.slug))for(const k of ['body','title','summary','section'])assert.equal(r[k],d[k],d.slug+' '+k);
   if(d.readerData.kind==='lab')assert(r.video?.url&&r.cover?.url&&r.chapters?.length===d.chapters.length,d.slug+' 视频和封面');
 }
 for(const item of pre){
   if(!['switch-company','dusk-coffee','find-templates','sample-whatsnew-3d-parts-recolor'].includes(item.slug))for(const k of ['title','summary','body','practicePath','prompt'])assert.equal(verify.get(item.slug)?.[k],item[k],item.slug);
 }
 const after=await live('published');
 assert.deepEqual(after.map(d=>[d.slug,d.publishedAt,d.title,d.body]),initial.map(d=>[d.slug,d.publishedAt,d.title,d.body]));
 console.log('回读通过',post.length,'篇；发布版本不变',after.length);
 await writeFile(out+'audit-'+Date.now()+'.json',JSON.stringify(audit,null,2),{mode:0o600});
}
