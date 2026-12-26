import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import JSZip from 'jszip';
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
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', e => {
    if (e.type() === 'error' && e.text().includes('Content Security Policy')) errors.push(e.text());
  });
  await p.route('**/*', route => {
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
const fits = p => p.evaluate(() => document.documentElement.scrollWidth === innerWidth);
const base = '/academy/course-basics-prompt-models';
const drill = base + '?drill=1';
const compare = drill + '&gallery=1';
const pane = p => p.locator('.proof-panes');
const stageFiles = async p =>
  p.locator('.proof-frame img').evaluateAll(imgs => imgs.map(img => img.getAttribute('src')));
const photos = ['/learn/media/lesson02-style-v1.jpg', '/learn/kits/lesson02-seedream-55.png'];
const selected = async (p, name) => button(p, name).and(p.locator('[aria-pressed="true"]')).waitFor();
const file = async url => readFile('public' + url);
async function ready(p, time, cues) {
  await p.waitForFunction(
    ([sec, n]) => {
      const v = document.querySelector('.walkthrough video');
      return (
        v?.readyState >= 2 &&
        v.paused &&
        v.videoWidth === 1920 &&
        v.textTracks[0]?.cues?.length === n &&
        Math.abs(v.currentTime - sec) < 0.075
      );
    },
    [time, cues],
  );
}
test('香水主图并排缩放、拖动和叠加，保留上次单看的版本，三张时不能叠加', async t => {
  const p = await open(t, base);
  await click(p, '试做选稿与交付');
  assert.deepEqual(await stageFiles(p), photos);
  await click(p, '放大选稿图');
  const box = await pane(p).boundingBox();
  await p.mouse.move(box.x + 125, box.y + 140);
  await p.mouse.down();
  await p.mouse.move(box.x + 180, box.y + 168, { steps: 5 });
  await p.mouse.up();
  const [left, right] = await pane(p)
    .locator('img')
    .evaluateAll(nodes => nodes.map(n => n.style.transform));
  assert.equal(left, right);
  assert.match(left, /scale\(1.5\)/);
  assert.doesNotMatch(left, /translate\(0%, 0%\)/);
  await pane(p).press('0');
  await click(p, '单看');
  await click(p, '查看 C 版');
  assert.match(await p.locator('.proof-review').innerText(), /透明插画/);
  await click(p, '并排');
  assert.match(await p.locator('.proof-review').innerText(), /单看的是 C 版/);
  await click(p, '差异叠加');
  const line = p.getByRole('slider', { name: '选稿分隔线' });
  await line.press('ArrowLeft');
  assert.equal(await line.inputValue(), '49');
  assert.equal(await pane(p).getAttribute('data-lock'), 'true');
  await click(p, '继续跟随');
  await pane(p).click({ position: { x: 185, y: 125 } });
  assert.equal(await pane(p).getAttribute('data-lock'), 'true');
  assert.ok(Number(await line.inputValue()) < 30);
  await click(p, '对比 C 版');
  assert.equal((await stageFiles(p)).length, 3);
  assert.ok(await button(p, '差异叠加').isDisabled());
  await click(p, '对比 C 版');
  assert.ok(await button(p, '差异叠加').isEnabled());
  await click(p, '单看');
  await selected(p, '查看 C 版');
  await pane(p).press('ArrowLeft');
  await selected(p, '查看 B 版');
  assert.deepEqual(await stageFiles(p), photos.slice(1));
});
test('为侧光广告组稿，先阻止交错原件，改正并保存。导出选稿单和不含内部意见的交付包', async t => {
  const p = await open(t, drill);
  await click(p, '侧光广告');
  await click(p, '单看 A 版');
  await click(p, '把 A 版设为主图');
  await click(p, '深底');
  assert.equal(await p.locator('.proof-format-stage').getAttribute('data-mat'), '深底');
  await click(p, '放大标签');
  assert.equal(await p.locator('.proof-format-stage').getAttribute('data-large'), 'true');
  await click(p, '加入 PNG');
  await click(p, '核对交付');
  assert.ok(await button(p, '下载交付 ZIP').isDisabled());
  const issues = await p.locator('.proof-check').innerText();
  for (const s of ['侧面', '还缺矢量图标和循环动效', '移出']) assert.ok(issues.includes(s), s);
  await click(p, '返回选稿');
  await click(p, '单看 B 版');
  await click(p, '把 B 版设为主图');
  await click(p, '移出 PNG');
  await click(p, 'GIF');
  await click(p, '停止动效');
  await p.getByText('播放循环动效').click();
  await click(p, '加入 GIF');
  await click(p, 'SVG');
  await click(p, '加入 SVG');
  await click(p, '核对交付');
  const note = '保留备选稿，只交侧光。';
  await p.getByLabel('内部审稿意见').fill(note);
  await p.reload();
  assert.equal(await p.getByLabel('内部审稿意见').inputValue(), note);
  const sheet = await save(p, '内部选稿单 PNG');
  assert.equal(sheet.readUInt32BE(16), 1920);
  assert.equal(sheet.readUInt32BE(20), 1200);
  const zip = await JSZip.loadAsync(await save(p, '下载交付 ZIP'), { checkCRC32: true });
  assert.deepEqual(Object.keys(zip.files), [
    '01-citrus-side.png',
    '03-citrus-icon.svg',
    '04-citrus-light.gif',
    '交付清单.txt',
  ]);
  assert.ok(!(await zip.file('交付清单.txt').async('string')).includes(note));
  for (const [name, url] of [
    ['01-citrus-side.png', photos[1]],
    ['03-citrus-icon.svg', '/learn/kits/lesson02-perfume.svg'],
    ['04-citrus-light.gif', '/learn/kits/lesson02-perfume.gif'],
  ]) {
    assert.ok((await zip.file(name).async('nodebuffer')).equals(await file(url)));
  }
});
test('第八章进入 SVG，右侧跟练与文件选择双向定位。窄屏能从案例选稿并单独下载原件', async t => {
  const p = await open(t, base + '?watch=1&step=8', true);
  await ready(p, 88.93, 44);
  assert.equal(await p.locator('.film-index button').count(), 10);
  await click(p, '试做香水选稿');
  await p.locator('.proof-formats').waitFor();
  await selected(p, 'SVG');
  await click(p, '下一步');
  await selected(p, 'GIF');
  const [gif] = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('link', { name: '单独下载 GIF' }).click(),
  ]);
  assert.ok((await readFile(await gif.path())).equals(await file('/learn/kits/lesson02-perfume.gif')));
  await click(p, 'PNG');
  assert.equal(await p.locator('.progress-row button').nth(6).getAttribute('aria-current'), 'step');
  await click(p, '看第 7 步');
  await ready(p, 76.25, 44);
  await click(p, '试做香水选稿');
  await selected(p, 'PNG');
  assert.ok(await fits(p));
  await p.goto('/cases/sample-basics-prompt-models');
  await p.getByRole('link', { name: '试做香水选稿' }).click();
  await click(p, '选主图');
  await click(p, '看主站选稿演示');
  await ready(p, 0, 16);
  assert.equal(await p.locator('.film-index button').count(), 8);
  assert.ok(await fits(p));
  await click(p, '回到选稿台');
  assert.equal(new URL(p.url()).search, '?drill=1');
  assert.ok(await fits(p));
});
test('FAQ 指向第 5 章，全站搜索定位选稿实录的原句，关闭演示后不保留时间参数', async t => {
  const p = await open(t, '/faq?topic=compare-download');
  const link = p.getByRole('link', { name: '看选稿实录 · 第 5 章' });
  await link.click();
  const chapter = JSON.parse(await readFile('public/learn/kits/selection-history.json', 'utf8'))[4];
  await ready(p, chapter.seconds, 16);
  assert.match(await p.locator('.proof-film>p').innerText(), /上次单看/);
  await click(p, '关闭演示');
  await p.keyboard.press('Control+k');
  const modal = p.getByRole('dialog', { name: '搜索全站' });
  const field = modal.getByRole('textbox', { name: '输入关键词' });
  await field.fill('取消第三张');
  await modal.getByRole('button', { name: '只搜字幕' }).click();
  const first = modal.getByRole('link').first();
  assert.equal(await first.getAttribute('href'), compare + '&chapter=5&cue=40244');
  await first.click();
  await ready(p, 40.254, 16);
  assert.match(await p.locator('.transcript[open] button[aria-current=true]').innerText(), /下载会取哪张/);
  await click(p, '关闭演示');
  assert.equal(new URL(p.url()).search, '?drill=1');
  await p.locator('.proof-stage').waitFor();
});
test('在案例按模型查看两版棚拍原件，回课程看示范后恢复单看版本与缩放', async t => {
  const p = await open(t, '/cases/sample-basics-prompt-models', true);
  await click(p, '对比两张样片');
  assert.deepEqual(await stageFiles(p), photos);
  await click(p, '单看');
  await click(p, '查看 B 版');
  assert.deepEqual(await stageFiles(p), [photos[1]]);
  await pane(p).press('ArrowRight');
  assert.deepEqual(await stageFiles(p), [photos[1]]);
  assert.ok(await fits(p));
  await click(p, '看选稿单');
  await p.getByRole('link', { name: '试做香水选稿' }).click();
  await click(p, '单看 B 版');
  await click(p, '放大选稿图');
  await click(p, '看主站选稿演示');
  await ready(p, 0, 16);
  await click(p, '关闭演示');
  await selected(p, '查看 B 版');
  assert.equal(await button(p, '复位选稿图').innerText(), '150%');
  await click(p, '看第 5 步');
  await ready(p, 48.92, 44);
  await click(p, '试做香水选稿');
  await selected(p, '查看 B 版');
  assert.equal(await button(p, '复位选稿图').innerText(), '150%');
});
test('断链时不交出部分文件，补齐后可重试，清空示例选稿需确认且不抹掉跟读进度', async t => {
  const p = await open(t, drill);
  await click(p, '下一步');
  await click(p, '选主图');
  await click(p, '单看 A 版');
  await click(p, '把 A 版设为主图');
  await click(p, '加入 PNG');
  await click(p, 'SVG');
  await click(p, '加入 SVG');
  await click(p, '核对交付');
  await p.getByLabel('内部审稿意见').fill('这一条应能清除');
  const received = [];
  p.on('download', d => received.push(d.suggestedFilename()));
  await p.route('**/lesson02-perfume.svg', r => r.fulfill({ status: 200, body: 'unexpected HTML' }), {
    times: 1,
  });
  await click(p, '下载交付 ZIP');
  await p.getByRole('alert').filter({ hasText: '文件未能完整导出' }).waitFor();
  assert.deepEqual(received, []);
  const zip = await JSZip.loadAsync(await save(p, '下载交付 ZIP'));
  assert.ok(zip.file('01-citrus-front.jpg'));
  await click(p, '清空示例选稿和意见');
  await click(p, '取消');
  assert.equal(await p.getByLabel('内部审稿意见').inputValue(), '这一条应能清除');
  await click(p, '清空示例选稿和意见');
  await click(p, '确认清空');
  await p.reload();
  await selected(p, '选主图');
  assert.equal(await p.locator('.progress-row button.done').count(), 1);
  await click(p, '验收交付');
  assert.equal(await p.getByLabel('内部审稿意见').inputValue(), '');
  assert.ok(await button(p, '下载交付 ZIP').isDisabled());
});
