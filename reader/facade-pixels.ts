import { loadPhoto, photoBlob } from './pitch-slide';
import {
  type Grade,
  type Recipe,
  type Stroke,
  type Stats,
  fields,
  frame,
  facadeKey,
  facadeDoc,
  measure,
  raw,
  printCheck,
  sessionKey,
  lightBrief,
} from './facade-model';
import JSZip from 'jszip';

const modulePath = '/learn/image-editor/assets/studio-render.js';
export type Engine = {
  defaultGrade: () => Grade;
  GRADE_PRESETS: { key: string; label: string; grade: Grade; hint: string }[];
  gradedImage: (image: CanvasImageSource, size: typeof frame, recipe: Partial<Recipe>) => HTMLCanvasElement;
  sanitizePosterDoc: (doc: unknown) => Partial<Recipe> | undefined;
  paintMask: (ctx: CanvasRenderingContext2D, strokes: Stroke[]) => void;
  matchPresetKey: (g: Grade) => string | null;
  isNeutralGrade: (g: Grade) => boolean;
  lumaHistogram: (pixels: Uint8ClampedArray, bins: number) => number[];
};
export type Study = { engine: Engine; base: HTMLImageElement; reference: Stats[] };
export type Work = { draft: Recipe; saved?: Recipe; brief: string; mm: number; ppi: number };
export type Result = {
  canvas: HTMLCanvasElement;
  bins: number[];
  metrics: Stats[];
  mask?: HTMLCanvasElement;
};
const baseline = '/learn/kits/facade-base.png';
function stats(im: ImageData) {
  return [0, 1, 2, 3].map((k) => measure(im, k));
}
function data(c: HTMLCanvasElement) {
  return c.getContext('2d')!.getImageData(0, 0, frame.w, frame.h);
}
// The unfiltered desktop export gives the canvas a consistent JPEG decode.
export async function prepare() {
  const [engine, base]: [Engine, HTMLImageElement] = await Promise.all([
    import(modulePath),
    loadPhoto(baseline),
  ]);
  if (base.naturalWidth !== frame.w || base.naturalHeight !== frame.h || !engine.gradedImage)
    throw Error('请检查建筑图课件');
  return { engine, base, reference: stats(data(engine.gradedImage(base, frame, {}))) };
}
export function render(study: Study, recipe: Recipe): Result {
  const { engine, base } = study;
  const canvas = engine.gradedImage(base, frame, recipe);
  const pixels = data(canvas);
  let mask;
  if (recipe.localGrade?.strokes.length) {
    mask = document.createElement('canvas');
    mask.width = frame.w;
    mask.height = frame.h;
    const ctx = mask.getContext('2d')!;
    engine.paintMask(ctx, recipe.localGrade.strokes);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ed4937';
    ctx.fillRect(0, 0, frame.w, frame.h);
  }
  return { canvas, bins: engine.lumaHistogram(pixels.data, 64), metrics: stats(pixels), mask };
}
export function copyForEditor(recipe: Recipe) {
  let id = Date.now();
  const key = facadeKey + '.';
  while (localStorage.getItem(key + id) !== null) id++;
  localStorage.setItem(key + id, JSON.stringify({ doc: facadeDoc(recipe), receipt: '' }));
  localStorage.setItem(key + 'active', String(id));
}
function clean(e: Engine, input?: Partial<Recipe>): Recipe {
  const v = e.sanitizePosterDoc({ ...facadeDoc(), grade: input?.grade, localGrade: input?.localGrade });
  return { grade: v?.grade || e.defaultGrade(), ...(v?.localGrade ? { localGrade: v.localGrade } : {}) };
}
export function retrieve(e: Engine) {
  const id = localStorage.getItem(facadeKey + '.active') || '';
  const key = facadeKey + (/^\d{13}$/.test(id) ? '.' + id : '');
  const input = JSON.parse(localStorage.getItem(key) || 'null')?.doc;
  if (!input || input.base?.src !== raw || input.base?.w !== frame.w || input.base?.h !== frame.h)
    throw Error('还没有保存过这张建筑图。先在编辑器点「保存修改」。');
  if (
    input.crop ||
    input.layers?.length ||
    input.base.crop ||
    input.base.grade ||
    input.base.localGrade ||
    input.base.textPatches ||
    input.textPatches
  )
    throw Error(
      '这一版还有图层、底图调整或裁剪。请在图片编辑器下载完整稿。课堂只接收原尺寸的整张调色与局部涂抹。',
    );
  return clean(e, input);
}
export function loadWork(engine: Engine): Work {
  const d: Work = { draft: { grade: engine.defaultGrade() }, brief: lightBrief, ppi: 300, mm: 100 };
  try {
    const a = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
    if (a) {
      d.draft = clean(engine, a.draft);
      if (a.saved) d.saved = clean(engine, a.saved);
      if (typeof a.brief === 'string') d.brief = a.brief.slice(0, 360);
      if (printCheck(frame.w, frame.h, a.mm, a.ppi)) {
        d.mm = a.mm;
        d.ppi = a.ppi;
      }
    }
  } catch {}
  return d;
}
export function notes(work: Work, result: Result) {
  const r = printCheck(frame.w, frame.h, work.mm, work.ppi),
    g = work.draft.grade,
    l = work.draft.localGrade;
  const parameters = (p: Grade) => fields.map(([k, title]) => title + ' ' + p[k]).join('，');
  return [
    '美术馆外景 · 官网调色交接单',
    '1280 × 960 像素，未做高清放大。',
    '',
    '整张图 · ' + parameters(g),
    '色阶 · 黑场 ' + g.levels.black + '，灰场 ' + g.levels.gamma + '，白场 ' + g.levels.white,
    l
      ? '局部 · ' +
        parameters(l.grade) +
        '，涂抹 ' +
        l.strokes.filter((s) => !s.erase).length +
        ' 笔，擦除 ' +
        l.strokes.filter((s) => s.erase).length +
        ' 笔。'
      : '没有局部调整。',
    '完整曲线、色彩平衡和笔迹见 canvas.json 的 posterDoc。',
    '',
    '天空取样区接近白色 ' +
      result.metrics[0].white.toFixed(2) +
      '%，门洞取样区接近黑色 ' +
      result.metrics[1].black.toFixed(2) +
      '%。',
    '按屏幕 RGB 加权亮度估算，阈值为大于 249 和小于 6。请人工检查玻璃反光、树枝、门框和水泥纹理。',
    '',
    r
      ? '如按 ' +
        work.mm +
        ' × ' +
        r.h.toFixed(1) +
        ' 毫米、' +
        work.ppi +
        ' ppi 交付，宽度需 ' +
        r.need +
        ' 像素，' +
        (r.pass ? '像素数量足够。' : '还差 ' + (r.need - frame.w) + ' 像素。')
      : '尚未指定有效印刷宽度与分辨率。',
    '按原比例估算，未含出血或裁切。打印要求请向印厂确认。',
    '',
    'assets/facade-raw.jpg 是原片。assets/facade-current.png 是此次课堂调色稿。夕阳示意图与本地检查的其他文件不在包内。',
    '管理员可导入完整画布 ZIP。保留原包，请勿单独导入 JSON。打开编辑稿后核对参数。',
  ].join('\r\n');
}
export async function pack(work: Work, result: Result) {
  const res = await fetch(raw, { mode: 'same-origin', redirect: 'error' });
  const jpg = new Uint8Array(await res.arrayBuffer());
  if (!res.ok || jpg[0] !== 255 || jpg[1] !== 216) throw Error('请检查建筑原图');
  const source = 'assets/facade-raw.jpg',
    preview = 'assets/facade-current.png';
  const doc = facadeDoc(work.draft, source);
  const node = {
    id: 'museum-edit',
    type: 'image',
    position: { x: 60, y: 60 },
    data: {
      status: 'idle',
      name: '美术馆 · 调色稿',
      origin: 'uploaded',
      prompt: '',
      content: preview,
      posterDoc: doc,
    },
  };
  const z = new JSZip();
  z.file(
    'canvas.json',
    JSON.stringify(
      { version: 1, title: '美术馆 · 官网交付', workflow: { nodes: [node], edges: [] } },
      null,
      2,
    ),
  );
  z.file(source, jpg);
  z.file(preview, await (await photoBlob(result.canvas)).arrayBuffer());
  z.file('README.txt', notes(work, result));
  return z.generateAsync({ type: 'blob' });
}
