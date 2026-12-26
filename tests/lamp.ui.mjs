import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
const host = 'http://127.0.0.1:1337';
const path = '/academy/course-whatsnew-3d-parts-recolor';
const drill = path + '?drill=1';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const link = (page, name) => page.getByRole('link', { name, exact: true });
const download = async (page, name) => {
  const [item] = await Promise.all([page.waitForEvent('download'), button(page, name).click()]);
  return readFile(await item.path());
};
async function open(t, phone = false) {
  const chrome = await chromium.launch({ channel: 'chrome', args: phone ? ['--disable-webgl'] : [] });
  const page = await chrome.newPage({
    baseURL: host,
    viewport: phone ? { width: 320, height: 760 } : { width: 1440, height: 960 },
    locale: 'zh-CN',
    isMobile: phone,
    hasTouch: phone,
    colorScheme: phone ? 'dark' : 'light',
    serviceWorkers: 'block',
    acceptDownloads: true,
  });
  const bad = [];
  t.after(async () => {
    await chrome.close();
    assert.deepEqual(bad, []);
  });
  page.on('pageerror', err => bad.push(err.message));
  await page.route('**/*', route => {
    const r = route.request();
    if (r.url().startsWith(host + '/') && r.method() === 'GET') return route.continue();
    bad.push(r.method() + ' ' + r.url());
    return route.abort();
  });
  page.setDefaultTimeout(12000);
  return page;
}
const select = (page, name) => button(page, name).click();
async function load(page) {
  await page.locator('.lamp-view:not([data-mode=loading])').waitFor();
}
async function slider(page, name, n) {
  await page.getByRole('slider', { name, exact: true }).evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, n);
}
const gltf = file => JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
test('台灯练习能选实物零件、筛出误改，对照两款灯罩后下载保留动画和不透明度的 GLB', async t => {
  const page = await open(t);
  await page.goto(path);
  await load(page);
  assert.equal(await page.locator('.lamp-tag').count(), 2);
  const stage = page.locator('.lamp canvas');
  await stage.press('ArrowDown');
  await select(page, '重置台灯视角');
  await select(page, '试做配色提案');
  await select(page, '展开零件');
  await page.locator('.coach h3').filter({ hasText: '拖动「炸开」' }).waitFor();
  const size = await stage.boundingBox();
  await stage.click({ position: { x: size.width * 0.5, y: size.height * 0.868 } });
  await page.getByText(/零件 1 · 底座/).waitFor();
  await select(page, '砖红');
  await select(page, '只保留灯罩改色');
  await select(page, '暖白');
  await select(page, 'B 版');
  await select(page, '烟灰');
  await slider(page, '零件不透明度', 60);
  await page.getByText(/两版灯罩的不透明度不同/).waitFor();
  await select(page, 'A 版');
  await slider(page, '零件不透明度', 60);
  await select(page, '合拢');
  await select(page, '并排看');
  await page.getByText('两版已对齐', { exact: true }).waitFor();
  await page.reload();
  await load(page);
  await page.getByText('两版已对齐', { exact: true }).waitFor();
  assert.equal(await page.getByRole('slider', { name: '零件不透明度' }).inputValue(), '60');
  const png = await download(page, '导出对比图');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1200]);
  const base = gltf(await readFile('public/learn/kits/lamp-studio.glb'));
  const a = gltf(await download(page, '下载 A 版 GLB'));
  await select(page, 'B 版');
  const b = gltf(await download(page, '下载 B 版 GLB'));
  assert.equal(a.materials[3].extras.tupuColor, '#f4e9d199');
  assert.equal(b.materials[3].extras.tupuColor, '#515b6899');
  for (const output of [a, b]) {
    assert.equal(output.materials[3].alphaMode, 'BLEND');
    assert.deepEqual(output.animations, base.animations);
    for (const i of [0, 1, 2, 4]) assert.deepEqual(output.materials[i], base.materials[i]);
  }
  await select(page, '还原此件');
  assert.deepEqual(gltf(await download(page, '下载 B 版 GLB')).materials, base.materials);
});

test('手机无 WebGL 时也能从帮助进入台灯练习、拖动、换色、导出，重试加载保留进度', async t => {
  const page = await open(t, true);
  await page.goto('/faq?topic=lamp-format');
  await page.getByText(/STL 附件不会随之重新生成/).waitFor();
  await link(page, '试做台灯配色').first().click();
  await page.waitForURL('**' + drill);
  await load(page);
  assert.equal(await page.locator('.lamp-view').getAttribute('data-mode'), 'Canvas');
  await select(page, '展开零件');
  await select(page, '松绿');
  const stage = page.locator('.lamp canvas');
  const size = await stage.boundingBox();
  const previous = await stage.screenshot();
  await page.mouse.move(size.x + 80, size.y + 55);
  await page.mouse.down();
  await page.mouse.move(size.x + 110, size.y + 185, { steps: 5 });
  await page.mouse.up();
  assert.notDeepEqual(await stage.screenshot(), previous);
  await page.route('**/kits/lamp-studio.glb', r => r.fulfill({ status: 503, body: '' }), { times: 1 });
  await page.reload();
  await select(page, '重新载入');
  await load(page);
  assert.equal(await button(page, '松绿').getAttribute('aria-pressed'), 'true');
  const file = await download(page, '下载 A 版 GLB');
  assert.equal(gltf(file).materials[3].extras.tupuColor, '#34776d');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.screenshot({ path: '.local/lesson-lamp-phone.png' });
});

test('案例与 3D 视频、步骤、双方案练习可以相互切换', async t => {
  const page = await open(t);
  await page.goto('/cases/sample-whatsnew-3d-parts-recolor');
  await select(page, '拖动对比原图');
  await link(page, '试做台灯配色').click();
  await load(page);
  await select(page, '展开零件');
  await select(page, '松绿');
  await select(page, '看这一步');
  await page.locator('.film-index button[aria-current=true]').waitFor();
  const chapters = JSON.parse(
    await readFile('public/learn/recordings/whatsnew-3d-parts-recolor.json', 'utf8'),
  );
  assert.equal(await page.locator('.film-index button').count(), 8);
  await page.waitForFunction(
    sec => {
      const v = document.querySelector('.walkthrough video');
      return v?.videoWidth === 1920 && Math.abs(v.currentTime - sec) < 0.2;
    },
    chapters.find(c => c.step === 5).seconds,
  );
  await page.locator('.film-index button').nth(5).click();
  await page.locator('.coach h3').filter({ hasText: '交付对比图和模型' }).waitFor();
  await select(page, '动手演练');
  await load(page);
  assert.equal(await button(page, '松绿').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByRole('slider', { name: '炸开程度' }).inputValue(), '85');
});

test('学院的免登录实操筛选计入新手入门、套图和看稿项目，按产品设计过滤后直达三维练习', async t => {
  const page = await open(t);
  const assets = [];
  page.on('request', r => {
    if (r.url().includes('/chunks/lamp-renderer-')) assets.push(r.url());
  });
  await page.goto('/academy');
  await select(page, '免登录实操');
  const count = page.locator('.catalog-title h2 span');
  const cards = page.locator('.catalog .course');
  assert.equal(await page.locator('.catalog .series-entrance').count(), 1);
  assert.equal(await page.locator('.catalog .rv-entrance').count(), 1);
  assert.equal(await page.locator('.catalog .wc-intro[href="/academy/first-canvas"]').count(), 1);
  assert.equal(Number(await count.innerText()), await page.locator('.catalog .course, .rv-entrances a').count());
  await page.getByLabel('按创作场景筛选').selectOption({ label: '产品设计' });
  assert.equal(Number(await count.innerText()), await cards.count());
  assert.equal(await page.locator('.catalog .series-entrance').count(), 0);
  assert.equal(assets.length, 0);
  await page.locator('.catalog .quick-start a[href="' + drill + '"]').click();
  await load(page);
  assert.ok(assets.length > 0);
  await page.locator('.lamp-spread').waitFor();
});
