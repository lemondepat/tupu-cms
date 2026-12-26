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
import JSZip from 'jszip';
import { drawing, still, marked, sketchId, sketchRoute, boardHome, sheets } from '../reader/sketch.ts';
const drill = sketchRoute + '?drill=1';
const at = (p, i) => p.locator('.sk-tabs button').nth(i).getAttribute('aria-pressed');
const pick = (p, name) => p.getByRole('textbox', { name, exact: true });
async function png(data, w, h) {
  const { width, height, format } = await sharp(data).metadata();
  assert.deepEqual([width, height, format], [w, h, 'png']);
}
async function linkFile(p) {
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('link', { name: /下载 PNG/ }).click(),
  ]);
  return readFile(await file.path());
}
async function position(p) {
  const stage = p.locator('.board-canvas');
  await stage.waitFor();
  await p.waitForTimeout(350);
  const r = await stage.boundingBox();
  return (x, y) => [r.x + r.width * x, r.y + r.height * y];
}
async function line(p, at) {
  await p.mouse.move(...at(0.38, 0.14));
  await p.mouse.down();
  await p.mouse.move(...at(0.5, 0.31), { steps: 12 });
  await p.mouse.up();
}
test('台灯画幅、连线、选材与五处对照可回退。交接提案包含原件与待试材质', async (t) => {
  const p = await open(t, sketchRoute);
  await click(p, '从线稿开始');
  await click(p, '3:4');
  await p.getByText(/暗部是按中心裁切/).waitFor();
  await click(p, '略偏右');
  await click(p, '从线稿接出图片');
  await click(p, '从草图右侧新建图片');
  await click(p, '一键填入示例提示词');
  assert.match(await pick(p, '材质与布光指令').inputValue(), /香槟金/);
  await click(p, '画质与比例');
  await click(p, '3:4');
  await click(p, '查看样片');
  assert.match(await p.getByRole('alert').innerText(), /横版/);
  await click(p, '4:3');
  await click(p, '断开此输入');
  await click(p, '查看样片');
  assert.match(await p.getByRole('alert').innerText(), /参考缩略图/);
  assert.equal(await button(p, '4:3').getAttribute('aria-pressed'), 'true');
  await click(p, '连接台灯草图');
  await click(p, '查看样片');
  await p.getByAltText('香槟金台灯样片', { exact: true }).waitFor();
  await click(p, '放大对照结构');
  const slider = p.getByRole('slider', { name: '草图与样片分界' });
  await slider.press('End');
  assert.equal(await slider.inputValue(), '100');
  await click(p, '分界线回到中间');
  assert.equal(await slider.inputValue(), '50');
  await click(p, '线稿叠图');
  for (const spot of ['上口', '下沿', '接头', '落点', '底缘']) await click(p, '检查' + spot);
  await p.getByText('已选看 5 / 5').waitFor();
  await click(p, '雾银');
  await click(p, '练习局部修改');
  await click(p, '换成香槟金。');
  await p.getByText(/还缺少修改范围/).waitFor();
  assert.equal(await p.getByRole('link', { name: '在画板试圈灯罩' }).getAttribute('href'), sheets.trace);
  await click(p, '整理材质提案');
  assert.equal(await button(p, '雾银').getAttribute('aria-pressed'), 'true');
  const name = pick(p, '方案名称');
  await name.fill('  ');
  assert.ok(await button(p, '提案 PNG').isDisabled());
  await name.fill('晚灯');
  await pick(p, '核对记录').fill('灯杆角度待复核');
  const data = await save(p, '提案 PNG');
  await png(data, 1800, 1200);
  const set = await JSZip.loadAsync(await save(p, '设计交接包'));
  assert.equal(Object.keys(set.files).length, 4);
  assert.deepEqual(await set.file('01-台灯材质提案.png').async('nodebuffer'), data);
  assert.deepEqual(await set.file('02-原始线稿.jpg').async('nodebuffer'), await readFile('public' + drawing));
  assert.deepEqual(
    await set.file('03-金色台灯样片.jpg').async('nodebuffer'),
    await readFile('public' + still)
  );
  const copy = await set.file('04-打样说明.txt').async('string');
  for (const phrase of ['晚灯', '灯杆角度待复核', '细砂银色铝材', '尚未出图'])
    assert.ok(copy.includes(phrase));
  await click(p, '接图');
  await p.getByAltText('香槟金台灯样片', { exact: true }).waitFor();
  await click(p, '交付');
  assert.equal(await name.inputValue(), '晚灯');
  assert.ok(await fits(p));
});

test('真实画板关闭后保留图层，透明选项不改变白纸 PNG。当前页清空可以撤销', async (t) => {
  const p = await open(t, '/help?topic=board-snapshot');
  await p.locator('.library-results a[href="' + sheets.blank + '"]').click();
  const coords = await position(p);
  assert.ok(await button(p, '加入画布').isDisabled());
  await click(p, '画笔');
  await click(p, '网格');
  await line(p, coords);
  await p.locator('[aria-label="透明背景"]').click();
  await click(p, '加入画布');
  await p
    .getByText(/已加入本页作品/)
    .first()
    .waitFor();
  await click(p, '关闭');
  const flat = await linkFile(p);
  await png(flat, 1280, 960);
  const buf = await sharp(flat).ensureAlpha().raw().toBuffer();
  assert.ok(buf.every((c, i) => i % 4 !== 3 || c === 255));
  assert.ok(buf.some((c) => c < 128));
  await click(p, '回到原画板');
  await click(p, '图层');
  assert.deepEqual(await p.locator('.board-layer-count').allInnerTexts(), ['1']);
  await click(p, '隐藏图层');
  assert.ok(await button(p, '加入画布').isDisabled());
  await click(p, '显示图层');
  await click(p, '图层');
  await click(p, '清空');
  assert.ok(await button(p, '加入画布').isDisabled());
  await p.locator('button[title^="撤销"],button[aria-label^="撤销"]').first().click();
  assert.ok(await button(p, '加入画布').isEnabled());
  await click(p, '关闭');
  await p.getByRole('button', { name: /续画白纸起稿/ }).waitFor();
  await click(p, '重置画板');
  await click(p, '取消');
  await click(p, '重置画板');
  await click(p, '确认清空');
  await p.getByRole('button', { name: /打开白纸起稿/ }).waitFor();
  assert.ok(await p.locator('.sb-print').isVisible());
  await p.reload();
  await p.getByRole('heading', { name: '台灯画板' }).waitFor();
  assert.equal(await p.locator('.sb-print').count(), 0);
});

test('箭头和未闭合套索不能检查局部输入。可下载批注再带回提案，不上传或保留原文件名', async (t) => {
  const p = await open(t, '/faq?topic=board-disabled');
  await p.locator('.library-results a[href="' + sheets.trace + '"]').click();
  const coords = await position(p);
  const confirm = button(p, '检查输入');
  const prompt = '把圈内的灯罩改成拉丝金属，底座保留，去掉红色记号。';
  await p.locator('textarea').fill('  ' + prompt + '  ');
  await click(p, '改选中区域');
  await click(p, '箭头');
  await line(p, coords);
  assert.ok(await confirm.isDisabled());
  await click(p, '套索');
  for (const xy of [
    [0.453, 0.144],
    [0.56, 0.17],
    [0.572, 0.525],
    [0.423, 0.47],
  ])
    await p.mouse.click(...coords(...xy));
  assert.ok(await confirm.isDisabled());
  await p.keyboard.press('Enter');
  assert.ok(await confirm.isEnabled());
  await p.locator('textarea').fill('   ');
  assert.ok(await confirm.isDisabled());
  await p.locator('textarea').fill('  ' + prompt + '  ');
  await click(p, '覆盖本图');
  await click(p, '检查输入');
  await p.locator('.sb-copy blockquote').waitFor();
  assert.equal(await p.locator('.sb-copy blockquote').textContent(), prompt);
  assert.match(await p.locator('.sb-copy').innerText(), /覆盖本图/);
  assert.match(await p.locator('.sb-copy').innerText(), /不能保证圈外/);
  const file = await linkFile(p);
  await png(file, 1280, 960);
  await click(p, '回到原画板');
  assert.equal(await p.locator('textarea').inputValue(), '');
  await click(p, '图层');
  assert.deepEqual(await p.locator('.board-layer-count').allInnerTexts(), ['2']);
  await p.goto(drill + '&step=15');
  const input = p.locator('input[aria-label="画板批注 PNG"]');
  const insert = (buf) =>
    input.setInputFiles({ name: 'local-review-drawing.png', mimeType: 'image/png', buffer: buf });
  await insert(Buffer.from('fake png'));
  await p.getByText(/文件内容不是 PNG/).waitFor();
  await insert(file);
  await p.getByText('本机画板稿 · 1280 × 960').waitFor();
  await click(p, '对照');
  await click(p, '交付');
  await p.getByText('本机画板稿 · 1280 × 960').waitFor();
  const set = await JSZip.loadAsync(await save(p, '设计交接包'));
  assert.equal(Object.keys(set.files).length, 5);
  const out = await set.file('05-画板批注.png').async('nodebuffer');
  assert.deepEqual(
    await sharp(out).ensureAlpha().raw().toBuffer(),
    await sharp(file).ensureAlpha().raw().toBuffer()
  );
  assert.match(await set.file('04-打样说明.txt').async('string'), /制作者选入/);
  assert.doesNotMatch(JSON.stringify(Object.keys(set.files)), /local-review-drawing/);
  assert.doesNotMatch(
    await p.evaluate(() => JSON.stringify(localStorage)),
    /data:image|local-review-drawing/
  );
  await click(p, '移除批注');
  await click(p, '用示例批注');
  await p.getByText('示例批注 · 1280 × 960').waitFor();
  await click(p, '恢复示例');
  assert.equal(await button(p, '移除批注').count(), 0);
});

test('窄屏帮助直达画板和课程。触屏对照、叠图、改图和提案不溢出', async (t) => {
  const p = await open(t, '/faq?topic=board-paper', true);
  await p.locator('.library-results a[href="' + sheets.blank + '"]').click();
  await position(p);
  assert.ok(await fits(p));
  await click(p, '关闭');
  await p.getByRole('button', { name: /打开效果图批注/ }).click();
  await position(p);
  assert.ok(await fits(p));
  await p.goto(drill + '&step=11');
  await click(p, '检查接头');
  await button(p, '检查接头').press('ArrowRight');
  assert.equal(await button(p, '检查落点').getAttribute('aria-pressed'), 'true');
  await click(p, '线稿叠图');
  await click(p, '石墨');
  assert.ok(await fits(p));
  await click(p, '练习局部修改');
  assert.ok(await fits(p));
  await click(p, '整理材质提案');
  await click(p, '用示例批注');
  await p.getByText('示例批注 · 1280 × 960').waitFor();
  assert.equal(await button(p, '石墨').getAttribute('aria-pressed'), 'true');
  const output = await save(p, '提案 PNG');
  await png(output, 1800, 1200);
  assert.ok(await fits(p));
  await click(p, '重做练习');
  assert.equal(await at(p, 0), 'true');
  await click(p, '交付');
  assert.equal(await button(p, '移除批注').count(), 0);
});

async function seek(p, second) {
  await p.waitForFunction((time) => {
    const player = document.querySelector('video');
    return (
      player?.currentSrc.endsWith('/design-sketch-board.mp4') &&
      player.readyState >= 2 &&
      player.paused &&
      player.videoWidth === 1920 &&
      player.videoHeight === 1080 &&
      player.textTracks[0]?.cues?.length === 30 &&
      Math.abs(player.currentTime - time) < 0.1
    );
  }, second);
  assert.equal(await p.locator('.film-index button').count(), 15);
}
test('案例选第九章直接接图，检查输入后看第十章演示。返回练习保留自己的描述', async (t) => {
  const p = await open(t, '/cases/sample-' + sketchId);
  await click(p, '看 15 章教学');
  await p.locator('.film-index button').nth(8).click();
  await seek(p, 106.89);
  const go = p.getByRole('link', { name: '试做第 9 章' });
  assert.equal(await go.getAttribute('href'), drill + '&step=9');
  await go.click();
  const prompt = pick(p, '材质与布光指令');
  assert.match(await prompt.inputValue(), /香槟金拉丝金属/);
  await prompt.fill('保留灯罩倾角，灯罩拉丝，底座深灰，左侧柔光');
  await click(p, '画质与比例');
  await click(p, '4:3');
  await click(p, '查看样片');
  await click(p, '看第 10 章演示');
  await button(p, '返回刚才的练习').waitFor();
  await click(p, '返回刚才的练习');
  assert.match(await prompt.inputValue(), /左侧柔光/);
  await p.getByAltText('香槟金台灯样片', { exact: true }).waitFor();
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.08);
  assert.match(
    await p
      .locator('audio')
      .first()
      .evaluate((a) => a.currentSrc),
    /design-sketch-board-step-10.mp3$/
  );
  await click(p, '暂停讲解');
});
test('从全站字幕找到台灯参考缩略图，定位第六章再练，演示不会替用户完成连线', async (t) => {
  const p = await open(t, sketchRoute + '?watch=1&step=6', true);
  await seek(p, 67.31);
  await p.keyboard.press('Control+k');
  const modal = p.getByRole('dialog', { name: '搜索全站' });
  await modal.getByRole('textbox', { name: '输入关键词' }).fill('台灯草图的缩略图');
  await click(modal, '只搜字幕');
  const match = modal.getByRole('link').first();
  assert.equal(await match.getAttribute('href'), sketchRoute + '?watch=1&step=6&cue=72758');
  await match.click();
  await seek(p, 72.76);
  await click(p, '试做这一章');
  assert.equal(await at(p, 1), 'true');
  await click(p, '从草图右侧新建图片');
  assert.equal(await pick(p, '材质与布光指令').inputValue(), '');
  assert.ok(await fits(p));
});

test('横屏手指画线时，提示区不会挤走画布，能够保存本页作品', async (t) => {
  const p = await open(t, boardHome, true);
  await p.setViewportSize({ width: 850, height: 390 });
  await p.goto(sheets.blank);
  const point = await position(p);
  const finger = button(p, '手指绘画');
  assert.equal(await finger.getAttribute('aria-pressed'), 'true');
  const session = await p.context().newCDPSession(p);
  const touch = (type, x, y) => {
    const [u, v] = point(x, y);
    return session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: u, y: v }],
    });
  };
  await touch('touchStart', 0.43, 0.28);
  for (let i = 1; i <= 8; i++) await touch('touchMove', 0.43 + i * 0.014, 0.28 + i * 0.045);
  await touch('touchEnd', 0.54, 0.64);
  await p.locator('.board-warn').waitFor();
  const box = await p.locator('.board-canvas').boundingBox();
  assert.ok(box.height >= 210 && box.width >= 270);
  assert.ok(await fits(p));
  await button(p, '加入画布').tap();
  await p
    .getByText(/已加入本页作品/)
    .first()
    .waitFor();
  await button(p, '关闭').tap();
  const flat = await linkFile(p);
  await png(flat, 1280, 960);
  assert.ok((await sharp(flat).removeAlpha().raw().toBuffer()).some((x) => x < 160));
  const link = p.getByRole('link', { name: /打开一份新提案/ });
  assert.equal(await link.getAttribute('href'), drill + '&step=15');
  assert.equal(await link.getAttribute('target'), '_blank');
});

test('学院首页的免登录实操提供台灯教学和练习入口，可找到画板并打开本机练习', async (t) => {
  const p = await open(t, '/academy');
  await click(p, '免登录实操');
  const title = '从台灯草图到一页材质提案';
  const link = (name) => p.getByRole('link', { name, exact: true });
  assert.equal(await link('看教学 · ' + title).getAttribute('href'), sketchRoute + '?watch=1');
  assert.equal(await link('直接练习 · ' + title).getAttribute('href'), drill);
  await p.keyboard.press('Control+k');
  const modal = p.getByRole('dialog', { name: '搜索全站' });
  await modal.getByRole('textbox', { name: '输入关键词' }).fill('本机画板');
  const local = modal.locator('a[href="' + boardHome + '"]');
  await local.waitFor();
  await local.click();
  await p.getByRole('heading', { name: '台灯画板' }).waitFor();
});
