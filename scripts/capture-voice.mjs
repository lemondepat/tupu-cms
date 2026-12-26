// Run after build:reader with the local CMS listening on 1337. The sample is
// exported by the same client path as the lesson. Nothing is uploaded.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const dir = '.local/voice-field';
await mkdir(dir, { recursive: true });
const host = 'http://127.0.0.1:1337';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    acceptDownloads: true,
    locale: 'zh-CN',
    viewport: { width: 1440, height: 980 },
    colorScheme: 'light',
  });
  const blocked = [];
  await page.route('**/*', r => {
    if (
      r
        .request()
        .url()
        .startsWith(host + '/') &&
      r.request().method() === 'GET'
    )
      return r.continue();
    blocked.push(r.request().method() + ' ' + r.request().url());
    return r.abort();
  });
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => {
    console.error(e);
    blocked.push(e.message);
  });
  page.on('console', msg => {
    if (['warning', 'error'].includes(msg.type())) console.log(msg.text().slice(0, 180));
  });
  const panel = page.getByRole('region', { name: '短片配音台' });
  const click = name => panel.getByRole('button', { name, exact: true }).click();
  const set = (name, val) =>
    panel.getByLabel(name, { exact: true }).evaluate((el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, val);
  const save = async (name, file) => {
    const [download] = await Promise.all([page.waitForEvent('download'), click(name)]);
    await download.saveAs(file);
    console.log(download.suggestedFilename());
  };
  await page.goto('/academy/course-basics-video-edit-audio?drill=1');
  await panel.getByText('完整句').waitFor();
  console.log(await panel.innerText());
  await save('导出 MP4', dir + '/long.mp4');
  await click('去掉开场');
  await set('旁白入点', 0.5);
  await set('钢琴音量', 40);
  await click('试听混音');
  await page.waitForFunction(() => document.querySelector('.voice-stage video').currentTime > 1.75);
  await click('暂停混音');
  await page.locator('.classroom').scrollIntoViewIfNeeded();
  await page.locator('.classroom').screenshot({ path: dir + '/studio.png' });
  console.log(await panel.innerText());
  const sample = process.argv.includes('--sample') ? 'public/learn/kits/coffee-ad.mp4' : dir + '/short.mp4';
  await save('导出 MP4', sample);
  await save('混音 WAV', dir + '/short.wav');
  await save('下载同步字幕 SRT', dir + '/short.srt');
  await save('截取封面', dir + '/still.png');
  await page.setViewportSize({ width: 320, height: 800 });
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await panel.screenshot({ path: dir + '/mobile.png' });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await click('黄昏拉花');
  await save('导出 MP4', dir + '/latte.mp4');
  assert.deepEqual(blocked, []);
} finally {
  await browser.close();
}
