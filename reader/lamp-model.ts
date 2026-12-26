// Dedicated to the texture-free five-part lamp supplied with the academy.
// Keep the source GLB immutable. Only the JSON material factors change in the download.
export const lampModel = '/learn/kits/lamp-studio.glb';
export const lampParts = ['底座', '灯柱', '柔光灯芯', '外灯罩', '顶盖'] as const;
export const shadeIndex = 3;
export type Paint = { hex: string; opacity: number };
export type Palette = (Paint | null)[];
export type Choices = [Palette, Palette];
export type Orbit = { yaw: number; elevation: number };
export type LampState = { choices: Choices; spread: number; angle: Orbit; compare: boolean; active: 0 | 1 };
export const colors = [
  ['暖白', '#f4e9d1'],
  ['烟灰', '#515b68'],
  ['松绿', '#34776d'],
  ['砖红', '#bc5948'],
  ['浅杏', '#f1bb70'],
  ['雾蓝', '#7394be'],
];
export function freshPalette(): Palette {
  return lampParts.map(() => null);
}
export const initialAngle: Orbit = { yaw: -18, elevation: 13 };
export function exampleChoices(): Choices {
  const choices: Choices = [freshPalette(), freshPalette()];
  choices[0][shadeIndex] = { hex: colors[0][1], opacity: 100 };
  choices[1][shadeIndex] = { hex: colors[1][1], opacity: 100 };
  return choices;
}
const validHex = (s: unknown) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
export function isPaint(v: unknown): v is Paint {
  if (!v || typeof v !== 'object' || !('hex' in v) || !('opacity' in v)) return false;
  return (
    validHex(v.hex) &&
    typeof v.opacity === 'number' &&
    Number.isInteger(v.opacity) &&
    v.opacity >= 0 &&
    v.opacity <= 100
  );
}
export const validChoices = (v: unknown): v is Choices =>
  Array.isArray(v) &&
  v.length === 2 &&
  v.every(
    set => Array.isArray(set) && set.length === lampParts.length && set.every(p => p === null || isPaint(p)),
  );
export function gradeChoices(choices: Choices) {
  const [a, b] = choices.map(c => c[shadeIndex]);
  const onlyShade = choices.every(c => c.every((p, i) => i === shadeIndex || !p));
  if (!onlyShade) return '其他零件也改过色。用「只保留灯罩改色」还原它们。';
  if (!a || !b) return '分别选 A 和 B，为两版外灯罩各挑一种颜色。';
  if (a.hex.toLowerCase() === b.hex.toLowerCase()) return '两版灯罩同色，请为其中一版换色。';
  if (a.opacity !== b.opacity) return '两版灯罩的不透明度不同。先统一这个数值，才能单独比较颜色。';
  if (a.opacity === 0) return '两版灯罩都完全透明。提高不透明度才能比较颜色。';
  return '';
}

function toLinear(channel: number) {
  const normalized = channel / 255;
  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}
export function linearPaint(p: Paint) {
  const rgb = [1, 3, 5].map(start => toLinear(parseInt(p.hex.slice(start, start + 2), 16)));
  return [...rgb, Math.round((p.opacity * 255) / 100) / 255];
}
export function paintLamp(source: ArrayBuffer, palette: Palette) {
  const view = new DataView(source);
  const size = view.getUint32(12, true);
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== source.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a ||
    size % 4 ||
    20 + size + 8 > source.byteLength ||
    view.getUint32(24 + size, true) !== 0x004e4942
  )
    throw new Error('台灯原件格式有误，请重新加载。');
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(source, 20, size)));
  if (
    model.materials?.length !== lampParts.length ||
    model.nodes?.length !== lampParts.length ||
    palette.length !== lampParts.length
  )
    throw new Error('请核对课程的五件台灯样稿。');
  lampParts.forEach((name, i) => {
    const mat = model.materials[i];
    if (
      model.nodes[i].name !== name ||
      !mat.name?.startsWith('tupu-part:' + i + ':') ||
      mat.pbrMetallicRoughness?.baseColorTexture
    )
      throw new Error('台灯零件顺序已变化，请重新同步。');
    const paint = palette[i];
    if (paint === null) return;
    if (!isPaint(paint)) throw new Error('请检查颜色和不透明度。');
    const factor = linearPaint(paint);
    mat.extras = {
      ...mat.extras,
      tupuBase: {
        factor: mat.pbrMetallicRoughness.baseColorFactor,
        alphaMode: mat.alphaMode || 'OPAQUE',
        texture: null,
      },
      tupuColor:
        paint.hex.toLowerCase() +
        (paint.opacity === 100
          ? ''
          : Math.round(factor[3] * 255)
              .toString(16)
              .padStart(2, '0')),
    };
    mat.pbrMetallicRoughness.baseColorFactor = factor;
    if (paint.opacity < 100) mat.alphaMode = 'BLEND';
  });
  const json = new TextEncoder().encode(JSON.stringify(model));
  const padded = Math.ceil(json.length / 4) * 4;
  const out = new Uint8Array(source.byteLength - size + padded);
  out.set(new Uint8Array(source, 0, 20));
  out.fill(0x20, 20, 20 + padded);
  out.set(json, 20);
  out.set(new Uint8Array(source, 20 + size), 20 + padded);
  const header = new DataView(out.buffer);
  header.setUint32(8, out.byteLength, true);
  header.setUint32(12, padded, true);
  return out;
}
