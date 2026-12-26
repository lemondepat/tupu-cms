// Record the desktop editor from the trusted adjacent checkout using Chrome.
// Static files come from an isolated local Vite server. All API calls and
// project sockets remain in memory. Both versions and all three photographs are local fixtures. No generation is permitted.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { narrator } from './record-lesson-narration.mjs';
const scratch = resolve('.local/recovery-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'recovery-studio';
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
      port: 19652,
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
    timezoneId: 'Asia/Shanghai',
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

  // Pin the studio date as well as the timezone so that the same three labels
  // are shown whenever this walkthrough is recorded.
  const today = new Date('2026-12-20T10:20:00+08:00');
  const studioStarted = Date.now();
  await p.clock.install({ time: today });
  const files = {};
  for (const tag of ['i2i', 't2i', 't2i-basic']) {
    const name = 'lesson01-' + tag + '.jpg';
    files['/api/files/' + name] = await readFile('public/learn/media/' + name);
  }
  const photo = (id, name, tag, x) => ({
    id,
    type: 'image',
    position: { x, y: 0 },
    data: {
      name,
      content: '/api/files/lesson01-' + tag + '.jpg',
      prompt: '',
      status: 'idle',
      origin: 'manual',
    },
  });
  const text = (content) => ({
    id: 'caption',
    type: 'text',
    position: { x: 0, y: 112 },
    data: { name: '海报文案', content, prompt: '', status: 'idle', origin: 'manual' },
  });
  const current = {
    nodes: [text('落日场，周末见'), photo('sunset', '落日主图', 'i2i', 464)],
    edges: [],
    comments: [],
  };
  const earlier = {
    nodes: [
      text('午后的木窗，等你来坐'),
      photo('noon', '午后主图', 't2i', 460),
      photo('alt', '备选图', 't2i-basic', 890),
    ],
    edges: [{ id: 'caption-noon', source: 'caption', target: 'noon' }],
    comments: [],
  };
  const draft = { nodes: [text('周末的木窗')], edges: [], comments: [] };
  const unsupported = new Set();
  const source = {
    id: '00000000-0000-4000-8000-000000000776',
    owned: true,
    title: '木窗猫咖 · 周末',
    workspaceId: '00000000-0000-4000-8000-000000000052',
    folderId: null,
    thumb: current.nodes[1].data.content,
    author: user.username,
    createdAt: today.getTime() - 12 * 86400000,
    updatedAt: today.getTime() - 7200000,
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: structuredClone(current),
  };
  const wsId = source.workspaceId;
  const history = [
    [33, '2026-12-18T10:10:00+08:00', 712, current],
    [32, '2026-12-12T15:30:00+08:00', 1282, earlier],
    [31, '2026-12-11T10:00:00+08:00', 318, draft],
  ].map(([id, stamp, byteSize, data]) => {
    const createdAt = new Date(stamp).toISOString();
    return {
      id,
      workflowId: source.id,
      title: source.title,
      source: 'auto',
      byteSize,
      createdAt,
      updatedAt: createdAt,
      actorName: user.displayName,
      actorUserId: user.id,
      data,
    };
  });
  const basePath = '/api/workflows/' + source.id + '/revisions';
  const copyPath = basePath + '/32/copy-to-new';
  const target = { id: '00000000-0000-4000-8000-000000000777' };
  const canvases = [source],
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
    '/api/workflows': { workflows: canvases, folders: [] },
    '/api/library': { folders: [], items: [] },
    [basePath]: { revisions: history.map(({ data, workflowId, ...summary }) => summary) },
  };
  for (const item of history) data[basePath + '/' + item.id] = { revision: item };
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
        blocked.push('unexpected-patch');
        return ws.close();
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
      if (path === '/api/workflows' || path.startsWith('/api/workflows/') || files[path]) reads.push(path);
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
    // The only allowed project mutation is an in-memory copy of the chosen
    // revision. An overwrite, duplicate request or deletion immediately fails.
    if (req.method() === 'POST' && path === copyPath && canvases.length === 1) {
      const revision = history.find((row) => row.id === 32);
      const updatedAt = today.getTime() + Date.now() - studioStarted;
      Object.assign(target, {
        ...source,
        id: target.id,
        createdAt: updatedAt,
        updatedAt,
        title: revision.title + '（历史副本）',
        data: structuredClone(revision.data),
        thumb: revision.data.nodes.find((n) => n.type === 'image').data.content,
      });
      canvases.push(target);
      data['/api/workflows/' + target.id] = { workflow: target };
      data['/api/workflows/' + target.id + '/review-comments'] = { comments: [] };
      return r.fulfill({ json: { id: target.id, updatedAt } });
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
        title: x.currentProject?.title,
        projectId: x.currentProject?.id,
        edges: x.edges.map(({ source, target }) => [source, target]),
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
      current,
      earlier,
      writes,
      reads,
      rooms,
      history,
      basePath,
      copyPath,
      canvases,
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
          history,
          pings,
          reads,
          copyPath,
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

// A "|" inserts a subtitle break. Each chapter has two spoken cues.
const script = [
  [
    '记住现稿，打开版本历史',
    '木窗猫咖要留着落日稿，|还想找回上周的午后排版。',
    '记住现在只有一张图，|点左侧的版本历史。',
  ],
  ['按时间展开记录', '点开两天前的记录，|只有两个节点，没有连线。', '再点十二月十二日，|下午三点半那一行。'],
  [
    '数清节点和连线',
    '旧稿有一段文案和两张图，|文案连着午后主图。',
    '这里写着三个节点、一条连线，|具体画面还要打开核对。',
  ],
  [
    '看清覆盖提示，点取消',
    '误点恢复此版本，|会先提示要覆盖当前画布。',
    '我们要保留落日稿，|在确认窗口里点取消。',
  ],
  [
    '恢复到新画布',
    '回到同一条记录，|这次点恢复到新画布。',
    '标题末尾有历史副本，|旧文案、午后图和备选图都在。',
  ],
  [
    '回到原稿再核对',
    '点左上角的返回，|在我的空间找落日那一张。',
    '原稿写着「落日场，周末见」，|今天的排版也留住了。',
  ],
];
const talk = script.map((row) => row.map((text) => text.replace('|', '')));
const style = `
 #lesson-info{top:10px;padding:7px 18px;font-size:19px;white-space:pre;background:#181a1eef;border-radius:11px}
 body:not(:has(.wf-title)) #lesson-info{left:33%;top:393px}
 #lesson-info::before{content:'本机演练   /   模拟版本     ';font-size:16px;color:#ffce81}
 #lesson-info:empty::after{content:'01   记住现稿，打开版本历史'}
 .canvas-topbar-status,.save-state{visibility:visible!important}
 .gen-cost,.canvas-topbar-right,.user-avatar,button[aria-label^=账户菜单]{visibility:hidden!important}
 #tool-note,#tool-ring{box-sizing:border-box;pointer-events:none;position:fixed;z-index:2147483638}
 #tool-note{left:537px;top:176px;width:429px;white-space:pre;font:550 23px/1.38 "PingFang SC",sans-serif;
    color:#fff;box-shadow:0 7px 23px #05070930;padding:17px 23px 19px;border-radius:18px;background:#22252af8;border:1px solid #ffffff23}
 #tool-note strong{font-size:18px;display:block;margin-bottom:7px;color:#ffcf85;font-weight:600}
 #tool-note[data-side="workspace"]{left:808px;top:355px}
 #tool-note[data-side="confirm"]{left:540px;top:147px;width:455px}
 #tool-note[data-side="end"]{left:513px;top:149px;width:484px}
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
    current,
    earlier,
    writes,
    reads,
    rooms,
    history,
    basePath,
    copyPath,
    canvases,
  }) => {
    const rec = await narrator({
      page: p,
      talk,
      dir,
      output,
      posterAt: (chapters) => chapters[5].seconds - 1.6,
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
    const title = p.getByRole('textbox', { name: '点击重命名画布' });
    const node = (id) => p.locator('.react-flow__node[data-id="' + id + '"]');
    const home = by('返回设计空间').locator('.app-brand-back');
    const launch = by('版本历史');
    const panel = p.locator('.rev-panel');
    const rows = panel.locator('.rev-row'),
      headers = panel.locator('.rev-main');
    const stats = panel.locator('.rev-stats');
    const restore = by('恢复此版本', panel);
    const copy = by('恢复到新画布', panel);
    const dialog = p.getByRole('alertdialog');
    const cancel = by('取消', dialog);
    const main = p.getByRole('main');
    const card = by(/^木窗猫咖 · 周末/, main).filter({ hasNotText: '历史副本' });
    const duplicate = by(/历史副本/, main);
    const expected = ['2 天前', '12/12 15:30', '12/11 10:00'];
    const counts = ['2 个节点 · 0 条连线', '3 个节点 · 1 条连线', '1 个节点 · 0 条连线'];
    const changes = () => writes.filter(([, url]) => url !== '/api/replay/events');
    const checkGraph = async (canvas, graph) => {
      await p.waitForURL('**/canvas/' + canvas.id);
      await title.waitFor();
      await p.waitForFunction(
        (value) => document.querySelector('.wf-title')?.textContent === value,
        canvas.title,
      );
      await node(graph.nodes.at(-1).id).waitFor();
      await p.waitForTimeout(265);
      const doc = await state();
      assert.equal(doc.projectId, canvas.id);
      assert.equal(doc.title, canvas.title);
      assert.deepEqual(
        doc.edges,
        graph.edges.map((e) => [e.source, e.target]),
      );
      assert.deepEqual(
        doc.nodes.map((n) => [n.id, n.name, n.src, n.position]),
        graph.nodes.map((n) => [n.id, n.data.name, n.data.content, n.position]),
      );
      assert.deepEqual(canvas.data, graph);
      assert.equal(await node('caption').locator('p').first().innerText(), graph.nodes[0].data.content);
      for (const n of graph.nodes.slice(1)) {
        const pixels = await node(n.id).evaluate(async (el) => {
          const image = Array.from(el.querySelectorAll('img')).find((i) => i.src.includes('/api/files/'));
          if (!image) throw Error('画布上的图片尚未显示');
          await image.decode();
          return [new URL(image.src).pathname, image.naturalWidth, image.naturalHeight];
        });
        assert.deepEqual(pixels, [n.data.content, ...(n.id === 'alt' ? [1280, 960] : [1200, 896])]);
      }
      if (graph.edges.length) await p.getByRole('group', { name: 'Edge from caption to noon' }).waitFor();
      return doc;
    };
    const openHistory = async () => {
      await point(launch, false);
      await p.waitForTimeout(360);
      await focus(launch);
      await wait(640);
      await shot('01-launch');
      await launch.click();
      await focus();
      await rows.nth(2).waitFor();
      await p.waitForTimeout(340);
      assert.equal(await rows.count(), 3);
      assert.deepEqual(await panel.locator('.rev-time').allInnerTexts(), expected);
      assert.deepEqual(await panel.locator('.rev-sub').allInnerTexts(), [
        '木窗设计师 · 712 B',
        '木窗设计师 · 1 KB',
        '木窗设计师 · 318 B',
      ]);
    };
    // Hovering the rail makes it wider. Re-measure after that transition,
    // particularly between cancel and selecting the non-destructive copy action.
    const indicateChoice = async (button) => {
      await point(headers.nth(1), false);
      await p.waitForTimeout(385);
      const box = await button.boundingBox();
      await focus(button);
      await move(box.x + 14, box.y + box.height / 2);
      await p.waitForTimeout(150);
      const ring = await p.locator('#tool-ring').boundingBox(),
        actual = await button.boundingBox();
      assert.ok(Math.abs(actual.x - ring.x - 4) < 1 && Math.abs(actual.width - ring.width + 8) < 1);
      const underPointer = await p.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.innerText,
        [box.x + 14, box.y + box.height / 2],
      );
      assert.equal(underPointer, await button.innerText());
    };
    const inspect = async (i) => {
      const header = headers.nth(i);
      await point(header);
      await stats.filter({ hasText: counts[i] }).waitFor();
      await p.waitForTimeout(285);
      assert.equal(await stats.count(), 1);
      assert.equal(await stats.innerText(), counts[i]);
      assert.equal(await panel.locator('.rev-row.expanded .rev-time').innerText(), expected[i]);
      assert.ok(reads.includes(basePath + '/' + history[i].id));
      assert.equal(await panel.locator('img').count(), 0);
      await move(389, i === 0 ? 484 : i === 1 ? 536 : 590);
      await focus(stats);
      note('detail-' + i, { label: expected[i], summary: await stats.innerText(), changes: changes() });
    };
    try {
      // Pan the view once before recording so that the drawer leaves every
      // caption legible. The pointer gesture changes no project data.
      await p.mouse.move(568, 248);
      await p.keyboard.down('Space');
      await p.mouse.down();
      await p.mouse.move(715, 248, { steps: 16 });
      await p.mouse.up();
      await p.keyboard.up('Space');
      const baseline = await checkGraph(source, current);
      assert.equal(canvases.length, 1);
      assert.deepEqual(changes(), []);
      note('source', baseline);
      await rec.start({ labelStyle: style });
      await line(0, 1, async () => {
        await cue('木窗猫咖   /   周末海报', '保留今天的落日稿，\n另取一份上周的午后版。');
        await focus(title);
        await move(233, 71);
        await wait(940);
        await focus(node('caption'));
        await move(592, 583);
        await wait(1260);
        await shot('01-source');
        await focus();
      });
      await line(0, 2, async () => {
        await cue('现稿   /   1 段文案  +  1 张图', '落日场，周末见');
        await focus(node('sunset'));
        await wait(765);
        await focus();
        await openHistory();
        await shot('01-list');
        note('history', {
          labels: await panel.locator('.rev-time').allInnerTexts(),
          credits: await panel.locator('.rev-sub').allInnerTexts(),
        });
      });
      await line(1, 1, async () => {
        await cue('先看最近的一条', '点时间这一行，展开详情。');
        await focus(headers.first());
        await wait(415);
        await inspect(0);
        await cue('2 天前', '2 个节点   ·   0 条连线\n再往前找一版。');
        await shot('02-recent');
      });
      await line(1, 2, async () => {
        await cue('按编辑时间找', '12 月 12 日   /   下午 3 点半');
        await focus(headers.nth(1));
        await point(headers.nth(1), false);
        await wait(1440);
        await inspect(1);
        await shot('02-chosen');
      });
      await line(2, 1, async () => {
        await cue('回想上周的排版', '海报文案    →    午后主图\n另有一张备选图。');
        await focus(rows.nth(1));
        await move(382, 535);
        await shot('03-layout');
        assert.deepEqual(await checkGraph(source, current), baseline);
        assert.equal(await node('alt').count(), 0);
      });
      await line(2, 2, async () => {
        await cue('用数量缩小范围', '3 个节点   ·   1 条连线\n看清图片还要打开核对。');
        await focus(stats);
        assert.equal(await stats.innerText(), counts[1]);
        await shot('03-counts');
        assert.deepEqual(changes(), []);
        await wait(2320);
        await focus();
      });
      await line(3, 1, async () => {
        await cue('误点左边时怎么办？', '认清覆盖提示，先别确认。');
        await indicateChoice(restore);
        await wait(540);
        await shot('04-before');
        await restore.click();
        await focus();
        await dialog.waitFor();
        await cue('覆盖前的确认窗口', '读清楚将要改动哪张画布。', 'confirm');
        const warning = await dialog.innerText();
        assert.ok(warning.includes('恢复到「12/12 15:30」这一版？'));
        assert.ok(warning.includes('当前画布内容会被这一版覆盖。'));
        await by('恢复此版本', dialog).waitFor();
        note('warning', { warning, changes: changes() });
        await shot('04-dialog');
      });
      await line(3, 2, async () => {
        await cue('保留现稿', '这次只点「取消」。', 'confirm');
        await focus(cancel);
        await point(cancel, false);
        await wait(2320);
        await shot('04-cancel');
        await cancel.click();
        await focus();
        await dialog.waitFor({ state: 'hidden' });
        await copy.waitFor();
        await p.waitForTimeout(250);
        assert.equal(await stats.innerText(), counts[1]);
        assert.equal(canvases.length, 1);
        assert.deepEqual(changes(), []);
        assert.deepEqual(await checkGraph(source, current), baseline);
        await cue('取消后仍在这条记录', '12/12 15:30   ·   3 个节点');
        await shot('04-stayed');
        note('cancel', { canvases: canvases.length, changes: changes(), selected: await stats.innerText() });
      });
      await line(4, 1, async () => {
        await cue('保留原稿，另开一份', '点右边的「恢复到新画布」。');
        await indicateChoice(copy);
        await wait(1030);
        await shot('05-copy');
        await copy.click();
        await focus();
        await panel.waitFor({ state: 'hidden' });
        assert.equal(canvases.length, 2);
        assert.deepEqual(changes(), [['POST', copyPath]]);
        assert.equal(target.title, '木窗猫咖 · 周末（历史副本）');
        assert.equal(target.workspaceId, source.workspaceId);
        const graph = await checkGraph(target, earlier);
        await cue('已经切到历史副本', '午后的木窗，等你来坐', 'end');
        await focus(title);
        await shot('05-title');
        note('restored', graph);
      });
      await line(4, 2, async () => {
        await cue('对照旧稿   /   3 个节点', '文案连到午后主图，另有一张备选。', 'end');
        await move(294, 67);
        await wait(780);
        await focus(node('caption'));
        await wait(720);
        await focus(node('noon'));
        await move(709, 636);
        await wait(770);
        await focus(node('alt'));
        await shot('05-alt');
        await wait(725);
        await focus();
        await shot('05-verified');
      });
      await line(5, 1, async () => {
        await focus(home);
        await move(114, 65);
        await wait(588);
        await home.click();
        await focus();
        await card.waitFor();
        await duplicate.waitFor();
        await cue(
          '同一个空间   /   两张画布',
          '看标题和缩略图，\n选落日那张「木窗猫咖 · 周末」。',
          'workspace',
        );
        assert.equal(await p.getByRole('heading', { level: 1 }).innerText(), '我的空间');
        assert.equal(await card.count(), 1);
        assert.equal(await duplicate.count(), 1);
        assert.match(await duplicate.innerText(), /刚刚/);
        assert.match(await card.innerText(), /2 小时前/);
        await focus(duplicate);
        await wait(1070);
        await focus(card);
        await move(1002, 342);
        await shot('06-list');
        note('both', { original: await card.innerText(), copy: await duplicate.innerText() });
      });
      await line(5, 2, async () => {
        await wait(250);
        await point(card);
        await focus();
        await cue('回到原稿', '落日场，周末见\n保留了今天的落日图和文案。');
        const again = await checkGraph(source, current);
        assert.deepEqual(again, baseline);
        await focus(node('caption'));
        await move(651, 592);
        await wait(790);
        await focus(node('sunset'));
        await shot('06-original');
        await wait(900);
        await focus();
        note('reopened', again);
        await shot('06-end');
      });
      if (check) {
        // Read back from the two independent in-memory snapshots after reload.
        await p.reload();
        await p.waitForTimeout(680);
        assert.deepEqual(await checkGraph(source, current), baseline);
        await launch.click();
        await rows.nth(2).waitFor();
        await inspect(2);
        await shot('third-record');
        await by('关闭', panel).click();
        await home.click();
        await duplicate.click();
        await checkGraph(target, earlier);
        await p.reload();
        await p.waitForTimeout(670);
        const reloaded = await checkGraph(target, earlier);
        note('reloaded', reloaded);
        await shot('copy-reloaded');
        assert.deepEqual(source.data, current);
        assert.deepEqual(changes(), [['POST', copyPath]]);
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
            i >= 1 && i <= 8 ? 'line:75% position:58% size:65%' : 'line:75% position:50% size:72%';
          return time + ' ' + placement + '\n' + phrase.replace('|', '\n');
        });
        await writeFile(vtt, [head, ...arranged].join('\n\n') + '\n');
      }
    } finally {
      rec.close();
    }
  },
);
