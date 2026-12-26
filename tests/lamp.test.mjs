import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { faceOutwards } from '../scripts/prepare-lamp.mjs';
import {
  paintLamp,
  exampleChoices,
  validChoices,
  gradeChoices,
  lampModel,
  lampParts,
  linearPaint,
  freshPalette,
} from '../reader/lamp-model.ts';
const source = await readFile('public' + lampModel);
const read = data => JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
const copy = b => new Uint8Array(b).buffer;
const binary = b => b.subarray(20 + b.readUInt32LE(12));

test('辅助模型只校正与顶点法线相反的侧面，第二次处理不再改动', async () => {
  const asset = await readFile('public/learn/kits/wn-3d-lamp.glb');
  const original = Buffer.from(asset);
  const result = faceOutwards(asset);
  assert.deepEqual(asset, original);
  assert.deepEqual(result.bytes, source);
  assert.equal(result.faces, 720);
  const checked = faceOutwards(source);
  assert.deepEqual(checked.bytes, source);
  assert.equal(checked.fixed, 0);
  const model = read(asset);
  assert.deepEqual(read(source), model);
  const src = binary(asset).subarray(8),
    dst = binary(source).subarray(8);
  for (const view of model.bufferViews.filter(v => v.target !== 34963)) {
    const start = view.byteOffset || 0;
    assert.deepEqual(
      dst.subarray(start, start + view.byteLength),
      src.subarray(start, start + view.byteLength),
    );
  }
});

test('半透明改色 GLB 能重新载入，保留五件和原色元数据，不动几何和动画', async () => {
  const ref = read(source),
    palette = freshPalette();
  palette[3] = { hex: '#457ca8', opacity: 60 };
  const bytes = copy(source);
  const file = Buffer.from(paintLamp(bytes, palette));
  assert.deepEqual(Buffer.from(bytes), source);
  assert.equal(file.readUInt32LE(8), file.length);
  assert.deepEqual(binary(file), binary(source));
  const out = read(file);
  assert.deepEqual(out.animations, ref.animations);
  for (const i of [0, 1, 2, 4]) assert.deepEqual(out.materials[i], ref.materials[i]);
  const mat = out.materials[3];
  assert.equal(mat.alphaMode, 'BLEND');
  assert.equal(mat.extras.tupuColor, '#457ca899');
  assert.deepEqual(mat.extras.tupuBase.factor, ref.materials[3].pbrMetallicRoughness.baseColorFactor);
  assert.deepEqual(mat.pbrMetallicRoughness.baseColorFactor, linearPaint(palette[3]));
  const gltf = await new GLTFLoader().parseAsync(copy(file), '');
  assert.deepEqual(
    gltf.scene.children.map(m => m.name),
    [...lampParts],
  );
  assert.equal(gltf.scene.children[3].material.opacity, 0.6);
  assert.equal(gltf.animations[0].tracks.length, 5);
  assert.deepEqual(read(Buffer.from(paintLamp(copy(source), freshPalette()))), ref);
});

test('两版须只改灯罩且不透明度一致，拒绝空图和损坏的本机设置', () => {
  const options = exampleChoices();
  assert.ok(validChoices(options));
  assert.equal(gradeChoices(options), '');
  options[0][3].opacity = 0;
  assert.match(gradeChoices(options), /不透明度不同/);
  options[1][3].opacity = 0;
  assert.match(gradeChoices(options), /完全透明/);
  options[0][1] = options[0][3];
  assert.match(gradeChoices(options), /其他零件/);
  for (const invalid of [
    undefined,
    null,
    {},
    'red',
    [],
    [['x'], [null]],
    [[...freshPalette()], [null, null, null, { hex: 'red', opacity: 3 }, null]],
  ])
    assert.equal(validChoices(invalid), false);
  assert.throws(() => paintLamp(copy(source), [{ hex: 'x', opacity: 100 }, null, null, null, null]), /颜色/);
  assert.throws(() => paintLamp(new ArrayBuffer(128), freshPalette()), /格式/);
});

test('练习包的两份模型与读者实际导出一致，提案分辨率为 1920 × 1200', async () => {
  const choices = exampleChoices();
  for (const [i, name] of ['warm', 'smoke'].entries()) {
    assert.deepEqual(
      await readFile('public/learn/kits/lamp-' + name + '.glb'),
      Buffer.from(paintLamp(copy(source), choices[i])),
    );
  }
  const png = await readFile('public/learn/kits/lamp-comparison.png');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1200]);
});
