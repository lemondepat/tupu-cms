// Run from tupu-cms with an adjacent trusted checkout and Chrome. Only a local Vite
// instance receives GET requests for static files. Every API and socket is a fixture.
// Use the actual board for selections, handoff checks and draft recovery. Never generate.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { findModel } from '../../tupu/server/ai/models.mjs';
import { narrator } from './record-lesson-narration.mjs';
const scratch = resolve('.local/tulip-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'tulip-board';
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
  const initial = '/learn/media/lesson08-before.jpg';
  files[asAsset(initial)] = await readFile('public' + initial);
  const dataNodes = [make('draft', 'image', '清晨餐桌 · 原片', 0, 0, asAsset(initial))];
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '餐桌修图 · 水瓶换白色郁金香',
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
          name: n.data.name,
          src: n.data.content?.slice(0, 80),
          status: n.data.status,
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
    await action({ p, by, src, state, note });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
    assert.deepEqual(patches, []);
  } catch (err) {
    await p.screenshot({ path: dir + 'interrupted.png' });
    throw err;
  } finally {
    await browser.close();
    await server.close();
    await writeFile(
      dir + (check ? 'check' : 'film') + '.json',
      JSON.stringify({ notes, blocked, errors, rooms, patchCount: patches.length }, null, 2),
    );
  }
}

const talk = [
  [
    '打开原片的画板',
    '要把右侧的水瓶换成白色郁金香。先单击照片，点上方的画板。',
    '看一眼瓶底。亮斑和长长的投影一直延伸到右下角，也要一起处理。',
  ],
  [
    '画笔能圈定范围吗',
    '试着用画笔涂过水瓶，再点左下角的改选中区域。',
    '这里提示要先圈选。普通画笔只留下笔迹。点上方的撤销，去掉这一笔。',
  ],
  [
    '用魔棒点瓶盖',
    '换成左边的魔棒，容差先用十八。在瓶盖顶面点一下。',
    '虚线一路跑到了桌面。魔棒会沿着相近的颜色向外找，连在一起的亮部也被圈进来了。',
  ],
  [
    '降低容差后重新点',
    '点容差右边的弯箭头，撤销上一次点选。把容差从十八调到六。',
    '再点瓶盖同一个位置。现在只选到瓶盖的亮部，没选到整个透明瓶身。',
  ],
  [
    '确认魔棒轮廓',
    '再点一下瓶身。下方的两支弯箭头，可以逐次撤销和恢复点选。',
    '只留瓶盖，按回车，虚线变成实线。这时再想撤销，要用画板上方的箭头。',
  ],
  [
    '用矩形框住瓶身',
    '撤销刚才的轮廓。这次要换掉整只瓶子，用矩形更方便。',
    '从瓶盖的左上方拖到瓶底的右下方。沿外缘留一点空，别框到左边的可颂。',
  ],
  [
    '用套索补上长影',
    '点套索，从瓶底起步。沿着旧影和反光的外沿，逐点绕到右下角。',
    '回到起点闭合。让两块范围在瓶底相接，检查亮斑有没有漏在外面。',
  ],
  [
    '写清替换要求',
    '确认选中的是改选中区域。在下方写明要换成什么，窗光从哪里来，哪些细节要保留。',
    '选新建节点，保留原片。这里的费用是模拟的，实做前先核价。这次不点生成。',
  ],
  [
    '关掉画板再回来',
    '点右上角关闭，在同一页重新打开这张照片的画板。',
    '矩形和套索还在，描述却空了。记得单独保留文案，刷新页面也会丢掉这些标注。',
  ],
];
const brief =
  '把右侧的塑料水瓶换成白陶小花瓶，插两支白色郁金香。沿用左上方的窗光，重做右下方的投影，保留咖啡和可颂。';
const style = `
  #lesson-info{white-space:pre;font-size:17px;top:9px;padding:7px 16px;border-radius:10px}
  #lesson-info::before{content:'普通画布   /   本机演练      ';color:#ffd28b;font-size:15px}
  #lesson-info:empty::after{content:'01   打开原片的画板'}
  body:has(.board-panel) #lesson-info{top:36px}
  .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar{visibility:hidden!important}
  #board-note,#detail-note,#cue-ring{position:fixed;z-index:2147483638;pointer-events:none;box-sizing:border-box}
  #board-note,#detail-note{font:550 19px/1.55 'PingFang SC',sans-serif;white-space:pre;
    color:#fafafa;border-radius:16px;border:1px solid #ffffff21;
    background:#202227ee;box-shadow:0 6px 20px #1012172a;transform:translate(-50%,-50%)}
  #board-note{padding:18px 20px;min-width:226px;left:275px;top:364px}
  #board-note:before{content:attr(data-title);font-size:16px;line-height:1.5;font-weight:600;
    color:#ffd28b;display:block;margin-bottom:9px}
  #detail-note{left:1331px;top:371px;padding:9px 9px 13px;text-align:center;
    font-size:16px;font-weight:500;letter-spacing:.4px}
  #detail-note canvas{display:block;width:218px;height:218px;object-fit:cover;border-radius:10px;margin-bottom:11px}
  #detail-note:after{content:attr(data-title)}
  body:not(:has(.board-panel)) :is(#board-note,#detail-note){display:none}
  #cue-ring{border:2px solid #ffe194;box-shadow:0 0 0 3px #fbba3626;border-radius:10px}
`;

await run(async ({ p, by, src, state, note }) => {
  const film = await narrator({ page: p, talk, dir, output, posterAt: (ch) => ch[7].seconds - 1.3, check });
  const { wait, point, line } = film;
  const panel = p.locator('.board-panel');
  const board = panel.locator('.board-canvas');
  const btn = (name) => by(name, panel);
  const prompt = panel.getByPlaceholder('描述你想要的结果');
  const slider = panel.getByLabel('魔棒容差');
  const up = /^撤销（/,
    down = '撤销上一次点选';
  const act = async (name) => {
    await point(btn(name));
    await wait(215);
  };
  const active = async (name) => assert.equal(await btn(name).getAttribute('aria-pressed'), 'true', name);
  // Verify the transient red outline, which has no saved mark until Enter.
  // These counts measure the displayed stroke, not an output image or mask.
  const evidence = {};
  const snap = async (name) => {
    if (!check) return;
    await wait(160);
    await p.screenshot({ path: dir + 'check-' + name + '.png', scale: 'css' });
    if (!['wand-18', 'wand-6', 'two-points', 'rect', 'lasso', 'ready', 'restored'].includes(name)) return;
    evidence[name] = await board.evaluate((surface) => {
      const scale = Math.min(surface.width / 1280, surface.height / 960);
      const count = (x, y, w, h) => {
        const px = surface
          .getContext('2d')
          .getImageData(
            surface.width / 2 + (x - 640) * scale,
            surface.height / 2 + (y - 480) * scale,
            w * scale,
            h * scale,
          ).data;
        let red = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (
            px[i] > 142 &&
            px[i + 1] < 120 &&
            px[i + 2] < 130 &&
            px[i] - px[i + 1] > 84 &&
            Math.abs(px[i + 2] - px[i + 1]) < 40
          )
            red++;
        }
        return red;
      };
      return {
        window: count(0, 0, 850, 220),
        cap: count(966, 146, 141, 96),
        body: count(920, 260, 235, 377),
        shadow: count(1000, 720, 270, 230),
      };
    });
  };
  const marks = async () =>
    p.evaluate(async () => {
      const doc = (await import('/src/lib/board/boardCache.ts')).loadBoardDraft('draft');
      return (
        doc?.layers.flatMap((l) =>
          l.marks.map((m) => ({
            kind: m.kind,
            rect: m.rect,
            points: m.points?.length,
            vertices: m.kind === 'polygon' && m.points.length === 7 ? m.points : undefined,
          })),
        ) ?? []
      );
    });
  const verify = async (name, kinds, message, ready = false) => {
    const actual = await marks();
    assert.deepEqual(
      actual.map((x) => x.kind),
      kinds,
      name,
    );
    await active('改选中区域');
    assert.equal(await btn('生成').isEnabled(), ready);
    const warning = await panel.locator('.board-warn').allTextContents();
    if (message) assert.match(warning.join(''), message);
    else assert.deepEqual(warning, []);
    note(name, { marks: actual, warning, ready });
    await snap(name);
    return actual;
  };
  // The image is fit to the current viewport. Use photo coordinates throughout.
  const at = async (x, y, steps = 15) => {
    const b = await board.boundingBox();
    const scale = Math.min(b.width / 1280, b.height / 960);
    await p.mouse.move(b.x + b.width / 2 + (x - 640) * scale, b.y + b.height / 2 + (y - 480) * scale, {
      steps: check ? 4 : steps,
    });
  };
  const select = async (x, y) => {
    await at(x, y, 12);
    await wait(160);
    await p.mouse.down();
    await wait(115);
    await p.mouse.up();
    await wait(180);
  };
  const drag = async (points) => {
    await at(...points[0]);
    await wait(250);
    await p.mouse.down();
    for (const [x, y] of points.slice(1)) await at(x, y, points.length > 2 ? 18 : 52);
    await p.mouse.up();
    await wait(300);
  };
  const cue = async (title = '', body = '') =>
    p.evaluate(
      ([title, body]) => {
        let n = document.getElementById('board-note');
        if (!n) {
          n = document.createElement('div');
          n.id = 'board-note';
          document.body.appendChild(n);
        }
        n.hidden = !title;
        n.dataset.title = title;
        n.textContent = body;
      },
      [title, body],
    );
  const focus = async (el) => {
    const box = el ? await el.boundingBox() : null;
    await p.evaluate((box) => {
      let ring = document.getElementById('cue-ring');
      if (!ring) {
        ring = document.createElement('div');
        ring.id = 'cue-ring';
        document.body.appendChild(ring);
      }
      ring.hidden = !box;
      if (box)
        Object.assign(ring.style, {
          left: box.x - 4 + 'px',
          top: box.y - 4 + 'px',
          width: box.width + 8 + 'px',
          height: box.height + 8 + 'px',
        });
    }, box);
  };
  // Magnify only pixels from the current SketchBoard canvas. These are
  // held details for the narration, never painted back to the photograph.
  const detail = async (title = '', x = 0, y = 0, side = 150) =>
    p.evaluate(
      ([title, x, y, side]) => {
        let el = document.getElementById('detail-note');
        if (!el) {
          el = document.createElement('div');
          el.id = 'detail-note';
          const target = document.createElement('canvas');
          target.width = target.height = 300;
          el.appendChild(target);
          document.body.appendChild(el);
        }
        el.hidden = !title;
        if (!title) return;
        const source = document.querySelector('.board-canvas');
        const zoom = Math.min(source.width / 1280, source.height / 960);
        const tx = source.width / 2 + (x - 640 - side / 2) * zoom;
        const ty = source.height / 2 + (y - 480 - side / 2) * zoom;
        const ctx = el.firstChild.getContext('2d');
        ctx.drawImage(source, tx, ty, side * zoom, side * zoom, 0, 0, 300, 300);
        el.dataset.title = title;
      },
      [title, x, y, side],
    );
  const open = async () => {
    if (!(await by('画板').isVisible())) await point(src);
    await wait(400);
    await focus(by('画板'));
    await wait(450);
    await point(by('画板'));
    await focus();
    await board.waitFor();
    await p.waitForTimeout(590);
  };
  const rangeWarning = /先用套索.*魔棒.*矩形框/;
  const promptWarning = /写一句想要的结果/;
  let finalMarks;
  try {
    await film.start({ labelStyle: style });
    await line(0, 1, async () => {
      await wait(1400);
      await point(src);
      await wait(920);
      await snap('entry');
      await open();
      await active('画笔');
      await active('整张重画');
    });
    await line(0, 2, async () => {
      await cue('局部修图  /  简报', '把水瓶换成花瓶\n保留咖啡与可颂');
      await at(1010, 662);
      await wait(430);
      await detail('局部放大  ·  水瓶的反光', 1080, 706, 245);
      await at(1232, 912, 44);
      await wait(730);
      await at(814, 726);
      await snap('shadow');
    });
    await line(1, 1, async () => {
      await detail();
      await cue('第一次试画', '画笔只留下笔迹\n留意左下角的提示');
      await act('画笔');
      await drag([
        [1040, 171],
        [1010, 341],
        [1051, 470],
        [1010, 625],
      ]);
      await act('改选中区域');
      await focus(panel.locator('.board-warn'));
      await verify('pen', ['pen'], rangeWarning);
    });
    await line(1, 2, async () => {
      await cue('圈选范围', '试试魔棒、矩形\n或闭合的套索');
      await wait(2400);
      await focus(btn(up));
      await wait(320);
      await act(up);
      await focus();
      await verify('undo-pen', [], rangeWarning);
    });
    await line(2, 1, async () => {
      await cue('魔棒  /  第一次', '容差   18\n点瓶盖的亮部');
      await act('魔棒');
      assert.equal(await slider.inputValue(), '18');
      await focus(panel.locator('.board-opt-value'));
      await wait(1780);
      await select(1040, 176);
      await at(840, 238);
      assert.equal(await btn(down).isEnabled(), true);
      await detail('局部放大  ·  瓶盖', 1040, 192, 160);
      await verify('wand-18', [], rangeWarning);
    });
    await line(2, 2, async () => {
      await cue('先别按回车', '看完整条虚线\n桌面也被圈住了');
      await focus();
      await at(516, 132, 24);
      await wait(600);
      await detail('局部放大  ·  越过桌沿', 480, 113, 211);
      await at(727, 313, 48);
      await wait(620);
      await at(696, 480);
      await snap('spill');
    });
    await line(3, 1, async () => {
      await detail();
      await cue('魔棒  /  第二次', '撤销上一次点选\n降低容差后再点');
      await focus(btn(down));
      await wait(860);
      await act(down);
      await focus(slider);
      await wait(430);
      await point(slider, false);
      await slider.focus();
      for (let i = 0; i < 12; i++) {
        await slider.press('ArrowLeft');
        await wait(86);
      }
      assert.equal(await slider.inputValue(), '6');
      await focus(panel.locator('.board-opt-value'));
      await cue('同一张图  /  同一点', '容差   18   →   6\n留意白色瓶盖');
      await snap('slider');
    });
    await line(3, 2, async () => {
      await select(1040, 176);
      await at(808, 171);
      await detail('局部放大  ·  瓶盖亮部', 1040, 192, 160);
      await verify('wand-6', [], rangeWarning);
      await focus();
      await at(1075, 490, 25);
    });
    await line(4, 1, async () => {
      await detail();
      await cue('下方的撤销与重做', '回车确认前\n逐次撤销点选');
      await select(1034, 392);
      await at(818, 392);
      await detail('局部放大  ·  瓶身', 1026, 391, 230);
      await snap('two-points');
      await wait(540);
      await detail();
      await act(down);
      assert.equal(await btn('恢复撤销的点选').isEnabled(), true);
      await wait(420);
      await act('恢复撤销的点选');
      await snap('redo');
    });
    await line(4, 2, async () => {
      await act(down);
      await wait(520);
      await cue('按回车确认轮廓', '虚线变为实线\n改用上方撤销');
      await at(911, 205);
      await wait(430);
      await p.keyboard.press('Enter');
      await wait(280);
      await detail('局部放大  ·  确认后', 1040, 192, 160);
      assert.ok(await btn(down).isDisabled());
      await focus(btn(up));
      await verify('wand-commit', ['polygon'], promptWarning);
    });
    await line(5, 1, async () => {
      await detail();
      await act(up);
      await focus();
      await cue('换整只瓶子', '透明处多，反光杂\n改用矩形圈范围');
      await verify('reset', [], rangeWarning);
      await wait(810);
      await focus(btn('矩形'));
      await act('矩形');
      await focus();
    });
    await line(5, 2, async () => {
      await cue('先框住瓶身', '留一点过渡空间\n避开左侧的食物');
      await drag([
        [912, 140],
        [1144, 696],
      ]);
      await at(780, 584);
      await detail('局部放大  ·  还有旧影', 1098, 745, 285);
      await verify('rect', ['rect'], promptWarning);
    });
    await line(6, 1, async () => {
      await detail();
      await cue('再圈长影', '沿影子边缘点选\n记得圈住反光');
      await act('套索');
      await wait(580);
      for (const v of [
        [941, 637],
        [1092, 615],
        [1278, 765],
        [1278, 958],
      ])
        await select(...v);
      await snap('open-path');
    });
    await line(6, 2, async () => {
      for (const v of [
        [1228, 958],
        [1080, 807],
        [967, 701],
        [941, 637],
      ])
        await select(...v);
      await at(805, 650);
      await cue('回到起点闭合', '瓶底和投影相接\n检查反光和边缘');
      await detail('局部放大  ·  瓶底', 1035, 665, 260);
      finalMarks = await verify('lasso', ['rect', 'polygon'], promptWarning);
      assert.equal(finalMarks[1].points, 7);
    });
    await line(7, 1, async () => {
      await detail();
      await cue('描述写三件事', '换成什么\n光影如何变化\n哪些地方要保留');
      await focus(btn('改选中区域'));
      await point(btn('改选中区域'), false);
      await wait(930);
      await focus();
      await point(prompt);
      for (const chunk of brief.split(/(?<=[，。])/)) {
        await p.keyboard.insertText(chunk);
        await wait(550);
      }
      assert.equal(await prompt.inputValue(), brief);
      await verify('ready', ['rect', 'polygon'], null, true);
    });
    await line(7, 2, async () => {
      await cue('保留原片', '选择新建节点\n画面为模拟报价\n本机演练不提交');
      await focus(btn('新建节点'));
      await act('新建节点');
      await active('新建节点');
      await wait(1200);
      await focus(panel.locator('.board-cost'));
      await wait(990);
      await focus();
      await at(791, 706);
      await snap('target');
    });
    await line(8, 1, async () => {
      await cue();
      await point(btn('关闭'));
      await panel.waitFor({ state: 'hidden' });
      await wait(640);
      await open();
      assert.equal(await prompt.inputValue(), '');
      assert.deepEqual(await verify('restored', ['rect', 'polygon'], promptWarning), finalMarks);
    });
    await line(8, 2, async () => {
      await cue('同页重新打开', '标注还在\n描述需要重新填\n刷新会丢失标注');
      await at(1097, 687);
      await wait(670);
      await focus(prompt);
      await wait(1260);
      await focus();
      await at(766, 744);
      await snap('finish');
      const snapshot = await state();
      note('original', snapshot);
      assert.equal(snapshot.nodes.length, 1);
      assert.equal(snapshot.edges.length, 0);
      assert.equal(snapshot.nodes[0].src, '/api/files/lesson08-before.jpg');
    });
    if (check) {
      note('visible red strokes', evidence);
      assert.ok(evidence['wand-18'].window > 100 && evidence['wand-6'].window === 0);
      assert.ok(evidence['wand-6'].cap > 40 && evidence['wand-6'].body === 0);
      assert.ok(evidence['two-points'].body > 100);
      assert.ok(evidence.lasso.shadow > evidence.rect.shadow + 500);
      // Raw vertices and the box must match exactly (see 'restored' above).
      // Antialiasing when reopening a canvas may change a few edge pixels.
      for (const [zone, red] of Object.entries(evidence.ready))
        assert.ok(Math.abs(red - evidence.restored[zone]) <= Math.max(6, red * 0.03), zone);
    }
    if (!check) {
      await film.finish();
      const json = output + '.json',
        vtt = output + '.zh-CN.vtt';
      const chapters = JSON.parse(await readFile(json));
      for (const ch of chapters.slice(1)) ch.seconds = Number((ch.seconds + 0.11).toFixed(2));
      await writeFile(json, JSON.stringify(chapters, null, 2) + '\n');
      await writeFile(vtt, captionLayout(await readFile(vtt, 'utf8')));
    }
    // Verify the last line off-camera. The board only restores the marks in
    // the current page session. A full page reload clears the in-memory draft.
    await p.reload();
    await src.waitFor();
    await p.waitForTimeout(720);
    await point(src);
    await open();
    assert.deepEqual(await marks(), []);
    assert.equal(await prompt.inputValue(), '');
    await active('整张重画');
    note('reload', { marks: [], prompt: '', canGenerate: await btn('生成').isEnabled() });
    assert.ok(await btn('生成').isDisabled());
    await snap('reload');
  } finally {
    film.close();
  }
});

// Keep two-line cues clear of the toolbar and board controls.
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
        return time.split(' line:')[0] + ' line:11% position:35% size:68%\n' + formatted;
      }),
    ].join('\n\n') + '\n'
  );
}
