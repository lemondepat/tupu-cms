import type { Lesson } from './data';
export const sketchId = 'design-sketch-board';
export const sketchRoute = '/academy/course-' + sketchId;
export const boardHome = '/learn/sketch-board/';
export const sheets = {
  blank: boardHome + '?sheet=blank',
  trace: boardHome + '?sheet=trace',
  photo: boardHome + '?sheet=photo',
};
export const drawing = '/learn/media/lesson07-sketch.jpg';
export const still = '/learn/media/lesson07-render.jpg';
export const marked = '/learn/kits/sketch-lamp-marked.png';
export const guide = [
  [
    '先看一眼灯的轮廓',
    '设计一盏适合阅读的桌灯。先决定灯罩的开口、细灯杆的位置和底盘比例，再用材质与光线讲清它是什么质感。',
  ],
  [
    '从线稿读出三个关系',
    '上口比下口窄，两道椭圆都是右端低。灯杆在罩内有一个小转折，落在底盘中心略偏右。记住这三处，出图后回来看。',
  ],
  [
    '从白纸或现有图片开始',
    '主站电脑端在画布空白处点右键，选「画板」。也可以选图片，从工具栏打开画板，在原图上画。白纸请在第一笔前选好比例。',
  ],
  [
    '借助网格画直灯杆',
    '选画笔，打开网格。落笔后按住 Shift，再拖向终点。触屏时先看手指绘画是否开启。参考线只辅助起稿，下载时不会出现在图里。',
  ],
  [
    '从本课的台灯草图出发',
    '主站课程在这一步放入预置线稿。选草图，点右上角「全屏查看」，在「信息」里看分辨率。本例是一千二百八十乘九百六十像素，横向四比三。',
  ],
  [
    '从草图接出下游图片',
    '鼠标停在草图上，点右侧加号，选择「图片」。看新的提示框顶部，应该能找到台灯草图的缩略图。只有画幅参数还不能确认引用。',
  ],
  [
    '补齐材质、环境和光线',
    '草图确定大致造型。把香槟金拉丝金属分配给灯罩，哑光深灰石材分配给底座，再说明桌面和灯下的暖光。',
  ],
  [
    '把材质描述放进图片节点',
    '点「一键填入示例提示词」，对照上方缩略图，读一遍要保留的轮廓与比例。用自己的草图时按实际结构改写，别照搬了台灯的部件。',
  ],
  [
    '点开画质与比例',
    '本课选择横向四比三，别点成竖向三比四。自适应是另一种设置。换模型后再核对一次。确定后若菜单还在，按 Esc 收起。',
  ],
  [
    '对照固定教学样片',
    '主站演练显示预置结果，学院点击「查看样片」也能看到。它不会随本页输入变化。实际生成前要核对模型、画幅、参考图和费用。',
  ],
  [
    '放大看灯罩、接头与底座',
    '打开成片的「全屏查看」，选「上游对比」。上游有多张图时先选线稿。在电脑上移动鼠标比较，点一下固定分界，再点恢复。学院也可以用叠图核对。',
  ],
  [
    '从同一张线稿另开一版',
    '把第一张成片挪开，从原草图右侧再接一张图片。保留视角、底座与布光，先只换灯罩材质。别把第一张成片误当成第二版的唯一参考。',
  ],
  [
    '透明背景与局部改动',
    '做独立素材时，选择支持透明背景的模型，用「整张重画」并确认没有可见蒙版。要对已有图做局部修改，先圈好灯罩，再写清想保留的部分。',
  ],
  [
    '先留平面稿，再回到原处续画',
    '点「加入画布」，关掉画板检查新图。要移动原来的箭头，回到先前的画板继续。描述和撤销历史不会一起恢复。刷新前记得下载。',
  ],
  [
    '整理一页材质提案',
    '用草图和样片对照结构，记录灯罩和底盘要检查的地方。第二版没有成图时，标明待试材质。确认文件后再交给同事。',
  ],
] as const;
export function sketchGuide(lesson: Lesson): Lesson {
  return {
    ...lesson,
    subtitle: '读懂 4:3 线稿，接出图片，逐处对照灯罩和底盘。换一种材质做提案，再交付一页设计稿。',
    steps: lesson.steps.map((s, i) =>
      guide[i]
        ? {
            ...s,
            title: guide[i][0],
            body: guide[i][1],
            items: undefined,
            audio: '/learn/kits/' + sketchId + '-step-' + (i + 1) + '.mp3',
          }
        : s
    ),
  };
}
export const phases = [
  ['起稿', 2],
  ['接图', 5],
  ['对照', 10],
  ['改图', 13],
  ['交付', 14],
] as const;
export function phaseAt(i: number) {
  return i >= 14 ? 4 : i >= 12 ? 3 : i >= 10 ? 2 : i >= 5 ? 1 : 0;
}
export const frameOptions = ['自适应', '4:3', '3:4', '1:1'] as const;
export type Frame = (typeof frameOptions)[number];
export type LinkState = { connected: boolean; prompt: string; frame: Frame; viewing: boolean };
export function linkAt(i: number, prompt: string): LinkState {
  return {
    connected: i >= 6,
    prompt: i >= 8 ? prompt : '',
    frame: i >= 9 ? '4:3' : '自适应',
    viewing: false,
  };
}
export function needed(s: LinkState): string[] {
  const tips = [];
  if (!s.connected) tips.push('先从草图右侧的加号接出「图片」，看输入框上方有没有参考缩略图。');
  if (!s.prompt.trim()) tips.push('请说明灯罩、底座的材质和照明，也可以填入示例。');
  if (s.frame !== '4:3')
    tips.push(
      s.frame === '自适应'
        ? '本题请手动选 4:3 来核对横幅。主站也可以使用自适应。'
        : '这张线稿是横版。请点开「画质与比例」，改回 4:3。'
    );
  return tips;
}
// The preview shows a framing risk only. It cannot predict a generator's output.
export const cropWidth = (f: Frame) => (f === '3:4' ? 56.25 : f === '1:1' ? 75 : 100);
export const choices = [
  { name: '雾银', material: '细砂银色铝材', ink: '#b7bec1' },
  { name: '松绿', material: '松绿色哑光烤漆', ink: '#385b52' },
  { name: '石墨', material: '石墨黑拉丝金属', ink: '#46454a' },
] as const;
export type Plan = { name: string; note: string; finish: number };
export function proposal(): Plan {
  return { name: '微光', note: '核对灯罩下沿与灯杆接头，保留底盘右偏的支点。', finish: 1 };
}
function clean(value: string, n: number) {
  return Array.from(value.replace(/[\x00-\x1f\u200b\u202a-\u202e\u2060\u2066-\u2069]/g, '').trim())
    .slice(0, n)
    .join('');
}
export function prepare(plan: Plan): Plan {
  return {
    name: clean(plan.name, 10),
    note: clean(plan.note, 46),
    finish: Number.isInteger(plan.finish) && choices[plan.finish] ? plan.finish : 0,
  };
}
export function alternate(plan: Plan) {
  return (
    '以同一张台灯线稿为参考。保持灯罩轮廓、细灯杆转折、深灰石材底座和观察角度，仅把灯罩外表面换成' +
    choices[prepare(plan).finish].material +
    '。沿用胡桃木桌面、左侧柔光与灯下暖光，横向 4:3。'
  );
}
export const sourceNote = '本页采用预置线稿与金色台灯样片。B 版仅为材质方向，尚未出图。';
export function handoff(plan: Plan) {
  const s = prepare(plan);
  return [
    '台灯设计 · ' + s.name,
    '',
    sourceNote,
    'A 版 · 香槟金拉丝金属灯罩，深灰石材底座。',
    'B 版 · ' + choices[s.finish].material + '灯罩，待制作。',
    '',
    s.note,
    '',
    '下一版参考描述',
    alternate(s),
    '',
    '从原始线稿另接图片，确认参考缩略图及 4:3 画幅。',
    '线稿和样片均为 1280 × 960，设备显示色仅供参考，请另行打样。',
  ].join('\n');
}
