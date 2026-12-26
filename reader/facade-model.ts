import type { Lesson } from './data';
export const facadeId = 'design-color-hd';
export const facadeRoute = '/academy/course-' + facadeId;
export const facadeDrill = facadeRoute + '?drill=1';
export const facadeFilmUrl = facadeDrill + '&gradefilm=1';
export const facadeEditor = '/learn/image-editor/?project=facade';
export const facadeKey = 'tupu.facade.exercises.v1';
export const facadeReceipt = 'tupu.learn.facade.result';
export const sessionKey = 'tupu.learn.facade.study.v1';
export const raw = '/learn/media/lesson09-raw.jpg';
export const sunset = '/learn/media/lesson09-graded.jpg';
export const finalShot = '/learn/kits/facade-door.png';
export const lightBrief =
  '保持美术馆的透视、玻璃窗格、右侧两棵树和广场接缝。让傍晚暖光从左侧照到入口上方，斜影留在矮墙上，玻璃映出一线落日。保留门洞暗处的层次，不增添行人和文字。';
export type Tool = 'brightness' | 'contrast' | 'saturation' | 'temperature' | 'tint';
export type Stroke = { radius: number; erase?: true; points: number[] };
export type Grade = Record<Tool, number> & {
  levels: { black: number; white: number; gamma: number };
  curves: Record<'rgb' | 'r' | 'g' | 'b', { x: number; y: number }[]>;
  balance: Record<'shadows' | 'midtones' | 'highlights', { r: number; g: number; b: number }>;
};
export type Local = { grade: Grade; strokes: Stroke[] };
export type Recipe = { grade: Grade; localGrade?: Local };
export const fields = [
  ['brightness', '亮度'],
  ['contrast', '对比度'],
  ['saturation', '饱和度'],
  ['temperature', '色温'],
  ['tint', '色调'],
] as const;
export const frame = { w: 1280, h: 960 };
export function facadeDoc(value?: Recipe, src = raw) {
  return {
    version: 1,
    base: { src, ...frame },
    layers: [],
    sources: [{ base: true, url: src, label: '美术馆原片', ids: [] }],
    ...value,
  };
}
export const facadeTasks = [
  ['让水泥墙稍微回暖。', '选「整张图片」的「调色」，在「全部调色」里把色温调到 8 至 18。'],
  ['在「局部涂抹」里给门洞涂一块。', '点「显示涂抹范围」可查边缘。若已带入两笔，可在原范围继续。'],
  ['稍微提亮局部。', '局部亮度设为 5 至 15。检查亮边，点「完成」后保存，再回课堂取回调色。'],
];
export function facadeChecks(doc: Partial<Recipe>, covered: boolean) {
  const t = doc.grade?.temperature ?? 0,
    l = doc.localGrade;
  return [t >= 8 && t <= 18, covered, covered && !!l && l.grade.brightness >= 5 && l.grade.brightness <= 15];
}
// These are the two actual brushes in the saved desktop edit. Width on the
// user's screen is converted by the editor to a radius relative to the short edge.
export const passes: Stroke[][] = [
  [{ radius: 0.0366412213740458, points: [0.366406, 0.660417, 0.410937, 0.65625] }],
  [
    { radius: 0.021374045801526718, points: [0.367188, 0.664583, 0.4125, 0.664583] },
    { radius: 0.021374045801526718, points: [0.367969, 0.652083, 0.413281, 0.645833] },
  ],
];
export function house(make: () => Grade, first = false): Recipe {
  return {
    grade: {
      ...make(),
      brightness: first ? -6 : -3,
      contrast: first ? 4 : 2,
      saturation: first ? 8 : 6,
      temperature: first ? 12 : 13,
    },
    localGrade: {
      grade: { ...make(), brightness: first ? 19 : 9, contrast: first ? -7 : -4 },
      strokes: passes[first ? 0 : 1],
    },
  };
}
export function curveStudy(make: () => Grade): Recipe {
  const g = make();
  g.temperature = 16;
  g.contrast = 12;
  g.curves.rgb = [
    { x: 0, y: 16 },
    { x: 128, y: 128 },
    { x: 255, y: 236 },
  ];
  return { grade: g };
}
export const regions = [
  {
    name: '天空',
    sample: [215, 123, 466, 317],
    crop: [99, 82, 462, 268],
    hint: '看云层是否白成一片。高光太亮时先回退对比度，检查白场。',
  },
  {
    name: '门洞',
    sample: [458, 610, 540, 658],
    crop: [395, 556, 202, 117],
    hint: '看右侧能否分出暗面和地面。局部调亮后还要查门框有没有亮边。',
  },
  {
    name: '水泥墙',
    sample: [912, 328, 1108, 441],
    crop: [804, 297, 395, 229],
    hint: '看水泥的色偏和小孔。暖色太重时先退一点色温。',
  },
  {
    name: '玻璃',
    sample: [611, 417, 739, 573],
    crop: [525, 372, 268, 155],
    hint: '看窗格直线和倒影。夕阳样片里多了新的反光。',
  },
] as const;
export type Stats = { mean: number; white: number; black: number; warmth: number };
export function measure(image: ImageData, index: number): Stats {
  const [x, y, r, b] = regions[index].sample,
    n = (r - x) * (b - y),
    p = image.data;
  let mean = 0,
    white = 0,
    black = 0,
    warmth = 0;
  for (let j = y; j < b; j++)
    for (let k = x; k < r; k++) {
      const i = (j * image.width + k) * 4,
        v = 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];
      mean += v;
      if (v > 249) white++;
      if (v < 6) black++;
      warmth += p[i] - p[i + 2];
    }
  return { mean: mean / n, white: (white * 100) / n, black: (black * 100) / n, warmth: warmth / n };
}
export function printCheck(width: number, height: number, mm: number, ppi: number) {
  if (
    ![width, height, mm, ppi].every((n) => Number.isFinite(n) && n > 0) ||
    mm < 1 ||
    ppi < 1 ||
    mm > 9999 ||
    ppi > 2400
  )
    return;
  const need = Math.ceil((mm * ppi) / 25.4 - 1e-8);
  return {
    need,
    pass: width >= need,
    actual: (width * 25.4) / mm,
    max: (width * 25.4) / ppi,
    h: (mm * height) / width,
  };
}
export const stages = [
  ['对照', 3],
  ['调色', 4],
  ['换光', 7],
  ['交付', 12],
] as const;
export const stageOf = (i: number) =>
  i === 2 || i === 4 ? 1 : i < 4 ? 0 : i === 5 || i === 7 || i === 8 ? 2 : 3;
export const orders = [
  ['网页作品集', '保留阴天的光线，让水泥墙少一点蓝，暗处仍看得见细节。'],
  ['展览邀请函', '需要一道斜影和玻璃上的夕阳反光。允许改光，窗格和树的位置要复核。'],
] as const;
export const pixelTitle = '给美术馆外景调色，交稿前核对像素';

export const guide = [
  [
    '同一座美术馆，两种交稿要求',
    '官网要保留阴天的光，展览邀请函想让夕阳落在墙上。先问清楚客户要保留现场，还是可以重新设计光线。',
  ],
  [
    '调颜色，还是改变光线',
    '水泥墙偏蓝，可以试色温。要在原本均匀的墙上添一道斜影，就要改变光线。对照两张图，先找玻璃上的反光。',
  ],
  [
    '先试预设，再检查两处细节',
    '在整张图片上试一次通透。天空亮了，门洞也黑了。看一下两个局部的读数。改用暖阳后，上一个预设的对比度会被替换。',
  ],
  [
    '记住原片的三个位置',
    '看屋顶上方的云，入口深处的地面，还有右侧白墙上的小孔。验收时也看这三处，避免只盯着画面中间。',
  ],
  [
    '让门洞里还能看见地面',
    '主课把色温调到二十四，试试看。官网第二稿退到十三，切到局部涂抹，沿门洞画两笔，略微提亮。按住对比，看门框边缘。完成后还要保存或下载。',
  ],
  [
    '从原片接到另一张图',
    '想试夕阳方向，就从原片右侧的加号接出图片。确认新节点引用的仍是阴天原片。调色稿另留一份，给官网使用。',
  ],
  [
    '先算尺寸，再决定要不要高清',
    '双击图片，从信息里看像素。普通画布点一键高清就可能直接提交任务。先确认用途和费用。结果出来后再看实际像素，放大核对树枝和窗格。',
  ],
  [
    '把光落在哪里写清楚',
    '描述从左侧照进来的暖光、矮墙上的斜影和玻璃里的反光。补上不能改动的部分，比如窗格和两棵树，出图后再逐项检查。',
  ],
  [
    '分清回放样片与高清结果',
    '主站课程的生成会回放固定的夕阳样片。它和阴天原片都是一千二百八十乘九百六十像素。画面更有反差，尺寸没有变。',
  ],
  [
    '用交付稿做画布封面',
    '在普通画布上，先确认节点当前展示的版本。右键选择设为封面。重新打开菜单核对已是封面。封面便于辨认项目，交付文件还要单独下载。',
  ],
  [
    '要找回图片，还是恢复整个画布',
    '误删的素材先查历史素材里的回收站。要找过去的画布，打开版本历史。直接恢复会覆盖当前画布，想保留手头的修改，先找恢复到新画布。',
  ],
  [
    '发送预览和交原件',
    '只想贴一张图，右键选复制图片到剪贴板。复制节点和复制画面是两件事。要交原始文件，选下载，再打开检查像素尺寸。',
  ],
  [
    '两份稿分开命名',
    '按住多选快捷键，加选第二个图片节点，点批量下载。解压后检查数量和文件名。图片压缩包里没有节点连线，继续协作要另外交画布。',
  ],
  [
    '核对印刷宽度和细节',
    '假设印厂要求每英寸三百像素，先试一百毫米宽，再改到二百一十毫米。看缺多少像素，再检查窗框、门洞和墙面。最后下载调色稿和交接单。',
  ],
] as const;
// Keep the public lesson export aligned with the reviewed classroom and narration.
export const facadeRecovery = {
  id: 'safety-net-trash',
  title: guide[10][0],
  body: guide[10][1],
  audio: '/learn/audio/' + facadeId + '/safety-net-trash.mp3',
  clip: '/learn/kits/' + facadeId + '-step-11.mp3',
};
export function facadeGuide(lesson: Lesson): Lesson {
  return {
    ...lesson,
    subtitle: '美术馆官网要保留阴天，邀请函要换夕阳。试调色、给门洞补光，再用印刷宽度核对文件尺寸。',
    steps: lesson.steps.map((s, i) => ({
      ...s,
      title: guide[i][0],
      body: guide[i][1],
      items: undefined,
      prompt: i === 7 ? lightBrief : undefined,
      image: i === 1 || i === 7 || i === 8 ? sunset : i === 4 || i > 8 ? finalShot : raw,
      audio: '/learn/kits/' + facadeId + '-step-' + (i + 1) + '.mp3',
    })),
  };
}
