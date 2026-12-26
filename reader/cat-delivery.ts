import JSZip from 'jszip';
import { catPoster, catKey, compactShop, sheet, noon, gold, type Light, type Order } from './cat-poster';

const renderer = '/learn/image-editor/assets/studio-render.js';
type Engine = { renderCat: (o: Order, l: Light, psd?: boolean) => Promise<Blob> };
export async function compose(order: Order, light: Light, psd = false) {
  const engine: Engine = await import(renderer);
  return engine.renderCat(order, light, psd);
}
export const lights = ['day', 'night'] as const;
export const titles = ['午后小憩', '日落之前'];
export const path = (src: string) => 'assets/' + src.split('/').at(-1);
export const proof = (order: Order) =>
  [
    '灵感图谱  /  猫咖橱窗练习',
    compactShop(order.shop),
    '01  午后小憩  14:30    cat-day.png    底片 lesson01-t2i.jpg',
    '02  日落之前  17:30    cat-night.png    底片 lesson01-i2i.jpg',
    '两张排版稿均为 1080 × 1350 PNG。原始样片均为 1200 × 896 JPG。时间是设计文案。',
    '核对猫的前爪、窗闩和毯边。' +
      (order.full
        ? '这版用了完整照片，请复核边缘和字号。'
        : '这版放大了局部，左侧窗闩不在画面内。如果要保留，请改用完整照片。'),
    (order.lockPhoto ? '照片层已锁定。' : '照片层可移动。') +
      (order.hideIssue ? '期号已隐藏。' : '期号保留。'),
    '两张图片来自教学样片，落日演练以木窗午后为参考。改写课堂文字不会改变照片。包内不保存你输入的提示词。',
    '此包保留两张独立的排版稿。未保存生成记录，不会自动运行。管理员可导入完整 ZIP，打开前核对本地字体。只需成图可取 assets 内的两张 cat- 前缀 PNG。',
  ].join('\r\n');
export async function packPair(order: Order, png: Blob[]) {
  const nodes = lights.map((l, i) => ({
    id: 'cat-' + l,
    type: 'image',
    position: { x: 60 + i * 540, y: 60 },
    data: {
      name: titles[i],
      origin: 'uploaded',
      status: 'idle',
      content: 'assets/cat-' + l + '.png',
      prompt: '',
      posterDoc: catPoster(order, l, path),
    },
  }));
  const zip = new JSZip();
  zip.file('README.txt', proof(order));
  zip.file(
    'canvas.json',
    JSON.stringify(
      { version: 1, title: '猫咖橱窗 · ' + compactShop(order.shop), workflow: { nodes, edges: [] } },
      null,
      2,
    ),
  );
  for (const src of [sheet, noon, gold]) {
    const r = await fetch(src, { mode: 'same-origin', redirect: 'error' });
    const data = new Uint8Array(await r.arrayBuffer());
    if (!r.ok || data[0] !== (src === sheet ? 137 : 255) || data[1] !== (src === sheet ? 80 : 216))
      throw Error('检查课件');
    zip.file(path(src), data);
  }
  for (const [i, node] of nodes.entries()) zip.file(node.data.content, await png[i].arrayBuffer());
  return new Blob([Uint8Array.from(await zip.generateAsync({ type: 'uint8array' }))], {
    type: 'application/zip',
  });
}
export function openCopy(order: Order, light: Light) {
  const key = catKey + light + '.';
  let n = Date.now();
  while (localStorage.getItem(key + n) !== null) n++;
  localStorage.setItem(key + n, JSON.stringify({ doc: catPoster(order, light), receipt: '' }));
  localStorage.setItem(key + 'active', String(n));
}
// Return three scalar choices only. Never paint URLs or serialized layers from browser storage.
export function takeProof(light: Light) {
  const key = catKey + light + '.';
  const id = localStorage.getItem(key + 'active');
  // The direct editor opens the base project. Saving it stores an empty active id,
  // whereas every classroom copy has a separate numeric suffix.
  if (id === null || (id !== '' && !/^\d{13}$/.test(id))) throw Error('没有存稿');
  const doc = JSON.parse(localStorage.getItem(id ? key + id : catKey + light) || 'null')?.doc;
  if (doc?.base?.src !== sheet || !Array.isArray(doc.layers)) throw Error('课件不匹配');
  type Layer = {
    id: string;
    kind: string;
    src?: string;
    hidden?: boolean;
    locked?: boolean;
    opacity: number;
    text?: string;
  };
  const find = (id: string, kind: string): Layer | undefined =>
    doc.layers.find((x: Layer) => x.id === id && x.kind === kind);
  const shop = find('shop', 'text'),
    issue = find('issue', 'text'),
    photo = find('cat', 'image');
  if (
    !shop ||
    shop.hidden ||
    !shop.opacity ||
    typeof shop.text !== 'string' ||
    !compactShop(shop.text) ||
    compactShop(shop.text) !== shop.text.trim() ||
    !issue ||
    !photo ||
    photo.hidden ||
    !photo.opacity ||
    photo.src !== (light === 'day' ? noon : gold)
  )
    throw Error('请保留店名、期号和照片');
  return { shop: compactShop(shop.text), hideIssue: !!issue.hidden, lockPhoto: !!photo.locked };
}
