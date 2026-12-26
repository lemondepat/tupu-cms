import type { Lesson } from './data';

export const depthTitle = '让音箱站在标题前面';
export const guide = [
  [
    '给同一款音箱做第二张主图',
    '客厅版让人看到音箱放在家里有多大。第二张要给新品广告用，先看清银色顶盖和发声孔，再读到标题。',
  ],
  [
    '分清换场景和拆图层',
    '把图片接到新的图片节点，可以让模型换场景。想让字从音箱后面穿过，则需要能单独移动的产品层和文字层。',
  ],
  [
    '看这一次能选什么',
    '在主站选中图片，点「一键分层」。按界面提供的自动、快速或自定义方式选择。底图也算一张。自定义里的数字是上限，实际拆出多少张要看结果。',
  ],
  [
    '先找到客厅里的音箱',
    '银色顶盖、鼠尾草绿机身，正面有几排发声孔。主体只占画宽约一成。先记住这些特征，再去看影棚样片。',
  ],
  [
    '只看分层菜单，先不提交',
    '这节主站课程演练的是换场景。看过分层菜单就关掉。直接在演练里点开始拆分，可能会看到预置的花展稿。真实画布分层前请先看费用提示。',
  ],
  [
    '把原图接到新的图片节点',
    '点客厅主图右侧的加号，选「图片」。新节点上方应有这张主图的缩略图。现在送进去的还是整张图。',
  ],
  [
    '说明要保留和要换的地方',
    '保留音箱外形、角度、金属顶盖与网孔。把沙发和木桌换成深灰展台，上方给标题留位置。可先填入示例再改写。',
  ],
  [
    '先对照样片，再决定能否交稿',
    '这里展示预置结果。音箱占画宽的比例从约一成增到三成，顶盖上方的留白反而变小了。放大看网孔和高光。需要精确保留产品时请用核准的商品原图合成。',
  ],
  [
    '让大字退到音箱后面',
    '学院备了一份手工拆好的影棚练习稿。在图层列表选择「背景大字」，点「位置」，下移一层。检查英文大字仍能看清，银色顶盖没有被挡。',
  ],
  [
    '让主体和投影各有用途',
    '先关掉投影，看音箱还像不像稳稳放在台上。换底色，检查透明边缘。要在别的场景复用，只下载音箱主体，投影跟着新光源重做。',
  ],
  [
    '在影棚图上框选音箱',
    '主站点「一键分层」，选「自定义拆分」，点下一步。开启框选内容，框住顶盖和底座，别把大片展台带进去。在区域标记后面补充说明。',
  ],
  [
    '交付前再做一次检查',
    '看银顶有没有被大字挡住，中文标题离网孔够不够远，投影是否贴地。确认每一项后锁住音箱主体。导出预览后，别忘了另存一份可编辑稿。',
  ],
  [
    '交预览，留可编辑稿',
    '下载整张图片供预览，再下载分层文件交给后期。需要保留原稿，就另存为新稿。文字和层序请在接收方的软件里再检查一次。',
  ],
] as const;
export const phaseAt = (i: number) => (i < 7 ? 0 : i === 7 ? 1 : i < 10 ? 2 : i === 10 ? 3 : 4);
export const stages = [
  ['接图', 5],
  ['验样', 7],
  ['穿插', 8],
  ['框选', 10],
  ['交付', 12],
] as const;
export function depthGuide(lesson: Lesson): Lesson {
  return {
    ...lesson,
    cover: '/learn/kits/studio-end.png',
    subtitle: '从客厅换到影棚，核对产品细节。把大字放到音箱后面，交一张预览图与可编辑稿。',
    steps: lesson.steps.map((s, i) =>
      guide[i]
        ? {
            ...s,
            title: guide[i][0],
            body: guide[i][1],
            items: undefined,
            image:
              i === 8
                ? '/learn/kits/studio-start.png'
                : i === 9
                  ? '/learn/kits/depth-speaker.png'
                  : i === 10
                    ? '/learn/media/lesson10-recomp.jpg'
                    : s.image,
            audio: '/learn/kits/' + lesson.id + '-step-' + (i + 1) + '.mp3',
          }
        : s,
    ),
  };
}
export type Region = { left: number; top: number; right: number; bottom: number };
export const targetRegion = { left: 434, top: 161, right: 851, bottom: 802 };
export const areaPrompt = '音箱保留为一个整体，包含银色顶盖和发声孔。接触投影单独一层，展台留在底图。';
export function regionTip(box?: Region) {
  if (!box) return '从银色顶盖左上方拖到黑色底座右下方。也可以点「用示例框」再微调。';
  if (box.top > 182) return '上边漏了银色顶盖，向上扩一点。';
  if (box.bottom < 790) return '下边会切掉底座，向下扩一点。';
  if (box.left > 448 || box.right < 839) return '左右要包住机身的两条竖边，别切掉侧光。';
  if ((box.right - box.left) * (box.bottom - box.top) > 398000)
    return '这个框包含太多影棚背景，往音箱两侧收一些。';
  return '';
}
