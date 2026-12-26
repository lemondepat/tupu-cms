// Record the desktop editor from the trusted adjacent checkout using Chrome.
// Static files come from an isolated local Vite server. All APIs, uploads and
// project sockets remain in memory. Only point at HD, never start a task.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { findModel } from '../../tupu/server/ai/models.mjs';
import { narrator } from './record-lesson-narration.mjs';
const scratch = resolve('.local/facade-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'facade-studio';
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
  const initial = '/learn/media/lesson09-raw.jpg';
  files[asAsset(initial)] = await readFile('public' + initial);
  const dataNodes = [make('draft', 'image', '清水混凝土展馆 · 原片', 0, 0, asAsset(initial))];
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '后期调色 · 清水混凝土展馆',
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
        '-facade' +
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
      [[1280, 960, 'png']],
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
    '在原片上找调色',
    '给展馆做一张宽一千二百八十像素的网页图。单击原片，点上方的调色。',
    '这里打开了图片编辑。选全部调色，今天要减轻墙面的蓝调，保留阴天的层次。',
  ],
  [
    '试试暖阳，再撤销',
    '先点预设里的暖阳。注意右边的墙，颜色暖了，地面却有些发黄。',
    '点右上角的撤销。看右边的数值，亮度和色温都回到了零。',
  ],
  [
    '把墙面调回暖灰',
    '在基础里找到色温。这里填十六，按回车，看一眼两棵树背后的墙。',
    '对比度试试十二。窗框轮廓清楚了，门洞变暗，头顶的云也快白成一片。',
  ],
  [
    '给明暗两端留余地',
    '切到进阶，往下找到曲线。在斜线中间点一下，先固定中间调。',
    '把右上角的端点稍微往下拖，收住亮部。再把左下角的端点往上提，保留暗部。',
  ],
  [
    '按住对比看原图',
    '点右上角的按住对比，先别松手。现在看到的是原片，留意墙面和云层。',
    '松开就是调色稿。再看入口，门洞里还有层次，混凝土上的小孔也看得见。',
  ],
  [
    '下载整张图片',
    '看左下角的尺寸，一千二百八十乘九百六十，调色没有放大原图。',
    '这张图没有叠加图层。点击下载，就能拿到整张的 PNG，编辑稿还要另外保存。',
  ],
  [
    '给自己留可编辑稿',
    '点保存为新稿。回到画布，原片还在左边，右边多了一张编辑稿。',
    '两边的树和窗框都在原位。只是改了颜色和明暗，玻璃上没有新增落日的倒影。',
  ],
  [
    '检查新稿里的参数',
    '双击右边的编辑稿，回到图片编辑，再点调色。',
    '色温十六，对比度十二。再看进阶，刚才留在曲线中间的点也还在。',
  ],
  [
    '先核对尺寸，再决定高清',
    '点取消回到画布。选中编辑稿，找到上方的一键高清，先别点。',
    '它会直接发起模型任务，可能产生费用。这次网页尺寸已经够用，交刚下载的图就好。',
  ],
];
const style = `
 #lesson-info{font-size:17px;top:7px;white-space:pre;padding:6px 16px;border-radius:10px}
 #lesson-info::before{content:'普通画布   /   本机演练      ';color:#ffcf85;font-size:15px}
 #lesson-info:empty::after{content:'01   在原片上找调色'}
 .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar{visibility:hidden!important}
 #grade-note,#grade-ring{position:fixed;pointer-events:none;z-index:2147483638;box-sizing:border-box}
 #grade-note{width:136px;left:74px;top:367px;padding:12px;border-radius:13px;border:1px solid #ffffff24;
    background:#23242aeb;color:#fbfbfb;white-space:pre;font:550 17px/1.7 'PingFang SC',sans-serif;
    font-variant-numeric:tabular-nums;box-shadow:0 5px 12px #080a0f1f}
 #grade-note:before{content:attr(data-title);font-size:14px;line-height:1.5;font-weight:600;color:#ffcf85;display:block;margin-bottom:8px}
 #grade-note[data-view="canvas"]{left:1064px;top:428px;width:257px;padding:18px 22px;font-size:19px}
 #grade-ring{border:2px solid #ffe194;box-shadow:0 0 0 3px #fbba3626;border-radius:10px}
`;
await run(async ({ p, node, src, by, state, files, note }) => {
  const film = await narrator({ page: p, talk, dir, output, posterAt: (ch) => ch[5].seconds - 1.4, check });
  const { wait, line, point } = film;
  const edit = p.getByRole('dialog', { name: '图片编辑' }),
    btn = (name) => by(name, edit),
    tab = (name) => edit.getByRole('tab', { name, exact: true });
  const number = (name) => edit.getByRole('spinbutton', { name: name + '数值', exact: true });
  const shot = async (n) => {
    if (!check) return;
    await wait(180);
    await p.screenshot({ path: dir + 'shot-' + n + '.png', scale: 'css' });
  };
  const cue = (title = '', body = '', view = 'editor') =>
    p.evaluate(
      ([title, body, view]) => {
        let tag = document.getElementById('grade-note');
        if (!tag) {
          tag = document.createElement('div');
          tag.id = 'grade-note';
          document.body.appendChild(tag);
        }
        tag.hidden = !title;
        tag.dataset.view = view;
        tag.dataset.title = title;
        tag.textContent = body;
      },
      [title, body, view],
    );
  const focus = async (el) =>
    p.evaluate(
      (b) => {
        let tag = document.getElementById('grade-ring');
        if (!tag) {
          tag = document.createElement('div');
          tag.id = 'grade-ring';
          document.body.appendChild(tag);
        }
        tag.hidden = !b;
        if (b)
          Object.assign(tag.style, {
            left: b.x - 4 + 'px',
            top: b.y - 4 + 'px',
            width: b.width + 8 + 'px',
            height: b.height + 8 + 'px',
          });
      },
      el ? await el.boundingBox() : null,
    );
  const act = async (el) => {
    await focus(el);
    await wait(360);
    await point(el);
    await wait(240);
    await focus();
  };
  const set = async (name, n) => {
    const input = number(name);
    await focus(input);
    await point(input);
    await wait(270);
    await input.fill(String(n));
    await wait(420);
    await input.press('Enter');
    await wait(280);
    assert.equal(Number(await input.inputValue()), n);
    await focus();
  };
  const curve = edit.locator('.grade-curve-svg');
  const move = async (x, y, n = 15) => {
    const b = await curve.boundingBox();
    await p.mouse.move(b.x + (b.width * x) / 255, b.y + (b.height * (255 - y)) / 255, {
      steps: check ? 2 : n,
    });
  };
  const nodes = () =>
    curve
      .locator('circle')
      .evaluateAll((els) => els.map((el) => [+el.getAttribute('cx'), 255 - Number(el.getAttribute('cy'))]));
  const edge = async (start, y) => {
    await move(start ? 250 : 5, start ? 250 : 5);
    await wait(180);
    await p.mouse.down();
    await wait(155);
    await move(start ? 253 : 2, y, 28);
    await wait(110);
    await p.mouse.up();
    await wait(370);
  };
  const advanced = async () => {
    await act(tab('进阶'));
    await wait(540);
    await curve.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    await p.waitForTimeout(710);
    await shot('advanced');
  };
  const hover = async (x, y, n = 22) => p.mouse.move(x, y, { steps: check ? 2 : n });
  let grade, picture, personal, reference;
  try {
    await film.start({ labelStyle: style });
    await line(0, 1, async () => {
      await wait(2460);
      await point(src);
      await wait(1250);
      await shot('select');
      await act(by('调色'));
      await btn('全部调色').waitFor();
      await p.waitForTimeout(540);
      await shot('opening');
    });
    await line(0, 2, async () => {
      await cue('展馆配图', '墙面去蓝\n保留云层');
      await act(btn('全部调色'));
      await hover(984, 331);
      await wait(550);
      await hover(604, 256);
      await shot('brief');
    });
    await line(1, 1, async () => {
      await cue('试一次预设', '对照右墙\n再看地面');
      await act(btn('暖阳'));
      await wait(560);
      assert.equal(Number(await number('色温').inputValue()), 34);
      await hover(960, 382);
      await wait(490);
      await hover(790, 630);
      await shot('warm');
    });
    await line(1, 2, async () => {
      await cue('撤销预设', '亮度    0\n色温    0');
      await act(btn('撤销'));
      await wait(390);
      for (const key of ['亮度', '色温']) {
        assert.equal(Number(await number(key).inputValue()), 0);
        await focus(number(key));
        await point(number(key), false);
        await wait(760);
      }
      await focus();
      await shot('undo');
    });
    await line(2, 1, async () => {
      await cue('整张图片', '色温  +16');
      await wait(550);
      await set('色温', 16);
      await hover(991, 359);
      await shot('temp');
    });
    await line(2, 2, async () => {
      await cue('整张图片', '色温  +16\n对比  +12');
      await wait(500);
      await set('对比度', 12);
      await hover(531, 532);
      await wait(600);
      await hover(593, 278);
      await shot('contrast');
    });
    await line(3, 1, async () => {
      await cue('进阶  /  曲线', '固定中间调\n128 → 128');
      await advanced();
      await focus(curve);
      await wait(580);
      await move(128, 128);
      await wait(460);
      await p.mouse.down();
      await wait(140);
      await p.mouse.up();
      await wait(430);
      await focus();
      await shot('mid');
      note('mid', await nodes());
      assert.equal((await nodes()).length, 3);
    });
    await line(3, 2, async () => {
      await cue('两端微调', '255 → 236\n    0 → 16');
      await wait(320);
      await edge(255, 236);
      await shot('high');
      await wait(1200);
      await edge(0, 16);
      await hover(1180, 722);
      await shot('low');
      reference = await nodes();
      note('curve', reference);
      assert.equal(reference.length, 3);
      assert.deepEqual(reference, [
        [0, 16],
        [128, 128],
        [255, 236],
      ]);
    });
    await line(4, 1, async () => {
      await cue('按住对比', '按住看原图\n松开看新稿');
      await focus(btn('按住对比'));
      await point(btn('按住对比'), false);
      await wait(980);
      await p.mouse.down();
      await edit.locator('img.editor-original').waitFor();
      await shot('before');
    });
    await line(4, 2, async () => {
      await p.mouse.up();
      await edit.locator('img.editor-original').waitFor({ state: 'hidden' });
      await focus();
      await cue('新稿  /  检查', '入口的暗部\n墙上的小孔');
      await hover(550, 513);
      await wait(1240);
      await hover(866, 306);
      await wait(810);
      await hover(1102, 560);
      await shot('after');
    });
    await line(5, 1, async () => {
      await cue('交付尺寸', '1280 × 960\n尺寸不变');
      const size = edit.getByText('1280 × 960', { exact: true }).first();
      await focus(size);
      await point(size, false);
      await shot('size');
    });
    await line(5, 2, async () => {
      const menu = btn('下载');
      assert.equal(await menu.getAttribute('title'), '把当前画面存成 PNG');
      await wait(950);
      await focus(menu);
      await wait(620);
      await shot('download');
      const [download] = await Promise.all([p.waitForEvent('download'), point(menu)]);
      await focus();
      await download.saveAs(dir + 'grade.png');
      personal = await readFile(dir + 'grade.png');
      const meta = await sharp(personal).metadata();
      assert.deepEqual([meta.width, meta.height, meta.format], [1280, 960, 'png']);
      note('download', [meta.width, meta.height, meta.format, personal.length]);
      assert.equal((await state()).nodes.length, 1);
      await cue('已下载 PNG', '只带画面\n不带参数');
      await wait(340);
      await shot('downloaded');
    });
    await line(6, 1, async () => {
      await cue();
      await wait(390);
      await act(btn('保存为新稿'));
      await edit.waitFor({ state: 'hidden' });
      await p.waitForTimeout(790);
      const doc = await state();
      note('canvas', doc);
      assert.equal(doc.nodes.length, 2);
      const saved = doc.nodes.find((n) => n.id !== 'draft');
      assert.equal(doc.nodes.find((n) => n.id === 'draft').src, '/api/files/lesson09-raw.jpg');
      assert.deepEqual(doc.edges, [['draft', saved.id]]);
      assert.equal(saved.history, 1);
      assert.equal(saved.layerCount, 0);
      assert.ok(
        (await sharp(files[saved.src]).removeAlpha().raw().toBuffer()).equals(
          await sharp(personal).removeAlpha().raw().toBuffer(),
        ),
      );
      grade = await p.evaluate(
        async (id) =>
          (await import('/src/state/store.ts')).useCanvasStore.getState().nodes.find((n) => n.id === id).data
            .posterDoc.grade,
        saved.id,
      );
      note('grade', grade);
      assert.equal(grade.temperature, 16);
      assert.equal(grade.contrast, 12);
      assert.deepEqual(
        grade.curves.rgb.map((v) => [v.x, v.y]),
        reference,
      );
      picture = node(saved.id).locator('.image-frame img').first();
      await cue('保存为新稿', '左边    原片\n右边    可编辑稿', 'canvas');
      await shot('saved');
    });
    await line(6, 2, async () => {
      await cue('按原构图交付', '保留阴天\n没有新增光影', 'canvas');
      await point(src, false);
      await wait(1140);
      await point(picture, false);
      await wait(1270);
      await shot('pair');
    });
    await line(7, 1, async () => {
      await cue();
      await point(picture, false);
      await wait(560);
      await picture.dblclick();
      await edit.waitFor();
      await p.waitForTimeout(790);
      await shot('reopen');
      await act(btn('调色'));
      await number('色温').waitFor();
      await shot('restored');
    });
    await line(7, 2, async () => {
      await cue('核对参数', '色温  +16\n对比  +12');
      for (const [k, n] of [
        ['色温', 16],
        ['对比度', 12],
      ]) {
        assert.equal(Number(await number(k).inputValue()), n);
        await focus(number(k));
        await point(number(k), false);
        await wait(610);
      }
      await cue('核对参数', '曲线  3 个点');
      await advanced();
      await focus(curve);
      assert.deepEqual(await nodes(), reference);
      await shot('curve-reopened');
    });
    await line(8, 1, async () => {
      await cue();
      await wait(420);
      await act(btn('取消'));
      await edit.waitFor({ state: 'hidden' });
      await wait(740);
      await point(picture);
      await wait(600);
      const hd = by('一键高清');
      await hd.waitFor();
      await focus(hd);
      await point(hd, false);
      await shot('hd');
    });
    await line(8, 2, async () => {
      await cue('普通画布  /  不点击', '一键高清会发起任务\n先核对用途和费用', 'canvas');
      await wait(1200);
      await hover(889, 690);
      await wait(650);
      await shot('last');
      note('exit', await state());
      assert.equal((await state()).nodes.length, 2);
    });
    if (!check) {
      await film.finish();
      const json = output + '.json',
        vtt = output + '.zh-CN.vtt';
      const chapters = JSON.parse(await readFile(json));
      for (const ch of chapters.slice(1)) ch.seconds = Number((ch.seconds + 0.11).toFixed(2));
      await writeFile(json, JSON.stringify(chapters, null, 2) + '\n');
      await writeFile(vtt, captionLayout(await readFile(vtt, 'utf8')));
    }
  } finally {
    film.close();
  }
});
function captionLayout(source) {
  const blocks = source.trim().split('\n\n');
  const header = blocks.shift();
  assert.equal(header, 'WEBVTT');
  assert.equal(blocks.length, talk.length * 2);
  return (
    [
      header,
      ...blocks.map((block) => {
        const [time, ...words] = block.split('\n');
        const body = words.join('');
        let formatted = body;
        if (body.length >= 22) {
          const breaks = [...body.matchAll(/[。，？]/g)].map((m) => m.index + 1);
          const best = breaks.sort(
            (a, b) => Math.abs(body.length - 2 * a) - Math.abs(body.length - 2 * b),
          )[0];
          if (best > 0 && best < body.length) formatted = body.slice(0, best) + '\n' + body.slice(best);
        }
        return time.split(' line:')[0] + ' line:72% position:39% size:71%\n' + formatted;
      }),
    ].join('\n\n') + '\n'
  );
}
