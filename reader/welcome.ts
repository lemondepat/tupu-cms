export const welcomePath = '/academy/first-canvas';
export const welcomeTitle = '从新建画布到找回第一张图';
export const welcomeSummary = '给木窗猫咖建一张画布，放进窗边的橘猫。等它保存好，再回到「我的空间」找到它。';
export const welcomeFilmUrl = welcomePath + '?watch=1';
export const welcomeDrill = welcomePath + '?drill=1';
export const workKey = 'first-canvas.v1';
export const cat = '木窗猫咖';
export const photo = '/learn/media/lesson01-i2i.jpg';
export const noon = '/learn/media/lesson01-t2i.jpg';
export const chapterNames = [
  '新建画布',
  '给画布起名',
  '双击空白处',
  '放入随课图',
  '确认保存再返回',
  '找回画布',
];
export const instructions = [
  '从「设计空间」进入「我的空间」，点「新建画布」。如果只看到搜索结果，先清空关键词。',
  '点左上角的「未命名画布」，输入「木窗猫咖」或你想记住的名字，按回车确认。',
  '双击画布空白处，找到「添加资源」。在本练习里也可以点中间的按钮。',
  '点「上传文件」，选择木窗边的橘猫。这里用随课图模拟选文件，不读取你的相册。',
  '确认有图，停手等最后一轮「已自动保存」稳定。如果还在重连、离线或提示失败，留在原页，恢复后核对内容，再点左上「返回」。',
  '在「搜索画布」中输入标题的一部分。点击封面缩略图重开，对照标题和橘猫的照片。',
];
export type Scene = 'main' | 'pair' | 'folder' | 'twins';
const stages = ['home', 'empty', 'named', 'menu', 'choose', 'saving', 'ready', 'list', 'done'] as const;
type Stage = (typeof stages)[number];
export type Work = { stage: Stage; title: string };
export function practiceAt(step = 1): Work {
  const stage: Stage = (['home', 'empty', 'named', 'menu', 'ready', 'list'] as const)[step - 1] || 'home';
  return { stage, title: stage === 'empty' || stage === 'home' ? '' : cat };
}
export function restoreWork(saved: unknown): Work {
  const work = saved as Work;
  if (!work || !stages.includes(work.stage) || typeof work.title !== 'string' || work.title.length > 48)
    return practiceAt();
  if (work.stage === 'empty' || work.stage === 'home') return { stage: work.stage, title: '' };
  const title = work.title.trim();
  return title && title !== '未命名画布' ? { stage: work.stage, title } : practiceAt();
}
export const chapterOf = (work: Work) =>
  ({ home: 1, empty: 2, named: 3, menu: 4, choose: 4, saving: 5, ready: 5, list: 6, done: 6 })[work.stage];
export const fitsQuery = (title: string, q: string) => title.toLowerCase().includes(q.toLowerCase().trim());
export function fromUrl(search: string) {
  const p = new URLSearchParams(search);
  const value = Number(p.get('step'));
  const step = Number.isSafeInteger(value) && value >= 1 && value <= 6 ? value : 1;
  const watching = p.get('watch') === '1';
  const cue = Number(p.get('cue'));
  const scene: Scene = watching
    ? 'main'
    : p.get('pair') === '1'
      ? 'pair'
      : p.get('folder') === '1'
        ? 'folder'
        : p.get('twins') === '1'
          ? 'twins'
          : 'main';
  return {
    watching,
    step,
    scene,
    cue: p.has('cue') && Number.isFinite(cue) && cue >= 0 ? cue : undefined,
    example: !watching && scene === 'main' && (step > 1 || p.get('step') === '1'),
  };
}

export type WelcomeTopic = { chapter: number; task?: Exclude<Scene, 'main'> };
type Link = { href: string; label: string; video: boolean };
export function welcomeActions(topic: WelcomeTopic | undefined, custom: boolean, html?: string): Link[] {
  const links: Link[] = [];
  const add = (target: string) => {
    const part = target.match(/^\?drill=1&step=([1-6])$/);
    const film = target.match(/^\?watch=1&step=([1-6])$/);
    const exercise = target.match(/^\?drill=1&(pair|folder|twins)=1$/);
    const names: Record<string, string> = {
      pair: '练习整理两张图',
      folder: '试着找回画布',
      twins: '练习识别同名定稿',
    };
    const label = part
      ? '试做第 ' + part[1] + ' 步'
      : exercise
        ? names[exercise[1]]
        : film && !custom
          ? '看第一张画布实录 · 第 ' + film[1] + ' 章'
          : '';
    const href = welcomePath + target;
    if (label && !links.some((link) => link.href === href)) links.push({ href, label, video: !!film });
  };
  if (!topic) return links;
  if (html === undefined) {
    add('?drill=1&' + (topic.task ? topic.task + '=1' : 'step=' + topic.chapter));
    add('?watch=1&step=' + topic.chapter);
  } else {
    // Only actual anchors emitted by the server's Markdown parser can replace local actions.
    for (const [, href] of html.matchAll(/<a href="\/academy\/first-canvas(\?[^"]+)"/g))
      add(href.replaceAll('&amp;', '&'));
  }
  return links;
}
