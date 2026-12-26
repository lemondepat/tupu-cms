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
const scratch = resolve('.local/frames-handoff');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'coffee-handoff';
const width = 1536,
  height = 864;
const source = 'lesson02-video.mp4';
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
  const files = {
    '/api/files/630-ab.mp4': await readFile('public/learn/media/' + source),
  };
  const [clip] = Object.keys(files);
  const dataNodes = [make('cup', 'video', '晨光咖啡', 0, 0, clip)];
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '晨光咖啡 · 镜头衔接',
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
    const src = node('cup');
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
    assert.deepEqual([uploads[0].w, uploads[0].h], [1280, 720]);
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
  ['从成片找下一镜', '要续拍晨光咖啡，先选成片。', '在视频上方，点提取帧。这里用本机画布演示。'],
  [
    '自动关键帧没有结果',
    '先试自动关键帧。它会找画面变化明显的位置。',
    '这次慢慢推进，没有找到明显变化。可以自己挑。',
  ],
  ['手动停在杯口', '切回手动截帧，播放一小段。', '暂停在两秒半。想要中间的画面，可以直接截取。'],
  ['为下一镜提取尾帧', '这次要接着拍，所以选尾帧。', '图片格式保留 PNG。点提取到画布。'],
  [
    '找到独立图片',
    '看源视频右边，新图片的名字里带着取帧时间。',
    '两者没有连线。点图片上方的下载，留一份原图。',
  ],
  ['从图片接出视频', '从这张图右边点加号，选择视频。', '点全局视图。新连线从尾帧图片出发。'],
  [
    '让蒸汽延续',
    '确认输入框上方有尾帧缩略图，再写下一镜的动作。',
    '先让镜头停稳，只保留蒸汽。下一镜尚未生成。',
  ],
];
await run(async ({ p, src, by, node, files, state, note }) => {
  const rec = await narrator({ page: p, talk, dir, output, posterAt: (chs) => chs[2].seconds + 3, check });
  const { point, wait, line } = rec;
  const panel = p.getByRole('dialog', { name: '提取帧' });
  const option = (s) => panel.getByText(s, { exact: true });
  const preview = panel.locator('video');
  const shot = async (label) => {
    await wait(240);
    if (check) await p.screenshot({ path: dir + label + '.png', scale: 'css' });
  };
  async function select(n) {
    const rect = await n.boundingBox();
    await p.mouse.move(rect.x + 18, rect.y + 16, { steps: check ? 1 : 16 });
    await wait(210);
    await p.mouse.click(rect.x + 18, rect.y + 16);
    await wait(340);
  }
  await rec.start({
    labelStyle: `
 #lesson-info{font-size:17px;top:8px;white-space:pre;border-radius:10px}
 #lesson-info::before{content:'普通画布  /  本机演练      ';color:#f7cb76;font-size:14px}
 #lesson-info:empty::after{content:'01   从成片找下一镜'}
 .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar{visibility:hidden!important}
 .video-frame-panel{transform:scale(1.14)}
 .canvas-toast{top:auto!important;bottom:92px!important}
 `,
  });
  try {
    await line(0, 1, async () => {
      await select(src);
      await point(by('提取帧'), false);
      await shot('01a');
    });
    await line(0, 2, async () => {
      await point(by('提取帧'));
      await preview.waitFor();
      await shot('01b');
    });
    await line(1, 1, async () => {
      await point(option('自动关键帧'));
      await wait(980);
      await point(by('提取到画布'));
      await panel.getByText(/未检测到明显的画面变化/).waitFor();
      await shot('02a');
    });
    await line(1, 2, async () => {
      await point(option('手动截帧'), false);
      await shot('02b');
    });
    await line(2, 1, async () => {
      await point(option('手动截帧'));
      await preview.waitFor();
      await p.waitForFunction(() => document.querySelector('.video-frame-preview')?.readyState >= 2);
      await wait(330);
      const rect = await preview.boundingBox();
      await p.mouse.move(rect.x + 25, rect.y + rect.height - 36, { steps: 10 });
      await preview.evaluate(async (v) => {
        v.muted = true;
        await v.play();
      });
      await p.waitForFunction(() => document.querySelector('.video-frame-preview')?.currentTime >= 2.475);
      await preview.evaluate(async (v) => {
        v.pause();
        if (v.currentTime !== 2.5)
          await new Promise((r) => {
            v.onseeked = r;
            v.currentTime = 2.5;
          });
      });
      await shot('03a');
    });
    await line(2, 2, async () => {
      await point(by('截取当前帧到画布'), false);
      note('manual', await preview.evaluate((v) => [v.duration, v.currentTime]));
      await shot('03b');
    });
    await line(3, 1, async () => {
      await point(option('尾帧'));
      await point(option('PNG'), false);
      await shot('04a');
    });
    await line(3, 2, async () => {
      await wait(900);
      await point(by('提取到画布'));
      await panel.waitFor({ state: 'hidden' });
      await shot('04b');
    });
    const after = await state();
    note('extracted', after);
    assert.equal(after.nodes.length, 2);
    assert.equal(after.edges.length, 0);
    const still = after.nodes[1];
    assert.match(still.name, /尾帧 5.041s/);
    const image = node(still.id);
    await line(4, 1, async () => {
      await point(image, false);
      await select(image);
      await shot('05a');
    });
    await line(4, 2, async () => {
      const [saved] = await Promise.all([p.waitForEvent('download'), point(by('下载'))]);
      const bytes = await readFile(await saved.path());
      assert.deepEqual(bytes, files[still.src]);
      note('download', [saved.suggestedFilename(), bytes.length]);
      await saved.saveAs(dir + 'cup-last.png');
      await shot('05b');
    });
    await line(5, 1, async () => {
      await image.hover();
      const plus = image.locator('.node-add-wrap.right .react-flow__handle');
      await point(plus, false);
      await plus.click({ force: true });
      const menu = p.locator('.node-add-pick-item').filter({ hasText: '视频' }).first();
      await menu.waitFor();
      await shot('06a');
      await wait(920);
      await point(menu);
      await wait(460);
    });
    await line(5, 2, async () => {
      await point(by(/全局视图/));
      await wait(630);
      await shot('06b');
    });
    const end = await state();
    note('linked', end);
    assert.deepEqual(end.edges, [[still.id, end.nodes[2].id]]);
    const video = node(end.nodes[2].id);
    const box = p.locator('.node-prompt-box');
    const prompt = box.locator('textarea.prompt-box-input');
    await line(6, 1, async () => {
      await select(video);
      await point(box.locator('.input-chip').first(), false);
      await shot('07a');
      await point(prompt);
    });
    await line(6, 2, async () => {
      const copy = '接住近景，镜头停稳，保持杯柄朝右，蒸汽轻轻升起。';
      for (const ch of copy) {
        await p.keyboard.insertText(ch);
        await wait(83);
      }
      assert.equal(await prompt.inputValue(), copy);
      assert.equal(await box.locator('.input-chip').count(), 1);
      await p.mouse.move(833, 638, { steps: 15 });
      await shot('07b');
    });
    if (!check) {
      await rec.finish();
      // Leave the controls visible. Place the last chapter's captions above the composer.
      const vtt = output + '.zh-CN.vtt';
      let cue = 0;
      const captions = (await readFile(vtt, 'utf8')).replace(/^.*-->.*$/gm, (line) => {
        const i = cue++;
        const y = i >= 12 ? 16 : i === 4 || i === 5 ? 71 : i === 11 ? 14 : 76;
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
