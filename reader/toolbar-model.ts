import type { Lesson } from './data';
export const toolbarId = 'whatsnew-toolbar-custom';
export const toolbarRoute = '/academy/course-' + toolbarId;
export const toolbarDrill = toolbarRoute + '?drill=1';
export const toolbarFilmUrl = toolbarDrill + '&barfilm=1';
export const toolbarTitle = '精简图片工具栏，给咖啡馆裁一张封面';
export const toolbarClip = '/learn/media/latte-after.mp4';
export const toolbarFrame = '/learn/kits/toolbar-latte.png';
export const toolbarLamp = '/learn/media/lesson07-render.jpg';
export const toolbarBrief =
  '给咖啡馆做一张方形菜单封面。把图片顶栏收至只剩「图片编辑」和固定入口，再从拉花短片提取尾帧，找回裁剪，给杯柄留出空隙。';
const chapters = [
  [
    'wn7-intro',
    '先看自己选中了什么',
    '一组咖啡馆素材里有灯具照片、三维模型和短片。分别选一下，看看上方第一排的名字。调整照片的工具栏，要先选一张有内容的图片。',
  ],
  [
    'wn7-spotlight-bar',
    '认清工具、下载和更多',
    '选台灯图片。左边的工具用来加工成品，下载可以取回当前文件，最右侧的三个点是更多操作。试试换到视频，图片编辑会换成提取帧和提取音频。',
  ],
  [
    'wn7-do-customize',
    '从更多收起去白底',
    '在台灯上点更多操作，找到自定义工具栏。取消勾选去白底，再点左上角的返回箭头。收起的工具会出现在更多菜单里。要放回顶栏，请重新勾选。',
  ],
  [
    'wn7-account-memory',
    '换一张图，检查刚才的选择',
    '换一张图片看看。普通画布在当前浏览器里记住选择。同一浏览器里的其他画布也可能一起变化。换设备要重新核对。本课的练习只在本页生效。',
  ],
  [
    'wn7-role-presets',
    '按眼前的任务留工具',
    '给小屏审稿时，只留图片编辑。下载和更多会一直在。交海报时，可以再保留分层和高清。这里的组合供你参照，需要自己勾选。',
  ],
  [
    'wn7-double-bar-logic',
    '上传的图片没有指令栏',
    '要裁剪已有图片，找上方的工具。想改提示词重新生成，先从右侧加号接出图片。看到参考缩略图，再写指令。普通画布提交前要确认费用。',
  ],
  [
    'wn7-summary',
    '从隐藏的裁剪交一张方图',
    '选拉花短片，提取尾帧。选中这张新图片，在顶栏或更多里找到裁剪。把方框向右移，让杯口居中。下载方图，再回到自定义工具栏恢复默认。',
  ],
] as const;
export function toolbarGuide(lesson: Lesson): Lesson {
  if (lesson.steps.length !== chapters.length || lesson.steps.some((s, i) => s.id !== chapters[i][0]))
    throw Error('请重新核对工具栏步骤与配音');
  return {
    ...lesson,
    subtitle: '从「更多」找回收起的工具。跟着台灯改顶栏，看猫咖裁图，再给拉花短片做一张方形封面。',
    steps: chapters.map(([id, title, body], i) => ({
      id,
      title,
      body,
      audio: '/learn/audio/' + toolbarId + '/' + id + '.mp3',
      image:
        i === 6 ? '/learn/media/latte-after.jpg' : i === 3 ? '/learn/media/lesson01-i2i.jpg' : toolbarLamp,
    })),
  };
}
// Order and visibility mirror the regular editor. Only component state is changed in this lesson.
export const tools = ['一键高清', '去白底', '画板', '一键分层', '图片编辑', '调色', '裁剪'] as const;
export type Tool = (typeof tools)[number];
export const roles: { label: string; goal: Tool[]; why: string }[] = [
  { label: '小屏审稿', goal: ['图片编辑'], why: '只留图片编辑，给横图多一点空间。' },
  {
    label: '海报交付',
    goal: ['一键高清', '一键分层', '图片编辑'],
    why: '保留分层和排版入口，低分辨率时再考虑高清。',
  },
  {
    label: '概念设计',
    goal: ['一键高清', '画板', '图片编辑'],
    why: '先画草图再调整构图。点高清前先确认费用。',
  },
];
export function toolbarPlan(visible: readonly Tool[]) {
  return {
    primary: tools.filter((t) => visible.includes(t)),
    more: tools.filter((t) => !visible.includes(t)),
  };
}
export function checkRole(visible: readonly Tool[], role: number) {
  const { goal } = roles[role];
  const { primary, more } = toolbarPlan(visible);
  const missing = more.filter((t) => goal.includes(t)),
    extra = primary.filter((t) => !goal.includes(t));
  return { missing, extra, ready: !missing.length && !extra.length };
}
export function changeTool(visible: readonly Tool[], tool: Tool) {
  return tools.filter((t) => (t === tool ? !visible.includes(t) : visible.includes(t)));
}
export const squareSize = 720;
export const centerCup = 410;
export function cropCheck(left: number) {
  if (left < 270) return '杯柄贴近右边，向右移一些。';
  if (left < 377) return '杯口还偏右，方框再往右一点。';
  if (left > 445) return '杯口偏左，方框往左收一点。';
  return '杯口已居中，右边也给杯柄留了空间。';
}
