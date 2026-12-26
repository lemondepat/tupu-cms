import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { open, click, button, video, film, at, path, fits } from './lesson-film-tools.mjs';
import {
  recoveryPath,
  recoveryDrill,
  recoveryWatch,
  recoveryKey,
  project,
  duplicate,
  scenes,
  currentLine,
  oldLine,
} from '../reader/recovery.ts';

const guide = await film('/learn/kits/recovery-studio', recoveryWatch + '&step=', 6);
const memo = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem('tupu.learn.' + k)), recoveryKey);
const press = (p, name) => (p.viewportSize().width === 320 ? button(p, name).tap() : click(p, name));
const surface = (p) => p.locator('.rc-board:visible');
const note = (p) => surface(p).locator('.wc-message').innerText();
async function shot(p, name) {
  await fits(p);
  if (process.env.RECOVERY_SHOTS) {
    await p.waitForTimeout(150);
    await p.screenshot({
      path: '.local/recovery/' + name + '-' + p.viewportSize().width + '.png',
      fullPage: true,
    });
  }
}
async function png(p, name) {
  const [f] = await Promise.all([p.waitForEvent('download'), press(p, '下载对照图')]);
  const data = await readFile(await f.path());
  const meta = await sharp(data).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [1680, 1260, 'png']);
  if (process.env.RECOVERY_SHOTS)
    await f.saveAs('.local/recovery/print-' + name + '-' + p.viewportSize().width + '.png');
  return data;
}
for (const mobile of [false, true]) {
  const device = mobile ? '触屏' : '电脑';
  test(device + '找回旧稿 · 核对三条记录，取消覆盖，另存旧稿，重开原稿，交付两版选稿单', async (t) => {
    const p = await open(t, '/academy', mobile);
    await press(p, '创作入门');
    await p.locator('.rc-intro').click();
    assert.equal(path(p), recoveryPath);
    await press(p, '历史素材');
    assert.match(await note(p), /旧布局/);
    await press(p, '版本历史');
    await press(p, '2 天前');
    assert.match(await surface(p).locator('.rc-detail').innerText(), /2 个节点 · 0 条连线/);
    await press(p, '恢复到新画布');
    assert.match(await note(p), /目标/);
    await press(p, '12/11 10:00');
    assert.match(await note(p), /一个节点/);
    await press(p, '12/12 15:30');
    await shot(p, 'counts');
    assert.match(await surface(p).locator('.rc-detail').innerText(), /3 个节点 · 1 条连线/);
    await press(p, '恢复此版本');
    await shot(p, 'warn');
    assert.ok((await surface(p).locator('.rc-alert').innerText()).includes('会被这一版覆盖'));
    await press(p, '取消');
    assert.equal(await memo(p), 'ready');
    await p.reload();
    await press(p, '恢复到新画布');
    await shot(p, 'copy');
    assert.equal(await memo(p), 'copy');
    const board = surface(p);
    assert.equal(await board.locator('.wc-bar b').innerText(), duplicate);
    assert.deepEqual(
      await board.locator('.rc-graph img').evaluateAll((list) => list.map((img) => img.getAttribute('src'))),
      [scenes.noon, scenes.spare],
    );
    assert.ok((await board.innerText()).includes(oldLine));
    await press(p, '返回我的空间');
    await shot(p, 'space');
    await p.locator('.rc-hub button').first().click();
    assert.equal(await memo(p), 'copy');
    await press(p, '返回我的空间');
    await p.locator('.rc-hub button').last().click();
    assert.equal(await memo(p), 'done');
    assert.equal(await surface(p).locator('.wc-bar b').innerText(), project);
    assert.equal(await surface(p).locator('.rc-graph img').getAttribute('src'), scenes.sunset);
    assert.ok((await surface(p).innerText()).includes(currentLine));
    await press(p, '把两版排在一起');
    assert.equal(path(p), recoveryDrill + '&case=compare');
    const a = await png(p, 'pair');
    await press(p, '推荐午后');
    const field = p.getByRole('textbox', { name: '推荐理由' });
    await field.fill('   ');
    assert.equal(await button(p, '下载对照图').isDisabled(), true);
    const idea = '午后的绿意让周末多了些安静。';
    await field.fill(idea);
    await press(p, '推荐落日');
    assert.notEqual(await field.inputValue(), idea);
    await press(p, '推荐午后');
    assert.equal(await field.inputValue(), idea);
    const b = await png(p, 'noon');
    assert.ok(!a.equals(b));
    const pick = async (buf) => [
      ...(await sharp(buf)
        .removeAlpha()
        .extract({ left: 1490, top: 933, width: 1, height: 1 })
        .raw()
        .toBuffer()),
    ];
    assert.deepEqual(await pick(a), [251, 245, 233]);
    assert.deepEqual(await pick(b), [208, 88, 43]);
    await shot(p, 'proof');
    await press(p, '保留两版');
    await press(p, '做对照图');
    assert.equal(await field.inputValue(), idea);
    assert.equal(await p.evaluate((s) => JSON.stringify(localStorage).includes(s), idea), false);
    await p.goto('/academy');
    await press(p, '学习记录');
    assert.match(await p.locator('.rc-intro').innerText(), /已对照两版/);
    await p.locator('.rc-intro').click();
    await press(p, '重新练习');
    await press(p, '暂不清空');
    assert.equal(await memo(p), 'done');
    await press(p, '重新练习');
    await press(p, '清空本课进度');
    assert.equal(await memo(p), 'current');
  });
  test(device + '只找一个节点 · 预览、下载单张旧图、放回整个节点，重新接入白窗参考', async (t) => {
    const p = await open(t, '/faq?topic=recover-node', mobile);
    await p.locator('.library-answer a[href="' + recoveryDrill + '&case=node"]').click();
    await press(p, '版本历史');
    assert.match(await note(p), /被删/);
    await press(p, '历史素材');
    await press(p, '回收站');
    await shot(p, 'node-bin');
    await press(p, '查看木窗猫咖的两个版本');
    await press(p, '预览落日主图');
    await press(p, '关闭预览');
    await press(p, '预览午后旧图');
    await shot(p, 'view');
    const [file] = await Promise.all([
      p.waitForEvent('download'),
      p.getByRole('link', { name: '下载', exact: true }).click(),
    ]);
    assert.ok((await readFile(await file.path())).equals(await readFile('public' + scenes.noon)));
    await press(p, '关闭预览');
    await press(p, '放回画布');
    await shot(p, 'placed');
    const frame = surface(p).locator('.rc-graph');
    assert.equal(await frame.locator('img').last().getAttribute('src'), scenes.sunset);
    await press(p, '选中放回的图片');
    await press(p, '+参考');
    await press(p, '在画布上选择');
    await press(p, '白窗参考');
    assert.match(await surface(p).locator('.rc-references').innerText(), /@白窗参考/);
    await shot(p, 'linked');
    assert.equal(await memo(p), null);
    assert.equal(await surface(p).locator('.rc-linked').count(), 1);
    await press(p, '重练本题');
    await button(p, '历史素材').waitFor();
  });
  test(device + '整张画布 · 旧筛选不影响垃圾箱，确认缩略图，返回刷新重开', async (t) => {
    const p = await open(t, '/help?topic=restore-canvas', mobile);
    await p.locator('.library-answer a[href="' + recoveryDrill + '&case=canvas"]').click();
    const q = p.getByRole('textbox', { name: '按画布标题搜索' });
    await q.fill('拉花');
    await press(p, '全部画布');
    await press(p, '垃圾箱');
    assert.equal(await surface(p).locator('.rc-cards article').count(), 2);
    await press(p, '恢复门店拉花');
    assert.match(await note(p), /拉花图/);
    await shot(p, 'canvas-bin');
    await press(p, '恢复' + project);
    assert.equal(await surface(p).locator('.rc-cards article').count(), 1);
    await press(p, '垃圾箱');
    await press(p, '返回画布');
    await press(p, '模拟刷新');
    assert.match(await note(p), /筛选/);
    assert.equal(await button(p, project).count(), 0);
    await press(p, '清空搜索');
    await shot(p, 'find');
    await press(p, project);
    assert.ok((await surface(p).innerText()).includes(currentLine));
    await press(p, '试试只找回一个节点');
    assert.equal(path(p), recoveryDrill + '&case=node');
    await button(p, '历史素材').waitFor();
  });
  test(device + '快速切换后重新核对、遇到协作提示，不动主练习进度', async (t) => {
    const p = await open(t, recoveryPath, mobile);
    await press(p, '版本历史');
    await press(p, '2 天前');
    await p.goto('/faq?topic=revision-numbers');
    await p.locator('.library-answer a[href="' + recoveryDrill + '&case=late"]').click();
    assert.equal(await button(p, '恢复此版本').count(), 0);
    assert.match(await note(p), /重新展开/);
    await shot(p, 'late');
    await press(p, '收起记录，重新核对');
    await press(p, '12/12 15:30');
    assert.match(await surface(p).locator('.rc-detail').innerText(), /3 个节点/);
    await press(p, '恢复此版本');
    await press(p, '恢复此版本');
    assert.match(await surface(p).getByRole('alert').innerText(), /协作者/);
    await shot(p, 'busy');
    await press(p, '恢复到新画布');
    await press(p, '回到原练习');
    assert.equal(await memo(p), 'recent');
    assert.equal(await button(p, '2 天前').getAttribute('aria-expanded'), 'true');
    await p.goto('/faq?topic=restore-busy');
    await p.locator('.library-answer a[href="' + recoveryDrill + '&case=busy"]').click();
    await surface(p).getByRole('alert').waitFor();
    assert.equal(await memo(p), 'recent');
  });
}
test('搜索字幕，试做确认框，返回原进度。关闭浏览器存储仍可完成副本', async (t) => {
  const p = await open(t, recoveryPath, false);
  await p.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('disabled');
      },
    }),
  );
  await p.reload();
  await press(p, '版本历史');
  await press(p, '2 天前');
  await p.getByText(/浏览器未能保存/).waitFor();
  await press(p, '看实录');
  await at(p, guide, 2);
  await press(p, '回到刚才的练习');
  assert.equal(await button(p, '2 天前').getAttribute('aria-expanded'), 'true');
  await click(p.locator('.topbar'), '搜索');
  const d = p.getByRole('dialog', { name: '搜索全站' });
  const s = '会先提示要覆盖当前画布';
  await d.getByRole('textbox', { name: '输入关键词' }).fill(s);
  await click(d, '只搜字幕');
  const found = d.getByRole('link').filter({ hasText: s });
  assert.equal(await found.getAttribute('href'), guide.url + '4&cue=' + guide.cue(s));
  await found.click();
  await at(p, guide, 4, s);
  await shot(p, 'cue');
  await press(p, '试做这一章');
  assert.equal(path(p), recoveryDrill + '&step=4');
  await p.keyboard.press('Escape');
  assert.equal(await surface(p).locator('.rc-alert').count(), 0);
  await press(p, '恢复到新画布');
  await press(p, '返回我的空间');
  await p.locator('.rc-hub button').last().click();
  await press(p, '回到原练习');
  await button(p, '版本历史').waitFor();
});

test('找回旧稿模拟发布后的栏目接替内置示例，手改章节名、替换视频与移除正文链接保持一致', async (t) => {
  const { md } = await import('../src/preview.ts');
  const p = await open(t, recoveryPath, false);
  const item = {
    section: 'academy',
    title: '如何恢复一套橱窗照片',
    summary: '试试找回昨天的作品',
    slug: 'canvas-recovery',
    tags: [],
    relatedSlugs: [],
    category: '旧稿找回',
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
      title: i === 4 ? '另存到新画布' : title,
      seconds,
    })),
  };
  const action = recoveryDrill + '&case=busy';
  const watch = recoveryWatch + '&step=5';
  const faq = {
    ...item,
    title: '有协作者时还能看旧稿吗',
    slug: 'restore-busy',
    section: 'faq',
    chapters: [],
    summary: '新说明',
    bodyHtml: md.render('[试试看](' + action + ') [从视频开始](' + watch + ')'),
  };
  await p.route('http://127.0.0.1:1337/reader-api/articles', (r) =>
    r.fulfill({ json: { data: [item, faq] } }),
  );
  await p.goto('/academy');
  await p.locator('.rc-intro').getByText(item.title, { exact: true }).waitFor();
  assert.equal(await p.locator('.catalog a[href="' + recoveryPath + '"]').count(), 1);
  assert.match(await p.locator('.rc-intro').innerText(), /恢复一套橱窗/);
  const links = async () => {
    await p.goto('/faq?topic=restore-busy');
    const ans = p.locator('.library-results details[open]').filter({ hasText: faq.title });
    await ans.getByText('新说明').waitFor();
    assert.equal(await ans.locator('.support-note,ol').count(), 0);
    return ans
      .locator('.library-action[href^="' + recoveryPath + '"]')
      .evaluateAll((els) => els.map((a) => a.getAttribute('href')));
  };
  assert.deepEqual(await links(), [action, watch]);
  await p.goto(watch);
  await p
    .locator('.film-index button')
    .nth(4)
    .getByText(/另存到新画布/)
    .waitFor();
  assert.match(await p.locator('.rv-movie + .rv-coach').innerText(), /另存到新画布/);
  await click(p, '试做这一章');
  await click(p, '恢复到新画布');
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

test('找回旧稿 · 重练整张画布时重置搜索和刷新状态，损坏的进度不阻挡交付，图片未加载时能重试', async (t) => {
  const p = await open(t, recoveryDrill + '&case=canvas', false);
  const q = p.getByRole('textbox', { name: '按画布标题搜索' });
  await q.fill('咖');
  await press(p, '全部画布');
  await press(p, '垃圾箱');
  await press(p, '恢复' + project);
  await press(p, '垃圾箱');
  await press(p, '返回画布');
  await press(p, '模拟刷新');
  assert.equal(await button(p, '模拟刷新').count(), 0);
  await press(p, '重练本题');
  assert.equal(await q.inputValue(), '');
  await press(p, '全部画布');
  await press(p, '垃圾箱');
  await press(p, '恢复' + project);
  await press(p, '垃圾箱');
  await press(p, '返回画布');
  await button(p, '模拟刷新').waitFor();
  await p.evaluate((k) => localStorage.setItem('tupu.learn.' + k, JSON.stringify('broken')), recoveryKey);
  await p.goto(recoveryPath);
  await button(p, '版本历史').waitFor();
  const addr = 'http://127.0.0.1:1337' + scenes.noon;
  await p.route(addr, (r) => r.fulfill({ status: 503, body: '' }));
  await press(p, '做对照图');
  await button(p, '重新载入样片').waitFor();
  assert.ok(await button(p, '下载对照图').isDisabled());
  await p.unroute(addr);
  await press(p, '重新载入样片');
  await png(p, 'retry');
});
test('找回旧稿 · 看完实录和对照图，两个找回练习能各自接着做', async (t) => {
  const p = await open(t, recoveryDrill + '&case=node', true);
  await press(p, '历史素材');
  await press(p, '回收站');
  await press(p, '查看木窗猫咖的两个版本');
  await press(p, '试试找回整张画布');
  const q = p.getByRole('textbox', { name: '按画布标题搜索' });
  await q.fill('拉花');
  await press(p, '全部画布');
  await press(p, '垃圾箱');
  await press(p, '恢复' + project);
  assert.equal(
    await p.getByRole('link', { name: '恢复了还找不到？' }).getAttribute('href'),
    '/faq?topic=canvas-after-restore',
  );
  await press(p, '看实录');
  await video(p).waitFor();
  await press(p, '做对照图');
  await press(p, '推荐午后');
  await press(p, '找回节点');
  await press(p, '预览午后旧图');
  await press(p, '关闭预览');
  await press(p, '放回画布');
  assert.equal(
    await p.getByRole('link', { name: '查看补接步骤' }).getAttribute('href'),
    '/help?topic=reconnect-reference',
  );
  await press(p, '试试找回整张画布');
  assert.equal(await q.inputValue(), '拉花');
  assert.equal(await surface(p).locator('.rc-cards article').count(), 1);
  await press(p, '重练本题');
  await press(p, '找回节点');
  await button(p, '选中放回的图片').waitFor();
  await press(p, '做对照图');
  assert.equal(await button(p, '推荐午后').getAttribute('aria-pressed'), 'true');
  assert.equal(await memo(p), null);
  await fits(p);
});
