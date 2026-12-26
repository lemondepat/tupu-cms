import type { Kit } from './canvas-kit';

export const referenceName = '品牌参考 · 植物艺术展海报';
export const agentBrief =
  '请参考 @' +
  referenceName +
  ' 做官网横幅 16:9 和手机开屏 9:16 各一张。保留虞美人和品牌蓝，横幅右侧给标题留白。第一轮只列构图清单，不出图。';
export const pitchSource = '/learn/media/lesson03-ref-subject.jpg';
export type Scene = 'reading' | 'dinner';
export const scenes: Scene[] = ['reading', 'dinner'];
export const names = { reading: '午后阅读', dinner: '双人晚餐' };
export const sceneImage = (scene: Scene) => '/learn/kits/lesson06-' + scene + '.png';
export const pitchRequest = (scene: Scene) =>
  '为鼠尾草绿音箱写一版「' +
  names[scene] +
  '」场景的商品文案。新建一个名为「音箱商品文案」的文本节点，写入 10 字以内的标题和 50 字以内的正文。只写文案，不运行其他生成任务。';
// The main site's lesson 6 uses these two different conditions. They are not
// predictions about production model behavior.
export const copyScene = (brief: string): Scene => (brief.includes('晚餐') ? 'dinner' : 'reading');
export const lightScene = (prompt: string): Scene => (/晚餐|餐桌|餐厅/.test(prompt) ? 'dinner' : 'reading');
export const validPlugin = (name: string) =>
  name.trim().length <= 64 && /^[\p{Script=Han}A-Za-z0-9_-]+$/u.test(name.trim());
export type Pitch = { title: string; body: string; plugin: string; light: string };
export const examples: Record<Scene, Pitch> = {
  reading: {
    title: '翻一页，听一曲',
    body: '把鼠尾草绿音箱放在沙发旁，选一张钢琴专辑。午后的阅读时光，就从昨天折角的那一页继续。',
    plugin: '窗边阅读',
    light: '保留鼠尾草绿音箱的外形和颜色，让午后阳光从窗边斜照进来，在茶几上放一本翻开的书。',
  },
  dinner: {
    title: '给晚餐配一首歌',
    body: '热汤上桌，窗外的灯一盏盏亮起。把鼠尾草绿音箱放在餐桌一角，选一首爵士乐，和喜欢的人慢慢吃。',
    plugin: '晚餐暖光',
    light:
      '保留鼠尾草绿音箱的外形和颜色，放到晚餐桌上。用暖色吊灯照亮音箱，旁边放一碗热汤，窗外是傍晚的蓝色天空。',
  },
};
export const clean = (text: string) => text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
export type PitchBook = { current: Scene; reading: Pitch; dinner: Pitch };
export function readBook(value: unknown): PitchBook {
  const original: PitchBook = { current: 'reading', ...examples };
  if (!value || typeof value !== 'object') return original;
  const data = value as Partial<PitchBook>;
  if (data.current === 'dinner') original.current = 'dinner';
  for (const scene of scenes) {
    const item = data[scene];
    if (!item || typeof item !== 'object') continue;
    const { title, body, light, plugin } = item;
    if ([title, body, light, plugin].every(t => typeof t === 'string' && t.length <= 500))
      original[scene] = { title, body, light, plugin };
  }
  return original;
}
export function reviewPitch(scene: Scene, p: Pitch) {
  const title = clean(p.title),
    body = clean(p.body);
  if (!title || !body) return '把标题和正文都填好，再看整页。';
  if ([...title].length > 10 || [...body].length > 50)
    return '这页留给标题 10 个字，正文 50 个字。请把文案缩短一点。';
  if (!validPlugin(p.plugin))
    return '插件名限 64 字符，可用汉字、英文、数字、短横线和下划线，中间不要留空格。';
  if (!p.light.trim()) return '给图片写一句布光提示词。';
  if (lightScene(p.light) !== scene)
    return (
      '你选了' + names[scene] + '，布光提示词却会回放' + names[lightScene(p.light)] + '图。请核对场景词。'
    );
  return '';
}
export function proposalKit(scene: Scene, p: Pitch): Kit {
  const reason = reviewPitch(scene, p);
  if (reason) throw Error(reason);
  return {
    title: '鼠尾草绿音箱 · ' + names[scene],
    mode: 'agent',
    sources: [
      { label: '音箱产品照', type: 'image', url: pitchSource },
      { label: '客厅主图', type: 'image', url: '/learn/media/lesson03-result.jpg' },
    ],
    examples: [{ label: names[scene] + ' · 演练样图', type: 'image', url: sceneImage(scene) }],
    prompt: pitchRequest(scene),
    notes: [
      { name: '音箱商品文案', content: clean(p.title) + '\n\n' + clean(p.body) },
      { name: p.plugin.trim(), content: p.light.trim() },
    ],
    tip: '这份画布保留了文案和布光提示词，图片使用配套样稿。需要正式使用时，请重新选择素材并确认生成方式。插件正文以文本保留，不会自动创建或发布插件。',
  };
}
export function planFeedback(brief: string, selection: string, manual: boolean) {
  const issues: string[] = [];
  if (selection !== referenceName || !brief.includes('@' + selection))
    issues.push(
      selection
        ? '选错素材或标签已失效。请重新选择花展海报。'
        : '文字里写了名字也可能没有引用。点「@ 引用素材」并选择花展海报。',
    );
  if (!manual) issues.push('这次只想看计划。请先把「自动生成」切到「手动确认」。');
  const normalized = brief.normalize('NFKC').replace(/[：∶]/g, ':').replace(/\s+/g, '');
  if (
    !/(?:横幅|横版|官网).{0,6}16:9(?!\d)|(?<!\d)16:9.{0,6}(?:横幅|横版|官网)/.test(normalized) ||
    !/(?:手机|开屏|竖版).{0,6}9:16(?!\d)|(?<!\d)9:16.{0,6}(?:手机|开屏|竖版)/.test(normalized) ||
    /(?:横幅|横版|官网)(?:比例|画幅|为|是|用|做|取|按|[:（(])*9:16|(?:手机|开屏|竖版)(?:比例|画幅|为|是|用|做|取|按|[:（(])*16:9/.test(
      normalized,
    )
  )
    issues.push('核对两个版位。横幅 16:9，手机开屏 9:16。');
  if (
    !/花|虞美人/.test(brief.replace('@' + referenceName, '')) ||
    !brief.includes('蓝') ||
    !/右.{0,8}(留|空)/.test(brief)
  )
    issues.push('请写明花朵和品牌蓝要保留，横幅右侧要留白。');
  if (
    !/清单|计划|方案|规划/.test(brief) ||
    !/不(?:要|先|执行)?(?:生成|出图)|(?:仅|只)(?:提供|给|写|列|要|出|做)(?:构图|拍摄)?(?:清单|计划|方案|规划)|确认后/.test(
      brief,
    )
  )
    issues.push('说明第一轮只看清单，暂不生成图片。');
  return issues;
}
