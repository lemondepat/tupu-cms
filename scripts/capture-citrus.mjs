// Save a local sample handoff and inspect the studio at desktop and touch widths.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/citrus/';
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
    const panel = p.locator('.ct-lab');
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
    const ready = () => p.locator('.ct-proof[aria-busy="false"] img[src^="blob:"]').waitFor();
    await p.goto('/academy/course-design-poster-layout');
    await shot('paper');
    await act('深棕右栏');
    await shot('dusk');
    await act('浅色套版');
    await shot('light');
    await act('核对样片');
    await act('木盖');
    await shot('cap');
    await act('落款');
    await shot('foot');
    await act('试排香水海报');
    await act('接图');
    await act('从右侧接出图片');
    await act('一键填入示例提示词');
    await act('逐项核对');
    await shot('cable');
    await act('看固定样片');
    await act('改成侧栏版');
    await ready();
    await shot('proof');
    await act('试改错稿');
    await ready();
    await shot('typos');
    await act('校正主标题');
    await act('校正容量与浓度');
    await act('锁定落款');
    await ready();
    await act('保留一版');
    await act('检查交付');
    await ready();
    await shot('delivery');
    await save('预览 PNG', '晨光柑橘.png');
    await save('分层 PSD', '晨光柑橘.psd');
    await save('画布 ZIP', '香水排版画布.zip');
    await save('校对单 TXT', '香水校对单.txt');
    await save('下载练习包', '香水课程练习包.zip');
    await shot('kit', p.locator('#example-canvas'));
    await act('复用');
    await act('存为课堂模板');
    await act('套到浅色底图');
    await ready();
    await shot('template');
    await act('预览第 2 份稿');
    await ready();
    await shot('history');
    await act('退出预览');
    await act('试排这一版');
    await act('右栏');
    await p.getByRole('textbox', { name: '英文副标', exact: true }).fill('CITRUS / 02');
    await ready();
    await shot('variation');
    await act('检查交付');
    await ready();
    await save('预览 PNG', '浅底右栏.png');
    await save('分层 PSD', '浅底右栏.psd');
    await save('画布 ZIP', '浅底右栏.zip');
    await shot('custom');
    await act('复用');
    await act('演练 AI 排版历史');
    await shot('batch');
    await act('上一批');
    await act('本批原稿');
    await shot('switch');
    await act('确认切换');
    await act('撤销切换');
    await act('回到套版');
    await ready();
    await shot('return');
    await p.close();
  }
} finally {
  await browser.close();
}
