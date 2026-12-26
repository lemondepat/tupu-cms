// Run from tupu-cms next to ../tupu. --check performs a dry run in Chrome,
// --stage records privately for review, no flags refreshes the Academy files.
// Check paused chapter seeks before copying a staged cut. Chrome's captured
// headings trailed the chapter clock by one or two frames in the first cut.
import assert from 'node:assert/strict';
import { narrator } from './record-lesson-narration.mjs';
import { guestWalkthrough } from './review-guest-fixture.mjs';

const quick = process.argv.includes('--check');
const dir = '.local/review-client/';
const talk = [
  [
    '先填好评论署名',
    '这是客户看稿的本机模拟。第一次打开，先填好评论用的名字。',
    '点开始看稿。今天我们要选一张音箱广告。',
  ],
  [
    '认清只读与跟随中',
    '左上角写着只读。你可以提意见，不能直接改设计稿。',
    '右上角显示跟随中。设计师在讲午后阅读，我们跟着看。',
  ],
  [
    '自己拖动看细节',
    '想自己看另一张，按住鼠标中键，向左拖动画布。',
    '按钮变成了跟随。这时设计师换画面，你这里也不会动。',
  ],
  [
    '回到设计师的视角',
    '点一下跟随，回到设计师正在讲的双人晚餐。',
    '看到跟随中就对了。想自己讲解时，再点旁边的演示，申请接手。',
  ],
  [
    '打开大图，再回画布',
    '点图上的全屏查看。右边的暖光很舒服，左边的说明有点小。',
    '看完点右上角的叉，回到画布再提意见。',
  ],
  [
    '在空白处留一条意见',
    '点下方的评论，在晚餐版旁边的空白处点一下。',
    '写清哪一版，哪里保留，哪里要改。再点输入框下方的评论。',
  ],
  [
    '确认意见落在哪一版',
    '画面上出现图钉了。点完成，退出评论模式。',
    '点开图钉，核对署名和意见。有关这张图的补充可以在下面回复。',
  ],
  [
    '演示已结束怎么办',
    '设计师关闭分享后，画面会提示演示已结束。',
    '如果还要核对修改稿，请联系设计师重新分享。',
  ],
];
const comment = 'B 版双人晚餐，保留桌面暖光。左侧说明放大一级，方便手机阅读。';
await guestWalkthrough(
  dir,
  async ({ page: p, send, end, verify, guest, overview, closeup, member, notes, comments }) => {
    const { line, point, wait, start, finish, close } = await narrator({
      page: p,
      talk,
      dir,
      output: (process.argv.includes('--stage') ? dir : 'public/learn/kits/') + 'review-guest',
      posterAt: c => c[1].seconds + 2.4,
      check: quick,
    });
    const by = name => p.getByRole('button', { name, exact: true });
    const b = p.locator('.react-flow__node[data-id=b]');
    const tx = () => p.locator('.react-flow__viewport').evaluate(n => n.style.transform);
    const cursor = (x, y) => send({ t: 'cursor', clientId: member.clientId, x, y });
    const shot = async title => {
      // Mirror the regular heartbeat while the viewer is reading a still frame.
      await send({ t: 'ping' });
      const state = {
        title,
        transform: await tx(),
        follow: await p.locator('.review-stage-follow').innerText(),
        dinner: await b.boundingBox(),
        body: (await p.locator('body').innerText()).split('\n').filter(Boolean),
      };
      notes.push(state);
      console.log(title, state.follow, state.transform);
      if (quick) await p.screenshot({ path: dir + 'film-' + title + '.png', scale: 'css' });
    };
    const move = (x, y, n = 18) => p.mouse.move(x, y, { steps: quick ? 2 : n });
    try {
      await start({
        labelStyle: `
      #lesson-info{left:18px;top:67px;transform:none;padding:9px 16px;border-radius:10px;white-space:pre}
      #lesson-info:before{content:'本机模拟';color:#ffdf87;font-size:15px;margin-right:17px}
      body:has(.lightbox-overlay) #lesson-info{left:50%;top:12px;transform:translateX(-50%)}
      #tutorial-point{background:rgba(255,205,48,.25);border-color:#fbb821;box-shadow:0 0 0 1px #44362244}
      .review-qr-pop,.review-qr-full{display:none!important}
    `,
      });
      await line(0, 1, async () => {
        const field = p.getByRole('dialog').getByRole('textbox');
        await point(field);
        await field.pressSequentially(guest, { delay: quick ? 5 : 155 });
        await shot('gate');
      });
      await line(0, 2, async () => {
        await point(by('开始看稿'));
        await p.getByRole('dialog').waitFor({ state: 'hidden' });
        await move(770, 690);
        await shot('overview');
      });

      await line(1, 1, async () => {
        await point(p.getByText('只读', { exact: true }), false);
        await wait(1150);
        await move(702, 680);
        await shot('read');
      });
      await line(1, 2, async () => {
        await point(by('跟随中'), false);
        await wait(1350);
        await move(727, 694);
        await send({ t: 'view', ...overview, x: 232, y: 102, w: 747, h: 420 });
        await cursor(321, 196);
        await p.waitForTimeout(540);
        await shot('reading');
      });

      await line(2, 1, async () => {
        await wait(900);
        await move(1190, 728);
        await p.mouse.down({ button: 'middle' });
        await move(419, 722, 50);
        await p.mouse.up({ button: 'middle' });
        await by('跟随').waitFor();
        await p.waitForTimeout(350);
        await shot('pan');
      });
      await line(2, 2, async () => {
        await point(by('跟随'), false);
        const before = await tx();
        await send({ t: 'view', ...closeup });
        await cursor(425, 180);
        await p.waitForTimeout(460);
        assert.equal(await tx(), before);
        await shot('free');
      });

      await line(3, 1, async () => {
        const before = await tx();
        await point(by('跟随'));
        await by('跟随中').waitFor();
        await p.waitForTimeout(550);
        assert.notEqual(await tx(), before);
        await move(1260, 187);
        await shot('follow');
      });
      await line(3, 2, async () => {
        await point(by('跟随中'), false);
        await wait(1550);
        await point(by('演示'), false);
        assert.equal(await by('演示').getAttribute('title'), '向当前演示者申请演示');
      });

      await line(4, 1, async () => {
        await point(b.getByRole('button', { name: '全屏查看' }));
        await p.locator('.lightbox-overlay img').first().waitFor();
        await p.waitForTimeout(270);
        await move(1145, 212);
        await wait(1500);
        await move(236, 456, 36);
        await shot('full');
      });
      await line(4, 2, async () => {
        await point(by('关闭（Esc）'));
        await p.locator('.lightbox-overlay').waitFor({ state: 'hidden' });
        await move(1240, 690);
        await shot('back');
      });

      await line(5, 1, async () => {
        await point(by('添加评论'));
        await wait(1100);
        const box = await b.boundingBox();
        const x = Math.round(box.x + box.width + 40),
          y = Math.round(box.y + box.height * 0.47);
        await move(x, y);
        await wait(370);
        await p.mouse.click(x, y);
        await p.getByPlaceholder('写下你的意见…').waitFor();
        await shot('place');
      });
      await line(5, 2, async () => {
        const field = p.getByPlaceholder('写下你的意见…');
        await field.pressSequentially(comment, { delay: quick ? 2 : 86 });
        await shot('text');
        await wait(490);
        await point(p.locator('.cmt-edit').getByRole('button', { name: '评论', exact: true }));
        await p.locator('.cmt-pin.review').waitFor();
        assert.equal(comments[0].content, comment);
        await shot('sent');
      });

      await line(6, 1, async () => {
        await point(p.locator('.cmt-pin.review'), false);
        await wait(1300);
        await point(by('退出评论'));
        await by('添加评论').waitFor();
        await shot('done');
      });
      await line(6, 2, async () => {
        await point(p.locator('button.cmt-pin.review'));
        await p.locator('.cmt-thread').waitFor();
        const thread = await p.locator('.cmt-thread').innerText();
        assert.ok(thread.includes(guest) && thread.includes(comment));
        await move(1110, 620);
        await shot('thread');
      });

      await line(7, 1, async () => {
        await move(1260, 669);
        await end();
        await p.getByText('演示已结束', { exact: true }).waitFor();
        await p.waitForTimeout(380);
        await shot('end');
      });
      await line(7, 2, async () => {
        assert.match(await p.getByRole('alertdialog').innerText(), /联系对方重新分享/);
        await verify();
      });
      if (!quick) await finish();
    } finally {
      close();
    }
  },
);
