import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
const host = 'http://127.0.0.1:1337';
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => await browser?.close());
const button = (p, name) => p.getByRole('button', { name, exact: true });
const click = (p, name) => button(p, name).click();
async function save(p, name) {
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, name)]);
  return readFile(await file.path());
}
async function open(t, path, mobile = false) {
  const p = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    locale: 'zh-CN',
    viewport: mobile ? { width: 320, height: 760 } : { width: 1440, height: 940 },
    hasTouch: mobile,
    isMobile: mobile,
    acceptDownloads: true,
    colorScheme: mobile ? 'dark' : 'light',
  });
  const errors = [];
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error' && e.text().includes('Content Security Policy')) errors.push(e.text());
  });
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
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth === innerWidth);
const base = '/academy/client-review';
const chapterAt = async (role, number) =>
  JSON.parse(await readFile('public/learn/kits/review-' + role + '.json', 'utf8'))[number - 1].seconds;
const frame = (p) => p.locator('.rv-frame');
const dialog = (p) => p.getByRole('dialog', { name: '演练操作' });
const act = (p, name) => click(frame(p), name);
const confirm = (p, name) => click(dialog(p), name);
const view = (p) => frame(p).locator('.rv-focus img').getAttribute('alt');
const status = (p) => p.locator('.rv-state').innerText();
async function ready(p, role, sec) {
  await p.waitForFunction(
    ([role, sec]) => {
      const v = document.querySelector('.rv-movie video');
      return (
        v?.currentSrc.endsWith('review-' + role + '.mp4') &&
        v.readyState >= 2 &&
        v.paused &&
        v.videoWidth === 1920 &&
        v.videoHeight === 1080 &&
        v.textTracks[0]?.cues?.length === 16 &&
        Math.abs(v.currentTime - sec) < 0.075
      );
    },
    [role, sec],
  );
  assert.equal(await p.locator('.rv-movie .film-index button').count(), 8);
}
async function enter(p) {
  await frame(p).locator('.rv-note').click();
  await confirm(p, '移出内部便签');
  await act(p, '分享发布');
  await confirm(p, '复制客户演示链接');
  await act(p, '客户视角');
  assert.equal(await frame(p).locator('img').count(), 0);
  await act(p, '开始看稿');
  await act(p, '设计师视角');
}
test('客户演示从整理画布到收回，带看、脱离、恢复、文字回复、内部改稿单和重开。无写入或复制', async (t) => {
  const p = await open(t, base);
  await p.evaluate(() => {
    window.__copies = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => window.__copies.push(text) },
    });
    document.execCommand = (cmd) => {
      window.__copies.push(cmd);
      return false;
    };
  });
  await act(p, '客户视角');
  assert.doesNotMatch(await frame(p).innerText(), /听见日常|报价|团队便签/);
  await act(p, '回到设计师视角');
  await act(p, '查看 A 版');
  assert.match(await dialog(p).innerText(), /午后阅读/);
  await p.keyboard.press('Escape');
  await enter(p);
  await button(frame(p), '演示中').waitFor();
  await act(p, '查看 B 版');
  await act(p, '客户视角');
  assert.match(await view(p), /双人晚餐/);
  await act(p, '跟随中');
  await act(p, '关闭大图');
  await act(p, '查看 A 版');
  assert.match(await view(p), /午后阅读/);
  assert.match(await status(p), /B 版大图/);
  await act(p, '跟随');
  assert.match(await view(p), /双人晚餐/);
  await p.keyboard.press('Escape');
  await act(p, '标签');
  await act(p, '赞 B 版');
  assert.match(await frame(p).locator('.rv-notice').innerText(), /标签不能回复/);
  assert.match(await p.locator('.rv-coach h2').innerText(), /具体意见/);
  await act(p, '评论');
  await act(p, '在 B 版旁落点');
  const field = dialog(p).getByRole('textbox', { name: '改稿意见' });
  assert(await button(dialog(p), '评论').isDisabled());
  const request = '晚餐版暖光不动';
  await field.fill(request);
  await field.press('Shift+Enter');
  await p.keyboard.insertText('放大左边的说明。');
  assert.match(await field.inputValue(), /动\n放大/);
  await field.press('Enter');
  await act(p, '完成');
  await act(p, '设计师视角');
  await act(p, '评论留言');
  assert.match(await dialog(p).innerText(), /内部交流/);
  await confirm(p, '打开演示留言');
  assert.match(await dialog(p).innerText(), /晚餐版暖光不动/);
  await confirm(p, '填入示例回复');
  await confirm(p, '回复');
  await act(p, '演示中');
  assert.match(await status(p), /有效 · 剩 24 小时/);
  assert.match(await status(p), /无人/);
  await act(p, '关闭演示分享');
  await confirm(p, '取消');
  assert.match(await status(p), /有效/);
  await act(p, '关闭演示分享');
  await confirm(p, '确定关闭');
  assert.match(await status(p), /已关闭/);
  assert.equal(await p.locator('.rv-coach li.passed').count(), 6);
  const png = await save(p, '下载内部改稿单');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1350]);
  await act(p, '客户视角');
  assert.match(await frame(p).innerText(), /演示已结束/);
  assert.equal(await frame(p).locator('img').count(), 0);
  assert.equal(await p.locator('.rv-sheet').count(), 0);
  await act(p, '设计师视角');
  await act(p, '分享发布');
  await confirm(p, '复制客户演示链接');
  await confirm(p, '模拟重新开启');
  await act(p, '客户视角');
  await act(p, '开始看稿');
  await act(p, '查看评论');
  assert.match(await dialog(p).innerText(), /晚餐版暖光不动/);
  assert.match(await dialog(p).innerText(), /用手机确认/);
  await confirm(p, '返回画布');
  assert.deepEqual(await p.evaluate(() => window.__copies), []);
  assert(
    !(await p.evaluate(
      (q) => [localStorage, sessionStorage].some((store) => JSON.stringify(store).includes(q)),
      request,
    )),
  );
  await p.reload();
  await frame(p).locator('.rv-note').waitFor();
  assert.doesNotMatch(await frame(p).innerText(), /晚餐版暖光不动/);
});
test('帮助跳到客户第六章，字幕检索精确定位。试做该章和切换示范能返回自己的练习', async (t) => {
  const p = await open(t, '/help?topic=review-comments');
  await p.getByRole('link', { name: '看客户实录 · 第 6 章' }).click();
  await ready(p, 'guest', 55.48);
  await p.keyboard.press('Control+k');
  const modal = p.getByRole('dialog', { name: '搜索全站' });
  await modal.getByRole('textbox', { name: '输入关键词' }).fill('写清哪一版');
  await click(modal, '只搜字幕');
  const first = modal.getByRole('link').first();
  assert.equal(await first.getAttribute('href'), base + '?watch=guest&step=6&cue=60544');
  await first.click();
  await ready(p, 'guest', 60.554);
  assert.match(await p.locator('.transcript[open] button[aria-current=true]').innerText(), /写清哪一版/);
  await click(p, '试做这一章');
  assert.equal(new URL(p.url()).search, '');
  assert.match(await p.locator('.rv-coach h2').innerText(), /具体意见/);
  await act(p, '评论');
  await act(p, '在 B 版旁落点');
  await confirm(p, '填入示例意见');
  await confirm(p, '评论');
  await act(p, '完成');
  await click(p, '回到原练习');
  await enter(p);
  await button(frame(p), '演示中').waitFor();
  await click(p, '看设计师第 5 章');
  await ready(p, 'host', await chapterAt('host', 5));
  await click(p, '试做这一章');
  await act(p, '查看 A 版');
  await click(p, '回到原练习');
  assert.equal(await p.locator('.rv-focus').count(), 0);
  await act(p, '查看 B 版');
  await click(p, '看客户第 3 章');
  await ready(p, 'guest', 22.14);
  await click(p, '继续刚才的演练');
  assert.match(await view(p), /双人晚餐/);
  await act(p, '客户视角');
  assert.match(await view(p), /双人晚餐/);
});
test('移动端演示权可拒绝或移交，客户带看和设计师恢复跟随，倒计时自动交接', async (t) => {
  const p = await open(t, '/faq?topic=review-turn', true);
  await p.getByRole('link', { name: '看设计师实录 · 第 6 章' }).click();
  await ready(p, 'host', await chapterAt('host', 6));
  await click(p, '试做这一章');
  assert.match(await p.locator('.rv-coach h2').innerText(), /申请演示/);
  await p.clock.install();
  await act(p, '演示');
  await p.getByRole('progressbar', { name: '演示权申请倒计时' }).waitFor();
  assert(await fits(p));
  await act(p, '拒绝');
  assert.match(await frame(p).innerText(), /已拒绝/);
  await act(p, '客户视角');
  await act(p, '演示');
  await act(p, '交给他');
  await act(p, '客户视角');
  await act(p, '查看 A 版');
  await act(p, '设计师视角');
  assert.match(await view(p), /午后阅读/);
  await act(p, '跟随中');
  await act(p, '关闭大图');
  await act(p, '跟随');
  assert.match(await view(p), /午后阅读/);
  await act(p, '演示');
  await p.clock.fastForward(11000);
  await frame(p)
    .getByText(/自动移交给一禾设计/)
    .waitFor();
  assert(await fits(p));
  await act(p, '设计师视角');
  await act(p, '分享发布');
  await confirm(p, '关闭客户演示');
  await confirm(p, '关闭演示');
  assert.match(await status(p), /已关闭/);
});
test('320 像素触屏上二维码取回原链接、续期和模拟到期。关闭入口和小测互不影响', async (t) => {
  const p = await open(t, base + '?watch=host&step=3', true);
  await ready(p, 'host', await chapterAt('host', 3));
  await click(p, '试做这一章');
  await act(p, '演示链接二维码');
  await confirm(p, '复制链接');
  assert.match(await status(p), /剩 18 小时/);
  await act(p, '分享发布');
  await confirm(p, '复制客户演示链接（已开启）');
  await confirm(p, '模拟续期');
  assert.match(await status(p), /剩 24 小时/);
  await click(p, '小测选项，关闭演示分享');
  assert.match(await status(p), /有效/);
  await click(p, '小测选项，演示中');
  assert.match(await p.locator('.rv-learn').innerText(), /选对了/);
  await act(p, '演示链接二维码');
  await confirm(p, '模拟到期');
  await act(p, '客户视角');
  assert.match(await frame(p).innerText(), /这份演示暂时看不了/);
  assert(await fits(p));
  await click(p, '重来');
  await confirm(p, '重新开始');
  assert.doesNotMatch(await p.locator('.rv-learn').innerText(), /选对了/);
  assert.match(await frame(p).innerText(), /便签/);
});
