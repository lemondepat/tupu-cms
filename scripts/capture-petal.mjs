// Verify the real local reader. --sample replaces only the in-app invitation preview.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/petal/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      baseURL: host,
      locale: 'zh-CN',
      colorScheme: mobile ? 'dark' : 'light',
      viewport: { width: mobile ? 320 : 1440, height: mobile ? 760 : 950 },
      isMobile: mobile,
      hasTouch: mobile,
      serviceWorkers: 'block',
    });
    p.on('pageerror', (e) => console.error(e.message));
    p.on('response', (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    p.setDefaultTimeout(8000);
    await p.route('**/*', (r) =>
      r.request().method() === 'GET' &&
      r
        .request()
        .url()
        .startsWith(host + '/')
        ? r.continue()
        : r.abort()
    );
    const act = (name) => p.getByRole('button', { name, exact: true }).click();
    const goto = (clear, q) =>
      p.goto('/academy/course-whatsnew-' + (clear ? 'transparent-png' : 'layer-split') + q);
    const panel = p.locator('.petal-work');
    const shot = async (label, loc = panel) => {
      await loc.waitFor();
      await p.waitForTimeout(200);
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      console.log(mobile ? 'narrow' : 'wide', label, w);
      await loc.screenshot({ path: dir + 'reader-' + (mobile ? 'm-' : '') + label + '.png' });
      assert.equal(w[0], w[1]);
    };
    await goto(false, '?drill=1&step=9');

    await p.waitForSelector('.petal-design canvas');
    await p.waitForFunction(() => !document.querySelector('.petal-actions button.main')?.disabled);
    if (!mobile) {
      const jpg = await p
        .locator('.petal-design canvas')
        .evaluate((c) => c.toDataURL('image/jpeg', 0.92).split(',')[1]);
      await writeFile(
        process.argv.includes('--sample') ? 'public/learn/media/bloom-invite.jpg' : dir + 'invite.jpg',
        Buffer.from(jpg, 'base64')
      );
    }
    async function savePair() {
      if (mobile) return;
      for (const name of ['邀请卡 PNG', '分层 PSD']) {
        const [doc] = await Promise.all([p.waitForEvent('download'), act(name)]);
        await doc.saveAs(dir + doc.suggestedFilename());
      }
    }
    await shot('invitation');
    await savePair();
    await act('横版');
    await act('深海蓝');
    await shot('landscape');
    await savePair();
    await goto(false, '?drill=1');
    await shot('brief');
    await act('一键分层');
    await act('开始拆分');
    await act('花朵主体');
    await shot('split');
    await act('调成黑白');
    await act('提取选中素材');
    await shot('dialog', p.getByRole('dialog'));
    await act('添加到画布');
    await p.waitForSelector('.ap-panel canvas');
    await shot('alpha');
    await act('用花朵换场景');
    await act('从花朵新建下游图片');
    await act('填入场景示例');
    await act('查看演练结果');
    await shot('scene');
    await goto(true, '?drill=1');
    await act('新建图片节点');
    await act('检查并看样片');
    await shot('settings');
    await goto(true, '');
    await shot('gallery', p.locator('.petal-gallery'));
    await p.close();
  }
} finally {
  await browser.close();
}
