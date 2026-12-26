// A shared grid for two 4:5 window cards. Only these lesson files may enter the renderer.
export const sheet = '/learn/kits/cat-paper.png';
export const noon = '/learn/media/lesson01-t2i.jpg';
export const gold = '/learn/media/lesson01-i2i.jpg';
export type Light = 'day' | 'night';
export type Order = { shop: string; full: boolean; hideIssue?: boolean; lockPhoto?: boolean };
export const defaultOrder = { shop: '树影猫咖', full: true };
export const catPractice = '/learn/image-editor/?project=cat';
export const catKey = 'tupu.cat.exercises.v1.';
export const catTasks = [
  ['把店名改成「木窗猫咖」。', '双击左上角店名。手机上也可以选中店名图层后编辑文字。'],
  ['锁定橘猫照片。', '在图层面板里找到「橘猫照片」，点锁，避免下次移动文字时误动图片。'],
  ['隐藏右上角的期号。', '点「期号」旁的眼睛。只关掉期号，保留店名和时刻。'],
];
type Layer = { id: string; kind: string; text?: string; hidden?: boolean; locked?: boolean; opacity: number };
export function catChecks(doc: { layers: Layer[] }) {
  const shown = (id: string, k: string) =>
    doc.layers.find((l) => l.kind === k && l.id === id && !l.hidden && l.opacity > 0);
  return [
    shown('shop', 'text')?.text?.trim() === '木窗猫咖',
    !!shown('cat', 'image')?.locked,
    doc.layers.some((l) => l.kind === 'text' && l.id === 'issue' && !!l.hidden),
  ];
}
export function compactShop(shop: string) {
  return Array.from(
    shop
      .normalize('NFC')
      .replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
      .trim(),
  )
    .slice(0, 10)
    .join('');
}
export function catPoster(order: Order, light: Light, path: (s: string) => string = (s) => s) {
  const day = light === 'day',
    full = order.full;
  const base = path(sheet),
    src = path(day ? noon : gold);
  const color = day ? '#24392a' : '#fff1d9',
    paper = day ? '#f5f1e4' : '#572719',
    mark = day ? '#eeac38' : '#ff8159';
  const layer = { angle: 0, opacity: 1 };
  const rect = (id: string, name: string, x: number, y: number, w: number, h: number, fill = color) => ({
    ...layer,
    kind: 'rect',
    id,
    name,
    x,
    y,
    w,
    h,
    fill,
  });
  const label = (
    id: string,
    name: string,
    text: string,
    x: number,
    y: number,
    w: number,
    size: number,
    weight = 500,
    spacing = 0,
    right = false,
  ) => ({
    ...layer,
    kind: 'text',
    id,
    name,
    text,
    fill: color,
    font: 'noto-sans',
    align: right ? 'right' : 'left',
    x,
    y,
    w,
    h: size * 1.13,
    size,
    letterSpacing: spacing,
    weight,
    lineHeight: 1.1,
  });
  // The native layer is positioned before the source-pixel crop is applied.
  const zoom = 1080 / 825;
  const photo = {
    ...layer,
    kind: 'image',
    name: '橘猫照片',
    id: 'cat',
    src,
    ...(order.lockPhoto ? { locked: true } : {}),
    ...(full
      ? { x: 60, y: 348, w: 960, h: 716.8 }
      : {
          x: -345 * zoom,
          y: 348 - 201 * zoom,
          w: 1200 * zoom,
          h: 896 * zoom,
          crop: { x: 345, y: 201, w: 825, h: 616 },
        }),
  };
  return {
    version: 1,
    base: { src: base, w: 1080, h: 1350 },
    layers: [
      rect('paper', '纸色', 0, 0, 1080, 1350, paper),
      label('shop', '店名', compactShop(order.shop) || defaultOrder.shop, 60, 52, 660, 38, 600, 70),
      {
        ...label('issue', '期号', day ? '01   /   02' : '02   /   02', 700, 58, 320, 27, 500, 74, true),
        ...(order.hideIssue ? { hidden: true } : {}),
      },
      rect('rule', '分隔线', 60, 128, 960, 2),
      label('title', '主标题', day ? '午后小憩' : '日落之前', 54, 157, 741, 132, 600, -18),
      { ...rect('sun', '日光', 853, day ? 166 : 200, 130, 130, mark), kind: 'ellipse' },
      ...(day ? [] : [rect('cover', '地平线', 849, 266, 144, 70, paper)]),
      rect('skyline', '天际线', 819, day ? 296 : 266, 201, 3),
      photo,
      label('time', '时刻', day ? '14:30' : '17:30', 55, full ? 1117 : 1184, 435, 104, 400, -32),
      label(
        'subtitle',
        '短句',
        day ? '听一听树叶' : '再坐一会儿',
        554,
        full ? 1139 : 1193,
        466,
        47,
        500,
        60,
        true,
      ),
      label(
        'english',
        '英文小字',
        day ? 'AFTERNOON' : 'GOLDEN HOUR',
        521,
        full ? 1214 : 1264,
        499,
        25,
        500,
        190,
        true,
      ),
    ],
    sources: [
      { base: true, url: base, label: '竖版底纸', ids: [] },
      { url: src, label: '橘猫照片', ids: ['cat'] },
    ],
  };
}
