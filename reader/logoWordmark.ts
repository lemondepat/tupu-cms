// 「灵感舟 + Tupu」横版字标。与 Canvas 邀请凭证、采集扩展共用。
export const WORDMARK_W = 360
export const WORDMARK_H = 102
export const WORDMARK_VB = `-1 -1 ${WORDMARK_W} ${WORDMARK_H}`
export const WORDMARK_ASPECT = WORDMARK_W / WORDMARK_H

// 在默认 20px 高度下，只把小船上移 2px，字形和外框保持不动。
export const WORDMARK_BOAT_Y = -10.2

// 两个 u 复用同一轮廓。p 的内孔用 evenodd 填充。
const u = (x: number) => `M${x} 22h20v29a10 10 0 0 0 20 0V22h20v29a30 30 0 0 1-60 0Z`
export const WORDMARK_D_INK =
  'M109 2H169V19H149.5V79H128.5V19H109Z' +
  u(165) +
  'M231 22H250V27.6C254 23 259 20.5 267 20.5C283 20.5 295 34 295 50.75S283 81 267 81C259 81 254 78.4 251 75.2V100H231Z' +
  'M249 50.75a13 13 0 1 0 26 0a13 13 0 1 0-26 0Z' +
  u(298)

// 「灵感舟」共享几何，供 SVG、Canvas、静态图标与采集扩展使用。
export const BOAT_MARK = {
  sun: 'M1.5 25.5a21 21 0 1 1 42 0a21 21 0 1 1-42 0Z',
  sail: 'M42 46.5 68 2 94 46.5Z',
  hull: 'M1 52H93A46 46 0 0 1 1 52Z',
}

// 单独展示时图形在正方形内居中。横标的上移量不应用在图标上。
export const BOAT_BOX = { x: -5.3, y: -2.8, size: 105.6 }
export const BOAT_VB = `${BOAT_BOX.x} ${BOAT_BOX.y} ${BOAT_BOX.size} ${BOAT_BOX.size}`

// 应用图标和导出凭证没有页面主题，按底色选用与 styles.css 相同的品牌色。
export const BOAT_COLORS = {
  dark: { sun: '#ff5833', sail: '#6488ff', ink: '#f3f4f7' },
  light: { sun: '#ff3914', sail: '#133fff', ink: '#111215' },
}

// 纪念卡和改稿单共用与页头一致的字形、船形和基线。
export function drawWordmark(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, background: keyof typeof BOAT_COLORS,
) {
  const paint = BOAT_COLORS[background];
  const scale = width / WORDMARK_W;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(1, 1);
  ctx.fillStyle = paint.ink;
  ctx.fill(new Path2D(WORDMARK_D_INK), 'evenodd');
  ctx.translate(0, WORDMARK_BOAT_Y);
  ctx.fill(new Path2D(BOAT_MARK.hull));
  ctx.fillStyle = paint.sun;
  ctx.fill(new Path2D(BOAT_MARK.sun));
  ctx.fillStyle = paint.sail;
  ctx.fill(new Path2D(BOAT_MARK.sail));
  ctx.restore();
}
