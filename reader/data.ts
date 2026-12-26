import { applyLesson, labSteps, normalizeArticle, reviewToken } from './managed';
import { toolbarId, toolbarGuide, toolbarTitle } from './toolbar-model';
import {catId,catGuide,catTitle} from './cat-model';
import {facadeId,pixelTitle,facadeGuide} from './facade-model';
import {tulipId,tulipGuide,tulipTitle} from './tulip';
import { citrusId } from './citrus-model';
import { citrusGuide, citrusTitle } from './citrus-guide';
import { depthId } from './depth-model';
import { depthGuide, depthTitle } from './depth-guide';
import { framesId, frameGuide } from './frames';
import { sketchId, sketchGuide } from './sketch';
import { isPetal } from './petal';
import { petalGuide } from './petal-guide';
import { proofId } from './proof';
import { agentBrief, examples, pitchRequest } from './agent-model';
export const pitchId = 'basics-inspire-agent';
export const agentId = 'whatsnew-agent-v2';

export const sections = [
  { key: 'academy', path: '/academy', title: '教程学院' },
  { key: 'paths', path: '/paths', title: '学习路径' },
  { key: 'cases', path: '/cases', title: '创作案例' },
  { key: 'prompts', path: '/prompts', title: '提示词库' },
  { key: 'updates', path: '/changelog', title: '产品动态' },
  { key: 'blog', path: '/blog', title: '官方博客' },
  { key: 'help', path: '/help', title: '帮助中心' },
  { key: 'faq', path: '/faq', title: '常见问题' },
];
export type Article = {
  demoVideo?: string;
  readerData?: Record<string, any>;
  reviewDate?: string;
  title: string;
  slug: string;
  section: string;
  summary: string;
  bodyHtml: string;
  bodyText: string;
  category: string;
  tags: string[];
  relatedSlugs: string[];
  publishedAt: string;
  href: string;
  cover: string;
  video: string;
  practicePath: string;
  practiceTitle: string;
  canvasPath: string;
  scenario: string;
  difficulty: string;
  prompt: string;
  chapters: { seconds: number; title: string; step?: number }[];
};
export type Step = {
  id: string;
  title: string;
  body: string;
  prompt?: string;
  image?: string;
  audio?: string;
  items?: { label: string; detail: string }[];
};
export type Lesson = {
  id: string;
  path: string;
  title: string;
  seriesId: string;
  group: string;
  subtitle: string;
  cover: string;
  video?: string;
  poster?: string;
  durationLabel: string;
  steps: Step[];
};
export type Course = {
  id: string;
  title: string;
  subtitle: string;
  group: string;
  href: string;
  cover: string;
  video: string;
  duration: string;
  lesson?: Lesson;
  recording?: Recording;
  article?: Article;
  tags: string[];
};
type Recording = { url: string; poster?: string; captions?: string; chapters: Article['chapters'] };
declare const __LECTURES__: Record<string, Recording>;
const recordings = typeof __LECTURES__ === 'undefined' ? {} : __LECTURES__;
export const lampId = 'whatsnew-3d-parts-recolor';
export const voiceId = 'basics-video-edit-audio';
export const referenceId = 'basics-multi-ref';
export const bloomId = 'whatsnew-image-editor';
export const bloomStart = '/learn/media/bloom-original.png';
export const bloomEnd = '/learn/media/bloom-finished.png';
export const bloomEditor = '/learn/image-editor/';
// Only these practice workspaces follow the same step numbers as the recording.
export const hasChapterDrill = (course: Course) =>
  isPetal(course.lesson?.id) ||
  (course.lesson?.id === toolbarId && !course.article?.video) ||
  (course.lesson?.id === catId && !course.article?.video) ||
  (course.lesson?.id === facadeId && !course.article?.video) ||
  (course.lesson?.id === tulipId && !course.article?.video) ||
  (course.lesson?.id === citrusId && !course.article?.video) ||
  (course.lesson?.id === depthId && !course.article?.video) ||
  (course.lesson?.id === framesId && !course.article?.video) ||
  course.lesson?.id === sketchId;
export const hasDrill = (course: Course) =>
  labSteps(course.article).length>0 ||
  course.video === latteVideo ||
  hasChapterDrill(course) ||
  course.lesson?.id === proofId ||
  course.lesson?.id === pitchId ||
  course.lesson?.id === agentId ||
  course.lesson?.id === voiceId ||
  course.lesson?.id === lampId ||
  course.lesson?.id === referenceId ||
  course.lesson?.id === bloomId;
export const isVideoCourse = (course: Course) => !!(course.video || course.recording);
export type Portal = {
  review?: boolean;
  articles: Article[];
  courses: Course[];
  offline: boolean;
};

const groups: Record<string, string> = {
  'tupu-whats-new': '最新功能',
  'tupu-basics': '创作入门',
  'tupu-commercial-design': '商业设计',
};
export const practiceURL = (path: string) => 'https://tupu.design' + path;
const shortTitles: Record<string, string> = {
  [catId]:catTitle,
  [facadeId]:pixelTitle,
  [tulipId]: tulipTitle,
  [citrusId]: citrusTitle,
  [depthId]: depthTitle,
  [framesId]: '从两张静帧到五秒咖啡镜头',
  [sketchId]: '从台灯草图到一页材质提案',
  'whatsnew-layer-split': '从海报取出花朵，延展一张邀请卡',
  'whatsnew-image-editor': '花展延期，给海报调色与改字',
  [proofId]: '两款模型，选一张香水主图',
  [agentId]: '灵感 Agent 的素材引用和手动确认',
  [pitchId]: '用灵感 Agent 做一页音箱提案',
  [toolbarId]: toolbarTitle,
  'whatsnew-transparent-png': '用透明 PNG 做一张换色邀请卡',
  'whatsnew-3d-parts-recolor': '3D 模型拆件与局部改色',
  'whatsnew-seedance-video-edit': '用 Seedance 2.5 给视频换背景',
};

export const latteId = 'whatsnew-seedance-video-edit';
export const latteVideo = '/learn/media/latte-after.mp4';
export const latteOriginal = '/learn/media/latte-before.mp4';
export const latteCover = '/learn/media/latte-after.jpg';
export const latteEdit =
  '保持原视频里的双手拉花动作、牛奶轨迹、白色杯子和运镜不变，把背景换成夕阳照进的日式胡桃木吧台。左侧木纹、窗影和散景，金色侧光掠过手指和奶缸，杯沿保留真实反光，浅景深。无文字。';

// 教学案例使用专门生成的配套画面。只匹配旧的示例文件，运营上传的新片始终优先。
export function withCourseMedia(lesson: Lesson): Lesson {
  if (lesson.id === toolbarId) return toolbarGuide(lesson);
  if (lesson.id === catId) return catGuide(lesson);
  if (lesson.id === facadeId) return facadeGuide(lesson);
  if (lesson.id === tulipId) return tulipGuide(lesson);
  if (lesson.id === citrusId) return citrusGuide(lesson);
  if (lesson.id === depthId) return depthGuide(lesson);
  if (lesson.id === framesId) return frameGuide(lesson);
  if (lesson.id === sketchId) return sketchGuide(lesson);
  if (isPetal(lesson.id)) return petalGuide(lesson);
  if (lesson.id === proofId) {
    const guide: Record<string,string> = {
          'create-image-node':
            '客户需要一张香水主图。双击画布空白处，新建图片节点。先想清楚展示正面磨砂质感，还是突出侧光下的瓶身厚度。',
          'prompt-perfume':
            '用材质、背景、光源和构图描述商品。两款模型共用下面这段话，固定构图比例，再看瓶盖木纹和玻璃透光的差别。',
          'models-pair':
            '打开图片模型菜单，启用多模型。到「字节跳动」找 Seedream 5.0 Flash 和 5.5，检查勾选后确定。普通画布会切到每款一张，原先的多张数量不再生效。',
          'generate-pair':
            '确认模型名称和比例再运行。相同比例未必得到相同像素尺寸。课程回放预置样片，普通画布会调用模型，先看预计费用。',
          'pick-main':
            '本课样片左边是 5.0 Flash 的正面柔光，右边是 5.5 的斜影。点节点下方的候选图就会切换显示和下载目标。看清瓶肩与投影，再点「设为主图」。只在历史相册翻看旧稿不会换主图。',
          'transparent-settings':
            '选定主图后仍要退出多模型。保留一个支持透明背景的模型并确定，再打开透明背景。找不到格式菜单时先检查模型，切换到 JPG 会关闭透明背景。',
          'generate-png':
            '用新提示词做一张橙片插画。切换到深底检查瓶盖和叶片边缘。透明 PNG 是独立插画，照片版还在历史里。',
          'generate-svg':
            '在「Tupu Image」选择 2.6 Flare，切到 SVG，核对透明开关再运行。下载矢量原件，放大检查橙片线条。',
          'generate-gif':
            '同一模型切到 GIF，检查帧数与每帧时长。示例共 9 帧，每帧 200 毫秒，循环一次 1.8 秒。更改演练参数仍会回放预置文件。',
          finish:
            '最后生成的是动图。要交照片时，回到历史相册，退出对比后单看目标版本，再下载或设为主图。需要一并交付多版原件，可去「历史素材」多选打包。',
        };
    return {
      ...lesson,
      steps: lesson.steps.map((s) =>
        guide[s.id]
          ? { ...s, body: guide[s.id], items: undefined, audio: s.audio }
          : s,
      ),
    };
  }
  if (lesson.id === agentId || lesson.id === pitchId) {
    const prep = lesson.id === agentId;
    const sections: Record<string, [string, string, string?]> = prep
      ? {
          'wn5-intro': [
            '给花展补两张图',
            '原稿只有一张竖版海报。需要做 16:9 官网横幅和 9:16 手机开屏。先准备一份让同事可以核对的构图清单。',
          ],
          'wn5-open-agent': [
            '从画布打开灵感 Agent',
            '先在画布右下角打开灵感 Agent。空白页中间的「开始」可以直接发出请求，想先设置生成方式时，先别点它。',
          ],
          'wn5-three-tiers': [
            '选档位，再检查生成方式',
            '标准、高级、旗舰是模型档位。切到高级后，输入框下方仍可能显示「自动生成」。',
          ],
          'wn5-receipt-orchestration': [
            '先切换到手动确认',
            '先选「手动确认」，再发消息或回答最后一题。此设置只控制节点自动生成，对话仍可能消耗金币、修改画布。实操里的「读懂回执」会演练部分完成和失败。',
          ],
          'wn5-expand-and-history': [
            '从标题找回本画布的讨论',
            '点面板顶部的对话标题。切换历史前先看有无运行中的任务。新建对话后，输入框里的草稿、引用和技能可能还在。',
          ],
          'wn5-prefill-demo': [
            '范文里的名字只是文字',
            '填入示范指令，看输入框里是否有素材标签。粘贴一段带 @ 名字的文字，不会自动绑定节点。',
          ],
          'wn5-prompt-craft': [
            '从候选列表引用素材',
            '输入 @，从列表里点选花展海报，或用上下键和回车确认。看到素材标签后检查名称。若名称很像，先改成开头就能区分的名字，再重新引用。',
          ],
          'wn5-summary': [
            '交代版位、保留项和顺序',
            '回到实操，对照素材标签、手动确认和两种尺寸，核对后下载检查单。主站若显示「失败 1/3」，先看是哪一步失败，保留已完成的成果。',
            agentBrief,
          ],
        }
      : {
          intro: [
            '一页提案讲清用途',
            '单品照用来核对旋钮和网孔。客厅照交代背景，合成主图展示摆放位置。这节课还要加上一幅使用场景和一段短文案。',
          ],
          'tidy-canvas': [
            '先整理三张素材',
            '在主站第六课整理画布，把单品、背景和主图放到能同时看到的位置。观察音箱的颜色和比例。',
          ],
          'launch-agent': [
            '填入需求，先改草稿',
            '点「填入文案需求」只会填进输入框。写清场景、标题和正文长度，再要求把文案放到一个新的文本节点。',
            pitchRequest('reading'),
          ],
          'agent-write-copy': [
            '检查新建的文本节点',
            '主站演练点发送后查看文案。「晚餐」会调出预置晚餐文案，其他写法调出阅读文案。学院可直接改写两版示例，各留一句能配合画面的话。',
          ],
          'skills-and-plugins': [
            '把布光要求存成插件',
            '在第六课保存练习插件，名字里别加空格。它只在当前标签页的演练画布使用。正文写清保持产品外形、光源方向和桌上道具。',
            examples.reading.light,
          ],
          'apply-plugin': [
            '套用后，核对下游图片',
            '套用插件后检查新节点。练习里「餐厅」也会调出晚餐图，但文案只认「晚餐」。普通画布从提示词框调用插件后要另行核对生成选项和费用。',
            examples.dinner.light,
          ],
          'review-and-collab': [
            '预演时只看需要讲的画面',
            '在主站演练里按住鼠标中键平移，按住 Ctrl 滚轮缩放，或用底部加号。先讲单品辨识度，再放大场景。学院预演可用左右键切换。',
          ],
          'stop-presentation': [
            '结束预演，回到编辑视角',
            '主站练习点击「演示中」恢复原来的视角。学院点击退出或按 Esc。本机预演不会给其他人开放访问权限。',
          ],
          finish: [
            '导出提案和素材',
            '切换两版再检查文字和画面。PNG 用来展示，画布 ZIP 里保留产品图、场景图、文案与布光提示词，方便下一次继续修改。',
          ],
        };
    return {
      ...lesson,
      cover: prep ? '/learn/media/agent-bloom.jpg' : '/learn/media/speaker-reading.jpg',
      subtitle: prep
        ? '从花展海报延展两个版位。找出没有真正引用的素材，练习判断失败、部分完成和中止回执。'
        : '用午后阅读和双人晚餐做两版提案。改文案、核对布光，预演后导出整页 PNG 和可编辑画布素材。',
      steps: lesson.steps.map((s) => {
        const section = sections[s.id];
        if (!section) return s;
        const [title, body, prompt] = section;
        return { id: s.id, title, body, prompt };
      }),
    };
  }
  if (lesson.id === voiceId) {
    const steps: Record<string, [string, string]> = {
      'auto-mode-and-price': [
        '先确认「改视频」和「跟随原视频」',
        '在生成前看底部模式。要保留原片的杯子和环绕镜头，确认显示「改视频」，时长和比例跟随原视频。检查报价后再操作。',
      ],
      'video-extract-tools': [
        '提取尾帧，检查视频有没有声音',
        '在视频节点点「提取帧」，选尾帧或自动关键帧。要单独取声音，用「提取音频」。本课的晨光、雨夜两段素材都没有音轨。可以用拉花样片提取钢琴曲。',
      ],
      'audio-in-storytelling': [
        '先写一句能读完的广告词',
        '先把画面定下来，再在空白处建音频节点。改视频时不能接参考音频。想让观众听清每个字，先读一遍，再对着镜头检查停顿。',
      ],
      'write-audio-script': [
        '听听最后一个字落在哪里',
        '雨夜画面约 5.04 秒，完整旁白文件约 5.26 秒。先试听完整句，再选「去掉开场」。两版用同一条录音，听听少说半句对节奏有什么影响。',
      ],
      'run-audio-tts': [
        '换一条旁白，再听一遍',
        '主站教学演练播放固定样音，改字后声音仍然相同。在学院的「动手演练」里，可从本机选择自己的 MP3 或 WAV。文件只在此页使用。',
      ],
      'audio-voice-tips': [
        '把开头和结尾还给画面',
        '选择短句，将旁白入点调到 0.50 秒，试着把钢琴音量调到 40%。从头听一遍，检查音乐有没有盖住人声，片尾是否留出了半秒。',
      ],
      'mix-video-audio': [
        '听完再决定要不要重剪',
        '主站第五课的「合成视频与配音」会替换原声。打开声音，把合成结果从头播完。学院配音台还可以混入拉花片里的钢琴曲。旁白长于镜头时，最后一帧会停留。',
      ],
      finish: [
        '交一条有声广告，保留独立音轨',
        '在学院导出 MP4 和混音 WAV。示例字幕需另外下载 SRT。主站第五课使用「下载成片」，回到第 14 步之前先保存，否则需要重新合成。',
      ],
    };
    return {
      ...lesson,
      subtitle: '把晨光换成雨夜。试听两版旁白，移动入点，混入钢琴声，导出一条有声咖啡广告。',
      steps: lesson.steps.map((s) =>
        steps[s.id]
          ? { ...s, title: steps[s.id][0], body: steps[s.id][1], audio: undefined, items: undefined }
          : s,
      ),
    };
  }
  if (lesson.id === lampId) {
    const guide: Record<string, [string, string]> = {
      'wn4-intro': [
        '给客户看两版灯罩',
        '客户已经确认了灯柱和底座。用同一个视角，分别试暖白和烟灰两款灯罩。课程台灯已预置五个零件，可以直接练习。',
      ],
      'wn4-two-paths': [
        '先确认手里是哪一种模型',
        '创建模型时，有些模型可以选择「生成后自动拆件」。已有模型要先确认节点上提供「拆件」，如果已经能在全屏中看到五个零件，可以直接开始改色。',
      ],
      'wn4-do-split': [
        '从拆件后出现的新节点继续',
        '在主站画布上选中台灯，点击「拆件」并确认，打开右侧新节点。演练回放预置结果。学院里的「动手演练」直接使用已经拆好的 GLB。',
      ],
      'wn4-try-explode': [
        '拖动「炸开」，找到外灯罩',
        '主站全屏的「炸开」在左上角。向右拖动，直到灯芯、灯罩和顶盖之间留出空隙。外灯罩是课程台灯的零件 4。点不到时，可以直接选择编号。',
      ],
      'wn4-try-recolor': [
        '保持其他零件不变，分别给灯罩上色',
        '「动手演练」中，选择外灯罩，给 A 版选暖白，给 B 版选烟灰。调低不透明度能看清内部灯芯。比较颜色时，两版要恢复到相同的不透明度。',
      ],
      'wn4-export': [
        '合拢后交付对比图和模型',
        '在本地练习中点「合拢」和「并排看」。提案用对比图，继续编辑用选中方案的 GLB。主站演练只预览颜色，关掉全屏前可用「截图当前视角」留图。仅当节点附带 STL 时才会有相应下载入口，STL 不能用来交付这两版颜色。',
      ],
      'wn4-tips': [
        '拆件前先规划要改的区域',
        '将要改色的部位写成清楚的零件名，例如底座、灯柱、外灯罩和顶盖。细小螺丝可以保留在大件里。要保留初稿，先下载原始 GLB。',
      ],
      'wn4-summary': [
        '交付前，对照一下原件',
        '旋转台灯，确认底座和灯柱没有一起变色。让两版共用视角和不透明度。将选中的 GLB 与对比图一起交付，保留原文件。',
      ],
    };
    return {
      ...lesson,
      cover: '/learn/media/lamp-parts.png',
      subtitle: '用同一盏台灯试两版灯罩。拆开看零件，合拢后比较颜色，导出对比图和改色后的 GLB。',
      steps: lesson.steps.map((s) =>
        guide[s.id]
          ? { ...s, title: guide[s.id][0], body: guide[s.id][1], items: undefined, audio: undefined }
          : s,
      ),
    };
  }
  if (lesson.id === referenceId) {
    const updated: Record<string, Partial<Step>> = {
      'why-text-fails-product': {
        body: '同一句「鼠尾草绿圆柱音箱」可以对应不同的高宽比、倒角和网孔。用产品图提供外观参考，出图后再对照原图检查这些细节。',
      },
      'how-multiref-works': {
        body: '一张提供商品外形，另一张提供空间和光线。在同一图片节点里引用两张图，明确哪些细节应该保留。',
        items: undefined,
      },
      'inspect-refs': {
        body: '找出棚拍音箱和空置茶几两张参考图。先确定桌面哪里能放下音箱，再看窗光来自哪一边。',
      },
      'connect-second-ref': {
        body: '从「场景参考 · 原木客厅」右侧的「+」拖到目标图片节点左侧。检查两张缩略图是否都可用。如果第二张变灰，查看模型的参考图上限，切换到支持多图的模型再检查。',
      },
      'mention-rule': {
        body: '在提示词框里输入 @，根据缩略图选择引用。下方示例按音箱在前、客厅在后编写。调换顺序后请重新核对编号。',
      },
      'write-mention-prompt': {
        body: '在目标图片节点里用 @ 依次选择产品和场景，补充光线与投影要求。示例按音箱在前、客厅在后编写。',
      },
      'inpaint-and-hd': {
        title: '用套索圈出需要修补的区域',
        body: '要去掉桌面杂物，选中成品，打开「画板」，选择「改选中区域」和「套索」。逐点圈出杂物及其投影，按回车闭合，再描述要补回的桌面纹理。',
        items: undefined,
      },
      'layer-and-poster': {
        title: '从成图开始排版',
        body: '选中合成图，点「图片编辑 → 文字 → 标题」，在墙面留白处输入「听见日常」。演练画布的「一键分层」会载入固定的花展样稿，做音箱海报时可直接加字。',
      },
      'reuse-as-plugin': {
        body: '如果常做同类产品图，可以把这段指令存为插件。换一组素材后先检查引用的编号，再修改产品名称、比例和光线。',
      },
      finish: {
        title: '交付前再对照一次原图',
        body: '核对音箱轮廓、旋钮和网孔。检查产品没有悬空，桌面阴影与窗光方向一致。确认后再导出样张。',
      },
    };
    return {
      ...lesson,
      subtitle: '把棚拍音箱放进客厅，判断第二张图为什么没生效，再按缩略图顺序分配主体与场景。',
      steps: lesson.steps.map((s) => (updated[s.id] ? { ...s, ...updated[s.id], audio: undefined } : s)),
    };
  }
  if (lesson.id === bloomId)
    return {
      ...lesson,
      cover: bloomStart,
      subtitle:
        '把花朵调成黑白，保留蓝色标题，把展期延至 5 月 31 日。交付一张海报、一份透明花朵和可继续编辑的 PSD。',
      steps: lesson.steps.map((s, i) =>
        i === 5
          ? {
              ...s,
              title: '在「排版」中双击展期，修改日期',
              body: '选中「展期」图层，切回「排版」，双击日期末尾的 24，把 05.24 改为 05.31。手机窄屏可点「编辑文字」。需要新增文字时再用顶栏的「文字」。',
              audio: undefined,
            }
          : s,
      ),
    };
  if (lesson.id !== latteId) return lesson;
  return {
    ...lesson,
    video: latteVideo,
    poster: latteCover,
    cover: latteCover,
    steps: lesson.steps.map((s) => {
      if (s.id === 'wn3-write-edit-prompt') return { ...s, prompt: latteEdit };
      if (s.id === 'wn3-intro') return { ...s, image: '/learn/media/latte-before.jpg' };
      if (s.id === 'wn3-run-drill') return { ...s, image: latteCover };
      return s;
    }),
  };
}

function card(lesson?: Lesson, article?: Article): Course {
  const originalSample =
    article?.slug === 'seedance-change-background' &&
    lesson?.id === latteId &&
    article.video === '/uploads/lesson05_video_edit_a7bac52240.mp4';
  const lab = labSteps(article);
  const name = lesson && (shortTitles[lesson.id] || lesson.title.replace(/^第.+?课：/, ''));
  return {
    id: lesson?.id || 'cms-' + article!.slug,
    title: article?.title || name || '',
    href: article?.href || '/academy/course-' + lesson!.id,
    group: lab.length ? '场景实训' : lesson ? groups[lesson.seriesId] || lesson.group : article?.category || '图文教程',
    subtitle: article?.summary || lesson?.subtitle || '',
    tags: article?.tags || [],
    cover:
      originalSample && article.cover === '/uploads/lesson05_video_edit_poster_fd0ac20711.jpg'
        ? latteCover
        : article?.cover || lesson?.cover || '',
    video: originalSample ? latteVideo : article?.video || lesson?.video || '',
    recording: lesson && (originalSample || !article?.video) ? recordings[lesson.id] : undefined,
    duration: lab.length ? Math.ceil((Number(article?.readerData?.duration)||60)/60)+' 分钟' : lesson?.durationLabel.split(' · ')[0]?.replace(/^约 /, '') || '',
    lesson,
    article,
  };
}

export function buildCourses(lessons: Lesson[], articles: Article[]) {
  const academy = articles.filter((a) => a.section === 'academy' && a.readerData?.kind !== 'path');
  const included = new Set<string>();
  const courses: Course[] = [];
  for (const lesson of lessons) {
    const article = academy.find((a) => a.practicePath === lesson.path);
    courses.push(card(applyLesson(lesson, article), article));
    if (article) included.add(article.slug);
  }
  return [
    ...academy
      .filter((a) => !included.has(a.slug))
      .map((a) =>
        card(
          lessons.find((l) => l.path === a.practicePath),
          a,
        ),
      )
      .map((c) => ({ ...c, id: 'cms-' + c.article!.slug })),
    ...courses,
  ];
}

async function json(path: string, token='') {
  const res = await fetch(path, { cache: 'no-store', redirect:'error',
    ...(token?{headers:{'X-Local-Review':token}}:{}) });
  if (!res.ok) throw Error('无法加载内容');
  return res.json();
}
export async function loadPortal(): Promise<Portal> {
  const token=reviewToken();
  const [catalog, news] = await Promise.allSettled([
    json('/learn/catalog.json'),
    token?json('/local-review/catalog',token):json('/reader-api/articles'),
  ]);
  if (token && (news.status!=='fulfilled'||news.value?.review!==true)) throw Error('本机预览授权已过期');
  if (news.status === 'rejected' && catalog.status === 'rejected') throw Error('请检查网络连接后重试');
  const lessons: Lesson[] = catalog.status === 'fulfilled' ? catalog.value : [];
  const articles = (news.status === 'fulfilled' ? news.value.data : []).map((a: Article) => {
    const path = sections.find((s) => s.key === a.section)?.path;
    return normalizeArticle(a,path || '/academy');
  });
  return {
    ...(token?{review:true}:{}),
    articles,
    courses: buildCourses(lessons.filter(l=>!token||articles.some((a:Article)=>a.readerData?.kind==='lesson'&&a.practicePath===l.path)).map(withCourseMedia), articles),
    offline: news.status === 'rejected' || catalog.status === 'rejected',
  };
}
export type Progress = { step: number; done: number[] };
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('tupu.learn.' + key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem('tupu.learn.' + key, JSON.stringify(value));
  } catch {
    /* Session-only mode. */
  }
}
export function progress(course: Course): Progress {
  const count = course.lesson?.steps.length || labSteps(course.article).length;
  const p = readLocal<Progress>('progress.' + course.id, { step: 0, done: [] });
  return {
    step: Number.isInteger(p.step) && p.step >= 0 && p.step < count ? p.step : 0,
    done: Array.isArray(p.done)
      ? [...new Set(p.done.filter((n) => Number.isInteger(n) && n >= 0 && n < count))]
      : [],
  };
}
