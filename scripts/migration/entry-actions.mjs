import assert from 'node:assert/strict';

/** Record the four local entry exercises. The caller owns each ordinary click. */
export async function play(page, slug, step) {
  const practice = page.locator('#practice .etr');
  const button = name => practice.getByRole('button', { name, exact: true });
  const card = name => practice.locator('.etr-grid').getByRole('button', { name });
  await practice.waitFor({ state: 'visible' });

  switch (slug) {
    case 'entry-signup-lab':
      await step(button('松木设计'), '先切换到松木设计，避开个人空间里那份同名草稿。');
      await step(button('陈列组'), '对照同事给的项目路径，在公司里选中陈列组。');
      await step(button('冬季橱窗'), '进入冬季橱窗，先看上方的路径，再看两张预览。');
      await step(button('方案 02'), '打开第二版，核对公司、团队和文件夹，确认找对了稿件。');
      break;
    case 'entry-chain-lab': {
      await step(card('原片'), '先选中咖啡原片，接下来的连线从这张卡片出发。');
      await step(card('窗边试稿'), '点窗边试稿接收原片，第一条连线会出现在下方。');
      await step(card('窗边试稿'), '再点一次窗边试稿，让这张新图成为下一段的起点。');
      await step(card('六秒镜头'), '连到六秒镜头，沿着下方的两条线核对素材顺序。');
      const video = practice.locator('.etr-video');
      await video.waitFor({ state: 'visible' });
      await video.evaluate(async element => {
        element.muted = true;
        element.currentTime = 0;
        await element.play();
      });
      await step(null, '播放本地样片，看看窗边的光线和咖啡杯的位置。');
      break;
    }
    case 'entry-agent-lab':
      await step(card('音箱原图'), '选音箱原图作为参考，检查提案里引用的素材名称。');
      await step(button('暖色吊灯'), '客户要晚餐氛围，把插件的灯光选项改成暖色吊灯。');
      await step(practice.getByRole('checkbox', { name: '手动确认' }),
        '勾选手动确认，把生成留到客户看完方案之后。');
      await step(button('检查提案'), '点检查提案，对照预制的样片，看看旋钮和网罩。');
      break;
    case 'entry-turntable-lab': {
      const dial = practice.getByRole('slider', { name: '调整取景角度' });
      // Require actual GLB rendering for the recording, even though the
      // exercise itself supports an angle-only fallback on older devices.
      await practice.locator('.etr-model span').filter({ hasText:'当前角度' }).waitFor();
      for (let i = 0; i < 7; i++) await dial.press('ArrowLeft', { delay: 45 });
      assert.equal(await dial.inputValue(), '0');
      await step(null, '先把视角调回零度，检查正面的灯罩和底座有没有出画。');
      await step(card('设为首帧'), '截下正面作为首帧，记住灯罩和底座在画面里的位置。');
      for (let i = 0; i < 18; i++) await dial.press('ArrowRight', { delay: 50 });
      assert.equal(await dial.inputValue(), '90');
      await step(null, '水平转到右侧九十度，保持和刚才相同的取景比例。');
      await step(card('设为尾帧'), '截下右侧作为尾帧，按顺序核对两个机位的角度。');
      assert.equal(await practice.locator('.etr-grid img').count(), 2);
      break;
    }
    default:
      throw Error('不支持的入门课 ' + slug);
  }
  assert.equal(await practice.locator('.etr-status').getAttribute('data-ok'), 'true', slug);
}
