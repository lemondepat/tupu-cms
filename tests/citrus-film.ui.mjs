import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, button, click, video, path, fits, film, at } from './lesson-film-tools.mjs';
import { citrusId, citrusRoute, citrusFilmUrl, citrusDrill } from '../reader/citrus-model.ts';
import { guide } from '../reader/citrus-guide.ts';
const main = await film('/learn/recordings/' + citrusId, citrusRoute + '?watch=1&step=', 16);
const studio = await film('/learn/kits/citrus-type', citrusFilmUrl + '&chapter=', 9);

for (const [mobile, recording, step, query, other, otherStep] of [
  [false, main, 5, '木盖上方只空出', '能复用的版式', 11],
  [true, studio, 8, '现在只是预览', '白字落在浅底上', 3],
]) {
  const title = mobile ? '窄屏白底排字' : '桌面海报审稿';
  test(title + '实录全站搜字幕直达正确句，片内搜索可跳到另一章，错章时间回退到章首', async (t) => {
    const p = await open(t, '/academy', mobile);
    await click(p.locator('.topbar'), '搜索');
    const dialog = p.getByRole('dialog', { name: '搜索全站' });
    await dialog.getByRole('textbox', { name: '输入关键词' }).fill(query);
    await click(dialog, '只搜字幕');
    const result = dialog.getByRole('link').filter({ hasText: query });
    const target = recording.url + step + '&cue=' + recording.cue(query);
    assert.equal(await result.getAttribute('href'), target);
    await result.click();
    await at(p, recording, step, query);
    assert.equal(path(p), target);
    await p.getByRole('searchbox', { name: '搜索讲解字幕' }).fill(other);
    await p.locator('.cue-list button').filter({ hasText: other }).click();
    await at(p, recording, otherStep, other);
    await p.goto(recording.url + step + '&cue=' + recording.cue(other));
    await at(p, recording, step);
    assert.equal(await p.locator('.transcript[open]').count(), 0);
  });
}

test('从恢复旧稿指南直达第 8 章，分步讲解与影片不会同时出声', async (t) => {
  const p = await open(t, '/help?topic=citrus-version', true);
  const link = p.getByRole('link', { name: '看普通画布实录 · 从节点历史取回旧稿' });
  assert.equal(await link.getAttribute('href'), studio.url + 8);
  await link.click();
  await at(p, studio, 8);
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('.coach audio')?.currentTime > 0.05);
  await video(p).evaluate((v) => v.play());
  await p.waitForFunction(() => document.querySelector('.coach audio')?.paused);
  assert.equal(await video(p).evaluate((v) => v.paused), false);
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('.walkthrough video')?.paused);
  await click(p.locator('.ct-lab'), '回到排字');
  await p.getByRole('textbox', { name: '主标题' }).waitFor();
  assert.equal(path(p), citrusDrill + '&step=13');
  await fits(p);
});

for (const mobile of [false, true]) {
  test((mobile ? '窄屏' : '桌面') + '在白底实录和海报主课之间切换后，保留标题、文字位置和配色', async (t) => {
    const p = await open(t, main.url + 13, mobile);
    await at(p, main, 13);
    await click(p, '试做这一章');
    const lab = p.getByRole('region', { name: '晨光柑橘排版工作室' });
    const title = lab.getByRole('textbox', { name: '主标题' });
    await click(lab, '右栏');
    await click(lab, '松绿');
    await title.fill('晚风柑橘');
    await click(lab, '看白底实录');
    assert.equal(path(p), citrusFilmUrl);
    await at(p, studio, 1);
    await p.locator('.film-index button').nth(4).click();
    await at(p, studio, 5);
    if (!mobile) {
      // Reopening a link in this tab must keep the student's current text.
      await p.goto(studio.url + 8);
      await at(p, studio, 8);
    }
    await click(lab, '回到排字');
    assert.equal(path(p), citrusDrill + '&step=13');
    assert.equal(await title.inputValue(), '晚风柑橘');
    await click(lab, '看这一章');
    await p.waitForFunction((start) => {
      const v = document.querySelector('.walkthrough video');
      return v && !v.paused && v.currentTime > start + 0.05;
    }, main.chapters[12].seconds);
    assert.equal(await video(p).getAttribute('src'), main.prefix + '.mp4');
    assert.ok(await p.getByRole('checkbox', { name: '每章结束时暂停' }).isChecked());
    await click(p, '返回刚才的练习');
    assert.equal(await title.inputValue(), '晚风柑橘');
    assert.equal(await button(lab, '右栏').getAttribute('aria-pressed'), 'true');
    assert.equal(await button(lab, '松绿').getAttribute('aria-pressed'), 'true');
    assert.equal(await video(p).count(), 0);
    await fits(p);
  });
}

test('两片逐章定位，白底片的章号独立于水影主课的跟练步骤', async (t) => {
  const p = await open(t, main.url + 1, false);
  for (const chapter of main.chapters) {
    await p
      .locator('.film-index button')
      .nth(chapter.step - 1)
      .click();
    await at(p, main, chapter.step);
    const label = await p.locator('.coach .step-text h3').innerText();
    assert.equal(label, guide[chapter.step - 1][0]);
  }
  await p.goto(studio.url + 1);
  await at(p, studio, 1);
  const lesson = await p.locator('.coach .step-text h3').innerText();
  assert.equal(lesson, guide[12][0]);
  for (const chapter of studio.chapters) {
    await p
      .locator('.film-index button')
      .nth(chapter.step - 1)
      .click();
    await at(p, studio, chapter.step);
    assert.equal(await p.locator('.coach .step-text h3').innerText(), lesson);
  }
  await click(p.locator('.ct-lab'), '关闭实录');
  await p.getByRole('textbox', { name: '主标题', exact: true }).waitFor();
  assert.equal(path(p), citrusDrill + '&step=13');
  assert.equal(await p.locator('.ct-tabs button[aria-pressed=true]').innerText(), '排字');
  await fits(p);
});
