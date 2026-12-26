// Capture the two-role project using a fresh local browser. No sign-in or outbound requests.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir = '.local/review-host';
await mkdir(dir, { recursive: true });
const host = 'http://127.0.0.1:1337';
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const errors = [];
const page = await b.newPage({
  baseURL: host,
  serviceWorkers: 'block',
  locale: 'zh-CN',
  acceptDownloads: true,
  viewport: { width: 1440, height: 960 },
});
page.setDefaultTimeout(4200);
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/*', (r) => {
  if (
    r
      .request()
      .url()
      .startsWith(host + '/') &&
    r.request().method() === 'GET'
  )
    return r.continue();
  errors.push(r.request().method());
  return r.abort();
});
const btn = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' });
const click = (name, root) => btn(name, root).click();
const dialog = page.locator('.rv-dialog[open]');
const modal = (name) => click(name, dialog);
const shot = async (name, sel = '.rv-layout') => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(180);
  const dims = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
    ...[...document.querySelectorAll('.rv-frame,.rv-space,.rv-dialog[open],.rv-coach')].map(
      (e) => e.scrollWidth - e.clientWidth,
    ),
  ]);
  console.log(name, dims);
  await page
    .locator(sel)
    .first()
    .screenshot({
      path: dir + '/site-' + name + '.png',
      style: 'body>div>header,.topbar{visibility:hidden!important}',
    });
  assert.equal(dims[0], dims[1]);
  assert.ok(
    dims.slice(2).every((diff) => diff <= 1),
    name + ' width',
  );
};
async function visit(mobile) {
  const tag = mobile ? 'm-' : '';
  await page.setViewportSize(mobile ? { width: 320, height: 765 } : { width: 1440, height: 960 });
  await page.goto('/academy/client-review');
  await page.locator('.rv-space').waitFor();
  if (mobile) await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await page.waitForTimeout(410);
  await page.screenshot({ path: dir + '/site-' + tag + 'initial.png' });
  await shot(tag + 'opening', '.rv-frame');
  await click(/移出便签/);
  await modal('移出内部便签');
  await click('分享发布');
  await modal('复制客户演示链接');
  await click('客户视角');
  await click('开始看稿');
  await click('设计师视角');
  await btn('演示中', page.locator('.rv-frame')).waitFor();
  await click('查看 B 版');
  await click('客户视角');
  await shot(tag + 'follow', '.rv-frame');
  await click('跟随中');
  await click('关闭大图');
  await click('查看 A 版');
  await click('跟随');
  await click('关闭大图');
  await click('评论');
  await shot(tag + 'comment', '.rv-frame');
  await click('在 B 版旁落点');
  await modal('填入示例意见');
  await shot(tag + 'form', '.rv-dialog[open]');
  await modal('评论');
  await click('完成');
  await click('设计师视角');
  await click(/留言与评论/);
  await modal('填入示例回复');
  await modal('回复');
  await click('演示中', page.locator('.rv-frame'));
  await click('关闭演示分享', page.locator('.rv-frame'));
  await modal('确定关闭');
  const [download] = await Promise.all([page.waitForEvent('download'), click('下载内部改稿单')]);
  await download.saveAs(dir + '/' + tag + 'internal.png');
  await shot(tag + 'close');
  await click('客户视角');
  await shot(tag + 'gone', '.rv-frame');
}
try {
  await page.goto('/academy');
  await page.locator('.rv-entrances').waitFor();
  await shot('entrances', '.rv-entrances');
  await visit(false);
  await visit(true);
  for (const role of ['guest', 'host']) {
    await page.goto('/academy/client-review?watch=' + role + '&step=6');
    await page.waitForFunction(() => {
      const v = document.querySelector('.rv-movie video');
      return v?.readyState >= 2 && v.currentTime > 50 && v.textTracks[0]?.cues?.length === 16;
    });
    await shot(role, '.rv-movie');
  }
  console.log('errors', errors);
  assert.deepEqual(errors, []);
} catch (e) {
  await page.screenshot({ path: dir + '/site-fail.png' });
  console.log(
    await page
      .locator('.rv')
      .innerText()
      .then((s) => s.slice(0, 460))
      .catch(() => ''),
  );
  throw e;
} finally {
  await b.close();
}
