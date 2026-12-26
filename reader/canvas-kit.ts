import JSZip from 'jszip';
import type { Lesson } from './data';

type AssetKind = 'image' | 'video' | 'model3d' | 'audio';
export type KitAsset = {
  label: string;
  type: AssetKind;
  url: string;
  poster?: string;
  layered?: boolean;
  studio?: boolean;
  citrus?: boolean;
};

type Mode = 'image' | 'frames' | 'edit' | 'agent' | 'manual';
export type Kit = {
  title: string;
  mode: Mode;
  sources: KitAsset[];
  examples: KitAsset[];
  prompt: string;
  tip: string;
  narration?: string;
  frameSize?: '1280x720' | '720x1280';
  notes?: { name: string; content: string }[];
};

const media = (name: string) => '/learn/media/' + name;
const extra = (name: string) => '/learn/kits/' + name;
const image = (label: string, name: string): KitAsset => ({
  label,
  type: 'image',
  url: media(name + '.jpg'),
});
const bloom: KitAsset = { ...image('花展海报', 'wn-layer-bloom-poster'), layered: true };
const flower: KitAsset = { label: '透明花朵', type: 'image', url: extra('poppy.png') };
const coffee: KitAsset = {
  type: 'video',
  label: '原片 · 晨光',
  url: media('lesson02-video.mp4'),
  poster: media('lesson02-frame-start.jpg'),
};
const evening: KitAsset = {
  type: 'video',
  label: '成片 · 雨夜',
  url: media('lesson05-video-edit.mp4'),
  poster: media('lesson05-video-edit-poster.jpg'),
};
const room: KitAsset = { label: '客厅', type: 'image', url: extra('lesson03-ref-scene.jpg') };
const speaker = image('音箱产品照', 'lesson03-ref-subject');
const speakerScene = image('客厅主图', 'lesson03-result');
const lamp = image('台灯效果图', 'lesson07-render');
const terrace = image('露台花瓶', 'wn1-poppy-terrace');

// 关联到稳定的课程、步骤标识，以便课程调整顺序后仍取到对应示例。
// 教学片里出现的是咖啡杯，因此本练习包的指令按实际的拍摄对象编写。
export function kitFor(lesson: Lesson, video?: string): Kit | undefined {
  const prompt = (id: string) => lesson.steps.find((step) => step.id === id)?.prompt || '';
  switch (lesson.id) {
    case 'whatsnew-seedance-video-edit':
      if (video === media('latte-after.mp4') || lesson.video === media('latte-after.mp4')) {
        return {
          title: '给拉花短片换背景',
          mode: 'edit',
          sources: [
            {
              type: 'video',
              label: '拉花原片',
              url: media('latte-before.mp4'),
              poster: media('latte-before.jpg'),
            },
          ],
          examples: [
            {
              type: 'video',
              label: '改后效果',
              url: media('latte-after.mp4'),
              poster: media('latte-after.jpg'),
            },
          ],
          prompt: prompt('wn3-write-edit-prompt'),
          tip: '原片接到视频节点，选择 Seedance 2.5 的「改视频」。只换背景，检查手指和奶泡的运动是否连贯。',
        };
      }
      return {
        title: '让晨光变成雨夜',
        mode: 'edit',
        sources: [coffee],
        examples: [evening],
        prompt:
          '保持黑色咖啡杯的位置、蒸汽和镜头运动不变，把周围环境换成雨夜的木质咖啡馆，暖色灯光映在杯沿，玻璃上有雨滴和远处的霓虹散景。',
        tip: '原片接到视频节点，选择 Seedance 2.5 的「改视频」。试着只改天气，检查杯沿是否跳动。',
      };
    case 'basics-video-edit-audio':
      return {
        title: '为雨夜咖啡馆配音',
        mode: 'edit',
        sources: [coffee],
        examples: [
          { ...evening, label: '雨夜画面 · 无声' },
          { type: 'audio', label: '完整旁白', url: extra('lesson05-narration.mp3') },
          { type: 'audio', label: '钢琴曲 · 来自拉花片', url: extra('latte-piano.mp3') },
          { ...evening, label: '有声广告 · 短句版', url: extra('coffee-ad.mp4') },
        ],
        prompt: prompt('write-edit-prompt'),
        narration: prompt('write-audio-script'),
        tip: '先改视频，再独立配音。别把旁白连到「改视频」节点。学院样片去掉「雨夜推门而入」，旁白入点 0.50 秒，钢琴音量 40%。',
      };
    case 'basics-video-frames':
      return {
        title: '用首尾帧控制镜头',
        mode: 'frames',
        frameSize: '1280x720',
        sources: [image('首帧 · 远景', 'lesson02-frame-start'), image('尾帧 · 近景', 'lesson02-frame-end')],
        examples: [{ ...coffee, label: '运镜示例' }],
        prompt: prompt('write-video-prompt'),
        tip: '先接广角，再把特写接到同一个视频节点。只留这两张输入图。选 Seedance 2.5，检查横向 16:9、720p、5 秒、无声及报价。',
      };
    case 'basics-image-i2i':
      return {
        title: '猫咖两张宣传图',
        mode: 'image',
        sources: [image('原图 · 日光', 'lesson01-t2i')],
        examples: [image('白窗试稿 · 不接入', 'lesson01-t2i-basic'),image('落日样片', 'lesson01-i2i')],
        prompt: prompt('run-i2i'),
        tip: '只接木窗午后，保留白窗试稿作对照。先看输入缩略图，再写换光指令。要下载可编辑的双张橱窗稿，请到第 17 步。',
      };
    case 'basics-prompt-models':
      return {
        title: '比较两款香水主图',
        mode: 'image',
        sources: [],
        examples: [
          image('A · Seedream 5.0 Flash', 'lesson02-style-v1'),
          { label: 'B · Seedream 5.5', type: 'image', url: extra('lesson02-seedream-55.png') },
        ],
        prompt: prompt('prompt-perfume'),
        tip: '新建图片节点，用同一提示词和比例选两款模型，比较瓶盖材质、玻璃折射和画面留白。',
      };
    case 'basics-multi-ref':
      return {
        title: '把产品放进真实场景',
        mode: 'image',
        sources: [speaker, room],
        examples: [
          speakerScene,
          { label: '听见日常 · 海报', type: 'image', url: extra('lesson03-speaker-poster.png') },
        ],
        prompt: prompt('write-mention-prompt'),
        tip: '先接产品照，再接客厅照。检查 @image1 和 @image2 与素材顺序是否一致。',
      };
    case 'basics-inspire-agent':
      return {
        title: '音箱的商品提案',
        mode: 'agent',
        sources: [speaker, room],
        examples: [
          speakerScene,
          { type: 'image', label: '午后阅读', url: extra('lesson06-reading.png') },
          { type: 'image', label: '双人晚餐', url: extra('lesson06-dinner.png') },
        ],
        prompt:
          '为鼠尾草绿音箱写一版午后阅读的商品文案。新建一个「音箱商品文案」文本节点，写入 10 字以内的标题和 50 字以内的正文。只写文案，不运行生成任务。',
        tip: '从 @ 列表选择对应素材。把「午后阅读」换成「双人晚餐」时，也检查布光插件的场景词。先核对手动确认和计费提示。',
      };
    case 'whatsnew-agent-v2':
      return {
        title: '从一张海报延展物料',
        mode: 'agent',
        sources: [bloom],
        examples: [],
        prompt:
          '请参考这张植物展海报，规划 16:9 官网横幅和 9:16 手机开屏各一张。保留虞美人和品牌蓝，横幅右侧给标题留白。先列清单，不执行生成。',
        tip: '在输入框下方切到「手动确认」，从 @ 候选列表选择花展海报，看到素材标签后再核对指令。对话本身仍可能计费。',
      };
    case 'whatsnew-transparent-png':
      return {
        title: '让透明素材融入场景',
        mode: 'image',
        sources: [flower],
        examples: [terrace],
        prompt: prompt('wn6-compose-prompt'),
        tip: '下载透明 PNG 作为上游图片，给花朵换一个新环境，放大检查花瓣边缘。',
      };
    case 'whatsnew-layer-split':
      return {
        title: '从海报里提取主体',
        mode: 'image',
        sources: [flower],
        examples: [terrace],
        prompt: prompt('wn1-write-prompt'),
        tip: '练习包已备好从海报中提取的花朵。将透明图连到下游图片节点，试换场景。生成后核对花瓣形状，要求严格一致时直接用透明原件排版。',
      };
    case 'whatsnew-3d-parts-recolor':
      return {
        title: '台灯拆件与改色',
        mode: 'manual',
        sources: [
          {
            label: '台灯模型',
            type: 'model3d',
            url: extra('lamp-studio.glb'),
            poster: '/learn/media/lamp-parts.png',
          },
        ],
        examples: [
          {
            label: 'A 版 · 暖白灯罩',
            type: 'model3d',
            url: extra('lamp-warm.glb'),
            poster: '/learn/media/lamp-warm.png',
          },
          {
            label: 'B 版 · 烟灰灯罩',
            type: 'model3d',
            url: extra('lamp-smoke.glb'),
            poster: '/learn/media/lamp-smoke.png',
          },
          { label: '配色提案', type: 'image', url: extra('lamp-comparison.png') },
        ],
        prompt:
          '在全屏视图拖动「炸开」，点外灯罩或零件 4。只改这一件，保持底座和灯柱原色，在同一角度比较两版。',
        tip: '模型已拆成五件，校正了侧面朝向。练习包提供两版 GLB 和一张参考提案。',
      };
    case 'whatsnew-image-editor':
      return {
        title: '重新编辑花展海报',
        mode: 'manual',
        sources: [bloom, flower],
        examples: [],
        prompt: '在「图片编辑」中选中花朵，降低饱和度。把展期改为新的日期，检查标题和花瓣有没有互相遮挡。',
        tip: '图片下载提供平面稿和透明花朵。课程画布与管理员可导入的 ZIP 中保留了 8 个独立图层。',
      };
    case 'whatsnew-toolbar-custom':
      return {
        title: '给图片节点整理工具栏',
        mode: 'manual',
        sources: [
          lamp,
          image('木窗落日', 'lesson01-i2i'),
          { label: '暖光台灯', type: 'model3d', url: extra('lamp-warm.glb'), poster: media('lamp-warm.png') },
          { label: '咖啡馆拉花', type: 'video', url: media('latte-after.mp4'), poster: media('latte-after.jpg') },
        ],
        examples: [{ label: '尾帧原图', type: 'image', url: extra('toolbar-latte.png') },
          { label: '菜单方图', type: 'image', url: extra('toolbar-cover.png') }],
        prompt: '选台灯图，在自定义工具栏里只留图片编辑。换到落日图核对。选拉花短片提取尾帧，在更多里找回裁剪。',
        tip: '尾帧 1280 × 720。方框向右移，左边留出 410 像素，交付 720 × 720 的方图。工具栏偏好不会装进画布。',
      };
    case 'design-sketch-board':
      return {
        title: '从线稿到产品图',
        mode: 'image',
        sources: [image('台灯线稿', 'lesson07-sketch')],
        examples: [lamp],
        prompt: prompt('write-sketch-prompt'),
        tip: '用台灯线稿接出图片，确认缩略图和横向 4:3。放大检查接头和底盘，再从同一张线稿另接一版，先只换灯罩材质。',
      };
    case 'design-inpaint-refine':
      return {
        title: '窗边早餐 · 把水瓶换成白色郁金香',
        mode: 'image',
        sources: [image('早餐原片', 'lesson08-before')],
        examples: [{label:'画板示意 · 红框和蓝色套索',type:'image',url:extra('tulip-notes.png')},image('白花样片 · 仅供对照', 'lesson08-after')],
        prompt: prompt('write-inpaint-prompt'),
        tip: '原片已接到空图片节点。要分开标出水瓶和长影，选中原片点画板。红蓝标注是独立示例，不会连到图片节点。普通画布生成前请核价。',
      };
    case 'design-color-hd':
      return {
        title: '美术馆 · 阴天官网稿和夕阳邀请函',
        mode: 'image',
        sources: [image('建筑原片', 'lesson09-raw')],
        examples: [{label:'官网调色 · PNG 实稿',type:'image',url:extra('facade-door.png')},image('邀请函 · 夕阳固定样片','lesson09-graded')],
        prompt: prompt('write-grade-prompt'),
        tip: '原片已接出图片。两份示例均为平面图。要继续调整参数，请在课堂交付页下载画布 ZIP。主站普通画布的高清操作可能直接发起任务。',
      };
    case 'design-image-layers':
      return {
        title: '从客厅切换到影棚',
        mode: 'image',
        sources: [speakerScene],
        examples: [
          image('影棚参考', 'lesson10-recomp'),
          { label: '音箱排版初稿', url: extra('studio-start.png'), type: 'image', studio: true },
        ],
        prompt: prompt('write-recomp-prompt'),
        tip: '客厅主图接出图片，结果仍是平面图。排版初稿是另一份手工练习稿。管理员导入整个压缩包后，在电脑端可编辑画布中双击初稿。也可以直接用学院的本机编辑器。请保留原包，缺少素材会丢失图层。',
      };
    case 'design-poster-layout':
      return {
        title: '为香水主图排版',
        mode: 'image',
        sources: [image('香水底图', 'lesson02-style-v2')],
        examples: [
          image('固定样片 · 检查木盖', 'lesson11-poster'),
          image('套版用浅色底图', 'lesson02-style-v1'),
          { label: '暖纸左栏 · 可编辑稿', type: 'image', url: extra('citrus-paper.png'), citrus: true },
        ],
        prompt: prompt('write-poster-prompt'),
        tip: '原提示词要求文字排在上方，样片挡住了木盖。对照手工侧栏稿，试着改写位置。管理员整包导入后，可在电脑端的可编辑画布上双击「暖纸左栏 · 可编辑稿」改字。整包里的图片都要保留，缺少底图会丢失文字层。也可以在学院试排或下载素材。',
      };
  }
}

type KitFile = (url: string) => Promise<Uint8Array>;
const loadFile: KitFile = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw Error('素材下载失败');
  return new Uint8Array(await res.arrayBuffer());
};
const assetName = (url: string) => 'assets/' + url.slice(url.lastIndexOf('/') + 1);

type NodeType = AssetKind | 'text';
interface WorkflowNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: {
    name: string;
    content: string;
    prompt: string;
    status: 'idle';
    origin: 'uploaded' | 'manual';
    poster?: string;
    posterDoc?: object;
    model?: string;
    params?: object;
  };
}

// 与主站 canvasZip.mjs 的 version 1 格式一致。README 为普通用户提供离线练习说明。
// 导入后只预置素材和待执行节点。参考结果独立陈列，修改提示词不会冒充已生成新作品。
export async function kitArchive(kit: Kit, load: KitFile = loadFile) {
  const zip = new JSZip();
  const urls = new Set<string>();
  const nodes: WorkflowNode[] = [];
  const edges: { id: string; source: string; target: string }[] = [];
  async function loadProject(file: string) {
    const bytes = await load(extra(file));
    if (!bytes.length) throw Error('素材为空');
    try {
      const doc = JSON.parse(new TextDecoder().decode(bytes));
      if (doc?.version === 1 && doc.base?.src && Array.isArray(doc.layers) && doc.layers.length) return doc;
    } catch {
      // Report a missing or corrupt layered project in the learner's language.
    }
    throw Error('练习包的分层稿损坏，请重新下载');
  }
  const hasLayers = kit.sources.some((a) => a.layered);
  const posterDoc = hasLayers ? await loadProject('bloom.json') : undefined;
  const citrusDoc = kit.examples.some((a) => a.citrus)
    ? await loadProject('citrus-project.json')
    : undefined;
  const studioDoc = kit.examples.some((a) => a.studio)
    ? await loadProject('studio-project.json')
    : undefined;
  if (studioDoc)
    for (const layer of ['studio', 'shadow', 'speaker']) urls.add(extra('depth-' + layer + '.png'));
  if (hasLayers) {
    urls.add(extra('wn-bloom-bg.png'));
    urls.add(flower.url);
  }
  function assetNode(item: KitAsset, id: string, x: number, y: number) {
    urls.add(item.url);
    if (item.poster) urls.add(item.poster);
    nodes.push({
      id,
      type: item.type,
      position: { x, y },
      data: {
        name: item.label,
        content: assetName(item.url),
        prompt: '',
        origin: 'uploaded',
        status: 'idle',
        ...(item.poster ? { poster: assetName(item.poster) } : {}),
        ...(item.layered ? { posterDoc } : {}),
        ...(item.studio ? { posterDoc: studioDoc } : {}),
        ...(item.citrus ? { posterDoc: citrusDoc } : {}),
      },
    });
  }
  kit.sources.forEach((asset, i) => assetNode(asset, 'input-' + i, 60, 60 + 460 * i));
  const manual = kit.mode === 'manual' || kit.mode === 'agent';
  const video = kit.mode === 'frames' || kit.mode === 'edit';
  const x = kit.sources.length ? 590 : 60;
  nodes.push({
    id: 'exercise',
    type: manual ? 'text' : video ? 'video' : 'image',
    position: { x, y: kit.sources.length > 1 ? 250 : 60 },
    data: {
      name: kit.title,
      content: manual ? kit.prompt : '',
      prompt: manual ? '' : kit.prompt,
      origin: 'manual',
      status: 'idle',
      ...(video
        ? {
            model: 'doubao-seedance-2-5-260628',
            params:
              kit.mode === 'edit'
                ? { videoTaskType: 'edit' }
                : { duration: 5, size: kit.frameSize, audio: false },
          }
        : {}),
    },
  });
  if (!manual)
    kit.sources.forEach((_, i) => edges.push({ id: 'link-' + i, source: 'input-' + i, target: 'exercise' }));
  if (kit.narration)
    nodes.push({
      id: 'voice',
      type: 'audio',
      position: { x, y: 540 },
      data: { name: '旁白', content: '', prompt: kit.narration, origin: 'manual', status: 'idle' },
    });
  kit.examples.forEach((asset, i) => assetNode(asset, 'sample-' + i, x + 530, 60 + 460 * i));
  kit.notes?.forEach(({ name, content }, i) =>
    nodes.push({
      id: 'note-' + i,
      type: 'text',
      position: { x, y: (kit.sources.length > 1 ? 250 : 60) + 460 * (i + (kit.narration ? 2 : 1)) },
      data: { name, content, prompt: '', origin: 'manual', status: 'idle' },
    }),
  );
  zip.file(
    'canvas.json',
    JSON.stringify({ version: 1, title: kit.title, workflow: { nodes, edges } }, null, 2),
  );
  const describe = (asset: KitAsset) => asset.label + '  ' + assetName(asset.url);
  zip.file(
    'README.txt',
    [
      '灵感图谱 · ' + kit.title,
      '',
      '解压后将 assets 中的素材拖入主站画布。参考成片用于对照，实际生成以你在主站选用的模型和设置为准。',
      kit.tip,
      '',
      ...kit.sources.map(describe),
      ...kit.examples.map(describe),
      '',
      '练习内容',
      kit.prompt,
      ...(kit.notes?.flatMap((note) => ['', note.name, note.content]) || []),
      ...(kit.narration ? ['', '旁白', kit.narration] : []),
      '',
      '管理员可从头像菜单选择「导入画布 ZIP」，直接上传原压缩包。导入只创建副本，不自动运行生成。',
    ].join('\r\n'),
  );
  await Promise.all(
    [...urls].map(async (url) => {
      if (!/^\/learn\/(media|kits)\/[a-zA-Z0-9_-]+\.(jpg|png|mp4|mp3|glb)$/.test(url))
        throw Error('素材路径无效');
      const bytes = await load(url);
      if (!bytes.length) throw Error('素材为空');
      zip.file(assetName(url), bytes);
    }),
  );
  return zip.generateAsync({ type: 'uint8array' });
}
