import { loadPhoto, photoBlob } from './pitch-slide';
import { after, before, notes, type Receipt } from './tulip';
import {
  height,
  width,
  assess,
  diagnosis,
  progressLine,
  type Point,
  type Action,
  type Work,
  type Stroke,
  type Summary,
} from './tulip-logic';

export type Study = {
  original: ImageData;
  flowers: ImageData;
  classes: Uint8Array;
  fill: (im: ImageData, loc: { x: number; y: number }, t: number) => Uint8Array;
};
export function surface() {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d', { willReadFrequently: true })!;
}
function shape(ctx: CanvasRenderingContext2D, pts: Point[]) {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const pair of pts.slice(1)) ctx.lineTo(...pair);
  ctx.closePath();
  ctx.fill();
}
// Reference areas for feedback are inside the old object and its cast shadow.
// The two optional practice selections deliberately include a slim margin.
function regions() {
  const c = surface();
  c.fillStyle = '#030000';
  c.fillRect(0, 0, 830, height);
  c.fillStyle = '#010000';
  shape(c, [
    [1007, 160],
    [1076, 160],
    [1086, 231],
    [1117, 305],
    [1102, 570],
    [1097, 637],
    [1065, 670],
    [974, 666],
    [940, 631],
    [952, 411],
    [955, 300],
    [997, 230],
  ]);
  c.fillStyle = '#020000';
  shape(c, [
    [960, 668],
    [1030, 682],
    [1086, 637],
    [1110, 651],
    [1280, 786],
    [1280, 960],
    [1256, 960],
  ]);
  const pix = c.getImageData(0, 0, width, height).data,
    classes = new Uint8Array(width * height);
  for (let i = 0; i < classes.length; i++) if (pix[i * 4 + 3] === 255) classes[i] = pix[4 * i];
  return classes;
}
async function frame(url: string) {
  const img = await loadPhoto(url);
  if (img.naturalWidth !== width || img.naturalHeight !== height) throw Error('请核对早餐图尺寸');
  const c = surface();
  c.drawImage(img, 0, 0);
  return c.getImageData(0, 0, width, height);
}
export async function prepare(): Promise<Study> {
  const engine = '/learn/sketch-board/assets/wand.js';
  const [original, flowers, { floodSelect }] = await Promise.all([
    frame(before),
    frame(after),
    import(engine),
  ]);
  if (typeof floodSelect !== 'function') throw Error('请同步画板');
  return { original, flowers, fill: floodSelect, classes: regions() };
}
export function draw(ctx: CanvasRenderingContext2D, a: Stroke, outline = false) {
  const [x, y] = a.points[0],
    [endX, endY] = a.points.at(-1)!;
  if (a.tool === 'rect') {
    if (outline) ctx.strokeRect(x, y, endX - x, endY - y);
    else ctx.fillRect(x, y, endX - x, endY - y);
  } else {
    ctx.lineWidth = a.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (a.points.length === 1) ctx.lineTo(x + 0.05, y);
    else for (const point of a.points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }
}
function select(data: Study, actions: Action[]) {
  const canvas = surface(),
    result = new Uint8Array(width * height);
  let start = actions.length - 1;
  while (start >= 0 && actions[start].tool !== 'clear') start--;
  for (let i = start + 1; i < actions.length; i++) {
    const a = actions[i];
    if (a.tool === 'wand') {
      const [x, y] = a.points[0];
      const region = data.fill(data.original, { x, y }, a.size);
      const img = canvas.getImageData(0, 0, width, height);
      for (let k = 0; k < region.length; k++) if (region[k]) img.data[4 * k + 3] = 255;
      canvas.putImageData(img, 0, 0);
    } else if (a.tool === 'bottle') {
      canvas.fillRect(898, 124, 264, 580);
    } else if (a.tool === 'shadow') {
      shape(canvas, [
        [900, 628],
        [1100, 572],
        [1280, 708],
        [1280, 960],
        [1202, 960],
      ]);
    } else if ('points' in a) {
      canvas.globalCompositeOperation = a.tool === 'erase' ? 'destination-out' : 'source-over';
      draw(canvas, a);
      canvas.globalCompositeOperation = 'source-over';
    }
  }
  const alpha = canvas.getImageData(0, 0, width, height).data;
  for (let i = 0; i < result.length; i++) result[i] = alpha[i * 4 + 3] > 127 ? 1 : 0;
  return result;
}
export type Result = { mask: Uint8Array; summary: Summary };
export function analyse(study: Study, actions: Action[]): Result {
  const mask = select(study, actions);
  return { mask, summary: assess(mask, study.classes) };
}
export type Display = 'tint' | 'proof' | 'mask';
export function render(study: Study, mask: Uint8Array, mode: Display) {
  const rgba = new ImageData(width, height);
  const data = rgba.data;
  const base = study.original.data,
    other = study.flowers.data;
  for (let i = 0; i < mask.length; i++) {
    const offset = 4 * i;
    if (mode === 'mask') data[offset] = data[offset + 1] = data[offset + 2] = mask[i] ? 255 : 0;
    else if (mode === 'tint' && mask[i]) {
      data[offset] = base[offset] * 0.47 + 123;
      data[offset + 1] = base[offset + 1] * 0.47 + 36;
      data[offset + 2] = base[offset + 2] * 0.47 + 32;
    } else {
      const src = mask[i] && mode === 'proof' ? other : base;
      data[offset] = src[offset];
      data[offset + 1] = src[offset + 1];
      data[offset + 2] = src[offset + 2];
    }
    data[offset + 3] = 255;
  }
  return rgba;
}
export function statement(work: Work, s: Summary, receipt: Receipt | undefined, attached = false) {
  return [
    '窗边早餐 · 修图交接',
    '原件 1280 × 960 像素。咖啡馆要保留拉花、可颂、窗光与木纹。',
    '',
    '本次修图说明',
    work.text.trim() || '尚未写说明。请补充要改的物件、投影方向与保留项。',
    work.linked
      ? '接入练习的是' + { water: '早餐原片。', notes: '示意标注图。', flowers: '郁金香样片。' }[work.source]
      : '未在接图练习中连线。',
    '',
    '课堂范围',
    ...(s.pixels
      ? [
          progressLine(s),
          diagnosis(s),
          '白色取自白花样片，黑色取自原片。沿边界直接试拼，未做羽化。请检查瓶底和木纹接缝。',
        ]
      : ['课堂未圈选。本包没有黑白范围和试拼稿。']),
    '范围来自课堂练习。实际画板提交的是有色轮廓参考图。两者不自动同步。',
    '',
    '画板检查',
    ...(receipt
      ? [
          receipt.prompt,
          receipt.count +
            ' 个标记 · ' +
            (receipt.region ? '改选中区域' : '整张重画') +
            ' · ' +
            (receipt.copy ? '新建节点' : '覆盖本图'),
        ]
      : ['没有从画板带回记录。']),
    '03 是课堂提供的红框和蓝色套索示意图。',
    attached ? '07 是本次另外附上的画板标注，请以图上实际颜色为准。' : '本包没有另附个人标注。',
    '',
    '交付前逐项确认',
    '□ 复查桌沿、拉花和盘子。',
    '□ 核对花朵颜色、数量与投影方向。',
    '□ 检查水瓶反光和有色标注是否残留。',
    '□ 如果只要空桌，另行准备空桌成片。',
    '课程使用固定样片，修改文字不会生成新图。试拼和样片只供判断范围。',
  ].join('\r\n');
}
export async function exportStudy(
  kind: 'proof' | 'mask' | 'zip',
  study: Study,
  result: Result,
  work: Work,
  receipt?: Receipt,
  annotation?: HTMLCanvasElement,
) {
  const png = async (mode: Display) => {
    const context = surface();
    context.putImageData(render(study, result.mask, mode), 0, 0);
    return photoBlob(context.canvas);
  };
  if (kind !== 'zip') return png(kind);
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const files = [before, after, notes];
  for (const [i, url] of files.entries()) {
    const resp = await fetch(url, { credentials: 'omit', redirect: 'error' });
    if (!resp.ok) throw Error('课件下载失败');
    zip.file(['01-原片.jpg', '02-白花样片.jpg', '03-画板标注示例.png'][i], await resp.arrayBuffer());
  }
  if (result.summary.pixels) {
    zip.file('04-黑白范围.png', await (await png('mask')).arrayBuffer());
    zip.file('05-试拼.png', await (await png('proof')).arrayBuffer());
  }
  zip.file('06-修图说明.txt', statement(work, result.summary, receipt, !!annotation));
  if (annotation) zip.file('07-我的画板标注.png', await (await photoBlob(annotation)).arrayBuffer());
  return zip.generateAsync({ type: 'blob' });
}
