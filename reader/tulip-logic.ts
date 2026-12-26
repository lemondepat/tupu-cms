// Coordinates are pixels of the breakfast lesson's original, never arbitrary photos.
export const width = 1280,
  height = 960;
export const memoryKey = 'tupu.table.lesson.v1';
export type Point = [number, number];
export type Tool = 'wand' | 'rect' | 'brush' | 'erase';
export type Stroke = { tool: Tool; points: Point[]; size: number };
export type Action = Stroke | { tool: 'shadow' | 'bottle' | 'clear' };
export type Source = 'water' | 'notes' | 'flowers';
export type Work = { past: Action[]; future: Action[]; text: string; source: Source; linked: boolean };
export function emptyWork(): Work {
  return { past: [], future: [], text: '', source: 'water', linked: false };
}
const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, Math.round(v)));
export function coords(x: number, y: number): Point {
  return [clamp(x, width - 1), clamp(y, height - 1)];
}
export function restore(raw: string | null): Work {
  try {
    const value = JSON.parse(raw || 'null');
    if (
      !value ||
      !Array.isArray(value.past) ||
      !Array.isArray(value.future) ||
      value.past.length + value.future.length > 60
    )
      return emptyWork();
    const actions = (list: Action[]) =>
      list.map((a): Action => {
        if (a.tool === 'clear' || a.tool === 'shadow' || a.tool === 'bottle') return { tool: a.tool };
        if (
          !('points' in a) ||
          !['wand', 'rect', 'brush', 'erase'].includes(a.tool) ||
          !Array.isArray(a.points) ||
          !a.points.length ||
          a.points.length > 600 ||
          !Number.isFinite(a.size)
        )
          throw Error();
        return {
          tool: a.tool,
          size: clamp(a.size, a.tool === 'wand' ? 100 : 200),
          points: a.points.map((p) => {
            if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) throw Error();
            return coords(p[0], p[1]);
          }),
        };
      });
    return {
      past: actions(value.past),
      future: actions(value.future),
      text: typeof value.text === 'string' ? value.text.slice(0, 500) : '',
      source: value.source === 'notes' || value.source === 'flowers' ? value.source : 'water',
      linked: value.linked === true,
    };
  } catch {
    return emptyWork();
  }
}
export function push(work: Work, action: Action): Work {
  if (work.past.length >= 60 && action.tool !== 'clear') return work;
  return {
    ...work,
    past: action.tool === 'clear' && work.past.length >= 60 ? [] : [...work.past, action],
    future: [],
  };
}
export function undo(w: Work): Work {
  return w.past.length ? { ...w, future: [w.past.at(-1)!, ...w.future], past: w.past.slice(0, -1) } : w;
}
export function redo(w: Work): Work {
  return w.future.length ? { ...w, past: [...w.past, w.future[0]], future: w.future.slice(1) } : w;
}
export const zones = [
  { name: '瓶盖', x: 1004, y: 154, w: 78, h: 55, note: '看看顶端有没有残留一圈灰白色瓶盖。' },
  {
    name: '反光',
    x: 1056,
    y: 720,
    w: 200,
    h: 150,
    note: '原来的水瓶把光聚在木桌上。白陶瓶下面还应该有这团亮斑吗？',
  },
  {
    name: '拉花',
    x: 238,
    y: 292,
    w: 320,
    h: 240,
    note: '看叶尖、杯口和杯把。构图接近，颜色仍可能有小幅变化。',
  },
] as const;
export type Box = { x: number; y: number; w: number; h: number };
export function difference(a: Uint8ClampedArray, b: Uint8ClampedArray, box: Box) {
  let sum = 0;
  for (let y = box.y; y < box.y + box.h; y++)
    for (let x = box.x; x < box.x + box.w; x++) {
      const i = (y * width + x) * 4;
      sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    }
  return sum / (box.w * box.h * 3);
}
export type Summary = { percent: number; bottle: number; shadow: number; spare: number; pixels: number };
export function assess(mask: Uint8Array, regions: Uint8Array): Summary {
  let pixels = 0;
  const hit = [0, 0, 0, 0],
    total = [0, 0, 0, 0];
  for (let i = 0; i < mask.length; i++) {
    const id = regions[i];
    total[id]++;
    if (mask[i]) {
      pixels++;
      hit[id]++;
    }
  }
  const ratio = (id: number) => (total[id] ? Math.round((hit[id] / total[id]) * 100) : 0);
  return {
    pixels,
    percent: (pixels * 100) / mask.length,
    bottle: ratio(1),
    shadow: ratio(2),
    spare: ratio(3),
  };
}
export function diagnosis(s: Summary) {
  if (!s.pixels) return '试试用魔棒点瓶盖。看一眼靠窗的桌面，有没有也被染上颜色？';
  if (s.spare > 0) return '选区已经碰到左侧桌面或餐具。用擦除工具修掉多选的部分。如果用的是魔棒，撤销后调低容差再点。';
  if (s.bottle < 90)
    return s.shadow > 80
      ? '长影已经覆盖。检查瓶盖和瓶身两边，别留下塑料瓶的轮廓。'
      : '瓶身还没圈全。透明瓶里能看见桌面，试用矩形把瓶盖到瓶底一起框住。';
  if (s.shadow < 90) return '瓶身已经圈到。右下还有一条带着亮斑的长影，试试「补上长影」。';
  return '瓶身和投影都已覆盖。放大右下角，检查水瓶的亮斑和木纹接缝。';
}
export function progressLine(s: Summary) {
  return '瓶身 ' + s.bottle + '% · 长影 ' + s.shadow + '% · 左侧误选 ' + s.spare + '%';
}
