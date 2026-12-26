export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export const byteLimit = 16 * 1024 * 1024;
export const sizeHint = '静态 PNG，最多 16 MiB，最长边 8192 像素，最多 1200 万像素。';
export class PngIssue extends Error {}
const damaged = '图片不完整，请重新导出 PNG。';

export function checkSize({ width, height }: Size) {
  if (![width, height].every((n) => Number.isSafeInteger(n) && n > 0)) throw new PngIssue(damaged);
  if (Math.max(width, height) > 8192 || width * height > 12_000_000) throw new PngIssue(sizeHint);
}

// Preflight before decoding, including APNG chunks. The browser handles PNG decoding.
export function checkPng(bytes: Uint8Array) {
  const n = bytes.byteLength;
  if (n > byteLimit) throw new PngIssue(sizeHint);
  const v = new DataView(bytes.buffer, bytes.byteOffset, n);
  if (n < 8 || v.getUint32(0) !== 0x89504e47 || v.getUint32(4) !== 0x0d0a1a0a)
    throw new PngIssue('文件内容不是 PNG，请核对原始格式。');
  if (n < 45 || v.getUint32(8) !== 13 || v.getUint32(12) !== 0x49484452) throw new PngIssue(damaged);
  const size = { width: v.getUint32(16), height: v.getUint32(20) };
  checkSize(size);
  let data = false;
  for (let i = 33; i + 12 <= n;) {
    const length = v.getUint32(i),
      type = v.getUint32(i + 4);
    i += length + 12;
    if (i > n || type === 0x49484452) throw new PngIssue(damaged);
    if (type === 0x6163544c || type === 0x6663544c || type === 0x66644154)
      throw new PngIssue('暂不支持 APNG 动图，请先导出需要检查的一帧。');
    if (type === 0x49444154 && length) data = true;
    if (type === 0x49454e44) {
      if (data && !length && i === n) return size;
      break;
    }
  }
  throw new PngIssue(damaged);
}

// Always measure unscaled pixels. Even alpha=1 contributes to the bounds.
export function scanAlpha(rgba: Uint8ClampedArray | Uint8Array, size: Size) {
  checkSize(size);
  const { width, height } = size;
  const total = width * height;
  if (rgba.length !== total * 4) throw new PngIssue(damaged);
  const values = new Uint8Array(total);
  let transparent = 0,
    opaque = 0,
    minX = width,
    minY = height,
    maxX = -1,
    maxY = -1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const a = rgba[i * 4 + 3];
      values[i] = a;
      if (!a) {
        transparent++;
        continue;
      }
      if (a === 255) opaque++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const bounds =
    maxX < 0
      ? null
      : {
          width: maxX - minX + 1,
          height: maxY - minY + 1,
          left: minX,
          top: minY,
          right: width - 1 - maxX,
          bottom: height - 1 - maxY,
        };
  return { width, height, values, total, transparent, partial: total - transparent - opaque, opaque, bounds };
}

export function percentage(part: number, total: number) {
  if (part === total) return '100%';
  if (!part) return '0%';
  const rounded = Number(((part / total) * 100).toFixed(2));
  return rounded === 0 ? '< 0.01%' : rounded === 100 ? '> 99.99%' : rounded + '%';
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const fit = { x: 0.5, y: 0.5, zoom: 1 };

// Camera position in fractions of the original. Clamp so a drag cannot lose the image.
export function frameFor(size: Size, pane: Size, view: typeof fit) {
  const scale = Math.min((pane.width - 20) / size.width, (pane.height - 20) / size.height) * view.zoom;
  const width = size.width * scale,
    height = size.height * scale;
  function position(length: number, span: number, center: number) {
    const free = Math.max(0, (length - span + 20) / 2);
    return (span - length) / 2 + clamp((0.5 - center) * length, -free, free);
  }
  return {
    width,
    height,
    scale,
    x: position(width, pane.width, view.x),
    y: position(height, pane.height, view.y),
  };
}

export function sampleAt(frame: ReturnType<typeof frameFor>, point: Point) {
  const x = point.x - frame.x,
    y = point.y - frame.y;
  if (!(x >= 0 && y >= 0 && point.x < frame.x + frame.width && point.y < frame.y + frame.height)) return null;
  return { x: Math.floor(x / frame.scale), y: Math.floor(y / frame.scale) };
}
