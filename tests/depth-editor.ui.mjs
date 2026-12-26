import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { readPsd } from 'ag-psd';
import sharp from 'sharp';
import { depthDrill, depthEditor, depthKey, depthReceipt, depthChecks } from '../reader/depth-model.ts';

const host = 'http://127.0.0.1:1337';
const delivery = host + depthDrill + '&step=13';
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

// 顶盖中央是实色金属。图层下移后，这一块不应再有荧光绿的字母。
async function greenInk(png) {
  const data = await sharp(png)
    .extract({ left: 500, top: 200, width: 200, height: 40 })
    .removeAlpha()
    .raw()
    .toBuffer();
  let count = 0;
  for (let i = 0; i < data.length; i += 3) {
    if (data[i + 1] > 210 && data[i + 1] - data[i + 2] > 60) count++;
  }
  return count;
}

for (const width of [1440, 320]) {
  test(`音箱图片编辑器 · ${width}px 下移大字、改中文标题、锁定、导出并重开`, async t => {
    const mobile = width === 320;
    const page = await browser.newPage({
      baseURL: host,
      viewport: { width, height: mobile ? 844 : 960 },
      locale: 'zh-CN',
      isMobile: mobile,
      hasTouch: mobile,
      colorScheme: mobile ? 'dark' : 'light',
      acceptDownloads: true,
      serviceWorkers: 'block',
    });
    const errors = [];
    t.after(async () => {
      await page.close();
      assert.deepEqual(errors, []);
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const req = route.request();
      const url = new URL(req.url());
      if (req.method() === 'GET' && url.origin === host) {
        // 只检查保存后的落点，避免运行课程页和覆盖另一套练习。
        if (url.href === delivery) return route.fulfill({ contentType: 'text/html', body: '<p>已保存</p>' });
        if (/^\/(learn\/(image-editor|kits)\/|tupu-logo\.svg$|favicon\.ico$)/.test(url.pathname))
          return route.continue();
      }
      errors.push([req.method(), url.pathname]);
      return route.abort();
    });
    const editor = page.getByRole('dialog', { name: '图片编辑', exact: true });
    const stage = editor.locator('canvas.upper-canvas');
    const button = name => editor.getByRole('button', { name, exact: typeof name === 'string' });
    const layer = name => editor.getByRole('option', { name, exact: true });
    const press = target => (mobile ? target.tap() : target.click());
    const showLayers = async () => {
      if (mobile) await button(/^图层/).tap();
    };
    const progress = async n => {
      await page
        .locator('#progress')
        .getByText(n + ' / 3', { exact: true })
        .waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    const open = async n => {
      await page.goto(depthEditor);
      await stage.waitFor();
      await progress(n);
    };
    async function download(format) {
      await press(button('下载'));
      let trigger = page.getByRole('menuitem', { name: '下载 ' + format });
      if (format === 'PSD') {
        await press(trigger);
        const panel = page.getByRole('dialog', { name: '导出 PSD' });
        trigger = panel.getByRole('button', { name: '导出 PSD' });
      }
      const [file] = await Promise.all([page.waitForEvent('download'), press(trigger)]);
      return readFile(await file.path());
    }

    await open(0);
    assert.ok((await greenInk(await download('PNG'))) > 100, '初稿大字应遮住顶盖');
    await showLayers();
    await press(layer('背景大字'));
    const position = editor.locator('button[title^="位置"]').first();
    await press(position);
    const down = page.getByText('下移', { exact: true });
    await press(down);
    await progress(1);
    if (mobile) await position.tap();
    else await page.keyboard.press('Escape');
    await down.waitFor({ state: 'hidden' });

    await showLayers();
    await press(layer('主标题'));
    if (mobile) await button('编辑文字').tap();
    else {
      const { width, height } = await stage.boundingBox();
      await stage.dblclick({ position: { x: width * 0.147, y: height * 0.479 } });
    }
    await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText('听见层次');
    if (mobile && (await button('完成编辑').isVisible())) await button('完成编辑').tap();
    else await page.keyboard.press('Escape');
    await progress(2);
    await showLayers();
    const speaker = layer('音箱主体').locator('..');
    await press(speaker.getByRole('button', { name: '锁定', exact: true }));
    await progress(3);
    if (mobile) await layer('主标题').tap();

    const png = await download('PNG');
    const meta = await sharp(png).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['png', 1280, 960]);
    assert.equal(await greenInk(png), 0, '定稿顶盖应完全露出');
    const psd = readPsd(await download('PSD'), {
      skipLayerImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
    assert.deepEqual([psd.width, psd.height], [1280, 960]);
    const layers = psd.children.flatMap(group => group.children || [group]);
    assert.deepEqual(
      layers.filter(item => !item.hidden).map(item => item.name),
      ['影棚底图', '接触投影', '背景大字', '音箱主体', '主标题', '产品说明', '系列编号'],
    );
    assert.equal(layers.find(item => item.name === '主标题')?.text?.text, '听见层次');
    assert.equal(layers.find(item => item.name === '背景大字')?.text?.text, 'ECHO');

    await press(button('保存修改'));
    await page.waitForURL(delivery);
    const [saved, checks] = await page.evaluate(
      ([key, receipt]) => [JSON.parse(localStorage.getItem(key)), JSON.parse(localStorage.getItem(receipt))],
      [depthKey, depthReceipt],
    );
    assert.deepEqual(checks, [true, true, true]);
    assert.deepEqual(depthChecks(saved.doc), checks);
    await open(3);
    await showLayers();
    await speaker.getByRole('button', { name: '解锁', exact: true }).waitFor();
  });
}
