import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
const host = 'http://127.0.0.1:1337';
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => await browser?.close());
const button = (p, name) => p.getByRole('button', { name, exact: true });
const click = (p, name) => button(p, name).click();
async function save(p, name) {
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, name)]);
  return readFile(await file.path());
}
async function open(t, path, mobile = false) {
  const p = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    locale: 'zh-CN',
    viewport: mobile ? { width: 320, height: 760 } : { width: 1440, height: 940 },
    hasTouch: mobile,
    isMobile: mobile,
    acceptDownloads: true,
    colorScheme: mobile ? 'dark' : 'light',
  });
  const errors = [];
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error' && e.text().includes('Content Security Policy')) errors.push(e.text());
  });
  await p.route('**/*', (route) => {
    const q = route.request();
    if (q.method() === 'GET' && q.url().startsWith(host + '/')) return route.continue();
    errors.push(q.method() + ' blocked');
    return route.abort();
  });
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  await p.goto(path);
  return p;
}
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth === innerWidth);
import sharp from 'sharp';
import { initializeCanvas, readPsd } from 'ag-psd';
import { splitId, transparentId, originals, sheetNames } from '../reader/petal.ts';
initializeCanvas(
  () => assert.fail('请直接检查图层像素'),
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) })
);
const split = '/academy/course-' + splitId;
const clear = '/academy/course-' + transparentId;
const tag = (p) => p.locator('.petal-work');
const probe = (p) => p.locator('.alpha-probe');
async function film(p, id, count, second) {
  await p.waitForFunction(
    ([id, count, second]) => {
      const v = document.querySelector('video');
      return (
        v?.currentSrc.endsWith(id + '.mp4') &&
        v.videoWidth === 1920 &&
        v.videoHeight === 1080 &&
        v.readyState >= 2 &&
        v.paused &&
        v.textTracks[0]?.cues?.length === count &&
        Math.abs(v.currentTime - second) < 0.095
      );
    },
    [id, count, second]
  );
  assert.equal(await p.locator('.film-index button').count(), id === splitId ? 9 : 10);
}
async function linkFile(p, name) {
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('link', { name, exact: true }).click(),
  ]);
  return readFile(await file.path());
}
async function png(file, w, h) {
  const info = await sharp(file).metadata();
  assert.deepEqual([info.format, info.width, info.height], ['png', w, h]);
}
test('从整张海报拆出花朵，提取原件或调色结果，比较独立素材和新场景', async (t) => {
  const p = await open(t, split);
  await click(p, '原海报');
  assert.deepEqual(await linkFile(p, '下载原海报'), await readFile('public' + originals.poster));
  await click(p, '从海报提取花朵');
  await click(p, '一键分层');
  await click(p, '自定义拆分');
  assert.equal(await button(p, '开始拆分').isEnabled(), false);
  await click(p, '自动拆分');
  await click(p, '开始拆分');
  assert.equal(await tag(p).locator('.petal-layer').count(), 9);
  await click(p, '主标题 Bloom');
  assert.equal(await button(p, '提取选中素材').isEnabled(), false);
  await click(p, '花朵主体');
  await click(p, '隐藏花朵主体');
  assert.equal(await button(p, '提取选中素材').isEnabled(), false);
  await click(p, '显示花朵主体');
  await click(p, '只看本层');
  await p.waitForFunction(
    () =>
      document.querySelector('.petal-stack canvas').getContext('2d').getImageData(0, 0, 1, 1).data[3] === 0
  );
  await click(p, '调成黑白');
  await click(p, '提取选中素材');
  const dlg = p.getByRole('dialog', { name: '提取素材' });
  assert.match(await dlg.innerText(), /黑白 · 554 × 692/);
  assert.deepEqual(await linkFile(p, '下载'), await readFile('public' + originals.gray));
  await click(p, '原始素材');
  assert.match(await dlg.innerText(), /原件 · 1122 × 1402/);
  assert.deepEqual(await linkFile(p, '下载'), await readFile('public' + originals.poppy));
  await click(p, '当前效果');
  await click(p, '添加到画布');
  await probe(p).getByText('554 × 692 px', { exact: true }).waitFor();
  await click(p, '深色底色');
  await probe(p).locator('canvas').press('Enter');
  assert.match(await probe(p).locator('.ap-read').innerText(), /Alpha \d+\/255/);
  await click(p, '用花朵换场景');
  await click(p, '从花朵新建下游图片');
  await click(p, '查看演练结果');
  assert.match(await tag(p).getByRole('alert').innerText(), /先写一句/);
  await click(p, '填入场景示例');
  assert.match(await p.getByLabel('场景提示词').inputValue(), /花瓣/);
  await click(p, '查看演练结果');
  await click(p, '再写一次保持不变');
  await click(p, '用原图直接排版');
  await click(p, '用花朵做邀请卡');
  assert.match(await tag(p).innerText(), /黑白 · 554 × 692/);
  assert.deepEqual(await linkFile(p, '下载透明 PNG'), await readFile('public' + originals.gray));
  await p.getByLabel(/改用 1122/).check();
  assert.deepEqual(await linkFile(p, '下载透明 PNG'), await readFile('public' + originals.poppy));
  await click(tag(p), '重来');
  await click(p, '清空练习');
  await button(p, '一键分层').waitFor();
  assert.equal(await probe(p).count(), 0);
  assert.ok(await fits(p));
});
test('检查本机 PNG 不触发上传与持久化，移动端从操作指南进来可回到练习样片', async (t) => {
  const p = await open(t, '/help?topic=transparent-check', true);
  await p.getByRole('link', { name: '换底色，检查透明度' }).click();
  await probe(p).getByText('1122 × 1402 px', { exact: true }).waitFor();
  assert.equal(new URL(p.url()).searchParams.get('inspect'), '1');
  await probe(p).locator('summary').click();
  assert.match(
    await probe(p).locator('details').innerText(),
    /全透明 842,278 · 部分透明 730,639 · 不透明 127/
  );
  await click(p, '亮绿底色');
  await click(p, '查看 Alpha 通道');
  await click(p, '放大检查图');
  assert.equal(await probe(p).locator('canvas').getAttribute('data-zoomed'), 'true');
  await click(p, '复位检查图');
  const name = 'LOCAL-VERIFY-27203.png';
  const file = probe(p).locator('input[type=file]');
  const requests = [];
  p.on('request', (r) => requests.push(r.url()));
  await file.setInputFiles({
    name,
    mimeType: 'image/png',
    buffer: await sharp({ create: { width: 4, height: 3, channels: 4, background: '#CCCCCC' } })
      .png()
      .toBuffer(),
  });
  await probe(p).getByText('4 × 3 px', { exact: true }).waitFor();
  assert.match(await probe(p).innerText(), /整张图都不透明/);
  await file.setInputFiles({
    name: 'renamed.png',
    mimeType: 'image/png',
    buffer: await readFile('public' + originals.flat),
  });
  await probe(p).getByRole('alert').waitFor();
  assert.match(await probe(p).innerText(), /已保留当前图片/);
  assert.ok(await fits(p));
  assert.equal(
    (await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).includes(name),
    false
  );
  assert.deepEqual(requests, []);
  await click(p, '移除本机图片并返回示例');
  await probe(p).getByText('1122 × 1402 px', { exact: true }).waitFor();
  assert.deepEqual(await linkFile(p, '下载练习花朵'), await readFile('public' + originals.poppy));
});
test('透明背景会在切换 JPG 时关闭，修正设置后再验样片，切换练习和视频保留进度', async (t) => {
  const p = await open(t, clear + '?watch=1&step=5', true);
  await film(p, transparentId, 33, 38.81);
  await click(p, '试做这一章');
  const toggle = p.getByRole('switch', { name: '透明背景' });
  await toggle.check();
  await click(p, 'JPG');
  assert.equal(await toggle.isEnabled(), false);
  await click(p, 'PNG');
  assert.equal(await toggle.isChecked(), false);
  await click(p, '检查并看样片');
  assert.match(await tag(p).innerText(), /先移除场景描述/);
  await p.getByLabel(/插进玻璃花瓶/).uncheck();
  await toggle.check();
  await click(p, '检查并看样片');
  await click(p, '检查透明样片');
  await probe(p).locator('canvas').waitFor();
  await click(p, '深色底色');
  await click(p, '看第 6 章操作');
  await button(p, '返回刚才的练习').waitFor();
  await click(p, '返回刚才的练习');
  assert.equal(await button(p, '深色底色').getAttribute('aria-pressed'), 'true');
  await click(tag(p), '准备素材');
  assert.equal(await toggle.isChecked(), true);
  assert.ok(await fits(p));
});
test('字幕精确找回提取窗口，读者可以从视频的第五章直接实操', async (t) => {
  const p = await open(t, split + '?watch=1&step=5');
  await film(p, splitId, 18, 48.73);
  await p.keyboard.press('Control+k');
  const modal = p.getByRole('dialog', { name: '搜索全站' });
  await modal.getByRole('textbox', { name: '输入关键词' }).fill('原始素材保留编辑前');
  await click(modal, '只搜字幕');
  const first = modal.getByRole('link').first();
  assert.equal(await first.getAttribute('href'), split + '?watch=1&step=5&cue=48867');
  await first.click();
  await film(p, splitId, 18, 48.877);
  await click(p, '试做这一章');
  await click(p, '提取选中素材');
  assert.deepEqual(await linkFile(p, '下载'), await readFile('public' + originals.current));
  await p.keyboard.press('Escape');
  await click(tag(p), '邀请卡');
  await tag(p).getByLabel('标题', { exact: true }).fill('晚风');
  await click(p, '看第 9 章操作');
  await click(p, '返回刚才的练习');
  assert.equal(await tag(p).getByLabel('标题', { exact: true }).inputValue(), '晚风');
});
test('从交付答疑试做邀请卡，竖横版 PNG 和六层 PSD 保持一致，未夹带隐藏稿', async (t) => {
  const p = await open(t, '/faq?topic=hidden-psd');
  await p.getByRole('link', { name: '试做邀请卡并导出 PSD' }).click();
  const title = tag(p).getByLabel('标题', { exact: true });
  await title.fill(' ');
  assert.equal(await button(p, '邀请卡 PNG').isEnabled(), false);
  await title.fill('深春');
  const portrait = await save(p, '邀请卡 PNG');
  await png(portrait, 1080, 1440);
  await click(p, '横版');
  await click(p, '春芽绿');
  await p.getByLabel('让花瓣压住英文标题').uncheck();
  await tag(p).getByLabel('左右位置').press('ArrowRight');
  assert.equal(await tag(p).getByLabel('左右位置').inputValue(), '1');
  const landscape = await save(p, '邀请卡 PNG');
  await png(landscape, 1440, 1080);
  const doc = readPsd(await save(p, '分层 PSD'), { useImageData: true });
  assert.deepEqual([doc.width, doc.height], [1440, 1080]);
  assert.deepEqual(
    doc.children.map((c) => c.name),
    sheetNames(false)
  );
  assert.ok(doc.children.every((layer) => !!layer.imageData && !layer.hidden && !layer.text));
  const flower = doc.children.find((x) => x.name === '虞美人').imageData;
  assert.ok(flower.width < 790 && flower.height > 680);
  const flat = await sharp(landscape).ensureAlpha().raw().toBuffer();
  assert.ok(Buffer.from(doc.imageData.data).equals(flat), 'PSD 合成预览应与 PNG 一致');
  await click(p, '还原排版');
  assert.equal(await title.inputValue(), '花期');
  assert.ok(await fits(p));
});
test('邀请卡载图失败后修改标题仍能重试。改选来源后从第 3 步正常开始', async (t) => {
  const p = await open(t, '/academy');
  const fail = (r) => r.fulfill({ status: 404, body: '' });
  await p.route('**/kits/poppy.png', fail);
  await p.goto(split + '?watch=1&step=9');
  await film(p, splitId, 18, 94.85);
  await click(p, '试做这一章');
  await button(p, '重新载入').waitFor();
  await tag(p).getByLabel('标题', { exact: true }).fill('花市');
  await p.unroute('**/kits/poppy.png', fail);
  await click(p, '重新载入');
  await png(await save(p, '邀请卡 PNG'), 1080, 1440);
  await click(tag(p), '拆出花朵');
  await button(p, '一键分层').waitFor();
});
test('从案例换纸对照 JPG 和透明花朵，看第五章并试听跟练，切回效果对比后继续排版', async (t) => {
  const p = await open(t, '/cases/sample-' + transparentId, true);
  const views = p.locator('.petal-hero img');
  await views.first().waitFor();
  assert.equal(await views.count(), 2);
  assert.deepEqual(await views.evaluateAll((imgs) => imgs.map((x) => x.getAttribute('src'))), [
    originals.flat,
    originals.poppy,
  ]);
  await click(p, '换深色纸');
  assert.equal(await p.locator('.petal-hero').getAttribute('data-night'), 'true');
  await click(p, '透明花朵');
  assert.equal(await views.count(), 1);
  await click(p, '并排对照');
  assert.ok(await fits(p));
  await click(p, '看 10 章教学');
  await p.locator('.film-index button').nth(4).click();
  await p.getByRole('link', { name: '试做第 5 章' }).click();
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('audio')?.currentTime > 0);
  assert.ok((await p.locator('audio').getAttribute('src')).endsWith(transparentId + '-step-5.mp3'));
  await click(p, '暂停讲解');
  await click(tag(p), '邀请卡');
  await tag(p).getByLabel('标题', { exact: true }).fill('花与时');
  await click(p, '效果对比');
  await click(p, '继续刚才的练习');
  assert.equal(await tag(p).getByLabel('标题', { exact: true }).inputValue(), '花与时');
  await p.locator('.checkpoint button').first().click();
  assert.match(await p.locator('.checkpoint').innerText(), /答对了/);
  assert.ok(await fits(p));
});
