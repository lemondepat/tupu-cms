import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { open, click, button, at, film, path, video, fits } from './lesson-film-tools.mjs';
import { toolbarDrill, toolbarFilmUrl, toolbarId, toolbarRoute, tools } from '../reader/toolbar-model.ts';
import { toolbarLinks, toolbarGuides } from '../reader/toolbar-topics.ts';
const main = await film('/learn/recordings/' + toolbarId, toolbarRoute + '?watch=1&step=', 7);
const extra = await film('/learn/kits/toolbar-studio', toolbarFilmUrl + '&chapter=', 7);
const area = (p) => p.locator('.tb-lab');
const mark = (w, name) => w.getByRole('checkbox', { name, exact: true });
const top = (w) => w.locator('.tb-tools');
const steps = (w) => w.getByRole('group', { name: '工具栏步骤' });
const file = async (p, el) => {
  const [d] = await Promise.all([p.waitForEvent('download'), el.click()]);
  return readFile(await d.path());
};
async function shot(p, name) {
  await fits(p);
  if (process.env.TOOLBAR_SHOTS) {
    await p.waitForTimeout(180);
    await area(p).screenshot({ path: '.local/toolbar/' + name + '-' + p.viewportSize().width + '.png' });
  }
}
for (const [mobile, recording, step, q] of [
  [false, main, 6, '新节点下方写指令'],
  [true, extra, 4, '右边的猫爪太靠近边缘了'],
]) {
  test((mobile ? '手机' : '桌面') + '工具栏教学片从字幕搜索回到话音所在位置，逐章切换和练习', async (t) => {
    const p = await open(t, '/academy', mobile);
    await click(p.locator('.topbar'), '搜索');
    const dialog = p.getByRole('dialog', { name: '搜索全站' });
    await dialog.getByRole('textbox', { name: '输入关键词' }).fill(q);
    await click(dialog, '只搜字幕');
    const a = dialog.getByRole('link').filter({ hasText: q });
    assert.equal(await a.getAttribute('href'), recording.url + step + '&cue=' + recording.cue(q));
    await a.click();
    await at(p, recording, step, q);
    for (const chapter of recording.chapters) {
      if (chapter.step === step) continue;
      await p
        .locator('.film-index button')
        .nth(chapter.step - 1)
        .click();
      await at(p, recording, chapter.step);
    }
    await click(p, mobile ? '关掉实录' : '试做这一章');
    assert.equal(path(p), toolbarDrill + '&step=' + (mobile ? 3 : 7));
    await shot(p, 'search');
  });
}
test('七个工具全收后可找回，恢复、键盘、换图、换类型和跨实录不串改主站', async (t) => {
  const p = await open(t, toolbarDrill + '&step=3', false),
    w = area(p);
  await p.evaluate(() => localStorage.setItem('tupu.v1.imageToolbarTools', '["board"]'));
  await click(w, '更多操作');
  await click(w, '自定义工具栏');
  assert.ok(await button(w, '恢复默认').isDisabled());
  for (const name of tools) await mark(w, name).press('Space');
  assert.equal(await top(w).getByRole('button').count(), 1);
  assert.equal(await top(w).getByRole('link').count(), 1);
  await click(w, '返回更多菜单');
  assert.deepEqual(await w.locator('.tb-more button').allTextContents(), tools);
  await shot(p, 'hidden');
  await click(w.locator('.tb-more'), '调色');
  await w.getByText('练习调色').waitFor();
  await p.keyboard.press('Escape');
  await click(w, '落日图');
  assert.equal(await top(w).getByRole('button').count(), 1);
  await click(w, '3D 台灯');
  await button(top(w), '拆件').waitFor();
  await click(w, '更多操作');
  assert.equal(await button(w, '自定义工具栏').count(), 0);
  await click(w, '拉花短片');
  await button(top(w), '提取帧').waitFor();
  await click(w, '台灯图');
  await click(w, '更多操作');
  await click(w, '自定义工具栏');
  for (const name of ['图片编辑', '一键分层', '一键高清']) await mark(w, name).click();
  assert.deepEqual((await top(w).getByRole('button').allTextContents()).slice(0, -1), [
    '一键高清',
    '一键分层',
    '图片编辑',
  ]);
  await click(steps(w), '按岗位');
  await click(w, '海报交付');
  await w.getByText(/正合适/).waitFor();
  await shot(p, 'role');
  await click(w, '普通画布实录');
  await at(p, extra, 1);
  await click(p, '听讲解');
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].some((a) => !a.paused));
  await video(p).evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].every((a) => a.paused));
  await click(w, '关掉实录');
  await w.getByText(/正合适/).waitFor();
  await click(steps(w), '接图片');
  await click(w, '从右侧加号接出图片');
  await w.getByRole('textbox').fill('保留灯罩轮廓和比例，换成冷色调。');
  await click(w, '看这一章');
  await video(p).waitFor();
  await click(p, '返回刚才的练习');
  assert.match(await w.getByRole('textbox').inputValue(), /灯罩/);
  await click(w, '回到原图');
  await click(w, '更多操作');
  await click(w, '自定义工具栏');
  await click(w, '恢复默认');
  assert.equal(await w.getByRole('checkbox', { checked: true }).count(), 7);
  assert.equal(await p.evaluate(() => localStorage.getItem('tupu.v1.imageToolbarTools')), '["board"]');
  await shot(p, 'reset');
});
for (const mobile of [false, true]) {
  test(
    (mobile ? '触屏' : '桌面') + '从短片实取尾帧，找回隐藏裁剪，横图与方图检查尺寸和实际像素',
    async (t) => {
      const p = await open(t, toolbarDrill + '&step=7', mobile),
        w = area(p);
      const use = async (scope, label) => (mobile ? button(scope, label).tap() : click(scope, label));
      await use(w, '提取帧');
      await shot(p, 'extract');
      await use(w, '提取到画布');
      await w.getByText(/实取.+1280/).waitFor();
      await shot(p, 'still');
      const src = await file(p, top(w).getByRole('link', { name: '下载', exact: true }));
      assert.equal((await sharp(src).metadata()).width, 1280);
      assert.equal(await button(top(w), '裁剪').count(), 0);
      await use(w, '更多操作');
      await use(w.locator('.tb-more'), '裁剪');
      await shot(p, 'crop');
      const slider = w.getByRole('slider');
      const box = w.locator('.tb-rect');
      await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(160);
      const r = await box.boundingBox(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      if (mobile) {
        await p.touchscreen.tap(r.x + r.width * 0.95, y);
        assert.equal(await slider.inputValue(), '560');
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + (r.width * 130) / 1280, y, { steps: 12 });
        await p.mouse.up();
        assert.ok(Math.abs(+(await slider.inputValue()) - 410) < 5);
      }
      await slider.press('Home');
      assert.match(await w.innerText(), /杯柄贴近/);
      await use(w, '对准杯口');
      assert.equal(await slider.inputValue(), '410');
      await use(w, '普通画布实录');
      await at(p, extra, 1);
      await use(w, '关掉实录');
      assert.equal(await slider.inputValue(), '410');
      const png = await file(p, button(w, '下载方图 PNG'));
      const result = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const expected = await sharp(src)
        .extract({ left: 410, top: 0, width: 720, height: 720 })
        .ensureAlpha()
        .raw()
        .toBuffer();
      assert.ok(result.data.equals(expected));
      assert.deepEqual([result.info.width, result.info.height], [720, 720]);
      assert.ok((await file(p, w.getByRole('link', { name: '下载横图' }))).equals(src));
      await shot(p, 'delivery');
      await use(w, '回自定义工具栏，恢复默认');
      await use(w, '恢复默认');
      assert.equal(await w.getByRole('checkbox', { checked: true }).count(), 7);
      await shot(p, 'finish');
    },
  );
}
test('视频无法解码时，使用预存尾帧仍能下载实测方图', async (t) => {
  const p = await open(t, toolbarDrill + '&step=3', true),
    w = area(p);
  await p.route('**/latte-after.mp4*', (r) =>
    r.fulfill({ status: 200, contentType: 'video/mp4', body: 'invalid' }),
  );
  await click(steps(w), '做封面');
  await click(w, '提取帧');
  await click(w, '提取到画布');
  await w.getByRole('alert').waitFor();
  await click(w, '使用预存尾帧');
  await click(top(w), '裁剪');
  await click(w, '对准杯口');
  const result = await file(p, button(w, '下载方图 PNG'));
  const expected = await readFile('public/learn/kits/toolbar-cover.png');
  const pixels = (buffer) => sharp(buffer).ensureAlpha().raw().toBuffer();
  assert.ok((await pixels(result)).equals(await pixels(expected)));
});
test('十篇工具栏帮助与答疑的操作链接、主课、普通画布各自对应目标章节', async (t) => {
  const p = await open(t, '/help?topic=toolbar-custom', false);
  for (const [id, step, ch, label] of toolbarLinks) {
    if (id !== 'toolbar-custom')
      await p.goto('/' + (toolbarGuides.some((x) => x.id === id) ? 'help' : 'faq') + '?topic=' + id);
    const a = p.locator('a.library-action').filter({ hasText: label }).first();
    assert.equal(await a.getAttribute('href'), toolbarDrill + '&step=' + step);
    assert.ok(
      (
        await p
          .locator('a[href="' + main.url + step + '"]')
          .first()
          .innerText()
      ).includes(main.chapters[step - 1].title),
    );
    if (ch)
      assert.ok(
        (
          await p
            .locator('a[href="' + extra.url + ch + '"]')
            .first()
            .innerText()
        ).includes(extra.chapters[ch - 1].title),
      );
  }
});

test('示例图直接进入交稿也保留小屏练习起点，可以回答随堂问题', async (t) => {
  const p = await open(t, toolbarRoute, false),
    w = area(p);
  await click(p, '直接做封面');
  assert.equal(path(p), toolbarDrill + '&step=7');
  await click(w, '提取帧');
  await click(w, '使用预存尾帧');
  assert.equal(await button(top(w), '裁剪').count(), 0);
  await click(w, '更多操作');
  await button(w.locator('.tb-more'), '裁剪').waitFor();
  const quiz = p.getByRole('region', { name: '随堂练习' });
  await quiz.getByRole('button').nth(1).click();
  assert.match(await quiz.innerText(), /再试一次/);
  await quiz.getByRole('button').first().click();
  assert.match(await quiz.innerText(), /答对了/);
});

test('模拟新版 CMS 答疑保留课堂链接，课内仍可找到新答复，不混入旧正文', async (t) => {
  const { md } = await import('../src/preview.ts');
  const page = await open(t, toolbarRoute, false);
  const item = {
    section: 'faq',
    slug: 'toolbar-prompt',
    title: '客户上传灯具后找不到指令栏',
    tags: [],
    relatedSlugs: [],
    summary: '新答复，只写这次核实过的内容。',
    category: '图片创作',
    practicePath: '',
    cover: '',
    video: '',
    chapters: [],
    scenario: '',
    difficulty: '',
    prompt: '',
    bodyText: '连接新图片',
    publishedAt: '2026-12-20T00:00:00Z',
  };
  const step = toolbarDrill + '&step=6';
  let body = '[连接新图片](' + step + ')';
  await page.route('http://127.0.0.1:1337/reader-api/articles', (r) =>
    r.fulfill({ json: { data: [{ ...item, bodyHtml: md.render(body) }] } }),
  );
  await page.reload();
  const card = page.locator('.lesson-support details').filter({ hasText: item.title });
  await page.locator('.lesson-support').waitFor();
  assert.equal(await card.count(), 1);
  await card.locator('summary').click();
  assert.equal(await card.locator('p').innerText(), item.summary);
  assert.equal(await card.locator('a').getAttribute('href'), '/faq/toolbar-prompt');
  const openTopic = async () => {
    await page.goto('http://127.0.0.1:1337/faq?topic=toolbar-prompt');
    const answer = page.locator('.library-results details[open]');
    await answer.getByText(item.summary).waitFor();
    assert.equal(await answer.locator('ol,.support-note').count(), 0);
    return answer.locator('a.library-action[href="' + step + '"]').count();
  };
  assert.equal(await openTopic(), 1);
  // Retiring or replacing the exercise in the article must not restore the old action.
  for (const revised of [
    '请看另一期',
    '[改练其他步骤](' + toolbarDrill + '&step=5)',
    '`[文字示例](' + step + ')`',
  ]) {
    body = revised;
    assert.equal(await openTopic(), 0);
  }
});

test('勘误的教程沿用已发布文章实际写入的步骤、画板与实录，去重并忽略其他课', async (t) => {
  const { md } = await import('../src/preview.ts');
  const p = await open(t, '/faq', true);
  const selected = '/academy/course-basics-video-frames?drill=1&step=6';
  const extra = '/academy/course-design-poster-layout?drill=1&typefilm=1&chapter=8';
  const board = '/learn/sketch-board/?sheet=trace';
  const topics = [
    ['frame-inputs', selected],
    ['board-disabled', board],
    ['citrus-batch', extra],
    ['toolbar-export', toolbarDrill + '&step=7', toolbarFilmUrl + '&chapter=5'],
  ];
  const data = topics.map(([slug, ...links]) => ({
    section: 'faq',
    title: '新版 ' + slug,
    slug,
    summary: '按编辑指定的入口操作',
    tags: [],
    relatedSlugs: [],
    practicePath: '',
    publishedAt: '2026-12-20T00:00:00Z',
    bodyText: '操作说明',
    bodyHtml: md.render(
      [...links, links[0], '/academy/course-basics-image-i2i?drill=1&step=2']
        .map((href) => '[试做](' + href + ')')
        .join(' '),
    ),
  }));
  await p.route('http://127.0.0.1:1337/reader-api/articles', (r) => r.fulfill({ json: { data } }));
  for (const [slug, ...expected] of topics) {
    await p.goto('http://127.0.0.1:1337/faq?topic=' + slug);
    const answer = p.locator('.library-results details[open]');
    await answer.getByText('按编辑指定的入口操作').waitFor();
    const actions = await answer
      .locator('a.library-action:not([href^="/faq/"])')
      .evaluateAll((list) => list.map((a) => a.getAttribute('href')));
    assert.deepEqual(actions, expected, slug);
    await fits(p);
  }
});
