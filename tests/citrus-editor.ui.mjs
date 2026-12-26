import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { readPsd } from 'ag-psd';
import sharp from 'sharp';
import {
  citrusDrill,
  citrusEditor,
  citrusKey,
  citrusReceipt,
  citrusChecks,
  brief,
  labels,
  pictures,
} from '../reader/citrus-model.ts';

const host = 'http://127.0.0.1:1337';
const delivery = host + citrusDrill + '&step=14';
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

async function area(png, x, y, w, h) {
  return sharp(png).extract({ left: x, top: y, width: w, height: h }).removeAlpha().raw().toBuffer();
}

for (const width of [1440, 320]) {
  test(`香水图片编辑器 · ${width}px 校对标题和容量、锁定落款、导出并重开`, async t => {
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
        if (/^\/(learn\/(image-editor|kits|media)\/|tupu-logo\.svg$|favicon\.ico$)/.test(url.pathname))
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
      await page.goto(citrusEditor);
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

    async function correct(field, text, x, y) {
      await showLayers();
      await press(layer(labels[field]));
      if (mobile) await button('编辑文字').tap();
      else {
        const bounds = await stage.boundingBox();
        await stage.dblclick({ position: { x: (bounds.width * x) / 1280, y: (bounds.height * y) / 960 } });
      }
      await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.insertText(text);
      if (mobile && (await button('完成编辑').isVisible())) await button('完成编辑').tap();
      else await page.keyboard.press('Escape');
    }
    await open(0);
    // 练习页可以看系统模板。主站的账户模板和 AI 排版不会被误触发。
    const tab = name => editor.getByRole('tab', { name, exact: true });
    await press(button('模板'));
    await press(tab('我的模板'));
    await editor.getByText(/练习稿只保存在本机/).waitFor();
    assert.ok(await button('存为模板').first().isDisabled());
    await press(tab('AI 排版'));
    await editor.getByText(/练习页不调用 AI/).waitFor();
    assert.ok(await editor.locator('button.poster-ai-go').isDisabled());
    await press(tab('系统模板'));
    assert.ok((await editor.locator('button.poster-template').count()) > 0);
    await press(editor.getByRole('complementary', { name: '模板' }).getByRole('button', { name: '收起' }));
    const first = await download('PNG');
    await correct('hero', '晨光\n柑橘', 128, 319);
    await progress(1);
    await correct('amount', '50ml EDP', 109, 847);
    await progress(2);
    await showLayers();
    const amount = layer(labels.amount).locator('..');
    await press(amount.getByRole('button', { name: '锁定', exact: true }));
    await progress(3);
    if (mobile) await layer(labels.hero).tap();
    const final = await download('PNG');
    const meta = await sharp(final).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['png', 1280, 960]);
    for (const [left, top, w, h, changed] of [
      [50, 213, 340, 357, true],
      [56, 820, 334, 64, true],
      [475, 62, 331, 809, false],
      [56, 94, 351, 64, false],
    ]) {
      const [a, b] = await Promise.all([first, final].map(png => area(png, left, top, w, h)));
      assert.equal(!a.equals(b), changed, '检查排字是否只更改标题和容量');
    }
    const psd = readPsd(await download('PSD'), {
      skipLayerImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
    assert.deepEqual([psd.width, psd.height], [1280, 960]);
    const layers = psd.children.flatMap(group => group.children || [group]);
    const texts = layers.filter(l => !l.hidden && l.text);
    assert.equal(texts.length, 4);
    for (const [id, name] of Object.entries(labels)) {
      assert.equal(texts.find(t => t.name === name)?.text.text.replace(/[\r\n]/g, ''), brief[id]);
    }
    await press(button('保存修改'));
    await page.waitForURL(delivery);
    const [saved, checks] = await page.evaluate(
      ([key, receipt]) => [JSON.parse(localStorage.getItem(key)), JSON.parse(localStorage.getItem(receipt))],
      [citrusKey, citrusReceipt],
    );
    assert.deepEqual(checks, [true, true, true]);
    assert.deepEqual(citrusChecks(saved.doc), checks);
    assert.equal(saved.doc.base.src, pictures.water);
    assert.equal(saved.doc.layers.find(l => l.id === 'hero').text, '晨光\n柑橘');
    await open(3);
    await showLayers();
    await amount.getByRole('button', { name: '解锁', exact: true }).waitFor();
  });
}
