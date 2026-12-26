// Local classroom assets. Run in the CMS root. No inference, upload or main-app service.
// By default write private proofs to .local/layers-masks. Pass --install to
// replace the four public lesson assets; on the canvas use a common origin
// and normal blending, in order studio, shadow, artwork, speaker. mask stores
// the same alpha as speaker, on white. It is not an additional visible layer.
// The outline and the plinth guide lines below are hand-measured on lesson10-recomp.jpg.
// The hidden part of the set is an approximation made for typography and layer practice.
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = 'public/learn/';
const out = process.argv.includes('--install') ? root + 'kits/' : '.local/layers-masks/';
await mkdir(out, { recursive: true });
const w = 1280,
  h = 960,
  len = w * h;
const jpg = await readFile(root + 'media/lesson10-recomp.jpg');
const { data: source, info } = await sharp(jpg).removeAlpha().raw().toBuffer({ resolveWithObject: true });
assert.deepEqual([info.width, info.height, info.channels], [w, h, 3]);
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const byte = (v) => Math.round(clamp(v, 0, 255));
const lerp = (a, b, f) => a + (b - a) * f;
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const xy = (x, y) => y * w + x;
const read = (a, x, y, c) => a[3 * xy(x, y) + c];

// Anchor coordinates are in the original 1280 × 960 frame. Keep the angular joints
// between the top dial, housing and base, without cutting out the vents.
const outline = [
  'M 485.25 248.25 L 485.2 224.5',
  'C 485.2 216.3 489.2 210.65 498.4 206.2',
  'C 524.3 193.5 577 182.1 644 182.05',
  'C 700 181.3 753.8 188.6 782 201.4',
  'C 791.5 205.9 798.55 214.2 798.35 223.3',
  'L 798.4 247.4',
  'C 825.15 256.6 838.34 272.8 838.9 299.1',
  'C 838.9 388 838.4 481.5 837.9 536',
  'C 837.4 597 837.35 658 836.95 685.5',
  'C 836.75 707 834.2 726.7 814 739.8',
  'Q 802 750.6 788.4 756.1',
  'C 785.4 773.2 724.8 789.45 644.4 789.45',
  'C 571.1 789.45 500.5 775.8 495.4 756.8',
  'C 466.5 743.35 449.95 726.65 449.4 690.8',
  'L 448.45 309',
  'C 448.45 274.55 458.1 259.15 485.25 248.25 Z',
].join(' ');

async function matte() {
  const scale = 5,
    x0 = 430,
    y0 = 170,
    ww = 426,
    hh = 642;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    ww * scale +
    '" height="' +
    hh * scale +
    '" viewBox="' +
    [x0, y0, ww, hh].join(' ') +
    '"><path fill="white" d="' +
    outline +
    '"/></svg>';
  const pixels = await sharp(Buffer.from(svg)).extractChannel(3).raw().toBuffer();
  const a = new Uint8Array(len);
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < ww; x++) {
      let sum = 0;
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) sum += pixels[((y * scale + dy) * ww + x) * scale + dx];
      a[xy(x + x0, y + y0)] = byte(sum / (scale * scale));
    }
  return a;
}

const coverage = await matte();
const product = Buffer.alloc(len * 4);
const mask = Buffer.alloc(len * 4);
// Decontaminate the semi-transparent fringe using the colour on the inner
// side of the local normal. Re-estimate coverage only on a clear colour edge.
for (let y = 174; y <= 799; y++)
  for (let x = 435; x <= 850; x++) {
    const p = xy(x, y);
    const a = coverage[p] / 255;
    if (!a) continue;
    const inwardX = coverage[p + 2] - coverage[p - 2],
      inwardY = coverage[p + 2 * w] - coverage[p - 2 * w];
    const length = Math.hypot(inwardX, inwardY);
    const inner =
      p + (length ? Math.round((2.7 * inwardX) / length) + w * Math.round((2.7 * inwardY) / length) : 0);
    const outer = 2 * p - inner;
    const hasInterior = coverage[inner] === 255;
    let alpha = a;
    if (a < 1 && hasInterior && coverage[outer] === 0) {
      let dot = 0,
        norm = 0;
      for (let c = 0; c < 3; c++) {
        const back = source[outer * 3 + c],
          d = source[inner * 3 + c] - back;
        dot += (source[3 * p + c] - back) * d;
        norm += d * d;
      }
      if (norm > 30 * 30 * 3)
        alpha = lerp(a, clamp(dot / norm, Math.max(0, a - 0.31), Math.min(1, a + 0.31)), 0.76);
    }
    for (let c = 0; c < 3; c++) {
      let v = source[p * 3 + c];
      if (length && hasInterior && coverage[outer] < 255) {
        const innerValue = source[inner * 3 + c];
        const fixed = (v - (1 - alpha) * source[outer * 3 + c]) / Math.max(alpha, 0.05);
        const limit = lerp(4, 22, alpha);
        const high = clamp(fixed, innerValue - limit, innerValue + limit);
        v = lerp(innerValue, high, alpha);
      }
      product[4 * p + c] = byte(v);
      mask[4 * p + c] = 255;
    }
    mask[4 * p + 3] = product[4 * p + 3] = byte(255 * alpha);
  }

const save = async (name, data, channels = 4) => {
  const file = out + 'depth-' + name + '.png';
  const meta = await sharp(data, { raw: { width: w, height: h, channels } })
    .png({ compressionLevel: 9 })
    .toFile(file);
  console.log(file, meta.size);
};

// Average intact wall rows beside the product. Preserve the slight horizontal
// gradient, sampling grain from unobstructed wall pixels at the same height.
const coverSoft = await sharp(Buffer.from(coverage), { raw: { width: w, height: h, channels: 1 } })
  .blur(11)
  .extractChannel(0)
  .raw()
  .toBuffer();
const plane = Buffer.from(source);
const shadow = Buffer.alloc(len * 4);
const blur = await sharp(source, { raw: { width: w, height: h, channels: 3 } })
  .blur(2.4)
  .raw()
  .toBuffer();
const mean = (x, y, c) => {
  let v = 0;
  let n = 0;
  for (let i = -10; i <= 10; i++)
    for (let j = -17; j <= 17; j++) {
      const weight = 18 - Math.abs(j);
      v += weight * read(blur, x + i, y + j, c);
      n += weight;
    }
  return v / n;
};
const wall = (y) =>
  [0, 1, 2].map((c) => [
    mean(411, Math.min(y, 666), c),
    mean(866, Math.min(y, 607), c) + 0.054 * clamp(y - 607, 0, 62),
  ]);

// Measured illumination of the microcement top. Interpolate behind the unit.
// Each column is a smooth tonal section across the plinth at the given ordinate.
const levels = [620, 646, 667, 687, 709, 735, 762, 790, 812, 842, 860];
const profiles = [
  [388, [46, 58, 73, 87, 102, 121, 131, 132, 133, 130, 130]],
  [445, [46, 58, 74, 87, 106, 124, 133, 133, 130, 130, 130]],
  [577, [46, 60, 78, 92, 111, 127, 134, 134, 131, 124, 116]],
  [720, [45, 61, 78, 91, 110, 119, 122, 121, 116, 109, 104]],
  [844, [41, 54, 70, 88, 104, 110, 115, 114, 110, 103, 98]],
  [955, [40, 48, 63, 78, 90, 101, 105, 105, 100, 96, 94]],
  [1055, [37, 46, 57, 68, 78, 88, 95, 94, 89, 88, 87]],
  [1170, [36, 41, 43, 52, 60, 71, 81, 82, 81, 80, 79]],
  [1280, [34, 39, 42, 46, 52, 60, 69, 70, 69, 68, 66]],
];
function section(keys, values, v) {
  const end = keys.length - 1;
  if (v <= keys[0]) return values[0];
  if (v >= keys[end]) return values[end];
  let i = 0;
  while (keys[i + 1] < v) i++;
  const before = Math.max(0, i - 1),
    after = Math.min(end, i + 2);
  const length = keys[i + 1] - keys[i],
    t = (v - keys[i]) / length;
  const m0 = (length * (values[i + 1] - values[before])) / (keys[i + 1] - keys[before]);
  const m1 = (length * (values[after] - values[i])) / (keys[after] - keys[i]);
  return lerp(values[i], values[i + 1], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m0 - t * m1);
}
const px = profiles.map((p) => p[0]);
// Perspective lines from the four visible edges. Fade clear of the front
// bevel; the corners on both visible vertical faces remain original pixels.
const ridges = (x) => [
  Math.max(747 - 0.152 * x, 492.9 + 0.158 * x),
  Math.min(731.5 + 0.204 * x, 950.1 - 0.136 * x),
];
const mirror = (i, extent) => extent - Math.abs((Math.abs(Math.round(i)) % (extent * 2)) - extent);
// Use micro-contrast from the unshadowed left of the slab. Front grain is
// stronger than rear grain in the small depth of field of this shot.
const grain = (x, y) => {
  let xx = 215 + mirror(x * 0.9 + y * 0.12 + Math.sin(y * 0.16) * 1.5, 190);
  let yy = 729 + mirror(y * 0.69 + x * 0.085 + Math.sin(x * 0.11) * 1.3, 38);
  const main = read(source, xx, yy, 1) - read(blur, xx, yy, 1);
  xx = 255 + mirror(x * 0.75 - y * 0.15, 172);
  yy = 723 + mirror(y * 0.89 + x * 0.019, 54);
  const fine = read(source, xx, yy, 1) - read(blur, xx, yy, 1);
  return 0.85 * main + 0.46 * fine;
};
for (let y = 136; y <= 858; y++) {
  const edge = wall(y);
  const values = profiles.map((p) => section(levels, p[1], y));
  for (let x = 390; x < w; x++) {
    const p = xy(x, y),
      [back, front] = ridges(x);
    const panel = smooth(390, 440, x) * smooth(138, 178, y) * smooth(881, 844, x);
    const clear =
      smooth(396, 435, x) *
      smooth(front - 3, front - 15, y) *
      Math.max(smooth(884, 838, x), smooth(683, 724, y));
    const transition = smooth(back - 4.8, back + 4.6, y);
    const mixWeight = lerp(panel, clear, transition);
    if (!mixWeight || y > front) continue;
    const t = clamp((x - 411) / (866 - 411));
    const wallX = 403 - mirror(x - 400, 297);
    const floorTone = section(px, values, x);
    const amount = grain(x, y) * smooth(back - 3, back + 51, y) * (0.38 + 0.67 * smooth(668, 805, y));
    const warmth = smooth(1272, 452, x) * smooth(642, 731, y) * smooth(848, 724, y);

    const shadowArea = smooth(468, 506, x) * smooth(689, 737, y);
    const ref = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      const original = source[p * 3 + c];
      const field = lerp(edge[c][0], edge[c][1], t) + t * (1 - t) * 3.6;
      const detail = read(source, wallX, Math.min(y, 656), c) - read(blur, wallX, Math.min(y, 656), c);
      const backdrop = field + detail;
      const color = c === 0 ? 8.5 * warmth : c === 1 ? 0 : 1.7 - 6.6 * warmth;
      const shelf = floorTone + amount + color;
      const flat = lerp(backdrop, shelf, transition);
      const fading = lerp(original, flat, mixWeight);
      ref[c] = byte(fading);
      plane[p * 3 + c] = ref[c];
    }
    if (!shadowArea) continue;
    const baseContact = Math.hypot((x - 646) / 155, (y - 757) / 39);
    const contact = smooth(1.265, 0.74, baseContact);
    const cast =
      0.91 *
      smooth(552, 709, x) *
      (0.28 * smooth(700, 733, y) + 0.72 * smooth(729, 744, y)) *
      smooth(823, 785, y);
    const occlusion = (1 - (1 - contact) * (1 - cast)) * shadowArea;
    const blend = Math.max(smooth(0.05, 0.43, coverSoft[p] / 255), coverage[p] / 255);

    const corrected = [];
    let opacity = 0;
    for (let c = 0; c < 3; c++) {
      const src = source[p * 3 + c],
        bg = ref[c];
      // Inside the cutout the actual shadow is unknown. Approximate its
      // footprint so switching the speaker off doesn't leave a hard hole.
      const physical = lerp(bg, c === 2 ? 10 : 9, occlusion);
      const studioValue = lerp(bg, Math.min(bg, src), shadowArea);
      corrected[c] = lerp(studioValue, physical, blend);
      opacity = Math.max(opacity, (bg - corrected[c]) / Math.max(1, bg));
    }
    // Minimal alpha that can only darken each channel. Solve the foreground
    // colour for straight-alpha, source-over compositing in a canvas or PSD.
    if (opacity < 0.025) continue;
    const a = Math.min(255, Math.ceil(opacity * 255));
    shadow[p * 4 + 3] = a;
    for (let c = 0; c < 3; c++) shadow[p * 4 + c] = byte(ref[c] + ((corrected[c] - ref[c]) * 255) / a);
  }
}
// Fail early if a different example has been synced under this path. The
// scene-specific geometry will need retracing before installing new assets.
function verifyLayers() {
  let edges = 0,
    opaque = 0,
    contact = 0,
    diff = 0;
  for (let p = 0; p < len; p++) {
    const alpha = product[p * 4 + 3];
    assert.equal(alpha, mask[p * 4 + 3]);
    if (alpha === 255) opaque++;
    else if (alpha > 0) edges++;
    const shade = shadow[p * 4 + 3] / 255;
    if (shade > 0.5) contact++;
    for (let c = 0; c < 3; c++) {
      const base = lerp(plane[3 * p + c], shadow[4 * p + c], shade);
      const match = lerp(base, product[4 * p + c], alpha / 255);
      diff += Math.abs(Math.round(match) - source[3 * p + c]);
    }
  }
  assert.ok(
    opaque > 210000 && opaque < 228000 && edges > 1200 && contact > 15000,
    'Check speaker bounds and antialiasing',
  );
  assert.ok(diff / (len * 3) < 0.5, 'The layered study differs from the source. Check the path and lighting.');
  for (const [x, y] of [
    [100, 100],
    [428, 444],
    [864, 380],
    [630, 800],
  ])
    assert.equal(product[4 * xy(x, y) + 3], 0);
  for (const [x, y] of [
    [644, 217],
    [609, 447],
    [691, 498],
    [678, 782],
  ])
    assert.equal(product[4 * xy(x, y) + 3], 255);
  console.log(
    'Opaque and antialiased pixels',
    opaque,
    edges,
    'composite RGB mean absolute error',
    (diff / (len * 3)).toFixed(4),
  );
}
verifyLayers();
await Promise.all([
  save('studio', plane, 3),
  save('speaker', product),
  save('mask', mask),
  save('shadow', shadow),
]);
