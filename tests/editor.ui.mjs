import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { base, credentials } from '../scripts/admin.mjs';
import { call } from '../scripts/mcp.mjs';

test('从中文后台选择课程，在预览中播放草稿或已发布教程的教学视频', async () => {
  const doc = (await call('list_article', { filters: { slug: { $eq: 'seedance-change-background' } } }))
    .results[0];
  assert.ok(doc, '请先创建演示教程 seedance-change-background');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1460, height: 970 } });
    page.setDefaultTimeout(12000);
    await page.goto(base + '/admin/auth/login');
    await page.locator('input[type=email]').fill(credentials().email);
    await page.locator('input[type=password]').fill(credentials().password);
    await page.locator('button[type=submit]').click();
    await page.waitForURL(/\/admin\/?$/);
    const edit = base + '/admin/content-manager/collection-types/api::article.article/' + doc.documentId;
    await page.goto(
      base +
        '/admin/content-manager/collection-types/api::article.article?page=1&pageSize=50&sort=createdAt:ASC',
    );
    await page.getByText(doc.title, { exact: true }).first().waitFor();
    await page.getByText('教程学院', { exact: true }).first().waitFor();
    await page.screenshot({ path: '.local/list.png' });
    await page.goto(edit);
    const picker = page.getByRole('combobox', { name: '选择互动课程' });
    await picker.waitFor();
    await page.getByText('发布前检查', { exact: true }).first().waitFor();
    await page
      .locator('.tupu-checks')
      .getByText(/已关联主站课程 · 9 步/)
      .waitFor();
    assert.equal(await picker.inputValue(), doc.practicePath);
    const preview = page.getByRole('link', { name: '打开预览' });
    await preview.waitFor();
    await page.getByRole('button', { name: '发布', exact: true }).first().waitFor();
    await page.screenshot({ path: '.local/editor.png' });
    await preview.click();
    const frame = page.frameLocator('iframe');
    const video = frame.locator('video');
    await video.waitFor();
    assert.equal(
      await frame.getByRole('link', { name: /开始练习|进入画布跟练/ }).getAttribute('href'),
      'https://tupu.design' + doc.practicePath,
    );
    await video.evaluate(async v => {
      v.muted = true;
      await v.play();
    });
    await video.evaluate(
      v =>
        new Promise(resolve => {
          v.addEventListener('timeupdate', () => {
            if (v.currentTime > 1) {
              v.pause();
              resolve(null);
            }
          });
        }),
      null,
      { timeout: 6000 },
    );
    assert.ok(await video.evaluate(v => v.currentTime > 0 && v.videoWidth > 0));
    await page.mouse.move(5, 100);
    await page.screenshot({ path: '.local/preview.png' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: '.local/preview-dark.png' });
    const speaker = (await call('list_article', { filters: { slug: { $eq: 'speaker-in-a-living-room' } } }))
      .results[0];
    if (
      speaker &&
      !speaker.video &&
      !speaker.videoUrl &&
      speaker.practicePath?.endsWith('/basics-multi-ref')
    ) {
      await page.goto(
        base + '/admin/content-manager/collection-types/api::article.article/' + speaker.documentId,
      );
      await picker.waitFor();
      await preview.click();
      await video.waitFor();
      assert.equal(await video.getAttribute('src'), '/learn/recordings/basics-multi-ref.mp4');
      await frame.getByRole('link', { name: '试做音箱海报' }).waitFor();
      assert.equal(await frame.locator('ol.chapters li').count(), speaker.chapters?.length || 15);
      await video.evaluate(
        async v => {
          v.muted = true;
          await v.play();
          v.pause();
        },
        null,
        { timeout: 6000 },
      );
      assert.equal(await video.evaluate(v => v.videoWidth), 1920);
      const groups = frame.locator('ol.chapters button');
      if (speaker.chapters?.length > 5) {
        await groups.nth(5).click();
        assert.ok(Math.abs((await video.evaluate(v => v.currentTime)) - speaker.chapters[5].seconds) < 0.18);
        assert.ok(await video.evaluate(v => v.paused));
        assert.equal(await groups.nth(5).getAttribute('aria-current'), 'true');
      }
      await page.screenshot({ path: '.local/preview-speaker.png' });
    }
    await page.goto(edit);
    const alternative = '/app/practice/tupu-whats-new/whatsnew-toolbar-custom';
    await picker.selectOption(alternative);
    assert.equal(await page.locator('[name=practicePath]').inputValue(), alternative);
    assert.match(await page.locator('[name=practiceTitle]').inputValue(), /工具栏/);
    const rowCount = await page.locator('.tupu-chapter-row').count();
    // 切换到 7 步的课时，原先 9 章的内容必须保留并提示越界。回到原课再测新增章节。
    const checks = page.locator('.tupu-checks');
    if (doc.chapters?.[7]?.step === 8) {
      await checks.getByText(/第 8 章指向第 8 步，本课共 7 步/).waitFor();
    }
    await picker.selectOption(doc.practicePath);
    await checks.getByText(/已关联主站课程 · 9 步/).waitFor();
    const lastStart = rowCount
      ? Number(await page.locator('.tupu-chapter-row').last().getByLabel(/开始时间/).inputValue())
      : 0;
    await page.getByRole('button', { name: /添加章节/ }).click();
    const row = page.getByRole('group', { name: '第 ' + (rowCount + 1) + ' 章', exact: true });
    await row.getByLabel(/开始时间/).fill(String(Math.floor(lastStart) + 1));
    await row.getByLabel('章节标题').fill('检查视频背景');
    await row.getByLabel('跟练步骤').fill('999');
    await page
      .locator('.tupu-checks')
      .getByText(/指向第 999 步，本课共/)
      .waitFor();
    await row.getByLabel('跟练步骤').fill('2');
    await page
      .locator('.tupu-checks')
      .getByText(/个已填写跟练步骤/)
      .waitFor();
    await row.getByRole('button', { name: /移除/ }).click();
    assert.equal(await page.locator('.tupu-chapter-row').count(), rowCount);
    // 这一步只验证表单联动，不保存或发布。
  } finally {
    await browser.close();
  }
});
