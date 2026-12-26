import type { Lesson } from './data';

export const tulipId = 'design-inpaint-refine';
export const tulipTitle = '把窗边早餐里的水瓶换成白色郁金香';
export const tulipRoute = '/academy/course-' + tulipId;
export const tulipDrill = tulipRoute + '?drill=1';
export const tulipBoard = '/learn/sketch-board/?sheet=table';
export const tulipFilmUrl = tulipDrill + '&boardfilm=1';
export const before = '/learn/media/lesson08-before.jpg';
export const after = '/learn/media/lesson08-after.jpg';
export const notes = '/learn/kits/tulip-notes.png';
export const swap =
  '把桌面右侧的塑料水瓶换成白陶小花瓶，插两支白色郁金香。清掉原瓶的亮斑，让新投影顺着左上方的窗光落向右下。保留咖啡拉花、可颂、窗框和木纹。';
export const remove =
  '移除桌面右侧的塑料水瓶和右下的投影、反光，露出与周围走向一致的浅色木纹。延续左上方的窗光，保留咖啡、可颂和盘子，不添加新摆件。';
export const marked =
  '把红框中的水瓶替换成白陶小花瓶，插两支白色郁金香。重画蓝色轮廓里的旧投影和反光，让光从左上方落下。保留杯子、拉花、可颂、桌纹与窗框，去掉红蓝标注。';
export const guide = [
  [
    '读一遍咖啡馆的要求',
    '菜单要印一张窗边早餐。把右侧水瓶换成白陶小花瓶，插两支白色郁金香。杯里的拉花和可颂，要和原片一样容易辨认。',
  ],
  [
    '看看打算保留的位置',
    '注意拉花的叶尖、杯把里面的小三角，还有桌面上斜着的明暗线。先记住它们。颜色轮廓能提示修改范围，不能保证圈外的像素完全不变。',
  ],
  [
    '分清笔迹和选区',
    '主站画板里，画笔可以做记号。要改选中区域，试矩形、套索或魔棒。魔棒沿相近的颜色扩展，点到透亮的瓶身，可能连木桌也一起选中。',
  ],
  [
    '找出水瓶留下的第二处痕迹',
    '看右下角。水瓶底下那团很亮的光，和拖到画面外的长影，也属于水瓶。先看瓶底，再把视线移到右下角。',
  ],
  [
    '同一点，换个容差再试',
    '选中原图，点画板。用魔棒点一下瓶盖。如果虚线跑到窗台，先撤销这次点选，再调低容差，重新点。调容差不会改动之前那一笔。',
  ],
  [
    '从干净原片接出图片',
    '回到主站课程，从早餐原片右侧的加号接出图片。看新节点输入框上方，确认缩略图里仍有水瓶。这条支线没有带入你在画板里画的轮廓。',
  ],
  [
    '让第二支花也有位置',
    '写明右侧水瓶换成白陶花瓶，插两支白色郁金香。再说清要去掉旧光斑，影子落向右下，保留拉花和可颂。',
  ],
  [
    '分清两种输入',
    '原片没有红框，描述里就用位置和物件来指路。想分别说明瓶子和投影，可以在画板里给它们画上不同颜色，再让文字和颜色一一对应。',
  ],
  [
    '核对回放的样片',
    '在主站课程的图片节点点生成，演练会回放固定样片。即使把花改成紫色鸢尾，样片里仍是白色郁金香。普通画布发起生成前，请检查报价。',
  ],
  [
    '把长影补进范围',
    '先只圈瓶身，放大看右下的反光。再沿着长影补一块，比较前后。主站画板里用矩形标水瓶，用套索点出影子，按回车收口。',
  ],
  [
    '只清空桌面怎么说',
    '客户想把这里留给排版，改成只移除水瓶。写明露出连续木纹，保留窗光，不添加摆件。删除版需要单独出图，白花样片只能用来核对替换方向。',
  ],
  [
    '检查瓶底和杯口',
    '先在主站双击右边的图，打开上游对比。拖动分隔线，观察瓶底的亮点是否还在。再看左边的咖啡杯，拉花边缘有没有变化。',
  ],
  [
    '决定这张图能不能交',
    '放大比较木纹、影子的走向和杯把。两张课件的咖啡区域有轻微色差。压缩也会影响像素。跟客户确认要保留构图，还是圈外必须逐点一致。',
  ],
  [
    '保留一份可以复核的稿',
    '下载范围、试拼图和修图说明。试拼沿着你画的边界裁切两张照片，交稿前还要检查接缝。主站跟练结束后，普通画布的调用要重新核对费用。',
  ],
] as const;
export const sections = [
  ['对照', 3],
  ['圈选', 4],
  ['写指令', 7],
  ['验收', 11],
] as const;
export const stageOf = (i: number) => (i === 2 || i === 4 || i === 9 ? 1 : i < 4 ? 0 : i < 11 ? 2 : 3);
export function tulipGuide(lesson: Lesson): Lesson {
  return {
    ...lesson,
    subtitle: '换掉右侧水瓶，留住拉花和窗光。用魔棒试瓶盖，补上投影，放大检查有没有留下旧反光。',
    steps: lesson.steps.map((s, i) =>
      guide[i]
        ? {
            ...s,
            title: guide[i][0],
            body: guide[i][1],
            items: undefined,
            prompt: i === 6 || i === 7 ? swap : i === 10 ? remove : undefined,
            image: i === 9 ? notes : i === 8 || i > 10 ? after : before,
            audio: '/learn/kits/' + tulipId + '-step-' + (i + 1) + '.mp3',
          }
        : s,
    ),
  };
}
export function inspectBrief(value: string) {
  const a = value.trim();
  return [
    ['右侧水瓶', /瓶/.test(a) && /(右|红框)/.test(a)],
    ['写明替换物或露出的桌面', /花|郁金香|木纹|桌面纹理|露出|鸢尾|留空/.test(a)],
    ['处理旧影和反光', /影|亮斑|反光|光斑/.test(a)],
    ['保留杯子和点心', /保留|不变|保持|不动/.test(a) && /拉花|咖啡|杯/.test(a) && /可颂|面包|点心/.test(a)],
  ] as const;
}
export type Receipt = { prompt: string; region: boolean; copy: boolean; count: number };
export function readReceipt(value: string | null): Receipt | undefined {
  try {
    const r = JSON.parse(value || 'null');
    if (
      typeof r?.prompt === 'string' &&
      typeof r.region === 'boolean' &&
      typeof r.copy === 'boolean' &&
      Number.isSafeInteger(r.count) &&
      r.count > 0 &&
      r.count < 100000
    )
      return { ...r, prompt: r.prompt.slice(0, 500) };
  } catch {}
}
