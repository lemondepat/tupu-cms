// Shared by the isolated image editor and the in-browser composition exercise.
// Layers are painted bottom to top. The editor's list displays them in reverse.
export const depthId = 'design-image-layers';
export const depthRoute = '/academy/course-' + depthId;
export const depthDrill = depthRoute + '?drill=1';
export const depthEditor = '/learn/image-editor/?project=depth';
export const depthReceipt = 'tupu.learn.depth.result';
export const depthKey = 'tupu.depth.exercises.v1';
export const assets = {
  room: '/learn/media/lesson03-result.jpg',
  studio: '/learn/media/lesson10-recomp.jpg',
  back: '/learn/kits/depth-studio.png',
  shadow: '/learn/kits/depth-shadow.png',
  speaker: '/learn/kits/depth-speaker.png',
} as const;
export const depthOrder = ['shadow', 'echo', 'speaker', 'headline', 'caption', 'index'] as const;
export const hero = '听见层次';
export const slogan = '声音提案';
export const textColor = '#f1f1e6';
export const spot = '#d4f48d';
export const depthTasks = [
  [
    '把「背景大字」移到「音箱主体」下面。',
    '先选「背景大字」，下移一层。看到银色顶盖完整露出，再看大字有没有被压在投影后面。',
  ],
  [
    '将「主标题」改为「听见层次」。',
    '双击画面里的「声音提案」，全选后输入新标题。主标题留在音箱左边，避开网孔。',
  ],
  ['锁定「音箱主体」。', '确认音箱和投影仍然贴合，再点音箱主体右侧的锁。这样改其他文字时不易挪动产品。'],
] as const;
type AssetPath = (url: string) => string;
export function depthPoster(path: AssetPath = (src) => src, done = false) {
  const full = { angle: 0, opacity: 1 };
  const text = { ...full, kind: 'text', align: 'left', fill: textColor };
  const image = { ...full, kind: 'image', x: 0, y: 0, w: 1280, h: 960 };
  const shadow = { ...image, id: 'shadow', name: '接触投影', src: path(assets.shadow) };
  const product = { ...image, id: 'speaker', name: '音箱主体', src: path(assets.speaker), locked: done };
  const headline = {
    ...text,
    id: 'headline',
    name: '主标题',
    x: 75,
    y: 424,
    w: 348,
    h: 82,
    size: 59,
    weight: 700,
    text: done ? hero : slogan,
  };
  const caption = {
    ...text,
    id: 'caption',
    name: '产品说明',
    x: 78,
    y: 516,
    w: 356,
    h: 38,
    size: 24,
    weight: 500,
    text: '无线音箱   /   鼠尾草绿',
  };
  const index = {
    ...text,
    id: 'index',
    name: '系列编号',
    x: 880,
    y: 437,
    w: 320,
    h: 56,
    size: 32,
    fill: spot,
    weight: 600,
    align: 'right',
    text: '01     /     SAGE',
  };
  const echo = {
    ...text,
    id: 'echo',
    name: '背景大字',
    x: 20,
    y: 14,
    w: 1240,
    h: 442,
    align: 'center',
    fill: spot,
    size: 397,
    letterSpacing: -26,
    weight: 800,
    text: 'ECHO',
  };
  return {
    version: 1,
    base: { src: path(assets.back), w: 1280, h: 960 },
    layers: [shadow, ...(done ? [echo, product] : [product, echo]), headline, caption, index],
    sources: [
      { base: true, url: path(assets.back), label: '影棚底图', ids: [] },
      { url: path(assets.shadow), label: shadow.name, ids: ['shadow'] },
      { url: path(assets.speaker), label: product.name, ids: ['speaker'] },
    ],
  };
}
type Item = { id: string; kind: string; hidden?: boolean; opacity: number; text?: string; locked?: boolean };
export function depthChecks(doc: { layers: Item[] }): [boolean, boolean, boolean] {
  const order = doc.layers.filter((l) => !l.hidden && l.opacity > 0);
  const subject = order.findIndex((l) => l.id === 'speaker' && l.kind === 'image');
  const floor = order.findIndex((l) => l.id === 'shadow' && l.kind === 'image');
  const large = order.findIndex((l) => l.id === 'echo' && l.kind === 'text' && l.text?.trim());
  const title = order.find((l) => l.id === 'headline' && l.kind === 'text');
  return [
    floor >= 0 && floor < large && large < subject,
    title?.text?.trim() === '听见层次',
    subject >= 0 && !!order[subject].locked,
  ];
}

export const depthFilmUrl = depthDrill + '&studio=1';
export const depthWorkspace = depthDrill + '&step=9';
export const depthMaskUrl = depthDrill + '&step=11';
export const colors = [
  ['青柠', spot],
  ['象牙白', '#f1f1e6'],
  ['杏橙', '#ffb178'],
  ['雾蓝', '#a7d2fb'],
] as const;
export type Plan = {
  behind: boolean;
  locked: boolean;
  shadow: boolean;
  title: string;
  color: string;
  offset: number;
};
export function standard(done = false): Plan {
  return { behind: done, locked: done, shadow: true, title: done ? hero : slogan, color: spot, offset: 0 };
}
export function compactTitle(text: string) {
  return Array.from(
    text
      .normalize('NFC')
      .replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
      .trim(),
  )
    .slice(0, 5)
    .join('');
}
export function safePlan(data?: Partial<Plan>): Plan {
  return {
    behind: data?.behind === true,
    locked: data?.locked === true,
    shadow: data?.shadow !== false,
    title: typeof data?.title === 'string' ? compactTitle(data.title) : slogan,
    color: colors.find(([, c]) => c === data?.color)?.[1] || spot,
    offset:
      typeof data?.offset === 'number' && Number.isFinite(data.offset)
        ? Math.round(Math.max(-24, Math.min(156, data.offset)))
        : 0,
  };
}
export function project(data: Plan, path?: AssetPath) {
  const s = safePlan(data);
  const doc = depthPoster(path, s.behind);
  for (const item of doc.layers) {
    if (item.id === 'shadow' && !s.shadow) Object.assign(item, { hidden: true });
    if (item.id === 'speaker') Object.assign(item, { locked: s.locked });
    if (item.id === 'headline') Object.assign(item, { text: s.title || ' ' });
    if (item.id === 'echo' || item.id === 'index') Object.assign(item, { fill: s.color });
    if (item.id === 'echo') item.y += s.offset;
  }
  return doc;
}
