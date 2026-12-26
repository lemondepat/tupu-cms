// Record the desktop editor from the trusted adjacent checkout using Chrome.
// Static files come from an isolated local Vite server. All APIs, uploads and
// project sockets remain in memory. Two sample photos are preloaded. No generation is permitted.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { findModel } from '../../tupu/server/ai/models.mjs';
import { narrator } from './record-lesson-narration.mjs';
const scratch = resolve('.local/toolbar-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'toolbar-studio';
const width = 1280,
  height = 720;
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
      port: 14932,
      strictPort: true,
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
    deviceScaleFactor: 1.5,
    locale: 'zh-CN',
    serviceWorkers: 'block',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    acceptDownloads: true,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(7000);
  const notes = [],
    writes = [],
    blocked = [],
    errors = [],
    rooms = [],
    patches = [];
  const user = {
    id: 53,
    username: 'sample',
    displayName: '橘猫工具练习',
    email: 'local@example.test',
    avatarUrl: null,
    balance: 10000,
    emailVerified: true,
    welcomeSeen: true,
    marketEnabled: false,
  };

  const photos = ['t2i', 'i2i'].map((tag) => '/api/files/lesson01-' + tag + '.jpg');
  const files = {};
  for (const path of photos) files[path] = await readFile('public/learn/media/' + path.split('/').pop());

  const dataNodes = ['draft', 'sunset'].map((id, i) => ({
    id,
    type: 'image',
    position: { x: 490 * i, y: 0 },
    data: {
      name: ['窗边橘猫-午后', '窗边橘猫-落日'][i],
      status: 'idle',
      origin: 'manual',
      model: 'doubao-seedream-5-5-261028',
      content: photos[i],
      prompt: '',
    },
  }));
  const canvas = {
    id: '00000000-0000-4000-8000-000000000774',
    owned: true,
    title: '木窗猫咖 · 交稿准备',
    author: user.username,
    updatedAt: 1700000000000,
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: { nodes: dataNodes, edges: [], comments: [] },
  };
  const models = ['doubao-seedream-5-5-261028'].map(findModel).filter(Boolean);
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

    for (const key of ['tapnow.alignGuideHintSeen', 'tapnow.emptyNodeHintSeen'])
      localStorage.setItem(key, '1');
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
  const heartbeats = [];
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
    // Mirror canvasWs.mjs. An idle editor otherwise loses its selection after
    // 50 s, when the real client's watchdog reconnects to this mock.
    const timer = setInterval(() => emit({ t: 'ping' }), 25_000);
    timer.unref();
    heartbeats.push(timer);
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
        return r.fulfill({ body: files[path], contentType: 'image/jpeg' });
      }
      if (path === '/api/jobs' && u.searchParams.has('ids')) {
        return r.fulfill({ json: { jobs: [] } });
      }
      if (path === '/api/jobs/active' || path === '/api/jobs/completed')
        return r.fulfill({ json: { jobs: [] } });
      if (data[path]) return r.fulfill({ json: data[path] });
      if (path.startsWith('/api/')) {
        return r.fulfill({ status: 404, json: { error: '未提供演练数据' } });
      }
      if (path.startsWith('/fonts/poster/')) return r.fulfill({ contentType: 'text/css', body: '' });
      return r.continue();
    }

    writes.push([req.method(), path]);
    if (req.method() === 'POST' && path === '/api/replay/events') {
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
          prompt: n.data.prompt,
          src: n.data.content,
          status: n.data.status,
          selected: !!n.selected,
        })),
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
    await action({ p, by, node, src, files, state, note, photos });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
    assert.equal(patches.length, 0);
    assert.equal(rooms.filter(([, path]) => path === '/ws/canvas').length, 1);
    assert.ok(writes.every(([method, path]) => method === 'POST' && path === '/api/replay/events'));
  } catch (err) {
    await p.screenshot({ path: dir + 'interrupted.png' });
    throw err;
  } finally {
    heartbeats.forEach(clearInterval);
    await browser.close();
    await server.close();
    await writeFile(
      dir + (check ? 'check' : 'film') + '.json',
      JSON.stringify({ notes, writes, blocked, errors, rooms, patchCount: patches.length }, null, 2),
    );
  }
}

// Keep the manual line breaks out of the Mandarin speech and index text.
const script = [
  [
    '先选午后图',
    '木窗猫咖要一张橱窗横图，|还要一张方形的团购封面。',
    '先单击左边的午后图，|点上方工具栏最右边的三个点。',
  ],
  [
    '只留三项常用工具',
    '进自定义工具栏，|取消勾选一键高清和去白底。',
    '再收起一键分层和裁剪，|留下画板、图片编辑和调色。',
  ],
  [
    '换到落日图，找回裁剪',
    '按退出键关掉菜单，点落日图。|这张图也只留了三项。',
    '店主挑了落日，封面怎么裁？|打开更多，直接点裁剪。',
  ],
  [
    '给猫咖裁一张方图',
    '在右侧的裁剪比例里，|把自由改成一比一。',
    '右边的猫爪太靠近边缘了。|按住框内，向右拖到底。',
  ],
  [
    '下载方图，保留草稿',
    '看看猫爪和毯子都在框里。|点底部下载，收好方图。',
    '点取消，再选保留草稿，|把这次取景留在本机。',
  ],
  [
    '把裁剪放回顶栏',
    '下周还要做团购封面。|再点更多，进自定义工具栏。',
    '这回勾选裁剪，|看它回到了调色旁边。',
  ],
  [
    '恢复默认，下载横图',
    '想把其余几项都放回来，|点恢复默认，再关掉菜单。',
    '从落日图上方点下载，|拿到的是橱窗要用的横版原图。',
  ],
];
const talk = script.map((row) => row.map((t) => t.replace('|', '')));
const style = `
 #lesson-info{font-size:16px;top:9px;white-space:pre;padding:6px 15px;border-radius:10px}
 #lesson-info::before{content:'普通画布   /   本机演练   ·   随课样片     ';color:#ffcf85;font-size:14px}
 #lesson-info:empty::after{content:'01   先选午后图'}
 .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar{visibility:hidden!important}
 #tool-note,#tool-ring{position:fixed;pointer-events:none;z-index:2147483638;box-sizing:border-box}
 #tool-note{left:705px;top:481px;width:360px;padding:13px 20px;border-radius:15px;
   background:#1e2024fa;border:1px solid #ffffff25;box-shadow:0 8px 20px #04070a20;
   color:#fff;font:550 20px/1.36 "PingFang SC",sans-serif;white-space:pre}
 #tool-note[data-side="left"]{left:215px}
 #tool-note[data-side="print"]{left:188px;top:150px;width:414px;padding:12px 17px;background:#1d1f24}
 #tool-note strong{color:#ffcf85;font-size:15px;font-weight:600;display:block;margin-bottom:6px}
 #tool-note img{display:block;width:255px;aspect-ratio:1;margin:10px auto 5px;border-radius:7px}
 #tool-ring{border:2px solid #ffe194;box-shadow:0 0 0 3px #fbba3626;border-radius:10px}
`;
await run(async ({ p, by, node, src, files, state, note, photos }) => {
  const rec = await narrator({
    page: p,
    talk,
    dir,
    output,
    posterAt: (chapters) => chapters[2].seconds - 1.2,
    check,
  });
  const { point, wait, line } = rec;
  const shot = async (n) => {
    if (check) {
      await wait(165);
      await p.screenshot({ path: dir + 'check-' + n + '.png', scale: 'css' });
    }
  };
  const move = (x, y, n = 17) => p.mouse.move(x, y, { steps: check ? 2 : n });
  const focus = async (el) =>
    p.evaluate(
      (rect) => {
        let ring = document.getElementById('tool-ring');
        if (!ring) {
          ring = document.createElement('div');
          ring.id = 'tool-ring';
          document.body.appendChild(ring);
        }
        ring.hidden = !rect;
        if (rect)
          Object.assign(ring.style, {
            left: rect.x - 4 + 'px',
            top: rect.y - 4 + 'px',
            width: rect.width + 8 + 'px',
            height: rect.height + 8 + 'px',
          });
      },
      el ? await el.boundingBox() : null,
    );
  const act = async (el) => {
    await el.waitFor();
    await focus(el);
    await wait(330);
    await point(el);
    await wait(175);
    await focus();
  };
  const menu = p.locator('.node-action-more-menu');
  const bar = p.locator('.node-action-bar-inner');
  const more = by('更多操作', bar);
  const entry = menu.locator('.node-action-customize-entry');
  const tick = (name) => menu.getByRole('menuitemcheckbox', { name, exact: true });
  const reset = by('恢复默认', menu);
  const next = node('sunset');
  const trim = ['画板', '图片编辑', '调色'];
  const hidden = ['一键高清', '去白底', '一键分层', '裁剪'];
  const full = ['一键高清', '去白底', '画板', '一键分层', '图片编辑', '调色', '裁剪'];
  const ed = p.locator('.poster-foot');
  const ratio = p.locator('.crop-ratio-trigger');
  const crop = p.locator('.crop-box');
  const body = p.locator('.editor-crop-overlay');
  const cut = menu.getByRole('menuitem', { name: '裁剪', exact: true });
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('tupu.v1.imageToolbarTools')));
  const buttons = () =>
    bar.locator('button').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  const cue = (title = '', body = '', side = 'right', file = '') =>
    p.evaluate(
      async ([title, body, side, file]) => {
        let panel = document.getElementById('tool-note');
        if (!panel) {
          panel = document.createElement('div');
          panel.id = 'tool-note';
          document.body.appendChild(panel);
        }
        panel.replaceChildren();
        panel.hidden = !title;
        panel.dataset.side = side;
        const header = document.createElement('strong');
        header.textContent = title;
        panel.append(header, body);
        if (title && panel.scrollWidth > panel.clientWidth) throw Error('标注换行溢出 ' + title);
        if (file) {
          const img = new Image();
          img.src = file;
          await img.decode();
          panel.append(img);
        }
      },
      [title, body, side, file],
    );
  const verify = async (id, nodeId, tools) => {
    const selected = await bar.getAttribute('data-tutorial-node');
    const top = await buttons();
    const local = await stored();
    assert.equal(selected, nodeId);
    assert.deepEqual(top, [...tools, '下载', '更多操作']);
    const doc = await state();
    assert.deepEqual(
      doc.nodes.map((n) => n.src),
      photos,
    );
    assert.deepEqual(
      doc.nodes.filter((n) => n.selected).map((n) => n.id),
      [nodeId],
    );
    assert.ok(doc.nodes.every((n) => n.status === 'idle' && !n.prompt));
    if (await reset.isVisible()) {
      assert.equal(await reset.isDisabled(), tools.length === 7);
      const checked = await menu.getByRole('menuitemcheckbox', { checked: true }).allTextContents();
      assert.deepEqual(checked, tools);
    }
    note(id, { selected, top, local });
  };
  const closeMenu = async () => {
    await p.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await p.waitForTimeout(250);
  };
  const rectangle = async (id) => {
    const c = await crop.boundingBox(),
      b = await body.boundingBox();
    const px = [
      Math.round(((c.x - b.x) * 1200) / b.width),
      Math.round(((c.y - b.y) * 896) / b.height),
      Math.round((c.width * 1200) / b.width),
      Math.round((c.height * 896) / b.height),
    ];
    note(id, { px, foot: await ed.innerText() });
    return px;
  };
  const download = async (root, expected, saveName) => {
    const [dl] = await Promise.all([p.waitForEvent('download'), act(by('下载', root))]);
    const bytes = await readFile(await dl.path());
    const meta = await sharp(bytes).metadata();
    const size = [meta.width, meta.height, meta.format];
    assert.deepEqual(size, expected);
    await dl.saveAs(dir + saveName);
    note('download', { name: dl.suggestedFilename(), saveName, size, bytes: bytes.length });
    return bytes;
  };
  let square;
  try {
    // Pan before recording so even the full editor and tool menu fit on screen.
    await p.keyboard.down('Space');
    await p.waitForTimeout(200);
    await move(114, 360);
    await p.mouse.down();
    await p.mouse.move(114, 245, { steps: 21 });
    await p.mouse.up();
    await p.keyboard.up('Space');
    await p.waitForTimeout(420);
    assert.ok(Math.abs((await src.boundingBox()).y - 164.5) < 2);
    await rec.start({ labelStyle: style });
    await line(0, 1, async () => {
      await cue('木窗猫咖   /   交稿清单', '橱窗横图    ＋    团购方图');
      await wait(450);
      await move(435, 327, 36);
      await wait(800);
      await move(893, 327, 48);
      await wait(640);
      await shot('01a');
    });
    await line(0, 2, async () => {
      await point(src);
      await bar.waitFor();
      await p.waitForTimeout(320);
      await verify('defaults', 'draft', full);
      await focus(bar);
      await cue('图片上方   /   先只选一张', '创作工具   ｜   下载   ｜   更多');
      await wait(1250);
      await shot('01b');
      await act(more);
      await focus(entry);
      await shot('01c');
    });
    await line(1, 1, async () => {
      await act(entry);
      await verify('customize', 'draft', full);
      await cue('顶栏显示的工具   /   在这里勾选', '打勾留在上方，取消后进更多');
      await wait(380);
      await shot('02a');
      await act(tick(hidden[0]));
      await wait(580);
      await act(tick(hidden[1]));
      await shot('02b');
    });
    await line(1, 2, async () => {
      await act(tick(hidden[2]));
      await wait(400);
      await act(tick(hidden[3]));
      await move(665, 502);
      await verify('trimmed', 'draft', trim);
      assert.deepEqual(await stored(), ['board', 'poster', 'colorGrade']);
      await cue('午后图   /   常用工具', trim.join('    ·    '));
      await focus(bar);
      await shot('02c');
    });
    await line(2, 1, async () => {
      await focus();
      await cue('Esc   /   关闭菜单', '切换到同一画布的另一张图');
      await wait(740);
      await closeMenu();
      await wait(600);
      await cue();
      await point(next);
      await p.waitForTimeout(340);
      await verify('other-node', 'sunset', trim);
      await cue('落日图   /   常用工具', trim.join('    ·    '), 'left');
      await focus(bar);
      await shot('03a');
    });
    await line(2, 2, async () => {
      await focus();
      await cue('临时用一次   /   从更多打开', '点「裁剪」进入图片编辑', 'left');
      await wait(1230);
      await act(more);
      const overflow = await menu.getByRole('menuitem').allTextContents();
      assert.deepEqual(overflow.slice(0, 4), hidden);
      note('overflow', overflow);
      await focus(cut);
      await wait(810);
      await shot('03b');
      await cue();
      await act(cut);
      await ratio.waitFor();
      await p.waitForTimeout(410);
      assert.deepEqual(await rectangle('original'), [0, 0, 1200, 896]);
      await shot('03c');
    });
    await line(3, 1, async () => {
      await wait(480);
      await act(ratio);
      const squareButton = by('1:1', p.locator('.sizep-pop'));
      await focus(squareButton);
      await wait(650);
      await shot('04a');
      await act(squareButton);
      await p.waitForTimeout(370);
      assert.deepEqual(await rectangle('center'), [152, 0, 896, 896]);
      await move(731, 505);
      await shot('04b');
    });
    await line(3, 2, async () => {
      const c = await crop.boundingBox(),
        b = await body.boundingBox();
      await move(c.x + c.width - 13, c.y + c.height * 0.83);
      await wait(700);
      await move(c.x + c.width / 2, c.y + c.height * 0.45, 26);
      await wait(410);
      await p.mouse.down();
      await p.mouse.move(c.x + c.width / 2 + b.width * 0.15, c.y + c.height * 0.45, {
        steps: check ? 10 : 46,
      });
      await p.mouse.up();
      await p.waitForTimeout(450);
      await move(813, 459);
      assert.deepEqual(await rectangle('right'), [304, 0, 896, 896]);
      await shot('04c');
    });
    await line(4, 1, async () => {
      await wait(550);
      await focus(ed.locator('.board-cost'));
      await wait(1170);
      square = await download(ed, [896, 896, 'png'], '窗边橘猫-落日-方图.png');
      await shot('05a');
    });
    await line(4, 2, async () => {
      await act(by('取消', ed));
      const keep = by('保留草稿');
      await focus(keep);
      await shot('05b');
      await wait(1050);
      await act(keep);
      await ed.waitFor({ state: 'hidden' });
      await p.waitForTimeout(360);
      await point(next);
      await p.waitForTimeout(260);
      await verify('back-to-canvas', 'sunset', trim);
      await cue('已下载   /   团购封面', '方图     896 × 896     PNG', 'left');
      await shot('05c');
    });
    await line(5, 1, async () => {
      await cue('下周还要用   /   放到顶栏', '更多   →   自定义工具栏', 'left');
      await wait(900);
      await act(more);
      await wait(680);
      await act(entry);
      await verify('before-recheck', 'sunset', trim);
      await focus(tick('裁剪'));
      await shot('06a');
    });
    await line(5, 2, async () => {
      await wait(450);
      await act(tick('裁剪'));
      await verify('rechecked', 'sunset', [...trim, '裁剪']);
      assert.deepEqual(await stored(), ['board', 'poster', 'colorGrade', 'crop']);
      await cue('放回顶栏   /   就在调色旁边', '画板  ·  图片编辑  ·  调色  ·  裁剪', 'left');
      await move(1150, 334);
      await focus(by('裁剪', bar));
      await shot('06b');
    });
    await line(6, 1, async () => {
      await cue('恢复默认   /   找回全部七项', '只调整工具栏，保留原图', 'left');
      await focus(reset);
      await wait(1220);
      await act(reset);
      await verify('reset', 'sunset', full);
      assert.equal(await stored(), null);
      await focus(bar);
      await wait(920);
      await shot('07a');
      await closeMenu();
      await focus();
    });
    await line(6, 2, async () => {
      await wait(580);
      const original = await download(bar, [1200, 896, 'jpeg'], '窗边橘猫-落日.jpg');
      assert.ok(original.equals(files[photos[1]]));
      await verify('original-intact', 'sunset', full);
      await move(1153, 423);
      // The side-by-side proof is the actual PNG received from the editor,
      // beside the unchanged source node. No simulated export or photo editing.
      await cue(
        '橱窗横图    1200 × 896    JPG     →',
        '团购方图    896 × 896    PNG',
        'print',
        'data:image/png;base64,' + square.toString('base64'),
      );
      await shot('07b');
      await wait(3300);
    });
    if (check) {
      // Prove this session can reopen exactly the retained framing.
      await cue();
      await act(by('裁剪', bar));
      await ratio.waitFor();
      await p.waitForTimeout(980);
      assert.deepEqual(await rectangle('draft-restored'), [304, 0, 896, 896]);
      await shot('draft-restored');
      assert.ok((await download(ed, [896, 896, 'png'], '再取方图.png')).equals(square));
      note('repeat-export', { sameBytes: true });
    } else {
      await rec.finish();
      const chapters = JSON.parse(await readFile(output + '.json', 'utf8'));
      for (const row of chapters.slice(1)) row.seconds = Number((row.seconds + 0.11).toFixed(2));
      await writeFile(output + '.json', JSON.stringify(chapters, null, 2) + '\n');
      const path = output + '.zh-CN.vtt';
      const [head, ...cues] = (await readFile(path, 'utf8')).trim().split('\n\n');
      assert.equal(head, 'WEBVTT');
      assert.equal(cues.length, script.length * 2);
      const arranged = cues.map((cue, index) => {
        const [time, text] = cue.split('\n');
        const line = script[Math.floor(index / 2)][1 + (index % 2)];
        assert.equal(text, line.replace('|', ''));
        const pos =
          index < 4
            ? 'line:82% position:74% size:50%'
            : index >= 6 && index <= 9
              ? 'line:77% position:36% size:68%'
              : 'line:82% position:27% size:52%';
        return time + ' ' + pos + '\n' + line.replace('|', '\n');
      });
      await writeFile(path, [head, ...arranged].join('\n\n') + '\n');
    }
  } finally {
    rec.close();
  }
});
