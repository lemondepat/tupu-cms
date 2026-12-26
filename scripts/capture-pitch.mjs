// Capture original Academy layouts from the local, isolated reader. Use --sample
// to refresh the three thumbnails, the default keeps all output under .local/.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = '.local/agent-field';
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
  const picture = async name => {
    const image = await page
      .locator('.pitch-art canvas')
      .evaluate(c => c.toDataURL('image/jpeg', 0.94).split(',')[1]);
    await writeFile(samples + '/speaker-' + name + '.jpg', Buffer.from(image, 'base64'));
  };
  const check = async name => {
    const dims = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    console.log(name, dims);
    assert.equal(...dims);
    await page.screenshot({ path: dir + '/' + name + '.png', scale: 'css' });
  };
  await page.goto('/academy/course-basics-inspire-agent?drill=1');
  await page.locator('.pitch-large').waitFor();
  await picture('reading');
  await check('pitch');
  await click('双人晚餐');
  await page.locator('.pitch-large').waitFor();
  await picture('dinner');
  await click('预演提案');
  await page.locator('dialog[open].pitch-screen').waitFor();
  await check('preview');
  await page.keyboard.press('Escape');
  for (const [name, file] of [
    ['下载提案 PNG', 'dinner.png'],
    ['画布素材 ZIP', 'proposal.zip'],
  ]) {
    const [dl] = await Promise.all([page.waitForEvent('download'), click(name)]);
    await dl.saveAs(dir + '/' + file);
  }
  await page.goto('/academy/course-whatsnew-agent-v2');
  const card = page.locator('.plan-preview');
  await card.waitFor();
  await card.evaluate(el => Promise.all(Array.from(el.querySelectorAll('img'), im => im.decode())));
  await card.screenshot({ path: samples + '/agent-bloom.jpg', quality: 94 });
  await check('plan');
  await click('核对 Agent 指令');
  await click('检查草稿');
  await check('check');
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 780 });
    await page.emulateMedia({ colorScheme: 'dark' });
    for (const id of ['basics-inspire-agent', 'whatsnew-agent-v2']) {
      await page.goto('/academy/course-' + id + '?drill=1');
      await page.locator('.agent-lab textarea:visible').waitFor();
      if (id === 'whatsnew-agent-v2') await click('引用素材');
      else await page.locator('.pitch-large').waitFor();
      await page.locator('.agent-lab').evaluate(el => el.scrollIntoView());
      await check(id + '-' + width);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
