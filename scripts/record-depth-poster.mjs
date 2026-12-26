// Run from tupu-cms with an adjacent trusted checkout and Chrome. The movie comes
// from this lesson. Files and edits are contained in the fresh browser context.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { findModel } from '../../tupu/server/ai/models.mjs';
import { narrator } from './record-lesson-narration.mjs';
const scratch = resolve('.local/depth-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'studio-depth';
const width = 1536,
  height = 864;
import { assets, depthPoster, hero } from '../reader/depth-model.ts';
async function run(action) {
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
    deviceScaleFactor: 1.25,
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
    rooms = [],
    patches = [];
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
  const asAsset = (src) => '/api/files/' + src.split('/').pop();
  const files = {};
  const initial = '/learn/kits/studio-start.png';
  for (const src of [assets.back, assets.shadow, assets.speaker, initial])
    files[asAsset(src)] = await readFile('public' + src);
  const dataNodes = [make('draft', 'image', '音箱主视觉 · 练习稿', 0, 0, asAsset(initial))];
  dataNodes[0].data.posterDoc = depthPoster(asAsset);
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '图文穿插 · 影棚音箱',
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
    '/api/auth/me': { user, admin: false, adminRole: null, impersonating: null },
    '/api/auth/channels': { smsEnabled: false, emailEnabled: true },
    '/api/health': {
      ok: true,
      configured: true,
      capabilities: { text: true, image: true, video: true, upload: true, layerSplit: false },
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
        const contentType = path.endsWith('mp4')
          ? 'video/mp4'
          : path.endsWith('jpg')
            ? 'image/jpeg'
            : 'image/png';
        const buf = files[path],
          range = req.headers().range?.match(/^bytes=(\d+)-(\d*)$/);
        if (!range) return r.fulfill({ body: buf, headers: { 'Accept-Ranges': 'bytes' }, contentType });
        const start = Number(range[1]),
          end = range[2] ? Number(range[2]) : buf.length - 1;
        return r.fulfill({
          status: 206,
          headers: {
            'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.length,
            'Accept-Ranges': 'bytes',
          },
          contentType,
          body: buf.subarray(start, end + 1),
        });
      }
      if (path === '/api/workflows/' + canvas.id && u.searchParams.has('editorNode')) {
        const im = await p.evaluate(
          async (id) =>
            (await import('/src/state/store.ts')).useCanvasStore.getState().nodes.find((n) => n.id === id)
              ?.data,
          u.searchParams.get('editorNode'),
        );
        return r.fulfill({ json: { image: im ?? null } });
      }
      if (data[path]) return r.fulfill({ json: data[path] });
      if (path.startsWith('/api/')) {
        return r.fulfill({ status: 404, json: { error: '未提供演练数据' } });
      }
      if (path.startsWith('/fonts/poster/')) return r.fulfill({ contentType: 'text/css', body: '' });
      return r.continue();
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
  const node = (id) => p.locator('.react-flow__node[data-id="' + id + '"]');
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

  try {
    await p.goto(origin + '/canvas/' + canvas.id);
    const src = node('draft');
    try {
      await src.waitFor();
    } catch (e) {
      if (!errors.length || !errors.every((e) => e.includes('useState'))) throw e;
      errors.length = 0;
      await p.reload();
      await src.waitFor();
    }
    await p.waitForTimeout(640);
    await action({ p, by, node, src, files, state, note });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
    assert.equal(uploads.length, 1);
    assert.equal(uploads[0].type, 'png');
    assert.deepEqual([uploads[0].w, uploads[0].h], [1280, 960]);
  } catch (err) {
    await p.screenshot({ path: dir + 'interrupted.png' });
    throw err;
  } finally {
    await browser.close();
    await server.close();
    await writeFile(
      dir + (check ? 'check' : 'film') + '.json',
      JSON.stringify({ notes, uploads, blocked, errors, rooms, patchCount: patches.length }, null, 2),
    );
  }
}

const talk = [
  [
    '从一份分层稿开始',
    '这是一份手工准备的练习稿。大字挡住了银色顶盖。',
    '在普通画布，双击这份稿。左边列出六个元素，下面还有底图。',
  ],
  [
    '找到挡住音箱的字',
    '图层列表从上往下看。背景大字排在音箱主体前面。',
    '选中背景大字。只改顺序就好，不用擦除字母。',
  ],
  ['让大字退到产品后面', '点位置，在层序里找到下移。', '下移一层。现在音箱在前，大字在中间，投影在后。'],
  [
    '给主标题留出位置',
    '看银色顶盖。它完整露出来了，浅绿色的字母仍然可见。',
    '在图层里选主标题。双击画面里的声音提案。',
  ],
  [
    '改写主标题',
    '全选文字，改成听见层次。退出文字输入。',
    '标题在产品左边。检查文字有没有碰到音箱正面的网孔。',
  ],
  [
    '锁住音箱的位置',
    '再看底座和展台的接触处。投影应该贴着音箱。',
    '回到图层列表。锁定音箱主体，后面排字时就不容易挪动它。',
  ],
  [
    '下载两种交付文件',
    '先下载整张的 PNG，给客户确认构图。',
    '再下载分层文件。看看是否需要保留隐藏元素和原图对照。',
  ],
  [
    '留下一份可以继续改的稿',
    '导出后，记得打开文件复查。复杂文字可能会转成图片。',
    '回到编辑器，点另存为新稿。原稿在左边，新稿在右边。',
  ],
];
await run(async ({ p, src, by, state, note }) => {
  const editor = p.getByRole('dialog', { name: '图片编辑', exact: true });
  const rec = await narrator({ page: p, talk, dir, output, posterAt: (chs) => chs[5].seconds + 2, check });
  const { point, wait, line } = rec;
  const option = (name) => editor.getByRole('option', { name, exact: true });
  const row = (name) =>
    editor.locator('.poster-layer').filter({ has: p.getByRole('option', { name, exact: true }) });
  const order = () => editor.getByRole('option').evaluateAll((els) => els.map((e) => e.ariaLabel));
  const shot = async (name) => {
    await wait(280);
    if (check) await p.screenshot({ path: dir + name + '.png', scale: 'css' });
  };
  const board = editor.locator('canvas.upper-canvas');
  async function spot(x, y, click = false) {
    const b = await board.boundingBox();
    const px = b.x + b.width * x,
      py = b.y + b.height * y;
    await p.mouse.move(px, py, { steps: check ? 1 : 18 });
    await wait(220);
    if (click) await p.mouse.dblclick(px, py);
  }
  const menu = (name) => p.getByRole('menuitem', { name, exact: true });
  const download = async (name, btn) => {
    const [file] = await Promise.all([p.waitForEvent('download'), point(btn)]);
    const data = await readFile(await file.path());
    await writeFile(dir + name, data);
    note(name, data.length);
  };
  const exports = p.getByRole('dialog', { name: '导出 PSD' });
  await rec.start({
    labelStyle: `
 #lesson-info{font-size:16px;top:4px;white-space:pre;padding:5px 15px;border-radius:9px}
 #lesson-info::before{content:'普通画布   /   本机演练      ';color:#f7cb76;font-size:14px}
 #lesson-info:empty::after{content:'01   从一份分层稿开始'}
 .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar{visibility:hidden!important}
 `,
  });
  try {
    await line(0, 1, async () => {
      await point(src, false);
      await shot('01a');
    });
    await line(0, 2, async () => {
      await src.locator('.image-frame img').first().dblclick();
      await editor.waitFor();
      await wait(700);
      await point(option('背景大字'), false);
      note('opened', await order());
      await shot('01b');
    });
    await line(1, 1, async () => {
      await point(option('音箱主体'), false);
      await shot('02a');
    });
    await line(1, 2, async () => {
      await point(option('背景大字'));
      await shot('02b');
    });
    await line(2, 1, async () => {
      await point(editor.locator('button[title^="位置"]').first());
      await point(editor.getByText('下移', { exact: true }), false);
      await shot('03a');
    });
    await line(2, 2, async () => {
      await point(editor.getByText('下移', { exact: true }));
      await wait(300);
      await p.keyboard.press('Escape');
      await wait(260);
      const list = await order();
      assert.deepEqual(list.slice(-3), ['音箱主体', '背景大字', '接触投影']);
      note('stack', list);
      await point(option('音箱主体'), false);
      await shot('03b');
    });
    await line(3, 1, async () => {
      await point(option('音箱主体'));
      await spot(0.51, 0.211);
      await shot('04a');
    });
    await line(3, 2, async () => {
      await point(option('主标题'));
      await spot(0.158, 0.482, true);
      await p.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
      await shot('04b');
    });
    await line(4, 1, async () => {
      await p.keyboard.press('ControlOrMeta+a');
      await wait(270);
      for (const c of hero) {
        await p.keyboard.insertText(c);
        await wait(174);
      }
      await p.keyboard.press('Escape');
      await wait(260);
      await shot('05a');
    });
    await line(4, 2, async () => {
      await spot(0.414, 0.448);
      await shot('05b');
    });
    await line(5, 1, async () => {
      await spot(0.496, 0.807);
      await shot('06a');
    });
    await line(5, 2, async () => {
      await point(by('锁定', row('音箱主体')));
      await wait(360);
      await by('解锁', row('音箱主体')).waitFor();
      await spot(0.86, 0.64);
      await shot('06b');
    });
    await line(6, 1, async () => {
      await point(by('下载', editor));
      await shot('07a');
      await download('proof.png', menu('下载 PNG'));
    });
    await line(6, 2, async () => {
      await point(by('下载', editor));
      await point(menu('下载 PSD'));
      await exports.waitFor();
      note('export', await exports.innerText());
      const ref = exports.getByRole('checkbox', { name: '添加原图对照' });
      if ((await ref.count()) && (await ref.isChecked()))
        await point(exports.locator('label').filter({ hasText: '添加原图对照' }));
      await shot('07b');
    });
    await line(7, 1, async () => {
      await download('proof.psd', by('导出 PSD', exports));
      await shot('08a');
    });
    await line(7, 2, async () => {
      await point(by('另存为新稿', editor));
      await editor.waitFor({ state: 'hidden' });
      await wait(500);
      await shot('08b');
      const outputDoc = await p.evaluate(
        async () =>
          (await import('/src/state/store.ts')).useCanvasStore.getState().nodes.at(-1)?.data.posterDoc,
      );
      const layers = outputDoc.layers.map((l) => [l.id, l.text || l.locked || false]);
      note('layers', layers);
      assert.equal(layers[2][0], 'speaker');
      assert.equal(layers[2][1], true);
      assert.equal(layers[3][1], hero);
      const after = await state();
      assert.equal(after.nodes.length, 2);
      note('saved', after);
    });
    if (!check) {
      await rec.finish();
      // Keep subtitles off the current controls.
      const vtt = output + '.zh-CN.vtt';
      let cue = 0;
      const captions = (await readFile(vtt, 'utf8')).replace(/^.*-->.*$/gm, (line) => {
        const i = cue++;
        const y = i >= 12 ? 18 : i === 4 || i === 5 ? 73 : 77;
        return line + ' line:' + y + '% position:50% size:96%';
      });
      assert.equal(cue, talk.length * 2);
      await writeFile(vtt, captions);
      const file = output + '.json';
      const chapters = JSON.parse(await readFile(file));
      for (const chapter of chapters.slice(1)) chapter.seconds = Number((chapter.seconds + 0.11).toFixed(2));
      await writeFile(file, JSON.stringify(chapters, null, 2) + '\n');
    }
  } finally {
    rec.close();
  }
});
