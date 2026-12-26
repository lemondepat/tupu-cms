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
const scratch = resolve('.local/citrus-type');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'citrus-type';
const width = 1536,
  height = 864;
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
  const initial = '/learn/media/lesson02-style-v1.jpg';
  files[asAsset(initial)] = await readFile('public' + initial);
  const dataNodes = [make('draft', 'image', '晨光柑橘 · 原片', 0, 0, asAsset(initial))];
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '文字排版 · 晨光柑橘',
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
    assert.deepEqual(
      uploads.map((u) => [u.w, u.h, u.type]),
      [
        [1280, 960, 'png'],
        [1280, 960, 'png'],
      ],
    );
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
    '从一张照片开始',
    '在普通画布，双击这张还没排过字的原片，打开的是节点历史。',
    '先退出。单击照片，在上方点图片编辑。排版就在里面。',
  ],
  [
    '单独放一层标题',
    '香水瓶在中间，标题准备放左边。点文字，再点右边的标题。',
    '输入晨光，换一行写柑橘。按退出键，结束文字输入。',
  ],
  [
    '先把字看清',
    '白字落在浅底上，几乎看不清。点上方的颜色圆点，换成深棕色。',
    '确认整层选中，在字号框填九十六。两行字会一起变小。',
  ],
  [
    '把标题移到瓶子左边',
    '打开间距。把行距收紧到一，字距放到五十。两行靠近一点，左右稍稍松开。',
    '把字拖到左边的空白处。再点更多，往下找位置与尺寸，微调两条坐标。',
  ],
  [
    '把英文和容量分开排',
    '再点文字，用副标题加英文。改成棕色，缩小字号，拉开字距，放到中文上方。',
    '用正文另起一层，写五十毫升和香水类型。把它放到左下角，沿用英文的左边线。',
  ],
  [
    '保留原片和第一稿',
    '左侧有三层文字。检查瓶盖是否完整，容量和单位是否清楚。',
    '点保存为新稿。左边还是原片，右边多了一张编辑稿。',
  ],
  [
    '在同一稿上改标题',
    '这次双击编辑稿，直接进入图片编辑。再双击主标题，把柑橘调到第一行。',
    '点保存修改。两版标题现在都在这张编辑稿里。',
  ],
  [
    '找回第一版',
    '鼠标移到编辑稿上，点右上角的两张。这里看的是这个节点的历史。',
    '点左下角第一张。现在只是预览，画布上还保留着第二版。',
  ],
  [
    '确认文字还可以改',
    '认准晨光在第一行，点设为主图。回到画布，双击刚切回来的编辑稿。',
    '再双击标题。能选中文字，另外两层也还在。以后改字就从这份稿子继续。',
  ],
];
const settings = [
  ['标题', '晨光\n柑橘', 96, '#34291F', 50, 102, 185],
  ['副标题', 'CITRUS DAWN', 23, '#75532F', 130, 105, 130],
  ['正文', '50ml EDP', 27, '#34291F', 90, 105, 795],
];
const [heading, subheading, volume] = settings;
const original = heading[1],
  revision = '柑橘\n晨光';
const style = `
 #lesson-info{font-size:17px;top:6px;white-space:pre;padding:6px 16px;border-radius:10px}
 #lesson-info::before{content:'普通画布   /   本机演练      ';color:#f7cb76;font-size:15px}
 #lesson-info:empty::after{content:'01   从一张照片开始'}
 .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar{visibility:hidden!important}
 #type-note{position:fixed;pointer-events:none;z-index:2147483638;display:grid;gap:6px;
    box-sizing:border-box;width:205px;padding:14px 16px;border-radius:14px;border:1px solid #ffffff27;
    background:#18191cef;color:#fff;white-space:pre;font:550 19px/1.5 'PingFang SC',sans-serif;
    font-variant-numeric:tabular-nums;left:78px;top:430px;box-shadow:0 6px 14px #16151928}
 #type-note[hidden]{display:none}
 #type-note:before{content:attr(data-title);font-size:14px;line-height:1.5;font-weight:600;color:#ffd98d}
 #type-note[data-view="gallery"]{left:auto;right:45px;top:300px;width:238px}
 #type-note[data-view="canvas"]{left:auto;right:158px;top:365px;width:238px}
`;

await run(async ({ p, node, src, by, state, files, note }) => {
  const film = await narrator({ page: p, talk, dir, output, posterAt: (ch) => ch[5].seconds + 2, check });
  const { line, point, wait } = film;
  const editor = p.getByRole('dialog', { name: '图片编辑', exact: true });
  const board = editor.locator('canvas.upper-canvas');
  const press = (key) => p.keyboard.press(key);
  const btn = (key) => by(key, editor);
  const number = (key) => editor.getByRole('spinbutton', { name: key, exact: true });
  const color = editor.locator('button[title="文字颜色"]');
  const hexfield = p.getByLabel('色值', { exact: true });
  const spacing = editor.locator('button[title^="行距"]');
  const more = btn('更多');
  const source = src.locator('.image-frame img').first();
  const gallery = p.locator('.hgal-count');
  const shot = async (label) => {
    if (check) {
      await wait(350);
      await p.screenshot({ path: dir + 'shot-' + label + '.png', scale: 'css' });
    }
  };
  const cue = (view = '', title = '', body = '') =>
    p.evaluate(
      ([view, title, body]) => {
        let tag = document.getElementById('type-note');
        if (!tag) {
          tag = document.createElement('div');
          tag.id = 'type-note';
          document.body.appendChild(tag);
        }
        tag.hidden = !view;
        tag.dataset.view = view;
        tag.dataset.title = title;
        tag.textContent = body;
      },
      [view, title, body],
    );
  const coords = async (x, y, steps = 14) => {
    const a = await board.boundingBox();
    const X = a.x + (x * a.width) / 1280,
      Y = a.y + (y * a.height) / 960;
    await p.mouse.move(X, Y, { steps: check ? 2 : steps });
    return [X, Y];
  };
  const double = async (target) => {
    await point(target, false);
    await target.dblclick();
    await wait(420);
  };
  const focusTitle = async () => {
    const [x, y] = await coords(148, 226);
    await wait(290);
    await p.mouse.dblclick(x, y);
    await p.waitForFunction(() => document.activeElement?.name === 'fabricTextarea');
    return p.evaluate(() => document.activeElement?.value);
  };
  const write = async (text, slow = false) => {
    await p.waitForFunction(() => document.activeElement?.name === 'fabricTextarea');
    await press('ControlOrMeta+a');
    if (slow) {
      for (const c of text) {
        await wait(210);
        if (c === '\n') await press('Enter');
        else await p.keyboard.insertText(c);
      }
    } else await p.keyboard.insertText(text);
    await wait(400);
    assert.equal(await p.evaluate(() => document.activeElement?.value), text);
    await press('Escape');
    await wait(300);
  };
  const fill = async (input, value, slow) => {
    if (slow) await point(input, false);
    await input.fill(String(value));
    await input.press('Enter');
    await wait(170);
  };
  const setColor = async (hex, slow = false) => {
    await point(color);
    if (slow) {
      await wait(450);
      await shot('color');
    }
    await fill(hexfield, hex, slow);
    if (await hexfield.isVisible()) await point(color);
    await wait(180);
  };
  const setSpacing = async (spread, leading = false) => {
    await point(spacing);
    if (leading) await fill(number('行距数值'), '1.00', true);
    await fill(number('字距数值'), spread, leading);
    await wait(420);
    if (leading) await shot('letter-space');
    await point(spacing);
  };
  const place = async (x, y, slow = false) => {
    await point(more);
    await wait(280);
    // Scroll the inspector before filling values, so both coordinates can be seen.
    await number('X').scrollIntoViewIfNeeded();
    await wait(360);
    await fill(number('X'), x, slow);
    await fill(number('Y'), y, slow);
    await wait(480);
    if (slow) await shot('coords');
    await point(more);
    await wait(290);
  };
  const small = async ([kind, text, px, hex, spread, x, y], n) => {
    await cue('writing', '文字   /   ' + kind, text + '\n字号  ' + px + '     字距  ' + spread + '\n' + hex);
    await point(btn('文字'));
    await point(btn(kind));
    await write(text);
    await setColor(hex);
    await fill(number('字号'), px, false);
    await setSpacing(spread);
    await cue('writing', '位置与尺寸', text + '\nX  ' + x + '     Y  ' + y);
    await place(x, y);
    await shot(n);
  };
  const save = async (name) => {
    await point(btn(name));
    await editor.waitFor({ state: 'hidden' });
    await p.waitForTimeout(620);
  };
  // Inspect only the local documents after clicking through the actual interface.
  const readDoc = async (key) =>
    p.evaluate(async (id) => {
      const store = (await import('/src/state/store.ts')).useCanvasStore.getState();
      return store.nodes.find((n) => n.id === id).data;
    }, key);
  const verify = async (key, n, title) => {
    const doc = await readDoc(key);
    assert.equal(doc.posterDoc.base.src, '/api/files/lesson02-style-v1.jpg');
    const layers = doc.posterDoc.layers;
    assert.equal(layers.length, 3);
    for (const [i, [, text, size, fill, letterSpacing, x, y]] of settings.entries()) {
      const l = layers[i];
      assert.equal(l.kind, 'text');
      assert.equal(l.text, i === 0 ? title : text);
      assert.equal(l.fill.toLowerCase(), fill.toLowerCase());
      assert.deepEqual([l.size, l.letterSpacing], [size, letterSpacing]);
      // Reopening the Fabric editor can change the last fractional bit of a coordinate.
      assert.ok(Math.abs(l.x - x) < 0.01 && Math.abs(l.y - y) < 0.01);
    }
    assert.equal(layers[0].lineHeight, 1);
    assert.equal(doc.history.length, n);
    assert.equal(doc.history[0].posterDoc.layers[0].text, original);
    if (n === 2) assert.equal(doc.history[1].posterDoc.layers[0].text, revision);
    assert.equal((await readDoc('draft')).content, doc.posterDoc.base.src);
    note('document', [doc.content, doc.history.length, layers.map((l) => l.text)]);
    await writeFile(dir + 'edition-' + n + '.json', JSON.stringify(doc, null, 2));
    await writeFile(dir + 'edition-' + n + '.png', files[doc.content]);
    return doc;
  };
  let item, first, second, picture, nodeId;
  await film.start({ labelStyle: style });
  try {
    await line(0, 1, async () => {
      await wait(500);
      await point(source, false);
      await wait(630);
      await double(source);
      await gallery.waitFor();
      assert.equal((await gallery.innerText()).trim(), '1');
      await cue('gallery', '未排字的照片', '双击打开节点历史');
      await shot('01a');
    });
    await line(0, 2, async () => {
      await cue();
      await press('Escape');
      await gallery.waitFor({ state: 'hidden' });
      await wait(380);
      await point(source);
      await cue('canvas', '照片上的文字排版', '单击原片\n选择「图片编辑」');
      await point(by('图片编辑'), false);
      await wait(730);
      await shot('01b');
      await cue();
      await by('图片编辑').click();
      await editor.waitFor();
      await wait(800);
      await point(btn('排版'), false);
    });
    await line(1, 1, async () => {
      await coords(160, 210);
      await wait(920);
      await point(btn('文字'));
      await wait(500);
      await point(btn('标题'));
      await wait(510);
      await shot('02a');
    });
    await line(1, 2, async () => {
      await cue('writing', '标题   /   两行', '晨光  ↵\n柑橘\nEsc  结束输入');
      await write(original, true);
      await shot('02b');
    });
    await line(2, 1, async () => {
      await coords(510, 450);
      await wait(540);
      await cue('writing', '文字颜色   /   深棕', '#34291F');
      await setColor(heading[3], true);
      await shot('03a');
    });
    await line(2, 2, async () => {
      await cue('writing', '整层改字号', '102  →  96');
      await wait(380);
      await fill(number('字号'), heading[2], true);
      await wait(500);
      await coords(505, 560);
      await shot('03b');
    });
    await line(3, 1, async () => {
      await cue('writing', '间距', '行距  1.00\n字距  50');
      await setSpacing(heading[4], true);
      await coords(490, 465);
      await wait(410);
      await shot('04a');
    });
    await line(3, 2, async () => {
      await coords(490, 465);
      await cue('writing', '更多   /   位置与尺寸', 'X  102     Y  185');
      await p.mouse.down();
      await wait(90);
      await coords(150, 235, 40);
      await wait(190);
      await p.mouse.up();
      await wait(560);
      await shot('04b');
      await place(heading[5], heading[6], true);
    });
    await line(4, 1, () => small(subheading, '05a'));
    await line(4, 2, () => small(volume, '05b'));
    await line(5, 1, async () => {
      await cue();
      await board.click({ position: { x: 400, y: 250 } });
      await wait(370);
      await coords(658, 114);
      await wait(1600);
      await coords(281, 813, 25);
      await wait(630);
      await shot('06a');
    });
    await line(5, 2, async () => {
      await save('保存为新稿');
      const canvas = await state();
      assert.equal(canvas.nodes.length, 2);
      nodeId = canvas.nodes.find((n) => n.id !== 'draft').id;
      first = await verify(nodeId, 1, original);
      item = node(nodeId);
      picture = item.locator('.image-frame img').first();
      await cue('canvas', '保存为新稿', '左边是原片\n右边是编辑稿');
      await point(source, false);
      await wait(640);
      await point(picture, false);
      await shot('06b');
    });
    await line(6, 1, async () => {
      await cue();
      await double(picture);
      await editor.waitFor();
      await wait(600);
      assert.equal(await focusTitle(), original);
      await cue('writing', '双击标题改字', '柑橘  ↵\n晨光');
      await write(revision, true);
      await wait(420);
      await shot('07a');
    });
    await line(6, 2, async () => {
      await cue();
      await save('保存修改');
      second = await verify(nodeId, 2, revision);
      assert.notEqual(first.content, second.content);
      assert.equal((await state()).nodes.length, 2);
      await cue('canvas', '保存修改', '同一个编辑稿\n两版标题');
      await shot('07b');
    });
    await line(7, 1, async () => {
      await cue();
      await point(picture, false);
      await wait(400);
      const badge = by('全屏查看，历史 2 张', item);
      await point(badge, false);
      await wait(880);
      await shot('badge');
      await badge.click();
      await gallery.waitFor();
      await wait(680);
      assert.equal((await gallery.innerText()).trim(), '2');
      await cue('gallery', '第二版   /   当前主图', '柑橘  ↵\n晨光');
      await shot('08a');
    });
    await line(7, 2, async () => {
      const thumb = p.locator('.hgal-thumb').first();
      await point(thumb);
      await wait(430);
      assert.equal(
        await thumb.evaluate((el) => el.classList.contains('is-active') && !el.classList.contains('is-main')),
        true,
      );
      assert.equal((await readDoc(nodeId)).content, second.content);
      await cue('gallery', '第一版   /   预览', '晨光  ↵\n柑橘');
      await shot('08b');
    });
    await line(8, 1, async () => {
      await wait(390);
      await point(by('设为主图'));
      await cue();
      await gallery.waitFor({ state: 'hidden' });
      await wait(670);
      const restored = await readDoc(nodeId);
      assert.equal(restored.content, first.content);
      assert.deepEqual(restored.posterDoc, first.posterDoc);
      assert.equal(restored.history.length, 2);
      note('restored', [restored.content, restored.posterDoc.layers.map((l) => l.text)]);
      await double(picture);
      await editor.waitFor();
      await wait(670);
      await shot('09a');
    });
    await line(8, 2, async () => {
      assert.equal(await focusTitle(), original);
      await press('ControlOrMeta+a');
      await cue('writing', '取回首稿', '三个文字图层\n标题仍能编辑');
      await wait(1300);
      await shot('09b');
      await press('Escape');
      await wait(410);
      await board.click({ position: { x: 400, y: 250 } });
      await wait(350);
      await coords(1045, 680);
      await shot('out');
    });
    if (!check) {
      await film.finish();
      const file = output + '.json';
      const chapters = JSON.parse(await readFile(file));
      for (const ch of chapters.slice(1)) ch.seconds = Number((ch.seconds + 0.11).toFixed(2));
      await writeFile(file, JSON.stringify(chapters, null, 2) + '\n');
      const vtt = output + '.zh-CN.vtt';
      await writeFile(vtt, captionLayout(await readFile(vtt, 'utf8')));
    }
  } finally {
    film.close();
  }
});

// Keep two-line cues clear of editable copy and the inspector. Long sentences
// would otherwise clip the last word on compact native players.
function captionLayout(source) {
  const blocks = source.trim().split('\n\n');
  const header = blocks.shift();
  assert.equal(header, 'WEBVTT');
  assert.equal(blocks.length, talk.length * 2);
  return (
    [
      header,
      ...blocks.map((block, i) => {
        const [time, ...words] = block.split('\n');
        const body = words.join('');
        let formatted = body;
        if (body.length >= 28) {
          const breaks = [...body.matchAll(/[。，？]/g)].map((m) => m.index + 1);
          const best = breaks.sort(
            (a, b) => Math.abs(body.length - 2 * a) - Math.abs(body.length - 2 * b),
          )[0];
          if (best > 0 && best < body.length) formatted = body.slice(0, best) + '\n' + body.slice(best);
        }
        const row = [0, 1, 11, 13].includes(i)
          ? 16
          : [9, 10, 17].includes(i)
            ? 78
            : [14, 16].includes(i)
              ? 62
              : 72;
        return time.split(' line:')[0] + ' line:' + row + '% position:50% size:96%\n' + formatted;
      }),
    ].join('\n\n') + '\n'
  );
}
