import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base = 'http://127.0.0.1:1337';
const path = '/academy/seedance-change-background';
const practice = '/app/practice/tupu-whats-new/whatsnew-seedance-video-edit';
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
});

async function reader(t, mobile = false) {
  const context = await browser.newContext({
    locale: 'zh-CN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    viewport: mobile ? { width: 375, height: 812 } : { width: 1440, height: 950 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  t.after(() => context.close());
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base || route.request().method() !== 'GET') return route.abort();
    return route.continue();
  });
  // 验证实际交给剪贴板的文本，不覆盖本机正在使用的剪贴板。
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(text) {
          window.copiedPrompt = text;
        },
      },
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  return page;
}

async function visit(page, route) {
  const response = await page.goto(base + route);
  assert.equal(response.status(), 200, route);
  await page.locator('main h1').first().waitFor();
}

test('课程目录可筛选视频、收藏、切换主题并搜索跟练课程', async t => {
  const page = await reader(t);
  await visit(page, '/academy');
  const cards = page.locator('.catalog .course');
  // Every built-in course now has a video. Compare membership, not the change in count.
  const videoCourses = await cards.evaluateAll(rows => rows
    .filter(row => row.querySelector('.format')?.textContent.includes('视频'))
    .map(row => row.querySelector('a').getAttribute('href')));
  assert.ok(videoCourses.includes('/academy/course-whatsnew-toolbar-custom'));
  await button(page, '视频教程').click();
  const filtered = await cards.evaluateAll(rows => rows.map(row => row.querySelector('a').getAttribute('href')));
  assert.deepEqual(filtered, videoCourses);
  assert.equal(await page.locator('.rv-entrances .series-entrance').count(), 0);
  assert.ok((await cards.locator('.format').allTextContents()).every(label => label.includes('视频')));
  const card = cards.filter({ has: page.locator('a[href="' + path + '"]') });
  const title = await card.locator('h3').innerText();
  await button(card, '收藏' + title).click();
  await button(page, '我的收藏').click();
  assert.equal(await cards.count(), 1);
  await button(page, '切换到深色').click();
  await page.reload();
  await button(page, '我的收藏').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await button(page, '切换到浅色').click();
  await button(card, '取消收藏' + title).click();
  assert.equal(await cards.count(), 0);
  await button(page, '搜索').click();
  const dialog = page.getByRole('dialog', { name: '搜索全站' });
  await dialog.getByRole('textbox').fill('咖啡拉花');
  await dialog.locator('a[href="' + path + '"]').click();
  await page.waitForURL(base + path);
  assert.equal(await page.locator('main h1').innerText(), title);
});

test('视频筛选仍会排除后续加入的纯图文教程', async t => {
  const page = await reader(t);
  await page.route(base + '/reader-api/articles', route => route.fulfill({ json: { data: [
    { title: '无录屏的图文示例', slug: 'sample-plain', section: 'academy', category: '', summary: '图文',
      bodyText: '', bodyHtml: '', tags: [], relatedSlugs: [], cover: '', video: '', chapters: [],
      scenario: '', difficulty: '', prompt: '', practicePath: '', publishedAt: '2026-12-20T00:00:00.000Z' },
  ] } }));
  await visit(page, '/academy');
  const article = page.locator('.catalog a[href="/academy/sample-plain"]');
  await article.waitFor();
  await button(page, '视频教程').click();
  assert.equal(await article.count(), 0);
  await button(page, '全部').click();
  await article.waitFor();
});

test('播放精选演示，跟练对照原片、听讲解、续学并从课程目录复制提示词', async t => {
  const page = await reader(t);
  await visit(page, '/academy');
  const hero = page.getByRole('region', { name: '精选课程' });
  await button(hero, '播放演示').click();
  await page.waitForFunction(() => document.querySelector('.cinema video')?.currentTime > 0.1);
  await hero.getByRole('link', { name: '开始跟练' }).click();
  await page.waitForURL(base + path + '?practice=1');
  const video = page.locator('video[aria-label="教学视频"]');
  const edited = await video.getAttribute('src');
  await button(page, '原片').click();
  assert.notEqual(await video.getAttribute('src'), edited);
  await button(page, '改后效果').click();
  assert.equal(await video.getAttribute('src'), edited);
  const coach = page.getByRole('complementary', { name: '互动跟练' });
  assert.equal(
    await coach.getByRole('link', { name: '进入画布跟练' }).getAttribute('href'),
    'https://tupu.design' + practice,
  );
  await button(coach, '听讲解').click();
  await page.waitForFunction(() => document.querySelector('.coach audio')?.currentTime > 0.1);
  await page.waitForFunction(() => {
    const v = document.querySelector('.player video');
    return v.currentTime > 0.1 && v.muted && v.loop && !v.paused;
  });
  await button(coach, '暂停讲解').click();
  await page.waitForFunction(() => {
    const v = document.querySelector('.player video');
    return v.paused && !v.loop;
  });
  await button(coach, '下一步').click();
  const current = coach.locator('.progress-row [aria-current="step"]');
  assert.match(await current.getAttribute('aria-label'), /^第 2 步/);
  await page.reload();
  assert.match(await current.getAttribute('aria-label'), /^第 2 步/);
  assert.equal(await coach.locator('.progress-row .done').count(), 1);
  await button(coach, '课程目录').click();
  await coach.locator('.syllabus button').nth(4).click();
  assert.match(await current.getAttribute('aria-label'), /^第 5 步/);
  const prompt = await coach.locator('.example p').textContent();
  assert.ok(prompt.trim());
  await button(coach, '复制提示词').click();
  await button(coach, '已复制').waitFor();
  assert.equal(await page.evaluate(() => window.copiedPrompt), prompt);
  await page.locator('.prose-area aside a[href="#step-2"]').click();
  await page.waitForURL(url => url.hash === '#step-2');
  assert.ok(await page.locator('h2#step-2:target').isVisible());
  await visit(page, '/academy');
  await button(page, '学习记录').click();
  assert.equal(await page.locator('.course a[href="' + path + '"]').count(), 1);
});

test('320 像素窄屏的八个栏目、视频和动手演练无横向溢出', async t => {
  const page = await reader(t, true);
  await page.setViewportSize({ width: 320, height: 650 });
  for (const route of [
    '/academy',
    path,
    path + '?watch=1',
    path + '?drill=1',
    '/help',
    '/faq',
    '/blog',
    '/changelog',
    '/cases',
    '/prompts',
    '/paths',
  ]) {
    await visit(page, route);
    const width = await page.evaluate(() => ({
      view: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    assert.ok(width.content <= width.view, route + ' ' + JSON.stringify(width));
  }
});

test('跟练步骤联动视频、拖动同步对比，随堂练习即时反馈', async t => {
  const page = await reader(t);
  await visit(page, path + '?practice=1');
  const steps = page.locator('.progress-row button');
  await steps.nth(3).click();
  await page.getByRole('button', { name: '原片', pressed: true, exact: true }).waitFor();
  await steps.nth(6).click();
  await page.getByRole('button', { name: '改后效果', pressed: true, exact: true }).waitFor();
  await steps.nth(7).click();
  await page.getByRole('button', { name: '拖动对比', pressed: true, exact: true }).waitFor();
  await button(page, '播放对比').click();
  await page.waitForFunction(() => {
    const [a, b] = document.querySelectorAll('.player video');
    return a.currentTime > 0.4 && b.currentTime > 0.4 && Math.abs(a.currentTime - b.currentTime) < 0.12;
  });
  await button(page, '暂停对比').click();
  const wipe = page.getByRole('slider', { name: '拖动对比原片与改后效果' });
  await wipe.press('ArrowRight');
  assert.equal(await wipe.inputValue(), '51');
  await page.getByRole('slider', { name: '对比播放进度' }).press('End');
  await page.waitForFunction(() => {
    const [a, b] = document.querySelectorAll('.player video');
    return a.currentTime > 4.8 && b.currentTime > 4.8;
  });
  const quiz = page.getByRole('region', { name: '随堂练习' });
  await quiz.getByRole('button').first().click();
  await quiz.getByText(/再试一次/).waitFor();
  await quiz.getByRole('button').last().click();
  await quiz.getByText(/答对了/).waitFor();
});

test('手机跟练首屏同时保留播放器和本步内容', async t => {
  const page = await reader(t, true);
  await visit(page, path + '?practice=1');
  await page.waitForFunction(() => {
    const player = document.querySelector('.player').getBoundingClientRect();
    const step = document.querySelector('.step-text h3').getBoundingClientRect();
    return (
      player.top >= document.querySelector('.topbar').getBoundingClientRect().bottom &&
      step.bottom < innerHeight
    );
  });
});

test('完整教学的九章能定位实际录屏，播放与跟练双向同步', async t => {
  const page = await reader(t);
  await visit(page, path + '?watch=1');
  const film = page.locator('.walkthrough video');
  await film.waitFor();
  await page.waitForFunction(() => document.querySelector('.walkthrough video').duration > 99);
  assert.equal(await page.locator('.film-index button').count(), 9);
  await page.locator('.film-index button').nth(3).click();
  await page.waitForFunction(
    () => Math.abs(document.querySelector('.walkthrough video').currentTime - 44) < 1,
  );
  assert.match(await page.locator('.step-text h3').innerText(), /下游/);
  await button(page, '下一步').click();
  await page.waitForFunction(() => document.querySelector('.walkthrough video').currentTime > 51);
  await film.evaluate(async node => {
    node.muted = true;
    node.currentTime = 72;
    await node.play();
  });
  await page.waitForFunction(
    () => document.querySelector('.progress-row button:nth-child(8)').getAttribute('aria-current') === 'step',
  );
  await film.evaluate(node => node.pause());
  await button(page, '效果对比').click();
  await page.getByRole('button', { name: '拖动对比', pressed: true, exact: true }).waitFor();
  assert.equal(await page.locator('video.before').getAttribute('src'), '/learn/media/latte-before.mp4');
  assert.equal(
    await page.locator('video[aria-label="教学视频"]').getAttribute('src'),
    '/learn/media/latte-after.mp4',
  );
});

test('本机动手演练纠错、检查提示词、恢复练习并对比，不请求生成', async t => {
  const page = await reader(t);
  const requests = [];
  page.on('request', r => {
    if (r.method() !== 'GET') requests.push(r.method());
  });
  await visit(page, path + '?drill=1');
  const pane = page.locator('.drill');
  await button(pane, '添加下游节点').click();
  await button(pane, '图片').click();
  await pane.getByText(/静帧/).waitFor();
  await button(pane, '视频').click();
  const task = button(pane, '查看示例结果');
  assert.equal(await task.isDisabled(), true);
  await pane.getByRole('textbox').fill('保持原片不变，把背景换成商场');
  assert.equal(await task.isDisabled(), true);
  await button(pane, '填入示例').click();
  await page.reload();
  assert.match(await pane.getByRole('textbox').inputValue(), /胡桃木/);
  await task.click();
  await button(pane, '已检查画面').click();
  await button(pane, '拖动对比').click();
  await page.getByRole('slider', { name: '拖动对比原片与改后效果' }).waitFor();
  assert.deepEqual(requests, []);
});

test('创作场景能筛选真实课程，搜索可到案例和教程', async t => {
  const page = await reader(t);
  await visit(page, '/academy');
  await page.getByLabel('按创作场景筛选').selectOption('影视广告');
  assert.ok((await page.locator('.catalog .course').count()) >= 3);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('textbox').fill('DUSK');
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /日落前/ })
    .click();
  await page.waitForURL('**/cases/dusk-coffee');
  assert.ok(await page.getByRole('textbox', { name: '改写提示词' }).inputValue());
});
