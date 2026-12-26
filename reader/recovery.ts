export const recoveryPath = '/academy/canvas-recovery';
export const recoveryWatch = recoveryPath + '?watch=1';
export const recoveryDrill = recoveryPath + '?drill=1';
export const recoveryTitle = '保留现稿，找回上周的排版';
export const recoverySummary =
  '猫咖店主想再看一次午后版。把它单独取回来，保留已经定好的落日稿，再交一张两版对照图。';
export const recoveryKey = 'canvas-recovery.v1';
export const project = '木窗猫咖 · 周末';
export const duplicate = project + '（历史副本）';
export const currentLine = '落日场，周末见';
export const oldLine = '午后的木窗，等你来坐';
export const scenes = {
  sunset: '/learn/media/lesson01-i2i.jpg',
  noon: '/learn/media/lesson01-t2i.jpg',
  spare: '/learn/media/lesson01-t2i-basic.jpg',
};
export const versions = [
  { time: '2 天前', size: '712 B', nodes: 2, edges: 0 },
  { time: '12/12 15:30', size: '1 KB', nodes: 3, edges: 1 },
  { time: '12/11 10:00', size: '318 B', nodes: 1, edges: 0 },
];
export const tasks = [
  ['记住定稿，打开版本历史', '记住落日主图和「落日场，周末见」。现在要找回整套旧布局，点左侧「版本历史」。'],
  ['按时间展开记录', '店主记得上周六下午 3 点半有两张照片。先展开「2 天前」比较，再点「12/12 15:30」。'],
  [
    '核对两个数字',
    '文案、午后主图、备选图共 3 个节点，文案到主图有 1 条连线。核对无误后点「恢复到新画布」。也可以在课堂试试另一个按钮，看看它会改变什么。',
  ],
  ['看到覆盖警告就停下', '当前稿还要用。点「取消」，回到刚才那条记录。真实项目不要靠点击恢复来预览。'],
  ['打开历史副本', '选「恢复到新画布」。确认标题末尾有「历史副本」，检查午后图、备选图和文案之间的连线。'],
  ['回原稿核对一次', '从历史副本点「返回」，在「我的空间」打开落日缩略图。核对标题、图片和文案是否保留。'],
];
const sequence = {
  current: 1,
  list: 2,
  recent: 2,
  early: 2,
  target: 3,
  warning: 4,
  ready: 5,
  busy: 5,
  copy: 6,
  space: 6,
  done: 6,
};
export type RecoveryStage = keyof typeof sequence;
export const recoveryStep = (s: RecoveryStage) => sequence[s];
export function readStage(v: unknown): RecoveryStage {
  return typeof v === 'string' && Object.hasOwn(sequence, v) ? (v as RecoveryStage) : 'current';
}
export function stageAt(n: number): RecoveryStage {
  return (['current', 'list', 'target', 'warning', 'ready', 'copy'] as const)[n - 1] || 'current';
}
export const cases = {
  node: '找回图片节点',
  canvas: '找回整张画布',
  busy: '处理协作提示',
  late: '核对变动的数字',
  compare: '制作两版对照图',
};
export type RecoveryCase = keyof typeof cases;
export type RecoveryMode = 'desk' | 'watch' | 'node' | 'canvas' | 'compare';
export function recoveryEntry(query: string) {
  const p = new URLSearchParams(query);
  const n = p.get('step') || '';
  const jump = /^[1-6]$/.test(n);
  const cue = p.get('cue') || '';
  const k = p.get('case') || '';
  const watch = p.get('watch') === '1';
  const extra = !watch && Object.hasOwn(cases, k) ? (k as RecoveryCase) : undefined;
  const mode: RecoveryMode = watch
    ? 'watch'
    : extra === 'node' || extra === 'canvas' || extra === 'compare'
      ? extra
      : 'desk';
  return {
    mode,
    extra,
    step: jump ? Number(n) : 1,
    sample: !watch && jump && !extra,
    cue: watch && /^\d{1,9}$/.test(cue) ? Number(cue) : undefined,
  };
}

export function recoveryLinks(
  chapter: number | undefined,
  task: RecoveryCase | undefined,
  custom: boolean,
  html?: string,
) {
  const parts =
    html === undefined
      ? [
          task ? 'drill=1&case=' + task : 'drill=1&step=' + chapter,
          ...(chapter ? ['watch=1&step=' + chapter] : []),
        ]
      : Array.from(html.matchAll(/<a href="\/academy\/canvas-recovery\?([^"]+)"/g), (m) =>
          m[1].replaceAll('&amp;', '&'),
        );
  return [...new Set(parts)].flatMap((q) => {
    const act = q.match(/^drill=1&step=([1-6])$/);
    const watch = q.match(/^watch=1&step=([1-6])$/);
    const key = q.match(/^drill=1&case=([a-z]+)$/)?.[1];
    const label = act
      ? '练习第 ' + act[1] + ' 步'
      : watch && !custom
        ? '看找回旧稿实录 · 第 ' + watch[1] + ' 章'
        : key && Object.hasOwn(cases, key)
          ? cases[key as RecoveryCase]
          : '';
    return label ? [{ label, href: recoveryPath + '?' + q, video: !!watch }] : [];
  });
}
