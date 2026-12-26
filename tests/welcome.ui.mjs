import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { open, click, button, at, film, path, video, fits } from './lesson-film-tools.mjs';
import { welcomePath, welcomeFilmUrl, welcomeDrill, photo, noon, workKey } from '../reader/welcome.ts';
const movie = await film('/learn/kits/welcome-studio', welcomeFilmUrl + '&step=', 6);
const q = (p) => p.getByRole('textbox', { name: '搜索画布' });
const coach = (p) => p.locator('.wc .rv-coach');
const memory = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem('tupu.learn.' + k)), workKey);
const tap = (p, name) => (p.viewportSize().width < 500 ? button(p, name).tap() : click(p, name));
async function snap(p, n) {
  await fits(p);
  if (process.env.WELCOME_SHOTS) {
    await p.waitForTimeout(160);
    await p.screenshot({
      fullPage: true,
      path: '.local/welcome/' + n + '-' + p.viewportSize().width + '.png',
    });
  }
}
for (const mobile of [false, true]) {
  const device = mobile ? '触屏' : '桌面';
  test(device + '第一张画布 · 新建、改名、选图、核对连接、找回、续学及重练', async (t) => {
    const p = await open(t, '/academy', mobile);
    await tap(p, '创作入门');
    await p.locator('.wc-intro').click();
    await q(p).waitFor();
    await snap(p, 'home');
    await q(p).fill('猫');
    assert.equal(await button(p, '新建画布').count(), 0);
    await tap(p, '清空搜索');
    await tap(p, '新建画布');
    await tap(p, '返回设计空间');
    assert.match(await p.locator('.wc-message').innerText(), /空画布/);
    await tap(p, '未命名画布');
    const title = p.getByRole('textbox', { name: '画布名称' });
    await title.fill('换个名字');
    await title.press('Escape');
    await tap(p, '未命名画布');
    await title.fill(' 木窗猫咖 · 傍晚 03 ');
    await title.press('Enter');
    await tap(p, '返回设计空间');
    assert.match(await p.locator('.wc-message').innerText(), /空画布/);
    await snap(p, 'pending');
    if (mobile) await p.locator('.wc-hit').tap();
    else await p.locator('.wc-stage').dblclick({ position: { x: 32, y: 90 } });
    await tap(p, '上传文件');
    await snap(p, 'picker');
    await tap(p, '木窗橘猫.jpg');
    await tap(p, '返回设计空间');
    assert.match(await p.locator('.wc-message').innerText(), /还在同步/);
    await tap(p, '模拟断线');
    await tap(p, '返回设计空间');
    assert.match(await p.locator('.wc-bar').innerText(), /重连中/);
    assert.match(await p.locator('.wc-message').innerText(), /连接恢复/);
    await snap(p, 'disconnect');
    await tap(p, '模拟恢复连接');
    await tap(p, '已核对标题和图片');
    await tap(p, '返回设计空间');
    await q(p).fill('橘猫');
    assert.equal(await p.locator('.wc-file').count(), 0);
    await q(p).fill('傍晚');
    await snap(p, 'find');
    await tap(p, '打开画布 木窗猫咖 · 傍晚 03');
    assert.match(await coach(p).innerText(), /橘猫回来了/);
    assert.equal(await p.locator('.wc-node').getAttribute('src'), photo);
    await snap(p, 'done');
    await p.goto('/academy');
    await tap(p, '学习记录');
    assert.match(await p.locator('.wc-intro').innerText(), /已完成/);
    await p.locator('.wc-intro').click();
    await tap(p, '重新练习');
    await tap(p, '取消');
    assert.deepEqual(await memory(p), { title: '木窗猫咖 · 傍晚 03', stage: 'done' });
    await tap(p, '重新练习');
    await tap(p, '清空本课进度');
    await button(p, '新建画布').waitFor();
    assert.equal((await memory(p)).stage, 'home');
  });
  test(device + '第一张画布 · 字幕定位、逐章对照、试做副本不覆盖名字', async (t) => {
    const p = await open(t, welcomePath, mobile);
    await tap(p, '新建画布');
    await tap(p, '未命名画布');
    const field = p.getByRole('textbox', { name: '画布名称' });
    await field.fill('自选题');
    await field.press('Enter');
    await tap(p, '看实录');
    await at(p, movie, 3);
    await tap(p, '试做这一章');
    assert.equal(path(p), welcomePath);
    await click(p.locator('.topbar'), '搜索');
    const d = p.getByRole('dialog', { name: '搜索全站' });
    const s = '只改名字就返回';
    await d.getByRole('textbox', { name: '输入关键词' }).fill(s);
    await click(d, '只搜字幕');
    const found = d.getByRole('link').filter({ hasText: s });
    assert.equal(await found.getAttribute('href'), movie.url + '2&cue=' + movie.cue(s));
    await found.click();
    await at(p, movie, 2, s);
    await snap(p, 'cue');
    for (const n of [1, 2, 3, 5, 6, 4]) {
      await p
        .locator('.film-index button')
        .nth(n - 1)
        .click();
      await at(p, movie, n);
    }
    await tap(p, '试做这一章');
    assert.equal(path(p), welcomeDrill + '&step=4');
    await tap(p, '上传文件');
    await tap(p, '木窗橘猫.jpg');
    await tap(p, '回到原练习');
    assert.equal(await p.locator('.wc-title').innerText(), '自选题');
    assert.equal((await memory(p)).stage, 'named');
  });
  test(device + '第一张画布 · 查文件夹、保留检索词再清空、整理叠图并实际解压', async (t) => {
    const p = await open(t, '/faq?topic=welcome-search', mobile);
    await p.locator('.library-answer a[href="' + welcomeDrill + '&folder=1"]').click();
    await q(p).fill('晚霞');
    assert.match(await p.locator('.wc-empty').innerText(), /没有匹配/);
    await q(p).fill('门店');
    await p.locator('.wc-folder').click();
    assert.equal(await q(p).inputValue(), '门店');
    assert.match(await p.locator('.wc-empty').innerText(), /没有匹配/);
    await snap(p, 'folder');
    await tap(p, '清空搜索');
    await tap(p, '打开画布 晚霞团购封面');
    assert.equal(await p.locator('.wc-node').getAttribute('src'), photo);
    await tap(p, '拖入两张只见一张，整理后打包下载');
    await snap(p, 'stack');
    await tap(p, '一键整理');
    await tap(p, '恢复');
    await tap(p, '一键整理');
    await tap(p, '全选两张');
    await snap(p, 'two');
    const [d] = await Promise.all([p.waitForEvent('download'), tap(p, '批量下载（2）')]);
    const zip = await JSZip.loadAsync(await readFile(await d.path()));
    assert.deepEqual(Object.keys(zip.files), ['图片1.jpg', '图片2.jpg']);
    for (const [i, url] of [noon, photo].entries())
      assert.ok(
        (await zip.file('图片' + (i + 1) + '.jpg').async('nodebuffer')).equals(
          await readFile('public' + url),
        ),
      );
    assert.equal(await memory(p), null);
  });
}
test('第一张画布 · 禁用本地存储时允许完成本页演练，提示进度仅本次有效', async (t) => {
  const p = await open(t, welcomePath, false);
  await p.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('禁止存储');
      },
    });
  });
  await p.reload();
  await click(p, '新建画布');
  await coach(p)
    .getByText(/无法保存进度/)
    .waitFor();
  await click(p, '未命名画布');
  const title = p.getByRole('textbox', { name: '画布名称' });
  await title.fill('只在本次');
  await title.press('Enter');
  await p.locator('.wc-hit').click();
  await click(p, '上传文件');
  await click(p, '木窗橘猫.jpg');
  await button(p, '模拟断线').waitFor();
  await click(p, '返回设计空间');
  await click(p, '打开画布 只在本次');
  assert.match(await coach(p).innerText(), /橘猫回来了/);
});
test('第一张画布 · 帮助定位本地章节，视频不泄露私有稿', async (t) => {
  const p = await open(t, '/help?topic=welcome-sync', false);
  await p.locator('.library-answer a[href="' + welcomeFilmUrl + '&step=5"]').click();
  await at(p, movie, 5);
  await click(p, '试做这一章');
  assert.equal(path(p), welcomeDrill + '&step=5');
  await click(p, '模拟断线');
  assert.equal(await p.locator('.rv-prose').count(), 0);
  await click(p, '回到原练习');
  await button(p, '新建画布').waitFor();
});
for (const mobile of [false, true]) {
  test((mobile ? '手机' : '电脑') + '同名画布 · 认出心形、重命名、清空旧筛选并用新名字复核', async (t) => {
    const p = await open(t, '/faq?topic=welcome-twins', mobile);
    await p.locator('.library-answer a[href="' + welcomeDrill + '&twins=1"]').click();
    const rows = p.locator('.wc-list>div:not(:first-child)');
    await rows.first().waitFor();
    assert.equal(await rows.count(), 3);
    assert.equal(await rows.first().locator('time').isVisible(), !mobile);
    await snap(p, 'twins');
    await tap(p, '重命名第 2 张');
    assert.match(await p.locator('.wc-message').innerText(), /先打开缩略图/);
    await rows.first().locator('button').first().click();
    assert.match(await p.locator('.wc-message').innerText(), /还没完成/);
    await tap(p, '返回');
    assert.equal(await q(p).inputValue(), '');
    await tap(p, '打开预览 2 · 完整的爱心拉花');
    await tap(p, '返回');
    await q(p).fill('未命名');
    await tap(p, '重命名第 2 张');
    const box = p.getByRole('textbox', { name: '新的画布名称' });
    await box.fill('xx');
    await box.press('Escape');
    await tap(p, '重命名第 2 张');
    await box.fill('木窗猫咖 · 爱心拉花 · 定稿 03');
    await snap(p, 'naming');
    if (mobile) await tap(p, '确认名称');
    else await box.press('Enter');
    assert.equal(await rows.count(), 2);
    await tap(p, '看实录');
    await at(p, movie, 6);
    await tap(p, '回到加练');
    assert.equal(await rows.count(), 2);
    await q(p).fill('爱心拉花');
    assert.equal(await rows.count(), 1);
    await rows.first().locator('button').first().click();
    assert.match(await p.locator('.wc-message').innerText(), /找对了/);
    await snap(p, 'confirmed');
    assert.equal(await memory(p), null);
  });
}

test('模拟发布后的栏目接替内置示例，手改章节名、替换视频与移除正文链接保持一致', async (t) => {
  const { md } = await import('../src/preview.ts');
  const p = await open(t, welcomePath, false);
  const item = {
    section: 'academy',
    title: '用一张画布管理一套橱窗照片',
    summary: '试试找回昨天的作品',
    slug: 'first-canvas',
    tags: [],
    relatedSlugs: [],
    category: '画布入门',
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
    chapters: movie.chapters.map(({ title, seconds }, i) => ({
      title: i === 4 ? '先看同步状态' : title,
      seconds,
    })),
  };
  const action = welcomeDrill + '&twins=1';
  const watch = welcomeFilmUrl + '&step=5';
  const faq = {
    ...item,
    title: '怎么重新打开画布',
    slug: 'welcome-search',
    section: 'faq',
    chapters: [],
    summary: '新说明',
    bodyHtml: md.render('[试试看](' + action + ') [从视频开始](' + watch + ')'),
  };
  await p.route('http://127.0.0.1:1337/reader-api/articles', (r) =>
    r.fulfill({ json: { data: [item, faq] } }),
  );
  await p.goto('/academy');
  await p.locator('.wc-intro').getByText(item.title, { exact: true }).waitFor();
  assert.equal(await p.locator('.catalog a[href="' + welcomePath + '"]').count(), 1);
  assert.match(await p.locator('.wc-intro').innerText(), /管理一套橱窗/);
  const links = async () => {
    await p.goto('/faq?topic=welcome-search');
    const ans = p.locator('.library-results details[open]').filter({ hasText: faq.title });
    await ans.getByText('新说明').waitFor();
    assert.equal(await ans.locator('.support-note,ol').count(), 0);
    return ans
      .locator('.library-action[href^="' + welcomePath + '"]')
      .evaluateAll((els) => els.map((a) => a.getAttribute('href')));
  };
  assert.deepEqual(await links(), [action, watch]);
  await p.goto(watch);
  await p
    .locator('.film-index button')
    .nth(4)
    .getByText(/先看同步状态/)
    .waitFor();
  assert.match(await p.locator('.rv-movie + .rv-coach').innerText(), /先看同步状态/);
  await click(p, '试做这一章');
  await click(p, '模拟断线');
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

test('第一张画布 · 点开单章实录、返回保留断线状态，指定第一章副本不改原进度', async (t) => {
  const p = await open(t, welcomePath, false);
  await click(p, '新建画布');
  await click(p, '未命名画布');
  const field = p.getByRole('textbox', { name: '画布名称' });
  await field.fill('木窗');
  await field.press('Enter');
  await p.locator('.wc-hit').click();
  await click(p, '上传文件');
  await click(p, '木窗橘猫.jpg');
  await click(p, '模拟断线');
  await click(p, '看这一步的实录');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && !v.paused && v.currentTime > 41.14;
  });
  await click(p, '试做这一章');
  await button(p, '模拟恢复连接').waitFor();
  await p.goto(welcomeDrill + '&step=1');
  await button(p, '新建画布').waitFor();
  assert.equal((await memory(p)).stage, 'ready');
  await click(p, '回到原练习');
  assert.equal(await p.locator('.wc-title').innerText(), '木窗');
});
