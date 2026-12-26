// A single set of design parameters drives the preview and all exported pixels.
export const formats = [
  {
    key: 'main',
    label: '商品主图',
    ratio: '1∶1',
    width: 1080,
    height: 1080,
    note: '让商品一眼可辨，保持包装完整。检查边缘、标签和桌面投影。',
  },
  {
    key: 'story',
    label: '上新海报',
    ratio: '3∶4',
    width: 1080,
    height: 1440,
    note: '上下留出阅读空间。缩到手机宽度时，品牌和标题要能分清。',
  },
  {
    key: 'wide',
    label: '店铺横幅',
    ratio: '2∶1',
    width: 1600,
    height: 800,
    note: '左侧说清主张，右侧只留商品。注意窄屏下的左右边界。',
  },
] as const;
export const sets = [
  { label: '奶油白', paper: '#fff6e5', ink: '#49231a', accent: '#a73920' },
  { label: '陶土红', paper: '#923623', ink: '#fff0ce', accent: '#f7cf88' },
  { label: '墨绿色', paper: '#193d36', ink: '#fff4d6', accent: '#c3da9a' },
  { label: '炭黑', paper: '#222326', ink: '#fcf7ef', accent: '#c8cbd2' },
] as const;
export type Frame = { x: number; y: number; zoom: number };
export type Layout = { brand: string; headline: string; detail: string; tone: number; frames: Frame[] };
export const original: Layout = {
  brand: 'DUSK',
  headline: '留一杯给黄昏',
  detail: '午后咖啡系列',
  tone: 0,
  frames: [
    { x: 14, y: 50, zoom: 116 },
    { x: 22, y: 50, zoom: 100 },
    { x: 19, y: 50, zoom: 105 },
  ],
};
export const custom: Layout = {
  brand: '',
  headline: '',
  detail: '',
  tone: 0,
  frames: formats.map(() => ({ x: 50, y: 50, zoom: 100 })),
};
const clamp = (v: number, max: number, low = 0) =>
  Number.isFinite(v) ? Math.min(max, Math.max(low, v)) : low;
export function safelyRead(value: Layout | null) {
  if (
    !value ||
    !Array.isArray(value.frames) ||
    typeof value.brand !== 'string' ||
    typeof value.headline !== 'string' ||
    typeof value.detail !== 'string'
  )
    return original;
  return {
    brand: value.brand.slice(0, 20),
    headline: value.headline.slice(0, 18),
    detail: value.detail.slice(0, 28),
    tone: Math.round(clamp(value.tone, sets.length - 1)),
    frames: formats.map((_, i) => {
      const v = value.frames[i];
      return v
        ? { x: clamp(v.x, 100), y: clamp(v.y, 100), zoom: clamp(v.zoom, 180, 100) }
        : original.frames[i];
    }),
  };
}

export function imageArea(n: number) {
  return n === 0 ? [0, 0, 1080, 1080] : n === 1 ? [63, 223, 954, 916] : [702, 0, 898, 800];
}
export function crop(n: number, iw: number, ih: number, frame: Frame) {
  const [x, y, w, h] = imageArea(n);
  const scale = (Math.max(w / iw, h / ih) * frame.zoom) / 100;
  const width = w / scale,
    height = h / scale;
  return {
    x,
    y,
    w,
    h,
    scale,
    width,
    height,
    sx: (Math.max(0, iw - width) * frame.x) / 100,
    sy: (Math.max(0, ih - height) * frame.y) / 100,
  };
}

function drawText(
  ctx: CanvasRenderingContext2D,
  content: string,
  x: number,
  y: number,
  size: number,
  max: number,
  style: string,
  color: string,
) {
  if (!content.trim()) return;
  const wide = style === 'display',
    weight = wide ? 600 : 500;
  const family = wide
    ? '"Songti SC","STSong",Georgia,serif'
    : '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  ctx.font = weight + ' ' + size + 'px ' + family;
  const fit = Math.min(1, max / Math.max(1, ctx.measureText(content).width));
  ctx.font = weight + ' ' + Math.floor(size * fit) + 'px ' + family;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(content, x, y, max);
}
export function compose(canvas: HTMLCanvasElement, photo: ImageBitmap, n: number, layout: Layout) {
  const { width, height } = formats[n];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const { paper, ink, accent } = sets[layout.tone];
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  const c = crop(n, photo.width, photo.height, layout.frames[n]);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, c.sx, c.sy, c.width, c.height, c.x, c.y, c.w, c.h);
  if (n === 0) return;
  const portrait = n === 1;
  const x = portrait ? 64 : 74;
  const max = portrait ? 950 : 550;
  const name = layout.brand.trim();
  const heading = layout.headline.trim();
  drawText(
    ctx,
    name,
    x,
    portrait ? 117 : 111,
    portrait ? 96 : 68,
    max - (portrait ? 110 : 75),
    'display',
    ink,
  );
  ctx.beginPath();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  const cx = portrait ? 976 : 596,
    cy = portrait ? 119 : 107;
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10;
    ctx.moveTo(cx + Math.sin(a) * 16, cy + Math.cos(a) * 16);
    ctx.lineTo(cx + Math.sin(a) * 33, cy + Math.cos(a) * 33);
  }
  ctx.stroke();
  if (!portrait) {
    ctx.fillStyle = accent;
    ctx.fillRect(x, 225, max, 2);
  }
  drawText(ctx, heading, x, portrait ? 1244 : 406, portrait ? 81 : 78, max, 'display', ink);
  drawText(ctx, layout.detail, x, portrait ? 1350 : 532, portrait ? 34 : 32, max, 'body', accent);
  if (!portrait) {
    ctx.fillStyle = accent;
    ctx.fillRect(x, 695, 78, 4);
  }
}

export function makeList(settings: Layout, source: string) {
  return [
    '灵感图谱 · 电商套图交付清单',
    '',
    '图源　' + source,
    '品牌　' + settings.brand,
    '标题　' + settings.headline,
    '说明　' + settings.detail,
    '底色　' + sets[settings.tone].label + ' ' + sets[settings.tone].paper,
    '',
    ...formats.map(({ key, label, width, height }, n) => {
      const { x, y, zoom } = settings.frames[n];
      return (
        label +
        '　' +
        key +
        '.png　' +
        width +
        ' × ' +
        height +
        ' px　缩放 ' +
        zoom +
        '%　水平 ' +
        x +
        '%　垂直 ' +
        y +
        '%'
      );
    }),
    '',
    '交付前复核',
    '□ 标签、规格与包装一致',
    '□ 文字可读且日期正确',
    '□ 所有尺寸都检查过边缘',
    '',
    '尺寸为本练习的交付约定，请另行核对投放渠道要求。源图未单独打包。',
  ].join('\r\n');
}
