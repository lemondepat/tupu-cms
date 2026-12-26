import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import {
  byteLimit,
  checkPng,
  fit,
  frameFor,
  percentage,
  sampleAt,
  scanAlpha,
} from '../reader/alpha-pixels.ts';

const stats = (width, ...alpha) =>
  scanAlpha(new Uint8ClampedArray(alpha.flatMap((a) => [214, 188, 199, a])), {
    width,
    height: alpha.length / width,
  });

test('原始像素统计区分全透明、部分透明与不透明，Alpha 为 1 的淡边也计入范围', () => {
  const grid = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 254, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const { transparent, partial, opaque, values, total, bounds } = stats(6, ...grid);
  assert.deepEqual([transparent, partial, opaque, total], [27, 2, 1, 30]);
  assert.deepEqual(Array.from(values), grid);
  assert.deepEqual(bounds, { width: 2, height: 3, top: 1, right: 2, bottom: 1, left: 2 });
  assert.throws(() => scanAlpha(Uint8Array.of(0, 0, 0), { width: 1, height: 1 }), /不完整/);
});

test('全透明图没有像素范围，纯实色和整张半透明图的留白都是零', () => {
  const none = stats(2, 0, 0);
  assert.equal(none.bounds, null);
  assert.equal(none.transparent, 2);
  const solid = stats(2, 255, 255),
    soft = stats(2, 178, 1);
  assert.equal(solid.opaque, 2);
  assert.equal(soft.partial, 2);
  assert.deepEqual(solid.bounds, { width: 2, height: 1, top: 0, right: 0, bottom: 0, left: 0 });
  assert.deepEqual(soft.bounds, solid.bounds);
});

test('保留极少数非零像素的差异，避免错误标成全透明或完全不透明', () => {
  assert.equal(percentage(1, 1_000_000), '< 0.01%');
  assert.equal(percentage(999_999, 1_000_000), '> 99.99%');
  assert.equal(percentage(1, 1), '100%');
  assert.equal(percentage(0, 1), '0%');
  assert.equal(percentage(1, 255), '0.39%');
});

test('在分配图片前限制体积、单边、像素数和静态图片，拒绝截断及混入的动画控制块', async () => {
  const png = await sharp({ create: { width: 2, height: 3, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  assert.deepEqual(checkPng(png), { width: 2, height: 3 });
  for (const name of ['acTL', 'fcTL', 'fdAT']) {
    const chunk = Buffer.alloc(16);
    chunk.writeUInt32BE(4);
    chunk.write(name, 4);
    assert.throws(() => checkPng(Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)])), /APNG/);
  }
  for (const bad of [png.subarray(0, 20), png.subarray(0, -1), Buffer.concat([png, Buffer.alloc(4)])])
    assert.throws(() => checkPng(bad), /不完整/);
  assert.throws(() => checkPng(Buffer.from('GIF89a')), /不是 PNG/);
  assert.throws(() => checkPng(Buffer.alloc(byteLimit + 1)), /16 MiB/);
  for (const [w, h] of [
    [8193, 1],
    [2, 8193],
    [4001, 3000],
  ]) {
    const large = Buffer.from(png);
    large.writeUInt32BE(w, 16);
    large.writeUInt32BE(h, 20);
    assert.throws(() => checkPng(large), /1200 万/);
  }
  const broken = Buffer.from(png);
  broken.writeUInt32BE(0xffffffff, 33);
  assert.throws(() => checkPng(broken), /不完整/);
});

test('虞美人样片按原始尺寸取样，透明像素占比和四边与示例匹配', async () => {
  const file = await readFile('public/learn/kits/poppy.png');
  const size = checkPng(file);
  assert.deepEqual(size, { width: 1122, height: 1402 });
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const image = scanAlpha(data, info);
  assert.deepEqual([image.transparent, image.partial, image.opaque], [842278, 730639, 127]);
  assert.equal(percentage(image.transparent, image.total), '53.54%');
  assert.deepEqual(image.bounds, { ...size, top: 0, right: 0, bottom: 0, left: 0 });
});

test('取样跳过画框外的底色，缩放拖动后仍能读出原图像素并且拖不丢图片', () => {
  const image = { width: 200, height: 100 },
    pane = { width: 320, height: 320 };
  const box = frameFor(image, pane, fit);
  assert.deepEqual(box, { width: 300, height: 150, x: 10, y: 85, scale: 1.5 });
  assert.equal(sampleAt(box, { x: 10, y: 84.99 }), null);
  assert.equal(sampleAt(box, { x: 310, y: 100 }), null);
  assert.deepEqual(sampleAt(box, { x: 10, y: 85 }), { x: 0, y: 0 });
  assert.deepEqual(sampleAt(box, { x: 309.9, y: 234.9 }), { x: 199, y: 99 });
  const zoom = frameFor(image, pane, { x: 0.4, y: 0.45, zoom: 4 });
  assert.deepEqual(sampleAt(zoom, { x: 160, y: 160 }), { x: 80, y: 45 });
  const end = frameFor(image, pane, { x: 6, y: -3, zoom: 16 });
  assert.deepEqual(sampleAt(end, { x: 309.5, y: 10.5 }), { x: 199, y: 0 });
});
