// Ordinary main canvas with in-memory requests and a synthetic, three-entry
// history. --check audits the UI, --stage records to .local/proof-field.
import { narrator } from './record-lesson-narration.mjs';
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow, expect } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import { prepareTestBrowser } from '../../tupu/scripts/test/testBrowser.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const scratch = resolve('.local/proof-field');
await mkdir(scratch, { recursive: true });
const server = await createServer({
  root: resolve('../tupu'),
  cacheDir: scratch + '/cache',
  configFile: false,
  envFile: false,
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
});
await server.listen();
const origin = server.resolvedUrls.local[0];
const browser = prepareTestBrowser(
  await chromium.launch({
    channel: 'chrome',
    args: [
      '--mute-audio',
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    ],
  }),
);
const p = await browser.newPage({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  serviceWorkers: 'block',
  locale: 'zh-CN',
  colorScheme: 'dark',
  reducedMotion: 'reduce',
  acceptDownloads: true,
});
p.setDefaultTimeout(4000);
const canvas = structuredClone(workflow);
canvas.owned = true;
canvas.title = '朝雾柑橘 · 画面确认';
const files = {},
  seen = new Set(),
  dev = { notes: [], writes: [], errors: [], blocked: [] };
const names = [
  'media/lesson02-style-v1.jpg',
  'kits/lesson02-seedream-55.png',
  'media/lesson02-perfume.png',
  'media/lesson02-style-v2.jpg',
];
for (const [i, name] of names.entries())
  files['/api/files/' + (i + 100) + '-c' + i + name.slice(name.lastIndexOf('.'))] = await readFile(
    'public/learn/' + name,
  );
const paths = Object.keys(files);
const hist = paths.slice(0, 3).map((content, i) => ({
  content,
  model: ['doubao-seedream-5-0-flash-260915', 'doubao-seedream-5-5-261028', 'local-png'][i],
  prompt: ['A · 磨砂瓶身，柑橘切面', 'B · 玻璃瓶与原木瓶盖', 'C · 透明底'][i],
  ts: 1700000000000 + 100000 * i,
  params: { ratio: i === 2 ? '1:1' : '4:3' },
  origin: 'generated',
}));
const make = (id, name, position, data) => ({
  id,
  type: 'image',
  position,
  data: { name, status: 'idle', origin: 'uploaded', prompt: '', ...data },
});
canvas.data.nodes = [
  make('scene', '场景参考', { x: 0, y: 0 }, { content: paths[3] }),
  make('citrus', '朝雾柑橘主图', { x: 590, y: 0 }, { ...hist[0], history: hist }),
  make('cut', '透明底练习', { x: 1180, y: 0 }, { content: paths[2] }),
];
canvas.data.edges = [{ id: 'uplink', source: 'scene', target: 'citrus' }];
const data = {
  '/api/models': {
    models: hist.map(({ model: id }, i) => ({
      id,
      provider: 'volcengine',
      output: 'image',
      inputs: ['text', 'image'],
      label: ['Seedream 5.0 Flash', 'Seedream 5.5', 'PNG 演练样图'][i],
      status: 'enabled',
      limits: {},
      pricing: { yuan: 0 },
    })),
  },
  '/api/workspaces': {
    workspaces: [
      {
        id: '00000000-0000-4000-8000-000000000052',
        name: '我的空间',
        isPersonal: true,
        isOwnPersonal: true,
        companyId: null,
        role: 'owner',
      },
    ],
  },
  '/api/navigation-order': { teams: null, folders: {} },
  '/api/workflow-folders': { folders: [] },
  '/api/services': { services: [] },
  '/api/collections': { collections: [] },
  '/api/providers': { designers: [], companies: [] },
  '/api/tags': { tags: [] },
  '/api/banners': { banners: [] },
  '/api/library': { items: [], folders: [] },
};
p.on('pageerror', err => dev.errors.push(err.message.slice(0, 180)));

await p.addInitScript(() =>
  Object.defineProperty(navigator, 'clipboard', {
    value: { write: async () => {}, writeText: async () => {} },
  }),
);
await p.route('**/*', r => {
  let q = r.request();
  if (q.url().startsWith(origin) && q.method() === 'GET') return r.continue();
  dev.blocked.push(q.method() + ' ' + new URL(q.url()).hostname);
  return r.abort();
});
await mockApi(p, [], { canvas });
await p.routeWebSocket('**/*', s => s.close());
await p.route('**/api/**', r => {
  const q = r.request(),
    url = new URL(q.url()),
    path = url.pathname;
  if (url.origin + '/' !== origin) {
    dev.blocked.push('external');
    return r.abort();
  }
  seen.add(q.method() + ' ' + path);
  if (q.method() !== 'GET' && q.method() !== 'HEAD') {
    dev.writes.push(q.method() + ' ' + path);
    if (/generate|upload|share|chat|jobs|publish|login/.test(path)) {
      dev.blocked.push('unexpected ' + path);
      return r.abort();
    }
    return r.fulfill({ json: { ok: true, workflow: canvas } });
  }
  if (files[path])
    return r.fulfill({ body: files[path], contentType: path.endsWith('jpg') ? 'image/jpeg' : 'image/png' });
  if (data[path]) return r.fulfill({ json: data[path] });
  return r.fallback();
});
const check = (note, value) => {
  dev.notes.push({ note, value });
  console.log(note, value ?? '');
};
const by = s => p.getByRole('button', { name: s, exact: true });
const text = s => p.getByText(s, { exact: true });
const node = id => p.locator('.react-flow__node[data-id="' + id + '"]');
const state = () =>
  p.evaluate(async () => {
    const { useCanvasStore } = await import('/src/state/store.ts');
    return useCanvasStore.getState().nodes.map(({ id, position, data }) => ({
      id,
      content: data.content,
      prompt: data.prompt,
      model: data.model,
      params: data.params,
      history: data.history?.length,
      position,
    }));
  });
const shot = name => p.screenshot({ path: scratch + '/' + name + '.png' });
const ttl = () =>
  p
    .locator('body')
    .innerText()
    .then(r => r.replaceAll('\n', ' | ').slice(-620));
const album = p.locator('.hgal-panel');
const thumb = album.locator('.hgal-thumb');
const file = async (selector, label) => {
  const [dl] = await Promise.all([p.waitForEvent('download'), selector.click()]);
  const bytes = await readFile(await dl.path());
  const path = paths.find(x => files[x].equals(bytes));
  check(label, [dl.suggestedFilename(), bytes.length, path]);
  return path;
};
const run = async (name, fn) => {
  try {
    await p.goto(origin + 'canvas/' + canvas.id);
    if (!(await node('citrus').isVisible())) {
      try {
        await node('citrus').waitFor();
      } catch (e) {
        // A fresh Vite dependency cache can replace the React bundle on first load.
        if (!dev.errors.length || !dev.errors.every(t => t.includes('useState'))) throw e;
        dev.errors.length = 0;
        await p.reload();
        await node('citrus').waitFor();
      }
    }
    await p.waitForTimeout(470);
    await fn();
    assert.deepEqual(dev.blocked, []);
    assert.deepEqual(dev.errors, []);
  } catch (e) {
    await shot(name + '-failed');
    console.log('error', await ttl());
    throw e;
  } finally {
    await browser.close();
    await server.close();
    await writeFile(scratch + '/' + name + '.json', JSON.stringify({ ...dev, seen: [...seen] }, null, 2));
  }
};
const quick = process.argv.includes('--check');
const talk = [
  [
    '从相册里挑一张主图',
    '这里是普通画布的本机演练。香水节点里，存着三版稿子。',
    '点图片上的历史张数。先预览第三张透明底插画。',
  ],
  ['先选两张，再看细节', '点平级对比。这时计数是零。', '从下方勾选两张照片。右边的瓶子露出了侧面。'],
  [
    '同步放大看木纹',
    '把鼠标放在瓶盖上滚动，两边会一起放大。',
    '拖动画面，比较木纹和瓶肩的光。按数字零复位。',
  ],
  [
    '只选两张才能叠加',
    '点差异叠加，移动鼠标看轮廓。点一下，竖线就定住了。',
    '再选第三张，叠加按钮消失，画面自动切回网格。',
  ],
  [
    '勾选和单看分开记',
    '取消第三张。现在勾着两张照片，但顶部的下载会取哪张？',
    '先别急着下载。点对比数字退出，刚才单看的插画还在。',
  ],
  [
    '单看目标版本再下载',
    '点第二张照片，核对尺寸和瓶盖，再下载这一张。',
    '要把它用在画布上，点设为主图。其他版本还在历史里。',
  ],
  [
    '和输入图片对照',
    '再打开相册。点上游对比，就能和连线过来的图片对照。',
    '看看瓶身和背景哪里变了。按退出键回到画布。',
  ],
  [
    '跨节点同步浏览',
    '要对照两个节点，右键一张图，点对比，再点另一张图。',
    '切到同步浏览，滚轮查看细节。交稿时，回到单张再核对一次。',
  ],
];
await run('proof', async () => {
  const dir = '.local/proof-field/';
  const { line, point, wait, start, finish, close } = await narrator({
    page: p,
    talk,
    dir,
    output: (process.argv.includes('--stage') ? dir : 'public/learn/kits/') + 'selection-history',
    posterAt: c => c[1].seconds + 5.4,
    check: quick,
  });
  const enter = async () => {
    await point(node('citrus'), false);
    await point(node('citrus').locator('.frame-btn--count'));
    await album.waitFor();
  };
  const grid = () => p.locator('.cmp-cell-img');
  const views = () => grid().evaluateAll(imgs => imgs.map(i => i.style.transform));
  const move = async (el, x, y, n = 23) => {
    const rect = await el.boundingBox();
    await p.mouse.move(rect.x + rect.width * x, rect.y + rect.height * y, { steps: quick ? 4 : n });
  };
  const linePos = () => p.locator('.hgal-compare-divider').evaluate(el => el.style.left);
  const wipe = p.locator('.hgal-compare');
  try {
    await start({
      labelStyle:
        '#lesson-info{left:32%;font-size:16px;top:9px;padding:7px 15px} .hgal-infobar-item:nth-last-child(-n+2),.format-total,.pricing-preview,.run-btn-cost{visibility:hidden!important}',
    });
    await line(0, 1, () => point(node('citrus'), false));
    await line(0, 2, async () => {
      await enter();
      assert.equal(await thumb.count(), 3);
      await wait(970);
      await point(thumb.nth(2));
    });
    await line(1, 1, async () => {
      await point(by('平级对比'));
      await by('对比 0').waitFor();
    });
    await line(1, 2, async () => {
      await point(thumb.nth(0));
      await wait(470);
      await point(thumb.nth(1));
      await grid().first().waitFor();
      await move(grid().last(), 0.61, 0.36);
    });
    await line(2, 1, async () => {
      await move(grid().first(), 0.5, 0.31);
      for (let i = 0; i < 6; i++) {
        await p.mouse.wheel(0, -120);
        await wait(120);
      }
      const v = await views();
      assert.equal(v.length, 2);
      assert.equal(v[0], v[1]);
      assert.ok(!v[0].includes('scale(1)'));
      check('同步缩放', v);
    });
    await line(2, 2, async () => {
      const v = await views();
      await p.mouse.down();
      await move(grid().first(), 0.54, 0.48, 31);
      await p.mouse.up();
      const v2 = await views();
      assert.notEqual(v2[0], v[0]);
      assert.equal(v2[0], v2[1]);
      check('同步平移', v2);
      await wait(1810);
      await p.keyboard.press('0');
      await wait(370);
      assert.ok((await views())[0].includes('scale(1)'));
    });
    await line(3, 1, async () => {
      await point(by('差异叠加'));
      await wipe.waitFor();
      await move(wipe, 0.31, 0.31);
      await move(wipe, 0.63, 0.43, 60);
      await move(wipe, 0.5, 0.5, 29);
      await p.mouse.click(768, 415);
      await wait(250);
      const before = await linePos();
      await move(wipe, 0.75, 0.62);
      await wait(300);
      assert.equal(await linePos(), before);
      check('定住分隔线', before);
    });
    await line(3, 2, async () => {
      await point(thumb.nth(2));
      await by('对比 3').waitFor();
      assert.equal(await grid().count(), 3);
      assert.equal(await wipe.count(), 0);
      check('三张回到网格', await grid().count());
    });
    await line(4, 1, async () => {
      await point(thumb.nth(2));
      await by('对比 2').waitFor();
      await wait(720);
      await point(album.locator('.hgal-download'), false);
    });
    await line(4, 2, async () => {
      await point(by('对比 2'));
      await expect(thumb.nth(2)).toHaveClass(/is-active/);
      check('退出平级对比，仍是单看的插画', true);
      await point(thumb.nth(2), false);
    });
    await line(5, 1, async () => {
      await point(thumb.nth(1));
      await wait(1360);
      await point(album.locator('.hgal-download'), false);
      assert.equal(await file(album.locator('.hgal-download'), '下载 B 原始字节'), paths[1]);
    });
    await line(5, 2, async () => {
      await point(album.locator('.hgal-set-main'));
      await album.waitFor({ state: 'hidden' });
      const primary = (await state()).find(n => n.id === 'citrus');
      assert.equal(primary.content, paths[1]);
      assert.equal(primary.history, 3);
      assert.equal(primary.prompt, hist[0].prompt);
      check('主图替换，节点提示词未回滚', primary);
      await p.mouse.move(930, 734, { steps: 8 });
    });
    await line(6, 1, async () => {
      await enter();
      await expect(thumb.nth(1)).toHaveClass(/is-main/);
      await wait(750);
      await point(by('上游对比'));
      await wipe.waitFor();
    });
    await line(6, 2, async () => {
      await move(wipe, 0.39, 0.47, 43);
      await move(wipe, 0.61, 0.38, 33);
      await wait(1050);
      await p.keyboard.press('Escape');
      await album.waitFor({ state: 'hidden' });
    });
    await line(7, 1, async () => {
      await point(node('citrus'), false);
      await node('citrus').click({ button: 'right' });
      await wait(780);
      await point(text('对比…'));
      await wait(690);
      await point(node('scene'));
      await p.locator('.cmp-modal').waitFor();
    });
    await line(7, 2, async () => {
      await point(text('同步浏览'));
      await grid().first().waitFor();
      await move(grid().first(), 0.5, 0.41);
      for (let j = 0; j < 3; j++) {
        await p.mouse.wheel(0, -80);
        await wait(168);
      }
      const v = await views();
      assert.equal(v.length, 2);
      assert.equal(v[0], v[1]);
      check('跨节点同步浏览', v);
      await wait(1400);
      await p.keyboard.press('0');
      await wait(550);
      await p.keyboard.press('Escape');
      await p.locator('.cmp-modal').waitFor({ state: 'hidden' });
    });
    assert.deepEqual(dev.errors, []);
    assert.deepEqual(dev.blocked, []);
    if (!quick) await finish();
  } finally {
    close();
  }
});
