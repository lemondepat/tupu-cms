// Save a local sample handoff and inspect the studio at desktop and touch widths.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = 'http://127.0.0.1:1337';
const dir = '.local/facade/';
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
        : r.abort(),
    );
    const act = (name) => p.getByRole('button', { name, exact: true }).click();
    const panel = p.locator('.tp-box').first();
    const shot = async (label, loc = panel) => {
      await loc.waitFor();
      await p.waitForTimeout(200);
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      console.log(mobile ? 'narrow' : 'wide', label, w);
      await loc.screenshot({
        style: 'header.topbar,body > header,.site-header,.topbar {visibility:hidden!important}',
        path: dir + 'reader-' + (mobile ? 'm-' : '') + label + '.png',
      });
      assert.equal(w[0], w[1]);
    };
    const save = async (name, filename) => {
      const [download] = await Promise.all([p.waitForEvent('download'), act(name)]);
      await download.saveAs(dir + (mobile ? 'm-' : '') + filename);
    };
    const course = '/academy/course-design-color-hd?drill=1&step=5';
    await p.goto('/cases/sample-design-color-hd');
    await shot('before');
    await act('展览邀请函');
    await shot('sun');
    await p.goto(course);
    await act('通透');
    await shot('crisp');
    await act('第一稿');
    await act('看涂抹范围');
    await shot('first');
    await act('第二稿');
    await shot('second');
    const proof = p.getByText('拖动对比两稿，导出看稿图');
    await proof.click();
    await p
      .getByText(/整幅有 5,275 个像素不同/)
      .first()
      .waitFor();
    await shot('difference', p.locator('.fc-method').first());
    await proof.click();
    await act('门洞局部');
    await act('看涂抹范围');
    await shot('door');
    await act('记住这稿');
    await act('曲线稿');
    await shot('curve');
    await proof.click();
    await act('玻璃');
    await save('导出对照 PNG', '美术馆调色对照.png');
    await proof.click();
    await act('调回来');
    await act('看调色实录');
    await p.locator('video').first().waitFor();
    await shot('movie');
    await act('关掉实录');
    await act('试另一份换光要求');
    await act('回放夕阳样片');
    await shot('replay');
    await act('算算能印多宽');
    await act('210 mm');
    await shot('press');
    await save('调色 PNG', '美术馆官网调色.png');
    await save('画布 ZIP', '美术馆调色画布.zip');
    await save('下载练习包', '美术馆练习包.zip');
    await shot('kit', p.locator('#example-canvas'));
    await p.goto(course.replace('step=5', 'step=11'));
    await act('从旧缩略图分支');
    await shot('mismatch');
    await act('改用整个节点的副本');
    await act('在副本看暖色旧稿');
    await act('设为主图');
    await act('改到 16 并保存修改');
    await shot('copy');
    await act('用 16 这版继续调');
    await shot('retry');
    await p.close();
  }
} finally {
  await browser.close();
}
