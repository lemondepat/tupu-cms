import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { initializeCanvas, readPsd } from 'ag-psd';

const host = 'http://127.0.0.1:1337';
const route = '/learn/image-editor/';
const workshop = '/academy/course-whatsnew-image-editor?drill=1';
const source = process.env.TUPU_SAMPLE_EXPORT === '1';
initializeCanvas(
  () => assert.fail('图层应以像素形式读取'),
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);
const click = (scope, name) => scope.getByRole('button', { name, exact: true });
const step = n => '已完成 ' + n + ' 项';
async function run(t, mobile = false) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({
    locale: 'zh-CN',
    isMobile: mobile,
    hasTouch: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 950 },
    acceptDownloads: true,
    serviceWorkers: 'block',
  });
  const errors = [],
    rejected = [];
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(rejected, []);
  });
  page.setDefaultTimeout(5500);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin !== host || req.method() !== 'GET' || /^\/(api|mcp|admin)\b/.test(u.pathname)) {
      rejected.push([req.method(), u.pathname]);
      return route.abort();
    }
    return route.continue();
  });
  const editor = page.getByRole('dialog', { name: '图片编辑', exact: true });
  const surface = editor.locator('.poster-stage canvas.upper-canvas');
  const task = async n =>
    page
      .locator('#progress')
      .getByText(n + ' / 3', { exact: true })
      .waitFor();
  const select = async name => {
    if (mobile) await editor.getByRole('button', { name: /^图层/ }).tap();
    await editor.getByRole('option', { name, exact: true }).click();
  };
  const button = name => click(editor, name);
  async function download(trigger) {
    const [event] = await Promise.all([page.waitForEvent('download'), trigger.click()]);
    return readFile(await event.path());
  }
  async function poster(format) {
    await button('下载').click();
    const item = page.getByRole('menuitem', { name: '下载 ' + format, exact: true });
    if (format === 'PNG') return download(item);
    await item.click();
    const panel = page.getByRole('dialog', { name: '导出 PSD' });
    return download(click(panel, '导出 PSD'));
  }
  try {
    await page.goto(host + route);
    await surface.waitFor();
    await task(0);
    const original = mobile ? null : await poster('PNG');
    await select('花朵');
    await button('调色').click();
    await editor.getByLabel('饱和度数值').fill('-100');
    await button('完成').click();
    await task(1);
    await select('展期');
    if (mobile) {
      const edit = button('编辑文字');
      if (await edit.isVisible()) await edit.tap();
      else {
        const size = await surface.boundingBox();
        await surface.tap({ position: { x: size.width * 0.911, y: size.height * 0.873 } });
      }
    } else {
      const size = await surface.boundingBox();
      await surface.dblclick({ position: { x: size.width * 0.911, y: size.height * 0.873 } });
    }
    await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText('04.16 – 05.31');
    if (mobile && (await button('完成编辑').isVisible())) await button('完成编辑').tap();
    else await page.keyboard.press('Escape');
    await task(2);
    if (!mobile) {
      await button('按住对比').hover();
      await page.mouse.down();
      await editor.locator('.editor-original').waitFor();
      await page.mouse.up();
      await editor.locator('.editor-original').waitFor({ state: 'hidden' });
    }
    await page.reload();
    await surface.waitFor();
    await task(2);
    await select('花朵');
    await button('调色').click();
    assert.equal(await editor.getByLabel('饱和度数值').inputValue(), '-100');
    await button('提取素材').click();
    const picker = page.getByRole('dialog', { name: '提取素材', exact: true });
    await click(picker, '当前效果').click();
    const flower = await download(click(picker, '下载'));
    await click(picker, '关闭').click();
    await task(3);
    async function inspect(binary, subject) {
      return page.evaluate(
        async ({ b64, subject }) => {
          const bitmap = await createImageBitmap(
            new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/png' }),
          );
          const c = document.createElement('canvas');
          c.width = bitmap.width;
          c.height = bitmap.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(bitmap, 0, 0);
          const data = ctx.getImageData(0, 0, c.width, c.height).data;
          let alpha = 0,
            solid = 0,
            ink = 0,
            rgb = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (!data[i + 3]) alpha++;
            if (data[i + 3] > 230) {
              solid++;
              if (data[i] + 80 < data[i + 2]) ink++;
              if (data[i] !== data[i + 1] || data[i + 1] !== data[i + 2]) rgb++;
            }
          }
          return { size: [c.width, c.height], alpha, solid, ink, rgb };
        },
        { b64: binary.toString('base64'), subject },
      );
    }
    const info = await inspect(flower, true);
    assert.ok(info.alpha > 1000 && info.solid > 1000 && info.rgb === 0, JSON.stringify(info));
    if (!mobile) {
      const png = await poster('PNG');
      const full = await inspect(png, false);
      assert.deepEqual(full.size, [720, 880]);
      assert.ok(full.ink > 2000, '标题和展期应保留蓝色');
      const bytes = await poster('PSD');
      const psd = readPsd(bytes, { useImageData: true });
      const layers = psd.children.flatMap(group => group.children || [group]);
      const dates = layers.find(l => l.name === '展期');
      assert.equal(dates?.text?.text, '04.16 – 05.31');
      assert.ok(layers.some(l => l.name === '花朵'));
      assert.equal(layers.find(l => l.name === '花期')?.text?.text, '花 期');
      assert.deepEqual([psd.width, psd.height], [720, 880]);
      if (source) {
        for (const [name, data] of Object.entries({
          'bloom-original.png': original,
          'bloom-finished.png': png,
          'bloom-flower.png': flower,
          'bloom-finished.psd': bytes,
        }))
          await writeFile('.local/' + name, data);
        await page.screenshot({ path: '.local/flower-delivery.png' });
        console.log(
          '图片编辑器交付',
          info,
          full,
          layers.map(l => l.name),
        );
      }
    }
    await button('保存修改').click();
    await page.waitForURL(host + workshop);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('tupu.learn.bloom.result'))), [
      true,
      true,
      true,
    ]);
    await page.goto(host + route);
    await surface.waitFor();
    await task(3);
    await button('一键恢复').click();
    await task(0);
    await button('撤销').click();
    await task(3);
  } catch (e) {
    await page.screenshot({ path: '.local/flower-failure-' + (mobile ? 'mobile' : 'desktop') + '.png' });
    throw e;
  }
}
test('花展改期能在主站编辑器真改字、调色、提取透明素材、下载可编辑 PSD、保存与撤销，不请求业务接口', async t =>
  run(t));
test('手机花展练习能修改日期、下载黑白花朵、续练和回到课程', async t => run(t, true));

for (const mobile of [false, true])
  test(
    (mobile ? '手机' : '桌面') + '音箱主视觉能改标题、设置字号、隐藏副标题，保存后与花展练习隔离',
    async t => {
      const browser = await chromium.launch({ channel: 'chrome' });
      const page = await browser.newPage({
        locale: 'zh-CN',
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
        isMobile: mobile,
        hasTouch: mobile,
        acceptDownloads: true,
        serviceWorkers: 'block',
      });
      const problems = [];
      t.after(async () => {
        await browser.close();
        assert.deepEqual(problems, []);
      });
      page.setDefaultTimeout(5600);
      page.on('pageerror', e => problems.push(e.message));
      await page.route('**/*', r => {
        const req = r.request(),
          url = new URL(req.url());
        if (url.origin === host && req.method() === 'GET' && !/^\/(api|admin|mcp)\b/.test(url.pathname))
          return r.continue();
        problems.push([req.method(), url.pathname]);
        return r.abort();
      });
      const editor = page.getByRole('dialog', { name: '图片编辑', exact: true });
      const button = name => click(editor, name);
      const layers = () => editor.getByRole('button', { name: /^图层/ }).tap();
      const layer = name => editor.getByRole('option', { name, exact: true });
      const surface = editor.locator('canvas.upper-canvas');
      const progress = async n =>
        page
          .locator('#progress')
          .getByText(n + ' / 3', { exact: true })
          .waitFor();
      try {
        await page.goto(host + route + '?project=speaker');
        await surface.waitFor();
        await progress(0);
        if (mobile) await layers();
        await layer('主标题').click();
        if (mobile) await button('编辑文字').tap();
        else {
          const size = await surface.boundingBox();
          await surface.dblclick({ position: { x: size.width * 0.5, y: size.height * 0.232 } });
        }
        await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
        await page.keyboard.press('ControlOrMeta+a');
        await page.keyboard.insertText('听见日常');
        if (mobile && (await button('完成编辑').isVisible())) await button('完成编辑').tap();
        else await page.keyboard.press('Escape');
        await progress(1);
        const size = editor.getByRole('spinbutton', { name: '字号', exact: true });
        await size.fill('100');
        await size.press('Enter');
        await progress(2);
        if (mobile) await layers();
        await click(layer('副标题').locator('..'), '隐藏').click();
        if (mobile) await layer('主标题').click();
        await progress(3);
        await page.reload();
        await surface.waitFor();
        await progress(3);
        await button('下载').click();
        const [item] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('menuitem', { name: '下载 PNG', exact: true }).click(),
        ]);
        const png = await readFile(await item.path());
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1280, 960]);
        assert.ok(png.length > 400000, '导出的客厅背景应完整');
        await writeFile('.local/speaker-export-' + (mobile ? 'phone' : 'desktop') + '.png', png);
        await button('保存修改').click();
        await page.waitForURL(host + '/academy/course-basics-multi-ref?drill=1&poster=1');
        assert.deepEqual(
          await page.evaluate(() => JSON.parse(localStorage.getItem('tupu.learn.speaker.result'))),
          [true, true, true],
        );
        await page.getByText('排版已完成 · 3 / 3', { exact: true }).waitFor();
        await page.goto(host + route);
        await surface.waitFor();
        await progress(0);
        if (mobile) await layers();
        await layer('花朵').waitFor();
      } catch (e) {
        await page.screenshot({ path: '.local/speaker-failure-' + mobile + '.png' });
        throw e;
      }
    },
  );
