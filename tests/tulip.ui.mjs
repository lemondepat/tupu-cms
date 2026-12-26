import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { host, open, button, click } from './lesson-film-tools.mjs';
import JSZip from 'jszip';
import sharp from 'sharp';
import {
  tulipId,
  tulipDrill,
  tulipBoard,
  marked,
  remove,
  swap,
  before as original,
  after as end,
  notes,
} from '../reader/tulip.ts';
import { memoryKey } from '../reader/tulip-logic.ts';
const readWork = (p) => p.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), memoryKey);
const panel = (p) => p.locator('[aria-label="早餐修图台"]');
const ready = (p) => panel(p).locator('.tp-draw canvas').first().waitFor();
const fit = async (p) =>
  assert.ok(await p.evaluate(() => innerWidth === document.documentElement.scrollWidth));
const step = (i) => tulipDrill + '&step=' + i;
const summary = (p) => panel(p).locator('[role=status]').innerText();
const download = async (p, name) => {
  const [d] = await Promise.all([p.waitForEvent('download'), click(p, name)]);
  return readFile(await d.path());
};
test('从案例验小图。键盘拖动对照，换标注，课堂区分已有样片与干净原片', async (t) => {
  const p = await open(t, '/cases/sample-' + tulipId, true);
  const slider = p.getByRole('slider', { name: '对照原片与样片' });
  await slider.press('End');
  assert.equal(await slider.inputValue(), '100');
  await slider.press('Home');
  assert.equal(await slider.inputValue(), '0');
  await click(p, '画板标注');
  assert.equal(await p.locator('.tp-photo img').getAttribute('src'), notes);
  await click(p, '拉花');
  await fit(p);
  await p.getByRole('link', { name: '试圈水瓶和长影' }).click();
  await ready(p);
  await click(p, '写指令');
  await click(p, '白花样片');
  await click(p, '接出图片');
  await click(p, '只移除水瓶');
  assert.equal(await p.getByRole('textbox', { name: '修图说明' }).inputValue(), remove);
  assert.ok(await button(p, '回放白花样片').isDisabled());
  await click(p, '早餐原片');
  await click(p, '接出图片');
  await click(p, '回放白花样片');
  assert.equal(await panel(p).locator('.tp-preview').getAttribute('src'), end);
  await p.getByRole('textbox', { name: '修图说明' }).fill('换成紫色鸢尾');
  assert.equal(await panel(p).locator('.tp-preview').count(), 0);
  await click(p, '回放白花样片');
  assert.equal(await panel(p).locator('.tp-preview').getAttribute('src'), end);
  await fit(p);
});
test('同一点从 18 改 6，旧点不重算。撤销后重选，范围从桌面退回瓶盖', async (t) => {
  const p = await open(t, step(5));
  await ready(p);
  await click(p, '点瓶盖同一处');
  const wide = await summary(p);
  assert.match(wide, /左侧桌面或餐具/);
  assert.ok(parseFloat(wide.match(/选中 ([\d.]+)/)[1]) > 30);
  await click(p, '容差 6');
  assert.equal(await summary(p), wide);
  await click(p, '撤销一笔');
  await click(p, '点瓶盖同一处');
  assert.ok(parseFloat((await summary(p)).match(/选中 ([\d.]+)/)[1]) < 1);
  assert.ok(await button(p, '重做一笔').isDisabled());
  const saved = await readWork(p);
  assert.equal(saved.past.length, 1);
  assert.deepEqual(saved.past[0].points, [[1040, 176]]);
  await p.reload();
  await ready(p);
  assert.deepEqual(await readWork(p), saved);
  await click(p, '清空范围');
  await click(p, '撤销一笔');
  assert.deepEqual((await readWork(p)).past, saved.past);
  await fit(p);
});
test('实际拖动矩形、画笔、擦除，可撤销和重做，切换步骤保留选区', async (t) => {
  const p = await open(t, step(10));
  await ready(p);
  const surface = panel(p).locator('canvas.tp-top');
  await surface.scrollIntoViewIfNeeded();
  const box = await surface.boundingBox();
  const a = (x, y) => [box.x + (box.width * x) / 1280, box.y + (box.height * y) / 960];
  async function stroke(tool, start, stop) {
    await click(p, tool);
    await p.mouse.move(...a(...start));
    await p.mouse.down();
    await p.mouse.move(...a(...stop), { steps: 16 });
    await p.mouse.up();
  }
  await stroke('矩形', [895, 121], [1162, 711]);
  assert.match(await summary(p), /瓶身 100%/);
  await stroke('画笔', [1050, 663], [1264, 923]);
  assert.equal((await readWork(p)).past[1].tool, 'brush');
  await stroke('擦除', [1020, 170], [1020, 661]);
  assert.doesNotMatch(await summary(p), /瓶身 100%/);
  const s = await readWork(p);
  await click(p, '撤销一笔');
  assert.match(await summary(p), /瓶身 100%/);
  await click(p, '重做一笔');
  await click(p, '写指令');
  await click(p, '圈选');
  await ready(p);
  assert.deepEqual(await readWork(p), s);
});
test('手机把漏掉的长影补齐，黑白范围、交接图与拼合结果逐像素对应，练习包只接了原片', async (t) => {
  const p = await open(t, step(10), true);
  await ready(p);
  await click(p, '框住瓶身');
  await click(p, '试拼');
  await p.getByText('圈到瓶底，还差一块').waitFor();
  assert.match(await summary(p), /补上长影/);
  await click(p, '补上长影');
  await p.getByText('瓶身和长影都圈到了').waitFor();
  assert.match(await summary(p), /瓶身 100% · 长影 100% · 左侧误选 0%/);
  await click(p, '写指令');
  await click(p, '接出图片');
  await click(p, '换成白花');
  await click(p, '检查交付');
  await click(p, '拉花');
  await p.getByText('0.00 / 255', { exact: true }).waitFor();
  await click(p, '与白花样片比');
  await p.getByText(/^[45]\.\d+ \/ 255$/).waitFor();
  const png = await download(p, '试拼 PNG'),
    mask = await download(p, '黑白范围 PNG');
  const zip = await JSZip.loadAsync(await download(p, '交接包 ZIP'), { checkCRC32: true });
  assert.equal(Object.keys(zip.files).length, 6);
  assert.deepEqual(await zip.file('05-试拼.png').async('nodebuffer'), png);
  assert.deepEqual(await zip.file('04-黑白范围.png').async('nodebuffer'), mask);
  assert.ok((await zip.file('06-修图说明.txt').async('string')).includes(swap));
  const pair = await p.evaluate(
    async ([a, b]) => {
      const get = async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = 1280;
        c.height = 960;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, 1280, 960).data;
      };
      const left = await get(a),
        right = await get(b);
      const data = document
        .querySelector('.tp-photo canvas')
        .getContext('2d')
        .getImageData(0, 0, 1280, 960).data;
      let errors = 0;
      for (let i = 0; i < data.length; i += 4) {
        const ref =
          (i / 4) % 1280 < 830
            ? left
            : (i / 4) % 1280 > 964 && (i / 4) % 1280 < 1120 && i / 4 / 1280 > 135 && i / 4 / 1280 < 685
              ? right
              : null;
        if (ref && (ref[i] !== data[i] || ref[i + 1] !== data[i + 1] || ref[i + 2] !== data[i + 2])) errors++;
      }
      return errors;
    },
    [original, end],
  );
  assert.equal(pair, 0);
  const b = await sharp(mask).removeAlpha().raw().toBuffer();
  let count = 0;
  for (let i = 0; i < b.length; i += 3) {
    if (![0, 255].includes(b[i]) || b[i] !== b[i + 1] || b[i] !== b[i + 2]) assert.fail('范围不是纯黑白');
    if (b[i]) count++;
  }
  assert.ok(count > 200000 && count < 220000);
  const kit = await JSZip.loadAsync(await download(p, '下载练习包'), { checkCRC32: true });
  const { workflow } = JSON.parse(await kit.file('canvas.json').async('string'));
  assert.equal(workflow.nodes.length, 4);
  assert.equal(workflow.edges.length, 1);
  assert.equal(workflow.edges[0].source, 'input-0');
  assert.equal(workflow.edges[0].target, 'exercise');
  assert.ok(workflow.nodes.every((n) => n.data.status === 'idle'));
  await fit(p);
});
test('带说明去独立画板，矩形之外尚有一批魔棒点选时提示确认，回到课堂显示回执并保留试拼', async (t) => {
  const p = await open(t, step(5));
  await ready(p);
  await click(p, '框住瓶身');
  await click(p, '写指令');
  await click(p, '分色标注');
  await click(p, '带说明去画板');
  await p.waitForURL(host + tulipBoard + '&brief=1');
  const c = p.locator('.board-canvas');
  await c.waitFor();
  assert.equal(await p.locator('textarea').inputValue(), marked);
  await click(p, '改选中区域');
  await click(p, '矩形');
  const box = await c.boundingBox(),
    r = Math.min(box.width / 1280, box.height / 960);
  const loc = (x, y) => [box.x + box.width / 2 + (x - 640) * r, box.y + box.height / 2 + (y - 480) * r];
  await p.mouse.move(...loc(920, 133));
  await p.mouse.down();
  await p.mouse.move(...loc(1164, 697), { steps: 11 });
  await p.mouse.up();
  assert.ok(await button(p, '检查输入').isEnabled());
  await click(p, '魔棒');
  await p.mouse.click(...loc(1040, 176));
  await click(p, '检查输入');
  await p.getByText(/魔棒还有点选未确认/).waitFor();
  await p.keyboard.press('Enter');
  await click(p, '检查输入');
  await p.locator('.sb-copy blockquote').waitFor();
  assert.equal(await p.locator('blockquote').innerText(), marked);
  const [boardDownload] = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('link', { name: /下载 PNG/ }).click(),
  ]);
  const raw = await readFile(await boardDownload.path());
  const meta = await sharp(raw).metadata();
  assert.deepEqual([meta.width, meta.height], [1280, 960]);
  await click(p, '带检查结果回课堂 →');
  await p.waitForURL(host + step(12));
  await panel(p)
    .getByText(/画板检查 · [0-9]+ 个标记/)
    .waitFor();
  assert.match(await panel(p).innerText(), /改选中区域 · 新建节点/);
  assert.equal((await readWork(p)).past.length, 1);
  assert.equal((await readWork(p)).text, marked);
  await p
    .locator('[aria-label="早餐画板 PNG"]')
    .setInputFiles({ name: 'test-only.png', mimeType: 'image/png', buffer: raw });
  await p.getByLabel('我的早餐标注预览').waitFor();
  const archive = await JSZip.loadAsync(await download(p, '交接包 ZIP'), { checkCRC32: true });
  assert.equal(Object.keys(archive.files).length, 7);
  assert.doesNotMatch(JSON.stringify(Object.keys(archive.files)), /test-only/);
  const pixels = async (img) => sharp(img).ensureAlpha().raw().toBuffer();
  assert.ok(
    (await pixels(raw)).equals(await pixels(await archive.file('07-我的画板标注.png').async('nodebuffer'))),
  );
  assert.match(await archive.file('06-修图说明.txt').async('string'), /07 是本次另外附上/);
  await click(p, '移出交接包');
  assert.equal(await p.getByLabel('我的早餐标注预览').count(), 0);
  await fit(p);
});
test('未做课堂圈选也能单独携带画板稿。检查类型和尺寸、去掉元数据、刷新后恢复为未选择', async (t) => {
  const p = await open(t, step(12), true);
  const field = p.locator('[aria-label="早餐画板 PNG"]');
  const attach = (buffer) => field.setInputFiles({ name: 'draft.png', mimeType: 'image/png', buffer });
  await field.waitFor({ state: 'attached' });
  assert.ok(await button(p, '交接包 ZIP').isDisabled());
  await attach(Buffer.from('png'));
  await p.getByText(/文件内容不是 PNG/).waitFor();
  const src = await readFile('public' + notes);
  await attach(await sharp(src).withMetadata().png().toBuffer());
  await p.getByLabel('我的早餐标注预览').waitFor();
  await attach(await sharp(src).resize(32, 32).png().toBuffer());
  await p.getByText(/已保留上一张标注/).waitFor();
  assert.ok(await button(p, '黑白范围 PNG').isDisabled());
  const pack = await JSZip.loadAsync(await download(p, '交接包 ZIP'), { checkCRC32: true });
  assert.equal(Object.keys(pack.files).length, 5);
  assert.equal(pack.file('05-试拼.png'), null);
  assert.equal(
    (await sharp(await pack.file('07-我的画板标注.png').async('nodebuffer')).metadata()).exif,
    undefined,
  );
  await fit(p);
  await p.reload();
  await field.waitFor({ state: 'attached' });
  assert.ok(await button(p, '交接包 ZIP').isDisabled());
});
