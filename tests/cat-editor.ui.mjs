import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { open, button, fits, path } from './lesson-film-tools.mjs';
import { catDrill } from '../reader/cat-model.ts';
import { catPractice, catKey } from '../reader/cat-poster.ts';
import JSZip from 'jszip';

for (const [mobile, light, title, label] of [
  [false, 'day', '午后小憩', '午后'],
  [true, 'night', '日落之前', '落日'],
]) {
  test('猫咖排版 · ' + label + '修改副本、同步三项，下载 PNG 与画布完整回读', async (t) => {
    const p = await open(t, catDrill + '&step=17', mobile);
    const workspace = p.locator('[aria-label=猫咖橱窗工作台]');
    const touch = (locator) => (mobile ? locator.tap() : locator.click());
    const act = (name, scope = workspace) => touch(button(scope, name));
    const dir = '.local/cat/editor/' + light;
    await mkdir(dir, { recursive: true });
    const snap = async (name) => {
      await p.waitForTimeout(290);
      await p.screenshot({ path: dir + '/' + name + '.png' });
      await fits(p);
    };
    const waitPair = () => p.locator('.cat-prints[aria-busy=false] .chosen img').waitFor();
    const panel = p.getByRole('dialog', { name: '图片编辑', exact: true }),
      stage = panel.locator('canvas.upper-canvas');
    const progress = (n) =>
      p
        .locator('#progress')
        .getByText(n + ' / 3', { exact: true })
        .waitFor();
    const layers = async () => {
      if (mobile) await touch(panel.getByRole('button', { name: /^图层/ }));
    };
    const option = (name) => panel.getByRole('option', { name, exact: true });
    const file = async (loc) => {
      const [d] = await Promise.all([p.waitForEvent('download'), touch(loc)]);
      return readFile(await d.path());
    };
    try {
      await act(title);
      await p.getByLabel('店名', { exact: true }).fill('小憩猫咖');
      await waitPair();
      await act('编辑' + title + '副本');
      await p.waitForURL('http://127.0.0.1:1337' + catPractice + '&time=' + light);
      await stage.waitFor();
      await progress(0);
      await snap('open');
      await layers();
      await touch(option('店名'));
      if (mobile) await act('编辑文字', panel);
      else {
        const b = await stage.boundingBox();
        await stage.dblclick({ position: { x: (b.width * 110) / 1080, y: (b.height * 72) / 1350 } });
      }
      await p.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
      await p.keyboard.press('ControlOrMeta+a');
      await p.keyboard.insertText('木窗猫咖');
      if (mobile && (await button(panel, '完成编辑').isVisible())) await act('完成编辑', panel);
      else await p.keyboard.press('Escape');
      await progress(1);
      await layers();
      await act('锁定', option('橘猫照片').locator('..'));
      await progress(2);
      await act('隐藏', option('期号').locator('..'));
      await progress(3);
      if (mobile) await touch(option('店名'));
      await snap('edited');
      await act('下载', panel);
      const fromEditor = await file(p.getByRole('menuitem', { name: '下载 PNG' }));
      await writeFile(dir + '/校对稿.png', fromEditor);
      await act('保存修改', panel);
      await p.waitForURL('http://127.0.0.1:1337' + catDrill + '&step=17&editor=' + light);
      await waitPair();
      assert.equal(await p.getByLabel('店名', { exact: true }).inputValue(), '小憩猫咖');
      await act('取回' + label + '校对');
      await waitPair();
      assert.equal(await p.getByLabel('店名', { exact: true }).inputValue(), '木窗猫咖');
      for (const control of ['锁定照片', '隐藏期号'])
        assert.equal(await button(workspace, control).getAttribute('aria-pressed'), 'true');
      const downloaded = await file(button(workspace, '当前 PNG'));
      assert.ok(fromEditor.equals(downloaded), '同一时段只改三项时课堂与编辑器应一致');
      const zip = await JSZip.loadAsync(await file(button(workspace, '双稿画布 ZIP')), { checkCRC32: true });
      const canvas = JSON.parse(await zip.file('canvas.json').async('string'));
      assert.equal(canvas.workflow.nodes.length, 2);
      for (const { data } of canvas.workflow.nodes) {
        const l = (id) => data.posterDoc.layers.find((x) => x.id === id);
        assert.equal(l('shop').text, '木窗猫咖');
        assert.ok(l('cat').locked && l('issue').hidden);
        if (data.name === title)
          assert.ok((await zip.file(data.content).async('nodebuffer')).equals(downloaded));
      }
      await snap('return');
      assert.equal(
        await p.evaluate((k) => localStorage.getItem(k + '.active'), catKey + (mobile ? 'day' : 'night')),
        null,
      );
      assert.equal(path(p), catDrill + '&step=17&editor=' + light);
    } catch (e) {
      await writeFile(dir + '/issue.txt', await p.locator('body').ariaSnapshot());
      await snap('issue');
      throw e;
    }
  });
}

test('从编辑预览直达落日样稿，保存原稿时也能带回期号设置', async (t) => {
  const p = await open(t, catPractice + '&time=night', false);
  const panel = p.getByRole('dialog', { name: '图片编辑', exact: true });
  await panel.locator('canvas.upper-canvas').waitFor();
  const row = panel.getByRole('option', { name: '期号', exact: true }).locator('..');
  await button(row, '隐藏').click();
  await p.locator('#progress').getByText('1 / 3', { exact: true }).waitFor();
  await button(panel, '保存修改').click();
  await p.waitForURL('http://127.0.0.1:1337' + catDrill + '&step=17&editor=night');
  const ws = p.locator('[aria-label=猫咖橱窗工作台]');
  assert.equal(await p.evaluate((key) => localStorage.getItem(key + 'night.active'), catKey), '');
  await button(ws, '取回落日校对').click();
  assert.equal(await button(ws, '隐藏期号').getAttribute('aria-pressed'), 'true');
  await fits(p);
});
