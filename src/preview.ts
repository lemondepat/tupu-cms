import MarkdownIt from 'markdown-it';

const sections = new Map([
  ['updates', '产品动态'], ['blog', '官方博客'], ['academy', '教程学院'],
  ['help', '帮助中心'], ['faq', '常见问题'], ['cases', '创作案例'], ['prompts', '提示词库'],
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

function defaultUploadOrigins(env: NodeJS.ProcessEnv = process.env) {
  const origins = new Set(['http://localhost:1340', 'http://127.0.0.1:1340']);
  const candidates = [
    ...(env.CMS_UPLOAD_ORIGINS || '').split(','),
    env.PUBLIC_URL || '',
    env.READER_PUBLIC_URL || '',
    ...(env.CMS_ADMIN_HOSTS || '').split(',').map(h => (h.trim() ? `https://${h.trim()}` : '')),
    env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN.trim()}` : '',
  ];
  for (const item of candidates) {
    const raw = item.trim();
    if (!raw) continue;
    try { origins.add(new URL(raw).origin); } catch { /* ignore invalid env origin */ }
  }
  return [...origins];
}

export function upload(value: unknown, allowedOrigins: readonly string[] = defaultUploadOrigins()) {
  if (typeof value !== 'string') return '';
  // Strapi 的富文本编辑器会把媒体库插图写成带站点源地址的绝对路径。
  let path = value;
  for (const origin of allowedOrigins) {
    if (path.startsWith(origin + '/uploads/')) {
      path = path.slice(origin.length);
      break;
    }
  }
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
// 站内只接受读者栏目的地址，不开放后台、草稿和任意相对路径。
function readerLink(url: string) {
  return /^\/(?:academy|paths|cases|prompts|changelog|blog|help|faq)(?:\/(?!\.{1,2}(?:[/?#]|$))[a-zA-Z0-9._~-]+)?\/?(?:\?(?:topic=[a-zA-Z0-9._~-]+|q=(?:[a-zA-Z0-9._~+-]|%[0-9a-fA-F]{2})+))?(?:#step-[1-9]\d*)?$/.test(url);
}
md.validateLink = url => readerLink(url) || !!httpsUrl(url) || !!upload(url) || practice.test(url) || canvas.test(url);
md.renderer.rules.link_open = (tokens, i, options, _env, renderer) => {
  const token = tokens[i];
  const url = String(token.attrGet('href') || '');
  if (practice.test(url) || canvas.test(url)) token.attrSet('href', home + url);
  const file = upload(url);
  if (file) token.attrSet('href', file);
  if (!readerLink(url)) token.attrSet('target', '_blank');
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
  if (typeof body === 'string' && body.includes('](')) {
    for (const token of md.parse(body, {})) {
      if (token.type !== 'inline') continue;
      let line = (token.map?.[0] ?? 0) + 1;
      for (const child of token.children ?? []) {
        if (child.type === 'link_open') {
          const url = String(child.attrGet('href') || '');
          if (readerLink(url) || practice.test(url) || canvas.test(url)) active++;
        }
        if (child.type === 'softbreak' || child.type === 'hardbreak') line++;
        if (child.type === 'text' && /\]\(\s*<?\//.test(child.content)) lines.add(line);
      }
    }
  }
  const missing = [...lines];
  const message = missing.length
    ? '正文第 ' + missing.slice(0, 5).join('、') + (missing.length > 5 ? ' 等' : '') +
      ' 行附近有站内链接显示为普通文字，请核对栏目和地址。'
    : '';
  return { active, missing, message };
}

type PreviewArticle = LearningFields & {
  documentId?: string; title?: string; summary?: string; section?: string; body?: string; readerData?: unknown;
  cover?: { url?: string; alternativeText?: string }; video?: { url?: string }; videoUrl?: string;
  practiceTitle?: string; practicePath?: string; canvasPath?: string;
};

function hero(article: PreviewArticle) {
  const poster = upload(article.cover?.url);
  const local = upload(article.video?.url);
  const src = local || httpsUrl(article.videoUrl);
  const course = practice.test(article.practicePath) ? article.practicePath : '';
  const example = canvas.test(article.canvasPath) ? article.canvasPath : '';
  if (!src && !poster && !course && !example) return '';

  const media = src
    ? `<video controls playsinline preload="${local ? 'metadata' : 'none'}" aria-label="教学视频"
        src="${escape(src)}"${poster ? ` poster="${escape(poster)}"` : ''}>当前浏览器不支持视频播放。</video>`
    : poster ? `<img src="${escape(poster)}" alt="${escape(article.cover?.alternativeText)}">` : '';
  const start = course && `<a class="btn primary" href="${home}${course}" target="_blank" rel="noopener noreferrer">开始练习
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`;
  const view = example && `<a class="btn" href="${home}${example}" target="_blank" rel="noopener noreferrer">查看示例画布</a>`;
  const actions = (course || example) && `<aside aria-label="实操入口">
    <div class="caption">${course ? '互动课程' : '示例画布'}</div>
    ${course && article.practiceTitle ? `<strong>${escape(article.practiceTitle)}</strong>` : ''}
    ${course && '<p class="requirement">请在电脑上登录已开通互动课程的账号。</p>'}
    <div class="actions">${start}${view}</div>
  </aside>`;
  return `<div class="hero${media && actions ? ' split' : ''}">${media}${actions}</div>`;
}

function renderChapter({ title, seconds, step }: Chapter) {
  const time = Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2,'0');
  return `<li><time datetime="PT${seconds}S">${time}</time>${escape(title)}${step ? `<small>跟练第 ${step} 步</small>` : ''}</li>`;
}

const validNonce = (nonce: unknown): nonce is string => typeof nonce === 'string' && /^[a-zA-Z0-9+/]{24}$/.test(nonce);
export function previewPolicy(nonce?: string) {
  const script = validNonce(nonce) ? "script-src 'nonce-" + nonce + "'; " : '';
  return "default-src 'none'; "+script+"style-src 'unsafe-inline'; img-src 'self'; media-src 'self' https:; base-uri 'none'; form-action 'none'";
}

export function renderPreview(article: PreviewArticle, nonce?: string): string {
  const title = escape(article.title) || '未命名文章';
  const links = inspectPracticeLinks(article.body);
  const isPath = article.section === 'academy' && (article.readerData as { kind?: unknown })?.kind === 'path';
  const section = isPath ? '学习路径' : sections.get(article.section) || '文章';
  const { scenario, difficulty, prompt, chapters } = learningFields(article);
  const canSeek = validNonce(nonce) && chapters.length && (upload(article.video?.url) || httpsUrl(article.videoUrl));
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
  ${hero(article)}
  ${chapters.length ? `<h2>视频章节</h2><ol class="chapters">${chapters.map(renderChapter).join('')}</ol>` : ''}
  ${prompt ? `<h2>可复制提示词</h2><pre class="prompt">${escape(prompt)}</pre>` : ''}
  <div class="body">${md.render(typeof article.body === 'string' ? article.body : '')}</div>
</article></main>
${canSeek ? '<script nonce="' + nonce + '">' + chapterScript + '</script>' : ''}
</body></html>`;
}

// 脚本仅使用页面上已转义的章节信息，不拼接编辑者输入。
const chapterScript = `
// Author preview only. The document still has readable timestamps when scripting is unavailable.
(() => {
  const video = document.querySelector('.hero video');
  const list = document.querySelector('ol.chapters');
  if (!video || !list) return;
  const status = document.createElement('p');
  status.className = 'caption chapter-status';
  status.setAttribute('role', 'status');
  list.before(status);
  let last = -2;
  const rows = Array.from(list.children).map((node, i) => {
    const seconds = Number(node.querySelector('time').dateTime.slice(2, -1));
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...node.childNodes);
    node.classList.add('cue');
    node.append(button);
    const title = Array.from(button.childNodes)
      .filter(n => n.nodeType === Node.TEXT_NODE)
      .map(n => n.textContent)
      .join('');
    button.addEventListener('click', () => {
      if (video.error) return;
      video.pause();
      // Preserve fractional starts and never play or fetch third-party video without user input.
      if (video.readyState === 0) {
        video.addEventListener(
          'loadedmetadata',
          () => {
            if (seconds < video.duration) video.currentTime = seconds;
          },
          { once: true },
        );
        video.load();
      } else video.currentTime = seconds;
      video.focus({ preventScroll: true });
      video.scrollIntoView({ block: 'center' });
      update();
    });
    return { seconds, button, title, number: i + 1 };
  });
  function update() {
    if (video.error) {
      status.textContent = '暂时无法试播，请检查视频文件或地址。';
      for (const row of rows) row.button.disabled = true;
      return;
    }
    let now = -1;
    const bad = [];
    for (const [i, row] of rows.entries()) {
      const { seconds, button } = row;
      const past = Number.isFinite(video.duration) && seconds >= video.duration;
      button.disabled = past;
      if (past) bad.push(row.number);
      if (!past && seconds <= video.currentTime + 0.02) now = i;
    }
    if (now !== last) {
      if (last >= 0) rows[last].button.removeAttribute('aria-current');
      if (now >= 0) rows[now].button.setAttribute('aria-current', 'true');
      last = now;
    }
    const hint = bad.length
      ? '第 ' + bad.join('、') + ' 章超出视频时长，请在编辑器中调整起点。'
      : '点击章节可暂停并定位，便于核对画面和跟练步骤。';
    const message = now >= 0 ? '第 ' + (now + 1) + ' 章 · ' + rows[now].title + '　' + hint : hint;
    if (status.textContent !== message) status.textContent = message;
  }
  for (const type of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'error'])
    video.addEventListener(type, update);
  update();
})();
`;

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
.brand::before { content:""; width:25px; height:25px; background:url(/tupu-logo.svg) center/contain no-repeat }
@media (prefers-color-scheme:dark) { .brand::before { background-color:#fff; background-size:82%; border-radius:6px } }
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
