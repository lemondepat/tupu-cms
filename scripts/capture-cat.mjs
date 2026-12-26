// Capture the same exercise on a large screen and on a dark, narrow touch viewport.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = 'http://127.0.0.1:1337',
  folder = '.local/cat/';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
});
try {
  for (const width of [1440, 320]) {
    const mobile = width < 400;
    const p = await browser.newPage({
      baseURL: root,
      viewport: { width, height: mobile ? 760 : 950 },
      locale: 'zh-CN',
      deviceScaleFactor: 1,
      hasTouch: mobile,
      isMobile: mobile,
      colorScheme: mobile ? 'dark' : 'light',
      serviceWorkers: 'block',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    await p.route('**/*', (r) =>
      r.request().method() === 'GET' &&
      r
        .request()
        .url()
        .startsWith(root + '/')
        ? r.continue()
        : r.abort(),
    );
    p.setDefaultTimeout(6800);
    const button = (name, scope = p) => scope.getByRole('button', { name, exact: true });
    const act = async (name, scope) => (mobile ? button(name, scope).tap() : button(name, scope).click());
    const main = '/academy/course-basics-image-i2i?drill=1';
    const loc = p.locator('.cat-box').first();
    const shot = async (name, el = loc) => {
      await el.waitFor();
      await p.waitForTimeout(260);
      await el.screenshot({
        path: folder + 'reader-' + width + '-' + name + '.png',
        style: 'header.topbar,body>header,.site-header,.topbar {visibility:hidden!important}',
      });
      const sizes = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      console.log(width, name, sizes);
      assert.equal(sizes[0], sizes[1]);
    };
    await p.goto('/cases/sample-basics-image-i2i');
    await shot('compare');
    for (const zone of ['窗闩', '前爪', '毯边']) {
      await act(zone, loc);
      await shot(zone);
    }
    await p.goto(main + '&step=5');
    await shot('empty');
    await act('新建图片节点', loc);
    await shot('node');
    await act('补写第二稿', loc);
    await act('核对这次输入', loc);
    await shot('write');
    await act('对照两份试稿', loc);
    await shot('history');
    await act('差异叠加', loc);
    await shot('fade');
    await act('退出叠加', loc);
    const extra = loc.locator('.cat-extra');
    const toggle = () => (mobile ? extra.locator('summary').tap() : extra.locator('summary').click());
    await toggle();
    await act('演练提交日落', extra);
    await act('等待中换成雨后', extra);
    await act('等结果回来', extra);
    await shot('waiting', extra);
    await act('重来', extra);
    await act('演练提交日落', extra);
    await act('等结果回来', extra);
    await act('出图后换成雨后', extra);
    await shot('waited', extra);
    await act('带木窗午后去接图', loc);
    await shot('wire');
    await act('接出图片', loc);
    await act('插入 @image1', loc);
    await act('断开此输入', loc);
    await shot('lost');
    await act('+参考', loc);
    await act('连原节点 · 木窗午后', loc);
    await act('回放落日样片', loc);
    await shot('sun');
    await act('主图换成白窗', loc);
    await shot('wrong');
    await act('主图换成木窗', loc);
    await act('复制木窗并改接副本', loc);
    await act('主图换成白窗', loc);
    await shot('copy');
    await toggle();
    await act('断开木窗图', extra);
    await act('重新接回木窗图', extra);
    await shot('reverse', extra);
    await act('按新顺序重插编号', extra);
    await shot('order', extra);
    await act('用木窗两张做橱窗图', loc);
    const pair = async (name) => {
      await p.locator('.cat-prints[aria-busy=false] .chosen img').first().waitFor();
      await shot(name);
    };
    const take = async (name, file) => {
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 12000 }), act(name, loc)]);
      await d.saveAs(folder + width + '-' + (file || d.suggestedFilename()));
    };
    await pair('pair');
    await take('双稿画布 ZIP');
    await act('放大局部', loc);
    await act('日落之前', loc);
    await act('看单张', loc);
    await pair('crop');
    await take('当前 PNG');
    await act('完整照片', loc);
    await pair('after');
    await take('当前 PSD');
    await act('普通画布实录', loc);
    await shot('movie');
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
