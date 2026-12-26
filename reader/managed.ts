import type { Article, Lesson, Step } from './data';

const localKey = 'tupu.cms.local-review';
export function exitReview() {
  sessionStorage.removeItem(localKey);
  location.replace('/academy');
}
export function reviewToken() {
  if (typeof window === 'undefined' || !/^http:\/\/(127\.0\.0\.1|localhost):1337$/.test(location.origin)) return '';
  const m = /^#local-review=(\d{13}\.[a-f0-9]{64})$/.exec(location.hash);
  if(m) history.replaceState(null,'',location.pathname+location.search);
  try {
    if(m) sessionStorage.setItem(localKey,m[1]);
    return sessionStorage.getItem(localKey)||'';
  } catch { return m?.[1] || ''; }
}

export type LabStep = { title:string; body:string; question:string; options:string[]; answer:number;
  feedback:string; panel:string; focus:string; items:string[] };
export function labSteps(a?:Article): LabStep[] {
  const d=a?.readerData;
  if(d?.kind!=='lab'||!Array.isArray(d.steps)||!d.steps.length||d.steps.length>60)return [];
  return d.steps.every((s:LabStep)=>s && [s.title,s.body,s.question,s.panel,s.focus,s.feedback].every(isText) &&
    Array.isArray(s.options)&&s.options.length>=2&&s.options.every(isText)&&Number.isInteger(s.answer)&&s.options[s.answer]&&
    Array.isArray(s.items)&&s.items.every(isText)) ? d.steps : [];
}
const isText=(s:unknown):s is string=>typeof s==='string'&&!!s.trim();
const file=(s:unknown)=>typeof s==='string'&&/^\/learn\/(media|audio|kits|recordings)\/[a-zA-Z0-9_/-]+\.(mp3|mp4|png|jpe?g|webp|avif)$/i.test(s)?s:undefined;
// The local simulators rely on stable step IDs and positions. Only consume a complete compatible script.
export function applyLesson(l:Lesson, a: Article|undefined): Lesson {
  const d=a?.readerData;
  if (!d || d.kind!=='lesson'||d.id!==l.id||!Array.isArray(d.steps)||d.steps.length!==l.steps.length) return l;
  if(!d.steps.every((s:Step,i:number)=>s&&s.id===l.steps[i].id&&isText(s.title)&&typeof s.body==='string'&&
     (s.prompt==null || typeof s.prompt==='string')&&
     (!s.items || (Array.isArray(s.items)&&s.items.every(t=>t&&typeof t.label==='string'&&typeof t.detail==='string'))))) return l;
  return {...l,cover:a?.cover||file(d.cover)||l.cover,title:a?.title||l.title,subtitle:a?.summary||l.subtitle,
    group:isText(d.group)?d.group:l.group,durationLabel:isText(d.durationLabel)?d.durationLabel:l.durationLabel,
    steps:d.steps.map((s:Step,i:number)=>({...l.steps[i],title:s.title,body:s.body,prompt:s.prompt,
      items:s.items,image:file(s.image),audio:file(s.audio)}))};
}

export function normalizeArticle(a:Article, path:string):Article {
  const d=a.readerData;
  const legacy=d?.kind==='piece'&&['cases','prompts'].includes(a.section)&&typeof d.id==='string'&&/^[a-z0-9-]+$/.test(d.id)?d.id:a.slug;
  return {...a, href:path+'/'+encodeURIComponent(legacy)};
}

