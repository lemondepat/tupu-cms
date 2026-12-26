// Check the breakfast brief and its red and blue outlines against the reference
// exported from the isolated Tupu editor. All network requests are local reads.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import JSZip from 'jszip';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { marked, tulipBoard, tulipDrill, notes } from '../reader/tulip.ts';
const host = 'http://127.0.0.1:1337',
  dir = '.local/tulip/board';
await mkdir(dir, { recursive: true });
function ink(p, red) {
  let l = 1280,
    r = 0,
    t = 960,
    b = 0,
    n = 0;
  for (let i = 0; i < p.length; i += 3) {
    if (red ? p[i] > 197 && p[i + 1] < 78 && p[i + 2] < 78 : p[i] < 63 && p[i + 1] > 97 && p[i + 2] > 197) {
      let x = (i / 3) % 1280,
        y = Math.floor(i / 3840);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
      n++;
    }
  }
  return { box: [l, r, t, b], n };
}
const b = await chromium.launch({ channel: 'chrome' });
try {
  for (const [w, h, mobile] of [
    [1540, 934, false],
    [390, 844, true],
    [844, 390, true],
  ]) {
    const page = await b.newPage({
      viewport: { width: w, height: h },
      baseURL: host,
      deviceScaleFactor: 1,
      hasTouch: mobile,
      isMobile: mobile,
      locale: 'zh-CN',
      serviceWorkers: 'block',
      colorScheme: mobile ? 'light' : 'dark',
    });
    const errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.routeWebSocket('**/*', (socket) => socket.close());
    await page.route('**/*', (r) => {
      if (
        r.request().method() === 'GET' &&
        r
          .request()
          .url()
          .startsWith(host + '/')
      )
        return r.continue();
      errors.push('unexpected request');
      return r.abort();
    });
    const shot = async (label) => {
      await page.waitForTimeout(240);
      await page.screenshot({ path: dir + '/' + w + '-' + label + '.png' });
      assert.ok(await page.evaluate(() => innerWidth === document.documentElement.scrollWidth));
    };
    const button = (name) => page.getByRole('button', { name, exact: true });
    const act = (name) => (mobile ? button(name).tap() : button(name).click());
    try {
      const withMask = w !== 390;
      await page.goto(tulipDrill + (withMask ? '&step=10' : '&step=8'));
      if (withMask) {
        await act('框住瓶身');
        await act('补上长影');
        await page.getByText(/瓶身 100% · 长影 100% · 左侧误选 0%/).waitFor();
        await act('写指令');
      }
      await act('分色标注');
      await act('带说明去画板');
      await page.waitForURL(host + tulipBoard + '&brief=1');
      const canvas = page.locator('.board-canvas');
      await canvas.waitFor();
      await shot('open');
      assert.equal(await page.locator('textarea').inputValue(), marked);
      await act('改选中区域');
      await act('矩形');
      await page.waitForTimeout(220);
      let box = await canvas.boundingBox(),
        scale = Math.min(box.width / 1280, box.height / 960);
      const at = ([x, y]) => [
        box.x + box.width / 2 + (x - 640) * scale,
        box.y + box.height / 2 + (y - 480) * scale,
      ];
      const click = async (pos) => {
        if (mobile) await page.touchscreen.tap(...at(pos));
        else await page.mouse.click(...at(pos));
        await page.waitForTimeout(mobile ? 470 : 100);
      };

      const start = [895, 121],
        stop = [1162, 711];
      if (mobile) {
        if (
          (await button('手指绘画').count()) &&
          (await button('手指绘画').getAttribute('aria-pressed')) === 'false'
        )
          await act('手指绘画');
        const touch = await page.context().newCDPSession(page);
        const move = (type, point) => {
          const [x, y] = at(point);
          return touch.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
          });
        };
        await move('touchStart', start);
        for (let i = 1; i <= 13; i++)
          await move(
            'touchMove',
            start.map((x, k) => x + ((stop[k] - x) * i) / 13),
          );
        await move('touchEnd', stop);
        await touch.detach();
      } else {
        await page.mouse.move(...at(start));
        await page.mouse.down();
        await page.mouse.move(...at(stop), { steps: 14 });
        await page.mouse.up();
      }
      await shot('red');
      assert.ok(await button('检查输入').isEnabled(), '先画出矩形');
      await act('蓝色');
      await act('套索');
      await page.waitForTimeout(220);
      box = await canvas.boundingBox();
      scale = Math.min(box.width / 1280, box.height / 960);
      const shadow = [
        [913, 633],
        [1092, 584],
        [1277, 727],
        [1277, 958],
        [1212, 958],
        [1034, 790],
        [953, 693],
      ];
      for (const point of shadow) await click(point);
      if (mobile) await click(shadow[0]);
      else await page.keyboard.press('Enter');
      await shot('blue');
      await act('检查输入');
      await page.locator('.sb-copy blockquote').waitFor();
      assert.equal(await page.locator('.sb-copy blockquote').innerText(), marked);
      assert.match(await page.locator('.sb-copy').innerText(), /2 个标记/);
      await shot('confirmation');
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: /下载 PNG/ }).click(),
      ]);
      await download.saveAs(dir + '/' + w + '-marks.png');
      const data = await readFile(await download.path()),
        sample = await readFile('public' + notes);
      const raw = async (src) => sharp(src).removeAlpha().raw().toBuffer();
      const [actual, reference] = await Promise.all([raw(data), raw(sample)]);
      assert.equal(actual.length, 1280 * 960 * 3);
      let count = 0;
      for (let i = 0; i < actual.length; i += 3)
        if (
          actual[i] !== reference[i] ||
          actual[i + 1] !== reference[i + 1] ||
          actual[i + 2] !== reference[i + 2]
        )
          count++;
      console.log(w, '主站标注与练习标注存在差异的像素数', count, 'PNG 字节相同', data.equals(sample));
      // The classroom has a different stage height, and touch positions round to CSS pixels.
      if (!mobile) assert.ok(count < 5000, '检查主站画板中的标注差异');
      for (const red of [true, false]) {
        const got = ink(actual, red),
          want = ink(reference, red);
        console.log(red ? '红框' : '蓝线', got, want);
        assert.ok(
          got.box.every((value, i) => Math.abs(value - want.box[i]) <= (mobile ? 20 : 10)),
          '检查主站画板坐标与颜色',
        );
        assert.ok(got.n >= want.n * 0.8 && got.n <= want.n * 1.2, '检查线条长度与粗细');
      }
      for (let y = 0; y < 960; y++) {
        const row = y * 3840;
        assert.ok(
          actual.subarray(row, row + 830 * 3).equals(reference.subarray(row, row + 830 * 3)),
          '保持餐具和桌面',
        );
      }
      await act('带检查结果回课堂 →');
      await page.waitForURL(host + tulipDrill + '&step=12');
      await page.getByText('画板检查 · 2 个标记').waitFor();
      await page.getByLabel('早餐画板 PNG').setInputFiles(dir + '/' + w + '-marks.png');
      const preview = page.getByLabel('我的早餐标注预览');
      await preview.waitFor();
      await preview.scrollIntoViewIfNeeded();
      await shot('attached');
      const [pack] = await Promise.all([page.waitForEvent('download'), act('交接包 ZIP')]);
      await pack.saveAs(dir + '/' + w + '-handoff.zip');
      const zip = await JSZip.loadAsync(await readFile(await pack.path()), { checkCRC32: true });
      assert.equal(Object.keys(zip.files).length, withMask ? 7 : 5);
      assert.equal(!!zip.file('04-黑白范围.png'), withMask);
      assert.equal(!!zip.file('05-试拼.png'), withMask);
      const guide = await zip.file('06-修图说明.txt').async('string');
      assert.ok(guide.includes(marked) && guide.includes('2 个标记 · 改选中区域 · 新建节点'));
      assert.ok((await raw(await zip.file('07-我的画板标注.png').async('nodebuffer'))).equals(actual));
      console.log(w, '交接包已核对', Object.keys(zip.files).length, '份，个人标注逐像素一致');
      assert.deepEqual(errors, []);
      await rm(dir + '/' + w + '-issue.png', { force: true });
    } catch (e) {
      await page.screenshot({ path: dir + '/' + w + '-issue.png' });
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await b.close();
}
