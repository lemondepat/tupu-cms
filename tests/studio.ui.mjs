import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import JSZip from 'jszip';

const base = 'http://127.0.0.1:1337';
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const link = (scope, name) => scope.getByRole('link', { name, exact: true });
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
});

async function visit(t, path) {
  const context = await browser.newContext({
    baseURL: base,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    viewport: { width: 1380, height: 950 },
    acceptDownloads: true,
    serviceWorkers: 'block',
  });
  const errors = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  await context.route('**/*', route => {
    const req = route.request();
    if (req.method() !== 'GET' || new URL(req.url()).origin !== base) return route.abort();
    return route.continue();
  });
  // 副本只在此浏览器上下文生效，测试不写入操作系统剪贴板。
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(value) {
          window.copiedPrompt = value;
        },
      },
    });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7000);
  const response = await page.goto(path);
  assert.equal(response.status(), 200);
  await page.locator('main h1').first().waitFor();
  return page;
}

// 读取浏览器的临时下载流，不向「下载」目录写文件。
async function download(page, control, filename) {
  const [file] = await Promise.all([page.waitForEvent('download'), control.click()]);
  assert.match(file.suggestedFilename(), filename);
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks);
}

test('学习路径记录单课进度，课程与作品自检完成后可保存署名纪念卡', async t => {
  const page = await visit(t, '/paths');
  assert.ok((await page.locator('.path-tile').count()) >= 2);
  const tile = page.locator('a.path-tile[href="/paths/first-image"]');
  const title = await tile.locator('h2').innerText();
  await tile.click();
  assert.equal(await page.locator('main h1').innerText(), title);
  await link(page, '开始第一节').click();
  await page.waitForURL(
    url => url.pathname.startsWith('/academy/') && url.searchParams.get('path') === 'first-image',
  );
  await button(page.locator('.coach'), '下一步').click();
  await page.getByRole('navigation', { name: '当前学习路径' }).getByRole('link').first().click();
  await page.waitForURL(base + '/paths/first-image');
  assert.match(await page.locator('.path-stage small').first().innerText(), /1 \/ \d+ 步/);
  const progress = page.getByRole('progressbar', { name: '学习路径进度' });
  const first = Number(await progress.getAttribute('value'));
  assert.ok(first > 0 && first < 100);
  const lessons = page.locator('#path-lessons').getByRole('checkbox');
  const checks = page.locator('#path-project').getByRole('checkbox');
  await lessons.first().check();
  await checks.first().check();
  const partial = Number(await progress.getAttribute('value'));
  assert.ok(partial > first && partial < 100);
  await page.reload();
  assert.equal(await lessons.first().isChecked(), true);
  assert.equal(await checks.first().isChecked(), true);
  assert.equal(Number(await progress.getAttribute('value')), partial);
  assert.equal(
    await link(page, '继续学习').getAttribute('href'),
    await page.locator('.path-stage').nth(1).getAttribute('href'),
  );
  for (const lesson of await lessons.all()) await lesson.check();
  assert.equal(await button(page, '保存纪念卡').count(), 0);
  for (const check of await checks.all()) await check.check();
  assert.equal(await progress.getAttribute('value'), '100');
  await page.getByRole('textbox', { name: '纪念卡署名' }).fill('咖啡同学');
  const png = await download(page, button(page, '保存纪念卡'), /学习纪念卡\.png$/);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 680);
  await link(page, '全部学习路径').click();
  assert.equal(await tile.locator('progress').getAttribute('value'), '100');
});

test('创作案例按场景和关键词筛选，实拖分隔条查看原图与效果', async t => {
  const page = await visit(t, '/cases');
  const projects = page.locator('.studio-wall .project');
  const total = await projects.count();
  await button(page, '电商设计').click();
  const titles = await projects.locator('.format').allTextContents();
  assert.ok(titles.length > 0 && titles.length < total && titles.every(x => x === '电商设计'));
  await page.getByRole('searchbox', { name: '搜索案例' }).fill('音箱');
  const sample = page.locator('a[href="/cases/sample-basics-multi-ref"]');
  await sample.click();
  await button(page, '拖动对比原图').click();
  const slider = page.getByRole('slider', { name: '比较原图与效果' });
  await slider.scrollIntoViewIfNeeded();
  const rect = await slider.boundingBox();
  assert.ok(rect?.width > 180);
  const y = rect.y + rect.height / 2;
  const start = Number(await slider.inputValue()) / 100;
  await page.mouse.move(rect.x + rect.width * start, y);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.78, y, { steps: 10 });
  await page.mouse.up();
  const end = Number(await slider.inputValue());
  assert.ok(end >= 75 && end <= 82, '拖动后位置 ' + end);
  const clip = await page.getByRole('img', { name: '初始素材' }).evaluate(img => img.style.clipPath);
  assert.ok(clip.includes(100 - end + '%'), clip);
  await button(page, '看完整效果').click();
  assert.equal(await slider.count(), 0);
  await link(page, '查看示例画布').click();
  await page.waitForURL(url => url.hash === '#example-canvas');
  assert.ok(await page.locator('#example-canvas:target').isVisible());
});

test('提示词可以改写、跨刷新保留、复制和还原，链接定位课程对应步骤', async t => {
  const page = await visit(t, '/prompts');
  await page.locator('a[href="/prompts/sample-basics-multi-ref"]').click();
  const paper = page.locator('.prompt-paper');
  const text = paper.getByRole('textbox', { name: '改写提示词' });
  const original = await text.inputValue();
  assert.match(original, /@image1/);
  const changed = original + '，保留右侧留白。';
  await text.fill(changed);
  await page.reload();
  assert.equal(await text.inputValue(), changed);
  await button(paper, '复制提示词').click();
  await button(paper, '已复制').waitFor();
  assert.equal(await page.evaluate(() => window.copiedPrompt), changed);
  await button(paper, '还原').click();
  assert.equal(await text.inputValue(), original);
  await page.reload();
  assert.equal(await text.inputValue(), original);
  await link(page, '跟练第 7 步').click();
  const current = page.locator('.progress-row [aria-current="step"]');
  assert.match(await current.getAttribute('aria-label'), /^第 7 步/);
});

test('课程示例画布能保存本机副本并下载包含首尾帧、指令和节点连线的 ZIP', async t => {
  const page = await visit(t, '/academy/course-basics-video-frames');
  const kit = page.getByRole('region', { name: '示例画布' });
  const text = kit.getByRole('textbox', { name: '编辑提示词' });
  const original = await text.inputValue();
  const changed = original + '，镜头最后停在杯沿。';
  await text.fill(changed);
  await button(kit, '保存副本').click();
  await page.reload();
  assert.equal(await text.inputValue(), changed);
  const bytes = await download(page, button(kit, '下载练习包'), /\.zip$/);
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const { workflow } = JSON.parse(await zip.file('canvas.json').async('string'));
  assert.equal(workflow.nodes.find(n => n.id === 'exercise').data.prompt, changed);
  assert.deepEqual(
    workflow.edges.map(e => e.source),
    ['input-0', 'input-1'],
  );
  for (const name of ['lesson02-frame-start.jpg', 'lesson02-frame-end.jpg', 'lesson02-video.mp4']) {
    assert.ok((await zip.file('assets/' + name).async('uint8array')).length > 0);
  }
  assert.ok((await zip.file('README.txt').async('string')).includes(changed));
  await button(kit, '还原').click();
  assert.equal(await text.inputValue(), original);
});

test('博客手记可以在视频时间点暂停、切换素材并进入对应案例', async t => {
  const page = await visit(t, '/blog');
  await page.locator('a[href="/blog/notes-five-second-coffee"]').click();
  const body = page.locator('.note-article');
  await body.getByText(/本地学院手记/).waitFor();
  await button(body, '2 秒').click();
  await page.waitForFunction(() => {
    const v = document.querySelector('.note-media video');
    return v?.paused && Math.abs(v.currentTime - 2) < 0.1 && v.readyState > 1;
  });
  await button(body, '原始素材').click();
  assert.equal(await body.locator('video').isVisible(), false);
  assert.ok(await body.locator('figure img').isVisible());
  await button(body, '效果示例').click();
  await link(body, '查看案例').click();
  await page.waitForURL(base + '/cases/sample-basics-video-edit-audio');
  await page.locator('.case-copy h1').waitFor();
});

test('帮助中心双向关联 FAQ 与指南，产品动态能跳转课程', async t => {
  const page = await visit(t, '/help');
  const tabs = page.getByRole('navigation', { name: '帮助内容' });
  await link(tabs, '常见问题').click();
  await page.waitForURL(base + '/faq');
  await link(tabs, '操作指南').click();
  await page.waitForURL(base + '/help');
  await page.getByRole('textbox', { name: '搜索帮助中心' }).fill('首尾两张图');
  const related = page.locator('.library-crosslink').first();
  // The guide now names its reverse-order FAQ explicitly. Use both stable topic
  // links and check that the original deformation question is still searchable.
  await related.click();
  await page.waitForURL(base + '/faq?topic=frame-order');
  const answer = page.locator('.library-results details[open] summary');
  await answer.getByText(/怎么换回首尾帧/).waitFor();
  await related.click();
  await page.waitForURL(base + '/help?topic=frame-movement');
  await answer.getByText(/首尾两张图/).waitFor();
  await page.goto('/faq?q=' + encodeURIComponent('主体突然变形'));
  await answer.getByText(/主体突然变形/).waitFor();
  await related.click();
  await page.waitForURL(base + '/help?topic=frame-movement');
  await answer.getByText(/首尾两张图/).waitFor();
  await page.goto('/changelog');
  const entry = page.locator('.release-courses a').first();
  const href = await entry.getAttribute('href');
  assert.ok(href.startsWith('/academy/'));
  await entry.click();
  await page.waitForURL(base + href);
  await page.locator('.coach').waitFor();
});

test('新增栏目与示例画布能在窄屏阅读', async t => {
  const page = await visit(t, '/paths');
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of [
    '/paths/first-image',
    '/cases',
    '/cases/sample-basics-multi-ref',
    '/prompts',
    '/prompts/sample-basics-multi-ref',
    '/blog/notes-poster-proof',
    '/academy/course-basics-video-edit-audio',
  ]) {
    const response = await page.goto(path);
    assert.equal(response.status(), 200, path);
    await page.locator('main h1').first().waitFor();
    const width = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(width[0] <= width[1], path + ' 的页面与视口宽度为 ' + width.join(' / '));
  }
});

test('在拉花案例切换到教学视频，点击章节后直接在课程中练习该步骤', async t => {
  const page = await visit(t, '/cases/sample-whatsnew-seedance-video-edit');
  await button(page, '看 9 章教学').click();
  await page.locator('.film-index button').nth(5).click();
  await link(page, '跟练第 6 步').click();
  await page.locator('.progress-row button').nth(5).waitFor();
  assert.equal(await page.locator('.progress-row button').nth(5).getAttribute('aria-current'), 'step');
});

test('CMS 案例的自定义视频章节控制跟练入口，未关联的章节回到普通入口', async t => {
  const page = await visit(t, '/cases');
  await page.route('**/reader-api/articles', async route => {
    const response = await route.fetch();
    const json = await response.json();
    const article = json.data.find(a => a.slug === 'seedance-change-background');
    json.data.push({
      ...article,
      section: 'cases',
      slug: 'chapter-test',
      title: '测试案例',
      relatedSlugs: [article.slug],
      chapters: [
        { seconds: 0, title: '开场' },
        { seconds: 1, title: '接视频节点', step: 4 },
      ],
    });
    await route.fulfill({ response, json });
  });
  await page.goto('/cases/chapter-test');
  await page.locator('.film-index button').nth(1).click();
  assert.match(await link(page, '跟练第 4 步').getAttribute('href'), /practice=1&step=4$/);
  await page.locator('.film-index button').first().click();
  await link(page, '开始跟练').waitFor();
  await page.locator('[aria-label=相关内容] a[href="/academy/seedance-change-background"]').waitFor();
});
