// Save a local sample handoff and inspect the studio at desktop and touch widths.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/frames/';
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
    const panel = p.locator('.fl-lab');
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
    await p.goto('/academy/course-basics-video-frames');
    await shot('study');
    await act('五帧对照');
    await shot('before');
    await act('试做首尾帧');
    await act('试试接反');
    await shot('reverse');
    await act('断开环绕特写');
    await act('接入环绕特写');
    await shot('wire');
    await act('写运镜说明');
    await act('一键填入示例提示词');
    await shot('wrong');
    await act('按样片设置');
    await shot('camera');
    await act('查看样片');
    await act('检查五帧');
    await act('看第 61 帧');
    await shot('rim');
    await p.locator('summary').filter({ hasText: '导出五帧运镜分镜单' }).click();
    await save('分镜单 PNG', '五帧分镜单.png');
    await save('审片包 ZIP', '五帧审片包.zip');
    await shot('sheet', p.locator('.fms'));
    await act('看第 121 帧');
    await act('滑动对比');
    await shot('edge', p.locator('.fmc'));
    await act('用尾帧接下一镜');
    await act('看下一镜演示');
    await p.locator('.film-index button').nth(3).click();
    await p.waitForFunction(() => document.querySelector('.fl-lab video').readyState >= 2);
    await shot('bridge');
    await act('回到提帧台');
    await act('自动关键帧');
    await act('提取到本页');
    await panel.getByRole('alert').waitFor();
    await shot('auto');
    await act('尾帧');
    await act('提取到本页');
    await save('下载 PNG', '下一镜起点.png');
    await shot('next');
    await save('下载下一镜练习包', '下一镜练习包.zip');
    await act('首帧');
    await act('JPG');
    await act('提取到本页');
    await save('下载 JPG', '晨光开头.jpg');
    await act('手动截帧');
    await p.getByRole('slider', { name: '定位帧号' }).fill('61');
    await act('PNG');
    await act('提取到本页');
    await save('下载 PNG', '晨光半程.png');
    await p.close();
  }
} finally {
  await browser.close();
}
