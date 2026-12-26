// 只读 MCP。报告写入本机私有目录，不放进前台静态资源。
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { base } from './admin.mjs';
import { call } from './mcp.mjs';
import { compareRecording, courseResources, toolbarReview, recoveryReview } from '../src/admin/extensions/editorial.ts';
import { inspectPracticeLinks } from '../src/preview.ts';
const library = JSON.parse(
  await readFile(new URL('../public/learn/recordings-index.json', import.meta.url), 'utf8'),
);

async function articles(status) {
  const entries = [];
  for (let page = 1; ; page++) {
    const { results, pagination } = await call('list_article', { status, page, pageSize: 50 });
    entries.push(...results);
    if (page >= pagination.pageCount) return entries;
  }
}
const catalog = JSON.parse(await readFile(new URL('../public/learn/catalog.json', import.meta.url), 'utf8'));
const [docs, live] = await Promise.all([articles('draft'), articles('published')]);
const names = {
  cases: '创作案例',
  prompts: '提示词库',
  academy: '教程学院',
  blog: '官方博客',
  faq: '常见问题',
  help: '帮助中心',
  updates: '产品动态',
};
const published = new Set(live.map(a => a.documentId));
const original = a => a.status === 'published' && published.has(a.documentId);
const pending = docs.filter(a => !original(a));
const links = new Map(docs.map(d => [d.documentId, inspectPracticeLinks(d.body)]));
const linkCount = [...links.values()].reduce((n, item) => n + item.active, 0);
const broken = docs.filter(d => links.get(d.documentId).message);
const normalize = value =>
  String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}]/gu, '');
const title = text => String(text).replace(/[\r\n\[\]|<>]/g, ' ');
const articleLink = a =>
  '[' +
  title(a.title) +
  '](' +
  base +
  '/admin/content-manager/collection-types/api::article.article/' +
  encodeURIComponent(a.documentId) +
  ')';
function inspect(a) {
  const tips = [...toolbarReview(a), ...recoveryReview(a)];
  const warning = links.get(a.documentId).message;
  if (warning) tips.push(warning);
  const lesson = catalog.find(item => item.path === a.practicePath);
  const creative = ['academy', 'cases', 'prompts'].includes(a.section);
  const recovery = a.section === 'academy' && a.slug === 'canvas-recovery' && !a.practicePath;
  const assets = a.section === 'academy' && a.slug === 'asset-library' && !a.practicePath;
  const welcome = a.section === 'academy' && a.slug === 'first-canvas' && !a.practicePath;
  const review = a.section === 'academy' && a.slug === 'client-review' && !a.practicePath;
  const dusk = a.section === 'academy' && a.slug === 'dusk-product-series';
  if (docs.some(b => b.documentId !== a.documentId && normalize(a.title) === normalize(b.title)))
    tips.push('标题与其他文章重复');
  if (
    a.prompt &&
    docs.some(b => b.documentId !== a.documentId && normalize(a.prompt) === normalize(b.prompt))
  )
    tips.push('与其他文章共用提示词，核对用途');
  if (!a.summary?.trim()) tips.push('补摘要');
  if (a.practicePath && !lesson) tips.push('课程目录里未找到此链接');
  if (a.section === 'prompts' && !a.prompt?.trim()) tips.push('补可复制的提示词');
  if (creative && !a.practicePath && !dusk && !review && !welcome && !assets && !recovery) tips.push('选择互动课程');
  if (dusk) tips.push('在实操页复核表单、三种画幅与压缩包');
  if (recovery) tips.push('核对另存与覆盖、节点回收站和整张画布垃圾箱的区别');
  if (assets) tips.push('核对资产库归属、收藏入口、旧图取回、提示词与海报下载');
  if (welcome) tips.push('检查新建、命名、上传、保存和找回，另试文件夹与多图下载');
  if (review) tips.push('在本机演练中核对带看、客户批注与关闭分享');
  if (creative && !a.scenario) tips.push('标注创作场景');
  if (creative && !a.difficulty) tips.push('标注难度');
  if (['blog', 'cases', 'updates'].includes(a.section) && !a.cover) tips.push('选一张成品封面');
  if (
    a.slug === 'seedance-change-background' &&
    a.video?.url === '/uploads/lesson05_video_edit_a7bac52240.mp4'
  )
    tips.push('本机用配套拉花素材覆盖旧示例，迁移时核对原片、成片与录屏');
  const chapters = Array.isArray(a.chapters) ? a.chapters : [];
  const times = new Set();
  for (const [index, chapter] of chapters.entries()) {
    const label = '第 ' + (index + 1) + ' 章';
    if (
      !chapter?.title?.trim() ||
      !(Number.isFinite(chapter.seconds) && chapter.seconds >= 0) ||
      times.has(chapter.seconds)
    )
      tips.push(label + '核对标题与开始时间');
    times.add(chapter?.seconds);
    if (index && chapter?.seconds < chapters[index - 1]?.seconds)
      tips.push(label + '比前一章更早开始，请核对时间');
    if (chapter?.step != null && !lesson?.steps[chapter.step - 1])
      tips.push(label + (review || welcome || assets || recovery ? '请留空跟练步骤' : '未找到对应步骤'));
  }
  if (!a.video && !a.videoUrl) {
    const { film } = courseResources({ ...a, practicePath: a.practicePath, video: null, videoUrl: '' });
    const difference = film && compareRecording(chapters, film.chapters);
    if (difference) tips.push(difference.text);
    const recording = a.section === 'academy' && library.find(f => f.path === a.practicePath);
    if (review) tips.push('试播设计师和客户两段录屏，文章章节按设计师录屏核对');
    else if (recovery) tips.push('试播找回旧稿六章，核对确认框提示与实际操作');
    else if (assets) tips.push('试播数字资产六章，核对视频和步骤');
    else if (welcome) tips.push('试播第一张画布六章，核对章节与演练');
    else if (recording) tips.push('试播本机 ' + recording.chapters.length + ' 章录屏，检查时间与步骤');
    else if (chapters.length) tips.push('补充章节对应的教学视频');
  } else if (review || welcome || assets || recovery) tips.push('按自定义视频核对章节时间');
  if (a.section === 'cases') tips.push('按步骤复做并对照成品');
  if (a.section === 'prompts') tips.push('实测提示词，检查主体与细节');
  if (a.section === 'faq' || a.section === 'help') tips.push('对照当前界面复核操作条件');
  return tips.join('，') || '预览排版，检查步骤和链接';
}
const lines = [
  '# 灵感图谱内容审阅',
  '',
  '生成于 ' +
    new Date().toLocaleString('zh-CN') +
    '。本机 Strapi 共 ' +
    docs.length +
    ' 篇，已公开 ' +
    live.length +
    ' 篇，待审 ' +
    pending.length +
    ' 篇。内置示例单独维护。',
  '',
  '点击标题进入编辑器。先预览，再由编辑决定是否发布。自动核对覆盖标题、提示词、课程、章节、工具栏、版本恢复与节点找回的常见误解，内容准确性与复现效果需要人工检查。',
  '',
  '按前台的正文规则识别到 ' + linkCount + ' 个本机练习链接，' + broken.length + ' 篇疑有未生效的链接。仅检查正文格式，仍需试点入口和复核目标内容。',
];
if (broken.length) {
  lines.push('', '## 先核对练习入口', '');
  for (const a of broken) lines.push('- ' + articleLink(a) + '　' + links.get(a.documentId).message);
}
for (const [section, group] of [
  ['待审稿件', pending],
  ['已发布且无待审修改', docs.filter(original)],
]) {
  if (!group.length) continue;
  lines.push('', '## ' + section, '', '| 栏目 | 内容 | 建议检查 |', '| --- | --- | --- |');
  for (const a of group)
    lines.push('| ' + names[a.section] + ' | ' + articleLink(a) + ' | ' + inspect(a) + ' |');
}
const output = new URL('../.local/editorial-review.md', import.meta.url);
await mkdir(new URL('.', output), { recursive: true });
await writeFile(output, lines.join('\n') + '\n', { mode: 0o600 });
console.log(lines[2], output.pathname);
