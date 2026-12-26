import {useState, useEffect, useRef} from 'react';
import {ArrowRight,Check,ChevronLeft,CirclePlay,Clapperboard,RotateCcw,MousePointerClick,BookOpen,CheckCircle2} from 'lucide-react';
import {progress, writeLocal, type Course, type Portal} from './data';
import {labSteps} from './managed';
import {MarketTry} from './MarketTry';
import {CompanyTry} from './CompanyTry';
import {EntryTry} from './EntryTry';
import './lab.css';

const tracks=[
  {id:'entry',title:'第一次用灵感图谱',info:'从登录和加入团队开始，试着连一条生成链路，再把常用的布光保存下来。',guide:'entry-start',more:'entry-login'},
  {id:'market',title:'做同款与发布作品',info:'拿到一张商品照，选模板、跑工作流，再决定给别人看成品，还是让他们来用你的模板。',guide:'market-access',more:'market-publish-access'},
  {id:'company',title:'把团队带上手',info:'在一间虚构的设计公司里，安排新人入职，管好预算、核对账单和移交项目。',guide:'company-access',more:'company-budget'}
];
const order=['entry-signup','entry-chain','entry-agent','entry-turntable','market-buyer','market-rerun','market-gallery','market-template','company-welcome','company-budget','company-ledger','company-transfer'];
const list=(portal:Portal)=>portal.courses.filter(c=>labSteps(c.article).length).sort((a,b)=>order.indexOf(a.article!.slug.replace(/-lab$/,''))-order.indexOf(b.article!.slug.replace(/-lab$/,'')));
const time=(sec:number)=>Math.floor(sec/60)+':'+String(Math.floor(sec)%60).padStart(2,'0');
const home='/academy?labs=1';
export function LabShelf({portal}:{portal:Portal}){
  const rows=list(portal);
  const [topic,setTopic]=useState(()=>tracks.find(t=>location.hash==='#'+t.id)?.id||'all');
  const total=rows.reduce((n,c)=>n+labSteps(c.article).length,0);
  const done=rows.reduce((n,c)=>n+progress(c).done.length,0);
  function choose(id:string){setTopic(id);history.replaceState(null,'',home+(id==='all'?'':'#'+id))}
  return <div className="lab-shelf">
    <a className="lab-back" href="/academy"><ChevronLeft size={16}/>教程学院</a>
    <header className="lab-head">
      <div><h1>场景实训</h1><p>看一段，试一步。所有操作都在本页模拟，不会提交任务、扣费或更改账号。</p></div>
      {!!total&&<div className="lab-meter"><span>已通过 {done} / {total} 步</span><progress value={done} max={total}/></div>}
    </header>
    {!rows.length?<p className="notice">这里还没有已发布的实训课。请打开本机审稿入口预览草稿。</p>:<>
      <div className="lab-tabs" role="group" aria-label="筛选学习场景">
        {[{id:'all',title:'全部课程'},...tracks].map(t=><button key={t.id} aria-pressed={t.id===topic} onClick={()=>choose(t.id)}>{t.title}</button>)}
      </div>
      {tracks.filter(t=>topic==='all'||topic===t.id).map(t=>{
        const cards=rows.filter(c=>c.article!.slug.startsWith(t.id+'-'));
        const guide=portal.articles.find(a=>a.slug===t.guide);
        if(!cards.length)return null;
        return <section key={t.id} className="lab-track">
          <div className="lab-track-heading"><h2>{t.title}</h2>{guide&&<a href={guide.href}><BookOpen size={15}/>操作指南</a>}</div>
          <p>{t.info}</p>
          <div className="lab-cards">{cards.map(c=>{
             const state=progress(c), n=labSteps(c.article).length;
             return <a className="lab-card" key={c.id} href={c.href}>
               <div>{c.cover&&<img alt="" src={c.cover}/>}<span><CirclePlay size={15}/>{time(Number(c.article!.readerData?.duration)||0)}</span></div>
               <h3>{c.title}</h3>
               <small>{state.done.length===n?'已通过':state.done.length?'已通过 '+state.done.length+' / '+n+' 步':n+' 步跟练'}<ArrowRight size={16}/></small>
             </a>
          })}</div>
        </section>
      })}
      <div className="lab-links">{['studio-field-guide','company-design-brief','company-review-handoff'].map(slug=>{
        const a=portal.articles.find(a=>a.slug===slug);
        return a?<a key={slug} href={a.href}>{a.title}<ArrowRight size={15}/></a>:null;
      })}</div>
    </>}
  </div>
}

export function Lab({portal,course}:{portal:Portal;course:Course}){
 const a=course.article!, steps=labSteps(a), media=useRef<HTMLVideoElement>(null);
 const query=new URLSearchParams(location.search);
 const [state,save]=useState(()=>progress(course));
 const start=Number(query.get('step'))-1;
 const [index,setIndex]=useState(()=>steps[start]?start:state.step);
 const [answer,pick]=useState<number|null>(null);
 const [follow,setFollow]=useState(()=>!query.has('watch'));
 const [unavailable,fail]=useState(false);
 const [captions,setCaptions]=useState('');
 const [notice,setNotice]=useState('');
 const [showDemo,toggleDemo]=useState(false);
 const demo=useRef<HTMLVideoElement>(null);
 const demoCues:{text:string;seconds:number}[]=Array.isArray(a.readerData?.demoCues)
   ?a.readerData.demoCues.filter((c:unknown)=>!!c&&typeof c==='object'&&'text' in c&&typeof c.text==='string'&&'seconds' in c&&Number.isFinite(c.seconds)):[];
 const scene=steps[index], ok=answer===scene.answer, all=state.done.length===steps.length;
 const chapters=steps.map((s,i)=>a.chapters.find(ch=>ch.step===i+1) || {title:s.title,seconds:0,step:i+1});
 const track=tracks.find(t=>a.slug.startsWith(t.id+'-'));
 const rows=list(portal), next=rows[rows.findIndex(c=>course.id===c.id)+1];
 const related=portal.articles.filter(r=>r.section==='help'&&(r.bodyHtml.includes('href="'+a.href+'"')||r.slug===track?.guide)).slice(0,4);
 const validCaptions=a.readerData?.subtitles;
 useEffect(()=>{
   if(typeof validCaptions!=='string'||!validCaptions.startsWith('WEBVTT'))return;
   const u=URL.createObjectURL(new Blob([validCaptions],{type:'text/vtt'}));setCaptions(u);
   return ()=>URL.revokeObjectURL(u);
 },[validCaptions]);
 const timeFor=(i:number)=>chapters[i]?.seconds||0;
 function remember(i:number,done=state.done){
    const update={step:i,done};save(update);writeLocal('progress.'+course.id,update);
 }
 function jump(i:number,play=false){
   if(!steps[i])return;
   pick(null);setIndex(i);remember(i);setNotice('');
   const v=media.current;
   if(v&&v.readyState>=1){
     v.pause();v.currentTime=timeFor(i);
     if(play)void v.play().catch(e=>{if(e.name!=='AbortError')setNotice('请点击视频的播放按钮。')});
   }
 }
 function sync(v:HTMLVideoElement){
   if(!v.duration||v.seeking||v.paused)return;
   const i=chapters.reduce((b,ch,k)=>ch.seconds<=v.currentTime+.002?k:b,0);
   if(i===index)return;
   if(follow && i===index+1&&!state.done.includes(index)){
      v.pause();v.currentTime=Math.max(timeFor(index),timeFor(i)-.15);
      setNotice('轮到你了。选出下一步，或关闭逐步暂停连续观看。');return;
   }
   setIndex(i);pick(null);remember(i);setNotice('');
 }
 function answerWith(n:number){
   media.current?.pause();pick(n);setNotice('');
   if(n===scene.answer&&!state.done.includes(index))remember(index,[...state.done,index]);
 }
 function reset(){
   media.current?.pause();if(media.current)media.current.currentTime=0;
   remember(0,[]);setIndex(0);pick(null);setNotice('已重新开始本课。');
 }
 const nextIndex=index<steps.length-1?index+1:steps.findIndex((_,i)=>!state.done.includes(i));
 return <article className="lab-page">
   <a className="lab-back" href={home+'#'+track?.id}><ChevronLeft size={16}/>场景实训　/　{track?.title}</a>
   <header className="lab-head">
     <div><h1>{a.title}</h1><p>{a.summary}</p></div>
     <div className="lab-actions"><a href="#practice" className="button main">直接动手 <MousePointerClick size={15}/></a><button className="button subtle" onClick={reset}><RotateCcw size={15}/>重练本课</button></div>
   </header>
   <div className="lab-layout">
     <div className="lab-film">
       {a.video&&!unavailable?<video ref={media} poster={a.cover||undefined} src={a.video} controls playsInline preload="metadata"
        onPlay={()=>demo.current?.pause()} onLoadedMetadata={e=>{if(timeFor(index)>0)e.currentTarget.currentTime=timeFor(index)}}
        onSeeking={e=>{const v=e.currentTarget;const i=chapters.reduce((b,ch,k)=>ch.seconds<=v.currentTime+.002?k:b,0);if(i!==index){setIndex(i);pick(null);remember(i)}}}
        onTimeUpdate={e=>sync(e.currentTarget)} onError={()=>fail(true)} aria-label={a.title+' 中文演示'}>
        {captions&&<track kind="captions" label="简体中文" srcLang="zh-CN" src={captions}/>}
       </video>:<p className="notice">视频暂时无法播放，可继续按章节阅读和练习。</p>}
       <div className="lab-controls">
         <span><Clapperboard size={16}/>配音演示 · 模拟界面</span>
         <label><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/>每步结束暂停</label>
       </div>
       <div className="lab-chapters" aria-label="视频章节">{chapters.map((ch,i)=>
         <button key={i} onClick={()=>jump(i,true)} aria-current={index===i?'step':undefined}>
          <span>{state.done.includes(i)?<CheckCircle2 size={16}/>:String(i+1).padStart(2,'0')}</span>
          <span>{ch.title}</span><time>{time(ch.seconds)}</time>
         </button>)}</div>
     </div>
     <section className="lab-drill">
       <div className="lab-track-heading"><small><MousePointerClick size={16}/>跟练 · 第 {index+1} 步</small><small>已通过 {state.done.length} / {steps.length}</small></div>
       <progress max={steps.length} value={state.done.length}/>
       <div className="lab-facts"><strong>{scene.panel}</strong>
         {scene.items.map((label,i)=><span key={i}>{label}</span>)}</div>
       <h2>{scene.question}</h2>
       <div className="lab-options">{scene.options.map((label,n)=><button key={n}
        aria-pressed={n===answer} className={n===answer?(ok?'correct':'again'):''} onClick={()=>answerWith(n)}>
         <span>{ok&&n===answer?<Check size={16}/>:String.fromCharCode(65+n)}</span>{label}</button>)}</div>
       <div aria-live="polite" className="lab-feedback">{notice||(answer!==null?(ok?'选对了。':'再试一次。')+scene.feedback:'先做选择，或点章节回看演示。')}</div>
       <details className="lab-hint" key={index}><summary>查看这一步的讲解</summary><p>{scene.body}</p></details>
       <div className="lab-actions">
        <button className="button subtle" onClick={()=>jump(index,true)}><CirclePlay size={16}/>重看这步</button>
        {nextIndex>=0?<button className="button main lab-continue" disabled={!ok&&!state.done.includes(index)} onClick={()=>jump(nextIndex,true)}>{index===steps.length-1?'补做未完成步骤':'下一步'}<ArrowRight size={16}/></button>:
        <a className="button main" href="#practice">动手试试<ArrowRight size={16}/></a>}
       </div>
       {all&&<p className="lab-passed">已通过本课全部步骤，进度已记录在此浏览器。</p>}
     </section>
   </div>
   <section id="practice" className="lab-simulation">
      <div className="lab-demo-head">
        <h2>动手练习</h2>
        {a.demoVideo&&<button className="button subtle" aria-expanded={showDemo} onClick={()=>{
          media.current?.pause();toggleDemo(!showDemo);
        }}><CirclePlay size={16}/>{showDemo?'收起示范':'看完整操作示范'}{!showDemo&&Number(a.readerData?.demoDuration)>0?' · '+time(a.readerData?.demoDuration):''}</button>}
      </div>
      {a.demoVideo&&showDemo&&<div className="lab-demo">
        <video ref={demo} controls playsInline src={a.demoVideo} autoPlay onPlay={()=>media.current?.pause()} aria-label="本机练习操作示范" />
        <div className="lab-demo-cues">
          <strong>跟着做</strong>
          {demoCues.map(({text,seconds},i)=><button key={i} onClick={()=>{if(demo.current){demo.current.currentTime=seconds;void demo.current.play().catch(()=>{})}}}>
            <time>{time(seconds)}</time>{text}</button>)}
        </div>
      </div>}
      {track?.id==='company'?<CompanyTry slug={a.slug}/>:track?.id==='market'?<MarketTry slug={a.slug}/>:<EntryTry slug={a.slug}/>}
   </section>
   <details className="lab-notes"><summary>图文步骤与操作说明</summary><article className="prose" dangerouslySetInnerHTML={{__html:a.bodyHtml}}/></details>
   <div className="lab-links">{related.map(r=><a key={r.slug} href={r.href}>{r.title}<ArrowRight size={16}/></a>)}</div>
   <div className="lab-bottom"><a href={home}>全部实训课程</a>{next&&<a href={next.href}>下一课　{next.title} →</a>}</div>
 </article>
}
