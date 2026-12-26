import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { formats } from '../reader/series.ts';

const base = 'http://127.0.0.1:1337';
const project = base + '/academy/dusk-product-series';
const button = (page, name) => page.getByRole('button', { name });
async function create(t, small = false) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({
    viewport: small ? { width: 320, height: 700 } : { width: 1440, height: 900 },
    locale: 'zh-CN',
    serviceWorkers: 'block',
    acceptDownloads: true,
  });
  const flaws = [];
  page.setDefaultTimeout(6500);
  page.on('pageerror', e => flaws.push(e.message));
  page.on('request', req => {
    if (!req.url().startsWith(base + '/') || req.method() !== 'GET')
      flaws.push([req.method(), new URL(req.url()).pathname]);
  });
  await page.route('**/*', r =>
    r
      .request()
      .url()
      .startsWith(base + '/') && r.request().method() === 'GET'
      ? r.continue()
      : r.abort(),
  );
  t.after(async () => {
    await browser.close();
    assert.deepEqual(flaws, []);
  });
  return page;
}
const download = async (page, trigger) => {
  const [file] = await Promise.all([page.waitForEvent('download'), trigger.click()]);
  return readFile(await file.path());
};
test('电商物料支持独立取景与联动改稿，三种尺寸如实交付，清单不含源图', async t => {
  const page = await create(t);
  await page.goto(base + '/cases/dusk-coffee');
  await page.getByRole('link', { name: '试做电商套图' }).click();
  await page.waitForURL(project);
  await page.locator('.series-stage canvas').waitFor();
  await page.getByRole('slider', { name: '放大' }).press('ArrowRight');
  assert.equal(await page.getByRole('slider', { name: '放大' }).inputValue(), '117');
  await button(page, '确认此图').click();
  assert.equal(await page.getByRole('slider', { name: '放大' }).inputValue(), '100');
  await page.locator('.series-stage').screenshot({ path: '.local/dusk-story.png' });
  await button(page, '确认此图').click();
  await page.locator('.series-stage').screenshot({ path: '.local/dusk-wide.png' });
  await button(page, '确认此图').click();
  await button(page, '取消确认 · 3/3').waitFor();
  await page.getByLabel('主题', { exact: true }).fill('黄昏来信');
  await button(page, '确认此图 · 1/3').waitFor();
  await button(page, '墨绿色').click();
  await button(page, '放大检查').click();
  await page.getByRole('dialog', { name: '放大看成图' }).waitFor();
  await page.keyboard.press('Escape');
  const data = await download(page, button(page, '打包下载'));
  const pack = await JSZip.loadAsync(data);
  assert.equal(Object.keys(pack.files).length, 4);
  const note = await pack.file('制作清单.txt').async('string');
  assert.match(note, /黄昏来信/);
  assert.match(note, /墨绿色/);
  for (const format of formats) {
    const bytes = await pack.file(format.key + '.png').async('nodebuffer');
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [format.width, format.height]);
  }
  await page.reload();
  await page.locator('.series-stage canvas').waitFor();
  assert.equal(await page.getByLabel('主题', { exact: true }).inputValue(), '黄昏来信');
  assert.equal(await page.getByRole('slider', { name: '放大' }).inputValue(), '117');
});
test('手机可换本机图片且不上传，误选文件不丢工作，个人信息不写入样图设置', async t => {
  const page = await create(t, true);
  await page.goto(project);
  await page.locator('.series-stage canvas').waitFor();
  const uploader = page.locator('.series input[type=file]');
  await uploader.setInputFiles({
    name: 'untrusted.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg/>'),
  });
  await page.getByText(/请使用 15 MB/).waitFor();
  await uploader.setInputFiles('public/learn/media/bloom-original.png');
  await page.getByText(/本机图片与本次改动/).waitFor();
  await page.getByLabel('品牌', { exact: true }).fill('只给本地');
  await page.getByLabel('主题', { exact: true }).fill('私有标题');
  const preview = await download(page, button(page, '下载此图'));
  assert.equal(preview.readUInt32BE(16), 1080);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.reload();
  await page.locator('.series-stage canvas').waitFor();
  assert.equal(await page.getByLabel('品牌', { exact: true }).inputValue(), 'DUSK');
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('私有标题')), false);
});
test('从动手演练按需要选章，加载 10 章教学视频并切换到真实主站编辑练习', async t => {
  const page = await create(t);
  await page.goto(base + '/academy');
  await button(page, '免登录实操').click();
  const card = page.locator('.course a[href="/academy/course-whatsnew-image-editor"]');
  await card.click();
  await button(page, '跟着改一版').click();
  await button(page, '看第 6 步操作').click();
  await page.waitForFunction(() => document.querySelector('.walkthrough video')?.currentTime > 74);
  assert.equal(await page.locator('.film-index button').count(), 10);
  await page.locator('.film-index button').nth(3).click();
  assert.equal(await page.locator('.progress-row button').nth(3).getAttribute('aria-current'), 'step');
  await button(page, '动手演练').click();
  const psd = await download(page, page.getByRole('link', { name: '分层稿 PSD' }));
  assert.equal(psd.toString('ascii', 0, 4), '8BPS');
  await page.getByRole('link', { name: '打开图片编辑器' }).click();
  await page.getByRole('dialog', { name: '图片编辑' }).waitFor();
  await page.locator('#progress').getByText('0 / 3').waitFor();
  await button(page, '返回').first().click();
  await page.waitForURL('**/academy/course-whatsnew-image-editor?drill=1');
});

for (const mobile of [false, true])
  test((mobile ? '窄屏' : '桌面') + '多图参考从输入上限到交换分工，跟读指向验收步骤', async t => {
    const page = await create(t, mobile);
    await page.goto(base + '/academy/course-basics-multi-ref');
    await button(page, '试着分配参考图').click();
    await page.getByText('超出上限', { exact: true }).waitFor();
    await button(page, '支持多图').click();
    await button(page, '调换顺序').click();
    await page
      .locator('.coach')
      .getByText(/客厅在前、音箱在后/)
      .waitFor();
    await page.getByLabel('音箱来自').selectOption('1');
    await page.getByLabel('客厅来自').selectOption('2');
    await button(page, '检查分工').click();
    await page.getByText(/商品和环境选反了/).waitFor();
    await page.getByLabel('音箱来自').selectOption('2');
    await page.getByLabel('客厅来自').selectOption('1');
    await button(page, '检查分工').click();
    await page
      .locator('.ref-output p')
      .filter({ hasText: /@image2.*音箱.*@image1/ })
      .waitFor();
    await page.locator('.coach h3').filter({ hasText: '验收融图' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.locator('.ref-lab').screenshot({
      path: '.local/reflab-' + (mobile ? 'small' : 'wide') + '.png',
    });
    await page.locator('.ref-lab').getByRole('button', { name: '重来' }).click();
    assert.equal(await page.locator('.ref-output').count(), 0);
  });

test('多图练习可定位录屏第六章，回到练习保留分工，并能从案例打开海报', async t => {
  const page = await create(t);
  const target = base + '/academy/course-basics-multi-ref';
  await page.goto(target + '?drill=1');
  await button(page, '看这一步').click();
  const video = page.locator('.walkthrough video');
  await page.waitForFunction(() => {
    const node = document.querySelector('.walkthrough video');
    return node?.videoWidth === 1920 && node.duration > 238 && Math.abs(node.currentTime - 80.98) < 0.17;
  });
  assert.equal(await page.locator('.film-index button').count(), 15);
  await page.locator('.film-index button').nth(12).click();
  await page.locator('.coach h3').filter({ hasText: '从成图开始排版' }).waitFor();
  assert.ok(Math.abs((await video.evaluate(node => node.currentTime)) - 201.31) < 0.17);
  await button(page, '动手演练').click();
  await button(page, '支持多图').click();
  await button(page, '调换顺序').click();
  await page.getByLabel('音箱来自').selectOption('2');
  await page.getByLabel('客厅来自').selectOption('1');
  await button(page, '检查分工').click();
  await button(page, '看这一步').click();
  await page.locator('.film-index button[aria-current=true]').filter({ hasText: '放大检查' }).waitFor();
  await button(page, '动手演练').click();
  await page.reload();
  await page
    .locator('.ref-output p')
    .filter({ hasText: /@image2.*音箱.*@image1/ })
    .waitFor();
  await page.goto(base + '/cases/sample-basics-multi-ref');
  await button(page, '看 15 章教学').click();
  await page.locator('.film-index button').nth(5).click();
  assert.equal(
    await page.getByRole('link', { name: '跟练第 6 步' }).getAttribute('href'),
    '/academy/course-basics-multi-ref?practice=1&step=6',
  );
  await page.getByRole('link', { name: '试做音箱海报' }).click();
  await page.locator('canvas.upper-canvas').waitFor();
  await page.getByRole('button', { name: '查看练习步骤' }).click();
  await page.getByText('在图层中隐藏「副标题」。', { exact: true }).waitFor();
});
