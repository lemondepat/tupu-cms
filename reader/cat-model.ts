import type { Lesson } from './data';
export const catId = 'basics-image-i2i';
export const catRoute = '/academy/course-' + catId;
export const catDrill = catRoute + '?drill=1';
export const catFilmUrl = catDrill + '&catfilm=1';
export const catTitle = '第一张图，从午后橘猫到落日橱窗';
export const catBrief =
  '保持木窗、窗闩、猫蜷起的前爪和右下的毯边。把午后改成傍晚，暖金色斜光穿过庭院，在窗台上留下长影。';
export const shortPrompt = '晴天窗台上的小橘猫。';
export const noonPrompt =
  '午后，橘猫蜷着前爪睡在木窗台，窗外是绿树庭院。镜头与猫齐平，横向构图，树影在木头上留下细碎光斑。';
export const photos = [
  { src: '/learn/media/lesson01-t2i-basic.jpg', name: '白窗试稿', size: '1280 × 960' },
  { src: '/learn/media/lesson01-t2i.jpg', name: '木窗午后', size: '1200 × 896' },
  { src: '/learn/media/lesson01-i2i.jpg', name: '木窗落日', size: '1200 × 896' },
] as const;
export const zones = [
  ['整张', 0, 0, 1200, 896, '左右拖动分隔线。光变暖了，再看猫和窗台有没有挪动。'],
  ['窗闩', 26, 535, 262, 172, '看左侧金属搭扣和窗框接缝。木纹变暗了，边线还能接上吗？'],
  ['前爪', 620, 541, 363, 222, '看蜷起的前爪和右侧肉垫。轮廓基本对齐，检查指缝和阴影。'],
  ['毯边', 880, 634, 320, 210, '盯住毯子从窗台垂下来的位置。光线可以变，布边不能突然缺一块。'],
] as const;
export const guide = [
  [
    '给猫咖做两张橱窗图',
    '白天和傍晚各一张，猫和木窗要对得上。先拖动分隔线，再看前爪和窗闩。跟练用现成样片，不花金币。',
  ],
  [
    '画布上的一个节点能留几张图',
    '把一个图片节点当成一叠试稿。先在这里挑构图。需要沿用其中一张时，把它接到下一个节点。',
  ],
  [
    '只靠文字能留住哪只猫',
    '同一句话可以画出不同的猫。写得再细，也可能改变花纹。客户已经选定照片时，把那张照片接进去。',
  ],
  [
    '这份需求用哪种输入',
    '起稿只有文字，换光要带图。先看输入框上方有没有图片缩略图，再决定用什么指令。这里先做两张静帧。',
  ],
  [
    '在空白处建一个图片节点',
    '双击画布空白处，选择图片。已有试稿时先看清哪个节点被选中。输入框和上方工具都会跟着当前选择变化。',
  ],
  [
    '先写一个能看出主体的短句',
    '先写一只橘猫趴在窗台上。点开白窗试稿，找一处不符合猫咖要求的地方。比如客户想要木窗，短句里没写。',
  ],
  [
    '核对模型、画质、比例和张数',
    '两次试稿尽量用同一组设置。横向橱窗可以先试四比三，每次一张。新建下游后再核对一次，普通画布还要先看费用。',
  ],
  [
    '第一稿有垂尾和白窗台',
    '第一张样片里的猫眯着眼，尾巴从白窗台垂下来。记住这三处。下一次仍用这个节点，先不连图。',
  ],
  [
    '把木窗、光和机位写清楚',
    '从主体、场景、构图和光线四处补充。猫蜷着前爪，镜头和猫齐平，木窗外有庭院，斑驳的树影落在窗台上。',
  ],
  [
    '改写同一个图片节点',
    '把短句补成第二稿，检查有没有写明木窗。两次都是文字起稿，第一张留在历史里，不会自己成为第二张的参考。',
  ],
  [
    '第二张样片改变了构图',
    '白窗换成木窗，猫也换了姿势。这两张都是固定样片。它们能帮你练习选稿，无法证明某个词一定能改变姿势。',
  ],
  [
    '翻看历史，再把木窗设为主图',
    '双击有两张图的节点。平级对比时勾选两张，可以看差异叠加。退出对比，查看木窗。已经是主图就直接退出，否则点设为主图。',
  ],
  [
    '下一张需要带上哪张图',
    '客户选了木窗。重复写一遍橘猫和庭院，没法指定这张照片。先保留木窗主图，再接出一个独立的图片节点。',
  ],
  [
    '从右侧加号接出图片',
    '点木窗右侧的加号，选图片。看右边输入框上方的缩略图。把左边改成白窗试稿，看看缩略图变没变。',
  ],
  [
    '留住窗闩和前爪，只换光',
    '先把参考调回木窗午后，再写换光指令。试着断开输入，看看框里留下的文字。重新连接并核对缩略图后，再回放落日样片。',
  ],
  [
    '换主图后，下一次会用哪张',
    '换掉左边的主图，右边已有的落日不会跟着重画。下次输入却会变化。试试复制木窗节点，单独把副本接到右边。',
  ],
  [
    '把午后与落日排成一对',
    '先下载选定的两张原图。回到课堂，给猫咖取个名字。做两张相同版式的橱窗图，看看竖版有没有切掉窗闩。',
  ],
  [
    '交稿前保留当时用的参考',
    '交付时把两张排版稿和两张原始样片分开。另存一份说明，写清参考、尺寸和待核对的细节。离开演练后，再生成前先看报价。',
  ],
] as const;
export function catGuide(lesson: Lesson): Lesson {
  return {
    ...lesson,
    cover: photos[2].src,
    subtitle: '在一个节点存两份试稿，选木窗接出傍晚。练习换图、断线和找回参考，最后为猫咖排两张橱窗图。',
    steps: lesson.steps.map((s, i) => ({
      ...s,
      title: guide[i][0],
      body: guide[i][1],
      items: undefined,
      prompt: i === 5 ? shortPrompt : i === 9 ? noonPrompt : i === 14 ? catBrief : undefined,
      image: photos[i < 5 || i >= 14 ? 2 : i < 8 ? 0 : 1].src,
      audio: '/learn/kits/' + catId + '-step-' + (i + 1) + '.mp3',
    })),
  };
}
export const stages = [
  ['起稿', 5],
  ['选图', 11],
  ['换光', 13],
  ['交付', 16],
] as const;
export const stageOf = (step: number) => (step < 11 ? 0 : step < 13 ? 1 : step < 16 ? 2 : 3);
export type Source = 0 | 1;
export type Wire = 'none' | 'original' | 'copy';
export interface Desk {
  main: Source;
  copy?: Source;
  wire: Wire;
  text: string;
  shown: boolean;
  replay?: string;
}
export function setup(step: number): Desk {
  return { main: 1, wire: step >= 14 ? 'original' : 'none', text: catBrief, shown: step >= 15 };
}
export const reference = (d: Desk) =>
  d.wire === 'original' ? d.main : d.wire === 'copy' ? d.copy : undefined;
export function explain(d: Desk) {
  const ref = reference(d);
  if (!d.text.trim()) return '先写一句换光指令。这里没有上游文本。';
  if (ref === undefined)
    return d.text.includes('@')
      ? '只剩文字。即使还写着 @image1，图片也已经断开。'
      : '还没有图片输入。只提交文字，没法指定刚才的木窗。';
  if (ref === 0)
    return d.wire === 'copy'
      ? '副本保留的是白窗。把原节点切到木窗，再从原节点连入。'
      : '连入了白窗试稿。先把木窗设为主图，再核对缩略图。';
  return '';
}
export function replay(d: Desk): Desk {
  if (explain(d)) return d;
  return { ...d, shown: true, replay: d.text.trim() };
}
