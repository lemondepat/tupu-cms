import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, button, click, video, path, fits, film, at } from './lesson-film-tools.mjs';
import { facadeId, facadeRoute, facadeFilmUrl, facadeDrill, guide } from '../reader/facade-model.ts';
import { sessionKey as memoryKey } from '../reader/facade-model.ts';
const main = await film('/learn/recordings/' + facadeId, facadeRoute + '?watch=1&step=', 14);
const studio = await film('/learn/kits/facade-studio', facadeFilmUrl + '&chapter=', 9);

for (const [mobile, recording, step, query, other, otherStep] of [
  [false, main, 5, '按住右上角的对比按钮', '改成雪夜', 9],
  [true, studio, 4, '先固定中间调', '没有叠加图层', 6],
]) {
  const title = mobile ? '窄屏实操调色' : '桌面建筑调色';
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

test('两片逐章定位，调色片的九个章节独立于主课的十四个步骤', async (t) => {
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
  assert.equal(lesson, guide[4][0]);
  for (const chapter of studio.chapters) {
    await p
      .locator('.film-index button')
      .nth(chapter.step - 1)
      .click();
    await at(p, studio, chapter.step);
    assert.equal(await p.locator('.coach .step-text h3').innerText(), lesson);
  }
  await click(p.locator('[aria-label=建筑调色台]'), '关掉实录');
  await p.getByRole('button', { name: '第一稿' }).waitFor();
  assert.equal(path(p), facadeDrill + '&step=5');
  assert.equal(await p.locator('[aria-label=建筑交付步骤] button[aria-pressed=true]').innerText(), '调色');
  await fits(p);
});
test('美术馆指南链接实录分章，播放时暂停讲解，返回练习后保留范围和深链', async (t) => {
  const p = await open(t, '/help?topic=facade-grade', true);
  const a = p.locator('a[href*="gradefilm=1&chapter=4"]').first();
  await a.click();
  await at(p, studio, 4);
  await click(p, '听讲解');
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].some((x) => !x.paused));
  await video(p).evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await p.waitForFunction(() => [...document.querySelectorAll('audio')].every((x) => x.paused));
  await click(p, '关掉实录');
  await click(p, '第一稿');
  await click(p, '第二稿');
  const read = () => p.evaluate((k) => JSON.parse(sessionStorage.getItem(k)), memoryKey);
  const work = await read();
  await click(p, '看这一章');
  await video(p).waitFor();
  assert.equal(await video(p).getAttribute('src'), main.prefix + '.mp4');
  await click(p, '返回刚才的练习');
  await button(p, '第二稿').waitFor();
  assert.deepEqual(await read(), work);
  await click(p, '看调色实录');
  await at(p, studio, 1);
  await click(p, '下一步');
  await button(p, '接出图片').waitFor();
  assert.equal(path(p), facadeDrill + '&step=6');
  await p.reload();
  await button(p, '接出图片').waitFor();
  assert.deepEqual(await read(), work);
  await fits(p);
});
