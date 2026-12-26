export const assetPath = '/academy/asset-library';
export const assetTitle = '把定稿带到下一张画布';
export const assetSummary = '橱窗照已经选好了。把橘猫存进个人数字资产，再取出来做一张猫咖的周末海报。';
export const assetWatch = assetPath + '?watch=1';
export const assetDrill = assetPath + '?drill=1';
export const assetKey = 'asset-library.v1';
export const folderName = '木窗定稿';
export const photos = {
  evening: { name: '落日', src: '/learn/media/lesson01-i2i.jpg', prompt: '给木窗覆上傍晚的暖光。' },
  day: { name: '午后', src: '/learn/media/lesson01-t2i.jpg', prompt: '午后的木窗旁，留一点绿意。' },
};
export const captions = [
  '先选对保存入口',
  '核对资产库的归属',
  '建文件夹，存入定稿',
  '换到海报画布',
  '打开刚才的文件夹',
  '把图放进画布',
];
export const actions = [
  '在「木窗猫咖 · 定稿」里，右键点击橘猫照片，选「加入数字资产」。触屏练习可以点照片打开菜单。',
  '看一眼「放到」后面的资产库名称。这次只练个人库，点「文件夹」旁的选项，再选「+ 新建文件夹…」。',
  '在「新文件夹名」中输入「木窗定稿」，点「加入」。以后同一项目的素材就能放在一起。',
  '看到「已加入数字资产」后，先确认画布同步完成。点左上「返回」，打开「木窗猫咖 · 海报」的缩略图。',
  '点击海报画布左侧的「数字资产」，确认仍是个人库，点开你刚才创建的文件夹。',
  '按住缩略图拖到空白处。也可以点「展开大面板」，再点图片上的「加入画布」。检查出现的新图片节点。',
];
export type Version = keyof typeof photos;
const steps = { source: 1, pick: 2, name: 3, added: 4, space: 4, target: 5, folders: 5, folder: 6, done: 6 };
type Stage = keyof typeof steps;
export type AssetWork = { stage: Stage; version: Version; folder: string; pin: boolean; star: boolean };
export const stepOf = (s: AssetWork) => steps[s.stage];
export function startAsset(step = 1, version: Version = 'evening'): AssetWork {
  const stage = (['source', 'pick', 'name', 'added', 'target', 'folder'] as const)[step - 1] || 'source';
  return { stage, folder: steps[stage] >= 4 ? folderName : '', pin: false, star: false, version };
}
export function restoreAsset(value: unknown): AssetWork {
  const s = value as AssetWork;
  if (
    !s ||
    typeof s.stage !== 'string' ||
    !Object.hasOwn(steps, s.stage) ||
    !['day', 'evening'].includes(s.version) ||
    typeof s.folder !== 'string'
  )
    return startAsset();
  const folder = stepOf(s) >= 4 ? s.folder.trim() : '';
  if (stepOf(s) >= 4 && (!folder || folder.length > 24 || folder === '收藏')) return startAsset();
  return { stage: s.stage, folder, pin: s.pin === true, star: s.star === true, version: s.version };
}
export function readAssetUrl(query: string) {
  const p = new URLSearchParams(query);
  const watch = p.get('watch') === '1';
  const n = p.get('step') || '';
  const step = /^[1-6]$/.test(n) ? Number(n) : 1;
  const cue = Number(p.get('cue'));
  return {
    watch,
    step,
    cue: p.has('cue') && Number.isSafeInteger(cue) && cue >= 0 ? cue : undefined,
    sample: !watch && /^[1-6]$/.test(n),
    past: !watch && p.get('past') === '1',
    find:
      !watch &&
      p.get('drill') === '1' &&
      p.get('find') === '1' &&
      !p.has('step') &&
      !p.has('poster') &&
      !p.has('past'),
    poster: !watch && p.get('poster') === '1',
  };
}
export function assetTopicLinks(
  chapter: number,
  task: 'poster' | 'past' | 'find' | undefined,
  custom: boolean,
  html?: string,
) {
  const targets =
    html === undefined
      ? [task ? 'drill=1&' + task + '=1' : 'drill=1&step=' + chapter, 'watch=1&step=' + chapter]
      : [...html.matchAll(/<a href="\/academy\/asset-library\?([^"]+)"/g)].map((m) =>
          m[1].replaceAll('&amp;', '&'),
        );
  return Array.from(new Set(targets)).flatMap((q) => {
    const part = q.match(/^drill=1&step=([1-6])$/);
    const video = q.match(/^watch=1&step=([1-6])$/);
    const label = part
      ? '练习第 ' + part[1] + ' 步'
      : video && !custom
        ? '看数字资产实录 · 第 ' + video[1] + ' 章'
        : q === 'drill=1&find=1'
          ? '练习用提示词找图'
          : q === 'drill=1&past=1'
            ? '从历史版本取图'
            : q === 'drill=1&poster=1'
              ? '排版并下载海报'
              : '';
    return label ? [{ href: assetPath + '?' + q, label, video: !!video }] : [];
  });
}
