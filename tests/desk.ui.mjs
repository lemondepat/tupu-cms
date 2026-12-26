import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { base, credentials } from '../scripts/admin.mjs';
import recordings from '../public/learn/recordings-index.json' with { type: 'json' };

const articlePath = '/content-manager/collection-types/api::article.article';
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('后台工作台可查待审、筛选建议、重试读取，并在未保存的新稿中带入花展录屏的十章', async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const attempts = [];
  const errors = [];
  try {
    const page = await browser.newPage({
      locale: 'zh-CN',
      viewport: { width: 1420, height: 980 },
      baseURL: base,
    });
    page.setDefaultTimeout(9500);
    page.on('pageerror', error => errors.push(error.message));
    const requestPages = new Map();
    let simulateUnavailable = false;
    await page.route('**/content-manager/collection-types/**', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (!url.pathname.startsWith(articlePath)) return route.continue();
      if (req.method() !== 'GET') {
        attempts.push(req.method());
        return route.abort();
      }
      if (simulateUnavailable && url.pathname === articlePath) {
        simulateUnavailable = false;
        return route.fulfill({ status: 503, json: { error: { status: 503, message: '测试连接失败' } } });
      }
      return route.continue();
    });
    page.on('response', async response => {
      const url = new URL(response.url());
      if (url.pathname !== articlePath || url.searchParams.get('pageSize') !== '50' || !response.ok()) return;
      const doc = await response.json().catch(() => null);
      if (doc?.pagination) requestPages.set(doc.pagination.page, doc);
    });
    await page.goto('/admin/auth/login');
    await page.locator('input[type=email]').fill(credentials().email);
    await page.locator('input[type=password]').fill(credentials().password);
    await page.locator('button[type=submit]').click();
    await page.waitForURL(/\/admin\/?$/);
    const nav = page.locator('nav a[href="/admin/editorial"]').first();
    await nav.waitFor();
    // 保存了个性化首页的用户可以隐藏组件，侧边栏入口仍可进入。
    await page.locator('[data-strapi-widget-id]').first().waitFor();
    const home = page.locator('[data-strapi-widget-id="global::tupu-editorial"]');
    if (await home.count()) {
      await home.locator('[aria-label="待审速览"]').waitFor();
      await page.screenshot({ path: '.local/desk-home.png' });
    }
    await nav.click();
    await button(page, '待审稿件').waitFor();
    assert.equal(await button(page, '待审稿件').getAttribute('aria-pressed'), 'true');
    const rows = [...requestPages.values()].flatMap(page => page.results);
    assert.equal(rows.length, requestPages.get(1).pagination.total);
    assert.equal(Number(await button(page, '全部稿件').locator('b').innerText()), rows.length);
    assert.equal(
      Number(await button(page, '待审稿件').locator('b').innerText()),
      rows.filter(r => r.status === 'draft' || r.status === 'modified').length,
    );
    await page.screenshot({ path: '.local/desk.png' });
    const ideas = page.getByRole('region', { name: '运营选题' });
    const toggle = ideas.getByRole('button', { name: /从公开模板找选题/ });
    if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
    await ideas.getByText(/收藏数无法反映独立人数/).waitFor();
    assert.equal(
      await ideas.getByRole('link', { name: '练习多图参考' }).getAttribute('href'),
      '/academy/course-basics-multi-ref?drill=1',
    );
    await page.screenshot({ path: '.local/desk-ideas.png' });
    await toggle.click();
    const next = button(page, '下一页');
    if (await next.count()) {
      await next.click();
      await button(page, '上一页').click();
    }
    await button(page, '检查建议').click();
    const search = page.getByRole('searchbox', { name: '搜索工作台' });
    await search.fill('不会存在的稿件__tupu_test_no_results');
    await button(page, '重置筛选').click();
    const first = page.locator('.td-card details').first();
    if (await first.count()) {
      await first.locator('summary').click();
      await first.locator('li').first().waitFor();
    }
    simulateUnavailable = true;
    await button(page, '刷新').click();
    await button(page, '重新加载').click();
    await button(page, '全部稿件').click();
    if (rows.length) {
      await page.locator('.td-card h2 a').first().click();
      await page.getByText('发布前检查', { exact: true }).first().waitFor();
      await page.goto('/admin/editorial');
    }
    const recovery = rows.find(row => row.section === 'academy' && row.slug === 'canvas-recovery');
    if (recovery && !recovery.practicePath && !recovery.video && !recovery.videoUrl) {
      await page.goto('/admin' + articlePath + '/' + recovery.documentId);
      const panel = page.locator('.tupu-checks');
      await panel.getByText(/已关联本机找回旧稿演练/).waitFor();
      await panel.getByText(/学院本机录屏 · 6 章/).waitFor();
      for (const [label, href] of [
        ['试做找回旧稿', '/academy/canvas-recovery'],
        ['试播本机录屏', '/academy/canvas-recovery?watch=1'],
      ]) {
        const link = page.getByRole('link', { name: new RegExp(label) });
        assert.equal(await link.getAttribute('href'), href);
        await link.scrollIntoViewIfNeeded();
      }
      assert.equal(await page.getByText(/试播客户录屏/).count(), 0);
      await page.screenshot({ path: '.local/desk-recovery.png' });
      await page.goto('/admin/editorial');
      await button(page, '待审稿件').waitFor();
    }
    const assets = rows.find(row => row.section === 'academy' && row.slug === 'asset-library');
    if (assets && !assets.practicePath && !assets.video && !assets.videoUrl) {
      await page.goto('/admin' + articlePath + '/' + assets.documentId);
      const panel = page.locator('.tupu-checks');
      await panel.getByText(/已关联本机数字资产演练/).waitFor();
      await panel.getByText(/学院本机录屏 · 6 章/).waitFor();
      for (const [label, href] of [
        ['试做跨画布取图', '/academy/asset-library'],
        ['试播本机录屏', '/academy/asset-library?watch=1'],
      ]) {
        const link = page.getByRole('link', { name: new RegExp(label) });
        assert.equal(await link.getAttribute('href'), href);
        await link.scrollIntoViewIfNeeded();
      }
      assert.equal(await page.getByText(/试播客户录屏/).count(), 0);
      await page.screenshot({ path: '.local/desk-library.png' });
      await page.goto('/admin/editorial');
      await button(page, '待审稿件').waitFor();
    }
    const welcome = rows.find(row => row.section === 'academy' && row.slug === 'first-canvas');
    if (welcome && !welcome.practicePath && !welcome.video && !welcome.videoUrl) {
      await page.goto('/admin' + articlePath + '/' + welcome.documentId);
      const panel = page.locator('.tupu-checks');
      await panel.getByText(/已关联本机第一张画布演练/).waitFor();
      await panel.getByText(/学院本机录屏 · 6 章/).waitFor();
      for (const [label, href] of [
        ['试做第一张画布', '/academy/first-canvas'],
        ['试播本机录屏', '/academy/first-canvas?watch=1'],
      ]) {
        const link = page.getByRole('link', { name: new RegExp(label) });
        assert.equal(await link.getAttribute('href'), href);
        await link.scrollIntoViewIfNeeded();
      }
      assert.equal(await page.getByText(/试播客户录屏/).count(), 0);
      await page.screenshot({ path: '.local/desk-welcome.png' });
      await page.goto('/admin/editorial');
      await button(page, '待审稿件').waitFor();
    }
    // 仅在本机已建独立看稿课且仍使用预置视频时检查双视角，不写入稿件。
    const review = rows.find(row => row.section === 'academy' && row.slug === 'client-review');
    if (review && !review.practicePath && !review.video && !review.videoUrl) {
      await page.goto('/admin' + articlePath + '/' + review.documentId);
      await page
        .locator('.tupu-checks')
        .getByText(/已关联本机客户演示/)
        .waitFor();
      for (const [title, href] of [
        ['试做客户演示', '/academy/client-review'],
        ['试播设计师录屏', '/academy/client-review?watch=host'],
        ['试播客户录屏', '/academy/client-review?watch=guest'],
      ]) {
        assert.equal(await page.getByRole('link', { name: new RegExp(title) }).getAttribute('href'), href);
      }
      await page.getByText(/文章章节按设计师录屏计时/).scrollIntoViewIfNeeded();
      await page.screenshot({ path: '.local/review-host/admin.png' });
      await page.goto('/admin/editorial');
    }
    await button(page, '课程缺口').click();
    await page.getByLabel('筛选系列').waitFor();
    await page.screenshot({ path: '.local/desk-gaps.png' });
    await page.setViewportSize({ width: 900, height: 910 });
    assert.ok(await page.locator('.tupu-desk').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.setViewportSize({ width: 1420, height: 980 });
    const start = page.locator('a[aria-label^="起草教程"]').first();
    if (await start.count()) {
      const lesson = page.locator('.td-card').first();
      const path = new URL(await lesson.locator('a[target=_blank]').getAttribute('href')).pathname;
      const title = await lesson.locator('h2').innerText();
      await start.click();
      await button(page, '填入教程栏目和课程').click();
      assert.equal(await page.getByRole('combobox', { name: '选择互动课程' }).inputValue(), path);
      assert.equal(await page.locator('[name=practiceTitle]').inputValue(), title);
      await page
        .locator('.tupu-checks')
        .getByText(/已关联主站课程/)
        .waitFor();
      await page.screenshot({ path: '.local/desk-topic.png' });
    } else {
      // 所有主站课都已有稿件时，从空白表单验证章节导入。
      await page.getByRole('link', { name: '新建文章', exact: true }).click();
      await page.getByRole('combobox', { name: /栏目/ }).click();
      await page.getByRole('option', { name: '教程学院' }).click();
    }
    const film = recordings.find(item => item.path === '/app/practice/tupu-whats-new/whatsnew-image-editor');
    assert.equal(film.chapters.length, 10);
    const picker = page.getByRole('combobox', { name: '选择互动课程' });
    const checks = page.locator('.tupu-checks');
    const apply = button(page, '带入视频章节');
    for (const [id, label, count] of [
      ['basics-prompt-models', '试做香水选稿', 10],
      ['whatsnew-toolbar-custom', '练习图片工具栏', 7],
      ['basics-image-i2i','练习橘猫换光',18],
      ['design-color-hd', '试调色和验尺寸', 14],
      ['design-inpaint-refine', '试圈水瓶和长影', 14],
      ['design-poster-layout', '试排香水海报', 16],
      ['design-image-layers', '试做图文穿插', 13],
      ['basics-video-frames', '试做首尾帧', 15],
      ['design-sketch-board', '试做台灯草图', 15],
      ['whatsnew-layer-split', '试做海报分层', 9],
      ['whatsnew-transparent-png', '试做透明素材', 10],
      ['basics-inspire-agent', '试做音箱提案', 9],
      ['whatsnew-agent-v2', '试查素材引用', 8],
    ]) {
      const course = recordings.find(item => item.path.endsWith('/' + id));
      assert.equal(course.chapters.length, count);
      await picker.selectOption(course.path);
      await checks.getByText(new RegExp('学院本机录屏 · ' + count + ' 章，发布前请试播')).waitFor();
      assert.equal(
        await page.getByRole('link', { name: new RegExp(label) }).getAttribute('href'),
        '/academy/course-' + id + '?drill=1',
      );
      assert.equal(await page.getByRole('link', { name: /试播本机录屏/ }).getAttribute('href'), course.url);
      if (id === 'whatsnew-toolbar-custom') {
        const summary = page.locator('[name=summary]');
        const saved = await summary.inputValue();
        await summary.fill('图片、视频和 3D 节点的工具栏支持自定义。工具栏偏好会随账号同步。');
        const memory = checks.getByText(/请核对摘要的顶栏同步说法/);
        const kinds = checks.getByText(/请核对摘要的自定义范围/);
        await memory.waitFor();
        await kinds.waitFor();
        await memory.scrollIntoViewIfNeeded();
        await page.screenshot({ path: '.local/desk-toolbar-review.png' });
        await summary.fill('图片顶栏可以自定义，换设备时请重新检查。');
        await memory.waitFor({ state: 'detached' });
        await kinds.waitFor({ state: 'detached' });
        await summary.fill('恢复此版本会另存为新画布，绝不覆盖现稿。放回画布后自动恢复所有连线。');
        const restore = checks.getByText(/请核对摘要的恢复按钮/);
        const links = checks.getByText(/请核对摘要的连线说明/);
        await restore.waitFor();
        await links.waitFor();
        await restore.scrollIntoViewIfNeeded();
        await page.screenshot({ path: '.local/desk-recovery-review.png' });
        await summary.fill('「恢复此版本」会覆盖当前画布，保留两版请选「恢复到新画布」。');
        await restore.waitFor({ state: 'detached' });
        await links.waitFor({ state: 'detached' });
        await summary.fill(saved);
      }
    }
    const voice = recordings.find(item => item.path.endsWith('/basics-video-edit-audio'));
    assert.equal(voice.chapters.length, 16);
    await picker.selectOption(voice.path);
    await checks.getByText(/学院本机录屏 · 16 章，发布前请试播/).waitFor();
    assert.equal(
      await page.getByRole('link', { name: /试做短片配音/ }).getAttribute('href'),
      '/academy/course-basics-video-edit-audio?drill=1',
    );
    assert.equal(await page.getByRole('link', { name: /试播本机录屏/ }).getAttribute('href'), voice.url);
    const lamp = recordings.find(item => item.path.endsWith('/whatsnew-3d-parts-recolor'));
    assert.equal(lamp.chapters.length, 8);
    await picker.selectOption(lamp.path);
    await checks.getByText(/学院本机录屏 · 8 章，发布前请试播/).waitFor();
    assert.equal(
      await page.getByRole('link', { name: /试做台灯配色/ }).getAttribute('href'),
      '/academy/course-whatsnew-3d-parts-recolor?drill=1',
    );
    assert.equal(await page.getByRole('link', { name: /试播本机录屏/ }).getAttribute('href'), lamp.url);
    await picker.selectOption(film.path);
    await checks.getByText(/学院本机录屏 · 10 章，发布前请试播/).waitFor();
    assert.equal(await page.getByRole('link', { name: /试播本机录屏/ }).getAttribute('href'), film.url);
    assert.equal(await page.locator('.tupu-chapter-row').count(), 0);
    await apply.click();
    await checks.getByText('10 个章节 · 10 个已填写跟练步骤', { exact: true }).waitFor();
    const chapters = page.locator('.tupu-chapter-row');
    const imported = await chapters.evaluateAll(rows =>
      rows.map(row => {
        const [time, title, step] = row.querySelectorAll('input');
        return { seconds: time.valueAsNumber, title: title.value, step: step.valueAsNumber };
      }),
    );
    assert.deepEqual(imported, film.chapters);
    assert.equal(await apply.count(), 0);
    assert.doesNotMatch(await checks.innerText(), /建议补充对应视频|可添加教学视频或直链/);
    // 切换到九步录屏时，编辑改过的标题应保留，检查面板提示越界，不自动替换章节。
    await chapters.first().getByLabel('章节标题').fill('花展延期，保留原稿');
    const mismatch = page.getByRole('link', { name: /对照录屏第 2 章/ });
    assert.equal(await mismatch.count(), 0);
    const time = chapters.nth(1).getByLabel('开始时间（秒）');
    const second = film.chapters[1].seconds;
    await time.fill(String(second + 1));
    await checks.getByText(/第 2 章与录屏不同/).waitFor();
    assert.equal(await mismatch.getAttribute('href'), film.url + '#t=' + second);
    await time.fill(String(second));
    await mismatch.waitFor({ state: 'hidden' });
    await picker.selectOption('/app/practice/tupu-whats-new/whatsnew-seedance-video-edit');
    await checks.getByText(/第 10 章指向第 10 步，本课共 9 步/).waitFor();
    assert.equal(await chapters.first().getByLabel('章节标题').inputValue(), '花展延期，保留原稿');
    assert.equal(await chapters.count(), 10);
    assert.equal(await apply.count(), 0);
    assert.deepEqual(attempts, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
