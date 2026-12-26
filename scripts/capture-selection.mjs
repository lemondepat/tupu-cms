// Capture original Academy layouts from the local, isolated reader. Use --sample
// to refresh the citrus proof sheet, the default keeps all output under .local/.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = '.local/proof-field';
const samples = process.argv.includes('--sample') ? 'public/learn/media' : dir;
await mkdir(dir, { recursive: true });
const host = 'http://127.0.0.1:1337';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    locale: 'zh-CN',
    acceptDownloads: true,
    viewport: { width: 1440, height: 960 },
    colorScheme: 'light',
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.setDefaultTimeout(9000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => {
    if (e.type() === 'error' && e.text().includes('Content Security Policy')) errors.push(e.text());
  });
  await page.route('**/*', r => {
    if (
      r
        .request()
        .url()
        .startsWith(host + '/') &&
      r.request().method() === 'GET'
    )
      return r.continue();
    errors.push('blocked ' + r.request().method());
    return r.abort();
  });
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const lab = page.locator('.proof');
  const shot = async name => {
    await page.evaluate(() => document.fonts.ready);
    await lab.locator('img').evaluateAll(async els => Promise.all(els.map(el => el.decode())));
    await page.waitForTimeout(85);
    const sizes = await lab.evaluate(el => [
      el.scrollWidth,
      el.clientWidth,
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    console.log(name, sizes);
    assert.equal(sizes[0], sizes[1]);
    assert.equal(sizes[2], sizes[3]);
    await lab.screenshot({
      path: dir + '/' + name + '.png',
      scale: 'css',
      style: '.site-header,body>div>header,.topbar{visibility:hidden!important}',
    });
  };
  const url = '/academy/course-basics-prompt-models?drill=1';
  await page.goto(url);
  await lab.waitFor();
  await shot('selection');
  await page.screenshot({ path: dir + '/desktop.png', scale: 'css' });
  await click('侧光广告');
  await click('差异叠加');
  await shot('layer');
  await click('单看 B 版');
  await click('把 B 版设为主图');
  await click('深底');
  await shot('mat');
  await click('SVG');
  await click('加入 SVG');
  await click('GIF');
  await click('加入 GIF');
  await click('核对交付');
  await page.getByLabel('内部审稿意见').fill('选 B。斜影让瓶身的厚度更明显，标题留在左上角的亮部。');

  for (const [name, file] of [
    ['下载交付 ZIP', 'citrus.zip'],
    ['内部选稿单 PNG', 'citrus.png'],
  ]) {
    const [save] = await Promise.all([page.waitForEvent('download'), click(name)]);
    await save.saveAs(dir + '/' + file);
  }
  const jpg = await lab.locator('canvas').evaluate(c => c.toDataURL('image/jpeg', 0.94).split(',')[1]);
  await writeFile(samples + '/citrus-proof.jpg', Buffer.from(jpg, 'base64'));
  await shot('report');
  await page.setViewportSize({ width: 320, height: 760 });
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await shot('mobile-report');
  await click('返回选稿');
  await shot('mobile-selection');
  await click('单看 A 版');
  await click('把 A 版设为主图');
  await shot('mobile-mat');
  await lab.locator('.proof-nav button').first().click();
  await click('看主站选稿演示');
  await shot('mobile-film');
  await page.setViewportSize({ width: 1440, height: 980 });
  await shot('history');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
