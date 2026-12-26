import { bloomId, type Article, type Course, type Portal } from './data';

type Editorial = {
  id: string;
  name: string;
  goal: string;
  scene: string;
  step: number;
  before?: string;
  cover?: string;
  hint: string;
  review: string;
  promptTitle: string;
};
const media = '/learn/media/';
// These case notes are based on the product's public training examples. They never read Strapi drafts.
export const projects: Editorial[] = [
  {
    id: 'whatsnew-seedance-video-edit',
    name: '拉花不动，把清晨换成黄昏',
    scene: '影视广告',
    step: 6,
    before: 'latte-before.jpg',
    goal: '用灵感图谱里的 Seedance 2.5，把同一段六秒拉花镜头从水泥吧台搬到夕阳下的木质咖啡店。',
    hint: '我们先生成冷灰台面的原片，从它右侧接出视频节点，再输入保留动作和换背景的指令。状态条显示「改视频」后，选择 720p，时长和比例沿用原片。',
    review:
      '分别暂停在牛奶开始接触咖啡和收尾的时刻。对照手指、白色杯沿和奶缸朝向，再看新木纹上的投影是否自然。',
    promptTitle: '换掉咖啡吧台，保留拉花轨迹',
  },
  {
    id: bloomId,
    name: '花展改期，交一份能继续编辑的海报',
    goal: '客户把闭展日期从 5 月 24 日推到 31 日，还想试试黑白花朵。保留蓝色字标，交付整版海报、透明花朵和分层稿。',
    scene: '品牌海报',
    step: 6,
    before: 'bloom-original.png',
    cover: 'bloom-finished.png',
    hint: '在图片编辑器里，只选中花朵，把饱和度降至 −100。点「完成」，选「展期」，在排版模式双击日期，改到 05.31。切回花朵后提取「当前效果」。',
    review:
      '确认日期变了，蓝色标题没变，透明花朵没有米色底。要留给同事继续改，下载分层 PSD，再检查展期文字能否选中。',
    promptTitle: '',
  },
  {
    id: 'whatsnew-3d-parts-recolor',
    name: '一盏台灯的两版配色，怎样只换灯罩？',
    scene: '产品设计',
    step: 5,
    before: 'lamp-warm.png',
    cover: 'lamp-smoke.png',
    goal: '客户保留了黄铜色灯柱和银灰底座。只替换外灯罩的颜色，给出一张暖白和烟灰的同角度对比图。',
    hint: '把已拆件模型展开，选择零件 4。给 A 版选暖白，给 B 版选烟灰，两边的不透明度都设为 100%。合拢台灯，点「并排看」。',
    review: '从顶盖、灯柱和底座判断是否选错零件。交付前先下载并排对比图，再单独下载需要继续调整的 GLB。',
    promptTitle: '',
  },
  {
    id: 'basics-video-edit-audio',
    name: '一杯咖啡的雨夜广告',
    scene: '影视广告',
    step: 6,
    before: 'lesson02-frame-start.jpg',
    goal: '用同一个环绕镜头拍出两种时间感，再给五秒的画面配一句旁白。',
    hint: '锁定杯柄和运镜，把窗光换成暖灯。雨夜镜头只有 5.04 秒，完整旁白却有 5.26 秒。试着去掉「雨夜推门而入」，等半秒再让人声进来。',
    review: '先看杯柄是否跳动。再听有声样片，留意「慢了下来」之后，钢琴声还能陪伴画面多久。',
    promptTitle: '从清晨窗光切换到雨夜',
  },
  {
    id: 'basics-inspire-agent',
    name: '一台音箱，两种日常',
    scene: '电商设计',
    step: 3,
    before: 'lesson03-ref-subject.jpg',
    cover: 'speaker-reading.jpg',
    goal: '让顾客想象音箱摆在自己家里的样子。午后搭配一本书，晚餐换成两个人的餐桌。',
    hint: '把场景、字数和写入位置都交代给灵感 Agent。打开提案工作台，为午后阅读和双人晚餐各写一句标题。套用布光提示词后，核对桌上的物件和光线。',
    review:
      '依次预演两版，看看哪处细节能和标题呼应。用 PNG 给同事看构图，画布包保留文案和布光提示词，便于继续改。',
    promptTitle: '把音箱商品文案放进新文本节点',
  },
  {
    id: 'whatsnew-agent-v2',
    name: '花展海报怎么铺满横竖两块屏幕',
    scene: '品牌海报',
    step: 8,
    before: 'wn-layer-bloom-poster.jpg',
    cover: 'agent-bloom.jpg',
    goal: '让官网访客和第一次打开手机应用的观众，认出这是同一场花展。先用两块示意图核对构图，保留花朵、品牌蓝和标题空间。',
    hint: '先切到手动确认，从 @ 列表点选海报。输入两个版位和留白要求。只要一份构图清单，先别生成图片。复制文字后仍需重新选中节点。',
    review:
      '右侧要能装下标题，窄屏不要切掉花瓣。核对引用标签和两种比例，再把检查单交给制作同事。这里的构图是本机排版示意。',
    promptTitle: '请灵感 Agent 先列两个版位的构图清单',
  },
  {
    id: 'basics-multi-ref',
    name: '让音箱自然融入客厅',
    scene: '电商设计',
    step: 7,
    before: 'lesson03-ref-subject.jpg',
    goal: '把产品参考图和场景图放在同一个画面里，保留音箱的颜色、织物细节和轮廓。',
    hint: '把音箱接在第一个参考位，场景接到第二个。用素材名分别说明谁提供主体、谁提供空间与光线。',
    review: '放大底座，检查接触阴影有没有和台面分离。对照原图检查按键数量与位置。',
    promptTitle: '让产品落在真实台面上',
  },
  {
    id: 'whatsnew-layer-split',
    name: '花展海报里的第二个春天',
    scene: '品牌海报',
    step: 7,
    before: 'wn-layer-bloom-poster.jpg',
    cover: 'wn1-poppy-terrace.jpg',
    goal: '把花展海报里的虞美人取出来，一份融入露台广告，一份留给邀请卡。',
    hint: '先拆出花朵图层，检查花瓣缝隙中是否残留字形。把花朵独立连到图片节点，确定新背景再调光。',
    review: '露台样片里的花瓣已经变了。客户需要完全相同的轮廓时，换用透明原件直接排版。',
    promptTitle: '海报主花延展到露台场景',
  },
  {
    id: 'design-color-hd',
    name: '保留立面细节的建筑调色',
    scene: '建筑空间',
    step: 8,
    before: 'lesson09-raw.jpg',
    goal: '美术馆官网要保留阴天的光，展览邀请函希望玻璃映出落日。先分清两份稿。',
    hint: '官网稿先退一点蓝，再给门洞提亮。邀请函从原片接出另一张图片，单独描述夕阳落点。',
    review: '两份样片都是 1280 × 960。看玻璃反光、窗框和树枝，再核对印刷尺寸。',
    promptTitle: '让夕阳落在美术馆的窗上',
  },
  {
    id: 'basics-image-i2i',
    name: '猫咖橱窗，午后和落日各一张',
    scene: '商业摄影',
    step: 15,
    before: 'lesson01-t2i.jpg',
    goal: '猫咖要两张同一扇木窗的照片。换掉午后的光，让顾客从蜷起的前爪认出同一只橘猫。',
    hint: '先选木窗午后作为主图，再从右侧加号接出图片。核对缩略图，写出要保留的细节和光线变化。',
    review: '把两张样片排成竖版。试试放大局部，看看窗闩和毯边还在不在画面里。',
    promptTitle: '午后窗光变成金色晚霞',
  },
  {
    id: 'design-sketch-board',
    name: '从产品草图到材质提案',
    scene: '产品设计',
    step: 8,
    before: 'lesson07-sketch.jpg',
    goal: '用一张 4:3 台灯线稿和金色样片检查结构，再为下一版选材，交付一页提案。',
    hint: '从线稿接出图片，确认缩略图，再指定灯罩与底盘材质。让画幅和线稿一致。打开上游对比，重点看灯杆接头和底盘落点。',
    review: '点五处编号核对轮廓。给下一版选一种新材质，在提案上标明待试样，保留原始线稿，方便团队接手。',
    promptTitle: '用线稿引导金属材质渲染',
  },
  {
    id: 'design-poster-layout',
    name: '晨光柑橘，给木盖留点空间',
    scene: '品牌海报',
    step: 8,
    before: 'lesson02-style-v2.jpg',
    goal: '原片的木盖贴近上沿。把四组文字收在一侧，让人一眼认出瓶型，也能读清容量。',
    hint: '先看教学样片，找出木盖被挡住的地方。再从干净底图开始，用暖纸左栏或深棕右栏托住文字。',
    review:
      '缩小后检查主标题和瓶型，再放大核对香调、容量与浓度。下载分层稿，把字体和换行也留给接手的人核对。',
    promptTitle: '检验「上方留白」的香水海报提示词',
  },
  {
    id: 'basics-video-frames',
    name: '两张静帧做出环绕镜头',
    scene: '影视广告',
    step: 8,
    before: 'lesson02-frame-start.jpg',
    goal: '从窗边的桌面缓缓推进，最后把视线留给杯口升起的热气。',
    hint: '选用支持首尾帧的模型，先接晨光广角，再接环绕特写。写清镜头路线、速度和蒸汽的方向。',
    review: '逐帧看杯口宽度和杯柄方向，再看蒸汽在哪一刻出画。取出视频真正的尾帧，作为下一镜的开头。',
    promptTitle: '从广角环绕推到产品特写',
  },
  {
    id: 'design-inpaint-refine',
    name: '水瓶换成郁金香，旧影也要换',
    scene: '商业摄影',
    step: 7,
    before: 'lesson08-before.jpg',
    goal: '给咖啡馆做一张窗边早餐图。水瓶换成白色郁金香，保留拉花和可颂。',
    hint: '点瓶盖试一次魔棒，再用矩形框水瓶，用套索圈右下投影。对照两张课件，观察旧反光和木纹。',
    review: '水瓶底下的亮斑还在吗？放大看白陶瓶的接触影，核对杯口和拉花。',
    promptTitle: '局部重绘时处理接触阴影',
  },
  {
    id: 'design-image-layers',
    name: '让音箱站在标题前面',
    scene: '电商设计',
    step: 7,
    before: 'lesson03-result.jpg',
    goal: '给同一款音箱做一张影棚广告。第一眼看清产品，第二眼读清中文标题。',
    hint: '用客厅主图接出图片，检查固定样片的顶盖与网孔。再打开学院准备的分层稿，把 ECHO 下移一层。',
    review: '银顶前面还有大字吗？试着隐藏投影，看看产品还像不像放在展台上。交稿前用核准的产品图确认细节。',
    promptTitle: '锁定产品外观重组场景',
  },
  {
    id: 'basics-prompt-models',
    name: '同一瓶香水，正面还是侧光？',
    scene: '产品设计',
    step: 2,
    cover: 'citrus-proof.jpg',
    goal: '先为商品页选正面主图，再给侧光广告挑一张能看清瓶身厚度的照片。',
    hint: '两款模型共用下方的棚拍提示词。并排放大检查瓶盖木纹，再用差异叠加看瓶肩角度与投影。对照客户需求，选出一张主图。',
    review: '写一句审稿意见。导出选稿单给团队看，交付包只带选定的成片、所需插画和清单。',
    promptTitle: '磨砂玻璃香水的棚拍布光',
  },
  {
    id: 'whatsnew-transparent-png',
    name: '为花朵制作透明背景素材',
    cover: 'bloom-invite.jpg',
    scene: '品牌海报',
    step: 4,
    goal: '让一朵红花可以反复用于封面、卡片和包装。',
    hint: '只描述单个主体的轮廓、纹理和完整度。不要同时要求桌面、墙面或复杂阴影。',
    review: '分别放在黑底与白底上检查边缘，避免只在一种背景下看起来干净。',
    promptTitle: '用透明背景生成单朵虞美人',
  },
];
export type Piece = {
  slug: string;
  title: string;
  summary: string;
  href: string;
  cover: string;
  video: string;
  scene: string;
  kind: string;
  prompt: string;
  course?: Course;
  article?: Article;
  plan?: Editorial;
  // A migrated sample keeps its practice renderer, without carrying local editorial copy.
  exampleId?: string;
  before?: string;
  step?: number;
};
export const sceneFor = (c: Course) =>
  c.article?.scenario ||
  projects.find((p) => p.id === c.lesson?.id)?.scene ||
  (
    {
      'whatsnew-seedance-video-edit': '影视广告',
      'whatsnew-3d-parts-recolor': '产品设计',
      'whatsnew-image-editor': '品牌海报',
      'basics-inspire-agent': '电商设计',
    } as Record<string, string>
  )[c.id] ||
  '画布基础';
const variations: [string, string, number, string, string, string][] = [
  [
    'basics-image-i2i',
    '窗边静物的清晨侧光',
    9,
    '光影',
    '一只橘猫趴在木质窗台，清晨柔光从画面右侧透入，猫毛边缘有一圈细微逆光，窗外绿叶虚化，阴影处保留毛发细节。',
    '先替换主体，再按原图窗户位置改光源方向。',
  ],
  [
    'basics-video-frames',
    '静止机位与缓慢升起的蒸汽',
    8,
    '运镜',
    '锁定机位和焦距，保持杯子与木桌静止。杯口细细的蒸汽向上盘旋，远处树影缓慢移动，单个连续镜头，无转场。',
    '只让蒸汽和远景发生变化，适合安静的开场。',
  ],
  [
    'design-color-hd',
    '雨后建筑的蓝调时刻',
    8,
    '光影',
    '保留建筑体块与所有门窗位置。蓝调时刻，天空从浅蓝渐变到深蓝，室内透出低饱和暖光，雨后地面有细碎倒影，保持立面线条笔直。',
    '保留建筑结构。根据场地把雨后地面替换为石材或草地。',
  ],
  [
    'basics-video-edit-audio',
    '五秒雨夜广告旁白',
    12,
    '配音',
    '雨夜推门而入，一杯手冲咖啡的温度，让城市慢了下来。',
    '这版示例录音长约 5.26 秒。想留出片尾，可以直接从「一杯手冲咖啡」开始读。',
  ],
  ['basics-prompt-models', '香水瓶的扁平矢量图标', 8, '图片', '', '使用清晰的大色块，适合缩小后使用。'],
  [
    'whatsnew-seedance-video-edit',
    '只改背景，保留手部动作',
    5,
    '视频',
    '',
    '先描述不变项，再描述替换的环境和反光。',
  ],
  [
    'basics-video-frames',
    '沿桌面低机位横移',
    9,
    '运镜',
    '镜头与桌面平行，从左向右匀速滑动，咖啡杯始终留在画面中心，背景有轻微视差，杯子自身不转动，结尾缓缓停下。',
    '控制一个方向的运动，删除其他推拉或旋转要求。',
  ],
  [
    'basics-multi-ref',
    '棚拍音箱的柔和侧逆光',
    7,
    '光影',
    '保留音箱的按键、网罩、底座与原色。用大面积柔光箱从左后方打光，正面微弱补光，台面留下柔和的接触阴影，背景从浅灰过渡到白色。',
    '适合需要强调织物纹理的产品。',
  ],
];
function sampled(c: Course, step: number) {
  return c.lesson?.steps[step - 1]?.prompt || '';
}

function localImage(value: unknown): string {
  return typeof value === 'string' && /^\/(?:learn|uploads)\/[\w./-]+$/.test(value) && !value.includes('..') ? value : '';
}

export function pieces(portal: Portal, section: 'cases' | 'prompts'): Piece[] {
  const isPrompt = section === 'prompts';
  const href = (slug: string) => '/' + section + '/' + slug;
  const published: Piece[] = [];
  const seen = new Set<string>();
  for (const a of portal.articles) {
    if (a.section !== section) continue;
    const info = a.readerData?.kind === 'piece' ? a.readerData : undefined;
    // Case and prompt share a permalink suffix, but Strapi UIDs are globally unique.
    const slug = typeof info?.id === 'string' && /^[a-z0-9-]+$/.test(info.id) ? info.id : a.slug;
    if (seen.has(slug)) continue;
    seen.add(slug);
    const course = (a.practicePath && portal.courses.find((c) => c.lesson?.path === a.practicePath)) ||
      portal.courses.find((c) => c.id === info?.lessonId);
    const exampleId = course && info && slug === 'sample-' + course.id ? course.id : undefined;
    const step = info?.step;
    published.push({
      slug,
      title: a.title,
      summary: a.summary,
      scene: a.scenario || a.category || '其他',
      kind: (typeof info?.type === 'string' && info.type) || a.category || a.scenario || '其他',
      prompt: a.prompt || '',
      article: a,
      href: info ? href(slug) : a.href,
      cover: a.cover || localImage(info?.cover) || course?.cover || '',
      before: localImage(info?.before) || undefined,
      video: a.video || (exampleId && course?.lesson?.video) || '',
      step: Number.isInteger(step) && step > 0 && course?.lesson?.steps[step - 1] ? step : undefined,
      course,
      exampleId,
    });
  }
  if (portal.review) return published;
  const local: Piece[] = [];
  for (const p of projects) {
    if (isPrompt && !p.promptTitle) continue;
    const course = portal.courses.find((c) => c.id === p.id);
    if (!course) continue;
    const slug = 'sample-' + p.id;
    local.push({
      slug,
      title: isPrompt ? p.promptTitle : p.name,
      summary: isPrompt ? p.hint : p.goal,
      href: href(slug),
      scene: p.scene,
      kind: p.id.includes('agent')
        ? '灵感 Agent'
        : p.id === 'basics-video-frames'
          ? '运镜'
          : course.video
            ? '视频'
            : '图片',
      cover:
        !isPrompt && p.id === 'design-poster-layout'
          ? '/learn/kits/citrus-paper.png'
          : isPrompt && p.id === 'design-poster-layout'
            ? media + 'lesson11-poster.jpg'
            : !isPrompt && p.id === 'design-image-layers'
              ? '/learn/kits/studio-end.png'
              : isPrompt && p.id === 'basics-prompt-models'
                ? media + 'lesson02-style-v1.jpg'
                : p.cover
                  ? media + p.cover
                  : course.cover,
      video: course.lesson?.video || '',
      course,
      plan: p,
      step: p.step,
      before: p.before && media + p.before,
      prompt: sampled(course, p.step),
    });
  }
  if (isPrompt)
    for (const [id, title, step, kind, prompt, summary] of variations) {
      const course = portal.courses.find((c) => c.id === id);
      if (!course) continue;
      const slug = 'tip-' + id + '-' + step;
      local.push({
        slug,
        title,
        step,
        kind,
        scene: sceneFor(course),
        course,
        href: href(slug),
        summary,
        prompt: prompt || sampled(course, step),
        video: '',
        cover: course.lesson?.steps[step - 1]?.image || course.cover,
      });
    }
  const product: Piece = {
    slug: 'dusk-coffee',
    title: isPrompt ? '百叶窗光下的咖啡罐' : 'DUSK · 日落前的咖啡主图',
    href: href('dusk-coffee'),
    cover: media + 'dusk.png',
    scene: '电商设计',
    kind: '图片',
    video: '',
    summary: isPrompt
      ? '替换罐身主色、包装形态和品牌名，保留光线方向与材质描述。'
      : '在灵感图谱用一段文字制作一张产品图。让百叶窗投影交代时间，三粒咖啡豆交代商品类别，给标签留出正面光。',
    prompt:
      '静物广告摄影，一只珊瑚红色的哑光咖啡豆圆罐，正面印刷大号奶油色单词 DUSK 和小小的太阳图形。浅米色石灰岩台面，午后斜光投下百叶窗的影子，三颗咖啡豆散落在前景，背景为蜜杏色，留白充足，85mm 胶片质感，精致纸标与金属细节。',
  };
  local.splice(1, 0, product);
  return [
    ...published,
    ...local.filter((p) => !published.some((a) => a.slug === p.slug || a.title === p.title)),
  ];
}
