// Record the desktop editor from the trusted adjacent checkout using Chrome.
// Static files come from an isolated local Vite server. All APIs, uploads and
// project sockets remain in memory. An empty personal workspace and one local file are used. No generation is permitted.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { narrator } from './record-lesson-narration.mjs';
import { applyOpsToDoc } from '../../tupu/src/lib/collab/diff.ts';
const scratch = resolve('.local/welcome-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'welcome-studio';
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
      port: 19632,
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
  const uploads = [];
  const files = {};
  const wsId = '00000000-0000-4000-8000-000000000052';
  const unsupported = new Set();
  const canvas = {
    id: '00000000-0000-4000-8000-000000000774',
    owned: true,
    title: '',
    workspaceId: wsId,
    folderId: null,
    thumb: null,
    createdAt: Date.now(),
    author: user.username,
    updatedAt: Date.now(),
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: { nodes: [], edges: [], comments: [] },
  };
  const creates = [],
    reads = [];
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
    '/api/library': { items: [], folders: [] },
    '/api/workflows': { workflows: [], folders: [] },

    ['/api/workflows/' + canvas.id + '/review-comments']: { comments: [] },
  };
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
  let revision = 1;
  const heartbeats = [];
  await ctx.routeWebSocket('**/*', (ws) => {
    const u = new URL(ws.url());
    rooms.push([u.host, u.pathname]);
    if (u.host !== new URL(origin).host) {
      blocked.push('external-websocket');
      return ws.close();
    }
    if (['/', '/ws/rollouts'].includes(u.pathname)) return ws.close(); // reject Vite hot updates and feature subscriptions
    if (
      u.pathname !== '/ws/canvas' ||
      u.searchParams.get('workflowId') !== canvas.id ||
      creates.length !== 1
    ) {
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
    ws.onClose(() => clearInterval(timer));
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.t === 'patch') {
        patches.push(m);
        const updated = applyOpsToDoc({ ...canvas.data, title: canvas.title }, m.ops);
        const { title, ...rest } = updated;
        canvas.title = title;
        canvas.data = rest;
        canvas.updatedAt = Date.now();
        canvas.thumb = canvas.data.nodes.find((n) => n.type === 'image')?.data.content;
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
      if (path === '/api/workflows' || path.startsWith('/api/workflows/') || path === photoPath)
        reads.push([path, canvas.title]);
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
      return r.fulfill({ json: { ok: true, workflow: canvas } });
    }
    // OSS is disabled. Exercise the normal binary fallback in src/lib/media/upload.ts.
    if (req.method() === 'POST' && path === '/api/upload/presign')
      return r.fulfill({ status: 409, json: {} });
    if (req.method() === 'POST' && path === '/api/upload') {
      const bytes = req.postDataBuffer();
      const m = await sharp(bytes).metadata();
      uploads.push({ width: m.width, height: m.height, size: bytes.length, same: bytes.equals(photo) });
      files[photoPath] = bytes;
      return r.fulfill({ json: { src: photoPath } });
    }
    if (
      (req.method() === 'POST' && path === '/api/workflows') ||
      (req.method() === 'PUT' && path === '/api/workflows/' + canvas.id)
    ) {
      const payload = req.postDataJSON();
      if (req.method() === 'POST') {
        creates.push({
          title: payload.title,
          workspace: payload.workspaceId,
          src: payload.data.nodes[0]?.data.content,
        });
        data['/api/workflows/' + canvas.id] = { workflow: canvas };
      }
      canvas.data = payload.data;
      canvas.title = payload.title;
      canvas.thumb = canvas.data.nodes.find((n) => n.type === 'image')?.data.content;
      canvas.updatedAt = Date.now();
      data['/api/workflows'].workflows = [canvas];
      return r.fulfill({ json: { id: canvas.id, updatedAt: canvas.updatedAt } });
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
          src: n.data.content,
          status: n.data.status,
          origin: n.data.origin,
        })),
      };
    });

  try {
    await p.goto(origin + '/app');
    await by('新建画布').waitFor();
    await p.waitForTimeout(420);
    await action({
      p,
      by,
      state,
      note,
      canvas,
      photo,
      photoPath,
      uploads,
      writes,
      reads,
      creates,
      rooms,
      wsId,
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
          uploads,
          reads,
          creates,
          unsupported: [...unsupported],
          canvas,
        },
        null,
        2,
      ),
    );
  }
}

// A "|" is a manual subtitle break. Speech and index text stay continuous.
const script = [
  [
    '新建第一张画布',
    '给木窗猫咖留一张底图，|下次回来还能接着做。',
    '在设计空间里，确认左边选中了|我的空间，点新建画布。',
  ],
  [
    '给画布起名',
    '点左上角的未命名画布，|把原来的名字全选。',
    '输入木窗猫咖，按回车。|只改名字就返回，列表里还找不到它。',
  ],
  ['双击空白处', '在画布的空白处双击，|会出现两组菜单。', '手里已经有图了，|在添加资源下面找上传文件。'],
  ['放入随课图', '点上传文件，|选刚下载的窗边橘猫图。', '图上方写着图片一，|这就是你的第一个图片节点。'],
  [
    '确认保存再返回',
    '如果还显示待上传云端，|先留在这里等一等。',
    '等图片和已自动保存|都出现，点左上角的返回。',
  ],
  [
    '搜木窗，重新打开',
    '回到我的空间，|在搜索画布里输入木窗。',
    '点开木窗猫咖，|对上名字和橘猫，就能接着做了。',
  ],
];
const talk = script.map((row) => row.map((t) => t.replace('|', '')));
const style = `
 #lesson-info{top:12px;padding:6px 17px;font-size:16px;border-radius:9px;white-space:pre;background:#181a1eeb;}
 body:not(:has(.wf-title)) #lesson-info{left:74%;top:110px}
 #lesson-info::before{content:'本机演练   /   模拟保存     ';font-size:14px;color:#ffcf85}
 #lesson-info:empty::after{content:'01   新建第一张画布'}
 .canvas-topbar-status,.save-state{visibility:visible!important}
 .canvas-topbar-right,.user-avatar,button[aria-label^=账户菜单]{visibility:hidden!important}
 #tool-note,#tool-ring{box-sizing:border-box;pointer-events:none;position:fixed;z-index:2147483638}
 #tool-note{right:98px;top:322px;width:314px;white-space:pre;font:550 20px/1.4 "PingFang SC",sans-serif;
    color:#fff;box-shadow:0 7px 23px #05070930;padding:16px 20px 17px;border-radius:18px;background:#22252af8;border:1px solid #ffffff23}
 #tool-note strong{font-size:15px;display:block;margin-bottom:6px;color:#ffcf85;font-weight:600;}
 #tool-note img{display:block;margin-top:13px;width:100%;aspect-ratio:1200 / 896;border-radius:10px}
 body:not(:has(.react-flow__node)) #tool-note:not([data-side="blank"]){right:74px;width:286px;padding-left:15px;padding-right:15px}
 #tool-note[data-side="sample"]{top:195px}
 #tool-note[data-side="blank"]{right:auto;left:123px;top:221px;width:286px}
 #tool-ring{border-radius:8px;border:2px solid #ffe194;box-shadow:0 0 0 3px #fbba3626}
`;
await run(
  async ({ p, by, state, note, canvas, photo, photoPath, uploads, writes, reads, creates, rooms, wsId }) => {
    const rec = await narrator({
      page: p,
      talk,
      dir,
      output,
      posterAt: (chapters) => chapters[4].seconds - 2.2,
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
    const home = by('返回设计空间');
    const personal = by('我的空间');
    const create = by('新建画布');
    const search = p.getByRole('textbox', { name: '搜索画布' });
    const card = by(/^木窗猫咖/);
    const title = p.getByRole('textbox', { name: '点击重命名画布' });
    const status = p.locator('.canvas-topbar-status .save-state');
    const upload = by(/^上传文件/);
    const picture = p.getByRole('textbox', { name: '图片', exact: true });
    const name = '木窗猫咖';
    const sample = 'data:image/jpeg;base64,' + photo.toString('base64');
    const path = () => new URL(p.url()).pathname;
    const expectSaved = async () => {
      await p.waitForURL('**/canvas/' + canvas.id);
      await status.filter({ hasText: '已自动保存' }).waitFor();
      await picture.waitFor();
      await p.waitForFunction(() =>
        [...document.querySelectorAll('.react-flow__node img')].some(
          (i) => i.complete && i.naturalWidth === 1200 && i.naturalHeight === 896,
        ),
      );
      const doc = await state();
      assert.equal(await title.textContent(), name);
      assert.equal(canvas.title, name);
      assert.equal(canvas.data.nodes.length, 1);
      assert.deepEqual(doc.nodes, [
        { id: canvas.data.nodes[0].id, src: photoPath, status: 'idle', origin: 'uploaded', prompt: '' },
      ]);
      return doc.nodes[0];
    };
    try {
      if (check) {
        // An empty renamed canvas can display "saved" yet never be listed.
        // Prove this negative case first. Re-enter through the UI for the real pass.
        await create.click();
        await title.fill(name);
        await title.press('Enter');
        await p.waitForTimeout(3300);
        assert.equal(path(), '/pending');
        assert.equal(await status.innerText(), '已自动保存');
        await shot('empty-name');
        await home.click();
        await create.waitFor();
        await p.waitForTimeout(450);
        assert.equal(await card.count(), 0);
        assert.equal(creates.length, 0);
        assert.ok(writes.every(([, url]) => url === '/api/replay/events'));
        note('empty-name', {
          title: name,
          nodes: canvas.data.nodes.length,
          creates: creates.length,
          card: await card.count(),
        });
        await shot('empty-list');
        await p.reload();
        await create.waitFor();
        await p.waitForTimeout(350);
      }
      await rec.start({ labelStyle: style });
      await line(0, 1, async () => {
        await cue('今天的任务   /   找回底图', '木窗猫咖  ·  窗边橘猫', 'sample', sample);
        await focus(by('设计空间'));
        await point(by('设计空间'), false);
        await wait(1300);
        await focus(personal);
        await point(personal, false);
        assert.equal(await by('设计空间').getAttribute('aria-pressed'), 'true');
        assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), '我的空间');
        assert.equal(await card.count(), 0);
        note('start', { space: '我的空间', path: path(), cards: await card.count() });
        await shot('01-space');
      });
      await line(0, 2, async () => {
        await wait(2250);
        await move(248, 165);
        await focus(create);
        await point(create, false);
        await shot('01-create');
        await wait(1650);
        await create.click();
        await focus();
        await cue();
        await title.waitFor();
        assert.equal(await title.textContent(), '未命名画布');
        assert.equal(path(), '/pending');
        await shot('01-blank');
      });
      await line(1, 1, async () => {
        await cue('点标题后全选', 'Mac    ⌘ + A\nWindows    Ctrl + A');
        await wait(600);
        await act(title);
        await wait(650);
        await title.press('ControlOrMeta+a');
        assert.equal(await p.evaluate(() => getSelection()?.toString()), '未命名画布');
        await move(228, 73);
        await shot('02-select');
      });
      await line(1, 2, async () => {
        await cue('店名  +  回车', '木窗猫咖');
        await wait(530);
        await p.keyboard.insertText('木窗');
        await wait(675);
        await p.keyboard.insertText('猫咖');
        await wait(820);
        await title.press('Enter');
        assert.equal(await title.textContent(), name);
        await focus(title);
        await wait(650);
        await cue('空画布还没进列表', '只起名字不够。\n先放一张图，再返回。');
        await focus(status);
        await shot('02-name');
        assert.equal(creates.length, 0);
        note('renamed', {
          path: path(),
          title: await title.textContent(),
          label: await status.innerText(),
          creates: creates.length,
        });
      });
      await line(2, 1, async () => {
        await focus();
        await cue('双击这里', '选画布上的空白处，\n避开中间的输入框。', 'blank');
        await move(460, 245);
        await wait(1160);
        await shot('03-at');
        await p.mouse.dblclick(460, 245, { delay: 85 });
        await upload.waitFor();
        await cue('先看两个入口', '上面是「新建节点」\n下面是「添加资源」');
        await shot('03-menu');
      });
      await line(2, 2, async () => {
        await cue('已有底图', '添加资源   →   上传文件', 'sample', sample);
        await move(475, 481);
        await wait(950);
        await focus(upload);
        await point(upload, false);
        await shot('03-upload');
      });
      let saved;
      await line(3, 1, async () => {
        await wait(540);
        const [chooser] = await Promise.all([p.waitForEvent('filechooser'), upload.click()]);
        await focus();
        await cue('本机文件选择   /   随课图', '窗边橘猫  ·  1200 × 896', 'sample', sample);
        await wait(1500);
        await chooser.setFiles({ name: 'lesson01-i2i.jpg', mimeType: 'image/jpeg', buffer: photo });
        await status.filter({ hasText: '待上传云端' }).waitFor();
        await focus(status);
        await cue('正在保存', '看左上角，先别离开。');
        await shot('04-pending');
        note('first-change', { path: path(), label: await status.innerText(), uploads });
        await move(327, 90);
        saved = await expectSaved();
        assert.deepEqual(uploads, [{ width: 1200, height: 896, size: photo.length, same: true }]);
        assert.deepEqual(creates, [{ title: name, workspace: wsId, src: photoPath }]);
        note('created', { path: path(), label: await status.innerText(), saved, creates });
        await focus();
        await cue('图片已经放好', '左上角回到已自动保存。');
        await shot('04-saved');
      });
      await line(3, 2, async () => {
        await cue('画布里的第一张图', '「木窗猫咖」是画布名\n「图片1」是节点名');
        await focus(picture);
        await move(516, 312);
        await wait(1850);
        await move(369, 366);
        await shot('04-node');
        await wait(1100);
        await focus();
      });
      await line(4, 1, async () => {
        await cue('退出前检查', '待上传云端   →   先等一等\n已自动保存   →   再返回');
        await move(277, 65);
        await focus(status);
        await shot('05-status');
        assert.equal(await status.innerText(), '已自动保存');
      });
      await line(4, 2, async () => {
        await wait(1500);
        await cue('这次检查两处', '有图片  +  已自动保存');
        const back = home.locator('.app-brand-back');
        await focus(back);
        await move(113, 59);
        await shot('05-return');
        await wait(1100);
        await back.click();
        await focus();
        await cue();
        await card.waitFor();
        assert.equal(path(), '/app');
        note('listed', { path: path(), title: await card.innerText() });
        await shot('05-card');
      });
      await line(5, 1, async () => {
        await cue('按名字找回', '搜画布名里记得的两个字。');
        await focus(search);
        await point(search);
        await wait(1200);
        await p.keyboard.insertText('木');
        await wait(570);
        await p.keyboard.insertText('窗');
        await wait(530);
        await create.waitFor({ state: 'hidden' });
        assert.equal(await search.inputValue(), '木窗');
        assert.equal(await card.count(), 1);
        await focus(card);
        await move(518, 124);
        await shot('06-search');
      });
      await line(5, 2, async () => {
        await wait(430);
        await point(card);
        await focus();
        const reopened = await expectSaved();
        assert.deepEqual(reopened, saved);
        assert.ok(reads.some(([url, label]) => url === '/api/workflows/' + canvas.id && label === name));
        assert.ok(rooms.some(([, path]) => path === '/ws/canvas'));
        await cue('可以接着做了', '标题   木窗猫咖\n底图   窗边橘猫');
        await focus(title);
        await wait(950);
        await move(380, 367);
        await focus(picture);
        await wait(890);
        await focus();
        note('reopened', { path: path(), title: await title.innerText(), reopened });
        await shot('06-reopened');
      });
      if (check) {
        // Clear browser state. Loading the list and the saved project again must
        // work from the synthetic HTTP responses alone, even with caches empty.
        await home.click();
        await card.waitFor();
        await cue();
        await focus();
        await p.evaluate(() => {
          localStorage.clear();
          sessionStorage.clear();
        });
        await p.reload();
        await card.waitFor();
        await search.fill('月亮');
        await card.waitFor({ state: 'hidden' });
        await search.fill('木窗');
        await card.click();
        assert.deepEqual(await expectSaved(), saved);
        note('reloaded', { path: path(), saved });
        await shot('reloaded');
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
          const placement = i < 6 ? 'line:75% position:46% size:76%' : 'line:75% position:22% size:43%';
          return time + ' ' + placement + '\n' + phrase.replace('|', '\n');
        });
        await writeFile(vtt, [head, ...arranged].join('\n\n') + '\n');
      }
    } finally {
      rec.close();
    }
  },
);
