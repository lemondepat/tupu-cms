// Exercise two batches in the sibling editor. A fresh, in-memory browser
// contacts a local static Vite instance only. Hand-set fixtures stand in for
// layout and review responses. No services or credentials are needed.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { findModel } from '../../tupu/server/ai/models.mjs';
export const scratch = resolve('.local/citrus/history-check');
await mkdir(scratch, { recursive: true });
async function rig(name, action) {
  const width = 1680,
    height = 1030;
  const server = await createServer({
    root: resolve('../tupu'),
    cacheDir: scratch + '/cache',
    configFile: false,
    envFile: false,
    resolve: { alias: { 'ag-psd': resolve('node_modules/ag-psd') } },
    optimizeDeps: { include: ['ag-psd'] },
    plugins: [
      {
        name: 'block-local-api',
        configureServer(v) {
          v.middlewares.use('/api', (_q, s) => s.writeHead(404).end());
        },
      },
    ],
    esbuild: { jsx: 'automatic' },
    server: {
      fs: { allow: [resolve('../tupu'), resolve('node_modules/ag-psd'), scratch] },
      host: '127.0.0.1',
      port: 0,
      hmr: false,
      watch: null,
    },
    logLevel: 'error',
  });
  await server.listen();
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--mute-audio',
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    ],
  });
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: 'zh-CN',
    serviceWorkers: 'block',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    acceptDownloads: true,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(7000);
  const notes = [],
    blocked = [],
    errors = [],
    uploads = [],
    tasks = [],
    rooms = [],
    patches = [],
    unknown = new Set();
  const user = {
    id: 53,
    username: 'sample',
    displayName: '构图练习',
    email: 'local@example.test',
    avatarUrl: null,
    balance: 10000,
    emailVerified: true,
    welcomeSeen: true,
    marketEnabled: false,
  };
  const make = (id, type, label, x, y, src) => ({
    id,
    type,
    position: { x, y },
    data: { name: label, content: src, status: 'idle', origin: 'uploaded', prompt: '' },
  });
  const route = (src) => '/api/files/' + src.split('/').pop();
  const files = {};

  const assets = { studio: '/learn/media/lesson02-style-v2.jpg', flat: '/learn/media/lesson11-poster.jpg' };
  for (const url of Object.values(assets)) files[route(url)] = await readFile('public' + url);
  const dataNodes = [
    make('poster', 'image', '晨光柑橘 · 主图', 0, 0, route(assets.studio)),
    make('plate', 'image', '带字效果 · 校对', 474, 0, route(assets.flat)),
  ];
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '晨光柑橘 · 排版提案',
    author: user.username,
    updatedAt: 1700000000000,
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: { nodes: dataNodes, edges: [], comments: [] },
  };
  const models = ['doubao-seedance-2-5-260628', 'doubao-seedream-5-5-261028'].map(findModel).filter(Boolean);
  const data = {
    '/api/poster-templates': { templates: [] },
    '/api/auth/me': { user, admin: false, adminRole: null, impersonating: null },
    '/api/auth/channels': { smsEnabled: false, emailEnabled: true },
    '/api/health': {
      ok: true,
      configured: true,
      capabilities: { text: true, image: true, video: true, upload: true, layerSplit: true },
    },
    '/api/company': { company: null },
    '/api/company/workspace-budget': { scope: 'personal' },
    '/api/models': { models },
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
    '/api/workflows': { workflows: [canvas], folders: [] },
    ['/api/workflows/' + canvas.id]: { workflow: canvas },
    ['/api/workflows/' + canvas.id + '/review-comments']: { comments: [] },
  };
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await ctx.addInitScript(() => {
    for (const key of ['dock', 'inspire', 'controls']) localStorage.setItem('tapnow.hint.' + key, '1');
    for (const key of ['firstImage', 'autoName', 'review']) localStorage.setItem('tapnow.chint.' + key, '1');
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('no clipboard');
        },
        readText: async () => {
          throw Error('no clipboard');
        },
        write: async () => {
          throw Error('no clipboard');
        },
      },
    });
    document.execCommand = () => false;
    window.open = () => null;
    Object.defineProperty(window, 'Notification', {
      value: class {
        static permission = 'denied';
        static async requestPermission() {
          return 'denied';
        }
      },
    });
  });
  let revision = 1;
  await ctx.routeWebSocket('**/*', (ws) => {
    const u = new URL(ws.url());
    rooms.push([u.host, u.pathname]);
    if (u.pathname === '/' && ['127.0.0.1', 'localhost'].includes(u.hostname)) return ws.close();
    if (u.host !== new URL(origin).host) {
      blocked.push('external-websocket');
      return ws.close();
    }
    if (['/', '/ws/rollouts'].includes(u.pathname)) return ws.close(); // reject Vite hot updates and feature subscriptions
    if (u.pathname !== '/ws/canvas') {
      blocked.push('websocket');
      return ws.close();
    }
    const emit = (m) => ws.send(JSON.stringify(m));
    emit({
      t: 'sync',
      clientId: 'host',
      doc: { ...canvas.data, title: canvas.title },
      rev: revision,
      peers: [],
      locks: {},
      jobs: [],
      presenter: null,
    });
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.t === 'patch') {
        patches.push(m);
        emit({ t: 'patch.ack', rev: ++revision });
      }
    });
  });
  const note = (note, value) => {
    notes.push({ note, value });
    console.log(note, JSON.stringify(value).slice(0, 910));
  };
  await ctx.route('**/*', async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      path = u.pathname;
    if (u.origin !== origin) {
      blocked.push('off-site');
      return r.abort();
    }
    if (req.method() === 'GET') {
      if (files[path]) {
        return r.fulfill({
          body: files[path],
          contentType: path.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
        });
      }
      if (path === '/api/workflows/' + canvas.id && u.searchParams.has('editorNode')) {
        const id = u.searchParams.get('editorNode');
        const im = await p.evaluate(
          async (id) =>
            (await import('/src/state/store.ts')).useCanvasStore.getState().nodes.find((n) => n.id === id)
              ?.data,
          id,
        );
        return r.fulfill({ json: { image: im ?? null } });
      }
      if (data[path]) return r.fulfill({ json: data[path] });
      if (path.startsWith('/api/')) {
        unknown.add(path);
        return r.fulfill({ status: 404, json: { error: '未提供演练数据' } });
      }
      if (path.startsWith('/fonts/poster/')) return r.fulfill({ contentType: 'text/css', body: '' });
      return r.continue();
    }
    if (req.method() === 'POST' && path === '/api/poster-layout') {
      const { mode, w, h, brief, items, maxNewLayers } = req.postDataJSON();
      const record = { mode, w, h, brief, items, maxNewLayers };
      tasks.push(record);
      note('排版 ' + tasks.length, record);
      const vs = variants(mode, items);
      return r.fulfill({
        json: {
          variants: vs,
          reviewId: '00000000-0000-4000-8000-00000000010' + tasks.length,
          account: 'user',
          balance: 10000,
        },
      });
    }
    if (req.method() === 'POST' && path === '/api/poster-layout/review') {
      const { frames } = req.postDataJSON();
      note(
        '本机自检',
        frames.map((f) => [f.index, f.items.map((i) => [i.label, i.locked])]),
      );
      if (name.includes('retry') && tasks.length === 2)
        return r.fulfill({ status: 503, json: { error: '模拟自检未完成' } });
      return r.fulfill({ json: { reviews: frames.map((f) => ({ index: f.index, moves: [] })) } });
    }
    if (path === '/api/upload/presign') return r.fulfill({ status: 409, json: {} });
    if (req.method() === 'POST' && path === '/api/upload') {
      const bytes = req.postDataBuffer();
      const src =
        '/api/files/' +
        (700 + uploads.length) +
        '-ad' +
        (req.headers()['content-type'] === 'image/jpeg' ? '.jpg' : '.png');
      const meta = await sharp(bytes)
        .metadata()
        .catch(() => ({}));
      uploads.push({ src, type: meta.format, length: bytes.length, w: meta.width, h: meta.height });
      files[src] = bytes;
      return r.fulfill({ json: { src } });
    }
    if (path === '/api/replay/events' || path === '/api/workflows/' + canvas.id) {
      return r.fulfill({ json: { ok: true, workflow: canvas } });
    }
    blocked.push([req.method(), path]);
    return r.abort();
  });
  const by = (name, root = p) => root.getByRole('button', { name, exact: typeof name === 'string' });
  const click = (name, root) => by(name, root).click();
  const node = (id) => p.locator('.react-flow__node[data-id="' + id + '"]');
  const ttl = (loc = p.locator('body')) =>
    loc.innerText().then((x) => x.replaceAll('\n', ' | ').slice(0, 1000));
  const wait = (t) => p.waitForTimeout(t ?? 160);
  const shot = async (s) => {
    await wait(260);
    await p.screenshot({ path: scratch + '/' + name + '-' + s + '.png', scale: 'css' });
  };
  const state = () =>
    p.evaluate(async () => {
      const x = (await import('/src/state/store.ts')).useCanvasStore.getState();
      return {
        nodes: x.nodes.map((n) => ({
          id: n.id,
          type: n.type,
          pos: n.position,
          ratio: n.data.ratio,
          videoMode: n.data.videoMode,
          name: n.data.name,
          src: n.data.content?.slice(0, 80),
          status: n.data.status,
          layerCount: n.data.posterDoc?.layers?.length,
          kinds: n.data.posterDoc?.layers?.map((l) => l.kind),
          initial: !!n.data.splitInitial,
          history: n.data.history?.length,
          selected: !!n.selected,
        })),
        edges: x.edges.map((e) => [e.source, e.target]),
      };
    });
  const dialog = (name) => p.getByRole('dialog', { name, exact: true });
  const editor = dialog('图片编辑');
  const save = async (label, locator) => {
    const [f] = await Promise.all([p.waitForEvent('download'), locator.click()]);
    const bytes = await readFile(await f.path());
    note('下载 ' + label, [f.suggestedFilename(), bytes.length]);
    await f.saveAs(scratch + '/' + name + '-' + label);
    return bytes;
  };
  try {
    await p.goto(origin + '/canvas/' + canvas.id);
    try {
      await node('poster').waitFor();
    } catch (e) {
      if (!errors.length || !errors.every((e) => e.includes('useState'))) throw e;
      errors.length = 0;
      await p.reload();
      await node('poster').waitFor();
    }
    await wait(640);
    await action({ p, by, click, node, note, shot, wait, ttl, tasks, editor, save, state, dialog });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  } catch (e) {
    await shot('failed');
    console.log('failed', await ttl(), blocked, errors, Array.from(unknown));
    throw e;
  } finally {
    await browser.close();
    await server.close();
    await writeFile(
      scratch + '/' + name + '.json',
      JSON.stringify(
        {
          notes,
          tasks,
          uploads,
          blocked,
          errors,
          rooms,
          unknown: Array.from(unknown),
          patchCount: patches.length,
        },
        null,
        2,
      ),
    );
  }
}

function plate(right) {
  const x = right ? 0.716 : 0.05;
  const fill = right ? '#faf0de' : '#36271b';
  const layer = { kind: 'text', x, w: 0.248, fill, align: 'left' };
  return [
    {
      kind: 'rect',
      x: right ? 0.665 : 0,
      y: 0,
      w: 0.335,
      h: 1,
      fill: right ? '#392716' : '#f5f0e3',
      opacity: 0.96,
    },
    { ...layer, text: 'CITRUS DAWN', letterSpacing: 165, y: 0.108, size: 0.027, weight: 600 },
    { kind: 'rect', x, y: 0.18, w: 0.235, h: 0.002, fill },
    { ...layer, text: '晨光\n柑橘', y: 0.245, size: 0.143, lineHeight: 1.03, weight: 600 },
    { ...layer, text: '冷压佛手柑与白雪松的\n自然呼吸', y: 0.65, size: 0.028, weight: 400 },
    { ...layer, text: '50ml EDP', letterSpacing: 60, y: 0.866, size: 0.032, weight: 600 },
  ];
}
function variants(mode, items) {
  if (mode === 'add')
    return [
      { name: '暖纸留白', layers: plate(false) },
      { name: '暮色右栏', layers: plate(true) },
    ];
  const by = (q) => items.find((i) => i.label?.includes(q))?.id;
  return [
    {
      name: '标题缩小',
      moves: [
        { id: by('晨光'), x: 0.062, y: 0.31, scale: 0.8 },
        { id: by('EDP'), x: 0.15, y: 0.75, scale: 0.7 },
      ],
    },
    { name: '副标上移', moves: [{ id: by('冷压'), x: 0.062, y: 0.612, scale: 1.04 }] },
  ];
}

const phase = process.argv.includes('--retry') ? 'retry' : 'verify';
await rig(
  phase,
  async ({ p, by, click, note, shot, wait, ttl, tasks, editor, save, state, dialog, node }) => {
    const row = (t) => editor.locator('.poster-layer').filter({ has: p.getByRole('option', { name: t }) });
    const rows = async () =>
      editor.getByRole('option').evaluateAll((els) => els.map((e) => [e.ariaLabel, e.innerText]));
    const png = async (name) => {
      await click('下载', editor);
      return save(name + '.png', p.getByRole('menuitem', { name: '下载 PNG' }));
    };
    const start = async (id) => {
      await node(id).click();
      await wait(350);
      await click('图片编辑');
      await editor.waitFor();
      await wait(540);
    };
    const panel = editor.locator('.editor-ai');
    const templates = editor.getByRole('complementary', { name: '模板' });
    const launch = async () => {
      await editor.locator('[data-tutorial=editor-tool-template]').click();
      await templates.getByRole('tab', { name: 'AI 排版' }).click();
      await panel.waitFor();
    };
    const run = async (brief, first) => {
      await panel.getByLabel('排版需求').fill(brief);
      await panel.locator('.poster-ai-go').click();
      await by(first, panel).waitFor();
      await wait(720);
    };
    const choose = async (name) => {
      await click(name, panel);
      await wait(530);
      note(name, await rows());
    };
    await shot('initial');
    {
      await start('plate');
      note('flat', await ttl(editor));
      note('layers', await rows());
      await shot('plate');

      await p.keyboard.press('Escape');
      await editor.waitFor({ state: 'hidden' });
    }
    await start('poster');
    note('source', await ttl(editor));
    await launch();
    note('options', await ttl(templates));
    await shot('menu');
    await run(
      '晨光柑橘，CITRUS DAWN。冷压佛手柑与白雪松的自然呼吸。50ml EDP。保留画面中央的瓶身和木盖，文字放在侧边。',
      '暖纸留白',
    );
    note('variants', await ttl(templates));
    await shot('choices');
    await choose('暖纸留白');
    await shot('left');
    await png('warm');
    await choose('暮色右栏');
    await shot('right');
    await png('dusk');
    await choose('本批原稿');
    await shot('raw');
    await choose('暖纸留白');
    note('picked', await ttl(editor));

    await click('锁定', row('50ml EDP'));
    await wait(230);
    await shot('locked');
    await run('保持落款不动，标题缩小一点，所有文案不变', '标题缩小');
    note('batch', await ttl(panel));
    if (phase === 'retry') assert.match(await ttl(panel), /视觉自检未完成/);
    await shot('asked');
    await choose('标题缩小');
    await shot('smaller');
    await png('small');
    await click('上一批', panel);
    await wait(250);
    await shot('older');
    await click('暮色右栏', panel);
    const confirm = dialog('切换排版方案？');
    await confirm.waitFor();
    note('confirm', await ttl(confirm));
    await shot('prompt');
    await click('取消', confirm);
    await wait(180);
    await png('kept');
    await click('暮色右栏', panel);
    await click('确认切换', confirm);
    await wait(250);
    await shot('switch');
    await png('switched');
    await click('撤销', editor);
    await wait(200);
    await png('undo');
    await shot('undo-view');
    await click('下一批', panel);
    await wait(320);
    await choose('本批原稿');
    await shot('return');
    await click('保存为新稿', editor);
    await editor.waitFor({ state: 'hidden' });
    await wait(1200);
    note('final', await state());
    const docs = await p.evaluate(async () => {
      const x = (await import('/src/state/store.ts')).useCanvasStore.getState();
      return x.nodes.filter((n) => n.data.posterDoc).map((n) => [n.id, n.data.posterDoc]);
    });
    await writeFile(scratch + '/' + phase + '-docs.json', JSON.stringify(docs, null, 2));
    const saved = docs[0];
    assert.equal(docs.length, 1);
    assert.notEqual(saved[0], 'poster');
    await shot('result');
    await node(saved[0]).locator('.image-frame img').first().dblclick();
    await editor.waitFor();
    await wait(450);
    await launch();
    await wait(520);
    note('saved history', await ttl(panel));
    await shot('reopen');
    assert.equal(tasks.length, 2);
    assert.match(await ttl(panel), /2 \/ 2/);
    assert.equal(saved[1].layers.find((l) => l.text === '50ml EDP').locked, true);
    const pngOf = (name) => readFile(scratch + '/' + phase + '-' + name + '.png');
    for (const [a, b] of [
      ['small', 'undo'],
      ['small', 'kept'],
      ['dusk', 'switched'],
    ])
      assert.ok((await pngOf(a)).equals(await pngOf(b)), a + ' 与 ' + b + ' 应一致');
    for (const [fixture, asset] of [
      ['small', 'small'],
      ['warm', 'paper'],
      ['dusk', 'dusk'],
    ]) {
      const data = await pngOf(fixture);
      const file = 'public/learn/kits/citrus-' + asset + '.png';
      assert.ok(data.equals(await readFile(file)), file + ' 请复核主站导出与课堂示例');
    }
    console.log('两次排版、锁定容量、跨批确认与撤销、三张课堂配图均已复核');
  },
);
