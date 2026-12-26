// Run after sync-token-fields.mjs. Only the native MCP draft tools are used.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { call } from './mcp.mjs';

const catalog = JSON.parse(await readFile(new URL('../public/learn/catalog.json', import.meta.url), 'utf8'));

const stories = [
  {
    section: 'cases', slug: 'lamp-shade-color-study', lesson: 'whatsnew-3d-parts-recolor',
    scenario: '产品设计', difficulty: 'intermediate',
    title: '一盏台灯的两版配色，怎样只换灯罩？',
    summary: '用课程自带的台灯练习拆件。保留灯柱和底座，分别试一版暖白和一版烟灰，看看灯芯在不同透明度下露出多少。',
    prompt: '一盏小型阅读台灯的产品设计参考图，正面略偏侧视角。深灰圆形底座、细直金属灯柱、乳白色灯芯、暖白半透明外灯罩和深灰顶盖，五处结构清楚，接缝可辨。整灯完整入镜，浅灰背景，光线柔和。',
    body: `## 先做一版有明确限制的提案

假设客户已经确认底座和灯柱，只想知道灯罩用暖白还是烟灰更合适。两版使用同一个模型、相同视角和相同透明度，才能比较颜色本身。

进入跟练后可直接使用预置台灯。附带的提示词用来另做一张造型参考图。练习拆件时，无需先生成图片。

## 找到真正要改的那一层

1. 选中台灯的 3D 节点，点上方「拆件」并确认。继续在右侧新出现的已拆件节点操作。
2. 打开全屏，缓慢向右拖动底部「炸开」滑杆。当顶盖、外灯罩和灯芯之间露出空隙时停下。
3. 点外灯罩，先调低透明度。确认露出的是内部灯芯，底座和灯柱仍保持原样。

## 分两轮比较

第一轮只改颜色。先选暖白，把滑杆拖回原位，记录正面视角；再换烟灰，用同样构图记录第二张。将两张图并排，观察顶盖与灯罩之间的轮廓是否清楚。

第二轮固定选中的颜色，逐渐降低透明度。灯芯露出多少最合适？在提案里给出一个具体理由，例如「烟灰灯罩压低了亮度，灯芯边缘更容易看清」。

如果调色后连底座也一起变化，重新炸开检查选中了哪一件。若两处始终连成一体，试着用更清楚的零件名重新拆分。`,
  },
  {
    section: 'cases', slug: 'exhibition-poster-date-revision', lesson: 'whatsnew-image-editor',
    scenario: '品牌海报', difficulty: 'beginner',
    title: '花展延期一周，怎样改海报才不会牵动整版？',
    summary: '用一张分层海报完成临时改稿。把闭展日从 5 月 24 日改到 5 月 31 日，再检查标题、日期和花朵有没有互相遮挡。',
    prompt: '为「花期」植物展写一条闭展延期通知。开幕日为 4 月 16 日，原闭展日为 5 月 24 日，新闭展日为 5 月 31 日。请给出一行不超过 12 个字的标题和一段不超过 45 个字的正文，保留新旧闭展日。不要补充地址、门票或开放时间。',
    body: `## 圈定这次允许改动的内容

打开互动课程，找到分好图层的植物展海报。这次只改闭展日期。保留展名、开幕日、花朵位置、底色和字号。需要配套发布延期通知时，可以把上面的指令交给灵感 Agent 起草文案。

## 找到日期文字层

1. 点节点上方的「图片编辑」，从左侧图层栏确认日期是否能独立选中。
2. 点「改字」，或在「排版」里双击日期文字。将「04.16 – 05.24」改为「04.16 – 05.31」。沿用原来的连接符与空格。
3. 观察末尾的数字 1 和右侧留白。若日期贴近边缘，先微调整行文字的位置，再看是否需要调整字距。

如果双击后只能选中整张底图，请先换用课程内可编辑的分层稿。已经合并到背景里的字无法像独立文字层一样直接替换。

## 用两种尺寸校对

按住「按住对比」，检查花朵和标题是否意外移位。放大后逐个核对日期，再缩到手机封面的尺寸，看新日期是否仍然清楚。交稿前把通知正文和海报并排，确认两处都写着 5 月 31 日。`,
  },
  {
    section: 'prompts', slug: 'watch-dial-focus-pull', lesson: 'basics-video-frames',
    scenario: '影视广告', difficulty: 'intermediate',
    title: '五秒腕表特写，让焦点从表冠移到刻度',
    summary: '拍摄机位和腕表保持不动，只让焦点移动。用表冠齿纹和十二点刻度检查焦点是否落在了正确的位置。',
    prompt: '固定机位拍摄同一只腕表，单个连续镜头。开头一秒对焦在画面右侧的表冠齿纹，表盘稍虚。随后三秒将焦点平稳移到十二点位置的金属刻度，表冠逐渐虚化。最后一秒停住。腕表位置、表盘字样、镜头焦距和背景光线保持一致。',
    body: `## 需要准备什么

选择一张能同时看见表冠和十二点刻度的斜侧面近照。两处细节最好一前一后，焦点转移才容易被看出来。跟练课演示首尾帧的接法，制作腕表短片时请换成自己的产品素材。

## 怎样接两张图

用同一张照片准备两个版本。第一张让表冠清晰，第二张让刻度清晰。将第一张接入支持首尾帧的「视频」节点，再连第二张。两张图的裁切范围、表盘朝向和亮度要一致。

选择 5 秒时长，粘贴提示词。若表冠出现在画面左边，记得把指令中的「右侧」换成「左侧」。

## 先看轮廓，再看清晰度

暂停在中间一帧，核对表圈大小和表耳位置。若表盘越变越大，先把两张参考图叠起来检查裁切差异。若数字变形，换用刻度更清楚、反光更弱的近照再试。`,
  },
  {
    section: 'prompts', slug: 'paper-swallow-transparent-sticker', lesson: 'whatsnew-transparent-png',
    scenario: '品牌海报', difficulty: 'beginner',
    title: '剪纸燕子贴纸，保留两条细长的尾羽',
    summary: '用透明背景做一枚适合叠在邀请函上的剪纸图案。重点检查尾羽是否被裁掉、镂空处是否真的透出了底色。',
    prompt: '单只展翅的燕子剪纸，正面平视，朱红色纤维纸质感，左右双翼舒展，翼尖微微上扬，两条细长的燕尾清晰分开。翅膀中间各有一处水滴形镂空。完整轮廓居中，四周留出约六分之一画幅，边缘利落，透明背景，无文字、无外框、无投影。',
    body: `## 先生成一枚能单独使用的贴纸

新建「图片」节点，选择支持透明底的模型，在参数栏打开「透明背景」。第一版用方形画幅，粘贴提示词后生成。把邀请函的纸张、桌面和光影留到排版环节再添加。

## 放在两种底色上试一遍

先叠在浅色底上看外轮廓，再换成深色底。翼尖和尾羽都要完整，两处水滴形镂空应随底色一起变化。若画面里出现了固定的灰白格子，检查下载文件和透明背景设置。

## 三种调整方法

- 尾羽被裁掉时，将四周留白增加到四分之一。
- 小尺寸下两条尾羽连成一块时，补一句「燕尾呈宽阔的 V 字形」。
- 用于烫金风格邀请函时，先只把「朱红色纤维纸」换成「哑金色压纹纸」，保留造型描述，再比较两版。`,
  },
  {
    section: 'blog', slug: 'approve-brief-before-rendering', lesson: 'whatsnew-agent-v2',
    scenario: '电商设计', difficulty: 'beginner',
    title: '让灵感 Agent 先交一份拍摄清单',
    summary: '一只帆布包要拍方形主图、竖版细节和横幅。先让 Agent 写出每张图的用途、构图和必须保留的细节，再决定从哪一张开始做。',
    prompt: '请根据我附上的帆布包产品照，为上新页面准备三张图的拍摄清单。方形主图展示整包，3:4 细节图突出提手车线，16:9 横幅左侧留出放标题的空间。保持原图的袋口、提手长度、布料颜色与标识位置。每张写清画面重点、构图和需要我补充的参考图。只列清单，等我确认再生成。',
    body: `## 一张好看的图，可能放不进商品页

想象一张构图很满的帆布包照片。缩成方形缩略图时，提手刚好被裁掉。铺满首页横幅时，标题又挡住了袋口。问题往往出在拍摄前没人决定这张图最终放在哪里。

我们给这个练习加一道简单的检查。打开灵感 Agent，附上产品照或用 @ 选中对应素材，把上面的需求交给它。第一轮只看拍摄清单。

## 给每个版位一个可以核对的目标

| 版位 | 画面任务 | 审稿时看哪里 |
| --- | --- | --- |
| 方形主图 | 让人看清整只包 | 提手与底角都在画幅内 |
| 竖版细节 | 说明提手如何缝合 | 车线方向与参考图一致 |
| 首页横幅 | 给活动标题留位置 | 左侧空白能容纳两行字 |

如果原图看不清车线，让 Agent 先标记缺少的素材。补拍一张局部照片，比在提示词里猜缝线的形状更可靠。

## 先确认最容易出错的一张

假如客户最在意提手工艺，就先试竖版细节图。放大对照接缝和针脚，确认之后再推进主图和横幅。把确认过的商品特征留在下一轮指令里，方便换人接手时沿用同一套判断标准。

下次换成鞋、背包或家具，可以保留表格，把「审稿时看哪里」改成这个商品最容易画错的细节。`,
  },
  {
    section: 'faq', slug: 'stop-presenting-or-close-review', lesson: 'basics-inspire-agent',
    scenario: '画布基础', difficulty: 'beginner',
    title: '已经结束带看，客户为什么还能打开画布？',
    summary: '「演示中」控制观众是否跟随你的视角。要让已发出的客户链接失效，请在原画布的「分享发布」里关闭客户演示。',
    prompt: '请根据我提供的评审笔记整理会后清单，分成「已确认」「待修改」「还需客户补充」三组。只使用笔记里出现的事实，未指定负责人时写「待确认」。只输出文字，不操作画布或分享设置。',
    body: `## 只想结束带看

点击右上角「演示中」交出演示权。若之前开启过客户演示，客户仍可通过有效链接查看画布和留言。需要收集后续意见时，可以暂时保留这个入口。

## 希望已发出的链接失效

1. 在电脑上打开当时分享的那张画布。
2. 打开左侧「分享发布」，选择「关闭客户演示」。
3. 确认画布无误后，点击弹窗中的「关闭演示」。成功后，已发出的客户演示链接立即失效，已有客户评论会保留。

没有看到关闭选项时，先核对画布和当前分享状态。不要为了测试而点「复制客户演示链接」，这会开启客户演示。

## 还想整理这轮反馈

可以把评审笔记和上面的提示词交给灵感 Agent，整理出后续修改清单。链接访问权限仍需在「分享发布」里管理。`,
  },
];

for (const { lesson, ...story } of stories) {
  const course = catalog.find(entry => entry.id === lesson);
  assert.ok(course && /^\/app\/practice\/[a-z0-9-]+\/[a-z0-9-]+$/.test(course.path), lesson);
  const data = { ...story, practicePath: course.path, practiceTitle: course.title };
  let exists = false;
  for (const status of ['draft', 'published']) {
    for (const key of ['slug', 'title']) {
      const list = await call('list_article', { status, filters: { [key]: { $eq: data[key] } }, pageSize: 1 });
      if (list.results.length) exists = true;
    }
  }
  if (exists) {
    console.log('保留已有内容', data.slug);
    continue;
  }
  const result = await call('create_article', { data });
  const documentId = result.data?.documentId || result.documentId;
  assert.ok(documentId, '创建后未获得文档标识');
  const { data: saved } = await call('get_article', { documentId, status: 'draft' });
  assert.equal(saved.status, 'draft');
  assert.equal(saved.publishedAt, null);
  for (const [field, value] of Object.entries(data)) assert.equal(saved[field], value, data.slug + ' ' + field);
  console.log('已回读草稿', data.section, data.slug, saved.title);
}
