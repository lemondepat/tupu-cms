import assert from 'node:assert/strict';

// Each recording starts with a freshly mounted local practice panel.
// The recorder clicks the target before it plays the narration.
export async function play(page, slug, step) {
  const panel = page.locator('#practice .market-try');
  const card = label => panel.locator('.mt-card').filter({ hasText: label });
  const button = name => panel.getByRole('button', { name, exact: true });
  const mark = (node, role) => panel.getByRole('group', { name: node, exact: true })
    .getByRole('button', { name: role, exact: true });
  let expected;
  switch (slug) {
    case 'market-rerun-lab':
      await step(panel.locator('.mt-flow .mt-card:not([aria-pressed])'), '先把原图换成黑盖。右边三张卡片还保留着上次生成的银盖版本。');
      await step(card('短片'), '取消勾选已交付的短片。海报用的是场景图，这两项要一起更新。');
      await step(button('模拟重跑'), '沿着连线核对结果。场景图和海报都换成了黑盖，短片仍是银盖。');
      expected = /场景图和海报都是黑盖.*短片仍是银盖/;
      break;
    case 'market-buyer-lab':
      await step(card('正面全貌'), '把正面照放进上传区，检查罐盖、标签和罐底是否全部入画。');
      await step(button('晨间咖啡托管账号'), '选晨间咖啡的托管账号，公司付费。切换画布工作区无法改变付款方。');
      await step(button('模拟提交'), '提交后上传区清空。先看生成历史和剩余金额，避免重复下单。');
      expected = /生成历史.*64 金币/;
      break;
    case 'market-gallery-lab':
      await step(card('晨光餐桌'), '先选晨光餐桌，这张定稿既是作品集封面，也是公开样例。');
      await step(card('今日拿铁'), '再选今日拿铁。注意卡片下方的眼睛，这一张目前是隐藏的。');
      await step(card('窗边早餐'), '加入窗边早餐。隐藏的成品购买后就能解锁，所以同样要有授权。');
      await step(card('午后限定'), '加入午后限定。四张图默认公开两张，最右侧的试稿不要选。');
      await step(button('今日拿铁公开样例'), '点今日拿铁下方的眼睛，改成隐藏。整套仍保留四张定稿。');
      await step(button('检查作品集'), '检查通过。访客只能预览晨光餐桌，购买后还能看到另外三张。');
      expected = /晨光餐桌.*三张定稿.*试稿已排除/;
      break;
    case 'market-template-lab':
      await step(mark('香水原图', '输入'), '把香水原图标成输入。这是商家使用模板时唯一需要提供的素材。');
      await step(mark('方形海报', '输出'), '把方形海报标成输出。试光稿只在制作中使用，保持未标记。');
      await step(mark('竖版海报', '输出'), '竖版海报也标成输出。看下方计数，现在是一项输入、两项输出。');
      await step(button('预览交付清单'), '核对交付清单。商家只传一张照片，就能拿到方形和竖版两张成品。');
      expected = /只有方形和竖版两张海报/;
      break;
    default:
      throw new Error('未知市场练习 ' + slug);
  }
  const result = panel.locator('.mt-end [role="status"]');
  assert.match(await result.innerText(), expected, slug);
  assert.equal(await panel.locator('.mt-action').isDisabled(), true, slug);
}
