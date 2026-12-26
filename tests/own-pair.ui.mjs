import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const host = 'http://127.0.0.1:1337';
const sample = suffix => readFile('public/learn/media/lesson02-' + suffix);
const [first, second, png] = await Promise.all([
  sample('style-v1.jpg'),
  sample('style-v2.jpg'),
  sample('perfume.png'),
]);
let browser;
before(async () => {
  browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--mute-audio',
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    ],
  });
});
after(async () => browser?.close());

const button = (p, name) => p.getByRole('button', { name, exact: true });
const click = (p, name) => button(p, name).click();
const card = (p, slot) => p.locator('.op-slot').nth(slot);
const input = (p, slot) => card(p, slot).locator('input[type=file]');
const same = '同名选稿样本.jpg';
async function choose(p, slot, buffer, name = same) {
  await input(p, slot).setInputFiles({
    name,
    mimeType: /\.png$/i.test(name) ? 'image/png' : 'image/jpeg',
    buffer,
  });
  await p.waitForFunction(i => document.querySelectorAll('.op-slot')[i].ariaBusy === 'false', slot);
}
async function open(t, mobile = false) {
  const p = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    locale: 'zh-CN',
    viewport: mobile ? { width: 320, height: 760 } : { width: 1440, height: 940 },
    hasTouch: mobile,
    isMobile: mobile,
    colorScheme: mobile ? 'dark' : 'light',
    acceptDownloads: true,
  });
  const issues = [];
  p.setDefaultTimeout(9000);
  p.on('pageerror', err => issues.push(err.message));
  p.on('console', msg => {
    if (msg.type() === 'error' && msg.text().includes('Content Security Policy')) issues.push(msg.text());
  });
  await p.route('**/*', r => {
    const req = r.request();
    if (
      req.url().startsWith(host + '/') &&
      req.method() === 'GET' &&
      !decodeURIComponent(req.url()).includes(same)
    )
      return r.continue();
    issues.push(req.method() + ' blocked');
    return r.abort();
  });
  t.after(async () => {
    await p.close();
    assert.deepEqual(issues, []);
  });
  await p.goto('/academy/course-basics-prompt-models?drill=1');
  await click(p, '比较自己的图片');
  return p;
}
const pixels = p =>
  p.locator('.op-stage').evaluate(el => {
    const ctx = el.getContext('2d');
    return [0.25, 0.5, 0.75].map(x =>
      Array.from(ctx.getImageData(Math.floor(el.width * x), Math.floor(el.height * 0.5), 1, 1).data),
    );
  });
async function original(p, id, buffer, name) {
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    click(p.locator('.own-pair'), `下载 ${id} 稿原件`),
  ]);
  assert.equal(file.suggestedFilename(), id + '-' + name);
  assert.ok((await readFile(await file.path())).equals(buffer));
}

test('同名两稿同步放大与平移，拖拽分界，返回练习仍能下载所选原文件', async t => {
  const p = await open(t);
  const panel = p.locator('.own-pair');
  await choose(p, 0, first);
  await choose(p, 1, second);
  assert.equal(await panel.getByText('1280 × 960 px').count(), 2);
  assert.equal(await panel.getByText(same).count(), 2);
  assert.ok(await button(panel, '下载原件').isDisabled());
  const fit = await pixels(p);
  assert.notDeepEqual(fit[0], fit[2]);
  const zoom = panel.getByLabel('同步放大');
  await zoom.fill('2.5');
  const scaled = await pixels(p);
  // The centres stay in place while zooming. Pan to compare another part of both images.
  await panel.locator('.op-stage').press('ArrowRight');
  const panned = await pixels(p);
  for (const i of [0, 2]) assert.notDeepEqual(panned[i], scaled[i]);
  await click(panel, '左右刮开');
  const line = panel.getByLabel('对比分界');
  await line.press('Home');
  const right = await pixels(p);
  await line.press('End');
  assert.notDeepEqual((await pixels(p))[1], right[1]);
  await click(panel, '复位');
  assert.equal(await zoom.inputValue(), '1');
  assert.equal(await line.inputValue(), '50');
  const stage = panel.locator('.op-stage');
  await stage.scrollIntoViewIfNeeded();
  const r = await stage.boundingBox();
  await p.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.73, r.y + r.height * 0.5, { steps: 4 });
  await p.mouse.up();
  assert.equal(await line.inputValue(), '73');
  await click(panel, '选 B 稿');
  await click(p, '看本步示范');
  await panel.waitFor({ state: 'hidden' });
  await click(p, '返回刚才的练习');
  await panel.waitFor();
  assert.equal(await line.inputValue(), '73');
  assert.equal(await button(panel, '选 B 稿').getAttribute('aria-pressed'), 'true');
  await original(p, 'B', second, same);
  await click(panel, '返回示例');
  await click(p, '比较自己的图片');
  await click(panel, '选 A 稿');
  await original(p, 'A', first, same);
  assert.ok(!(await p.evaluate(s => JSON.stringify([localStorage, sessionStorage]).includes(s), same)));
  await p.reload();
  await click(p, '比较自己的图片');
  assert.equal(await p.locator('.op-info').count(), 0);
});

test('320 像素深色模式下比较透明 PNG 与 JPEG，错误换图保留原稿，成功后重选', async t => {
  const p = await open(t, true);
  const panel = p.locator('.own-pair');
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark');
  const label = '透明香水样稿长文件名检查防止撑开对比窗口.PNG';
  await choose(p, 0, png, label);
  await choose(p, 1, first);
  assert.match(await panel.innerText(), /比例不同/);
  assert.match(await panel.innerText(), /512 × 512 px/);
  await click(panel, '左右刮开');
  await click(panel, '选 A 稿');
  await choose(p, 0, png.subarray(0, 100), label);
  assert.match(await panel.getByRole('alert').innerText(), /保留原图/);
  await original(p, 'A', png, label);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  assert.ok(await panel.evaluate(e => e.scrollWidth === e.clientWidth));
  await choose(p, 0, second);
  assert.ok(await button(panel, '下载原件').isDisabled());
  assert.equal(await panel.getByRole('alert').count(), 0);
  await click(panel, '移除 A 稿');
  assert.equal(await panel.locator('.op-stage').count(), 0);
  assert.equal(await card(p, 1).getByText(same).count(), 1);
  await choose(p, 0, second);
  await panel.locator('.op-stage').waitFor();
  await click(panel, '清空');
  assert.equal(await panel.locator('.op-info').count(), 0);
  assert.ok(await button(panel, '清空').isDisabled());
});

test('拒绝伪装格式、损坏文件与超限图片，清空和重选取消尚未结束的读取', async t => {
  const p = await open(t);
  const panel = p.locator('.own-pair');
  const alert = panel.getByRole('alert');
  const wide = Buffer.from(png);
  wide.writeUInt32BE(8193, 16);
  const large = Buffer.from(png);
  large.writeUInt32BE(5000, 16);
  large.writeUInt32BE(4000, 20);
  for (const [bytes, name, hint] of [
    [Buffer.from('<svg></svg>'), '假图片.png', /扩展名/],
    [first, '后缀错误.png', /扩展名/],
    [second.subarray(0, 100), same, /无法完整/],
    [Buffer.concat([png.subarray(0, 33), png.subarray(-12)]), '缺少像素数据.png', /无法完整/],
    [wide, '宽图.png', /8192/],
    [large, '大图.png', /1600 万/],
  ]) {
    await choose(p, 0, bytes, name);
    assert.match(await alert.innerText(), hint);
    assert.equal(await panel.locator('.op-info').count(), 0);
  }
  await input(p, 0).evaluate(el => {
    const files = new DataTransfer();
    files.items.add(new File([new Uint8Array(16 * 1024 * 1024 + 1)], '超限.png', { type: 'image/png' }));
    el.files = files.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.match(await alert.innerText(), /16 MiB/);
  await click(panel, '清空');
  await p.evaluate(() => {
    const decode = window.createImageBitmap.bind(window);
    window.createImageBitmap = async file => {
      const image = await decode(file);
      if (file.name === '延迟.jpg') {
        window.delayed = image;
        await new Promise(resolve => (window.resumeDecode = resolve));
      }
      return image;
    };
  });
  for (const clear of [false, true]) {
    await input(p, 0).setInputFiles({ name: '延迟.jpg', mimeType: 'image/jpeg', buffer: first });
    await p.waitForFunction(() => !!window.resumeDecode);
    if (clear) await click(panel, '清空');
    else await choose(p, 0, png, '保留.png');
    await p.evaluate(() => {
      window.resumeDecode();
      delete window.resumeDecode;
    });
    await p.waitForFunction(() => window.delayed.width === 0);
    assert.equal(await panel.locator('.op-info').count(), clear ? 0 : 1);
    if (!clear) assert.match(await card(p, 0).innerText(), /保留\.png/);
  }
});
