// Read local draft links via MCP, then open only their public classroom targets.
// The browser receives neither credentials nor private previews.
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { base } from './admin.mjs';
import { call } from './mcp.mjs';
import { practiceTargets, expectedChapter } from './practice-targets.mjs';

if (base !== 'http://127.0.0.1:1337') throw Error('仅检查本机 CMS。');
const articles = [];
for (let page = 1; ; page++) {
  const { results, pagination } = await call('list_article', { status: 'draft', pageSize: 50, page });
  articles.push(...results);
  if (page >= pagination.pageCount) break;
}
const { count, targets, warnings } = practiceTargets(articles);
const urls = [...targets.keys()].sort();
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
});
async function verify(context, href) {
  const page = await context.newPage();
  const problems = new Set();
  page.setDefaultTimeout(8000);
  page.on('pageerror', () => problems.add('脚本异常'));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.add('资源 HTTP ' + r.status());
  });
  await page.routeWebSocket('**/*', (s) => s.close());
  await page.route('**/*', (r) => {
    const req = r.request();
    if (req.method() === 'GET' && req.url().startsWith(base + '/')) return r.continue();
    problems.add('已拦截外部或非只读请求');
    return r.abort();
  });
  const chapter = expectedChapter(href);
  let clock;
  try {
    const res = await page.goto(base + href);
    if (res?.status() !== 200) problems.add('入口未成功返回');
    await page.waitForFunction(() =>
      location.pathname.startsWith('/academy/')
        ? document.querySelector('main')?.innerText.length > 45
        : document.body.innerText.length > 70 || document.querySelector('canvas'),
    );
    if (chapter) {
      const video = page.locator('.walkthrough video');
      await video.waitFor();
      const file = await video.getAttribute('src');
      if (/^\/learn\/(?:kits|recordings)\/[a-z0-9-]+\.mp4$/.test(file)) {
        const index = JSON.parse(
          await readFile(new URL('../public' + file.replace('.mp4', '.json'), import.meta.url), 'utf8'),
        );
        const cue = index[chapter - 1];
        if (!cue) problems.add('录屏缺少对应章');
        else {
          await page.waitForFunction((sec) => {
            const v = document.querySelector('.walkthrough video');
            return v?.readyState >= 2 && v.paused && !v.seeking && Math.abs(v.currentTime - sec) < 0.07;
          }, cue.seconds);
          clock = cue.seconds;
          const current = page.locator('.film-index button[aria-current=true]');
          if (!(await current.textContent())?.includes(cue.title))
            problems.add('章名与本机录屏不同，请核对改名');
        }
      } else problems.add('需人工核对自定义视频');
    }
    await page.evaluate(() =>
      document.fonts.ready.then(
        () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
      ),
    );
    const checks = await page.evaluate(() => ({
      missing:
        /找不到这篇|内容不存在|内容已下架|暂时无法载入内容|页面不存在|部分内容暂时无法加载|还没有这篇/.test(
          document.body.innerText,
        ),
      wide:
        document.documentElement.scrollWidth > innerWidth + 1 ||
        Array.from(document.querySelectorAll('main article')).some(
          (el) => el.scrollWidth > el.clientWidth + 1,
        ),
    }));
    if (checks.missing) problems.add('没有显示可用内容');
    if (checks.wide) problems.add('页面超宽');
    if (page.url() !== base + href) problems.add('地址变化');
  } catch (e) {
    problems.add(e.name === 'TimeoutError' ? '未按时显示内容或定位章节' : '无法完成核对');
  } finally {
    await page.close();
  }
  return { clock, problems: [...problems] };
}
const checks = new Map();
async function run(width) {
  const context = await browser.newContext({
    locale: 'zh-CN',
    viewport: { width, height: 880 },
    colorScheme: width < 600 ? 'dark' : 'light',
    reducedMotion: 'reduce',
    acceptDownloads: false,
    serviceWorkers: 'block',
    hasTouch: width < 600,
    isMobile: width < 600,
  });
  try {
    const entries = [];
    for (const href of urls) entries.push(await verify(context, href));
    checks.set(width, entries);
  } finally {
    await context.close();
  }
}
try {
  await Promise.all([run(375), run(1350)]);
} finally {
  await browser.close();
}
const edit = (id) =>
  base + '/admin/content-manager/collection-types/api::article.article/' + encodeURIComponent(id);
const source = (id) => {
  const slug = articles.find((a) => a.documentId === id)?.slug;
  return '[' + (/^[a-z0-9-]+$/.test(slug) ? slug : '查看来源') + '](' + edit(id) + ')';
};
const rows = urls.map((href, i) => {
  const r = [375, 1350].map((w) => checks.get(w)[i]);
  const labels = r.map(
    (v) =>
      v.problems.join('、') ||
      (v.clock === undefined ? '正常' : '第 ' + expectedChapter(href) + ' 章 · ' + v.clock + ' 秒'),
  );
  const links = Array.from(targets.get(href), source).join('、');
  return {
    issue: r.some((v) => v.problems.length),
    text: '| [' + href + '](' + base + href + ') | ' + labels.join(' | ') + ' | ' + links + ' |',
  };
});
const issues = rows.filter((x) => x.issue).length;
const summary =
  count +
  ' 处练习链接，' +
  urls.length +
  ' 个不同入口，' +
  urls.filter(expectedChapter).length +
  ' 个视频入口。两个宽度共打开 ' +
  urls.length * 2 +
  ' 页，' +
  issues +
  ' 个入口需复核，另有 ' +
  warnings.length +
  ' 篇正文疑有无效链接。';
const lines = [
  '# 学院练习入口检查',
  '',
  new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) + '　' + summary,
  '',
  '通过本机 MCP 读取文章正文中的入口。浏览器按访客身份检查当前可见的课程、页面宽度和录屏定位，不会发布或试跑私有稿件。交互结果、文案和素材质量仍需人工检查。',
  '',
];
for (const { documentId, message } of warnings) lines.push('- ' + source(documentId) + '　' + message);
for (const issue of [true, false]) {
  const group = rows.filter((r) => r.issue === issue);
  if (group.length)
    lines.push(
      '',
      issue ? '## 先检查这些入口' : '## 已打开的入口',
      '',
      '| 练习 | 手机 375 | 电脑 1350 | 编辑来源稿件 |',
      '| --- | --- | --- |',
      ...group.map((r) => r.text),
    );
}
const file = new URL('../.local/practice-review.md', import.meta.url);
await mkdir(new URL('.', file), { recursive: true });
await writeFile(file, lines.join('\n') + '\n', { mode: 0o600 });
console.log(summary, file.pathname);
if (issues || warnings.length) process.exitCode = 1;
