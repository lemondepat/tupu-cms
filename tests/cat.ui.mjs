import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, click, button, at, film, path, video, fits } from './lesson-film-tools.mjs';
import { catDrill, catFilmUrl, catId, catRoute, guide, photos } from '../reader/cat-model.ts';
import { catLinks, catGuides } from '../reader/cat-topics.ts';
const main = await film('/learn/recordings/' + catId, catRoute + '?watch=1&step=', 18);
const extra = await film('/learn/kits/cat-studio', catFilmUrl + '&chapter=', 9);
const panel = (p) => p.locator('[aria-label=猫咖橱窗工作台]');
for (const [mobile, recording, step, q] of [
  [false, main, 16, '再放大看看窗闩'],
  [true, extra, 7, '提交时只带了木窗图'],
]) {
  test((mobile ? '手机实录' : '桌面主课') + '逐句搜索与章节切换，猫咖两片的时钟独立', async (t) => {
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
      assert.equal(
        await p.locator('.coach .step-text h3').innerText(),
        guide[mobile ? 13 : chapter.step - 1][0],
      );
    }
    await click(p, mobile ? '关掉实录' : '试做这一章');
    assert.equal(path(p), catDrill + '&step=' + (mobile ? 14 : 18));
    await fits(p);
  });
}
test('在案例里切换细节、点视频第 15 章、改词、看这章再回来，保留编辑内容', async (t) => {
  const p = await open(t, '/cases/sample-' + catId, false);
  const compare = p.locator('[aria-label=猫咖两张橱窗图]');
  for (const label of ['窗闩', '前爪', '毯边']) {
    await click(compare, label);
    await compare.getByRole('slider').press('ArrowRight');
    assert.equal(await compare.getByRole('slider').inputValue(), '51');
  }
  await click(p, '看 18 章教学');
  await p.locator('.film-index button').nth(14).click();
  await at(p, main, 15);
  await p.locator('.case-links a[href$="&step=15"]').click();
  const area = panel(p),
    input = area.getByRole('textbox', { name: '只改光线的指令' });
  await input.fill('冬夜和雪');
  await click(area, '回放落日样片');
  assert.equal(await area.getByAltText('已回放的木窗落日').getAttribute('src'), photos[2].src);
  await click(area, '看这一章');
  await video(p).waitFor();
  await click(p, '返回刚才的练习');
  await input.waitFor();
  assert.equal(await input.inputValue(), '冬夜和雪');
  await click(area, '普通画布实录');
  await at(p, extra, 1);
  await click(p, '听讲解');
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].some((x) => !x.paused));
  await video(p).evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].every((x) => x.paused));
  await click(area, '关掉实录');
  assert.equal(path(p), catDrill + '&step=15');
  assert.equal(await input.inputValue(), '冬夜和雪');
  await fits(p);
});
test('空白节点起步，翻看与主图分开，两次演练区分提交和历史记录', async (t) => {
  const p = await open(t, catDrill + '&step=5', true),
    w = panel(p);
  const tap = (name) => button(w, name).tap();
  assert.ok(await w.getByLabel('第一稿文案').isDisabled());
  await tap('新建图片节点');
  await w.getByLabel('第一稿文案').fill('窗前一只猫');
  await tap('补写第二稿');
  await w.getByLabel('第二稿文案').fill('猫咪睡在木窗');
  await tap('核对这次输入');
  await w.getByText('文生图 · 只发这句').waitFor();
  await tap('对照两份试稿');
  await tap('差异叠加');
  await w.getByRole('slider').press('End');
  assert.equal(await w.getByRole('slider').inputValue(), '100');
  await tap('退出叠加');
  await tap('将白窗试稿设为主图');
  await tap('木窗午后');
  await w.getByText('当前主图 · 白窗试稿').waitFor();
  await w.locator('.cat-extra summary').tap();
  const extra = w.locator('.cat-extra'),
    log = extra.locator('.cat-log b');
  await tap('演练提交日落');
  await tap('等待中换成雨后');
  await tap('等结果回来');
  assert.match(await log.nth(1).innerText(), /只换成日落/);
  assert.match(await log.last().innerText(), /雨后/);
  await click(extra, '重来');
  await tap('演练提交日落');
  await tap('等结果回来');
  await tap('出图后换成雨后');
  assert.equal(await log.nth(1).innerText(), await log.last().innerText());
  await tap('带白窗试稿去接图');
  await tap('接出图片');
  assert.ok(await button(w, '回放落日样片').isDisabled());
  await fits(p);
});
test('单图断开后旧编号不能代替图片，副本引用独立，双图接回要换编号', async (t) => {
  const p = await open(t, catDrill + '&step=15', true),
    w = panel(p);
  const tap = (name) => button(w, name).tap(),
    run = button(w, '回放落日样片');
  await tap('插入 @image1');
  await tap('断开此输入');
  assert.ok(await run.isDisabled());
  await w.getByText(/只剩文字/).waitFor();
  await tap('+参考');
  await tap('连原节点 · 木窗午后');
  await run.tap();
  await tap('主图换成白窗');
  await w.getByAltText('下次输入 · 白窗试稿').waitFor();
  assert.equal(await w.getByAltText('已回放的木窗落日').getAttribute('src'), photos[2].src);
  assert.ok(await run.isDisabled());
  await tap('主图换成木窗');
  await tap('复制木窗并改接副本');
  await tap('主图换成白窗');
  assert.ok(await run.isEnabled());
  await w.getByAltText('下次输入 · 木窗午后').waitFor();
  const ex = w.locator('.cat-extra');
  await ex.locator('summary').tap();
  await tap('断开木窗图');
  await tap('重新接回木窗图');
  await ex.getByText('图片 2 · 木窗午后').waitFor();
  await tap('按新顺序重插编号');
  await ex.getByText(/@image2 保留猫姿/).waitFor();
  await w.getByAltText('下次输入 · 木窗午后').waitFor();
  await fits(p);
});
test('所有猫咖指南和答疑都可回到指定课堂，片段有独立章号', async (t) => {
  const first = '/help?topic=cat-first',
    p = await open(t, first, false);
  for (const [id, step, ch, label] of catLinks) {
    if (id !== 'cat-first')
      await p.goto('/' + (catGuides.some((x) => x.id === id) ? 'help' : 'faq') + '?topic=' + id);
    const a = p.locator('a.library-action').filter({ hasText: label }).first();
    assert.equal(await a.getAttribute('href'), catDrill + '&step=' + step);
    if (ch)
      assert.ok(
        (
          await p
            .locator('a[href="' + catFilmUrl + '&chapter=' + ch + '"]')
            .first()
            .innerText()
        ).includes(extra.chapters[ch - 1].title),
      );
  }
});
for (const mobile of [false, true]) {
  test(
    (mobile ? '手机' : '电脑') + '学院第一课从精选可见，创作入门直达，学习记录能续看上次章节和练习',
    async (t) => {
      const p = await open(t, '/academy', mobile);
      const hero = p.getByRole('region', { name: '精选课程' });
      const tap = async (w) => (mobile ? w.tap() : w.click());
      const shot = async (n) => {
        await p.waitForTimeout(430);
        await fits(p);
        if (process.env.CAT_SHOTS)
          await p.screenshot({ path: '.local/cat/' + n + (mobile ? '-m' : '') + '.png' });
      };
      const count = async () => {
        const headings = p.locator('.catalog-title h2 span');
        const items = p.locator('.courses article.course,.rv-entrances a');
        assert.equal(Number(await headings.innerText()), await items.count());
      };
      await count();
      await tap(button(hero, '下一个精选'));
      assert.equal(await hero.locator('h1 a').getAttribute('href'), catRoute);
      await shot('recommended');
      await tap(button(p, '创作入门'));
      const first = p.locator('.courses .course').first();
      assert.equal(await first.locator('a').first().getAttribute('href'), catRoute);
      assert.equal(await first.getByText('直接练习', { exact: true }).getAttribute('href'), catDrill);
      await count();
      await p.locator('.catalog').evaluate((x) => x.scrollIntoView({ block: 'start' }));
      await shot('beginner');
      await tap(first.getByText('看教学', { exact: true }));
      await tap(p.locator('.film-index button').nth(15));
      await at(p, main, 16);
      await p.goto('/academy');
      await tap(button(p, '学习记录'));
      await count();
      await p.locator('.catalog').evaluate((x) => x.scrollIntoView({ block: 'start' }));
      await shot('resume');
      const links = first.locator('.quick-start a');
      assert.equal(await links.first().getAttribute('href'), main.url + 16);
      assert.equal(await links.last().getAttribute('href'), catDrill + '&step=16');
      await tap(links.first());
      await at(p, main, 16);
      await p.goto('/academy');
      await tap(button(p, '学习记录'));
      await tap(links.last());
      await panel(p).getByAltText('已回放的木窗落日').waitFor();
      await fits(p);
    },
  );
}
test('第一次动手直接进建图。从第 1 章跳去第 15 章练习时已有木窗，亲自断开后重看不会自动接回', async (t) => {
  const p = await open(t, catRoute, false);
  await click(p, '从第一张图开始');
  await button(panel(p), '新建图片节点').waitFor();
  assert.equal(path(p), catDrill + '&step=5');
  await p.goto(main.url + 1);
  await at(p, main, 1);
  await p.locator('.film-index button').nth(14).click();
  await at(p, main, 15);
  await click(p, '试做这一章');
  await panel(p).getByAltText('下次输入 · 木窗午后').waitFor();
  await click(panel(p), '断开此输入');
  await click(panel(p), '看这一章');
  await click(p, '返回刚才的练习');
  await panel(p).getByText('图片输入 0 张').waitFor();
  assert.ok(await button(panel(p), '回放落日样片').isDisabled());
});
