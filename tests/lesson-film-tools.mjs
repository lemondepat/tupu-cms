import { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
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
const fits = async (p) =>
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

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
  for (const [index, ch] of chapters.entries()) {
    assert.equal(ch.step, index + 1);
    assert.ok(ch.seconds <= cues[index * 2][0] / 1000);
    if (index > 0) assert.ok(cues[index * 2 - 1][0] / 1000 < ch.seconds);
  }
  return { prefix, track, url, chapters, cues, cue };
}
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

export { host, open, button, click, video, path, fits, film, at };
