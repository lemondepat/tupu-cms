import JSZip from 'jszip';
import { checkPng, byteLimit, sizeHint, PngIssue } from './alpha-pixels';

import { photoBlob } from './pitch-slide';
import { prepare, choices, handoff, drawing, still, type Plan } from './sketch';

export type Annotation = { art: HTMLCanvasElement; sample: boolean };
export async function annotationFrom(file: Blob, sample = false): Promise<Annotation> {
  if (file.size > byteLimit) throw new PngIssue(sizeHint);
  const raw = await file.arrayBuffer();
  checkPng(new Uint8Array(raw));
  // Normalize the pupils' drawings to image pixels. Do not transport file names or metadata.
  const bitmap = await createImageBitmap(new Blob([raw], { type: 'image/png' }));
  try {
    const art = document.createElement('canvas');
    art.width = bitmap.width;
    art.height = bitmap.height;
    const p = art.getContext('2d');
    if (!p) throw Error('无法绘制');
    p.drawImage(bitmap, 0, 0);
    return { art, sample };
  } finally {
    bitmap.close();
  }
}
type Pair = readonly [HTMLImageElement, HTMLImageElement];
// The drawing and the render use the same 4:3 frame. Always fit both, with no cropping.
export function paintStudy(canvas: HTMLCanvasElement, pair: Pair, plan: Plan, mark?: Annotation) {
  const form = prepare(plan);
  const chosen = choices[form.finish];
  canvas.width = 1800;
  canvas.height = 1200;
  const context = canvas.getContext('2d');
  if (!context) throw Error('无法绘制设计稿');
  const p = context;
  const paper = '#f2efe8',
    ink = '#242421',
    dim = '#615d53',
    gold = '#a5794b';
  function text(
    s: string,
    x: number,
    y: number,
    fontsize: number,
    width: number,
    weight = 500,
    color = ink,
    align: CanvasTextAlign = 'left'
  ) {
    const use = (px: number) => {
      p.font = weight + ' ' + px + 'px "Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif';
    };
    use(fontsize);
    const w = p.measureText(s).width;
    if (w > width) use(Math.max(16, Math.floor((fontsize * width) / w)));
    p.fillStyle = color;
    p.textBaseline = 'alphabetic';
    p.textAlign = align;
    p.fillText(s, x, y, width);
  }
  function bar(x: number, y: number, w: number, color = '#afa99d') {
    p.fillStyle = color;
    p.fillRect(x, y, w, 1.5);
  }
  p.fillStyle = paper;
  p.fillRect(0, 0, 1800, 1200);
  p.imageSmoothingEnabled = true;
  p.imageSmoothingQuality = 'high';
  p.fillStyle = gold;
  p.fillRect(66, 64, 23, 23);
  text('F O R M     /     0 1', 111, 86, 25, 360, 640);
  text('桌面照明     /     材质提案', 1734, 86, 28, 520, 600, ink, 'right');
  bar(66, 115, 1668, ink);
  text(form.name || '未命名', 62, 217, 78, 905, 610);
  text('A     /     香槟金', 1070, 211, 31, 390, 560, dim, 'right');
  text(mark ? '01    画板批注' : '01    结构参考', 1136, 210, 30, 292, 620);
  text(mark ? (mark.sample ? '课程示例' : '随附稿') : '4 : 3', 1734, 210, 24, 156, 540, dim, 'right');
  p.drawImage(pair[1], 66, 259, 1004, 753);
  if (mark) {
    const { art } = mark;
    const scale = Math.min(598 / art.width, 448.5 / art.height);
    const w = scale * art.width,
      h = scale * art.height;
    p.fillStyle = '#fff';
    p.fillRect(1136, 259, 598, 448.5);
    p.drawImage(art, 1136 + (598 - w) / 2, 259 + (448.5 - h) / 2, w, h);
  } else p.drawImage(pair[0], 1136, 259, 598, 448.5);
  text('02    灯罩材质', 1136, 775, 30, 370, 620);
  bar(1136, 800, 598);
  const rows = [
    ['#b48b5f', 'A　香槟金拉丝金属', '教学样片'],
    [chosen.ink, 'B　' + chosen.material, '待试样'],
  ];
  rows.forEach(([color, label, status], i) => {
    const y = 836 + i * 93;
    p.fillStyle = color;
    p.beginPath();
    p.arc(1166, y + 26, 26, 0, 2 * Math.PI);
    p.fill();
    text(label, 1215, y + 34, 26, 363, 590);
    text(status, 1734, y + 34, 24, 128, 480, dim, 'right');
  });
  bar(66, 1051, 1668, ink);
  text('核对记录', 66, 1112, 28, 180, 640);
  const chars = Array.from(form.note || '待填写');
  for (let i = 0; i < 2; i++)
    text(chars.slice(i * 25, i * 25 + 25).join(''), 257, 1112 + i * 43, 29, 1030, 500);
  text('配色仅供参考，实物以打样为准', 1734, 1112, 24, 470, 470, dim, 'right');
  text('TUPU   /   DESIGN STUDY', 1734, 1154, 22, 450, 540, ink, 'right');
}

async function asset(path: string) {
  const res = await fetch(path, { credentials: 'omit', redirect: 'error' });
  if (!res.ok || !res.headers.get('content-type')?.startsWith('image/jpeg')) throw Error('素材不可用');
  return res.blob();
}
export async function packStudy(sheet: HTMLCanvasElement, plan: Plan, mark?: Annotation) {
  const [art, wire, render] = await Promise.all([photoBlob(sheet), asset(drawing), asset(still)]);
  const zip = new JSZip();
  zip.file('01-台灯材质提案.png', art);
  zip.file('02-原始线稿.jpg', wire);
  zip.file('03-金色台灯样片.jpg', render);
  const note = mark
    ? '\n\n另附画板批注 PNG，' +
      (mark.sample ? '来自本课预置圈选示例。' : '由提案制作者选入。') +
      '请对照原稿核对修改范围。'
    : '';
  zip.file('04-打样说明.txt', '\ufeff' + handoff(plan) + note);
  if (mark) zip.file('05-画板批注.png', await photoBlob(mark.art));
  return zip.generateAsync({ type: 'blob' });
}
