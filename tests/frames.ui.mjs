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
import {
  framesId,
  framesPractice,
  framesRoute,
  coffeeUrl,
  stillsUrl,
  extraUrl,
  continuation,
} from '../reader/frames.ts';

async function film(p, time, count) {
  await p.waitForFunction(
    ([seconds, cues]) => {
      const v = document.querySelector('.walkthrough video');
      return (
        v?.readyState >= 2 &&
        v.videoWidth === 1920 &&
        v.textTracks[0]?.cues?.length === cues &&
        Math.abs(v.currentTime - seconds) < 0.12
      );
    },
    [time, count],
  );
}
const wireState = (p) => p.locator('.fl-node b').innerText();
async function checkImage(bytes, n) {
  const img = sharp(bytes);
  const { width, height } = await img.metadata();
  assert.deepEqual([width, height], [1280, 720]);
  const small = (s) => s.resize(96, 54, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const a = await small(img),
    b = await small(sharp('public/learn/kits/coffee-frame-' + n + '.jpg'));
  const diff = a.reduce((v, x, i) => v + Math.abs(x - b[i]), 0) / a.length;
  assert.ok(diff < 5, '与目标帧相差 ' + diff);
}
async function kit(data, still, ext, note) {
  const z = await JSZip.loadAsync(data, { checkCRC32: true });
  assert.deepEqual(
    Object.keys(z.files)
      .filter((x) => !x.endsWith('/'))
      .sort(),
    ['README.txt', 'assets/next-start.' + ext, 'canvas.json'],
  );
  const text = await z.file('canvas.json').async('string');
  const {
    version,
    workflow: { nodes, edges },
  } = JSON.parse(text);
  assert.equal(version, 1);
  assert.deepEqual(
    nodes.map((n) => n.type),
    ['image', 'video', 'text'],
  );
  assert.deepEqual(
    edges.map((e) => [e.source, e.target]),
    [['input-0', 'exercise']],
  );
  assert.equal(nodes[1].data.prompt, note);
  assert.deepEqual(nodes[1].data.params, { size: '1280x720', duration: 5, audio: false });
  assert.ok((await z.file('README.txt').async('string')).includes(note));
  assert.doesNotMatch(text, /private-coffee|blob:|\.mp4/);
  assert.deepEqual(await z.file('assets/next-start.' + ext).async('nodebuffer'), still);
}
test('两图顺序、第三张、参考音频和模型都能改动，参数与文字对齐后看固定样片', async (t) => {
  const p = await open(t, framesRoute);
  await click(p, '试做首尾帧');
  await click(p, '接入晨光广角');
  assert.equal(await wireState(p), '单图起拍');
  await click(p, '接入环绕特写');
  assert.equal(await wireState(p), '首尾帧');
  await click(p, '试试接反');
  assert.match(await p.locator('.fl-note').innerText(), /特写排在/);
  await click(p, '移除环绕特写');
  await click(p, '接入环绕特写');
  await p.locator('.fl-tools summary').click();
  for (const [on, off] of [
    ['接入参考音频', '断开参考音频'],
    ['加一张中段参考', '断开中段参考'],
    ['换成 2.0 Mini', '换回 Seedance 2.5'],
  ]) {
    await click(p, on);
    assert.equal(await wireState(p), '参考素材');
    assert.ok(await button(p, '写运镜说明').isDisabled());
    await click(p, off);
    assert.equal(await wireState(p), '首尾帧');
  }
  await click(p, '写运镜说明');
  await click(p, '一键填入示例提示词');
  assert.match(await p.getByLabel('运镜说明').inputValue(), /蒸汽/);
  await p.getByLabel('分辨率', { exact: true }).selectOption('720p');
  await p.getByLabel('时长（秒）').fill('5');
  await p.getByLabel('比例', { exact: true }).selectOption('9:16');
  await p.getByLabel('声音', { exact: true }).selectOption('无声');
  assert.ok(await button(p, '查看样片').isDisabled());
  await p.getByLabel('比例', { exact: true }).selectOption('16:9');
  await click(p, '查看样片');
  assert.equal(await p.locator('.fl-lab video').getAttribute('src'), coffeeUrl);
  await click(p, '检查五帧');
  await p.getByRole('group', { name: '咖啡运镜五帧对照' }).waitFor();
  assert.ok(await fits(p));
});

test('键盘切到第 61 帧，导出五帧分镜与审片备注，再从同一帧接下一镜', async (t) => {
  const p = await open(t, framesPractice + '&step=12', true);
  const slider = p.getByRole('slider', { name: '参考图与样片分界' });
  await slider.press('Home');
  assert.equal(await slider.inputValue(), '0');
  await button(p, '看第 1 帧').press('End');
  await button(p, '看第 121 帧').press('ArrowLeft');
  await button(p, '看第 91 帧').press('ArrowLeft');
  assert.equal(await button(p, '杯口标尺').getAttribute('aria-pressed'), 'true');
  await p.locator('.fms summary').click();
  await p.getByLabel('给后期的备注').fill('半程加片名，蒸汽旁留白');
  const png = await save(p, '分镜单 PNG');
  const { width, height } = await sharp(png).metadata();
  assert.deepEqual([width, height], [2400, 1600]);
  const z = await JSZip.loadAsync(await save(p, '审片包 ZIP'), { checkCRC32: true });
  assert.equal(z.file(/\.jpg$/i).length, 5);
  assert.match(await z.file(/\.txt$/i)[0].async('string'), /半程加片名/);
  assert.deepEqual(await z.file(/\.png$/i)[0].async('nodebuffer'), png);
  await click(p, '提取这一帧');
  const knob = p.getByRole('slider', { name: '定位帧号' });
  assert.equal(await knob.inputValue(), '61');
  await click(p, '上一帧');
  assert.equal(await knob.inputValue(), '60');
  await click(p, '下一帧');
  assert.equal(await knob.inputValue(), '61');
  await click(p, '提取到本页');
  const image = await save(p, '下载 PNG');
  await checkImage(image, 2);
  assert.ok(await fits(p));
});

test('自动关键帧对缓慢推进没有结果，可以改为手动、首帧 JPG 或实际尾帧 PNG', async (t) => {
  const p = await open(t, stillsUrl);
  await click(p, '自动关键帧');
  await click(p, '提取到本页');
  await p.locator('.fl-lab [role="alert"]').waitFor();
  assert.match(await p.locator('.fl-lab [role="alert"]').innerText(), /未检测到明显/);
  await click(p, '首帧');
  await click(p, 'JPG');
  await click(p, '提取到本页');
  await checkImage(await save(p, '下载 JPG'), 0);
  await click(p, '尾帧');
  await click(p, 'PNG');
  await click(p, '提取到本页');
  const image = await save(p, '下载 PNG');
  await checkImage(image, 4);
  assert.equal(await p.getByLabel('下一镜说明').inputValue(), continuation);
  await kit(await save(p, '下载下一镜练习包'), image, 'png', continuation);
  assert.match(await p.locator('.fl-timeline').innerText(), /121 \/ 121/);
});

test('本机 MP4 只截取所选画面，错误文件不替换进度，章节演示能返回同一份说明', async (t) => {
  const p = await open(t, stillsUrl);
  const local = p.locator('.fl-lab input[type=file]');
  const select = async (buffer) =>
    local.setInputFiles({ name: 'private-coffee.mp4', mimeType: 'video/mp4', buffer });
  await select(Buffer.from('this is an invalid mp4 file'));
  await p.locator('.fl-lab [role=alert]').waitFor();
  assert.match(await p.locator('.fl-lab [role=alert]').innerText(), /有效/);
  await select(await readFile('public' + coffeeUrl));
  await p.getByRole('slider', { name: '定位秒数' }).fill('2.500');
  await click(p, 'JPG');
  await click(p, '提取到本页');
  const shot = await save(p, '下载 JPG');
  await checkImage(shot, 2);
  assert.ok(await button(p, '下载下一镜练习包').isDisabled());
  const brief = '保持近景，光从右侧移入。';
  await p.getByLabel('下一镜说明').fill(brief);
  await click(p, '看下一镜演示');
  await film(p, 0, 14);
  await click(p, '回到提帧台');
  assert.equal(await p.getByLabel('下一镜说明').inputValue(), brief);
  await click(p, '看这一章');
  await click(p, '返回刚才的练习');
  assert.equal(await p.getByLabel('下一镜说明').inputValue(), brief);
  await kit(await save(p, '下载下一镜练习包'), shot, 'jpg', brief);
  await click(p, '移除并换回晨光');
  await p.getByRole('slider', { name: '定位帧号' }).waitFor();
  assert.equal(await p.getByLabel('下一镜说明').count(), 0);
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage).includes('光从右侧')), false);
});

test('普通画布实录从帮助进入，字幕结果定位第 5 章，关掉后可接着动手', async (t) => {
  const p = await open(t, '/faq?topic=key-frames', true);
  const link = p.getByRole('link', { name: '看普通画布截帧演示' });
  assert.equal(await link.getAttribute('href'), extraUrl);
  await link.click();
  await film(p, 0, 14);
  assert.equal(await p.locator('.film-index button').count(), 7);
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('audio')?.currentTime > 0.05);
  await p.locator('.walkthrough video').evaluate((v) => v.play());
  await p.waitForFunction(() => document.querySelector('audio')?.paused);
  await p.locator('.walkthrough video').evaluate((v) => v.pause());
  await click(p, '关闭演示');
  await p.keyboard.press('Control+k');
  const modal = p.getByRole('dialog', { name: '搜索全站' });
  await modal.getByRole('textbox', { name: '输入关键词' }).fill('带着取帧时间');
  await click(modal, '只搜字幕');
  const cue = modal.getByRole('link').first();
  assert.equal(await cue.getAttribute('href'), extraUrl + '&chapter=5&cue=36240');
  await cue.click();
  await film(p, 36.25, 14);
  assert.match(await p.locator('.transcript[open] button[aria-current=true]').innerText(), /取帧时间/);
  await click(p, '回到提帧台');
  assert.equal(new URL(p.url()).search, '?drill=1&step=15');
  await p.getByRole('slider', { name: '定位帧号' }).waitFor();
  assert.ok(await fits(p));
});

test('咖啡案例从实录第十章进入，试做保留运镜说明，并可回看这一章', async (t) => {
  const p = await open(t, '/cases/sample-' + framesId);
  const stills = p.locator('.case-caption a[download]');
  await stills.first().waitFor();
  assert.deepEqual(await stills.evaluateAll((list) => list.map((a) => a.getAttribute('href'))), [
    '/learn/media/lesson02-frame-start.jpg',
    '/learn/media/lesson02-frame-end.jpg',
    coffeeUrl,
  ]);
  await click(p, '看 15 章教学');
  await p.locator('.film-index button').nth(9).click();
  await film(p, 113.6, 30);
  const link = p.getByRole('link', { name: '试做第 10 章' });
  assert.equal(await link.getAttribute('href'), framesPractice + '&step=10');
  await link.click();
  await p.getByLabel('运镜说明').fill('停在杯柄处，让蒸汽飘向左边。');
  await click(p, '看这一章');
  await click(p, '返回刚才的练习');
  assert.match(await p.getByLabel('运镜说明').inputValue(), /飘向左边/);
  await click(p, '按样片设置');
  await click(p, '查看样片');
  await click(p, '检查五帧');
  assert.ok(await fits(p));
});

test('拖动原生视频进度条会切到手动截帧，先前的尾帧不再作为下载结果', async (t) => {
  const p = await open(t, stillsUrl);
  await click(p, '提取到本页');
  await button(p, '下载 PNG').waitFor();
  await p.locator('.fl-player video').evaluate((v) => {
    v.currentTime = 2.5;
  });
  await p.waitForFunction(() => document.querySelector('.fl-jog input')?.value === '61');
  assert.equal(await button(p, '手动截帧').getAttribute('aria-pressed'), 'true');
  assert.equal(await button(p, '下载 PNG').count(), 0);
  await click(p, '提取到本页');
  await checkImage(await save(p, '下载 PNG'), 2);
});
