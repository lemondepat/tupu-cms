// Save a local sample handoff and inspect the studio at desktop and touch widths.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/sketch/';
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
        : r.abort()
    );
    const act = (name) => p.getByRole('button', { name, exact: true }).click();
    const panel = p.locator('.sk-work');
    const shot = async (label, loc = panel) => {
      await loc.waitFor();
      await p.waitForTimeout(200);
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      console.log(mobile ? 'narrow' : 'wide', label, w);
      await loc.screenshot({ path: dir + 'reader-' + (mobile ? 'm-' : '') + label + '.png' });
      assert.equal(w[0], w[1]);
    };
    await p.goto('/academy/course-design-sketch-board');
    await shot('study', p.locator('.sk-example'));
    await act('从线稿开始');
    await act('略偏右');
    await shot('wire');
    await act('从线稿接出图片');
    await act('从草图右侧新建图片');
    await act('一键填入示例提示词');
    await act('画质与比例');
    await act('3:4');
    await act('查看样片');
    await shot('portrait');
    await act('4:3');
    await act('查看样片');
    await shot('branch');
    await act('放大对照结构');
    await act('线稿叠图');
    await act('检查接头');
    await act('松绿');
    await shot('compare');
    await act('练习局部修改');
    await act('只换灯罩为拉丝香槟金，保留灯杆、底盘和轮廓，去掉红色记号。');
    await shot('redline');
    await act('整理材质提案');
    await shot('sheet');
    if (!mobile) {
      for (const key of ['提案 PNG', '设计交接包']) {
        const [item] = await Promise.all([p.waitForEvent('download'), act(key)]);
        await item.saveAs(dir + item.suggestedFilename());
      }
    }
    await act('用示例批注');
    await p.getByText('示例批注 · 1280 × 960').waitFor();
    await shot('annotated');
    if (!mobile) {
      for (const key of ['提案 PNG', '设计交接包']) {
        const [item] = await Promise.all([p.waitForEvent('download'), act(key)]);
        await item.saveAs(dir + '批注版-' + item.suggestedFilename());
      }
    }
    await p.goto('/cases/sample-design-sketch-board');
    await shot('case', p.locator('.case-grid'));
    await p.close();
  }
} finally {
  await browser.close();
}
