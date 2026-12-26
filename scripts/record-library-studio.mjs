// Record the desktop editor from the trusted adjacent checkout using Chrome.
// Static files come from an isolated local Vite server. All API calls and
// project sockets remain in memory. Two sample canvases and one local file are used. No generation is permitted.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { narrator } from './record-lesson-narration.mjs';
import { applyOpsToDoc } from '../../tupu/src/lib/collab/diff.ts';
const scratch = resolve('.local/library-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'library-studio';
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
      port: 19642,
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
    deviceScaleFactor: 1.25,
    locale: 'zh-CN',
    serviceWorkers: 'block',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    acceptDownloads: false,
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
    displayName: '木窗设计师',
    email: 'local@example.test',
    avatarUrl: null,
    balance: 10000,
    emailVerified: true,
    welcomeSeen: true,
    marketEnabled: false,
  };

  const photo = await readFile('public/learn/media/lesson01-i2i.jpg');
  const photoPath = '/api/files/1700000000000-cafe.jpg';
  const files = { [photoPath]: photo };
  const libraryRequests = [];
  const library = { folders: [{ id: 'fav', name: '收藏', canManage: false }], items: [] };
  const wsId = '00000000-0000-4000-8000-000000000052';
  const unsupported = new Set();
  const source = {
    id: '00000000-0000-4000-8000-000000000774',
    owned: true,
    title: '木窗猫咖 · 定稿',
    workspaceId: wsId,
    folderId: null,
    thumb: photoPath,
    createdAt: Date.now(),
    author: user.username,
    updatedAt: Date.now(),
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: {
      nodes: [
        {
          id: 'sunset',
          type: 'image',
          position: { x: 0, y: 0 },
          data: {
            name: '窗边橘猫-落日',
            content: photoPath,
            status: 'idle',
            origin: 'manual',
            prompt: '落日从木窗照进来，橘猫趴在窗台上。',
            model: 'doubao-seedream-5-5-261028',
          },
        },
      ],
      edges: [],
      comments: [],
    },
  };
  const target = {
    ...source,
    id: '00000000-0000-4000-8000-000000000775',
    title: '木窗猫咖 · 海报',
    thumb: null,
    updatedAt: Date.now() - 54000,
    data: {
      nodes: [
        {
          id: 'copy',
          type: 'text',
          position: { x: 0, y: 0 },
          data: {
            name: '海报文案',
            content: '木窗猫咖\n周末一起去看猫',
            status: 'idle',
            origin: 'manual',
            prompt: '',
          },
        },
      ],
      edges: [],
      comments: [],
    },
  };
  const canvases = [source, target];
  const reads = [];
  const saves = [];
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
    '/api/models': { models: [] },
    '/api/workspaces': {
      workspaces: [
        {
          id: wsId,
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
    '/api/workflows': { workflows: canvases, folders: [] },
  };
  for (const c of canvases) {
    data['/api/workflows/' + c.id] = { workflow: c };
    data['/api/workflows/' + c.id + '/review-comments'] = { comments: [] };
  }
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await ctx.addInitScript(() => {
    // The sample session has dismissed the desktop installer and help tips.
    localStorage.setItem('tupu.v1.pwaInstallAskedAt', String(Date.now()));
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
  const revisions = { [source.id]: 1, [target.id]: 1 };
  const heartbeats = [],
    pings = [];
  await ctx.routeWebSocket('**/*', (ws) => {
    const u = new URL(ws.url());
    rooms.push([u.host, u.pathname]);
    if (u.host !== new URL(origin).host) {
      blocked.push('external-websocket');
      return ws.close();
    }
    if (['/', '/ws/rollouts'].includes(u.pathname)) return ws.close(); // reject Vite hot updates and feature subscriptions
    const canvas = canvases.find((c) => c.id === u.searchParams.get('workflowId'));
    if (u.pathname !== '/ws/canvas' || !canvas) {
      blocked.push('websocket');
      return ws.close();
    }
    const emit = (m) => ws.send(JSON.stringify(m));
    emit({
      t: 'sync',
      clientId: 'host',
      doc: { ...canvas.data, title: canvas.title },
      rev: revisions[canvas.id],
      peers: [],
      locks: {},
      jobs: [],
      presenter: null,
    });
    // Mirror canvasWs.mjs. An idle editor otherwise loses its selection after
    // 50 s, when the real client's watchdog reconnects to this mock.
    const timer = setInterval(() => {
      pings.push(canvas.id);
      emit({ t: 'ping' });
    }, 25_000);
    timer.unref();
    heartbeats.push(timer);
    ws.onClose(() => clearInterval(timer));
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.t === 'patch') {
        patches.push({ id: canvas.id, ...m });
        if (
          canvas !== target ||
          !m.ops.every(
            (op) => op.t === 'node.set' && op.node.type === 'image' && op.node.data.content === photoPath,
          )
        ) {
          blocked.push('unexpected-patch');
          return ws.close();
        }
        // applyOpsToDoc returns graph fields only. Keep titles on the two records.
        canvas.data = applyOpsToDoc(canvas.data, m.ops);
        canvas.updatedAt = Date.now();
        canvas.thumb = canvas.data.nodes.find((n) => n.type === 'image')?.data.content;
        emit({ t: 'patch.ack', rev: ++revisions[canvas.id] });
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
      if (path === '/api/workflows' || path.startsWith('/api/workflows/') || path === photoPath)
        reads.push(path);
      if (path === '/api/library') {
        const params = Object.fromEntries(u.searchParams.entries());
        libraryRequests.push({ method: req.method(), path, ...params });
        if (params.scope !== 'personal' || params.companyId) {
          blocked.push('other-library');
          return r.abort();
        }
        const items = params.folder
          ? library.items.filter((i) => i.folderId === params.folder)
          : library.items;
        return r.fulfill({ json: { folders: library.folders, items } });
      }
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
        unsupported.add(path);
        return r.fulfill({ status: 404, json: { error: '未提供演练数据' } });
      }
      if (path.startsWith('/fonts/poster/')) return r.fulfill({ contentType: 'text/css', body: '' });
      return r.continue();
    }

    writes.push([req.method(), path]);
    if (req.method() === 'POST' && path === '/api/replay/events') {
      return r.fulfill({ json: { ok: true } });
    }
    if (req.method() === 'POST' && ['/api/library/folders', '/api/library/items'].includes(path)) {
      const item = req.postDataJSON();
      libraryRequests.push({ method: req.method(), path, ...item });
      if (item.scope !== 'personal' || item.companyId) {
        blocked.push('other-library');
        return r.abort();
      }
      if (path === '/api/library/folders') {
        const folder = { id: 'approved', name: item.name, canManage: true };
        library.folders.push(folder);
        return r.fulfill({ json: { folder } });
      }
      if (
        item.folderId !== 'approved' ||
        !library.folders.some((f) => f.id === item.folderId) ||
        item.content !== photoPath
      ) {
        blocked.push('wrong-source-or-folder');
        return r.abort();
      }
      const record = { ...item, id: 'approved-sunset', canManage: true, createdAt: new Date().toISOString() };
      library.items.push(record);
      return r.fulfill({ json: { item: record } });
    }
    if (req.method() === 'PUT' && path === '/api/workflows/' + target.id) {
      const payload = req.postDataJSON();
      saves.push(payload);
      target.data = payload.data;
      target.title = payload.title;
      target.updatedAt = Date.now();
      target.thumb = target.data.nodes.find((n) => n.type === 'image')?.data.content;
      return r.fulfill({ json: { id: target.id, updatedAt: target.updatedAt } });
    }
    blocked.push([req.method(), path]);
    return r.abort();
  });
  const by = (name, root = p) => root.getByRole('button', { name, exact: typeof name === 'string' });
  // Read through the app store only for assertions. Every edit below uses the real UI.
  const state = () =>
    p.evaluate(async () => {
      const x = (await import('/src/state/store.ts')).useCanvasStore.getState();
      return {
        nodes: x.nodes.map((n) => ({
          id: n.id,
          prompt: n.data.prompt,
          name: n.data.name,
          model: n.data.model,
          type: n.type,
          position: n.position,
          src: n.data.content,
          status: n.data.status,
          origin: n.data.origin,
        })),
      };
    });

  try {
    await p.goto(origin + '/canvas/' + source.id);
    await p.locator('.react-flow__node[data-id="sunset"]').waitFor();
    await p.waitForTimeout(850);
    await action({
      p,
      by,
      state,
      note,
      source,
      target,
      photo,
      photoPath,
      writes,
      reads,
      rooms,
      library,
      libraryRequests,
      patches,
      saves,
    });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  } catch (err) {
    await p.screenshot({ path: dir + 'interrupted.png', scale: 'css' });
    console.log(
      'Interrupted',
      (await p.locator('body').innerText()).slice(0, 680),
      errors,
      blocked,
      writes,
      unsupported,
    );
    throw err;
  } finally {
    heartbeats.forEach(clearInterval);
    await browser.close();
    await server.close();
    await writeFile(
      dir + (check ? 'check' : 'film') + '.json',
      JSON.stringify(
        {
          notes,
          writes,
          blocked,
          errors,
          rooms,
          patchCount: patches.length,
          patches,
          library,
          libraryRequests,
          pings,
          reads,
          saves,
          unsupported: [...unsupported],
          source,
          target,
        },
        null,
        2,
      ),
    );
  }
}

// Manual line breaks for WebVTT. The voice reads each line as one sentence.
const script = [
  ['右键加入数字资产', '木窗猫咖的周末海报，|要用这张落日橘猫图。', '在定稿图片上点右键，|选加入数字资产。'],
  ['核对个人数字资产', '先看放到这一栏，|确认写着个人数字资产。', '点开显示收藏的地方，|选择新建文件夹。'],
  ['建好木窗定稿', '在新文件夹名里，|输入木窗定稿。', '点加入，看到成功提示后，|看一眼原图的提示词。'],
  ['换到海报画布', '点左上角的返回，|回到我的空间。', '打开木窗猫咖的海报画布，|这里已经写好了文案。'],
  ['从左侧找回底图', '点画布左侧的数字资产，|确认还是个人数字资产。', '打开木窗定稿，|找到窗台上的橘猫。'],
  [
    '拖入图片，核对内容',
    '按住缩略图，拖到文案右边，|在空白处松手。',
    '木窗和橘猫都在，|原来的提示词没有跟过来。',
  ],
];
const talk = script.map((row) => row.map((text) => text.replace('|', '')));
const style = `
 #lesson-info{top:10px;padding:7px 18px;font-size:19px;white-space:pre;background:#181a1eef;border-radius:11px}
 body:not(:has(.wf-title)) #lesson-info{left:35%;top:394px}
 #lesson-info::before{content:'本机演练   /   模拟个人库     ';font-size:16px;color:#ffce81}
 #lesson-info:empty::after{content:'01   右键加入数字资产'}
 .canvas-topbar-status,.save-state{visibility:visible!important}
 .gen-cost,.canvas-topbar-right,.user-avatar,button[aria-label^=账户菜单]{visibility:hidden!important}
 #tool-note,#tool-ring{box-sizing:border-box;pointer-events:none;position:fixed;z-index:2147483638}
 #tool-note{left:138px;top:330px;width:358px;white-space:pre;font:550 23px/1.4 "PingFang SC",sans-serif;
    color:#fff;box-shadow:0 7px 23px #05070930;padding:17px 23px 19px;border-radius:18px;background:#22252af8;border:1px solid #ffffff23}
 #tool-note strong{font-size:18px;display:block;margin-bottom:7px;color:#ffcf85;font-weight:600}
 #tool-note[data-side="workspace"]{left:837px;top:362px}
 #tool-note[data-side="right"]{left:1035px;top:322px}
 #tool-note[data-side="above"]{left:334px;top:136px}
 #tool-ring{border-radius:9px;border:2px solid #ffe194;box-shadow:0 0 0 3px #fbba3626}
`;
await run(
  async ({
    p,
    by,
    state,
    note,
    source,
    target,
    photoPath,
    writes,
    reads,
    rooms,
    library,
    libraryRequests,
    patches,
  }) => {
    const rec = await narrator({
      page: p,
      talk,
      dir,
      output,
      posterAt: (chapters) => chapters[0].seconds + 3.1,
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
    const cue = (title = '', body = '', side = 'left') =>
      p.evaluate(
        ([head, copy, side]) => {
          let panel = document.getElementById('tool-note');
          if (!panel) {
            panel = document.createElement('div');
            panel.id = 'tool-note';
            document.body.append(panel);
          }
          const h = document.createElement('strong');
          h.textContent = head;
          panel.replaceChildren(h, copy);
          panel.dataset.side = side;
          panel.hidden = !head;
          if (head && panel.scrollWidth > panel.clientWidth) throw Error('标注宽度不足 ' + head);
        },
        [title, body, side],
      );
    const snapshot = structuredClone(source.data);
    const original = snapshot.nodes[0];
    const title = p.getByRole('textbox', { name: '点击重命名画布' });
    const node = (id) => p.locator('.react-flow__node[data-id="' + id + '"]');
    const image = node(original.id);
    const name = p.getByRole('textbox', { name: '图片', exact: true });
    const add = by('加入数字资产');
    const owner = p.locator('.add-lib-field').getByText('个人数字资产', { exact: true });
    const picker = by('目标文件夹');
    const fresh = p.getByRole('option', { name: '+ 新建文件夹…', exact: true });
    const input = p.getByRole('textbox', { name: '新文件夹名' });
    const join = by('加入');
    const done = p.getByText('已加入数字资产', { exact: true });
    const home = by('返回设计空间').locator('.app-brand-back');
    const poster = by(/^木窗猫咖 · 海报/);
    const brief = node('copy');
    const panel = p.locator('.library-panel');
    const drawerOwner = panel.getByText('个人数字资产', { exact: true });
    const folder = panel.locator('.lib-folder-name').filter({ hasText: '木窗定稿' });
    const tile = panel.locator('.lib-card');
    const prompt = p.getByRole('textbox', { name: /^生成指令/ });
    const label = '木窗定稿';
    const photoReady = async (loc) => {
      await loc.waitFor();
      const size = await loc.evaluate(async (el) => {
        const im = [...el.querySelectorAll('img')].find((i) => i.src.includes('/api/files/'));
        if (!im) throw Error('缺少课图');
        await im.decode();
        return [im.naturalWidth, im.naturalHeight, new URL(im.src).pathname];
      });
      assert.deepEqual(size, [1200, 896, photoPath]);
    };
    const position = async (el) => {
      await el.waitFor();
      const box = await el.boundingBox();
      assert.ok(box);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const verify = async () => {
      const doc = await state();
      assert.equal(doc.nodes.length, 2);
      const picture = doc.nodes.find((n) => n.type === 'image');
      const txt = doc.nodes.find((n) => n.type === 'text');
      assert.equal(txt.src, '木窗猫咖\n周末一起去看猫');
      assert.equal(picture.src, photoPath);
      assert.equal(picture.name, '图片1');
      assert.equal(picture.prompt, '');
      assert.equal(picture.model, undefined);
      assert.notEqual(picture.id, original.id);
      assert.equal(picture.status, 'idle');
      assert.equal(await title.textContent(), '木窗猫咖 · 海报');
      assert.deepEqual(source.data, snapshot);
      assert.equal(target.data.edges.length, 0);
      assert.equal(target.data.nodes.find((n) => n.type === 'image').data.content, photoPath);
      await photoReady(node(picture.id));
      return doc;
    };
    try {
      await photoReady(image);
      assert.equal(await title.textContent(), source.title);
      assert.equal(library.items.length, 0);
      await rec.start({ labelStyle: style });
      // HTML dragging suppresses pointermove. Mirror the actual drag coordinates and
      // inspect the payload at drop without creating, cancelling or rewriting events.
      await p.evaluate(() => {
        const dot = document.getElementById('tutorial-point');
        const show = (e) => {
          dot.style.left = e.clientX + 'px';
          dot.style.top = e.clientY + 'px';
        };
        addEventListener('dragover', show, true);
        addEventListener(
          'drop',
          (e) => {
            show(e);
            dot.dataset.payload = e.dataTransfer.getData('application/x-tupu-artifact');
          },
          true,
        );
      });
      await line(0, 1, async () => {
        await cue('今天的任务   /   同一张底图', '定稿里的落日橘猫\n要用在周末海报上。');
        await focus(title);
        await move(220, 70);
        await wait(1120);
        await focus(name);
        await move(718, 331);
        await wait(1100);
        assert.equal(await name.inputValue(), original.data.name);
        note('source', { title: source.title, graph: await state() });
        await shot('01-image');
        await focus();
      });
      await line(0, 2, async () => {
        await cue('右键菜单', '找到「加入数字资产」。');
        await move(884, 444);
        await wait(620);
        await image.click({ button: 'right', position: { x: 296, y: 94 } });
        await add.waitFor();
        await focus(add);
        assert.ok(await by('收藏节点').isVisible());
        await point(add, false);
        await shot('01-menu');
        await wait(1240);
        await add.click();
        await focus();
        await owner.waitFor();
      });
      await line(1, 1, async () => {
        await cue('先看归属', '放到   →   个人数字资产\n归属不对就先取消。');
        await focus(owner);
        await move(673, 377);
        await wait(820);
        assert.equal(await picker.innerText(), '收藏');
        note('owner', { label: await owner.textContent(), selected: await picker.innerText() });
        await shot('02-owner');
      });
      await line(1, 2, async () => {
        await cue('单独建一个文件夹', '点开文件夹下拉菜单，\n点最下方的新建选项。');
        await focus(picker);
        await wait(950);
        await point(picker);
        await fresh.waitFor();
        await wait(260);
        await focus(fresh);
        await shot('02-options');
        await wait(1100);
        await point(fresh);
        await focus();
        await input.waitFor();
      });
      await line(2, 1, async () => {
        await cue('项目名  +  用途', '木窗定稿');
        await focus(input);
        await point(input);
        await wait(410);
        await p.keyboard.insertText('木窗');
        await wait(720);
        await p.keyboard.insertText('定稿');
        await move(1024, 538);
        assert.equal(await input.inputValue(), label);
        await shot('03-name');
        await focus();
      });
      await line(2, 2, async () => {
        await cue('点一次「加入」', '同时建好文件夹，\n放入这一张图。');
        await focus(join);
        await wait(410);
        await point(join);
        await focus();
        await done.waitFor();
        await shot('03-confirm');
        await done.waitFor({ state: 'hidden' });
        assert.deepEqual(
          library.folders.map((f) => f.name),
          ['收藏', label],
        );
        assert.equal(library.items.length, 1);
        const item = library.items[0];
        assert.equal(item.scope, 'personal');
        assert.equal(item.workflowId, source.id);
        assert.equal(item.folderId, 'approved');
        for (const key of ['name', 'content', 'model', 'prompt']) assert.equal(item[key], original.data[key]);
        assert.equal(await prompt.inputValue(), item.prompt);
        await cue('已加入数字资产', '留意原图的提示词，\n开头是「落日从木窗」。');
        await move(475, 681);
        await focus(prompt);
        await shot('03-original');
        await wait(2370);
        await focus();
        await p.mouse.click(474, 685);
        note('filed', { folder: label, item });
      });
      await line(3, 1, async () => {
        await cue('回到设计空间', '这次要去另一张画布。');
        await focus(home);
        await move(110, 59);
        await wait(720);
        await shot('04-back');
        await home.click();
        await cue();
        await focus();
        await poster.waitFor();
        assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), '我的空间');
        await cue('同一个人的两张画布', '看标题，选「海报」。', 'workspace');
        await focus(poster);
        await shot('04-workspace');
      });
      await line(3, 2, async () => {
        await wait(620);
        await point(poster);
        await focus();
        await cue();
        await brief.waitFor();
        await p.waitForFunction(() => document.querySelector('.wf-title')?.textContent === '木窗猫咖 · 海报');
        await p.waitForTimeout(460);
        const graph = await state();
        assert.equal(graph.nodes.length, 1);
        assert.equal(graph.nodes[0].type, 'text');
        assert.equal(graph.nodes[0].src, '木窗猫咖\n周末一起去看猫');
        note('target', { title: await title.textContent(), graph });
        await cue('海报画布', '文案在中间，\n右边留给橘猫图。', 'right');
        await focus(title);
        await move(197, 77);
        await wait(890);
        await focus(brief);
        await shot('04-poster');
      });
      await line(4, 1, async () => {
        await focus();
        await cue('左侧工具栏', '打开「数字资产」，\n再核对一次归属。', 'right');
        const launch = by('数字资产');
        await point(launch, false);
        await p.waitForTimeout(345);
        await focus(launch);
        await wait(820);
        await shot('05-launch');
        await launch.click();
        await focus();
        await drawerOwner.waitFor();
        await p.waitForTimeout(290);
        await focus(drawerOwner);
        await shot('05-owner');
      });
      await line(4, 2, async () => {
        await cue('找回定稿', '打开文件夹，\n看缩略图里的窗和猫。', 'right');
        await focus(folder);
        await wait(560);
        await point(folder);
        await focus();
        await photoReady(tile);
        assert.equal(await tile.count(), 1);
        assert.ok(
          libraryRequests.some(
            (r) => r.scope === 'personal' && r.folder === 'approved' && r.workflowId === target.id,
          ),
        );
        await focus(tile);
        const start = await position(tile);
        await move(start.x, start.y);
        note('drawer', {
          label: await drawerOwner.innerText(),
          items: await tile.count(),
          title: await tile.getAttribute('title'),
        });
        await shot('05-thumb');
      });
      let placed;
      await line(5, 1, async () => {
        await cue('从小面板拖到画布', '按住缩略图，\n在文案右边松开。', 'above');
        const start = await position(tile),
          text = await brief.boundingBox();
        const x = text.x + text.width + 27,
          y = text.y + text.height / 2 - 155;
        await wait(600);
        await p.mouse.move(start.x, start.y);
        await p.mouse.down();
        await move(start.x + 12, start.y - 5, 4);
        await focus();
        await move(575, 327, 21);
        await wait(310);
        await move(x - 2, y + 2, 20);
        await wait(410);
        await p.mouse.move(x, y);
        await p.mouse.up();
        await name.waitFor();
        await prompt.waitFor();
        const transferred = JSON.parse(await p.locator('#tutorial-point').getAttribute('data-payload'));
        assert.deepEqual(transferred, { kind: 'image', content: photoPath, prompt: '' });
        assert.equal(await prompt.inputValue(), '');
        await p.waitForTimeout(430);
        placed = await verify();
        await shot('06-drop');
        note('drop', { transferred, graph: placed, patches: patches.length });
        await point(by('关闭', panel));
        await panel.waitFor({ state: 'hidden' });
      });
      await line(5, 2, async () => {
        await cue('这一回带来了什么', '同一张橘猫图，\n新节点名是「图片1」。');
        await focus(name);
        await move(1063, 213);
        await wait(940);
        await cue('小面板拖入的结果', '橘猫图在，指令框为空。\n原图的提示词没带过来。');
        await focus(prompt);
        await move(952, 586);
        await shot('06-empty');
        await wait(1450);
        await focus();
        await p.mouse.click(732, 569);
        await move(666, 561);
        await shot('06-final');
        assert.ok(
          patches.some((m) => m.id === target.id && m.ops.some((op) => op.node?.data.content === photoPath)),
        );
        assert.deepEqual(await verify(), placed);
        note('final', {
          photoUnchanged: true,
          prompt: placed.nodes.find((n) => n.type === 'image').prompt,
          sourceUnchanged: true,
        });
      });
      if (check) {
        // Reload both projects and verify the destination's image and the intact source.
        await p.reload();
        await name.waitFor();
        await p.waitForTimeout(800);
        assert.deepEqual(await verify(), placed);
        await shot('reloaded');
        await home.click();
        await by(/^木窗猫咖 · 定稿/).click();
        await photoReady(image);
        await p.waitForTimeout(500);
        assert.equal(await title.textContent(), source.title);
        assert.deepEqual(
          (await state()).nodes.map((n) => [n.id, n.src, n.prompt]),
          [[original.id, photoPath, original.data.prompt]],
        );
        await shot('original');
        note('reloaded', { target: target.title, source: source.title, items: library.items.length });
      } else {
        await rec.finish();

        const chapters = JSON.parse(await readFile(output + '.json', 'utf8'));
        // Align each seek point to the first frame with the new chapter label.
        for (const row of chapters.slice(1)) row.seconds = Number((row.seconds + 0.11).toFixed(2));
        await writeFile(output + '.json', JSON.stringify(chapters, null, 2) + '\n');
        const vtt = output + '.zh-CN.vtt';
        const [head, ...clips] = (await readFile(vtt, 'utf8')).trim().split('\n\n');
        assert.equal(head, 'WEBVTT');
        assert.equal(clips.length, script.length * 2);
        const arranged = clips.map((clip, i) => {
          const [time, text] = clip.split('\n');
          const phrase = script[Math.floor(i / 2)][1 + (i % 2)];
          assert.equal(text, phrase.replace('|', ''));
          const placement =
            i < 6
              ? 'line:76% position:19.5% size:38%'
              : i < 10
                ? 'line:76% position:50% size:66%'
                : i === 10
                  ? 'line:76% position:40% size:39%'
                  : 'line:76% position:26% size:50%';
          return time + ' ' + placement + '\n' + phrase.replace('|', '\n');
        });
        await writeFile(vtt, [head, ...arranged].join('\n\n') + '\n');
      }
    } finally {
      rec.close();
    }
  },
);
