// Save a local sample handoff and inspect the studio at desktop and touch widths.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/depth/';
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
    const panel = p.locator('.dp-lab');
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
    await p.goto('/academy/course-design-image-layers');
    await shot('example');
    await act('对照产品');
    await shot('compare');
    await act('发声孔');
    await shot('holes');
    await act('试做图文穿插');
    await act('从主图接出图片');
    await act('一键填入示例提示词');
    await shot('node');
    await act('查看影棚样片');
    await act('银色顶盖');
    await shot('check');
    await act('试排影棚海报');
    const ready = () => p.locator('.dp-proof[aria-busy="false"] img[src^="blob:"]').waitFor();
    await ready();
    await shot('layout');
    await act('下移一层');
    await act('锁定音箱主体');
    await act('填入「听见层次」');
    await act('试试框选音箱');
    await act('用示例框');
    await act('填入拆分示例');
    await shot('mask');
    await act('回到分层稿');
    await act('检查交付');
    await ready();
    await shot('deliver');
    await save('排版画布 ZIP', '音箱排版画布.zip');
    await save('整张 PNG', '影棚音箱.png');
    await save('分层 PSD', '影棚音箱.psd');
    await save('下载练习包', '影棚课程练习包.zip');
    await shot('kit', p.locator('#example-canvas'));
    await p.close();
  }
} finally {
  await browser.close();
}
