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
import { readPsd, initializeCanvas } from 'ag-psd';
import {
  citrusId,
  citrusEditor,
  citrusDrill,
  citrusKey,
  citrusDoc,
  draft,
  archivePath,
  pictures,
  brief,
} from '../reader/citrus-model.ts';
const shelfKey = 'tupu.learn.citrus.shelf.v1';
initializeCanvas(
  () => assert.fail('仅解析原始像素'),
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);
const layout = citrusDrill + '&step=13';
const poster = (p) => p.locator('.ct-proof[aria-busy="false"] img[src^="blob:"]');
const shelf = (p) => p.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), shelfKey);
const proof = (p) => p.locator('.ct-proof img').getAttribute('src');
const archive = async (data) => {
  const zip = await JSZip.loadAsync(data, { checkCRC32: true });
  const { workflow } = JSON.parse(await zip.file('canvas.json').async('string'));
  return { zip, ...workflow, readme: await zip.file('README.txt').async('string') };
};
test('从案例检查木盖和容量，键盘对照两端，跟着第七章接出图片，错用样片时给出提示', async (t) => {
  const p = await open(t, '/cases/sample-' + citrusId);
  assert.equal(await proof(p), pictures.paper);
  await click(p, '深棕右栏');
  assert.equal(await proof(p), pictures.dusk);
  await click(p, '浅色套版');
  assert.equal(await proof(p), pictures.applied);
  await click(p, '核对样片');
  for (const [name, answer] of [
    ['木盖', '288'],
    ['落款', '50ml EDP'],
  ]) {
    await click(p, name);
    assert.match(await p.locator('.ct-lab [role=status]').innerText(), new RegExp(answer));
    const range = p.getByRole('slider', { name: '滑动比较原片和样片' });
    await range.press('End');
    assert.equal(await range.inputValue(), '100');
    await range.press('Home');
    assert.equal(await range.inputValue(), '0');
    await range.press('ArrowRight');
    assert.equal(await range.inputValue(), '1');
  }
  await click(p, '看 16 章教学');
  await p.locator('.film-index button').nth(6).click();
  await p.locator('.case-links a[href*="drill=1&step=7"]').click();
  await click(p, '带字样片');
  await click(p, '从右侧接出图片');
  await click(p, '一键填入示例提示词');
  assert.equal(await button(p, '看固定样片').isDisabled(), true);
  const message = p.getByRole('textbox', { name: '版式要求与文案' });
  assert.match(await message.inputValue(), /上方留白/);
  await click(p, '干净底图');
  await click(p, '改写成左栏版');
  const input = await message.inputValue();
  assert.match(input, /左侧三分之一/);
  await click(p, '逐项核对');
  assert.match(await p.locator('.ct-lab [role=status]').innerText(), /已找到四处原文/);
  await message.fill(input.replace(brief.hero, '换成蓝色'));
  assert.match(await p.locator('.ct-lab [role=status]').innerText(), /○ 主标题/);
  await click(p, '看固定样片');
  assert.equal(await p.locator('.ct-pictures img').first().getAttribute('src'), pictures.sample);
  await click(p, '接图');
  assert.match(await message.inputValue(), /换成蓝色/);
  assert.ok(await fits(p));
});
test('校对题两处错误可分别改回，课堂清单、分层文档和 PNG 一致，原始课程包只有干净底图接入', async (t) => {
  const p = await open(t, layout);
  await click(p, '试改错稿');
  assert.match(await p.locator('.ct-lab').innerText(), /请复核 2 处/);
  await click(p, '校正主标题');
  await click(p, '锁定落款');
  assert.equal(await button(p, '校正容量与浓度').isDisabled(), true);
  await click(p, '解锁落款');
  await click(p, '校正容量与浓度');
  await click(p, '锁定落款');
  assert.deepEqual((await shelf(p)).current, draft());
  await click(p, '检查交付');
  await poster(p).waitFor();
  const png = await save(p, '预览 PNG');
  const { nodes, edges, zip, readme } = await archive(await save(p, '画布 ZIP'));
  assert.deepEqual(nodes[0].data.posterDoc, citrusDoc(draft(), archivePath));
  assert.equal(edges.length, 0);
  assert.deepEqual(await zip.file(nodes[0].data.content).async('nodebuffer'), png);
  assert.match(readme, /四处文字与课堂清单一致/);
  assert.match(readme, /PSD 可能未保留/);
  const guide = await archive(await save(p, '下载练习包'));
  assert.equal(guide.nodes.length, 5);
  assert.deepEqual(
    guide.edges.map((e) => [e.source, e.target]),
    [['input-0', 'exercise']],
  );
  assert.ok(guide.nodes.every((n) => n.data.status === 'idle'));
  const first = guide.nodes.find((n) => n.id === 'input-0');
  assert.equal(first.data.content, archivePath(pictures.water));
  assert.deepEqual(guide.nodes.at(-1).data.posterDoc, nodes[0].data.posterDoc);
  assert.equal(guide.nodes.at(-1).data.content, archivePath(pictures.paper));
  assert.equal(guide.nodes.filter((x) => x.data.posterDoc).length, 1);
  assert.deepEqual(
    await guide.zip.file(archivePath(pictures.water)).async('nodebuffer'),
    await readFile('public' + pictures.water),
  );
});
test('手机套用侧栏、试读旧稿、主动恢复后保留两版，下载浅色右栏的校对单、含四组可改文字的 PSD 和画布', async (t) => {
  const p = await open(t, layout, true);
  await p.getByRole('textbox', { name: '英文副标' }).fill('CITRUS / 02');
  await click(p, '右栏');
  await click(p, '保留一版');
  await click(p, '复用');
  await click(p, '存为课堂模板');
  assert.equal('stock' in (await shelf(p)).template, false);
  await click(p, '套到浅色底图');
  const applied = await shelf(p);
  assert.equal(applied.current.stock, 'light');
  assert.equal(applied.current.right, true);
  await click(p, '预览第 2 份稿');
  assert.deepEqual(await shelf(p), applied);
  await click(p, '退出预览');
  await click(p, '预览第 2 份稿');
  await click(p, '恢复这一版');
  assert.equal((await shelf(p)).current.stock, 'water');
  await click(p, '预览第 2 份稿');
  await click(p, '恢复这一版');
  assert.deepEqual((await shelf(p)).current, applied.current);
  await p.reload();
  assert.deepEqual((await shelf(p)).current, applied.current);
  await click(p, '试排这一版');
  await click(p, '检查交付');
  await poster(p).waitFor();
  const png = await save(p, '预览 PNG');
  const text = (await save(p, '校对单 TXT')).toString();
  assert.match(text, /共 1 处差异/);
  assert.match(text, /CITRUS \/ 02/);
  const psd = readPsd(await save(p, '分层 PSD'), { useImageData: true });
  assert.deepEqual([psd.width, psd.height], [1280, 960]);
  const scan = (ls) => ls.flatMap((l) => (l.children ? scan(l.children) : [l]));
  const layers = scan(psd.children).filter((l) => l.text);
  assert.equal(layers.length, 4);
  assert.equal(layers.find((l) => l.name === '英文副标').text.text, 'CITRUS / 02');
  const { nodes, zip, readme } = await archive(await save(p, '画布 ZIP'));
  assert.equal(readme, text);
  const node = nodes[0].data;
  assert.equal(node.posterDoc.base.src, archivePath(pictures.light));
  assert.deepEqual(node.posterDoc, citrusDoc(applied.current, archivePath));
  assert.deepEqual(await zip.file(node.content).async('nodebuffer'), png);
  // The panel and the letters must leave the actual cap untouched.
  const cap = (src) =>
    sharp(src).extract({ left: 555, top: 115, width: 156, height: 154 }).removeAlpha().raw().toBuffer();
  const [a, b] = await Promise.all([cap(png), cap('public' + pictures.light)]);
  assert.ok(a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length < 1);
  assert.ok(await fits(p));
});
test('排版历史里两个本批原稿不同，点上一批只看不改，允许取消、确认或撤销，不动课堂版本', async (t) => {
  const p = await open(t, citrusDrill + '&step=12&batch=1', true);
  await p.waitForFunction((key) => sessionStorage.getItem(key) !== null, shelfKey);
  const doc = await shelf(p);
  const initial = await proof(p);
  assert.equal(initial, '/learn/kits/citrus-small.png');
  await click(p, '本批原稿');
  assert.equal(await proof(p), pictures.paper);
  await click(p, '上一批');
  assert.equal(await proof(p), pictures.paper);
  await click(p, '本批原稿');
  await click(p, '取消');
  assert.equal(await proof(p), pictures.paper);
  await click(p, '本批原稿');
  await click(p, '确认切换');
  assert.equal(await proof(p), pictures.water);
  await click(p, '撤销切换');
  assert.equal(await proof(p), pictures.paper);
  assert.ok(await fits(p));
  await click(p, '回到套版');
  await poster(p).waitFor();
  assert.deepEqual(await shelf(p), doc);
  assert.doesNotMatch(p.url(), /batch=/);
  await click(p, '演练 AI 排版历史');
  assert.equal(await proof(p), initial);
  await click(p, '下一步');
  await poster(p).waitFor();
  assert.doesNotMatch(p.url(), /batch=/);
  assert.equal(new URL(p.url()).searchParams.get('step'), '13');
  await p.reload();
  await p.getByRole('textbox', { name: '主标题' }).waitFor();
});
test('课堂稿送到主站独立图片编辑器，跨底图的校对副本与回执不会覆盖随堂版本', async (t) => {
  const p = await open(t, citrusDrill + '&step=11');
  await click(p, '存为课堂模板');
  await click(p, '套到浅色底图');
  await click(p, '试排这一版');
  await p.getByRole('textbox', { name: '主标题' }).fill('晚风柑橘');
  await click(p, '松绿');
  await click(p, '带这版去编辑');
  await p.waitForURL(host + citrusEditor);
  await p.locator('#progress').getByText('2 / 3', { exact: true }).waitFor();
  const copy = await p.evaluate(
    (k) => JSON.parse(localStorage.getItem(k + '.' + localStorage.getItem(k + '.active'))),
    citrusKey,
  );
  assert.equal(copy.doc.base.src, pictures.light);
  assert.equal(copy.doc.layers.find((l) => l.id === 'hero').text, '晚风\n柑橘');
  await p
    .getByRole('dialog', { name: '图片编辑' })
    .getByRole('button', { name: '保存修改', exact: true })
    .click();
  await p.waitForURL(host + citrusDrill + '&step=14');
  await p.locator('.ct-receipt').waitFor();
  assert.match(await p.locator('.ct-receipt').innerText(), /2 [/] 3/);
  assert.equal((await shelf(p)).current.hero, '晚风柑橘');
  assert.ok(await fits(p));
});
