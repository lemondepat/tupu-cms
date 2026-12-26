// Local-only editorial report. The linked CMS edit pages still require the editor's own login.
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { call } from '../mcp.mjs';
import { base } from '../admin.mjs';

assert.equal(base,'http://127.0.0.1:1337');
const root='.local/migration/';
const read=async name=>JSON.parse(await readFile(name,'utf8'));
const baseline=await read(root+'before.json');
const initial=await read('.local/tupu-help-check/search.json');
const current=await read(root+'after-search.json');
const audit=(await readdir(root)).filter(s=>/^audit-\d+\.json$/.test(s)).sort().at(-1);
const all=await read(root+audit);
const slugs=new Set(all.map(r=>r.slug));
const existing=new Set(baseline.cms.map(a=>a.slug));
const drafts=[];
for(let page=1;;page++){
  const {results,pagination}=await call('list_article',{status:'draft',pageSize:50,page});
  drafts.push(...results);
  if(page>=pagination.pageCount)break;
}
const bySlug=new Map(drafts.map(a=>[a.slug,a]));
const pub=(await call('list_article',{status:'published',pageSize:50})).results;
for(const slug of baseline.published){
  const a=baseline.cms.find(b=>b.slug===slug);
  const saved=pub.find(b=>b.slug===slug);
  assert(saved?.publishedAt && a && ['documentId','section','summary','title','body','practicePath'].every(k=>a[k]===saved[k]),slug);
}
assert.equal(pub.length,baseline.published.length);
for(const {slug,kind} of all)assert.equal(bySlug.get(slug)?.readerData?.kind,kind,slug);
for(const slug of existing)assert(bySlug.has(slug),slug);
const additions=new Set();
for(const part of ['entry','market','company','overview']){
 const x=await read('scripts/migration/'+part+'.json');
 for(const a of [...x.articles,...x.courses]) additions.add(a.slug);
}
const migrated=all.filter(a=>!additions.has(a.slug));
const reused=migrated.filter(a=>existing.has(a.slug)).length;
assert.equal(migrated.length,263);
const labs=drafts.filter(a=>a.readerData?.kind==='lab');
assert.equal(labs.length,12);
for(const a of labs)assert(a.video?.id&&a.demoVideo?.id&&a.readerData.steps.length===a.chapters.length, a.slug);
const steps=labs.reduce((n,a)=>n+a.readerData.steps.length,0);
const duration=labs.reduce((n,a)=>n+a.readerData.duration+a.readerData.demoDuration,0);
const title=slug=>{
 const a=bySlug.get(slug);
 assert(a?.title&&a.documentId&&slugs.has(slug),slug);
 return (a.readerData.kind==='lab'?'实训 · ':'')+'['+a.title.replaceAll('|','｜')+']('+base+'/admin/content-manager/collection-types/api::article.article/'+a.documentId+')';
};
const keys=Object.keys(initial.help);
const count=(x,q)=>x.help[q].length+x.faq[q].length;
const hits=x=>keys.filter(q=>count(x,q)>0).length;
const out=[
 '# 灵感图谱 · 旧站任务与本地稿件核对',
 '',
 '核对日期为 2026 年 12 月 20 日。按旧站首页、用户指南和管理员指南的用户任务重新组织，产品依据为本地主站版本 4bd4c6c0。每个标题链接可在本机中文后台打开对应草稿，需要编辑账号登录。',
 '',
 '## 本次结果',
 '',
 '- 本地 CMS 从 '+baseline.cms.length+' 篇增至 '+drafts.length+' 篇。原先已发布的 '+pub.length+' 篇公开版本不变。其余 '+(drafts.length-pub.length)+' 篇仍待审核。',
 '- 前台原有 '+migrated.length+' 项，其中 '+reused+' 项对接既有稿件，另建 '+(migrated.length-reused)+' 项。包括 59 篇指南、128 条问答、18 门课的教学步骤、5 篇专题、5 条路径、18 个案例、24 条提示词、3 篇手记和 3 条产品更新。',
 '- 本轮补写或修订 '+(additions.size-labs.length)+' 篇图文和问答，另做 '+labs.length+' 门实训，共 '+steps+' 步。每门配有分章讲解和练习录屏，合计约 '+Math.floor(duration/60)+' 分 '+Math.round(duration%60)+' 秒。实训使用虚构数据和本地交互，旧站视频按任务整合。',
 '- 24 个搜索词中，至少有一篇指南或问答命中的从 '+hits(initial)+' 个增至 '+hits(current)+' 个。搜索用于核对能否找到稿件，具体内容见下表。',
 '',
 '## 审阅提示',
 '',
 '在本机打开同目录的「打开本地审稿.html」体验读者页面。按三类用户进入实训，也可直接在帮助中心或常见问题中搜索。退出后只看公开内容。后台编辑标题、正文、视频、题目或答案后，保存草稿并刷新审稿页。',
 '',
 '按主站代码区分画布生成和市场购买。模板下单与作品集购买取决于购买账号的托管关系。公司成员移除与账号停用分别处理。日志能查询的条数不能用于推断保留期。上线开关、商业报价、企业交付和未来计划以实际开放与人工确认为准。',
];
const tasks=(await readFile('scripts/migration/topics.txt','utf8')).trim().split('\n');
for(const row of tasks){
 if(row.startsWith('# ')){
   out.push('','## '+row.slice(2),'','| 旧站任务 | 对应 CMS 稿件 |','| --- | --- |');
 }else{
   const [name,ids]=row.split(' | ');
   out.push('| '+name+' | '+ids.split(' ').map(title).join('、')+' |');
 }
}
out.push('','## 读者搜索复测','','旧站核对时的本地普通前台与本次本机审稿页采用相同的 24 个查询。两栏合计有结果即为命中。','','| 关键词 | 此前合计 | 现有操作指南 | 现有问答 |','| --- | --- | --- | --- |');
for(const q of keys)out.push('| '+q+' | '+count(initial,q)+' | '+current.help[q].length+' | '+current.faq[q].length+' |');
out.push('','## 内容依据','','可查看[个人和设计空间](../../scripts/migration/entry-notes.md)、[灵感空间和交易](../../scripts/migration/market-notes.md)与[团队管理](../../scripts/migration/company-notes.md)的实现依据。','');
await writeFile(root+'迁移核对.md',out.join('\n'),{mode:0o600});
console.log(drafts.length, migrated.length, reused, steps, duration, hits(initial), hits(current));
