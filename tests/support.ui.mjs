import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base = 'http://127.0.0.1:1337';
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
});
const choice = (p, label) => p.getByRole('link', { name: label, exact: true });
const selectTask = (p, label) =>
  p.getByRole('region', { name: '按需要查找帮助' }).getByRole('button', { name: label, exact: true }).click();
const opened = p => p.locator('.library-results details[open]');
async function open(t, url, { mobile = false, manual = false } = {}) {
  const p = await browser.newPage({
    baseURL: base,
    viewport: mobile ? { width: 320, height: 720 } : { width: 1280, height: 875 },
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'zh-CN',
    colorScheme: mobile ? 'dark' : 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  t.after(() => p.close());
  p.setDefaultTimeout(6000);
  await p.route('**/*', r => {
    const req = r.request();
    if (req.method() !== 'GET' || new URL(req.url()).origin !== base) return r.abort();
    return r.continue();
  });
  await p.addInitScript(manual => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async s => {
          if (manual) throw new Error('测试浏览器不支持剪贴板');
          window.supportLink = s;
        },
      },
    });
  }, manual);
  await p.goto(url);
  await p.locator('.library-reference').waitFor();
  return p;
}

test('从找回设计区分整张画布和单个节点，复制的链接可直接定位，不含搜索词', async t => {
  const page = await open(t, '/help');
  await selectTask(page, '找回设计');
  await choice(page, '整张画布被误删').click();
  await opened(page)
    .getByText(/保留 30 天/)
    .first()
    .waitFor();
  assert.equal(await opened(page).getByRole('listitem').count(), 3);
  await opened(page).locator('.library-crosslink').click();
  await opened(page)
    .getByText(/放回画布/)
    .waitFor();
  await page.getByRole('textbox', { name: '搜索常见问题' }).fill('误删 节点');
  assert.match(await opened(page).locator('summary').innerText(), /误删的节点/);
  await opened(page)
    .getByRole('button', { name: /复制链接 · 误删的节点/ })
    .click();
  await opened(page).getByText('链接已复制').waitFor();
  const url = await page.evaluate(() => window.supportLink);
  assert.equal(url, base + '/faq?topic=recover-node');
  await page.goto(url);
  await opened(page)
    .getByText(/放回画布/)
    .waitFor();
  assert.equal(await page.locator('.library-results details').count(), 1);
  await page.getByRole('link', { name: '查看全部问题' }).click();
  await selectTask(page, '找回设计');
  await choice(page, '想保留新稿，再看旧版布局').click();
  await opened(page)
    .getByText(/「恢复此版本」会覆盖当前画布/)
    .waitFor();
});

test('客户看稿答疑跳到音箱提案第八步，支持手动复制与 320 像素深色屏幕', async t => {
  const page = await open(t, '/help', { mobile: true, manual: true });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await selectTask(page, '客户看稿');
  assert.ok(await fits());
  await choice(page, '讲完了，想收回链接').click();
  await opened(page)
    .getByText(/交出演示权/)
    .waitFor();
  await opened(page)
    .getByRole('button', { name: /复制链接/ })
    .click();
  assert.equal(await page.getByLabel('请手动复制下方链接').inputValue(), base + '/faq?topic=stop-access');
  assert.ok(await fits());
  await opened(page)
    .getByRole('link', { name: /第 8 步/ })
    .click();
  await page.locator('.progress-row button[aria-current=step]').waitFor();
  assert.equal(await page.locator('.progress-row button').nth(7).getAttribute('aria-current'), 'step');
});

test('帮助中心搜索可定位到 FAQ，未知条目仍能回到完整分类', async t => {
  const page = await open(t, '/help?topic=expired-entry');
  await page.getByText('原条目已变更，请重新查找').waitFor();
  await page.getByRole('textbox', { name: '搜索帮助中心' }).fill('演示失效');
  assert.equal(await page.locator('.library-results details').count(), 0);
  await page.getByRole('link', { name: /常见问题中有 1 条/ }).click();
  await opened(page)
    .getByText(/昨天能看稿/)
    .waitFor();
  await page.getByRole('button', { name: '清空搜索' }).click();
  await selectTask(page, '插件与技能');
  await choice(page, '输入 / 却找不到插件').click();
  await opened(page)
    .getByText(/节点的提示词框/)
    .waitFor();
});

test('已发布内容可接替内置指南，草稿不会替换旧链接或出现在答案中', async t => {
  const page = await open(t, '/help');
  await page.route('**/reader-api/articles', async route => {
    const response = await route.fetch();
    const json = await response.json();
    const entry = {
      section: 'help',
      bodyText: '新版操作详情',
      category: '画布入门',
      tags: [],
      relatedSlugs: [],
      practicePath: '',
      summary: '编辑核对过的恢复步骤',
    };
    json.data.push(
      {
        ...entry,
        slug: 'restore-canvas',
        title: '新的整张画布恢复指南',
        publishedAt: '2026-12-19T12:00:00Z',
      },
      { ...entry, slug: 'keep-revision', title: '私有测试稿', publishedAt: null },
    );
    await route.fulfill({ response, json });
  });
  await page.goto('/help?topic=restore-canvas');
  await opened(page).getByText('编辑核对过的恢复步骤').waitFor();
  assert.equal(await opened(page).getByRole('listitem').count(), 0);
  assert.equal(
    await opened(page).getByRole('link', { name: '阅读全文' }).getAttribute('href'),
    '/help/restore-canvas',
  );
  await page.goto('/help?topic=keep-revision');
  await opened(page)
    .getByText(/另存一张旧版画布/)
    .waitFor();
  assert.equal(await page.getByText('私有测试稿').count(), 0);
});

test('四组帮助入口均可定位具体答案，手机打开后能看到高亮分类', async t => {
  const page = await open(t, '/help', { mobile: true });
  const routes = new Set();
  for (const name of ['找回设计', '客户看稿', '空间与素材', '插件与技能']) {
    await selectTask(page, name);
    const links = await page
      .locator('.support-options a')
      .evaluateAll(anchors => anchors.map(a => a.getAttribute('href')));
    assert.ok(links.length >= 5, name);
    links.forEach(link => routes.add(link));
  }
  for (const path of routes) {
    assert.match(path, /^\/(?:help|faq)(?:\?topic=|\/)/);
    await page.goto(path);
    if (!path.includes('?topic=')) {
      await page.locator('main h1').first().waitFor();
      continue;
    }
    await opened(page).locator('.answer-share').waitFor();
    assert.equal(await page.locator('.library-results details').count(), 1, path);
    await page.waitForFunction(
      () => {
        const button = document.querySelector('.library-groups button[aria-pressed=true]');
        if (!button) return false;
        const { left, right } = button.getBoundingClientRect();
        return left >= 0 && right <= window.innerWidth;
      },
      null,
      { timeout: 1300 },
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
  }
});

async function openFind(page) {
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: '搜索全站' });
  const input = dialog.getByRole('textbox', { name: '输入关键词' });
  await input.waitFor();
  return { dialog, input };
}

test('全站搜索能直达花展实操、电商套图、故障排查与录屏章节', async t => {
  const page = await open(t, '/help');
  const { dialog, input } = await openFind(page);
  await input.fill('音箱 字号');
  assert.equal(
    await dialog.getByRole('link').first().getAttribute('href'),
    '/learn/image-editor/?project=speaker',
  );
  await input.fill('参考图 变灰');
  assert.equal(
    await dialog.getByRole('link').first().getAttribute('href'),
    '/academy/course-basics-multi-ref?drill=1',
  );
  await input.fill('dusk 批量交付');
  assert.equal(await dialog.getByRole('link').first().getAttribute('href'), '/academy/dusk-product-series');
  await input.fill('图片编辑器 实操');
  assert.equal(await dialog.getByRole('link').first().getAttribute('href'), '/learn/image-editor/');
  await input.fill('链接过期');
  assert.equal(await dialog.getByRole('link').first().getAttribute('href'), '/faq?topic=expired-preview');
  await input.fill('填入改视频修改指令');
  const results = dialog.locator('a[href*="seedance-change-background"]');
  assert.equal(await results.count(), 1);
  assert.equal(
    await results.first().getAttribute('href'),
    '/academy/seedance-change-background?watch=1&step=6',
  );
  await input.press('ArrowDown');
  assert.equal(
    await page.locator(':focus').getAttribute('href'),
    '/academy/seedance-change-background?watch=1&step=6',
  );
  await page.keyboard.press('Enter');
  await page.locator('.film-index button:nth-child(6)[aria-current=true]').waitFor();
  await page.locator('.progress-row button:nth-child(6)[aria-current=step]').waitFor();
});

test('全站与课内答疑优先同标题或同链接的已发布内容，只展示一份答案', async t => {
  const page = await open(t, '/help', { mobile: true });
  await page.route('**/reader-api/articles', async route => {
    const response = await route.fetch();
    const json = await response.json();
    const sample = json.data.find(a => a.slug === 'seedance-change-background');
    const entry = {
      ...sample,
      section: 'faq',
      video: '',
      cover: '',
      bodyText: '编辑验证的新版说明',
      summary: '编辑验证的摘要',
      relatedSlugs: [],
      publishedAt: '2026-12-20T12:00:00Z',
    };
    json.data.push(
      { ...entry, slug: 'edit-duration', title: '改视频的尺寸说明' },
      { ...entry, slug: 'hands-in-shot', title: '换背景后，为什么运镜和手部动作也变了？' },
      { ...entry, section: 'help', slug: 'link-video', title: '视频修改与连线步骤' },
      { ...entry, slug: 'sensitive', title: '私有测试稿', publishedAt: null },
    );
    await route.fulfill({ response, json });
  });
  await page.goto('/academy/seedance-change-background');
  const support = page.locator('.lesson-support');
  await support.getByText('改视频的尺寸说明').waitFor();
  assert.equal(await support.getByText(/手部动作也变了/).count(), 1);
  assert.equal(await support.getByText('私有测试稿').count(), 0);
  assert.equal(await support.getByText('为什么无法调整改后视频的时长和比例？').count(), 0);
  assert.equal(await support.getByText('视频修改与连线步骤').getAttribute('href'), '/help/link-video');
  const { dialog, input } = await openFind(page);
  await input.fill('为什么运镜和手部动作也变了');
  assert.equal(await dialog.getByRole('link').count(), 1);
  assert.equal(await dialog.getByRole('link').getAttribute('href'), '/faq/hands-in-shot');
  assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth));
  await input.fill('私有测试稿');
  assert.equal(await dialog.getByRole('link').count(), 0);
});

test('全站字幕搜索跳到句首、展开字幕、高亮当前跟练步骤，离开视频时清除时间点', async t => {
  const p = await open(t, '/help', { mobile: true });
  const { input, dialog } = await openFind(p);
  await input.fill('重新输入艾特符号');
  const first = dialog.getByRole('link').first();
  assert.equal(
    await first.getAttribute('href'),
    '/academy/course-whatsnew-agent-v2?watch=1&step=7&cue=54150',
  );
  await dialog.getByRole('button', { name: '只搜字幕' }).click();
  await input.fill('音箱 保存到本标签页');
  assert.match(await first.getAttribute('href'), /basics-inspire-agent\?watch=1&step=5&cue=/);
  await input.fill('重新输入艾特符号');
  assert.ok(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth));
  await input.press('Enter');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && v.paused && v.readyState >= 2 && Math.abs(v.currentTime - 54.16) < 0.03;
  });
  const cue = p.locator('.transcript[open] button[aria-current=true]');
  assert.match(await cue.innerText(), /在列表里选中海报/);
  assert.equal(await p.locator('.progress-row button').nth(6).getAttribute('aria-current'), 'step');
  await p.getByRole('button', { name: '试查素材引用' }).click();
  await p.getByLabel('花展需求草稿').waitFor();
  assert.equal(new URL(p.url()).search, '?drill=1');
});
test('替换本机录屏后不再索引原字幕，失效的时间点不覆盖章节定位', async t => {
  const p = await open(t, '/help');
  await p.goto('/academy/course-whatsnew-agent-v2?watch=1&step=7&cue=9999999');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && v.textTracks[0]?.cues?.length && v.readyState >= 2 && Math.abs(v.currentTime - 53.93) < 0.06;
  });
  await p.route('**/reader-api/articles', async r => {
    const response = await r.fetch();
    const json = await response.json();
    json.data.push({
      ...json.data[0],
      slug: 'video-replacement',
      title: '新录屏',
      practicePath: '/app/practice/tupu-whats-new/whatsnew-agent-v2',
      video: '/learn/media/latte-after.mp4',
      publishedAt: '2026-12-19T01:00:00Z',
    });
    await r.fulfill({ response, json });
  });
  await p.goto('/academy');
  await p.locator('.catalog').waitFor();
  const { input, dialog } = await openFind(p);
  await dialog.getByRole('button', { name: '只搜字幕' }).click();
  await input.fill('重新输入艾特符号');
  await dialog.getByText(/没找到这句话/).waitFor();
  assert.equal(await dialog.getByRole('link').count(), 0);
});
