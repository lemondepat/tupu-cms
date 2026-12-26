import MarkdownIt from 'markdown-it';

const sections = new Map([
  ['updates', '产品动态'], ['blog', '官方博客'], ['academy', '教程学院'],
  ['help', '帮助中心'], ['faq', '常见问题'], ['cases', '创作案例'], ['prompts', '提示词资源'],
]);
const levels = new Map([['beginner','初级'], ['intermediate','进阶'], ['professional','专业']]);
type Chapter = { seconds: number; title: string; step?: number };
export type LearningFields = {
  scenario?: string; prompt?: string; difficulty?: string; chapters?: unknown;
};

// 只保留读者可见数据。Strapi 的 JSON 字段可能来自表单字符串或 MCP 数组。
export function chaptersOf(value: unknown): Chapter[] | null {
  if (value == null || value === '') return [];
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return null; }
  }
  if (!Array.isArray(value)) return null;
  const rows: Chapter[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') return null;
    const { seconds, title, step } = item;
    if (!Number.isFinite(seconds) || seconds < 0 || typeof title !== 'string' || !title.trim()) return null;
    if (step != null && (!Number.isSafeInteger(step) || step < 1)) return null;
    rows.push({ seconds, title: title.trim(), ...(step == null ? {} : { step }) });
  }
  return rows.sort((a,b) => a.seconds - b.seconds);
}

export function learningFields(article: LearningFields) {
  return {
    scenario: article.scenario?.trim() || '',
    prompt: article.prompt || '',
    difficulty: levels.get(article.difficulty) || '',
    chapters: chaptersOf(article.chapters) || [],
  };
}
export const practice = /^\/app\/practice\/[a-z0-9-]+\/[a-z0-9-]+$/;
export const canvas = /^\/preview\/[a-zA-Z0-9_-]+$/;
const home = 'https://tupu.design';
export const md = new MarkdownIt({ html: false, breaks: true });
const escape = (value: unknown) => md.utils.escapeHtml(typeof value === 'string' ? value : '');

export function httpsUrl(value: unknown) {
  if (typeof value !== 'string' || !/^https:\/\/[^/\s\\]/i.test(value) || /[\s\\]/.test(value)) return '';
  try {
    const url = new URL(value);
    return url.username || url.password ? '' : url.href;
  } catch {
    return '';
  }
}

export function upload(value: unknown) {
  if (typeof value !== 'string') return '';
  // Strapi 的富文本编辑器把媒体库插图写成本机绝对地址。
  const path = value.replace(/^http:\/\/(?:localhost|127\.0\.0\.1):1337(?=\/uploads\/)/, '');
  if (!path.startsWith('/uploads/')) return '';
  try {
    const file = decodeURIComponent(path.slice('/uploads/'.length));
    if (!file || file.startsWith('.') || /[\\/?#%\x00-\x1f]/.test(file)) return '';
    return '/uploads/' + encodeURIComponent(file);
  } catch {
    return '';
  }
}

// 正文禁用原始 HTML。外链只在读者点击后打开，插图仅从本地媒体库加载。
const exercises = {
  toolbar: [
    ['/academy/course-whatsnew-toolbar-custom?drill=1', '练习图片工具栏'],
    ['/academy/course-whatsnew-toolbar-custom?drill=1&barfilm=1', '看普通画布裁图'],
    ['/academy/course-whatsnew-toolbar-custom?drill=1&step=7', '交一张菜单方图'],
  ],
  cat: [
    ['/academy/course-basics-image-i2i?drill=1','练习橘猫换光'],
    ['/academy/course-basics-image-i2i?drill=1&catfilm=1','看猫咖实录'],
    ['/learn/image-editor/?project=cat','校对橱窗图'],
  ],
  facade: [
    ['/academy/course-design-color-hd?drill=1','试调色和验尺寸'],
    ['/academy/course-design-color-hd?drill=1&gradefilm=1','看调色实录'],
    ['/learn/image-editor/?project=facade','打开建筑编辑器'],
  ],
  table: [
    ['/academy/course-design-inpaint-refine?drill=1','试圈水瓶和长影'],
    ['/academy/course-design-inpaint-refine?drill=1&boardfilm=1','看画板实录'],
    ['/learn/sketch-board/?sheet=table','打开早餐画板'],
  ],
  citrus:[
    ['/academy/course-design-poster-layout?drill=1','试排香水海报'],
    ['/academy/course-design-poster-layout?drill=1&typefilm=1','看白底实录'],
    ['/learn/image-editor/?project=citrus','打开香水编辑器'],
  ],
  depth: [
    ['/academy/course-design-image-layers?drill=1','试做图文穿插'],
    ['/academy/course-design-image-layers?drill=1&studio=1','看编辑实录'],
    ['/learn/image-editor/?project=depth','打开音箱编辑器'],
  ],
  frames: [
    ['/academy/course-basics-video-frames?drill=1','试做首尾帧'],
    ['/academy/course-basics-video-frames?drill=1&step=15','打开提帧台'],
    ['/academy/course-basics-video-frames?drill=1&extract=1','看下一镜演示'],
  ],
  sketch: [['/academy/course-design-sketch-board?drill=1','试做台灯草图'],['/learn/sketch-board/','打开本机画板']],
  split: [['/academy/course-whatsnew-layer-split?drill=1','试做海报分层'],['/academy/course-whatsnew-layer-split?drill=1&step=9','试做邀请卡']],
  alpha: [['/academy/course-whatsnew-transparent-png?drill=1','试做透明素材'],['/academy/course-whatsnew-transparent-png?drill=1&inspect=1','检查透明度']],
  recovery:[['/academy/canvas-recovery','试做找回旧稿'],['/academy/canvas-recovery?watch=1','看找回旧稿实录'],['/academy/canvas-recovery?drill=1&case=compare','制作两版对照图']],
  assets:[['/academy/asset-library','试做跨画布取图'],['/academy/asset-library?watch=1','看数字资产实录'],['/academy/asset-library?drill=1&poster=1','排版周末海报']],
  welcome:[['/academy/first-canvas','试做第一张画布'],['/academy/first-canvas?watch=1','看新手实录']],
  review:[['/academy/client-review','试做客户演示'],['/academy/client-review?watch=guest','看客户视角']],
  proof: [
    ['/academy/course-basics-prompt-models?drill=1','试做香水选稿'],
    ['/academy/course-basics-prompt-models?drill=1&gallery=1','看历史选稿演示'],
  ],
  pitch: [['/academy/course-basics-inspire-agent?drill=1','试做音箱提案']],
  agent: [['/academy/course-whatsnew-agent-v2?drill=1','试查素材引用']],
  voice: [['/academy/course-basics-video-edit-audio?drill=1','试做短片配音']],
  dusk: [['/academy/dusk-product-series','打开本机套图练习']],
  bloom: [['/learn/image-editor/','打开本机编辑器']],
  speaker: [
    ['/academy/course-basics-multi-ref?drill=1','练习参考图分工'],
    ['/learn/image-editor/?project=speaker','试做音箱海报'],
  ],
  lamp: [['/academy/course-whatsnew-3d-parts-recolor?drill=1','试做台灯配色']],
};
const localExercises = new Set([
  ...Array.from({length:6},(_,i)=>'/academy/canvas-recovery?drill=1&step='+(i+1)),
  ...Array.from({length:6},(_,i)=>'/academy/canvas-recovery?watch=1&step='+(i+1)),
  ...['node','canvas','busy','late'].map(c=>'/academy/canvas-recovery?drill=1&case='+c),
  ...Array.from({length:6},(_,i)=>'/academy/asset-library?drill=1&step='+(i+1)),
  ...Array.from({length:6},(_,i)=>'/academy/asset-library?watch=1&step='+(i+1)),
  '/academy/asset-library?drill=1&past=1',
  '/academy/asset-library?drill=1&find=1',
  ...Array.from({length:6},(_,i)=>'/academy/first-canvas?drill=1&step='+(i+1)),
  ...Array.from({length:6},(_,i)=>'/academy/first-canvas?watch=1&step='+(i+1)),
  '/academy/first-canvas?drill=1&folder=1',
  '/academy/first-canvas?drill=1&pair=1',
  '/academy/first-canvas?drill=1&twins=1',
  ...Array.from({length:7},(_,i)=>'/academy/course-whatsnew-toolbar-custom?drill=1&step='+(i+1)),
  ...Array.from({length:7},(_,i)=>'/academy/course-whatsnew-toolbar-custom?drill=1&barfilm=1&chapter='+(i+1)),
  ...Array.from({length:18},(_,i)=>'/academy/course-basics-image-i2i?drill=1&step='+(i+1)),
  ...Array.from({length:9},(_,i)=>'/academy/course-basics-image-i2i?drill=1&catfilm=1&chapter='+(i+1)),
  '/learn/image-editor/?project=cat&time=day',
  '/learn/image-editor/?project=cat&time=night',
  ...Array.from({length:14},(_,i)=>'/academy/course-design-color-hd?drill=1&step='+(i+1)),
  ...Array.from({length:9},(_,i)=>'/academy/course-design-color-hd?drill=1&gradefilm=1&chapter='+(i+1)),
  ...Object.values(exercises).flat().map(([url])=>url),
  ...Array.from({length:14},(_,i)=>'/academy/course-design-inpaint-refine?drill=1&step='+(i+1)),
  ...Array.from({length:9},(_,i)=>'/academy/course-design-inpaint-refine?drill=1&boardfilm=1&chapter='+(i+1)),
  ...[5,7,10,11,12,13,14].map(n=>'/academy/course-design-poster-layout?drill=1&step='+n),
  ...[6,7,8,9].map(n=>'/academy/course-design-poster-layout?drill=1&typefilm=1&chapter='+n),
  ...[6,8,9,11,13].map(n=>'/academy/course-design-image-layers?drill=1&step='+n),
  '/academy/course-basics-video-frames?drill=1&step=6',
  '/academy/course-basics-video-frames?drill=1&step=10',
  '/academy/course-basics-video-frames?drill=1&step=12',
  '/learn/sketch-board/?sheet=trace',
  '/learn/sketch-board/?sheet=blank',
  '/learn/sketch-board/?sheet=photo',
]);
function exerciseLinks(article: any, course:string){
  const choices = new Map([
    ['/app/practice/tupu-whats-new/whatsnew-toolbar-custom', exercises.toolbar],
    ['/app/practice/tupu-basics/basics-image-i2i',exercises.cat],
    ['/app/practice/tupu-commercial-design/design-color-hd',exercises.facade],
    ['/app/practice/tupu-commercial-design/design-inpaint-refine',exercises.table],
    ['/app/practice/tupu-commercial-design/design-poster-layout',exercises.citrus],
    ['/app/practice/tupu-commercial-design/design-image-layers',exercises.depth],
    ['/app/practice/tupu-basics/basics-video-frames',exercises.frames],
    ['/app/practice/tupu-commercial-design/design-sketch-board',exercises.sketch],
    ['/app/practice/tupu-whats-new/whatsnew-layer-split',exercises.split],
    ['/app/practice/tupu-whats-new/whatsnew-transparent-png',exercises.alpha],
    ['/app/practice/tupu-basics/basics-prompt-models',exercises.proof],
    ['/app/practice/tupu-basics/basics-inspire-agent',exercises.pitch],
    ['/app/practice/tupu-whats-new/whatsnew-agent-v2',exercises.agent],
    ['/app/practice/tupu-basics/basics-video-edit-audio',exercises.voice],
    ['/app/practice/tupu-basics/basics-multi-ref',exercises.speaker],
    ['/app/practice/tupu-whats-new/whatsnew-image-editor',exercises.bloom],
    ['/app/practice/tupu-whats-new/whatsnew-3d-parts-recolor',exercises.lamp],
  ]);
  if(article.section!=='academy'&&article.section!=='cases')return '';
  const selected=article.section==='academy'&&article.slug==='canvas-recovery'&&!article.practicePath
    ? exercises.recovery : article.section==='academy'&&article.slug==='asset-library'&&!article.practicePath
    ? exercises.assets : article.section==='academy'&&article.slug==='first-canvas'&&!article.practicePath
    ? exercises.welcome : article.section==='academy'&&article.slug==='client-review'&&!article.practicePath 
    ? exercises.review : article.section==='academy'&&article.slug==='dusk-product-series'?exercises.dusk:choices.get(course);
  return (selected||[]).map(([href,title])=>'<a class="btn" href="'+escape(href)+'" target="_blank" rel="noopener noreferrer">'+title+'</a>').join('');
}
const coursePages = new Set([
  "/academy/course-whatsnew-layer-split",
  "/academy/course-whatsnew-image-editor",
  "/academy/course-whatsnew-agent-v2",
  "/academy/course-whatsnew-toolbar-custom",
  "/academy/course-whatsnew-seedance-video-edit",
  "/academy/course-whatsnew-3d-parts-recolor",
  "/academy/course-whatsnew-transparent-png",
  "/academy/course-basics-image-i2i",
  "/academy/course-basics-prompt-models",
  "/academy/course-basics-video-frames",
  "/academy/course-basics-multi-ref",
  "/academy/course-basics-video-edit-audio",
  "/academy/course-basics-inspire-agent",
  "/academy/course-design-sketch-board",
  "/academy/course-design-inpaint-refine",
  "/academy/course-design-color-hd",
  "/academy/course-design-image-layers",
  "/academy/course-design-poster-layout"
]);
const readerLink = (url: string) => coursePages.has(url) ||
  /^\/academy\/(?:entry|company|market)-[a-z0-9-]+-lab$/.test(url) ||
  /^\/(?:help|faq|blog|cases|prompts|paths)(?:\/[a-z0-9-]+|\?topic=[a-z0-9-]+)?$/.test(url);
md.validateLink = (url) => readerLink(url) || localExercises.has(url) || !!httpsUrl(url) || !!upload(url) || practice.test(url) || canvas.test(url);
md.renderer.rules.link_open = (tokens, i, options, _env, renderer) => {
  const token = tokens[i];
  const url = String(token.attrGet('href') || '');
  if (practice.test(url) || canvas.test(url)) token.attrSet('href', home + url);
  if (!readerLink(url) && !localExercises.has(url)) token.attrSet('target', '_blank');
  token.attrSet('rel', 'noopener noreferrer');
  return renderer.renderToken(tokens, i, options);
};
md.renderer.rules.image = (tokens, i) => {
  const src = upload(tokens[i].attrGet('src'));
  const alt = escape(tokens[i].content);
  return src ? `<img loading="lazy" src="${escape(src)}" alt="${alt}">` : alt;
};

// Use the reader's parser. A rejected Markdown link remains plain text. Code
// examples aren't links, and checking local paths must never visit any URL.
export function inspectPracticeLinks(body: unknown) {
  let active = 0;
  const lines = new Set<number>();
  if (typeof body === 'string' && /\/(?:academy|learn)\//.test(body)) {
    for (const token of md.parse(body, {})) {
      if (token.type !== 'inline') continue;
      let line = (token.map?.[0] ?? 0) + 1;
      for (const child of token.children ?? []) {
        if (child.type === 'link_open' && localExercises.has(String(child.attrGet('href') || ''))) active++;
        if (child.type === 'softbreak' || child.type === 'hardbreak') line++;
        if (child.type === 'text' && /\]\(\s*<?\/(?:academy|learn)\//.test(child.content)) lines.add(line);
      }
    }
  }
  const missing = [...lines];
  const message = missing.length
    ? '正文第 ' + missing.slice(0, 5).join('、') + (missing.length > 5 ? ' 等' : '') +
      ' 行附近有练习链接显示为普通文字，请核对课程地址、步骤和章号。'
    : '';
  return { active, missing, message };
}

type Recording = { path:string; url:string; poster?:string; captions?:string; chapters:Chapter[] };
function hero(article: any, film?:Recording) {
  const still = film?.poster;
  const poster = upload(article.cover?.url) || (still && (still===film?.url.replace(/\.mp4$/,'.jpg') || still==='/learn/media/latte-after.jpg') ? still : '');
  const local = upload(article.video?.url);
  const src = local || httpsUrl(article.videoUrl) || film?.url;
  const subtitles = film?.captions && film.captions===film.url.replace(/\.mp4$/,'.zh-CN.vtt') ?
    '<track kind="captions" src="'+escape(film.captions)+'" srclang="zh-CN" label="简体中文" default>' : '';
  const course = practice.test(article.practicePath) ? article.practicePath : '';
  const example = canvas.test(article.canvasPath) ? article.canvasPath : '';
  const exercise = exerciseLinks(article,course);
  if (!src && !poster && !course && !example && !exercise) return '';

  const media = src
    ? `<video controls playsinline preload="${local || film ? 'metadata' : 'none'}" aria-label="教学视频"
        src="${escape(src)}"${poster ? ` poster="${escape(poster)}"` : ''}>${subtitles}当前浏览器不支持视频播放。</video>`
    : poster ? `<img src="${escape(poster)}" alt="${escape(article.cover.alternativeText)}">` : '';
  const start = course && `<a class="btn primary" href="${home}${course}" target="_blank" rel="noopener noreferrer">开始练习
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`;
  const view = example && `<a class="btn" href="${home}${example}" target="_blank" rel="noopener noreferrer">查看示例画布</a>`;
  const actions = (course || example || exercise) && `<aside aria-label="实操入口">
    <div class="caption">${course ? '互动课程' : exercise ? '免登录实操':'示例画布'}</div>
    ${course && article.practiceTitle ? `<strong>${escape(article.practiceTitle)}</strong>` : ''}
    ${course && '<p class="requirement">请在电脑上登录已开通互动课程的账号。</p>'}
    ${film ? '<p class="caption">当前使用学院本机录屏，上传新视频后请核对章节。</p>' : ''}
    <div class="actions">${exercise}${start}${view}</div>
  </aside>`;
  return `<div class="hero${media && actions ? ' split' : ''}">${media}${actions}</div>`;
}

function renderChapter({ title, seconds, step }: Chapter) {
  const time = Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2,'0');
  return `<li><time datetime="PT${seconds}S">${time}</time>${escape(title)}${step ? `<small>跟练第 ${step} 步</small>` : ''}</li>`;
}

export function previewPolicy(nonce?:string) {
  const script=nonce && /^[a-zA-Z0-9+/]{24}$/.test(nonce) ? "script-src 'nonce-"+nonce+"'; " : '';
  return "default-src 'none'; "+script+"style-src 'unsafe-inline'; img-src 'self'; media-src 'self' https:; base-uri 'none'; form-action 'none'";
}

export function localGuideFor(slug: unknown) {
  if (slug === 'client-review') return 'review-host';
  if (slug === 'first-canvas') return 'welcome-studio';
  if (slug === 'canvas-recovery') return 'recovery-studio';
  if (slug === 'asset-library') return 'library-studio';
}

export function renderPreview(article: any, inventory: Recording[]=[], nonce?:string): string {
  const title = escape(article.title) || '未命名文章';
  const links = inspectPracticeLinks(article.body);
  const section = sections.get(article.section) || '文章';
  const { scenario, difficulty, prompt, chapters:customChapters } = learningFields(article);
  const localGuide = !article.practicePath && localGuideFor(article.slug);
  const guidePath = '/academy/' + article.slug;
  const film = article.section === 'academy' && !article.video?.url && !article.videoUrl && Array.isArray(inventory)
    ? localGuide ? {
        path:guidePath, url:'/learn/kits/'+localGuide+'.mp4',
        captions:'/learn/kits/'+localGuide+'.zh-CN.vtt',poster:'/learn/kits/'+localGuide+'.jpg',
        chapters:inventory.find(item=>item.path===guidePath)?.chapters||[]
      } : practice.test(article.practicePath)
        ? inventory.find(item=>item.path===article.practicePath && /^\/learn\/recordings\/[a-z0-9-]+\.mp4$/.test(item.url))
        : undefined
    : undefined;
  const chapters = customChapters.length ? customChapters : chaptersOf(film?.chapters) || [];
  const meta = [scenario, difficulty].filter(Boolean).join(' · ');
  return `<!doctype html>
<html lang="zh-CN" data-skin="liquid">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="${previewPolicy(nonce)}">
<title>${title} · 草稿预览 · 灵感图谱</title>
<style>${styles}</style>
</head>
<body>
<header><div class="bar">
  <span class="brand">灵感图谱</span>
  <span class="section">${section}</span>
  <span class="badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>草稿预览</span>
</div></header>
<main><article>
  <h1>${title}</h1>
  ${links.message ? `<p role="status" class="summary"><strong>发布前检查</strong> ${escape(links.message)}</p>` : ''}
  ${meta ? `<p class="caption">${escape(meta)}</p>` : ''}
  ${article.summary ? `<p class="summary">${escape(article.summary)}</p>` : ''}
  ${hero(article,film)}
  ${chapters.length ? `<h2>视频章节</h2><ol class="chapters">${chapters.map(renderChapter).join('')}</ol>` : ''}
  ${prompt ? `<h2>可复制提示词</h2><pre class="prompt">${escape(prompt)}</pre>` : ''}
  <div class="body">${md.render(typeof article.body === 'string' ? article.body : '')}</div>
</article></main>
${nonce && chapters.length ? '<script nonce="' + escape(nonce) + '" src="/learn/preview-chapters.js"></script>' : ''}
</body></html>`;
}

// 与灵感图谱 skin-liquid.css 的两套石墨银色板及公共控件保持一致。
const styles = `
:root {
  color-scheme:light; --lg-k:1; --bg:#d7d9de; --surface:#f5f5f6; --surface-2:#e9eaed;
  --tx-hi:#101216; --tx:#34373d; --tx-lo:#484c54; --line:rgba(18,21,29,.13);
  --accent:#101216; --on-accent:#f5f5f6; --glass:rgba(245,245,246,.78);
  --shadow-card:0 1px 2px rgba(32,34,38,.05),0 12px 30px -18px rgba(32,34,38,.28);
  --lg-ambient:radial-gradient(50% 42% at 10% 0%,rgba(245,245,246,.65),transparent 70%),
    radial-gradient(34% 32% at 92% 10%,rgba(147,152,162,.22),transparent 70%);
}
@media (prefers-color-scheme:dark) {
  :root {
    color-scheme:dark; --bg:#101216; --surface:#34373d; --surface-2:#42464e;
    --tx-hi:#f0f2f7; --tx:#e0e2e8; --tx-lo:#d1d4dc; --line:rgba(255,255,255,.15);
    --accent:#f0f2f7; --on-accent:#101216; --glass:rgba(52,55,61,.8);
    --shadow-card:inset 0 1px 0 rgba(255,255,255,.09),0 12px 32px -18px rgba(0,0,0,.8);
    --lg-ambient:radial-gradient(50% 40% at 12% 0%,rgba(147,152,162,.16),transparent 70%),
      radial-gradient(40% 35% at 95% 20%,rgba(205,208,215,.08),transparent 70%);
  }
}
@supports (corner-shape:superellipse(1.5)) {
  :root { --lg-k:1.3 }
  article,aside,.btn,pre,img,video { corner-shape:superellipse(1.5) }
}
* { box-sizing:border-box }
body {
  margin:0; min-height:100vh; color:var(--tx); background:var(--lg-ambient),var(--bg);
  font:16px/1.8 -apple-system,BlinkMacSystemFont,"Segoe UI Variable Text","Segoe UI","PingFang SC",
    "HarmonyOS Sans SC","Microsoft YaHei UI","Microsoft YaHei","Noto Sans SC",sans-serif;
  font-variant-numeric:tabular-nums; overflow-wrap:anywhere;
}
header { position:sticky; top:0; z-index:1; background:var(--glass); border-bottom:1px solid var(--line); backdrop-filter:blur(22px) }
@media (prefers-reduced-transparency:reduce) { header { background:var(--surface); backdrop-filter:none } }
.bar,.brand,.badge,.btn,.actions { display:flex; align-items:center; gap:8px }
.bar { height:60px; max-width:1100px; margin:auto; padding-inline:24px; font-size:14px; color:var(--tx-lo) }
.brand { color:var(--tx-hi); font-weight:650; font-size:16px }
.brand::before { content:""; width:38px; height:23px; background:currentColor; mask:url(/tupu-logo.svg) center/contain no-repeat }
.section { padding-left:16px; margin-left:8px; border-left:1px solid var(--line); line-height:1.2 }
.badge { margin-left:auto; border:1px solid var(--line); border-radius:999px; font-size:12px; padding:3px 10px; gap:5px }
svg { width:1.15em; height:1.15em; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round }
main { max-width:980px; margin:clamp(16px,4vw,48px) auto 72px; padding-inline:20px }
article { border-radius:calc(26px * var(--lg-k)); padding:clamp(22px,5vw,56px); background:var(--surface); box-shadow:var(--shadow-card) }
h1,h2,h3,h4,h5,h6,strong { color:var(--tx-hi); line-height:1.4 }
h1 { font-size:clamp(26px,4vw,38px); margin:0; text-wrap:balance }
.summary { margin:14px 0 0; color:var(--tx-lo); font-size:clamp(16px,2vw,18px) }
.hero { display:grid; gap:16px; margin-top:28px; grid-template-columns:minmax(0,1fr) }
.hero > :is(video,img) { display:block; width:100%; max-height:60vh; border-radius:calc(18px * var(--lg-k)); object-fit:contain; background:#101216 }
video { aspect-ratio:16/9 }
aside { background:var(--surface-2); border-radius:calc(18px * var(--lg-k)); padding:20px; display:flex; flex-wrap:wrap; align-items:center; gap:12px }
.requirement { margin:0; font-size:13px; line-height:1.6; color:var(--tx-lo) }
.caption { font-size:13px; color:var(--tx-lo) }
.chapters { list-style:none; padding:0 }
.chapters li { display:flex; gap:14px; padding-block:8px; border-bottom:1px solid var(--line) }
.chapters .cue {padding:3px 0}
.chapters button {display:flex;align-items:center;gap:12px;width:100%;font:inherit;text-align:left;color:inherit;cursor:pointer;padding:9px 12px;background:none;border:0;border-radius:10px}
.chapters button:hover,.chapters button[aria-current] {background:var(--surface-2);color:var(--tx-hi)}
.chapters button[aria-current] {font-weight:600;box-shadow:inset 3px 0 var(--accent)}
.chapters button:disabled {opacity:.56;cursor:default}
.chapters time { color:var(--tx-lo); font-variant-numeric:tabular-nums }
.chapters small { margin-left:auto; flex-shrink:0; color:var(--tx-lo) }
.prompt { white-space:pre-wrap; user-select:all }
h2 { font-size:21px; margin:26px 0 12px }
.actions { margin-left:auto; flex-wrap:wrap }
.btn { border:1px solid var(--line); border-radius:calc(12px * var(--lg-k)); padding:6px 16px; min-height:44px; justify-content:center; text-decoration:none; color:var(--tx-hi); font-size:14px; font-weight:600 }
.primary { background:var(--accent); color:var(--on-accent); border-color:transparent }
.btn:hover { opacity:.84 }
:focus-visible { outline:2px solid var(--tx-lo); outline-offset:4px }
@media (prefers-reduced-motion:no-preference) { .btn { transition:scale .15s ease,opacity .15s ease } .btn:active { scale:1.05 } }
@media (min-width:800px) {
  .split { grid-template-columns:minmax(0,1fr) 220px }
  .split aside { flex-flow:column; align-items:stretch; justify-content:center; padding:24px }
  .split strong { font-size:20px }
  .split .actions { margin:12px 0 0; flex-direction:column; align-items:stretch }
}
.body:not(:empty) { margin-top:32px; border-top:1px solid var(--line); padding-top:28px }
.body > :first-child { margin-top:0 }
.body > :last-child { margin-bottom:0 }
.body h1,.body h2 { font-size:24px }
.body h3 { font-size:20px }
.body :is(ul,ol) { padding-inline-start:1.5em }
.body li + li { margin-top:.5em }
.body a { color:var(--tx-hi); text-underline-offset:4px }
.body img { max-width:100%; border-radius:calc(14px * var(--lg-k)) }
blockquote { margin-inline:0; padding-left:16px; border-left:3px solid var(--line); color:var(--tx-lo) }
code,pre { font:14px/1.65 "JetBrains Mono",ui-monospace,monospace; background:var(--surface-2) }
pre { padding:16px; overflow:auto; border-radius:calc(14px * var(--lg-k)) }
table { display:block; overflow:auto; border-collapse:collapse }
th,td { padding:8px 12px; border:1px solid var(--line) }
@media (max-width:600px) {
  .bar { padding-inline:14px; height:56px }
  .section { padding-left:8px; margin-left:0; font-size:13px }
  main { padding-inline:10px }
  article { padding:22px 16px; border-radius:calc(16px * var(--lg-k)) }
  aside { padding:16px }
  .actions { width:100% }
  .btn { flex:1 0 auto; padding-inline:10px }
  .hero { gap:10px; margin-top:20px }
}
`;
