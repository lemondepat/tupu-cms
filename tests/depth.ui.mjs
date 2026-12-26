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
import { initializeCanvas, readPsd } from 'ag-psd';
import {
  depthId,
  depthDrill,
  depthWorkspace,
  depthEditor,
  depthKey,
  depthChecks,
  depthMaskUrl,
  colors,
  project,
  standard,
} from '../reader/depth-model.ts';
initializeCanvas(
  () => assert.fail('检查 PSD 应使用原始像素'),
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);
const image = (p) => p.locator('.dp-proof[aria-busy="false"] img[src^="blob:"]');
async function payload(p) {
  await image(p).waitFor();
  const [png, psd, pack] = [
    await save(p, '整张 PNG'),
    await save(p, '分层 PSD'),
    await save(p, '排版画布 ZIP'),
  ];
  const zip = await JSZip.loadAsync(pack);
  const spec = JSON.parse(await zip.file('canvas.json').async('string'));
  const { nodes, edges } = spec.workflow;
  assert.deepEqual([nodes.length, edges.length, nodes[0].data.status], [1, 0, 'idle']);
  const { content, posterDoc } = nodes[0].data;
  assert.deepEqual(await zip.file(content).async('nodebuffer'), png);
  for (const { url } of posterDoc.sources) {
    assert.match(url, /^assets\/depth-(studio|shadow|speaker)\.png$/);
    assert.deepEqual(
      await zip.file(url).async('nodebuffer'),
      await readFile('public/learn/kits/' + url.split('/')[1]),
    );
  }
  const file = readPsd(psd, { useImageData: true });
  assert.deepEqual([file.width, file.height], [1280, 960]);
  const layers = file.children.flatMap((n) => n.children || [n]);
  const leaf = layers.find((l) => l.name === '主标题');
  assert.equal(layers.find((l) => l.name === '背景大字').text.text, 'ECHO');
  assert.equal(leaf.text.text, posterDoc.layers.find((l) => l.id === 'headline').text);
  assert.deepEqual(
    layers.map((l) => l.name),
    ['影棚底图', ...posterDoc.layers.map((l) => l.name)],
  );
  return { png, posterDoc, layers };
}
test('影棚案例看完第六章就能接图；更换文字只预览固定样片，逐处核对产品细节', async (t) => {
  const p = await open(t, '/cases/sample-' + depthId);
  assert.match(await p.locator('h1').innerText(), /让音箱站在标题前面/);
  await click(p, '初稿');
  assert.equal(await p.locator('.dp-proof img').getAttribute('src'), '/learn/kits/studio-start.png');
  await click(p, '对照产品');
  assert.match(await p.locator('.dp-pair').innerText(), /10%[\s\S]+31%/);
  await click(p, '看 13 章教学');
  await p.locator('.film-index button').nth(5).click();
  await p.locator('.case-links a[href*="drill=1&step=6"]').click();
  await click(p, '这里要先分层吗？');
  assert.match(await p.locator('.dp-note').innerText(), /花展/);
  await click(p, '从主图接出图片');
  assert.equal(await button(p, '查看影棚样片').isDisabled(), true);
  await click(p, '一键填入示例提示词');
  const request = p.getByRole('textbox', { name: '换背景说明' });
  assert.match(await request.inputValue(), /鼠尾草绿/);
  await request.fill('换到海滩，改成橙色。');
  await click(p, '查看影棚样片');
  assert.equal(
    await p.locator('.dp-pair img').last().getAttribute('src'),
    '/learn/media/lesson10-recomp.jpg',
  );
  for (const key of ['同宽看主体', '银色顶盖', '发声孔']) {
    await click(p, key);
    assert.equal(await button(p, key).getAttribute('aria-pressed'), 'true');
    assert.ok(await fits(p));
  }
  await click(p, '接图');
  assert.equal(await request.inputValue(), '换到海滩，改成橙色。');
});
test('反向拖动检查漏框、整框和边距，切页后保留拆分说明，清除后可重新框选', async (t) => {
  const p = await open(t, depthMaskUrl);
  const surface = p.locator('.dp-mask');
  await surface.locator('img').evaluate(img => img.decode());
  await surface.scrollIntoViewIfNeeded();
  const drag = async (a, b) => {
    const box = await surface.boundingBox();
    const place = ([x, y]) => p.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 3 });
    await place(a);
    await p.mouse.down();
    await place(b);
    await p.mouse.up();
  };
  const note = () => p.locator('.dp-note').innerText();
  await drag([0.65, 0.7], [0.4, 0.3]);
  assert.match(await note(), /顶盖/);
  await drag([0.99, 0.98], [0.02, 0.02]);
  assert.match(await note(), /太多/);
  await drag([0.68, 0.85], [0.33, 0.16]);
  assert.match(await note(), /都在框里/);
  await p.getByText('微调四条边').click();
  await p.getByRole('slider', { name: /上边/ }).press('End');
  assert.match(await note(), /漏了银色顶盖/);
  await click(p, '用示例框');
  assert.match(await note(), /都在框里/);
  await click(p, '填入拆分示例');
  await click(p, '回到分层稿');
  await click(p, '试试框选音箱');
  assert.match(await p.locator('.dp-label textarea').inputValue(), /投影单独一层/);
  await click(p, '清除框选');
  assert.equal(await p.locator('.dp-region').count(), 0);
});
test('按初稿改成听见层次，导出的 PNG、PSD 文字与画布预览一致，课程包仍保留未改的六层初稿', async (t) => {
  const p = await open(t, depthWorkspace);
  await image(p).waitFor();
  await click(p, '下移一层');
  await click(p, '填入「听见层次」');
  await click(p, '锁定音箱主体');
  await click(p, '检查交付');
  assert.equal(await p.locator('.dp-checks svg').count(), 3);
  const { png, posterDoc } = await payload(p);
  const example = await readFile('public/learn/kits/studio-end.png');
  // The reference comes from the main canvas PNG export on this workstation.
  // Font rendering varies between hosts, so compare only the metal lid.
  const lid = (src) =>
    sharp(src).extract({ left: 490, top: 210, width: 300, height: 25 }).removeAlpha().raw().toBuffer();
  assert.deepEqual(await lid(png), await lid(example));
  assert.deepEqual(depthChecks(posterDoc), [true, true, true]);
  const zip = await JSZip.loadAsync(await save(p, '下载练习包'));
  const { nodes, edges } = JSON.parse(await zip.file('canvas.json').async('string')).workflow;
  assert.deepEqual(
    edges.map((e) => [e.source, e.target]),
    [['input-0', 'exercise']],
  );
  assert.equal(nodes[0].data.content, 'assets/lesson03-result.jpg');
  const [starter] = nodes.filter((n) => n.data.posterDoc);
  assert.deepEqual(
    starter.data.posterDoc,
    project(standard(), (s) => 'assets/' + s.split('/').at(-1)),
  );
  assert.deepEqual(
    await zip.file(starter.data.content).async('nodebuffer'),
    await readFile('public/learn/kits/studio-start.png'),
  );
  assert.match(await zip.file('README.txt').async('string'), /管理员导入整个压缩包/);
});
test('320px 自拟标题、雾蓝、位移与隐藏投影写入稿件，换底检查保持导出内容不变', async (t) => {
  const p = await open(t, depthWorkspace, true);
  const title = p.getByRole('textbox', { name: '主标题' });
  await title.fill('');
  await click(p, '检查交付');
  assert.equal(await button(p, '整张 PNG').isDisabled(), true);
  await click(p, '回到试排');
  await title.fill('风从窗外来呀');
  await click(p, '雾蓝');
  assert.equal(await title.inputValue(), '风从窗外来');
  await click(p, '隐藏投影');
  await p.getByRole('slider', { name: /大字位置/ }).press('End');
  await p.getByText('换底色检查透明边缘').click();
  await click(p, '对比色');
  await click(p, '底座');
  await click(p, '叠加接触投影');
  assert.equal(await p.locator('.dp-cutout img').count(), 2);
  assert.ok(await fits(p));
  await click(p, '检查交付');
  const { posterDoc, layers } = await payload(p);
  const byId = (id) => posterDoc.layers.find((l) => l.id === id);
  assert.equal(byId('headline').text, '风从窗外来');
  assert.equal(byId('shadow').hidden, true);
  assert.equal(layers.find((l) => l.name === '接触投影').hidden, true);
  assert.equal(byId('echo').fill, colors[3][1]);
  assert.equal(byId('echo').y, project(standard()).layers.find((l) => l.id === 'echo').y + 156);
  await p.reload();
  await title.waitFor();
  assert.equal(await title.inputValue(), '风从窗外来');
  await click(p, '还原初稿');
  assert.equal(await title.inputValue(), '声音提案');
  assert.ok(await fits(p));
});
test('试排带到图片编辑器，另存本机副本，不覆盖旧稿。回课后能区分这两个版本', async (t) => {
  const p = await open(t, depthWorkspace);
  const old = await p.evaluate((key) => {
    const data = JSON.stringify({ doc: {}, receipt: '旧本机练习' });
    localStorage.setItem(key + '.1', data);
    localStorage.setItem(key + '.active', '1');
    return data;
  }, depthKey);
  await click(p, '下移一层');
  await click(p, '锁定音箱主体');
  await p.getByRole('textbox', { name: '主标题' }).fill('晨风轻响');
  await click(p, '带这版去编辑');
  await p.waitForURL(host + depthEditor);
  await p.locator('#progress').getByText('2 / 3', { exact: true }).waitFor();
  const [id, backup, copy] = await p.evaluate((key) => {
    const id = localStorage.getItem(key + '.active');
    return [id, localStorage.getItem(key + '.1'), JSON.parse(localStorage.getItem(key + '.' + id))];
  }, depthKey);
  assert.notEqual(id, '1');
  assert.equal(backup, old);
  assert.deepEqual(depthChecks(copy.doc), [true, false, true]);
  assert.equal(copy.doc.layers.find((l) => l.id === 'headline').text, '晨风轻响');
  await p
    .getByRole('dialog', { name: '图片编辑' })
    .getByRole('button', { name: '保存修改', exact: true })
    .click();
  await p.waitForURL(host + depthDrill + '&step=13');
  await p.locator('.dp-receipt').waitFor();
  assert.match(await p.locator('.dp-receipt').innerText(), /2 [/] 3/);
  assert.equal(await p.locator('.dp-checks svg').count(), 2);
  await click(p, '回到试排');
  assert.equal(await p.getByRole('textbox', { name: '主标题' }).inputValue(), '晨风轻响');
});
