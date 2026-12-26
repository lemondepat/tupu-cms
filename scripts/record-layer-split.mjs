// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/petal, no flag replaces the film.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { narrator } from './record-lesson-narration.mjs';
import { existsSync } from 'node:fs';

const check = process.argv.includes('--check');
await mkdir('.local/petal', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'whatsnew-layer-split');
if (lesson?.steps.length !== 9 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('花展海报分层演练需要 9 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/petal/cache'),
  configFile: false,
  envFile: false,
  // Include lazy modules from the node picker up front to avoid a late optimizer reload.
  optimizeDeps: {
    include: [
      'react',
      'react/jsx-dev-runtime',
      'react-dom/client',
      'zustand/react/shallow',
      'zustand/shallow',
      'zustand/vanilla',
      'rrweb',
      'fabric',
      '@google/model-viewer',
      'elkjs/lib/elk-api',
      'elkjs/lib/elk.bundled.js',
    ],
  },
  resolve: { dedupe: ['react', 'react-dom'] },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [
    {
      name: 'offline',
      configureServer(v) {
        v.middlewares.use('/api', (_req, res) => res.writeHead(404).end());
      },
    },
  ],
});
await server.listen();
const origin = server.resolvedUrls.local[0];
// Chrome's screencast uses the desktop scale, independently of Playwright screenshots.
const b = await chromium.launch({
  channel: 'chrome',
  args: [
    '--force-device-scale-factor=1.25',
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ],
});
const page = await b.newPage({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  colorScheme: 'dark',
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(4600);
await page.route('**/*', (route) =>
  route.request().url().startsWith(origin) ? route.continue() : route.abort()
);
const canvas = structuredClone(workflow);
const requests = [];
await mockApi(page, requests, { canvas });
await page.route('**/api/workspaces', (r) =>
  r.fulfill({
    json: {
      workspaces: [
        {
          id: 'personal',
          name: '我的空间',
          role: 'admin',
          isPersonal: true,
          isOwnPersonal: true,
          companyId: null,
        },
      ],
    },
  })
);
await page.route('**/api/workflows', (r) => {
  if (r.request().method() !== 'POST') return r.fallback();
  const { title, data } = r.request().postDataJSON();
  Object.assign(canvas, { data, title, workspaceId: 'personal' });
  return r.fulfill({ json: { id: canvas.id, updatedAt: canvas.updatedAt } });
});
await page.route('**/api/workflows/' + canvas.id, (r) =>
  r.request().method() === 'PUT'
    ? r.fulfill({ json: { id: canvas.id, updatedAt: ++canvas.updatedAt } })
    : r.fallback()
);
await page.route('**/api/rollouts*', (r) => r.fulfill({ json: { userId: 43, keys: ['canvasTutorial'] } }));
await page.addInitScript(() =>
  localStorage.setItem(
    'tupu.v1.tutorial.voice',
    JSON.stringify({ enabled: false, voiceKey: 'tuanzi', rate: 1 })
  )
);

// 全部模板、提取出的 PNG 都只保留在此进程内。原材料来自主站公开跟练包。
const extracted = new Map();
await page.route('**/api/poster-templates', (r) => r.fulfill({ json: { templates: [] } }));
await page.route('**/api/upload/presign', (r) => r.fulfill({ status: 409, json: {} }));
await page.route('**/api/upload', (r) => {
  const src = '/api/files/flower-' + (extracted.size + 1) + '.png';
  extracted.set(src, r.request().postDataBuffer());
  return r.fulfill({ json: { src } });
});
await page.route('**/api/files/flower-*', (r) => {
  const src = new URL(r.request().url()).pathname;
  return r.fulfill({ contentType: 'image/png', body: extracted.get(src) });
});
await page.route('**/fonts/poster/**', (r) => r.fulfill({ contentType: 'text/css', body: '' }));
// Local labels for the same two model IDs used by the menu fixture.
const model = {
  provider: 'volcengine',
  maker: '字节跳动',
  output: 'image',
  inputs: ['text', 'image'],
  status: 'enabled',
  limits: { maxInputImages: 10 },
  pricing: { yuanPerLayerImage: 0.25 },
};
await page.route('**/api/models*', (r) =>
  r.fulfill({
    json: {
      models: [
        { ...model, id: 'doubao-seedream-5-5-261028', label: 'Seedream 5.5', featured: true },
        { ...model, id: 'doubao-seedream-5-0-flash-260915', label: 'Seedream 5.0 Flash' },
      ],
    },
  })
);
const jobs = [];
const remote = [];
const routes = [];
// Only synthetic canvas state and browser event logs can reach the in-memory API stub.
const mockSaves = new Set([
  'POST /api/workflows',
  'POST /api/replay/events',
  'POST /api/upload/presign',
  'POST /api/upload',
  'PUT /api/workflows/' + canvas.id,
]);
await page.routeWebSocket('**/*', (socket) => socket.close());
await page.route('**/*', (route) => {
  const req = route.request(),
    url = new URL(req.url());
  if (!req.url().startsWith(origin)) {
    remote.push(url.origin);
    return route.abort();
  }
  if (url.pathname.startsWith('/api/')) {
    const operation = req.method() + ' ' + url.pathname;
    routes.push(operation);
    if (req.method() !== 'GET' && !mockSaves.has(operation)) {
      jobs.push(url.pathname);
      return route.abort();
    }
  }
  return route.fallback();
});
const dir = '.local/petal/';
const talk = [
  [
    '让一张海报多用一次',
    '花展要加一张露台广告。手里只有这张海报，能把红花单独拿出来吗？',
    '在本机演练里，我们先分层，再把花接到下游图片节点。',
  ],
  [
    '按任务选择拆分方式',
    '只分前后景，先看快速拆分。元素多的海报，试试自动拆分。',
    '要点名特定元素，再看自定义。实战的可选模式和费用以菜单为准。',
  ],
  [
    '保留海报，拆出新稿',
    '点海报上方的一键分层。先核对有没有进入演练。',
    '点开始拆分。原图还在，新的分层稿会在编辑器打开。',
  ],
  [
    '选中花朵主体',
    '左边是图层。这里有八个独立图层，下面还有底图。',
    '点花朵主体，看选框。别把最上方的整张图片一起选进来。',
  ],
  [
    '单独提取花朵',
    '点提取选中素材。原始素材保留编辑前的尺寸和颜色。',
    '当前效果保留裁剪和调色。点添加到画布，就能单独使用这朵花。',
  ],
  [
    '从花朵接出图片节点',
    '找到刚刚提出来的透明花朵，点它右边的加号。',
    '选图片。核对连线起点，应该是单独的花朵。',
  ],
  [
    '写清要保留的细节',
    '这次只有一张上游图片。看参考缩略图，确认选的是花。',
    '填入示例，保留花瓣形状和颜色，换成带露珠的清晨露台。',
  ],
  [
    '查看露台样片',
    '点生成。演练播放预先准备的样片，不会请求真实生成。',
    '先看花和玻璃瓶的衔接，再看花瓣的颜色。',
  ],
  [
    '核对花瓣和光线',
    '点完成，回到全局视图。新场景里的花瓣形状和颜色都可能变化。',
    '对照原稿，放大看边缘。需要原样交付，还要保留透明素材。',
  ],
];
const q = (s) => page.locator(s);
const target = (s) => q('[data-tutorial="' + s + '"]');
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  panel = q('.poster-panel'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 9' }).waitFor({ timeout: 6700 });
const sleep = (t) => page.waitForTimeout(t);
const notes = [];
async function snap(tag, full = false) {
  if (!check) return;
  await sleep(180);
  const txt = await q('body').innerText();
  const buttons = await q('button:visible').evaluateAll((bs) =>
    bs.map((e) => e.getAttribute('aria-label') || e.title || e.textContent).filter(Boolean)
  );
  await page.screenshot({ path: dir + 'check-' + tag + '.png', scale: 'css' });
  const note = { tag, txt, buttons };
  notes.push(note);
  console.log(tag, txt.slice(-133).replaceAll('\n', ' | '), full ? buttons.slice(-16) : '');
}
const { start, close, line, point, finish, wait } = await narrator({
  page,
  talk,
  dir,
  check,
  output: (process.argv.includes('--stage') ? dir : 'public/learn/recordings/') + lesson.id,
  posterAt: (cs) => cs[3].seconds + 6.4,
});
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await start({
    labelStyle:
      '.ui-toast-viewport{top:63px!important}.mp-price,.poster-ai-cost{visibility:hidden!important}.layer-split-foot .price{visibility:hidden!important}',
  });
  await line(0, 1, async () => {
    await snap('poster');
    await point(q('.image-frame img').first(), false);
  });
  await line(0, 2, async () => {
    await wait(3710);
    await point(next);
  });
  await step(2);
  await line(1, 1, async () => {
    await snap('modes');
    await point(guide, false);
  });
  await line(1, 2, async () => {
    await wait(4100);
    await point(next);
  });
  await step(3);
  await line(2, 1, async () => {
    await sleep(450);
    await point(target('node-tool-layerSplit'));
    await snap('split', true);
  });
  await line(2, 2, async () => {
    assert.match(await q('.layer-split-menu').innerText(), /演练模式/);
    await point(q('.layer-split-foot button').last());
    await panel.locator('.board-zoom').waitFor({ timeout: 10000 });
  });
  await step(4);
  await line(3, 1, async () => {
    await snap('opened');
    await point(panel.getByRole('button', { name: '底图', exact: true }), false);
    const doc = await page.evaluate(() => window.__posterEngine.readDoc());
    assert.equal(doc.layers.length, 8);
    console.log(
      'layers',
      doc.layers.map((l) => l.name)
    );
  });
  await line(3, 2, async () => {
    await point(panel.getByRole('option', { name: '花朵主体', exact: true }));
    await snap('picked');
  });
  await step(5);
  await line(4, 1, async () => {
    await point(target('editor-extract-selected'));
    await snap('extract', true);
    await wait(1250);
    await point(exact('原始素材', q('.poster-extract')));
    await q('.poster-extract-size').filter({ hasText: '1122' }).waitFor();
  });
  await line(4, 2, async () => {
    const modal = q('.poster-extract');
    await point(exact('当前效果', modal));
    await modal.locator('.poster-extract-size').filter({ hasText: '554' }).waitFor();
    if (check) {
      for (const [mode, file] of [
        ['原始素材', 'origin'],
        ['当前效果', 'current'],
      ]) {
        await point(exact(mode, modal));
        await modal.locator('.poster-extract-size').waitFor();
        await snap(file);
        const [dl] = await Promise.all([page.waitForEvent('download'), point(exact('下载', modal))]);
        console.log(mode, dl.suggestedFilename(), await modal.locator('.poster-extract-size').innerText());
        await dl.saveAs(dir + file + '.png');
      }
    }
    await wait(2590);
    await point(exact('添加到画布', modal));
    await sleep(640);
    await snap('done', true);
  });
  await step(6);
  await sleep(570);
  await line(5, 1, async () => {
    const flower = q('.react-flow__node')
      .filter({ has: q('img[src*="flower-1.png"]') })
      .last();
    await point(flower, false);
    await sleep(200);
    const add = flower.locator('.node-add-wrap.right .node-add-btn');
    await point(add);
    await snap('add', true);
  });
  await line(5, 2, async () => {
    await point(q('.node-add-pick-item').filter({ hasText: '图片' }).first());
    await snap('child', true);
  });
  await step(7);
  await sleep(735);
  await line(6, 1, async () => {
    await snap('reference');
    await point(page.getByTitle('插入 @花朵主体 引用'), false);
  });
  await line(6, 2, async () => {
    await point(guide.locator('button').filter({ hasText: '一键填入示例' }));
    await snap('filled');
  });
  await step(8);
  await line(7, 1, async () => {
    assert.match(await guide.innerText(), /演练/);
    await point(q('[data-tutorial-target=run-btn]').last());
    await sleep(620);
    await snap('run');
  });
  await step(9);
  await line(7, 2, async () => {
    const result = q('.react-flow__node .image-frame img[src*="wn1-poppy-terrace"]').first();
    await result.waitFor();
    await point(result, false);
    await snap('output', true);
  });
  await line(8, 1, async () => {
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await page.mouse.click(926, 153);
    await sleep(400);
    await point(page.getByRole('button', { name: /全局视图/ }), true);
    await sleep(800);
    await snap('all');
  });
  await line(8, 2, async () => {
    await page.mouse.move(710, 309, { steps: 16 });
    await wait(1800);
    await page.mouse.move(1142, 374, { steps: 24 });
    await snap('finish', true);
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(jobs, []);
  assert.deepEqual(remote, []);
  assert.deepEqual(requests, []);
  assert.equal(extracted.size, 1);
  const extractedFlower = extracted.values().next().value;
  if (!check) {
    await finish();
    // Keep instruction text clear of prompt controls, the layer list and the final artwork.
    const base =
      (process.argv.includes('--stage') ? dir : 'public/learn/recordings/') + lesson.id + '.zh-CN.vtt';
    const captions = (await readFile(base, 'utf8')).trim().split('\n\n');
    assert.equal(captions.length, 19);
    const lines = captions.map((cue, i) =>
      i >= 11 && i <= 15 ? cue.replace('\n', ' line:13% position:39% size:76%\n') : cue
    );
    await writeFile(base, lines.join('\n\n') + '\n');
  } else {
    assert.ok((await readFile(dir + 'origin.png')).equals(await readFile('public/learn/kits/poppy.png')));
    assert.ok((await readFile(dir + 'current.png')).equals(extractedFlower));
    assert.ok((await readFile('public/learn/kits/poppy-current.png')).equals(extractedFlower));
  }
} catch (e) {
  await snap('failure', true);
  throw e;
} finally {
  close();
  for (const [name, data] of extracted) {
    console.log(name, data?.length, data?.toString('hex', 0, 8));
    if (data) await writeFile(dir + 'flower-extract.png', data);
  }
  await writeFile(
    dir + (check ? 'check' : 'film') + '.json',
    JSON.stringify({ notes, jobs, errors, remote, requests, routes }, null, 2)
  );
  await b.close();
  await server.close();
}
