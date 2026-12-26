// Re-create the before and after PNGs using the same export path as the lesson.
// Only the local build and the course files are available in this browser.
import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { assets, standard } from '../reader/depth-model.ts';

import { draft, dusk, pictures } from '../reader/citrus-model.ts';
const citrus = process.argv.includes('--citrus');
const proofs = citrus
  ? [
      ['citrus-paper', draft()],
      ['citrus-dusk', dusk()],
      ['citrus-light', { ...draft(), stock: 'light' }],
    ]
  : [
      ['studio-start', standard()],
      ['studio-end', standard(true)],
    ];
const sources = citrus ? [pictures.water, pictures.light] : [assets.back, assets.shadow, assets.speaker];
const out = process.argv.includes('--install')
  ? 'public/learn/kits/'
  : citrus
    ? '.local/citrus/posters/'
    : '.local/depth/posters/';
await mkdir(out, { recursive: true });
const origin = 'http://127.0.0.1:1337';
const errors = [];
const browser = await chromium.launch({ channel: 'chrome' });
const outputs = [];
try {
  const page = await browser.newPage({ locale: 'zh-CN', serviceWorkers: 'block' });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() === 'GET' && url.origin === origin) {
      if (url.pathname === '/')
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="zh-CN"></html>' });
      if (
        sources.includes(url.pathname) ||
        /^\/learn\/image-editor\/assets\/[\w.-]+\.js$/.test(url.pathname)
      ) {
        return route.fulfill({ path: 'public' + url.pathname });
      }
    }
    errors.push('资源超出范围 ' + url.pathname);
    return route.abort();
  });
  await page.goto(origin);
  for (const [name, model] of proofs) {
    const src = await page.evaluate(
      async ([plan, fruit]) => {
        const { render, renderCitrus } = await import('/learn/image-editor/assets/studio-render.js');
        const blob = await (fruit ? renderCitrus : render)(plan, false);
        return await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = reject;
          r.readAsDataURL(blob);
        });
      },
      [model, citrus],
    );
    assert.match(src, /^data:image\/png;base64,/);
    const bytes = Buffer.from(src.split(',')[1], 'base64');
    const { width, height } = await sharp(bytes).metadata();
    assert.deepEqual([width, height], [1280, 960]);
    if (citrus) {
      const center = (source) =>
        sharp(source).extract({ left: 444, top: 44, width: 390, height: 853 }).removeAlpha().raw().toBuffer();
      const [a, b] = await Promise.all([center(bytes), center('public' + pictures[model.stock])]);
      const mae = a.reduce((sum, n, i) => sum + Math.abs(n - b[i]), 0) / a.length;
      assert.ok(mae < 1, '检查木盖、瓶身与侧栏之间的间距');
      outputs.push({ bytes, name: name + '.png', count: mae.toFixed(3) });
      continue;
    }
    const done = name === 'studio-end';
    const band = await sharp(bytes)
      .extract({ left: 500, top: 200, width: 200, height: 40 })
      .removeAlpha()
      .raw()
      .toBuffer();
    let count = 0;
    for (let i = 0; i < band.length; i += 3) if (band[i + 1] > 210 && band[i + 1] - band[i + 2] > 60) count++;
    assert.ok(done ? count === 0 : count > 150, '请检查顶盖与大字的交叠位置');
    outputs.push({ bytes, name: 'studio-' + (done ? 'end' : 'start') + '.png', count });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
for (const { bytes, name, count } of outputs) {
  const baseline = await readFile('public/learn/kits/' + name).catch(() => null);
  await writeFile(out + name, bytes);
  console.log(
    out + name,
    bytes.length,
    citrus ? '产品中央区域与底图的平均色差' : '顶盖绿字像素',
    count,
    baseline && bytes.equals(baseline) ? '与课堂文件一致' : '请检查版式和系统字体',
  );
}
