import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, click, button, video, film, path, fits } from './lesson-film-tools.mjs';
import { assetDrill, assetKey, assetPath, assetWatch, photos } from '../reader/asset-course.ts';
const drill = assetDrill + '&find=1';
const guide = await film('/learn/kits/library-studio', assetWatch + '&step=', 6);
const panel = (p) => p.getByRole('region', { name: '节点导航' });
const q = (p) => p.getByRole('textbox', { name: '搜索节点' });
const result = (p) => panel(p).locator('.nf-choose');
const message = (p) => p.locator('.nf-lab .wc-message').innerText();
const memo = (p) => p.evaluate((k) => localStorage.getItem('tupu.learn.' + k), assetKey);
const selected = (p) => p.locator('.nf-focus img').getAttribute('src');
async function shot(p, name) {
  await fits(p);
  if (process.env.NODE_LOCATOR_SHOTS) {
    await p.waitForTimeout(150);
    await p.screenshot({
      path: '.local/locate/' + name + '-' + p.viewportSize().width + '.png',
      fullPage: true,
    });
  }
}
for (const phone of [false, true]) {
  test(
    (phone ? '触屏' : '电脑') + '节点导航 · 找同名图片，清除收藏筛选，接着看入库和试做，不改原进度',
    async (t) => {
      const p = await open(t, '/faq?topic=find-node', phone);
      await p.locator('.library-action[href="' + drill + '"]').click();
      assert.equal(path(p), drill);
      const press = (name, root = p) => (phone ? button(root, name).tap() : click(root, name));
      await panel(p).waitFor();
      assert.equal(await result(p).count(), 6);
      await shot(p, 'start');
      await q(p).fill('橱窗主图');
      assert.equal(await result(p).count(), 2);
      await press('图片', panel(p));
      await press('宫格视图', panel(p));
      await shot(p, 'grid');
      await result(p).first().click();
      assert.equal(await selected(p), photos.day.src);
      assert.match(await message(p), /午后版/);
      await press('节点导航', p.locator('.nf-overview'));
      assert.equal(await q(p).inputValue(), '');
      assert.equal(await button(panel(p), '宫格视图').getAttribute('aria-pressed'), 'true');
      await press('收藏', panel(p));
      await q(p).fill('暖光');
      assert.equal(await result(p).count(), 0);
      assert.match(await message(p), /1 个收藏/);
      await shot(p, 'empty');
      await press('清空搜索', panel(p));
      assert.equal(await result(p).count(), 1);
      await press('全部', panel(p));
      await press('列表视图', panel(p));
      await q(p).fill('橱窗 暖光');
      assert.equal(await result(p).count(), 0);
      assert.match(await message(p), /连续/);
      await q(p).fill('暖光');
      assert.equal(await result(p).count(), 1);
      await press('收藏节点 · ' + photos.evening.prompt, panel(p));
      await press('收藏', panel(p));
      assert.equal(await result(p).count(), 1);
      await result(p).first().click();
      assert.equal(await selected(p), photos.evening.src);
      await shot(p, 'done');
      await press('看下一步怎样入库');
      await p.waitForFunction(() => {
        const v = document.querySelector('.walkthrough video');
        return v?.readyState >= 2 && !v.seeking && v.textTracks[0]?.cues?.length === 12;
      });
      await video(p).evaluate((v) => v.pause());
      assert.equal(await video(p).getAttribute('src'), guide.prefix + '.mp4');
      assert.equal(await p.locator('.film-index button').first().getAttribute('aria-current'), 'true');
      await press('节点导航', p.locator('.rv-tabs'));
      assert.equal(await selected(p), photos.evening.src);
      await press('把落日图带到新画布');
      assert.equal(path(p), assetDrill + '&step=1');
      await press('打开图片菜单');
      await press('取消收藏');
      await press('打开图片菜单');
      await press('加入数字资产');
      await press('回到原练习');
      assert.equal(path(p), assetPath);
      assert.equal(await memo(p), null);
      await fits(p);
    },
  );
}
test('键盘搜索 · 文本正文取决于提示词。宫格与列表支持键盘选图，中文输入法确认时不误跳转', async (t) => {
  const p = await open(t, drill, false);
  const query = q(p);
  await click(panel(p), '文本');
  await query.fill('周末见');
  assert.equal(await result(p).count(), 1);
  await query.fill('傍晚六点半');
  assert.equal(await result(p).count(), 0);
  assert.match(await message(p), /正文/);
  await query.fill('写一句');
  await query.press('Enter');
  assert.match(await p.locator('.nf-focus').innerText(), /傍晚六点半/);
  await click(p.locator('.nf-overview'), '节点导航');
  await query.fill(' MoKu ');
  assert.equal(await result(p).count(), 1);
  await query.fill('橱窗');
  await query.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  assert.equal(await result(p).count(), 2);
  await query.press('ArrowDown');
  await query.press('Enter');
  assert.equal(await selected(p), photos.evening.src);
  await click(p, '重新找图');
  await click(panel(p), '宫格视图');
  await query.fill('橱窗');
  await query.evaluate((input) => input.setSelectionRange(0, 0));
  await query.press('ArrowRight');
  assert.equal(await panel(p).locator('[data-active=true] img').getAttribute('src'), photos.day.src);
  assert.equal(await query.evaluate((input) => input.selectionStart), 1);
  await query.press('ArrowRight');
  assert.equal(await query.evaluate((input) => input.selectionStart), 2);
  await query.press('ArrowRight');
  await query.press('Enter');
  assert.equal(await selected(p), photos.evening.src);
  await click(p, '重新找图');
  await query.press('Escape');
  await p.locator('.nf-mini').waitFor();
  await click(p.locator('.nf-overview'), '节点导航');
  await click(panel(p), '收藏节点 · ' + photos.day.prompt);
  await click(panel(p), '收藏');
  assert.match(await message(p), /还没有收藏/);
  await click(panel(p), '清空搜索，查看全部');
  assert.equal(await result(p).count(), 6);
});

test('节点导航 · 四个帮助入口、搜索和运营自定义视频联动', async (t) => {
  const p = await open(t, '/help?topic=node-twins', false);
  const actions = async () =>
    p
      .locator('.library-results details[open] .library-action[href^="' + assetPath + '"]')
      .evaluateAll((list) => list.map((a) => a.getAttribute('href')));
  const watch = assetWatch + '&step=1';
  for (const target of [
    'help?topic=node-twins',
    'faq?topic=find-node',
    'faq?topic=node-text',
    'faq?topic=node-star-filter',
  ]) {
    await p.goto('/' + target);
    await p.locator('.library-results details[open]').waitFor();
    assert.deepEqual(await actions(), [drill, watch]);
  }
  await click(p.locator('.topbar'), '搜索');
  const d = p.getByRole('dialog', { name: '搜索全站' });
  await d.getByRole('textbox', { name: '输入关键词' }).fill('同名节点');
  await d.locator('a[href="' + drill + '"]').click();
  await panel(p).waitFor();
  const { md } = await import('../src/preview.ts');
  const article = {
    section: 'academy',
    slug: 'asset-library',
    publishedAt: '2026-12-20T01:00:00Z',
    title: '检索主图',
    summary: '选准落日版',
    video: '/learn/media/latte-after.mp4',
    chapters: [],
    tags: [],
    relatedSlugs: [],
    practicePath: '',
    bodyText: '新的介绍',
    bodyHtml: '<p>新的介绍</p>',
  };
  const faq = {
    ...article,
    slug: 'find-node',
    section: 'faq',
    title: '按提示词找图练习',
    summary: '两张照片，选哪一张',
    video: '',
    bodyHtml: md.render('[入库](' + watch + ') [练习](' + drill + ')'),
  };
  await p.route('http://127.0.0.1:1337/reader-api/articles', (r) =>
    r.fulfill({ json: { data: [article, faq] } }),
  );
  await p.goto('/faq?topic=find-node');
  await p.getByText(faq.summary).first().waitFor();
  assert.deepEqual(await actions(), [drill]);
  await p.locator('.library-action[href="' + drill + '"]').click();
  await q(p).fill('暖光');
  await q(p).press('Enter');
  await button(p, '把落日图带到新画布').waitFor();
  assert.equal(await button(p, '看下一步怎样入库').count(), 0);
  await click(p, '课程视频');
  await video(p).waitFor();
  assert.equal(await video(p).getAttribute('src'), article.video);
  faq.bodyHtml = md.render('本次未附练习。');
  await p.goto('/faq?topic=find-node');
  await p.getByText(faq.summary).first().waitFor();
  assert.deepEqual(await actions(), []);
});
