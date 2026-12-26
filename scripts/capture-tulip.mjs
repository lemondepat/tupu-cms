// Save a local sample handoff and inspect the studio at desktop and touch widths.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/tulip/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL: host,
      locale: 'zh-CN',
      colorScheme: mobile ? 'dark' : 'light',
      viewport: { width: mobile ? 320 : 1440, height: mobile ? 760 : 950 },
      isMobile: mobile,
      hasTouch: mobile,
      serviceWorkers: 'block',
    });
    p.on('pageerror', (e) => console.error(e.message));
    p.on('response', (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    p.setDefaultTimeout(8000);
    await p.route('**/*', (r) =>
      r.request().method() === 'GET' &&
      r
        .request()
        .url()
        .startsWith(host + '/')
        ? r.continue()
        : r.abort(),
    );
    const act = (name) => p.getByRole('button', { name, exact: true }).click();
    const panel = p.locator('.tp-box').first();
    const shot = async (label, loc = panel) => {
      await loc.waitFor();
      await p.waitForTimeout(200);
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      console.log(mobile ? 'narrow' : 'wide', label, w);
      await loc.screenshot({
        style: 'header.topbar,body > header,.site-header,.topbar {visibility:hidden!important}',
        path: dir + 'reader-' + (mobile ? 'm-' : '') + label + '.png',
      });
      assert.equal(w[0], w[1]);
    };
    const save = async (name, filename) => {
      const [download] = await Promise.all([p.waitForEvent('download'), act(name)]);
      await download.saveAs(dir + (mobile ? 'm-' : '') + filename);
    };
    const course = '/academy/course-design-inpaint-refine?drill=1&step=5';
    await p.goto('/cases/sample-design-inpaint-refine');
    await shot('before');
    await act('画板标注');
    await act('反光');
    await shot('notes');
    await p.goto(course);
    await p.getByRole('button', { name: '点瓶盖同一处', exact: true }).waitFor();
    await shot('start');
    await act('点瓶盖同一处');
    await shot('wide');
    await act('撤销一笔');
    await act('容差 6');
    await act('点瓶盖同一处');
    await shot('narrow');
    await act('清空范围');
    await act('框住瓶身');
    await act('试拼');
    await shot('halo');
    await act('补上长影');
    await shot('ready');
    await act('看画板实录');
    await p.locator('video').first().waitFor();
    await shot('movie');
    await act('关掉实录');
    await act('写指令');
    await act('接出图片');
    await act('换成白花');
    await shot('brief');
    await act('回放白花样片');
    await shot('replay');
    await act('检查交付');
    await shot('pack');
    await act('拉花');
    await act('与白花样片比');
    await shot('cup');
    await save('试拼 PNG', '窗边早餐试拼.png');
    await save('黑白范围 PNG', '窗边早餐黑白范围.png');
    await save('交接包 ZIP', '窗边早餐修图交接.zip');
    await save('下载练习包', '早餐课练习包.zip');
    await shot('kit', p.locator('#example-canvas'));
    await p.close();
  }
} finally {
  await browser.close();
}
