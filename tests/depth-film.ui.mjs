import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { depthId, depthRoute, depthFilmUrl, depthWorkspace } from '../reader/depth-model.ts';
import { searchCues } from '../scripts/search-captions.mjs';

const host = 'http://127.0.0.1:1337';
let browser;
before(async () => {
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
});
after(async () => await browser?.close());

async function open(t, path, mobile) {
  const p = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    locale: 'zh-CN',
    viewport: mobile ? { width: 320, height: 760 } : { width: 1440, height: 940 },
    isMobile: mobile,
    hasTouch: mobile,
    colorScheme: mobile ? 'dark' : 'light',
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error' && e.text().includes('Content Security Policy')) errors.push(e.text());
  });
  await p.routeWebSocket('**/*', (socket) => socket.close());
  await p.route('**/*', (route) => {
    const q = route.request();
    if (q.method() === 'GET' && q.url().startsWith(host + '/')) return route.continue();
    errors.push(q.method() + ' blocked');
    return route.abort();
  });
  t.after(async () => {
    await p.close();
    assert.deepEqual(errors, []);
  });
  await p.goto(path);
  return p;
}

const button = (p, name) => p.getByRole('button', { name, exact: true });
const click = (p, name) => button(p, name).click();
const video = (p) => p.locator('.walkthrough video');
const path = (p) => p.url().slice(host.length);
const fits = async (p) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

// Use the actual recording clocks so a new take can adjust the timing.
async function film(prefix, url, count) {
  const chapters = JSON.parse(await readFile('public' + prefix + '.json', 'utf8'));
  const track = prefix + '.zh-CN.vtt';
  const cues = searchCues(await readFile('public' + track, 'utf8'), track);
  assert.equal(chapters.length, count);
  assert.equal(cues.length, count * 2);
  const cue = (query) => {
    const hits = cues.filter(([, text]) => text.includes(query));
    assert.equal(hits.length, 1, query);
    return hits[0][0];
  };
  return { prefix, track, url, chapters, cues, cue };
}
const main = await film('/learn/recordings/' + depthId, depthRoute + '?watch=1&step=', 13);
const studio = await film('/learn/kits/studio-depth', depthFilmUrl + '&chapter=', 8);

async function at(p, recording, step, query) {
  const chapter = recording.chapters[step - 1];
  const seconds = query ? recording.cue(query) / 1000 + 0.01 : chapter.seconds;
  await p.waitForFunction(
    ([url, time, count]) => {
      const v = document.querySelector('.walkthrough video');
      return (
        v?.getAttribute('src') === url &&
        v.readyState >= 2 &&
        !v.seeking &&
        v.paused &&
        v.textTracks[0]?.cues?.length === count &&
        Math.abs(v.currentTime - time) < 0.05
      );
    },
    [recording.prefix + '.mp4', seconds, recording.cues.length],
  );
  assert.equal(await video(p).count(), 1);
  assert.equal(await video(p).locator('track').getAttribute('src'), recording.track);
  const index = p.locator('.film-index button');
  assert.equal(await index.count(), recording.chapters.length);
  const current = index.nth(step - 1);
  assert.equal(await current.getAttribute('aria-current'), 'true');
  assert.ok((await current.innerText()).includes(chapter.title));
  if (query) {
    const active = p.locator('.transcript[open] button[aria-current=true]');
    assert.ok((await active.innerText()).includes(query));
    assert.ok(await video(p).evaluate((v, q) => v.textTracks[0].activeCues[0]?.text.includes(q), query));
  }
  await fits(p);
}

for (const [mobile, recording, step, query, other, otherStep] of [
  [false, main, 11, '保留区域标记', '会回放固定样片', 8],
  [true, studio, 8, '原稿在左边', '投影在后', 3],
]) {
  const title = mobile ? '窄屏普通画布' : '桌面换背景';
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

test('从帮助直达普通画布第 3 章，分步讲解与影片不会同时出声', async (t) => {
  const p = await open(t, '/help?topic=depth-title', true);
  const link = p.getByRole('link', { name: '看普通画布实录 · 下移背景大字' });
  assert.equal(await link.getAttribute('href'), studio.url + 3);
  await link.click();
  await at(p, studio, 3);
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('.coach audio')?.currentTime > 0.05);
  await video(p).evaluate((v) => v.play());
  await p.waitForFunction(() => document.querySelector('.coach audio')?.paused);
  assert.equal(await video(p).evaluate((v) => v.paused), false);
  await click(p, '听讲解');
  await p.waitForFunction(() => document.querySelector('.walkthrough video')?.paused);
  await click(p, '关闭演示');
  await p.getByRole('textbox', { name: '主标题' }).waitFor();
  assert.equal(path(p), depthWorkspace);
  await fits(p);
});

for (const mobile of [false, true]) {
  test((mobile ? '窄屏' : '桌面') + '两部实录切换后仍能接着改同一张音箱海报', async (t) => {
    const p = await open(t, main.url + 9, mobile);
    await at(p, main, 9);
    await click(p, '试做这一章');
    const lab = p.getByRole('region', { name: '音箱分层工作室' });
    const title = lab.getByRole('textbox', { name: '主标题' });
    await click(lab, '下移一层');
    await title.fill('静听回声');
    await click(lab, '看编辑实录');
    assert.equal(path(p), depthFilmUrl);
    await at(p, studio, 1);
    await p.locator('.film-index button').nth(4).click();
    await at(p, studio, 5);
    await click(lab, '回到试排');
    assert.equal(path(p), depthWorkspace);
    assert.equal(await title.inputValue(), '静听回声');
    await click(lab, '看这一章');
    await p.waitForFunction((start) => {
      const v = document.querySelector('.walkthrough video');
      return v && !v.paused && v.currentTime > start + 0.05;
    }, main.chapters[8].seconds);
    assert.equal(await video(p).getAttribute('src'), main.prefix + '.mp4');
    assert.ok(await p.getByRole('checkbox', { name: '每章结束时暂停' }).isChecked());
    await click(p, '返回刚才的练习');
    assert.equal(await title.inputValue(), '静听回声');
    assert.ok(await button(lab, '上移一层').isVisible());
    assert.equal(await video(p).count(), 0);
    await fits(p);
  });
}
