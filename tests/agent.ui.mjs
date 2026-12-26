import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import JSZip from 'jszip';
import { agentBrief, referenceName } from '../reader/agent-model.ts';
const host = 'http://127.0.0.1:1337';
const prep = '/academy/course-whatsnew-agent-v2';
const pitch = '/academy/course-basics-inspire-agent';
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
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', e => {
    if (e.type() === 'error' && e.text().includes('Content Security Policy')) errors.push(e.text());
  });
  await p.route('**/*', route => {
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
const fits = p => p.evaluate(() => document.documentElement.scrollWidth === innerWidth);
test('素材必须从候选中选，支持点选、方向键、回车、Tab 与删除，检查单不发送请求', async t => {
  const p = await open(t, prep + '?drill=1');
  const field = p.getByLabel('花展需求草稿');
  assert.equal(await field.inputValue(), agentBrief);
  await click(p, '检查草稿');
  assert.equal(await p.locator('.agent-hint li').count(), 2);
  await click(p, '手动确认');
  await field.press('End');
  await field.pressSequentially('@');
  await field.press('ArrowDown');
  await field.press('Enter');
  await click(p, '检查草稿');
  assert.match(await p.locator('.agent-hint').innerText(), /选错素材/);
  await click(p, '引用素材');
  await click(p, referenceName);
  assert.equal(await field.inputValue(), agentBrief);
  await click(p, '检查草稿');
  assert.match(await p.locator('.agent-hint').innerText(), /已核对/);
  await p.reload();
  const txt = (await save(p, '下载检查单')).toString();
  assert.ok(txt.includes(agentBrief) && txt.includes('手动确认'));
  await field.fill(agentBrief.replace('@' + referenceName, ''));
  assert.equal(await p.locator('.bound-asset').count(), 0);
  await field.pressSequentially('@');
  await field.press('Tab');
  await p.locator('.bound-asset').waitFor();
  await click(p, '移除引用');
  await field.fill(agentBrief);
  await click(p, '检查草稿');
  assert.match(await p.locator('.agent-hint').innerText(), /没有引用/);
});
test('三种模拟回执在手机上答错可重试，刷新保持进度，可清空并重来', async t => {
  const p = await open(t, prep + '?drill=1', true);
  await click(p, '读懂回执');
  const options = p.locator('.receipt-option');
  await options.first().click();
  assert.equal(await button(p, '下一题').isDisabled(), true);
  await options.last().click();
  await click(p, '下一题');
  await p.reload();
  await p.locator('.receipt-flow').waitFor();
  assert.match(await p.locator('.receipt-flow').innerText(), /部分完成/);
  await options.first().click();
  await click(p, '下一题');
  await options.last().click();
  assert.equal(await p.getByRole('link', { name: '试做商品提案' }).getAttribute('href'), pitch + '?drill=1');
  assert.ok(await fits(p));
  await click(p, '重新答题');
  assert.equal(await button(p, '下一题').isDisabled(), true);
  await click(p, '发送前检查');
  await click(p, '引用素材');
  assert.ok(await fits(p));
});
test('午后与晚餐分开保存，键盘切换预演，已导出的主图与文案可核对', async t => {
  const p = await open(t, pitch + '?drill=1');
  const title = p.getByLabel('提案标题');
  await title.fill('标题不可超过十个汉字呀');
  assert.ok(await button(p, '下载提案 PNG').isDisabled());
  await title.fill('下一页，有音乐');
  await click(p, '双人晚餐');
  assert.equal(await title.inputValue(), '给晚餐配一首歌');
  await p.locator('.pitch summary').click();
  await click(p, '试试「餐厅」');
  assert.match(await p.locator('.pitch details [role=status]').innerText(), /翻一页，听一曲.*场景不同/);
  await click(p, '试试「双人晚餐」');
  assert.match(await p.locator('.pitch details [role=status]').innerText(), /给晚餐配一首歌/);
  await click(p, '布光插件');
  await p.getByLabel('练习插件名').fill('晚餐 1');
  assert.ok(await button(p, '画布素材 ZIP').isDisabled());
  await p.getByLabel('练习插件名').fill('晚餐_1');
  await p.getByLabel('布光提示词').fill('阳光从窗户照进来');
  assert.match(await p.locator('.agent-hint').innerText(), /午后阅读/);
  await click(p, '恢复匹配布光');
  await click(p, '预演提案');
  const slide = p.locator('.pitch-screen canvas');
  await slide.waitFor();
  const pixel = () => slide.evaluate(el => Array.from(el.getContext('2d').getImageData(1, 1, 1, 1).data));
  assert.deepEqual(await pixel(), [37, 31, 27, 255]);
  await p.keyboard.press('ArrowLeft');
  await p.getByRole('img', { name: '午后阅读预演' }).waitFor();
  assert.deepEqual(await pixel(), [236, 239, 230, 255]);
  await p.keyboard.press('Escape');
  await slide.waitFor({ state: 'hidden' });
  await click(p, '午后阅读');
  await click(p, '商品文案');
  await p.reload();
  assert.equal(await title.inputValue(), '下一页，有音乐');
  const image = await save(p, '下载提案 PNG');
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1920, 1080]);
  const file = await JSZip.loadAsync(await save(p, '画布素材 ZIP'));
  const canvas = JSON.parse(await file.file('canvas.json').async('string'));
  assert.equal(canvas.workflow.nodes.length, 6);
  assert.ok(canvas.workflow.nodes.every(n => n.data.status === 'idle'));
  assert.ok(canvas.workflow.nodes.some(n => n.data.content.startsWith('下一页，有音乐')));
});
test('两节教学视频按章节跳转，有简体字幕，从第六章进入布光、从第七章进入引用', async t => {
  const p = await open(t, pitch + '?watch=1&step=6');
  for (const [id, at, n, cues, cta] of [
    [pitch, 57.15, 9, 39, '试做音箱提案'],
    [prep, 53.93, 8, 16, '试查素材引用'],
  ]) {
    if (id === prep) await p.goto(prep + '?watch=1&step=7');
    await p.waitForFunction(
      ([time, count]) => {
        const v = document.querySelector('.walkthrough video');
        return (
          v?.videoWidth === 1920 &&
          v.textTracks[0]?.cues?.length === count &&
          Math.abs(v.currentTime - time) < 0.15
        );
      },
      [at, cues],
    );
    assert.equal(await p.locator('.film-index button').count(), n);
    await click(p, cta);
    if (id === pitch) await p.getByLabel('布光提示词').waitFor();
    else await p.getByLabel('花展需求草稿').waitFor();
  }
});
test('手机可从案例访问本地音箱工作台和横竖两版检查单', async t => {
  const p = await open(t, '/cases/sample-basics-inspire-agent', true);
  await p.getByRole('link', { name: '试做音箱提案' }).click();
  await p.locator('.pitch-large').waitFor();
  assert.ok(await fits(p));
  await click(p, '预演提案');
  await p.locator('dialog[open]').waitFor();
  assert.ok(await fits(p));
  await click(p, '退出预演');
  await p.goto('/cases/sample-whatsnew-agent-v2');
  await p.getByRole('link', { name: '核对发送前的设置' }).click();
  await p.getByLabel('花展需求草稿').waitFor();
  assert.ok(await fits(p));
});

test('在回执练习直接观看本步示范，只播这一章，返回后保留题目', async t => {
  const p = await open(t, prep + '?drill=1');
  await p.addInitScript(() => {
    document.addEventListener(
      'play',
      e => {
        if (e.target instanceof HTMLMediaElement) e.target.muted = true;
      },
      true,
    );
  });
  await p.reload();
  await click(p, '读懂回执');
  await p.locator('.receipt-option').last().click();
  await click(p, '下一题');
  await click(p, '看本步示范');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && !v.paused && v.currentTime > 26.22 && v.currentTime < 35.75;
  });
  assert.ok(await p.getByRole('checkbox', { name: '每章结束时暂停' }).isChecked());
  await p.locator('.walkthrough video').evaluate(v => {
    v.currentTime = 35.35;
  });
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v.paused && v.currentTime > 35.6 && v.currentTime < 35.75;
  });
  await click(p, '返回刚才的练习');
  await p.locator('.receipt-flow').waitFor();
  assert.match(await p.locator('.receipt-flow').innerText(), /部分完成/);
});
