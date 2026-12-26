// Run after npm run build:reader with the standalone CMS listening on loopback.
// Export the same PNG and GLB files a reader can download from the lesson.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const host = 'http://127.0.0.1:1337';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 1440, height: 1100 },
    deviceScaleFactor: 2,
    acceptDownloads: true,
    serviceWorkers: 'block',
  });
  const problems = [];
  await page.route('**/*', r => {
    if (
      r.request().method() === 'GET' &&
      r
        .request()
        .url()
        .startsWith(host + '/')
    )
      return r.continue();
    problems.push('出现本机练习之外的请求');
    return r.abort();
  });
  page.on('pageerror', e => problems.push(e.message));
  page.setDefaultTimeout(12000);
  await page.goto(host + '/academy/course-whatsnew-3d-parts-recolor?drill=1');
  const view = page.locator('.lamp-view');
  await page.locator('.lamp-tag').waitFor();
  assert.equal(await view.getAttribute('data-mode'), 'WebGL');
  await page.addStyleTag({
    content:
      '.lamp-view{width:640px!important;border-radius:0!important}.lamp-view canvas{height:480px!important}.lamp-view button,.lamp-view span, .lamp-tag {display:none!important}',
  });
  const click = name => page.getByRole('button', { name, exact: true }).click();
  async function shot(key) {
    await page.evaluate(
      async () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))),
    );
    await view.screenshot({ path: 'public/learn/media/lamp-' + key + '.png' });
  }
  async function download(name, file) {
    const [item] = await Promise.all([page.waitForEvent('download'), click(name)]);
    const data = await readFile(await item.path());
    await writeFile('public/learn/kits/' + file, data);
  }
  await click('展开零件');
  await shot('parts');
  await click('合拢');
  await click('暖白');
  await shot('warm');
  await download('下载 A 版 GLB', 'lamp-warm.glb');
  await click('B 版');
  await click('烟灰');
  await shot('smoke');
  await download('下载 B 版 GLB', 'lamp-smoke.glb');
  await click('并排看');
  await page.getByText('两版已对齐', { exact: true }).waitFor();
  await download('导出对比图', 'lamp-comparison.png');
  assert.deepEqual(problems, []);
  console.log('已通过台灯练习导出三张预览、两份 GLB 和一张配色提案。');
} finally {
  await browser.close();
}
