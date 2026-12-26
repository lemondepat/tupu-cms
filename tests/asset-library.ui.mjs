import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { open, click, button, at, film, path, video, fits } from './lesson-film-tools.mjs';
import { assetKey, assetDrill, assetWatch, assetPath, photos } from '../reader/asset-course.ts';

const guide = await film('/learn/kits/library-studio', assetWatch + '&step=', 6);
const folder = (p) => p.getByRole('textbox', { name: '新文件夹名' });
const memo = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem('tupu.learn.' + k)), assetKey);
const act = (p, name) => (p.viewportSize().width < 550 ? button(p, name).tap() : click(p, name));
async function shot(p, name) {
  await fits(p);
  if (process.env.ASSET_SHOTS) {
    await p.waitForTimeout(130);
    await p.screenshot({
      path: '.local/library/' + name + '-' + p.viewportSize().width + '.png',
      fullPage: true,
    });
  }
}
async function png(p, label) {
  const [file] = await Promise.all([p.waitForEvent('download'), act(p, '下载 1080 × 1440')]);
  const data = await readFile(await file.path());
  const meta = await sharp(data).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [1080, 1440, 'png']);
  if (process.env.ASSET_SHOTS)
    await file.saveAs('.local/library/poster-' + label + '-' + p.viewportSize().width + '.png');
  return data;
}
for (const mobile of [false, true]) {
  const device = mobile ? '触屏' : '电脑';
  test(device + '数字资产 · 右键、收藏区别、归属和文件夹、换画布、取回、交海报、恢复进度', async (t) => {
    const p = await open(t, '/academy', mobile);
    await act(p, '创作入门');
    await p.locator('.ac-intro').click();
    assert.equal(path(p), assetPath);
    await p.locator('.ac-image').waitFor();
    await shot(p, 'source');
    await act(p, '打开图片菜单');
    await act(p, '收藏节点');
    assert.equal((await memo(p)).stage, 'source');
    assert.match(await p.locator('.wc-message').innerText(), /节点导航/);
    await act(p, '收藏到数字资产');
    const photo = button(p, '右键菜单，落日主图');
    if (mobile) await photo.tap();
    else await photo.click({ button: 'right' });
    await shot(p, 'menu');
    await act(p, '加入数字资产');
    await p.locator('.ac-add').getByText('个人数字资产').waitFor();
    await act(p, '加入');
    assert.match(await p.locator('.wc-message').innerText(), /默认/);
    await act(p, '目标文件夹');
    await shot(p, 'choose');
    await act(p, '+ 新建文件夹…');
    await folder(p).fill('收藏');
    await act(p, '加入');
    assert.match(await p.locator('.wc-message').innerText(), /能认出项目/);
    await folder(p).fill(' 木窗定稿 03 ');
    await act(p, '看实录');
    await at(p, guide, 3);
    await act(p, '试做这一章');
    assert.equal(await folder(p).inputValue(), ' 木窗定稿 03 ');
    await shot(p, 'naming');
    await act(p, '加入');
    assert.equal((await memo(p)).folder, '木窗定稿 03');
    await act(p, '返回设计空间');
    await shot(p, 'space');
    await p.locator('.ac-hub button').last().click();
    await act(p, '历史素材');
    assert.match(await p.locator('.wc-message').innerText(), /当前海报/);
    await act(p, '数字资产');
    await act(p, '收藏');
    await shot(p, 'folders');
    await act(p, '木窗定稿 03');
    await act(p, '拖动窗边橘猫-落日');
    assert.match(await p.locator('.wc-message').innerText(), /单击缩略图/);
    await shot(p, 'drawer');
    if (mobile) {
      await act(p, '展开大面板');
      await shot(p, 'expand');
      await act(p, '加入画布');
    } else {
      await p.locator('.ac-thumb').dragTo(p.locator('.ac-drop'));
    }
    await p.locator('.ac-drop .ac-image').waitFor();
    assert.equal(await p.locator('.ac-drop img').getAttribute('src'), photos.evening.src);
    assert.match(await p.locator('.wc-message').innerText(), /提示词为空/);
    await shot(p, 'done');
    await act(p, '用这张图做海报');
    await p.locator('.ac-print canvas').waitFor();
    const a = await png(p, 'warm');
    await act(p, '松针绿');
    const input = p.getByRole('textbox', { name: '店名' });
    await input.fill('');
    assert.equal(await button(p, '下载 1080 × 1440').isEnabled(), false);
    await input.fill('木窗猫咖');
    await p.getByRole('textbox', { name: '海报短句' }).fill('周末来喝一杯');
    await p.getByRole('slider').press('Home');
    await shot(p, 'poster');
    const b = await png(p, 'green');
    assert.ok(!a.equals(b));
    assert.deepEqual(
      [...(await sharp(b).removeAlpha().extract({ top: 1, left: 1, width: 1, height: 1 }).raw().toBuffer())],
      [22, 56, 47],
    );
    await act(p, '返回取图练习');
    await act(p, '做海报');
    assert.equal(await p.getByRole('textbox', { name: '海报短句' }).inputValue(), '周末来喝一杯');
    await p.goto('/academy');
    await act(p, '学习记录');
    assert.match(await p.locator('.ac-intro').innerText(), /已取回/);
    await p.locator('.ac-intro').click();
    await act(p, '重新练习');
    await act(p, '取消');
    assert.equal((await memo(p)).stage, 'done');
    await act(p, '重新练习');
    await act(p, '清空本课进度');
    assert.equal((await memo(p)).stage, 'source');
  });
  test(device + '数字资产 · 从字幕命中第六章，逐章核对动作和副本，保留未完成的练习', async (t) => {
    const p = await open(t, assetPath, mobile);
    await act(p, '打开图片菜单');
    await act(p, '加入数字资产');
    await click(p.locator('.topbar'), '搜索');
    const d = p.getByRole('dialog', { name: '搜索全站' });
    const s = '原来的提示词没有跟过来';
    await d.getByRole('textbox', { name: '输入关键词' }).fill(s);
    await click(d, '只搜字幕');
    const found = d.getByRole('link').filter({ hasText: s });
    assert.equal(await found.getAttribute('href'), guide.url + '6&cue=' + guide.cue(s));
    await found.click();
    await at(p, guide, 6, s);
    await shot(p, 'cue');
    for (const n of [1, 2, 3, 4, 5, 6]) {
      await p
        .locator('.film-index button')
        .nth(n - 1)
        .click();
      await at(p, guide, n);
      await act(p, '试做这一章');
      const bar = p.locator('.rv-coach ol[aria-label="练习进度"] li');
      assert.equal(await bar.nth(n - 1).getAttribute('aria-current'), 'step');
      assert.equal((await memo(p)).stage, 'pick');
      await act(p, '看实录');
    }
    await act(p, '试做这一章');
    await act(p, '回到原练习');
    await button(p, '目标文件夹').waitFor();
  });
}
test('取用午后旧图，原来的落日主图不换，交稿并回到原练习', async (t) => {
  const p = await open(t, '/help?topic=asset-revisions', false);
  await p.locator('.library-answer a[href="' + assetDrill + '&past=1"]').click();
  await click(p, '打开图片菜单');
  await click(p, '加入数字资产');
  assert.match(await p.locator('.wc-message').innerText(), /旧稿/);
  await click(p, '打开图片菜单');
  await click(p, '历史版本');
  await shot(p, 'past');
  await button(p, '午后').click({ button: 'right' });
  await click(p, '加入数字资产');
  assert.equal(await p.locator('.ac-meta img').getAttribute('src'), photos.day.src);
  await click(p, '目标文件夹');
  await click(p, '+ 新建文件夹…');
  await folder(p).fill('店内陈设');
  await folder(p).press('Enter');
  assert.equal(await p.locator('.ac-image img').getAttribute('src'), photos.evening.src);
  await click(p, '返回设计空间');
  await p.locator('.ac-hub button').last().click();
  await click(p, '数字资产');
  await click(p, '店内陈设');
  await click(p, '展开大面板');
  await click(p, '加入画布');
  assert.equal(await p.locator('.ac-drop img').getAttribute('src'), photos.day.src);
  await click(p, '用这张图做海报');
  await png(p, 'day');
  assert.equal(path(p), assetDrill + '&poster=1&past=1');
  await click(p, '返回取图练习');
  await click(p, '回到原练习');
  assert.equal(await memo(p), null);
  await button(p, '打开图片菜单').waitFor();
});

test('数字资产模拟发布后的栏目接替内置示例，手改章节名、替换视频与移除正文链接保持一致', async (t) => {
  const { md } = await import('../src/preview.ts');
  const p = await open(t, assetPath, false);
  const item = {
    section: 'academy',
    title: '用一张画布管理一套橱窗照片',
    summary: '试试找回昨天的作品',
    slug: 'asset-library',
    tags: [],
    relatedSlugs: [],
    category: '素材复用',
    publishedAt: '2026-12-20T01:00:00Z',
    bodyHtml: md.render('新的介绍'),
    bodyText: '新的介绍',
    video: '',
    cover: '',
    practicePath: '',
    practiceTitle: '',
    canvasPath: '',
    scenario: '',
    prompt: '',
    difficulty: '',
    chapters: guide.chapters.map(({ title, seconds }, i) => ({
      title: i === 4 ? '从个人库找照片' : title,
      seconds,
    })),
  };
  const action = assetDrill + '&past=1';
  const watch = assetWatch + '&step=5';
  const faq = {
    ...item,
    title: '星标点过后去哪找',
    slug: 'asset-star',
    section: 'faq',
    chapters: [],
    summary: '新说明',
    bodyHtml: md.render('[试试看](' + action + ') [从视频开始](' + watch + ')'),
  };
  await p.route('http://127.0.0.1:1337/reader-api/articles', (r) =>
    r.fulfill({ json: { data: [item, faq] } }),
  );
  await p.goto('/academy');
  await p.locator('.ac-intro').getByText(item.title, { exact: true }).waitFor();
  assert.equal(await p.locator('.catalog a[href="' + assetPath + '"]').count(), 1);
  assert.match(await p.locator('.ac-intro').innerText(), /管理一套橱窗/);
  const links = async () => {
    await p.goto('/faq?topic=asset-star');
    const ans = p.locator('.library-results details[open]').filter({ hasText: faq.title });
    await ans.getByText('新说明').waitFor();
    assert.equal(await ans.locator('.support-note,ol').count(), 0);
    return ans
      .locator('.library-action[href^="' + assetPath + '"]')
      .evaluateAll((els) => els.map((a) => a.getAttribute('href')));
  };
  assert.deepEqual(await links(), [action, watch]);
  await p.goto(watch);
  await p
    .locator('.film-index button')
    .nth(4)
    .getByText(/从个人库找照片/)
    .waitFor();
  assert.match(await p.locator('.rv-movie + .rv-coach').innerText(), /从个人库找照片/);
  await click(p, '试做这一章');
  await click(p, '数字资产');
  item.video = '/learn/media/latte-after.mp4';
  item.chapters = [{ title: '教你核对图片', seconds: 0 }];
  assert.deepEqual(await links(), [action]);
  await p.goto(watch);
  await video(p).waitFor();
  assert.equal(await video(p).getAttribute('src'), item.video);
  assert.equal(await p.locator('.film-index button').count(), 1);
  assert.equal(await video(p).locator('track').count(), 0);
  assert.equal(await button(p, '试做这一章').count(), 0);
  faq.bodyHtml = md.render(
    '已经移除。' + String.fromCharCode(96) + '[示例](' + action + ')' + String.fromCharCode(96),
  );
  assert.deepEqual(await links(), []);
});

test('不允许保存时只练本页，照片读取失败可以重试并交付', async (t) => {
  const p = await open(t, assetPath, false);
  await p.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage disabled');
      },
    }),
  );
  await p.reload();
  await click(p, '打开图片菜单');
  await click(p, '加入数字资产');
  await p.getByText(/未能保存/).waitFor();
  await p.route('**/learn/media/lesson01-i2i.jpg', (r) => r.fulfill({ status: 404 }));
  await p.goto(assetDrill + '&poster=1');
  await button(p, '重新载入照片').waitFor();
  assert.ok(await button(p, '下载 1080 × 1440').isDisabled());
  await p.unroute('**/learn/media/lesson01-i2i.jpg');
  await click(p, '重新载入照片');
  await png(p, 'retry');
});
for (const mobile of [false, true]) {
  test(
    (mobile ? '触屏' : '电脑') + '数字资产 · 海报换本地照片，按宽高取景，失败保留原图，清除后不带入下一次',
    async (t) => {
      const p = await open(t, '/help?topic=asset-poster', mobile);
      await p.locator('.library-answer a[href="' + assetDrill + '&poster=1"]').click();
      await button(p, '用自己的照片').waitFor();
      const box = p.locator('.ac-own');
      const canvas = p.locator('.ac-print canvas');
      const field = p.getByRole('textbox', { name: '店名' });
      const localFiles = p.locator('input[aria-label="本机海报照片"]');
      const send = [];
      p.on('request', (r) => send.push(r.method() + ' ' + new URL(r.url()).pathname));
      await field.fill('巷口咖啡');
      await p.getByRole('textbox', { name: '海报短句' }).fill('给周末留半小时');
      await act(p, '赤陶红');
      const [chooser] = await Promise.all([p.waitForEvent('filechooser'), act(p, '用自己的照片')]);
      await chooser.setFiles('public/learn/media/latte-before.jpg');
      await button(p, '换一张照片').waitFor();
      assert.equal(await canvas.getAttribute('aria-label'), '本机照片海报预览');
      await act(p, '放大校对');
      const d = p.getByRole('dialog', { name: '校对周末海报' });
      await d.waitFor();
      const pane = d.getByRole('region', { name: '海报校样' });
      const offset = () =>
        pane.evaluate((v) => [v.scrollLeft, v.scrollTop, v.scrollHeight, v.clientWidth, v.clientHeight]);
      assert.deepEqual((await offset()).slice(0, 2), [0, 0]);
      const pixels = (el) => el.evaluate((v) => v.toDataURL());
      assert.ok((await pixels(canvas)) === (await pixels(d.locator('canvas'))));
      await act(p, '看取景');
      const [left, top, height, width] = await offset();
      assert.equal(height, 1440);
      assert.ok(top > 0);
      if (width < 1080) assert.ok(left > 0);
      await act(p, '查文字');
      const [x, y, h, , viewHeight] = await offset();
      assert.equal(x, 0);
      assert.ok(Math.abs(y + viewHeight - h) < 2);
      await shot(p, 'proof');
      await act(p, '整张看');
      assert.deepEqual((await offset()).slice(0, 2), [0, 0]);
      if (mobile) await act(p, '关闭校对');
      else await p.keyboard.press('Escape');
      await d.waitFor({ state: 'detached' });
      const file = await png(p, 'own');
      assert.equal((await sharp(file).metadata()).exif, undefined);
      await shot(p, 'local');
      await localFiles.setInputFiles({
        name: 'unit-local-asset.jpg',
        mimeType: 'image/jpeg',
        buffer: Buffer.from('wrong format'),
      });
      await box.getByText(/预览未替换/).waitFor();
      assert.ok(file.equals(await png(p, 'retained')));
      const half = (background) => sharp({ create: { width: 200, height: 300, channels: 3, background } });
      const stripe = await half('#ffeedd').extend({ bottom: 300, background: '#114455' }).png().toBuffer();
      await localFiles.setInputFiles({ name: 'unit-local-asset.png', mimeType: 'image/png', buffer: stripe });
      await box.getByText(/原图较小/).waitFor();
      const axis = p.getByRole('slider', { name: '上下取景' });
      for (const [key, rgb] of [
        ['Home', [255, 238, 221]],
        ['End', [17, 68, 85]],
      ]) {
        await axis.press(key);
        assert.deepEqual(
          await canvas.evaluate((c) => [...c.getContext('2d').getImageData(540, 612, 1, 1).data].slice(0, 3)),
          rgb,
        );
      }
      await act(p, '用随课图');
      await p.getByRole('slider', { name: '左右取景' }).waitFor();
      assert.equal(await canvas.getAttribute('aria-label'), '落日猫咖海报预览');
      assert.equal(await field.inputValue(), '巷口咖啡');
      await localFiles.setInputFiles('public/learn/media/latte-before.jpg');
      await button(p, '换一张照片').waitFor();
      await act(p, '恢复示例');
      assert.equal(await field.inputValue(), '木窗猫咖');
      await localFiles.setInputFiles('public/learn/media/latte-before.jpg');
      await button(p, '换一张照片').waitFor();
      assert.doesNotMatch(
        await p.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
        /latte-before|unit-local-asset|巷口咖啡|给周末留半小时/,
      );
      assert.deepEqual(send, []);
      await p.reload();
      await button(p, '用自己的照片').waitFor();
      assert.equal(await field.inputValue(), '木窗猫咖');
      assert.equal(await canvas.getAttribute('aria-label'), '落日猫咖海报预览');
      await fits(p);
    },
  );
}
test('录屏或字幕还没就绪时连选两章，以最后一次选择为准，试做跟随所选章节', async (t) => {
  const p = await open(t, assetPath, false);
  const { promise: ready, resolve: release } = Promise.withResolvers();
  await p.route('**/library-studio.mp4', async (r) => {
    await ready;
    await r.fallback();
  });
  const s = '原来的提示词没有跟过来';
  await p.goto(guide.url + '6&cue=' + guide.cue(s), { waitUntil: 'domcontentloaded' });
  try {
    const chapter = p.locator('.film-index button');
    await chapter.nth(2).click();
    await chapter.nth(4).click();
    assert.equal(await video(p).evaluate((v) => v.readyState), 0);
    assert.equal(await chapter.nth(4).getAttribute('aria-current'), 'true');
  } finally {
    release();
  }
  await at(p, guide, 5);
  assert.equal(await p.locator('.transcript[open]').count(), 0);
  await p.locator('.rv-movie + .rv-coach h2').getByText(guide.chapters[4].title).waitFor();
  await click(p, '试做这一章');
  assert.equal(path(p), assetDrill + '&step=5');
  await button(p, '数字资产').waitFor();
});
