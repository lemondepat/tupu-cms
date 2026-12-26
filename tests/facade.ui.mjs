import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import sharp from 'sharp';
import { host, open, click, button, fits, path } from './lesson-film-tools.mjs';
import {
  facadeId,
  facadeDrill,
  facadeEditor,
  facadeKey,
  finalShot,
  sessionKey,
  raw,
} from '../reader/facade-model.ts';
const stage = (i) => facadeDrill + '&step=' + i;
async function download(p, n) {
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, n)]);
  return readFile(await file.path());
}
const work = (p) => p.evaluate((k) => JSON.parse(sessionStorage.getItem(k)), sessionKey);
const status = async (p, v) => p.getByText(v).first().waitFor();
const slider = (p, n) => p.getByRole('slider', { name: n, exact: true });
const edit = (p, n) => p.getByRole('spinbutton', { name: n + '数值', exact: true });

test('案例的两个要求独立，切换用途后检视玻璃，拖动和键盘微调可用', async (t) => {
  const p = await open(t, '/cases/sample-' + facadeId, true);
  const range = slider(p, '对比美术馆原片与交稿');
  await range.press('ArrowRight');
  assert.equal(await range.inputValue(), '57');
  await click(p, '展览邀请函');
  assert.equal(await range.inputValue(), '45');
  await status(p, /主站课程回放的固定样片/);
  assert.equal(await button(p, '玻璃').getAttribute('aria-pressed'), 'true');
  await p.locator('.case-links a[href*="drill=1&step=5"]').first().click();
  await button(p, '曲线稿').waitFor();
  await fits(p);
});
test('通透和暖阳替换整组参数，撤销回到通透。另存和局部参数互不覆盖', async (t) => {
  const p = await open(t, stage(5));
  await click(p, '通透');
  await status(p, /云层里有大块接近白色/);
  const a = (await work(p)).draft.grade;
  assert.deepEqual(a.levels, { black: 14, gamma: 1, white: 244 });
  assert.equal(a.contrast, 10);
  await click(p, '暖阳');
  assert.equal(await slider(p, '色温').inputValue(), '34');
  assert.equal(await slider(p, '对比度').inputValue(), '0');
  await click(p, '撤销调色');
  assert.deepEqual((await work(p)).draft.grade, a);
  await click(p, '记住这稿');
  await click(p, '第一稿');
  await click(p, '门洞局部');
  assert.equal(await slider(p, '亮度').inputValue(), '19');
  await click(p, '原图');
  assert.equal(await slider(p, '亮度').inputValue(), '0');
  await click(p, '看涂抹范围');
  assert.equal((await work(p)).draft.localGrade.strokes.length, 1);
  await click(p, '清除局部');
  assert.ok(await button(p, '看涂抹范围').isDisabled());
  assert.equal(await slider(p, '色温').inputValue(), '12');
  await click(p, '调回来');
  assert.deepEqual((await work(p)).draft.grade, a);
  await fits(p);
});
test('第二稿在窄屏完全复现实画两笔，画布包保留原 JPEG、PNG 与可编辑参数', async (t) => {
  const p = await open(t, stage(5), true);
  await click(p, '第二稿');
  assert.equal(await button(p, '第二稿').getAttribute('aria-pressed'), 'true');
  await click(p, '看涂抹范围');
  await click(p, '检查交付');
  const png = await download(p, '调色 PNG');
  const expected = await readFile('public' + finalShot);
  const rawRgb = (data) => sharp(data).removeAlpha().raw().toBuffer();
  const bytes = await rawRgb(png);
  assert.equal(bytes.length, 1280 * 960 * 3);
  assert.ok(bytes.equals(await rawRgb(expected)), '门洞笔迹与实机原版不匹配');
  const pack = await JSZip.loadAsync(await download(p, '画布 ZIP'), { checkCRC32: true });
  const { workflow: w } = JSON.parse(await pack.file('canvas.json').async('string'));
  assert.equal(w.nodes.length, 1);
  assert.equal(w.edges.length, 0);
  const { content, posterDoc: d, status } = w.nodes[0].data;
  assert.equal(status, 'idle');
  assert.equal(d.grade.temperature, 13);
  assert.equal(d.localGrade.grade.brightness, 9);
  assert.equal(d.localGrade.strokes.length, 2);
  assert.ok((await pack.file(d.base.src).async('nodebuffer')).equals(await readFile('public' + raw)));
  assert.ok((await pack.file(content).async('nodebuffer')).equals(png));
  assert.match(await pack.file('README.txt').async('string'), /涂抹 2 笔，擦除 0 笔/);
  const blank = await JSZip.loadAsync(await download(p, '下载练习包'), { checkCRC32: true });
  const { workflow: seed } = JSON.parse(await blank.file('canvas.json').async('string'));
  assert.equal(seed.nodes.length, 4);
  assert.deepEqual(
    seed.edges.map((e) => [e.source, e.target]),
    [['input-0', 'exercise']],
  );
  assert.ok(seed.nodes.every((n) => n.data.status === 'idle' && !n.data.posterDoc));
  await fits(p);
});
test('导入本机 PNG 只改变尺寸核对，回课堂稿后交付单按 210 毫米估算', async (t) => {
  const p = await open(t, stage(7), true);
  await click(p, '210 mm');
  await status(p, /还差 1201 像素/);
  const input = p.getByLabel('本机尺寸检查');
  await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('png') });
  await status(p, /文件内容不是 PNG/);
  const sample = await sharp({ create: { width: 2600, height: 520, channels: 3, background: 'white' } })
    .png()
    .toBuffer();
  await input.setInputFiles({ name: 'long.png', mimeType: 'image/png', buffer: sample });
  await status(p, /本机 PNG · 2600/);
  assert.equal(await button(p, '画布 ZIP').isDisabled(), true);
  await status(p, /原比例高 42.0 mm/);
  await click(p, '回课堂稿');
  await status(p, /还差 1201 像素/);
  await p.getByRole('spinbutton', { name: '像素密度 ppi' }).fill('0');
  assert.ok(await button(p, '画布 ZIP').isDisabled());
  await p.getByRole('spinbutton', { name: '像素密度 ppi' }).fill('300');
  const pack = await JSZip.loadAsync(await download(p, '画布 ZIP'));
  assert.match(await pack.file('README.txt').async('string'), /还差 1201 像素/);
  assert.equal(Object.keys(pack.files).filter((k) => k.endsWith('.png')).length, 1);
  await fits(p);
});
test('换光先接图，切换输入会断开，改成雪夜仍然回放同一份夕阳样片', async (t) => {
  const p = await open(t, stage(6), true);
  assert.ok(await button(p, '回放夕阳样片').isDisabled());
  await click(p, '接出图片');
  await click(p, '我的调色稿');
  assert.ok(await button(p, '回放夕阳样片').isDisabled());
  await click(p, '接出图片');
  await p.getByLabel('换光要求').fill('请换成雪夜');
  await click(p, '回放夕阳样片');
  assert.match(await p.getByAltText('夕阳固定样片').getAttribute('src'), /lesson09-graded.jpg/);
  await click(p, '算算能印多宽');
  assert.equal(path(p), stage(7));
  await click(p, '换光');
  assert.equal(await p.getByLabel('换光要求').inputValue(), '请换成雪夜');
  await fits(p);
});
test('在副本找回暖色稿再改成 16，留住门洞笔迹。练习不会改动已保存的编辑器副本', async (t) => {
  const p = await open(t, stage(11));
  await click(p, '从旧缩略图分支');
  await status(p, /两边对不上/);
  await click(p, '改用整个节点的副本');
  await click(p, '在副本看暖色旧稿');
  await click(p, '设为主图');
  await click(p, '改到 16 并保存修改');
  await status(p, /副本现在有三版/);
  await click(p, '用 16 这版继续调');
  assert.equal(await slider(p, '色温').inputValue(), '16');
  assert.equal((await work(p)).draft.localGrade.strokes.length, 2);
  assert.equal(await p.evaluate((k) => localStorage.getItem(k + '.active'), facadeKey), null);
  await fits(p);
});
test('带第二稿到本机编辑器保存，取回色温变化和原来的笔迹，可撤销到之前的课堂稿', async (t) => {
  const p = await open(t, stage(5));
  await click(p, '第二稿');
  await click(p, '带这稿去编辑');
  await p.waitForURL(host + facadeEditor);
  await edit(p, '色温').waitFor();
  assert.equal(await edit(p, '色温').inputValue(), '13');
  await edit(p, '色温').fill('16');
  await edit(p, '色温').press('Tab');
  await click(p, '局部涂抹');
  assert.equal(await edit(p, '亮度').inputValue(), '9');
  await click(p, '完成');
  await click(p, '保存修改');
  await p.waitForURL(host + stage(5) + '&editor=1');
  await p.waitForFunction(
    (k) =>
      JSON.parse(localStorage.getItem(k + '.' + localStorage.getItem(k + '.active')) || 'null')?.doc?.grade
        ?.temperature === 16,
    facadeKey,
  );
  await button(p, '取回编辑稿').waitFor();
  assert.equal(await slider(p, '色温').inputValue(), '13');
  await click(p, '取回编辑稿');
  assert.equal(await slider(p, '色温').inputValue(), '16');
  assert.equal((await work(p)).draft.localGrade.strokes.length, 2);
  await click(p, '撤销调色');
  assert.equal(await slider(p, '色温').inputValue(), '13');
  await fits(p);
});
test('手机比较局部笔迹与记住的稿，导出并排校样不会覆盖独立的交付 PNG', async (t) => {
  const p = await open(t, stage(5), true);
  await click(p, '第二稿');
  await p.getByText('拖动对比两稿，导出看稿图').click();
  await status(p, /整幅有 5,275 个像素不同/);
  const pos = slider(p, '核对调色变化');
  await pos.press('ArrowRight');
  assert.equal(await pos.inputValue(), '51');
  await click(p, '退到整张图');
  await click(p, '记住这稿');
  await click(p, '记住的稿');
  await status(p, /两张图的像素相同/);
  assert.ok(await button(p, '导出对照 PNG').isDisabled());
  await click(p, '曲线稿');
  await click(p, '玻璃');
  await click(p, '放大玻璃');
  const b = await download(p, '导出对照 PNG'),
    meta = await sharp(b).metadata();
  assert.deepEqual([meta.width, meta.height], [1920, 1432]);
  const piece = (x) => sharp(b).extract({ left: x, top: 272, width: 876, height: 657 }).raw().toBuffer();
  assert.ok(!(await piece(64)).equals(await piece(980)));
  await click(p, '调回来');
  await click(p, '检查交付');
  const output = await download(p, '调色 PNG');
  assert.ok(output.equals(await readFile('public' + finalShot)));
  await fits(p);
});
test('调色副本在真实本机编辑器里擦掉门洞范围后，进度会退回并允许重做', async (t) => {
  const p = await open(t, stage(5));
  await click(p, '第二稿');
  await click(p, '带这稿去编辑');
  await p.waitForURL(host + facadeEditor);
  await status(p, /3 \/ 3/);
  await click(p, '局部涂抹');
  await click(p, '擦除');
  await slider(p, '笔刷大小').fill('220');
  const stageBox = await p.locator('.poster-canvas.upper-canvas').boundingBox();
  await p.mouse.click(stageBox.x + stageBox.width * 0.39, stageBox.y + stageBox.height * 0.66);
  await status(p, /1 \/ 3/);
  await click(p, '撤销');
  await status(p, /3 \/ 3/);
  await click(p, '重做');
  await status(p, /1 \/ 3/);
  await fits(p);
});
